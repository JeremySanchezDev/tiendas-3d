import { describe, expect, it } from "vitest";
import { Campo } from "@motor/tierra";
import { CULTIVOS, LISTA, Parcela, REGLAS } from "../src/huerto/parcela";
import { existe } from "../src/datos/productos";

const nueva = (): Parcela => new Parcela(2.5, 0.77, () => 0.5);
const pasa = (p: Parcela, s: number): string[] => {
  const L: string[] = [];
  for (let t = 0; t < s; t += 1 / 60) L.push(...p.paso(1 / 60).map((x) => x.que));
  return L;
};
const riega = (p: Parcela, a: number, b: number, s = 1.2): void => {
  for (let t = 0; t < s; t += 1 / 60) p.regar(a, b, 1 / 60);
};

describe("parcela", () => {
  it("lleva una semilla hasta la cosecha", () => {
    const p = nueva();
    expect(p.herramienta).toBe("palita");
    const m = p.cavar(1, 0.4);
    if (typeof m === "string") throw new Error(m);
    expect(p.herramienta).toBe("semillas");
    expect(p.sembrar(m, "maiz")).toBe(true);
    expect(p.sembrar(m, "papa")).toBe(false);
    expect(p.herramienta).toBe("regadera");
    expect(pasa(p, 5)).toEqual([]);
    expect(m.vida).toBe(0);
    riega(p, 1, 0.4);
    expect(m.etapa).toBe("crece");
    expect(pasa(p, 9)).toEqual(["sed"]);
    expect(m.vida).toBeCloseTo(REGLAS.mitad);
    pasa(p, 20);
    expect(m.sed).toBe(1);
    expect(m.vida).toBeCloseTo(REGLAS.mitad);
    riega(p, 1.05, 0.4);
    expect(pasa(p, 9)).toEqual(["madura"]);
    expect(m.sed).toBe(0);
    expect(p.herramienta).toBe("canasta");
    expect(p.cosechar(m)).toBe("maiz");
    expect(p.cosechar(m)).toBeNull();
    expect(pasa(p, 1.2)).toEqual(["fuera"]);
    expect(p.matas).toHaveLength(0);
  });
  it("el ají vuelve a dar en la misma mata", () => {
    const p = nueva(),
      m = p.plantar("aji", 1, 0.4, "madura", 1);
    expect(p.cosechar(m)).toBe("aji");
    expect(m.etapa).toBe("sed");
    expect(m.corte).toBe(1);
    riega(p, 1, 0.4);
    expect(pasa(p, 8)).toEqual(["madura"]);
    expect(m.corte).toBe(0);
    expect(p.cosechar(m)).toBe("aji");
  });
  it("respeta la separación, los bordes y el tope", () => {
    const p = nueva(),
      m = p.cavar(0, 0);
    if (typeof m === "string") throw new Error(m);
    expect(m.a).toBeCloseTo(REGLAS.piedras);
    expect(m.b).toBeCloseTo(REGLAS.margen);
    expect(p.sitio(m.a + 0.02, m.b)).toBe("cerca");
    const q = p.sitio(m.a + 0.2, m.b);
    if (typeof q === "string") throw new Error(q);
    expect(Math.hypot(q.a - m.a, q.b - m.b)).toBeGreaterThanOrEqual(REGLAS.separa - 1e-6);
    let s = 7;
    const azar = (): number => (s = (s * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 4000; i++) p.cavar(azar() * 2.5, azar() * 0.77);
    expect(p.matas.length).toBe(REGLAS.tope);
    expect(p.sitio(1, 0.4)).toBe("lleno");
    for (const x of p.matas) {
      expect(x.a).toBeGreaterThanOrEqual(REGLAS.piedras);
      expect(x.a).toBeLessThanOrEqual(2.5 - REGLAS.piedras);
      expect(x.b).toBeGreaterThanOrEqual(REGLAS.margen);
      expect(x.b).toBeLessThanOrEqual(0.77 - REGLAS.margen + 1e-9);
      for (const y of p.matas)
        if (x !== y) expect(Math.hypot(x.a - y.a, x.b - y.b)).toBeGreaterThanOrEqual(REGLAS.separa - 1e-6);
    }
  });
  it("regar lejos no sirve y la herramienta elegida a mano se respeta", () => {
    const p = nueva(),
      m = p.plantar("quinua", 1, 0.4, "semilla", 0);
    riega(p, 1.4, 0.4, 5);
    expect(m.etapa).toBe("semilla");
    p.fija = "palita";
    expect(p.herramienta).toBe("palita");
  });
  it("cada cultivo se vende en la tienda", () => {
    for (const c of LISTA) expect(existe(CULTIVOS[c].producto)).toBe(true);
  });
});

describe("tierra", () => {
  const campo = (): Campo => new Campo(128, 48, 2.5, 0.77, () => 0.05);
  it("no mueve el borde aunque se cave o se surque pegado a él", () => {
    const c = campo();
    for (const [x, y] of [
      [0.12, 0.12],
      [2.38, 0.65],
      [1.2, 0.12],
      [2.38, 0.12],
    ] as const)
      for (let i = 0; i < 20; i++) c.cavar(x, y, 0.086, 0.01, 0.088);
    for (let x = 0; x < 2.5; x += 0.02) {
      c.surcar(x, 0.02, x + 0.02, 0.02, 0.03, 0.03);
      c.surcar(x, 0.74, x + 0.02, 0.74, 0.03, 0.03);
    }
    for (let t = 0; t < 3; t += 1 / 60) c.paso(1 / 60);
    let mueve = 0;
    for (let j = 0; j < c.nb; j++)
      for (let i = 0; i < c.na; i++)
        if (!i || !j || i === c.na - 1 || j === c.nb - 1)
          mueve = Math.max(mueve, Math.abs(c.alto[j * c.na + i]! - 0.05));
    expect(mueve).toBeLessThan(1e-6);
    expect(c.altura(0.12, 0.12)).toBeLessThan(-0.02);
  });
  const sin = (c: Campo): void => {
    for (const h of c.alto) expect(Number.isFinite(h)).toBe(true);
  };
  it("cavar abre un hoyo y conserva el volumen", () => {
    const c = campo(),
      v = c.volumen();
    for (let i = 0; i < 12; i++) {
      c.cavar(1.2, 0.38, 0.075, 0.012, 0.07);
      c.paso(1 / 60);
    }
    for (let i = 0; i < 200; i++) c.paso(1 / 60);
    expect(c.altura(1.2, 0.38)).toBeLessThan(0.02);
    expect(c.volumen()).toBeCloseTo(v, 5);
    sin(c);
    expect(Math.max(...c.alto)).toBeGreaterThan(0.056);
  });
  it("lo empinado se derrumba hasta un talud natural", () => {
    const c = campo();
    for (let i = 0; i < 10; i++) c.cavar(1.2, 0.38, 0.06, 0.02, 0.09);
    for (let i = 0; i < 400; i++) c.paso(1 / 60);
    let peor = 0;
    for (let j = 1; j < c.nb - 1; j++)
      for (let i = 1; i < c.na - 1; i++) {
        const k = j * c.na + i;
        peor = Math.max(
          peor,
          Math.abs(c.alto[k]! - c.alto[k + 1]!) / c.da,
          Math.abs(c.alto[k]! - c.alto[k + c.na]!) / c.db,
        );
      }
    expect(peor).toBeLessThan(1.15);
  });
  it("surcar también conserva el volumen, incluso junto al borde", () => {
    const c = campo(),
      v = c.volumen();
    for (let i = 0; i < 100; i++) {
      c.surcar(0.02 + i * 0.024, 0.05, 0.02 + (i + 1) * 0.024, 0.05, 0.03, 0.03);
      c.paso(1 / 60);
    }
    sin(c);
    expect(Math.abs(c.volumen() - v) / v).toBeLessThan(1e-4);
  });
  it("el agua se corre a la tierra de al lado sin aparecer de la nada", () => {
    const c = campo(),
      suma = (): number => c.agua.reduce((x, y) => x + y, 0),
      seca = suma();
    for (let i = 0; i < 12; i++) c.mojar(1.2, 0.38, 0.06, 0.08);
    const antes = suma(),
      borde = c.humedad(1.2 + 0.075, 0.38);
    for (let i = 0; i < 60 * 8; i++) c.paso(1 / 60, 0);
    expect(Math.abs(suma() - antes)).toBeLessThan((antes - seca) * 0.02);
    expect(c.humedad(1.2 + 0.075, 0.38)).toBeGreaterThan(borde + 0.05);
  });
  it("el agua oscurece la tierra y se seca hasta su humedad de siempre", () => {
    const c = campo();
    for (let i = 0; i < 30; i++) c.mojar(1, 0.4, 0.06, 0.05);
    expect(c.humedad(1, 0.4)).toBeGreaterThan(0.8);
    expect(c.humedad(2, 0.4)).toBeCloseTo(0.1);
    for (let i = 0; i < 60 * 70; i++) c.paso(1 / 60);
    expect(c.humedad(1, 0.4)).toBeCloseTo(0.1, 2);
  });
});
