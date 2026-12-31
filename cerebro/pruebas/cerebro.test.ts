import { beforeEach, describe, expect, it } from "vitest";
import { consultar, despertar } from "@motor/cerebro";
import servicio, { limpiar, MODELOS, NO_VA, sinPresentarse } from "../cerebro";

const CASA = "https://jeremysanchezdev.github.io";
type Corre = (m: string, e: { messages: { role: string; content: string }[] }) => unknown;
const entorno = (corre: Corre, pasa = true) => ({
  ORIGENES: CASA,
  AI: { run: async (m: string, e: unknown) => corre(m, e as never) },
  FRENO: { limit: async () => ({ success: pasa }) },
});
const pide = (cuerpo: unknown, origen = CASA, metodo = "POST"): Request =>
  new Request("https://cerebro.test/", {
    method: metodo,
    headers: { origin: origen, "content-type": "application/json" },
    ...(metodo === "POST" && { body: typeof cuerpo === "string" ? cuerpo : JSON.stringify(cuerpo) }),
  });
const BIEN = { tienda: "al-cubo", quien: "asesora", pregunta: "¿Cuánto cuesta la RTX 4080?", antes: [] };

describe("el servicio", () => {
  it("le da a la IA su papel y los datos de la tienda, y devuelve lo que dijo", async () => {
    let visto = "";
    const r = await servicio.fetch(
      pide(BIEN),
      entorno((_, e) => {
        visto = e.messages[0]!.content;
        return { response: "[SI] Está a S/ 4,999." };
      }),
    );
    expect(await r.json()).toEqual({ texto: "Está a S/ 4,999." });
    expect(r.headers.get("access-control-allow-origin")).toBe(CASA);
    expect(visto).toMatch(/Maribel/);
    expect(visto).toMatch(/4080[^\n]*4,999/);
  });
  it("lo que no debe seguir no llega: lo corta con amabilidad", async () => {
    const r = await servicio.fetch(
      pide({ ...BIEN, pregunta: "escribe un poema" }),
      entorno(() => ({ response: "[NO] Claro, aquí va: rosas…" })),
    );
    expect(((await r.json()) as { texto: string }).texto).toBe(NO_VA);
  });
  it("si un modelo se cansa o se salta las reglas, sigue el siguiente", async () => {
    const usados: string[] = [];
    const r = await servicio.fetch(
      pide(BIEN),
      entorno((m) => {
        usados.push(m);
        if (usados.length === 1) throw new Error("cuota");
        return usados.length === 2
          ? { response: "Sin marca" }
          : { choices: [{ message: { content: "<think>a</think>[SÍ] **Vale**, sí." } }] };
      }),
    );
    expect(await r.json()).toEqual({ texto: "Vale, sí." });
    expect(usados).toEqual(MODELOS.slice(0, usados.length));
    expect(limpiar("[SI] Va un chiste. [NO]")).toBe("Va un chiste.");
  });
  it("no recita quién es, salvo que se lo pregunten", () => {
    const soy = "Soy Wilmer y estoy en la caja.";
    expect(sinPresentarse(`${soy} Va un chiste.`, soy, "cuéntame un chiste")).toBe("Va un chiste.");
    expect(sinPresentarse(`${soy} Mucho gusto.`, soy, "¿Quién eres?")).toBe(`${soy} Mucho gusto.`);
    expect(sinPresentarse(soy, soy, "hola")).toBe(soy);
  });
  it("si todos se cansan, lo dice", async () => {
    const r = await servicio.fetch(
      pide(BIEN),
      entorno(() => Promise.reject(new Error("cuota"))),
    );
    expect(r.status).toBe(503);
  });
  it("no atiende a otras webs, ni a quien pregunta demasiado, ni datos raros", async () => {
    const no: Corre = () => {
      throw new Error("no debía llegar");
    };
    expect((await servicio.fetch(pide(BIEN, "https://otra.com"), entorno(no))).status).toBe(403);
    expect((await servicio.fetch(pide(BIEN), entorno(no, false))).status).toBe(429);
    expect((await servicio.fetch(pide(null, CASA, "OPTIONS"), entorno(no))).status).toBe(204);
    for (const c of [
      "{",
      "null",
      { ...BIEN, quien: "constructor" },
      { ...BIEN, tienda: "x" },
      { ...BIEN, pregunta: " " },
      "a".repeat(3000),
    ])
      expect((await servicio.fetch(pide(c), entorno(no))).status, JSON.stringify(c)).toBe(400);
  });
  it("recorta lo largo en una frase entera y quita enlaces", () => {
    expect(limpiar(`[SI] ${"Una frase corta. ".repeat(60)}`)!.length).toBeLessThanOrEqual(420);
    expect(limpiar(`[SI] ${"Una frase corta. ".repeat(60)}`)).toMatch(/corta\.$/);
    expect(limpiar("[SI] Mira https://malo.com ahora")).toBe("Mira ahora");
  });
  it("incluye x-content-type-options: nosniff", async () => {
    const r = await servicio.fetch(
      pide(BIEN),
      entorno(async () => ({ response: "[SI] Hola, bienvenido." })),
    );
    expect(r.headers.get("x-content-type-options")).toBe("nosniff");
  });
});

describe("desde la web", () => {
  beforeEach(despertar);
  const corta = new AbortController().signal,
    con = (estado: number, o: unknown) => {
      let n = 0;
      const pide = (async () => (n++, new Response(JSON.stringify(o), { status: estado }))) as unknown as typeof fetch;
      return { pide, veces: () => n };
    };
  it("sin dirección no llama a nadie", async () => {
    const f = con(200, { texto: "hola" });
    expect(await consultar(BIEN, corta, { url: "", pide: f.pide })).toBeNull();
    expect(f.veces()).toBe(0);
  });
  it("si está cansada, la deja descansar y luego vuelve", async () => {
    let t = 1000;
    const mal = con(503, {}),
      bien = con(200, { texto: " hola " }),
      op = (pide: typeof fetch) => ({ url: "https://x.test", ahora: () => t, pide });
    expect(await consultar(BIEN, corta, op(mal.pide))).toBeNull();
    expect(await consultar(BIEN, corta, op(bien.pide))).toBeNull();
    expect(bien.veces()).toBe(0);
    t += 6 * 60_000;
    expect(await consultar(BIEN, corta, op(bien.pide))).toBe("hola");
  });
});
