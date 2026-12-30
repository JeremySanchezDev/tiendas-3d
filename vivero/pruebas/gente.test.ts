import { Vector3 } from "three";
import { describe, expect, it } from "vitest";
import { CUERPO } from "@motor/andante";
import { Suelo } from "@motor/choques";
import { Jugador } from "@motor/jugador";
import { Rejilla } from "@motor/ruta";
import { Vecinos, type Visitante } from "@motor/vecinos";
import { conocida, MALES, SABERES, seConoce, TODO } from "../src/datos/conocer";
import { tramos } from "../src/datos/meta";
import { COMENTA, comenta, type IdPersona, notaDe, PERSONAS } from "../src/datos/personas";
import { anteMesa, limites, obstaculos, plano, RADIO, unidades } from "../src/datos/plano";
import { existe } from "../src/datos/productos";
import { local, puestos } from "../src/escena/local";

const azar = (s: number) => (): number => (s = (s * 16807) % 2147483647) / 2147483647,
  U = unidades(),
  suelo = new Suelo(limites, obstaculos(), RADIO),
  red = new Rejilla(suelo);
type Modo = "quieto" | "recorre" | "corre";

/** Unos minutos de vivero, con alguien de visita que se queda quieto, la recorre o corre sin mirar. */
function tarde(semilla: number, modo: Modo, minutos = 3) {
  const r = azar(semilla),
    W = new Vecinos(local(U), r),
    j = new Jugador(suelo, red, {
      x: -8.9,
      z: 0,
      giro: -Math.PI / 2,
      alto: 1.66,
      atras: 0.72,
      inclina: -0.2,
      quieto: false,
    }),
    faltan: IdPersona[] = ["asesora", "cajero", "clienta", "senor", "cliente", "senora", "senorita", "joven"],
    ojos = new Vector3(),
    antes = new Vector3(),
    u: Visitante = { p: j.p, v: j.v, ojos, vo: { x: 0, z: 0 }, mira: { x: 1, z: 0 }, meta: null },
    freno = { x: 0, z: 0 },
    dt = 1 / 60;
  j.ojos(j.p, j.giro, ojos);
  antes.copy(ojos);
  let espera = 0,
    ejes: [number, number, number, boolean] = [0, 0, 0, false];
  const m = { muebles: 9, cuerpo: 9, dentro: 0, cara: 9, entre: 9, rapido: 0, caminan: 0, atiende: 0 },
    lugares = new Set<string>();
  for (let i = 0; i < 3600 * minutos; i++) {
    if (i % 300 === 0 && faltan.length) W.entra(faltan.shift()!, 1.55);
    if (modo !== "quieto" && (espera -= dt) <= 0) {
      if (r() < 0.75) {
        const q = plano.mesas[Math.floor(r() * plano.mesas.length)]!,
          f = q.frentes[Math.floor(r() * q.frentes.length)]!,
          d = (r() - 0.5) * 2,
          { p, giro } = anteMesa(q, f, q.x + d, q.z + d, 0.1 + RADIO);
        j.ir(p, { giro, mira: -0.2 });
        ejes = [0, 0, 0, false];
      } else ejes = [r() < 0.8 ? 1 : 0, r() < 0.3 ? 1 : 0, (r() - 0.5) * 2, modo === "corre"];
      espera = 2 + r() * (modo === "corre" ? 2 : 6);
    }
    j.paso(dt, ejes);
    j.ojos(j.p, j.giro, ojos);
    u.vo.x = (ojos.x - antes.x) / dt;
    u.vo.z = (ojos.z - antes.z) / dt;
    antes.copy(ojos);
    u.meta = j.destino;
    W.paso(dt, u);
    W.separar(u, freno);
    if (freno.x || freno.z) suelo.mover(j.p, freno, 1);
    for (const v of W.L) {
      if (v.fase === "atiende") m.atiende += dt;
      if (v.id === "cajero") continue;
      const { p } = v.a,
        c = Math.hypot(p.x - j.p.x, p.z - j.p.z) - RADIO - CUERPO;
      m.muebles = Math.min(m.muebles, W.local.suelo.holgura(p.x, p.z));
      m.cuerpo = Math.min(m.cuerpo, c);
      if (c < -0.05) m.dentro += dt;
      m.cara = Math.min(m.cara, Math.hypot(p.x - ojos.x, p.z - ojos.z));
      m.rapido = Math.max(m.rapido, v.a.rapidez);
      if (v.a.andando) m.caminan += dt;
      if (v.fase === "esta" && v.puesto?.lugar) lugares.add(v.puesto.lugar);
      for (const o of W.L)
        if (o !== v && o.id !== "cajero")
          m.entre = Math.min(m.entre, Math.hypot(p.x - o.a.p.x, p.z - o.a.p.z) - 2 * CUERPO);
    }
  }
  return { ...m, lugares: lugares.size };
}

describe("la gente se mueve con cuidado", () => {
  it.each<[number, Modo]>([
    [3, "quieto"],
    [3, "recorre"],
    [3, "corre"],
    [17, "recorre"],
    [91, "corre"],
  ])("semilla %i, quien visita: %s", (semilla, modo) => {
    const m = tarde(semilla, modo);
    expect(m.muebles).toBeGreaterThan(-0.001);
    expect(m.entre).toBeGreaterThan(-0.03);
    expect(m.dentro).toBeLessThan(1.5);
    expect(m.cara).toBeGreaterThan(0.48);
    expect(m.rapido).toBeLessThan(2.7);
    expect(m.caminan).toBeGreaterThan(40);
    expect(m.lugares).toBeGreaterThan(5);
    if (modo === "quieto") expect(m.cuerpo).toBeGreaterThan(-0.01);
  });
  it("con menos movimiento nadie camina", () => {
    const W = new Vecinos(local(U), azar(5));
    W.quieto = true;
    const u: Visitante = {
      p: { x: -5, z: 0 },
      v: { x: 0, z: 0 },
      ojos: new Vector3(-5.7, 1.66, 0),
      vo: { x: 0, z: 0 },
      mira: { x: 1, z: 0 },
      meta: null,
    };
    for (const q of ["asesora", "cajero", "cliente", "clienta"] as const) W.entra(q, 1.55);
    for (let i = 0; i < 1200; i++) W.paso(1 / 60, u);
    const antes = W.L.map((v) => ({ ...v.a.p }));
    for (let i = 0; i < 3600; i++) W.paso(1 / 60, u);
    W.L.forEach((v, i) => {
      expect(Math.hypot(v.a.p.x - antes[i]!.x, v.a.p.z - antes[i]!.z), v.id).toBeLessThan(0.02);
      expect(["toca", "teclea", "saluda"]).not.toContain(v.gesto);
    });
  });
});

describe("conversar", () => {
  it("se detiene, mira a quien le habla y luego sigue con lo suyo", () => {
    const W = new Vecinos(local(U), azar(11)),
      u: Visitante = {
        p: { x: -5, z: 0 },
        v: { x: 0, z: 0 },
        ojos: new Vector3(-5.7, 1.66, 0),
        vo: { x: 0, z: 0 },
        mira: { x: 1, z: 0 },
        meta: null,
      },
      v = W.entra("cliente", 1.6);
    for (let i = 0; i < 900; i++) W.paso(1 / 60, u);
    W.charla(v);
    for (let i = 0; i < 180; i++) W.paso(1 / 60, u);
    const p = { ...v.a.p };
    expect(v.fase).toBe("charla");
    const hacia = Math.atan2(-(u.ojos.x - p.x), -(u.ojos.z - p.z));
    expect(Math.cos(v.a.giro - hacia)).toBeGreaterThan(0.98);
    for (let i = 0; i < 1200; i++) W.paso(1 / 60, u);
    expect(Math.hypot(v.a.p.x - p.x, v.a.p.z - p.z)).toBeLessThan(0.05);
    W.sigue(v);
    let lejos = 0;
    for (let i = 0; i < 3600; i++) {
      W.paso(1 / 60, u);
      lejos = Math.max(lejos, Math.hypot(v.a.p.x - p.x, v.a.p.z - p.z));
    }
    expect(lejos).toBeGreaterThan(0.8);
  });
  it("hay algo que contar en cada sitio, y es breve", () => {
    for (const q of ["cliente", "clienta"] as const)
      for (const [l, t] of Object.entries(COMENTA[q])) {
        expect(t, `${q} en ${l}`).toMatch(/[.!?]$/);
        expect(t.length).toBeLessThan(150);
      }
    const L = puestos(U, new Suelo(limites, obstaculos(), CUERPO));
    expect(new Set(L.map((s) => s.lugar)).size).toBeGreaterThan(20);
    for (const s of L) {
      expect(existe(s.lugar!) || s.lugar === "portada" || notaDe(s.lugar), s.lugar!).toBeTruthy();
      expect(comenta("cliente", s.lugar)).toBeTruthy();
    }
    expect(Object.values(PERSONAS).every((p) => p.nombre && p.cargo)).toBe(true);
  });
  it("quien cobra tiene algo que arreglar a la mano", () => {
    const c = local(U).caja;
    expect(c.toca.length).toBeGreaterThan(0);
    for (const t of c.toca) expect(Math.hypot(t.x - c.trabajo.x, t.z - c.trabajo.z)).toBeLessThan(0.75);
    for (const p of [c.trabajo, c.atencion]) expect(c.suelo.holgura(p.x, p.z)).toBeGreaterThan(-0.001);
  });
});

describe("la meta", () => {
  it("cuenta lo aprendido y se completa", () => {
    expect(tramos({}, []).every((t) => t.va === 0)).toBe(true);
    const cinco = SABERES.filter((s) => seConoce(s.id)).slice(0, 5),
      huerto = SABERES.find((s) => s.region === "huerto")!,
      C = Object.fromEntries([...cinco, huerto].map((s) => [s.id, TODO(s.id)]));
    expect(conocida(C, cinco[0]!.id)).toBe(true);
    expect(
      tramos(
        C,
        MALES.map((m) => m.id),
      ).every((t) => t.va === t.de),
    ).toBe(true);
    expect(tramos({ [cinco[0]!.id]: 1 }, ["sed"]).map((t) => t.va)).toEqual([0, 1, 0]);
  });
});
