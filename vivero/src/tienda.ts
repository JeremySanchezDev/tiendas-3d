import { create } from "zustand";
import type { Nivel } from "@motor/calidad";
import { cuantos, leerCarro, type Linea, poner, unidades } from "@motor/dinero";
import type { Motivo } from "@motor/ui/Fallo";
import type { EstadoHuerto } from "./escena/huerto";
import type { Mundo } from "./escena/mundo";
import { conocida, type Mal, type Prueba, saber, SABERES, seConoce, TODO } from "./datos/conocer";
import type { IdNota } from "./datos/notas";
import { existe, producto } from "./datos/productos";
import { type Cultivo, CULTIVOS, type Falta, type Herramienta } from "./huerto/parcela";

export const TOPE = 20;
export type Panel = "catalogo" | "guia" | "cuaderno" | "carretilla" | "caja";
export type Pestana = "comprar" | "conocer" | "cuidar";
/** carga: abriendo el vivero · lista: se puede pasear · plana: catálogo sin 3D · fallo: algo no cargó */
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
  producto?: string;
  accion?: "carretilla";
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
  cercaHuerto: boolean;
  /** pieza con historia que tiene a un paso */ cerca: IdNota | null;
  /** la que se está contando */ nota: IdNota | null;
  /** lo sembrado y lo que toca hacer, mientras se trabaja el bancal */ huerto: EstadoHuerto | null;
  /** se ve a la persona desde atrás; `trayendo` mientras se carga */ lejos: boolean;
  trayendo: boolean;
  /** en la ficha: qué se mira de la planta, por qué parte se va, qué se le está haciendo pasar y de qué se la acaba de curar */ pestana: Pestana;
  parte: number;
  prueba: Prueba | null;
  mal: Mal | null;
  curada: Mal | null;
  /** el cuaderno de campo: por planta, un bit por cada parte que ya se vio */ cuaderno: Record<string, number>;
  /** la que se busca con una pista, y si toca proponerlo */ busca: string | null;
  invita: boolean;
  carro: Linea[];
  ajustes: Ajustes;
  aviso: Aviso | null;
}

const LLAVE = { carro: "retono:carretilla", ajustes: "retono:ajustes", cuaderno: "retono:cuaderno" } as const;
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
  cercaHuerto: false,
  cerca: null,
  nota: null,
  huerto: null,
  lejos: false,
  trayendo: false,
  pestana: "comprar",
  parte: 0,
  prueba: null,
  mal: null,
  curada: null,
  cuaderno: leerCuaderno(lee(LLAVE.cuaderno)),
  busca: null,
  invita: false,
  carro: leerCarro(lee(LLAVE.carro), existe),
  ajustes: leerAjustes(),
  aviso: null,
}));
const pon = useTienda.setState,
  ve = useTienda.getState;
/** Después de un fallo de la interfaz: todo cerrado y sin 3D, con lo que la persona ya tenía. */
export function sinEscena(): void {
  const { carro, ajustes, cuaderno } = ve();
  pon({ ...useTienda.getInitialState(), carro, ajustes, cuaderno, fase: "plana" });
}
const DE_MUESTRA: Linea[] = [{ id: "romero", n: 2 }];
/** Lo que hay en la carretilla. Detrás de la portada, algo de muestra: las ventanas se ensayan llenas (ensayarVentanas). */
export const loQueLleva = (s: Estado): Linea[] => (s.carro.length || s.fase !== "carga" ? s.carro : DE_MUESTRA);
useTienda.subscribe((s, a) => {
  if (s.carro !== a.carro) guarda(LLAVE.carro, s.carro);
  if (s.ajustes !== a.ajustes) guarda(LLAVE.ajustes, s.ajustes);
  if (s.cuaderno !== a.cuaderno) guarda(LLAVE.cuaderno, s.cuaderno);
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

let avisos = 0;
const avisar = (a: Omit<Aviso, "n">): void => pon({ aviso: { ...a, n: ++avisos } });
export const callar = (n: number): void => {
  if (ve().aviso?.n === n) pon({ aviso: null });
};

// ───────── paneles
export function abrirPanel(panel: Panel): void {
  pendiente = null;
  pon({ panel, nota: null, yendoACaja: false, aviso: null });
}
export const cerrarPanel = (): void => pon({ panel: null });
/** Se acerca a la planta en el vivero, o muestra su ficha si no hay 3D. */
export function verDeCerca(id: string): void {
  if (espera(() => verDeCerca(id))) return;
  pon({ panel: null, nota: null, pista: false, yendoACaja: false, aviso: null });
  abre(id);
  mundo?.abrir(id);
}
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
  pon({ mal, curada: mal ? null : s.mal });
  mundo?.enfermar(mal);
}

// ───────── buscar con una pista
let propuesto = false;
/** Después de ver la primera planta, se propone el juego una sola vez. */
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
    nota: null,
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
/** Desde la ficha: la planta vuela a la carretilla. */
export function echar(id: string, n = 1): void {
  const antes = cuantos(ve().carro, id),
    carro = poner(ve().carro, id, antes + n, TOPE),
    van = cuantos(carro, id) - antes;
  pon({ carro, ficha: null });
  if (van < 1) {
    avisar({ texto: `Ya llevas ${TOPE}, el máximo por pedido`, producto: id });
    mundo?.cerrar();
    return;
  }
  mundo?.echar(id, van);
  avisar({ texto: `${producto(id).nombre}, en tu carretilla`, producto: id, accion: "carretilla" });
  proponer();
}
/** Desde el catálogo o la carretilla: cambia la cantidad sin moverse del sitio. */
export function cambiar(id: string, n: number): void {
  const carro = poner(ve().carro, id, n, TOPE);
  pon({ carro });
  mundo?.cuadrar(id, cuantos(carro, id));
}
/** Devuelve la carretilla a como estaba. */
export function reponer(antes: Linea[]): void {
  pon({ carro: antes });
  for (const l of antes) mundo?.cuadrar(l.id, l.n);
}
export function vaciar(): void {
  pon({ carro: [] });
  mundo?.vaciar();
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
  pon({ panel: null, ficha: null, nota: null, pista: false, aviso: null, yendoACaja: unidades(ve().carro) > 0 });
  mundo.irACaja();
}

// ───────── huerto
export function irAlHuerto(): void {
  if (espera(irAlHuerto)) return;
  pon({ panel: null, ficha: null, nota: null, pista: false, invita: false, aviso: null, yendoACaja: false });
  mundo?.irAlHuerto();
}
export const salirDelHuerto = (): void => mundo?.salirDelHuerto();
export const usarHerramienta = (h: Herramienta | null): void => mundo?.herramienta(h);
export const sembrarCon = (c: Cultivo): void => mundo?.sembrarCon(c);
const FALTAS: Record<Falta, Omit<Aviso, "n">> = {
  cerca: { texto: "Muy cerca de otra mata", detalle: "Deja un palmo de tierra entre las dos." },
  lleno: { texto: "El bancal está completo", detalle: "Cosecha algo para hacer sitio." },
};

// ───────── Cajamarca
/** Camina hasta la pieza; al llegar se abre lo que se cuenta de ella. */
export function irANota(n: IdNota): void {
  pon({ panel: null, ficha: null, nota: null, pista: false, aviso: null, yendoACaja: false });
  mundo?.verNota(n);
}
export const cerrarNota = (): void => {
  if (ve().nota) pon({ nota: null });
};

// ───────── ajustes
/** Pasa de mirar con los propios ojos a seguir a la persona desde atrás, y al revés. */
export function cambiarVista(): void {
  const s = ve();
  if (s.trayendo || s.huerto || s.fase !== "lista") return;
  ajustar({ lejos: !s.lejos });
  void mundo?.verLejos(!s.lejos).then(() => {
    const { nota } = ve();
    if (!nota) return;
    if (!mundo?.pegado) mundo?.verNota(nota); /* que la persona no quede delante */
    else if (!s.lejos) cerrarNota(); /* si no, en el celular no se vería el cambio */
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
      loPendiente();
    } else pon({ avance: Math.max(avance, ve().avance) });
  },
  eligio: (id: string): void => {
    pon({ nota: null, pista: false, yendoACaja: false, aviso: null });
    abre(id);
  },
  pideCerrar: (): void => {
    cerrarNota();
    cerrarFicha();
  },
  enCaja: (enCaja: boolean): void => {
    if (enCaja && ve().yendoACaja) pon({ enCaja, yendoACaja: false, panel: "caja" });
    else pon({ enCaja });
  },
  tocoCaja: irACaja,
  seMovio: (): void => {
    if (ve().pista || ve().yendoACaja || ve().nota) pon({ pista: false, yendoACaja: false, nota: null });
  },
  senala: (senalada: string | null): void => pon({ senalada }),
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
    pon({ fase: "carga", avance: 0, panel: null, ficha: null, enMano: null, nota: null, huerto: null });
    let queda = 8;
    const cuenta = setInterval(() => {
      if (document.hidden || --queda > 0) return;
      clearInterval(cuenta);
      pon({ fase: "fallo", motivo: "grafica" });
    }, 500);
  },
  cercaHuerto: (cercaHuerto: boolean): void => pon({ cercaHuerto }),
  cerca: (cerca: IdNota | null): void => pon({ cerca }),
  tocoNota: irANota,
  nota: (nota: IdNota): void => pon({ nota, pista: false }),
  tocoHuerto: irAlHuerto,
  pideVista: cambiarVista,
  vista: (lejos: boolean, trayendo: boolean): void => pon({ lejos, trayendo }),
  huerto: (huerto: EstadoHuerto | null): void => pon({ huerto }),
  falta: (f: Falta): void => avisar(FALTAS[f]),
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
    avisar({ texto: `${producto(id).nombre}, en tu carretilla`, detalle: dato, producto: id, accion: "carretilla" });
    return true;
  },
};
