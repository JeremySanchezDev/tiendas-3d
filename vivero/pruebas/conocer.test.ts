import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Mundo } from "../src/escena/mundo";
import esqueleto from "../src/datos/esqueleto.json";
import {
  conocida,
  cuantasConoce,
  cuantasPartes,
  fuentesCuidado,
  type Mal,
  MALES,
  malesDe,
  nombreDe,
  REGIONES,
  remedio,
  retratoDe,
  saber,
  SABERES,
  seConoce,
  TODO,
} from "../src/datos/conocer";
import { existe, producto, PRODUCTOS } from "../src/datos/productos";
import { CULTIVOS, LISTA } from "../src/huerto/parcela";

vi.stubGlobal("document", { documentElement: { dataset: {} }, hidden: false });
const acc = await import("../src/tienda"),
  { useTienda } = acc,
  ve = useTienda.getState,
  deInicio = ve();

const PARTES = esqueleto as Record<string, { partes: Record<string, unknown> }>;
const plantas = SABERES.filter((s) => seConoce(s.id));
const sinTildes = (t: string): string => t.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();

describe("lo que se cuenta de cada planta", () => {
  it("están las 22 plantas de maceta y los 8 cultivos, una sola vez", () => {
    expect(new Set(SABERES.map((s) => s.id)).size).toBe(30);
    expect(plantas).toHaveLength(22);
    expect(
      SABERES.filter((s) => !seConoce(s.id))
        .map((s) => s.id)
        .sort(),
    ).toEqual(Object.keys(CULTIVOS).sort());
    expect(plantas.map((s) => s.id).sort()).toEqual(Object.keys(PARTES).sort());
  });
  it("cada punto existe en el modelo, y no sobra ninguno", () => {
    for (const s of plantas) {
      expect(s.partes[0]!.id, s.id).toBeNull();
      expect(
        s.partes
          .slice(1)
          .map((p) => p.id)
          .sort(),
        s.id,
      ).toEqual(Object.keys(PARTES[s.id]!.partes).sort());
    }
  });
  it("todo lleva título, texto corto y una fuente que se puede abrir", () => {
    for (const s of SABERES) {
      expect(s.origen.length, s.id).toBeGreaterThan(3);
      for (const p of s.partes) {
        expect(p.titulo.length, p.titulo).toBeLessThan(34);
        expect(p.texto.length, p.titulo).toBeGreaterThan(20);
        expect(`${p.texto} ${p.invita ?? ""}`.length, p.titulo).toBeLessThan(260);
        // lo que pide tocar la planta va aparte: sin 3D no se puede hacer
        expect(p.texto, p.titulo).not.toMatch(/\b(prueba las|míral[oa]|tócal[oa]|gíral[oa])\b/i);
        expect(p.fuente.nombre).not.toBe("");
        expect(new URL(p.fuente.url).protocol, p.fuente.url).toBe("https:");
      }
      expect(new Set(s.partes.map((p) => p.titulo)).size, s.id).toBe(s.partes.length);
    }
  });
  it("la pista no dice el nombre", () => {
    for (const s of plantas) {
      const t = sinTildes(s.pista);
      for (const p of sinTildes(nombreDe(s.id)).split(/\s+/))
        if (p.length > 3) expect(t, `${s.id}: ${s.pista}`).not.toContain(p);
      expect(s.pista.length, s.id).toBeLessThan(110);
    }
  });
  it("cada región tiene plantas y cada planta tiene su región y su retrato", () => {
    for (const r of REGIONES)
      expect(
        SABERES.some((s) => s.region === r.id),
        r.id,
      ).toBe(true);
    for (const s of SABERES) {
      expect(
        REGIONES.some((r) => r.id === s.region),
        s.id,
      ).toBe(true);
      expect(existe(retratoDe(s.id)), s.id).toBe(true);
      expect(nombreDe(s.id)).not.toBe("");
    }
  });
  it("lo que no es una planta no se conoce", () => {
    for (const p of PRODUCTOS) expect(seConoce(p.id), p.id).toBe(!!PARTES[p.id]);
  });
});

describe("cuidados", () => {
  it("cada mal de cada planta dice qué se ve, qué hacer y cómo queda", () => {
    for (const s of plantas)
      for (const { id: m } of malesDe(producto(s.id))) {
        const r = remedio(s.id, m);
        expect(r.ves.length, `${s.id}.${m}`).toBeGreaterThan(0);
        for (const t of [...r.ves, r.hacer, r.listo]) expect(t, `${s.id}.${m}`).toMatch(/[.]$/);
        expect(r.boton.length, `${s.id}.${m}`).toBeLessThan(26);
      }
  });
  it("a las de pleno sol no se les ofrece «mucho sol»", () => {
    for (const s of plantas) {
      const p = producto(s.id),
        M = malesDe(p).map((m) => m.id);
      expect(M.includes("sol"), s.id).toBe(p.luz !== "sol");
      expect(M.length, s.id).toBe(p.luz === "sol" ? 3 : 4);
    }
    expect(MALES).toHaveLength(4);
  });
  it("lo que se manda a ver desde una lámina se puede ver en esa planta", () => {
    for (const s of plantas)
      for (const p of s.partes)
        if (p.pasa)
          expect(
            malesDe(producto(s.id)).map((m) => m.id),
            s.id,
          ).toContain(p.pasa.mal);
  });
  it("las que dan flor avisan de que sin luz no la darán", () => {
    expect(remedio("orquidea", "sombra").ves.at(-1)).toMatch(/flores/);
    expect(remedio("potus", "sombra").ves.join()).not.toMatch(/flores/);
  });
  it("los consejos llevan fuentes", () => {
    for (const s of plantas) for (const f of fuentesCuidado(s.id)) expect(new URL(f.url).protocol).toBe("https:");
  });
});

describe("el cuaderno", () => {
  it("una planta se conoce al ver todas sus partes", () => {
    expect(TODO("monstera")).toBe(7);
    expect(TODO("papa")).toBe(1);
    expect(TODO("nada")).toBe(0);
    expect(conocida({ monstera: 3 }, "monstera")).toBe(false);
    expect(conocida({ monstera: 7 }, "monstera")).toBe(true);
    expect(conocida({}, "nada")).toBe(false);
    expect(cuantasPartes({ monstera: 5 }, "monstera")).toBe(2);
    expect(cuantasPartes({}, "monstera")).toBe(0);
    expect(cuantasConoce({ monstera: 7, papa: 1, potus: 1 })).toBe(2);
    expect(cuantasConoce(Object.fromEntries(SABERES.map((s) => [s.id, TODO(s.id)])))).toBe(30);
  });
  it("uno guardado roto no rompe el vivero", () => {
    for (const t of [
      null,
      "",
      "{",
      "7",
      "null",
      "[]",
      '{"monstera":"x"}',
      '{"monstera":-1,"helecho":3.5,"nada":7,"cuna":0}',
    ])
      expect(acc.leerCuaderno(t), String(t)).toEqual({});
    expect(acc.leerCuaderno('{"potus":255,"monstera":2,"cuna":8}')).toEqual({ potus: 7, monstera: 2 });
  });
});

describe("recorrido", () => {
  let hizo: string[] = [];
  const nota =
    (n: string) =>
    (...a: unknown[]): void => {
      hizo.push(`${n}(${a.map((x) => String(x)).join()})`);
    };
  const falso = new Proxy(
    {},
    {
      get: (_, k) =>
        k === "sonido"
          ? new Proxy({}, { get: (_q, s) => nota(`sonido.${String(s)}`) })
          : k === "pegado"
            ? false
            : nota(String(k)),
    },
  ) as Mundo;
  beforeEach(() => {
    useTienda.setState({ ...deInicio, fase: "lista", cuaderno: {}, carro: [] }, true);
    acc.conectar(falso);
    hizo = [];
  });

  it("se abre por comprar y no se anota nada hasta que se quiere conocer", () => {
    acc.verDeCerca("monstera");
    expect(ve()).toMatchObject({ ficha: "monstera", pestana: "comprar", parte: 0, cuaderno: {} });
    acc.cambiarPestana("conocer");
    expect(ve().cuaderno).toEqual({ monstera: 1 });
  });
  it("al ver la última parte queda conocida, y suena una sola vez", () => {
    acc.verDeCerca("monstera");
    acc.cambiarPestana("conocer");
    acc.verParte(2);
    expect(conocida(ve().cuaderno, "monstera")).toBe(false);
    acc.verParte(1);
    expect(conocida(ve().cuaderno, "monstera")).toBe(true);
    acc.verParte(0);
    acc.verParte(1);
    expect(hizo.filter((h) => h.startsWith("sonido.bien"))).toHaveLength(1);
    expect(hizo).toContain("mirarParte(ventanas)");
    const { parte, cuaderno } = ve();
    acc.verParte(9);
    acc.verParte(-1);
    expect(ve().parte).toBe(parte);
    expect(ve().cuaderno).toBe(cuaderno);
  });
  it("al abrir otra planta se empieza sana y por el principio, en la misma pestaña", () => {
    acc.verDeCerca("monstera");
    acc.cambiarPestana("cuidar");
    acc.enfermar("sed");
    acc.verDeCerca("potus");
    expect(ve()).toMatchObject({ ficha: "potus", pestana: "cuidar", parte: 0, mal: null, curada: null, prueba: null });
  });
  it("descuidarla lleva a cuidar; curarla dice de qué", () => {
    acc.verDeCerca("fitonia");
    acc.cambiarPestana("conocer");
    acc.enfermar("sed");
    expect(ve()).toMatchObject({ pestana: "cuidar", mal: "sed", curada: null });
    acc.enfermar("ahogo");
    expect(ve()).toMatchObject({ mal: "ahogo", curada: null });
    acc.enfermar(null);
    expect(ve()).toMatchObject({ mal: null, curada: "ahogo" });
    expect(hizo.filter((h) => h.startsWith("enfermar"))).toEqual([
      "enfermar(sed)",
      "enfermar(ahogo)",
      "enfermar(null)",
    ]);
  });
  it("al salir de cuidar vuelve a estar sana", () => {
    acc.verDeCerca("fitonia");
    acc.enfermar("sed" as Mal);
    hizo = [];
    acc.cambiarPestana("comprar");
    expect(ve()).toMatchObject({ mal: null, curada: null });
    expect(hizo).toContain("enfermar(null)");
  });
  it("un experimento termina al pasar a otra parte", () => {
    acc.verDeCerca("calathea");
    acc.cambiarPestana("conocer");
    acc.verParte(1);
    acc.probar("noche");
    expect(ve().prueba).toBe("noche");
    expect(hizo.slice(-2)).toEqual(["probar(noche)", "mirarParte(null,false)"]);
    acc.verParte(2);
    expect(ve().prueba).toBeNull();
    expect(hizo).toContain("probar(null)");
  });
  it("lo que se pide mientras la planta viene en camino se hace al llegar", () => {
    acc.verDeCerca("monstera");
    acc.enfermar("sed");
    hizo = [];
    acc.avisosDelMundo.enMano("monstera");
    expect(hizo).toEqual(["enfermar(sed)"]);
    acc.verDeCerca("monstera");
    acc.cambiarPestana("conocer");
    acc.verParte(2);
    hizo = [];
    acc.avisosDelMundo.enMano("monstera");
    expect(hizo).toEqual(["mirarParte(trepa)"]);
  });
  it("con una pista se busca hasta dar con ella", () => {
    for (let i = 0; i < 40; i++) {
      acc.darPista();
      const { busca } = ve();
      expect(seConoce(busca!)).toBe(true);
      acc.darPista();
      expect(ve().busca).not.toBe(busca);
    }
    const busca = ve().busca!,
      otra = plantas.find((s) => s.id !== busca)!.id;
    acc.verDeCerca(otra);
    expect(ve()).toMatchObject({ busca, aviso: { texto: "No es esta" } });
    acc.cerrarFicha();
    expect(ve().busca).toBe(busca);
    acc.verDeCerca(busca);
    expect(ve()).toMatchObject({ busca: null, pestana: "conocer", ficha: busca, cuaderno: { [busca]: 1 } });
    expect(ve().aviso!.texto).toContain(producto(busca).nombre);
  });
  it("quien se rinde la ve", () => {
    acc.darPista();
    const busca = ve().busca!;
    acc.mostrarla();
    expect(ve()).toMatchObject({ busca: null, ficha: busca, pestana: "conocer", aviso: null });
    expect(hizo).toContain(`abrir(${busca})`);
  });
  it("con todas conocidas ya no quedan pistas, y la última se repite si es la única", () => {
    const todas = Object.fromEntries(plantas.map((s) => [s.id, TODO(s.id)]));
    useTienda.setState({ cuaderno: { ...todas, cuna: 1 } });
    acc.darPista();
    expect(ve().busca).toBe("cuna");
    acc.darPista();
    expect(ve().busca).toBe("cuna");
    useTienda.setState({ cuaderno: todas });
    acc.darPista();
    expect(ve()).toMatchObject({ busca: null, aviso: { texto: "Ya las conoces todas" } });
  });
  it("cosechar un cultivo lo anota", () => {
    for (const c of LISTA) {
      expect(acc.avisosDelMundo.cosecho(c)).toBe(true);
      expect(conocida(ve().cuaderno, c), c).toBe(true);
    }
    expect(cuantasConoce(ve().cuaderno)).toBe(4);
    expect(saber("papa")!.partes).toHaveLength(1);
  });
  it("sin 3D se lee todo de una vez y queda anotada", () => {
    acc.conectar(null);
    useTienda.setState({ fase: "plana" });
    acc.conocer("hortensia");
    expect(ve()).toMatchObject({ ficha: "hortensia", pestana: "conocer" });
    expect(conocida(ve().cuaderno, "hortensia")).toBe(true);
    acc.cambiarPestana("cuidar");
    acc.cerrarFicha();
    expect(ve().invita).toBe(false);
  });
});
