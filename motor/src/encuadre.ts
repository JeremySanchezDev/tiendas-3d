import { type PerspectiveCamera, Vector3 } from "three";
import type { Punto } from "./choques";
import type { Jugador } from "./jugador";
import type { VistaLejos } from "./lejos";
import { lim, mezcla } from "./suave";
import type { Hueco } from "./vitrina";

/** Metros de la persona a la cámara que la acompaña: a su derecha y hacia atrás. */
export interface Detras {
  lado: number;
  atras: number;
}
/** Desde dónde se ve una pieza. `a`: a cuántos metros está. `ancho`: cuántos conviene ver enteros. `atras`: hasta dónde se puede retroceder para que quepan. */
export interface Mirador {
  p: Punto;
  giro: number;
  mira: number;
  a: number;
  ancho: number;
  atras: [number, number];
}
/** Dónde pararse y hacia dónde mirar. */
export interface Parada {
  p: Punto;
  giro: number;
  mira: number;
  /** pantalla tan angosta que la persona taparía la pieza, o tan baja que desde atrás todo se vería diminuto: se mira desde sus ojos */ cerca: boolean;
}
interface Pantalla {
  ancho: number;
  alto: number;
  camara: PerspectiveCamera;
}
const PASO = 0.85,
  ANGOSTA = 600,
  BAJA = 520,
  _o = new Vector3(),
  _b = new Vector3();

/** Punto de la pantalla (−1 izquierda, 1 derecha) donde algo queda a la vista: dentro del hueco y no detrás de la persona. `t` y `mitad` son las tangentes de medio ángulo de la pantalla y de medio ancho de la pieza. */
export function claro(h: Pick<Hueco, "x" | "ancho">, W: number, t: number, d: Detras | null, mitad = 0.1): number {
  const a = (2 * h.x) / W - 1,
    b = (2 * (h.x + h.ancho)) / W - 1,
    m = mitad / t + 0.06,
    L: [number, number][] = [];
  if (d) {
    const c = -d.lado / d.atras / t,
      w = 0.27 / d.atras / t;
    L.push([a, Math.min(b, c - w)], [Math.max(a, c + w), b]);
  } else L.push([a, b]);
  let u = (a + b) / 2,
    cerca = Infinity;
  if (d) {
    const [p, q] = L.reduce((x, y) => (y[1] - y[0] > x[1] - x[0] ? y : x));
    u = (p + q) / 2;
  }
  for (const [p, q] of L) {
    if (q - p < 2 * m) continue;
    const k = lim(0, p + m, q - m);
    if (Math.abs(k) < cerca) {
      cerca = Math.abs(k);
      u = d ? k : mezcla(k, (p + q) / 2, 0.5);
    }
  }
  return u;
}
/** Ángulos, desde el eje de la cámara, con que se ve algo que está a (x, y, z) de ella: a la derecha y hacia arriba. */
function angulos({ x, y, z }: Vector3, giro: number, mira: number): [number, number] {
  const s = Math.sin(giro),
    c = Math.cos(giro),
    sm = Math.sin(mira),
    cm = Math.cos(mira),
    f = -x * s - z * c,
    F = f * cm + y * sm;
  return [Math.atan2(x * c - z * s, F), Math.atan2(y * cm - f * sm, F)];
}
/** Rumbo e inclinación con los que `blanco` queda en el punto (u, v) de la pantalla. Al girar, la cámara también se mueve: por eso se afina por pasos. `ojos` dice dónde queda; `t` y `T` son las tangentes de medio ángulo a lo ancho y a lo alto. */
export function apunta(
  blanco: Vector3,
  u: number,
  v: number,
  t: number,
  T: number,
  ojos: (giro: number, mira: number, en: Vector3) => Vector3,
  giro: number,
  mira = 0,
): { giro: number; mira: number } {
  const U = Math.atan(u * t),
    V = Math.atan(v * T);
  let g = giro,
    m = mira;
  for (let i = 0; i < 80; i++) {
    const [h, w] = angulos(_b.copy(blanco).sub(ojos(g, m, _o)), g, m),
      dg = U - h,
      dm = w - V;
    g += dg;
    m = lim(m + dm, -1.05, 0.6);
    if (Math.abs(dg) + Math.abs(dm) < 1e-4) break;
  }
  return { giro: g, mira: m };
}
/** Dónde pararse y hacia dónde mirar para que `blanco`, de ese ancho y visto desde ese rumbo, quede en medio de lo que un recuadro deja libre. En tercera persona, un paso a la izquierda: la cámara va por la derecha. `cabe`: si entró completo. */
export function pose(
  lugar: Punto,
  giro: number,
  blanco: Vector3,
  ancho: number,
  h: Hueco,
  { ancho: W, alto: H, camara: c }: Pantalla,
  j: Jugador,
  vista: VistaLejos,
  alcanzable: (p: Punto) => Punto,
): Parada & { cabe: boolean } {
  const T = Math.tan((c.fov * Math.PI) / 360),
    t = T * c.aspect,
    cerca = (W < ANGOSTA && h.ancho >= W) || H <= BAJA,
    d = vista.activa && !cerca ? vista.detras(c.aspect, 0) : null,
    p = j.retirado(lugar, giro),
    q = alcanzable(d ? { x: p.x - Math.cos(giro) * PASO, z: p.z + Math.sin(giro) * PASO } : p);
  const ojos = (g: number, m: number, en: Vector3): Vector3 =>
      d ? vista.donde(q, g, m, c.aspect, en) : j.ojos(q, g, en),
    lejos = Math.hypot(blanco.x - q.x, blanco.z - q.z) + (d?.atras ?? j.op.atras),
    f = apunta(blanco, claro(h, W, t, d, ancho / 2 / lejos), 1 - (2 * h.y + h.alto) / H, t, T, ojos, giro);
  ojos(f.giro, f.mira, _o);
  const [x0, x1] = [-ancho / 2, ancho / 2].map(
    (l) =>
      ((Math.tan(
        angulos(
          _b.set(blanco.x + Math.cos(giro) * l, blanco.y, blanco.z - Math.sin(giro) * l).sub(_o),
          f.giro,
          f.mira,
        )[0],
      ) /
        t +
        1) /
        2) *
      W,
  ) as [number, number];
  return { p: q, cerca, ...f, cabe: x0 > h.x + 6 && x1 < h.x + h.ancho - 6 };
}
/** Lo mismo, para una pieza con su mirador: retrocede solo lo que haga falta para que entre. */
export function asomarse(
  m: Mirador,
  h: Hueco,
  e: Pantalla,
  j: Jugador,
  vista: VistaLejos,
  alcanzable: (p: Punto) => Punto,
): Parada {
  const B = new Vector3(
    m.p.x - Math.sin(m.giro) * m.a,
    j.op.alto + Math.tan(m.mira) * (m.a + j.op.atras + j.retraso),
    m.p.z - Math.cos(m.giro) * m.a,
  );
  let f!: Parada;
  for (let k = 0; k <= 1; k += 0.125) {
    const r = pose(
      { x: m.p.x - k * m.atras[0], z: m.p.z - k * m.atras[1] },
      m.giro,
      B,
      m.ancho,
      h,
      e,
      j,
      vista,
      alcanzable,
    );
    f = r;
    if (r.cabe) break;
  }
  return f;
}
/** Sin cambiar el ángulo, lo más cerca que puede ir la cámara para que todos los puntos entren en un rectángulo de la pantalla. Los puntos y el resultado van en ejes de la cámara (z hacia atrás); el rectángulo, en tangentes. `cerca` y `lejos` acotan la distancia al punto más próximo. */
export function encajar(
  P: readonly Vector3[],
  r: { x0: number; x1: number; y0: number; y1: number },
  cerca: number,
  lejos: number,
  sal: Vector3,
): Vector3 {
  // cada punto deja un tramo de posiciones válidas a lo ancho y otro a lo alto; al alejarse, los tramos crecen hasta coincidir
  const tramo = (z: number, k: "x" | "y", u: number, v: number): [number, number] => {
    let lo = -Infinity,
      hi = Infinity;
    for (const p of P) {
      const f = z - p.z;
      lo = Math.max(lo, p[k] - v * f);
      hi = Math.min(hi, p[k] - u * f);
    }
    return [lo, hi];
  };
  const cabe = (z: number): boolean => {
      const [a, b] = tramo(z, "x", r.x0, r.x1),
        [c, d] = tramo(z, "y", r.y0, r.y1);
      return a <= b && c <= d;
    },
    zm = P.reduce((m, p) => Math.max(m, p.z), -Infinity);
  let a = zm + cerca,
    z = zm + lejos;
  if (cabe(a)) z = a;
  else
    for (let i = 0; i < 26; i++) {
      const m = (a + z) / 2;
      if (cabe(m)) z = m;
      else a = m;
    }
  // en el sentido en que sobra sitio, lo que se ve queda al centro
  const medio = (k: "x" | "y", u: number, v: number): number => {
    const [lo, hi] = tramo(z, k, u, v);
    let c = (lo + hi) / 2;
    for (let i = 0; i < 12; i++) {
      let x0 = Infinity,
        x1 = -Infinity,
        f0 = 1,
        f1 = 1;
      for (const p of P) {
        const f = z - p.z,
          x = (p[k] - c) / f;
        if (x < x0) {
          x0 = x;
          f0 = f;
        }
        if (x > x1) {
          x1 = x;
          f1 = f;
        }
      }
      c += (x0 + x1 - u - v) / (1 / f0 + 1 / f1);
    }
    return lo <= hi ? lim(c, lo, hi) : c;
  };
  return sal.set(medio("x", r.x0, r.x1), medio("y", r.y0, r.y1), z);
}
