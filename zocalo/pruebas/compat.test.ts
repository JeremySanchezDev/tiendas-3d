import { describe, expect, it } from "vitest";
import { type Choque, consumo, costo, encaja, faltan, revisar, sugerir, sumar, type Uso } from "../src/datos/compat";
import {
  CATEGORIAS,
  datos,
  filtrar,
  MARCAS,
  ORDEN,
  type Producto,
  PRODUCTOS,
  producto,
  resumen,
  SIN_FILTRO,
} from "../src/datos/productos";
const L = (...ids: string[]): Producto[] => ids.map(producto),
  reglas = (C: Choque[], n: Choque["nivel"]): string[] =>
    C.filter((c) => c.nivel === n)
      .map((c) => c.regla)
      .sort();
const BUENA = ["kuntur-5", "pacha-b65m", "yachay-d5-32", "wayra-torre", "inti-60", "yachay-m2-1", "qori-650", "rumi-m"];

describe("compatibilidad", () => {
  it("un equipo bien elegido no tiene quejas", () => {
    expect(revisar(L(...BUENA))).toEqual([]);
    expect(faltan(L(...BUENA))).toEqual([]);
  });
  it("sin piezas o con una sola no hay choques", () => {
    expect(revisar([])).toEqual([]);
    for (const p of PRODUCTOS) expect(reglas(revisar([p]), "error"), p.id).toEqual([]);
  });
  it("cada regla salta con su caso y solo con él", () => {
    const caso = (cambia: Record<string, string>, extra: string[] = []): Producto[] =>
      L(...BUENA.map((x) => cambia[x] ?? x), ...extra);
    expect(reglas(revisar(caso({ "kuntur-5": "puma-7" })), "error")).toEqual(["zocalo"]);
    expect(reglas(revisar(caso({ "yachay-d5-32": "yachay-d4-16" })), "error")).toEqual(["memoria"]);
    expect(reglas(revisar(caso({}, ["yachay-d5-64"])), "error")).toEqual(["ranuras"]);
    expect(reglas(revisar(caso({ "pacha-b65m": "pacha-x67" })), "error")).toEqual(["tamano"]);
    expect(reglas(revisar(caso({ "inti-60": "inti-90", "qori-650": "qori-850" })), "error")).toEqual(["largo"]);
    expect(reglas(revisar(caso({ "wayra-torre": "wayra-baja" })), "error")).toEqual(["anclaje"]);
    expect(reglas(revisar(caso({ "inti-60": "inti-70", "qori-650": "qori-450" })), "aviso")).toEqual(["margen"]);
    expect(
      reglas(revisar(caso({ "inti-60": "inti-90", "rumi-m": "rumi-xl", "qori-650": "qori-450" })), "error"),
    ).toEqual(["potencia"]);
    expect(reglas(revisar(caso({}, ["yachay-m2-2", "yachay-m2-1"])), "error")).toEqual(["m2"]);
    expect(reglas(revisar(caso({}, ["yachay-sata", "yachay-sata", "yachay-sata"])), "error")).toEqual(["bahias"]);
    expect(reglas(revisar(caso({ "qori-650": "qori-600s" })), "aviso")).toEqual(["fuente"]);
    const mini = L(
      "puma-3",
      "pacha-b76i",
      "yachay-d5-32",
      "wayra-torre",
      "inti-50",
      "yachay-m2-1",
      "qori-450",
      "rumi-mini",
    );
    expect(reglas(revisar(mini), "error")).toEqual(["alto", "fuente"]);
    expect(reglas(revisar(mini), "aviso")).toEqual(["velocidad"]);
    expect(reglas(revisar(L("wayra-agua", "rumi-mini")), "error")).toEqual(["radiador"]);
    expect(reglas(revisar(L("puma-7", "wayra-baja")), "aviso")).toEqual(["calor"]);
    expect(reglas(revisar(L("puma-3")), "aviso")).toEqual(["imagen"]);
    expect(revisar(L("puma-3", "inti-50"))).toEqual([]);
  });
  it("los errores van antes que los avisos y dicen qué hacer", () => {
    const C = revisar(L("puma-7", "pacha-b65m", "wayra-baja", "yachay-d4-32", "qori-450", "inti-90"));
    expect(C.length).toBeGreaterThan(3);
    const n = C.map((c) => c.nivel);
    expect(n.lastIndexOf("error")).toBeLessThan(n.includes("aviso") ? n.indexOf("aviso") : 99);
    for (const c of C) {
      expect(c.texto).toMatch(/\.$/);
      expect(c.arreglo).toMatch(/^[A-ZÚ].*\.$/);
      expect(c.piezas.length).toBeGreaterThan(0);
      expect(c.texto).not.toMatch(/undefined|NaN/);
    }
  });
  it("encaja mira solo a la pieza nueva y cuenta con que reemplaza a la de su tipo", () => {
    expect(encaja(producto("kuntur-9"), L("puma-3", "pacha-b65m", "yachay-d4-16")).map((c) => c.regla)).toEqual([]);
    expect(encaja(producto("puma-7"), L("kuntur-5", "pacha-b65m")).map((c) => c.regla)).toEqual(["zocalo"]);
  });
  it("sumar reemplaza lo que va de a uno y respeta los topes", () => {
    const a = sumar(L("puma-3", "pacha-b76m"), producto("puma-7"));
    expect(a.map((p) => p.id)).toEqual(["pacha-b76m", "puma-7"]);
    let d = L();
    for (let i = 0; i < 9; i++) d = sumar(d, producto("yachay-sata"));
    expect(d).toHaveLength(CATEGORIAS.disco.tope);
  });
  it("faltan dice lo justo para encender", () => {
    expect(faltan([])).toEqual(["cpu", "placa", "ram", "frio", "disco", "fuente", "gabinete"]);
    expect(faltan(L("puma-3"))).toContain("gpu");
    expect(faltan(L("kuntur-5"))).not.toContain("gpu");
  });
  it("el consumo crece con las piezas", () => {
    expect(consumo([])).toBe(0);
    expect(consumo(L("kuntur-9", "inti-90"))).toBeGreaterThan(consumo(L("kuntur-5", "inti-90")));
    expect(consumo(L("kuntur-9", "inti-90"))).toBeLessThan(620);
  });
});
describe("catálogo de piezas", () => {
  it("toda pieza cabe en al menos un equipo completo sin errores", () => {
    const de = (c: string): Producto[] => PRODUCTOS.filter((p) => p.categoria === c),
      sirve = new Set<string>();
    for (const c of de("cpu"))
      for (const p of de("placa")) {
        if (reglas(revisar([c, p]), "error").length) continue;
        for (const g of de("gabinete"))
          for (const r of de("ram")) {
            if (reglas(revisar([c, p, g, r]), "error").length) continue;
            for (const f of de("frio"))
              for (const v of de("gpu")) {
                if (reglas(revisar([c, p, g, r, f, v]), "error").length) continue;
                for (const d of de("disco"))
                  for (const w of de("fuente")) {
                    const E = [c, p, g, r, f, v, d, w];
                    if (!reglas(revisar(E), "error").length) for (const x of E) sirve.add(x.id);
                  }
              }
          }
      }
    expect(PRODUCTOS.filter((p) => !sirve.has(p.id)).map((p) => p.id)).toEqual([]);
  });
  it("cada una tiene todo escrito y sin repetir identificador", () => {
    expect(new Set(PRODUCTOS.map((p) => p.id)).size).toBe(PRODUCTOS.length);
    for (const p of PRODUCTOS) {
      expect(MARCAS[p.nombre.split(" ")[0]!], p.nombre).toBeTruthy();
      expect(p.precio).toBeGreaterThan(0);
      expect(p.intro).toMatch(/\.$/);
      expect(p.consejo).toMatch(/\.$/);
      expect(datos(p).length).toBeGreaterThan(1);
      expect(resumen(p).length, p.id).toBeLessThan(26);
      for (const [a, b] of datos(p)) expect(`${a} ${b}`).not.toMatch(/undefined|NaN/);
    }
    for (const c of ORDEN) expect(PRODUCTOS.filter((p) => p.categoria === c).length, c).toBeGreaterThanOrEqual(3);
  });
  it("busca sin tildes, por medida y por tipo", () => {
    const b = (texto: string): string[] => filtrar({ ...SIN_FILTRO, texto }).map((p) => p.id);
    expect(b("grafica")).toEqual(["inti-50", "inti-60", "inti-70", "inti-90"]);
    expect(b("am5")).toEqual(expect.arrayContaining(["kuntur-5", "pacha-x67", "wayra-torre"]));
    expect(b("ddr4")).toEqual(expect.arrayContaining(["pacha-b76m", "yachay-d4-16"]));
    expect(b("xyz")).toEqual([]);
  });
});
describe("ármala por mí", () => {
  it("propone equipos completos, sin choques y dentro del presupuesto", () => {
    for (const uso of ["estudio", "juegos", "crear"] as Uso[])
      for (const tope of [2500, 3500, 5000, 8000, 14000]) {
        const E = sugerir(uso, tope);
        if (!E) {
          expect(tope, uso).toBeLessThan(3600);
          continue;
        }
        expect(costo(E)).toBeLessThanOrEqual(tope);
        expect(revisar(E), `${uso} ${tope}`).toEqual([]);
        expect(faltan(E)).toEqual([]);
      }
  });
  it("con más dinero nunca propone algo peor para jugar", () => {
    let antes = 0;
    for (const t of [3500, 4500, 6000, 9000, 14000]) {
      const g = sugerir("juegos", t)?.find((p) => p.categoria === "gpu");
      const n = g ? g.rinde[0] : 0;
      expect(n).toBeGreaterThanOrEqual(antes);
      antes = n;
    }
    expect(antes).toBe(10);
  });
  it("avisa cuando no alcanza", () => {
    expect(sugerir("juegos", 900)).toBeNull();
  });
});
