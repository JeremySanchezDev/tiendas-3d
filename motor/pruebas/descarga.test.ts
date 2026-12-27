import { describe, expect, it } from "vitest";
import { BoxGeometry, BufferAttribute, BufferGeometry } from "three";
import { Descarga } from "../src/descarga";
import { contorno } from "../src/vitrina";
const azar = (s: number) => () => (s = (s * 16807) % 2147483647) / 2147483647;

describe("barra de carga", () => {
  it("cuenta por peso, nunca retrocede y termina llena", () => {
    const V: number[] = [],
      d = new Descarga({ a: 900, b: 100 }, (p) => V.push(p)),
      a = d.de("a"),
      b = d.de("b");
    b(100);
    expect(V.at(-1)).toBeCloseTo(0.1);
    a(450);
    expect(V.at(-1)).toBeCloseTo(0.55);
    a(450);
    expect(V.at(-1)).toBeCloseTo(1);
    expect([...V].sort((x, y) => x - y)).toEqual(V);
  });
  it("un archivo que pesa más o menos de lo dicho no la pasa de llena", () => {
    let u = 0;
    const d = new Descarga({ a: 100 }, (p) => (u = p)),
      a = d.de("a"),
      otro = d.de("sin peso conocido");
    a(5000);
    expect(u).toBeLessThan(1);
    otro(9e9);
    expect(u).toBeCloseTo(1);
  });
});
describe("contorno de lo que gira", () => {
  /** radio del perfil a una altura */ const en = (C: readonly (readonly [number, number])[], y: number): number => {
    for (let i = 1; i < C.length; i++) {
      const a = C[i - 1]!,
        b = C[i]!;
      if (y <= b[1] + 1e-9)
        return b[1] - a[1] < 1e-9 ? Math.max(a[0], b[0]) : a[0] + ((b[0] - a[0]) * (y - a[1])) / (b[1] - a[1]);
    }
    return C.at(-1)![0];
  };
  it("envuelve todos los puntos, y sin aire de más", () => {
    const r = azar(13);
    for (let k = 0; k < 20; k++) {
      const P = new Float32Array(900),
        g = new BufferGeometry();
      let ancho = 0;
      for (let i = 0; i < 300; i++) {
        const a = r() * 6.2832,
          y = r(),
          q = (0.1 + 0.9 * Math.sin(y * 3)) * r();
        P.set([Math.cos(a) * q, y - 0.3, Math.sin(a) * q], i * 3);
        ancho = Math.max(ancho, q);
      }
      g.setAttribute("position", new BufferAttribute(P, 3));
      g.computeBoundingBox();
      const C = contorno(g);
      expect(C.length).toBeGreaterThan(2);
      expect(C.length).toBeLessThan(41);
      for (let i = 0; i < 300; i++)
        expect(Math.hypot(P[i * 3]!, P[i * 3 + 2]!), `${k}/${i}`).toBeLessThanOrEqual(en(C, P[i * 3 + 1]!) + 1e-6);
      expect(Math.max(...C.map((c) => c[0]))).toBeCloseTo(ancho, 5);
    }
  });
  it("se guarda: la segunda vez no se vuelve a medir", () => {
    const g = new BoxGeometry(1, 2, 1);
    g.computeBoundingBox();
    const C = contorno(g);
    expect(contorno(g)).toBe(C);
    expect(C[0]![0]).toBeCloseTo(Math.SQRT1_2, 5);
  });
});
