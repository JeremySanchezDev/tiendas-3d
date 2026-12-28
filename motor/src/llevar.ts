import type { Group } from "three";
import type { Punto, Suelo } from "./choques";
import type { Jugador } from "./jugador";
import type { VistaLejos } from "./lejos";
import type { Rejilla } from "./ruta";
import { entraSale, mezcla } from "./suave";

/** Lo que un carro necesita saber de quien lo empuja. */
export type Guia = Pick<Jugador, "p" | "v" | "cuerpo" | "rapidez" | "w">;
export interface Carro {
  readonly grupo: Group;
  giro: number;
  /** tamaño mientras aparece o se guarda: 0..1. Lo que viene volando hacia él no se encoge */ escala: number;
  sucia: boolean;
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
  /** desde dónde rueda el carro hasta las manos; null si aparece en ellas */ private viene: Punto | null = null;
  private cruza = false;
  private readonly guia: { p: Punto; v: Punto; cuerpo: number; rapidez: number; w: number };
  constructor(
    private readonly j: Jugador,
    private readonly vista: VistaLejos,
    private readonly solo: Paso,
    private readonly con: Paso,
    private readonly nido: Punto & { giro: number },
    private readonly m: Medidas,
  ) {
    this.guia = { p: { x: nido.x, z: nido.z }, v: { x: 0, z: 0 }, cuerpo: nido.giro, rapidez: 0, w: 0 };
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
  sitio(p: Punto, giro: number): Punto {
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
  /** Toma el carro. `aqui`: está delante, en su sitio, y rueda hasta las manos; si no, aparece en ellas. */
  tomar(carro: Carro, aqui = false): boolean {
    if (this.si) return false;
    const { j, m, nido } = this,
      s = Math.sin(j.cuerpo),
      c = Math.cos(j.cuerpo);
    this.empieza(true, this.lugar(this.con, j.p.x - s * m.persona, j.p.z - c * m.persona));
    this.viene = aqui ? { x: nido.x, z: nido.z } : null;
    const g = this.guia;
    Object.assign(g.p, this.viene ?? this.a);
    g.cuerpo = carro.giro = j.cuerpo;
    carro.escala = aqui ? 1 : 0;
    carro.grupo.position.set(g.p.x, 0, g.p.z);
    carro.grupo.rotation.y = carro.giro;
    carro.sucia = true;
    if (j.quieto) this.acaba(carro);
    return true;
  }
  /** Lo deja: vuelve solo a su sitio, con lo que lleve dentro. */
  dejar(carro: Carro): boolean {
    if (!this.si) return false;
    const { j, m } = this,
      s = Math.sin(j.cuerpo),
      c = Math.cos(j.cuerpo);
    Object.assign(this.guia.p, j.p);
    this.guia.cuerpo = j.cuerpo;
    this.viene = null;
    this.empieza(false, this.lugar(this.solo, j.p.x + s * m.persona, j.p.z + c * m.persona));
    if (j.quieto) this.acaba(carro);
    return true;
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
  private acaba(carro: Carro): void {
    const { j, guia: g, nido } = this;
    this.cruza = false;
    this.k = 1;
    this.e = this.si ? 1 : 0;
    Object.assign(j.p, this.a);
    carro.escala = 1;
    carro.sucia = true;
    if (!this.si) {
      g.p.x = nido.x;
      g.p.z = nido.z;
      g.cuerpo = carro.giro = nido.giro;
    }
    this.aplica();
  }
  /** Devuelve si está cambiando: ese cuadro no se camina. */
  paso(dt: number, carro: Carro): boolean {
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
    } else carro.escala = this.si ? Math.min(1, this.k * 1.7) : Math.max(0, 1 - this.k * 1.4);
    carro.sucia = true;
    this.aplica();
    if (this.k >= 1) this.acaba(carro);
    return true;
  }
}
