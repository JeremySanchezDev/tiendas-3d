import { readFileSync } from "node:fs";
import { Texture, Vector3 } from "three";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { rect, Suelo } from "../src/choques";
import { Jugador } from "../src/jugador";
import { despejado, type Tope } from "../src/lejos";
import { abrirPaquete } from "../src/paquete";
import { Persona } from "../src/persona";
import { Rejilla } from "../src/ruta";
import { giro } from "../src/suave";
import { Carretilla } from "../../vivero/src/escena/carretilla";
const PERSONA = 0.44,
  dt = 1 / 60,
  t = (): Texture => new Texture(),
  leer = (r: string): Promise<Map<string, import("../src/paquete").Malla>> =>
    abrirPaquete(new URL(`../../vivero/public/recursos/${r}.bin`, import.meta.url).href);
beforeAll(() => {
  vi.stubGlobal("fetch", async (u: string) => new Response(readFileSync(new URL(u))));
});
const sala = { x0: -11, x1: 11, z0: -6.4, z1: 6.4 },
  muebles = [rect(0, -2.6, 3, 1.3), rect(0, 2.6, 3, 1.3)];
async function arma(x = -9, z = 0, g = -Math.PI / 2) {
  const suelo = new Suelo(sala, muebles, 0.75),
    j = new Jugador(suelo, new Rejilla(suelo), {
      x,
      z,
      giro: g,
      alto: 1.66,
      atras: 0.72,
      inclina: -0.27,
      quieto: false,
    });
  j.lejos = true;
  const P = await leer("persona"),
    E = await leer("carretilla"),
    p = new Persona(P.get("persona")!, t(), t()),
    c = new Carretilla(E, { chapa: [t(), t()], madera: [t(), t()] }, null as never, null as never, g);
  c.lejos = 1;
  const pie = (): [number, number] => [j.p.x + Math.sin(j.cuerpo) * PERSONA, j.p.z + Math.cos(j.cuerpo) * PERSONA];
  p.colocar(...pie(), g);
  const cuadro = (ejes: [number, number, number, boolean] = [0, 0, 0, false]): void => {
    j.paso(dt, ejes);
    c.paso(dt, j);
    const [a, b] = pie();
    p.paso(dt, {
      x: a,
      z: b,
      giro: j.cuerpo,
      mira: j.giro,
      cabeceo: j.mira,
      manijas: c.asas(),
      empuja: j.rapidez > 0.06 || Math.abs(j.w) > 0.12 || c.levantada > 0.3,
    });
  };
  return { j, p, c, cuadro };
}
type Todo = Awaited<ReturnType<typeof arma>>;
const D = (o: object): Record<string, number> => o as Record<string, number>;
/** Lo que se mide en cada cuadro: resbalón de los pies que pisan, mano en la barra, altura de cadera, inclinación. */
function medir(m: Todo, n: number, ejes: () => [number, number, number, boolean], calienta = 0) {
  const r = { resbala: 0, mano: 0, cadera: 9, doblez: 0, estira: 0 },
    v = new Vector3(),
    w = new Vector3(),
    h = new Vector3();
  let a = m.p.huellas();
  for (let i = 0; i < n; i++) {
    m.cuadro(ejes());
    const b = m.p.huellas();
    b.forEach((q, k) => {
      if (q.pisa && a[k]!.pisa) r.resbala = Math.max(r.resbala, Math.hypot(q.x - a[k]!.x, q.z - a[k]!.z));
    });
    a = b;
    if (i < calienta) continue;
    r.cadera = Math.min(r.cadera, m.p.articulacion("cadera", v).y);
    r.doblez = Math.max(r.doblez, D(m.p).doblez!);
    if (D(m.p).agarra! > 0.98)
      m.c.asas().forEach((q, k) => {
        const l = k ? "I" : "D";
        m.p.articulacion(`mano${l}`, v);
        m.p.articulacion(`ante${l}`, h);
        r.mano = Math.max(r.mano, Math.abs(v.distanceTo(q.p) - 0.083));
        r.estira = Math.max(r.estira, h.distanceTo(v) - 0.245, m.p.articulacion(`brazo${l}`, w).distanceTo(h) - 0.275);
      });
  }
  return r;
}
type Ejes = [number, number, number, boolean];
describe("la persona al caminar", () => {
  for (const [n, e] of [
    ["despacio", [1, 0, 0, false]],
    ["al trote", [1, 0, 0, true]],
    ["de lado", [0.6, 1, 0, false]],
    ["hacia atrás", [-1, 0.4, 0, true]],
    ["girando", [1, 0, 0.5, false]],
  ] as [string, Ejes][])
    it(`${n}: los pies no resbalan, las manos no sueltan y no se agacha`, async () => {
      const r = medir(await arma(), 270, () => [...e], n === "hacia atrás" ? 70 : 40);
      expect(r.resbala).toBeLessThan(1e-9);
      expect(r.mano).toBeLessThan(1e-6);
      expect(r.estira).toBeLessThan(0.03);
      expect(r.cadera).toBeGreaterThan(0.85);
      expect(r.doblez).toBeLessThan(0.25);
    });
  it("al parar junta los pies y suelta el carro", async () => {
    const m = await arma();
    for (let i = 0; i < 97; i++) m.cuadro([1, 0, 0, true]);
    for (let i = 0; i < 110; i++) m.cuadro();
    const [a, b] = m.p.huellas();
    expect(a!.pisa && b!.pisa).toBe(true);
    expect(Math.hypot(a!.x - b!.x, a!.z - b!.z)).toBeLessThan(0.28);
    expect(D(m.p).agarra).toBe(0);
    expect(m.p.articulacion("cadera", new Vector3()).y).toBeGreaterThan(0.92);
  });
  it("con teclas al azar durante dos minutos sigue entera", async () => {
    const m = await arma();
    let s = 7;
    const r = (): number => (s = (s * 16807) % 2147483647) / 2147483647;
    let e: Ejes = [0, 0, 0, false];
    const v = new Vector3();
    const q = medir(m, 7200, () => {
      if (r() < 0.02) e = [Math.round(r() * 2 - 1), Math.round(r() * 2 - 1), Math.round(r() * 2 - 1), r() < 0.4];
      return e;
    });
    expect(q.resbala).toBeLessThan(1e-9);
    expect(q.cadera).toBeGreaterThan(0.79);
    expect(q.mano).toBeLessThan(0.002);
    for (const n of ["cabeza", "manoD", "manoI", "pieD", "pieI", "puntaD"]) {
      m.p.articulacion(n, v);
      expect(Number.isFinite(v.x + v.y + v.z), n).toBe(true);
      expect(Math.hypot(v.x - m.j.p.x, v.z - m.j.p.z)).toBeLessThan(1.5);
    }
  });
  it("un salto la recoloca de pie, sin zancada", async () => {
    const m = await arma();
    m.j.p.x = 6;
    m.j.p.z = 4.4;
    m.cuadro();
    const [a, b] = m.p.huellas();
    expect(Math.hypot(a!.x - b!.x, a!.z - b!.z)).toBeLessThan(0.21);
    expect(Math.abs(a!.x - 6)).toBeLessThan(0.7);
  });
});
describe("seguirla desde atrás", () => {
  it("camina hasta el sitio, gira el cuerpo y entonces cumple el encargo", async () => {
    const m = await arma();
    let llego = 0;
    m.j.ir({ x: 6, z: 3 }, { giro: 2.4, mira: -0.3 }, () => llego++);
    let n = 0;
    while (!llego && n++ < 1500) m.cuadro();
    expect(llego).toBe(1);
    expect(Math.hypot(m.j.p.x - 6, m.j.p.z - 3)).toBeLessThan(0.12);
    expect(Math.abs(giro(m.j.cuerpo, 2.4))).toBeLessThan(0.05);
    expect(n / 60).toBeLessThan(12);
  });
  it("ya en el sitio y de frente, igual baja la mirada hasta donde se le pide", async () => {
    const m = await arma();
    let llego = 0;
    m.j.ir(m.j.p, { giro: m.j.giro, mira: -0.8 }, () => llego++);
    for (let i = 0; i < 150; i++) m.cuadro();
    expect(llego).toBe(1);
    expect(m.j.mira).toBeCloseTo(-0.8, 1);
    expect(m.j.andando).toBe(false);
  });
  it("mirar alrededor mientras camina no cancela el encargo", async () => {
    const m = await arma();
    let llego = 0;
    m.j.ir({ x: 5, z: 0 }, { giro: 0 }, () => llego++);
    for (let i = 0; i < 700 && !llego; i++) {
      if (i % 9 === 0) m.j.mirar(14, 2, 900, 60);
      m.cuadro();
    }
    expect(llego).toBe(1);
  });
  it("quieta, mirar alrededor no le mueve el cuerpo", async () => {
    const m = await arma(),
      g = m.j.cuerpo;
    for (let i = 0; i < 60; i++) {
      m.j.mirar(20, 0, 900, 60);
      m.cuadro();
    }
    expect(m.j.cuerpo).toBeCloseTo(g, 6);
    expect(Math.abs(giro(g, m.j.giro))).toBeGreaterThan(0.5);
  });
});
describe("la cámara no atraviesa nada", () => {
  const S: Tope = { x0: -5, x1: 5, y0: 0, y1: 3, z0: -5, z1: 5 },
    caja: Tope = { x0: 1, x1: 2, y0: 0, y1: 1, z0: -1, z1: 1 },
    o = new Vector3(0, 0.5, 0);
  it("libre llega hasta el final", () => expect(despejado(o, new Vector3(-3, 0, 0), S, [caja], 0.1)).toBe(1));
  it("se queda antes de una caja", () =>
    expect(despejado(o, new Vector3(3, 0, 0), S, [caja], 0.1)).toBeCloseTo(0.3, 5));
  it("pasa por encima de una caja baja", () =>
    expect(despejado(new Vector3(0, 1.5, 0), new Vector3(3, 0, 0), S, [caja], 0.1)).toBe(1));
  it("no sale de la sala", () => expect(despejado(o, new Vector3(0, 0, 9), S, [], 0.1)).toBeCloseTo(4.9 / 9, 5));
  it("si ya está dentro de una caja, esa no la detiene", () =>
    expect(despejado(new Vector3(1.5, 0.5, 0), new Vector3(2, 0, 0), S, [caja], 0.1)).toBe(1));
});

describe("en cuclillas", () => {
  it("baja el cuerpo, deja los pies en su sitio y se levanta igual que antes", async () => {
    const { p, j } = await arma(0, 0, 0),
      ve = (cuclillas: number): { cadera: number; cabeza: number; pies: { x: number; z: number }[] } => {
        for (let i = 0; i < 90; i++) p.paso(dt, { x: 0, z: 0, giro: 0, mira: 0, cabeceo: 0, cuclillas });
        p.grupo.updateMatrixWorld(true);
        return { cadera: p.articulacion("musloD", new Vector3()).y, cabeza: p.articulacion("cabeza", new Vector3()).y, pies: p.huellas() };
      },
      de = ve(0),
      en = ve(1);
    expect(de.cadera - en.cadera).toBeGreaterThan(0.33);
    expect(de.cabeza - en.cabeza).toBeGreaterThan(0.38);
    expect(en.cadera).toBeGreaterThan(0.3);
    en.pies.forEach((q, i) => expect(Math.hypot(q.x - de.pies[i]!.x, q.z - de.pies[i]!.z)).toBeLessThan(0.1));
    const otra = ve(0);
    expect(otra.cadera).toBeCloseTo(de.cadera, 2);
    expect(j.agachado).toBe(false);
  });
});
