import { describe, expect, it } from "vitest";
import { type Punto, Suelo } from "../src/choques";
import { Jugador } from "../src/jugador";
import { Rejilla } from "../src/ruta";

/* dos salas que comparten un trecho: la segunda está corrida y girada un cuarto de vuelta */
const G = Math.PI / 2,
  O = { x: 0.65, z: -13.9 },
  fuera = (x: number, z: number): Punto => ({ x: O.x + x * Math.cos(G) + z * Math.sin(G), z: O.z - x * Math.sin(G) + z * Math.cos(G) }),
  dentro = (x: number, z: number): Punto => {
    const a = x - O.x,
      b = z - O.z;
    return { x: a * Math.cos(G) - b * Math.sin(G), z: a * Math.sin(G) + b * Math.cos(G) };
  },
  nuevo = (): Jugador => {
    const s = new Suelo({ x0: -30, x1: 30, z0: -30, z1: 30 }, [], 0.32);
    return new Jugador(s, new Rejilla(s, 1), { x: 1.2, z: -6, giro: 0.2, alto: 1.66, atras: 0, inclina: -0.2, quieto: false });
  };

describe("pasar de una sala a otra", () => {
  it("ida y vuelta de medidas", () => {
    const p = dentro(1.7, -8),
      q = fuera(p.x, p.z);
    expect(q.x).toBeCloseTo(1.7, 9);
    expect(q.z).toBeCloseTo(-8, 9);
  });
  it.each([false, true])("quien cruza anda igual que quien no cruzó (de lejos: %s)", (lejos) => {
    const uno = nuevo(),
      a = nuevo(),
      b = nuevo();
    uno.lejos = a.lejos = lejos;
    uno.mira = a.mira = -0.5;
    for (let i = 0; i < 40; i++) for (const j of [uno, a]) j.paso(1 / 60, [1, 0.4, 0, false]);
    b.seguirA(a, dentro, -G);
    for (let i = 0; i < 60; i++) {
      uno.paso(1 / 60, [1, i < 30 ? 0.4 : -1, 0, i > 40]);
      b.paso(1 / 60, [1, i < 30 ? 0.4 : -1, 0, i > 40]);
      const p = fuera(b.p.x, b.p.z);
      expect(Math.hypot(p.x - uno.p.x, p.z - uno.p.z)).toBeLessThan(1e-9);
      expect(Math.sin(b.giro + G - uno.giro)).toBeCloseTo(0, 9);
      expect(Math.sin(b.cuerpo + G - uno.cuerpo)).toBeCloseTo(0, 9);
      expect(b.mira).toBe(uno.mira);
    }
  });
});
