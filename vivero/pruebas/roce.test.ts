import { describe, expect, it } from "vitest";
import { ALCANCE, aparta, type Choque, Roce } from "@motor/roce";
import { ZONAS } from "../src/datos/plano";
import { hoja } from "../src/escena/reja";

const cuerpo = (x: number, z: number): Choque => ({ x, z, r: 0.3, alto: 1.86, mece: true });
const correr = (r: Roce, s: number, L: Choque[]): void => {
  for (let i = 0; i < s * 60; i++) r.paso(1 / 60, L);
};

describe("las hojas chocan con quien pasa", () => {
  it("ninguna queda dentro del cuerpo, y las de más adentro no se cruzan con las de afuera", () => {
    let antes = 0;
    for (let l = 0; l < 0.3 * ALCANCE + 0.1; l += 0.01) {
      const queda = l + aparta(l, 0.3);
      expect(queda).toBeGreaterThanOrEqual(0.3 - 1e-9);
      expect(queda).toBeGreaterThan(antes);
      antes = queda;
    }
  });
  it("se apartan hacia afuera mientras se las toca", () => {
    const r = new Roce();
    correr(r, 0.5, [cuerpo(3, 2)]);
    expect(r.en(3.2, 2)[0]).toBeGreaterThan(0.12);
    expect(r.en(2.8, 2)[0]).toBeLessThan(-0.12);
    expect(r.en(3, 2.2)[1]).toBeGreaterThan(0.12);
    expect(r.en(4.5, 2)).toEqual([0, 0]);
  });
  it("al soltarlas se pasan de largo, oscilan y se quedan quietas en su sitio", () => {
    const r = new Roce(),
      lejos = [cuerpo(3, 3.5)];
    correr(r, 0.5, [cuerpo(3, 2)]);
    let min = 0;
    for (let i = 0; i < 60; i++) {
      r.paso(1 / 60, lejos);
      min = Math.min(min, r.en(3.2, 2)[0]);
    }
    expect(min).toBeLessThan(-0.03);
    correr(r, 5, lejos);
    expect(r.en(3.2, 2)).toEqual([0, 0]);
  });
  it("con menos movimiento vuelven sin balancearse", () => {
    const r = new Roce();
    r.quieto = true;
    correr(r, 0.5, [cuerpo(3, 2)]);
    for (let i = 0; i < 120; i++) {
      r.paso(1 / 60, [cuerpo(3, 3.5)]);
      expect(r.en(3.2, 2)[0]).toBeGreaterThan(-0.005);
    }
  });
  it("aguanta un fotograma muy largo y un salto de sitio sin dispararse", () => {
    const r = new Roce();
    for (let i = 0; i < 200; i++) {
      r.paso(i % 7 ? 0.016 : 0.5, [cuerpo((i * 1.37) % 9, (i * 0.71) % 5)]);
      for (let x = 0; x < 8; x += 0.5) for (const v of r.en(x, 1)) expect(Math.abs(v)).toBeLessThanOrEqual(0.5);
    }
  });
});
describe("rejas de las zonas", () => {
  for (const z of ZONAS)
    it(`la hoja de la ${z.id} mide lo justo y no tiene puntos rotos`, () => {
      const largo = z.puerta.ancho / 2 - 0.145,
        g = hoja(largo, z.id, z.color);
      g.computeBoundingBox();
      const b = g.boundingBox!;
      expect(b.max.z).toBeLessThanOrEqual(largo + 0.001);
      expect(b.min.y).toBeGreaterThan(0.05);
      expect(b.max.y).toBeLessThan(2.45);
      expect([...g.attributes.position!.array].every(Number.isFinite)).toBe(true);
      expect(g.attributes.position!.count / 3).toBeLessThan(4000);
    });
});
