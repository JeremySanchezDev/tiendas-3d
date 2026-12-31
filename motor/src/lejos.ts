import { type PerspectiveCamera, Vector3 } from "three";
import { BAJA_OJOS, type Jugador } from "./jugador";
import { entraSale, hacia, lim, mezcla, suave } from "./suave";

/** Caja que la cámara no debe atravesar. */
export interface Tope {
  x0: number;
  x1: number;
  y0: number;
  y1: number;
  z0: number;
  z1: number;
}
const MARGEN = 0.17,
  PIVOTE = 1.46,
  LADO = 0.4,
  CERCA = 1.5,
  LEJOS = 3.3,
  _o = new Vector3(),
  _d = new Vector3(),
  _p = new Vector3(),
  EJES = ["x", "y", "z"] as const;

/** Parte del recorrido o → o+d que queda libre (0..1). Las cajas que ya contienen el punto de partida no cuentan. */
export function despejado(o: Vector3, d: Vector3, sala: Tope, topes: readonly Tope[], m = MARGEN): number {
  let t = 1;
  for (const e of EJES) {
    const lo = sala[`${e}0`] + m,
      hi = sala[`${e}1`] - m,
      v = d[e];
    if (v > 1e-9) t = Math.min(t, Math.max(0, (hi - o[e]) / v));
    else if (v < -1e-9) t = Math.min(t, Math.max(0, (lo - o[e]) / v));
  }
  for (const b of topes) {
    let n = -Infinity,
      f = Infinity,
      dentro = true;
    for (const e of EJES) {
      const lo = b[`${e}0`] - m,
        hi = b[`${e}1`] + m,
        v = d[e];
      if (o[e] <= lo || o[e] >= hi) dentro = false;
      if (Math.abs(v) < 1e-9) {
        if (o[e] <= lo || o[e] >= hi) {
          n = Infinity;
          break;
        }
        continue;
      }
      const i = 1 / v,
        s = (lo - o[e]) * i,
        u = (hi - o[e]) * i;
      n = Math.max(n, Math.min(s, u));
      f = Math.min(f, Math.max(s, u));
    }
    if (!dentro && n < f && n >= 0 && n < t) t = n;
  }
  return t;
}

/** Cuánto tapa alguien parado en `q` a la persona de `p`, mirada desde `c`: 0 nada, 1 la cubre. Solo cuenta quien está entre las dos. */
export function tapa(c: { x: number; z: number }, p: { x: number; z: number }, q: { x: number; z: number }): number {
  const dx = p.x - c.x,
    dz = p.z - c.z,
    L = Math.hypot(dx, dz);
  if (L < 0.5) return 0;
  const a = ((q.x - c.x) * dx + (q.z - c.z) * dz) / L,
    lado = Math.abs((q.x - c.x) * dz - (q.z - c.z) * dx) / L;
  if (a <= 0) return 0;
  // visto de cerca ocupa más: lo que estorba a los lados se estrecha hacia la cámara, pero nunca es menos que medio cuerpo
  const ancho = 0.28 + 0.3 * Math.min(1, a / L);
  return (1 - suave(ancho, ancho + 0.22, lado)) * (1 - suave(L - 0.45, L - 0.2, a));
}

/** La cámara que acompaña a la persona desde atrás. Comparte la mirada con la primera persona: solo cambia desde dónde se mira, y por eso pasar de una a otra es un desplazamiento limpio. */
export class VistaLejos {
  /** recorrido entre los ojos (0) y detrás de la persona (1) */ t = 0;
  activa = false;
  /** en una pantalla angosta, mientras se lee algo, la cámara pasa a los ojos */ cerca = false;
  /** distancia que pide quien mira */ quiere = 2.4;
  private d = 2.4;
  /** cuánto se ve a la persona: se desvanece si la cámara queda encima */ opacidad = 1;
  /** cuánto ha bajado la persona: la cámara baja con ella */ private baja = 0;
  /** `atras`: de donde está parado el visitante al cuerpo de la persona. */
  constructor(
    private readonly sala: Tope,
    private readonly topes: readonly Tope[],
    public atras = 0,
  ) {}
  get visible(): boolean {
    return this.t > 0;
  }
  /** Dónde va la cámara si nada estorba: metros a la derecha y hacia atrás. */
  detras(aspecto: number, mira: number): { lado: number; atras: number } {
    return {
      lado: LADO * lim(aspecto / 1.2, 0.3, 1),
      atras: this.quiere * mezcla(1.18, 1, suave(0.5, 1.1, aspecto)) * Math.cos(mira),
    };
  } // de pie, el celular ve menos a los lados
  /** Sigue donde iba otra cámara, para que al cambiar de sala no salte. */
  tomar(o: VistaLejos): void {
    this.t = o.t;
    this.d = o.d;
    this.activa = o.activa;
    this.cerca = o.cerca;
    this.quiere = o.quiere;
    this.opacidad = o.opacidad;
  }
  alejar(f: number): void {
    this.quiere = lim(this.quiere * f, CERCA, LEJOS);
  }
  /** Deja en `_o` el hombro del que cuelga la cámara y en `_d` el brazo entero hacia atrás. Devuelve cuánto mide y cuánto de eso está libre. */
  private brazo(x: number, z: number, giro: number, mira: number, aspecto: number, d: number): [number, number] {
    const s = Math.sin(giro),
      k = Math.cos(giro),
      { lado, atras: quiere } = this.detras(aspecto, 0),
      cm = Math.cos(mira);
    _o.set(x, PIVOTE - this.baja + 0.12 * (1 - d / quiere), z);
    _d.set(k * lado, 0, -s * lado);
    _o.addScaledVector(_d, despejado(_o, _d, this.sala, this.topes, 0.12));
    _d.set(s * cm * quiere, -Math.sin(mira) * quiere, k * cm * quiere);
    return [quiere, Math.max(0.35, despejado(_o, _d, this.sala, this.topes) * quiere)];
  }
  /** Dónde termina la cámara si el visitante se para en `p` y mira hacia allá. */
  donde(p: { x: number; z: number }, giro: number, mira: number, aspecto: number, en: Vector3): Vector3 {
    const x = p.x + Math.sin(giro) * this.atras,
      z = p.z + Math.cos(giro) * this.atras;
    let [Q, L] = this.brazo(x, z, giro, mira, aspecto, this.quiere);
    [Q, L] = this.brazo(x, z, giro, mira, aspecto, L);
    return en.copy(_o).addScaledVector(_d, L / Q);
  }
  /** Se llama con la cámara ya puesta en los ojos. `x, z` es dónde está parada la persona. */
  paso(c: PerspectiveCamera, j: Jugador, x: number, z: number, dt: number): void {
    const va = this.activa && !this.cerca;
    this.baja = BAJA_OJOS * 0.8 * j.baja;
    this.t = j.quieto ? (va ? 1 : 0) : lim(this.t + (va ? dt : -dt) / 0.55, 0, 1);
    if (!this.t) {
      this.d = this.quiere;
      return;
    }
    const [quiere, libre] = this.brazo(x, z, j.giro, j.mira, c.aspect, this.d);
    this.d = libre < this.d ? mezcla(this.d, libre, hacia(0.05, dt)) : mezcla(this.d, libre, hacia(0.4, dt));
    if (this.d > libre) this.d = Math.max(libre, this.d - 9 * dt); // nunca espera dentro de un mueble
    _o.addScaledVector(_d, this.d / quiere);
    c.position.lerp(_o, entraSale(this.t));
    c.rotation.z *= 1 - this.t;
    _p.set(x, lim(c.position.y, 0.9 - this.baja, 1.62 - this.baja), z);
    this.opacidad = suave(0.36, 0.8, _p.distanceTo(c.position));
  }
}
