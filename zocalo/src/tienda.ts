import { create } from "zustand";
import type { Nivel } from "@motor/calidad";
import { cuantos, leerCarro, type Linea, poner, unidades } from "@motor/dinero";
import type { Motivo } from "@motor/ui/Fallo";
import { cumplido } from "@motor/ui/Meta";
import { LAS_OCHO, type Logros, revivirLogros, SIN_LOGROS, tramos } from "./datos/meta";
import { type Pc, revive } from "./asesor/pc";
import { paraArmar } from "./datos/compat";
import { equipoDe, type IdEquipo } from "./datos/equipos";
import type { IdNota } from "./datos/notas";
import type { IdPersona, Lugar } from "./datos/personas";
import { type Categoria, existe, type Filtro, producto, PRODUCTOS, SIN_FILTRO } from "./datos/productos";
import type { EstadoMesa, OrdenMesa } from "./escena/mesa";
import type { Mundo } from "./escena/mundo";
import {
  type Avance,
  EMPIEZA,
  empezada,
  escenaDe,
  fin,
  PASOS,
  puso,
  responder,
  revivir,
  seguir,
  volver,
} from "./mesa/clase";

export const TOPE = 10;
export type Panel = "meta" | "catalogo" | "guia" | "carrito" | "caja" | "clase";
/** De qué va la asesoría: mejorar la PC que ya tiene o elegir una nueva. */
export type Modo = "mejorar" | "nueva";
/** carga: abriendo la tienda · lista: se puede pasear · plana: catálogo sin 3D · fallo: algo no cargó */
export type Fase = "carga" | "lista" | "plana" | "fallo";
export interface Ajustes {
  sonido: boolean;
  calidad: Nivel;
  fps: boolean;
  /** tercera persona */ lejos: boolean;
  /** menos movimiento, para quien se maree. No mira el ajuste del sistema: caminar es la tienda, no un adorno */ quieto: boolean;
}
export interface Aviso {
  n: number;
  texto: string;
  detalle?: string;
  accion?: "carrito" | "mesa" | "deshacer" | "meta";
}
/** `encajan`: solo lo que sirve con lo que ya se lleva. */
export interface Busqueda extends Filtro {
  encajan: boolean;
}
export interface Estado {
  fase: Fase;
  /** por qué no hay 3D, si no lo hay */ motivo: Motivo;
  avance: number;
  panel: Panel | null;
  ficha: string | null;
  /** lo que ya tiene enfrente y puede girar */ enMano: string | null;
  senalada: string | null;
  enCaja: boolean;
  yendoACaja: boolean;
  pista: boolean;
  cercaMesa: boolean;
  /** pared con algo que contar que tiene a un paso */ cerca: IdNota | null;
  nota: IdNota | null;
  /** con quién conversa, y ante qué estaba parada esa persona */ charla: {
    quien: IdPersona;
    ante: Lugar | null;
  } | null;
  /** alguien de la tienda que tiene a un paso */ junto: IdPersona | null;
  /** lo que alguien dice en voz alta */ dice: { n: number; quien: IdPersona; texto: string } | null;
  /** computadora de la isla que se está mirando */ equipo: IdEquipo | null;
  /** cómo va el armado, mientras se está en la mesa */ mesa: EstadoMesa | null;
  /** tiene el carrito en las manos; si no, camina suelto */ lleva: boolean;
  /** se ve a la persona desde atrás; `trayendo` mientras se carga */ lejos: boolean;
  trayendo: boolean;
  carro: Linea[];
  filtro: Busqueda;
  ajustes: Ajustes;
  aviso: Aviso | null;
  modo: Modo;
  /** su PC de verdad; solo se guarda en este navegador */ pc: Pc | null;
  /** por dónde va en la clase de armado, y si está en ella */ clase: Avance;
  enClase: boolean;
  /** lo que lleva hecho de su meta */ logros: Logros;
}

const LLAVE = {
  carro: "zocalo:carrito",
  ajustes: "zocalo:ajustes",
  pc: "zocalo:mi-pc",
  clase: "zocalo:clase",
  logros: "zocalo:logros",
} as const;
const lee = (k: string): string | null => {
  try {
    return localStorage.getItem(k);
  } catch {
    return null;
  }
};
const guarda = (k: string, v: unknown): void => {
  try {
    localStorage.setItem(k, JSON.stringify(v));
  } catch {
    /* navegación privada o sin espacio: se sigue sin guardar */
  }
};
function leerAjustes(): Ajustes {
  const a: Ajustes = { sonido: false, calidad: "auto", fps: false, lejos: false, quieto: false };
  try {
    const j = JSON.parse(lee(LLAVE.ajustes) ?? "{}") as Partial<Ajustes>;
    a.sonido = j.sonido === true;
    a.fps = j.fps === true;
    a.lejos = j.lejos === true;
    a.quieto = j.quieto === true;
    if (j.calidad && ["auto", "alta", "media", "baja"].includes(j.calidad)) a.calidad = j.calidad;
  } catch {
    /* ajustes dañados: se usan los de siempre */
  }
  return a;
}
function leerPc(): Pc | null {
  try {
    return revive(JSON.parse(lee(LLAVE.pc) ?? "null"));
  } catch {
    return null;
  }
}
function leerClase(): Avance {
  try {
    return revivir(JSON.parse(lee(LLAVE.clase) ?? "null")) ?? EMPIEZA;
  } catch {
    return EMPIEZA;
  }
}
function leerLogros(): Logros {
  try {
    return revivirLogros(JSON.parse(lee(LLAVE.logros) ?? "null"));
  } catch {
    return SIN_LOGROS;
  }
}
export const SIN_BUSQUEDA: Busqueda = { ...SIN_FILTRO, encajan: false };

/** La portada, o el aviso de que no abrió, está encima: lo de atrás no debe recibir el foco. */
export const tapada = (s: Pick<Estado, "fase">): boolean => s.fase === "carga" || s.fase === "fallo";
export const useTienda = create<Estado>()(() => ({
  fase: "carga",
  motivo: "equipo",
  avance: 0,
  panel: null,
  ficha: null,
  enMano: null,
  senalada: null,
  enCaja: false,
  yendoACaja: false,
  pista: true,
  cercaMesa: false,
  cerca: null,
  nota: null,
  charla: null,
  junto: null,
  dice: null,
  equipo: null,
  mesa: null,
  lleva: false,
  lejos: false,
  trayendo: false,
  carro: leerCarro(lee(LLAVE.carro), existe),
  filtro: SIN_BUSQUEDA,
  ajustes: leerAjustes(),
  aviso: null,
  modo: "mejorar",
  pc: leerPc(),
  clase: leerClase(),
  enClase: false,
  logros: leerLogros(),
}));
const pon = useTienda.setState,
  ve = useTienda.getState;
/** Después de un fallo de la interfaz: todo cerrado y sin 3D, con lo que la persona ya tenía. */
export function sinEscena(): void {
  const { carro, ajustes, pc, clase, logros } = ve();
  pon({ ...useTienda.getInitialState(), carro, ajustes, pc, clase, logros, fase: "plana" });
}
const DE_MUESTRA: Linea[] = [
  { id: "intel-3", n: 1 },
  { id: "placa-b760m", n: 1 },
];
/** Lo que hay en el carrito. Detrás de la portada, algo de muestra: las ventanas se ensayan llenas (ensayarVentanas). */
export const loQueLleva = (s: Estado): Linea[] => (s.carro.length || s.fase !== "carga" ? s.carro : DE_MUESTRA);
/** La mesa trabaja con las últimas piezas elegidas de cada tipo. */
const aLaMesa = (): void => mundo?.llevaPara(paraArmar(ve().carro).map((p) => p.id));
useTienda.subscribe((s, a) => {
  if (s.carro !== a.carro) {
    guarda(LLAVE.carro, s.carro);
    aLaMesa();
  }
  if (s.ajustes !== a.ajustes) guarda(LLAVE.ajustes, s.ajustes);
  if (s.pc !== a.pc) guarda(LLAVE.pc, s.pc);
  if (s.clase !== a.clase) guarda(LLAVE.clase, s.clase);
  if (s.logros !== a.logros) guarda(LLAVE.logros, s.logros);
  if (s.enClase !== a.enClase || (s.enClase && s.clase !== a.clase)) mundo?.clase(s.enClase ? escenaDe(s.clase) : null);
  if (s.ajustes.quieto !== a.ajustes.quieto) calmar(s.ajustes.quieto);
  if (a.charla && s.charla?.quien !== a.charla.quien) mundo?.despedir();
  if (s.dice !== a.dice) mundo?.decir(s.dice?.quien ?? s.charla?.quien ?? null, s.dice?.texto);
});

/** La escena, cuando la hay y ya está lista. Mientras carga, o en la versión sin 3D, es null y todo lo demás funciona igual. */
let mundo: Mundo | null = null,
  pendiente: (() => void) | null = null;
const calmar = (si: boolean): void => {
  document.documentElement.dataset.quieto = String(si);
  mundo?.calmar(si);
};
calmar(ve().ajustes.quieto);
/** La escena obedece desde que está lista. Al conectarla se pone al día con lo que cambió en el carrito mientras cargaba. */
export const conectar = (m: Mundo | null, llevaba: Linea[] = []): void => {
  mundo = m;
  const { carro } = ve();
  if (m && carro !== llevaba) for (const { id } of [...llevaba, ...carro]) m.cuadrar(id, cuantos(carro, id));
};
export const elMundo = (): Mundo | null => mundo;
/** Lo que solo se hace en la escena, pedido mientras carga: se cierra la ventana y ocurre en cuanto se retira la portada. */
const espera = (orden: () => void): boolean => {
  if (mundo || ve().fase !== "carga") return false;
  pon({ panel: null, aviso: null });
  pendiente = orden;
  return true;
};
const loPendiente = (): void => {
  const orden = pendiente;
  pendiente = null;
  orden?.();
};

let avisos = 0,
  antes: Linea[] | null = null;
const avisar = (a: Omit<Aviso, "n">): void => pon({ aviso: { ...a, n: ++avisos } });
export const callar = (n: number): void => {
  if (ve().aviso?.n === n) pon({ aviso: null });
};
// ───────── la meta
/** Anota algo recién aprendido. Al completar un tramo se dice una vez. */
function lograr(n: Partial<Logros>): void {
  const antes = tramos(ve().logros),
    logros = { ...ve().logros, ...n };
  pon({ logros });
  const ahora = tramos(logros),
    i = ahora.findIndex((t, k) => cumplido(t) && !cumplido(antes[k]!));
  if (i < 0) return;
  const falta = ahora.find((t) => !cumplido(t));
  logrado = {
    texto: falta ? `Hecho: ${ahora[i]!.nombre.toLowerCase()}` : "Cumpliste tu meta",
    detalle: falta ? `Lo que sigue: ${falta.nombre.toLowerCase()}.` : "Ya sabes armar una PC.",
    accion: "meta",
  };
}
/** Se dice cuando la persona termina con lo que tiene delante. */
let logrado: Omit<Aviso, "n"> | null = null;
useTienda.subscribe((s, a) => {
  if (s.ficha && s.ficha !== a.ficha) {
    const c = producto(s.ficha).categoria;
    if (!s.logros.vistas.includes(c)) lograr({ vistas: [...s.logros.vistas, c] });
  }
  if (s.clase !== a.clase && fin(s.clase) && !s.logros.clase) lograr({ clase: true });
  if (s.mesa?.fase === "encendida" && !s.enClase && !s.logros.propia) lograr({ propia: true });
  if (logrado && !s.ficha && !s.enClase && s.fase !== "carga") {
    const l = logrado;
    logrado = null;
    queueMicrotask(() => avisar(l));
  }
});
/** Lleva a lo que sigue de cada tramo. */
export const irATramo: Record<string, () => void> = {
  conocer: () => {
    const c = LAS_OCHO.find((x) => !ve().logros.vistas.includes(x)) ?? "cpu";
    verDeCerca(PRODUCTOS.find((p) => p.categoria === c)!.id);
  },
  clase: () => irAClase(),
  propia: () => (paraArmar(ve().carro).length === LAS_OCHO.length ? irAMesa() : abrirAsesoria("nueva")),
};

/** Todo lo que se abre sobre la escena, cerrado: solo puede haber una cosa a la vez. */
const LIBRE = {
  panel: null,
  ficha: null,
  nota: null,
  charla: null,
  dice: null,
  equipo: null,
  pista: false,
  aviso: null,
  yendoACaja: false,
  enClase: false,
} as const;

// ───────── paneles
export function abrirPanel(panel: Panel): void {
  pendiente = null;
  pon({ panel, nota: null, charla: null, dice: null, equipo: null, yendoACaja: false, aviso: null });
}
export function cerrarPanel(): void {
  pon({ panel: null });
  if (pagado) {
    pagado = false;
    decir("cajero", "¡Gracias por tu compra! Que la disfrutes.");
  }
}
export function abrirAsesoria(modo: Modo = ve().modo): void {
  pon({ modo });
  abrirPanel("guia");
}
export const recordarPc = (pc: Pc | null): void => pon({ pc });
export const buscar = (f: Partial<Busqueda>): void => pon({ filtro: { ...ve().filtro, ...f } });
/** El catálogo ya filtrado: todas las piezas de un tipo, o solo las que encajan con lo que lleva. */
export function verOpciones(categoria: Categoria, encajan = true): void {
  pon({ filtro: { ...SIN_BUSQUEDA, categoria, encajan: encajan && ve().carro.length > 0 } });
  abrirPanel("catalogo");
}
/** Se acerca a la pieza en su estante, o muestra su ficha si no hay 3D. */
export function verDeCerca(id: string): void {
  if (espera(() => verDeCerca(id))) return;
  pon({ ...LIBRE, ficha: id });
  mundo?.abrir(id);
}
export function cerrarFicha(): void {
  if (!ve().ficha) return;
  pon({ ficha: null });
  mundo?.cerrar();
}
export const cerrarEquipo = (): void => {
  if (ve().equipo) pon({ equipo: null });
};

// ───────── carrito
/** Suma unidades y deja la línea al final: la mesa usa lo último que se eligió. */
function sumarLinea(L: Linea[], id: string, n: number): Linea[] {
  const M = poner(L, id, cuantos(L, id) + n, TOPE),
    l = M.find((x) => x.id === id)!;
  return [...M.filter((x) => x !== l), l];
}
const hermanas = (L: Linea[], id: string): Linea[] =>
  L.filter((l) => l.id !== id && producto(l.id).categoria === producto(id).categoria);
/** Desde la ficha: sus cajas vuelan al carrito. Con `cambia` dejan lo otro que llevaba de ese tipo. */
export function echar(id: string, n = 1, cambia = false): void {
  const s = ve(),
    fuera = cambia ? hermanas(s.carro, id) : [],
    base = s.carro.filter((l) => !fuera.includes(l)),
    habia = cuantos(base, id),
    carro = sumarLinea(base, id, n),
    van = cuantos(carro, id) - habia;
  pon({ carro, ficha: null });
  if (van < 1) {
    avisar({ texto: `Ya llevas ${TOPE}, el máximo por pedido` });
    mundo?.cerrar();
    return;
  }
  for (const l of fuera) mundo?.cuadrar(l.id, 0);
  mundo?.echar(id, van);
  avisar({
    texto: `${producto(id).nombre}, en tu carrito`,
    ...(fuera.length ? { detalle: `En lugar de ${fuera.map((l) => producto(l.id).nombre).join(" y ")}.` } : {}),
    accion: "carrito",
  });
}
/** Desde el catálogo o el carrito: cambia la cantidad sin moverse del sitio. */
export function cambiar(id: string, n: number): void {
  const carro = poner(ve().carro, id, n, TOPE);
  pon({ carro });
  mundo?.cuadrar(id, cuantos(carro, id));
}
/** Desde la asesoría: suma las que falten, sin moverse ni cerrar nada. */
export function sumar(ids: readonly string[]): void {
  const faltan = ids.filter((id) => !cuantos(ve().carro, id));
  pon({ carro: faltan.reduce((L, id) => sumarLinea(L, id, 1), ve().carro) });
  for (const id of faltan) mundo?.cuadrar(id, 1);
}
/** Desde el catálogo: la pone en lugar de las otras de su tipo. En la mesa, además, vuelve a ella. */
export function reemplazar(id: string): void {
  const s = ve(),
    fuera = hermanas(s.carro, id);
  pon({
    carro: sumarLinea(
      s.carro.filter((l) => !fuera.includes(l)),
      id,
      1,
    ),
  });
  for (const l of fuera) mundo?.cuadrar(l.id, 0);
  mundo?.cuadrar(id, cuantos(ve().carro, id));
}
const cuadrarTodo = (viejo: readonly Linea[], nuevo: readonly Linea[]): void => {
  for (const l of viejo) if (!cuantos(nuevo, l.id)) mundo?.cuadrar(l.id, 0);
  for (const l of nuevo) mundo?.cuadrar(l.id, l.n);
};
/** Devuelve el carrito a como estaba. */
export function reponer(L: Linea[]): void {
  const viejo = ve().carro;
  pon({ carro: L });
  cuadrarTodo(viejo, L);
}
export function vaciar(): void {
  pon({ carro: [] });
  mundo?.vaciar();
  mundo?.dejarCarro();
}
/** Una computadora entera. `en`: la de la isla de la que salen sus cajas. */
export function llevarTodo(ids: readonly string[], cambia: boolean, en?: IdEquipo): void {
  const viejo = ve().carro,
    carro = ids.reduce((L, id) => sumarLinea(L, id, 1), cambia ? [] : viejo);
  if (cambia && viejo.length) antes = viejo;
  pon({ ...LIBRE, carro });
  if (cambia) mundo?.vaciar();
  if (en) mundo?.echarTodo(ids, en);
  else for (const l of carro) mundo?.cuadrar(l.id, l.n);
  avisar({
    texto: `${ids.length} piezas, en tu carrito`,
    ...(cambia && viejo.length
      ? { detalle: "En lugar de lo que llevabas.", accion: "deshacer" }
      : { detalle: mundo ? "Puedes armarla en la mesa del fondo." : undefined, accion: mundo ? "mesa" : "carrito" }),
  });
}
export function deshacer(): void {
  if (antes) reponer(antes);
  antes = null;
  pon({ aviso: null });
}
/** Camina hasta la caja y abre el pedido al llegar. Sin 3D se abre de una vez. */
export function irACaja(): void {
  if (!mundo) {
    abrirPanel("caja");
    return;
  }
  if (ve().enCaja && unidades(ve().carro)) {
    abrirPanel("caja");
    return;
  }
  pon({ ...LIBRE, yendoACaja: unidades(ve().carro) > 0 });
  mundo.irACaja();
}

// ───────── mesa de armado
export function irAMesa(): void {
  if (espera(irAMesa)) return;
  pon({ ...LIBRE });
  mundo?.irAMesa();
}
export const salirDeMesa = (): void => mundo?.salirDeMesa();
export const enMesa = (o: OrdenMesa): void => mundo?.ordenMesa(o);

// ───────── la clase de armado
/** Va a la mesa a aprender. Retoma donde quedó, o empieza en el paso que se pida. Sin 3D es la misma clase por escrito. */
export function irAClase(paso?: number): void {
  if (!mundo) {
    abrirPanel("clase");
    return;
  }
  const c = ve().clase;
  pon({
    ...LIBRE,
    clase:
      paso !== undefined
        ? { ...EMPIEZA, paso, notas: paso ? c.notas : {} }
        : empezada(c)
          ? { ...EMPIEZA, paso: c.paso, notas: c.notas }
          : EMPIEZA,
    enClase: true,
  });
  mundo.irAMesa();
}
/** Tocó un punto o eligió una opción. */
export function responderClase(id: string): void {
  const a = ve().clase,
    b = responder(a, id);
  if (a === b) return;
  const bien = b.tarea > a.tarea || b.van.length > a.van.length;
  if (bien) mundo?.sonido.bien();
  else mundo?.sonido.topa();
  pon({ clase: b });
}
export const seguirClase = (): void => pon({ clase: seguir(ve().clase) });
export const volverClase = (): void => pon({ clase: volver(ve().clase) });
export const ponerlaPorMi = (): void => mundo?.ordenMesa({ t: "ponla" });
/** Deja la clase y se queda en la mesa con sus propias piezas. */
export const armarLaMia = (): void => pon({ enClase: false });
/** Deja la clase y la mesa. */
export const salirDeClase = (): void => salirDeMesa();

// ───────── lo que hay en la tienda además de cajas
/** Camina hasta la pared; al llegar se abre lo que cuenta. */
export function irANota(n: IdNota): void {
  pon({ ...LIBRE });
  mundo?.verNota(n);
}
export const cerrarNota = (): void => {
  if (ve().nota) pon({ nota: null });
};
/** Se acerca a alguien de la tienda para conversar. */
export function hablar(q: IdPersona): void {
  pon({ ...LIBRE });
  mundo?.hablar(q);
}
export const cerrarCharla = (): void => {
  if (ve().charla) pon({ charla: null, dice: null });
};
let frases = 0,
  /** acaba de pagar: el cajero lo despide al cerrar el recibo */ pagado = false;
export const decir = (quien: IdPersona, texto: string): void => pon({ dice: { n: ++frases, quien, texto } });
export const callarse = (n: number): void => {
  if (ve().dice?.n === n) pon({ dice: null });
};
export const yaPago = (): void => {
  pagado = !!mundo;
};
export function irAEquipo(e: IdEquipo): void {
  pon({ ...LIBRE });
  mundo?.verEquipo(e);
}

/** Toma el carrito, o lo deja para caminar con las manos libres. Lo que lleva dentro se conserva. */
export function tomarODejar(): void {
  const s = ve();
  if (!mundo || s.ficha || s.mesa || s.fase !== "lista") return;
  if (s.lleva) mundo.dejarCarro();
  else mundo.tomarCarro();
}

// ───────── ajustes
/** Pasa de mirar con los propios ojos a seguir a la persona desde atrás, y al revés. */
export function cambiarVista(): void {
  const s = ve();
  if (s.trayendo || s.mesa || s.fase !== "lista") return;
  ajustar({ lejos: !s.lejos });
  void mundo?.verLejos(!s.lejos).then(() => {
    const { nota, equipo, charla } = ve();
    if (!nota && !equipo && !charla) return;
    if (mundo?.pegado) {
      if (!s.lejos) {
        cerrarNota();
        cerrarCharla();
        cerrarEquipo();
      } /* si no, en el celular no se vería el cambio */
    } else if (nota) mundo?.verNota(nota);
    else if (equipo) mundo?.verEquipo(equipo);
    else if (charla) mundo?.hablar(charla.quien); /* que la persona no quede delante */
  });
}
export function ajustar(a: Partial<Ajustes>): void {
  const ajustes = { ...ve().ajustes, ...a };
  pon({ ajustes });
  if (a.sonido !== undefined) mundo?.sonido.encender(a.sonido);
}

// ───────── lo que cuenta el mundo
export const avisosDelMundo = {
  avance: (avance: number): void => {
    if (avance >= 1) {
      pon({ avance: 1, fase: "lista" });
      aLaMesa();
      loPendiente();
    } else pon({ avance: Math.max(avance, ve().avance) });
  },
  eligio: (id: string): void => pon({ ...LIBRE, ficha: id }),
  pideCerrar: (): void => {
    cerrarNota();
    cerrarCharla();
    cerrarEquipo();
    cerrarFicha();
  },
  enCaja: (enCaja: boolean): void => {
    if (enCaja && ve().yendoACaja) pon({ enCaja, yendoACaja: false, panel: "caja" });
    else pon({ enCaja });
  },
  tocoCaja: irACaja,
  seMovio: (): void => {
    const s = ve();
    if (s.enClase && !s.mesa) pon({ enClase: false });
    if (s.pista || s.yendoACaja || s.nota || s.equipo || s.charla)
      pon({
        pista: false,
        yendoACaja: false,
        nota: null,
        equipo: null,
        ...(s.charla ? { charla: null, dice: null } : {}),
      });
  },
  senala: (senalada: string | null): void => pon({ senalada }),
  enMano: (enMano: string | null): void => pon({ enMano }),
  apartada: (id: string): void =>
    avisar({
      texto: `${producto(id).nombre}, apartada en la caja`,
      detalle: "El carrito ya va lleno.",
      accion: "carrito",
    }),
  /** El equipo soltó la gráfica: pasa al volver de otra app. Casi siempre la devuelve enseguida y la página se abre sola; si tarda, se ofrece seguir sin 3D. */
  perdido: (): void => {
    conectar(null);
    pon({
      fase: "carga",
      avance: 0,
      panel: null,
      ficha: null,
      enMano: null,
      nota: null,
      charla: null,
      junto: null,
      dice: null,
      equipo: null,
      mesa: null,
      enClase: false,
    });
    let queda = 8;
    const cuenta = setInterval(() => {
      if (document.hidden || --queda > 0) return;
      clearInterval(cuenta);
      pon({ fase: "fallo", motivo: "grafica" });
    }, 500);
  },
  cercaMesa: (cercaMesa: boolean): void => pon({ cercaMesa }),
  tocoMesa: (): void => (ve().carro.length ? irAMesa() : irAClase()),
  mesa: (mesa: EstadoMesa | null): void => {
    const { enClase, clase: c } = ve();
    pon(mesa ? { mesa } : { mesa, aviso: null, enClase: false });
    if (!mesa && enClase && empezada(c))
      avisar({
        texto: `Tu clase queda en el paso ${c.paso + 1} de ${PASOS.length}`,
        detalle: "Al volver, sigues desde ahí.",
      });
  },
  puso: (c: Categoria): void => {
    const a = ve().clase,
      b = puso(a, c);
    if (a !== b) pon({ clase: b });
  },
  sinPiezas: (): void => {
    salirDeMesa();
    avisar({ texto: "No llegó el equipo de práctica", detalle: "Revisa tu conexión y vuelve a intentarlo." });
  },
  tocoEquipo: irAEquipo,
  equipo: (equipo: IdEquipo): void => pon({ equipo, pista: false }),
  cerca: (cerca: IdNota | null): void => pon({ cerca }),
  tocoNota: irANota,
  nota: (nota: IdNota): void => pon({ nota, pista: false }),
  tocoPersona: hablar,
  charla: (quien: IdPersona): void =>
    pon({ charla: { quien, ante: (mundo?.ante(quien) as Lugar | null) ?? null }, pista: false, dice: null }),
  junto: (junto: IdPersona | null): void => pon({ junto }),
  saluda: (quien: IdPersona): void => {
    const s = ve();
    if (s.panel || s.ficha || s.mesa || s.charla) return;
    decir(
      quien,
      quien === "asesora"
        ? "¡Hola! Soy Maribel. Te ayudo a elegir o te enseño a armar tu PC."
        : unidades(s.carro)
          ? "Buenas. Cuando quieras, pasamos tu pedido."
          : "Buenas. Aquí se paga; mira con calma.",
    );
  },
  pideCarro: tomarODejar,
  lleva: (lleva: boolean): void => pon({ lleva }),
  pideVista: cambiarVista,
  vista: (lejos: boolean, trayendo: boolean): void => pon({ lejos, trayendo }),
};
/** Nombre de lo que se señala: un producto o una computadora de la isla. */
export const esEquipo = (q: string): IdEquipo | null => (q.startsWith("equipo:") ? (q.slice(7) as IdEquipo) : null);
export { equipoDe };
export { esPersona } from "./datos/personas";
