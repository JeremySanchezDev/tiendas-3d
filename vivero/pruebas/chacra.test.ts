import { describe, expect, it } from "vitest";
import { Suelo } from "@motor/choques";
import { Campo } from "@motor/tierra";
import { type IdTierra, PIEZAS, tierra, tierraDe, TIERRAS } from "../src/datos/chacra";
import { CUERPO, medidas } from "../src/datos/plano";
import { existe, producto } from "../src/datos/productos";
import { REGLAS_CHACRA } from "../src/escena/chacra";
import { ANDEN, CAMELLON, CAMPO, ENTRE, FONDO, HOYA, LARGO, LINDE, lomo, MUESTRAS, nivel, obstaculosDe, perfil, sembrable, SURCOS } from "../src/escena/paraje";
import { FORMA, SEMILLA } from "../src/huerto/formas";
import { type Cultivo, CULTIVOS, Parcela } from "../src/huerto/parcela";

const TODOS = Object.keys(CULTIVOS) as Cultivo[];
describe("las tres tierras", () => {
  it("cada cultivo tiene su tierra, su forma y una canasta que se puede comprar", () => {
    expect(TIERRAS.map((t) => t.id)).toEqual(["costa", "sierra", "selva"]);
    expect(TIERRAS.flatMap((t) => t.cultivos).sort()).toEqual([...TODOS].sort());
    for (const c of TODOS) {
      expect(tierra(tierraDe(c)).cultivos).toContain(c);
      expect(FORMA[c].cuantos, c).toBeGreaterThan(0);
      expect(SEMILLA[c].n, c).toBeGreaterThan(0);
      expect(medidas.plantas[c], c).toBeDefined();
      expect(existe(CULTIVOS[c].producto), c).toBe(true);
      expect(producto(CULTIVOS[c].producto).precio, c).toBeGreaterThan(0);
    }
  });
  it("cada pieza está en su tierra y se llega a ella caminando", () => {
    for (const id of ["costa", "sierra", "selva"] as IdTierra[]) {
      const S = new Suelo(LINDE, obstaculosDe(id), CUERPO);
      expect(MUESTRAS[id].map((m) => m.id).sort()).toEqual(
        Object.entries(PIEZAS)
          .filter(([, p]) => p.tierra === id)
          .map(([k]) => k)
          .sort(),
      );
      for (const m of MUESTRAS[id]) expect(S.holgura(m.desde.x, m.desde.z), m.id).toBeGreaterThanOrEqual(0);
    }
  });
});
describe("el terreno", () => {
  const TIERRA = ["costa", "sierra", "selva"] as const;
  it("se une sin escalón al suelo de alrededor", () => {
    for (const id of TIERRA) {
      const h = perfil(id);
      for (let a = 0; a <= LARGO; a += 0.25)
        for (const b of [0, FONDO]) expect(h(a, b) - nivel(id, CAMPO.x0 + b), `${id} ${a} ${b}`).toBeCloseTo(0, 5);
      for (let b = 0; b <= FONDO; b += 0.1)
        for (const a of [0, LARGO]) expect(h(a, b) - nivel(id, CAMPO.x0 + b), `${id} ${a} ${b}`).toBeCloseTo(0, 5);
    }
    expect(CAMPO.x1).toBeLessThan(LINDE.x1);
  });
  it("cada región tiene la forma que le dieron sus culturas", () => {
    const [costa, sierra, selva] = TIERRA.map(perfil) as [ReturnType<typeof perfil>, ReturnType<typeof perfil>, ReturnType<typeof perfil>],
      q = HOYA.puquio;
    expect(costa(lomo(3), 3)).toBeLessThan(-0.4);
    expect(costa(q.a, q.b)).toBeLessThan(-1);
    const [m, n] = ANDEN.muros;
    [1.2, (m + n) / 2, 6].forEach((b, k) => expect(sierra(1.25, b)).toBeCloseTo(k * ANDEN.alto + 0.05, 1));
    for (let k = 1; k < 6; k++) {
      expect(selva(k * CAMELLON.cada, 3)).toBeLessThan(CAMELLON.agua - 0.08);
      expect(selva(k * CAMELLON.cada + ENTRE / 2, 3)).toBeGreaterThan(0.12);
    }
  });
  it("desde la entrada se camina a toda la chacra, también a los tres andenes", () => {
    for (const id of TIERRA) {
      const S = new Suelo(LINDE, obstaculosDe(id), CUERPO),
        P = 0.15,
        clave = (i: number, j: number): string => `${i},${j}`,
        cola: [number, number][] = [[Math.round(-5.1 / P), 0]],
        vistos = new Set([clave(...cola[0]!)]);
      while (cola.length) {
        const [i, j] = cola.pop()!;
        for (const [u, v] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
          const k = clave(i + u, j + v);
          if (vistos.has(k) || S.holgura((i + u) * P, (j + v) * P) < 0.004) continue;
          vistos.add(k);
          cola.push([i + u, j + v]);
        }
      }
      const llega = (x: number, z: number): boolean =>
        [0, 1].some((u) => [0, 1].some((v) => vistos.has(clave(Math.floor(x / P) + u, Math.floor(z / P) + v))));
      for (const m of MUESTRAS[id]) expect(llega(m.desde.x, m.desde.z), m.id).toBe(true);
      for (const z of [-3, 0, 3]) for (const x of [-2.6, 0.2, 2.7]) if (id !== "costa" || x !== 0.2 || z !== 3) expect(llega(x, z), `${id} ${x} ${z}`).toBe(true);
    }
  });
  it("por las gradas se sube sin saltos", () => {
    const h = perfil("sierra");
    for (let b = 0.4; b < FONDO - 0.5; b += 0.02) expect(Math.abs(h(5, b + 0.02) - h(5, b)), String(b)).toBeLessThan(0.13);
  });
  it("lo que se puede sembrar está en alto, seco y al alcance", () => {
    for (const id of TIERRA) {
      const S = new Suelo(LINDE, obstaculosDe(id), CUERPO);
      let n = 0;
      for (let k = 0; k < SURCOS; k++)
        for (let b = 0.4; b < FONDO - 0.4; b += 0.2) {
          const a = (k + 0.5) * ENTRE;
          if (!sembrable(id, a, b)) continue;
          n++;
          expect(perfil(id)(a, b), `${id} ${a} ${b}`).toBeGreaterThan(id === "costa" ? -0.52 : 0);
          /* desde algún lado se llega con la lampa */
          expect(
            Array.from({ length: 12 }, (_, i) => S.holgura(CAMPO.x0 + b + Math.cos((i * Math.PI) / 6) * 0.7, CAMPO.z0 + a + Math.sin((i * Math.PI) / 6) * 0.7)).some((x) => x >= 0.004),
            `${id} ${a} ${b}`,
          ).toBe(true);
        }
      expect(n, id).toBeGreaterThan(130);
    }
  });
  it("un muro o una cuesta de la propia tierra no se derrumba al cavar cerca", () => {
    const c = new Campo(156, 108, LARGO, FONDO, perfil("sierra"), 0.1, 12),
      b = ANDEN.muros[0] + 0.24,
      antes = c.altura(2.36, ANDEN.muros[0] + 0.06);
    c.cavar(2.08, b, 0.115, 0.1, 0.1);
    for (let i = 0; i < 240; i++) c.paso(1 / 60);
    expect(c.altura(2.36, ANDEN.muros[0] + 0.06)).toBeCloseTo(antes, 3);
    expect(c.altura(2.36, ANDEN.muros[0] - 0.3)).toBeLessThan(0.1);
  });
  it("trabajado por franjas llega a lo mismo que de una vez", () => {
    const uno = new Campo(60, 40, LARGO, FONDO, perfil("sierra"), 0.1),
      doce = new Campo(60, 40, LARGO, FONDO, perfil("sierra"), 0.1, 12);
    for (const c of [uno, doce]) {
      c.mojar(5, 3, 0.6, 0.6);
      for (let i = 0; i < 1200; i++) c.paso(1 / 60);
    }
    expect(doce.humedad(5, 3)).toBeCloseTo(uno.humedad(5, 3), 1);
  });
});
describe("la parcela de la chacra", () => {
  it("usa sus propias distancias y su propio tope", () => {
    const p = new Parcela(LARGO, FONDO, () => 0.5, REGLAS_CHACRA);
    expect(typeof p.cavar(5, 3)).toBe("object");
    let n = 1;
    for (let a = 1; a < LARGO - 0.9; a += 0.9)
      for (let b = 0.9; b < FONDO - 0.9; b += 0.9) if (typeof p.cavar(a, b) === "object") n++;
    expect(p.matas).toHaveLength(n);
    for (const x of p.matas)
      for (const y of p.matas)
        if (x.id < y.id) expect(Math.hypot(x.a - y.a, x.b - y.b)).toBeGreaterThan(REGLAS_CHACRA.separa - 0.01);
    expect(n).toBeLessThanOrEqual(REGLAS_CHACRA.tope);
    expect(p.cavar(9, 6.2)).toBe("lleno");
  });
});
