import {
  type BufferGeometry,
  Color,
  Group,
  type Material,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  type PerspectiveCamera,
  Quaternion,
  type Ray,
  RingGeometry,
  Scene,
  type Texture,
  Vector3,
} from "three";
import { circ, type Punto, rect, Suelo } from "@motor/choques";
import { Cultivo as Matas } from "@motor/cultivo";
import type { Etapa } from "@motor/etapa";
import type { Pose } from "@motor/fisica";
import { Jugador } from "@motor/jugador";
import { VistaLejos } from "@motor/lejos";
import type { Guia } from "@motor/llevar";
import { gente, materialPlanta, viva } from "@motor/materiales";
import type { Malla } from "@motor/paquete";
import { Gotas, type Terreno, terron, Terrones } from "@motor/particulas";
import type { Manija, Mano, Persona } from "@motor/persona";
import { Propio } from "@motor/propio";
import { Rejilla } from "@motor/ruta";
import { entraSale, giro as difGiro, hacia, lim, mezcla, salida, suave } from "@motor/suave";
import { Campo, Tierra } from "@motor/tierra";
import { SombraViva } from "@motor/viva";
import { type IdPieza, type IdTierra, tierra } from "../datos/chacra";
import { CUERPO, medidas, plano } from "../datos/plano";
import { contar, FORMA, SEMILLA } from "../huerto/formas";
import { type Cultivo, CULTIVOS, type Etapa as EtapaMata, type Falta, type Mata, Parcela } from "../huerto/parcela";
import type { Carretilla } from "./carretilla";
import { asiento } from "./cesta";
import {
  AIRE,
  CAMPO,
  ENTRE,
  FONDO,
  LARGO,
  LINDE,
  loma,
  lomo,
  type Muestra,
  MUESTRAS,
  obstaculosDe,
  Paraje,
  sembrador,
  surcos,
  SURCOS,
  TESELA,
  topesDe,
} from "./paraje";
import type { SonidoVivero } from "./sonido";

/** Lo que la página necesita saber mientras se está en la chacra. */
export interface EstadoChacra {
  tierra: IdTierra;
  /** qué se siembra al tocar la tierra; null: solo caminar */ semilla: Cultivo | null;
  pista: string;
  /** lo que se puede hacer con lo que se tiene delante */ accion: string | null;
  /** las matas cercanas que piden algo */ pide: { id: number; etapa: EtapaMata; cultivo: Cultivo | null }[];
  /** pieza que cuenta algo, a un paso */ pieza: IdPieza | null;
  /** el agua está corriendo por los surcos */ riega: boolean;
  /** alguna mata tiene sed */ sed: boolean;
}
export interface AvisosChacra {
  cambio(e: EstadoChacra): void;
  cosecho(c: Cultivo, desde: Pose): boolean;
  falta(f: Falta): void;
  /** ya está frente a una pieza */ pieza(p: IdPieza): void;
}
export interface Prestado {
  etapa: Etapa;
  sonido: SonidoVivero;
  carro: Carretilla;
  rec: { huerto: Map<string, Malla>; plantas: Map<string, Malla>; tex: Record<string, Texture> };
}
/** Lo que se baja al ir por primera vez. */
export interface Cosas {
  chacra: Map<string, Malla>;
  siembra: Map<string, Malla>;
}
export const REGLAS_CHACRA = {
  tope: 40,
  separa: 0.42,
  margen: 0.4,
  piedras: 0.3,
  mitad: 0.5,
  dura: 22,
  rebrota: 9,
  marchita: 16,
  alcance: 0.3,
};
interface Gesto {
  t: number;
  dura: number;
  mata: Mata | null;
  /** lo que mira mientras tanto */ x: number;
  z: number;
  paso(t: number, dt: number): void;
  fin?(): void;
}
/** Una canasta que se está llenando. */
interface Cesta {
  c: Cultivo;
  grupo: Group;
  frutos: { malla: Mesh; t: number; de: Pose; a: Pose; dentro: boolean }[];
  t: number;
  /** segundos desde que se llenó */ llena: number;
}
type Que = { que: "pieza"; m: Muestra } | { que: "mata"; m: Mata } | { que: "tierra" | "piso"; x: number; z: number };

const HOYO = 0.115,
  HONDO = 0.1,
  /** cuánto se recuesta la lampa hacia la mano derecha */ LADEA = 0.36,
  INICIO = { x: -5.1, z: 0 },
  CARRO = { x: -4.55, z: 1.75, giro: -2.2 },
  CLAVADA = { x: -4.15, z: -1.15 },
  ESCALA_REGADERA = 1.55,
  ARRIBA = new Vector3(0, 1, 0),
  _v = new Vector3(),
  _w = new Vector3(),
  _x = new Vector3(),
  _y = new Vector3(),
  _z = new Vector3(),
  _q = new Quaternion(),
  _q2 = new Quaternion(),
  _m = new Matrix4(),
  _c = new Color(),
  mano = (): Mano => ({ p: new Vector3(), d: new Vector3(0, 0, -1), u: new Vector3(0, 1, 0), k: 0 }),
  manija = (): Manija => ({ p: new Vector3(), d: new Vector3(0, -1, 0) });

/**
 * La chacra: un terreno de siete por diez metros que se pisa, se cava, se siembra, se riega por surcos y se cosecha. Tiene su propia escena, con el
 * cielo de cada región, y mientras se está en ella la tienda no se dibuja. La carretilla viene y se lleva lo cosechado.
 */
export class Chacra {
  activa = false;
  quieto = false;
  readonly jugador: Jugador;
  readonly vista: VistaLejos;
  readonly etiquetas = new Map<number, HTMLElement>();
  private readonly escena = new Scene();
  private readonly moviles = new Scene();
  private readonly campo: Campo;
  private readonly tierra: Tierra;
  private paraje: Paraje | null = null;
  private readonly parcelas = new Map<IdTierra, Parcela>();
  private parcela!: Parcela;
  private id: IdTierra = "costa";
  private readonly propio = new Propio();
  private readonly sombra: SombraViva;
  private readonly planta: Material;
  private readonly materiales: Material[] = [];
  private readonly matas = {} as Record<Cultivo, Matas>;
  private readonly terrones: Terrones;
  private readonly granos: Terrones;
  private readonly gotas: Gotas;
  private readonly lampa: Mesh;
  private readonly regadera: Mesh;
  private readonly marca: Mesh<RingGeometry, MeshBasicMaterial>;
  private marcaT = 1;
  private persona: Persona | null = null;
  private suelo: Suelo;
  private gesto: Gesto | null = null;
  /** lo que se hará al terminar lo que tiene entre manos */ private luego: (() => void) | null = null;
  private yendo = false;
  private semilla: Cultivo | null = "camote";
  private cestas: Cesta[] = [];
  private cierra: { a: number; b: number; t: number }[] = [];
  private agua = { si: false, t: 0 };
  private agacha = 0;
  private quiereAgacha = 0;
  /** altura del suelo bajo quien visita */ private h = 0;
  private readonly foco = new Vector3();
  private readonly dos: [Manija, Manija] = [manija(), manija()];
  private readonly manos: [Mano, Mano] = [mano(), mano()];
  private agarra = false;
  private readonly guia: Guia = {
    p: { x: CARRO.x, z: CARRO.z },
    v: { x: 0, z: 0 },
    cuerpo: CARRO.giro,
    rapidez: 0,
    w: 0,
  };
  private mira: Punto | null = null;
  private apunta: Que | null = null;
  private lee: IdPieza | null = null;
  private enTienda = 0;
  /** píxeles que tapa un panel a la izquierda y abajo: la imagen se corre la mitad */ tapa = { x: 0, y: 0 };
  private corre = { x: 0, y: 0 };
  private n = 0;
  private firma = "";
  private copa = "";
  private copaT = 0;
  private solT = 9;
  private debeSol = true;
  private pasos = 0;
  /** lo que ya se tocó una vez: después no hace falta explicarlo */ private hizo = {
    siembra: false,
    cosecha: false,
    riego: false,
  };
  private readonly terreno: Terreno = {
    piso: (x, z) => this.piso(x, z),
    cuesta: (x, z) => {
      if (!enCampo(x, z)) return [0, 0];
      const [da, db] = this.campo.pendiente(z - CAMPO.z0, x - CAMPO.x0);
      return [-db, -da];
    },
  };

  constructor(
    private readonly de: Prestado,
    private readonly cosas: Cosas,
    private readonly av: AvisosChacra,
  ) {
    const { etapa, rec } = de,
      { ligera } = etapa.perfil,
      map = rec.tex.suelo_huerto_albedo!,
      nra = rec.tex.suelo_huerto_nra!,
      hojas = { map: rec.tex.plantas_albedo!, nra: rec.tex.plantas_nra! };
    this.planta = materialPlanta(hojas);
    this.campo = new Campo(ligera ? 156 : 268, ligera ? 108 : 188, LARGO, FONDO, surcos, 0.1, 12);
    this.tierra = new Tierra(this.campo, {
      map,
      nra,
      luz: map,
      intensidad: Math.PI,
      tesela: TESELA,
      x: CAMPO.x0,
      y: 0,
      z: CAMPO.z0,
      uvLuz: [
        [0, 0],
        [0, 0],
        [0, 0],
      ],
      tinte: new Color(1, 1, 1),
    });
    this.tierra.detalle(true);
    this.tierra.malla.name = "terreno";
    this.tierra.malla.renderOrder = 5; // después de las hojas: lo que tapan no se pinta
    this.escena.add(this.tierra.malla, this.moviles);
    this.sombra = new SombraViva(new Vector3(...plano.sol), 1.5, ligera ? 768 : 1152);
    this.suelo = new Suelo(LINDE, [], CUERPO);
    this.jugador = new Jugador(this.suelo, new Rejilla(this.suelo), {
      x: INICIO.x,
      z: INICIO.z,
      giro: -Math.PI / 2,
      alto: 1.66,
      atras: 0,
      inclina: -0.24,
      quieto: false,
      paso: (f) => {
        if (!this.persona) this.pisa(f, this.jugador.p.x, this.jugador.p.z, this.jugador.cuerpo);
      },
    });
    this.vista = new VistaLejos(AIRE, []);
    const mt = materialPlanta({ map, nra, opaco: true }),
      mg = materialPlanta({ map, nra, opaco: true });
    mg.color.setScalar(4.2);
    this.materiales.push(this.planta, mt, mg);
    this.terrones = new Terrones(terron(), mt, ligera ? 220 : 380, this.terreno, (x, z, r, v) => {
      if (r > 0.012 && v > 0.9 && enCampo(x, z)) this.campo.picar(z - CAMPO.z0, x - CAMPO.x0, 0.05, r * 0.16);
    });
    this.granos = new Terrones(terron(31), mg, 48, this.terreno);
    this.gotas = new Gotas(ligera ? 220 : 380, this.terreno, (x, z) => {
      if (enCampo(x, z)) this.campo.mojar(z - CAMPO.z0, x - CAMPO.x0, 0.1, 0.045);
    });
    const suelta = (n: string): Mesh => {
      const m = new Mesh(this.geo(n), this.planta);
      m.receiveShadow = true;
      m.visible = false;
      this.moviles.add(m);
      return m;
    };
    this.lampa = suelta("lampa_1_1");
    this.regadera = suelta("regadera_1_1");
    this.regadera.scale.setScalar(ESCALA_REGADERA);
    this.marca = new Mesh(
      new RingGeometry(0.15, 0.185, 40).rotateX(-Math.PI / 2),
      new MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, depthWrite: false }),
    );
    this.marca.renderOrder = 8;
    this.marca.visible = false;
    this.escena.add(this.marca, this.gotas.malla);
    this.moviles.add(this.terrones.malla, this.granos.malla);
  }
  private geo(n: string): BufferGeometry {
    const m = this.cosas.chacra.get(n) ?? this.de.rec.plantas.get(n);
    if (!m) throw new Error(`No existe la malla ${n}`);
    return m.geo;
  }
  private piso(x: number, z: number): number {
    return enCampo(x, z) ? this.campo.altura(z - CAMPO.z0, x - CAMPO.x0) : loma(x, z);
  }

  // ───────── entrar y salir
  /** Deja lista una de las tres tierras. Lo sembrado en cada una se conserva. */
  async montar(id: IdTierra, pano: Texture): Promise<void> {
    const { etapa, rec } = this.de;
    this.soltar();
    this.id = id;
    this.paraje?.destruir();
    this.paraje = new Paraje(id, etapa, this.escena, this.cosas.chacra, rec.tex, pano, this.planta);
    const mt = this.tierra.malla.material;
    mt.lightMap = this.paraje.luz;
    mt.color.copy(this.paraje.tinte);
    const cultivos = tierra(id).cultivos;
    for (const c of Object.keys(this.matas) as Cultivo[])
      if (!cultivos.includes(c)) {
        this.escena.remove(this.matas[c].malla);
        this.moviles.remove(this.matas[c].sombra);
        this.matas[c].destruir();
        delete (this.matas as Partial<Record<Cultivo, Matas>>)[c];
      }
    for (const c of cultivos)
      if (!this.matas[c]) {
        const x = new Matas(
          (rec.huerto.get(c) ?? this.cosas.siembra.get(c))!.geo,
          { map: rec.tex.plantas_albedo!, nra: rec.tex.plantas_nra! },
          FORMA[c].corte,
          REGLAS_CHACRA.tope + 6,
          c,
        );
        this.matas[c] = x;
        this.escena.add(x.malla);
      }
    let P = this.parcelas.get(id);
    if (!P) {
      P = new Parcela(LARGO, FONDO, Math.random, REGLAS_CHACRA);
      this.parcelas.set(id, P);
      this.empezada(P, cultivos);
    }
    this.parcela = P;
    this.semilla = cultivos[0]!;
    // la tierra vuelve a sus surcos, con un montoncito al pie de cada mata
    const C = this.campo;
    C.alto.set(C.base);
    C.agua.fill(C.ambiente);
    C.suelta.fill(0);
    C.techo.fill(1);
    for (const m of P.matas)
      if (m.etapa !== "hoyo") {
        C.tapar(m.a, m.b, 0.13, 1, 0.02);
        if (m.etapa === "crece" || m.etapa === "madura") C.mojar(m.a, m.b, 0.34, 0.22);
      }
    P.matas = P.matas.filter((m) => m.etapa !== "hoyo" && m.etapa !== "sale");
    C.sucio = [0, 0, C.na - 1, C.nb - 1];
    this.copa = "";
    this.dibujarMatas();
    this.sombrearMatas();
    this.tierra.subir();
    this.suelo = new Suelo(
      LINDE,
      [...obstaculosDe(id), rect(CARRO.x, CARRO.z, 0.95, 1.05), circ(CLAVADA.x, CLAVADA.z, 0.05)],
      CUERPO,
    );
    const j = this.jugador;
    j.suelo = this.suelo;
    j.rejilla = new Rejilla(this.suelo);
    Object.assign(this.vista, new VistaLejos(AIRE, topesDe(id)), { activa: this.vista.activa, t: this.vista.t });
    j.parar();
    j.p.x = INICIO.x;
    j.p.z = INICIO.z;
    j.giro = j.cuerpo = -Math.PI / 2;
    j.mira = j.op.inclina;
    this.clavar();
    this.debeSol = true;
    this.firma = "";
    this.lee = null;
  }
  /** Una chacra ya trabajada: hileras maduras para cosechar, otras a medio crecer y dos lomos libres para sembrar. */
  private empezada(P: Parcela, cultivos: readonly Cultivo[]): void {
    const azar = sembrador({ costa: 11, sierra: 23, selva: 37 }[this.id]);
    [
      [4, "madura", 0.9, 3],
      [7, "madura", 1.1, 3],
      [3, "crece", 0.7, 5],
      [8, "sed", 0.9, 5],
      [2, "madura", 1.6, 4],
      [9, "crece", 1.4, 4],
    ].forEach(([k, etapa, b0, n], i) => {
      const c = cultivos[i % cultivos.length]!;
      for (let q = 0; q < (n as number); q++) {
        const a = ((k as number) + 0.5) * ENTRE + (azar() - 0.5) * 0.06,
          b =
            (b0 as number) + q * (c === "yuca" || c === "pina" || c === "camote" ? 0.86 : 0.66) + (azar() - 0.5) * 0.12,
          vida = etapa === "madura" ? 1 : etapa === "sed" ? 0.5 : 0.55 + azar() * 0.25;
        if (b < FONDO - 0.4) P.plantar(c, a, b, etapa as EtapaMata, vida);
      }
    });
  }
  /** Compila y dibuja una vez todo lo que se verá, detrás del fundido: así no hay tirones al llegar. */
  async calentar(): Promise<void> {
    const { etapa } = this.de,
      { r } = etapa,
      L = [this.lampa, this.regadera, this.marca, this.gotas.malla, this.paraje!.riego],
      antes = L.map((m) => m.visible);
    for (const m of L) m.visible = true;
    try {
      await r.compileAsync(this.escena, etapa.camara);
    } catch {
      /* se compilará al dibujar */
    }
    r.shadowMap.needsUpdate = true;
    etapa.ensayar(this.escena);
    L.forEach((m, i) => (m.visible = antes[i]!));
  }
  entrar(persona: Persona | null, lejos: boolean): void {
    const { carro } = this.de;
    this.activa = true;
    this.persona = persona;
    if (persona) {
      this.moviles.add(persona.grupo);
      persona.piso = (x, z) => this.piso(x, z);
      persona.alPisar = (f, x, z, g) => this.pisa(f, x, z, g);
      persona.colocar(this.jugador.p.x, this.jugador.p.z, this.jugador.cuerpo);
    }
    this.vista.activa = this.jugador.lejos = lejos && !!persona;
    this.vista.t = this.vista.activa ? 1 : 0;
    this.escena.add(carro.grupo);
    carro.fijar(true);
    carro.lejos = 0;
    carro.giro = CARRO.giro;
    carro.sucia = true;
    this.debeSol = true;
    this.jugador.quieto = this.quieto;
    this.contar();
  }
  /** Devuelve lo prestado: la persona y la carretilla vuelven a la tienda. */
  salir(): void {
    if (!this.activa) return;
    this.soltar();
    this.activa = false;
    gente.uGenteN.value = this.enTienda;
    this.de.etapa.camara.clearViewOffset();
    this.corre = { x: 0, y: 0 };
    this.de.sonido.agua(false);
    if (this.persona) this.persona.piso = null;
    this.persona = null;
    this.de.carro.fijar(false);
    this.de.carro.sucia = true;
    for (const e of this.etiquetas.values()) e.style.visibility = "hidden";
  }
  /** Termina de golpe lo que estuviera a medias. */
  private soltar(): void {
    this.gesto = null;
    this.luego = null;
    this.yendo = false;
    this.jugador.sujeto = false;
    this.jugador.parar();
    this.agarra = false;
    this.manos[0].k = this.manos[1].k = 0;
    this.quiereAgacha = this.agacha = 0;
    this.lampa.visible = this.regadera.visible = false;
    for (const q of this.cestas) {
      this.moviles.remove(q.grupo);
      if (this.activa) this.av.cosecho(q.c, { p: q.grupo.position.clone(), q: new Quaternion() });
    }
    this.cestas = [];
    this.cierra = [];
    this.agua = { si: false, t: 0 };
    if (this.paraje) this.paraje.riego.visible = false;
    this.mira = this.apunta = null;
  }
  verLejos(si: boolean): void {
    this.vista.activa = this.jugador.lejos = si && !!this.persona;
  }

  // ───────── lo que decide la persona
  sembrarCon(c: Cultivo | null): void {
    this.semilla = c;
    this.firma = "";
  }
  /** Abre la compuerta: el agua entra por todos los surcos. */
  abrirAgua(): void {
    if (this.agua.si) return;
    this.agua = { si: true, t: 0 };
    this.hizo.riego = true;
    this.de.sonido.agua(true);
  }
  atenderA(id: number): void {
    const m = this.parcela.matas.find((x) => x.id === id);
    if (m) this.atender(m);
  }
  /** Lo que haya delante: cosechar, regar o sembrar. */
  actuar(): void {
    const m = this.delante();
    if (m) {
      this.atender(m);
      return;
    }
    const q = this.enfrente();
    if (q && this.semilla) this.sembrarEn(q.x, q.z);
  }
  /** Se mueve por su cuenta: suelta la idea de ir a algún sitio. */
  seMovio(): void {
    this.yendo = false;
    this.luego = null;
    this.lee = null;
  }
  verPieza(id: IdPieza): void {
    const m = MUESTRAS[this.id].find((x) => x.id === id);
    if (!m) return;
    this.trasGesto(() => {
      this.yendo = false;
      this.jugador.ir(m.desde, { giro: m.giro, mira: m.mira }, () => {
        this.lee = id;
        this.av.pieza(id);
      });
    });
  }
  private trasGesto(f: () => void): void {
    if (this.gesto) this.luego = f;
    else f();
  }
  /** Se para donde alcanza ese punto, por el lado del que viene, y ahí hace lo suyo. */
  private ponerse(x: number, z: number, lejos: number, hacer: () => void): void {
    this.trasGesto(() => {
      const j = this.jugador,
        w0 = Math.atan2(j.p.z - z, j.p.x - x),
        S = this.suelo;
      let p: Punto | null = null;
      for (const w of [0, 0.35, -0.35, 0.75, -0.75, 1.2, -1.2, 1.8, -1.8, 2.5, -2.5, 3.1]) {
        const q = { x: x + Math.cos(w0 + w) * lejos, z: z + Math.sin(w0 + w) * lejos };
        if (S.holgura(q.x, q.z) >= 0.004) {
          p = q;
          break;
        }
      }
      if (!p) return;
      this.lee = null;
      this.yendo = true;
      const g = Math.atan2(-(x - p.x), -(z - p.z)),
        mira = this.vista.activa ? -0.42 : -Math.min(1.02, Math.atan(1.5 / lejos));
      this.jugador.ir(p, { giro: g, mira }, () => {
        if (!this.yendo) return;
        this.yendo = false;
        hacer();
      });
    });
  }
  private sembrarEn(x: number, z: number): void {
    const c = this.semilla;
    if (!c) return;
    const q = this.lugar(z - CAMPO.z0, x - CAMPO.x0);
    if (typeof q === "string") {
      this.av.falta(q);
      return;
    }
    this.marcar(CAMPO.x0 + q.b, CAMPO.z0 + q.a);
    this.ponerse(CAMPO.x0 + q.b, CAMPO.z0 + q.a, 0.74, () => {
      const m = this.parcela.cavar(q.a, q.b);
      if (typeof m === "string") this.av.falta(m);
      else this.cavar(m, c);
    });
  }
  /** El hueco libre más cercano en ese lomo. */
  private lugar(a: number, b: number): { a: number; b: number } | Falta {
    const P = this.parcela,
      l = lomo(a);
    let falta: Falta = "cerca";
    for (const d of [0, 0.12, -0.12, 0.24, -0.24, 0.36, -0.36]) {
      const q = P.sitio(l, b + d);
      if (typeof q === "string") falta = q;
      else if (Math.abs(q.a - l) < 0.06) return q;
    }
    return falta;
  }
  private atender(m: Mata): void {
    if (this.gesto?.mata === m) return;
    const x = CAMPO.x0 + m.b,
      z = CAMPO.z0 + m.a;
    if (m.etapa === "madura")
      this.ponerse(x, z, m.cultivo === "maiz" || m.cultivo === "yuca" ? 0.66 : 0.6, () => this.cosechar(m));
    else if (m.etapa === "semilla" || m.etapa === "sed") this.ponerse(x, z, 0.78, () => this.regar(m));
    else if (m.etapa === "hoyo")
      this.ponerse(x, z, 0.6, () => this.sembrar(m, this.semilla ?? tierra(this.id).cultivos[0]!));
    else this.de.sonido.hojas();
  }

  // ───────── punteros
  private bajo(r: Ray): Que | null {
    let mejor: Que | null = null,
      menos = Infinity;
    for (const m of MUESTRAS[this.id]) {
      const d = r.distanceToPoint(m.p),
        t = m.p.distanceTo(r.origin);
      if (d < m.r && t < menos && t < 14) {
        menos = t;
        mejor = { que: "pieza", m };
      }
    }
    for (const m of this.parcela.matas) {
      if (m.etapa === "sale" || !m.cultivo) continue;
      const f = FORMA[m.cultivo];
      _v.set(CAMPO.x0 + m.b, this.pie(m), CAMPO.z0 + m.a);
      _w.copy(_v).setY(_v.y + Math.max(0.05, this.altura(m)));
      const d = Math.sqrt(r.distanceSqToSegment(_v, _w, _x)),
        t = _x.distanceTo(r.origin) + d;
      if (d < Math.max(0.1, f.copa * (0.35 + 0.65 * m.vida) * 0.85) + 0.02 && t < menos) {
        menos = t;
        mejor = { que: "mata", m };
      }
    }
    if (r.direction.y < -0.015) {
      let y = 0,
        x = 0,
        z = 0,
        t = 0;
      for (let i = 0; i < 4; i++) {
        t = (y - r.origin.y) / r.direction.y;
        x = r.origin.x + r.direction.x * t;
        z = r.origin.z + r.direction.z * t;
        y = mezcla(y, this.piso(x, z), 0.8);
      }
      if (t < menos && t < 40) mejor = { que: enCampo(x, z) ? "tierra" : "piso", x, z };
    }
    return mejor;
  }
  tocar(r: Ray): void {
    const q = this.bajo(r);
    if (!q) return;
    this.de.sonido.clic();
    if (q.que === "pieza") this.verPieza(q.m.id);
    else if (q.que === "mata") {
      if (q.m.etapa === "crece" && this.semilla) this.sembrarEn(CAMPO.x0 + q.m.b, CAMPO.z0 + q.m.a);
      else this.atender(q.m);
    } else if (q.que === "tierra" && this.semilla) this.sembrarEn(q.x, q.z);
    else this.caminar(q.x, q.z);
  }
  private caminar(x: number, z: number): void {
    const p = { x: lim(x, LINDE.x0 + 0.33, LINDE.x1 - 0.33), z: lim(z, LINDE.z0 + 0.33, LINDE.z1 - 0.33) },
      R = this.jugador.rejilla,
      d = this.suelo.holgura(p.x, p.z) >= 0.004 ? p : R.punto(R.cercana(p.x, p.z));
    this.marcar(d.x, d.z);
    this.trasGesto(() => {
      this.lee = null;
      this.yendo = false;
      this.jugador.ir(d);
    });
  }
  private marcar(x: number, z: number): void {
    this.marca.position.set(x, this.piso(x, z) + 0.03, z);
    this.marcaT = 0;
  }
  /** El ratón pasa por encima: devuelve qué cursor toca. */
  pasar(r: Ray | null): string {
    this.apunta = r ? this.bajo(r) : null;
    const q = this.apunta;
    this.mira = q && (q.que === "tierra" || q.que === "piso") ? { x: q.x, z: q.z } : null;
    return q?.que === "pieza" || (q?.que === "mata" && q.m.etapa !== "crece") ? "pointer" : "";
  }
  tecla(c: string, repite: boolean): boolean {
    if (c === "KeyE" || c === "Enter" || c === "Space") {
      if (!repite) this.actuar();
      return true;
    }
    if (c === "KeyR") {
      if (!repite) this.abrirAgua();
      return true;
    }
    const n = /^Digit([0-9])$/.exec(c)?.[1];
    if (n !== undefined && !repite) {
      const L = tierra(this.id).cultivos;
      if (n === "0") this.sembrarCon(null);
      else if (L[+n - 1]) this.sembrarCon(L[+n - 1]!);
      return true;
    }
    return false;
  }
  /** Punto de la tierra que se tiene delante, a un paso. */
  private enfrente(): Punto | null {
    const j = this.jugador,
      x = j.p.x - Math.sin(j.cuerpo) * 0.74,
      z = j.p.z - Math.cos(j.cuerpo) * 0.74;
    return enCampo(x, z) && x < CAMPO.x1 - 0.3 && x > CAMPO.x0 + 0.3 ? { x, z } : null;
  }
  private delante(): Mata | null {
    const j = this.jugador,
      fx = -Math.sin(j.cuerpo),
      fz = -Math.cos(j.cuerpo);
    let mejor: Mata | null = null,
      n = 1.35;
    for (const m of this.parcela.matas) {
      if (m.etapa === "sale" || m.etapa === "crece") continue;
      const dx = CAMPO.x0 + m.b - j.p.x,
        dz = CAMPO.z0 + m.a - j.p.z,
        d = Math.hypot(dx, dz),
        f = (dx * fx + dz * fz) / Math.max(d, 0.01),
        q = d * (1.6 - 0.6 * f);
      if (f > 0.55 && q < n) {
        n = q;
        mejor = m;
      }
    }
    return mejor;
  }

  // ───────── gestos
  private empieza(g: Omit<Gesto, "t">): void {
    this.gesto = { ...g, t: 0 };
    this.jugador.parar();
    this.jugador.sujeto = true;
    this.jugador.v.x = this.jugador.v.z = 0;
  }
  /** De lo que se trabaja hacia el cuerpo, y su lado derecho. */
  private rumbo(x: number, z: number): { hx: number; hz: number } {
    const j = this.jugador,
      dx = j.p.x - x,
      dz = j.p.z - z,
      d = Math.hypot(dx, dz) || 1;
    return { hx: dx / d, hz: dz / d };
  }
  private salta(x: number, z: number, n: number, fuerza: number, hx = 0, hz = 0): void {
    const y = this.piso(x, z) + 0.02;
    for (let i = 0; i < n; i++)
      this.terrones.suelta(
        x + (Math.random() - 0.5) * 0.09,
        y,
        z + (Math.random() - 0.5) * 0.09,
        0.004 + 0.016 * Math.random() ** 2,
        _v
          .set(
            (hx + (Math.random() - 0.5) * 1.2) * fuerza * 0.7,
            (0.9 + Math.random() * 0.9) * fuerza,
            (hz + (Math.random() - 0.5) * 1.2) * fuerza * 0.7,
          )
          .clone(),
      );
  }
  /** La lampa con la punta en (x, z), a `alto` del suelo; `cae`: cuánto se inclina hacia quien la usa. Las dos manos van en el mango. */
  private posarLampa(x: number, z: number, alto: number, cae: number, lado = 0): void {
    const { hx, hz } = this.rumbo(x, z),
      L = this.lampa,
      s = Math.sin(cae);
    // el mango va hacia el cuerpo y a su derecha: así no pasa frente a los ojos
    _y.set(hx * s + hz * LADEA, Math.cos(cae), hz * s - hx * LADEA).normalize();
    _z.set(hx, 0, hz)
      .addScaledVector(_y, -(hx * _y.x + hz * _y.z))
      .normalize()
      .negate();
    _x.crossVectors(_y, _z);
    L.quaternion.setFromRotationMatrix(_m.makeBasis(_x, _y, _z));
    L.position.set(x + _x.x * lado, this.piso(x, z) + alto, z + _x.z * lado);
    L.visible = true;
    for (const [i, h] of [0.9, 0.52].entries()) {
      this.dos[i]!.p.copy(L.position).addScaledVector(_y, h);
      this.dos[i]!.d.copy(_y).negate();
    }
    this.agarra = true;
  }
  /** Parada en la tierra, junto a la entrada, cuando no se usa. */
  private clavar(): void {
    const L = this.lampa;
    L.visible = true;
    L.position.set(CLAVADA.x, this.piso(CLAVADA.x, CLAVADA.z) - 0.09, CLAVADA.z);
    L.quaternion.setFromAxisAngle(ARRIBA, 0.9).multiply(_q.setFromAxisAngle(_v.set(0, 0, 1), 0.12));
    this.agarra = false;
  }
  private cavar(m: Mata, c: Cultivo): void {
    const x = CAMPO.x0 + m.b,
      z = CAMPO.z0 + m.a,
      { hx, hz } = this.rumbo(x, z),
      w = Math.atan2(hx, hz) + 0.5;
    let golpes = 0;
    this.hizo.siembra = true;
    this.empieza({
      dura: 1.05,
      mata: m,
      x,
      z,
      paso: (t, dt) => {
        const sube = suave(0, 0.3, t) * (1 - suave(0.3, 0.44, t)),
          hunde = suave(0.3, 0.44, t),
          saca = suave(0.52, 0.8, t),
          fin = suave(0.82, 1.05, t);
        this.posarLampa(
          x,
          z,
          0.03 + 0.2 * sube - 0.1 * hunde * (1 - saca) + 0.16 * saca * (1 - fin * 0.4),
          mezcla(0.42, 0.24, sube) + 0.42 * saca,
          0.14 * saca,
        );
        this.quiereAgacha = 0.12 + 0.3 * hunde * (1 - fin);
        if (t > 0.42 && t < 0.74) {
          this.campo.cavar(m.a, m.b, HOYO, (HONDO * 1.6 * dt) / 0.32, HONDO, w);
          this.terrones.despierta(x, z, 0.2);
        }
        if ((golpes === 0 && t > 0.42) || (golpes === 1 && t > 0.6)) {
          golpes++;
          this.salta(x, z, golpes === 1 ? 8 : 14, golpes === 1 ? 0.8 : 1.15, hx * 0.5, hz * 0.5);
          this.de.sonido.tierra(1);
        }
      },
      fin: () => {
        this.clavar();
        this.sembrar(m, c);
      },
    });
  }
  /** Las dos manos sobre un punto, con las palmas hacia abajo. */
  private juntarManos(x: number, z: number, y: number, abre: number, k: number, gira = 0): void {
    const { hx, hz } = this.rumbo(x, z),
      sx = hz,
      sz = -hx;
    this.manos.forEach((h, i) => {
      const l = i ? -1 : 1,
        w = gira * l;
      h.p.set(
        x + hx * 0.12 + sx * abre * l + hx * Math.sin(w) * 0.05,
        y,
        z + hz * 0.12 + sz * abre * l + hz * Math.sin(w) * 0.05,
      );
      h.d.set(-hx - sx * 0.35 * l, -0.75, -hz - sz * 0.35 * l).normalize();
      h.u.set(-sx * l, 0.1, -sz * l);
      h.k = k;
    });
  }
  private sembrar(m: Mata, c: Cultivo): void {
    const s = SEMILLA[c],
      x = CAMPO.x0 + m.b,
      z = CAMPO.z0 + m.a,
      y0 = this.piso(x, z) + HONDO;
    let cae = false,
      tapa = false;
    this.empieza({
      dura: 1.35,
      mata: m,
      x,
      z,
      paso: (t, dt) => {
        const k = suave(0, 0.32, t) * (1 - suave(1.1, 1.35, t)),
          junta = suave(0.55, 0.75, t);
        this.quiereAgacha = t < 1.08 ? 1 : 0;
        this.juntarManos(
          x,
          z,
          y0 + mezcla(0.19, 0.075, junta),
          mezcla(0.045, 0.13 - 0.05 * Math.sin(t * 15), junta),
          k,
          t * 9,
        );
        if (!cae && t > 0.36) {
          cae = true;
          for (let i = 0; i < s.n; i++)
            this.granos.suelta(
              x + (Math.random() - 0.5) * 0.05,
              y0 + 0.1 + Math.random() * 0.05,
              z + (Math.random() - 0.5) * 0.05,
              s.r * (1 + Math.random() * 0.3),
              new Vector3(0, -0.2, 0),
              _c.setHex(s.color).multiplyScalar(0.85 + Math.random() * 0.25),
            );
          this.de.sonido.semillas(s.n);
        }
        if (t > 0.66) {
          if (!tapa) {
            tapa = true;
            this.granos.quita(x, z, 0.16);
            this.de.sonido.tierra(0.5);
            this.salta(x, z, 4, 0.4);
          }
          this.campo.tapar(m.a, m.b, HOYO, hacia(0.12, dt), 0.034);
          this.terrones.despierta(x, z, 0.2);
        }
      },
      fin: () => {
        this.parcela.sembrar(m, c);
        this.manos[0].k = this.manos[1].k = 0;
      },
    });
  }
  private regar(m: Mata): void {
    const x = CAMPO.x0 + m.b,
      z = CAMPO.z0 + m.a,
      { hx, hz } = this.rumbo(x, z),
      R = this.regadera;
    this.hizo.riego = true;
    this.empieza({
      dura: 1.75,
      mata: m,
      x,
      z,
      paso: (t, dt) => {
        const llega = suave(0, 0.35, t),
          vuelca = suave(0.25, 0.55, t) * (1 - suave(1.4, 1.65, t)),
          y = this.piso(x, z) + Math.min(0.62, 0.3 + this.altura(m) * 0.5);
        this.quiereAgacha = 0.3;
        // la boca queda sobre la mata y el cuerpo de la regadera, del lado de quien riega
        _q.setFromAxisAngle(ARRIBA, Math.atan2(hz, -hx)).multiply(
          _q2.setFromAxisAngle(_v.set(0, 0, 1), mezcla(0.12, -0.62, vuelca)),
        );
        R.quaternion.copy(_q);
        R.scale.setScalar(ESCALA_REGADERA * mezcla(0.6, 1, llega));
        _w.set(x + hx * 0.1, y + 0.12 * (1 - vuelca), z + hz * 0.1);
        _x.set(0.261, 0.197, 0).multiplyScalar(ESCALA_REGADERA).applyQuaternion(_q);
        R.position.copy(_w).sub(_x);
        R.visible = t < 1.7;
        [
          [-0.128, 0.115, 0.35, 0.94],
          [-0.02, 0.2, 1, 0.05],
        ].forEach(([gx, gy, dx, dy], i) => {
          this.dos[i]!.p.set(gx!, gy!, 0).multiplyScalar(ESCALA_REGADERA).applyQuaternion(_q).add(R.position);
          this.dos[i]!.d.set(dx!, dy!, 0).normalize().applyQuaternion(_q);
        });
        this.agarra = t < 1.6;
        const echa = vuelca > 0.55;
        if (echa) {
          _x.set(x, this.piso(x, z), z);
          this.gotas.echa(dt, _w, _x, 300 * suave(0.5, 0.9, vuelca));
          this.parcela.regar(m.a, m.b, dt * 1.5);
        }
        if (!this.agua.si) this.de.sonido.agua(echa);
      },
      fin: () => {
        R.visible = false;
        this.agarra = false;
        if (!this.agua.si) this.de.sonido.agua(false);
        if (m.etapa === "semilla" || m.etapa === "sed") this.parcela.regar(m.a, m.b, 2);
      },
    });
  }
  private cosechar(m: Mata): void {
    if (m.etapa !== "madura" || !m.cultivo) return;
    const c = m.cultivo,
      f = FORMA[c],
      x = CAMPO.x0 + m.b,
      z = CAMPO.z0 + m.a,
      { hx, hz } = this.rumbo(x, z),
      alto = this.altura(m),
      y0 = this.pie(m),
      T = f.raiz ? 0.62 : 0.42;
    let hecho = false;
    this.hizo.cosecha = true;
    this.de.sonido.hojas();
    const cesta = this.nuevaCesta(c, x + hx * 0.1 + hz * 0.5, z + hz * 0.1 - hx * 0.5);
    this.empieza({
      dura: f.raiz ? 1.05 : 0.95,
      mata: m,
      x,
      z,
      paso: (t, dt) => {
        if (f.raiz) {
          const sube = suave(0, 0.22, t) * (1 - suave(0.22, 0.34, t)),
            hunde = suave(0.22, 0.34, t),
            saca = suave(0.42, 0.74, t);
          this.posarLampa(
            x + hx * 0.1,
            z + hz * 0.1,
            0.04 + 0.18 * sube - 0.13 * hunde * (1 - saca) + 0.05 * saca,
            mezcla(0.42, 0.26, sube) + 0.5 * saca,
          );
          this.quiereAgacha = 0.15 + 0.32 * hunde;
          if (t > 0.34 && t < 0.72) {
            this.campo.cavar(m.a, m.b, 0.19, (0.1 * dt) / 0.38, 0.07, Math.random() * 6);
            this.terrones.despierta(x, z, 0.3);
            if (Math.random() < 0.6)
              this.salta(x + (Math.random() - 0.5) * 0.16, z + (Math.random() - 0.5) * 0.16, 2, 1.1);
          }
        } else {
          const k = suave(0, 0.3, t) * (1 - suave(0.72, 0.95, t)),
            h = c === "pina" ? 0.2 : lim(alto * 0.62, 0.25, 1.15);
          this.quiereAgacha = lim(1 - h / 0.8, 0, 0.85) * (t < 0.7 ? 1 : 0);
          this.juntarManos(x + hx * 0.06, z + hz * 0.06, y0 + h + 0.12 * suave(0.4, 0.6, t), 0.07, k);
        }
        if (!hecho && t > T) {
          hecho = true;
          this.parcela.cosechar(m);
          this.de.sonido.tiron();
          if (f.raiz) this.de.sonido.tierra(1);
          this.brota(cesta, m, x, y0, z, alto);
          this.debeSol = true;
        }
      },
      fin: () => {
        this.manos[0].k = this.manos[1].k = 0;
        if (f.raiz) this.clavar();
      },
    });
  }
  private nuevaCesta(c: Cultivo, x: number, z: number): Cesta {
    const grupo = new Group(),
      malla = new Mesh(this.geo("canasta_vacia_1_1"), this.planta),
      p = this.suelo.holgura(x, z) > -0.2 ? { x, z } : { x: this.jugador.p.x, z: this.jugador.p.z };
    malla.receiveShadow = true;
    grupo.add(malla);
    grupo.position.set(p.x, this.piso(p.x, p.z) + 0.006, p.z);
    grupo.scale.setScalar(0.001);
    this.moviles.add(grupo);
    const q: Cesta = { c, grupo, frutos: [], t: 0, llena: -1 };
    this.cestas.push(q);
    return q;
  }
  /** Los frutos salen de la mata o de la tierra. */
  private brota(q: Cesta, m: Mata, x: number, y: number, z: number, alto: number): void {
    const { c } = q,
      f = FORMA[c];
    for (let i = 0; i < f.cuantos; i++) {
      const malla = new Mesh(this.geo(`${f.fruto}_${1 + (i % f.variantes)}_1`), this.planta),
        g = i * 2.4 + m.azar * 6,
        r = f.raiz ? 0.09 : c === "aji" ? 0.13 : 0.02,
        h = f.raiz ? -0.02 : c === "pina" ? 0.2 : alto * (0.42 + 0.3 * ((i * 0.37) % 1));
      malla.receiveShadow = true;
      malla.scale.setScalar(f.talla);
      malla.position.set(x + Math.cos(g) * r, y + h, z + Math.sin(g) * r);
      malla.quaternion.setFromAxisAngle(_v.set(Math.sin(g), 0.4, Math.cos(g)).normalize(), c === "pina" ? 0 : g);
      this.moviles.add(malla);
      q.frutos.push({
        malla,
        t: -0.075 * i,
        de: { p: malla.position.clone(), q: malla.quaternion.clone() },
        a: asiento(c, i),
        dentro: false,
      });
    }
  }
  private llenar(dt: number): void {
    for (const q of this.cestas) {
      q.t += dt;
      const e = Math.min(1, q.t / 0.3);
      q.grupo.scale.setScalar(Math.max(0.001, salida(e) * (1 + 0.1 * Math.sin(e * Math.PI))));
      if (!q.frutos.length) continue;
      q.grupo.updateMatrixWorld();
      let faltan = 0;
      for (const f of q.frutos) {
        if (f.dentro) continue;
        faltan++;
        f.t += dt;
        const k = lim(f.t / 0.62, 0, 1);
        _v.copy(f.a.p).applyMatrix4(q.grupo.matrixWorld);
        f.malla.position.lerpVectors(f.de.p, _v, mezcla(k, entraSale(k), 0.5));
        f.malla.position.y += Math.sin(Math.PI * k) * 0.42;
        f.malla.quaternion.slerpQuaternions(f.de.q, f.a.q, k);
        if (k >= 1) {
          f.dentro = true;
          q.grupo.add(f.malla);
          f.malla.position.copy(f.a.p);
          f.malla.quaternion.copy(f.a.q);
          this.de.sonido.cae();
        }
      }
      if (faltan) continue;
      q.llena = q.llena < 0 ? 0 : q.llena + dt;
      if (q.llena > 0.4) {
        this.moviles.remove(q.grupo);
        this.av.cosecho(q.c, { p: q.grupo.position.clone(), q: new Quaternion() });
        this.debeSol = true;
      }
    }
    if (this.cestas.some((q) => q.llena > 0.4)) this.cestas = this.cestas.filter((q) => q.llena <= 0.4);
  }
  /** Los pies dejan huella en la tierra suelta. */
  private pisa(f: number, x: number, z: number, g: number): void {
    const s = Math.sin(g),
      c = Math.cos(g),
      { sonido } = this.de;
    if (!enCampo(x, z)) {
      sonido.paso(f * 0.7);
      return;
    }
    const a = z - CAMPO.z0,
      b = x - CAMPO.x0;
    this.campo.picar(a - c * 0.09, b - s * 0.09, 0.075, 0.016);
    this.campo.picar(a + c * 0.05, b + s * 0.05, 0.065, 0.013);
    sonido.tierra(0.16 + 0.2 * f);
    if (++this.pasos % 2) this.salta(x, z, 1 + Math.round(f * 2), 0.3 + 0.35 * f, -s * 0.5, -c * 0.5);
  }

  // ───────── matas
  private altura(m: Mata): number {
    return m.cultivo ? medidas.plantas[m.cultivo]!.alto * FORMA[m.cultivo].escala * (m.vida * (1.7 - 0.7 * m.vida)) : 0;
  }
  private pie(m: Mata): number {
    return this.campo.altura(m.a, m.b) - 0.008;
  }
  private dibujarMatas(): void {
    const n = contar(),
      L = tierra(this.id).cultivos;
    for (const m of this.parcela.matas) {
      const c = m.cultivo;
      if (!c || m.etapa === "hoyo" || (m.etapa === "semilla" && m.vida === 0)) continue;
      const f = FORMA[c],
        s = m.etapa === "sale" ? m.t : 0;
      let e = f.escala * (0.92 + 0.18 * m.azar),
        y = this.pie(m);
      _q.setFromAxisAngle(
        ARRIBA,
        f.cara === undefined
          ? m.azar * 6.2832
          : f.cara + (((m.azar * 7) % 1) - 0.5) * 1.1 + (m.azar > 0.5 ? Math.PI : 0),
      );
      if (m.etapa === "sale") {
        if (f.raiz) y += 0.14 * salida(lim(s / 0.35, 0, 1));
        _q.premultiply(_q2.setFromAxisAngle(_v.set(0.35, 0, -0.94), (f.raiz ? 0.7 : 1.35) * suave(0, 0.62, s) ** 1.6));
        e *= 1 - suave(0.58, 0.98, s) * 0.999;
      }
      this.matas[c].pon(n[c]++, _m.compose(_w.set(CAMPO.x0 + m.b, y, CAMPO.z0 + m.a), _q, _v.set(e, e, e)), {
        vida: m.vida,
        sed: suave(0, 1, m.sed) * 0.8,
        azar: m.azar,
        corte: m.corte,
      });
    }
    for (const c of L) this.matas[c].cuantas = n[c];
  }
  /** Penumbra al pie de cada mata. Se rehace de vez en cuando, al crecer. */
  private sombrearMatas(): void {
    const V = this.parcela.matas.filter((m) => m.cultivo && m.vida > 0.05 && m.etapa !== "sale"),
      k = V.map((m) => `${m.id}:${Math.round(m.vida * 9)}`).join();
    if (k === this.copa) return;
    this.copa = k;
    this.campo.cubrir(
      V.map((m) => ({
        a: m.a,
        b: m.b,
        r: FORMA[m.cultivo!].copa * (0.5 + 0.9 * m.vida),
        f: 0.55 * suave(0, 0.7, m.vida),
      })),
    );
  }
  /** El agua avanza por los surcos desde la acequia, moja la tierra y deja contentas a las matas. */
  private correrAgua(dt: number): void {
    const w = this.agua,
      R = this.paraje!.riego,
      u = R.material.uniforms.uF!.value;
    if (!w.si) return;
    w.t += dt;
    const LLEGA = 4.6,
      SE_VA = 9.5,
      frente = mezcla(CAMPO.x1 + 0.1, CAMPO.x0 - 0.4, w.t / LLEGA),
      baja = suave(6, SE_VA, w.t);
    R.visible = true;
    R.position.y = mezcla(-0.045, -0.018, suave(0, 2.5, w.t)) - 0.055 * baja;
    u.z = frente;
    u.w = 1 - suave(7.5, SE_VA, w.t);
    if (w.t < 7.5)
      for (let k = 1; k < SURCOS; k++) {
        const b = lim(frente - CAMPO.x0 + Math.random() * 1.2, 0.3, FONDO - 0.3);
        this.campo.mojar(k * ENTRE, b, 0.34, 0.5 * Math.min(1, dt * 14));
      }
    if (w.t < LLEGA + 1.2)
      for (const m of this.parcela.matas)
        if ((m.etapa === "sed" || m.etapa === "semilla") && CAMPO.x0 + m.b > frente + 0.3)
          this.parcela.regar(m.a, m.b, dt * 2.4);
    if (w.t >= SE_VA) {
      w.si = false;
      R.visible = false;
      this.de.sonido.agua(false);
    }
  }

  // ───────── cada fotograma
  cuadro(dt: number, ejes: [number, number, number, boolean]): void {
    const { etapa, carro } = this.de,
      j = this.jugador,
      c = etapa.camara,
      P = this.parcela,
      paraje = this.paraje!;
    this.n++;
    if (gente.uGenteN.value) {
      this.enTienda = gente.uGenteN.value; // la gente se quedó en la tienda: aquí no da sombra
      gente.uGenteN.value = 0;
    }
    // ── el tiempo de las matas
    let crece = P.moviendo;
    for (const s of P.paso(dt)) {
      crece = true;
      if (s.que === "madura") this.de.sonido.campana();
      if (s.que === "fuera") this.cierra.push({ a: s.mata.a, b: s.mata.b, t: 0 });
    }
    this.correrAgua(dt);
    if (crece || this.n < 3) this.dibujarMatas();
    // ── lo que tiene entre manos
    const g = this.gesto;
    if (g) {
      g.t += dt;
      g.paso(Math.min(g.t, g.dura), dt);
      // baja la vista hasta sus manos
      const k = hacia(0.13, dt);
      j.mira = mezcla(j.mira, this.vista.activa ? -0.5 : -1.12, k);
      j.giro += difGiro(j.giro, Math.atan2(j.p.x - g.x, j.p.z - g.z)) * k;
      if (!this.vista.activa) j.cuerpo = j.giro;
      this.foco.set(g.x, this.piso(g.x, g.z) + 0.1, g.z);
      if (g.t >= g.dura) {
        this.gesto = null;
        this.quiereAgacha = 0;
        g.fin?.();
        if (!this.gesto) {
          j.sujeto = false;
          const f = this.luego;
          this.luego = null;
          if (f) f();
          else j.afinar(j.giro, this.vista.activa ? -0.36 : -0.78);
        }
      }
      crece = true;
    } else this.quiereAgacha = 0;
    this.agacha = mezcla(this.agacha, this.quiereAgacha, hacia(0.11, dt));
    for (const q of this.cierra) {
      q.t += dt;
      this.campo.tapar(q.a, q.b, 0.2, hacia(0.5, dt), 0);
    }
    this.cierra = this.cierra.filter((q) => q.t < 1.4);
    this.llenar(dt);
    this.terrones.paso(dt);
    this.granos.paso(dt);
    this.gotas.paso(dt);
    this.campo.paso(dt, 0.8);
    // ── quien visita
    j.paso(dt, ejes);
    this.h = mezcla(this.h, this.piso(j.p.x, j.p.z), hacia(0.12, dt));
    j.compas = this.persona?.grupo.visible ? this.persona.compas : null;
    j.camara(c);
    const s = Math.sin(j.cuerpo),
      o = Math.cos(j.cuerpo),
      k = this.agacha;
    c.position.y += this.h - 0.4 * k;
    c.position.x -= s * 0.17 * k;
    c.position.z -= o * 0.17 * k;
    this.propio.paso(c, j, j.p.x, j.p.z, dt, true, !this.lee);
    this.vista.paso(c, j, j.p.x, j.p.z, dt);
    const q = this.corre;
    q.x = mezcla(q.x, this.tapa.x / 2, hacia(0.15, dt));
    q.y = mezcla(q.y, this.tapa.y / 2, hacia(0.15, dt));
    if (q.x > 0.5 || q.y > 0.5) c.setViewOffset(etapa.ancho, etapa.alto, -q.x, q.y, etapa.ancho, etapa.alto);
    else if (c.view?.enabled) c.clearViewOffset();
    c.updateMatrixWorld();
    this.vestir(dt, c);
    if (carro.paso(dt, this.guia)) this.debeSol = true;
    // ── aros
    this.marcaT = Math.min(1, this.marcaT + dt / 0.8);
    this.marca.visible = this.marcaT < 1;
    this.marca.material.opacity = 0.7 * (1 - this.marcaT);
    this.marca.scale.setScalar(1 + 0.5 * this.marcaT);
    this.apuntar(dt);
    this.tierra.subirPorTurnos(etapa.perfil.ligera ? 22 : 38);
    // ── luz
    this.copaT += dt;
    if (this.copaT > 1.2) {
      this.copaT = 0;
      this.sombrearMatas();
    }
    if (crece) this.debeSol = true;
    this.solT += dt;
    if (this.debeSol && this.solT > 0.33) {
      this.solT = 0;
      this.debeSol = false;
      etapa.r.shadowMap.needsUpdate = true;
    }
    paraje.paso(c.position);
    this.sombrear();
    if (this.n % 12 === 0) this.contar();
    this.etiquetar(c);
    etapa.r.info.reset();
    etapa.r.render(this.escena, c);
  }
  private vestir(dt: number, c: PerspectiveCamera): void {
    const p = this.persona,
      j = this.jugador,
      v = this.vista;
    if (!p) return;
    const yo = v.t < 0.12,
      propia = yo ? this.propio.ve * (1 - suave(0, 0.1, v.t)) : 0,
      ve = v.visible || propia > 0.01,
      x = yo ? this.propio.x : j.p.x,
      z = yo ? this.propio.z : j.p.z,
      u = viva.uPersona.value;
    p.grupo.visible = ve;
    u.set(x, z, ve ? 1 : 0);
    if (!ve) return;
    p.opacidad = yo ? propia : v.opacidad;
    const usa = this.manos[0].k > 0;
    p.paso(dt, {
      x,
      z,
      giro: j.cuerpo,
      mira: j.giro,
      cabeceo: this.gesto ? -0.8 : j.mira,
      ojos: yo ? c : undefined,
      agacha: this.agacha,
      ...(this.agarra ? { manijas: this.dos, empuja: true } : {}),
      ...(usa ? { manos: this.manos, foco: this.foco } : {}),
    });
  }
  private sombrear(): void {
    const j = this.jugador,
      p = this.persona?.grupo.visible ? this.persona : null,
      s = Math.sin(j.cuerpo),
      o = Math.cos(j.cuerpo);
    p?.enSombra(true);
    this.sombra.dibujar(this.de.etapa.r, this.moviles, j.p.x - s * 0.3, 0.72, j.p.z - o * 0.3);
    p?.enSombra(false);
    viva.uCarro.value.set(CARRO.x, CARRO.z, Math.sin(CARRO.giro), Math.cos(CARRO.giro));
  }
  /** El aro sobre la tierra: dónde quedará lo que se siembre. */
  private apuntar(dt: number): void {
    const u = this.tierra.aro.value,
      m = this.mira,
      si = !!m && !!this.semilla && !this.gesto && enCampo(m.x, m.z);
    if (si) u.set(lomo(m.z - CAMPO.z0), lim(m.x - CAMPO.x0, 0.4, FONDO - 0.4), HOYO, u.w);
    u.w = mezcla(u.w, si ? 0.6 : 0, hacia(0.07, dt));
  }
  /** Avisa a la página solo cuando algo cambia. */
  private contar(): void {
    const { matas } = this.parcela,
      j = this.jugador,
      c = this.de.etapa.camara,
      fx = -Math.sin(j.giro),
      fz = -Math.cos(j.giro),
      ojo = c.position,
      m = this.gesto ? null : this.delante(),
      de = (x: Mata): string => (x.cultivo ? CULTIVOS[x.cultivo].nombre.toLowerCase() : ""),
      sitio = this.enfrente(),
      accion = this.gesto
        ? null
        : m
          ? m.etapa === "madura"
            ? `Cosechar ${de(m)}`
            : m.etapa === "hoyo"
              ? "Sembrar el hoyo"
              : `Regar ${de(m)}`
          : sitio && this.semilla && !j.andando
            ? `Sembrar ${CULTIVOS[this.semilla].nombre.toLowerCase()} aquí`
            : null,
      pide = matas
        .filter((x) => (x.etapa === "madura" || x.etapa === "sed" || x.etapa === "semilla") && x !== this.gesto?.mata)
        .map((x) => {
          const dx = CAMPO.x0 + x.b - ojo.x,
            dz = CAMPO.z0 + x.a - ojo.z,
            d = Math.hypot(dx, dz);
          return { x, d, f: (dx * fx + dz * fz) / Math.max(d, 0.1) };
        })
        .filter((q) => q.d < 6 && q.d > 0.5 && q.f > 0.45)
        .sort((p, q) => p.d - q.d)
        .slice(0, 6)
        .map(({ x }) => ({ id: x.id, etapa: x.etapa, cultivo: x.cultivo }))
        .sort((p, q) => p.id - q.id),
      cerca = MUESTRAS[this.id].find(
        (q) => Math.hypot(q.desde.x - j.p.x, q.desde.z - j.p.z) < 0.85 && Math.abs(difGiro(j.cuerpo, q.giro)) < 1.1,
      ),
      sed = matas.some((x) => x.etapa === "sed" || x.etapa === "semilla"),
      madura = matas.find((x) => x.etapa === "madura"),
      H = this.hizo,
      pista = this.agua.si
        ? "El agua corre por los surcos y llega a todas las matas."
        : madura && !H.cosecha
          ? `${CULTIVOS[madura.cultivo!].el} ya está a punto. Toca una mata con la canasta para cosecharla.`
          : !H.siembra
            ? "Elige una semilla y toca un lomo de tierra para sembrarla."
            : sed && !H.riego
              ? "Lo sembrado pide agua: toca la mata, o abre el agua para regar todo."
              : madura
                ? "Hay matas listas para cosechar."
                : sed
                  ? "Hay matas con sed."
                  : "Todo está creciendo. Siembra en los lomos libres.",
      E: EstadoChacra = {
        tierra: this.id,
        semilla: this.semilla,
        pista,
        accion,
        pide,
        pieza: cerca?.id ?? null,
        riega: this.agua.si,
        sed,
      },
      f = JSON.stringify(E);
    if (f === this.firma) return;
    this.firma = f;
    this.av.cambio(E);
  }
  private etiquetar(c: PerspectiveCamera): void {
    const { ancho, alto } = this.de.etapa;
    for (const [id, e] of this.etiquetas) {
      const m = this.parcela.matas.find((x) => x.id === id);
      if (!m) {
        e.style.visibility = "hidden";
        continue;
      }
      _v.set(CAMPO.x0 + m.b, this.pie(m) + this.altura(m) + 0.12, CAMPO.z0 + m.a);
      const d = _v.distanceTo(c.position);
      _v.project(c);
      const ve = _v.z < 1 && Math.abs(_v.x) < 0.96 && _v.y < 0.8 && _v.y > -0.62 && d > 0.6;
      e.style.visibility = ve ? "visible" : "hidden";
      if (!ve) continue;
      const k = lim(1.5 / d + 0.42, 0.62, 1);
      e.style.transform = `translate(-50%, -100%) translate(${((_v.x * 0.5 + 0.5) * ancho).toFixed(1)}px, ${((0.5 - _v.y * 0.5) * alto).toFixed(1)}px) scale(${k.toFixed(3)})`;
    }
  }
  /** Al empezar a leer o a mirar otra cosa. */
  leyendo(si: boolean): void {
    if (!si) this.lee = null;
  }
  destruir(): void {
    this.paraje?.destruir();
    this.sombra.destruir();
    this.tierra.destruir();
    for (const c of Object.values(this.matas)) c.destruir();
    this.terrones.destruir();
    this.granos.destruir();
    this.gotas.destruir();
    for (const m of this.materiales) m.dispose();
  }
}
const enCampo = (x: number, z: number): boolean => x >= CAMPO.x0 && x <= CAMPO.x1 && z >= CAMPO.z0 && z <= CAMPO.z1;
