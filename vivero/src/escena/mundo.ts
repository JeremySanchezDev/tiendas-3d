import {
  type BufferGeometry,
  Color,
  HalfFloatType,
  type Material,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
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
import { Clientela } from "@motor/clientela";
import { Gente } from "@motor/gente";
import type { Compra } from "@motor/ventas/compra";
import { apartar, descubierto, previsto } from "@motor/recuadro";
import { TexturasCerca } from "@motor/cerca";
import type { Nivel } from "@motor/calidad";
import { type Punto, Suelo } from "@motor/choques";
import type { Linea } from "@motor/dinero";
import { Entrada, type Palanca } from "@motor/entrada";
import { Etapa, TONOS } from "@motor/etapa";
import { Bandeja, type CajaFija, cargarFisica, Cosecha, type Pose, Sueltos } from "@motor/fisica";
import { Jugador } from "@motor/jugador";
import { VistaLejos } from "@motor/lejos";
import { Persona } from "@motor/persona";
import { Propio } from "@motor/propio";
import { matriz } from "@motor/lote";
import { materialPlanta, mecer, reloj, viva } from "@motor/materiales";
import { abrirPaquete, type Malla } from "@motor/paquete";
import { largo, Rejilla } from "@motor/ruta";
import { Selector } from "@motor/seleccion";
import { giro, hacia, lim, mezcla, suave } from "@motor/suave";
import { type Aro, contorno, type Hueco, Vitrina } from "@motor/vitrina";
import type { Visitante } from "@motor/vecinos";
import { SombraViva } from "@motor/viva";
import type { IdPieza, IdTierra } from "../datos/chacra";
import type { Mal, Prueba } from "../datos/conocer";
import type { IdNota } from "../datos/notas";
import type { IdPersona } from "../datos/personas";
import {
  CUERPO,
  JUNTO,
  limites,
  medidas,
  type Mesa,
  MIRADOR,
  NIDO,
  obstaculos,
  PARQUEO,
  plano,
  RADIO,
  type Unidad,
} from "../datos/plano";
import { type Cultivo, CULTIVOS, type Falta, type Herramienta } from "../huerto/parcela";
import { Carretilla, forma } from "./carretilla";
import type { Chacra, Cosas, EstadoChacra } from "./chacra";
import { type EstadoHuerto, Huerto } from "./huerto";
import { Invernadero } from "./invernadero";
import { alcances, local } from "./local";
import { acerca, Cuidado, partesDe, prender, type Sitio, viveAqui } from "./salud";
import { apuntar, type Bajo, rayoDe } from "./punteria";
import { SonidoVivero } from "./sonido";
import { aire, topes } from "./topes";

/** Lo que el mundo cuenta a la interfaz. */
export interface Avisos {
  avance(parte: number): void;
  /** la persona tocó una planta: hay que abrir su ficha */ eligio(producto: string): void;
  /** tocó fuera, se fue caminando o pulsó Escape: hay que cerrar la ficha */ pideCerrar(): void;
  /** ya la tiene enfrente y puede girarla; null al dejarla */ enMano(producto: string | null): void;
  enCaja(si: boolean): void;
  /** pulsó la tecla para tomar o dejar la carretilla */ pideCarro(): void;
  /** tiene o no la carretilla en las manos */ lleva(si: boolean): void;
  /** tocó el mostrador */ tocoCaja(): void;
  /** vendiendo: tocó un producto que falta pasar */ pasa(producto: string): void;
  /** vendiendo: tocó al cliente */ repite(): void;
  /** la persona se movió por su cuenta */ seMovio(): void;
  palanca(p: Palanca | null): void;
  senala(producto: string | null): void;
  /** ya no cabía en la bandeja */ apartada(producto: string): void;
  perdido(): void;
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
  /** pulsó V */ pideVista(): void;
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
/** Planta elegida: primero se camina hasta ella y después se toma de la mesa. */
interface Ficha {
  unidad: Unidad;
  fase: "yendo" | "viendo" | "saliendo";
}

const ALTO = 1.66,
  ATRAS = 0.72,
  ALCANCE = 2.75,
  MIRA_MESA = -0.33,
  /** de los ojos de la persona al centro del carro */ PERSONA = 0.44,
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
const REALCE = new Color(1.34, 1.34, 1.24),
  NORMAL = new Color(1, 1, 1),
  ARRIBA = new Vector3(0, 1, 0),
  UNO = new Vector3(1, 1, 1);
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
  private readonly vista = new VistaLejos(aire, topes(), PERSONA);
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
  private pano: { id: IdTierra; t: Texture } | null = null;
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
  private senalada: Unidad | null = null;
  private senaladaPersona: IdPersona | null = null;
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
      todo = Invernadero.cargar(e, this.op.recursos, baja);
    if (conPersona) this.bajarPersona(baja).catch(() => undefined);
    cargarFisica().catch(() => undefined);
    this.inv = await todo;
    if (!this.vivo) return;
    r.toneMapping = TONOS.vivo!;
    for (const u of this.inv.unidades)
      this.selector.pon(u.id, this.geo(u.producto, u.variante, 2), matriz(u.x, u.y, u.z, u.giro));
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
    this.carro = new Carretilla(
      carretilla,
      { chapa: [tex.chapa_albedo!, tex.chapa_nra!], madera: [tex.madera_albedo!, tex.madera_nra!] },
      this.inv.materialPlanta,
      (p, v) => this.geo(p, v, 1),
      this.jugador.giro,
    );
    this.carro.quieto = this.op.quieto;
    this.carro.alCaer = (f) => this.sonido.maceta(f);
    this.moviles.add(this.carro.grupo);
    e.escena.add(this.moviles);
    this.sombraHuerto = new SombraViva(sol, 2.15, e.perfil.ligera ? 1024 : 1408);
    this.huerto = new Huerto(
      e.escena,
      this.moviles,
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
    this.clientela = this.crearClientela(this.gente);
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
    this.chacra?.verLejos(v);
    if (v && !this.vista.visible && !this.enChacra) this.persona!.colocar(...this.parado(), this.jugador.cuerpo);
    this.vista.activa = this.jugador.lejos = v;
    if (deGolpe && v) this.vista.t = 1;
    this.firma = "";
    this.av.vista(v, false);
  }
  /** Con menos movimiento se llega de un salto y nada se mece. */
  calmar(si: boolean): void {
    this.op.quieto = this.jugador.quieto = si;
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

  private preparar(producto: string): Cerca {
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
  private async detallar(u: Unidad): Promise<void> {
    const c = this.preparar(u.producto),
      vale = (): boolean => this.vivo && this.cerca === c && this.ficha?.unidad === u && this.ficha.fase === "viendo";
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
      escapar: () => {
        if (h.activo) this.salirDelHuerto();
        else this.av.pideCerrar();
      },
      tecla: (c, repite) => {
        if (this.enChacra && c !== "KeyV") return c === "KeyC" || this.chacra!.tecla(c, repite);
        if (this.venia) return c === "KeyC" || c === "KeyV";
        if (c === "KeyC") {
          if (!repite) this.av.pideCarro();
          return true;
        }
        if (c === "KeyV" && !h.activo) {
          if (!repite) this.av.pideVista();
          return true;
        }
        return h.activo && this.teclaHuerto(c);
      },
    });
  }
  /** Metros del bancal que caben en un píxel, para que la tierra siga al dedo. */
  private metros(): number {
    const e = this.etapa;
    return (2 * Math.tan((e.camara.fov * Math.PI) / 360) * 1.95) / e.alto;
  }
  /** Se mueve por su cuenta: si iba hacia una planta, cambió de idea. */
  private seFue(): void {
    this.av.seMovio();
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
  private bajo(x: number, y: number, tactil: boolean): Bajo {
    const e = this.etapa,
      r = rayoDe(e.camara, x, y, e.ancho, e.alto);
    return apuntar(
      r,
      this.selector,
      this.inv.unidades,
      tactil,
      this.gente?.apunta(r, tactil),
      this.llevar.guardado ? this.aparcado : null,
    );
  }
  private tocar(x: number, y: number, tactil: boolean): void {
    if (this.vitrina.activa) {
      if (this.ficha?.fase === "viendo" && !this.tocaObjeto(x, y)) this.av.pideCerrar();
      return;
    }
    const q = this.bajo(x, y, tactil);
    if (q.que === "planta") {
      this.av.eligio(q.unidad.producto);
      this.elegir(q.unidad);
      return;
    }
    if (q.que === "nada") return;
    if (q.que === "mesa") {
      const e = this.etapa,
        id = placaBajo(this.inv.codigos, rayoDe(e.camara, x, y, e.ancho, e.alto));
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
    else if (q.que === "huerto") this.av.tocoHuerto();
    else if (q.que === "nota") this.av.tocoNota(q.nota);
    else if (q.que === "mesa") {
      const f = this.frente(q.mesa, q.x),
        p = this.llevar.ante(f.p, f.giro);
      this.jugador.ir(p, { giro: f.giro, mira: MIRA_MESA });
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
  private frente(m: Mesa, x: number, z?: number): { p: Punto; giro: number } {
    let mejor = { p: this.jugador.p as Punto, giro: 0 },
      menos = Infinity;
    for (const f of m.frentes) {
      const s = f === "s" ? 1 : -1,
        p = {
          x: lim(x, m.x - m.ancho / 2 + 0.35, m.x + m.ancho / 2 - 0.35),
          z: m.z + s * (m.fondo / 2 + 0.07 + RADIO + 0.03),
        },
        d =
          largo(this.jugador.p, this.jugador.rejilla.ruta(this.jugador.p, p)) +
          (z === undefined ? 0 : Math.max(0, s * (m.z - z)) * 1.6);
      if (d < menos) {
        menos = d;
        mejor = { p, giro: s > 0 ? 0 : Math.PI };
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
  /** Lo que solo hace falta en la chacra: se baja al ir por primera vez. */
  private traerCosas(): Promise<Cosas> {
    return (this.cosas ??= Promise.all([
      abrirPaquete(`${this.op.recursos}chacra.bin`),
      abrirPaquete(`${this.op.recursos}siembra.bin`),
    ]).then(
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
  /** Lleva a una de las tres tierras. `tapado`: cuándo el fundido ya cubre la vista. */
  async irAChacra(id: IdTierra, tapado: Promise<unknown>): Promise<void> {
    const e = this.etapa;
    this.salirDelHuerto();
    if (!this.enChacra) await new Promise<void>((r) => this.alCerrar(r));
    const [{ Chacra }, cosas, pano] = await Promise.all([
      import("./chacra"),
      this.traerCosas(),
      this.pano?.id === id ? this.pano.t : e.textura(`pano_${id}`, { mip: false, repite: true }),
      this.traerPersona(),
      tapado,
    ]);
    if (!this.vivo) return;
    this.bucle.parar();
    try {
      this.chacra ??= new Chacra({ etapa: e, sonido: this.sonido, carro: this.carro, rec: this.inv.rec }, cosas, {
        cambio: (q) => this.av.chacra(q),
        cosecho: (c, desde) => this.cosechado(c, desde),
        falta: (f) => this.av.falta(f),
        pieza: (p) => this.av.pieza(p),
      });
      const q = this.chacra;
      q.quieto = this.op.quieto;
      this.dejarDeSenalar();
      this.lienzo.style.cursor = "";
      this.entrada.suelta();
      if (this.globo) this.globo.dataset.abierto = "false";
      const antes = this.pano;
      this.pano = { id, t: pano };
      await q.montar(id, pano);
      if (antes && antes.t !== pano) antes.t.dispose();
      if (!q.activa) q.entrar(this.persona, this.vista.activa);
      await q.calentar();
      this.jugador.parar();
      e.regulador.pausa(1.2);
      for (let i = 0; i < 2 && this.vivo; i++) {
        this.cuadro(0, reloj.uT.value);
        await siguiente();
      }
      e.aligerar();
    } finally {
      if (this.vivo && !this.enPausa) this.bucle.empezar();
    }
  }
  /** Vuelve a la tienda con la carretilla en las manos, si trae cosecha. */
  async salirDeChacra(tapado: Promise<unknown>): Promise<void> {
    const q = this.chacra;
    if (!q?.activa) return;
    await tapado;
    if (!this.vivo) return;
    q.salir();
    this.av.chacra(null);
    this.lienzo.style.cursor = "";
    this.entrada.suelta();
    this.moviles.add(this.carro.grupo);
    this.fijo = false;
    const p = this.persona,
      j = this.jugador;
    if (!this.llevar.si && this.carro.cuantas) {
      Object.assign(j.p, this.aparcado.asidero);
      j.giro = j.cuerpo = this.aparcado.giro;
      j.mira = j.op.inclina;
      if (this.llevar.tomar()) this.ocupa();
    }
    if (p) {
      this.moviles.add(p.grupo);
      p.alPisar = (f) => this.sonido.paso(f);
      p.colocar(...this.parado(), j.cuerpo);
    }
    this.firma = "";
    this.inv.sombrear();
    this.etapa.regulador.pausa(0.8);
    this.cuadro(0, reloj.uT.value);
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
      const L = this.inv.unidades.filter((u) => u.producto === producto && !this.vacias.has(u.id)),
        u0 = L[0];
      if (!u0) return;
      const cx = u0.mesa.x + u0.puesto.dx,
        f = this.frente(u0.mesa, cx),
        lado = Math.sign(f.p.z - u0.mesa.z),
        nota = (u: Unidad): number => lado * u.z * 1.4 - Math.abs(u.x - cx);
      this.elegir(L.reduce((a, b) => (nota(b) > nota(a) + 1e-6 ? b : a)));
    });
  }
  private elegir(u: Unidad): void {
    this.ficha = { unidad: u, fase: "yendo" };
    this.preparar(u.producto);
    const j = this.jugador;
    if (Math.hypot(u.x - j.p.x, u.z - j.p.z) < ALCANCE) {
      j.parar();
      this.tomar(u);
      return;
    }
    const f = this.frente(u.mesa, u.x, u.z);
    this.marcar(f.p);
    j.ir(f.p, { giro: Math.atan2(f.p.x - u.x, f.p.z - u.z), mira: MIRA_MESA }, () => {
      if (this.ficha?.unidad === u && this.ficha.fase === "yendo") this.tomar(u);
    });
  }
  private tomar(u: Unidad): void {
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
  private sacarDeMesa(u: Unidad): void {
    this.inv.lote.ver(this.inv.pieza[u.id]!, false);
    this.selector.activar(u.id, false);
    this.inv.sombrear();
  }
  private ponerEnMesa(u: Unidad): void {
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
      this.vacias.add(u.id);
    } else {
      const c = this.etapa.camara;
      if (u) {
        desde = { p: new Vector3(u.x, u.y, u.z), q: new Quaternion().setFromAxisAngle(ARRIBA, u.giro) };
        this.sacarDeMesa(u);
        this.vacias.add(u.id);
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
  cuadrar(producto: string, cuantas: number): void {
    if (!this.tiene(producto)) {
      // las canastas de la chacra vienen con ella: si las trae de otra visita, se bajan ahora
      if (cuantas)
        void this.traerCosas().then(
          () => this.vivo && this.cuadrar(producto, cuantas),
          () => undefined,
        );
      return;
    }
    let v = this.carro.visibles(producto);
    while (v > cuantas && this.carro.quitar(producto)) v--;
    for (; v < cuantas; v++) if (!this.carro.poner(producto, 1 + (v % 2))) break;
  }
  vaciar(): void {
    this.carro.vaciar();
  }
  /** Camina hasta donde quedó el carro y lo toma. */
  tomarCarro(): void {
    if (this.llevar.si || this.llevar.cambiando || this.huerto.activo) return;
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
  /** Pasa a atender la caja: Saúl deja su sitio y los clientes vienen de uno en uno. `tapado`: cuándo el fundido ya cubre la vista. */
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
        if (cerca(p)) this.sonido[que === "pasa" ? "lector" : "cobra"]();
      },
      compro: (q, id) => this.av.compro(q, id, g.seNota(q) && cerca(g.donde(q)!.p)),
      mesa: { cliente: new Vector3(x, y, z1), pasado: new Vector3(x, y, z2) },
    });
  }
  /** Los clientes que ya llegaron al vivero. */
  clientes(): IdPersona[] {
    return this.gente?.clientes() ?? [];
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
    if (this.senalada || this.senaladaPersona) {
      if (this.senalada) this.inv.lote.tono(this.inv.pieza[this.senalada.id]!, NORMAL);
      this.senalada = null;
      this.senaladaPersona = null;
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
      if (this.senalada || this.senaladaPersona || this.aroMeta) this.dejarDeSenalar();
      return;
    }
    const f = `${q.x},${q.y},${c.position.x.toFixed(3)},${c.position.z.toFixed(3)},${c.rotation.x.toFixed(3)},${c.rotation.y.toFixed(3)},${this.gente?.firma ?? 0}`;
    if (f === this.firma) return;
    this.firma = f;
    const b = this.bajo(q.x, q.y, false),
      u = b.que === "planta" ? b.unidad : null;
    const quien = b.que === "persona" ? b.quien : null;
    if (u !== this.senalada || quien !== this.senaladaPersona) {
      if (this.senalada) this.inv.lote.tono(this.inv.pieza[this.senalada.id]!, NORMAL);
      if (u) this.inv.lote.tono(this.inv.pieza[u.id]!, REALCE);
      this.senalada = u;
      this.senaladaPersona = quien;
      this.av.senala(quien ? `persona:${quien}` : (u?.producto ?? null));
    }
    this.lienzo.style.cursor =
      u || quien || b.que === "carro" || b.que === "caja" || b.que === "huerto" || b.que === "nota" ? "pointer" : "";
    if (b.que === "piso") {
      const d = this.alcanzable(b.p);
      this.aro.position.x = d.x;
      this.aro.position.z = d.z;
      this.aroMeta = 0.5;
    } else this.aroMeta = 0;
    if ((u || quien) && this.etiqueta) {
      const e = this.etapa;
      if (u) _v.set(u.x, u.y + medidas.plantas[u.producto]!.alto + 0.05, u.z);
      else this.gente!.sobre(quien!, _v);
      _v.project(c);
      const x = lim((_v.x * 0.5 + 0.5) * e.ancho, 100, e.ancho - 100),
        y = Math.max(104, (0.5 - _v.y * 0.5) * e.alto);
      this.etiqueta.style.transform = `translate(-50%, -100%) translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`;
    }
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
    if (this.vista.visible || this.huerto.activo) u.ojos.set(x, 1.55, z);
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
    const r = g.paso(dt, u, c, this.vitrina.tapa, this.vista.t > 0.5 && !this.huerto.activo ? this.pies : null);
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
      c = e.camara;
    this.n++;
    reloj.uT.value = this.op.quieto ? 0 : t;
    if (this.enChacra) {
      this.chacra!.cuadro(dt, this.entrada.ejes());
      return;
    }
    if (!this.llevar.paso(dt)) j.paso(dt, this.entrada.ejes());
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
    c.updateMatrixWorld();
    this.carro.lejos = this.vista.t;
    const crece = h.paso(dt);
    let cambio = this.carro.paso(dt, this.llevar.lo) || (h.activo && crece);
    this.fijarCarro(cambio);
    if (this.seguir(dt)) cambio = true;
    if (this.mostrador?.paso(dt)) cambio = true;
    if (this.sueltos && this.moverSueltas(dt)) cambio = true;
    if (crece && !h.activo && this.n % 40 === 0) this.inv.sombrear();
    if (this.convivir(dt)) cambio = true;
    if (!this.vitrina.tapa) {
      this.senalar();
      this.inv.lote.detallar(c.position, e.perfil.lod);
      this.animarAros(dt);
      if (cambio) this.sombrearMoviles();
      this.gente?.sombrear(e.r, c);
      h.etiquetar(c, e.ancho, e.alto);
    } else if (cambio) this.carro.sucia = true;
    if (this.n % 30 === 0) this.revisar();
    const { x: cx, z: cz } = this.carro.grupo.position;
    viva.uCarro.value.set(cx, cz, Math.sin(this.carro.giro), Math.cos(this.carro.giro));
    e.r.info.reset();
    if (!this.vitrina.tapa) e.r.render(e.escena, c);
    this.vitrina.dibujar();
    this.apuntarPartes();
  }
  /** El carro quieto suma su sombra a la de la sala, que solo se rehace cuando deja de moverse lo que lleva. */
  private fijarCarro(cambia: boolean): void {
    const solo = this.llevar.guardado;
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
    p.opacidad = yo ? propia : v.opacidad;
    p.paso(dt, {
      x,
      z,
      giro: j.cuerpo,
      mira: j.giro,
      cabeceo: j.mira,
      ojos: yo ? this.etapa.camara : undefined,
      ...(this.llevar.empuja ? { manijas: c.asas() } : {}),
      empuja: this.llevar.empuja && (j.rapidez > 0.06 || Math.abs(j.w) > 0.12 || c.levantada > 0.3),
    });
    return p.sucia || !antes;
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
    const A = plano.andenes,
      ch = !this.huerto.activo && p.x > A.gradas[0]!.x - 2.1 && Math.abs(p.z) < A.bancal.z + 0.75;
    if (ch !== this.cercaHuerto) {
      this.cercaHuerto = ch;
      this.av.cercaHuerto(ch);
    }
    const K = plano.canal,
      cc: IdNota | null = ch
        ? null
        : p.x > K.x0 - 1.7 && p.z > K.z0 - 0.3 && p.z < K.z1 + 0.3
          ? "canal"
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
    const dx = (K.x0 + K.x1) / 2 - p.x,
      dz = lim(p.z, K.z0, K.z1) - p.z,
      d = Math.hypot(dx, dz),
      g = this.jugador.giro;
    this.sonido.arroyo(1 / (1 + (d / 1.5) ** 2), d > 0.1 ? (dx * Math.cos(g) - dz * Math.sin(g)) / d : 0);
    for (const id of this.vacias) {
      const u = this.inv.unidades[id]!;
      if (this.ficha?.unidad !== u && Math.hypot(u.x - p.x, u.z - p.z) > 1.6 && !this.seVe(u.x, u.y + 0.2, u.z))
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
    this.chacra?.destruir();
    this.inv?.lote.destruir();
    this.etapa.destruir();
  }
}
