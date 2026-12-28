import { describe, expect, it } from "vitest";
import { tapa } from "../src/lejos";

const c = { x: 0, z: 0 },
  p = { x: 0, z: 2.4 };
describe("quien pasa por delante de la cámara", () => {
  it("se aparta de la vista si queda entre la cámara y quien visita", () => {
    for (const z of [0.7, 1.2, 1.7]) expect(tapa(c, p, { x: 0.1, z })).toBe(1);
  });
  it("se queda entero al lado, detrás de la cámara o más allá de quien visita", () => {
    for (const q of [
      { x: 0.9, z: 1.2 },
      { x: 0, z: -0.6 },
      { x: 0, z: 2.6 },
      { x: 0.2, z: 5 },
    ])
      expect(tapa(c, p, q)).toBe(0);
  });
  it("va y vuelve poco a poco, sin saltos", () => {
    let antes = tapa(c, p, { x: -1.2, z: 1.3 });
    for (let x = -1.2; x < 1.2; x += 0.02) {
      const k = tapa(c, p, { x, z: 1.3 });
      expect(Math.abs(k - antes)).toBeLessThan(0.16);
      antes = k;
    }
  });
  it("no hace nada en primera persona", () => expect(tapa(c, c, { x: 0, z: 0.4 })).toBe(0));
});
