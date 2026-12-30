import {
  Box3,
  type BufferGeometry,
  Color,
  Group,
  HalfFloatType,
  type Material,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  type MeshStandardMaterial,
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
import { placaBajo } from "@motor/etiquetas";
import { Mostrador } from "@motor/mostrador";
import { asomarse, type Parada, pose } from "@motor/encuadre";
import { apartar, descubierto, previsto } from "@motor/recuadro";
import { TexturasCerca } from "@motor/cerca";
import type { Nivel } from "@motor/calidad";
import { distancia, type Punto, rect, Suelo } from "@motor/choques";
import type { Linea } from "@motor/dinero";
import { Entrada, type Palanca } from "@motor/entrada";
import { Etapa, TONOS } from "@motor/etapa";
import { Bandeja, type CajaFija, cargarFisica, type Pose, Sueltos } from "@motor/fisica";
import { Jugador } from "@motor/jugador";
import { VistaLejos } from "@motor/lejos";
import { Clientela } from "@motor/clientela";
import { Gente } from "@motor/gente";
import type { Compra } from "@motor/ventas/compra";
import { Persona } from "@motor/persona";
import { Propio } from "@motor/propio";
import type { Visitante } from "@motor/vecinos";
import { matriz } from "@motor/lote";
import { materialPieza, reloj, viva } from "@motor/materiales";
import { abrirPaquete, type Malla } from "@motor/paquete";
import { Rejilla } from "@motor/ruta";
import { Selector } from "@motor/seleccion";
import { hacia, lim, mezcla, suave } from "@motor/suave";
import { type Hueco, Vitrina } from "@motor/vitrina";
import { SombraViva } from "@motor/viva";
import encaje from "../datos/encaje.json";
import type { IdNota } from "../datos/notas";
import type { IdPersona } from "../datos/personas";
import {
  BANCA,
  cajas,
  equipoDe,
  frenteA,
  frenteCaja,
  frenteEquipo,
  type IdEquipo,
  JUNTO,
  limites,
  medidas,
  MIRADOR,
  moduloDe,
  muebles,
  obstaculos,
  PILA,
  pila,
  plano,
  poseEquipo,
  CUERPO,
  NIDO,
  PARQUEO,
  RADIO,
  type Unidad,
} from "../datos/plano";
import { type Categoria, producto } from "../datos/productos";
import { TABLERO } from "../datos/tablero";
import { cabeEnCaja } from "../turno";
import { Carrito, forma } from "./carrito";
import { alcances, local } from "./local";
import { type EstadoMesa, Mesa, type OrdenMesa } from "./mesa";
import type { Escena } from "../mesa/clase";
import { apuntar, type Bajo, EQUIPOS, rayoDe } from "./punteria";
import { SonidoTaller } from "./sonido";
import { Taller } from "./taller";
import { aire, topes } from "./topes";

/** Lo que el mundo cuenta a la interfaz. */
export interface Avisos {
  avance(parte: number): void;
  /** la persona tocó un producto: hay que abrir su ficha */ eligio(producto: string): void;
  /** tocó fuera, se fue caminando o pulsó Escape: hay que cerrar la ficha */ pideCerrar(): void;
  /** ya la tiene enfrente y puede girarla; null al dejarla */ enMano(producto: string | null): void;
  enCaja(si: boolean): void;
  /** pulsó la tecla para tomar o dejar el carrito */ pideCarro(): void;
  /** tiene o no el carrito en las manos */ lleva(si: boolean): void;
  /** tocó el mostrador */ tocoCaja(): void;
  /** vendiendo: tocó un producto que falta pasar */ pasa(producto: string): void;
  /** vendiendo: tocó al cliente */ repite(): void;
  /** la persona se movió por su cuenta */ seMovio(): void;
  palanca(p: Palanca | null): void;
  /** un producto, o `equipo:` y su nombre */ senala(q: string | null): void;
  /** ya no cabía en el carrito */ apartada(producto: string | null): void;
  perdido(): void;
  /** está a un paso de la mesa de armado */ cercaMesa(si: boolean): void;
  tocoMesa(): void;
  /** cómo va el armado; null al salir */ mesa(e: EstadoMesa | null): void;
  /** en la clase, encajó la pieza que tocaba */ puso(c: Categoria): void;
  /** no se pudo traer el equipo de práctica */ sinPiezas(): void;
  tocoEquipo(e: IdEquipo): void;
  /** ya está frente a él */ equipo(e: IdEquipo): void;
  tocoNota(n: IdNota): void;
  nota(n: IdNota): void;
  /** el panel que tiene a un paso */ cerca(n: IdNota | null): void;
  tocoPersona(q: IdPersona): void;
  /** ya está frente a ella y puede conversar */ charla(q: IdPersona): void;
  /** alguien de la tienda lo saluda */ saluda(q: IdPersona): void;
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
  /** a quién tiene a un paso */ junto(q: IdPersona | null): void;
  /** pulsó V */ pideVista(): void;
  /** desde dónde se está mirando; `espera` mientras se trae a la persona */ vista(
    lejos: boolean,
    espera: boolean,
  ): void;
}
/** Lo que se está leyendo, y cuánto deja libre su recuadro. */
export type Lectura = { hueco(): Hueco } & (
  | { nota: IdNota; equipo?: undefined; persona?: undefined }
  | { nota?: undefined; equipo: IdEquipo; persona?: undefined }
  | { nota?: undefined; equipo?: undefined; persona: IdPersona }
);
export interface Opciones {
  nivel: Nivel;
  quieto: boolean;
  sonido: boolean;
  /** empezar en tercera persona */ lejos: boolean;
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
/** Texturas propias de la pieza elegida: se bajan al ir hacia ella y se sueltan al cerrar la ficha. */
interface Cerca {
  producto: string;
  color: Promise<Blob>;
  relieve: Promise<Blob>;
  libres: (() => void)[];
}
/** Producto elegido: primero se camina hasta él y después se toma del estante. `de`: de dónde sale cuando no es su sitio. */
interface Ficha {
  unidad: Unidad;
  fase: "yendo" | "viendo" | "saliendo";
  de: Pose | null;
}

const ALTO = 1.66,
  ATRAS = 0.72,
  ALCANCE = 2.6,
  MIRA_ESTANTE = -0.24,
  /** del centro del carrito a los ojos de la persona */ PERSONA = 0.54,
  /** del centro del carrito a quien se le habla */ CHARLA = 1.13;
/** Detrás del mostrador se mira a los lados, no a la espalda. */
const VENTA = { giro: 1, abajo: -0.95, arriba: 0.25 };
/** Cuánta luz deja pasar el «ojo»: en la sala, de cara a un estante y en la ficha. */
const LUZ = { sala: 1.25, estante: 1.6, mesa: 1.65, vitrina: 1.12 };
/** Giro con el que cada clase de pieza enseña su mejor lado en la ficha. */
const CARA: Record<Categoria, number> = {
  cpu: -0.3,
  placa: -0.3,
  ram: -0.3,
  frio: -0.4,
  gpu: -0.3,
  disco: -0.25,
  fuente: -0.4,
  gabinete: -0.25,
};
const REALCE = 1.38,
  ARRIBA = new Vector3(0, 1, 0),
  UNO = new Vector3(1, 1, 1),
  CENTRO_MESA = new Vector3(plano.mesa.x - 0.1, 1.0, plano.mesa.z);
const EJE: Record<string, Vector3> = { x: new Vector3(1, 0, 0), y: ARRIBA, z: new Vector3(0, 0, 1) },
  GIROS = encaje.giros as unknown as Record<string, { p: number[]; eje: string }[]>;
const siguiente = (): Promise<unknown> => new Promise((r) => requestAnimationFrame(r));
const _v = new Vector3(),
  _m = new Matrix4(),
  _q = new Quaternion(),
  _c = new Color(),
  _pose: Pose = { p: new Vector3(), q: new Quaternion() };

/** La tienda en marcha: une lo que hace la persona (caminar, tocar, elegir, armar) con lo que se ve. */
export class Mundo {
  readonly etapa: Etapa;
  readonly jugador: Jugador;
  readonly bucle: Bucle;
  readonly sonido = new SonidoTaller();
  /** etiqueta HTML que sigue a lo señalado */ etiqueta: HTMLElement | null = null;
  /** lo que dice alguien, sobre su cabeza */ globo: HTMLElement | null = null;
  /** los botones de la clase: cada uno va sobre lo que señala su `data-p` */ puntos: HTMLElement | null = null;
  mesa!: Mesa;
  private readonly suelo = new Suelo(limites, obstaculos(), RADIO);
  private readonly rejilla = new Rejilla(this.suelo);
  /** el carro donde se quedó */ private readonly aparcado = new Aparcado(PARQUEO, NIDO, ATRAS);
  private readonly solo = new Suelo(limites, [...obstaculos(), ...this.aparcado.obs], CUERPO);
  /** el carro, que se toma solo cuando se quiere */ private readonly llevar: Llevar;
  /** el carro está quieto, y falta sumar su sombra a la de la sala */ private fijo = false;
  private asienta = false;
  private readonly selector = new Selector();
  private readonly moviles = new Scene();
  private taller!: Taller;
  private entrada!: Entrada;
  private vitrina!: Vitrina;
  private sombraViva!: SombraViva;
  private sombraGrande!: SombraViva;
  private carro!: Carrito;
  private sueltos: Sueltos | null = null;
  /** cajas de la pila en movimiento */ private readonly rodando: Mesh[] = [];
  private ruedan = false;
  private golpeT = 0;
  private readonly vista = new VistaLejos(aire, topes(), PERSONA);
  private persona: Persona | null = null;
  private readonly propio = new Propio();
  private trae: Promise<Persona | null> | null = null;
  private archivos: Promise<[Map<string, Malla>, Texture, Texture, Map<string, Malla>, Texture, Texture]> | null = null;
  private sombraLejos: SombraViva | null = null;
  private readonly muestras = new Map<string, Unidad>();
  private vivo = true;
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
  private readonly luces = { value: 0 };
  private materialVitrina!: MeshStandardMaterial;
  /** el mismo, con las texturas propias de la pieza */ private materialCerca!: MeshStandardMaterial;
  private readonly deLejos: [Texture, Texture][] = [];
  private readonly texturas: TexturasCerca;
  private cerca: Cerca | null = null;
  private rotores: { o: Object3D; base: Quaternion; eje: Vector3 }[] = [];
  private vueltas = 0;
  private puntero: { x: number; y: number } | null = null;
  private firma = "";
  private senalada: string | null = null;
  private quitaRealce: (() => void) | null = null;
  private aro!: Mesh<RingGeometry, MeshBasicMaterial>;
  private aroMeta = 0;
  private marca!: Mesh<RingGeometry, MeshBasicMaterial>;
  private marcaT = 1;
  private asomaT = 9;
  private asomaK = 0;
  private n = 0;
  private enCaja = false;
  private cercaMesa = false;
  private junto: IdNota | null = null;
  private enPausa = false;
  private yendoMesa = false;
  private sobrePieza = false;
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
      giro: plano.inicio.giro,
      alto: ALTO,
      atras: ATRAS,
      inclina: -0.2,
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
  /** En vertical se abre el ángulo para que quepan los estantes de los lados. */
  private lee: Lectura | null = null;
  private encuadre = (): void => {
    const c = this.etapa.camara,
      k = lim((c.aspect - 0.5) / 0.75, 0, 1),
      J = this.jugador,
      igual = J.mira === J.op.inclina;
    c.fov = mezcla(this.venia ? 86 : 76, 62, k);
    if (this.mesa) this.mesa.base = c.fov;
    c.updateProjectionMatrix();
    J.op.inclina = mezcla(-0.13, -0.2, k);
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
      todo = Taller.cargar(e, this.op.recursos, baja);
    if (conPersona) this.bajarPersona(baja).catch(() => undefined);
    cargarFisica().catch(() => undefined);
    const T = (this.taller = await todo);
    if (!this.vivo) return;
    r.toneMapping = TONOS.vivo!;
    r.toneMappingExposure = LUZ.sala;
    r.setClearColor(0x6d6459);
    for (const u of T.unidades) {
      if (u.muestra) this.muestras.set(u.producto, u);
      this.selector.pon(
        u.id,
        u.muestra ? T.rec.piezas.get(`${u.producto}_2`)!.geo : this.geoCaja(u.producto),
        matriz(u.x, u.y, u.z, u.giro),
      );
    }
    plano.equipos.forEach((q, i) => {
      const o = poseEquipo(q);
      this.selector.pon(EQUIPOS + i, T.rec.piezas.get(`equipo-${q.id}_2`)!.geo, _m.compose(o.p, o.q, UNO).clone());
    });
    this.jugador.camara(e.camara);
    e.camara.updateMatrixWorld();
    T.sombrear();
    // luz de relleno y reflejos: una vista de la propia sala, tomada una vez
    const lineal = new WebGLRenderTarget(4, 4, { type: HalfFloatType });
    await this.compilar(e.escena, lineal);
    const entorno = e.capturarEntorno(T.ojo);
    lineal.dispose();
    e.escena.environment = entorno;
    if (!this.vivo) return;
    this.av.avance(0.92);
    const sol = new Vector3(...plano.sol),
      { tex, carrito } = T.rec;
    this.sombraViva = new SombraViva(sol);
    this.sombraGrande = new SombraViva(sol, 1.45, e.perfil.ligera ? 1024 : 1536);
    this.vitrina = new Vitrina(e, sol, entorno, 0x1d1f23);
    this.vitrina.lente = 1.9;
    this.vitrina.quieto = this.op.quieto;
    this.materialVitrina = materialPieza({ map: tex.piezas_albedo!, nra: tex.piezas_nra!, luces: this.luces });
    {
      const [map, nra] = [tex.piezas_albedo!, tex.piezas_nra!].map((t) => {
        const c = t.clone();
        c.channel = 1;
        return c;
      }) as [Texture, Texture];
      this.deLejos.push([map, nra]);
      this.materialCerca = materialPieza({ map, nra, luces: this.luces });
    }
    this.carro = new Carrito(
      carrito,
      [tex.chapa_albedo!, tex.chapa_nra!],
      T.materialCaja,
      (p) => this.geoCaja(p),
      this.jugador.giro,
    );
    this.carro.quieto = this.op.quieto;
    this.carro.alCaer = (f) => this.sonido.caja(f);
    this.moviles.add(this.carro.grupo);
    e.escena.add(this.moviles);
    this.mesa = new Mesa(
      e.escena,
      this.moviles,
      T,
      (p) => this.deCerca(p),
      this.sonido,
      {
        cambio: (m) => this.av.mesa(m),
        sombra: () => (this.carro.sucia = true),
        puso: (c) => this.av.puso(c),
        sinPiezas: () => this.av.sinPiezas(),
      },
      e.r,
    );
    this.mesa.quieto = this.op.quieto;
    this.mesa.base = e.camara.fov;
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
    this.gente = new Gente(e, local(T.unidades, this.aparcado.obs), sol);
    this.aparcado.siguen(this.gente.vecinos.rejilla);
    this.aparcado.alMover = () => this.gente?.vecinos.repensar();
    this.gente.vecinos.quieto = this.op.quieto;
    this.gente.vecinos.alSaludar = (v) => this.av.saluda(v.id as IdPersona);
    this.clientela = this.crearClientela(this.gente);
    T.sombrear();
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
    const { nombre, tactil } = this.etapa.perfil;
    const llegan = this.gente?.traer(
      nombre === "baja" || tactil ? ["asesora", "cajero"] : ["asesora", "cajero", "cliente", "clienta"],
      this.op.recursos,
    );
    this.etapa.aligerar();
    void llegan?.then(() => this.etapa.aligerar());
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
  /** Deja listo lo que se usará después, para que la primera ficha no dé un tirón. */
  private async calentar(): Promise<void> {
    const m = this.paraVitrina("gabinete-m").o;
    m.add(this.paraVitrina("ryzen-5", undefined, this.materialCerca).o);
    const c = new Mesh(this.geoCaja("ryzen-5"), this.taller.materialCaja);
    c.receiveShadow = true;
    c.visible = true;
    const s = this.mesa.muestras(),
      g = this.gente!.muestra();
    g.p.colocar(this.jugador.p.x + 2, 0, 0);
    g.p.paso(0, { x: this.jugador.p.x + 2, z: 0, giro: 0, mira: 0, cabeceo: 0 });
    this.vitrina.escena.add(m);
    this.moviles.add(c, ...s.moviles);
    this.etapa.escena.add(...s.escena, g.casa);
    await this.compilar(this.etapa.escena, null);
    try {
      await this.etapa.r.compileAsync(this.vitrina.escena, this.etapa.camara);
    } catch {
      /* se compilará al usarla */
    }
    const A = [this.aro, this.marca],
      { x, z } = this.jugador.p;
    // las sombras van primero: mientras no existan, la gráfica se niega a dibujar lo que las recibe
    await siguiente();
    for (const q of [this.sombraViva, this.sombraGrande]) q.dibujar(this.etapa.r, this.moviles, x, 0.55, z);
    await siguiente();
    this.gente!.ensayar(this.etapa.r, g);
    for (const a of A) a.visible = true;
    await siguiente();
    this.etapa.ensayar(this.etapa.escena);
    for (const a of A) a.visible = false;
    g.casa.removeFromParent();
    this.vitrina.escena.remove(m);
    this.vitrina.ensayar(m);
    this.moviles.remove(c, ...s.moviles);
    this.etapa.escena.remove(...s.escena);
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
    if (v && !this.vista.visible) this.persona!.colocar(...this.parado(), this.jugador.cuerpo);
    this.vista.activa = this.jugador.lejos = v;
    if (deGolpe && v) this.vista.t = 1;
    this.firma = "";
    this.av.vista(v, false);
  }
  /** Con menos movimiento se llega de un salto. */
  calmar(si: boolean): void {
    this.op.quieto = this.jugador.quieto = si;
    if (this.vitrina) this.vitrina.quieto = si;
    if (this.carro) this.carro.quieto = si;
    if (this.mesa) this.mesa.quieto = si;
    if (this.gente) this.gente.vecinos.quieto = si;
    if (this.mostrador) this.mostrador.quieto = si;
  }
  /** Dónde pisa la persona: detrás del carrito. */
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
        L = S.x1 - S.x0 + 2,
        A = S.z1 - S.z0 + 2;
      this.carro.conectar(new Bandeja(R, this.carro.m, false));
      const muro = (x: number, z: number, ancho: number, fondo: number, alto = 4): CajaFija => ({
        x,
        y: alto / 2,
        z,
        ancho,
        alto,
        fondo,
      });
      const fijas = [
        { x: 0, y: -0.5, z: 0, ancho: L, alto: 1, fondo: A },
        muro(S.x0 - 0.5, 0, 1, A),
        muro(S.x1 + 0.5, 0, 1, A),
        muro(0, S.z0 - 0.5, L, 1),
        muro(0, S.z1 + 0.5, L, 1),
        ...muebles.map((m) => muro(m.x, m.z, m.ancho, m.fondo, m.alto)),
      ];
      const s = new Sueltos(R, fijas, (this.llevar.si ? RADIO : CUERPO) - 0.02, this.jugador.p.x, this.jugador.p.z),
        T = this.taller;
      pila().forEach((q, i) =>
        s.sembrar(
          i,
          forma(PILA.producto),
          new Vector3(q.x, q.y, q.z),
          new Quaternion().setFromAxisAngle(ARRIBA, q.giro),
        ),
      );
      await siguiente();
      s.asentar();
      T.sueltas.forEach((pieza, i) => {
        if (s.leer(i, _pose)) T.cajas.pon(pieza, _m.compose(_pose.p, _pose.q, UNO));
      });
      T.sombrear();
      for (let i = 0; i < T.sueltas.length; i++) {
        const m = new Mesh(this.geoCaja(PILA.producto), T.materialCaja);
        m.receiveShadow = true;
        m.visible = false;
        this.moviles.add(m);
        this.rodando.push(m);
      }
      this.sueltos = s;
    } catch (e) {
      console.warn("Sin física: las cajas se colocan sin rebotar.", e);
    }
  }
  private geoCaja(id: string): BufferGeometry {
    return this.taller.rec.cajas.get(`caja_${id}`)!.geo;
  }
  /** La pieza de muestra, suelta para verla de cerca. Con `partes`, desarmada en lo que se mueve por separado. */
  private paraVitrina(
    id: string,
    partes?: Map<string, Malla>,
    solido: Material = this.materialVitrina,
  ): { o: Group; giran: { o: Object3D; base: Quaternion; eje: Vector3 }[] } {
    const o = new Group(),
      giran: { o: Object3D; base: Quaternion; eje: Vector3 }[] = [],
      T = this.taller,
      una = (g: BufferGeometry, vidrio: boolean): Mesh => {
        const m = new Mesh(g, vidrio ? T.materialVidrio : solido);
        m.castShadow = !vidrio;
        m.receiveShadow = !vidrio;
        m.frustumCulled = false;
        if (vidrio) m.renderOrder = 12;
        o.add(m);
        return m;
      };
    if (partes) {
      let tapas = 0;
      for (const q of medidas.piezas[id]!.partes) {
        const g = partes.get(q.n === "tapa" && tapas++ ? `tapa${tapas - 1}` : q.n);
        if (!g) continue;
        const m = una(g.geo, q.n === "vidrio");
        m.position.set(...q.p);
        m.quaternion.set(...q.q);
        if (q.n === "rotor") giran.push({ o: m, base: m.quaternion.clone(), eje: EJE[GIROS[id]?.[0]?.eje ?? "x"]! });
      }
    } else {
      una(T.rec.piezas.get(`${id}_1`)!.geo, false);
      const v = T.rec.piezas.get(`${id}.vidrio_1`);
      if (v) una(v.geo, true);
    }
    return { o, giran };
  }
  /** Modelo de cerca: se baja al elegir la pieza (o al llevarla a la mesa) y se guardan los últimos. */
  private deCerca(id: string): Promise<Map<string, Malla>> {
    const ya = this.detalle.get(id);
    if (ya) return ya;
    const p = abrirPaquete(`${this.op.recursos}detalle/${id}.bin`);
    this.detalle.set(id, p);
    p.catch(() => this.detalle.delete(id));
    if (this.detalle.size > 14)
      for (const [k, v] of this.detalle) {
        if (this.detalle.size <= 14) break;
        if (k === id || k === this.ficha?.unidad.producto || this.mesa?.usa(k)) continue;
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
  /** Se adelanta mientras la persona camina: modelo y texturas de cerca. */
  private preparar(id: string): Cerca {
    this.deCerca(id).catch(() => undefined);
    if (this.cerca?.producto === id) return this.cerca;
    this.soltarCerca();
    const d = `${this.op.recursos}cerca/${this.etapa.perfil.ligera ? "m/" : ""}${id}`,
      c: Cerca = {
        producto: id,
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
    if (!this.cerca) return;
    const m = this.materialCerca;
    [m.map, m.normalMap] = this.deLejos[0]!;
    this.cerca.libres.forEach((f) => f());
    this.cerca = null;
  }
  /** Cuando la pieza ya está quieta delante, cambia la copia sencilla por la de todo detalle, y luego sus texturas. Si algo no llega, se sigue viendo lo anterior. */
  private async detallar(u: Unidad): Promise<void> {
    const c = this.preparar(u.producto),
      vale = (): boolean => this.vivo && this.cerca === c && this.ficha?.unidad === u && this.ficha.fase === "viendo";
    try {
      const d = await this.deCerca(u.producto);
      while (vale() && !this.vitrina.tapa) await siguiente();
      if (!vale()) return;
      const { o, giran } = this.paraVitrina(u.producto, d);
      this.rotores = giran;
      this.vueltas = 0;
      this.vitrina.cambiar(o);
      const poner = async (f: Promise<Blob>, color: boolean): Promise<Texture | null> => {
        const x = await this.texturas.juntar(await f, color, vale);
        if (!x) return null;
        x.t.channel = 1;
        c.libres.push(x.liberar);
        return x.t;
      };
      const map = await poner(c.color, true),
        nra = map && (await poner(c.relieve, false));
      if (!map || !nra) return;
      const m = this.materialCerca;
      m.map = map;
      m.normalMap = nra;
      o.traverse((x) => {
        if (x instanceof Mesh && x.material === this.materialVitrina) x.material = m;
      });
    } catch (e) {
      console.warn("Sin detalle de cerca:", e);
    }
  }

  // ───────── lo que hace la persona
  private escuchar(): void {
    const j = this.jugador,
      e = this.etapa,
      h = this.mesa,
      rayo = (x: number, y: number): Ray => rayoDe(e.camara, x, y, e.ancho, e.alto);
    this.entrada = new Entrada(this.lienzo, {
      tocar: (x, y, tactil) => {
        if (this.venia) this.cobrarle(rayo(x, y), tactil);
        else if (h.activa) h.tocar(rayo(x, y));
        else this.tocar(x, y, tactil);
      },
      agarrar: (x, y, tactil) => {
        if (h.activa) {
          this.sobrePieza = h.agarrar(rayo(x, y), tactil);
          if (this.sobrePieza) {
            this.lienzo.style.cursor = "grabbing";
            this.dejarDeSenalar();
          }
          return;
        }
        this.lienzo.style.cursor = "grabbing";
      },
      soltar: (vx, vy) => {
        this.lienzo.style.cursor = "";
        this.firma = "";
        if (h.activa) {
          h.soltar();
          return;
        }
        if (this.vitrina.activa) this.vitrina.lanzar(vx, vy);
        else if (!this.venia) j.lanzar(vx, vy, e.alto, e.camara.fov);
      },
      arrastrar: (dx, dy, x, y) => {
        if (h.activa) {
          if (this.sobrePieza) h.arrastrar(rayo(x, y));
          else h.orbitar(dx, dy);
        } else if (this.vitrina.activa) this.vitrina.girar(dx, dy);
        else {
          j.mirar(dx, dy, e.alto, e.camara.fov);
          this.asomaT = 9;
          if (this.venia) {
            j.giro = lim(j.giro, -VENTA.giro, VENTA.giro);
            j.mira = lim(j.mira, VENTA.abajo, VENTA.arriba);
          }
        }
      },
      desplazar: () => {
        if (h.activa) h.cancelar();
      },
      pasar: (x, y) => {
        this.puntero = { x, y };
      },
      salir: () => {
        this.puntero = null;
        this.firma = "";
        if (h.activa) h.pasar(null);
      },
      rueda: (d) => {
        if (h.activa) h.acercar(Math.exp(d * 0.001));
        else if (this.vitrina.activa) this.vitrina.acercar(Math.exp(-d * 0.0011));
        else if (this.vista.activa) this.vista.alejar(Math.exp(d * 0.0011));
        else if (!this.venia) {
          this.seFue();
          j.empujar(d);
        }
      },
      pellizcar: (f) => {
        if (h.activa) h.acercar(1 / f);
        else if (this.vitrina.activa) this.vitrina.acercar(f);
      },
      palanca: (p) => this.av.palanca(p),
      moverse: () => this.seFue(),
      escapar: () => {
        if (h.activa) {
          if (!h.cancelar()) this.salirDeMesa();
        } else this.av.pideCerrar();
      },
      tecla: (c, repite) => {
        if (this.venia) return c === "KeyC" || c === "KeyV";
        if (c === "KeyC") {
          if (!repite) this.av.pideCarro();
          return true;
        }
        if (c === "KeyV" && !h.activa) {
          if (!repite) this.av.pideVista();
          return true;
        }
        return h.activa && h.tecla(c);
      },
    });
  }
  /** Se mueve por su cuenta: si iba hacia algo, cambió de idea. */
  private seFue(): void {
    this.av.seMovio();
    this.asomaT = 9;
    this.yendoMesa = false;
    if (this.cita) this.despedir();
    if (this.ficha?.fase === "yendo") {
      this.ficha = null;
      this.av.pideCerrar();
    }
  }
  private bajo(x: number, y: number, tactil: boolean): Bajo {
    const e = this.etapa;
    const r = rayoDe(e.camara, x, y, e.ancho, e.alto);
    return apuntar(
      r,
      this.selector,
      this.taller.unidades,
      tactil,
      this.gente?.apunta(r, tactil) as { quien: IdPersona; t: number } | null | undefined,
      this.llevar.guardado ? this.aparcado : null,
    );
  }
  private tocar(x: number, y: number, tactil: boolean): void {
    if (this.vitrina.activa) {
      if (this.ficha?.fase === "viendo" && !this.tocaObjeto(x, y)) this.av.pideCerrar();
      return;
    }
    const q = this.bajo(x, y, tactil);
    if (q.que === "nada") return;
    if (q.que === "unidad") {
      this.av.eligio(q.unidad.producto);
      this.elegir(this.muestras.get(q.unidad.producto)!);
      return;
    }
    if (q.que === "pila") {
      this.av.eligio(PILA.producto);
      this.elegir(this.muestras.get(PILA.producto)!, true);
      return;
    }
    if (q.que === "estante") {
      const e = this.etapa,
        id = placaBajo(this.taller.codigos, rayoDe(e.camara, x, y, e.ancho, e.alto));
      if (id) {
        this.av.eligio(id);
        this.abrir(id);
        return;
      }
    }
    this.sonido.clic();
    this.seFue();
    if (q.que === "persona") this.av.tocoPersona(q.quien);
    else if (q.que === "caja") this.av.tocoCaja();
    else if (q.que === "carro") this.tomarCarro();
    else if (q.que === "mesa") this.av.tocoMesa();
    else if (q.que === "nota") this.av.tocoNota(q.nota);
    else if (q.que === "equipo") this.av.tocoEquipo(q.equipo.id);
    else if (q.que === "estante") {
      const f = frenteA(q.modulo, q.x),
        p = this.llevar.ante(f.p, f.giro);
      this.jugador.ir(p, { giro: f.giro, mira: MIRA_ESTANTE });
      this.marcar(p);
    } else {
      const d = this.alcanzable(q.p);
      this.jugador.ir(d);
      this.marcar(d);
    }
  }
  private tocaObjeto(x: number, y: number): boolean {
    const o = this.vitrina.objeto,
      f = this.ficha;
    if (!o || !f) return false;
    const [an, al, fo] = medidas.piezas[f.unidad.producto]!.medida,
      e = this.etapa;
    _v.set(0, al / 2, 0)
      .applyQuaternion(o.quaternion)
      .add(o.position);
    return rayoDe(e.camara, x, y, e.ancho, e.alto).distanceToPoint(_v) < Math.hypot(an, al, fo) * 0.55;
  }
  private alcanzable(p: Punto): Punto {
    return this.llevar.cabe(p);
  }
  private marcar(p: Punto): void {
    this.marca.position.x = p.x;
    this.marca.position.z = p.z;
    this.marcaT = 0;
  }

  // ───────── mesa de armado
  /** Camina hasta la mesa y se inclina sobre ella. */
  irAMesa(): void {
    if (this.mesa.activa) return;
    this.alCerrar(() => {
      this.yendoMesa = true;
      this.mesa.adelantar();
      const p = this.llevar.ante(JUNTO, -Math.PI / 2);
      this.marcar(p);
      this.jugador.ir(p, { giro: -Math.PI / 2, mira: -0.4 }, () => {
        if (!this.yendoMesa) return;
        this.yendoMesa = false;
        this.entrarAMesa();
      });
    });
  }
  private entrarAMesa(): void {
    this.dejarDeSenalar();
    this.lienzo.style.cursor = "";
    this.jugador.sujeto = true;
    this.entrada.caminar = false;
    this.entrada.suelta();
    this.asomaT = 9;
    this.mesa.entrar();
    this.taller.sombrear();
    this.carro.sucia = true;
  }
  salirDeMesa(): void {
    if (!this.mesa?.activa) return;
    this.mesa.salir();
    this.dejarDeSenalar();
    this.lienzo.style.cursor = "";
    this.jugador.sujeto = false;
    this.entrada.caminar = true;
    this.entrada.suelta();
    this.firma = "";
    this.taller.sombrear();
    this.carro.sucia = true;
    this.av.mesa(null);
  }
  /** Las piezas que lleva: la mesa las saca y las guarda según cambie el carrito. */
  llevaPara(L: readonly string[]): void {
    this.mesa?.traer(L);
  }
  ordenMesa(o: OrdenMesa): void {
    this.mesa?.ordenar(o);
  }
  /** Lo que la clase pide ver sobre la mesa; null al dejarla. */
  clase(e: Escena | null): void {
    this.mesa?.ponClase(e);
  }
  /** Lleva cada botón de la clase a su sitio en la pantalla. Aparecen cuando la cámara llegó y ya no se mueve nada. */
  private situarPuntos(): void {
    const C = this.puntos,
      h = this.mesa;
    if (!C) return;
    const si = h.activa && h.quieta && C.childElementCount > 0;
    if (C.dataset.listos !== String(si)) C.dataset.listos = String(si);
    if (!si) return;
    const e = this.etapa;
    const P: { b: HTMLElement; x: number; y: number }[] = [];
    for (const b of C.children as HTMLCollectionOf<HTMLElement>) {
      if (!h.punto(b.dataset.p!, _v)) continue;
      _v.project(e.camara);
      P.push({ b, x: (_v.x * 0.5 + 0.5) * e.ancho, y: (0.5 - _v.y * 0.5) * e.alto });
    }
    apartar(P, 36);
    for (const { b, x, y } of P) {
      const t = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`;
      if (b.style.transform !== t) b.style.transform = t;
    }
  }

  // ───────── ficha de un producto
  /** Desde el catálogo: camina hasta su estante y toma la pieza de muestra. */
  abrir(producto: string): void {
    this.salirDeMesa();
    this.alCerrar(() => {
      const u = this.muestras.get(producto);
      if (u) this.elegir(u);
    });
  }
  private elegir(u: Unidad, dePila = false): void {
    const j = this.jugador,
      a = this.llevar.alcance,
      t = plano.tarima,
      de: Pose | null = dePila
        ? { p: new Vector3(t.x, 0.5, t.z), q: new Quaternion().setFromAxisAngle(ARRIBA, j.giro) }
        : null;
    this.ficha = { unidad: u, fase: "yendo", de };
    this.preparar(u.producto);
    if (dePila || Math.hypot(u.x - a.x, u.z - a.z) < ALCANCE) {
      j.parar();
      this.tomar(u, de);
      return;
    }
    const f = frenteA(moduloDe(u.producto), u.x),
      p = this.llevar.ante(f.p, f.giro);
    this.marcar(p);
    j.ir(p, { giro: Math.atan2(p.x - u.x, p.z - u.z), mira: MIRA_ESTANTE }, () => {
      if (this.ficha?.unidad === u && this.ficha.fase === "yendo") this.tomar(u, null);
    });
  }
  private tomar(u: Unidad, de: Pose | null): void {
    this.ficha = { unidad: u, fase: "viendo", de };
    this.av.enMano(u.producto);
    this.dejarDeSenalar();
    const { o } = this.paraVitrina(u.producto),
      caja = new Box3(),
      P = this.taller.rec.piezas.get(`${u.producto}_2`)!.geo.attributes.position!;
    let copa = 0,
      base = 0;
    caja.copy(this.taller.rec.piezas.get(`${u.producto}_1`)!.geo.boundingBox!);
    const medio = (caja.min.y + caja.max.y) / 2;
    for (let i = 0; i < P.count; i++) {
      const r = Math.hypot(P.getX(i), P.getZ(i));
      if (P.getY(i) > medio) copa = Math.max(copa, r);
      else base = Math.max(base, r);
    }
    if (de) {
      o.position.copy(de.p);
      o.quaternion.copy(de.q);
    } else {
      o.position.set(u.x, u.y, u.z);
      o.quaternion.setFromAxisAngle(ARRIBA, u.giro);
      this.quitarDeEstante(u);
    }
    this.rotores = [];
    this.luces.value = 0;
    this.jugador.sujeto = true;
    this.entrada.caminar = false;
    this.sonido.toma();
    const R = Math.max(copa, base * 0.75);
    this.vitrina.abrir(
      o,
      caja,
      [
        [Math.min(base, R), caja.min.y],
        [R, caja.max.y],
      ],
      this.hueco,
      CARA[producto(u.producto).categoria],
      0.5,
    );
    void this.detallar(u);
  }
  private quitarDeEstante(u: Unidad): void {
    this.taller.ver(u, false);
    this.selector.activar(u.id, false);
    this.taller.sombrear();
  }
  private ponerEnEstante(u: Unidad): void {
    this.taller.ver(u, true);
    this.selector.activar(u.id, true);
    this.vacias.delete(u.id);
    this.taller.sombrear();
  }
  /** Cierra la ficha: la pieza vuelve a su sitio en el estante. */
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
    const u = f.unidad;
    this.vitrina.cerrar(
      f.de ?? { p: new Vector3(u.x, u.y, u.z), q: new Quaternion().setFromAxisAngle(ARRIBA, u.giro) },
      () => {
        if (!f.de) this.ponerEnEstante(u);
        this.terminar();
      },
    );
  }
  private terminar(): void {
    this.soltarCerca();
    this.rotores = [];
    this.ficha = null;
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
  /** La caja del estante más a mano que no tenga otra encima. */
  private cajaLibre(producto: string): Unidad | null {
    const L = this.taller.unidades.filter((u) => u.producto === producto && !u.muestra && !this.vacias.has(u.id)),
      [an, al, fo] = cajas[producto]!,
      o = this.etapa.camara.position;
    let mejor: Unidad | null = null,
      menos = Infinity;
    for (const u of L) {
      if (
        L.some(
          (v) =>
            v !== u &&
            v.y > u.y + 0.01 &&
            v.y < u.y + al * 1.5 &&
            Math.abs(v.x - u.x) < an * 0.6 &&
            Math.abs(v.z - u.z) < fo * 0.6,
        )
      )
        continue;
      const d = Math.hypot(u.x - o.x, u.y - o.y, u.z - o.z);
      if (d < menos) {
        menos = d;
        mejor = u;
      }
    }
    return mejor;
  }
  /** Al carrito: la pieza de muestra vuelve a su sitio y salen cajas del estante. */
  echar(producto: string, cuantas = 1): void {
    const abierta = this.ficha?.fase === "viendo",
      c = this.etapa.camara;
    for (let i = 0; i < cuantas; i++) {
      const u = this.cajaLibre(producto);
      let desde: Pose;
      if (u && Math.hypot(u.x - c.position.x, u.z - c.position.z) < 4.2) {
        desde = { p: new Vector3(u.x, u.y, u.z), q: new Quaternion().setFromAxisAngle(ARRIBA, u.giro) };
        this.quitarDeEstante(u);
        this.vacias.add(u.id);
      } else desde = { p: new Vector3(0, -0.05, -0.9).applyMatrix4(c.matrixWorld), q: c.quaternion.clone() };
      if (!this.carro.poner(producto, desde, i * 0.14 + (abierta ? 0.16 : 0))) {
        this.av.apartada(producto);
        break;
      }
    }
    this.sonido.toma();
    if (this.llevar.si) this.asomaT = abierta ? -0.16 : 0;
    this.cerrar();
  }
  /** La computadora armada deja la mesa y va al carrito, esté donde esté. */
  entregarPc(k: number): void {
    const t = this.mesa.entregar();
    if (!t) return;
    if (!this.carro.ponerTorre(k, t)) this.av.apartada(null);
    this.sonido.toma();
  }
  /** En el carrito quedan solo estas computadoras armadas. */
  dejarPcs(K: readonly number[]): void {
    this.carro.dejarTorres(K);
  }
  tienePc(k: number): boolean {
    return this.carro.tieneTorre(k);
  }
  /** Una ya armada vuelve a la mesa para cambiarle algo. */
  devolverPc(ids: readonly string[]): void {
    this.mesa.recibir(ids);
  }
  /** Un equipo de la isla: sus cajas caen una a una en el carrito. */
  echarTodo(L: readonly string[], e: IdEquipo): void {
    const o = poseEquipo(equipoDe(e));
    o.p.y += 0.25;
    let afuera: string | null = null;
    L.forEach((id, i) => {
      if (!this.carro.poner(id, { p: o.p.clone(), q: o.q.clone() }, i * 0.16)) afuera ??= id;
    });
    if (afuera) this.av.apartada(afuera);
    this.sonido.toma();
    if (this.llevar.si) this.asomaT = -0.2;
  }
  /** Ajusta lo que se ve en el carrito a la cantidad pedida. */
  cuadrar(producto: string, cuantas: number): void {
    let v = this.carro.visibles(producto);
    while (v > cuantas && this.carro.quitar(producto)) v--;
    for (; v < cuantas; v++) if (!this.carro.poner(producto)) break;
  }
  vaciar(): void {
    this.carro.vaciar();
  }
  /** Camina hasta donde quedó el carro y lo toma. */
  tomarCarro(): void {
    if (this.llevar.si || this.llevar.cambiando || this.mesa.activa) return;
    const { asidero: p, giro } = this.aparcado;
    this.marcar(p);
    this.jugador.ir(p, { giro }, () => {
      if (this.llevar.tomar()) this.ocupa();
    });
  }
  /** Lo deja y sigue caminando con las manos libres. */
  dejarCarro(): void {
    if (this.llevar.dejar(this.carro)) this.ocupa();
  }
  /** Lo que cambia al llevar o no el carro, además del andar. */
  private ocupa(): void {
    const si = this.llevar.si;
    this.sueltos?.ancho((si ? RADIO : CUERPO) - 0.02);
    this.asomaT = 9;
    this.firma = "";
    this.av.lleva(si);
  }
  irACaja(): void {
    this.salirDeMesa();
    this.alCerrar(() => {
      const p = this.llevar.ante(frenteCaja.p, frenteCaja.giro);
      this.marcar(p);
      this.jugador.ir(p, { giro: frenteCaja.giro, mira: -0.2 });
    });
  }
  // ───────── detrás del mostrador
  /** Pasa a atender la caja: Wilmer deja su sitio y los clientes vienen de uno en uno. `tapado`: cuándo el fundido ya cubre la vista. */
  async atender(tapado: Promise<unknown>): Promise<void> {
    this.salirDeMesa();
    this.yendoMesa = false;
    this.despedir();
    await new Promise<void>((r) => this.alCerrar(r));
    // en un equipo modesto los clientes no habían venido todavía
    void this.gente?.traer(["cliente", "clienta"], this.op.recursos).then(() => this.etapa.aligerar());
    await tapado;
    while (this.vivo && (this.llevar.cambiando || this.mesa.k > 0.002)) await siguiente();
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
      this.fijo = false;
    }
    this.venia = { ...j.p, giro: j.giro, mira: j.mira, lejos: this.vista.activa };
    if (this.vista.activa) await this.verLejos(false);
    this.vista.t = 0;
    j.parar();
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
    this.cartel(false);
    this.mostrador ??= new Mostrador(this.moviles, TABLERO, (id) =>
      cabeEnCaja(id) ? new Mesh(this.geoCaja(id), this.taller.materialCaja) : null,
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
    this.cartel(true);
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
  /** Su sitio al vender. En vertical se pega a la pared: caben el cliente y lo que trae. */
  private trasCaja(): void {
    const c = plano.caja,
      j = this.jugador,
      k = lim((this.etapa.camara.aspect - 0.5) / 0.75, 0, 1);
    j.p.x = c.x - 0.02;
    j.p.z = c.z + mezcla(0.96, 0.77, k);
    j.giro = j.cuerpo = 0;
    j.mira = mezcla(-0.22, -0.36, k);
  }
  /** El código para pagar está justo donde los clientes dejan sus cajas. */
  private cartel(si: boolean): void {
    if (this.taller.cartel) this.taller.cartel.visible = si;
    this.taller.sombrear();
  }
  private cobrarle(r: Ray, tactil: boolean): void {
    const id = this.mostrador?.bajo(r, tactil);
    if (id) this.av.pasa(id);
    else if (this.gente?.apunta(r, tactil)) this.av.repite();
  }
  /** Los clientes compran por su cuenta mientras quien visita recorre la tienda. */
  private crearClientela(g: Gente): Clientela {
    const L = alcances(this.taller.unidades, g.vecinos.local.sitios),
      cerca = (p: Punto): boolean => Math.hypot(p.x - this.jugador.p.x, p.z - this.jugador.p.z) < 7,
      [x, y, z1, z2] = [plano.caja.x - 0.29, TABLERO.y, TABLERO.cliente, TABLERO.pasado];
    return new Clientela<(typeof L)[number]>(g, this.moviles, {
      alcances: () => L.filter((a) => !this.vacias.has(a.unidad.id) && this.ficha?.unidad !== a.unidad),
      crea: (a) => new Mesh(this.geoCaja(a.id), this.taller.materialCaja),
      quita: (a) => {
        this.quitarDeEstante(a.unidad);
        this.vacias.add(a.unidad.id);
      },
      quiere: (q, D) => {
        const c = g.vecinos.local.caja.cliente!,
          id = this.av.quiere(
            q as IdPersona,
            [...new Set(D.map((a) => a.id))].map((id) => {
              const { p } = D.find((a) => a.id === id)!;
              return { id, lejos: Math.hypot(p.x - c.x, p.z - c.z) };
            }),
          ),
          S = D.filter((a) => a.id === id);
        return S[Math.floor(Math.random() * S.length)] ?? null;
      },
      cuenta: (q, id) => this.av.cuenta(q as IdPersona, id),
      dice: (q, texto) => {
        const d = g.donde(q);
        if (d && cerca(d.p)) this.av.comenta(q as IdPersona, texto);
      },
      suena: (que, p) => {
        if (cerca(p)) this.sonido[que === "pasa" ? "lector" : "cobra"]();
      },
      compro: (q, id) => this.av.compro(q as IdPersona, id, g.seNota(q) && cerca(g.donde(q)!.p)),
      mesa: { cliente: new Vector3(x, y, z1), pasado: new Vector3(x, y, z2) },
    });
  }
  /** Los clientes que ya llegaron a la tienda. */
  clientes(): IdPersona[] {
    return (this.gente?.clientes() ?? []) as IdPersona[];
  }
  llamar(q: IdPersona, llego: () => void): void {
    this.gente?.compra(q, llego);
  }
  despacha(q: IdPersona): void {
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
  verEquipo(id: IdEquipo): void {
    this.salirDeMesa();
    this.alCerrar(() => this.ponerse(this.anteEquipo(id), () => this.av.equipo(id)));
  }
  private anteEquipo(id: IdEquipo): Parada {
    const e = this.etapa,
      W = e.ancho,
      H = e.alto,
      q = equipoDe(id),
      a = frenteEquipo(q),
      B = poseEquipo(q).p,
      costado = W >= 760 || (H <= 520 && W > H);
    B.y += 0.21;
    return pose(
      a.p,
      a.giro,
      B,
      0.56,
      this.lee?.hueco() ??
        (costado
          ? { x: 0, y: 30, ancho: W - Math.min(400, W * 0.46) - 20, alto: H - 94 }
          : { x: 0, y: 62, ancho: W, alto: H * 0.42 - 62 }),
      e,
      this.jugador,
      this.vista,
      (p) => this.alcanzable(p),
    );
  }
  irAEstante(c: Categoria): void {
    this.salirDeMesa();
    this.alCerrar(() => {
      const m = plano.modulos.find((q) => q.id === c)!,
        f = frenteA(m, m.x);
      const p = this.llevar.ante(f.p, f.giro);
      this.marcar(p);
      this.jugador.ir(p, { giro: f.giro, mira: MIRA_ESTANTE });
    });
  }
  /** Se para frente a un panel y avisa al llegar, para que se cuente qué es. */
  verNota(n: IdNota): void {
    this.salirDeMesa();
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
  /** Camina hasta quedar frente a alguien de la tienda, que lo espera, y avisa al llegar. */
  hablar(q: IdPersona): void {
    this.salirDeMesa();
    this.alCerrar(() => {
      const g = this.gente;
      g?.atiende(q);
      const d = g?.donde(q);
      if (!g || !d) return;
      let p = frenteCaja.p,
        rumbo = frenteCaja.giro;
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
    if (!q || this.mesa?.activa) return;
    const f = q.nota ? this.anteNota(q.nota) : q.equipo ? this.anteEquipo(q.equipo) : this.anteQuien(q.persona!);
    this.vista.cerca = f.cerca;
    if (Math.hypot(f.p.x - j.p.x, f.p.z - j.p.z) > 0.06) j.ir(f.p, f);
    else j.afinar(f.giro, f.mira);
  }
  /** Zona de la pantalla que deja libre la ficha: ahí se encaja la pieza. */
  libre(h: Hueco): void {
    this.hueco = h;
    this.vitrina?.ajustar(h);
    this.mesa?.ajustar(h, this.etapa.ancho, this.etapa.alto);
  }
  girarPieza(sentido: number): void {
    this.vitrina?.empujar(sentido);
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
    if (this.senalada) {
      this.quitaRealce?.();
      this.quitaRealce = null;
      this.senalada = null;
      this.av.senala(null);
    }
    this.aroMeta = 0;
    this.firma = "";
  }
  private realzar(b: Bajo): () => void {
    const T = this.taller;
    if (b.que === "unidad") {
      const u = b.unidad,
        L = T.loteDe(u),
        i = T.pieza[u.id]!;
      L.tono(i, _c.copy(T.tonos[u.id]!).multiplyScalar(REALCE));
      return () => L.tono(i, T.tonos[u.id]!);
    }
    if (b.que === "equipo") {
      const i = T.equipos[plano.equipos.indexOf(b.equipo)]!;
      T.piezas.tono(i, _c.copy(T.luzEquipo).multiplyScalar(REALCE));
      return () => T.piezas.tono(i, T.luzEquipo);
    }
    return () => undefined;
  }
  private senalar(): void {
    const q = this.puntero,
      c = this.etapa.camara,
      e = this.etapa;
    if (this.mesa.activa) {
      if (this.entrada.pulsando) return;
      const f = q ? `${q.x},${q.y},${c.position.z.toFixed(3)},${this.mesa.firma}` : "fuera";
      if (f === this.firma) return;
      this.firma = f;
      const id =
        q && this.mesa.k > 0.8 ? this.mesa.pasar(rayoDe(c, q.x, q.y, e.ancho, e.alto), _v) : this.mesa.pasar(null);
      if (id !== this.senalada) {
        this.senalada = id;
        this.av.senala(id);
      }
      this.lienzo.style.cursor = this.mesa.agarrable ? "grab" : "";
      if (id) this.ponerEtiqueta(_v);
      return;
    }
    if (this.venia) {
      const r = q && !this.entrada.pulsando ? rayoDe(c, q.x, q.y, e.ancho, e.alto) : null,
        id = r && this.mostrador?.bajo(r);
      this.lienzo.style.cursor = id || (r && this.gente?.apunta(r, false)) ? "pointer" : "";
      return;
    }
    if (!q || this.vitrina.activa || this.entrada.pulsando) {
      if (this.senalada || this.aroMeta) this.dejarDeSenalar();
      return;
    }
    const f = `${q.x},${q.y},${c.position.x.toFixed(3)},${c.position.z.toFixed(3)},${c.rotation.x.toFixed(3)},${c.rotation.y.toFixed(3)},${this.gente?.firma ?? 0}`;
    if (f === this.firma) return;
    this.firma = f;
    const b = this.bajo(q.x, q.y, false),
      clave =
        b.que === "unidad"
          ? `${b.unidad.producto}#${b.unidad.id}`
          : b.que === "equipo"
            ? `equipo:${b.equipo.id}`
            : b.que === "persona"
              ? `persona:${b.quien}`
              : null;
    if (clave !== this.senalada) {
      this.quitaRealce?.();
      this.quitaRealce = clave ? this.realzar(b) : null;
      const antes = this.senalada?.split("#")[0] ?? null,
        ahora = clave?.split("#")[0] ?? null;
      this.senalada = clave;
      if (antes !== ahora) this.av.senala(ahora);
    }
    this.lienzo.style.cursor =
      clave || b.que === "carro" || b.que === "caja" || b.que === "mesa" || b.que === "nota" || b.que === "pila"
        ? "pointer"
        : "";
    if (b.que === "piso") {
      const d = this.alcanzable(b.p);
      this.aro.position.x = d.x;
      this.aro.position.z = d.z;
      this.aroMeta = 0.5;
    } else this.aroMeta = 0;
    if (clave && this.etiqueta) {
      if (b.que === "unidad") {
        const u = b.unidad,
          alto = u.muestra ? medidas.piezas[u.producto]!.medida[1] : cajas[u.producto]![1];
        _v.set(u.x, u.y + alto + 0.03, u.z);
      } else if (b.que === "equipo")
        _v.copy(poseEquipo(b.equipo).p).setY(plano.isla.alto + medidas.equipos[b.equipo.id][1] + 0.04);
      else if (b.que === "persona") this.gente!.sobre(b.quien, _v);
      this.ponerEtiqueta(_v);
    }
  }
  private ponerEtiqueta(p: Vector3): void {
    const e = this.etapa,
      c = e.camara;
    if (!this.etiqueta) return;
    p.project(c);
    const x = lim((p.x * 0.5 + 0.5) * e.ancho, 110, e.ancho - 110),
      y = Math.max(104, (0.5 - p.y * 0.5) * e.alto);
    this.etiqueta.style.transform = `translate(-50%, -100%) translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`;
  }
  /** Todo lo que hace la gente en este cuadro, y el globo de quien habla. */
  private convivir(dt: number): boolean {
    const g = this.gente,
      u = this.visita,
      j = this.jugador,
      c = this.etapa.camara;
    if (!g) return false;
    const [x, z] = this.parado();
    this.pies.x = x;
    this.pies.z = z;
    if (this.vista.visible || this.mesa.activa) u.ojos.set(x, 1.55, z);
    else u.ojos.copy(c.position);
    const k = dt > 0 && u.ojos.distanceTo(this.ojosAntes) < 0.5 ? 1 / dt : 0;
    u.vo.x = (u.ojos.x - this.ojosAntes.x) * k;
    u.vo.z = (u.ojos.z - this.ojosAntes.z) * k;
    this.ojosAntes.copy(u.ojos);
    const f = c.getWorldDirection(_v),
      l = Math.hypot(f.x, f.z) || 1;
    u.mira.x = f.x / l;
    u.mira.z = f.z / l;
    u.p = j.p;
    u.r = j.suelo.radio;
    u.v = j.v;
    u.meta = j.destino;
    let cambio = this.clientela?.paso(dt, u) ?? false;
    const r = g.paso(dt, u, c, this.vitrina.tapa, this.vista.t > 0.5 && !this.mesa.activa ? this.pies : null);
    if ((r.x || r.z) && !j.sujeto && !this.llevar.cambiando) j.suelo.mover(j.p, r, 1);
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
      c = e.camara,
      vx = j.v.x,
      vz = j.v.z;
    this.n++;
    reloj.uT.value = this.op.quieto ? 0 : t;
    if (!this.llevar.paso(dt)) j.paso(dt, this.entrada.ejes());
    this.golpear(dt, vx, vz);
    this.vitrina.paso(dt);
    if (this.ficha?.fase === "saliendo" && !this.vitrina.activa) this.terminar();
    this.girarRotores(dt);
    j.camara(c);
    this.verse(dt);
    this.vista.paso(c, j, ...this.parado(), dt);
    this.asomar(dt);
    const h = this.mesa;
    h.vista(c, dt);
    this.correrVista(dt);
    c.updateMatrixWorld();
    this.acostumbrar(dt);
    const arma = h.paso(dt, c);
    if (this.taller.cubo) this.taller.cubo.rotation.y += dt * 0.35;
    let cambio = this.carro.paso(dt, this.llevar.lo) || arma;
    this.fijarCarro(cambio);
    if (this.seguir(dt)) cambio = true;
    if (this.mostrador?.paso(dt)) cambio = true;
    if (this.sueltos && this.moverSueltas(dt)) cambio = true;
    if (this.convivir(dt)) cambio = true;
    this.situarPuntos();
    if (!this.vitrina.tapa) {
      this.senalar();
      this.taller.piezas.detallar(c.position, e.perfil.lod);
      this.animarAros(dt);
      if (cambio) this.sombrearMoviles();
      this.gente?.sombrear(e.r, c);
    } else if (cambio) this.carro.sucia = true;
    if (this.n % 30 === 0) this.revisar();
    const { x: cx, z: cz } = this.carro.grupo.position;
    viva.uCarro.value.set(cx, cz, Math.sin(this.carro.giro), Math.cos(this.carro.giro));
    e.r.info.reset();
    if (!this.vitrina.tapa) e.r.render(e.escena, c);
    const ex = e.r.toneMappingExposure;
    e.r.toneMappingExposure = LUZ.vitrina;
    this.vitrina.dibujar();
    e.r.toneMappingExposure = ex;
  }
  /** Como el ojo, que se acostumbra: de cerca y de frente a un estante, o sobre la mesa, que reciben menos luz que el centro de la sala, la imagen se aclara. */
  private acostumbrar(dt: number): void {
    const r = this.etapa.r,
      c = this.etapa.camara,
      z = c.getWorldDirection(_v).z,
      d = plano.sala.z1 - 0.52 - Math.sign(z) * c.position.z,
      k = suave(0.5, 0.9, Math.abs(z)) * (1 - suave(1.5, 4, d)),
      meta = mezcla(mezcla(LUZ.sala, LUZ.estante, k), LUZ.mesa, this.mesa.k);
    r.toneMappingExposure = dt && !this.op.quieto ? mezcla(r.toneMappingExposure, meta, hacia(0.45, dt)) : meta;
  }
  /** En la ficha las luces se encienden y los ventiladores giran. */
  private girarRotores(dt: number): void {
    if (!this.vitrina.activa) return;
    this.luces.value = mezcla(this.luces.value, this.ficha?.fase === "viendo" ? 1 : 0, hacia(0.5, dt));
    if (!this.rotores.length || this.op.quieto) return;
    this.vueltas += dt * 9 * this.luces.value;
    for (const r of this.rotores) r.o.quaternion.copy(r.base).multiply(_q.setFromAxisAngle(r.eje, this.vueltas));
  }
  /** El carro quieto suma su sombra a la de la sala, que solo se rehace cuando deja de moverse lo que lleva. */
  private fijarCarro(cambia: boolean): void {
    const solo = this.llevar.guardado;
    if (solo && (cambia || !this.fijo)) this.asienta = true;
    else if (solo ? this.asienta : this.fijo) {
      this.carro.fijar(solo);
      this.taller.sombrear();
      this.asienta = false;
    }
    this.fijo = solo;
  }
  /** Con los propios ojos: si se ve el cuerpo y desde dónde. */
  private verse(dt: number): void {
    const j = this.jugador,
      ocupado = this.vitrina.activa || this.mesa.activa,
      libre = !ocupado && this.vista.t === 0 && !this.lee && (this.llevar.guardado || !j.andando);
    j.compas = this.persona?.grupo.visible ? this.persona.compas : null;
    this.propio.paso(this.etapa.camara, j, ...this.parado(), dt, libre, !ocupado);
  }
  /** Mueve a la persona cuando se la ve. Devuelve si cambió algo de su sombra. */
  private seguir(dt: number): boolean {
    const p = this.persona,
      v = this.vista,
      j = this.jugador,
      c = this.carro;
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
    p.opacidad = yo ? propia : v.opacidad * (1 - this.mesa.k);
    p.paso(dt, {
      x,
      z,
      giro: j.cuerpo,
      mira: j.giro,
      cabeceo: j.mira,
      ojos: yo ? this.etapa.camara : undefined,
      ...(this.llevar.empuja ? { manijas: c.asas() } : {}),
      empuja: this.llevar.empuja && (j.rapidez > 0.06 || Math.abs(j.w) > 0.12),
    });
    return p.sucia || !antes;
  }
  /** Sombra de lo que se mueve: el carrito, y en la mesa también las piezas. */
  private sombrearMoviles(): void {
    const r = this.etapa.r,
      p = this.jugador.p,
      q = this.persona?.grupo.visible ? this.persona : null;
    q?.enSombra(true);
    if (this.mesa.activa) this.sombraGrande.dibujar(r, this.moviles, CENTRO_MESA.x, CENTRO_MESA.y, CENTRO_MESA.z);
    else if (this.ruedan)
      this.sombraGrande.dibujar(
        r,
        this.moviles,
        mezcla(p.x, plano.tarima.x, 0.5),
        0.4,
        mezcla(p.z, plano.tarima.z, 0.5),
      );
    else if (q && this.sombraLejos) {
      const g = this.jugador.cuerpo,
        a = 0.28 * this.llevar.e;
      this.sombraLejos.dibujar(r, this.moviles, p.x + Math.sin(g) * a, 0.72, p.z + Math.cos(g) * a);
    } else {
      const c = this.venia ? plano.caja : this.carro.grupo.position;
      this.sombraViva.dibujar(r, this.moviles, c.x, this.venia ? 1.1 : 0.55, c.z);
    }
    q?.enSombra(false);
  }
  /** Al echar una caja la vista baja un momento para verla caer en el carrito. */
  private asomar(dt: number): void {
    this.asomaT += dt;
    const baja = this.asomaT > 0 && this.asomaT < 1.25 && !this.op.quieto;
    this.asomaK = mezcla(this.asomaK, baja ? 1 : 0, hacia(baja ? 0.17 : 0.32, dt));
    if (this.asomaK < 0.001) {
      this.asomaK = 0;
      return;
    }
    const r = this.etapa.camara.rotation;
    r.x = mezcla(r.x, Math.min(r.x, -0.62), this.asomaK * (1 - this.vista.t));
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
  /** Chocar fuerte contra el palé sacude la pila. */
  private golpear(dt: number, vx: number, vz: number): void {
    this.golpeT = Math.max(0, this.golpeT - dt);
    const s = this.sueltos,
      t = plano.tarima,
      p = this.jugador.p;
    if (!s || this.golpeT > 0 || Math.hypot(vx, vz) < 1.2) return;
    if (distancia(rect(t.x, t.z, t.lado + 0.06, t.lado + 0.06), p.x, p.z) > this.jugador.suelo.radio + 0.012) return;
    const dx = lim(t.x, p.x - 9, p.x + 9) - p.x,
      dz = t.z - p.z,
      d = Math.hypot(dx, dz) || 1,
      f = (vx * dx + vz * dz) / d;
    if (f < 1.1) return;
    this.golpeT = 1.2;
    const k = suave(1.1, 3.6, f) * 0.9 + 0.35;
    s.sacudir(vx * k, vz * k, t.alto);
    this.sonido.caja(0.9);
  }
  /**
   * La pila. Quieta es parte de la sala; al golpearla sus cajas pasan a ser objetos sueltos con su sombra en la viva, y al parar vuelven.
   * Así la sombra de toda la sala se rehace dos veces y no en cada fotograma. Devuelve si cambió la sombra viva.
   */
  private moverSueltas(dt: number): boolean {
    const s = this.sueltos!,
      p = this.jugador.p,
      T = this.taller,
      L = T.cajas;
    if (!s.mover(dt, p.x, p.z)) return false;
    if (s.golpe > 0.5) this.sonido.caja(lim(s.golpe / 4, 0.08, 0.8));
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
      T.sueltas.forEach((pieza, i) => {
        this.rodando[i]!.visible = v;
        if (!v && s.leer(i, _pose)) L.pon(pieza, _m.compose(_pose.p, _pose.q, UNO));
        L.ver(pieza, !v);
      });
      T.sombrear();
    }
    return true;
  }
  /** Dos veces por segundo: ¿qué tiene a un paso?, y reponer estantes y pila cuando nadie mira. */
  private revisar(): void {
    const p = this.llevar.alcance,
      c = plano.caja,
      M = plano.mesa,
      en = Math.abs(p.x - c.x) < c.ancho / 2 + 0.35 && p.z > c.z - c.fondo / 2 - 1.5;
    if (en !== this.enCaja) {
      this.enCaja = en;
      this.av.enCaja(en);
    }
    const cm = !this.mesa.activa && p.x > M.x - M.fondo / 2 - 1.75 && Math.abs(p.z) < M.ancho / 2 + 0.55;
    if (cm !== this.cercaMesa) {
      this.cercaMesa = cm;
      this.av.cercaMesa(cm);
    }
    const g = plano.guia,
      n: IdNota | null = Math.abs(p.x - g.x) < 1.1 && p.z < BANCA.z + 1.9 ? "guia" : null;
    if (n !== this.junto) {
      this.junto = n;
      this.av.cerca(n);
    }
    if (this.gente) {
      const q = this.mesa.activa || this.venia ? null : (this.gente.junto(p, this.jugador.cuerpo) as IdPersona | null);
      if (q !== this.vecino) {
        this.vecino = q;
        this.av.junto(q);
      }
      // la tarjeta tarda un instante en abrirse al llegar: solo se despide si de verdad nadie conversa
      if (!this.gente.con || this.lee?.persona || this.jugador.andando) this.callados = 0;
      else if (++this.callados > 2) this.despedir();
    }
    for (const id of this.vacias) {
      const u = this.taller.unidades[id]!;
      if (Math.hypot(u.x - p.x, u.z - p.z) > 1.8 && !this.seVe(u.x, u.y + 0.1, u.z)) this.ponerEnEstante(u);
    }
    const S = plano.sala;
    if (this.sueltos) {
      const t = plano.tarima,
        lejos = !this.ruedan && Math.hypot(p.x - t.x, p.z - t.z) > 2.6 && !this.seVe(t.x, 0.4, t.z);
      let hubo = false;
      for (let i = 0; i < this.taller.sueltas.length; i++)
        if (lejos || this.sueltos.perdido(i, S.x0, S.x1, S.z0, S.z1)) hubo = this.sueltos.recoger(i) || hubo;
      if (hubo) {
        this.taller.sueltas.forEach((pieza, i) => {
          if (this.sueltos!.leer(i, _pose)) this.taller.cajas.pon(pieza, _m.compose(_pose.p, _pose.q, UNO));
        });
        this.taller.sombrear();
      }
    }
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
    this.mesa?.destruir();
    this.soltarCerca();
    this.texturas.destruir();
    this.vitrina?.destruir();
    this.sombraViva?.destruir();
    this.sombraGrande?.destruir();
    this.sombraLejos?.destruir();
    this.persona?.destruir();
    this.gente?.destruir();
    this.taller?.destruir();
    this.etapa.destruir();
  }
}
