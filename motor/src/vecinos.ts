import { Vector3 } from "three";
import { Andante, CUERPO, type Estorbo } from "./andante";
import type { Punto, Suelo } from "./choques";
import { Rejilla } from "./ruta";
import type { Carga } from "./clientela";
import { giro, lim } from "./suave";
/** El papel de cada quien: la asesora sale al encuentro, el cajero no deja su puesto y los clientes recorren. */
export type IdPersona = "asesora" | "cajero" | "cliente" | "clienta" | "senor" | "senora" | "senorita" | "joven";
/** Quien no trabaja aquí: pasea, mira y compra. */
export const esCliente = (id: IdPersona): boolean => id !== "asesora" && id !== "cajero";
/** Lo que hacen con las manos. «toca» va a `blanco`; «escanea» le apunta con el celular y «muestra» le enseña la pantalla. */
export type Gesto = "nada" | "escanea" | "muestra" | "toca" | "piensa" | "saluda" | "explica" | "teclea" | "junta" | "lleva";
/** Un sitio donde pararse a mirar algo. */
export interface Puesto {
  p: Punto;
  giro: number;
  /** null: solo es donde se espera */ lugar: string | null;
  /** lo que se mira desde ahí */ mira: Vector3[];
  /** lo que se alcanza con la mano */ toca: Vector3[];
  /** los códigos QR que se leen desde ahí */ codigos?: Vector3[];
}
/** Quien visita, como lo ven los demás: su círculo con el carrito, sus ojos, hacia dónde mira y a dónde va. */
export interface Visitante {
  p: Punto;
  /** cuánto ocupa: menos si no lleva carrito */ r?: number;
  v: Punto;
  ojos: Vector3;
  vo: Punto;
  mira: Punto;
  meta: Punto | null;
}
type Fase = "va" | "esta" | "charla" | "atiende" | "escucha" | "compra" | "recado";

/** El sitio donde vive la gente: por dónde anda, qué mira y cómo es la caja. */
export interface Local {
  /** cuánta luz de frente recibe quien conversa; más si el sitio es oscuro */ foco?: number;
  suelo: Suelo;
  sitios: Puesto[];
  /** donde espera la asesora: a la vista de quien entra, sin estorbar */ espera: Puesto[];
  /** la puerta de la calle, y hacia dónde se mira al entrar */ puerta: Punto;
  llega: number;
  /** rincones que casi nunca se están mirando: por ahí aparece cada persona */ entradas: Punto[];
  /** lugares con menos visitas que los demás */ poco: readonly string[];
  /** lugares donde no se conversa con la asesora */ aparte: readonly string[];
  /** lo que ocupa quien visita con su carro */ radio: number;
  caja: {
    /** el mostrador */ centro: Punto;
    /** detrás, donde se mueve quien cobra */ suelo: Suelo;
    /** su puesto de trabajo y el de atender; siempre mira hacia -z */ trabajo: Punto;
    atencion: Punto;
    /** delante, donde espera quien compra; mira hacia +z */ cliente?: Punto;
    /** lo que mira mientras trabaja */ mira: Vector3;
    /** el teclado, si lo hay */ teclas: Vector3 | null;
    /** lo que arregla con las manos, si no hay teclado */ toca: Vector3[];
  };
}
/** Lo más cerca que alguien queda de unos ojos. */
const CARA = 0.62;
const QUIETO: Punto = { x: 0, z: 0 };
export class Vecino {
  fase: Fase = "esta";
  puesto: Puesto | null = null;
  /** hasta cuándo dura lo que hace */ t = 0;
  quedan = 0;
  foco: Vector3 | null = null;
  gesto: Gesto = "nada";
  readonly blanco = new Vector3();
  habla = 0;
  sonrie = 0;
  /** segundos que faltan para volver a fijarse en quien visita */ ignora = 0;
  /** segundos que lleva mirándolo */ ve = 0;
  con: Vecino | null = null;
  /** qué pasa cuando llega al mostrador */ llego: (() => void) | null = null;
  /** haciendo un recado: a dónde va; null al llegar */ destino: { p: Punto; giro: number } | null = null;
  /** lo que tiene en las manos */ lleva: Carga | null = null;
  /** cruza la puerta de la calle */ saliendo = false;
  private saluda = 0;
  /** punto que miran los demás al hablarle */ readonly cara = new Vector3();
  constructor(
    readonly id: IdPersona,
    readonly a: Andante,
    /** altura de sus ojos */ readonly ojos: number,
  ) {}
  /** Levanta la mano un momento. */
  saludo(s: number): void {
    this.saluda = s;
  }
  get saludando(): boolean {
    return this.saluda > 0;
  }
  pasa(dt: number): void {
    this.t -= dt;
    this.ignora -= dt;
    this.saluda -= dt;
    this.cara.set(this.a.p.x, this.ojos, this.a.p.z);
  }
}

/** Lo que hace la gente: recorre, mira, toca, atiende y cede el paso. No dibuja nada, y por eso se puede probar a fondo. */
export class Vecinos {
  readonly L: Vecino[] = [];
  readonly rejilla: Rejilla;
  /** en calma nadie camina ni agita las manos */ quieto = false;
  private readonly E: Estorbo[] = [];
  private readonly libres: Estorbo[] = [];
  private atendio = 14;
  private yaSaludo = false;
  constructor(
    readonly local: Local,
    private readonly azar: () => number = Math.random,
  ) {
    this.rejilla = new Rejilla(local.suelo);
  }
  /** Algo cambió de sitio: quien va caminando vuelve a elegir por dónde. */
  repensar(): void {
    for (const { a } of this.L) if (a.meta) a.ir(a.meta, a.frente);
  }
  de(id: IdPersona): Vecino | undefined {
    return this.L.find((v) => v.id === id);
  }
  private entre(a: number, b: number): number {
    return a + (b - a) * this.azar();
  }
  private uno<X>(L: readonly X[]): X | undefined {
    return L[Math.floor(this.azar() * L.length) % Math.max(1, L.length)];
  }

  /** Alguien llega. Sin sitio propio aparece en la puerta; el cajero, en su puesto. */
  entra(id: IdPersona, ojos: number, en: Punto = this.local.puerta): Vecino {
    const caja = id === "cajero",
      s = caja ? this.local.caja.suelo : this.local.suelo,
      p = caja ? this.local.caja.trabajo : en,
      v = new Vecino(
        id,
        new Andante(
          s,
          caja ? new Rejilla(s, 0.1, 0.004) : this.rejilla,
          p.x,
          p.z,
          caja ? 0 : this.local.llega,
          caja ? 0.5 : id === "clienta" || id === "senora" ? 0.92 : id === "senor" || id === "senorita" ? 0.98 : 1.04,
        ),
        ojos,
      );
    v.t = this.entre(1, 3);
    this.L.push(v);
    return v;
  }
  /** Se para aquí mismo, sin caminar: para empezar ya en su sitio. */
  ubica(v: Vecino, q: Puesto): void {
    v.a.poner(q.p.x, q.p.z, q.giro);
    v.puesto = q;
    v.quedan = 4;
    v.fase = "esta";
    v.t = 0;
  }

  /** Quien visita quiere hablar: deja lo que hacía, se queda y le da la cara. */
  charla(v: Vecino): void {
    this.suelta(v);
    v.fase = "charla";
    if (v.id === "cajero") v.a.ir(this.local.caja.atencion, 0);
    else v.a.parar();
    v.gesto = "nada";
  }
  /** Fin de la conversación: sigue con lo suyo. */
  sigue(v: Vecino): void {
    if (v.fase !== "charla") return;
    v.fase = "esta";
    v.t = 1.2;
    v.quedan = 1;
    v.habla = 0;
    v.sonrie = 0.3;
    v.gesto = "nada";
    v.ignora = 14;
  }
  /** Quien visita atiende la caja: esa persona viene al mostrador y espera ahí. */
  compra(v: Vecino, llego: () => void): void {
    this.suelta(v);
    v.fase = "compra";
    v.puesto = null;
    v.gesto = "nada";
    v.foco = null;
    v.t = 25;
    v.llego = llego;
    const q = this.local.caja.cliente!;
    if (this.quieto) v.a.poner(q.x, q.z, Math.PI);
    else v.a.ir(q, Math.PI);
  }
  /** Ya pagó: se despide y sigue paseando. */
  seVa(v: Vecino): void {
    if (v.fase !== "compra") return;
    v.fase = "esta";
    v.llego = null;
    v.t = this.quieto ? 3 : 1.7;
    v.quedan = 0;
    v.habla = 0;
    v.ignora = 20;
    v.gesto = "nada";
    if (!this.quieto) v.saludo(1.6);
  }
  /** Va a hacer algo concreto: hasta que se le libere, nadie más decide por esa persona. */
  acude(v: Vecino, p: Punto, g: number): void {
    this.suelta(v);
    v.fase = "recado";
    v.puesto = null;
    v.gesto = "nada";
    v.foco = null;
    v.destino = { p, giro: g };
    v.a.ir(p, g);
  }
  /** Sigue con su recado después de conversar. */
  retoma(v: Vecino): void {
    if (v.destino) this.acude(v, v.destino.p, v.destino.giro);
    else {
      this.suelta(v);
      v.fase = "recado";
    }
  }
  libera(v: Vecino): void {
    v.destino = null;
    if (v.fase !== "recado") return;
    v.fase = "esta";
    v.puesto = null;
    v.foco = null;
    v.gesto = "nada";
    v.sonrie = 0;
    v.quedan = 0;
    v.t = 0.4;
  }
  /** a quién le está cobrando el cajero */ cobra: Vecino | null = null;
  /** alguien apuntó su celular a un código */ alEscanear: ((v: Vecino) => void) | null = null;
  /** Quien cobra acerca el lector a ese punto, y ahí se queda unos segundos. */
  lector(en: Vector3 | null, s = 1): void {
    const v = this.de("cajero");
    if (!v || v.fase === "charla") return;
    if (en) v.blanco.copy(en);
    v.gesto = en ? "toca" : "junta";
    v.foco = en ? v.blanco : null;
    v.t = s;
  }
  private suelta(v: Vecino): void {
    const o = v.con;
    v.con = null;
    v.habla = 0;
    if (o) {
      o.con = null;
      o.habla = 0;
      if (o.fase === "atiende" || o.fase === "escucha") {
        o.fase = "esta";
        o.t = 0.5;
        o.quedan = 2;
        o.gesto = "nada";
      }
    }
  }

  /** ¿Se puede ir a ese sitio sin quitárselo a nadie ni meterse en lo que quien visita está mirando? */
  private sirve(q: Punto, v: Vecino, u: Visitante): boolean {
    if (this.local.suelo.holgura(q.x, q.z) < 0) return false; // ahí dejaron el carro
    if (
      Math.hypot(q.x - u.p.x, q.z - u.p.z) < 1.75 ||
      Math.hypot(q.x - u.ojos.x, q.z - u.ojos.z) < 1.5 ||
      (u.meta && Math.hypot(q.x - u.meta.x, q.z - u.meta.z) < 1.55)
    )
      return false; // junto a quien visita, o justo a donde va
    for (const o of this.L) {
      if (o === v || o.id === "cajero") continue;
      const m = o.a.meta ?? o.a.p;
      if (Math.hypot(q.x - m.x, q.z - m.z) < 1.3) return false;
    }
    return true;
  }
  /** Elige otro sitio, a unos pasos, y camina hasta él. */
  private otro(v: Vecino, u: Visitante): void {
    if (v.id === "asesora") {
      const L = this.local.espera.filter((q) => this.sirve(q.p, v, u)),
        M = L.filter((q) => q !== v.puesto),
        q = this.uno(M.length ? M : L);
      if (q) {
        v.puesto = q;
        this.manda(v, q.p, q.giro);
      } else v.t = 1.5;
      return;
    }
    const p = v.a.p,
      L = this.local.sitios.filter((q) => q.lugar !== v.puesto?.lugar && this.sirve(q.p, v, u)),
      peso = (q: Puesto): number => {
        const d = Math.hypot(q.p.x - p.x, q.p.z - p.z);
        return (d < 1 ? 0.3 : d < 6 ? 1 : 0.35) * (this.local.poco.includes(q.lugar!) ? 0.7 : 1);
      };
    let r = this.azar() * L.reduce((s, q) => s + peso(q), 0),
      q = L[0];
    for (const x of L) {
      r -= peso(x);
      if (r <= 0) {
        q = x;
        break;
      }
    }
    if (q) {
      v.puesto = q;
      this.manda(v, q.p, q.giro);
    } else v.t = 2;
  }
  private manda(v: Vecino, p: Punto, g: number): void {
    v.fase = "va";
    v.gesto = "nada";
    v.foco = null;
    v.a.ir(p, g);
    if (!v.a.andando) v.t = 0;
  }

  /** Qué hace mientras está en un sitio: mirar esto o aquello, tocar una pieza, pensarlo. */
  private rato(v: Vecino, u: Visitante): void {
    const q = v.puesto;
    if (v.id === "asesora") {
      if (q && v.quedan-- > 0) {
        v.gesto = "junta";
        v.foco = null;
        v.a.frente = q.giro + this.entre(-0.7, 0.7);
        v.t = this.entre(3, 7);
        v.sonrie = 0.25;
        return;
      }
      if (!this.atender(v, u)) {
        v.quedan = Math.floor(this.entre(2, 5));
        if (this.quieto) v.t = 5;
        else this.otro(v, u);
      }
      return;
    }
    if (v.quedan-- <= 0) {
      v.quedan = Math.floor(this.entre(3, 7));
      if (!this.quieto) {
        this.otro(v, u);
        return;
      }
    }
    if (!q) {
      v.t = 1;
      return;
    }
    v.sonrie = 0;
    v.a.frente = q.giro + this.entre(-0.16, 0.16);
    const k = this.azar();
    if (k < 0.3 && q.toca.length && !this.quieto) {
      v.blanco.copy(this.uno(q.toca)!);
      v.foco = v.blanco;
      v.gesto = "toca";
      v.t = this.entre(2, 3.6);
    } else if (k < 0.55 && q.codigos?.length && !this.quieto) {
      v.blanco.copy(this.uno(q.codigos)!);
      v.foco = v.blanco;
      v.gesto = "escanea";
      v.t = this.entre(3, 4.6);
      this.alEscanear?.(v);
    } else {
      v.foco = this.uno(q.mira) ?? null;
      v.gesto = k > 0.74 ? "piensa" : "nada";
      v.t = v.gesto === "piensa" ? this.entre(3.5, 6) : this.entre(1.4, 4);
    }
  }
  /** La asesora se acerca a un cliente que está mirando un estante y conversan un rato. */
  private atender(a: Vecino, u: Visitante): boolean {
    if (this.atendio > 0 || this.quieto || Math.hypot(a.a.p.x - u.p.x, a.a.p.z - u.p.z) < 3) return false;
    const L = this.L.filter(
      (o) =>
        esCliente(o.id) &&
        o.fase === "esta" &&
        o.puesto &&
        !this.local.aparte.includes(o.puesto.lugar!) &&
        !o.con,
    );
    const o = this.uno(L);
    if (!o) return false;
    const P = o.a.p,
      c = Math.cos(o.puesto!.giro);
    for (const l of a.a.p.x > P.x ? [1, -1] : [-1, 1]) {
      const q = { x: P.x + l * 0.92, z: P.z + c * 0.22 };
      if (this.local.suelo.holgura(q.x, q.z) < 0.02 || Math.hypot(q.x - u.p.x, q.z - u.p.z) < 1.9) continue;
      a.con = o;
      o.con = a;
      a.puesto = null;
      this.manda(a, q, Math.atan2(-(P.x - q.x), -(P.z - q.z)));
      a.quedan = Math.floor(this.entre(4, 8));
      this.atendio = this.entre(45, 80);
      return true;
    }
    return false;
  }
  /** Una vuelta de conversación: habla una, la otra escucha y a ratos miran la pieza. */
  private turno(a: Vecino, o: Vecino): void {
    if (a.quedan-- <= 0) {
      this.suelta(a);
      a.fase = "esta";
      a.t = 0.4;
      a.quedan = 0;
      return;
    }
    const suya = a.quedan % 2 === 0,
      habla = suya ? a : o,
      oye = suya ? o : a,
      pieza = o.puesto?.mira.length ? this.uno(o.puesto.mira)! : null;
    a.t = this.entre(2, 3.8);
    habla.habla = 1;
    oye.habla = 0;
    oye.foco = habla.cara;
    habla.foco = this.azar() < 0.45 && pieza ? pieza : oye.cara;
    habla.gesto = suya || this.azar() < 0.4 ? "explica" : "nada";
    oye.gesto = !suya ? "junta" : "nada";
    a.sonrie = 0.4;
    o.sonrie = 0.25;
    o.a.frente =
      o.puesto!.giro + lim(giro(o.puesto!.giro, Math.atan2(-(a.a.p.x - o.a.p.x), -(a.a.p.z - o.a.p.z))), -0.75, 0.75);
    a.a.frente =
      Math.atan2(-(o.a.p.x - a.a.p.x), -(o.a.p.z - a.a.p.z)) + lim(giro(a.a.frente, o.puesto!.giro), -0.3, 0.3);
  }
  /** El cajero teclea, revisa la sala y atiende a quien se acerca. */
  private caja(v: Vecino, u: Visitante): void {
    const C = this.local.caja,
      cerca = Math.hypot(u.p.x - C.centro.x, u.p.z - C.centro.z) < 2.9;
    if (cerca) {
      v.a.ir(this.local.caja.atencion, 0);
      v.gesto = "junta";
      v.foco = u.ojos;
      v.sonrie = 0.5;
      v.t = 1;
      return;
    }
    if (this.azar() < 0.68) {
      v.a.ir(C.trabajo, 0);
      v.foco = C.mira;
      if (this.quieto) v.gesto = "nada";
      else if (C.teclas) v.gesto = "teclea";
      else {
        v.blanco.copy(this.uno(C.toca) ?? C.mira);
        v.foco = v.blanco;
        v.gesto = "toca";
      }
      v.t = this.entre(5, 11);
    } else {
      v.gesto = "nada";
      v.foco = null;
      v.a.frente = this.entre(-0.4, 0.4);
      v.t = this.entre(2, 5);
    }
    v.sonrie = 0;
  }

  paso(dt: number, u: Visitante): void {
    this.atendio -= dt;
    for (const v of this.L) {
      v.pasa(dt);
      const { a } = v,
        dx = u.ojos.x - a.p.x,
        dz = u.ojos.z - a.p.z,
        d = Math.hypot(dx, dz),
        hacia = Math.atan2(-dx, -dz);
      if (v.fase === "charla") {
        if (v.id !== "cajero") a.frente = hacia;
        v.foco = u.ojos;
        v.sonrie = 0.6;
      } else if (v.fase === "compra") {
        if (v.llego && v.t <= 0) a.poner(this.local.caja.cliente!.x, this.local.caja.cliente!.z, Math.PI); // no encontró por dónde
        if (
          v.llego &&
          !a.andando &&
          Math.hypot(a.p.x - this.local.caja.cliente!.x, a.p.z - this.local.caja.cliente!.z) < 0.3
        ) {
          const f = v.llego;
          v.llego = null;
          f();
        } else if (v.llego && !a.andando && !a.cede) a.ir(this.local.caja.cliente!, Math.PI);
        if (!v.llego) {
          a.frente = hacia;
          v.foco = u.ojos;
          v.sonrie = 0.45;
        }
      } else if (v.fase === "recado") {
        const q = v.destino;
        if (q && !a.andando && !a.cede) {
          if (Math.hypot(a.p.x - q.p.x, a.p.z - q.p.z) < 0.3) {
            a.frente = q.giro;
            v.destino = null;
          } else if (v.t <= 0) {
            a.ir(q.p, q.giro);
            v.t = 0.5;
          }
        }
      } else if (v.id === "cajero") {
        if (this.cobra) {
          const { atencion } = this.local.caja;
          if (!a.andando && Math.hypot(a.p.x - atencion.x, a.p.z - atencion.z) > 0.06) a.ir(atencion, 0);
          a.frente = lim(Math.atan2(a.p.x - this.cobra.a.p.x, a.p.z - this.cobra.a.p.z), -0.5, 0.5);
          if (v.gesto === "teclea" || v.gesto === "junta" || v.gesto === "piensa") v.gesto = "nada";
          v.foco = v.gesto === "toca" ? v.blanco : this.cobra.cara;
          v.sonrie = 0.45;
          v.t = 0.8;
        } else if (v.t <= 0) this.caja(v, u);
      } else {
        // su sitio hace falta: se va a otro
        const q = v.fase === "va" ? (a.meta ?? a.p) : a.p;
        if (
          !v.con &&
          !this.quieto &&
          (v.fase === "esta" || v.fase === "va") &&
          ((u.meta && Math.hypot(u.meta.x - q.x, u.meta.z - q.z) < 1.25) ||
            Math.hypot(u.p.x - q.x, u.p.z - q.z) < 1.12 ||
            (v.fase === "esta" && v.puesto && !a.cede && Math.hypot(v.puesto.p.x - q.x, v.puesto.p.z - q.z) > 0.3))
        ) {
          v.quedan = Math.floor(this.entre(3, 6));
          this.otro(v, u);
        }
        if (v.con && Math.hypot(u.p.x - a.p.x, u.p.z - a.p.z) < 1.2) {
          this.suelta(v);
          v.fase = "esta";
          v.t = 0;
          v.quedan = 0;
        }
        if (v.fase === "esta" && v.t <= 0) {
          if (v.con) v.quedan = Math.max(v.quedan, 2);
          this.rato(v, u);
        } else if (v.fase === "atiende" && v.t <= 0 && v.con) this.turno(v, v.con);
        else if (v.fase === "atiende" && !v.con) {
          v.fase = "esta";
          v.t = 0;
        }
        // cruza una mirada con quien visita; la asesora, además, saluda la primera vez
        const ama = v.id === "asesora" && v.fase !== "atiende" && !v.con,
          lejos = ama ? 3.1 : 2.1;
        if (d < lejos && v.ignora <= 0 && !v.con && Math.abs(giro(a.giro, hacia)) < (ama ? 2.6 : 1.5)) {
          if (ama && !this.yaSaludo && -(dx * u.mira.x + dz * u.mira.z) > d * 0.82) {
            /* cuando ya la tiene a la vista */ this.yaSaludo = true;
            if (!this.quieto) v.saludo(1.9);
            this.alSaludar?.(v);
          }
          v.ve += dt;
          v.foco = u.ojos;
          v.sonrie = 0.55;
          if (v.gesto === "toca" || v.gesto === "escanea") v.gesto = "nada";
          if (ama && !a.andando) a.frente = hacia;
          if (v.ve > (ama ? 5 : 1.8)) {
            v.ve = 0;
            v.ignora = this.entre(9, 18);
            v.foco = null;
            v.sonrie = 0;
            if (v.fase === "esta") v.t = Math.min(v.t, 0.1);
          }
        } else if (v.ve > 0) {
          v.ve = 0;
          v.ignora = 5;
          v.foco = null;
          v.sonrie = 0;
        }
      }
      const E = this.E;
      E.length = 0;
      if (v.id !== "cajero") {
        const quieta = v.fase === "charla" || v.fase === "compra" || (v.fase === "recado" && !v.destino);
        this.estorba(u.p, quieta ? QUIETO : u.v, quieta ? 0.69 : 0.78);
        if (!quieta) this.estorba(u.ojos, u.vo, 0.6);
        for (const o of this.L)
          if (o !== v && o.id !== "cajero") this.estorba(o.a.p, o.a.v, o === v.con ? 0.3 : CUERPO + 0.06);
      }
      const llego = a.paso(dt, E);
      // sin camino hasta ahí no hay llegada: elige otro sitio en vez de quedarse esperándola
      if (v.fase === "va" && !llego && !a.andando) {
        this.suelta(v);
        v.fase = "esta";
        v.t = 0.6;
        v.quedan = 0;
      }
      if (llego && v.fase === "va") {
        if (v.con) {
          v.fase = "atiende";
          v.con.fase = "escucha";
          v.t = 0;
        } else {
          v.fase = "esta";
          v.t = v.id === "asesora" ? 0 : 0.35;
        }
      }
    }
  }
  /** Nadie queda dentro de nadie: quien visita aparta a los demás y, si alguno no tiene a dónde ir, retrocede lo que devuelve. */
  separar(u: Visitante, sal: Punto): Punto {
    sal.x = sal.z = 0;
    for (const v of this.L) {
      if (v.id === "cajero") continue;
      const { p } = v.a,
        r = v.a.sacar(u.p.x, u.p.z, (u.r ?? this.local.radio) + CUERPO);
      v.a.sacar(u.ojos.x, u.ojos.z, CARA);
      if (r > 0.01) {
        const dx = u.p.x - p.x,
          dz = u.p.z - p.z,
          d = Math.hypot(dx, dz) || 1;
        sal.x += (dx / d) * r;
        sal.z += (dz / d) * r;
      }
    }
    for (const v of this.L)
      for (const o of this.L) {
        if (o === v || v.id === "cajero" || o.id === "cajero" || v.id > o.id) continue;
        const dx = v.a.p.x - o.a.p.x,
          dz = v.a.p.z - o.a.p.z,
          f = 2 * CUERPO - Math.hypot(dx, dz);
        if (f > 0.001) {
          v.a.sacar(o.a.p.x, o.a.p.z, 2 * CUERPO - f / 2);
          o.a.sacar(v.a.p.x, v.a.p.z, 2 * CUERPO);
        }
      }
    return sal;
  }
  private estorba(p: Punto, v: Punto, r: number): void {
    const e = (this.libres[this.E.length] ??= { x: 0, z: 0, vx: 0, vz: 0, r: 0 });
    e.x = p.x;
    e.z = p.z;
    e.vx = v.x;
    e.vz = v.z;
    e.r = r;
    this.E.push(e);
  }
  alSaludar: ((v: Vecino) => void) | null = null;
}
