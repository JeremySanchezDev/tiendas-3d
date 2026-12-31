import { type Mesh, type Object3D, Vector3 } from "three";
import type { Punto } from "./choques";
import type { Gente } from "./gente";
import { entraSale, giro, lim, mezcla } from "./suave";
import { esCliente, type IdPersona, type Puesto, type Vecino, type Visitante } from "./vecinos";
import type { Compra } from "./ventas/compra";

/** Un producto del estante que alguien alcanza con la mano. */
export interface Alcance {
  id: string;
  /** desde dónde se toma */ puesto: Puesto;
  p: Vector3;
  giro: number;
  /** ancho y fondo por donde se agarra, y a qué altura */ ancho: number;
  hondo: number;
  agarre: number;
}
/** Lo que alguien tiene en las manos, visto por su cuerpo: dónde va cada mano. */
export interface Carga {
  ancho: number;
  /** cuánto queda por delante del cuerpo */ z: number;
  /** altura de las manos */ y: number;
}
export interface TiendaDeClientes<A extends Alcance = Alcance> {
  /** lo que se puede tomar ahora mismo */ alcances(): readonly A[];
  crea(a: A): Mesh | null;
  /** deja su hueco en el estante */ quita(a: A): void;
  /** devuelve el objeto al estante si la compra se interrumpe antes de pagar */ devuelve?(a: A): void;
  /** qué se lleva; null: hoy solo mira */ quiere(q: IdPersona, L: readonly A[]): A | null;
  cuenta(q: IdPersona, id: string): Compra;
  dice(q: IdPersona, texto: string): void;
  suena(que: "escanea" | "pasa" | "cobra", en: Vector3): void;
  /** dónde está su código QR, si lo tiene */ codigo?(a: A): Vector3 | null;
  /** ya pagó y se lleva lo suyo */ compro(q: IdPersona, id: string): void;
  /** dónde se apoya en el mostrador: al dejarlo y ya cobrado */ mesa: { cliente: Vector3; pasado: Vector3 };
}
interface Cosa {
  m: Mesh;
  a: Alcance;
  /** null: va en las manos */ en: Vector3 | null;
  de: Vector3;
  giro0: number;
  t: number;
  dura: number;
}
type Paso = Generator<number | (() => boolean), void>;
interface Tarea<A extends Alcance = Alcance> {
  /** el producto que eligió */ id: string;
  v: Vecino;
  g: Paso;
  /** segundos que faltan, o lo que tiene que pasar */ espera: number | (() => boolean);
  t: number;
  cosa: Cosa | null;
  /** producto retirado del estante aún sin pagar: se devuelve si se interrumpe la tarea */ tomado: A | null;
  /** fuera de la tienda */ ausente: boolean;
}
const LEJOS = 900,
  _v = new Vector3();

/** Los clientes compran por su cuenta: van al estante, toman un producto, hacen cola, lo pagan en la caja y salen con él por la puerta. */
export class Clientela<A extends Alcance = Alcance> {
  private readonly T: Tarea<A>[] = [];
  private readonly descanso = new Map<IdPersona, number>();
  /** quien tiene la caja, desde que va hacia ella hasta que se retira */ private turno: Vecino | null = null;
  private activa = true;
  private cambio = false;
  private u!: Visitante;
  compras = 0;
  constructor(
    private readonly gente: Gente,
    private readonly casa: Object3D,
    private readonly tienda: TiendaDeClientes<A>,
    private readonly azar: () => number = Math.random,
  ) {}
  private entre(a: number, b: number): number {
    return a + (b - a) * this.azar();
  }
  private get caja() {
    return this.gente.vecinos.local.caja;
  }
  /** Quien visita está en la caja, o va para allá. */
  private tomada(): boolean {
    const c = this.caja.cliente!,
      cerca = (p: Punto | null): boolean => !!p && Math.hypot(p.x - c.x, p.z - c.z) < 1.35;
    return cerca(this.u.meta) || (cerca(this.u.p) && !this.u.meta);
  }
  /** Deja todo como estaba: quien visita pasa a atender la caja. */
  parar(): void {
    this.activa = false;
    for (const t of this.T) this.termina(t);
    this.T.length = 0;
    this.turno = null;
    this.gente.vecinos.cobra = null;
    this.cambio = true;
  }
  seguir(): void {
    this.activa = true;
    for (const v of this.gente.vecinos.L) this.descanso.set(v.id, this.entre(8, 30));
  }
  private termina(t: Tarea<A>): void {
    if (t.tomado) {
      this.tienda.devuelve?.(t.tomado);
      t.tomado = null;
    }
    t.cosa?.m.removeFromParent();
    t.cosa = null;
    t.v.lleva = null;
    if (t.ausente) this.gente.regresa(t.v);
    t.v.saliendo = false;
    this.gente.vecinos.libera(t.v);
  }

  /** Devuelve si cambió algo de lo que da sombra. */
  paso(dt: number, u: Visitante): boolean {
    this.u = u;
    const W = this.gente.vecinos;
    if (this.activa && !W.quieto)
      for (const v of W.L) {
        if (!esCliente(v.id)) continue;
        const antes = this.descanso.get(v.id) ?? this.entre(5, 9) + this.descanso.size * 22,
          d = antes - dt;
        this.descanso.set(v.id, d);
        if (d > 0 || v.fase !== "esta" || v.con || this.T.some((t) => t.v === v)) continue;
        /* lo que otro ya lleva y todavía no paga cuenta como suyo: entre dos no agotan el mismo producto */
        const L = this.tienda.alcances().filter((x) => !this.T.some((t) => t.id === x.id)),
          a = L.length ? this.tienda.quiere(v.id, L) : null;
        if (!a) {
          this.descanso.set(v.id, 20);
          continue;
        }
        const t: Tarea<A> = { v, id: a.id, g: null!, espera: 0, t: 0, cosa: null, tomado: null, ausente: false };
        t.g = this.compra(t, a);
        this.T.push(t);
      }
    for (let i = this.T.length - 1; i >= 0; i--) {
      const t = this.T[i]!;
      if (!this.sigue(t, dt)) {
        this.T.splice(i, 1);
        this.termina(t);
        // cuanto más se vende, más se espacian: la tienda no se vacía sola
        const cuantos = W.L.filter((v) => esCliente(v.id)).length;
        this.descanso.set(t.v.id, this.entre(16, 34) * Math.max(1, cuantos / 2) + Math.min(90, this.compras * 5));
      }
    }
    const c = this.cambio;
    this.cambio = false;
    return c;
  }
  private sigue(t: Tarea<A>, dt: number): boolean {
    const { v } = t,
      W = this.gente.vecinos,
      cobrando = W.cobra === v;
    // si alguien le habla, a esa persona o a quien le cobra, la compra espera
    if (v.fase === "charla" || (cobrando && W.de("cajero")?.fase === "charla")) return true;
    if (v.fase !== "recado") W.retoma(v);
    // con quien visita esperando su turno, se apura
    const k = cobrando && this.tomada() ? 2.6 : 1;
    t.t += dt;
    if (typeof t.espera === "number" ? (t.espera -= dt * k) > 0 : !t.espera()) return true;
    const r = t.g.next();
    if (r.done) return false;
    t.espera = r.value;
    return true;
  }
  /** Camina hasta ahí. Se queda en `t.v.llego` null al llegar; tras un rato sin poder, desiste. */
  private *va(t: Tarea<A>, p: Punto, g: number): Generator<() => boolean, boolean> {
    const { v } = t,
      fin = t.t + 10 + Math.hypot(p.x - v.a.p.x, p.z - v.a.p.z) * 2.2;
    this.gente.vecinos.acude(v, p, g);
    yield () => !v.destino || t.t > fin;
    return !v.destino;
  }
  private *compra(t: Tarea<A>, a: A): Paso {
    const { v } = t,
      W = this.gente.vecinos,
      C = this.caja,
      { cliente, pasado } = this.tienda.mesa,
      cajero = (): Vecino | undefined => W.de("cajero"),
      dice = (q: IdPersona, x: string): void => this.tienda.dice(q, x);
    // al estante
    if (!(yield* this.va(t, a.puesto.p, a.puesto.giro))) return;
    v.foco = a.p.clone();
    v.gesto = "piensa";
    yield this.entre(1.4, 2.4);
    // le apunta con el celular: ahí lee su precio y lo suma a lo que lleva
    const codigo = this.tienda.codigo?.(a);
    if (codigo) {
      v.blanco.copy(codigo);
      v.foco = codigo;
      v.gesto = "escanea";
      yield 1.5;
      this.tienda.suena("escanea", codigo);
      yield 0.9;
      v.gesto = "nada";
      v.foco = a.p.clone();
      yield 0.5;
    }
    v.blanco.copy(a.p).y += a.agarre;
    v.gesto = "toca";
    yield 1;
    const m = this.tienda.crea(a);
    if (!m) return;
    m.position.copy(a.p);
    m.rotation.y = a.giro;
    this.casa.add(m);
    this.tienda.quita(a);
    t.tomado = a;
    t.cosa = { m, a, en: null, de: a.p.clone(), giro0: a.giro, t: 0, dura: 0.95 };
    this.aManos(t);
    yield 1.5;
    v.foco = null;
    // hace cola si la caja está ocupada
    const c = C.cliente!;
    let fila: Punto | null = null;
    while (this.turno || this.tomada() || !cajero() || cajero()!.fase === "charla") {
      fila ??= this.fila(v);
      if (fila) yield* this.va(t, fila, Math.atan2(-(c.x - fila.x), -(c.z - fila.z)));
      yield 0.6;
    }
    this.turno = v;
    try {
      for (let k = 0; !(yield* this.va(t, c, Math.PI)); k++) if (k > 2) return;
      W.cobra = v;
      v.foco = cajero()?.cara ?? null;
      v.sonrie = 0.4;
      const limite = t.t + 4;
      yield () => t.t > limite || !cajero() || !cajero()!.a.andando;
      yield 0.3;
      this.apoya(t, cliente);
      const s = cajero(),
        trato = this.tienda.cuenta(v.id, a.id);
      dice(v.id, trato.app ? "Buenas. Ya lo pagué en la app: este es mi código." : "Buenas. Me llevo esto.");
      if (trato.app && s) {
        // enseña su código; quien cobra lo lee y comprueba en el sistema que coincide
        v.blanco.copy(s.cara);
        v.gesto = "muestra";
        yield 1.6;
        s.blanco.set(v.a.p.x - Math.sin(v.a.giro) * 0.4, v.ojos * 0.78, v.a.p.z - Math.cos(v.a.giro) * 0.4);
        s.gesto = "toca";
        yield 0.8;
        this.tienda.suena("escanea", cliente);
        yield 0.5;
        v.gesto = "nada";
        s.gesto = "nada";
        dice("cajero", trato.son);
        yield 1.9;
      } else yield 1.7;
      // quien cobra lo pasa por el lector
      if (s) {
        s.blanco.copy(cliente).y += a.agarre;
        s.gesto = "toca";
      }
      yield 0.9;
      this.tienda.suena("pasa", cliente);
      this.apoya(t, pasado);
      if (s) s.blanco.copy(pasado).y += a.agarre;
      yield 0.8;
      if (s) s.gesto = "nada";
      if (!trato.app) {
        dice("cajero", trato.son);
        yield 2.3;
        dice(v.id, trato.paga);
        v.gesto = "explica";
        yield 1.8;
        v.gesto = "nada";
      }
      let pago: boolean | null = null;
      trato.cobrar().then(
        (x) => (pago = x),
        () => (pago = false),
      );
      yield () => pago !== null;
      if (!pago) {
        dice("cajero", "Uy, se acaba de agotar. Disculpa.");
        t.tomado = null;
        t.cosa.m.removeFromParent();
        t.cosa = null;
        this.cambio = true;
        yield 2;
        return;
      }
      t.tomado = null;
      this.compras++;
      this.tienda.suena("cobra", pasado);
      dice("cajero", this.azar() < 0.5 ? "¡Gracias por tu compra!" : "Listo. ¡Que te vaya bien!");
      yield 0.7;
      this.aManos(t);
      this.tienda.compro(v.id, a.id);
      yield 1.5;
    } finally {
      this.turno = null;
      if (W.cobra === v) W.cobra = null;
    }
    // y se va con lo suyo
    v.foco = null;
    v.sonrie = 0;
    const { puerta, llega } = W.local;
    yield* this.va(t, puerta, llega + Math.PI);
    v.saliendo = true;
    yield 0.7;
    t.cosa.m.removeFromParent();
    t.cosa = null;
    v.lleva = null;
    t.ausente = true;
    v.a.poner(LEJOS, LEJOS, 0);
    yield this.entre(12, 24);
    yield () => Math.hypot(this.u.p.x - puerta.x, this.u.p.z - puerta.z) > 1.3;
    v.a.poner(puerta.x, puerta.z, llega);
    t.ausente = false;
  }
  /** Dónde esperar: a un paso de la caja, sin tapar a quien está pagando. */
  private fila(v: Vecino): Punto | null {
    const { L, local } = this.gente.vecinos,
      c = local.caja.cliente!;
    return (
      [
        [1.15, -0.5],
        [-1.15, -0.5],
        [0.5, -1.35],
        [-0.5, -1.35],
        [0, -1.9],
      ]
        .map(([x, z]) => ({ x: c.x + x!, z: c.z + z! }))
        .find(
          (q) =>
            local.suelo.holgura(q.x, q.z) > 0.05 &&
            Math.hypot(q.x - this.u.p.x, q.z - this.u.p.z) > 0.9 &&
            L.every((o) => o === v || o.id === "cajero" || Math.hypot(o.a.p.x - q.x, o.a.p.z - q.z) > 0.8),
        ) ?? null
    );
  }

  private aManos(t: Tarea<A>): void {
    const { v, cosa: c } = t;
    if (!c) return;
    const alto = v.ojos * 0.6;
    v.lleva = { ancho: c.a.ancho, z: 0.2 + c.a.hondo / 2, y: alto + c.a.agarre };
    this.mueve(c, null, 0.95);
  }
  private apoya(t: Tarea<A>, en: Vector3): void {
    if (!t.cosa) return;
    t.v.lleva = null;
    this.mueve(t.cosa, en, 0.6);
  }
  private mueve(c: Cosa, en: Vector3 | null, dura: number): void {
    c.en = en;
    c.de.copy(c.m.position);
    c.giro0 = c.m.rotation.y;
    c.t = 0;
    c.dura = dura;
    c.m.castShadow = c.m.receiveShadow = !!en;
    this.cambio = true;
  }
  /** Coloca lo que cada quien lleva, cuando los cuerpos ya se movieron. */
  colocar(dt: number): boolean {
    let cambio = false;
    for (const { v, cosa: c } of this.T) {
      if (!c) continue;
      const ya = c.t >= 1;
      c.t = Math.min(1, c.t + dt / c.dura);
      const k = entraSale(lim(c.t, 0, 1)),
        g = c.en ? 0 : v.a.giro + Math.PI;
      if (c.en) _v.copy(c.en);
      else {
        const z = 0.2 + c.a.hondo / 2;
        _v.set(v.a.p.x - Math.sin(v.a.giro) * z, v.ojos * 0.6, v.a.p.z - Math.cos(v.a.giro) * z);
      }
      c.m.position.lerpVectors(c.de, _v, k);
      c.m.position.y += Math.sin(Math.PI * k) * 0.06;
      c.m.rotation.y = mezcla(c.giro0, c.giro0 + giro(c.giro0, g), k);
      c.m.visible = !!c.en || k < 0.6 || this.gente.seNota(v.id);
      if (c.en && !ya) cambio = true;
    }
    return cambio;
  }
}
