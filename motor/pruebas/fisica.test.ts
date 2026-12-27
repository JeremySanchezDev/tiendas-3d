import { Quaternion, Vector3 } from "three";
import { beforeAll, describe, expect, it } from "vitest";
import { Bandeja, cargarFisica, Sueltos } from "../src/fisica";
const azar = (s: number) => () => (s = (s * 16807) % 2147483647) / 2147483647;
let R: Awaited<ReturnType<typeof cargarFisica>>;
beforeAll(async () => {
  R = await cargarFisica();
});
const M = { fondo: 0.501, borde: 0.655, cz: -0.205, ax: 0.258, az: 0.334, bx: 0.318, bz: 0.402 };
const arriba = (q: Quaternion) => new Vector3(0, 1, 0).applyQuaternion(q).y;
const pose = () => ({ p: new Vector3(), q: new Quaternion() });

describe("bandeja del carro", () => {
  it("60 s de frenazos y giros: nada se cae, nada vuelca y nada se hunde", () => {
    const b = new Bandeja(R, M),
      r = azar(5),
      s = pose();
    const L: [number, number, number][] = [
      [-0.15, -0.4, 0.1],
      [0.12, -0.42, 0.12],
      [-0.12, -0.12, 0.11],
      [0.14, -0.1, 0.085],
      [0, -0.26, 0.06],
      [0.2, -0.27, 0.06],
      [-0.21, -0.27, 0.062],
    ];
    L.forEach(([x, z, k], i) =>
      b.poner(
        i,
        { t: "maceta", base: k * 0.72, boca: k, alto: k * 1.8, masa: 2 },
        new Vector3(x, 0.62, z),
        new Quaternion(),
      ),
    );
    let peor = 1,
      ax = 0,
      az = 0,
      w = 0;
    for (let i = 0; i < 3600; i++) {
      if (i % 25 === 0) {
        ax = (r() - 0.5) * 9;
        az = (r() - 0.5) * 11;
        w = (r() - 0.5) * 5;
      }
      b.mover(1 / 60, ax, az, w, i % 25 === 0 ? (r() - 0.5) * 16 : 0);
      for (let k = 0; k < L.length; k++) {
        b.leer(k, s);
        expect(Math.abs(s.p.x)).toBeLessThan(0.36);
        expect(Math.abs(s.p.z - M.cz)).toBeLessThan(0.44);
        expect(s.p.y).toBeGreaterThan(M.fondo - 0.03);
        expect(s.p.y).toBeLessThan(0.95);
        peor = Math.min(peor, arriba(s.q));
      }
    }
    for (let i = 0; i < 240; i++) b.mover(1 / 60, 0, 0, 0, 0);
    let min = 1;
    for (let k = 0; k < L.length; k++) {
      b.leer(k, s);
      min = Math.min(min, arriba(s.q));
    }
    expect(min).toBeGreaterThan(0.9);
    console.log("inclinación peor en marcha", peor.toFixed(2), "al parar", min.toFixed(3));
    b.destruir();
  });
  it("se duerme al parar, para no gastar", () => {
    const b = new Bandeja(R, M);
    b.poner(
      1,
      { t: "maceta", base: 0.07, boca: 0.1, alto: 0.15, masa: 2 },
      new Vector3(0, 0.6, -0.2),
      new Quaternion(),
    );
    let n = 0;
    for (; n < 900 && b.despierto; n++) b.mover(1 / 60, 0, 0, 0, 0);
    expect(n).toBeLessThan(420);
    b.destruir();
  });
  it("da lo mismo a 30, 60 y 144 fotogramas por segundo", () => {
    const f = (hz: number) => {
      const b = new Bandeja(R, M),
        s = pose();
      b.poner(
        1,
        { t: "maceta", base: 0.07, boca: 0.1, alto: 0.15, masa: 2 },
        new Vector3(0, 0.7, -0.2),
        new Quaternion(),
      );
      for (let i = 0; i < hz * 2; i++) b.mover(1 / hz, 0, 3, 0, 0);
      b.leer(1, s);
      b.destruir();
      return s.p.z;
    };
    const a = f(60);
    expect(Math.abs(f(30) - a)).toBeLessThan(0.02);
    expect(Math.abs(f(144) - a)).toBeLessThan(0.02);
  });
});
describe("macetas sueltas", () => {
  it("la pirámide aguanta despierta sin que nadie la toque, y se vuelve a dormir", () => {
    const s = new Sueltos(R, [{ x: 0, y: -0.5, z: 0, ancho: 30, alto: 1, fondo: 30 }], 0.7, 1.4, 0),
      p = pose(),
      ini: Vector3[] = [];
    [4, 3, 2, 1].forEach((n, f) => {
      for (let i = 0; i < n; i++) {
        const v = new Vector3((i - (n - 1) / 2) * 0.2, f * 0.152, 0);
        s.sembrar(
          ini.push(v) - 1,
          { t: "maceta", base: 0.066, boca: 0.089, alto: 0.15, masa: 0.35 },
          v,
          new Quaternion(),
        );
      }
    });
    s.asentar();
    expect(s.despierto).toBe(false);
    let n = 0;
    for (; n < 60 || (s.despierto && n < 1200); n++) s.mover(1 / 60, 1.4 + (n < 30 ? 0.001 * n : 0.03), 0);
    expect(n).toBeLessThan(600);
    ini.forEach((v, k) => {
      s.leer(k, p);
      expect(arriba(p.q), `maceta ${k}`).toBeGreaterThan(0.99);
      expect(p.p.distanceTo(v), `maceta ${k}`).toBeLessThan(0.03);
    });
    s.destruir();
  });
  it("al pasar por encima se apartan y no se salen de la sala", () => {
    const s = new Sueltos(
        R,
        [
          { x: 0, y: -0.5, z: 0, ancho: 30, alto: 1, fondo: 30 },
          { x: -4, y: 1, z: 0, ancho: 2, alto: 4, fondo: 14 },
          { x: 4, y: 1, z: 0, ancho: 2, alto: 4, fondo: 14 },
          { x: 0, y: 1, z: -4, ancho: 14, alto: 4, fondo: 2 },
          { x: 0, y: 1, z: 4, ancho: 14, alto: 4, fondo: 2 },
        ],
        0.7,
        -2,
        0,
      ),
      p = pose();
    let id = 0;
    [4, 3, 2, 1].forEach((n, f) => {
      for (let i = 0; i < n; i++)
        s.sembrar(
          id++,
          { t: "maceta", base: 0.062, boca: 0.089, alto: 0.15, masa: 0.25 },
          new Vector3((i - (n - 1) / 2) * 0.2, f * 0.152, 0),
          new Quaternion(),
        );
    });
    s.asentar();
    for (let i = 0; i < 120; i++) s.mover(1 / 60, -2, 0);
    for (let k = 0; k < id; k++) {
      s.leer(k, p);
      expect(arriba(p.q)).toBeGreaterThan(0.999);
    }
    let x = -2;
    for (let i = 0; i < 1500; i++) {
      x = -2 + Math.sin(i / 90) * 2.6 + 2;
      s.mover(1 / 60, Math.max(-2.2, Math.min(2.2, x)), Math.sin(i / 70) * 2.2);
    }
    let n = 0;
    for (let k = 0; k < id; k++)
      if (s.perdido(k, -3.2, 3.2, -3.2, 3.2)) {
        n++;
        expect(s.recoger(k)).toBe(true);
      }
    expect(n).toBeLessThan(3); // atrapadas contra la pared: vuelven a su sitio
    s.mover(1 / 60, 2.2, 2.2);
    for (let k = 0; k < id; k++) {
      s.leer(k, p);
      expect(s.perdido(k, -3.2, 3.2, -3.2, 3.2)).toBe(false);
    }
    s.destruir();
  });
});
