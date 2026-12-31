import { escaneado, leerLista } from "@motor/codigo";
import { create } from "zustand";
import { type Nivel, ritmo } from "@motor/calidad";
import { cuantos, leerCarro, type Linea, poner, soles, unidades } from "@motor/dinero";
import type { Motivo } from "@motor/ui/Fallo";
import { cumplido } from "@motor/ui/Meta";
import type { Seccion } from "@motor/ventas/caja";
import { alcanza, type Compra, compraDe } from "@motor/ventas/compra";
import { hay } from "@motor/ventas/libro";
import { entregar, porRecoger, prepararPedidos, vinoPorLaApp } from "@motor/ventas/recojo";
import { LAS_OCHO, type Logros, revivirLogros, SIN_LOGROS, tramos } from "./datos/meta";
import { type Pc, revive } from "./asesor/pc";
import { type Armada, dentroDe, gabineteDe, leerArmadas, sueltas, vigentes } from "./datos/armadas";
import { faltan, paraArmar } from "./datos/compat";
import { equipoDe, type IdEquipo } from "./datos/equipos";
import type { IdNota } from "./datos/notas";
import { type IdPersona, type Lugar, PERSONAS } from "./datos/personas";
import { type Categoria, existe, type Filtro, ORDEN, producto, PRODUCTOS, SIN_FILTRO } from "./datos/productos";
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
import { turno } from "./turno";
import { caja, libro, SERVICIO } from "./ventas";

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
  /** tope de cuadros por segundo */ fpsTope: 30 | 60;
}
export interface Aviso {
  n: number;
  texto: string;
  detalle?: string;
  accion?: "carrito" | "mesa" | "deshacer" | "meta" | "caja" | "ventas" | "pedidos" | "recoger" | "app";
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
  /** en la mesa, el tipo de pieza que se está eligiendo */ eligiendo: Categoria | null;
  /** hacia dónde va, detrás del fundido */ viaje: "caja" | "salon" | null;
  /** está detrás del mostrador, vendiendo */ mostrador: boolean;
  /** llegó escaneando el código de este producto; se muestra mientras carga */ escaneado: string | null;
  /** tiene el carrito en las manos; si no, camina suelto */ lleva: boolean;
  /** se ve a la persona desde atrás; `trayendo` mientras se carga */ lejos: boolean;
  trayendo: boolean;
  carro: Linea[];
  /** de lo que lleva, las computadoras que ya armó */ armadas: Armada[];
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
  armadas: "zocalo:armadas",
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
  const a: Ajustes = { sonido: false, calidad: "auto", fps: false, lejos: false, quieto: false, fpsTope: 60 };
  try {
    const j = JSON.parse(lee(LLAVE.ajustes) ?? "{}") as Partial<Ajustes>;
    a.sonido = j.sonido === true;
    a.fps = j.fps === true;
    a.lejos = j.lejos === true;
    a.quieto = j.quieto === true;
    a.fpsTope = j.fpsTope === 30 ? 30 : 60;
    ritmo.tope = a.fpsTope;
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
const AL_ABRIR = leerCarro(lee(LLAVE.carro), existe);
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
  eligiendo: null,
  viaje: null,
  mostrador: false,
  escaneado: null,
  lleva: false,
  lejos: false,
  trayendo: false,
  carro: AL_ABRIR,
  armadas: leerArmadas(lee(LLAVE.armadas), AL_ABRIR),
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
  limpiarPerdido();
  const { carro, armadas, ajustes, pc, clase, logros } = ve();
  turno.parar();
  pon({ ...useTienda.getInitialState(), carro, armadas, ajustes, pc, clase, logros, fase: "plana" });
}
const DE_MUESTRA: Linea[] = [
  { id: "intel-3", n: 1 },
  { id: "placa-b760m", n: 1 },
];
/** Lo que hay en el carrito. Detrás de la portada, algo de muestra: las ventanas se ensayan llenas (ensayarVentanas). */
export const loQueLleva = (s: Estado): Linea[] => (s.carro.length || s.fase !== "carga" ? s.carro : DE_MUESTRA);
/** Lo que lleva en cajas: sin contar lo que ya va armado. */
export const enCajas = (s: Pick<Estado, "carro" | "armadas"> = ve()): Linea[] => sueltas(s.carro, s.armadas);
/** Las cajas que se ven en el carrito. Una armada cuya torre no está a la vista viaja en la caja de su gabinete. */
const cajasDe = (id: string): number => {
  const { carro, armadas } = ve();
  return (
    cuantos(carro, id) -
    dentroDe(armadas, id) +
    armadas.filter((a) => gabineteDe(a) === id && !mundo?.tienePc(a.k)).length
  );
};
const cuadrar = (ids: Iterable<string>): void => {
  for (const id of new Set(ids)) mundo?.cuadrar(id, cajasDe(id));
};
/** La mesa trabaja con las últimas piezas elegidas de cada tipo. */
const aLaMesa = (): void => mundo?.llevaPara(paraArmar(enCajas()).map((p) => p.id));
useTienda.subscribe((s, a) => {
  if (s.carro !== a.carro) {
    guarda(LLAVE.carro, s.carro);
    const armadas = vigentes(s.carro, s.armadas);
    if (armadas.length < s.armadas.length) pon({ armadas });
    else aLaMesa();
  }
  if (s.armadas !== a.armadas) {
    guarda(LLAVE.armadas, s.armadas);
    aLaMesa();
    mundo?.dejarPcs(s.armadas.map((x) => x.k));
    cuadrar([...a.armadas, ...s.armadas].flatMap((x) => x.ids));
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
  pendiente: (() => void) | null = null,
  cuentaPerdido: ReturnType<typeof setInterval> | null = null;
const limpiarPerdido = (): void => {
  if (!cuentaPerdido) return;
  clearInterval(cuentaPerdido);
  cuentaPerdido = null;
};
const calmar = (si: boolean): void => {
  document.documentElement.dataset.quieto = String(si);
  mundo?.calmar(si);
};
calmar(ve().ajustes.quieto);
/** La escena obedece desde que está lista. Al conectarla se pone al día con lo que cambió en el carrito mientras cargaba. */
export const conectar = (m: Mundo | null, llevaba: Linea[] = []): void => {
  if (m) limpiarPerdido();
  mundo = m;
  if (m) cuadrar([...llevaba, ...ve().carro].map((l) => l.id));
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
  antes: Pick<Estado, "carro" | "armadas"> | null = null;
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
  if (logrado && !s.ficha && !s.enClase && !s.mostrador && !s.viaje && s.fase !== "carga") {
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
  propia: () => (mundo ? irAMesa() : abrirAsesoria("nueva")),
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
  if (ve().mesa && !ve().enClase) {
    pon({ panel: null, eligiendo: categoria }); // en la mesa se elige ahí mismo, viendo cómo va quedando
    return;
  }
  pon({ filtro: { ...SIN_BUSQUEDA, categoria, encajan: encajan && enCajas().length > 0 } });
  abrirPanel("catalogo");
}
/** Si la página se abrió escaneando el código de un producto, lleva directo a él. */
export function alEscanear(): void {
  const lista = leerLista(location.href.replace(/^[^?]*/, `https://aqui/${caja.tienda}/`), caja.tienda, existe);
  if (lista) {
    history.replaceState(null, "", location.pathname + location.hash);
    alTraerLista(lista);
    return;
  }
  const id = escaneado(location.search, existe);
  if (id === null) return;
  history.replaceState(null, "", location.pathname + location.hash); // al recargar no vuelve a empezar por ahí
  if (!id) {
    const dice = (): void =>
      avisar({ texto: "Ese código no es de esta tienda", detalle: "Busca el producto por su nombre en el catálogo." });
    if (!espera(dice)) dice();
    return;
  }
  if (ve().fase === "carga") pon({ escaneado: id });
  verDeCerca(id);
}
// si al final no hay 3D, su ficha se abre igual
useTienda.subscribe((s) => {
  if (s.fase !== "plana" || !s.escaneado) return;
  pendiente = null;
  pon({ escaneado: null });
  verDeCerca(s.escaneado);
});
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
/** Cuántos se pueden llevar de un producto: el máximo por pedido, o los que quedan en la tienda. */
export const cabe = (id: string): number => Math.min(TOPE, hay(libro.ver(), id));
const noCabe = (id: string): Omit<Aviso, "n"> => ({
  texto: !cabe(id)
    ? `${producto(id).nombre}: agotado`
    : cabe(id) < TOPE
      ? `Ya llevas todo lo que queda de ${producto(id).nombre}`
      : `Ya llevas ${TOPE}, el máximo por pedido`,
});
/** Suma las unidades que haya y deja la línea al final: la mesa usa lo último que se eligió. */
function sumarLinea(L: Linea[], id: string, n: number): Linea[] {
  const habia = cuantos(L, id),
    M = poner(L, id, Math.max(habia, Math.min(habia + n, cabe(id))), TOPE),
    l = M.find((x) => x.id === id);
  return l ? [...M.filter((x) => x !== l), l] : M;
}
/** Las otras del mismo tipo que lleva en cajas. Lo ya armado no se toca. */
const hermanas = (id: string): string[] =>
  enCajas()
    .filter((l) => l.id !== id && producto(l.id).categoria === producto(id).categoria)
    .map((l) => l.id);
/** El pedido sin las cajas de esos productos. */
const sinCajas = (L: Linea[], ids: readonly string[]): Linea[] =>
  L.flatMap((l) => {
    const n = ids.includes(l.id) ? dentroDe(ve().armadas, l.id) : l.n;
    return n ? [{ id: l.id, n }] : [];
  });
/** El carrito que venía en un código, armado en un celular. */
function alTraerLista(L: readonly Linea[]): void {
  pon({
    carro: L.reduce((C, { id, n }) => poner(C, id, Math.max(cuantos(C, id), Math.min(n, cabe(id))), TOPE), ve().carro),
  });
  cuadrar(L.map((l) => l.id));
  const n = unidades(ve().carro),
    dice = (): void =>
      avisar(
        L.length
          ? {
              texto: "Tu lista ya está en el carrito",
              detalle: `${n === 1 ? "Llevas 1 producto" : `Llevas ${n} productos`}. Págalos en la caja.`,
              accion: "carrito",
            }
          : { texto: "Esa lista venía vacía", detalle: "Vuelve a crearla en la app." },
      );
  if (!espera(dice)) dice();
}
/** Desde la ficha: sus cajas vuelan al carrito. Con `cambia` dejan lo otro que llevaba de ese tipo. */
export function echar(id: string, n = 1, cambia = false): void {
  if (!cabe(id)) {
    avisar(noCabe(id));
    cerrarFicha();
    return;
  }
  const s = ve(),
    fuera = cambia ? hermanas(id) : [],
    base = sinCajas(s.carro, fuera),
    habia = cuantos(base, id),
    carro = sumarLinea(base, id, n),
    van = cuantos(carro, id) - habia;
  pon({ carro, ficha: null });
  if (van < 1) {
    avisar(noCabe(id));
    mundo?.cerrar();
    return;
  }
  cuadrar(fuera);
  mundo?.echar(id, van);
  avisar({
    texto: `${producto(id).nombre}, en tu carrito`,
    ...(fuera.length ? { detalle: `En lugar de ${fuera.map((x) => producto(x).nombre).join(" y ")}.` } : {}),
    accion: "carrito",
  });
}
/** Desde el catálogo o el carrito: cambia cuántas cajas lleva, sin moverse del sitio. */
export function cambiar(id: string, n: number): void {
  const van = dentroDe(ve().armadas, id);
  pon({ carro: poner(ve().carro, id, n + van, Math.max(van, cabe(id))) });
  cuadrar([id]);
}
/** Desde la asesoría: suma las que falten, sin moverse ni cerrar nada. */
export function sumar(ids: readonly string[]): void {
  const nuevas = ids.filter((id) => !cuantos(ve().carro, id)),
    sin = nuevas.find((id) => !cabe(id));
  pon({ carro: nuevas.reduce((L, id) => sumarLinea(L, id, 1), ve().carro) });
  cuadrar(nuevas);
  if (sin) avisar(noCabe(sin));
}
/** Desde el catálogo: la pone en lugar de las otras de su tipo. En la mesa, además, vuelve a ella. */
export function reemplazar(id: string): void {
  if (!cabe(id)) {
    avisar(noCabe(id));
    return;
  }
  const fuera = hermanas(id);
  pon({ carro: sumarLinea(sinCajas(ve().carro, fuera), id, 1) });
  cuadrar([...fuera, id]);
}
/** Devuelve el carrito a como estaba. */
export function reponer(L: Linea[], armadas = ve().armadas): void {
  const viejo = ve().carro;
  pon({ carro: L, armadas });
  cuadrar([...viejo, ...L].map((l) => l.id));
}
export function vaciar(): void {
  pon({ carro: [] });
  mundo?.vaciar();
  mundo?.dejarCarro();
}
/** Una computadora entera. `en`: la de la isla de la que salen sus cajas. */
export function llevarTodo(ids: readonly string[], cambia: boolean, en?: IdEquipo): void {
  const { carro: viejo, armadas } = ve(),
    habia = enCajas().map((l) => l.id),
    base = cambia ? sinCajas(viejo, habia) : viejo;
  if (cambia && habia.length) antes = { carro: viejo, armadas };
  if (cambia && en) {
    pon({ carro: base });
    cuadrar(habia);
  }
  const van: string[] = [],
    sin: string[] = [];
  let carro = base;
  for (const id of ids) {
    const mas = sumarLinea(carro, id, 1);
    (cuantos(mas, id) > cuantos(carro, id) ? van : sin).push(id);
    carro = mas;
  }
  pon({ ...LIBRE, carro });
  if (en) mundo?.echarTodo(van, en);
  else cuadrar([...habia, ...ids]);
  if (ve().mesa) {
    pon({ eligiendo: loQueFalta() }); // ya se ven llegar a la mesa
    return;
  }
  if (sin.length) {
    avisar({
      texto: `${van.length} de ${ids.length} piezas, en tu carrito`,
      detalle: `Por ahora no hay ${sin.map((id) => producto(id).nombre).join(" ni ")}.`,
      accion: cambia && habia.length ? "deshacer" : "carrito",
    });
    return;
  }
  avisar({
    texto: `${ids.length} piezas, en tu carrito`,
    ...(cambia && habia.length
      ? { detalle: "En lugar de lo que llevabas.", accion: "deshacer" }
      : { detalle: mundo ? "Puedes armarla en la mesa del fondo." : undefined, accion: mundo ? "mesa" : "carrito" }),
  });
}
export function deshacer(): void {
  if (antes) reponer(antes.carro, antes.armadas);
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
/** Empieza a elegir por la primera que falte. */
const loQueFalta = (): Categoria | null => {
  const L = paraArmar(enCajas());
  return L.length ? (faltan(L)[0] ?? null) : ORDEN[0]!;
};
/** En la mesa: toma esta pieza y, si ese sitio estaba vacío, pasa al siguiente tipo que falte. */
export function elegirPieza(id: string): void {
  if (!cabe(id)) return;
  const c = producto(id).categoria,
    habia = enCajas().some((l) => producto(l.id).categoria === c);
  reemplazar(id);
  mundo?.sonido.toma();
  if (!habia) siguienteTipo();
}
/** El tipo que sigue. Con todo lo necesario elegido, se pasa a armar. */
export function siguienteTipo(): void {
  const { eligiendo: c } = ve(),
    L = paraArmar(enCajas()),
    vacio = (x: Categoria): boolean => !L.some((p) => p.categoria === x),
    i = c ? ORDEN.indexOf(c) : -1;
  pon({ eligiendo: ORDEN.find((x, k) => k > i && vacio(x)) ?? faltan(L)[0] ?? null });
}
export const elegir = (eligiendo: Categoria | null): void => pon({ eligiendo });
let torres = 0;
/** La que acaba de encender pasa de la mesa al carrito, armada. Sus piezas se pagan como cualquier otra. */
export function llevarArmada(): void {
  const s = ve();
  if (!mundo || s.mesa?.fase !== "encendida") return;
  const ids = s.mesa.piezas.map((p) => p.id),
    k = Math.max(torres, ...s.armadas.map((a) => a.k)) + 1;
  torres = k;
  // primero se vacían sus cajas y luego llega ella: la bandeja queda libre
  for (const id of ids) mundo.cuadrar(id, Math.max(0, cajasDe(id) - ids.filter((x) => x === id).length));
  mundo.entregarPc(k);
  pon({ armadas: [...s.armadas, { k, ids }] });
  mundo.salirDeMesa();
  avisar({
    texto: "Tu PC armada va en tu carrito",
    detalle: "Llévala a la caja, o sigue mirando.",
    accion: "caja",
  });
}
/** Vuelve a la mesa a cambiarle algo. */
export function abrirArmada(k: number): void {
  const a = ve().armadas.find((x) => x.k === k);
  if (!a) return;
  // sus piezas quedan al final: son las que la mesa usa
  const ids = new Set(a.ids),
    carro = [...ve().carro.filter((l) => !ids.has(l.id)), ...ve().carro.filter((l) => ids.has(l.id))];
  mundo?.devolverPc(a.ids);
  pon({ carro, armadas: ve().armadas.filter((x) => x !== a) });
  irAMesa();
}
export function quitarArmada(k: number): void {
  const a = ve().armadas.find((x) => x.k === k);
  if (!a) return;
  const { carro } = ve(),
    queda = a.ids.reduce((L, id) => poner(L, id, cuantos(L, id) - 1, TOPE), carro);
  pon({ armadas: ve().armadas.filter((x) => x !== a), carro: queda });
}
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
export const armarLaMia = (): void => pon({ enClase: false, eligiendo: loQueFalta() });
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
/** ya se contó que las compras de los clientes llegan al sistema */
let contado = false;
let frases = 0,
  /** acaba de pagar: el cajero lo despide al cerrar el recibo */ pagado = false;
export const decir = (quien: IdPersona, texto: string): void => pon({ dice: { n: ++frases, quien, texto } });
export const callarse = (n: number): void => {
  if (ve().dice?.n === n) pon({ dice: null });
};
// ───────── pedidos que llegan de un celular
/** Wilmer lo entrega. Lo que faltaba pagar se paga ahí mismo. */
export async function recoger(numero: string): Promise<void> {
  const v = libro.ver().ventas.find((x) => x.numero === numero);
  if (!v) return;
  const r = await entregar(libro, v);
  if (!r.bien) {
    avisar({ texto: "No se pudo entregar", detalle: r.falta });
    return;
  }
  mundo?.sonido.cobra();
  const armada = v.renglones.some((l) => l.id === SERVICIO),
    piezas = v.renglones.filter((l) => l.id !== SERVICIO),
    es = armada ? "Aquí está tu computadora, armada y probada." : "Aquí tienes tus piezas.";
  avisar({
    texto: `Recogiste el pedido ${numero}`,
    // una computadora entera son ocho o más: nombrarlas todas taparía la tienda
    detalle:
      piezas.length > 3
        ? `${unidades(piezas)} piezas${armada ? ", armadas y probadas" : ""}.`
        : piezas.map((l) => `${l.n} × ${producto(l.id).nombre}`).join(", "),
  });
  if (!mundo) return;
  decir("cajero", v.cobrada ? `${es} ¡Que la disfrutes!` : `Son ${soles(v.total)}. ${es}`);
}
/** Hasta el mostrador; sin 3D no hay a dónde caminar y se entrega de una vez. */
export function irARecoger(): void {
  const v = porRecoger(libro.ver().ventas);
  if (!v) return;
  if (!mundo) {
    void recoger(v.numero);
    return;
  }
  irACaja();
  pon({ yendoACaja: false, panel: null }); // va por su pedido, no a pagar el carrito
}
/** La ronda por los pedidos: cuando cambia la caja, y al dejar de atenderla. */
const mirarPedidos = prepararPedidos(libro, {
  atiende: () => ve().mostrador,
  llegar: () =>
    avisar({
      texto: "Llegó un pedido desde un celular",
      detalle: `${PERSONAS.cajero.nombre} lo está preparando. Si quieres, atiéndelo tú.`,
      accion: "pedidos",
    }),
  estar: (v) =>
    avisar({ texto: `El pedido ${v.numero} está listo`, detalle: "Recógelo en la caja.", accion: "recoger" }),
});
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
  if (!mundo || s.ficha || s.mesa || s.mostrador || s.fase !== "lista") return;
  if (s.lleva) mundo.dejarCarro();
  else mundo.tomarCarro();
}

// ───────── atender la caja
/** lo que tarda el fundido en cubrir la vista: el mismo que en estilos.css */
const TAPA = 420;
const tapar = (viaje: NonNullable<Estado["viaje"]>): Promise<void> => {
  pon({ viaje });
  return new Promise((r) => setTimeout(r, ve().ajustes.quieto ? 60 : TAPA));
};
/** Pasa detrás del mostrador: vienen clientes y quien visita les vende con el sistema de la tienda. */
export async function atender(seccion: Seccion = "cobrar"): Promise<void> {
  if (espera(() => void atender(seccion))) return;
  const m = mundo;
  if (!m) {
    location.assign("./ventas/"); // sin 3D queda el sistema, que se usa igual
    return;
  }
  if (ve().viaje || ve().mostrador) return;
  pagado = false;
  pon({ ...LIBRE });
  await m.atender(tapar("caja"));
  if (mundo !== m) return;
  pon({ mostrador: true, junto: null, aviso: null });
  turno.empezar({
    clientes: () => m.clientes(),
    llamar: (q, llego) => m.llamar(q, llego),
    despedir: (q) => m.despacha(q),
    mostrar: (L) => m.enMostrador(L),
    pasados: (L) => m.pasados(L),
    decir,
    suena: (que) => (que === "pasa" ? m.sonido.lector() : que === "no" ? m.sonido.no() : m.sonido.cobra()),
  });
  caja.ir(seccion);
  pon({ viaje: null });
}
export async function dejarDeAtender(): Promise<void> {
  const m = mundo;
  if (!m || !ve().mostrador || ve().viaje) return;
  const { atendidos: n, vendido } = turno.use.getState();
  await m.dejarDeAtender(tapar("salon"));
  if (mundo !== m) return;
  turno.parar();
  pon({ mostrador: false, viaje: null, dice: null });
  if (n)
    avisar({
      texto: `Atendiste a ${n === 1 ? "1 cliente" : `${n} clientes`}`,
      detalle: `Por la caja pasaron ${soles(vendido)}.`,
    });
  mirarPedidos();
}

// ───────── ajustes
/** Pasa de mirar con los propios ojos a seguir a la persona desde atrás, y al revés. */
export function cambiarVista(): void {
  const s = ve(),
    m = mundo;
  if (!m || s.trayendo || s.mesa || s.mostrador || s.fase !== "lista") return;
  const destino = !s.lejos;
  void m.verLejos(destino).then((ok) => {
    if (mundo !== m || ok !== destino) return;
    ajustar({ lejos: destino });
    const { nota, equipo, charla } = ve();
    if (!nota && !equipo && !charla) return;
    if (m.pegado) {
      if (destino) {
        cerrarNota();
        cerrarCharla();
        cerrarEquipo();
      } /* si no, en el celular no se vería el cambio */
    } else if (nota) m.verNota(nota);
    else if (equipo) m.verEquipo(equipo);
    else if (charla) m.hablar(charla.quien); /* que la persona no quede delante */
  });
}
export function ajustar(a: Partial<Ajustes>): void {
  if (a.fpsTope) ritmo.tope = a.fpsTope;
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
      if (vinoPorLaApp())
        avisar({
          texto: "Ese código es para la app",
          detalle: "Ábrela, entra como cliente y escanéalo ahí.",
          accion: "app",
        });
      if (ve().escaneado) pon({ escaneado: null });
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
  apartada: (id: string | null): void =>
    avisar({
      texto: `${id ? producto(id).nombre : "Tu PC armada"}, apartada en la caja`,
      detalle: "El carrito ya va lleno.",
      accion: "carrito",
    }),
  /** El equipo soltó la gráfica: pasa al volver de otra app. Casi siempre la devuelve enseguida y la página se abre sola; si tarda, se ofrece seguir sin 3D. */
  perdido: (): void => {
    conectar(null);
    turno.parar();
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
      viaje: null,
      mostrador: false,
    });
    limpiarPerdido();
    let queda = 8;
    cuentaPerdido = setInterval(() => {
      if (document.hidden || --queda > 0) return;
      limpiarPerdido();
      pon({ fase: "fallo", motivo: "grafica" });
    }, 500);
  },
  cercaMesa: (cercaMesa: boolean): void => pon({ cercaMesa }),
  tocoMesa: irAMesa,
  mesa: (mesa: EstadoMesa | null): void => {
    const { enClase, clase: c, mesa: habia } = ve();
    pon(
      mesa
        ? { mesa, ...(habia || enClase ? {} : { eligiendo: loQueFalta() }) }
        : { mesa, aviso: null, enClase: false, eligiendo: null },
    );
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
    if (s.panel || s.ficha || s.mesa || s.charla || s.mostrador || s.viaje) return;
    decir(
      quien,
      quien === "asesora"
        ? "¡Hola! Soy Maribel. Te ayudo a elegir o te enseño a armar tu PC."
        : unidades(s.carro)
          ? "Buenas. Cuando quieras, pasamos tu pedido."
          : "Buenas. Aquí se paga; mira con calma.",
    );
  },
  /** De unos cuantos que le gustan, el que está más a mano de la caja. */
  quiere: (_: IdPersona, L: readonly { id: string; lejos: number }[]): string | null => {
    const D = L.filter((x) => alcanza(libro, x.id));
    if (!D.length) return null;
    const tres = Array.from({ length: 3 }, () => D[Math.floor(Math.random() * D.length)]!);
    return tres.reduce((a, b) => (b.lejos < a.lejos ? b : a)).id;
  },
  cuenta: (quien: IdPersona, id: string): Compra => compraDe(libro, PERSONAS[quien].nombre, id),
  comenta: (quien: IdPersona, texto: string): void => {
    const s = ve();
    if (s.fase === "lista" && !s.panel && !s.ficha && !s.charla && !s.mostrador && !s.viaje && !s.mesa)
      decir(quien, texto);
  },
  /** La primera vez que se ve a alguien comprar, se cuenta a dónde fue a parar esa venta. */
  compro: (quien: IdPersona, id: string, visto: boolean): void => {
    if (!visto || contado) return;
    // cuando ya se despidieron: el aviso taparía lo que dice quien cobra
    setTimeout(() => {
      const s = ve();
      if (contado || s.fase !== "lista" || s.aviso || s.panel || s.ficha || s.charla || s.mostrador || s.viaje) return;
      contado = true;
      avisar({
        texto: `${PERSONAS[quien].nombre} se llevó ${producto(id).nombre}`,
        detalle: "Su venta ya está en el sistema de la tienda.",
        accion: "ventas",
      });
    }, 3200);
  },
  pideCarro: tomarODejar,
  pasa: (id: string): void => void caja.pasar(id),
  repite: (): void => turno.repetir(),
  lleva: (lleva: boolean): void => pon({ lleva }),
  pideVista: cambiarVista,
  vista: (lejos: boolean, trayendo: boolean): void => pon({ lejos, trayendo }),
};
/** Nombre de lo que se señala: un producto o una computadora de la isla. */
export const esEquipo = (q: string): IdEquipo | null => (q.startsWith("equipo:") ? (q.slice(7) as IdEquipo) : null);
export { equipoDe };
export { esPersona } from "./datos/personas";
