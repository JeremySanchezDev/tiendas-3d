import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cajaDe, enlaceCaja } from "@motor/codigo";
import { type Datos, hay, type Orden } from "@motor/ventas/libro";
import { LibroEnNube } from "@motor/ventas/nube";
import { ARTICULOS } from "../../vivero/src/articulos";
import raiz from "../raiz-cuadrada";
import type { Entorno } from "../servicio";
import { baseDePrueba } from "./d1";

const CASA = "https://jeremysanchezdev.github.io";
/** Cada equipo con su propio guardado, hablando con el servicio de verdad. */
function equipo(e: Entorno, llave: string) {
  const red = { va: true, mandado: [] as string[], pierde: 0 },
    pide = (async (u: string, o: RequestInit) => {
      if (!red.va) throw new TypeError("sin red");
      red.mandado.push(`${o.method} ${new URL(u).pathname} ${String(o.body ?? "")}`);
      const { signal: _s, ...resto } = o,
        r = await raiz.fetch(new Request(u, { ...resto, headers: { ...(o.headers as object), origin: CASA } }), e);
      if (red.pierde-- > 0) throw new TypeError("se cortó al volver");
      return r;
    }) as typeof fetch;
  return { l: new LibroEnNube("https://raiz.test", llave, ARTICULOS, pide), red };
}
const vende = (numero: string, id = "romero", n = 1): Orden => ({
  t: "vender",
  pedido: { numero, canal: "mostrador", cliente: "Rosa", renglones: [{ id, n }], pago: "yape" },
});
const llano = (d: Datos): unknown => ({
  stock: d.stock,
  ventas: [...d.ventas].sort((a, b) => a.numero.localeCompare(b.numero)).map((v) => [v.numero, v.estado, v.total]),
});

describe("el libro en la nube", () => {
  let e: Entorno;
  beforeEach(() => {
    const G = new Map<string, string>();
    vi.stubGlobal("localStorage", {
      getItem: (k: string) => G.get(k) ?? null,
      setItem: (k: string, v: string) => void G.set(k, v),
    });
    e = { BASE: baseDePrueba(), ORIGENES: CASA };
  });
  afterEach(() => vi.unstubAllGlobals());

  it("solo pasear no manda nada", async () => {
    const { l, red } = equipo(e, "pc");
    l.ver();
    await l.nube.sincronizar();
    expect(red.mandado).toEqual([]);
    expect(l.nube.use.getState().estado).toBe("aqui");
  });
  it("la primera venta sube el libro y las demás viajan solas", async () => {
    const { l, red } = equipo(e, "pc");
    await l.hacer(vende("M2812-AAA"));
    await l.nube.sincronizar();
    await l.hacer(vende("M2812-AAC"));
    await l.nube.sincronizar();
    expect(red.mandado.map((x) => x.split(" ").slice(0, 2).join(" "))).toEqual([
      "PUT /caja",
      "POST /ordenes",
      "GET /caja",
    ]);
    expect(l.nube.use.getState().estado).toBe("al-dia");
  });
  it("dos equipos con la misma caja acaban viendo lo mismo", async () => {
    const pc = equipo(e, "pc").l,
      celular = equipo(e, "celular").l;
    await pc.hacer(vende("M2812-AAA"));
    const clave = (await pc.nube.compartir())!;
    expect(await celular.nube.entrar(clave)).toBe("bien");
    expect(llano(celular.ver())).toEqual(llano(pc.ver()));
    await celular.hacer(vende("M2812-CCC", "romero", 2));
    await pc.hacer(vende("M2812-DDD"));
    await celular.nube.sincronizar();
    await pc.nube.sincronizar();
    await celular.nube.sincronizar();
    expect(llano(celular.ver())).toEqual(llano(pc.ver()));
    expect(pc.ver().ventas.filter((v) => !v.ejemplo)).toHaveLength(3);
  });
  it("sin conexión se sigue vendiendo y al volver se envía todo, una sola vez", async () => {
    const { l, red } = equipo(e, "pc");
    await l.hacer(vende("M2812-AAA"));
    await l.nube.sincronizar();
    red.va = false;
    await l.hacer(vende("M2812-CCC"));
    await l.hacer({ t: "mover", id: "romero", n: 4, motivo: "compra" });
    await l.nube.sincronizar();
    expect(l.nube.use.getState().estado).toBe("sin-red");
    red.va = true;
    red.pierde = 1; // llega, pero la respuesta se pierde: se manda otra vez
    await l.nube.sincronizar();
    await l.nube.sincronizar();
    const otro = equipo(e, "otro").l;
    await otro.nube.entrar((await l.nube.compartir())!);
    expect(llano(otro.ver())).toEqual(llano(l.ver()));
  });
  it("si dos venden lo último, vale lo que dice la base", async () => {
    const pc = equipo(e, "pc").l,
      cel = equipo(e, "celular").l,
      quedan = hay(pc.ver(), "monstera");
    await pc.hacer({ t: "mover", id: "monstera", n: 1 - quedan, motivo: "merma" });
    await cel.nube.entrar((await pc.nube.compartir())!);
    await pc.hacer(vende("M2812-AAA", "monstera"));
    await cel.hacer(vende("M2812-CCC", "monstera"));
    await pc.nube.sincronizar();
    await cel.nube.sincronizar();
    expect(
      cel
        .ver()
        .ventas.filter((v) => !v.ejemplo)
        .map((v) => v.numero),
    ).toEqual(["M2812-AAA"]);
    expect(llano(cel.ver())).toEqual(llano(pc.ver()));
  });
  it("el nombre, la dirección y la nota de quien compra se quedan aquí, y aquí se siguen viendo", async () => {
    const { l, red } = equipo(e, "pc"),
      pide = (numero: string): Orden => ({
        t: "vender",
        pedido: {
          numero,
          canal: "web",
          cliente: "Persona Real",
          renglones: [{ id: "romero", n: 1 }],
          pago: "banco",
          detalle: "Transferencia desde su banco",
          destino: { distrito: "Lince", direccion: "Calle Secreta 123", referencia: "" },
          nota: "tocar el timbre",
        },
      });
    await l.hacer(pide("R2812-AAA"));
    await l.nube.sincronizar(); // dentro del libro entero
    await l.hacer(pide("R2812-CCC"));
    await l.nube.sincronizar(); // como orden suelta
    const cel = equipo(e, "celular").l;
    await cel.nube.entrar((await l.nube.compartir())!);
    await cel.hacer({ t: "avanzar", numero: "R2812-AAA" });
    await cel.nube.sincronizar();
    await l.nube.sincronizar();
    expect(red.mandado.join()).not.toMatch(/Real|Secreta|timbre|su banco/);
    expect(cel.ver().ventas.find((v) => v.numero === "R2812-AAA")!.cliente).toBe("Pedido web");
    expect(l.ver().ventas.find((v) => v.numero === "R2812-AAA")).toMatchObject({
      estado: "lista",
      cliente: "Persona Real",
      nota: "tocar el timbre",
      destino: { direccion: "Calle Secreta 123" },
    });
  });
  it("empezar en blanco también vale para el otro equipo", async () => {
    const pc = equipo(e, "pc").l,
      cel = equipo(e, "celular").l;
    await pc.hacer(vende("M2812-AAA"));
    await cel.nube.entrar((await pc.nube.compartir())!);
    await pc.empezar("blanco");
    await pc.nube.sincronizar();
    await cel.nube.sincronizar();
    expect(cel.ver().ventas).toEqual([]);
  });
  it("si la base olvidó la caja, se vuelve a subir", async () => {
    const { l } = equipo(e, "pc");
    await l.hacer(vende("M2812-AAA"));
    await l.nube.sincronizar();
    e.BASE = baseDePrueba();
    await l.hacer(vende("M2812-CCC"));
    await l.nube.sincronizar();
    const otro = equipo(e, "otro").l;
    await otro.nube.entrar((await l.nube.compartir())!);
    expect(llano(otro.ver())).toEqual(llano(l.ver()));
  });
  it("una clave que no existe no toca lo que hay", async () => {
    const { l } = equipo(e, "pc"),
      antes = l.ver();
    expect(await l.nube.entrar("z".repeat(43))).toBe("no-hay");
    expect(await l.nube.entrar("<script>")).toBe("no-hay");
    expect(l.ver()).toEqual(antes);
  });
});
it("el enlace de una caja lleva la clave donde ningún servidor la recibe", () => {
  const u = new URL(enlaceCaja("al-cubo", "k".repeat(43)));
  expect(u.pathname).toBe("/tiendas-3d/al-cubo/ventas/");
  expect(u.search).toBe("");
  expect(cajaDe(u.hash)).toBe("k".repeat(43));
  for (const h of ["", "#caja=", "#caja=corta", "#otra=" + "k".repeat(43), `#caja=${"k".repeat(43)}"`])
    expect(cajaDe(h)).toBeNull();
});
