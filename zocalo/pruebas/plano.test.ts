import { describe, expect, it } from "vitest";
import { Suelo } from "@motor/choques";
import { largo, Rejilla } from "@motor/ruta";
import {
  cajas,
  cuerpoDe,
  frenteA,
  frenteCaja,
  frenteEquipo,
  frentePila,
  JUNTO,
  limites,
  MIRADOR,
  moduloDe,
  obstaculos,
  PILA,
  pila,
  plano,
  RADIO,
  unidades,
} from "../src/datos/plano";
import { PRODUCTOS } from "../src/datos/productos";
const suelo = new Suelo(limites, obstaculos(), RADIO),
  red = new Rejilla(suelo),
  azar = (s: number) => () => (s = (s * 16807) % 2147483647) / 2147483647;
const llega = (p: { x: number; z: number }, donde: string, desvio = 0.02): void => {
  const r = red.ruta(plano.inicio, p),
    f = r.at(-1);
  expect(f, donde).toBeDefined();
  expect(Math.hypot(f!.x - p.x, f!.z - p.z), donde).toBeLessThan(desvio);
  expect(suelo.holgura(f!.x, f!.z), donde).toBeGreaterThan(-1e-6);
  expect(largo(plano.inicio, r), donde).toBeLessThan(18);
};

describe("la tienda se puede recorrer", () => {
  it("se llega al frente de cada estante, de punta a punta", () => {
    /* al borde de los gabinetes está el mostrador: ahí se llega medio paso al lado */ for (const m of plano.modulos)
      for (const k of [-1.2, -0.6, 0, 0.6, 1.2])
        llega(frenteA(m, m.x + k).p, `${m.id} ${k}`, m.id === "gabinete" && k < -0.5 ? 0.55 : 0.02);
  });
  it("se llega a la caja, a la mesa, a la pila, a la isla y a los dos paneles", () => {
    llega(frenteCaja.p, "caja");
    llega(JUNTO, "mesa");
    llega(frentePila.p, "pila");
    for (const e of plano.equipos) llega(frenteEquipo(e).p, e.id);
    for (const [n, m] of Object.entries(MIRADOR)) {
      llega(m.p, n);
      llega({ x: m.p.x - m.atras[0], z: m.p.z - m.atras[1] }, `${n} en vertical`);
    }
  });
  it("caminando al azar no se atraviesa nada y se llega a todos los rincones", () => {
    const r = azar(29),
      p = { x: plano.inicio.x, z: plano.inicio.z };
    let peor = 9;
    const visto = new Set<string>();
    for (let i = 0; i < 60000; i++) {
      const a = r() * 6.2832,
        q = 2 + r() * 7,
        v = { x: Math.cos(a) * q, z: Math.sin(a) * q };
      for (let k = 0; k < 4; k++) {
        suelo.mover(p, v, 0.05);
        peor = Math.min(peor, suelo.holgura(p.x, p.z));
      }
      visto.add(`${Math.round(p.x / 2)},${Math.round(p.z / 2)}`);
    }
    expect(peor).toBeGreaterThan(-1.1e-4);
    expect(visto.size).toBeGreaterThan(14);
  });
  it("tocar cualquier punto de la sala lleva a un sitio libre y cercano", () => {
    const r = azar(7),
      S = plano.sala;
    for (let i = 0; i < 3000; i++) {
      const x = S.x0 + r() * (S.x1 - S.x0),
        z = S.z0 + r() * (S.z1 - S.z0),
        q = suelo.holgura(x, z) >= 0.004 ? { x, z } : red.punto(red.cercana(x, z));
      expect(suelo.holgura(q.x, q.z), `${x}, ${z}`).toBeGreaterThan(-1e-6);
      expect(Math.hypot(q.x - x, q.z - z), `${x}, ${z}`).toBeLessThan(
        2.4,
      ); /* lo más lejano: el rincón de detrás de la caja */
    }
  });
});
describe("lo que hay en los estantes", () => {
  const U = unidades();
  it("cada pieza está en su módulo, con caja y con muestra", () => {
    for (const p of PRODUCTOS) {
      const m = moduloDe(p.id),
        c = cuerpoDe(m),
        S = U.filter((u) => u.producto === p.id);
      expect(S.length, p.id).toBeGreaterThan(1);
      expect(
        S.some((u) => !u.muestra),
        p.id,
      ).toBe(true);
      for (const u of S) {
        expect(Math.abs(u.x - c.x), p.id).toBeLessThan(c.ancho / 2);
        expect(Math.abs(u.z - c.z), p.id).toBeLessThan(c.fondo / 2 + 0.05);
        expect(u.y, p.id).toBeGreaterThan(0.05);
        expect(u.y, p.id).toBeLessThan(c.alto);
      }
    }
  });
  it("ninguna caja ocupa el sitio de otra", () => {
    const C = U.filter((u) => !u.muestra).map((u) => {
      const [an, al, fo] = cajas[u.producto]!,
        k = Math.abs(Math.cos(u.giro)),
        s = Math.abs(Math.sin(u.giro)),
        w = (an * k + fo * s) / 2,
        d = (fo * k + an * s) / 2;
      return { u, x0: u.x - w, x1: u.x + w, y0: u.y, y1: u.y + al, z0: u.z - d, z1: u.z + d };
    });
    for (const a of C)
      for (const b of C)
        if (a.u.id < b.u.id) {
          const o = Math.min(
            Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0),
            Math.min(a.y1, b.y1) - Math.max(a.y0, b.y0),
            Math.min(a.z1, b.z1) - Math.max(a.z0, b.z0),
          );
          expect(o, `${a.u.producto} ${a.u.id} con ${b.u.producto} ${b.u.id}`).toBeLessThan(0.006);
        }
  });
  it("la pila cabe en su palé y cada piso apoya en el de abajo", () => {
    const L = pila(),
      [an, al, fo] = cajas[PILA.producto]!,
      t = plano.tarima;
    expect(L).toHaveLength(PILA.lado.reduce((s, n) => s + n * n, 0));
    for (const q of L) {
      expect(Math.abs(q.x - t.x) + fo / 2).toBeLessThan(t.lado / 2 + 0.02);
      expect(Math.abs(q.z - t.z) + an / 2).toBeLessThan(t.lado / 2 + 0.02);
      expect(((q.y - t.alto) / al) % 1).toBeCloseTo(0, 5);
    }
  });
});
