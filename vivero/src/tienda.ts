import { escaneado, leerLista } from "@motor/codigo";
import type { Raton } from "@motor/entrada";
import { create } from "zustand";
import { type Nivel, ponerEfectos, ritmo } from "@motor/calidad";
import { cuantos, leerCarro, type Linea, poner, soles, total, unidades } from "@motor/dinero";
import type { Motivo } from "@motor/ui/Fallo";
import type { Seccion } from "@motor/ventas/caja";
import { alcanza, type Compra, compraDe } from "@motor/ventas/compra";
import type { Pago } from "@motor/pagos";
import { hay, numeroLibre, type Venta } from "@motor/ventas/libro";
import { entregar, paraLlevar, porRecoger, prepararPedidos, TRAE, vinoPorLaApp } from "@motor/ventas/recojo";
import { cumplido } from "@motor/ui/Meta";
import { acciones, type Orden, TECLAS } from "./acciones";
import { type IdPieza, type IdTierra, PIEZAS, tierra, tierraDe } from "./datos/chacra";
import type { EstadoChacra } from "./escena/chacra";
import type { EstadoHuerto } from "./escena/huerto";
import type { Mundo, Visto } from "./escena/mundo";
import { conocida, type Mal, MALES, malesDe, type Prueba, saber, SABERES, seConoce, TODO } from "./datos/conocer";
import { tramos } from "./datos/meta";
import type { IdNota } from "./datos/notas";
import { type IdPersona, type Lugar, PERSONAS } from "./datos/personas";
import { existe, producto, PRODUCTOS } from "./datos/productos";
import { type Cultivo, CULTIVOS, type Falta, type Herramienta } from "./huerto/parcela";
import { turno } from "./turno";
import { APP, caja, libro } from "./ventas";

export const TOPE = 20;
export type Panel = "meta" | "catalogo" | "guia" | "cuaderno" | "carretilla" | "caja" | "cosecha";
export type Pestana = "comprar" | "conocer" | "cuidar";
/** carga: abriendo el vivero · lista: se puede pasear · plana: catálogo sin 3D · fallo: algo no cargó */
export type Fase = "carga" | "lista" | "plana" | "fallo";
/** Lo que muestra la app en el celular de quien visita. */
export type Pantalla = "camara" | "pedido" | "pago" | "codigo" | "real";
/** El cajero comprueba en el sistema un pedido hecho con la app. */
export interface Revision {
  venta: Venta;
  /** codigo: lo lee · cosas: compara lo que traes con lo que pediste · pago: falta cobrarlo · listo: entregado */ paso:
    "codigo" | "cosas" | "pago" | "listo";
  /** cuántos renglones van */ van: number;
}
export interface Ajustes {
  sonido: boolean;
  calidad: Nivel;
  fps: boolean;
  /** tercera persona */ lejos: boolean;
  /** menos movimiento, para quien se maree. No mira el ajuste del sistema: caminar es la tienda, no un adorno */ quieto: boolean;
  /** tope de cuadros por segundo */ fpsTope: 30 | 60;
  /** brillos, bruma, reflejos y contraluz */ efectos: boolean;
  /** un clic en la escena deja preso el ratón: se mira con solo moverlo */ raton: boolean;
}
export interface Aviso {
  n: number;
  texto: string;
  detalle?: string;
  producto?: string;
  accion?: "carretilla" | "deshacer" | "meta" | "ventas" | "pedidos" | "recoger" | "app";
}
export interface Estado {
  /** cómo mira el ratón ahora mismo */ raton: Raton;
  /** se quiso usar algo que todavía no se alcanza: se dice un momento */ acercate: boolean;
  /** a cuánto del centro se hizo el clic que lo tomó: de ahí vuelve el punto */ desde: [number, number] | null;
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
  /** los ajustes están abiertos: piden el cursor */ enAjustes: boolean;
  cercaHuerto: boolean;
  /** la última entrada cerrada ante la que llegó */
  puerta: IdTierra | null;
  /** lo que el cliente eligió cosechar él mismo: abre la entrada de su zona hasta que se cobra */
  pedido: { cultivo: Cultivo; tierra: IdTierra; listo: boolean } | null;
  /** pieza con historia que tiene a un paso */ cerca: IdNota | null;
  /** la que se está contando */ nota: IdNota | null;
  /** con quién conversa, y ante qué estaba parada esa persona */ charla: {
    quien: IdPersona;
    ante: Lugar | null;
  } | null;
  /** alguien del vivero que tiene a un paso */ junto: IdPersona | null;
  /** lo que alguien dice en voz alta */ dice: { n: number; quien: IdPersona; texto: string } | null;
  /** lo sembrado y lo que toca hacer, mientras se trabaja el bancal */ huerto: EstadoHuerto | null;
  /** la chacra, mientras se está en ella */ chacra: EstadoChacra | null;
  /** pasa detrás del mostrador o vuelve de él, tras un fundido */ viaje: "caja" | "salon" | null;
  /** está detrás del mostrador, vendiendo */ mostrador: boolean;
  /** llegó escaneando el código de este producto; se muestra mientras carga */ escaneado: string | null;
  /** pieza de la chacra que se está contando */ pieza: IdPieza | null;
  /** tiene la carretilla en las manos; si no, camina suelto */ lleva: boolean;
  /** está en cuclillas */ agachado: boolean;
  /** se ve a la persona desde atrás; `trayendo` mientras se carga */ lejos: boolean;
  trayendo: boolean;
  /** en la ficha: qué se mira de la planta, por qué parte se va, qué se le está haciendo pasar y de qué se la acaba de curar */ pestana: Pestana;
  parte: number;
  prueba: Prueba | null;
  mal: Mal | null;
  curada: Mal | null;
  /** el cuaderno de campo: por planta, un bit por cada parte que ya se vio */ cuaderno: Record<string, number>;
  /** los males que ya supo curar */ curadas: Mal[];
  /** la que se busca con una pista, y si toca proponerlo */ busca: string | null;
  invita: boolean;
  /** el celular en la mano, y qué muestra */ celular: Pantalla | null;
  /** lo que ve su cámara y el último producto que leyó */ visor: Visto;
  visto: string | null;
  /** el número del pedido que hizo con la app y todavía no le entregan */ miPedido: string | null;
  revisa: Revision | null;
  carro: Linea[];
  ajustes: Ajustes;
  aviso: Aviso | null;
}

const LLAVE = {
  carro: "retono:carretilla",
  ajustes: "retono:ajustes",
  cuaderno: "retono:cuaderno",
  curadas: "retono:curadas",
  miPedido: "retono:pedido",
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
  const a: Ajustes = { sonido: false, calidad: "auto", fps: false, lejos: false, quieto: false, efectos: true, fpsTope: 60, raton: true };
  try {
    const j = JSON.parse(lee(LLAVE.ajustes) ?? "{}") as Partial<Ajustes>;
    a.sonido = j.sonido === true;
    a.fps = j.fps === true;
    a.lejos = j.lejos === true;
    a.quieto = j.quieto === true;
    a.fpsTope = j.fpsTope === 30 ? 30 : 60;
    ritmo.tope = a.fpsTope;
    a.efectos = j.efectos !== false;
    a.raton = j.raton !== false;
    ponerEfectos({ quiere: a.efectos });
    if (j.calidad && ["auto", "alta", "media", "baja"].includes(j.calidad)) a.calidad = j.calidad;
  } catch {
    /* ajustes dañados: se usan los de siempre */
  }
  return a;
}

/** Lo anotado en otra visita. Lo que no se entienda se deja fuera. */
export function leerCuaderno(t: string | null): Record<string, number> {
  try {
    const j = JSON.parse(t ?? "{}") as Record<string, unknown>;
    return Object.fromEntries(
      SABERES.flatMap(({ id }) => {
        const v = j[id];
        return Number.isInteger(v) && (v as number) > 0 ? [[id, (v as number) & TODO(id)]] : [];
      }).filter(([, v]) => v),
    );
  } catch {
    return {};
  }
}

export function leerCuradas(t: string | null): Mal[] {
  try {
    const j: unknown = JSON.parse(t ?? "[]");
    return Array.isArray(j) ? MALES.map((m) => m.id).filter((m) => j.includes(m)) : [];
  } catch {
    return [];
  }
}

/** El pedido de otra visita, si todavía espera en la caja. */
function leerPedido(): string | null {
  try {
    const n: unknown = JSON.parse(lee(LLAVE.miPedido) ?? "null");
    return libro.ver().ventas.some((v) => v.numero === n && v.estado === "lista") ? (n as string) : null;
  } catch {
    return null;
  }
}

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
  raton: "libre",
  acercate: false,
  desde: null,
  enCaja: false,
  yendoACaja: false,
  pista: true,
  enAjustes: false,
  cercaHuerto: false,
  pedido: null,
  puerta: null,
  cerca: null,
  nota: null,
  charla: null,
  junto: null,
  dice: null,
  huerto: null,
  chacra: null,
  viaje: null,
  mostrador: false,
  escaneado: null,
  pieza: null,
  lleva: false,
  agachado: false,
  lejos: false,
  trayendo: false,
  pestana: "comprar",
  parte: 0,
  prueba: null,
  mal: null,
  curada: null,
  cuaderno: leerCuaderno(lee(LLAVE.cuaderno)),
  curadas: leerCuradas(lee(LLAVE.curadas)),
  busca: null,
  invita: false,
  celular: null,
  visor: "nada",
  visto: null,
  miPedido: leerPedido(),
  revisa: null,
  carro: leerCarro(lee(LLAVE.carro), existe),
  ajustes: leerAjustes(),
  aviso: null,
}));
const pon = useTienda.setState,
  ve = useTienda.getState;
/** Después de un fallo de la interfaz: todo cerrado y sin 3D, con lo que la persona ya tenía. */
export function sinEscena(): void {
  const { carro, ajustes, cuaderno, curadas, miPedido } = ve();
  turno.parar();
  pon({ ...useTienda.getInitialState(), miPedido, carro, ajustes, cuaderno, curadas, fase: "plana" });
}
/** Un tramo recién cumplido: se dice cuando termina con lo que tiene delante. */
let logrado: Omit<Aviso, "n"> | null = null;
const DE_MUESTRA: Linea[] = [{ id: "romero", n: 2 }];
/** Lo que hay en la carretilla. Detrás de la portada, algo de muestra: las ventanas se ensayan llenas (ensayarVentanas). */
export const loQueLleva = (s: Estado): Linea[] => (s.carro.length || s.fase !== "carga" ? s.carro : DE_MUESTRA);
useTienda.subscribe((s, a) => {
  if (s.carro !== a.carro) guarda(LLAVE.carro, s.carro);
  if (s.ajustes !== a.ajustes) guarda(LLAVE.ajustes, s.ajustes);
  if (s.cuaderno !== a.cuaderno) guarda(LLAVE.cuaderno, s.cuaderno);
  if (s.curadas !== a.curadas) guarda(LLAVE.curadas, s.curadas);
  if (s.miPedido !== a.miPedido) guarda(LLAVE.miPedido, s.miPedido);
  if (s.celular !== a.celular) mundo?.celular(s.celular && (s.celular === "camara" ? "camara" : "mano"));
  if (s.cuaderno !== a.cuaderno || s.curadas !== a.curadas) {
    const antes = tramos(a.cuaderno, a.curadas),
      ahora = tramos(s.cuaderno, s.curadas),
      t = ahora.find((x, i) => cumplido(x) && !cumplido(antes[i]!)),
      falta = ahora.find((x) => !cumplido(x)),
      /* la primera la cuenta la invitación a buscar otra */ avanza = ahora.find((x, i) => x.va > 1 && x.va > antes[i]!.va && !cumplido(x));
    if (!t && avanza) logrado = { texto: avanza.nombre, detalle: `Llevas ${avanza.va} de ${avanza.de}.`, accion: "meta" };
    if (t)
      logrado = {
        texto: falta ? `Hecho: ${t.nombre.toLowerCase()}` : "Cumpliste tu meta",
        detalle: falta ? `Lo que sigue: ${falta.nombre.toLowerCase()}.` : "Ya sabes cuidar plantas y sembrar.",
        accion: "meta",
      };
  }
  if (logrado && !s.ficha && !s.huerto && !s.chacra && !s.mostrador && s.fase === "lista") {
    const l = logrado;
    logrado = null;
    queueMicrotask(() => avisar(l));
  }
  if (a.charla && s.charla?.quien !== a.charla.quien) mundo?.despedir();
  if (s.dice !== a.dice) mundo?.decir(s.dice?.quien ?? s.charla?.quien ?? null, s.dice?.texto);
});

const calmar = (si: boolean): void => {
  document.documentElement.dataset.quieto = String(si);
  mundo?.calmar(si);
};
useTienda.subscribe((s, a) => {
  if (s.ajustes.quieto !== a.ajustes.quieto) calmar(s.ajustes.quieto);
});

/** La escena, cuando la hay y ya está lista. Mientras carga, o en la versión sin 3D, es null y todo lo demás funciona igual. */
let mundo: Mundo | null = null,
  pendiente: (() => void) | null = null;
calmar(ve().ajustes.quieto);
/** La escena obedece desde que está lista. Al conectarla se pone al día con lo que cambió en la carretilla mientras cargaba. */
export const conectar = (m: Mundo | null, llevaba: Linea[] = []): void => {
  mundo = m;
  const { carro } = ve();
  if (m && carro !== llevaba) for (const { id } of [...llevaba, ...carro]) m.cuadrar(id, enBandeja(id));
  if (m) for (const { id } of miVenta()?.renglones ?? []) m.cuadrar(id, enBandeja(id));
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

let avisos = 0;
const avisar = (a: Omit<Aviso, "n">): void => pon({ aviso: { ...a, n: ++avisos } });
export const callar = (n: number): void => {
  if (ve().aviso?.n === n) pon({ aviso: null });
};

const CALLADO = { nota: null, pieza: null, charla: null, dice: null, celular: null, revisa: null } as const;

// ───────── paneles
export function abrirPanel(panel: Panel): void {
  pendiente = null;
  pon({ panel, ...CALLADO, yendoACaja: false, aviso: null });
}
export function cerrarPanel(): void {
  /* dentro de una zona no hay reja delante: la que se puso fue para abrir su lista */
  pon(ve().chacra ? { panel: null, puerta: null } : { panel: null });
  if (pagado) {
    pagado = false;
    decir("cajero", "¡Gracias! Riégalas al llegar a casa, solo si la tierra está seca.");
  }
}
/** Se acerca a la planta en el vivero, o muestra su ficha si no hay 3D. */
export function verDeCerca(id: string): void {
  if (espera(() => verDeCerca(id))) return;
  pon({ panel: null, ...CALLADO, pista: false, yendoACaja: false, aviso: null });
  if (deChacra(id)) {
    pon({ ficha: id }); // no está en las mesas: se muestra su retrato, y se cosecha
    return;
  }
  if (ve().chacra) {
    void volverDeChacra().then((si) => si && verDeCerca(id));
    return;
  }
  abre(id);
  mundo?.abrir(id);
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
/** Lo que no se vende en las mesas: hay que ir a cosecharlo, o pedirlo por el catálogo. */
export const deChacra = (id: string): boolean => producto(id).zona === "chacra";
export function cerrarFicha(): void {
  if (!ve().ficha) return;
  pon({ ficha: null });
  mundo?.cerrar();
  proponer();
}

// ───────── conocer y cuidar
const anotar = (id: string, i: number): Record<string, number> => {
  const c = ve().cuaderno,
    antes = c[id] ?? 0,
    ya = antes | (ve().fase === "plana" ? TODO(id) : 1 << i); // sin 3D se leen todas las partes de una vez
  return ya === antes ? c : { ...c, [id]: ya };
};
/** Una planta nueva en la ficha: sana y entera. Si era la de la pista, se cuenta cuál es. */
function abre(id: string): void {
  const { busca, pestana } = ve(),
    hallada = busca === id,
    p: Pestana = hallada ? "conocer" : pestana;
  pon({
    ficha: id,
    parte: 0,
    prueba: null,
    mal: null,
    curada: null,
    invita: false,
    pestana: p,
    cuaderno: p === "conocer" && seConoce(id) ? anotar(id, 0) : ve().cuaderno,
  });
  if (hallada) {
    pon({ busca: null });
    avisar({ texto: `La encontraste: ${producto(id).nombre}`, detalle: saber(id)!.pista });
    mundo?.sonido.bien();
  } else if (busca) avisar({ texto: "No es esta", detalle: `Pista: ${saber(busca)!.pista}` });
}
/** La planta acaba de llegar a la mano: se le hace lo que se haya pedido mientras venía. */
function alDia(): void {
  const { ficha: id, pestana, parte, prueba, mal } = ve();
  if (!id) return;
  if (mal) mundo?.enfermar(mal);
  else if (prueba) probar(prueba);
  else if (pestana === "conocer" && parte) mundo?.mirarParte(saber(id)?.partes[parte]?.id ?? null);
}
/** Deja la planta como estaba. */
const calmarla = (): void => {
  const { mal, prueba } = ve();
  if (mal) mundo?.enfermar(null);
  if (prueba) mundo?.probar(null);
};
export function cambiarPestana(pestana: Pestana): void {
  if (pestana === ve().pestana) return;
  calmarla();
  pon({ pestana, prueba: null, mal: null, curada: null });
  if (pestana === "conocer") verParte(ve().parte);
  else mundo?.mirarParte(null);
}
/** Pasa a otra parte de la planta y la anota en el cuaderno. */
export function verParte(i: number): void {
  const { ficha: id, prueba, cuaderno } = ve(),
    P = saber(id ?? "")?.partes;
  if (!id || !P?.[i]) return;
  const antes = conocida(cuaderno, id);
  if (prueba) mundo?.probar(null);
  pon({ parte: i, prueba: null, cuaderno: anotar(id, i) });
  mundo?.mirarParte(P[i].id);
  if (!antes && conocida(ve().cuaderno, id)) mundo?.sonido.bien();
}
export function probar(prueba: Prueba | null): void {
  pon({ prueba });
  const { ficha: id, parte } = ve();
  mundo?.probar(prueba);
  /* de noche o con lluvia cambia entera: se la ve de lejos */ if (prueba === "noche" || prueba === "lluvia")
    mundo?.mirarParte(null, false);
  else if (!prueba && id) mundo?.mirarParte(saber(id)?.partes[parte]?.id ?? null);
}
/** Le hace pasar algo a la planta, o la cura de lo que tenga. */
export function enfermar(mal: Mal | null): void {
  const s = ve();
  if (s.mal === mal) return;
  if (s.pestana !== "cuidar") cambiarPestana("cuidar");
  pon({
    mal,
    curada: mal ? null : s.mal,
    ...(!mal && s.mal && !s.curadas.includes(s.mal) ? { curadas: [...s.curadas, s.mal] } : {}),
  });
  mundo?.enfermar(mal);
}

// ───────── buscar con una pista
let propuesto = false;
/** Después de ver una planta sin llevarla, se propone el juego una sola vez. */
const proponer = (): void => {
  const s = ve();
  if (propuesto || s.busca || s.fase !== "lista" || !porConocer().length) return;
  propuesto = true;
  pon({ invita: true });
};
const porConocer = (): string[] =>
  SABERES.filter((s) => seConoce(s.id) && !conocida(ve().cuaderno, s.id)).map((s) => s.id);
export function darPista(): void {
  propuesto = true;
  const { busca, ficha } = ve(),
    L = porConocer().filter((id) => id !== busca && id !== ficha),
    sola = L.length ? L : porConocer();
  if (ficha) cerrarFicha();
  pon({
    panel: null,
    ...CALLADO,
    pista: false,
    aviso: null,
    yendoACaja: false,
    invita: false,
    busca: sola[Math.floor(Math.random() * sola.length)] ?? null,
  });
  if (!sola.length) avisar({ texto: "Ya las conoces todas", detalle: "No queda ninguna pista por dar." });
}
export const dejarPista = (): void => pon({ busca: null, invita: false });
/** Para quien se rinde: la lleva hasta ella. */
export function mostrarla(): void {
  const id = ve().busca;
  if (!id) return;
  pon({ busca: null, pestana: "conocer" });
  verDeCerca(id);
}
export function conocer(id: string): void {
  pon({ busca: null, pestana: "conocer" });
  verDeCerca(id);
}

// ───────── carretilla
/** Cuántos se pueden llevar de un producto: el máximo por pedido, o los que quedan en la tienda. */
export const cabe = (id: string): number => Math.min(TOPE, hay(libro.ver(), id));
const noCabe = (id: string): Omit<Aviso, "n"> => ({
  texto: !cabe(id)
    ? `${producto(id).nombre}: agotado`
    : cabe(id) < TOPE
      ? `Ya llevas los ${cabe(id)} que quedan`
      : `Ya llevas ${TOPE}, el máximo por pedido`,
  producto: id,
});
/** El pedido hecho con la app que falta entregar. */
export const miVenta = (numero = ve().miPedido): Venta | undefined => (numero ? libro.ver().ventas.find((v) => v.numero === numero) : undefined);
/** Cuántos se ven en la bandeja: los que faltan pagar y los del pedido que falta entregar. */
const enBandeja = (id: string): number => cuantos(ve().carro, id) + cuantos(miVenta()?.renglones ?? [], id);
/** La carretilla que venía en un código, armada en un celular. */
function alTraerLista(L: readonly Linea[]): void {
  let carro = ve().carro;
  for (const { id, n } of L) carro = poner(carro, id, Math.max(cuantos(carro, id), Math.min(n, cabe(id))), TOPE);
  pon({ carro });
  for (const { id } of L) mundo?.cuadrar(id, enBandeja(id));
  const n = unidades(carro),
    dice = (): void =>
      avisar(
        L.length
          ? { texto: "Tu lista ya está en la carretilla", detalle: `${n === 1 ? "Llevas 1 producto" : `Llevas ${n} productos`}. Págalos en la caja.`, accion: "carretilla" }
          : { texto: "Esa lista venía vacía", detalle: "Vuelve a crearla en la app." },
      );
  if (!espera(dice)) dice();
}
/** Desde la ficha: la planta vuela a la carretilla. */
export function echar(id: string, n = 1): void {
  const antes = cuantos(ve().carro, id),
    carro = poner(ve().carro, id, Math.max(antes, Math.min(antes + n, cabe(id))), TOPE),
    van = cuantos(carro, id) - antes;
  pon({ carro, ficha: null });
  if (van < 1) {
    avisar(noCabe(id));
    mundo?.cerrar();
    return;
  }
  mundo?.echar(id, van);
  avisar({ texto: `${producto(id).nombre}, en tu carretilla`, producto: id, accion: "carretilla" });
}
/** Desde el catálogo o la carretilla: cambia la cantidad sin moverse del sitio. */
export function cambiar(id: string, n: number): void {
  const carro = poner(ve().carro, id, n, cabe(id)),
    { pedido } = ve(),
    van = cuantos(carro, id);
  pon({ carro });
  /* si deja lo que él mismo cosechó, puede volver a cosecharlo */
  if (pedido?.listo && !van && CULTIVOS[pedido.cultivo].producto === id) pon({ pedido: { ...pedido, listo: false } });
  mundo?.cuadrar(id, enBandeja(id), true);
}
let antesDeDevolver: Linea[] = [];
/** Se arrepintió: vuelve a su mesa. El aviso deja deshacerlo. */
export function devolver(id: string, n = 1): void {
  const antes = ve().carro,
    habia = cuantos(antes, id),
    van = Math.min(n, habia);
  if (!van) return;
  antesDeDevolver = antes;
  cambiar(id, habia - van);
  const p = producto(id),
    quedan = habia - van;
  avisar({
    texto: van > 1 ? `Devolviste ${van}: ${p.nombre}` : `Devolviste: ${p.nombre}`,
    detalle: quedan ? `Todavía llevas ${quedan}.` : "Ya no va en tu carretilla.",
    producto: id,
    accion: "deshacer",
  });
}
/** Deja la carretilla vacía: todo vuelve a las mesas. */
export function devolverTodo(): void {
  for (const l of ve().carro) cambiar(l.id, 0);
}
/** Devuelve la carretilla a como estaba. */
export function reponer(antes: Linea[]): void {
  pon({ carro: antes });
  for (const l of antes) mundo?.cuadrar(l.id, enBandeja(l.id), true);
}
export function vaciar(): void {
  pon({ carro: [] });
  mundo?.vaciar();
  const mio = miVenta();
  if (mio) for (const { id } of mio.renglones) mundo?.cuadrar(id, enBandeja(id));
  else mundo?.dejarCarro();
}
/** Camina hasta la caja y abre el pedido al llegar. Sin 3D se abre de una vez. */
export function irACaja(): void {
  if (!mundo) {
    abrirPanel("caja");
    return;
  }
  if (ve().chacra) {
    pon({ panel: null, ...CALLADO, aviso: null });
    void volverDeChacra().then((si) => si && irACaja());
    return;
  }
  if (ve().enCaja && unidades(ve().carro)) {
    abrirPanel("caja");
    return;
  }
  pon({ panel: null, ficha: null, ...CALLADO, pista: false, aviso: null, yendoACaja: unidades(ve().carro) > 0 });
  mundo.irACaja();
}

// ───────── huerto
/** El bancal de la sala dio paso a las zonas: quien pide el huerto va a la Costa. */
export function irAlHuerto(): void {
  void irAChacra();
}
export const salirDelHuerto = (): void => mundo?.salirDelHuerto();
export const usarHerramienta = (h: Herramienta | null): void => mundo?.herramienta(h);
export const sembrarCon = (c: Cultivo): void => mundo?.sembrarCon(c);
const FALTAS: Record<Falta, Omit<Aviso, "n">> = {
  cerca: { texto: "Muy cerca de otra mata", detalle: "Deja un palmo de tierra entre las dos." },
  lleno: { texto: "El bancal está completo", detalle: "Cosecha algo para hacer sitio." },
};

// ───────── la chacra
/** lo que tarda el fundido en cubrir la vista: el mismo que en estilos.css */
const TAPA = 420;
const tapar = (viaje: NonNullable<Estado["viaje"]>): Promise<void> => {
  pon({ viaje });
  return new Promise((r) => setTimeout(r, ve().ajustes.quieto ? 60 : TAPA));
};
let ultima: IdTierra = "costa";
/** Desde esta compra, el cliente puede cosechar su producto él mismo. */
export const COMPRA_PARA_COSECHAR = 20;
export const totalCarro = (): number => total(ve().carro, (id) => producto(id).precio);
/** Se lleva el producto ya listo, sin ir a la zona. */
export const llevarListo = (c: Cultivo): void => llevarUno(CULTIVOS[c].producto);
/** Lo que se vende de una zona, abierto desde dentro de ella. */
export function verDeZona(id: IdTierra): void {
  pon({ puerta: id });
  abrirPanel("cosecha");
}
export function llevarUno(id: string): void {
  const antes = cuantos(ve().carro, id),
    carro = poner(ve().carro, id, antes + 1, TOPE);
  if (cuantos(carro, id) === antes) {
    avisar({ texto: `Ya llevas ${TOPE}, el máximo por pedido`, producto: id });
    return;
  }
  pon({ carro });
  avisar({ texto: `${producto(id).nombre}, en tu carretilla`, producto: id, accion: "carretilla" });
}
/** Lo cosecha él mismo: se abre la zona donde se da. */
export function cosecharYo(c: Cultivo): void {
  if (totalCarro() < COMPRA_PARA_COSECHAR) return;
  const donde = tierraDe(c);
  pon({ pedido: { cultivo: c, tierra: donde, listo: false }, panel: null });
  mundo?.abrirZona(donde);
  avisar({
    texto: `Vas a cosechar: ${CULTIVOS[c].nombre}`,
    detalle: `Se abrió la entrada de la ${tierra(donde).nombre}. Cosecha y paga en la caja.`,
  });
}
/** Al ponerse en camino se cierra todo lo demás. */
const DESPEJADO = {
  panel: null,
  ficha: null,
  ...CALLADO,
  pista: false,
  invita: false,
  aviso: null,
  yendoACaja: false,
  busca: null,
} as const;
/** Va caminando a una de las tres tierras y entra por su puerta. Devuelve si llegó: quien se mueve por su cuenta cambia de idea. */
export async function irAChacra(id: IdTierra = ve().pedido?.tierra ?? ultima): Promise<boolean> {
  const pedido = ve().pedido;
  if (!pedido) {
    abrirPanel("cosecha"); // primero se elige qué cosechar
    return false;
  }
  if (pedido.tierra !== id) {
    avisar({ texto: `La ${tierra(id).nombre} está cerrada`, detalle: `El pedido es de la ${tierra(pedido.tierra).nombre}.` });
    return false;
  }
  if (espera(() => void irAChacra(id))) return false;
  const m = mundo;
  if (!m || ve().viaje) return false;
  if (ve().chacra?.tierra === id) return true;
  pon(DESPEJADO);
  try {
    return await m.irAChacra(id);
  } catch (x) {
    console.warn("Sin chacra:", x);
    avisar({ texto: "No se pudo llegar a la chacra", detalle: "Revisa tu conexión y vuelve a intentarlo." });
    return false;
  }
}
/** Va a la tierra donde se da ese cultivo, con su semilla ya elegida. */
export async function irASembrar(c: Cultivo): Promise<void> {
  if (await irAChacra(tierraDe(c))) mundo?.sembrarEnChacra(c);
}
/** Sale caminando por la puerta de la zona. Devuelve si salió. */
export async function volverDeChacra(): Promise<boolean> {
  if (!mundo || !ve().chacra || ve().viaje) return false;
  pon({ ...CALLADO, aviso: null });
  return mundo.salirDeChacra();
}
export const irAPieza = (p: IdPieza): void => {
  pon({ panel: null, ...CALLADO, aviso: null });
  mundo?.verPieza(p);
};
/** La siguiente de la misma tierra: dando la vuelta se ven todas. */
export const otraPieza = (p: IdPieza): IdPieza | null => {
  const L = (Object.keys(PIEZAS) as IdPieza[]).filter((x) => PIEZAS[x].tierra === PIEZAS[p].tierra);
  return L.length > 1 ? L[(L.indexOf(p) + 1) % L.length]! : null;
};

// ───────── Cajamarca
/** Camina hasta la pieza; al llegar se abre lo que se cuenta de ella. */
export function irANota(n: IdNota): void {
  pon({ panel: null, ficha: null, ...CALLADO, pista: false, aviso: null, yendoACaja: false });
  mundo?.verNota(n);
}
export const cerrarNota = (): void => {
  if (ve().nota || ve().pieza) pon({ nota: null, pieza: null });
};

// ───────── la gente
/** Se acerca a alguien del vivero para conversar. */
export function hablar(q: IdPersona): void {
  pon({ panel: null, ficha: null, ...CALLADO, pista: false, invita: false, aviso: null, yendoACaja: false });
  mundo?.hablar(q);
}
export const cerrarCharla = (): void => {
  if (ve().charla) pon({ charla: null, dice: null });
};
/** ya se contó que las compras de los clientes llegan al sistema */
let contado = false;
let frases = 0,
  /** acaba de pagar: quien cobra lo despide al cerrar el recibo */ pagado = false;
export const decir = (quien: IdPersona, texto: string): void => pon({ dice: { n: ++frases, quien, texto } });
export const callarse = (n: number): void => {
  if (ve().dice?.n === n) pon({ dice: null });
};
// ───────── pedidos que llegan de un celular
/** El cajero lo entrega. Lo que faltaba pagar se paga ahí mismo. */
export async function recoger(numero: string): Promise<void> {
  const v = libro.ver().ventas.find((x) => x.numero === numero);
  if (!v) return;
  const r = await entregar(libro, v);
  if (!r.bien) {
    avisar({ texto: "No se pudo entregar", detalle: r.falta });
    return;
  }
  if (v.cobrada) mundo?.sonido.campana();
  else mundo?.sonido.cobra();
  avisar({
    texto: `Recogiste el pedido ${numero}`,
    detalle: v.renglones.map((l) => `${l.n} × ${producto(l.id).nombre}`).join(", "),
  });
  if (mundo) decir("cajero", v.cobrada ? "Aquí lo tienes. ¡Que crezcan bonitas!" : `Son ${soles(v.total)}. ¡Gracias!`);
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
  pon({ yendoACaja: false, panel: null }); // va por su pedido, no a pagar la carretilla
}
/** La ronda por los pedidos: cuando cambia la caja, y al dejar de atenderla. */
const mirarPedidos = prepararPedidos(libro, {
  atiende: () => ve().mostrador,
  llegar: () =>
    avisar({
      texto: "Llegó un pedido desde un celular",
      detalle: "El cajero lo está preparando. Si quieres, atiéndelo tú.",
      accion: "pedidos",
    }),
  estar: (v) =>
    avisar({ texto: `El pedido ${v.numero} está listo`, detalle: "Recógelo en la caja.", accion: "recoger" }),
});
export const yaPago = (): void => {
  pagado = !!mundo;
  cerrarCosecha();
};
/** Lo que él mismo cosechó ya se pagó: su zona se vuelve a cerrar. */
const cerrarCosecha = (): void => {
  if (ve().pedido?.listo) {
    pon({ pedido: null });
    mundo?.abrirZona(null);
    avisar({ texto: "¡Gracias por tu compra!", detalle: "La entrada se volvió a cerrar." });
  }
};

// ───────── el celular, con la app
/** Lo saca listo para escanear, o lo guarda. Si ya hay un pedido por entregar, muestra su código. */
export function sacarCelular(): void {
  const s = ve();
  if (s.celular) return guardarCelular();
  if (!mundo || s.fase !== "lista" || s.mostrador || s.viaje || s.huerto || s.revisa) return;
  if (s.ficha) cerrarFicha();
  pon({
    panel: null,
    ...CALLADO,
    pista: false,
    invita: false,
    aviso: null,
    yendoACaja: false,
    visto: null,
    visor: "nada",
    celular: s.miPedido && !s.carro.length ? "codigo" : s.chacra ? "pedido" : "camara",
  });
}
export const guardarCelular = (): void => pon({ celular: null });
export const verEnCelular = (celular: Pantalla): void => pon({ celular, ...(celular === "camara" ? { visto: null } : {}) });
/** Suma a la carretilla lo que acaba de leer. La misma de siempre: se ve en la bandeja y en «Ver carretilla». */
export function agregarVisto(): void {
  const id = ve().visto;
  if (!id) return;
  const antes = cuantos(ve().carro, id),
    carro = poner(ve().carro, id, Math.max(antes, Math.min(antes + 1, cabe(id))), TOPE);
  if (cuantos(carro, id) === antes) {
    avisar(noCabe(id));
    mundo?.sonido.no();
    return;
  }
  pon({ carro });
  mundo?.aLaCarretilla(id);
}
/** Convierte la carretilla en un pedido del sistema de ventas, pagado aquí o por pagar en la caja. Devuelve qué lo impidió. */
export async function pedirConLaApp(pago: Pago): Promise<string | null> {
  const { carro, miPedido } = ve();
  if (!carro.length) return "Tu carretilla está vacía.";
  if (miPedido) return "Primero recoge en la caja el pedido que ya hiciste.";
  const numero = numeroLibre(libro.ver(), "web", Date.now()),
    /* las que se llevan en la bandeja pasan a ser del pedido: se siguen viendo */
    vuelve = (): void => pon({ carro, miPedido: null });
  pon({ miPedido: numero, carro: [] });
  const r = await libro.hacer({
    t: "vender",
    pedido: { numero, canal: "web", cliente: "Cliente de la app", renglones: carro, pago, nota: TRAE },
  });
  if (!r.bien) {
    vuelve();
    return r.falta;
  }
  // no hay nada que preparar: ya lo trae consigo
  await libro.hacer({ t: "avanzar", numero, de: "por-preparar" });
  if (pago !== "recibir") mundo?.sonido.cobra();
  pon({ miPedido: numero, celular: "codigo" });
  return null;
}
/** Se arrepintió: el pedido se anula y todo vuelve a ser una carretilla por pagar. */
export async function cancelarPedido(): Promise<void> {
  const v = miVenta();
  if (!v || ve().revisa) return;
  pon({ miPedido: null }); // lo cancela quien visita: no hay que contarle que se anuló
  const r = await libro.hacer({ t: "anular", numero: v.numero });
  if (!r.bien) {
    pon({ miPedido: v.numero });
    return avisar({ texto: "No se pudo cancelar", detalle: r.falta });
  }
  let { carro } = ve();
  for (const { id, n } of v.renglones) carro = poner(carro, id, cuantos(carro, id) + n, TOPE);
  pon({ carro, ...(ve().celular ? { celular: "pedido" as const } : {}) });
  avisar({
    texto: `Cancelaste el pedido ${v.numero}`,
    detalle: v.cobrada ? "El pago de práctica se devolvió. Todo sigue en tu carretilla." : "Todo sigue en tu carretilla.",
  });
}
/** Camina a la caja con el código listo. */
export function llevarCodigo(): void {
  irACaja();
  pon({ yendoACaja: false, panel: null });
}
const tarda = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms));
/** Enseña su código: el cajero lo lee, compara en el sistema lo que pidió con lo que trae y se lo entrega. */
export async function mostrarCodigo(): Promise<void> {
  const venta = miVenta(),
    m = mundo;
  if (!venta || venta.estado !== "lista" || ve().revisa) return;
  if (!m) return recoger(venta.numero);
  const sigue = (): boolean => ve().revisa?.venta.numero === venta.numero && mundo === m,
    pasa = (x: Partial<Revision>): void => pon((s) => (s.revisa ? { revisa: { ...s.revisa, ...x } } : {}));
  pon({ panel: null, ficha: null, ...CALLADO, aviso: null, celular: "codigo", revisa: { venta, paso: "codigo", van: 0 } });
  m.cajeroLee("codigo");
  decir("cajero", "Buenas. A ver tu código.");
  await tarda(1500);
  if (!sigue()) return;
  m.sonido.lector();
  await tarda(600);
  if (!sigue()) return;
  pon({ celular: null });
  pasa({ paso: "cosas" });
  m.cajeroLee("cosas");
  decir("cajero", "Aquí está en el sistema. Reviso que esté todo.");
  for (let van = 1; van <= venta.renglones.length; van++) {
    await tarda(Math.max(260, 720 - venta.renglones.length * 40));
    if (!sigue()) return;
    m.sonido.lector();
    pasa({ van });
  }
  m.cajeroLee(null);
  await tarda(700);
  if (!sigue()) return;
  if (venta.cobrada) return entregarMio();
  pasa({ paso: "pago" });
  decir("cajero", `Está completo. Son ${soles(venta.total)}. ¿Cómo pagas?`);
}
/** El cajero lo da por entregado en el sistema. */
export async function entregarMio(pago?: Pago): Promise<void> {
  const { revisa } = ve(),
    numero = revisa?.venta.numero;
  if (!numero || revisa.paso === "listo") return;
  pon({ revisa: { ...revisa, paso: "listo" } });
  const r = await libro.hacer({ t: "avanzar", numero, de: "lista", ...(pago ? { pago } : {}) });
  if (!r.bien) {
    pon({ revisa: null });
    avisar({ texto: "No se pudo entregar", detalle: r.falta });
    return;
  }
  if (pago) mundo?.sonido.cobra();
  else mundo?.sonido.campana();
  if (r.venta) pon({ revisa: { venta: r.venta, paso: "listo", van: r.venta.renglones.length } });
  decir("cajero", "Todo en orden. ¡Gracias! Que crezcan bonitas.");
  await tarda(3200);
  if (ve().revisa?.venta.numero !== numero) return;
  pon({ revisa: null, dice: null }); // el aviso sale donde estaba lo que dijo
  avisar({ texto: `Compra entregada: ${numero}`, detalle: "Ya figura en el sistema de ventas.", accion: "ventas" });
}
/** Lo entregaron: aquí mismo, o desde el sistema de ventas en otra pestaña. Lo pagado sale de la carretilla. */
libro.oir(() => {
  const v = miVenta();
  if (!v || v.estado === "lista" || v.estado === "por-preparar") return;
  pon({ miPedido: null, ...(ve().celular === "codigo" ? { celular: null } : {}) });
  mundo?.entregar(v.renglones);
  if (v.estado === "entregada") cerrarCosecha();
  if (ve().revisa) return;
  avisar(
    v.estado === "entregada"
      ? { texto: `La caja entregó tu pedido ${v.numero}`, detalle: "Ya es tuyo. ¡Gracias por tu compra!" }
      : { texto: `La caja anuló tu pedido ${v.numero}`, detalle: "Lo que llevabas volvió a la tienda." },
  );
});

// ───────── atender la caja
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
  pon({
    panel: null,
    ficha: null,
    ...CALLADO,
    pista: false,
    invita: false,
    aviso: null,
    yendoACaja: false,
    busca: null,
  });
  if (ve().chacra && !(await volverDeChacra())) return;
  await m.atender(tapar("caja"));
  if (mundo !== m) return;
  pon({ mostrador: true, junto: null });
  turno.empezar({
    clientes: () => m.clientes(),
    llamar: (q, llego) => m.llamar(q, llego),
    despedir: (q) => m.despacha(q),
    mostrar: (L) => m.enMostrador(L),
    pasados: (L) => m.pasados(L),
    muestra: (q, si) => m.muestra(q, si),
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
  turno.parar();
  pon({ mostrador: false, viaje: null, dice: null });
  if (n)
    avisar({
      texto: `Atendiste a ${n === 1 ? "1 cliente" : `${n} clientes`}`,
      detalle: `Por la caja pasaron ${soles(vendido)}.`,
    });
  mirarPedidos();
}

// ───────── la meta
/** Abre una planta directo en los cuidados, para ver qué le pasa y curarla. */
export function practicar(): void {
  const L = PRODUCTOS.filter((p) => seConoce(p.id) && malesDe(p).some((m) => !ve().curadas.includes(m.id))),
    id = L[Math.floor(Math.random() * L.length)]?.id ?? "monstera";
  pon({ busca: null, pestana: "cuidar" });
  verDeCerca(id);
}
/** Lleva a lo que sigue de cada tramo. */
export const irATramo: Record<string, () => void> = {
  conocer: darPista,
  curar: practicar,
  sembrar: () => void irAChacra(),
};

/** Toma la carretilla, o la deja para caminar con las manos libres. Lo que lleva dentro se conserva. */
export function tomarODejar(): void {
  const s = ve();
  if (!mundo || s.ficha || s.huerto || s.mostrador || s.fase !== "lista") return;
  if (s.lleva) mundo.dejarCarro();
  else mundo.tomarCarro();
}

/** Se pone en cuclillas para ver lo que está bajo, o se levanta. */
export function agacharse(): void {
  const s = ve();
  if (!s.ficha && !s.huerto && !s.mostrador && s.fase === "lista") mundo?.agacharse();
}

// ───────── ajustes
/** Pasa de mirar con los propios ojos a seguir a la persona desde atrás, y al revés. */
export function cambiarVista(): void {
  const s = ve();
  if (s.trayendo || s.huerto || s.mostrador || s.fase !== "lista") return;
  ajustar({ lejos: !s.lejos });
  void mundo?.verLejos(!s.lejos).then(() => {
    const { nota, charla } = ve();
    if (!nota && !charla) return;
    if (mundo?.pegado) {
      if (!s.lejos) {
        cerrarNota();
        cerrarCharla();
      } /* si no, en el celular no se vería el cambio */
    } else if (nota) mundo?.verNota(nota);
    else if (charla) mundo?.hablar(charla.quien); /* que la persona no quede delante */
  });
}
export function ajustar(a: Partial<Ajustes>): void {
  if (a.fpsTope) ritmo.tope = a.fpsTope;
  const ajustes = { ...ve().ajustes, ...a };
  pon({ ajustes });
  if (a.sonido !== undefined) mundo?.sonido.encender(a.sonido);
  if (a.efectos !== undefined) ponerEfectos({ quiere: a.efectos });
  if (a.raton !== undefined) mundo?.mirarConRaton(a.raton);
}

// ───────── el teclado
/** Hace lo que se ofrece en pantalla. */
export function ejecutar(o: Orden): void {
  switch (o.que) {
    case "ver":
      return verDeCerca(o.id);
    case "devolver":
      return devolver(o.id);
    case "hablar":
      return hablar(o.con);
    case "nota":
      return irANota(o.nota);
    case "recoger":
      return void recoger(o.numero);
    case "codigo":
      return void mostrarCodigo();
    case "elegir":
      return abrirPanel("cosecha");
    case "abrir-caja":
      return abrirPanel("caja");
    case "carro":
      return tomarODejar();
    case "atender":
      return void atender();
    case "muestra":
      return mostrarla();
    case "pista":
      return darPista();
    case "pagar":
    case "ir-a-caja":
      return irACaja();
  }
}
/** Abre una ventana de la barra: la planta que se tenía en la mano vuelve a su sitio. */
export function abrirDeBarra(p: Panel): void {
  cerrarFicha();
  abrirPanel(p);
}
/** Lo que hace el botón del aviso. */
export function seguirAviso(): void {
  const que = ve().aviso?.accion;
  if (!que) return;
  if (que === "deshacer") {
    pon({ aviso: null });
    reponer(antesDeDevolver);
  } else if (que === "ventas" || que === "pedidos") void atender(que);
  else if (que === "app") location.assign(APP);
  else if (que === "recoger") irARecoger();
  else abrirPanel(que);
}
/** De lo más próximo a lo más lejano: cada vez que se pulsa se cierra una sola cosa. */
function salida(): (() => void) | null {
  const s = ve(),
    { aviso } = s;
  if (s.celular && !s.revisa) return guardarCelular;
  if (s.revisa) return s.revisa.paso === "listo" ? null : () => pon({ revisa: null, celular: null, dice: null });
  if (s.ficha) return cerrarFicha;
  if (s.charla) return cerrarCharla;
  if (s.nota || s.pieza) return cerrarNota;
  if (s.chacra) return () => void volverDeChacra();
  if (aviso) return () => callar(aviso.n);
  if (s.busca || s.invita) return dejarPista;
  if (s.yendoACaja) return () => pon({ yendoACaja: false });
  if (s.pista) return () => pon({ pista: false });
  return null;
}
const pulsa = (donde: string): (() => void) | null => {
  const e = document.querySelector<HTMLButtonElement>(donde);
  return e && !e.disabled && e.offsetParent ? () => e.click() : null;
};
/** Qué hace una tecla ahora mismo, aparte de caminar; null si nada. */
export function atajo(codigo: string): (() => void) | null {
  const s = ve(),
    k = codigo.replace(/^(Key|Digit|Numpad)/, "");
  if (s.fase !== "lista" || s.viaje || s.mostrador || s.huerto || s.panel) return null;
  if (k === TECLAS.salir) return salida();
  if (s.revisa) return k === "E" ? () => undefined : null;
  if (k === TECLAS.celular) return sacarCelular;
  if (k === "E") {
    if (s.celular === "camara") return () => verEnCelular("pedido");
    if (s.celular) return pulsa(".celular .principal") ?? (() => undefined);
    if (s.ficha) return pulsa('.ficha[data-abierta="true"] .comprar .principal');
    if (s.nota || s.pieza) return cerrarNota;
    if (s.charla) return () => undefined; /* ahí se elige con un número */
  }
  if (s.charla && /^[1-9]$/.test(k)) return pulsa(`.charla-hacer > button:nth-child(${k})`);
  switch (k) {
    case TECLAS.catalogo:
      return () => abrirDeBarra("catalogo");
    case TECLAS.cuaderno:
      return () => abrirDeBarra("cuaderno");
    case TECLAS.pedido:
      return () => abrirDeBarra("carretilla");
    case TECLAS.vender:
      return () => void atender();
    case TECLAS.vista:
      return cambiarVista;
    case TECLAS.carretilla:
      return tomarODejar;
    case TECLAS.agacharse:
      return s.ficha ? null : agacharse;
    case TECLAS.sonido:
      return () => ajustar({ sonido: !ve().ajustes.sonido });
    case TECLAS.ajustes:
      return () => void document.getElementById("ajustes")?.togglePopover();
    case TECLAS.aviso:
      if (s.chacra) return unidades(s.carro) ? irACaja : null;
      return s.aviso?.accion ? seguirAviso : null;
  }
  return null;
}

// ───────── lo que cuenta el mundo
let finAcercate = 0;
export const avisosDelMundo = {
  raton: (raton: Raton, desde?: [number, number]): void => {
    const mira = raton !== "libre";
    pon({ raton, desde: desde ? [desde[0] - innerWidth / 2, desde[1] - innerHeight / 2] : null, ...(mira ? { pista: false } : {}) });
  },
  /** La E: usa lo que se ofrece en pantalla. false si no se ofrecía nada. */
  hacer: (): boolean => {
    const { usa } = acciones(ve(), paraLlevar(libro.ver().ventas, ve().miPedido));
    if (usa) ejecutar(usa.orden);
    return !!usa;
  },
  atajo: (codigo: string, repetida: boolean): boolean => {
    const f = atajo(codigo);
    if (f && !repetida) f();
    return !!f;
  },
  avance: (avance: number): void => {
    if (avance >= 1) {
      pon({ avance: 1, fase: "lista" });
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
  eligio: (id: string): void => {
    pon({ ...CALLADO, pista: false, yendoACaja: false, aviso: null });
    abre(id);
  },
  pideCerrar: (): void => {
    cerrarNota();
    cerrarCharla();
    cerrarFicha();
  },
  enCaja: (enCaja: boolean): void => {
    /* se fue a mitad de la revisión: el pedido sigue esperando */
    if (!enCaja && ve().revisa && ve().revisa!.paso !== "listo") pon({ revisa: null, celular: null });
    if (enCaja && ve().yendoACaja) pon({ enCaja, yendoACaja: false, panel: "caja" });
    else pon({ enCaja });
  },
  tocoCaja: irACaja,
  seMovio: (): void => {
    const s = ve();
    if (s.pista || s.yendoACaja || s.nota || s.pieza || s.charla)
      pon({
        pista: false,
        yendoACaja: false,
        nota: null,
        pieza: null,
        ...(s.charla ? { charla: null, dice: null } : {}),
      });
  },
  senala: (senalada: string | null): void => pon({ senalada }),
  visor: (visor: Visto): void => pon({ visor }),
  leyo: (visto: string): void => pon({ visto }),
  agrega: agregarVisto,
  lejos: (): void => {
    clearTimeout(finAcercate);
    pon({ acercate: true });
    finAcercate = window.setTimeout(() => pon({ acercate: false }), 2000);
  },
  enMano: (enMano: string | null): void => {
    pon({ enMano });
    if (enMano) alDia();
  },
  apartada: (id: string): void =>
    avisar({
      texto: `${producto(id).nombre}, apartada en la caja`,
      detalle: "La carretilla ya va llena.",
      producto: id,
      accion: "carretilla",
    }),
  /** El equipo soltó la gráfica: pasa al volver de otra app. Casi siempre la devuelve enseguida y la página se abre sola; si tarda, se ofrece seguir sin 3D. */
  perdido: (): void => {
    conectar(null);
    pon({ fase: "carga", avance: 0, panel: null, ficha: null, enMano: null, ...CALLADO, junto: null, huerto: null });
    turno.parar();
    pon({ chacra: null, viaje: null, mostrador: false });
    let queda = 8;
    const cuenta = setInterval(() => {
      if (document.hidden || --queda > 0) return;
      clearInterval(cuenta);
      pon({ fase: "fallo", motivo: "grafica" });
    }, 500);
  },
  cerrada: (zona: IdTierra | null): void => pon({ puerta: zona }),
  /** Cruzó una puerta caminando: la escena ya está del otro lado. */
  porton: (zona: IdTierra | null): void => {
    if (!zona) {
      pon({ ...CALLADO, aviso: null, chacra: null });
      return;
    }
    ultima = zona;
    pon(DESPEJADO);
    const { nombre, lugar, dice } = tierra(zona);
    avisar({ texto: `${nombre}: ${lugar}`, detalle: dice });
  },
  quedo: (c: Cultivo): void =>
    avisar({
      texto: `${CULTIVOS[c].nombre}: la canasta quedó en el suelo`,
      detalle: "Trae la carretilla para llevártela.",
      producto: CULTIVOS[c].producto,
    }),
  sinCarro: (donde: IdTierra | null): void =>
    avisar(
      donde
        ? { texto: `La carretilla está en la ${tierra(donde).nombre}`, detalle: "Entra a buscarla." }
        : { texto: "La carretilla quedó en el vivero", detalle: "Sal a buscarla y entra con ella: lo cosechado te espera." },
    ),
  cercaHuerto: (cercaHuerto: boolean): void => pon({ cercaHuerto }),
  cerca: (cerca: IdNota | null): void => pon({ cerca }),
  tocoNota: irANota,
  nota: (nota: IdNota): void => pon({ nota, pista: false }),
  tocoHuerto: irAlHuerto,
  tocoPersona: hablar,
  tocoLlevada: (id: string, directo: boolean): void => (directo ? devolver(id) : abrirPanel("carretilla")),
  charla: (quien: IdPersona): void =>
    pon({ charla: { quien, ante: mundo?.ante(quien) ?? null }, pista: false, dice: null }),
  junto: (junto: IdPersona | null): void => pon({ junto }),
  saluda: (quien: IdPersona): void => {
    const s = ve();
    if (s.panel || s.ficha || s.huerto || s.charla || s.mostrador || s.viaje) return;
    decir(
      quien,
      quien === "asesora"
        ? "¡Hola! Soy Nelly. Te enseño a conocer las plantas, a curarlas y a sembrar."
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
    if (s.fase === "lista" && !s.panel && !s.ficha && !s.charla && !s.mostrador && !s.viaje && !s.huerto && !s.chacra)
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
        texto: `${PERSONAS[quien].una} se llevó ${producto(id).nombre}`,
        detalle: "Su venta ya está en el sistema de la tienda.",
        accion: "ventas",
      });
    }, 3200);
  },
  pasa: (id: string): void => void caja.pasar(id),
  repite: (): void => turno.repetir(),
  lleva: (lleva: boolean): void => pon({ lleva }),
  agachado: (agachado: boolean): void => pon({ agachado }),
  vista: (lejos: boolean, trayendo: boolean): void => pon({ lejos, trayendo }),
  huerto: (huerto: EstadoHuerto | null): void => pon({ huerto }),
  chacra: (chacra: EstadoChacra | null): void => pon({ chacra }),
  pieza: (pieza: IdPieza): void => pon({ pieza }),
  venta: verDeZona,
  falta: (f: Falta): void =>
    avisar(
      f === "lleno" && ve().chacra
        ? { texto: "La chacra está completa", detalle: "Cosecha algo para hacer sitio." }
        : FALTAS[f],
    ),
  /** La canasta recién llenada cuenta como una comprada en el puesto. */
  cosecho: (c: Cultivo): boolean => {
    const { producto: id, dato } = CULTIVOS[c],
      antes = cuantos(ve().carro, id),
      carro = poner(ve().carro, id, antes + 1, TOPE);
    if (cuantos(carro, id) === antes) {
      avisar({ texto: `Ya llevas ${TOPE}, el máximo por pedido`, producto: id });
      return false;
    }
    pon({ carro, cuaderno: anotar(c, 0) });
    void libro.hacer({ t: "mover", id, n: 1, motivo: "cosecha" }); // entra a la tienda, y sale al pagarla
    const pedido = ve().pedido;
    if (pedido?.cultivo === c && !pedido.listo) {
      pon({ pedido: { ...pedido, listo: true } });
      avisar({ texto: "¡Ya lo cosechaste!", detalle: "Llévalo a la caja y paga.", producto: id });
      return true;
    }
    avisar({ texto: `${producto(id).nombre}, en tu carretilla`, detalle: dato, producto: id, accion: "carretilla" });
    return true;
  },
};
export { esPersona } from "./datos/personas";
