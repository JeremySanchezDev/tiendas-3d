import type { Aparcado } from "./aparcado";
import type { Punto, Suelo } from "./choques";
import type { Jugador } from "./jugador";
import type { VistaLejos } from "./lejos";
import type { Rejilla } from "./ruta";
import { entraSale, mezcla } from "./suave";

/** Lo que un carro necesita saber de quien lo empuja. */
export type Guia = Pick<Jugador, "p" | "v" | "cuerpo" | "rapidez" | "w">;
export interface Carro {
  giro: number;
}
/** Por dónde cabe quien camina: solo, o con el carro por delante. */
export interface Paso {
  suelo: Suelo;
  rejilla: Rejilla;
}
interface Medidas {
  /** del centro del carro a quien lo empuja */ persona: number;
  /** del centro del carro a la cámara */ atras: number;
}
const DURA = 0.42;

/**
 * El carro es opcional. Sin él, el visitante es solo su cuerpo: gira sobre sus pies, cabe por más sitios y lleva los brazos sueltos.
 * Al tomarlo, el centro de lo que se mueve pasa al carro y la persona queda detrás. El cambio es continuo: nadie salta de sitio.
 */
export class Llevar {
  /** 0: camina suelto · 1: empuja el carro */ e = 0;
  si = false;
  private k = 0;
  /** de dónde partió la mezcla: puede cambiar de idea a medio camino */ private e0 = 0;
  private de: Punto = { x: 0, z: 0 };
  private a: Punto = { x: 0, z: 0 };
  /** dónde estaba el carro al tomarlo; null al dejarlo */ private viene: Punto | null = null;
  private cruza = false;
  private readonly guia: { p: Punto; v: Punto; cuerpo: number; rapidez: number; w: number };
  constructor(
    private readonly j: Jugador,
    private readonly vista: VistaLejos,
    private readonly solo: Paso,
    private readonly con: Paso,
    readonly sitio: Aparcado,
    private readonly m: Medidas,
  ) {
    this.guia = { p: { ...sitio.p }, v: { x: 0, z: 0 }, cuerpo: sitio.giro, rapidez: 0, w: 0 };
    sitio.siguen(solo.rejilla);
    this.aplica();
  }
  /** ¿Está pasando de un modo al otro? Mientras dura, nadie camina. */
  get cambiando(): boolean {
    return this.cruza;
  }
  /** Tiene las manos en el carro. */
  get empuja(): boolean {
    return this.si && this.e > 0.8;
  }
  get guardado(): boolean {
    return !this.si && !this.cruza;
  }
  /** Lo que sigue el carro: a quien lo empuja, o su sitio. */
  get lo(): Guia {
    return this.si && !this.cruza ? this.j : this.guia;
  }
  /** Punto de alcance: donde iría el carro. Con él se mide a qué se tiene al lado, lo lleve o no. */
  get alcance(): Punto {
    const j = this.j;
    return { x: j.p.x - Math.sin(j.cuerpo) * j.retraso, z: j.p.z - Math.cos(j.cuerpo) * j.retraso };
  }
  /** De un lugar pensado para llegar con el carro, dónde se para quien va sin él: sus ojos quedan en el mismo punto. */
  ante(p: Punto, giro: number): Punto {
    return this.cabe(this.j.retirado(p, giro));
  }
  cabe(p: Punto): Punto {
    const { suelo, rejilla } = this.j;
    return suelo.holgura(p.x, p.z) >= 0.004 ? p : rejilla.punto(rejilla.cercana(p.x, p.z));
  }
  /** El sitio libre más a mano al que se llega en línea recta. */
  private lugar(q: Paso, x: number, z: number): Punto {
    if (q.suelo.libre(x, z)) return { x, z };
    const { p } = this.j,
      R = q.rejilla;
    let mejor: Punto | null = null,
      d = Infinity;
    for (let k = 0; k < R.nx * R.nz; k++) {
      const c = R.punto(k),
        n = (c.x - x) ** 2 + (c.z - z) ** 2;
      if (n < d && n < 4 && q.suelo.holgura(c.x, c.z) >= 0.004 && this.solo.suelo.despejado(p, c)) {
        d = n;
        mejor = c;
      }
    }
    return mejor ?? R.punto(R.cercana(x, z));
  }
  /** Toma el carro, que está delante: se queda quieto y quien visita se acerca a las manijas. */
  tomar(): boolean {
    if (this.si) return false;
    const { j, sitio: q, guia: g } = this;
    q.quitar();
    this.empieza(true, this.con.suelo.libre(q.p.x, q.p.z) ? { ...q.p } : this.lugar(this.con, q.p.x, q.p.z));
    this.viene = { ...q.p };
    Object.assign(g.p, q.p);
    g.cuerpo = j.cuerpo;
    if (j.quieto) this.acaba();
    return true;
  }
  /** Lo deja aquí mismo, con lo que lleve dentro, y da un paso atrás. */
  dejar(carro: Carro): boolean {
    if (!this.si) return false;
    const { j, m, sitio: q, guia: g } = this,
      aqui = { ...j.p };
    q.poner(aqui, carro.giro, this.solo.rejilla, {
      x: aqui.x + Math.sin(j.cuerpo) * m.atras,
      z: aqui.z + Math.cos(j.cuerpo) * m.atras,
    });
    Object.assign(g.p, aqui);
    g.cuerpo = carro.giro;
    this.viene = null;
    const a = this.apartado(aqui, j.cuerpo);
    Object.assign(q.asidero, a);
    this.empieza(false, a);
    if (j.quieto) this.acaba();
    return true;
  }
  /** Lo guarda en otro sitio sin que nadie lo empuje. Se usa detrás de un fundido. */
  guardar(p: Punto & { giro: number }): void {
    if (!this.guardado) return;
    const { sitio: q, guia: g, m } = this;
    q.quitar();
    q.poner(p, p.giro);
    Object.assign(q.asidero, { x: p.x + Math.sin(p.giro) * m.atras, z: p.z + Math.cos(p.giro) * m.atras });
    Object.assign(g.p, { x: p.x, z: p.z });
    g.cuerpo = p.giro;
  }
  /** Quien camina pasa a este suelo con el carro en las manos, o sin él, tal como venía: sin acercarse ni apartarse. */
  pasar(si: boolean): void {
    if (si) this.sitio.quitar();
    this.si = si;
    this.cruza = false;
    this.viene = null;
    this.k = 1;
    this.e = this.e0 = si ? 1 : 0;
    this.aplica();
  }
  /** Detrás del carro, donde los ojos quedan en el mismo punto. Con algo a la espalda, lo más cerca que se pueda. */
  private apartado(p: Punto, cuerpo: number): Punto {
    const { suelo, rejilla } = this.solo;
    for (const giro of [0, 0.35, -0.35, 0.8, -0.8, 1.3, -1.3])
      for (let d = this.m.atras; d > 0.5; d -= 0.06) {
        const q = { x: p.x + Math.sin(cuerpo + giro) * d, z: p.z + Math.cos(cuerpo + giro) * d };
        if (suelo.holgura(q.x, q.z) >= 0.004) return q;
      }
    return rejilla.punto(rejilla.cercana(p.x + Math.sin(cuerpo) * this.m.atras, p.z + Math.cos(cuerpo) * this.m.atras));
  }
  private empieza(si: boolean, a: Punto): void {
    const j = this.j;
    this.si = si;
    this.cruza = true;
    this.k = 0;
    this.e0 = this.e;
    this.de = { ...j.p };
    this.a = a;
    j.parar();
    j.v.x = j.v.z = 0;
  }
  private aplica(): void {
    const { j, m, e } = this,
      q = this.si ? this.con : this.solo;
    j.suelo = q.suelo;
    j.rejilla = q.rejilla;
    j.op.atras = m.atras * e;
    j.retraso = m.atras - j.op.atras;
    this.vista.atras = m.persona * e;
  }
  private acaba(): void {
    this.cruza = false;
    this.k = 1;
    this.e = this.si ? 1 : 0;
    Object.assign(this.j.p, this.a);
    this.aplica();
  }
  /** Devuelve si está cambiando: ese cuadro no se camina. */
  paso(dt: number): boolean {
    if (!this.cruza) return false;
    const { j, guia: g, de, a, viene } = this;
    this.k = Math.min(1, this.k + dt / DURA);
    const t = entraSale(this.k);
    this.e = mezcla(this.e0, this.si ? 1 : 0, t);
    j.p.x = mezcla(de.x, a.x, t);
    j.p.z = mezcla(de.z, a.z, t);
    j.v.x = j.v.z = j.w = 0;
    if (viene) {
      g.p.x = mezcla(viene.x, a.x, t);
      g.p.z = mezcla(viene.z, a.z, t);
    }
    this.aplica();
    if (this.k >= 1) this.acaba();
    return true;
  }
}
