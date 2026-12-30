import { readFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { describe, expect, it } from "vitest";
import { sembrar } from "../src/escena/paisaje";
import { levantar } from "../src/escena/pueblo";
import { CALLE, type Casa, EN_CALLE, JARDINERAS, SUELTAS, VEREDAS, aCasa, afuera, camino, rio } from "../src/escena/valle";

const PISOS = [...Object.values(CALLE), ...VEREDAS],
  /** la fachada toca la vereda: solo cuenta lo que entra */ ROCE = 0.02,
  pisa = (x: number, z: number): boolean => PISOS.some(([a, b, c, d]) => x > a + ROCE && x < c - ROCE && z > b + ROCE && z < d - ROCE),
  /** metros hasta el empedrado o la vereda más cercana */ alPiso = (x: number, z: number): number => Math.min(...PISOS.map(([a, b, c, d]) => Math.hypot(Math.max(a - x, 0, x - c), Math.max(b - z, 0, z - d)))),
  /** puntos del contorno de una casa */ contorno = ([x, z, g, w, d]: Casa): [number, number][] => {
    const P: [number, number][] = [];
    for (let i = 0; i <= 10; i++)
      for (const [u, v] of [[i / 5 - 1, -1], [i / 5 - 1, 1], [-1, i / 5 - 1], [1, i / 5 - 1]] as const) {
        const a = (u * w) / 2,
          b = (v * d) / 2;
        P.push([x + a * Math.cos(g) + b * Math.sin(g), z - a * Math.sin(g) + b * Math.cos(g)]);
      }
    return P;
  };

describe("el pueblo", () => {
  it("ninguna casa pisa la calle, las veredas, la plaza, el camino ni el río", () => {
    for (const c of [...EN_CALLE, ...SUELTAS])
      for (const [x, z] of contorno(c)) {
        expect(pisa(x, z), `casa en ${c[0]}, ${c[1]}`).toBe(false);
        expect(Math.abs(z - camino(x)), `casa en ${c[0]}, ${c[1]}`).toBeGreaterThan(2);
        expect(Math.abs(z - rio(x))).toBeGreaterThan(4);
        expect(afuera(x, z)).toBeGreaterThan(1);
      }
  });
  it("las veredas quedan libres: los árboles van en el campo o en su jardinera", () => {
    const M = sembrar(false).filter((m) => m[3] > 0.95);
    expect(M.length).toBeGreaterThan(500);
    let enPlaza = 0;
    for (const [x, , z] of M) {
      if (JARDINERAS.some(([a, b]) => a === x && b === z)) enPlaza++;
      else expect(alPiso(x, z), `árbol en ${x}, ${z}`).toBeGreaterThan(0.4);
      expect(aCasa(x, z), `árbol en ${x}, ${z}`).toBeGreaterThan(1);
    }
    expect(enPlaza).toBe(JARDINERAS.length);
  });
  it("la luz horneada es la de este pueblo", () => {
    const { pos, puntas } = levantar(false).calle.crudo(),
      luz = gunzipSync(readFileSync(new URL("../public/recursos/pueblo_luz.bin", import.meta.url)));
    expect(puntas.reduce((s, p) => s + p, 0) * 3).toBe(pos.length);
    expect(luz.length, "cambió el pueblo: hornea otra vez, ver arte/README.md").toBe(pos.length);
  });
});
