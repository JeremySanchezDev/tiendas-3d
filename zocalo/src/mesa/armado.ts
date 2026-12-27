import { type Choque, consumo, costo, faltan, type Regla, revisar, una } from "../datos/compat";
import encaje from "../datos/encaje.json";
import { type Categoria, esDe, type Producto, producto } from "../datos/productos";

/** Una pieza sobre la mesa. Dos iguales llevan claves distintas. */
export interface Pieza {
  readonly clave: string;
  readonly id: string;
}
export type Ranura = "cpu" | "frio" | "ram" | "gpu" | "m2" | "placa" | "fuente" | "discos";
/** Pieza ya puesta: en qué, en qué tipo de hueco y en cuáles. */
export interface Puesta {
  readonly clave: string;
  readonly en: "placa" | "gabinete";
  readonly ranura: Ranura;
  readonly i: readonly number[];
}
export interface Armado {
  readonly piezas: readonly Pieza[];
  readonly puestas: readonly Puesta[];
}
/** Por qué no se puede poner todavía (falta algo antes) o nunca (choca). */
export type Motivo = { tipo: "falta"; categoria: Categoria; texto: string } | { tipo: "choque"; choque: Choque };
export const VACIO: Armado = { piezas: [], puestas: [] };

interface Hueco {
  p: [number, number, number];
  q: [number, number, number, number];
}
export interface EncajePlaca {
  cpu: Hueco[];
  frio: Hueco[];
  ram: Hueco[];
  gpu: Hueco[];
  m2: Hueco[];
  tapas: Hueco[];
  atx24: [number, number, number];
  eps: [number, number, number];
  sata: [number, number, number][];
}
export interface EncajeGabinete {
  ancho: number;
  alto: number;
  fondo: number;
  placa: Hueco;
  fuente: Hueco;
  discos: Hueco[];
  radiador: Hueco | null;
  pci: [number, number, number][];
  vent: { p: [number, number, number]; frente: boolean }[];
  led: [number, number, number];
}
export const PLACAS = encaje.placas as unknown as Record<string, EncajePlaca>;
export const GABINETES = encaje.gabinetes as unknown as Record<string, EncajeGabinete>;

/** Choques que impiden meter la pieza. Los demás (vatios, conexiones) se notan recién al encender. */
const FISICAS = new Set<Regla>([
  "zocalo",
  "memoria",
  "ranuras",
  "tamano",
  "largo",
  "alto",
  "radiador",
  "anclaje",
  "fuente",
  "m2",
  "bahias",
]);
/** El orden cómodo: primero lo chico sobre la placa, fuera del gabinete. */
const PASO = (p: Producto): number =>
  ({
    cpu: 0,
    ram: 1,
    disco: p.categoria === "disco" && p.tipo === "SATA" ? 6 : 2,
    frio: p.categoria === "frio" && p.tipo === "agua" ? 7 : 3,
    placa: 4,
    fuente: 5,
    gpu: 8,
    gabinete: 9,
  })[p.categoria];
const EL: Record<Categoria, string> = {
  cpu: "el procesador",
  placa: "la placa madre",
  ram: "la memoria",
  frio: "la refrigeración",
  gpu: "la tarjeta gráfica",
  disco: "el disco",
  fuente: "la fuente de poder",
  gabinete: "el gabinete",
};
const UN: Record<Categoria, string> = {
  cpu: "un procesador",
  placa: "una placa madre",
  ram: "memoria",
  frio: "un disipador",
  gpu: "una tarjeta gráfica",
  disco: "un disco",
  fuente: "una fuente de poder",
  gabinete: "un gabinete",
};

export const piezaDe = (a: Armado, clave: string): Pieza | undefined => a.piezas.find((p) => p.clave === clave);
export const puestaDe = (a: Armado, clave: string): Puesta | undefined => a.puestas.find((p) => p.clave === clave);
const deTipo = (a: Armado, c: Categoria): Pieza | undefined => a.piezas.find((p) => producto(p.id).categoria === c);
export const productos = (a: Armado): Producto[] => a.piezas.map((p) => producto(p.id));
const idDe = (a: Armado, clave: string): string => piezaDe(a, clave)!.id;
/** ¿La placa ya está dentro del gabinete? */
export const dentro = (a: Armado): boolean => a.puestas.some((p) => p.ranura === "placa");

/** Todo lo que está unido, directa o indirectamente, a la pieza que se quiere poner. */
function junto(a: Armado, p: Pieza): Producto[] {
  const c = producto(p.id).categoria,
    placa = deTipo(a, "placa"),
    gab = deTipo(a, "gabinete"),
    ya = dentro(a) || c === "placa",
    dePlaca =
      c === "cpu" ||
      c === "ram" ||
      c === "frio" ||
      c === "gpu" ||
      (c === "disco" && esDe(producto(p.id), "disco") && (producto(p.id) as { tipo?: string }).tipo === "M.2"),
    S = new Set<string>([p.clave]);
  const sumaDe = (en: "placa" | "gabinete"): void => {
    const base = en === "placa" ? placa : gab;
    if (base) S.add(base.clave);
    for (const q of a.puestas) if (q.en === en) S.add(q.clave);
  };
  if (dePlaca || c === "placa") {
    sumaDe("placa");
    if (ya) sumaDe("gabinete");
  } else {
    sumaDe("gabinete");
    if (dentro(a)) sumaDe("placa");
  }
  return a.piezas.filter((q) => S.has(q.clave)).map((q) => producto(q.id));
}
/** Los primeros `n` huecos libres. null si no quedan tantos. */
function libres(a: Armado, ranura: Ranura, total: number, n: number): number[] | null {
  const oc = new Set(a.puestas.filter((p) => p.ranura === ranura).flatMap((p) => p.i)),
    L: number[] = [];
  for (let i = 0; i < total && L.length < n; i++) if (!oc.has(i)) L.push(i);
  return L.length === n ? L : null;
}

/** null si se puede poner ahora mismo. */
export function impide(a: Armado, clave: string): Motivo | null {
  const pz = piezaDe(a, clave);
  if (!pz || puestaDe(a, clave)) return null;
  const p = producto(pz.id),
    falta = (categoria: Categoria, texto: string): Motivo => ({ tipo: "falta", categoria, texto }),
    placa = deTipo(a, "placa"),
    gab = deTipo(a, "gabinete"),
    c = p.categoria;
  if (c === "gabinete") return null;
  const enPlaca = c === "cpu" || c === "ram" || c === "frio" || c === "gpu" || (c === "disco" && p.tipo === "M.2");
  if (enPlaca && !placa) return falta("placa", `${p.nombre} va sobre una placa madre, y todavía no llevas una.`);
  if (!enPlaca && !gab) return falta("gabinete", `${p.nombre} va dentro de un gabinete, y todavía no llevas uno.`);
  const choque = revisar(junto(a, pz)).find((x) => x.nivel === "error" && FISICAS.has(x.regla));
  if (choque) return { tipo: "choque", choque };
  if (c === "frio" && !a.puestas.some((q) => q.ranura === "cpu"))
    return falta(
      "cpu",
      deTipo(a, "cpu")
        ? "Antes va el procesador: el disipador se apoya en él."
        : "El disipador se apoya en el procesador, y todavía no llevas uno.",
    );
  if ((c === "gpu" || (c === "frio" && p.tipo === "agua")) && !dentro(a)) {
    const cual = c === "gpu" ? "La tarjeta gráfica" : "La refrigeración líquida";
    return gab
      ? falta("placa", `${cual} va después de meter la placa en el gabinete.`)
      : falta("gabinete", `${cual} va con la placa dentro de un gabinete, y todavía no llevas uno.`);
  }
  return null;
}
/** Hueco que le toca. Solo tiene sentido si nada lo impide. */
export function lugar(a: Armado, clave: string): Puesta | null {
  const p = producto(idDe(a, clave)),
    placa = deTipo(a, "placa"),
    gab = deTipo(a, "gabinete"),
    P = placa && PLACAS[placa.id],
    G = gab && GABINETES[gab.id],
    hace = (en: Puesta["en"], ranura: Ranura, total: number, n = 1): Puesta | null => {
      const i = libres(a, ranura, total, n);
      return i && { clave, en, ranura, i };
    };
  switch (p.categoria) {
    case "cpu":
      return P ? hace("placa", "cpu", 1) : null;
    case "ram":
      return P ? hace("placa", "ram", P.ram.length, p.modulos) : null;
    case "frio":
      return P ? hace("placa", "frio", 1) : null;
    case "gpu":
      return P ? hace("placa", "gpu", 1) : null;
    case "disco":
      return p.tipo === "M.2"
        ? P
          ? hace("placa", "m2", P.m2.length)
          : null
        : G
          ? hace("gabinete", "discos", G.discos.length)
          : null;
    case "placa":
      return G ? hace("gabinete", "placa", 1) : null;
    case "fuente":
      return G ? hace("gabinete", "fuente", 1) : null;
    case "gabinete":
      return null;
  }
}
export function poner(a: Armado, clave: string): Armado {
  if (puestaDe(a, clave) || impide(a, clave)) return a;
  const l = lugar(a, clave);
  return l ? { ...a, puestas: [...a.puestas, l] } : a;
}
/** Lo que hay que sacar antes para poder sacar esta: del más externo al más interno, con ella al final. */
export function salenCon(a: Armado, clave: string): string[] {
  const q = puestaDe(a, clave);
  if (!q) return [];
  const S: string[] = [];
  if (q.ranura === "cpu") S.push(...a.puestas.filter((p) => p.ranura === "frio").map((p) => p.clave));
  if (q.ranura === "placa")
    S.push(
      ...a.puestas
        .filter((p) => p.ranura === "gpu" || (p.ranura === "frio" && producto(idDe(a, p.clave)).id === "wayra-agua"))
        .map((p) => p.clave),
    );
  return [...S, clave];
}
export function sacar(a: Armado, clave: string): Armado {
  const S = new Set(salenCon(a, clave));
  return S.size ? { ...a, puestas: a.puestas.filter((p) => !S.has(p.clave)) } : a;
}

/** Deja sobre la mesa exactamente estos productos. Lo que ya estaba puesto se queda puesto si su base sigue ahí. */
export function traer(a: Armado, ids: readonly string[]): { a: Armado; entran: Pieza[]; salen: string[] } {
  const quedan: Pieza[] = [],
    libre = [...a.piezas],
    entran: Pieza[] = [],
    usadas = new Set(a.piezas.map((p) => p.clave));
  for (const id of ids) {
    const i = libre.findIndex((p) => p.id === id);
    if (i >= 0) quedan.push(libre.splice(i, 1)[0]!);
    else {
      let n = 0;
      while (usadas.has(`${id}#${n}`)) n++;
      const p = { clave: `${id}#${n}`, id };
      usadas.add(p.clave);
      quedan.push(p);
      entran.push(p);
    }
  }
  let b = a;
  for (const p of libre) {
    const c = producto(p.id).categoria;
    if (c === "placa") b = { ...sacar(b, p.clave), puestas: sacar(b, p.clave).puestas.filter((q) => q.en !== "placa") };
    else if (c === "gabinete") {
      const pl = b.puestas.find((q) => q.ranura === "placa");
      if (pl) b = sacar(b, pl.clave);
      b = { ...b, puestas: b.puestas.filter((q) => q.en !== "gabinete") };
    } else b = sacar(b, p.clave);
  }
  return { a: { piezas: quedan, puestas: b.puestas }, entran, salen: libre.map((p) => p.clave) };
}

/** Las que faltan poner, en el orden cómodo. */
export const sueltas = (a: Armado): Pieza[] =>
  a.piezas
    .filter((p) => !puestaDe(a, p.clave) && producto(p.id).categoria !== "gabinete")
    .sort((x, y) => PASO(producto(x.id)) - PASO(producto(y.id)));
export const siguiente = (a: Armado): Pieza | null => sueltas(a).find((p) => !impide(a, p.clave)) ?? null;
/** Todo puesto y con lo necesario para encender. */
export const completo = (a: Armado): boolean =>
  a.piezas.length > 0 && !sueltas(a).length && !faltan(productos(a)).length;
/** Lo que se notará recién al encender. */
export const falla = (L: readonly Producto[]): Choque | null => revisar(L).find((c) => c.nivel === "error") ?? null;

export interface Consejo {
  tono: "pista" | "error" | "bien";
  texto: string;
  arreglo?: string;
  /** categoría que conviene mirar */ ver?: Categoria;
  /** pieza a la que se refiere */ clave?: string;
}
/** De las piezas que chocan, la que conviene cambiar: la que aún no está puesta y llegó al final. */
export function cambiar(a: Armado, c: Choque): Pieza | undefined {
  const L = a.piezas.filter((p) => c.piezas.includes(p.id)),
    fuera = L.filter((p) => !puestaDe(a, p.clave) && producto(p.id).categoria !== "gabinete");
  return (fuera.length ? fuera : L).at(-1);
}
/** Qué hacer ahora, en una frase. */
export function consejo(a: Armado): Consejo {
  const L = productos(a);
  if (!L.length)
    return {
      tono: "pista",
      texto: "Todavía no llevas piezas. Empieza por el procesador o elige un equipo ya pensado.",
      ver: "cpu",
    };
  const c = falla(L);
  if (c) {
    const p = cambiar(a, c);
    return {
      tono: "error",
      texto: c.texto,
      arreglo: c.arreglo,
      ...(p ? { ver: producto(p.id).categoria, clave: p.clave } : {}),
    };
  }
  const s = siguiente(a);
  if (s) {
    const p = producto(s.id),
      g = p.categoria;
    return {
      tono: "pista",
      clave: s.clave,
      texto:
        g === "placa"
          ? `Mete ${p.nombre} en el gabinete.`
          : g === "fuente" || (g === "disco" && p.tipo === "SATA")
            ? `Ahora va ${p.nombre}, dentro del gabinete.`
            : g === "gpu"
              ? `Ahora va ${p.nombre}, en la ranura larga de la placa.`
              : `Pon ${p.nombre} en la placa.`,
    };
  }
  const f = faltan(L)[0];
  if (f)
    return {
      tono: "pista",
      texto:
        f === "gpu"
          ? "Falta una tarjeta gráfica: tu procesador no da imagen por sí solo."
          : `Falta ${UN[f]} para seguir.`,
      ver: f,
    };
  const t = sueltas(a)[0];
  if (t) {
    const m = impide(a, t.clave);
    return {
      tono: "pista",
      texto: m?.tipo === "falta" ? m.texto : `Queda ${EL[producto(t.id).categoria]} por poner.`,
      clave: t.clave,
    };
  }
  return { tono: "bien", texto: "Todo está en su lugar. Enciéndela." };
}

export interface Resultado {
  bien: boolean;
  choque: Choque | null;
  /** de 0 a 10 */ jugar: number;
  trabajar: number;
  juegos: string;
  vatios: number;
  fuente: number;
  total: number;
}
/** Lo que muestra el monitor al encender. */
export function resultado(L: readonly Producto[]): Resultado {
  const cpu = una(L, "cpu"),
    gpu = una(L, "gpu"),
    ram = una(L, "ram"),
    discos = L.filter((p) => p.categoria === "disco"),
    disco = Math.max(0, ...discos.map((d) => d.rinde[1])),
    c = cpu?.rinde ?? [0, 0],
    g = gpu?.rinde ?? [0, 0],
    r = ram?.rinde ?? [0, 0],
    choque = falla(L);
  const jugar = gpu ? Math.min(g[0] * 0.66 + c[0] * 0.22 + r[0] * 0.12, g[0] + 1) : 1 + c[0] * 0.12,
    trabajar = c[1] * 0.5 + r[1] * 0.22 + g[1] * 0.16 + disco * 0.12;
  return {
    bien: !choque,
    choque,
    jugar: Math.round(jugar * 10) / 10,
    trabajar: Math.round(trabajar * 10) / 10,
    juegos: !gpu
      ? "Juegos sencillos"
      : g[0] >= 10
        ? "Juegos en 4K"
        : g[0] >= 8
          ? "Juegos en 1440p"
          : g[0] >= 6
            ? "Juegos en 1080p"
            : "Juegos ligeros en 1080p",
    vatios: consumo(L),
    fuente: una(L, "fuente")?.vatios ?? 0,
    total: costo(L),
  };
}
