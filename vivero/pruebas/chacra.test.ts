import { describe, expect, it } from "vitest";
import { Suelo } from "@motor/choques";
import { Campo } from "@motor/tierra";
import { type IdTierra, PIEZAS, tierra, tierraDe, TIERRAS } from "../src/datos/chacra";
import { CUERPO, medidas } from "../src/datos/plano";
import { existe, producto } from "../src/datos/productos";
import { REGLAS_CHACRA } from "../src/escena/chacra";
import { CAMPO, FONDO, LARGO, LINDE, lomo, MUESTRAS, obstaculosDe, surcos, SURCOS } from "../src/escena/paraje";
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
  it("va en surcos y se une sin escalón al suelo de alrededor", () => {
    for (let k = 0; k < SURCOS; k++) {
      const a = lomo((k + 0.3) * (LARGO / SURCOS));
      if (k > 0 && k < SURCOS - 1)
        expect(surcos(a, FONDO / 2) - surcos(a + LARGO / SURCOS / 2, FONDO / 2)).toBeGreaterThan(0.05);
    }
    for (let a = 0; a <= LARGO; a += 0.5) {
      expect(Math.abs(surcos(a, 0))).toBeLessThan(1e-6);
      expect(Math.abs(surcos(a, FONDO))).toBeLessThan(1e-6);
    }
    expect(CAMPO.x1).toBeLessThan(LINDE.x1);
  });
  it("trabajado por franjas llega a lo mismo que de una vez", () => {
    const uno = new Campo(60, 40, LARGO, FONDO, surcos, 0.1),
      doce = new Campo(60, 40, LARGO, FONDO, surcos, 0.1, 12);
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
