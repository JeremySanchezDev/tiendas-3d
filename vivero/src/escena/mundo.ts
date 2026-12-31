import {
  type BufferGeometry,
  HalfFloatType,
  type Material,
  type PerspectiveCamera,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  type Object3D,
  Quaternion,
  type Ray,
  RingGeometry,
  Scene,
  type Texture,
  Vector3,
  WebGLRenderTarget,
} from "three";
import PESOS from "virtual:pesos";
import { Aparcado } from "@motor/aparcado";
import { Bucle } from "@motor/bucle";
import { Descarga } from "@motor/descarga";
import { Llevar } from "@motor/llevar";
import { codigosDe, placaBajo, placaEnVisor } from "@motor/etiquetas";
import { Mostrador } from "@motor/mostrador";
import { asomarse, type Parada, pose } from "@motor/encuadre";
import { Clientela } from "@motor/clientela";
import { Gente } from "@motor/gente";
import type { Compra } from "@motor/ventas/compra";
import { apartar, descubierto, previsto } from "@motor/recuadro";
import { TexturasCerca } from "@motor/cerca";
import type { Nivel } from "@motor/calidad";
import { type Punto, Suelo } from "@motor/choques";
import type { Linea } from "@motor/dinero";
import { Entrada, type Palanca, type Raton } from "@motor/entrada";
import { Etapa, TONOS } from "@motor/etapa";
import { Bandeja, type CajaFija, cargarFisica, Cosecha, type Pose, Sueltos } from "@motor/fisica";
import { ANTE_EL_PECHO, crearCelular, enMano, sostener } from "@motor/celular";
import { BAJA_OJOS, Jugador } from "@motor/jugador";
import { VistaLejos } from "@motor/lejos";
import { type Mano, Persona, type Postura } from "@motor/persona";
import { Propio } from "@motor/propio";
import { matriz } from "@motor/lote";
import { materialPlanta, mecer, reloj, roceQuieto, rozar, viva } from "@motor/materiales";
import { abrirPaquete, type Malla } from "@motor/paquete";
import { largo, Rejilla } from "@motor/ruta";
import { Selector } from "@motor/seleccion";
import { entraSale, giro, hacia, lim, mezcla, muelle, suave } from "@motor/suave";
import { type Aro, contorno, type Hueco, Vitrina } from "@motor/vitrina";
import type { Visitante } from "@motor/vecinos";
import { SombraViva } from "@motor/viva";
import type { IdPieza, IdTierra } from "../datos/chacra";
import type { Mal, Prueba } from "../datos/conocer";
import type { IdNota } from "../datos/notas";
import type { IdPersona } from "../datos/personas";
import { sencilla } from "../datos/productos";
import {
  anteMesa,
  CANAL,
  ATRAS,
  CUERPO,
  JUNTO,
  limites,
  medidas,
  type Mesa,
  MIRADOR,
  NIDO,
  obstaculos,
  PARQUEO,
  PERSONA,
  plano,
  RADIO,
  esMuestra,
  type Tomable,
  type Unidad,
  ZONAS,
  MEDIA_ZONA,
  UMBRAL,
} from "../datos/plano";
import { type Cultivo, CULTIVOS, type Falta, type Herramienta } from "../huerto/parcela";
import { Carretilla, forma } from "./carretilla";
import type { Chacra, Cosas, EstadoChacra } from "./chacra";
import { type EstadoHuerto, Huerto } from "./huerto";
import { Invernadero } from "./invernadero";
import { alcances, local } from "./local";
import { acerca, Cuidado, partesDe, prender, type Sitio, viveAqui } from "./salud";
import { LLEGA } from "./reja";
import { apuntar, type Apuntado, type Bajo, rayoDe } from "./punteria";
import { SonidoVivero } from "./sonido";
import { aire, mudar, paredes, topes } from "./topes";

/** Lo que el mundo cuenta a la interfaz. */
export interface Avisos {
  avance(parte: number): void;
  /** la persona tocó una planta: hay que abrir su ficha */ eligio(producto: string): void;
  /** tocó fuera, se fue caminando o pulsó Escape: hay que cerrar la ficha */ pideCerrar(): void;
  /** ya la tiene enfrente y puede girarla; null al dejarla */ enMano(producto: string | null): void;
  enCaja(si: boolean): void;
  /** tiene o no la carretilla en las manos */ lleva(si: boolean): void;
  /** se agachó o se levantó */ agachado(si: boolean): void;
  /** el celular ve un código, lo ve de muy lejos o no ve ninguno */ visor(que: Visto): void;
  /** el celular leyó el código de un producto */ leyo(producto: string): void;
  /** pulsó con el celular en la mano: agregar lo que leyó */ agrega(): void;
  /** tocó el mostrador */ tocoCaja(): void;
  /** tocó algo que ya lleva: con el ratón en la mira se devuelve; con el dedo se abre la carretilla */ tocoLlevada(producto: string, directo: boolean): void;
  /** vendiendo: tocó un producto que falta pasar */ pasa(producto: string): void;
  /** vendiendo: tocó al cliente */ repite(): void;
  /** la persona se movió por su cuenta */ seMovio(): void;
  /** quiere ver lo que se vende en la zona donde está */ venta(id: IdTierra): void;
  /** cambió cómo mira el ratón */ raton(q: Raton, desde?: [number, number]): void;
  /** pulsó E: usar lo que se ofrece en pantalla; false si no había nada */ hacer(): boolean;
  /** una tecla de la barra o de lo que está abierto; false si no es ninguna */ atajo(codigo: string, repetida: boolean): boolean;
  palanca(p: Palanca | null): void;
  /** se quiso usar algo que todavía no se alcanza */ lejos(): void;
  /** lo que se señala: un producto, `persona:quien`, `nota:cual`, `caja` o `carro` */ senala(que: string | null): void;
  /** ya no cabía en la bandeja */ apartada(producto: string): void;
  perdido(): void;
  /** entró a una zona, o (null) volvió a la tienda */ porton(zona: IdTierra | null): void;
  /** lo cosechado se quedó en el suelo de la zona */ quedo(c: Cultivo): void;
  /** la carretilla no está de este lado; null: quedó en el vivero */ sinCarro(donde: IdTierra | null): void;
  /** está ante una entrada cerrada, o (null) se apartó */ cerrada(zona: IdTierra | null): void;
  /** está a un paso del bancal */ cercaHuerto(si: boolean): void;
  /** tocó el bancal */ tocoHuerto(): void;
  /** qué hay sembrado y qué toca hacer; null al salir */ huerto(e: EstadoHuerto | null): void;
  /** llenó una canasta; false si ya no cabe en el pedido */ cosecho(c: Cultivo): boolean;
  falta(f: Falta): void;
  /** tocó una pieza que cuenta algo */ tocoNota(n: IdNota): void;
  /** ya está frente a ella */ nota(n: IdNota): void;
  /** la pieza que tiene a un paso */ cerca(n: IdNota | null): void;
  /** tocó a alguien */ tocoPersona(q: IdPersona): void;
  /** ya está frente a esa persona */ charla(q: IdPersona): void;
  /** tiene a alguien a un paso */ junto(q: IdPersona | null): void;
  /** la viverista lo vio llegar */ saluda(q: IdPersona): void;
  /** un cliente elige qué llevarse, entre lo que alcanza y a qué distancia de la caja está; null: hoy solo mira */ quiere(
    q: IdPersona,
    L: readonly { id: string; lejos: number }[],
  ): string | null;
  cuenta(q: IdPersona, producto: string): Compra;
  /** algo que se dicen entre ellos, a la vista de quien visita */ comenta(q: IdPersona, texto: string): void;
  /** un cliente pagó; `visto`: quien visita lo tenía delante */ compro(
    q: IdPersona,
    producto: string,
    visto: boolean,
  ): void;
  /** lo que pasa en la chacra; null al volver */ chacra(e: EstadoChacra | null): void;
  /** en la chacra: ya está frente a una pieza */ pieza(p: IdPieza): void;
  /** desde dónde se está mirando; `espera` mientras se trae a la persona */ vista(
    lejos: boolean,
    espera: boolean,
  ): void;
}
/** Lo que se está leyendo, y cuánto deja libre su recuadro. */
export type Lectura = ({ nota: IdNota; persona?: undefined } | { nota?: undefined; persona: IdPersona }) & {
  hueco(): Hueco;
};
export interface Opciones {
  nivel: Nivel;
  quieto: boolean;
  sonido: boolean;
  /** empezar en tercera persona */ lejos: boolean;
  /** un clic deja preso el ratón y se mira con solo moverlo */ raton: boolean;
  recursos: string;
  carro: readonly Linea[];
}
export interface Estadisticas {
  fps: number;
  /** es el navegador quien no deja pasar de ahí */ tope: boolean;
  ms: number;
  cpu: number;
  llamadas: number;
  triangulos: number;
  ancho: number;
  alto: number;
  perfil: string;
}
/** Lo que ve la cámara del celular: nada, un código muy lejos, o uno que ya puede leer. */
export type Visto = "nada" | "lejos" | "ve";
/** Planta elegida: primero se camina hasta ella y después se toma de la mesa. */
interface Ficha {
  unidad: Tomable;
  fase: "yendo" | "viendo" | "saliendo";
}

const ALTO = 1.66,
  ALCANCE = 2.75,
  /** desde dónde lee un código el celular, y desde dónde ya lo distingue */ LEE_CODIGO = 2.6,
  VE_CODIGO = 5,
  MIRA_MESA = -0.33,
  /** a qué distancia se conversa */ CHARLA = 1.12;
/** Detrás del mostrador se mira a los lados, no a la espalda. */
const VENTA = { giro: 1, abajo: -0.95, arriba: 0.25 },
  /** el tablero libre: entre la madera y la pantalla de la caja */ TABLERO = {
    x0: plano.caja.x - 0.44,
    x1: plano.caja.x + 0.36,
    y: plano.caja.alto,
    cliente: plano.caja.z - 0.2,
    pasado: plano.caja.z + 0.13,
  };
const CENTRO_HUERTO = new Vector3(15, 0.45, 0.28);
const ARRIBA = new Vector3(0, 1, 0),
  UNO = new Vector3(1, 1, 1);
/** Lo que levanta una planta del sitio donde apoya. */
const altoDe = (u: Tomable): number => (esMuestra(u) ? medidas.plantas[u.planta]!.alto * u.escala : medidas.plantas[u.producto]!.alto);
/** Cómo se presenta al abrir lo que tiene un lado bueno. */
const DE_FRENTE: Record<string, number> = { sustrato: 0, regadera: -0.7 };
/** Lo que hace falta para ver un producto con todo su detalle: se baja al ir hacia él y se libera al dejarlo. */
interface Cerca {
  producto: string;
  color: Promise<Blob>;
  relieve: Promise<Blob>;
  libres: (() => void)[];
}
const siguiente = (): Promise<unknown> => new Promise((r) => requestAnimationFrame(r));
const _v = new Vector3(),
  _ojos = new Vector3(),
  _cel = new Vector3(),
  _m = new Matrix4(),
  _pose: Pose = { p: new Vector3(), q: new Quaternion() },
  _s = { x: 0, y: 0, frente: 0 };

/** El vivero en marcha: une lo que hace la persona (caminar, tocar, elegir) con lo que se ve. */
export class Mundo {
  readonly etapa: Etapa;
  readonly jugador: Jugador;
  readonly bucle: Bucle;
  readonly sonido = new SonidoVivero();
  /** etiqueta HTML que sigue a la planta señalada */ etiqueta: HTMLElement | null = null;
  /** globo de quien habla */ globo: HTMLElement | null = null;
  private readonly suelo = new Suelo(limites, obstaculos(), RADIO);
  private readonly rejilla = new Rejilla(this.suelo);
  /** el carro donde se quedó */ private readonly aparcado = new Aparcado(PARQUEO, NIDO, ATRAS);
  private readonly solo = new Suelo(limites, [...obstaculos(), ...this.aparcado.obs], CUERPO);
  /** el carro, que se toma solo cuando se quiere */ private readonly llevar: Llevar;
  /** el carro está quieto, y falta sumar su sombra a la de la sala */ private fijo = false;
  private asienta = false;
  private readonly selector = new Selector();
  private readonly moviles = new Scene();
  private inv!: Invernadero;
  private entrada!: Entrada;
  private vitrina!: Vitrina;
  private sombraViva!: SombraViva;
  private carro!: Carretilla;
  private sueltos: Sueltos | null = null;
  private huerto!: Huerto;
  private sombraHuerto!: SombraViva;
  private cercaHuerto = false;
  private junto: IdNota | null = null;
  /** macetas del piso en movimiento */ private readonly rodando: Mesh[] = [];
  private ruedan = false;
  private sobreTierra = false;
  private yendoHuerto = false;
  private readonly topes = [...topes(), ...paredes()];
  private readonly vista = new VistaLejos(aire, this.topes, PERSONA);
  private persona: Persona | null = null;
  private readonly propio = new Propio();
  private trae: Promise<Persona | null> | null = null;
  private archivos: Promise<[Map<string, Malla>, Texture, Texture, Map<string, Malla>, Texture, Texture]> | null = null;
  private sombraLejos: SombraViva | null = null;
  private vivo = true;
  private chacra: Chacra | null = null;
  private cosas: Promise<Cosas> | null = null;
  /** lo que dejan los clientes, mientras quien visita atiende la caja */ private mostrador: Mostrador | null = null;
  /** dónde estaba antes de pasar detrás del mostrador; null si no está ahí */ private venia:
    (Punto & { giro: number; mira: number; lejos: boolean }) | null = null;
  private tapaCaja = { x: 0, y: 0 };
  private readonly corre = { x: 0, y: 0 };
  private ficha: Ficha | null = null;
  private despues: (() => void) | null = null;
  private readonly vacias = new Set<number>();
  private hueco: Hueco = { x: 0, y: 0, ancho: innerWidth, alto: innerHeight };
  private readonly detalle = new Map<string, Promise<Map<string, Malla>>>();
  private readonly texturas: TexturasCerca;
  private cerca: Cerca | null = null;
  private readonly cuidado = new Cuidado();
  private sitios: Record<string, Sitio> = {};
  /** los puntos sobre la planta: un botón por parte */ puntos: HTMLElement | null = null;
  private listos = false;
  private aros: readonly Aro[] = [];
  private ensayo: Material | null = null;
  private puntero: { x: number; y: number } | null = null;
  private firma = "";
  private senalada: Tomable | null = null;
  private senaladoDicho: string | null = null;
  private aro!: Mesh<RingGeometry, MeshBasicMaterial>;
  private aroMeta = 0;
  private marca!: Mesh<RingGeometry, MeshBasicMaterial>;
  private marcaT = 1;
  private asomaT = 9;
  private asomaK = 0;
  private n = 0;
  private enCaja = false;
  private enPausa = false;
  private gente: Gente | null = null;
  private clientela: Clientela | null = null;
  private readonly visita: Visitante = {
    p: { x: 0, z: 0 },
    v: { x: 0, z: 0 },
    ojos: new Vector3(),
    vo: { x: 0, z: 0 },
    mira: { x: 1, z: 0 },
    meta: null,
  };
  private readonly ojosAntes = new Vector3();
  /** dónde se ve parado a quien visita */ private readonly pies = { x: 0, z: 0 };
  /** el celular: por su cámara se mira la tienda, o solo va en la mano */ private celu: "camara" | "mano" | null = null;
  private readonly cel = crearCelular();
  private readonly celK = { p: 0, v: 0 };
  private readonly manosCel: [Mano, Mano] = [0, 1].map(() => ({ p: new Vector3(), d: new Vector3(), u: new Vector3(), k: 0 })) as [Mano, Mano];
  /** el hueco de su pantalla, por donde se ve la tienda, y dónde queda, de -1 a 1 */ visor: HTMLElement | null = null;
  private ventana = { x: 0, y: 0, w: 0, h: 0 };
  private readonly lente = { id: null as string | null, t: 0, ido: 0, dicho: false, que: "nada" as Visto };
  private hablante: IdPersona | null = null;
  private vecino: IdPersona | null = null;
  /** revisiones seguidas en que alguien espera y nadie le habla */ private callados = 0;
  /** hacia dónde se camina para hablar con alguien */ private cita: { q: IdPersona; p: Punto; giro: number } | null =
    null;

  constructor(
    private readonly lienzo: HTMLCanvasElement,
    private readonly op: Opciones,
    private readonly av: Avisos,
  ) {
    this.etapa = new Etapa(lienzo, op.nivel, op.recursos);
    this.texturas = new TexturasCerca(this.etapa.r, this.etapa.perfil.aniso);
    this.jugador = new Jugador(this.suelo, this.rejilla, {
      x: plano.inicio.x,
      z: plano.inicio.z,
      giro: -Math.PI / 2 - plano.inicio.giro,
      alto: ALTO,
      atras: ATRAS,
      inclina: -0.27,
      quieto: op.quieto,
      paso: (f) => {
        if (!this.persona?.grupo.visible) this.sonido.paso(f); // si no, suenan los pies que se ven
      },
    });
    this.llevar = new Llevar(
      this.jugador,
      this.vista,
      { suelo: this.solo, rejilla: new Rejilla(this.solo) },
      { suelo: this.suelo, rejilla: this.rejilla },
      this.aparcado,
      { persona: PERSONA, atras: ATRAS },
    );
    this.bucle = new Bucle(
      (dt, t) => this.cuadro(dt, t),
      (ms, desde) => this.etapa.regulador.cuadro(ms, desde),
    );
    lienzo.addEventListener("webglcontextlost", () => {
      this.bucle.parar(); // aunque la gráfica vuelva, esta sala ya no se dibuja: la página se abre de nuevo
      av.perdido();
    });
    this.etapa.alCambiar.add(this.encuadre);
    this.etapa.redibuja = () => {
      if (this.enPausa || this.bucle.andando) this.cuadro(0, reloj.uT.value);
    };
    this.encuadre();
  }
  /** En vertical se abre el ángulo para que quepan las mesas de los lados. */
  private lee: Lectura | null = null;
  private encuadre = (): void => {
    const c = this.etapa.camara,
      k = lim((c.aspect - 0.5) / 0.75, 0, 1),
      J = this.jugador,
      igual = J.mira === J.op.inclina;
    c.fov = mezcla(this.venia ? 86 : 76, 62, k);
    c.updateProjectionMatrix();
    J.op.inclina = mezcla(-0.19, -0.27, k);
    if (igual) J.mira = J.op.inclina;
    this.firma = "";
    if (this.venia) this.trasCaja();
    this.acomodar();
  };

  // ───────── carga
  async cargar(): Promise<void> {
    const e = this.etapa,
      r = e.r,
      conPersona = !e.perfil.ligera || this.op.lejos,
      baja = new Descarga(PESOS, (p) => this.av.avance(p * 0.85)),
      /* las zonas y los árboles del valle ya tienen que estar cuando se abre la puerta; de ahí salen también algunas plantas en maceta */
      todo = Invernadero.cargar(e, this.op.recursos, baja, this.bajarCosas(baja).then(([z]) => z, () => null));
    if (conPersona) this.bajarPersona(baja).catch(() => undefined);
    cargarFisica().catch(() => undefined);
    this.inv = await todo;
    if (!this.vivo) return;
    r.toneMapping = TONOS.vivo!;
    for (const u of this.inv.unidades)
      this.selector.pon(u.id, this.geo(u.producto, u.variante, 2), matriz(u.x, u.y, u.z, u.giro));
    for (const u of this.inv.muestras)
      this.selector.pon(u.id, this.geo(u.planta, u.variante, 2), matriz(u.x, u.y, u.z, u.giro, u.escala));
    this.jugador.camara(e.camara);
    e.camara.updateMatrixWorld();
    this.inv.sombrear();
    // luz de relleno y reflejos: una vista de la propia sala, tomada una vez
    const lineal = new WebGLRenderTarget(4, 4, { type: HalfFloatType });
    await this.compilar(e.escena, lineal);
    const entorno = e.capturarEntorno(new Vector3(0, 1.7, 0));
    lineal.dispose();
    e.escena.environment = entorno;
    if (!this.vivo) return;
    this.av.avance(0.92);
    const sol = new Vector3(...plano.sol),
      { tex, carretilla } = this.inv.rec;
    this.sombraViva = new SombraViva(sol);
    this.vitrina = new Vitrina(e, sol, entorno);
    this.vitrina.quieto = this.cuidado.quieto = this.op.quieto;
    roceQuieto(this.op.quieto);
    this.carro = new Carretilla(
      carretilla,
      { chapa: [tex.chapa_albedo!, tex.chapa_nra!], madera: [tex.madera_albedo!, tex.madera_nra!] },
      this.inv.materialPlanta,
      (p, v) => this.geo(p, v, 1),
      this.jugador.giro,
    );
    this.carro.quieto = this.op.quieto;
    this.carro.alCaer = (f) => this.sonido.maceta(f);
    this.moviles.add(this.carro.grupo, this.cel);
    e.escena.add(this.moviles);
    this.sombraHuerto = new SombraViva(sol, 2.15, e.perfil.ligera ? 1024 : 1408);
    /* sin bancal en la sala: se arma aparte y no se dibuja */
    this.huerto = new Huerto(
      new Scene(),
      new Scene(),
      this.inv.rec,
      this.inv.materialPlanta,
      Math.PI * medidas.escalaLuz,
      this.sonido,
      {
        cambio: (h) => this.av.huerto(h),
        falta: (f) => this.av.falta(f),
        cosecho: (c, desde) => this.cosechado(c, desde),
      },
      e.perfil.ligera,
    );
    this.huerto.quieto = this.op.quieto;
    const anillo = new RingGeometry(0.15, 0.185, 40).rotateX(-Math.PI / 2),
      blanco = (): MeshBasicMaterial =>
        new MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, depthWrite: false });
    this.aro = new Mesh(anillo, blanco());
    this.marca = new Mesh(anillo, blanco());
    for (const m of [this.aro, this.marca]) {
      m.renderOrder = 8;
      m.visible = false;
      m.position.y = 0.012;
      e.escena.add(m);
    }
    this.gente = new Gente(e, local(this.inv.unidades, this.aparcado.obs), sol);
    this.aparcado.siguen(this.gente.vecinos.rejilla);
    this.aparcado.alMover = () => this.gente?.vecinos.repensar();
    this.gente.vecinos.quieto = this.op.quieto;
    this.gente.vecinos.alSaludar = (v) => this.av.saluda(v.id);
    // desde cada sitio se leen los códigos de enfrente
    for (const s of this.gente.vecinos.local.sitios)
      s.codigos = codigosDe(this.inv.codigos)
        .filter(({ c, n }) => {
          const dx = c.x - s.p.x,
            dz = c.z - s.p.z,
            d = Math.hypot(dx, dz);
          return d < 1.7 && dx * n.x + dz * n.z < 0 && (-Math.sin(s.giro) * dx - Math.cos(s.giro) * dz) / d > 0.6;
        })
        .map((q) => q.c);
    this.gente.vecinos.alEscanear = ({ id, blanco: { x, z } }) =>
      setTimeout(() => {
        const { x: a, z: b } = this.jugador.p;
        if (this.vivo && !this.enPausa && Math.hypot(x - a, z - b) < 5 && this.gente?.vecinos.de(id)?.gesto === "escanea") this.sonido.lector();
      }, 1500);
    this.clientela = this.crearClientela(this.gente);
    await this.armarZonas().catch(() => undefined);
    if (!this.vivo) return;
    this.inv.sombrear();
    for (const l of this.op.carro) this.cuadrar(l.id, l.n);
    await this.calentar();
    if (!this.vivo) return;
    this.escuchar();
    if (this.op.sonido) this.sonidoTrasGesto();
    if (conPersona) await this.traerPersona();
    if (this.op.lejos) await this.verLejos(true, true);
    await Promise.race([this.prepararFisica(), new Promise((s) => setTimeout(s, 2500))]);
    // los primeros fotogramas, todavía detrás de la pantalla de carga
    for (let i = 0; i < 3; i++) {
      if (!this.vivo) return;
      this.cuadro(0, 0);
      await siguiente();
    }
  }
  /** Con todo listo, se retira la portada y echa a andar. */
  empezar(): void {
    if (this.etapa.perdido) return; // el equipo soltó la gráfica mientras cargaba: ya se avisó
    this.av.avance(1);
    this.bucle.empezar();
    const { nombre, tactil } = this.etapa.perfil,
      llegan = this.gente?.traer(
        nombre === "baja" || tactil
          ? ["asesora", "cajero"]
          : ["asesora", "cajero", "clienta", "senor", "cliente", "senora", ...(nombre === "alta" ? (["senorita", "joven"] as const) : [])],
        this.op.recursos,
      );
    /* si algo no bajó durante la carga, se intenta otra vez */
    setTimeout(() => this.vivo && void this.armarZonas().catch(() => {}), 1200);
    this.etapa.aligerar();
    void llegan?.then(() => this.etapa.aligerar());
    void this.inv.muros.vestir(this.etapa).then(() => this.etapa.aligerar());
    // en un equipo modesto el cuerpo propio llega después, sin alargar la espera
    if (!this.persona && this.etapa.perfil.nombre !== "baja")
      setTimeout(() => this.vivo && void this.traerPersona(), 2500);
  }
  /** Compila sombreadores sin congelar la página (si el navegador lo permite). */
  private async compilar(s: Scene, destino: WebGLRenderTarget | null): Promise<void> {
    const r = this.etapa.r;
    r.setRenderTarget(destino);
    try {
      const p = r.compileAsync(s, this.etapa.camara, this.etapa.escena);
      r.setRenderTarget(null);
      await p;
    } catch {
      r.setRenderTarget(null);
    }
  }
  /** Deja listo lo que se usará después, para que la primera planta no dé un tirón. */
  private async calentar(): Promise<void> {
    const m = this.paraVitrina(this.geo("romero", 1, 2)),
      M = this.inv.materialPlanta,
      sana = this.paraVitrina(
        m.geometry,
        (this.ensayo = materialPlanta({ map: M.map!, nra: M.normalMap!, salud: this.cuidado.salud })),
      );
    this.cuidado.conSombra(sana);
    this.cuidado.ensayar(sana, true);
    const g = this.gente!.muestra(),
      gx = this.jugador.p.x + 2;
    g.p.colocar(gx, 0, 0);
    g.p.paso(0, { x: gx, z: 0, giro: 0, mira: 0, cabeceo: 0 });
    this.vitrina.escena.add(m, sana);
    this.etapa.escena.add(g.casa);
    await this.compilar(this.etapa.escena, null);
    const p = this.etapa.r.compileAsync(this.vitrina.escena, this.etapa.camara);
    try {
      await p;
    } catch {
      /* se compilará al usarla */
    }
    const A = [this.aro, this.marca];
    await siguiente();
    this.gente!.ensayar(this.etapa.r, g);
    for (const a of A) a.visible = true;
    await siguiente();
    this.etapa.ensayar(this.etapa.escena);
    for (const a of A) a.visible = false;
    g.casa.removeFromParent();
    await siguiente();
    this.sombraViva.dibujar(this.etapa.r, this.moviles, this.jugador.p.x, 0.55, this.jugador.p.z);
    await siguiente();
    this.vitrina.escena.remove(m, sana);
    this.vitrina.ensayar(m);
    await siguiente();
    this.vitrina.ensayar(sana);
    this.cuidado.ensayar(sana, false);
    this.huerto.enSombra(true, true);
    this.sombraHuerto.dibujar(this.etapa.r, this.moviles, CENTRO_HUERTO.x, CENTRO_HUERTO.y, CENTRO_HUERTO.z);
    this.huerto.enSombra(false);
    this.carro.sucia = true;
  }
  /** Los archivos de la persona. En computadora vienen con lo demás; en celular, solo al pedir la vista. */
  private bajarPersona(baja?: Descarga): NonNullable<typeof this.archivos> {
    const e = this.etapa,
      t = (n: string, color: boolean): Promise<Texture> => e.textura(n, { color }, baja?.de(e.archivo(n)));
    return (this.archivos ??= Promise.all([
      abrirPaquete(`${this.op.recursos}persona.bin`, baja?.de("persona.bin")),
      t("persona_albedo", true),
      t("persona_nra", false),
      abrirPaquete(`${this.op.recursos}manos.bin`, baja?.de("manos.bin")),
      t("manos_albedo", true),
      t("manos_nra", false),
    ]).catch((x: unknown) => {
      this.archivos = null;
      throw x;
    }));
  }
  private traerPersona(): Promise<Persona | null> {
    return (this.trae ??= (async () => {
      const e = this.etapa,
        r = e.r;
      try {
        const [m, map, nra, manos, piel, poros] = await this.bajarPersona();
        if (!this.vivo) return null;
        const p = new Persona(m.get("persona")!, map, nra),
          j = this.jugador;
        p.ponerManos(manos.get("manos")!, piel, poros);
        p.alPisar = (f) => this.sonido.paso(f);
        for (const x of [map, nra, piel, poros]) {
          await siguiente();
          r.initTexture(x);
        }
        p.colocar(j.p.x, j.p.z, j.cuerpo);
        for (const mat of p.materiales) {
          p.malla.material = mat;
          try {
            await r.compileAsync(p.grupo, e.camara, e.escena);
          } catch {
            /* se compilará al usarla */
          }
        }
        if (!this.vivo) {
          p.destruir();
          return null;
        }
        this.sombraLejos = new SombraViva(new Vector3(...plano.sol), 1.5, e.perfil.ligera ? 768 : 1152);
        this.moviles.add(p.grupo);
        for (const mat of p.materiales) {
          p.malla.material = mat;
          await siguiente();
          e.ensayar(e.escena);
        }
        await siguiente();
        p.enSombra(true);
        this.sombraLejos.dibujar(r, this.moviles, j.p.x, 0.72, j.p.z);
        p.enSombra(false);
        p.grupo.visible = false;
        this.carro.sucia = true;
        this.persona = p;
        e.aligerar();
        return p;
      } catch (x) {
        console.warn("Sin tercera persona:", x);
        this.trae = null;
        return null;
      }
    })());
  }
  /** Cambia entre mirar con los ojos de la persona y seguirla desde atrás. */
  async verLejos(si: boolean, deGolpe = false): Promise<void> {
    if (si && !this.persona) {
      this.av.vista(false, true);
      await this.traerPersona();
      if (!this.vivo) return;
    }
    const v = si && !!this.persona;
    for (const q of this.zonas.values()) q.verLejos(v);
    if (v && !this.vista.visible && !this.enChacra) this.persona!.colocar(...this.parado(), this.jugador.cuerpo);
    this.vista.activa = this.jugador.lejos = v;
    if (deGolpe && v) this.vista.t = 1;
    this.firma = "";
    this.av.vista(v, false);
  }
  /** Con menos movimiento se llega de un salto y nada se mece. */
  calmar(si: boolean): void {
    this.op.quieto = this.jugador.quieto = si;
    roceQuieto(si);
    if (this.chacra) this.chacra.quieto = this.chacra.jugador.quieto = si;
    if (this.vitrina) this.vitrina.quieto = si;
    this.cuidado.quieto = si;
    if (this.carro) this.carro.quieto = si;
    if (this.huerto) this.huerto.quieto = si;
    if (this.gente) this.gente.vecinos.quieto = si;
    if (this.mostrador) this.mostrador.quieto = si;
  }
  /** Dónde pisa la persona: detrás del carro. */
  private parado(): [number, number] {
    const j = this.jugador;
    return [j.p.x + Math.sin(j.cuerpo) * this.vista.atras, j.p.z + Math.cos(j.cuerpo) * this.vista.atras];
  }
  private sonidoTrasGesto(): void {
    const f = (): void => {
      window.removeEventListener("pointerdown", f);
      window.removeEventListener("keydown", f);
      if (this.vivo && this.op.sonido) this.sonido.encender(true);
    };
    window.addEventListener("pointerdown", f);
    window.addEventListener("keydown", f);
  }
  private async prepararFisica(): Promise<void> {
    try {
      const R = await cargarFisica();
      if (!this.vivo) return;
      const S = plano.sala,
        B = plano.andenes.bancal,
        cx = (S.x0 + S.x1) / 2,
        L = S.x1 - S.x0 + 3;
      this.carro.conectar(new Bandeja(R, this.carro.m));
      this.huerto.conectar(new Cosecha(R, { x0: B.x0, x1: B.x1, z0: -B.z, z1: B.z, y: B.y }));
      const muro = (x: number, z: number, ancho: number, fondo: number): CajaFija => ({
        x,
        y: 1,
        z,
        ancho,
        alto: 4,
        fondo,
      });
      const fijas = [
        { x: cx, y: -0.5, z: 0, ancho: L, alto: 1, fondo: 20 },
        muro(S.x0 - 0.5, 0, 1.1, 20),
        muro(S.x1 + 0.5, 0, 1.1, 20),
        muro(cx, S.z0 - 0.5, L, 1.1),
        muro(cx, S.z1 + 0.5, L, 1.1),
        ...this.suelo.obs.map((o) =>
          o.t === "r" ? muro(o.x, o.z, o.mx * 2, o.mz * 2) : muro(o.x, o.z, o.r * 1.8, o.r * 1.8),
        ),
      ];
      const s = new Sueltos(R, fijas, (this.llevar.si ? RADIO : CUERPO) - 0.02, this.jugador.p.x, this.jugador.p.z);
      plano.sueltas.forEach((q, i) =>
        s.sembrar(i, forma("maceta_vivero"), new Vector3(q.x, q.y, q.z), new Quaternion()),
      );
      s.asentar();
      this.inv.sueltas.forEach((pieza, i) => {
        if (s.leer(i, _pose)) this.inv.lote.pon(pieza, _m.compose(_pose.p, _pose.q, UNO));
      });
      this.inv.sombrear();
      for (const q of plano.sueltas) {
        const m = new Mesh(this.geo("maceta_vivero", q.var, 1), this.inv.materialPlanta);
        m.receiveShadow = true;
        m.visible = false;
        this.moviles.add(m);
        this.rodando.push(m);
      }
      this.sueltos = s;
    } catch (e) {
      console.warn("Sin física: las plantas se colocan sin rebotar.", e);
    }
  }
  private geo(producto: string, variante: number, lod: 1 | 2): BufferGeometry {
    const P = this.inv.rec.plantas;
    return (P.get(`${producto}_${variante}_${lod}`) ?? P.get(`${producto}_1_${lod}`))!.geo;
  }
  private tiene(producto: string): boolean {
    return this.inv.rec.plantas.has(`${producto}_1_1`);
  }
  private paraVitrina(g: BufferGeometry, material: Material = this.inv.materialPlanta): Mesh {
    const m = new Mesh(g, material);
    m.castShadow = m.receiveShadow = true;
    m.frustumCulled = false;
    return m;
  }
  /** Modelo de cerca: se baja al elegir la planta y se guardan los últimos seis. */
  private deCerca(producto: string): Promise<Map<string, Malla>> {
    const ya = this.detalle.get(producto);
    if (ya) return ya;
    const p = abrirPaquete(`${this.op.recursos}detalle/${producto}.bin`);
    this.detalle.set(producto, p);
    p.catch(() => this.detalle.delete(producto));
    for (const [k, v] of this.detalle) {
      if (this.detalle.size <= 6) break;
      if (k === producto || k === this.ficha?.unidad.producto) continue;
      this.detalle.delete(k);
      v.then(
        (m) => {
          for (const x of m.values()) x.geo.dispose();
        },
        () => undefined,
      );
    }
    return p;
  }

  private preparar(producto: string): Cerca | null {
    /* estas solo tienen la copia de la tienda */
    if (sencilla(producto)) {
      this.soltarCerca();
      return null;
    }
    this.deCerca(producto).catch(() => undefined);
    if (this.cerca?.producto === producto) return this.cerca;
    this.soltarCerca();
    const d = `${this.op.recursos}cerca/${this.etapa.perfil.ligera ? "m/" : ""}${producto}`,
      c: Cerca = {
        producto,
        color: TexturasCerca.bajar(`${d}_albedo.avif`),
        relieve: TexturasCerca.bajar(`${d}_nra.avif`),
        libres: [],
      };
    c.color.catch(() => undefined);
    c.relieve.catch(() => undefined);
    this.cerca = c;
    return c;
  }
  private soltarCerca(): void {
    this.cerca?.libres.forEach((f) => f());
    this.cerca = null;
  }
  /** Cuando la planta ya está quieta delante, cambia la copia sencilla por la de todo detalle. Si algo no llega, se sigue viendo la sencilla. */
  private async detallar(u: Tomable): Promise<void> {
    const c = this.preparar(u.producto);
    if (!c) return;
    const vale = (): boolean => this.vivo && this.cerca === c && this.ficha?.unidad === u && this.ficha.fase === "viendo";
    try {
      const [d, a, b] = await Promise.all([this.deCerca(u.producto), c.color, c.relieve]),
        m = d.get(`${u.producto}_${u.variante}`);
      if (!m) return;
      while (vale() && !this.vitrina.tapa) await siguiente();
      if (!vale()) return;
      const poner = async (f: Blob, color: boolean): Promise<Texture | null> => {
        const x = await this.texturas.juntar(f, color, vale);
        if (!x) return null;
        c.libres.push(x.liberar);
        return x.t;
      };
      const map = await poner(a, true),
        nra = map && (await poner(b, false));
      if (!map || !nra) return;
      const vive = viveAqui(u.producto),
        mat = materialPlanta(vive ? { map, nra, salud: this.cuidado.salud } : { map, nra }),
        o = this.paraVitrina(m.geo, mat);
      c.libres.push(() => mat.dispose());
      if (vive) {
        this.cuidado.conSombra(o);
        this.cuidado.colgar(o);
        prender(this.sitios, m.geo);
      }
      this.vitrina.cambiar(o);
      this.listos = vive;
    } catch (e) {
      console.warn("Sin detalle de cerca:", e);
    }
  }

  // ───────── lo que hace la persona
  private escuchar(): void {
    const j = this.jugador,
      e = this.etapa,
      h = this.huerto,
      rayo = (x: number, y: number): Ray => rayoDe(e.camara, x, y, e.ancho, e.alto);
    this.entrada = new Entrada(this.lienzo, {
      tocar: (x, y, tactil) => {
        if (this.enChacra) this.chacra!.tocar(rayo(x, y));
        else if (this.venia) this.cobrarle(rayo(x, y), tactil);
        else if (h.activo) h.soltar(rayo(x, y));
        else this.tocar(x, y, tactil);
      },
      agarrar: (x, y) => {
        if (h.activo) {
          this.sobreTierra = h.pulsar(rayo(x, y));
          return;
        }
        this.lienzo.style.cursor = "grabbing";
      },
      soltar: (vx, vy) => {
        if (h.activo) {
          h.soltar(null);
          return;
        }
        this.lienzo.style.cursor = "";
        this.firma = "";
        if (this.enChacra) this.chacra!.jugador.lanzar(vx, vy, e.alto, e.camara.fov);
        else if (this.vitrina.activa) this.vitrina.lanzar(vx, vy);
        else if (!this.venia) j.lanzar(vx, vy, e.alto, e.camara.fov);
      },
      arrastrar: (dx, dy, x, y) => {
        if (h.activo) {
          if (this.sobreTierra) h.arrastrar(rayo(x, y));
          else {
            h.cancelar();
            h.correr(-dx * this.metros());
          }
        } else if (this.enChacra) this.chacra!.jugador.mirar(dx, dy, e.alto, e.camara.fov);
        else if (this.vitrina.activa) this.vitrina.girar(dx, dy);
        else {
          j.mirar(dx, dy, e.alto, e.camara.fov);
          this.asomaT = 9;
          if (this.venia) {
            j.giro = lim(j.giro, -VENTA.giro, VENTA.giro);
            j.mira = lim(j.mira, VENTA.abajo, VENTA.arriba);
          }
        }
      },
      desplazar: (dx) => {
        if (h.activo) {
          h.cancelar();
          h.correr(-dx * this.metros());
        }
      },
      pasar: (x, y) => {
        this.puntero = { x, y };
        if (this.enChacra) this.lienzo.style.cursor = this.chacra!.pasar(rayo(x, y));
      },
      salir: () => {
        this.puntero = null;
        this.firma = "";
        if (this.enChacra) this.chacra!.pasar(null);
        if (h.activo) h.pasar(null);
      },
      rueda: (d) => {
        if (this.enChacra) {
          const q = this.chacra!;
          if (q.vista.activa) q.vista.alejar(Math.exp(d * 0.0011));
          else {
            this.seFue();
            q.jugador.empujar(d);
          }
        } else if (h.activo) h.correr(d * 0.0018);
        else if (this.vitrina.activa) this.vitrina.acercar(Math.exp(-d * 0.0011));
        else if (this.vista.activa) this.vista.alejar(Math.exp(d * 0.0011));
        else if (!this.venia) {
          this.seFue();
          j.empujar(d);
        }
      },
      pellizcar: (f) => {
        if (this.vitrina.activa) this.vitrina.acercar(f);
      },
      palanca: (p) => this.av.palanca(p),
      moverse: () => this.seFue(),
      raton: (q, desde) => {
        this.puntero = q === "preso" ? { x: e.ancho / 2, y: e.alto / 2 } : null;
        this.firma = "";
        if (this.enChacra) this.chacra!.pasar(null);
        this.lienzo.style.cursor = "";
        this.av.raton(q, desde);
      },
      escapar: () => {
        if (h.activo) this.salirDelHuerto();
        else this.av.pideCerrar();
      },
      tecla: (c, repite) => {
        if (h.activo) return this.teclaHuerto(c);
        if (this.venia) return c === "KeyC" || c === "KeyV";
        if (this.av.atajo(c, repite)) return true;
        if (this.enChacra) return this.chacra!.tecla(c, repite) || c === "KeyE" || c === "KeyQ";
        if (c === "KeyE" || c === "Enter" || c === "NumpadEnter") {
          /* sobre una planta, usarla es verla */
          if (!repite && !this.av.hacer() && this.entrada.raton === "preso" && this.senalada) this.tocar(e.ancho / 2, e.alto / 2, false);
          return true;
        }
        return c === "KeyQ"; /* la vista se gira con el ratón o las flechas */
      },
    });
    this.entrada.presa = this.op.raton;
  }
  /** Mirar moviendo el ratón, sin pulsar. */
  mirarConRaton(si: boolean): void {
    this.op.raton = si;
    if (!this.entrada) return;
    this.entrada.presa = si;
    if (!si) this.entrada.liberar();
  }
  /** Un panel o una ficha necesita el cursor, o ya no. */
  prestarRaton(si: boolean): void {
    this.entrada?.prestar(si);
  }
  /** Metros del bancal que caben en un píxel, para que la tierra siga al dedo. */
  private metros(): number {
    const e = this.etapa;
    return (2 * Math.tan((e.camara.fov * Math.PI) / 360) * 1.95) / e.alto;
  }
  /** Se mueve por su cuenta: si iba hacia una planta, cambió de idea. */
  private seFue(): void {
    this.av.seMovio();
    this.dejarViaje();
    if (this.enChacra) {
      this.chacra!.seMovio();
      return;
    }
    this.asomaT = 9;
    this.yendoHuerto = false;
    if (this.ficha?.fase === "yendo") {
      this.ficha = null;
      this.av.pideCerrar();
    }
  }
  /** Mirando con el ratón solo se usa lo que se alcanza a pie firme; con el dedo o el cursor, tocar lleva hasta ahí. */
  private alcanza(b: Apuntado, r: Ray): boolean {
    if (this.entrada.raton !== "preso") return true;
    const { x, z } = this.jugador.p;
    return Math.hypot(r.origin.x + r.direction.x * b.t - x, r.origin.z + r.direction.z * b.t - z) < (b.que === "persona" ? 2 : ALCANCE);
  }
  private bajo(x: number, y: number, tactil: boolean): Apuntado & { cerca: boolean } {
    const e = this.etapa,
      r = rayoDe(e.camara, x, y, e.ancho, e.alto),
      b = this.apuntado(r, tactil);
    return { ...b, cerca: this.alcanza(b, r) };
  }
  private apuntado(r: Ray, tactil: boolean): Apuntado {
    const b = this.bajoRayo(r, tactil),
      /* mientras se empuja, hay que mirar hacia abajo: lo que lleva no debe tapar las mesas */
      q = this.llevar.guardado || r.direction.y < -0.6 ? this.carro.apunta(r) : null;
    return q && (b.que === "carro" || q.t < b.t) ? { que: "llevada", ...q } : b;
  }
  private bajoRayo(r: Ray, tactil: boolean): Apuntado {
    return apuntar(
      r,
      this.selector,
      this.inv.tomables,
      tactil,
      this.gente?.apunta(r, tactil),
      this.llevar.guardado && this.aparcado.esta ? this.aparcado : null,
    );
  }
  private tocar(x: number, y: number, tactil: boolean): void {
    if (this.vitrina.activa) {
      if (this.ficha?.fase === "viendo" && !this.tocaObjeto(x, y)) this.av.pideCerrar();
      return;
    }
    if (this.celu === "camara" && this.entrada.raton === "preso") {
      this.av.agrega();
      return;
    }
    const q = this.bajo(x, y, tactil);
    if (!q.cerca) {
      if (q.que !== "nada" && q.que !== "piso" && q.que !== "mesa") this.av.lejos();
      return;
    }
    if (q.que === "planta" && this.celu === "camara") {
      this.sonido.lector();
      this.av.leyo(q.unidad.producto);
      return;
    }
    if (q.que === "planta") {
      this.av.eligio(q.unidad.producto);
      this.elegir(q.unidad);
      return;
    }
    if (q.que === "nada") return;
    if (q.que === "llevada") {
      this.av.tocoLlevada(q.producto, this.entrada.raton === "preso");
      return;
    }
    if (q.que === "mesa") {
      const e = this.etapa,
        id = placaBajo(this.inv.codigos, rayoDe(e.camara, x, y, e.ancho, e.alto));
      if (id) {
        this.av.eligio(id);
        this.abrir(id);
        return;
      }
    }
    /* mirando con el ratón se camina con las teclas: un clic al aire no debe llevarse a nadie */
    if (this.entrada.raton === "preso" && (q.que === "piso" || q.que === "mesa")) return;
    this.sonido.clic();
    this.seFue();
    if (q.que === "persona") this.av.tocoPersona(q.quien);
    else if (q.que === "caja") this.av.tocoCaja();
    else if (q.que === "carro") this.tomarCarro();
    else if (q.que === "huerto") this.av.tocoHuerto();
    else if (q.que === "nota") this.av.tocoNota(q.nota);
    else if (q.que === "mesa") {
      const f = this.frente(q.mesa, q.x, q.z),
        p = this.llevar.ante(f.p, f.giro);
      this.jugador.ir(p, { giro: f.giro, mira: MIRA_MESA });
      this.marcar(p);
    } else {
      const d = this.alcanzable(q.p);
      this.jugador.ir(d);
      this.marcar(d);
    }
  }
  // ───────── el celular
  /** Saca o guarda el celular. Con la cámara abierta se mira desde los ojos: la persona taparía los códigos. */
  celular(modo: "camara" | "mano" | null): void {
    if (modo === this.celu) return;
    this.celu = modo;
    this.vista.cerca = modo === "camara";
    this.ventana.w = 0;
    Object.assign(this.lente, { id: null, t: 0, ido: 0, dicho: false, que: "nada" });
    this.dejarDeSenalar();
    this.lienzo.style.cursor = "";
  }
  /** Busca un código en lo que se ve por el visor, y lo lee si lo tiene un instante. */
  private enfocarCodigo(dt: number): void {
    const v = this.visor,
      e = this.etapa,
      L = this.lente,
      H = this.ventana,
      c = e.camara;
    if (!v) return;
    if (!H.w || this.n % 30 === 0) {
      const r = v.getBoundingClientRect(),
        q = this.lienzo.getBoundingClientRect();
      H.x = ((r.left + r.width / 2 - q.left) / q.width) * 2 - 1;
      H.y = 1 - ((r.top + r.height / 2 - q.top) / q.height) * 2;
      H.w = (r.width / q.width) * 0.86;
      H.h = (r.height / q.height) * 0.86;
    }
    const [px, pz] = this.parado(),
      ojos = _ojos.set(px, c.position.y, pz);
    let q = placaEnVisor(this.inv.codigos, c, H, ojos, VE_CODIGO);
    const x = (H.x * 0.5 + 0.5) * e.ancho,
      y = (0.5 - H.y * 0.5) * e.alto;
    if (!q) {
      // lo que cuelga o está sembrado no tiene placa: se reconoce la planta
      const b = this.apuntado(rayoDe(c, x, y, e.ancho, e.alto), false);
      if (b.que === "planta") {
        const u = b.unidad;
        q = { id: u.producto, c: _v.set(u.x, u.y + altoDe(u) * 0.4, u.z).clone(), radio: 0.12, lejos: Math.hypot(u.x - px, u.z - pz) };
      }
    }
    const listo = q !== null && q.lejos < LEE_CODIGO,
      que: Visto = listo ? "ve" : q ? "lejos" : "nada";
    if (q && listo) {
      if (L.id !== q.id) Object.assign(L, { id: q.id, t: 0, dicho: false });
      L.ido = 0;
      L.t += dt;
      if (L.t > 0.3 && !L.dicho) {
        L.dicho = true;
        this.sonido.lector();
        this.av.leyo(q.id);
      }
    } else if (L.id && (L.ido += dt) > 0.8) Object.assign(L, { id: null, t: 0, dicho: false });
    if (que !== L.que) this.av.visor((L.que = que));
    const m = v.firstElementChild as HTMLElement | null;
    if (!m) return;
    // el recuadro va hasta el código y lo rodea
    let w = v.clientWidth * 0.62,
      mx = 0,
      my = 0;
    if (q) {
      _v.copy(q.c).project(c);
      mx = (_v.x * 0.5 + 0.5) * e.ancho - x;
      my = (0.5 - _v.y * 0.5) * e.alto - y;
      w = lim((q.radio * 2.1 * e.alto) / (2 * Math.tan((c.fov * Math.PI) / 360) * c.position.distanceTo(q.c)), 34, v.clientWidth * 0.8);
    }
    const M = this.marco,
      k = this.op.quieto ? 1 : hacia(q ? 0.06 : 0.14, dt);
    M.x = mezcla(M.x, mx, k);
    M.y = mezcla(M.y, my, k);
    M.w = mezcla(M.w || w, w, k);
    m.style.transform = `translate(-50%, -50%) translate(${M.x.toFixed(1)}px, ${M.y.toFixed(1)}px)`;
    m.style.width = m.style.height = `${M.w.toFixed(1)}px`;
  }
  private readonly marco = { x: 0, y: 0, w: 0 };
  /** Lo escaneado vuela de su mesa a la carretilla. */
  aLaCarretilla(producto: string): void {
    if (!this.tiene(producto)) {
      void this.traerCosas().then(
        () => this.vivo && this.aLaCarretilla(producto),
        () => undefined,
      );
      return;
    }
    const u = this.masCerca(this.inv.unidades.filter((q) => q.producto === producto && !this.vacias.has(q.id))),
      desde: Pose = u
        ? { p: new Vector3(u.x, u.y, u.z), q: new Quaternion().setFromAxisAngle(ARRIBA, u.giro) }
        : { p: new Vector3(0, -0.1, -0.9).applyMatrix4(this.etapa.camara.matrixWorld), q: new Quaternion() };
    if (u) {
      this.sacarDeMesa(u);
      this.vacias.add(u.id);
    }
    if (!this.carro.poner(producto, u ? u.variante : 1, desde)) this.av.apartada(producto);
    this.sonido.hojas();
  }
  /** El cajero acerca el lector a la pantalla de quien visita, o a lo que trae. */
  cajeroLee(que: "codigo" | "cosas" | null): void {
    const [x, z] = this.parado(),
      c = plano.caja;
    this.gente?.vecinos.lector(
      que === null ? null : que === "codigo" ? _v.set(mezcla(x, c.x, 0.45), 1.2, mezcla(z, c.z, 0.45)) : _v.set(c.x + 0.1, TABLERO.y + 0.12, TABLERO.cliente),
      que === null ? 0.2 : 4,
    );
  }
  /** Lo que ya se pagó deja la bandeja: se lo lleva quien visita. */
  entregar(L: readonly Linea[]): void {
    for (const { id, n } of L) for (let i = 0; i < n; i++) if (!this.carro.quitar(id)) break;
  }
  private tocaObjeto(x: number, y: number): boolean {
    const o = this.vitrina.objeto,
      f = this.ficha;
    if (!o || !f) return false;
    const m = medidas.plantas[f.unidad.producto]!,
      e = this.etapa;
    _v.set(0, m.alto / 2, 0)
      .applyQuaternion(o.quaternion)
      .add(o.position);
    return rayoDe(e.camara, x, y, e.ancho, e.alto).distanceToPoint(_v) < Math.hypot(m.copa, m.alto / 2) * 0.95;
  }
  private alcanzable(p: Punto): Punto {
    return this.llevar.cabe(p);
  }
  private marcar(p: Punto): void {
    this.marca.position.x = p.x;
    this.marca.position.z = p.z;
    this.marcaT = 0;
  }
  /** Dónde pararse para ver algo de una mesa: el lado que quede más a mano. */
  private frente(m: Mesa, x: number, z: number): { p: Punto; giro: number } {
    let mejor = { p: this.jugador.p as Punto, giro: 0 },
      menos = Infinity;
    for (const f of m.frentes) {
      const q = anteMesa(m, f, x, z, 0.07 + RADIO + 0.03),
        d =
          largo(this.jugador.p, this.jugador.rejilla.ruta(this.jugador.p, q.p)) +
          (f === "o" ? 0 : Math.max(0, (f === "s" ? 1 : -1) * (m.z - z)) * 1.6);
      if (d < menos) {
        menos = d;
        mejor = q;
      }
    }
    return mejor;
  }

  // ───────── huerto
  /** Camina hasta el bancal y se inclina sobre él. */
  irAlHuerto(): void {
    if (this.huerto.activo) return;
    this.alCerrar(() => {
      this.yendoHuerto = true;
      const p = this.llevar.ante(JUNTO, -Math.PI / 2);
      this.marcar(p);
      this.jugador.ir(p, { giro: -Math.PI / 2, mira: -0.42 }, () => {
        if (!this.yendoHuerto) return;
        this.yendoHuerto = false;
        this.entrarAlHuerto();
      });
    });
  }
  private entrarAlHuerto(): void {
    this.dejarDeSenalar();
    this.lienzo.style.cursor = "";
    this.jugador.sujeto = true;
    this.entrada.caminar = false;
    this.entrada.suelta();
    this.asomaT = 9;
    this.huerto.entrar();
    this.inv.sombrear();
    this.carro.sucia = true;
  }
  salirDelHuerto(): void {
    if (!this.huerto.activo) return;
    this.huerto.salir();
    this.lienzo.style.cursor = "";
    this.jugador.sujeto = false;
    this.entrada.caminar = true;
    this.entrada.suelta();
    this.firma = "";
    this.inv.sombrear();
    this.carro.sucia = true;
    this.av.huerto(null);
  }
  get enHuerto(): boolean {
    return this.huerto?.activo ?? false;
  }
  herramienta(h: Herramienta | null): void {
    this.huerto.usar(h);
  }
  sembrarCon(c: Cultivo): void {
    this.huerto.sembrarCon(c);
  }
  atenderMata(id: number): void {
    this.huerto.atenderA(id);
  }
  correrHuerto(d: number): void {
    this.huerto.correr(d);
  }
  /** Botón de la página que sigue a una mata. */
  etiquetaMata(id: number, e: HTMLElement | null): void {
    if (e) this.huerto?.etiquetas.set(id, e);
    else this.huerto?.etiquetas.delete(id);
  }

  // ───────── la chacra
  get enChacra(): boolean {
    return this.chacra?.activa ?? false;
  }
  private bajada: Promise<[Map<string, Malla>, Map<string, Malla>]> | null = null;
  /** Los modelos de las zonas; se cuentan en la barra de carga. */
  private bajarCosas(baja?: Descarga): Promise<[Map<string, Malla>, Map<string, Malla>]> {
    const abre = (f: string): Promise<Map<string, Malla>> => abrirPaquete(`${this.op.recursos}${f}.bin`, baja?.de(`${f}.bin`));
    return (this.bajada ??= Promise.all([abre("chacra"), abre("siembra")]).catch((x: unknown) => {
      this.bajada = null;
      throw x;
    }));
  }
  /** Lo que hace falta en las zonas, listo para usar. */
  private traerCosas(): Promise<Cosas> {
    return (this.cosas ??= this.bajarCosas().then(
      ([chacra, siembra]) => {
        for (const [n, m] of chacra) if (n.startsWith("canasta_")) this.inv.rec.plantas.set(n, m);
        return { chacra, siembra };
      },
      (x: unknown) => {
        this.cosas = null;
        throw x;
      },
    ));
  }
  private readonly zonas = new Map<IdTierra, Chacra>();
  private listas: Promise<void> | null = null;
  /** Las tres zonas, puestas detrás de sus entradas. Se arman una vez, al abrir. */
  private armarZonas(): Promise<void> {
    return (this.listas ??= (async () => {
      const e = this.etapa,
        [{ Chacra }, { topesDe }, cosas] = await Promise.all([import("./chacra"), import("./paraje"), this.traerCosas()]),
        etiquetas = new Map<number, HTMLElement>();
      if (!this.vivo) return;
      this.inv.paisaje.poblar(new Map([...this.inv.rec.plantas, ...cosas.chacra]));
      for (const { id, x, z, giro } of ZONAS) {
        const pano = await e.textura(`pano_${id}`, { mip: false, repite: true });
        if (!this.vivo) return;
        const q = new Chacra({ etapa: e, sonido: this.sonido, carro: this.carro, rec: this.inv.rec, preso: () => this.entrada.raton === "preso", persona: () => this.persona, propio: this.propio, moviles: this.moviles, roce: (x, z, dt) => this.rozarse(x, z, dt), moverCarro: (dt) => void this.moverCarro(dt), ocupa: () => this.ocupa(), antes: (c, dt) => this.alrededor(c, dt) }, cosas, {
          cambio: (v) => this.av.chacra(v),
          cosecho: (c, desde) => this.cosechado(c, desde),
          falta: (f) => this.av.falta(f),
          lejos: () => this.av.lejos(),
          pieza: (p) => this.av.pieza(p),
          venta: () => this.av.venta(id),
          quedo: (c) => this.av.quedo(c),
          sinCarro: () => this.av.sinCarro(null),
        });
        q.etiquetas = etiquetas;
        q.colocar(e.escena, x, z, giro);
        /* lo que hay al otro lado de la puerta también frena a la cámara, y al revés */
        const adentro = q.base.clone().invert(),
          cerca = this.topes.map((t) => mudar(t, adentro)).filter((t) => t.x1 > -10.8 && t.x0 < -6.4 && t.z1 > -6 && t.z0 < 6);
        await q.montar(id, pano, cerca);
        this.topes.push(...topesDe(id).map((t) => mudar(t, q.base)));
        this.zonas.set(id, q);
        e.ocultas.vigilar(q.caja, (si) => q.asomar(si));
      }
      this.carro.piso = (x, z) => {
        for (const q of this.zonas.values()) {
          const l = q.desde(x, z);
          if (l.x > -6.2 && l.x < 6.4 && Math.abs(l.z) < MEDIA_ZONA) return q.alto(l.x, l.z);
        }
        return 0;
      };
      this.espejar();
      for (const m of this.inv.paisaje.bloques) e.ocultas.vigilar(m.geometry.boundingBox!, (si) => (m.visible = si));
      this.inv.sombrear();
    })().catch((x: unknown) => {
      this.listas = null;
      console.warn("Sin zonas:", x);
      throw x;
    }));
  }
  /** la zona que tiene pedido; las demás entradas están cerradas */ private abierta: IdTierra | null = null;
  /** de qué zona viene saliendo: su reja no se le cierra encima */ private saliendo: IdTierra | null = null;
  abrirZona(id: IdTierra | null): void {
    this.abierta = id;
  }
  /** Por esa entrada se pasa: tiene pedido, viene saliendo por ella, o dentro quedó la carretilla. */
  private pasa(id: IdTierra): boolean {
    return id === this.abierta || id === this.saliendo || (this.zonas.get(id)?.conCarro ?? false);
  }
  /** Las hojas se abren cuando quien trae el pedido llega, y esperan abiertas mientras está dentro. */
  private moverRejas(dt: number): void {
    const { p, giro } = this.jugador;
    let mueve = false;
    for (const r of this.inv.rejas) {
      const dx = r.zona.puerta.x - p.x,
        dz = r.zona.puerta.z - p.z,
        d = Math.hypot(dx, dz),
        dentro = this.enChacra && this.zonas.get(r.zona.id) === this.chacra;
      r.libre = dentro || this.pasa(r.zona.id);
      if (
        r.mover(dt, dentro || d < LLEGA, this.op.quieto, (abre, fin) => {
          const pan = (dx * Math.cos(giro) - dz * Math.sin(giro)) / Math.max(d, 1);
          if (fin) this.sonido.pestillo(pan);
          else this.sonido.reja(abre, pan);
        })
      )
        mueve = true;
    }
    /* la sombra de la sala es cara: sigue a las hojas a saltos y queda exacta al parar */
    if (mueve ? this.n % 8 === 0 : this.movia) this.inv.sombrear();
    this.movia = mueve;
  }
  private movia = false;
  /** Quien se acerca a una entrada cerrada se queda delante de la reja. */
  private atajar(): void {
    const j = this.jugador;
    let delante: IdTierra | null = null;
    for (const { id, puerta } of ZONAS) {
      const q = this.zonas.get(id);
      /* con pedido se pasa, en cuanto las hojas dejan sitio */
      if (!q) continue;
      const l = q.desde(j.p.x, j.p.z),
        reja = q.desde(puerta.x, puerta.z),
        tope = reja.x - 0.9;
      if (this.saliendo === id && l.x < tope) this.saliendo = null;
      if (this.saliendo === id || (this.pasa(id) && this.inv.rejas.find((r) => r.zona.id === id)!.paso)) continue;
      if (l.x <= tope || l.x > reja.x + 1.6 || Math.abs(l.z - reja.z) > puerta.ancho / 2 + 0.3) continue;
      const p = new Vector3(tope, 0, l.z).applyMatrix4(q.base);
      j.parar();
      j.p.x = p.x;
      j.p.z = p.z;
      if (!this.pasa(id)) delante = id;
    }
    /* de una entrada a otra el aviso cambia en el acto */ const otra = delante !== null && delante !== this.anteCual;
    if (delante) this.anteCual = delante;
    /* el aviso aguanta un momento: la reja empuja y suelta a cada cuadro */
    if (delante) {
      if (!this.anteReja || otra) this.av.cerrada(delante);
      this.anteReja = 90;
    } else if (this.anteReja > 0 && --this.anteReja === 0) this.av.cerrada(null);
  }
  private anteReja = 0;
  private anteCual: IdTierra | null = null;
  // ───────── de una sala a otra, caminando
  /** un viaje pedido con un botón: lo hace a pie, y se corta si quien visita se mueve por su cuenta */ private viaje: { a: IdTierra | null; fin: (llego: boolean) => void } | null = null;
  private viajar(a: IdTierra | null): Promise<boolean> {
    this.dejarViaje();
    return new Promise((fin) => (this.viaje = { a, fin }));
  }
  private dejarViaje(llego = false): void {
    const v = this.viaje;
    this.viaje = null;
    v?.fin(llego);
  }
  /** Camina hasta una de las tres zonas y entra. Devuelve si llegó. */
  async irAChacra(id: IdTierra): Promise<boolean> {
    await this.armarZonas();
    const q = this.zonas.get(id);
    if (!this.vivo || !q) return false;
    if (this.enChacra) {
      if (this.chacra === q) return true;
      if (!(await this.salirDeChacra())) return false;
    }
    this.salirDelHuerto();
    await new Promise<void>((r) => this.alCerrar(r));
    return this.vivo && this.viajar(id);
  }
  /** Sale caminando por la puerta de la zona. Devuelve si salió. */
  async salirDeChacra(): Promise<boolean> {
    if (!this.enChacra) return true;
    const v = this.viajar(null);
    this.chacra!.irse();
    return v;
  }
  /** Quien va a una zona espera delante a que abran las hojas, y sigue. */
  private guiar(): void {
    const v = this.viaje,
      j = this.jugador;
    if (!v?.a || this.enChacra || j.andando || this.llevar.cambiando || this.n % 12) return;
    const q = this.zonas.get(v.a)!,
      { puerta } = ZONAS.find((z) => z.id === v.a)!,
      reja = q.desde(puerta.x, puerta.z);
    if (this.pasa(v.a) && this.inv.rejas.find((r) => r.zona.id === v.a)!.paso) {
      j.ir(q.fuera(-5.75, 0));
      return;
    }
    const p = this.llevar.cabe(q.fuera(reja.x - 1.3, 0));
    if (Math.hypot(p.x - j.p.x, p.z - j.p.z) > 0.4) j.ir(p, { giro: q.giro - Math.PI / 2 });
  }
  /** Pasada la puerta cambia quién lleva el paso. Todo sigue igual: el sitio, el impulso, la mirada, la cámara y la carretilla. */
  private cruzar(): void {
    if (this.enChacra) {
      const q = this.chacra!;
      if (q.jugador.p.x < UMBRAL - 0.3 && !q.llevar.cambiando) this.sale(q);
      return;
    }
    if (this.vitrina.activa || this.venia || this.huerto.activo || this.llevar.cambiando) return;
    const { p } = this.jugador;
    for (const [id, q] of this.zonas) {
      const l = q.desde(p.x, p.z);
      if (l.x < UMBRAL - 0.1 || Math.abs(l.z) > MEDIA_ZONA) continue;
      this.entra(id, q);
      return;
    }
  }
  private entra(id: IdTierra, q: Chacra): void {
    const j = this.jugador,
      va = j.destino;
    this.chacra = q;
    this.saliendo = null;
    q.quieto = this.op.quieto;
    q.entrar(j, this.llevar, this.vista);
    this.llevar.pasar(false);
    j.parar();
    this.dejarDeSenalar();
    this.lienzo.style.cursor = "";
    this.av.porton(id);
    if (this.viaje) {
      q.jugador.ir({ x: -4.9, z: 0 });
      this.dejarViaje(true);
    } else if (va) q.jugador.ir(q.desde(va.x, va.z));
  }
  private sale(q: Chacra): void {
    const j = this.jugador,
      { sigue, llevar } = q,
      va = sigue ?? q.jugador.destino;
    j.seguirA(q.jugador, (x, z) => q.fuera(x, z), q.giro);
    this.vista.tomar(q.vista);
    q.salir();
    this.llevar.pasar(llevar.si);
    llevar.pasar(false);
    for (const [id, z] of this.zonas) if (z === q) this.saliendo = id;
    if (this.persona) this.persona.alPisar = (f) => this.sonido.paso(f);
    this.lienzo.style.cursor = "";
    this.firma = "";
    this.av.chacra(null);
    this.av.porton(null);
    if (this.viaje) {
      j.ir(this.llevar.cabe(q.fuera(-8.8, 0)));
      this.dejarViaje(true);
    } else if (va) j.ir(this.llevar.cabe(q.fuera(sigue ? va.x : -7.6, va.z)));
  }
  /** Quien visita, esté en la sala o en una zona. */
  private get quien(): Jugador {
    return this.enChacra ? this.chacra!.jugador : this.jugador;
  }
  private dichoAgachado = false;
  /** Se agacha o se levanta. */
  agacharse(): void {
    const j = this.quien;
    if (this.vitrina.activa || this.venia || this.huerto.activo || j.sujeto) return;
    j.parar();
    j.agachado = !j.agachado;
    this.sonido.paso(0.3);
  }
  /** Quien tiene ahora el paso: el del vivero o el de la zona donde está. */
  private get mando(): Llevar {
    return this.enChacra ? this.chacra!.llevar : this.llevar;
  }
  /** La carretilla es una sola: donde se deja estorba y se puede tomar, se mire desde el vivero o desde una zona. */
  private espejar(): void {
    const de = this.mando,
      casa = this.enChacra ? this.chacra! : null,
      { p, giro, asidero, esta } = de.sitio,
      mundo = (x: Punto): Punto => (casa ? casa.fuera(x.x, x.z) : x),
      P = mundo(p),
      A = mundo(asidero),
      G = giro + (casa?.giro ?? 0);
    for (const q of [null, ...this.zonas.values()]) {
      const l = q ? q.llevar : this.llevar;
      if (l === de) continue;
      if (de.si || !esta) {
        l.sitio.quitar();
        continue;
      }
      l.guardar({ ...(q ? q.desde(P.x, P.z) : P), giro: G - (q?.giro ?? 0) });
      const { x, z } = q ? q.desde(A.x, A.z) : A;
      Object.assign(l.sitio.asidero, { x, z });
    }
  }
  private moverCarro(dt: number): boolean {
    const cambio = this.carro.paso(dt, this.enChacra ? this.chacra!.guia : this.llevar.lo);
    this.fijarCarro(cambio);
    return cambio;
  }
  /** Lo del vivero que sigue vivo mientras se está en una zona: se ve por la puerta. */
  private alrededor(c: PerspectiveCamera, dt: number): void {
    const { r, escena, perfil } = this.etapa;
    this.convivir(dt);
    this.inv.lote.detallar(c.position, perfil.lod);
    this.gente?.sombrear(r, c);
    this.inv.canal.reflejar(r, escena, c);
  }
  /** qué cubre ahora la sombra del sol */ private bajoSol = "sala";
  /** La sombra del sol cubre la sala y la zona abierta. Dentro, de espaldas a la puerta, se concentra en la zona y sale más fina. */
  private enfocar(): void {
    const dentro = this.enChacra ? this.chacra! : null;
    let s = "sala",
      q = dentro;
    for (const [id, z] of this.zonas) {
      if (dentro ? z !== dentro : !this.pasa(id)) continue;
      q = z;
      s = `junto:${id}`;
      if (!dentro) continue;
      const j = dentro.jugador,
        d = Math.hypot(-7.4 - j.p.x, j.p.z) || 1,
        ve = (-Math.sin(j.giro) * (-7.4 - j.p.x) - Math.cos(j.giro) * -j.p.z) / d;
      if (j.p.x > -4.6 && ve < (this.bajoSol.startsWith("zona") ? 0.15 : -0.1)) s = `zona:${id}`;
    }
    if (s === this.bajoSol) return;
    this.bajoSol = s;
    this.inv.solEn(s === "sala" ? null : q!.base, s.startsWith("junto"));
  }
  sembrarEnChacra(c: Cultivo | null): void {
    this.chacra?.sembrarCon(c);
  }
  abrirAgua(): void {
    this.chacra?.abrirAgua();
  }
  actuarEnChacra(): void {
    this.chacra?.actuar();
  }
  verPieza(p: IdPieza): void {
    this.chacra?.verPieza(p);
  }
  atenderEnChacra(id: number): void {
    this.chacra?.atenderA(id);
  }
  taparChacra(x: number, y: number): void {
    if (this.chacra) this.chacra.tapa = { x, y };
  }
  etiquetaChacra(id: number, e: HTMLElement | null): void {
    if (e) this.chacra?.etiquetas.set(id, e);
    else this.chacra?.etiquetas.delete(id);
  }
  private cosechado(c: Cultivo, desde: Pose): boolean {
    const id = CULTIVOS[c].producto;
    if (!this.av.cosecho(c)) return false;
    if (!this.carro.poner(id, 1, desde)) this.av.apartada(id);
    return true;
  }
  private teclaHuerto(c: string): boolean {
    const h = this.huerto,
      P = 0.05,
      mueve: Record<string, [number, number]> = {
        ArrowLeft: [-P, 0],
        KeyA: [-P, 0],
        ArrowRight: [P, 0],
        KeyD: [P, 0],
        ArrowUp: [0, P],
        KeyW: [0, P],
        ArrowDown: [0, -P],
        KeyS: [0, -P],
      },
      m = mueve[c];
    if (m) {
      h.apuntar(m[0], m[1]);
      return true;
    }
    if (c === "Enter" || c === "NumpadEnter" || c === "Space") {
      h.actuarAqui();
      return true;
    }
    const i = ["Digit1", "Digit2", "Digit3"].indexOf(c.replace("Numpad", "Digit"));
    if (i >= 0) {
      h.usar((["palita", "semillas", "regadera"] as const)[i]!);
      return true;
    }
    return false;
  }

  // ───────── ficha de una planta
  /** Desde el catálogo: camina hasta su mesa y toma la que quede más a mano. */
  abrir(producto: string): void {
    this.salirDelHuerto();
    this.alCerrar(() => {
      const todas = this.inv.unidades.filter((u) => u.producto === producto && !this.vacias.has(u.id)),
        j = this.jugador.p,
        lejos = (u: Unidad): number => Math.hypot(u.mesa.x + u.puesto.dx - j.x, u.mesa.z + (u.puesto.dz ?? 0) - j.z);
      if (!todas.length) {
        const M = this.inv.muestras.filter((u) => u.producto === producto),
          d = (u: Tomable): number => Math.hypot(u.x - j.x, u.z - j.z);
        if (M.length) this.elegir(M.reduce((a, b) => (d(b) < d(a) ? b : a)));
        return;
      }
      /* si se vende en dos mesas, la que esté más cerca */
      const { mesa, puesto } = todas.reduce((a, b) => (lejos(b) < lejos(a) - 1e-6 ? b : a)),
        cx = mesa.x + puesto.dx,
        cz = mesa.z + (puesto.dz ?? 0),
        f = this.frente(mesa, cx, cz).p,
        nota = (u: Unidad): number => -Math.hypot(u.x - f.x, u.z - f.z);
      this.elegir(todas.filter((u) => u.puesto === puesto).reduce((a, b) => (nota(b) > nota(a) + 1e-6 ? b : a)));
    });
  }
  private elegir(u: Tomable): void {
    this.ficha = { unidad: u, fase: "yendo" };
    this.preparar(u.producto);
    const j = this.jugador;
    if (Math.hypot(u.x - j.p.x, u.z - j.p.z) < ALCANCE) {
      j.parar();
      this.tomar(u);
      return;
    }
    const p = esMuestra(u) ? this.anteMuestra(u) : this.frente(u.mesa, u.x, u.z).p,
      mira = esMuestra(u) ? lim(Math.atan2(u.y + altoDe(u) * 0.5 - 1.55, Math.hypot(p.x - u.x, p.z - u.z)), -0.6, 0.3) : MIRA_MESA;
    this.marcar(p);
    j.ir(p, { giro: Math.atan2(p.x - u.x, p.z - u.z), mira }, () => {
      if (this.ficha?.unidad === u && this.ficha.fase === "yendo") this.tomar(u);
    });
  }
  /** Dónde pararse ante una planta sembrada o colgada: el primer sitio libre yendo de ella hacia quien la mira. */
  private anteMuestra(u: Tomable): Punto {
    const { p, suelo } = this.jugador,
      d = Math.hypot(p.x - u.x, p.z - u.z);
    for (let s = Math.min(1.1, d * 0.8); s < d; s += 0.12) {
      const q = { x: u.x + ((p.x - u.x) * s) / d, z: u.z + ((p.z - u.z) * s) / d };
      if (suelo.holgura(q.x, q.z) >= 0.03) return q;
    }
    return this.alcanzable({ x: u.x, z: u.z });
  }
  private tomar(u: Tomable): void {
    this.ficha = { unidad: u, fase: "viendo" };
    this.dejarDeSenalar();
    const g = this.geo(u.producto, u.variante, 1),
      o = this.paraVitrina(g);
    o.position.set(u.x, u.y, u.z);
    o.quaternion.setFromAxisAngle(ARRIBA, u.giro);
    this.sacarDeMesa(u);
    this.jugador.sujeto = true;
    this.entrada.caminar = false;
    this.sonido.hojas();
    this.vitrina.abrir(
      o,
      g.boundingBox!,
      contorno(g),
      this.hueco,
      DE_FRENTE[u.producto] ?? giro(this.jugador.giro, u.giro),
    );
    this.aros = contorno(g);
    this.listos = false;
    this.sitios = partesDe(u.producto, u.variante);
    this.cuidado.poner(u.producto, u.variante);
    this.av.enMano(u.producto);
    void this.detallar(u);
  }
  private sacarDeMesa(u: Tomable): void {
    /* la que está sembrada o colgada se queda: se lleva una igual */
    if (esMuestra(u)) return;
    this.inv.lote.ver(this.inv.pieza[u.id]!, false);
    this.selector.activar(u.id, false);
    this.inv.sombrear();
  }
  private ponerEnMesa(u: Tomable): void {
    if (esMuestra(u)) return;
    this.inv.lote.ver(this.inv.pieza[u.id]!, true);
    this.selector.activar(u.id, true);
    this.vacias.delete(u.id);
    this.inv.sombrear();
  }
  /** Cierra la ficha: la planta vuelve a su sitio en la mesa. */
  cerrar(): void {
    const f = this.ficha;
    if (!f) return;
    if (f.fase === "yendo") {
      this.ficha = null;
      this.jugador.parar();
      return;
    }
    if (f.fase === "saliendo") return;
    f.fase = "saliendo";
    this.av.enMano(null);
    this.cuidado.sanar(0.35);
    const u = f.unidad;
    this.vitrina.cerrar({ p: new Vector3(u.x, u.y, u.z), q: new Quaternion().setFromAxisAngle(ARRIBA, u.giro) }, () => {
      this.ponerEnMesa(u);
      this.sonido.maceta(0.35);
      this.terminar();
    });
  }
  private terminar(): void {
    this.soltarCerca();
    this.ficha = null;
    this.listos = false;
    this.sonido.agua(false);
    this.jugador.sujeto = false;
    this.entrada.caminar = true;
    const f = this.despues;
    this.despues = null;
    f?.();
  }
  private alCerrar(f: () => void): void {
    if (!this.ficha) {
      f();
      return;
    }
    if (this.ficha.fase === "yendo") {
      this.cerrar();
      f();
      return;
    }
    this.despues = f;
    this.cerrar();
  }
  /** Pasa a la carretilla la planta que se está viendo y, si se piden más, otras iguales. */
  echar(producto: string, cuantas = 1): void {
    if (!this.tiene(producto)) {
      void this.traerCosas().then(
        () => this.vivo && this.echar(producto, cuantas),
        () => undefined,
      );
      return;
    }
    const f = this.ficha,
      u = f?.unidad.producto === producto && f.fase !== "saliendo" ? f.unidad : null;
    let desde: Pose;
    if (u && f!.fase === "viendo" && this.vitrina.objeto) {
      const s = this.vitrina.soltar()!;
      desde = { p: s.p, q: s.q };
      this.cuidado.sanar(0.35);
      this.soltarCerca();
      f!.fase = "saliendo";
      this.av.enMano(null);
      if (!esMuestra(u)) this.vacias.add(u.id);
    } else {
      const c = this.etapa.camara;
      if (u) {
        desde = { p: new Vector3(u.x, u.y, u.z), q: new Quaternion().setFromAxisAngle(ARRIBA, u.giro) };
        this.sacarDeMesa(u);
        if (!esMuestra(u)) this.vacias.add(u.id);
        this.jugador.parar();
        this.ficha = null;
      } else desde = { p: new Vector3(0, -0.1, -0.9).applyMatrix4(c.matrixWorld), q: new Quaternion() };
    }
    for (let i = 0; i < cuantas; i++)
      if (!this.carro.poner(producto, u ? u.variante : 1 + (i % 2), desde, i * 0.14)) {
        this.av.apartada(producto);
        break;
      }
    this.sonido.hojas();
    if (this.llevar.si) this.asomaT = 0;
  }
  /** Ajusta lo que se ve en la bandeja a la cantidad pedida. */
  cuadrar(producto: string, cuantas: number, deMesa = false): void {
    if (!this.tiene(producto)) {
      // las canastas de la chacra vienen con ella: si las trae de otra visita, se bajan ahora
      if (cuantas)
        void this.traerCosas().then(
          () => this.vivo && this.cuadrar(producto, cuantas, deMesa),
          () => undefined,
        );
      return;
    }
    let v = this.carro.visibles(producto);
    while (v > cuantas && (this.aSuMesa(producto) || this.carro.quitar(producto))) v--;
    for (; v < cuantas; v++) {
      if (!this.carro.poner(producto, 1 + (v % 2))) break;
      const u = deMesa ? this.masCerca(this.inv.unidades.filter((q) => q.producto === producto && !this.vacias.has(q.id))) : null;
      if (u) {
        this.sacarDeMesa(u);
        this.vacias.add(u.id);
      }
    }
  }
  private masCerca<T extends Tomable>(L: readonly T[]): T | null {
    const p = this.jugador.p,
      d = (u: T): number => Math.hypot(u.x - p.x, u.z - p.z);
    return L.length ? L.reduce((a, b) => (d(b) < d(a) ? b : a)) : null;
  }
  /** Lo que se devuelve sale de la bandeja y vuela a su mesa: al hueco que dejó o, si ya lo repusieron, a donde están las suyas. */
  private readonly vuelos: { o: Object3D; de: Pose; a: Pose; u: Tomable; t: number; dura: number }[] = [];
  private aSuMesa(producto: string): boolean {
    if (this.enChacra || this.op.quieto) return false;
    const L = this.inv.tomables.filter((u) => u.producto === producto),
      u = this.masCerca(L.filter((q) => this.vacias.has(q.id) && !this.vuelos.some((v) => v.u === q))) ?? this.masCerca(L),
      o = u && this.carro.sacar(producto);
    if (!u || !o) return false;
    this.etapa.escena.attach(o);
    const a = { p: new Vector3(u.x, u.y, u.z), q: new Quaternion().setFromAxisAngle(ARRIBA, u.giro) };
    this.vuelos.push({ o, de: { p: o.position.clone(), q: o.quaternion.clone() }, a, u, t: 0, dura: 0.65 + Math.min(0.85, o.position.distanceTo(a.p) * 0.07) });
    this.sonido.hojas();
    return true;
  }
  private volar(dt: number): boolean {
    if (!this.vuelos.length) return false;
    for (const v of this.vuelos) {
      v.t = Math.min(1, v.t + dt / v.dura);
      const e = entraSale(v.t);
      v.o.position.lerpVectors(v.de.p, v.a.p, e).y += Math.sin(Math.PI * e) * 0.45;
      v.o.quaternion.slerpQuaternions(v.de.q, v.a.q, e);
      if (v.t < 1) continue;
      v.o.removeFromParent();
      if (this.vacias.has(v.u.id)) this.ponerEnMesa(v.u);
      this.sonido.maceta(0.35);
    }
    for (let i = this.vuelos.length; i--; ) if (this.vuelos[i]!.t >= 1) this.vuelos.splice(i, 1);
    return true;
  }
  vaciar(): void {
    this.carro.vaciar();
  }
  /** Camina hasta donde quedó el carro y lo toma. */
  tomarCarro(): void {
    if (this.enChacra) {
      this.chacra!.tomarCarro();
      return;
    }
    const { p: a } = this.aparcado;
    if (a.x > limites.x1 || a.z < limites.z0 || a.z > limites.z1) {
      for (const [id, q] of this.zonas) if (q.conCarro) this.av.sinCarro(id);
      return;
    }
    if (this.llevar.si || this.llevar.cambiando || this.huerto.activo) return;
    const { asidero: p, giro } = this.aparcado;
    this.marcar(p);
    this.jugador.ir(p, { giro }, () => {
      if (this.llevar.tomar()) this.ocupa();
    });
  }
  /** Lo deja y sigue caminando con las manos libres. */
  dejarCarro(): void {
    if (this.enChacra) this.chacra!.dejarCarro();
    else if (this.llevar.dejar(this.carro)) this.ocupa();
  }
  /** Lo que cambia al llevar o no el carro, además del andar. */
  private ocupa(): void {
    const { si } = this.mando;
    this.espejar();
    this.sueltos?.ancho((si ? RADIO : CUERPO) - 0.02);
    this.asomaT = 9;
    this.firma = "";
    this.av.lleva(si);
  }
  irACaja(): void {
    this.salirDelHuerto();
    this.alCerrar(() => {
      const c = plano.caja,
        p = { x: c.x, z: c.z - c.fondo / 2 - 0.06 - RADIO - 0.03 };
      const q = this.llevar.ante(p, Math.PI);
      this.marcar(q);
      this.jugador.ir(q, { giro: Math.PI, mira: -0.22 });
    });
  }
  // ───────── detrás del mostrador
  /** Pasa a atender la caja: el cajero deja su sitio y los clientes vienen de uno en uno. `tapado`: cuándo el fundido ya cubre la vista. */
  async atender(tapado: Promise<unknown>): Promise<void> {
    this.salirDelHuerto();
    await new Promise<void>((r) => this.alCerrar(r));
    // en un equipo modesto los clientes no habían venido todavía
    void this.gente?.traer(["cliente", "clienta"], this.op.recursos).then(() => this.etapa.aligerar());
    await tapado;
    while (this.vivo && this.llevar.cambiando) await siguiente();
    if (!this.vivo) return;
    const j = this.jugador,
      { quieto } = this.op,
      g = this.gente;
    if (this.llevar.si) {
      j.quieto = true;
      this.dejarCarro();
      j.quieto = quieto;
    }
    // el carro se queda donde está, salvo que tape el sitio del cliente
    const c = plano.caja,
      a = this.aparcado.p;
    if (Math.hypot(a.x - c.x, a.z - (c.z - c.fondo / 2 - 0.45)) < 1.5) {
      this.llevar.guardar(NIDO);
      this.espejar();
      this.fijo = false;
    }
    this.venia = { ...j.p, giro: j.giro, mira: j.mira, lejos: this.vista.activa };
    if (this.vista.activa) await this.verLejos(false);
    this.vista.t = 0;
    j.parar();
    j.agachado = false;
    j.baja = 0;
    j.v.x = j.v.z = 0;
    j.sujeto = true;
    this.encuadre();
    this.entrada.caminar = false;
    this.entrada.suelta();
    this.dejarDeSenalar();
    this.lienzo.style.cursor = "";
    this.asomaT = 9;
    this.clientela?.parar();
    if (g) g.fuera = "cajero";
    this.adornos(false);
    this.mostrador ??= new Mostrador(this.moviles, TABLERO, (id, i) =>
      this.tiene(id) ? new Mesh(this.geo(id, 1 + (i % 2), 1), this.inv.materialPlanta) : null,
    );
    this.mostrador.quieto = quieto;
    this.persona?.colocar(...this.parado(), j.cuerpo);
    this.etapa.regulador.pausa(0.8);
    this.cuadro(0, reloj.uT.value);
  }
  /** Vuelve a ser cliente, donde estaba. */
  async dejarDeAtender(tapado: Promise<unknown>): Promise<void> {
    await tapado;
    const q = this.venia,
      j = this.jugador;
    if (!this.vivo || !q) return;
    this.venia = null;
    this.mostrador?.vaciar();
    if (this.gente) this.gente.fuera = null;
    this.clientela?.seguir();
    this.adornos(true);
    this.taparCaja(0, 0);
    this.corre.x = this.corre.y = 0;
    this.etapa.camara.clearViewOffset();
    this.encuadre();
    Object.assign(j.p, { x: q.x, z: q.z });
    j.giro = j.cuerpo = q.giro;
    j.mira = q.mira;
    j.sujeto = false;
    this.entrada.caminar = true;
    this.entrada.suelta();
    this.lienzo.style.cursor = "";
    this.dejarDeSenalar();
    if (q.lejos) await this.verLejos(true, true);
    this.persona?.colocar(...this.parado(), j.cuerpo);
    this.etapa.regulador.pausa(0.8);
    this.cuadro(0, reloj.uT.value);
  }
  /** Su sitio al vender. En vertical, medio paso atrás: caben el cliente y lo que trae. */
  private trasCaja(): void {
    const c = plano.caja,
      j = this.jugador,
      k = lim((this.etapa.camara.aspect - 0.5) / 0.75, 0, 1);
    j.p.x = c.x - 0.02;
    j.p.z = c.z + mezcla(1.15, 0.77, k);
    j.giro = j.cuerpo = 0;
    j.mira = mezcla(-0.22, -0.36, k);
  }
  /** Las macetas de adorno del tablero dejan sitio a lo que traen los clientes. */
  private adornos(si: boolean): void {
    const c = plano.caja;
    plano.decoracion.forEach((d, i) => {
      if (d.x > TABLERO.x0 - 0.15 && d.x < TABLERO.x1 + 0.15 && Math.abs(d.z - c.z) < c.fondo / 2)
        this.inv.lote.ver(this.inv.decoradas[i]!, si);
    });
    this.inv.sombrear();
  }
  private cobrarle(r: Ray, tactil: boolean): void {
    const id = this.mostrador?.bajo(r, tactil);
    if (id) this.av.pasa(id);
    else if (this.gente?.apunta(r, tactil)) this.av.repite();
  }
  /** Los clientes compran por su cuenta mientras quien visita recorre la tienda. */
  private crearClientela(g: Gente): Clientela {
    const L = alcances(this.inv.unidades, g.vecinos.local.sitios),
      cerca = (p: Punto): boolean => Math.hypot(p.x - this.jugador.p.x, p.z - this.jugador.p.z) < 7,
      [x, y, z1, z2] = [plano.caja.x + 0.06, TABLERO.y, TABLERO.cliente, TABLERO.pasado];
    return new Clientela<(typeof L)[number]>(g, this.moviles, {
      alcances: () => L.filter((a) => !this.vacias.has(a.unidad.id) && this.ficha?.unidad !== a.unidad),
      crea: (a) => (this.tiene(a.id) ? new Mesh(this.geo(a.id, a.unidad.variante, 1), this.inv.materialPlanta) : null),
      quita: (a) => {
        this.sacarDeMesa(a.unidad);
        this.vacias.add(a.unidad.id);
      },
      quiere: (q, D) => {
        const c = g.vecinos.local.caja.cliente!,
          id = this.av.quiere(
            q,
            [...new Set(D.map((a) => a.id))].map((id) => {
              const { p } = D.find((a) => a.id === id)!;
              return { id, lejos: Math.hypot(p.x - c.x, p.z - c.z) };
            }),
          ),
          S = D.filter((a) => a.id === id);
        return S[Math.floor(Math.random() * S.length)] ?? null;
      },
      cuenta: (q, id) => this.av.cuenta(q, id),
      dice: (q, texto) => {
        const d = g.donde(q);
        if (d && cerca(d.p)) this.av.comenta(q, texto);
      },
      suena: (que, p) => {
        if (cerca(p)) this.sonido[que === "cobra" ? "cobra" : "lector"]();
      },
      codigo: (a) => this.codigoDe(a.id, a.p),
      compro: (q, id) => this.av.compro(q, id, g.seNota(q) && cerca(g.donde(q)!.p)),
      mesa: { cliente: new Vector3(x, y, z1), pasado: new Vector3(x, y, z2) },
    });
  }
  /** La placa QR de ese producto que está junto a ese punto. */
  private codigoDe(id: string, p: Vector3): Vector3 | null {
    let mejor: Vector3 | null = null,
      menos = 1.8;
    for (const q of codigosDe(this.inv.codigos)) {
      const d = q.id === id ? q.c.distanceTo(p) : Infinity;
      if (d < menos) {
        menos = d;
        mejor = q.c;
      }
    }
    return mejor;
  }
  /** Los clientes que ya llegaron al vivero. */
  clientes(): IdPersona[] {
    return this.gente?.clientes() ?? [];
  }
  llamar(q: IdPersona, llego: () => void): void {
    this.gente?.compra(q, llego);
  }
  /** Le enseña su celular a quien atiende, o lo guarda. */
  muestra(q: IdPersona, si: boolean): void {
    const v = this.gente?.vecinos.de(q);
    if (!v) return;
    v.blanco.copy(this.etapa.camara.position);
    v.gesto = si ? "muestra" : "nada";
  }
  despacha(q: IdPersona): void {
    this.muestra(q, false);
    this.gente?.seVa(q);
  }
  /** Lo que el cliente deja sobre el mostrador; null: se lo lleva. */
  enMostrador(L: readonly Linea[] | null): void {
    if (L) this.mostrador?.poner(L);
    else this.mostrador?.entregar();
  }
  pasados(L: readonly Linea[]): void {
    this.mostrador?.pasados(L);
  }
  /** Cuánto tapa el sistema de ventas a la derecha y abajo: la imagen se corre para centrar lo que se ve. */
  taparCaja(x: number, y: number): void {
    this.tapaCaja = { x, y };
  }
  private correrVista(dt: number): void {
    if (!this.venia) return;
    const q = this.corre,
      { camara: c, ancho: W, alto: H } = this.etapa,
      k = hacia(0.12, dt);
    q.x = mezcla(q.x, this.tapaCaja.x / 2, k);
    q.y = mezcla(q.y, this.tapaCaja.y / 2, k);
    c.setViewOffset(W, H, q.x, q.y, W, H);
  }
  /** Se para frente a una pieza de Cajamarca y avisa al llegar, para que se cuente qué es. */
  verNota(n: IdNota): void {
    this.salirDelHuerto();
    this.alCerrar(() => this.ponerse(this.anteNota(n), () => this.av.nota(n)));
  }
  private anteNota(n: IdNota): Parada {
    const e = this.etapa,
      W = e.ancho,
      H = e.alto;
    return asomarse(
      MIRADOR[n],
      this.lee?.hueco() ?? descubierto(previsto(W, H), W, H),
      e,
      this.jugador,
      this.vista,
      (p) => this.alcanzable(p),
    );
  }
  /** Camina hasta quedar frente a alguien del vivero, que lo espera, y avisa al llegar. */
  hablar(q: IdPersona): void {
    this.salirDelHuerto();
    this.alCerrar(() => {
      const g = this.gente;
      g?.atiende(q);
      const d = g?.donde(q);
      if (!g || !d) return;
      const c = plano.caja;
      let p: Punto = this.llevar.ante({ x: c.x, z: c.z - c.fondo / 2 - 0.09 - RADIO }, Math.PI),
        rumbo = Math.PI;
      if (q !== "cajero") {
        // el lado por el que ya se viene; si ahí no hay sitio, el siguiente alrededor
        const j = this.jugador.p,
          base = Math.atan2(j.x - d.p.x, j.z - d.p.z),
          libre = (a: number): Punto => ({ x: d.p.x + Math.sin(a) * CHARLA, z: d.p.z + Math.cos(a) * CHARLA });
        let a = base;
        for (let k = 0; k < 24; k++) {
          a = base + Math.ceil(k / 2) * (k % 2 ? 1 : -1) * 0.26;
          const c = libre(a);
          if (this.jugador.suelo.holgura(c.x, c.z) >= 0.01) break;
        }
        p = this.alcanzable(libre(a));
        rumbo = Math.atan2(p.x - d.p.x, p.z - d.p.z);
      }
      this.cita = { q, p, giro: rumbo };
      this.ponerse(this.anteQuien(q), () => this.av.charla(q));
    });
  }
  private anteQuien(q: IdPersona): Parada {
    const e = this.etapa,
      W = e.ancho,
      H = e.alto,
      c = this.cita,
      d = this.gente?.donde(q),
      p = c?.p ?? this.jugador.p,
      B = new Vector3(d?.p.x ?? p.x, (d?.ojos ?? 1.5) - 0.2, d?.p.z ?? p.z);
    return pose(
      p,
      c?.giro ?? this.jugador.giro,
      B,
      0.62,
      this.lee?.hueco() ?? descubierto(previsto(W, H), W, H),
      e,
      this.jugador,
      this.vista,
      (x) => this.alcanzable(x),
    );
  }
  /** Termina la conversación: cada quien sigue con lo suyo. */
  despedir(): void {
    this.cita = null;
    this.gente?.suelta();
  }
  /** Alguien dice algo: mueve los labios, y el globo va sobre su cabeza. null: nadie. */
  decir(q: IdPersona | null, texto = ""): void {
    this.hablante = q;
    if (q) this.gente?.dice(q, texto);
  }
  /** Ante qué está parada esa persona. */
  ante(q: IdPersona): string | null {
    return this.gente?.vecinos.de(q)?.puesto?.lugar ?? null;
  }
  private ponerse(f: Parada, llegar: () => void): void {
    this.marcar(f.p);
    this.jugador.ir(f.p, f, llegar);
  }
  /** Lo que se está leyendo y cuánto deja libre su recuadro, que ya se puede medir. La vista se acomoda a él, también al girar el celular. */
  leer(q: Lectura | null): void {
    this.lee = q;
    this.vista.cerca = false;
    this.acomodar();
  }
  /** La persona, si se la ve, quedaría delante de lo que se lee: por eso se mira desde sus ojos. */
  get pegado(): boolean {
    return this.vista.cerca;
  }
  private acomodar(): void {
    const q = this.lee,
      j = this.jugador;
    if (!q) return;
    const f = q.nota ? this.anteNota(q.nota) : this.anteQuien(q.persona!);
    this.vista.cerca = f.cerca;
    if (Math.hypot(f.p.x - j.p.x, f.p.z - j.p.z) > 0.06) j.ir(f.p, f);
    else j.afinar(f.giro, f.mira);
  }
  /** Zona de la pantalla que deja libre la ficha: ahí se encaja la planta. */
  libre(h: Hueco): void {
    this.hueco = h;
    this.vitrina?.ajustar(h);
  }
  girarPlanta(sentido: number): void {
    this.vitrina?.empujar(sentido);
  }
  /** Gira la planta hacia una de sus partes y se acerca. Con null vuelve a verse entera, dando la vuelta despacio. */
  mirarParte(id: string | null, ronda = true): void {
    const s = id ? this.sitios[id] : undefined;
    if (this.ficha?.fase !== "viendo") return;
    this.vitrina.enfocar(
      s ? { p: s.p, rumbo: s.rumbo, inclina: s.inclina, zoom: acerca(this.ficha.unidad.producto, id!) } : null,
    );
    if (!s) this.vitrina.rondar(ronda);
  }
  /** Le hace pasar algo a la planta que se tiene delante, o la cura. */
  enfermar(m: Mal | null): void {
    if (this.ficha?.fase !== "viendo") return;
    if (m) this.vitrina.rondar(false);
    this.cuidado.enfermar(m, this.vitrina.haciaPantalla(2.6));
    this.sonido.hojas();
  }
  probar(p: Prueba | null): void {
    if (this.ficha?.fase === "viendo") this.cuidado.probar(p);
  }
  /** Los puntos siguen a la planta; los que quedan por detrás se apagan. */
  private apuntarPartes(): void {
    const C = this.puntos;
    if (!C) return;
    const si = this.listos && this.vitrina.tapa && this.ficha?.fase === "viendo" && C.dataset.abierta === "true";
    if (C.dataset.listos !== String(si)) C.dataset.listos = String(si);
    if (!si) return;
    const L: { x: number; y: number }[] = [],
      B = [...C.children] as HTMLElement[];
    const lugar = this.vitrina.objeto!.position;
    for (const b of B) {
      const s = this.sitios[b.dataset.p!];
      if (!s) continue;
      this.vitrina.proyectar(mecer(s.p, s.mece, s.fase, lugar, _v), s.rumbo, _s);
      L.push({ x: _s.x, y: _s.y });
      const f = _s.frente > -0.15 ? "si" : "no";
      if (b.dataset.frente !== f) b.dataset.frente = f;
    }
    apartar(L, 40);
    B.forEach((b, i) => {
      b.style.transform = `translate(${L[i]!.x.toFixed(1)}px, ${L[i]!.y.toFixed(1)}px)`;
    });
  }
  /** La planta delante: lo que le pasa, su luz y el agua que le cae. */
  private cuidar(dt: number): void {
    const C = this.cuidado,
      V = this.vitrina;
    if (!V.activa) return;
    if (this.listos && C.paso(dt)) {
      V.ambiente(C.sol.v, C.cielo.v, C.tono.v);
      V.remover(C.contorno(this.aros));
    }
    this.sonido.agua(C.regando);
  }
  /** Con un panel a pantalla completa delante no se dibuja nada. */
  pausar(si: boolean): void {
    if (!this.entrada || si === this.enPausa) return;
    this.enPausa = si;
    this.entrada.activa = !si;
    if (si) {
      this.entrada.suelta();
      this.dejarDeSenalar();
      this.bucle.parar();
    } else {
      this.etapa.regulador.pausa(0.8);
      this.bucle.empezar();
    }
  }

  // ───────── cada fotograma
  private dejarDeSenalar(): void {
    if (this.senaladoDicho) {
      if (this.senalada) this.inv.realzar(this.senalada, false);
      this.senalada = null;
      this.senaladoDicho = null;
      this.av.senala(null);
    }
    this.aroMeta = 0;
    this.firma = "";
  }
  private senalar(): void {
    const q = this.puntero,
      c = this.etapa.camara;
    if (this.huerto.activo) {
      if (!q || this.entrada.pulsando) return;
      const e = this.etapa,
        f = `${q.x},${q.y},${c.position.z.toFixed(3)},${this.huerto.dentro}`;
      if (f !== this.firma) {
        this.firma = f;
        this.lienzo.style.cursor = this.huerto.pasar(rayoDe(c, q.x, q.y, e.ancho, e.alto)) ? "pointer" : "";
      }
      return;
    }
    if (this.venia) {
      const e = this.etapa,
        r = q && !this.entrada.pulsando ? rayoDe(c, q.x, q.y, e.ancho, e.alto) : null,
        id = r && this.mostrador?.bajo(r);
      this.lienzo.style.cursor = id || (r && this.gente?.apunta(r, false)) ? "pointer" : "";
      return;
    }
    if (!q || this.vitrina.activa || this.entrada.pulsando) {
      if (this.senaladoDicho || this.aroMeta) this.dejarDeSenalar();
      return;
    }
    const f = `${q.x},${q.y},${c.position.x.toFixed(3)},${c.position.z.toFixed(3)},${c.rotation.x.toFixed(3)},${c.rotation.y.toFixed(3)},${this.gente?.firma ?? 0}`;
    if (f === this.firma) return;
    this.firma = f;
    const a = this.bajo(q.x, q.y, false),
      b: Bajo = a.cerca ? a : { que: "nada" },
      u = b.que === "planta" ? b.unidad : null;
    const quien = b.que === "persona" ? b.quien : null;
    const e = this.etapa,
      placa = b.que === "mesa" ? placaBajo(this.inv.codigos, rayoDe(c, q.x, q.y, e.ancho, e.alto)) : null,
      dicho = quien
        ? `persona:${quien}`
        : (u?.producto ?? placa ?? (b.que === "nota" ? `nota:${b.nota}` : b.que === "llevada" ? `llevada:${b.producto}` : b.que === "caja" || b.que === "carro" ? b.que : null));
    if (u !== this.senalada) {
      if (this.senalada) this.inv.realzar(this.senalada, false);
      if (u) this.inv.realzar(u, true);
    }
    if (u !== this.senalada || dicho !== this.senaladoDicho) {
      this.senalada = u;
      this.senaladoDicho = dicho;
      this.av.senala(dicho);
    }
    this.lienzo.style.cursor =
      dicho || b.que === "huerto" ? "pointer" : "";
    if (b.que === "piso" && this.entrada.raton === "libre") {
      const d = this.alcanzable(b.p);
      this.aro.position.x = d.x;
      this.aro.position.z = d.z;
      this.aroMeta = 0.5;
    } else this.aroMeta = 0;
    if ((u || quien || placa) && this.etiqueta) {
      if (u) _v.set(u.x, u.y + altoDe(u) + 0.05, u.z);
      else if (quien) this.gente!.sobre(quien, _v);
      if (u || quien) _v.project(c);
      else _v.set((q.x / e.ancho) * 2 - 1, 1 - ((q.y - 14) / e.alto) * 2, 0);
      const x = lim((_v.x * 0.5 + 0.5) * e.ancho, 100, e.ancho - 100),
        y = Math.max(104, (0.5 - _v.y * 0.5) * e.alto);
      this.etiqueta.style.transform = `translate(-50%, -100%) translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`;
    }
  }
  /** Todo lo que hace la gente en este cuadro, y el globo de quien habla. */
  private convivir(dt: number): boolean {
    const g = this.gente,
      u = this.visita,
      zona = this.enChacra ? this.chacra! : null,
      j = zona ? zona.jugador : this.jugador,
      vista = zona ? zona.vista : this.vista,
      c = this.etapa.camara;
    if (!g) return false;
    const yo = zona ? zona.fuera(j.p.x, j.p.z) : j.p,
      g_ = j.cuerpo + (zona?.giro ?? 0),
      x = yo.x + Math.sin(g_) * vista.atras,
      z = yo.z + Math.cos(g_) * vista.atras;
    this.pies.x = x;
    this.pies.z = z;
    if (vista.visible || this.huerto.activo) u.ojos.set(x, 1.55 - BAJA_OJOS * j.baja, z);
    else u.ojos.copy(c.position);
    const k = dt > 0 && u.ojos.distanceTo(this.ojosAntes) < 0.5 ? 1 / dt : 0;
    u.vo.x = (u.ojos.x - this.ojosAntes.x) * k;
    u.vo.z = (u.ojos.z - this.ojosAntes.z) * k;
    this.ojosAntes.copy(u.ojos);
    const f = c.getWorldDirection(_v),
      l = Math.hypot(f.x, f.z) || 1;
    u.mira.x = f.x / l;
    u.mira.z = f.z / l;
    u.p = yo;
    u.r = j.suelo.radio;
    u.v = zona ? { x: 0, z: 0 } : j.v;
    u.meta = zona ? null : j.destino;
    let cambio = this.clientela?.paso(dt, u) ?? false;
    const r = g.paso(dt, u, c, this.vitrina.tapa, vista.t > 0.5 && !this.huerto.activo ? this.pies : null);
    if (!zona && (r.x || r.z) && !j.sujeto && !this.llevar.cambiando) j.suelo.mover(j.p, r, 1);
    if (this.clientela?.colocar(dt)) cambio = true;
    const G = this.globo;
    if (!G) return cambio;
    const q = this.hablante,
      ve =
        q !== null &&
        !this.vitrina.activa &&
        g.sobre(q, _v) &&
        (_v.project(c), _v.z < 1 && Math.abs(_v.x) < 1.05 && _v.y < 1.6 && _v.y > -1);
    if (G.dataset.abierto !== String(ve)) G.dataset.abierto = String(ve);
    if (!ve) return cambio;
    const e = this.etapa,
      m = Math.min(150, e.ancho / 2 - 12),
      X = (_v.x * 0.5 + 0.5) * e.ancho,
      Y = lim((0.5 - _v.y * 0.5) * e.alto, this.venia ? 84 : 150, e.alto - 40),
      cx = lim(X, m + 8, e.ancho - m - 8);
    G.style.transform = `translate(-50%, -100%) translate(${cx.toFixed(1)}px, ${Y.toFixed(1)}px)`;
    G.style.setProperty("--pico", `${lim(X - cx, -m + 24, m - 24).toFixed(1)}px`);
    return cambio;
  }
  private cuadro(dt: number, t: number): void {
    if (this.etapa.perdido) return;
    this.etapa.alDia();
    const e = this.etapa,
      j = this.jugador,
      c = e.camara;
    this.n++;
    const { agachado } = this.quien;
    if (agachado !== this.dichoAgachado) this.av.agachado((this.dichoAgachado = agachado));
    reloj.uT.value = this.op.quieto ? 0 : t;
    if (!this.op.quieto) this.inv.paisaje.paso(dt, c);
    this.moverRejas(dt);
    this.enfocar();
    const { x: cx, z: cz } = this.carro.grupo.position;
    viva.uCarro.value.set(cx, cz, Math.sin(this.carro.giro), Math.cos(this.carro.giro));
    if (this.enChacra) {
      this.chacra!.cuadro(dt, this.entrada.ejes());
      /* al caminar, lo que queda en el centro cambia aunque el ratón no se mueva */
      if (this.puntero && this.entrada.raton !== "libre" && this.n % 3 === 0)
        this.lienzo.style.cursor = this.chacra!.pasar(rayoDe(c, this.puntero.x, this.puntero.y, e.ancho, e.alto));
      const j = this.chacra!.jugador,
        q = j.p;
      this.oirCanal(new Vector3(q.x, 0, q.z).applyMatrix4(this.chacra!.base), j.giro + this.chacra!.giro);
      this.cruzar();
      return;
    }
    j.bajar(dt);
    if (!this.llevar.paso(dt)) j.paso(dt, this.entrada.ejes());
    this.atajar();
    this.cuidar(dt);
    this.vitrina.paso(dt);
    if (this.ficha?.fase === "saliendo" && !this.vitrina.activa) this.terminar();
    j.camara(c);
    this.verse(dt);
    this.vista.paso(c, j, ...this.parado(), dt);
    this.asomar(dt);
    const h = this.huerto;
    h.vista(c, dt);
    this.correrVista(dt);
    if (!this.venia) this.chacra?.centrar(dt);
    c.updateMatrixWorld();
    this.carro.lejos = this.vista.t;
    const crece = h.paso(dt);
    let cambio = this.moverCarro(dt) || (h.activo && crece);
    if (this.seguir(dt)) cambio = true;
    if (this.volar(dt)) cambio = true;
    if (this.mostrador?.paso(dt)) cambio = true;
    if (this.sueltos && this.moverSueltas(dt)) cambio = true;
    if (crece && !h.activo && this.n % 40 === 0) this.inv.sombrear();
    if (this.convivir(dt)) cambio = true;
    if (!this.vitrina.tapa) {
      if (this.celu === "camara") this.enfocarCodigo(dt);
      else this.senalar();
      this.inv.lote.detallar(c.position, e.perfil.lod);
      this.animarAros(dt);
      if (cambio) this.sombrearMoviles();
      this.gente?.sombrear(e.r, c);
      h.etiquetar(c, e.ancho, e.alto);
    } else if (cambio) this.carro.sucia = true;
    if (this.n % 30 === 0) this.revisar();
    e.r.info.reset();
    if (!this.vitrina.tapa) {
      e.ocultas.todo();
      this.inv.canal.reflejar(e.r, e.escena, c);
      e.pintar(e.escena, c);
    }
    this.vitrina.dibujar();
    this.apuntarPartes();
    this.guiar();
    this.cruzar();
  }
  /** El agua del canal se oye más cuanto más cerca, y por el lado en que está. */
  private oirCanal(p: { x: number; z: number }, g: number): void {
    const dx = lim(p.x, CANAL.x0, CANAL.x1) - p.x,
      dz = (CANAL.z0 + CANAL.z1) / 2 - p.z,
      d = Math.hypot(dx, dz);
    this.sonido.arroyo(1 / (1 + (d / 1.5) ** 2), d > 0.1 ? (dx * Math.cos(g) - dz * Math.sin(g)) / d : 0);
  }
  /** El carro quieto suma su sombra a la de la sala, que solo se rehace cuando deja de moverse lo que lleva. */
  private fijarCarro(cambia: boolean): void {
    const solo = this.mando.guardado;
    if (solo && (cambia || !this.fijo)) this.asienta = true;
    else if (solo ? this.asienta : this.fijo) {
      this.carro.fijar(solo);
      this.inv.sombrear();
      this.asienta = false;
    }
    this.fijo = solo;
  }
  /** Con los propios ojos: si se ve el cuerpo y desde dónde. */
  private verse(dt: number): void {
    const j = this.jugador,
      ocupado = this.vitrina.activa || this.huerto.activo,
      libre = !ocupado && this.vista.t === 0 && !this.lee && (this.llevar.guardado || !j.andando);
    j.compas = this.persona?.grupo.visible ? this.persona.compas : null;
    this.propio.paso(this.etapa.camara, j, ...this.parado(), dt, libre, !ocupado);
  }
  private susurro = 0;
  private hojosas: { x: number; z: number; r: number }[] | null = null;
  /** Las hojas suenan al pasar entre ellas. */
  private susurrar(dt: number): void {
    const j = this.jugador;
    this.susurro -= dt;
    if (this.susurro > 0 || j.rapidez < 0.3 || this.vitrina.activa) return;
    this.susurro = 0.1;
    this.hojosas ??= this.inv.hojosas();
    const [x, z] = this.parado();
    if (!this.hojosas.some((h) => Math.hypot(h.x - x, h.z - z) < h.r + 0.24)) return;
    this.susurro = 0.5;
    this.sonido.hojas();
  }
  /** Las hojas se apartan de quien camina y de la carretilla. */
  private rozarse(x: number, z: number, dt: number): void {
    const c = this.carro,
      { x: cx, z: cz } = c.grupo.position,
      { mx, mz } = this.aparcado.m,
      largo = mz - mx,
      [sx, sz] = [Math.sin(c.giro) * largo, Math.cos(c.giro) * largo];
    rozar(x, z, dt, !this.vitrina.activa, [-1, 1].map((l) => ({ x: cx + sx * l, z: cz + sz * l, r: mx, alto: 0.4, mece: false })));
  }
  /** Mueve a la persona cuando se la ve. Devuelve si cambió algo de su sombra. */
  private seguir(dt: number): boolean {
    const p = this.persona,
      v = this.vista,
      j = this.jugador,
      c = this.carro;
    this.rozarse(...this.parado(), dt);
    this.susurrar(dt);
    if (!p) return false;
    const antes = p.grupo.visible;
    // al salir de los ojos el cuerpo se desvanece un instante, mientras la cámara lo atraviesa
    const yo = v.t < 0.12,
      propia = yo ? this.propio.ve * (1 - suave(0, 0.1, v.t)) : 0,
      ve = v.visible || propia > 0.01;
    p.grupo.visible = ve;
    viva.uPersona.value.z = ve ? 1 : 0;
    if (!ve) return antes;
    const [x, z] = yo ? [this.propio.x, this.propio.z] : this.parado();
    viva.uPersona.value.x = x;
    viva.uPersona.value.y = z;
    p.opacidad = yo ? propia : v.opacidad;
    p.paso(dt, {
      x,
      z,
      giro: j.cuerpo,
      mira: j.giro,
      cabeceo: j.mira,
      cuclillas: j.baja,
      ...this.conCelular(p, x, z, yo, dt),
      ojos: yo ? this.etapa.camara : undefined,
      ...(this.llevar.empuja ? { manijas: c.asas() } : {}),
      empuja: this.llevar.empuja && (j.rapidez > 0.06 || Math.abs(j.w) > 0.12 || c.levantada > 0.3),
    });
    enMano(this.cel, p, this.manosCel[0], yo ? 0 : this.manosCel[0].k);
    return p.sucia || !antes;
  }
  /** La mano que lleva el celular, y la mirada puesta en él. Con los propios ojos no hace falta: lo que se ve es su pantalla. */
  private conCelular(p: Persona, x: number, z: number, yo: boolean, dt: number): Partial<Postura> {
    const m = this.manosCel[0],
      j = this.jugador;
    muelle(this.celK, this.celu && !yo ? 1 : 0, 8, dt);
    m.k = lim(this.celK.p, 0, 1);
    if (m.k < 0.01) return {};
    ANTE_EL_PECHO(p.reposo("brazoD").y - BAJA_OJOS * 0.8 * j.baja, _cel);
    _cel.applyAxisAngle(ARRIBA, j.cuerpo);
    _cel.x += x;
    _cel.z += z;
    p.articulacion("cabeza", _ojos).y += 0.08;
    sostener(m, _cel, _ojos);
    return { manos: this.manosCel, mira: j.cuerpo, cabeceo: -0.5 };
  }
  /** Sombra de lo que se mueve: el carro, y dentro del huerto también las matas y las herramientas. */
  private sombrearMoviles(): void {
    const r = this.etapa.r,
      p = this.jugador.p,
      h = this.huerto,
      q = this.persona?.grupo.visible ? this.persona : null;
    q?.enSombra(true);
    if (h.activo) {
      h.enSombra(true);
      this.sombraHuerto.dibujar(r, this.moviles, CENTRO_HUERTO.x, CENTRO_HUERTO.y, CENTRO_HUERTO.z);
      h.enSombra(false);
    } else if (this.ruedan) this.sombraHuerto.dibujar(r, this.moviles, p.x, 0.5, p.z);
    else if (q && this.sombraLejos) {
      const g = this.jugador.cuerpo,
        a = 0.28 * this.llevar.e;
      this.sombraLejos.dibujar(r, this.moviles, p.x + Math.sin(g) * a, 0.72, p.z + Math.cos(g) * a);
    } else {
      const c = this.venia ? plano.caja : this.carro.grupo.position;
      if (this.venia) this.sombraViva.dibujar(r, this.moviles, c.x, 1.1, c.z);
      else this.sombraViva.dibujar(r, this.moviles, c.x, 0.5, c.z);
    }
    q?.enSombra(false);
  }
  /** Al echar una planta la vista baja un momento para verla caer en la bandeja. */
  private asomar(dt: number): void {
    this.asomaT += dt;
    const baja = this.asomaT < 1.3 && !this.op.quieto;
    this.asomaK = mezcla(this.asomaK, baja ? 1 : 0, hacia(baja ? 0.17 : 0.32, dt));
    if (this.asomaK < 0.001) {
      this.asomaK = 0;
      return;
    }
    const r = this.etapa.camara.rotation;
    r.x = mezcla(r.x, Math.min(r.x, -0.7), this.asomaK * (1 - this.vista.t));
  }
  private animarAros(dt: number): void {
    const a = this.aro,
      m = this.marca;
    a.material.opacity = mezcla(a.material.opacity, this.aroMeta, hacia(0.06, dt));
    a.visible = a.material.opacity > 0.01;
    this.marcaT = Math.min(1, this.marcaT + dt / 0.7);
    m.visible = this.marcaT < 1;
    m.material.opacity = (1 - this.marcaT) * 0.85;
    m.scale.setScalar(1 + this.marcaT * 0.9);
  }
  /**
   * Las macetas del piso. Quietas son parte de la sala; al empujarlas pasan a ser objetos sueltos con su sombra en la viva, y al parar vuelven.
   * Así la sombra de toda la sala se rehace dos veces y no en cada fotograma. Devuelve si cambió la sombra viva.
   */
  private moverSueltas(dt: number): boolean {
    const s = this.sueltos!,
      p = this.jugador.p,
      L = this.inv.lote;
    if (!s.mover(dt, p.x, p.z)) return false;
    if (s.golpe > 0.5) this.sonido.maceta(lim(s.golpe / 3, 0.1, 0.8));
    const v = s.despierto;
    if (!v && !this.ruedan) return false;
    if (v)
      this.rodando.forEach((m, i) => {
        if (s.leer(i, _pose)) {
          m.position.copy(_pose.p);
          m.quaternion.copy(_pose.q);
        }
      });
    if (v !== this.ruedan) {
      this.ruedan = v;
      this.inv.sueltas.forEach((pieza, i) => {
        this.rodando[i]!.visible = v;
        if (!v && s.leer(i, _pose)) L.pon(pieza, _m.compose(_pose.p, _pose.q, UNO));
        L.ver(pieza, !v);
      });
      this.inv.sombrear();
    }
    return true;
  }
  /** Dos veces por segundo: ¿está frente a la caja?, y reponer mesas y macetas cuando nadie mira. */
  private revisar(): void {
    const p = this.llevar.alcance,
      c = plano.caja,
      en = Math.abs(p.x - c.x) < c.ancho / 2 + 0.35 && p.z < c.z && p.z > c.z - c.fondo / 2 - 1.6;
    if (en !== this.enCaja) {
      this.enCaja = en;
      this.av.enCaja(en);
    }
    /* el bancal dio paso a la entrada de la Costa */
    const ch = false as boolean;
    if (ch !== this.cercaHuerto) {
      this.cercaHuerto = ch;
      this.av.cercaHuerto(ch);
    }
    const cc: IdNota | null = ch
      ? null
      : p.z > 3.2 && p.x > 7 && p.x < 9.9
        ? "caballito"
        : p.z > 3.2 && p.x > 10.5 && p.x < 12.9
          ? "kene"
          : null;
    if (cc !== this.junto) {
      this.junto = cc;
      this.av.cerca(cc);
    }
    if (this.gente) {
      const q = this.huerto.activo || this.venia ? null : this.gente.junto(p, this.jugador.cuerpo);
      if (q !== this.vecino) {
        this.vecino = q;
        this.av.junto(q);
      }
      // la tarjeta tarda un instante en abrirse al llegar: solo se despide si de verdad nadie conversa
      if (!this.gente.con || this.lee?.persona || this.jugador.andando) this.callados = 0;
      else if (++this.callados > 2) this.despedir();
    }
    this.oirCanal(p, this.jugador.giro);
    for (const id of this.vacias) {
      const u = this.inv.unidades[id]!;
      if (this.ficha?.unidad !== u && !this.vuelos.some((v) => v.u === u) && Math.hypot(u.x - p.x, u.z - p.z) > 1.6 && !this.seVe(u.x, u.y + 0.2, u.z))
        this.ponerEnMesa(u);
    }
    const S = plano.sala;
    if (this.sueltos)
      for (let i = 0; i < this.inv.sueltas.length; i++)
        if (this.sueltos.perdido(i, S.x0, S.x1, S.z0, S.z1)) this.sueltos.recoger(i);
  }
  private seVe(x: number, y: number, z: number): boolean {
    _v.set(x, y, z).project(this.etapa.camara);
    return _v.z < 1 && Math.abs(_v.x) < 1.4 && Math.abs(_v.y) < 1.4;
  }
  estadisticas(): Estadisticas {
    const b = this.bucle,
      n = Math.min(b.n, 120),
      i = this.etapa.r.info.render;
    let s = 0,
      c = 0;
    for (let k = 1; k <= n; k++) {
      s += b.ms[(b.n - k) % 240]!;
      c += b.cpu[(b.n - k) % 240]!;
    }
    return {
      fps: n ? (1000 * n) / s : 0,
      tope: this.etapa.regulador.impuesto > 0,
      ms: n ? s / n : 0,
      cpu: n ? c / n : 0,
      llamadas: i.calls,
      triangulos: i.triangles,
      ancho: this.lienzo.width,
      alto: this.lienzo.height,
      perfil: this.etapa.perfil.nombre,
    };
  }
  destruir(): void {
    this.vivo = false;
    this.bucle.destruir();
    this.entrada?.destruir();
    this.sonido.destruir();
    this.sueltos?.destruir();
    this.carro?.destruir();
    this.soltarCerca();
    this.texturas.destruir();
    this.vitrina?.destruir();
    this.cuidado.destruir();
    this.ensayo?.dispose();
    this.sombraViva?.destruir();
    this.sombraHuerto?.destruir();
    this.sombraLejos?.destruir();
    this.persona?.destruir();
    this.gente?.destruir();
    this.huerto?.destruir();
    for (const q of this.zonas.values()) q.destruir();
    this.inv?.lote.destruir();
    this.etapa.destruir();
  }
}
