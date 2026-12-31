import type { PerspectiveCamera, Vector3 } from "three";
import type { Punto, Suelo } from "./choques";
import { largo, type Rejilla } from "./ruta";
import { giro, hacia, lim, mezcla, muelle, suave } from "./suave";

export interface OpcionesJugador {
  x: number;
  z: number;
  giro: number;
  alto: number;
  atras: number;
  /** cuánto mira hacia abajo al caminar, en radianes */ inclina: number;
  quieto: boolean;
  paso?: (fuerza: number) => void;
}
/** Cuánto bajan los ojos al agacharse del todo, y cuánto se adelantan. */
export const BAJA_OJOS = 0.52;
const ADELANTA = 0.12;
const PITCH_MIN = -1.3,
  PITCH_MAX = 0.75,
  VUELTA = 3.4;

/** El visitante: un círculo que lleva dentro la cámara (detrás) y el carro (delante). Por eso nada puede atravesar un mueble. */
export class Jugador {
  readonly p: Punto;
  readonly v: Punto = { x: 0, z: 0 };
  giro: number;
  mira: number;
  private wg = 0;
  private wm = 0;
  private camino: Punto[] = [];
  private meta: { giro: number; mira: number } | null = null;
  private alLlegar: (() => void) | null = null;
  private libreMira = false;
  private sg = { p: 0, v: 0 };
  private sm = { p: 0, v: 0 };
  private fase = 0;
  private balanceo = 0;
  /** velocidad angular real, para que el carro reaccione */ w = 0;
  private impulso = 0;
  quieto: boolean;
  sujeto = false;
  /** rumbo del cuerpo y del carro. En primera persona es el de la mirada */ cuerpo: number;
  /** tercera persona: la mirada queda libre y el cuerpo se vuelve hacia donde camina */ lejos = false;
  private wc = 0;
  /** cuánto más atrás se para quien va sin carro para ver lo mismo */ retraso = 0;
  /** quiere estar en cuclillas, y cuánto lo está ya (0 de pie, 1 del todo) */ agachado = false;
  baja = 0;
  /** compás de los pies que se ven, si se ven: la vista sube y baja con ellos */ compas: number | null = null;
  constructor(
    public suelo: Suelo,
    public rejilla: Rejilla,
    readonly op: OpcionesJugador,
  ) {
    this.p = { x: op.x, z: op.z };
    this.giro = this.cuerpo = op.giro;
    this.mira = op.inclina;
    this.quieto = op.quieto;
  }
  get rapidez(): number {
    return Math.hypot(this.v.x, this.v.z);
  }
  /** A dónde camina solo, si camina. */
  get destino(): Punto | null {
    return this.camino.at(-1) ?? null;
  }
  get andando(): boolean {
    return this.camino.length > 0 || this.meta !== null;
  }
  /** Camina hasta un punto (o lo más cerca posible) y al llegar mira hacia donde se le diga. */
  ir(b: Punto, mira?: { giro: number; mira?: number }, llegar?: () => void): void {
    this.libreMira = false;
    this.agachado = false; // quien va a algún sitio camina de pie
    this.camino = this.rejilla.ruta(this.p, b);
    this.meta = mira ? { giro: mira.giro, mira: mira.mira ?? this.op.inclina } : null;
    this.alLlegar = llegar ?? null;
    this.wg = this.wm = 0;
    this.sg = { p: 0, v: 0 };
    this.sm = { p: this.mira, v: 0 };
    if (this.quieto) {
      const f = this.camino.at(-1);
      if (f) {
        this.p.x = f.x;
        this.p.z = f.z;
      }
      this.v.x = this.v.z = 0;
      if (this.meta) {
        this.giro = this.cuerpo = this.meta.giro;
        this.mira = this.meta.mira;
      }
      this.termina();
    }
  }
  /** Afina hacia dónde mirar sin cortar el movimiento. Si quien camina ya mira por su cuenta, no insiste. */
  afinar(giro: number, mira: number): void {
    if (this.libreMira) return;
    if (this.meta) Object.assign(this.meta, { giro, mira });
    else this.ir(this.p, { giro, mira });
  }
  parar(): void {
    this.camino = [];
    this.meta = null;
    this.alLlegar = null;
  }
  private termina(): void {
    const f = this.alLlegar;
    this.camino = [];
    this.meta = null;
    this.alLlegar = null;
    f?.();
  }
  mirar(dx: number, dy: number, alto: number, fov: number): void {
    const k = ((fov * Math.PI) / 180 / alto) * 1.12;
    this.giro += dx * k;
    this.mira = lim(this.mira + dy * k, PITCH_MIN, PITCH_MAX);
    this.wg = this.wm = 0;
    if (this.andando) this.libreMira = true;
  }
  lanzar(vx: number, vy: number, alto: number, fov: number): void {
    const k = this.quieto ? 0 : ((fov * Math.PI) / 180 / alto) * 1.12;
    this.wg = lim(vx * k, -5, 5);
    this.wm = lim(vy * k, -3, 3);
  }
  /** Baja o se levanta. Va aparte del paso: también sigue mientras toma o deja el carro. */
  bajar(dt: number): void {
    const m = this.agachado ? 1 : 0;
    this.baja = this.quieto ? m : mezcla(this.baja, m, hacia(0.1, dt));
    if (Math.abs(this.baja - m) < 0.002) this.baja = m;
  }
  empujar(d: number): void {
    this.parar();
    this.impulso = lim(this.impulso - d * 0.012, -2.6, 2.6);
  }

  paso(dt: number, ejes: [number, number, number, boolean]): void {
    const antes = this.cuerpo,
      aparte = this.lejos ? 0 : giro(this.giro, this.cuerpo);
    let rumbo: number | null = null,
      llego = false;
    let [a, l, g] = ejes;
    const manual = a !== 0 || l !== 0;
    if (this.sujeto) {
      a = l = g = 0;
      this.impulso = 0;
    } else if (manual || g) this.parar();
    let vx = 0,
      vz = 0,
      tau = 0.11;
    const s = Math.sin(this.giro),
      c = Math.cos(this.giro);
    if (this.camino.length) {
      const p = this.p;
      while (this.camino.length > 1 && Math.hypot(this.camino[0]!.x - p.x, this.camino[0]!.z - p.z) < 0.16)
        this.camino.shift();
      const q = this.camino[0]!,
        dx = q.x - p.x,
        dz = q.z - p.z,
        d = Math.hypot(dx, dz),
        resta = largo(p, this.camino);
      if (resta < 0.025) {
        this.camino = [];
        this.v.x = this.v.z = 0;
        if (!this.meta) this.termina();
      } else {
        const rap = Math.min(
          this.lejos ? 3.2 : 4.6,
          Math.sqrt(2 * 3.4 * resta) + 0.08,
          Math.max(1.1, this.rapidez + 6.5 * dt),
        );
        vx = (dx / d) * rap;
        vz = (dz / d) * rap;
        tau = 0.035;
        if (resta < 0.3) tau = 0.001;
        const tope = resta / dt;
        if (Math.hypot(vx, vz) > tope) {
          const e = tope / Math.hypot(vx, vz);
          vx *= e;
          vz *= e;
        }
        if (!this.libreMira) {
          // mira un poco más adelante del camino; al final, hacia la meta
          let falta = 1.5,
            f = p,
            o = this.camino[0]!;
          for (const w of this.camino) {
            const L = Math.hypot(w.x - f.x, w.z - f.z);
            o = w;
            if (L >= falta) {
              o = { x: f.x + ((w.x - f.x) * falta) / L, z: f.z + ((w.z - f.z) * falta) / L };
              break;
            }
            falta -= L;
            f = w;
          }
          const ruta = Math.hypot(o.x - p.x, o.z - p.z) > 0.25 ? Math.atan2(-(o.x - p.x), -(o.z - p.z)) : this.giro,
            m = this.meta ? suave(2.1, 0.5, resta) : 0;
          this.girarHacia(
            m > 0 && this.meta ? ruta + giro(ruta, this.meta.giro) * m : ruta,
            this.meta ? mezcla(this.op.inclina, this.meta.mira, m) : this.op.inclina,
            dt,
            4.2,
          );
        }
        if (this.lejos) {
          const r = Math.atan2(-dx, -dz),
            m = this.meta ? suave(1.1, 0.25, resta) : 0;
          rumbo = m > 0 && this.meta ? r + giro(r, this.meta.giro) * m : r;
          if (resta > 0.9) {
            const e = this.freno(rumbo);
            vx *= e;
            vz *= e;
          }
        }
      }
    } else if (this.meta) {
      const M = this.meta;
      if (!this.libreMira) this.girarHacia(M.giro, M.mira, dt, 7);
      if (this.lejos) rumbo = M.giro;
      // avisa apenas queda de frente; subir o bajar la mirada puede terminar un poco después
      if (
        (this.libreMira || (Math.abs(giro(this.giro, M.giro)) < 0.012 && Math.abs(this.sg.v) < 0.08)) &&
        (!this.lejos || Math.abs(giro(this.cuerpo, M.giro)) < 0.03)
      ) {
        const f = this.alLlegar;
        this.alLlegar = null;
        f?.();
        llego =
          this.meta === M && (this.libreMira || (Math.abs(this.mira - M.mira) < 0.006 && Math.abs(this.sm.v) < 0.05));
      }
    } else {
      if (Math.abs(this.impulso) > 0.02) {
        a += this.impulso;
        this.impulso *= Math.exp(-dt / 0.22);
      }
      const r = (this.lejos ? (ejes[3] ? 3.3 : 1.95) : ejes[3] ? 3.7 : 2.25) * mezcla(1, ejes[3] ? 0.42 : 0.5, this.baja);
      vx = (-s * a + c * l) * r;
      vz = (-c * a - s * l) * r;
      if (!manual) tau = 0.13;
      if (this.lejos && Math.hypot(vx, vz) > 0.05) {
        rumbo = Math.atan2(-vx, -vz);
        const e = this.freno(rumbo);
        vx *= e;
        vz *= e;
      }
      if (g) this.wg = mezcla(this.wg, g * 1.9, hacia(0.09, dt));
      else this.wg *= Math.exp(-dt / 0.16);
      this.wm *= Math.exp(-dt / 0.14);
      this.giro += this.wg * dt;
      this.mira = lim(this.mira + this.wm * dt, PITCH_MIN, PITCH_MAX);
    }
    const k = hacia(tau, dt);
    this.v.x += (vx - this.v.x) * k;
    this.v.z += (vz - this.v.z) * k;
    if (this.rapidez < 0.004) this.v.x = this.v.z = 0;
    const x0 = this.p.x,
      z0 = this.p.z;
    if (this.v.x || this.v.z) this.suelo.mover(this.p, this.v, dt);
    const real = Math.hypot(this.p.x - x0, this.p.z - z0),
      rap = dt > 0 ? real / dt : 0;
    this.balanceo = mezcla(this.balanceo, this.quieto ? 0 : lim(rap / 2.4, 0, 1), hacia(0.18, dt));
    const f0 = Math.floor(this.fase / Math.PI);
    this.fase += real * 4.1;
    if (Math.floor(this.fase / Math.PI) !== f0 && rap > 0.5 && !this.lejos) this.op.paso?.(lim(rap / 3.5, 0.3, 1));
    if (this.lejos) this.volver(rumbo, dt);
    else {
      this.cuerpo = this.giro + (Math.abs(aparte) < 1e-4 ? 0 : aparte * Math.exp(-dt / 0.1));
      this.wc = 0;
    }
    this.w = dt > 0 ? giro(antes, this.cuerpo) / dt : 0;
    if (this.giro > Math.PI) this.giro -= Math.PI * 2;
    else if (this.giro < -Math.PI) this.giro += Math.PI * 2;
    if (this.cuerpo > Math.PI) this.cuerpo -= Math.PI * 2;
    else if (this.cuerpo < -Math.PI) this.cuerpo += Math.PI * 2;
    if (llego) this.termina();
  }
  /** Con el carro mirando a otro lado se avanza despacio: primero hay que girarlo. */
  private freno(rumbo: number): number {
    return mezcla(1, 0.16, suave(0.5, 1.9, Math.abs(giro(this.cuerpo, rumbo))));
  }
  private volver(g: number | null, dt: number): void {
    if (g === null) {
      this.wc *= Math.exp(-dt / 0.07);
      this.cuerpo += this.wc * dt;
      return;
    }
    const s = { p: -giro(this.cuerpo, g), v: lim(this.wc, -VUELTA, VUELTA) },
      p = s.p;
    muelle(s, 0, 9, dt);
    const d = lim(s.p - p, -VUELTA * dt, VUELTA * dt);
    this.cuerpo += d;
    this.wc = dt > 0 ? d / dt : 0;
  }
  private girarHacia(g: number, m: number, dt: number, w: number): void {
    this.sg.p = -giro(this.giro, g);
    const v = lim(this.sg.v, -3.2, 3.2);
    this.sg.v = v;
    const p = this.sg.p;
    muelle(this.sg, 0, w, dt);
    this.giro += lim(this.sg.p - p, -3 * dt, 3 * dt);
    this.sm.p = this.mira;
    muelle(this.sm, m, w * 0.8, dt);
    this.mira = this.sm.p;
  }
  /**
   * Sigue exactamente donde iba otro, en otras medidas: posición, impulso y mirada, sin que se note el cambio.
   * `a` pasa un punto de unas a otras; `d`, cuánto giran unas respecto de otras.
   */
  seguirA(o: Jugador, a: (x: number, z: number) => Punto, d: number): void {
    const p = a(o.p.x, o.p.z),
      q = a(o.p.x + o.v.x, o.p.z + o.v.z);
    this.parar();
    Object.assign(this.p, p);
    this.v.x = q.x - p.x;
    this.v.z = q.z - p.z;
    this.giro = o.giro + d;
    this.cuerpo = o.cuerpo + d;
    this.mira = o.mira;
    this.w = o.w;
    this.wg = o.wg;
    this.wm = o.wm;
    this.wc = o.wc;
    this.sg = { ...o.sg };
    this.sm = { ...o.sm };
    this.fase = o.fase;
    this.balanceo = o.balanceo;
    this.impulso = o.impulso;
    this.quieto = o.quieto;
    this.agachado = o.agachado;
    this.baja = o.baja;
    this.lejos = o.lejos;
    this.sujeto = false;
  }
  /** Un lugar pensado para el carro, corrido hacia atrás si no se lleva. */
  retirado(p: Punto, giro: number): Punto {
    return { x: p.x + Math.sin(giro) * this.retraso, z: p.z + Math.cos(giro) * this.retraso };
  }
  /** Dónde quedan los ojos si se para en `p` mirando hacia ese rumbo. */
  ojos(p: Punto, giro: number, en: Vector3): Vector3 {
    return en.set(p.x + Math.sin(giro) * this.op.atras, this.op.alto, p.z + Math.cos(giro) * this.op.atras);
  }
  /** Coloca la cámara detrás del centro, con un vaivén mínimo al andar. */
  camara(c: PerspectiveCamera): void {
    const s = Math.sin(this.giro),
      k = Math.cos(this.giro),
      b = this.balanceo,
      q = this.op.atras - ADELANTA * this.baja,
      fase = this.compas === null ? this.fase : (this.compas * 2 + 0.5) * Math.PI,
      y = this.op.alto - BAJA_OJOS * this.baja - Math.abs(Math.sin(fase)) * 0.016 * b + 0.008 * b,
      l = Math.sin(fase) * 0.009 * b;
    c.rotation.order = "YXZ";
    c.position.set(this.p.x + s * q + k * l, y, this.p.z + k * q - s * l);
    c.rotation.set(this.mira, this.giro, -Math.sin(fase) * 0.0016 * b);
  }
}
