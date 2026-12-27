import { describe, expect, it } from "vitest";
import { circ, distancia, rect, Suelo } from "../src/choques";
import { largo, Rejilla } from "../src/ruta";
import { giro } from "../src/suave";
const azar = (s: number) => () => (s = (s * 16807) % 2147483647) / 2147483647;
const sala = { x0: -11, x1: 9, z0: -6.4, z1: 6.4 };
const obs = [
  ...[-5, 0, 5].flatMap((x) => [rect(x, -2.2, 3.05, 1.35), rect(x, 2.2, 3.05, 1.35)]),
  rect(-3.4, -5.8, 5.7, 1.2),
  circ(7.7, 5.7, 0.35),
  rect(-8.9, 4.95, 2.5, 0.85),
];
const s = new Suelo(sala, obs, 0.75);

describe("choques", () => {
  it("la distancia es negativa dentro y positiva fuera", () => {
    expect(distancia(rect(0, 0, 2, 2), 0, 0)).toBeCloseTo(-1);
    expect(distancia(rect(0, 0, 2, 2), 4, 5)).toBeCloseTo(5);
    expect(distancia(circ(0, 0, 1), 3, 4)).toBeCloseTo(4);
  });
  it("caminando al azar 200 000 pasos nunca se mete en un mueble ni sale de la sala", () => {
    const r = azar(3),
      p = { x: -9, z: 0 };
    let peor = 9,
      movido = 0;
    for (let i = 0; i < 200000; i++) {
      const a = r() * 6.2832,
        q = r() * 9,
        v = { x: Math.cos(a) * q, z: Math.sin(a) * q };
      for (let k = 0; k < 3; k++) {
        const x = p.x;
        s.mover(p, v, 0.05);
        movido += Math.abs(p.x - x);
        peor = Math.min(peor, s.holgura(p.x, p.z));
      }
    }
    expect(peor).toBeGreaterThan(-1.1e-4);
    expect(movido).toBeGreaterThan(5000);
  });
  it("no atraviesa una mesa ni a gran velocidad", () => {
    const p = { x: 0, z: 0 };
    s.mover(p, { x: 0, z: -400 }, 0.05);
    expect(p.z).toBeGreaterThan(-0.8);
  });
  it("resbala por el borde en vez de quedarse pegado", () => {
    const p = { x: -0.5, z: -0.7 },
      v = { x: 1, z: -1 };
    for (let i = 0; i < 60; i++) {
      v.z = -1;
      v.x = 1;
      s.mover(p, v, 1 / 60);
    }
    expect(p.x).toBeGreaterThan(0.35);
  });
});
describe("paso libre en línea recta", () => {
  it("coincide con medir el tramo milímetro a milímetro", () => {
    const r = azar(29);
    let si = 0,
      no = 0;
    for (let i = 0; i < 1500; i++) {
      const O = Array.from({ length: 4 }, () => {
          const x = r() * 6 - 3,
            z = r() * 6 - 3;
          return r() < 0.35 ? circ(x, z, 0.1 + r() * 0.8) : rect(x, z, 0.1 + r() * 2, 0.1 + r() * 2);
        }),
        S = new Suelo({ x0: -4, x1: 4, z0: -4, z1: 4 }, O, 0.3),
        a = { x: r() * 8 - 4, z: r() * 8 - 4 },
        // uno de cada diez no se mueve o va paralelo a una pared
        b = {
          x: i % 10 ? r() * 8 - 4 : a.x,
          z: i % 20 ? r() * 8 - 4 : a.z,
        },
        n = Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / 0.002) || 1;
      let menos = 9;
      for (let k = 0; k <= n; k++)
        menos = Math.min(menos, S.holgura(a.x + ((b.x - a.x) * k) / n, a.z + ((b.z - a.z) * k) / n));
      if (Math.abs(menos - 0.01) < 1e-4) continue; // en el filo, los dos valen
      expect(S.despejado(a, b, 0.01), `caso ${i}, holgura ${menos}`).toBe(menos > 0.01);
      if (menos > 0.01) si++;
      else no++;
    }
    expect(Math.min(si, no)).toBeGreaterThan(100);
  });
});
describe("rutas", () => {
  const g = new Rejilla(s);
  it("llega a cualquier punto libre y todo el camino cabe", () => {
    const r = azar(11);
    let n = 0;
    for (let i = 0; i < 400; i++) {
      const a = { x: r() * 20 - 11, z: r() * 12.8 - 6.4 },
        b = { x: r() * 20 - 11, z: r() * 12.8 - 6.4 };
      if (s.holgura(a.x, a.z) < 0.05) continue;
      const c = g.ruta(a, b);
      if (!c.length) {
        expect(Math.hypot(a.x - b.x, a.z - b.z)).toBeLessThan(2.4);
        continue;
      }
      n++;
      let p = a;
      for (const q of c) {
        expect(g.recta(p, q) || p === a).toBe(true);
        p = q;
      }
      const f = c.at(-1)!;
      expect(s.holgura(f.x, f.z)).toBeGreaterThan(-1e-6);
    }
    expect(n).toBeGreaterThan(80);
  });
  it("va recto cuando no hay nada en medio", () => {
    expect(g.ruta({ x: -9, z: 0 }, { x: 8, z: 0 })).toHaveLength(1);
  });
  it("rodea la mesa sin dar vueltas de más", () => {
    const a = { x: 0, z: -0.7 },
      b = { x: 0, z: -3.8 },
      c = g.ruta(a, b);
    expect(c.length).toBeGreaterThan(1);
    expect(largo(a, c)).toBeLessThan(7.05);
  }); // óptimo teórico: 6,81
  it("tocar un mueble lleva a su lado", () => {
    const c = g.ruta({ x: -9, z: 0 }, { x: 0, z: 2.2 }),
      f = c.at(-1)!;
    expect(s.libre(f.x, f.z)).toBe(true);
    expect(Math.hypot(f.x, f.z - 2.2)).toBeLessThan(2.4);
  });
});
describe("ángulos", () => {
  it("gira por el lado corto", () => {
    expect(giro(3, -3)).toBeCloseTo(0.2832, 3);
    expect(giro(-3, 3)).toBeCloseTo(-0.2832, 3);
    expect(giro(0, 7)).toBeCloseTo(7 - 6.2832, 3);
  });
});
