import {
  BufferAttribute,
  BufferGeometry,
  DataTexture,
  Frustum,
  Matrix4,
  type Mesh,
  type PerspectiveCamera,
  type Ray,
  Scene,
  SRGBColorSpace,
  Sphere,
  type Texture,
  Vector3,
  type WebGLRenderer,
} from "three";
import type { Punto } from "./choques";
import type { Etapa } from "./etapa";
import { tapa } from "./lejos";
import { gente } from "./materiales";
import { abrirPaquete, type Malla } from "./paquete";
import { type Cierre, type Mano, Persona, type Postura } from "./persona";
import { muelle, suave } from "./suave";
import { SombraGente } from "./viva";
import { crearCelular, enMano, sostener } from "./celular";
import { esCliente, type Gesto, type IdPersona, type Local, type Vecino, Vecinos, type Visitante } from "./vecinos";

const siguiente = (): Promise<unknown> => new Promise((r) => requestAnimationFrame(r)),
  V = (): Vector3 => new Vector3();
interface Muestra {
  p: Persona;
  casa: Scene;
}
interface Cuerpo {
  v: Vecino;
  p: Persona;
  casa: Scene;
  i: number;
  /** 0 invisible, 1 entera */ k: number;
  /** cuánto se aparta de la vista por estar delante de quien visita */ quita: number;
  ve: boolean;
  saltado: boolean;
  manos: [Mano, Mano];
  /** lo que hace cada mano y cuánto ha llegado a hacerlo */ h: { g: Gesto; k: { p: number; v: number }; t: number }[];
  voz: number;
  q: Postura;
  sombra: boolean;
  /** su celular, que solo se ve cuando lo saca */ cel: Mesh;
}

const _r = V(),
  _s = new Sphere(V(), 1.35),
  _f = new Frustum(),
  _m = new Matrix4(),
  _a = V(),
  _b = V();
/** Hasta dónde estira el brazo quien apunta con el celular: queda entre sus ojos y lo que mira. */
const APUNTA = 0.4;
/** Manos según el gesto: nudillos, puntas y pulgar. */
const PUÑO: Cierre = [1.05, 1.2, 0.5],
  CINTURA: Cierre = [0.1, 0.25, -0.35],
  ABIERTA: Cierre = [-0.28, -0.42, -0.15],
  SEÑALA: Cierre = [-0.08, -0.1, 0],
  LLENA: Cierre = [0.16, 0.14, 0];
/** Quienes escuchan con los dos brazos sueltos. */
const SUELTOS: ReadonlySet<string> = new Set(["cajero", "clienta", "senora", "joven"]);
/** Una mano en cada gesto, en el sistema del cuerpo (x derecha, y arriba, z atrás): muñeca, dedos y pulgar. Devuelve false si esa mano no participa. */
export function gesto(
  g: Gesto,
  c: Pick<Cuerpo, "p" | "v">,
  i: number,
  t: number,
  o: Mano,
  teclas: Vector3 | null,
): boolean {
  const { p } = c,
    l = i ? -1 : 1,
    H = p.reposo("brazoD"),
    E = p.reposo("cabeza").y,
    k = H.y / 1.36,
    costado = (y: number): number => p.contorno?.costado(y) ?? 0.17,
    w = i * 1.7;
  switch (g) {
    // escucha: unos con una mano en la cintura, otros con los brazos sueltos. Las manos nunca se tocan entre sí: siempre se cruzaría algún dedo
    case "junta": {
      if (!i || SUELTOS.has(c.v.id)) return false;
      const y = H.y - 0.405 * k;
      o.p.set(l * (costado(y) + 0.035), y, 0.012);
      o.d.set(-l * 0.42, -0.36, -0.83);
      o.u.set(l * 0.1, 0.9, -0.36);
      o.c = CINTURA;
      return true;
    }
    // el puño flojo bajo el mentón; el otro brazo descansa
    case "piensa":
      if (i) return false;
      o.p.set(0.05, E - 0.158, -0.158);
      o.d.set(-0.42, 0.84, 0.22);
      o.u.set(-0.62, 0.05, 0.75);
      o.c = PUÑO;
      return true;
    case "saluda":
      if (i) return false;
      {
        const s = Math.sin(t * 9.5);
        o.p.set(0.315 + s * 0.028, H.y + 0.115 * k, -0.215);
        o.d.set(s * 0.4, 1, -0.1);
        o.u.set(-1, 0, -0.12);
        o.c = ABIERTA;
      }
      return true;
    case "explica": {
      const s = Math.sin(t * 2.3 + w),
        r = Math.sin(t * 3.7 + w * 2.1),
        a = i ? 0.8 : 1;
      o.p.set(l * (0.2 + 0.035 * s * a), H.y - 0.285 * k + 0.04 * r * a, -0.29 - 0.03 * s);
      o.d.set(-l * (0.02 - 0.2 * s), 0.16 + 0.22 * r, -1);
      o.u.set(l * (0.55 + 0.2 * r), 0.8, 0);
      o.c = r > 0 ? ABIERTA : SEÑALA;
      return true;
    }
    case "teclea": {
      if (!teclas) return false;
      const a = Math.max(0, Math.sin(t * 13 + w * 2)) * 0.007,
        m = Math.sin(t * 1.9 + w) * 0.018;
      aCuerpo(c, _a.set(teclas.x + l * 0.085 + m, teclas.y + a, teclas.z), o.p);
      o.d.set(-l * 0.16, -0.2, -1);
      o.u.set(-l, 0.1, -0.1);
      o.c = undefined;
      return true;
    }
    case "toca": {
      aCuerpo(c, c.v.blanco, _a);
      if ((_a.x < 0 ? 1 : 0) !== i) return false;
      _r.set(l * H.x, H.y, H.z);
      o.d.subVectors(_a, _r).normalize();
      o.p.copy(_a).addScaledVector(o.d, -0.172 + Math.sin(t * 1.7) * 0.006);
      o.u.set(-l * 0.45, 0.88, 0);
      o.c = SEÑALA;
      return true;
    }
    // el celular va entre los ojos y el código: es lo que se ve en su pantalla
    case "escanea": {
      if (i) return false;
      aCuerpo(c, c.v.blanco, _a);
      _b.set(0.03, c.v.ojos, -0.08);
      _a.sub(_b).normalize().multiplyScalar(APUNTA).add(_b);
      _a.y = Math.max(_a.y, H.y - 0.24 * k);
      sostener(o, _a, _b);
      return true;
    }
    // enseña la pantalla, con el brazo adelante
    case "muestra":
      if (i) return false;
      aCuerpo(c, c.v.blanco, _b);
      _a.set(0.1, H.y - 0.1 * k, -0.42);
      sostener(o, _a, _b, 0.93);
      return true;
    // las dos manos a los lados de lo que carga, a la altura del vientre
    case "lleva": {
      const q = c.v.lleva;
      if (!q) return false;
      o.p.set(l * (q.ancho / 2 + 0.03), q.y, 0.085 - q.z);
      o.d.set(-l * 0.1, 0.05, -1);
      o.u.set(-l * 0.25, 0.95, 0.1);
      o.c = LLENA;
      return true;
    }
    default:
      return false;
  }
}
function aCuerpo(c: Pick<Cuerpo, "v">, m: Vector3, sal: Vector3): void {
  const { p, giro } = c.v.a,
    s = Math.sin(giro),
    k = Math.cos(giro),
    dx = m.x - p.x,
    dz = m.z - p.z;
  sal.set(dx * k - dz * s, m.y, dx * s + dz * k);
}

/** La gente del local: une lo que decide cada quien (vecinos.ts) con su cuerpo, sus manos, su sombra y lo que dice. */
export class Gente {
  readonly vecinos: Vecinos;
  private readonly L: Cuerpo[] = [];
  private readonly sombra: SombraGente | null;
  private readonly texturas: Texture[] = [];
  private modelo: Muestra | null = null;
  private turno = 0;
  private vivo = true;
  private readonly pedidos = new Set<IdPersona>();
  /** con quién se está hablando, o hacia quién se camina */ con: IdPersona | null = null;
  private retro: Punto = { x: 0, z: 0 };
  /** quien cobra deja su sitio a quien visita */ fuera: IdPersona | null = null;
  alPisar: ((fuerza: number, pan: number) => void) | null = null;
  constructor(
    private readonly e: Etapa,
    private readonly local: Local,
    sol: Vector3,
  ) {
    this.vecinos = new Vecinos(local);
    this.sombra = e.perfil.nombre === "baja" ? null : new SombraGente(sol, 1.02, e.perfil.ligera ? 768 : 1024);
  }

  /**
   * Un cuerpo de un triángulo con los mismos datos que los de verdad: compila sus materiales detrás de la pantalla de carga. Se guarda, sin
   * dibujarse, hasta el final: al soltar un material que nadie más usa, la gráfica tira lo que acaba de preparar.
   */
  muestra(): Muestra {
    const H = [
        "cadera",
        "columna",
        "pecho",
        "cuello",
        "cabeza",
        "brazoD",
        "anteD",
        "manoD",
        "brazoI",
        "anteI",
        "manoI",
        "musloD",
        "piernaD",
        "pieD",
        "puntaD",
        "musloI",
        "piernaI",
        "pieI",
        "puntaI",
        "ojoD",
        "ojoI",
        "cola",
      ],
      P: Record<string, number[]> = {
        cadera: [0, 0.93, 0],
        columna: [0, 1.05, 0],
        pecho: [0, 1.2, 0],
        cuello: [0, 1.45, 0],
        cabeza: [0, 1.55, 0],
        brazo: [0.18, 1.37, 0],
        ante: [0.2, 1.12, 0.01],
        mano: [0.22, 0.9, -0.03],
        muslo: [0.09, 0.9, 0],
        pierna: [0.09, 0.5, -0.01],
        pie: [0.1, 0.09, 0.02],
        punta: [0.1, 0.03, -0.1],
        ojo: [0.03, 1.6, -0.09],
        cola: [0, 1.6, 0.1],
      };
    const g = new BufferGeometry(),
      b = (n: string, A: ArrayBufferView, k: number, norma = false): void =>
        void g.setAttribute(n, new BufferAttribute(A as Float32Array, k, norma));
    b("position", new Float32Array([0, 1, 0, 0.01, 1, 0, 0, 1.01, 0]), 3);
    b("normal", new Int8Array(12).fill(70), 4, true);
    b("uv", new Uint16Array(6), 2, true);
    b("color", new Uint8Array(12).fill(255), 4, true);
    b("flex", new Uint8Array(12).fill(128), 4, true);
    b("skinIndex", new Uint8Array(12), 4);
    b("skinWeight", new Uint8Array(12).fill(255), 4, true);
    g.morphTargetsRelative = true;
    g.morphAttributes.position = [0, 1, 2].map(() => new BufferAttribute(new Float32Array(9), 3));
    g.setIndex([0, 1, 2]);
    const t = (color: boolean): Texture => {
        const x = new DataTexture(new Uint8Array(4).fill(200), 1, 1);
        if (color) x.colorSpace = SRGBColorSpace;
        x.needsUpdate = true;
        return x;
      },
      map = t(true),
      nra = t(false),
      huesos = H.map((n) => {
        const [x, y, z] = P[n] ?? P[n.slice(0, -1)]!;
        return [n, 0, [x! * (n.endsWith("I") ? -1 : 1), y!, z!]];
      });
    const p = new Persona(
        {
          geo: g,
          uv: [0, 0, 1, 1],
          caja: g.boundingBox!,
          extras: { huesos, gestos: ["parpadeo", "habla", "sonrisa"] },
          niveles: [[0, 3]],
        } as unknown as Malla,
        map,
        nra,
      ),
      casa = new Scene();
    casa.add(p.grupo);
    this.texturas.push(map, nra);
    return (this.modelo = { p, casa });
  }
  /** Dibuja una vez su sombra: la gráfica prepara ese paso la primera vez que lo ve. */
  ensayar(r: WebGLRenderer, m: Muestra, i = 0): void {
    if (!this.sombra) return;
    m.p.enSombra(true);
    this.sombra.dibujar(r, i, m.casa, 0, 0);
    m.p.enSombra(false);
    gente.uGenteO.value[i]!.w = 0;
  }

  /** Van llegando de una en una, cuando la tienda ya está abierta, y siempre por donde nadie está mirando. */
  async traer(ids: readonly IdPersona[], recursos: string): Promise<void> {
    const e = this.e;
    for (const id of ids) {
      if (this.pedidos.has(id)) continue;
      this.pedidos.add(id);
      try {
        const [m, map, nra] = await Promise.all([
          abrirPaquete(`${recursos}gente/${id}.bin`),
          e.textura(`gente_${id}_albedo`),
          e.textura(`gente_${id}_nra`, { color: false }),
        ]);
        if (!this.vivo) {
          map.dispose();
          nra.dispose();
          return;
        }
        this.texturas.push(map, nra);
        await siguiente();
        if (!this.vivo) return;
        e.r.initTexture(map);
        await siguiente();
        if (!this.vivo) return;
        e.r.initTexture(nra);
        await siguiente();
        if (!this.vivo) return;
        const p = new Persona(m.get(id) ?? [...m.values()][0]!, map, nra),
          casa = new Scene();
        casa.add(p.grupo);
        const i = this.L.length,
          v = this.vecinos.entra(id, p.reposo("ojoD").y, this.escondite()),
          mano = (): Mano => ({ p: V(), d: V(), u: V(), k: 0 }),
          manos: [Mano, Mano] = [mano(), mano()],
          cel = crearCelular();
        casa.add(cel);
        this.L.push({
          v,
          p,
          casa,
          i,
          k: this.seVe(v.a.p.x, v.a.p.z) ? 0 : 1,
          ve: false,
          quita: 0,
          saltado: true,
          manos,
          h: [0, 1].map(() => ({ g: "nada", k: { p: 0, v: 0 }, t: 0 })),
          voz: 0,
          q: { x: 0, z: 0, giro: 0, mira: 0, cabeceo: 0, manos },
          sombra: false,
          cel,
        });
        /* sus gestos y sus huesos suben ahora, y no en el instante en que se la mira por primera vez */
        this.ensayar(e.r, { p, casa }, i);
        await siguiente();
        if (!this.vivo) return;
        e.escena.add(casa);
        gente.uGenteN.value = this.L.length;
        await siguiente();
      } catch (x) {
        this.pedidos.delete(id);
        console.warn(`Sin ${id}:`, x);
      }
    }
  }
  private seVe(x: number, z: number): boolean {
    const c = this.e.camara;
    _f.setFromProjectionMatrix(_m.multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse));
    _s.center.set(x, 0.85, z);
    return _f.intersectsSphere(_s);
  }
  private escondite(): Punto {
    const c = this.e.camara.position,
      E = this.local.entradas,
      libre = (q: Punto): boolean => this.L.every((o) => Math.hypot(o.v.a.p.x - q.x, o.v.a.p.z - q.z) > 0.8);
    return (
      E.find((q) => libre(q) && !this.seVe(q.x, q.z)) ??
      [...E].sort((a, b) => Math.hypot(b.x - c.x, b.z - c.z) - Math.hypot(a.x - c.x, a.z - c.z)).find(libre) ??
      this.local.puerta
    );
  }

  hay(id: IdPersona): boolean {
    return this.L.some((c) => c.v.id === id);
  }
  private de(id: IdPersona): Cuerpo | undefined {
    return this.L.find((c) => c.v.id === id);
  }
  /** Deja lo que hacía y espera a que lleguen a hablarle. */
  atiende(id: IdPersona): void {
    if (this.con !== id) this.suelta();
    const c = this.de(id);
    if (!c) return;
    this.con = id;
    this.vecinos.charla(c.v);
  }
  suelta(): void {
    const c = this.con && this.de(this.con);
    this.con = null;
    if (c) {
      c.voz = 0;
      this.vecinos.sigue(c.v);
    }
  }
  /** Mueve los labios y las manos durante unos segundos, los que tarda en decirse el texto. */
  dice(id: IdPersona, texto: string): void {
    const c = this.de(id);
    if (c) c.voz = Math.min(7, 0.5 + texto.length / 17);
  }
  /** Los que ya llegaron y pueden venir a comprar. */
  clientes(): IdPersona[] {
    return this.L.filter((c) => esCliente(c.v.id)).map((c) => c.v.id);
  }
  compra(id: IdPersona, llego: () => void): void {
    const c = this.de(id),
      q = this.local.caja.cliente!;
    if (!c) return;
    const lejos = (p: Punto): number => Math.hypot(p.x - q.x, p.z - q.z),
      { p } = c.v.a;
    // si está al fondo y nadie lo ve, sale de más cerca: nadie espera medio minuto en su propia caja
    if (lejos(p) > 7 && !this.seVe(p.x, p.z)) {
      const S = this.local.sitios
        .map((s) => s.p)
        .filter(
          (s) =>
            lejos(s) > 3 &&
            !this.seVe(s.x, s.z) &&
            this.L.every((o) => o === c || Math.hypot(o.v.a.p.x - s.x, o.v.a.p.z - s.z) > 0.9),
        )
        .sort((a, b) => lejos(a) - lejos(b))[0];
      if (S) c.v.a.poner(S.x, S.z, c.v.a.giro);
    }
    this.vecinos.compra(c.v, llego);
  }
  seVa(id: IdPersona): void {
    const c = this.de(id);
    if (c) this.vecinos.seVa(c.v);
  }
  /** Vuelve de la calle por donde nadie esté mirando. */
  regresa(v: Vecino): void {
    const q = this.escondite(),
      c = this.de(v.id)!;
    v.a.poner(q.x, q.z, this.local.llega);
    c.k = this.seVe(q.x, q.z) ? 0 : 1;
  }
  /** Se la está dibujando, y casi entera. */
  seNota(id: IdPersona): boolean {
    const c = this.de(id);
    return !!c?.ve && c.p.opacidad > 0.5;
  }
  /** Dónde está de pie y la altura de sus ojos. */
  donde(id: IdPersona): { p: Punto; ojos: number; giro: number } | null {
    const c = this.de(id);
    return c
      ? { p: { ...(id === "cajero" ? this.local.caja.atencion : c.v.a.p) }, ojos: c.v.ojos, giro: c.v.a.giro }
      : null;
  }
  /** Punto sobre su cabeza, donde va lo que dice. false si no se la ve. */
  sobre(id: IdPersona, sal: Vector3): boolean {
    const c = this.de(id);
    if (!c || !c.ve || c.k < 0.5) return false;
    c.p.articulacion("cabeza", sal);
    sal.y += 0.235;
    return true;
  }
  /** Quién está bajo el rayo y a qué distancia. */
  apunta(r: Ray, tactil: boolean): { quien: IdPersona; t: number } | null {
    let mejor: { quien: IdPersona; t: number } | null = null;
    const { x: ox, y: oy, z: oz } = r.origin,
      { x: dx, y: dy, z: dz } = r.direction,
      A = dx * dx + dz * dz;
    if (A < 1e-6) return null;
    for (const c of this.L) {
      if (!c.ve || c.k < 0.6) continue;
      const R = tactil ? 0.3 : 0.235,
        ex = ox - c.v.a.p.x,
        ez = oz - c.v.a.p.z,
        B = ex * dx + ez * dz,
        D = B * B - A * (ex * ex + ez * ez - R * R);
      if (D < 0) continue;
      const t = (-B - Math.sqrt(D)) / A,
        y = oy + dy * t;
      if (t > 0.2 && y > 0 && y < c.v.ojos + 0.16 && (!mejor || t < mejor.t)) mejor = { quien: c.v.id, t };
    }
    return mejor;
  }
  /** Quién está a un paso y a la vista, para ofrecer hablarle. */
  junto(p: Punto, giro: number): IdPersona | null {
    let q: IdPersona | null = null,
      menos = 1.75;
    for (const c of this.L) {
      if (!c.ve || c.v.id === "cajero" || c.v.fase === "va") continue;
      const dx = c.v.a.p.x - p.x,
        dz = c.v.a.p.z - p.z,
        d = Math.hypot(dx, dz);
      if (d < menos && (-dx * Math.sin(giro) - dz * Math.cos(giro)) / d > 0.55) {
        menos = d;
        q = c.v.id;
      }
    }
    return q;
  }
  /** Cambia cuando alguien se mueve: lo que hay bajo el puntero puede ser otro. */
  get firma(): number {
    let s = 0;
    for (const c of this.L) if (c.ve) s += Math.round(c.v.a.p.x * 25) * 7 + Math.round(c.v.a.p.z * 25) * 131;
    return s;
  }

  /** Todos deciden, caminan y se colocan. Devuelve cuánto debe retroceder quien visita si alguien no tuvo a dónde apartarse. `oculta`: no se está dibujando la sala. `yo`: dónde se ve a quien visita, si se le ve desde atrás. */
  paso(dt: number, u: Visitante, cam: PerspectiveCamera, oculta: boolean, yo: Punto | null = null): Punto {
    const { L, vecinos } = this;
    if (!L.length) return this.retro;
    vecinos.paso(dt, u);
    vecinos.separar(u, this.retro);
    _f.setFromProjectionMatrix(_m.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse));
    const F = gente.uGenteF.value,
      f = this.e.perfil.ligera ? 0.72 : 1;
    for (const c of L) {
      const { v, p, i, q } = c,
        { a } = v,
        d = Math.hypot(a.p.x - cam.position.x, a.p.z - cam.position.z);
      _s.center.set(a.p.x, 0.85, a.p.z);
      c.ve = !oculta && v.id !== this.fuera && _f.intersectsSphere(_s);
      c.casa.visible = c.ve;
      c.k = Math.max(0, Math.min(1, c.k + (v.saliendo ? -dt : dt) / 0.5));
      const quita = yo && this.con !== v.id ? tapa(cam.position, yo, a.p) : 0;
      c.quita += (quita - c.quita) * Math.min(1, dt * 9);
      if (Math.abs(quita - c.quita) < 0.004) c.quita = quita;
      const k = c.k * suave(0.3, 0.62, d) * (1 - 0.86 * c.quita);
      F[i] = c.ve ? k : 0;
      if (!c.ve) {
        c.saltado = true;
        continue;
      }
      if (c.saltado) {
        c.saltado = false;
        p.colocar(a.p.x, a.p.z, a.giro);
      }
      c.voz = Math.max(0, c.voz - dt);
      if (v.fase === "charla" || (v.fase === "compra" && !a.andando)) {
        v.habla = c.voz > 0 ? 1 : 0;
        // con el celular en alto no suelta el gesto aunque hable
        if (v.gesto !== "muestra") v.gesto = c.voz > 0 && !vecinos.quieto ? "explica" : "junta";
      }
      q.x = a.p.x;
      q.z = a.p.z;
      q.giro = q.mira = a.giro;
      q.cabeceo = a.andando ? -0.1 : -0.03;
      q.foco = v.foco;
      q.habla = v.habla || (c.voz > 0 ? 1 : 0);
      q.sonrie = v.sonrie;
      this.manos(c, dt);
      p.opacidad = k;
      p.foco.value += ((this.con === v.id ? (this.local.foco ?? 1) : 0) - p.foco.value) * Math.min(1, dt * 3);
      p.paso(dt, q);
      const saca = c.h[0]!.g === "escanea" || c.h[0]!.g === "muestra";
      if (saca || c.cel.visible) enMano(c.cel, p, c.manos[0], saca && k > 0.5 ? c.manos[0].k : 0);
      p.nivel(d < 2.1 * f ? 0 : d < 5.6 * f ? 1 : 2);
      p.apoyos(gente.uGenteP.value[i]!);
    }
    return this.retro;
  }
  /** Cada mano termina de volver antes de empezar otro gesto. */
  private manos(c: Cuerpo, dt: number): void {
    const { v, h, manos } = c,
      { p, giro } = v.a,
      s = Math.sin(giro),
      k = Math.cos(giro),
      quiere: Gesto = v.lleva
        ? "lleva"
        : v.saludando && v.fase !== "atiende"
          ? "saluda"
          : v.a.rapidez > 0.3 && v.id !== "cajero"
            ? "nada"
            : v.gesto;
    h.forEach((x, i) => {
      const m = manos[i]!,
        otra = quiere !== x.g;
      x.t += dt;
      if (otra && x.k.p < 0.03) {
        x.g = quiere;
        x.t = 0;
        x.k.p = x.k.v = 0;
      }
      const va = x.g !== "nada" && gesto(x.g, c, i, x.t, m, this.local.caja.teclas);
      if (va)
        for (const [w, traslada] of [
          [m.p, true],
          [m.d, false],
          [m.u, false],
        ] as const) {
          const { x: a, z: b } = w;
          w.x = a * k + b * s;
          w.z = -a * s + b * k;
          if (traslada) {
            w.x += p.x;
            w.z += p.z;
          }
        }
      muelle(x.k, va && !otra ? 1 : 0, otra ? 9 : x.g === "saluda" ? 8.5 : 6, dt);
      m.k = Math.max(0, Math.min(1, x.k.p));
    });
  }
  /** Rehace las sombras de quienes se movieron: a los cercanos siempre, a los demás por turnos. */
  sombrear(r: WebGLRenderer, cam: PerspectiveCamera): void {
    const S = this.sombra,
      { L } = this;
    if (!S || !L.length) return;
    let queda = 2;
    for (let n = 0; n < L.length; n++) {
      const c = L[(this.turno + n) % L.length]!,
        O = gente.uGenteO.value[c.i]!;
      if (!c.ve) {
        O.w = 0;
        c.sombra = false;
        continue;
      }
      const { x, z } = c.v.a.p,
        cerca = Math.hypot(x - cam.position.x, z - cam.position.z) < 3.2;
      if (c.sombra && ((!cerca && queda <= 0) || !c.p.cambio())) continue;
      if (!c.sombra) c.p.cambio(0);
      c.sombra = true;
      queda--;
      const { opacidad } = c.p;
      c.p.nivel(2);
      c.p.enSombra(true);
      S.dibujar(r, c.i, c.casa, x, z);
      c.p.enSombra(false);
      c.p.opacidad = opacidad;
      const d = Math.hypot(x - cam.position.x, z - cam.position.z),
        f = this.e.perfil.ligera ? 0.72 : 1;
      c.p.nivel(d < 2.1 * f ? 0 : d < 5.6 * f ? 1 : 2);
    }
    this.turno++;
  }
  destruir(): void {
    this.vivo = false;
    this.sombra?.destruir();
    gente.uGenteN.value = 0;
    gente.uGenteF.value.fill(0);
    for (const c of this.L) {
      c.casa.removeFromParent();
      c.p.destruir();
    }
    this.modelo?.p.destruir();
    for (const t of this.texturas) t.dispose();
    this.L.length = 0;
  }
}
