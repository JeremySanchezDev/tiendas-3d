import { describe, expect, it } from "vitest";
import { Suelo } from "@motor/choques";
import { largo, Rejilla } from "@motor/ruta";
import { esNota, type IdNota, NOTAS } from "../src/datos/notas";
import { JUNTO, limites, MIRADOR, obstaculos, plano, RADIO } from "../src/datos/plano";
import { chorro, lamina } from "../src/escena/canal";
const suelo = new Suelo(limites, obstaculos(), RADIO),
  red = new Rejilla(suelo),
  azar = (s: number) => () => (s = (s * 16807) % 2147483647) / 2147483647;
const llega = (p: { x: number; z: number }, donde: string): void => {
  const r = red.ruta(plano.inicio, p),
    f = r.at(-1);
  expect(f, donde).toBeDefined();
  expect(Math.hypot(f!.x - p.x, f!.z - p.z), donde).toBeLessThan(0.02);
  expect(suelo.holgura(p.x, p.z), donde).toBeGreaterThan(0);
  expect(largo(plano.inicio, r), donde).toBeLessThan(40);
};

describe("el vivero se puede recorrer", () => {
  it("se llega al huerto, a la caja y a las piezas de Cajamarca, también en pantalla vertical", () => {
    llega(JUNTO, "huerto");
    for (const [n, m] of Object.entries(MIRADOR)) {
      llega(m.p, n);
      llega({ x: m.p.x - m.atras[0], z: m.p.z - m.atras[1] }, `${n} en vertical`);
    }
  });
  it("se llega al frente de todas las mesas", () => {
    for (const m of plano.mesas)
      for (const f of m.frentes)
        for (const k of [-0.5, 0, 0.5])
          llega(
            { x: m.x + k * (m.ancho - 0.7), z: m.z + (f === "s" ? 1 : -1) * (m.fondo / 2 + 0.07 + RADIO + 0.03) },
            `${m.id} por ${f}`,
          );
  });
  it("caminando al azar no se atraviesa nada, tampoco el canal", () => {
    const r = azar(17),
      p = { x: plano.inicio.x, z: plano.inicio.z };
    let peor = 9,
      este = -99;
    for (let i = 0; i < 60000; i++) {
      const a = r() * 6.2832,
        q = 2 + r() * 7,
        v = { x: Math.cos(a) * q, z: Math.sin(a) * q };
      for (let k = 0; k < 4; k++) {
        suelo.mover(p, v, 0.05);
        peor = Math.min(peor, suelo.holgura(p.x, p.z));
        este = Math.max(este, p.x);
      }
    }
    expect(peor).toBeGreaterThan(-1.1e-4);
    expect(este).toBeGreaterThan(12);
  });
});
describe("el canal", () => {
  const c = plano.canal,
    g = lamina(),
    P = g.attributes.position!,
    V = g.attributes.flujo!,
    I = g.index!;
  it("gira siempre en ángulo recto y cabe en su roca", () => {
    const K = c.camino,
      d = K.slice(1).map((b, i) => [b[0] - K[i]![0], b[1] - K[i]![1]] as const);
    d.slice(1).forEach((b, i) => expect(Math.abs(b[0] * d[i]![0] + b[1] * d[i]![1])).toBeLessThan(1e-9));
    for (const [x, z] of K) {
      expect(x - c.ancho / 2).toBeGreaterThan(c.x0 + 0.05);
      expect(x + c.ancho / 2).toBeLessThan(c.x1 - 0.05);
      expect(z).toBeGreaterThan(c.z0);
      expect(z).toBeLessThan(c.z1);
    }
    expect(c.agua).toBeGreaterThan(c.suelo + 0.03);
    expect(c.agua).toBeLessThan(c.alto - 0.03);
  });
  it("el agua cubre el cauce entero sin pisarse a sí misma", () => {
    const T: number[][] = [];
    for (let i = 0; i < I.count; i += 3)
      T.push(
        [0, 1, 2].flatMap((k) => {
          const v = I.getX(i + k);
          return [P.getX(v), P.getZ(v)];
        }),
      );
    const dentro = (t: number[], x: number, z: number): boolean => {
      const s = (a: number, b: number): number =>
          (t[b]! - t[a]!) * (z - t[a + 1]!) - (t[b + 1]! - t[a + 1]!) * (x - t[a]!),
        q = [s(0, 2), s(2, 4), s(4, 0)];
      return q.every((k) => k > 1e-9) || q.every((k) => k < -1e-9);
    };
    const r = azar(5),
      an = c.ancho / 2;
    for (let n = 0; n < 4000; n++) {
      const i = Math.floor(r() * (c.camino.length - 1)),
        a = c.camino[i]!,
        b = c.camino[i + 1]!,
        k = r(),
        x = a[0] + (b[0] - a[0]) * k + (r() - 0.5) * 2 * an,
        z = a[1] + (b[1] - a[1]) * k + (r() - 0.5) * 2 * an,
        cuantas = T.filter((t) => dentro(t, x, z)).length;
      expect(cuantas, `${x}, ${z}`).toBeLessThan(2);
      if (Math.abs(b[0] - a[0]) < 1e-6 ? Math.abs(x - a[0]) < an && z < a[1] : true)
        expect(cuantas, `${x}, ${z}`).toBe(1);
    }
  });
  it("corre hacia la poza y nunca más rápido de la cuenta", () => {
    let m = 0;
    for (let i = 0; i < V.count; i++) m = Math.max(m, Math.hypot(V.getX(i), V.getY(i)));
    expect(m).toBeLessThanOrEqual(1.0001);
    expect(m).toBeGreaterThan(0.9);
    const { cae } = chorro(),
      [x, z] = c.camino[0]!;
    expect(Math.hypot(cae[0] - x, cae[1] - z)).toBeLessThan(c.ancho / 2);
  });
});
describe("las notas", () => {
  it("cada plaquita tiene su texto, corto, y cada texto su plaquita", () => {
    const Z = plano.carteles.map((k) => k.zona).filter(esNota);
    expect(Z.sort()).toEqual(Object.keys(NOTAS).sort());
    for (const k of Object.keys(NOTAS) as IdNota[]) {
      const n = NOTAS[k];
      expect(n.placa.length).toBeLessThan(24);
      expect(n.parrafos.join(" ").split(" ").length).toBeLessThan(75);
    }
  });
});
