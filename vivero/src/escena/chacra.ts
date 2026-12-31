import {
  Box3,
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
  Vector2,
  Vector3,
} from "three";
import { Aparcado } from "@motor/aparcado";
import { circ, type Punto, rect, Suelo } from "@motor/choques";
import { Cultivo as Matas } from "@motor/cultivo";
import type { Etapa } from "@motor/etapa";
import type { Pose } from "@motor/fisica";
import { Jugador } from "@motor/jugador";
import { type Tope, VistaLejos } from "@motor/lejos";
import { type Guia, Llevar } from "@motor/llevar";
import { materialPlanta, viva } from "@motor/materiales";
import type { Malla } from "@motor/paquete";
import { Gotas, type Terreno, terron, Terrones } from "@motor/particulas";
import type { Manija, Mano, Persona } from "@motor/persona";
import type { Propio } from "@motor/propio";
import { Rejilla } from "@motor/ruta";
import { entraSale, giro as difGiro, hacia, lim, mezcla, salida, suave } from "@motor/suave";
import { Campo, Tierra } from "@motor/tierra";
import { SombraViva } from "@motor/viva";
import { type IdPieza, type IdTierra, tierra } from "../datos/chacra";
import { ATRAS, CUERPO, medidas, PARQUEO, PERSONA, plano, RADIO, ZONAS } from "../datos/plano";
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
  enVentaAqui,
  MUESTRAS,
  obstaculosDe,
  Paraje,
  perfil,
  regable,
  sembrable,
  sembrador,
  SURCOS,
  TESELA,
  topesDe,
} from "./paraje";
import { MEDIA_ZONA } from "../datos/plano";
import type { SonidoVivero } from "./sonido";

/** Lo que la página necesita saber mientras se está en la chacra. */
export interface EstadoChacra {
  tierra: IdTierra;
  /** qué se siembra al tocar la tierra; null: solo caminar */ semilla: Cultivo | null;
  pista: string;
  /** lo que se puede hacer con lo que se tiene delante */ accion: string | null;
  /** las matas cercanas que piden algo */ pide: { id: number; etapa: EtapaMata; cultivo: Cultivo | null }[];
  /** pieza que cuenta algo, a un paso */ pieza: IdPieza | null;
  /** frente a las plantas que se venden en la zona */ venta: boolean;
  /** el agua está corriendo por los surcos */ riega: boolean;
  /** alguna mata tiene sed */ sed: boolean;
}
export interface AvisosChacra {
  cambio(e: EstadoChacra): void;
  cosecho(c: Cultivo, desde: Pose): boolean;
  falta(f: Falta): void;
  /** se quiso usar algo que todavía no se alcanza */ lejos(): void;
  /** ya está frente a una pieza */ pieza(p: IdPieza): void;
  /** quiere ver lo que se vende en esta zona */ venta(): void;
  /** lo cosechado se quedó en el suelo: la carretilla no está en la zona */ quedo(c: Cultivo): void;
  /** se quiso usar la carretilla y no está aquí */ sinCarro(): void;
}
export interface Prestado {
  etapa: Etapa;
  sonido: SonidoVivero;
  /** se mira con el ratón: solo se usa lo que se alcanza */ preso(): boolean;
  /** lo que se hace justo antes de dibujar, con la cámara ya en el vivero: la vida de la tienda sigue */ antes(c: PerspectiveCamera, dt: number): void;
  /** la persona, si ya llegó: es la misma dentro y fuera, y vive en las medidas del vivero */ persona(): Persona | null;
  propio: Propio;
  /** lo que se mueve en el vivero */ moviles: Scene;
  /** aparta las hojas al paso */ roce(x: number, z: number, dt: number): void;
  /** la carretilla sigue a quien la lleva, o a su sitio */ moverCarro(dt: number): void;
  /** se tomó o se dejó la carretilla */ ocupa(): void;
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
  /** se quedó en el suelo, esperando la carretilla */ suelo: boolean;
}
type Que = { que: "pieza"; m: Muestra } | { que: "venta"; x: number; z: number } | { que: "mata"; m: Mata } | { que: "canasta"; q: Cesta } | { que: "carro"; x: number; z: number } | { que: "tierra" | "piso"; x: number; z: number };

const HOYO = 0.115,
  HONDO = 0.1,
  /** cuánto se recuesta la lampa hacia la mano derecha */ LADEA = 0.36,
  INICIO = { x: -5.1, z: 0 },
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
 * La chacra: un terreno de siete por diez metros que se pisa, se cava, se siembra, se riega por surcos y se cosecha. Está dentro del vivero, detrás
 * de su puerta: se entra y se sale caminando, y la carretilla pasa solo si alguien la empuja. Lo que se cosecha sin ella espera en el suelo.
 */
export class Chacra {
  activa = false;
  quieto = false;
  readonly jugador: Jugador;
  readonly vista: VistaLejos;
  etiquetas = new Map<number, HTMLElement>();
  private readonly escena = new Scene();
  private readonly moviles = new Scene();
  private readonly campo: Campo;
  private readonly tierra: Tierra;
  private paraje: Paraje | null = null;
  private readonly parcelas = new Map<IdTierra, Parcela>();
  private parcela!: Parcela;
  private id: IdTierra = "costa";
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
  private get persona(): Persona | null {
    return this.de.persona();
  }
  private suelo: Suelo;
  /** la carretilla parada, en las medidas de la zona; puede estar fuera de ella */ readonly aparcado = new Aparcado(PARQUEO, { x: 900, z: 900, giro: 0 }, ATRAS);
  llevar!: Llevar;
  /** a dónde se quiso ir más allá de la puerta */ sigue: Punto | null = null;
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
  /** las mismas, en las medidas del vivero */ private readonly dosF: [Manija, Manija] = [manija(), manija()];
  private readonly manosF: [Mano, Mano] = [mano(), mano()];
  private readonly focoF = new Vector3();
  /** la cámara, en las medidas de la zona */ private readonly ojo = new Vector3();
  private mira: Punto | null = null;
  private apunta: Que | null = null;
  private lee: IdPieza | null = null;
  /** píxeles que tapa un panel a la izquierda y abajo: la imagen se corre la mitad */ tapa = { x: 0, y: 0 };
  private corre = { x: 0, y: 0 };
  private corrida = false;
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
    /* las hojas se aprietan contra los muros de la zona en vez de pasarlos */
    this.planta = materialPlanta({ ...hojas, muro: new Vector2(6.02, MEDIA_ZONA - 0.03) });
    this.campo = new Campo(ligera ? 156 : 268, ligera ? 108 : 188, LARGO, FONDO, () => 0, 0.1, 12);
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
    return enCampo(x, z) ? this.campo.altura(z - CAMPO.z0, x - CAMPO.x0) : loma(this.id, x, z);
  }

  // ───────── entrar y salir
  /** Deja lista una de las tres tierras. Lo sembrado en cada una se conserva. */
  /** El vivero que la contiene, y cómo pasar de sus medidas a las de él. */
  private casa: Scene | null = null;
  readonly base = new Matrix4();
  private inversa = new Matrix4();
  colocar(casa: Scene, x: number, z: number, giro: number): void {
    this.casa = casa;
    this.escena.position.set(x, 0, z);
    this.escena.rotation.y = giro;
    this.escena.updateMatrix();
    this.base.copy(this.escena.matrix);
    this.inversa.copy(this.base).invert();
    casa.add(this.escena);
    /* lo suelto de la zona da sombra junto con la persona y la carretilla */
    this.moviles.position.copy(this.escena.position);
    this.moviles.rotation.copy(this.escena.rotation);
    this.de.moviles.add(this.moviles);
  }
  /** Cuánto está girada dentro del vivero. */
  get giro(): number {
    return this.escena.rotation.y;
  }
  /** Quedó entera detrás de algo, o vuelve a asomar. */
  asomar(si: boolean): void {
    this.escena.visible = this.moviles.visible = si;
  }
  /** Lo que ocupa, en las medidas del vivero. */
  get caja(): Box3 {
    return new Box3(new Vector3(-6.6, -1.3, -5.7), new Vector3(6.4, 4.2, 5.7)).applyMatrix4(this.base);
  }
  /** Un punto del vivero, en las medidas de la zona. */
  desde(x: number, z: number): { x: number; z: number } {
    return new Vector3(x, 0, z).applyMatrix4(this.inversa);
  }
  /** Y al revés: un punto de la zona, en las del vivero. */
  fuera(x: number, z: number): Punto {
    const p = new Vector3(x, 0, z).applyMatrix4(this.base);
    return { x: p.x, z: p.z };
  }
  /** Lo que sigue la carretilla, en las medidas del vivero. */
  get guia(): Guia {
    const g = this.llevar.lo,
      p = this.fuera(g.p.x, g.p.z),
      q = this.fuera(g.p.x + g.v.x, g.p.z + g.v.z);
    return { p, v: { x: q.x - p.x, z: q.z - p.z }, cuerpo: g.cuerpo + this.giro, rapidez: g.rapidez, w: g.w };
  }
  /** ¿Está la carretilla de la puerta para adentro? */
  get conCarro(): boolean {
    if (this.llevar.si) return true;
    const { p, esta } = this.aparcado;
    return esta && p.x > -7.2 && p.x < 6.4 && Math.abs(p.z) < MEDIA_ZONA;
  }
  /** Dónde pisa la persona: detrás de la carretilla, si la lleva. */
  private parado(): [number, number] {
    const j = this.jugador;
    return [j.p.x + Math.sin(j.cuerpo) * this.vista.atras, j.p.z + Math.cos(j.cuerpo) * this.vista.atras];
  }
  /** Altura del suelo para quien camina o rueda: al nivel del vivero en la puerta, y de ahí a la de la tierra sin escalón. */
  alto(x: number, z: number): number {
    return x < -6.2 ? 0 : this.piso(x, z) * suave(-6.2, -5.2, x);
  }
  private readonly pisoFuera = (x: number, z: number): number => {
    const p = this.desde(x, z);
    return this.alto(p.x, p.z);
  };
  private readonly pisaFuera = (f: number, x: number, z: number, g: number): void => {
    const p = this.desde(x, z);
    this.pisa(f, p.x, p.z, g - this.giro);
  };
  private aqui(r: Ray): Ray {
    return r.clone().applyMatrix4(this.inversa);
  }
  /** `topes`: lo que tapa la cámara fuera de la zona, en las medidas de ella. */
  async montar(id: IdTierra, pano: Texture, topes: readonly Tope[] = []): Promise<void> {
    const { etapa, rec } = this.de;
    this.soltar();
    this.id = id;
    this.paraje?.destruir();
    this.paraje = new Paraje(id, etapa, this.escena, this.cosas.chacra, rec.tex, pano, this.planta, !!this.casa, rec.plantas);
    /* los árboles con todas sus hojas aunque aún se miren desde la tienda */ if (this.casa) this.paraje.paso(new Vector3(-4, 1.6, 0));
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
    // la tierra toma la forma de su región, con un montoncito al pie de cada mata
    const C = this.campo;
    C.rehacer(perfil(id));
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
    /* pasada la puerta queda un trecho que es también del vivero: ahí se cambia de uno a otro sin que nada salte */
    const limites = { ...LINDE, x0: -8.2, z0: -MEDIA_ZONA + 0.1, z1: MEDIA_ZONA - 0.1 },
      paso = ZONAS.find((q) => q.id === id)!.puerta.ancho / 2,
      fijos = [
        ...obstaculosDe(id),
        circ(CLAVADA.x, CLAVADA.z, 0.05),
        ...[-1, 1].map((l) => rect(-8.2, l * (paso + 3), 2.4, 6)),
      ],
      j = this.jugador;
    this.suelo = new Suelo(limites, [...fijos, ...this.aparcado.obs], CUERPO);
    /* la rueda no entra a la tierra trabajada: la carretilla espera en el camino */
    const con = new Suelo({ ...limites, x1: CAMPO.x0 }, fijos, RADIO);
    Object.assign(this.vista, new VistaLejos({ ...AIRE, x0: -10.6, x1: 5.7, z0: -MEDIA_ZONA + 0.15, z1: MEDIA_ZONA - 0.15 }, [...topesDe(id), ...topes]), { activa: this.vista.activa, t: this.vista.t });
    this.llevar = new Llevar(
      j,
      this.vista,
      { suelo: this.suelo, rejilla: new Rejilla(this.suelo) },
      { suelo: con, rejilla: new Rejilla(con) },
      this.aparcado,
      { persona: PERSONA, atras: ATRAS },
    );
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
            (b0 as number) + (this.id === "costa" ? 0.45 : 0) + q * (c === "yuca" || c === "pina" || c === "camote" ? 0.86 : 0.66) + (azar() - 0.5) * 0.12,
          vida = etapa === "madura" ? 1 : etapa === "sed" ? 0.5 : 0.55 + azar() * 0.25;
        if (b < FONDO - 0.4 && sembrable(this.id, a, b)) P.plantar(c, a, b, etapa as EtapaMata, vida);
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
      await r.compileAsync(this.casa ?? this.escena, etapa.camara);
    } catch {
      /* se compilará al dibujar */
    }
    r.shadowMap.needsUpdate = true;
    etapa.ensayar(this.casa ?? this.escena);
    this.sombrear();
    this.de.carro.sucia = true;
    L.forEach((m, i) => (m.visible = antes[i]!));
  }
  /** Cruza la puerta caminando: sigue el mismo paso, la misma mirada y lo que trae en las manos. */
  entrar(j: Jugador, llevar: Llevar, vista: VistaLejos): void {
    this.activa = true;
    this.jugador.seguirA(j, (x, z) => this.desde(x, z), -this.giro);
    this.llevar.pasar(llevar.si);
    this.vista.tomar(vista);
    this.h = this.agacha = this.quiereAgacha = 0;
    this.sigue = null;
    this.firma = "";
    this.contar();
  }
  /** Ya cruzó hacia fuera. Lo que quedó en el suelo se queda, y la carretilla también, si no la llevaba. */
  salir(): void {
    if (!this.activa) return;
    this.soltar();
    this.activa = false;
    this.de.sonido.agua(false);
    if (this.persona) this.persona.piso = null;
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
      if (q.suelo) continue;
      for (const f of q.frutos) this.guardarFruto(q, f);
      if (!q.frutos.length) this.moviles.remove(q.grupo);
      else if (!this.conCarro || !this.cargar(q)) this.posar(q);
    }
    this.cestas = this.cestas.filter((q) => q.suelo);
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
    this.quehacer()?.hacer();
  }
  /** Lo que hará la E: es lo mismo que se lee en el botón. */
  private quehacer(): { texto: string; hacer: () => void } | null {
    if (this.gesto || this.llevar.cambiando) return null;
    const de = (c: Cultivo | null): string => (c ? CULTIVOS[c].nombre.toLowerCase() : ""),
      q = this.canastaCerca();
    if (q) return { texto: `Cargar la canasta de ${de(q.c)}`, hacer: () => void this.cargar(q) };
    const m = this.delante();
    if (m)
      return {
        texto: m.etapa === "madura" ? `Cosechar ${de(m.cultivo)}` : m.etapa === "hoyo" ? "Sembrar el hoyo" : `Regar ${de(m.cultivo)}`,
        hacer: () => this.atender(m),
      };
    if (this.carroCerca()) return { texto: "Tomar la carretilla", hacer: () => this.tomarCarro() };
    const s = this.enfrente(),
      c = this.semilla;
    return s && c && !this.jugador.andando ? { texto: `Sembrar ${de(c)} aquí`, hacer: () => this.sembrarEn(s.x, s.z) } : null;
  }
  /** Algo a un paso de quien visita, y hacia donde mira. */
  private aUnPaso(p: Punto, lejos: number): number {
    const [x, z] = this.parado(),
      g = this.jugador.giro,
      d = Math.hypot(p.x - x, p.z - z);
    return d < lejos && (d < 0.35 || (-(p.x - x) * Math.sin(g) - (p.z - z) * Math.cos(g)) / d > 0.55) ? d : Infinity;
  }
  /** La canasta que espera a un paso, si hay dónde cargarla. */
  private canastaCerca(): Cesta | null {
    if (!this.conCarro) return null;
    let mejor: Cesta | null = null,
      n = 1.7;
    for (const q of this.cestas) {
      const d = q.suelo ? this.aUnPaso(q.grupo.position, 1.7) : Infinity;
      if (d < n) {
        n = d;
        mejor = q;
      }
    }
    return mejor;
  }
  private carroCerca(): boolean {
    return this.llevar.guardado && this.aparcado.esta && this.aUnPaso(this.aparcado.p, 1.9) < 1.9;
  }

  /** Camina hasta la puerta; al cruzarla, el vivero sigue el paso. */
  irse(): void {
    this.trasGesto(() => {
      this.lee = null;
      this.yendo = false;
      this.jugador.ir({ x: -6.9, z: 0 });
    });
  }

  // ───────── la carretilla
  tomarCarro(): void {
    const { llevar, aparcado: a, jugador: j } = this;
    if (llevar.si || llevar.cambiando) return;
    /* al otro lado de la puerta hay que ir a buscarla */
    if (a.p.x < -8 || !this.conCarro) {
      this.av.sinCarro();
      return;
    }
    this.trasGesto(() => {
      this.lee = null;
      this.yendo = false;
      this.marcar(a.asidero.x, a.asidero.z);
      j.ir(a.asidero, { giro: a.giro }, () => {
        if (llevar.tomar()) this.de.ocupa();
      });
    });
  }
  dejarCarro(): void {
    if (this.llevar.dejar({ giro: this.de.carro.giro - this.giro })) this.de.ocupa();
  }
  /** La canasta pasa a la carretilla. Devuelve si cupo en el pedido. */
  private cargar(q: Cesta): boolean {
    const g = q.grupo,
      si = this.av.cosecho(q.c, { p: g.position.clone().applyMatrix4(this.base), q: this.escena.quaternion.clone() });
    if (!si) return false;
    this.moviles.remove(g);
    this.cestas = this.cestas.filter((x) => x !== q);
    this.debeSol = true;
    this.firma = "";
    return true;
  }
  /** Se queda donde se cosechó, con su sombra, hasta que se venga por ella. */
  private posar(q: Cesta): void {
    q.suelo = true;
    q.grupo.scale.setScalar(1);
    q.grupo.traverse((o) => (o.castShadow = true));
    this.debeSol = true;
    this.firma = "";
  }
  private guardarFruto(q: Cesta, f: Cesta["frutos"][number]): void {
    if (f.dentro) return;
    f.dentro = true;
    q.grupo.add(f.malla);
    f.malla.position.copy(f.a.p);
    f.malla.quaternion.copy(f.a.q);
  }
  /** Se mueve por su cuenta: suelta la idea de ir a algún sitio. */
  seMovio(): void {
    this.sigue = null;
    this.yendo = false;
    this.luego = null;
    this.lee = null;
  }
  /** La pieza que se tiene delante, si hay una a un paso. */
  private piezaCerca(): Muestra | undefined {
    const j = this.jugador;
    return MUESTRAS[this.id].find((q) => Math.hypot(q.desde.x - j.p.x, q.desde.z - j.p.z) < 0.85 && Math.abs(difGiro(j.cuerpo, q.giro)) < 1.1);
  }
  /** Ante las plantas en venta, mirando hacia ellas. */
  private ventaCerca(): boolean {
    const { p, cuerpo } = this.jugador;
    return !!this.casa && p.x < -4.9 && Math.abs(p.z) > 1.7 && Math.sin(cuerpo) > 0.45 && !this.piezaCerca();
  }
  verPieza(id: IdPieza): void {
    const m = MUESTRAS[this.id].find((x) => x.id === id);
    if (!m) return;
    this.conManos(() => {
      this.yendo = false;
      this.jugador.ir(m.desde, { giro: m.giro, mira: m.mira }, () => {
        this.lee = id;
        this.av.pieza(id);
      });
    });
  }
  private trasGesto(f: () => void): void {
    if (this.gesto || this.llevar.cambiando) this.luego = f;
    else f();
  }
  /** Para trabajar la tierra hacen falta las dos manos: primero deja la carretilla ahí mismo. */
  private conManos(f: () => void): void {
    if (this.llevar.si && !this.llevar.cambiando) this.dejarCarro();
    this.trasGesto(f);
  }
  /** Se para donde alcanza ese punto, por el lado del que viene, y ahí hace lo suyo. */
  private ponerse(x: number, z: number, lejos: number, hacer: () => void): void {
    this.conManos(() => {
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
      else if (Math.abs(q.a - l) < 0.06 && sembrable(this.id, q.a, q.b)) return q;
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
    if (this.casa)
      for (const q of enVentaAqui(this.id)) {
        _v.set(q.x, 0.02, q.z);
        _w.set(q.x, 0.6, q.z);
        const d = Math.sqrt(r.distanceSqToSegment(_v, _w, _x)),
          t = _x.distanceTo(r.origin);
        if (d < 0.17 && t < menos) {
          menos = t;
          mejor = { que: "venta", x: q.x, z: q.z };
        }
      }
    const redondo = (x: number, y: number, z: number, ancho: number, q: Que): void => {
      const t = _v.set(x, y, z).distanceTo(r.origin);
      if (r.distanceToPoint(_v) > ancho || t >= menos) return;
      menos = t;
      mejor = q;
    };
    for (const q of this.cestas) if (q.suelo) redondo(q.grupo.position.x, q.grupo.position.y + 0.12, q.grupo.position.z, 0.27, { que: "canasta", q });
    if (this.llevar.guardado && this.conCarro) {
      const { x, z } = this.aparcado.p;
      redondo(x, this.alto(x, z) + 0.45, z, 0.5, { que: "carro", x, z });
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
      for (let i = 0; i < 7; i++) {
        t = (y - r.origin.y) / r.direction.y;
        x = r.origin.x + r.direction.x * t;
        z = r.origin.z + r.direction.z * t;
        y = mezcla(y, this.piso(x, z), 0.8);
      }
      if (t < menos && t < 40) mejor = { que: enCampo(x, z) ? "tierra" : "piso", x, z };
    }
    return mejor;
  }
  /** Con el dedo o el cursor, tocar lleva hasta ahí; mirando con el ratón hay que estar al alcance. */
  private alcanza(q: Que): boolean {
    if (!this.de.preso()) return true;
    const { x, z } = this.jugador.p;
    if (q.que === "pieza") {
      const { p, desde } = q.m;
      return Math.hypot(p.x - x, p.z - z) < Math.max(2.4, Math.hypot(p.x - desde.x, p.z - desde.z) + 0.5);
    }
    if (q.que === "venta" || q.que === "carro") return Math.hypot(q.x - x, q.z - z) < 3;
    if (q.que === "canasta") return Math.hypot(q.q.grupo.position.x - x, q.q.grupo.position.z - z) < 2.4;
    return q.que === "mata" ? Math.hypot(CAMPO.x0 + q.m.b - x, CAMPO.z0 + q.m.a - z) < 2.2 : Math.hypot(q.x - x, q.z - z) < 2.2;
  }
  tocar(rayo: Ray): void {
    const q = this.bajo(this.aqui(rayo));
    if (!q) return;
    const suelo = q.que === "tierra" || q.que === "piso";
    if (!this.alcanza(q)) {
      if (!suelo || this.semilla) this.av.lejos();
      return;
    }
    /* con las teclas se camina: un clic al suelo solo siembra */
    if (suelo && this.de.preso() && !(q.que === "tierra" && this.semilla && this.siembraEn(q.x, q.z))) return;
    this.de.sonido.clic();
    if (q.que === "pieza") this.verPieza(q.m.id);
    else if (q.que === "venta") this.av.venta();
    else if (q.que === "carro") this.tomarCarro();
    else if (q.que === "canasta") {
      if (this.conCarro) this.cargar(q.q);
      else this.av.sinCarro();
    } else if (q.que === "mata") {
      if (q.m.etapa === "crece" && this.semilla) this.sembrarEn(CAMPO.x0 + q.m.b, CAMPO.z0 + q.m.a);
      else this.atender(q.m);
    } else if (q.que === "tierra" && this.semilla && this.siembraEn(q.x, q.z)) this.sembrarEn(q.x, q.z);
    else this.caminar(q.x, q.z);
  }
  private caminar(x: number, z: number): void {
    const { rejilla: R, suelo: S } = this.jugador,
      /* más allá de la puerta: sale por ella y sigue andando hasta ahí */ sale = x < -6.9,
      p = sale ? { x: -6.9, z: 0 } : { x: lim(x, LINDE.x0 + 0.33, S.lim.x1 - S.radio), z: lim(z, S.lim.z0 + S.radio, S.lim.z1 - S.radio) },
      d = S.holgura(p.x, p.z) >= 0.004 ? p : R.punto(R.cercana(p.x, p.z));
    this.marcar(sale ? x : d.x, sale ? z : d.z);
    this.trasGesto(() => {
      this.lee = null;
      this.yendo = false;
      this.jugador.ir(d);
      this.sigue = sale ? { x, z } : null;
    });
  }
  private marcar(x: number, z: number): void {
    this.marca.position.set(x, this.piso(x, z) + 0.03, z);
    this.marcaT = 0;
  }
  /** El ratón pasa por encima: devuelve qué cursor toca. */
  pasar(r: Ray | null): string {
    const b = r ? this.bajo(this.aqui(r)) : null;
    this.apunta = b && this.alcanza(b) ? b : null;
    const q = this.apunta;
    this.mira = q && (q.que === "tierra" || q.que === "piso") ? { x: q.x, z: q.z } : null;
    return q?.que === "pieza" || q?.que === "venta" || q?.que === "canasta" || q?.que === "carro" || (q?.que === "mata" && q.m.etapa !== "crece") ? "pointer" : "";
  }
  tecla(c: string, repite: boolean): boolean {
    if (c === "KeyE" || c === "Enter" || c === "Space") {
      /* lo mismo que ofrece el botón: primero la pieza que se tiene delante */
      const p = this.piezaCerca();
      if (!repite) p ? this.verPieza(p.id) : this.ventaCerca() ? this.av.venta() : this.actuar();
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
    return enCampo(x, z) && x < CAMPO.x1 - 0.3 && x > CAMPO.x0 + 0.3 && this.siembraEn(x, z) ? { x, z } : null;
  }
  /** ¿Ese punto cae en un lomo que se puede sembrar? */
  private siembraEn(x: number, z: number): boolean {
    return sembrable(this.id, lomo(z - CAMPO.z0), x - CAMPO.x0);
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
    const q: Cesta = { c, grupo, frutos: [], t: 0, llena: -1, suelo: false };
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
    for (const q of [...this.cestas]) {
      if (q.suelo) continue;
      q.t += dt;
      const e = Math.min(1, q.t / 0.3);
      q.grupo.scale.setScalar(Math.max(0.001, salida(e) * (1 + 0.1 * Math.sin(e * Math.PI))));
      if (!q.frutos.length) continue;
      q.grupo.updateMatrix(); // todo esto cuelga de lo mismo: van en las medidas de la zona
      let faltan = 0;
      for (const f of q.frutos) {
        if (f.dentro) continue;
        faltan++;
        f.t += dt;
        const k = lim(f.t / 0.62, 0, 1);
        _v.copy(f.a.p).applyMatrix4(q.grupo.matrix);
        f.malla.position.lerpVectors(f.de.p, _v, mezcla(k, entraSale(k), 0.5));
        f.malla.position.y += Math.sin(Math.PI * k) * 0.42;
        f.malla.quaternion.slerpQuaternions(f.de.q, f.a.q, k);
        if (k >= 1) {
          this.guardarFruto(q, f);
          this.de.sonido.cae();
        }
      }
      if (faltan) continue;
      q.llena = q.llena < 0 ? 0 : q.llena + dt;
      if (q.llena <= 0.4) continue;
      const con = this.conCarro;
      if (con && this.cargar(q)) continue;
      this.posar(q);
      if (!con) this.av.quedo(q.c);
    }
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
        if (regable(this.id, k * ENTRE, b)) this.campo.mojar(k * ENTRE, b, 0.34, 0.5 * Math.min(1, dt * 14));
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
    const { etapa, carro, propio } = this.de,
      j = this.jugador,
      c = etapa.camara,
      P = this.parcela,
      paraje = this.paraje!;
    this.n++;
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
    j.bajar(dt);
    if (!this.llevar.paso(dt)) {
      if (this.luego && !this.gesto) {
        const f = this.luego;
        this.luego = null;
        f();
      }
      if (!this.llevar.cambiando) j.paso(dt, ejes);
    }
    const [px, pz] = this.parado();
    this.h = mezcla(this.h, this.alto(px, pz), hacia(0.12, dt));
    j.compas = this.persona?.grupo.visible ? this.persona.compas : null;
    j.camara(c);
    const s = Math.sin(j.cuerpo),
      o = Math.cos(j.cuerpo),
      k = this.agacha;
    c.position.y += this.h - 0.4 * k * (1 - j.baja);
    c.position.x -= s * 0.17 * k;
    c.position.z -= o * 0.17 * k;
    propio.paso(c, j, px, pz, dt, this.llevar.guardado || !j.andando, !this.lee);
    this.vista.paso(c, j, px, pz, dt);
    this.ojo.copy(c.position);
    /* hasta aquí, en las medidas de la zona; la persona, la carretilla y la cámara son del vivero */
    c.position.applyMatrix4(this.base);
    c.quaternion.premultiply(this.escena.quaternion);
    this.centrar(dt);
    c.updateMatrixWorld();
    carro.lejos = this.vista.t;
    this.de.moverCarro(dt);
    this.vestir(dt, c);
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
    paraje.paso(this.ojo);
    this.sombrear();
    if (this.n % 12 === 0) this.contar();
    this.etiquetar(c);
    etapa.r.info.reset();
    this.de.antes(c, dt);
    etapa.pintar(this.casa ?? this.escena, c);
  }
  /** Corre la imagen mientras un panel tapa parte de ella, y la devuelve a su sitio al salir. */
  centrar(dt: number): void {
    const q = this.corre,
      { ancho: W, alto: H, camara: c } = this.de.etapa,
      { x, y } = this.activa ? this.tapa : { x: 0, y: 0 };
    q.x = mezcla(q.x, x / 2, hacia(0.15, dt));
    q.y = mezcla(q.y, y / 2, hacia(0.15, dt));
    const si = q.x > 0.5 || q.y > 0.5;
    if (si) c.setViewOffset(W, H, -q.x, q.y, W, H);
    else if (this.corrida) c.clearViewOffset();
    this.corrida = si;
  }
  private susurro = 0;
  /** Entre maíz o yuca se pasa, pero cuesta: los tallos empujan de vuelta y suenan. */
  private rozarMatas(dt: number): void {
    const j = this.jugador;
    this.susurro -= dt;
    if (j.sujeto || j.andando || j.rapidez < 0.3) return;
    for (const m of this.parcela.matas) {
      if (!m.cultivo || m.etapa === "sale" || this.altura(m) < 0.45) continue;
      const dx = j.p.x - CAMPO.x0 - m.b,
        dz = j.p.z - CAMPO.z0 - m.a,
        d = Math.hypot(dx, dz);
      if (d > 0.42 || d < 1e-3) continue;
      const e = ((0.42 - d) * 4.5) / d;
      this.suelo.mover(j.p, { x: dx * e, z: dz * e }, dt);
      if (this.susurro <= 0) {
        this.susurro = 0.55;
        this.de.sonido.hojas();
      }
    }
  }
  private vestir(dt: number, c: PerspectiveCamera): void {
    const p = this.persona,
      j = this.jugador,
      v = this.vista,
      { propio, carro } = this.de,
      [px, pz] = this.parado(),
      aqui = this.fuera(px, pz);
    this.de.roce(aqui.x, aqui.z, dt);
    this.rozarMatas(dt);
    if (!p) return;
    p.piso = this.pisoFuera;
    p.alPisar = this.pisaFuera;
    const yo = v.t < 0.12,
      propia = yo ? propio.ve * (1 - suave(0, 0.1, v.t)) : 0,
      ve = v.visible || propia > 0.01,
      { x, z } = yo ? this.fuera(propio.x, propio.z) : aqui,
      u = viva.uPersona.value;
    p.grupo.visible = ve;
    u.set(x, z, ve ? 1 : 0);
    if (!ve) return;
    p.opacidad = yo ? propia : v.opacidad;
    const usa = this.manos[0].k > 0,
      { empuja } = this.llevar,
      llevo = <T extends Manija | Mano>(de: T, a: T): void => {
        a.p.copy(de.p).applyMatrix4(this.base);
        a.d.copy(de.d).transformDirection(this.base);
        if ("u" in de && "u" in a) {
          a.u.copy(de.u).transformDirection(this.base);
          a.k = de.k;
        }
      };
    for (const i of [0, 1] as const) {
      llevo(this.dos[i], this.dosF[i]);
      llevo(this.manos[i], this.manosF[i]);
    }
    p.paso(dt, {
      x,
      z,
      giro: j.cuerpo + this.giro,
      mira: j.giro + this.giro,
      cabeceo: this.gesto ? -0.8 : j.mira,
      ojos: yo ? c : undefined,
      agacha: this.agacha,
      cuclillas: j.baja * (1 - this.agacha),
      ...(empuja ? { manijas: carro.asas(), empuja: j.rapidez > 0.06 || Math.abs(j.w) > 0.12 || carro.levantada > 0.3 } : {}),
      ...(this.agarra ? { manijas: this.dosF, empuja: true } : {}),
      ...(usa ? { manos: this.manosF, foco: this.focoF.copy(this.foco).applyMatrix4(this.base) } : {}),
    });
  }
  private sombrear(): void {
    const j = this.jugador,
      p = this.persona?.grupo.visible ? this.persona : null,
      a = mezcla(-0.3, 0.28, this.llevar.e),
      foco = this.fuera(j.p.x + Math.sin(j.cuerpo) * a, j.p.z + Math.cos(j.cuerpo) * a);
    p?.enSombra(true);
    this.sombra.dibujar(this.de.etapa.r, this.de.moviles, foco.x, 0.72, foco.z);
    p?.enSombra(false);
  }
  /** El aro sobre la tierra: dónde quedará lo que se siembre. */
  private apuntar(dt: number): void {
    const u = this.tierra.aro.value,
      m = this.mira,
      si = !!m && !!this.semilla && !this.gesto && enCampo(m.x, m.z) && this.siembraEn(m.x, m.z);
    if (si) u.set(lomo(m.z - CAMPO.z0), lim(m.x - CAMPO.x0, 0.4, FONDO - 0.4), HOYO, u.w);
    u.w = mezcla(u.w, si ? 0.6 : 0, hacia(0.07, dt));
  }
  /** Avisa a la página solo cuando algo cambia. */
  private contar(): void {
    const { matas } = this.parcela,
      j = this.jugador,
      fx = -Math.sin(j.giro),
      fz = -Math.cos(j.giro),
      { ojo } = this,
      accion = this.quehacer()?.texto ?? null,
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
      cerca = this.piezaCerca(),
      sed = matas.some((x) => x.etapa === "sed" || x.etapa === "semilla"),
      madura = matas.find((x) => x.etapa === "madura"),
      H = this.hizo,
      con = this.conCarro,
      espera = this.cestas.find((q) => q.suelo),
      pista = this.agua.si
        ? "El agua corre por los surcos y llega a todas las matas."
        : espera
          ? con
            ? `La canasta de ${CULTIVOS[espera.c].nombre.toLowerCase()} espera en el suelo: acércate y cárgala.`
            : "Lo que cosechaste espera en el suelo. Trae la carretilla para llevarlo."
        : madura && !con
          ? "Hay matas listas. Sin la carretilla, lo que coseches se queda en el suelo."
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
        venta: this.ventaCerca(),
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
      const d = _v.applyMatrix4(this.base).distanceTo(c.position);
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
