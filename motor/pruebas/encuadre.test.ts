import { PerspectiveCamera, Vector3 } from "three";
import { describe, expect, it } from "vitest";
import { Suelo } from "../src/choques";
import { apunta, asomarse, claro, encajar, pose } from "../src/encuadre";
import { Jugador } from "../src/jugador";
import { type Tope, VistaLejos } from "../src/lejos";
import { apartar, descubierto, previsto } from "../src/recuadro";
import { Rejilla } from "../src/ruta";
const azar = (s: number) => () => (s = (s * 16807) % 2147483647) / 2147483647,
  PANTALLAS = [
    [390, 844],
    [320, 568],
    [768, 1024],
    [844, 390],
    [667, 375],
    [1280, 800],
    [1920, 1080],
    [2560, 1080],
  ] as const;
const camara = (W: number, H: number): PerspectiveCamera => {
  const c = new PerspectiveCamera(62 + 14 * (1 - Math.min(1, Math.max(0, (W / H - 0.5) / 0.75))), W / H, 0.06, 70);
  c.rotation.order = "YXZ";
  return c;
};

describe("encuadrar lo que se mira", () => {
  const medio = (W: number, H: number): number => (Math.tan((31 * Math.PI) / 180) * W) / H,
    detras = (W: number, H: number): { lado: number; atras: number } => ({
      lado: 0.4 * Math.min(1, Math.max(0.3, W / H / 1.2)),
      atras: W > H ? 2.4 : 2.83,
    });
  it("queda fuera del recuadro y de la persona siempre que haya sitio", () => {
    for (const [W, H] of PANTALLAS)
      for (const lado of ["izq", "der", ""] as const)
        for (const d of [null, detras(W, H)]) {
          const an = lado && W > H ? Math.min(430, W * 0.48) + 20 : 0,
            h = { x: lado === "izq" ? an : 0, ancho: W - an },
            t = medio(W, H),
            u = claro(h, W, t, d),
            px = ((u + 1) / 2) * W,
            donde = `${W}×${H} ${lado} ${d ? "tercera" : "primera"}`;
          expect(px, donde).toBeGreaterThan(h.x + 12);
          expect(px, donde).toBeLessThan(h.x + h.ancho - 12);
          if (d) {
            const c = -d.lado / d.atras / t,
              w = 0.27 / d.atras / t;
            expect(Math.abs(u - c), donde).toBeGreaterThan(w);
          }
        }
  });
  it("sin nada que estorbe, al centro", () => {
    for (const [W, H] of PANTALLAS) expect(claro({ x: 0, ancho: W }, W, medio(W, H), null)).toBeCloseTo(0, 6);
  });
  it("de una nota se aprovecha el costado en horizontal y la parte de arriba en vertical", () => {
    for (const [W, H] of PANTALLAS) {
      const h = descubierto(previsto(W, H), W, H);
      expect(h.ancho === W, `${W}×${H}`).toBe(H > W);
      expect(h.ancho * h.alto, `${W}×${H}`).toBeGreaterThan(W * H * 0.2);
    }
  });
  it("apunta: el blanco cae justo en ese punto de la pantalla", () => {
    const r = azar(3),
      c = camara(1280, 800),
      T = Math.tan((c.fov * Math.PI) / 360),
      t = T * c.aspect,
      v = new Vector3();
    for (let i = 0; i < 400; i++) {
      const B = new Vector3(r() * 6 - 3, 0.3 + r() * 2, -2 - r() * 3),
        U = r() * 1.2 - 0.6,
        V = r() * 0.8 - 0.4,
        d = i % 2 ? 1.5 + r() * 1.6 : 0,
        ojos = (g: number, m: number, en: Vector3): Vector3 =>
          en.set(
            Math.sin(g) * Math.cos(m) * d + Math.cos(g) * 0.3,
            1.6 - Math.sin(m) * d,
            Math.cos(g) * Math.cos(m) * d - Math.sin(g) * 0.3,
          ),
        f = apunta(B, U, V, t, T, ojos, 0);
      if (f.mira <= -1.049 || f.mira >= 0.599) continue;
      ojos(f.giro, f.mira, c.position);
      c.rotation.set(f.mira, f.giro, 0);
      c.updateMatrixWorld();
      v.copy(B).project(c);
      expect(v.x, `${i}`).toBeCloseTo(U, 2);
      expect(v.y, `${i}`).toBeCloseTo(V, 2);
    }
  });
  it("retrocede lo justo para que una pieza ancha entre entera al costado de la nota", () => {
    const S: Tope = { x0: -7, x1: 7, y0: 0, y1: 3.5, z0: -4.2, z1: 4.2 },
      suelo = new Suelo({ x0: -7, x1: 7, z0: -4.2, z1: 4.2 }, [], 0.75),
      j = new Jugador(suelo, new Rejilla(suelo), {
        x: 0,
        z: 0,
        giro: 0,
        alto: 1.66,
        atras: 0.72,
        inclina: -0.2,
        quieto: false,
      }),
      M = { p: { x: 0, z: -2.7 }, giro: 0, mira: 0, a: 1.5, ancho: 2, atras: [0, -1.6] as [number, number] },
      v = new Vector3();
    for (const [W, H] of PANTALLAS) {
      const c = camara(W, H),
        h = descubierto(previsto(W, H), W, H),
        f = asomarse(M, h, { ancho: W, alto: H, camara: c }, j, new VistaLejos(S, []), (p) => p);
      j.ojos(f.p, f.giro, c.position);
      c.rotation.set(f.mira, f.giro, 0);
      c.updateMatrixWorld();
      for (const l of [-1, 1]) {
        v.set(l, 1.66, -4.2).project(c);
        const x = ((v.x + 1) / 2) * W;
        expect(x, `${W}×${H} ${l}`).toBeGreaterThan(h.x);
        expect(x, `${W}×${H} ${l}`).toBeLessThan(h.x + h.ancho);
      }
      if (W >= 1280) expect(f.p.z, `${W}×${H}`).toBeCloseTo(-2.7, 6);
    }
  });
  it("en la sala, la pieza queda dentro del hueco en primera y en tercera persona", () => {
    const S: Tope = { x0: -7, x1: 7, y0: 0, y1: 3.5, z0: -4.2, z1: 4.2 },
      suelo = new Suelo({ x0: -7, x1: 7, z0: -4.2, z1: 4.2 }, [], 0.75),
      j = new Jugador(suelo, new Rejilla(suelo), {
        x: 0,
        z: 0,
        giro: 0,
        alto: 1.66,
        atras: 0.72,
        inclina: -0.2,
        quieto: false,
      }),
      v = new Vector3();
    for (const [W, H] of PANTALLAS)
      for (const lejos of [false, true])
        for (const alto of [0.6, 1.2, 1.9]) {
          const vista = new VistaLejos(S, [], 0.5),
            c = camara(W, H),
            h = descubierto(previsto(W, H), W, H),
            B = new Vector3(0, alto, -3.6);
          vista.activa = lejos;
          const f = pose({ x: 0, z: -0.9 }, 0, B, 0.5, h, { ancho: W, alto: H, camara: c }, j, vista, (p) => p);
          if (lejos && !f.cerca) vista.donde(f.p, f.giro, f.mira, c.aspect, c.position);
          else j.ojos(f.p, f.giro, c.position);
          c.rotation.set(f.mira, f.giro, 0);
          c.updateMatrixWorld();
          v.copy(B).project(c);
          const x = ((v.x + 1) / 2) * W,
            y = ((1 - v.y) / 2) * H,
            donde = `${W}×${H} ${lejos ? "tercera" : "primera"} ${alto}`;
          expect(x, donde).toBeGreaterThan(h.x + 10);
          expect(x, donde).toBeLessThan(h.x + h.ancho - 10);
          expect(y, donde).toBeGreaterThan(h.y + 10);
          expect(y, donde).toBeLessThan(h.y + h.alto - 10);
        }
  });
  it("encajar: todo entra en el rectángulo, tan cerca como se pueda y al centro", () => {
    const r = azar(11),
      c = new Vector3(),
      ve = (p: Vector3): [number, number] => [(p.x - c.x) / (c.z - p.z), (p.y - c.y) / (c.z - p.z)];
    for (let i = 0; i < 300; i++) {
      const P = Array.from(
          { length: 3 + Math.floor(r() * 9) },
          () => new Vector3(r() * 0.5 - 0.25, r() * 0.4 - 0.2, r() * 0.4 - 0.2),
        ),
        x0 = -0.4 + r() * 0.3,
        y0 = -0.3 + r() * 0.2,
        R = { x0, x1: x0 + 0.08 + r() * 0.5, y0, y1: y0 + 0.08 + r() * 0.4 },
        fuera = (): number => {
          const Q = P.map(ve);
          return Math.max(...Q.map(([x, y]) => Math.max(R.x0 - x, x - R.x1, R.y0 - y, y - R.y1)));
        };
      encajar(P, R, 0.15, 9, c);
      const Q = P.map(ve),
        X = Q.map((q) => q[0]),
        Y = Q.map((q) => q[1]),
        dx = R.x1 - Math.max(...X) + Math.min(...X) - R.x0,
        dy = R.y1 - Math.max(...Y) + Math.min(...Y) - R.y0;
      expect(fuera(), `caso ${i}`).toBeLessThan(1e-4);
      const cerca = c.z - Math.max(...P.map((p) => p.z));
      if (cerca > 0.1501) expect(Math.min(dx, dy), `caso ${i}: podía acercarse más`).toBeLessThan(2e-3); // sin holgura en al menos un sentido
    }
  });
  it("apartar: ningún par queda pegado, y lo que ya estaba lejos no se mueve", () => {
    const junto = (P: { x: number; y: number }[]): number => {
        let d = Infinity;
        P.forEach((a, i) =>
          P.slice(i + 1).forEach((b) => (d = Math.min(d, Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y))))),
        );
        return d;
      },
      lejos = [
        { x: 0, y: 0 },
        { x: 60, y: 5 },
        { x: 10, y: 80 },
      ];
    const copia = structuredClone(lejos);
    apartar(lejos, 36);
    expect(lejos).toEqual(copia);
    const ranuras = [0, 1, 2, 3].map((i) => ({ x: i * 7, y: i * 25 })),
      antes = structuredClone(ranuras);
    apartar(ranuras, 36);
    expect(junto(ranuras)).toBeGreaterThan(35);
    ranuras.forEach((p, i) => {
      expect(p.x, "sigue sobre su ranura").toBe(antes[i]!.x);
      expect(Math.abs(p.y - antes[i]!.y)).toBeLessThan(20);
    });
    const r = azar(5);
    for (let k = 0; k < 200; k++) {
      const P = Array.from({ length: 2 + Math.floor(r() * 3) }, () => ({ x: r() * 90, y: r() * 90 }));
      apartar(P, 36);
      expect(junto(P), `caso ${k}`).toBeGreaterThan(30);
    }
  });
});
