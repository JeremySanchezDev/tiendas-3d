import type { Obstaculo } from "@motor/choques";
import { circ, rect } from "@motor/choques";
import type { Mirador } from "@motor/encuadre";
import type { IdNota } from "./notas";
import crudo from "./plano.json";
import medidasCrudas from "./medidas.json";
import { EN_MACETA, existe, PERUANAS } from "./productos";
export interface Mesa {
  id: string;
  x: number;
  z: number;
  ancho: number;
  fondo: number;
  alto: number;
  /** por qué lados se llega: "n", "s", o "o" en la que corre a lo largo de z */ frentes: string[];
  /** grosor de la tela que la cubre */ manta?: number;
}
export interface Puesto {
  producto: string;
  mesa: string;
  dx: number;
  /** en la mesa que corre a lo largo de z, su sitio en ella */ dz?: number;
  ancho: number;
  nx: number;
  nz: number;
  sx: number;
  sz: number;
}
export interface Adorno {
  planta: string;
  x: number;
  z: number;
  escala: number;
  giro: number;
  var: number;
  y?: number;
  /** inclinación hacia su izquierda, en radianes */ vuelco?: number;
  /** altura de su pie, ya asentado */ pie?: number;
}
/** Terrazas de piedra al fondo. El bancal es el pedazo de tierra que se trabaja. */
export interface Andenes {
  z: number;
  muro: number;
  fondo: number;
  gradas: { x: number; alto: number }[];
  bancal: { x0: number; x1: number; z: number; y: number };
  escalones: number[];
  /** lo que queda sin sembrar a cada lado de un escalón */ libre: number;
}
/** Canal tallado en una sola roca, con quiebres en ángulo recto: del caño a la poza. */
export interface Canal {
  x0: number;
  x1: number;
  z0: number;
  z1: number;
  alto: number;
  ancho: number;
  suelo: number;
  /** altura del agua */ agua: number;
  cano: [number, number, number];
  /** centro y medio lado */ poza: [number, number, number];
  camino: [number, number][];
}
export interface Hilera {
  planta: string;
  x: number;
  z0: number;
  z1: number;
  paso: number;
  escala: number;
  grada: number;
}
export interface Medida {
  radio: number;
  maceta: number;
  alto: number;
  bajo: number;
  copa: number;
}
export const plano = crudo as unknown as {
  sala: {
    x0: number;
    x1: number;
    z0: number;
    z1: number;
    zocalo: number;
    alero: number;
    cumbrera: number;
    tramo: number;
    puerta: number;
  };
  inicio: { x: number; z: number; giro: number };
  sol: [number, number, number];
  mesas: Mesa[];
  puestos: Puesto[];
  caja: { x: number; z: number; ancho: number; fondo: number; alto: number };
  trasplante: { x: number; z: number; ancho: number; fondo: number; alto: number };
  jardin: { x0: number; x1: number; z0: number; z1: number; alto: number };
  andenes: Andenes;
  canal: Canal;
  cultivos: Hilera[];
  ristra: { x0: number; x1: number; y: number; z: number; paso: number };
  macetones: { x: number; z: number; radio: number }[];
  colgantes: { x: number; z: number; y: number; planta: string }[];
  carteles: {
    zona: string;
    x: number;
    y: number;
    z: number;
    mira: string;
    /** metros; 1.16 si no se dice */ ancho?: number;
  }[];
  decoracion: Adorno[];
  sueltas: { x: number; y: number; z: number; var: number }[];
};
export const medidas = medidasCrudas as {
  escalaLuz: number;
  rotulos: { productos: string[]; zonas: string[] };
  /** altura del pie de cada adorno de `plano.decoracion` */ plantado: number[];
  plantas: Record<string, Medida>;
};
export { EN_MACETA };
/** Altura de la tierra dentro de su maceta. */
export const TIERRA_MACETA = 0.135;
for (const [id, { de, escala, mide }] of Object.entries(EN_MACETA)) {
  const m = mide ?? medidas.plantas[de]!;
  medidas.plantas[id] = { radio: 0.1, maceta: 0.16, alto: TIERRA_MACETA + m.alto * escala, bajo: 0, copa: Math.max(0.1, m.copa * escala) };
}
const SE_VENDE: Record<string, string> = {
  potus_colgante: "potus",
  ...Object.fromEntries(Object.entries(EN_MACETA).map(([id, { de }]) => [de, id])),
};
/** Qué producto se lleva quien elige una planta que está a la vista. null: es una pieza de adorno. */
export const enVenta = (planta: string): string | null => (existe(planta) ? planta : (SE_VENDE[planta] ?? null));
export const altoCm = (id: string): number => Math.round(medidas.plantas[id]!.alto * 100);
/** El techo horneado se levanta: todo lo que está sobre `DESDE` sube, y los parantes se estiran. */
const SUBE = 0.8,
  DESDE = 2.6;
export const levantar = (y: number): number => (y <= DESDE ? y : y + SUBE * Math.min(1, (y - DESDE) / 0.1));
plano.sala.alero += SUBE;
plano.sala.cumbrera += SUBE;
/* más plantas arriba, colgadas de los tirantes: sobre los pasillos y sobre las mesas del este, iguales a los dos lados */
for (const [x, z, norte, sur] of [
  [-4.4, 4.3, "geranio", "geranio"],
  [-2.2, 4.3, "helecho", "potus_colgante"],
  [4.4, 4.3, "geranio", "geranio"],
  [6.6, 4.3, "potus_colgante", "helecho"],
  [8.8, 4.3, "helecho", "potus_colgante"],
  [8.8, 2.2, "potus_colgante", "helecho"],
  [11.1, 2.2, "helecho", "potus_colgante"],
] as const)
  plano.colgantes.push({ x, z: -z, y: 2.72, planta: norte }, { x, z, y: 2.72, planta: sur });
export const mesaDe = (id: string): Mesa => plano.mesas.find((m) => m.id === id)!;

/** Una maceta concreta sobre su mesa. */
export interface Unidad {
  id: number;
  producto: string;
  variante: 1 | 2;
  x: number;
  y: number;
  z: number;
  giro: number;
  mesa: Mesa;
  puesto: Puesto;
}
/** Una planta sembrada, colgada o de adorno que también se vende: ella se queda y quien compra se lleva una igual en su maceta. */
export interface Muestra extends Omit<Unidad, "mesa" | "puesto" | "variante"> {
  variante: 1 | 2;
  planta: string;
  escala: number;
}
export type Tomable = Unidad | Muestra;
export const esMuestra = (u: Tomable): u is Muestra => "planta" in u;
export function unidades(): Unidad[] {
  let s = 41;
  const azar = (): number => (s = (s * 16807) % 2147483647) / 2147483647;
  const sal: Unidad[] = [];
  for (const p of plano.puestos) {
    const m = mesaDe(p.mesa),
      recto = p.producto === "sustrato";
    for (let j = 0; j < p.nz; j++)
      for (let i = 0; i < p.nx; i++)
        sal.push({
          id: sal.length,
          producto: p.producto,
          variante: (1 + ((i + j) % 2)) as 1 | 2,
          x: m.x + p.dx + (i - (p.nx - 1) / 2) * p.sx + (recto ? 0 : (azar() - 0.5) * 0.016),
          y: m.alto + (m.manta ?? 0),
          z: m.z + (p.dz ?? 0) + (j - (p.nz - 1) / 2) * p.sz + (recto ? 0 : (azar() - 0.5) * 0.016),
          giro: recto
            ? (azar() - 0.5) * 0.16 + (m.frentes[0] === "n" ? Math.PI : 0)
            : p.producto === "regadera"
              ? -1.9 + azar() * 0.7
              : azar() * Math.PI * 2,
          mesa: m,
          puesto: p,
        });
  }
  return sal;
}
/** Una mata de los andenes o una mazorca colgada. */
export interface Suelta {
  planta: string;
  variante: number;
  x: number;
  y: number;
  z: number;
  giro: number;
  escala: number;
  vuelco: number;
}
/**
 * La sala de la Costa, ante su entrada: a cada lado del paso, poyos de adobe puestos en U para meterse entre las plantas y tomarlas.
 * Los poyos de un lado son el espejo de los del otro; las plantas cambian, para que haya más donde escoger.
 */
export const PORTADA = {
  /** la zona que ocupa, a los dos lados */ x0: 14.72,
  fuera: 5.12,
  /** lo que une un poyo con otro: remata la U y no lleva mercadería. `caras`: por dónde se ve su friso */ esquinas: [
    { x0: 16.4, x1: 17.5, z0: -2.5, z1: -1.9, caras: "s" },
    { x0: 16.9, x1: 17.5, z0: -2.8, z1: -2.5, caras: "o" },
    { x0: 16.4, x1: 17.5, z0: 1.9, z1: 2.5, caras: "n" },
    { x0: 16.9, x1: 17.5, z0: 2.5, z1: 2.8, caras: "o" },
  ],
} as const;
{
  const ALTO = 0.78,
    /* al fondo, lo más alto; hacia el paso, lo bajo: así se ve todo desde la entrada */ IZQUIERDA = [
    ["C1", 14.2, 16.4, -6.4, -5.8, ["s"], [["palmera_maceta", 1.14, 2, 0.58, 1, 0], ["platano_maceta", 1.06, 2, 0.54, 1, 0]]],
    ["C2", 16.9, 17.5, -5.5, -2.8, ["o"], [["maiz_maceta", 0.96, 3, 0.31, 2, 0.28], ["algodon", 0.86, 2, 0.4, 2, 0.28], ["aji_maceta", 0.92, 3, 0.3, 2, 0.28]]],
    ["C3", 14.6, 16.4, -2.5, -1.9, ["s", "n"], [["sabila", 0.9, 3, 0.29, 2, 0.28], ["cereus", 0.9, 3, 0.29, 2, 0.28]]],
  ] as const,
    /* lo que lleva el otro lado: plantas distintas, del mismo porte y en el mismo sitio */ ENFRENTE: Record<string, readonly (readonly [string, number, number, number, number, number])[]> = {
      C1: [["lucumo", 1.14, 2, 0.52, 1, 0], ["pacae_maceta", 1.06, 2, 0.54, 1, 0]],
      C2: [["maracuya", 0.96, 3, 0.31, 2, 0.28], ["heliotropo", 0.86, 2, 0.42, 1, 0], ["paico", 0.92, 2, 0.44, 1, 0]],
      C3: [["mastuerzo", 0.9, 2, 0.45, 1, 0], ["nolana", 0.9, 2, 0.44, 1, 0]],
    },
    /* y sus poyos, como en un espejo */ DERECHA = IZQUIERDA.map(([id, x0, x1, z0, z1, frentes]) => [
      `C${Number(id[1]) + 3}`,
      x0,
      x1,
      -z1,
      -z0,
      frentes.map((f) => (f === "s" ? "n" : f === "n" ? "s" : f)),
      frentes[0] === "o" ? [...ENFRENTE[id]!].reverse() : ENFRENTE[id]!,
    ] as const);
  for (const [id, x0, x1, z0, z1, frentes, lleva] of [...IZQUIERDA, ...DERECHA]) {
    const m: Mesa = { id, x: (x0 + x1) / 2, z: (z0 + z1) / 2, ancho: x1 - x0, fondo: z1 - z0, alto: ALTO, frentes: [...frentes] },
      alLado = frentes[0] === "o";
    plano.mesas.push(m);
    /* `largo` corre con el poyo y `hondo` hacia la pared */
    let u = -(alLado ? m.fondo : m.ancho) / 2;
    for (const [producto, largo, n, paso, filas, hondo] of lleva) {
      const c = u + largo / 2;
      plano.puestos.push(
        alLado
          ? { producto, mesa: id, dx: 0, dz: c, ancho: largo, nx: filas, nz: n, sx: hondo, sz: paso }
          : { producto, mesa: id, dx: c, ancho: largo, nx: n, nz: filas, sx: paso, sz: hondo },
      );
      u += largo;
    }
  }
}
/** Los poyos de la Costa, que no venían en el edificio. */
export const mesaNueva = (id: string): boolean => /^C\d$/.test(id);
/** Cuántas etiquetas traía el edificio; las que siguen se añaden. */
export const ROTULOS_DE_ANTES = medidas.rotulos.productos.length;
medidas.rotulos.productos.push(...Object.keys(EN_MACETA), ...PERUANAS);
/** Dónde pararse ante una mesa por uno de sus lados, a `lejos` de su borde, y hacia dónde queda uno mirando. */
export function anteMesa(m: Mesa, f: string, x: number, z: number, lejos: number, margen = 0.35): { p: { x: number; z: number }; giro: number } {
  const entre = (v: number, c: number, largo: number, m = margen): number => Math.min(Math.max(v, c - largo / 2 + m), c + largo / 2 - m);
  if (f === "o") return { p: { x: m.x - m.ancho / 2 - lejos, /* con la carretilla no se cabe en el rincón */ z: entre(z, m.z, m.fondo, margen * 1.6) }, giro: -Math.PI / 2 };
  const s = f === "s" ? 1 : -1;
  return { p: { x: entre(x, m.x, m.ancho), z: m.z + s * (m.fondo / 2 + lejos) }, giro: s > 0 ? 0 : Math.PI };
}
/** Las vasijas que rematan los poyos de la Costa, iguales a los dos lados. */
export function vasijas(): Suelta[] {
  return (
    [
      ["maceta_chulucanas", 16.72, 0.78, -2.2, 1.5],
      ["maceta_chulucanas", 17.18, 0.78, -2.3, 2.1],
      ["maceta_chulucanas", 16.72, 0.78, 2.2, 1.5],
      ["maceta_chulucanas", 17.18, 0.78, 2.3, 2.1],
    ] as const
  ).map(([planta, x, y, z, escala], i) => ({ planta, variante: 1, x, y, z, giro: i * 2.1, escala, vuelco: 0 }));
}
/** Mazorcas y ajíes que se secan colgados sobre el puesto. */
export function ristra(): Suelta[] {
  const q = plano.ristra,
    n = Math.round((q.x1 - q.x0) / q.paso) + 1;
  return Array.from({ length: n }, (_, i) => {
    const aji = i % 4 === 1 || i % 4 === 2;
    return {
      planta: aji ? "aji_cosecha" : "mazorca",
      variante: 1 + (i % 2),
      x: q.x0 + i * q.paso,
      y: q.y - (aji ? 0.2 : 0.23) - 0.02 * ((i * 7) % 3),
      z: q.z,
      giro: i * 2.4,
      escala: aji ? 1.25 : 1,
      vuelco: -Math.PI / 2,
    };
  });
}
/** El caballito de totora, de pie contra el muro. */
export const CABALLITO = plano.decoracion.find((d) => d.planta === "caballito")!;
export interface Mudanza {
  x0: number;
  x1: number;
  z0: number;
  z1: number;
  /** entre qué alturas; hasta 1.8 si no se dice: más arriba cuelgan los letreros */ y0?: number;
  y1?: number;
  dx: number;
  dy?: number;
  dz: number;
}
/** ¿Se muda este punto? */
export const seMuda = (c: Mudanza, x: number, y: number, z: number): boolean =>
  x > c.x0 && x < c.x1 && z > c.z0 && z < c.z1 && y > (c.y0 ?? -9) && y < (c.y1 ?? 1.8);
/**
 * El plano de la tienda. El edificio vino horneado con otro reparto, y `escena/patio.ts` lo ajusta con esto mismo.
 * - Un eje de 3.2 m de la calle a la Costa, y pasillos de más de 2 m a los lados: pasan dos carretillas.
 * - Al norte del eje, la sombra; al sur, el sol. Lo alto contra las paredes y lo bajo al centro.
 * - El taller junto: mesa de trabajo, macetas, tierra y regaderas. Lo pequeño y barato, junto a la caja.
 * - Ninguna mesa llega a menos de medio metro de una entrada.
 */
export const MUDANZAS: readonly Mudanza[] = [
  /* la mesa de trabajo, al rincón: chocaba con su vecina */ { x0: -10.4, x1: -7.45, z0: -6.45, z1: -5.35, y1: 1.95, dx: -0.6, dz: 0 },
  /* la totora se corre para que entre la mesa, y el caballito para que ella no lo tape */
  { x0: 7.3, x1: 8.1, z0: 5.3, z1: 6.15, dx: 0.96, dz: 0 },
  { x0: 8.6, x1: 9, z0: 5.95, z1: 6.2, y0: -0.1, y1: 0.1, dx: 0.33, dz: 0 },
  /* y su rótulo, a su lado */ { x0: 9.2, x1: 9.84, z0: 6.3, z1: 6.6, y0: 0.2, y1: 0.6, dx: 0.3, dy: 0.42, dz: 0 },
  /* los dos plátanos grandes, al rincón: delante van los poyos */
  { x0: 16.25, x1: 17.15, z0: -6.25, z1: -5.35, dx: 0.4, dz: -0.18 },
  { x0: 16.25, x1: 17.15, z0: 5.35, z1: 6.25, dx: 0.4, dz: 0.18 },
  /* en la pared norte se cruzan: las macetas y la tierra van con la mesa de trabajo, y la media sombra pasa al otro lado */
  { x0: -6.3, x1: -0.5, z0: -6.4, z1: -5.05, dx: 9.4, dz: 0 },
  { x0: 0.5, x1: 6.3, z0: -6.4, z1: -5.05, dx: -8.1, dz: 0 },
  { x0: -6.3, x1: -0.5, z0: 5.05, z1: 6.4, dx: -1, dz: 0 },
  { x0: 0.5, x1: 6.3, z0: 5.05, z1: 6.4, dx: 2.05, dz: 0 },
  /* cada letrero, sobre su mesa y en el paño de pared entre dos ventanas */
  ...([[-1, -3.4, 6.25], [-1, 3.4, -5], [1, -3.4, -5], [1, 3.4, 6.25]] as const).map(([l, de, a]) => ({
    x0: de - 0.62, x1: de + 0.62, z0: l < 0 ? -6.52 : 6.2, z1: l < 0 ? -6.2 : 6.52, y0: 1.85, y1: 2.3, dx: a - de, dz: 0,
  })),
];
/** Muebles del edificio que se repiten: dos mesas y dos macetones al este, que cierran las dos hileras, y otros dos macetones junto a la calle. */
export const COPIAS: readonly Mudanza[] = [
  ...[-1, 1].flatMap((l) => {
    const z = l < 0 ? { z0: -3, z1: -1.4 } : { z0: 1.4, z1: 3 };
    return [
      { x0: 3.35, x1: 6.65, ...z, dx: 5, dz: 0 },
      { x0: -7.55, x1: -6.65, ...z, dx: 19.25, dz: 0 },
      { x0: -7.55, x1: -6.65, ...z, dx: -3.35, dz: l * 1.4 },
    ];
  }),
];
export const QUITADOS = plano.macetones.filter((m) => (m.x < -7 && m.z > 5) || ((m.x === 7.7 || m.x === 8.72) && m.z < 0) || (m.x > 14 && m.z < -2 && m.z > -3) || m.x === 15.2 || m.x === 14.1);
/** El paso que se abre por los andenes hasta la Costa: nada se planta ahí. */
export const enElPaso = (x: number, z: number): boolean => x > 14 && Math.abs(z) < 2.05;
/* antes de quitar ninguno: las alturas vienen en el mismo orden que los adornos */
plano.decoracion.forEach((d, i) => {
  d.pie = medidas.plantado[i]!;
});
{
  const mudar = (o: { x: number; z: number; y?: number }): void => {
    const m = MUDANZAS.find((c) => seMuda(c, o.x, o.y ?? 0, o.z));
    if (m) {
      o.x += m.dx;
      o.z += m.dz;
      if (m.dy) o.y! += m.dy;
    }
  };
  /* la pila de macetas estorbaba ante la mesa: a la esquina, con la de trabajo */
  for (const s of plano.sueltas) {
    if (s.x > -8.2 && s.z < -4.5) Object.assign(s, { x: s.x - 2.55, z: s.z < -5 ? -4.35 : s.z - 0.13 });
    else if (s.x < -10 && s.z > 3) Object.assign(s, { x: -9.75, z: 3.3 });
  }
  [...plano.mesas, ...plano.macetones, plano.trasplante, ...plano.decoracion, ...plano.sueltas, ...plano.carteles].forEach(mudar);
  const libre = (o: { x: number; z: number }): boolean =>
    !enElPaso(o.x, o.z) && !(o.x > PORTADA.x0 && Math.abs(o.z) < PORTADA.fuera) && !QUITADOS.some((m) => Math.hypot(o.x - m.x, o.z - m.z) < m.radio + 0.05);
  plano.macetones = plano.macetones.filter((m) => !QUITADOS.includes(m));
  plano.decoracion = plano.decoracion.filter(libre);
  plano.sueltas = plano.sueltas.filter(libre);
}
/* las mesas del este, y lo que va en los macetones nuevos */
{
  const cabe = (c: Mudanza, o: { x: number; z: number }): boolean => seMuda(c, o.x, 0, o.z),
    GEMELA: Record<string, string> = { I3: "I4", D3: "D4" };
  for (const c of COPIAS) {
    for (const m of plano.mesas.filter((q) => cabe(c, q))) {
      plano.mesas.push({ ...m, id: GEMELA[m.id]!, x: m.x + c.dx });
      /* en la repisa de abajo, lo mismo que en su gemela con otro orden */
      plano.decoracion.push(...plano.decoracion.filter((d) => d.y === 0.274 && cabe(c, d)).map((d) => ({ ...d, x: 2 * m.x - d.x + c.dx })));
    }
    for (const q of plano.macetones.filter((q) => cabe(c, q))) {
      const n = { x: q.x + c.dx, z: q.z + c.dz, radio: q.radio },
        calle = n.x < 0;
      plano.macetones.push(n);
      plano.decoracion.push({ planta: calle ? "palmera" : n.z < 0 ? "cantuta" : "buganvilla", x: n.x, z: n.z, escala: calle ? 0.8 : 1.85, giro: n.z, var: 1, pie: calle ? 0.5 : 0.21 });
    }
  }
}
/**
 * Lo que lleva cada mesa, de oeste a este: producto, ancho de su tramo, cuántas a lo largo y a lo hondo, y cada cuánto.
 * Al norte del eje, sombra y selva; al sur, sol. La totora va junto al caballito que se teje con ella.
 */
const SURTIDO: Record<string, readonly (readonly [string, number, number, number, number, number])[]> = {
  I1: [["monstera", 0.9, 1, 2, 0, 0.56], ["calathea", 0.98, 2, 2, 0.45, 0.52], ["bromelia", 0.94, 2, 2, 0.44, 0.52]],
  I2: [["cuna", 0.92, 2, 2, 0.45, 0.52], ["helecho", 0.96, 2, 2, 0.46, 0.54], ["heliconia", 0.94, 2, 2, 0.47, 0.54]],
  I3: [["zamio", 0.93, 2, 2, 0.46, 0.54], ["sansevieria", 0.94, 3, 3, 0.3, 0.36], ["cacao", 0.95, 2, 2, 0.47, 0.54]],
  I4: [["una_gato", 0.9, 3, 2, 0.29, 0.46], ["achiote", 0.98, 2, 2, 0.48, 0.54], ["camu_camu", 0.94, 2, 2, 0.45, 0.54]],
  D1: [["geranio", 0.94, 3, 3, 0.31, 0.36], ["lavanda", 0.94, 3, 3, 0.31, 0.36], ["mastuerzo", 0.94, 2, 2, 0.44, 0.52]],
  D2: [["cantuta", 0.94, 2, 2, 0.46, 0.52], ["buganvilla", 0.94, 2, 2, 0.45, 0.52], ["quinua_maceta", 0.94, 3, 3, 0.3, 0.36]],
  D3: [["echeveria", 0.94, 4, 4, 0.22, 0.25], ["sabila", 0.94, 3, 3, 0.31, 0.36], ["pina_maceta", 0.94, 2, 2, 0.46, 0.54]],
  D4: [["aguaymanto", 0.94, 2, 2, 0.46, 0.54], ["tarwi", 0.94, 2, 2, 0.45, 0.54], ["sauco", 0.94, 2, 2, 0.46, 0.54]],
  W1: [["hortensia", 1.08, 2, 2, 0.5, 0.5], ["orquidea", 1.22, 3, 2, 0.41, 0.44], ["potus", 0.96, 2, 2, 0.45, 0.48], ["zapatito", 1.12, 3, 2, 0.35, 0.44], ["fitonia", 0.98, 3, 3, 0.31, 0.33]],
  W3: [["romero", 0.9, 3, 3, 0.28, 0.32], ["albahaca", 0.9, 3, 3, 0.28, 0.32], ["hierbabuena", 0.9, 3, 3, 0.28, 0.32], ["muna", 0.9, 2, 2, 0.43, 0.46], ["huacatay", 0.9, 2, 2, 0.43, 0.46], ["paico", 0.86, 2, 2, 0.4, 0.46]],
  W4: [["barril", 1.0, 3, 3, 0.32, 0.33], ["cereus", 1.0, 3, 3, 0.32, 0.33], ["amancaes_maceta", 1.04, 3, 2, 0.33, 0.46], ["totora_maceta", 1.0, 2, 2, 0.44, 0.46], ["molle", 1.12, 2, 2, 0.54, 0.5]],
};
/** Dónde estaban las macetas de cada mesa cuando se horneó la luz: la x de cada hilera. Ahí quedó su huella en las tablas. */
export const HUELLAS: Record<string, number[]> = {};
for (const [mesa, lleva] of Object.entries(SURTIDO)) {
  const de = { I4: "I3", D4: "D3" }[mesa] ?? mesa;
  HUELLAS[mesa] = plano.puestos.filter((p) => p.mesa === de).flatMap((p) => Array.from({ length: p.nx }, (_, i) => mesaDe(mesa).x + p.dx + (i - (p.nx - 1) / 2) * p.sx));
  plano.puestos = plano.puestos.filter((p) => p.mesa !== mesa);
  let x = -lleva.reduce((s, [, ancho]) => s + ancho, 0) / 2;
  for (const [producto, ancho, nx, nz, sx, sz] of lleva) {
    plano.puestos.push({ producto, mesa, dx: x + ancho / 2, ancho, nx, nz, sx, sz });
    x += ancho;
  }
}

/** Las tres zonas a cielo abierto. Cada una tiene sus medidas propias: entra por -x, y `giro` las orienta.
 * `x`,`z`: su origen en el vivero. `puerta`: dónde está el arco y su ancho. */
export const ZONAS = [
  { id: "sierra", nombre: "SIERRA", color: "#3b6a94", giro: Math.PI / 2, x: 0.65, z: -13.9, puerta: { x: 0.65, z: -6.5, ancho: 3.6 } },
  { id: "selva", nombre: "SELVA", color: "#2f7d46", giro: -Math.PI / 2, x: 0.55, z: 13.9, puerta: { x: 0.55, z: 6.5, ancho: 3.2 } },
  { id: "costa", nombre: "COSTA", color: "#c9772f", giro: 0, x: 25, z: 0, puerta: { x: plano.sala.x1, z: 0, ancho: 3.6 } },
] as const;
export const MEDIA_ZONA = 5.35,
  /** los muros de las zonas tapan lo de afuera a quien está de pie */ ALTO_MURO = 3.1,
  /** alto de las entradas */ ALTO_PUERTA = 2.6,
  /** x, en las medidas de la zona, por donde se entra andando; más atrás se vuelve a la tienda */ UMBRAL = -5.9;
/**
 * El canal de Cumbemayo es de Cajamarca: pasa entero a la Sierra, al fondo y al centro, frente a las gradas, con el caño saliendo del muro.
 * `plano.canal` guarda su forma como venía; aquí está dónde queda. En las medidas de la zona no gira: solo se corre.
 */
export const CANAL = (() => {
  const k = plano.canal,
    { x, z, giro } = ZONAS[0],
    /** su centro en la zona, y la altura a la que lo levanta su base */ sitio = { x: 5.7, z: 0, y: 0.92 },
    mz = (k.z0 + k.z1) / 2,
    mx = (k.x0 + k.x1) / 2,
    largo = k.z1 - k.z0,
    hondo = k.x1 - k.x0,
    cx = x + sitio.z,
    cz = z - sitio.x;
  return {
    /** de dónde se saca, en el edificio */ caja: { x0: 13.9, x1: 14.79, z0: 1.88, z1: 4.9 },
    sitio,
    largo,
    hondo,
    /** un cuarto de vuelta y a su sitio: (x, z) pasa a (z + mueve.x, -x + mueve.z) */ giro,
    mueve: { x: cx - mz, y: sitio.y, z: cz + mx },
    /** lo que ocupa en el vivero */ x0: cx - largo / 2,
    x1: cx + largo / 2,
    z0: cz - hondo / 2,
    z1: cz + hondo / 2,
    agua: k.agua + sitio.y,
  };
})();
/** Lo que se quita del edificio para abrir cada paso. */
export const HUECOS = [
  { x0: -1.15, x1: 2.45, z0: -6.9, z1: -6.2 },
  { x0: -1.05, x1: 2.15, z0: 6.2, z1: 6.9 },
  { x0: 14, x1: 18.2, z0: -1.85, z1: 1.85 },
  /* las terrazas de piedra que quedaban a los lados: en su sitio van los poyos */
  { x0: 14, x1: 17.5, z0: -5.16, z1: -1.85 },
  { x0: 14, x1: 17.5, z0: 1.85, z1: 5.16 },
];
/** De las terrazas quedaba un filo de piedra a ras del piso: se quita también, sin tocar el piso. */
export const RESTOS = [{ x0: 13.95, x1: 17.52, z0: -5.3, z1: 5.3, y0: -1, y1: 0.02 }];

/**
 * El armazón blanco del invernadero queda solo en el techo: se quita el de las cuatro paredes, del zócalo al alero.
 * Alturas de la malla horneada, antes de levantar el techo. La puerta de la calle se queda.
 */
export const ARMAZON = (() => {
  const { x0, x1, z0, z1, zocalo } = plano.sala,
    y = { y0: zocalo - 0.02, y1: 3.03 },
    /** la cara de afuera de sus parantes */ PUERTA = plano.sala.puerta + 0.101,
    oeste = { x0: x0 - 0.1, x1: x0 + 0.078 };
  return [
    { x0: x0 - 0.3, x1: x1 + 0.3, z0: z0 - 0.2, z1: z0 + 0.14, ...y },
    { x0: x0 - 0.3, x1: x1 + 0.3, z0: z1 - 0.14, z1: z1 + 0.2, ...y },
    { x0: x1 - 0.078, x1: x1 + 0.1, z0, z1, ...y },
    { ...oeste, z0, z1: -PUERTA, ...y },
    { ...oeste, z0: PUERTA, z1, ...y },
    { ...oeste, z0: -PUERTA, z1: PUERTA, y0: 2.365, y1: y.y1 },
  ];
})();

/** Las cuatro tuberías negras de antes: al levantar el techo quedaron en el aire, sin tocar ninguna viga. Se quitan con sus alambres. */
export const TUBERIAS = [-5.65, -2.2, 2.2, 5.65].map((z) => ({ x0: plano.sala.x0 + 0.05, x1: plano.sala.x1 - 3.1, z0: z - 0.03, z1: z + 0.03, y0: 2.7, y1: 3.064 }));
/** Cada cuánto hay una viga inclinada, y la altura de su eje en esa z: de ahí cuelga lo que no llega a un tirante. */
export const VIGA = 1.1;
export const alturaViga = (z: number): number => {
  const { alero, cumbrera, z1 } = plano.sala;
  return cumbrera - ((cumbrera - alero) * Math.abs(z)) / z1 - 0.03;
};

/** El murete de cemento con su remate claro, que ahora tapa la pared de cal. */
export const MURETE = (() => {
  const { x0, x1, z0, z1, zocalo } = plano.sala,
    y = { y0: -0.05, y1: zocalo + 0.08 };
  return [
    { x0: x0 - 0.3, x1: x1 + 0.3, z0: z0 - 0.2, z1: z0 + 0.145, ...y },
    { x0: x0 - 0.3, x1: x1 + 0.3, z0: z1 - 0.145, z1: z1 + 0.2, ...y },
    { x0: x0 - 0.2, x1: x0 + 0.145, z0, z1, ...y },
    { x0: x1 - 0.145, x1: x1 + 0.2, z0, z1, ...y },
  ];
})();

/** Las aberturas de las paredes: ventanas, y los pasos (empiezan en el piso). `u` corre a lo largo de la pared. */
export interface Ventana {
  lado: "n" | "s" | "o" | "e";
  u0: number;
  u1: number;
  y0: number;
  y1: number;
}
/* Entre ventana y ventana queda muro macizo donde llegan los muros de las zonas (x = -4.9 y 6.1). La sala de la Costa va cerrada: solo su entrada. */
export const VENTANAS: readonly Ventana[] = [
  ...(["n", "s"] as const).flatMap((lado): Ventana[] => {
    const h = HUECOS[lado === "n" ? 0 : 1]!,
      v = (u0: number, u1: number): Ventana => ({ lado, u0, u1, y0: 1.08, y1: 2.72 });
    return [
      /* detrás del mostrador, muro entero para el clarín */ ...(lado === "n" ? [v(-10.55, -6.85)] : []),
      v(-4.4, -1.75),
      { lado, u0: h.x0, u1: h.x1, y0: 0, y1: ALTO_PUERTA },
      v(3.05, 5.65),
      /* la tela y el caballito, cada uno con su paño de muro */ ...(lado === "n" ? [v(6.85, 10.75), v(11.25, 13.95)] : [v(6.85, 8.75), v(12.85, 13.95)]),
    ];
  }),
  { lado: "o", u0: -6, u1: -1.65, y0: 1.08, y1: 2.72 },
  { lado: "o", u0: -1.2, u1: 1.2, y0: 0, y1: 2.38 },
  { lado: "o", u0: 1.65, u1: 6, y0: 1.08, y1: 2.72 },
  { lado: "e", u0: -1.8, u1: 1.8, y0: 0, y1: ALTO_PUERTA },
];

/** Lo que no se puede atravesar al caminar. Las mesas cuentan con su bordillo. */
export function obstaculos(): Obstaculo[] {
  const p = plano,
    c = p.caja,
    t = p.trasplante,
    j = p.jardin;
  return [
    ...pared(),
    ...p.mesas.map((m) => rect(m.x, m.z, m.ancho + 0.16, m.fondo + 0.14)),
    rect(c.x, c.z, c.ancho + 0.12, c.fondo + 0.12),
    rect(t.x, t.z, t.ancho + 0.02, t.fondo + 0.02),
    rect((j.x0 + j.x1) / 2, (j.z0 + p.sala.z1) / 2, j.x1 - j.x0 + 0.06, p.sala.z1 - j.z0 + 0.06),
    ...PORTADA.esquinas.map((e) => rect((e.x0 + e.x1) / 2, (e.z0 + e.z1) / 2, e.x1 - e.x0, e.z1 - e.z0)),
    ...p.macetones.map((m) => circ(m.x, m.z, m.radio * 1.03)),
    ...copas(),
    rect(CABALLITO.x, CABALLITO.z + 0.05, 0.8, 0.74),
  ];
}
/** Las plantas altas del piso ocupan lo que ocupan sus hojas, no solo su maceta. Las puntas se apartan al rozarlas. */
function copas(): Obstaculo[] {
  return plano.decoracion.flatMap((d) => {
    const m = medidas.plantas[d.planta]!;
    return d.y === undefined && m.alto * d.escala > 1.2 && d.planta !== "caballito" && /* las del rincón quedan detrás de los poyos */ d.x < 16 ? [circ(d.x, d.z, m.copa * d.escala * 0.62)] : [];
  });
}
/** Las paredes del vivero, abiertas en las tres entradas; fuera de ellas solo se pisa frente a cada una. */
function pared(): Obstaculo[] {
  const S = plano.sala,
    caja = (x0: number, x1: number, z0: number, z1: number): Obstaculo =>
      rect((x0 + x1) / 2, (z0 + z1) / 2, x1 - x0, z1 - z0),
    largas = [S.z0, S.z1].flatMap((z) => {
      const a = z < 0 ? z - 2.6 : z - 0.08,
        b = z < 0 ? z + 0.08 : z + 2.6;
      return [caja(S.x0, z < 0 ? -1.15 : -1.05, a, b), caja(z < 0 ? 2.45 : 2.15, S.x1 + 2.6, a, b)];
    });
  return [...largas, caja(S.x1 - 0.08, S.x1 + 0.08, S.z0, -1.85), caja(S.x1 - 0.08, S.x1 + 0.08, 1.85, S.z1)];
}
export const limites = {
  x0: plano.sala.x0 + 0.12,
  x1: plano.sala.x1 + 2.4,
  z0: plano.sala.z0 - 2.4,
  z1: plano.sala.z1 + 2.4,
};
/** Círculo que ocupa quien visita con su carretilla. */
export const RADIO = 0.75;
/** Del centro del carro a los ojos de quien lo empuja, y a su cuerpo. */
export const ATRAS = 0.72,
  PERSONA = 0.44;
/** Y el que ocupa sin él. */
export const CUERPO = 0.32;
/** Dónde está el carro al entrar: junto a la puerta, con las manijas hacia la sala. Después, donde lo dejen. */
export const NIDO = { x: -10.3, z: 2.0, giro: 0 };
/** Medio ancho y medio largo del carro. */
export const PARQUEO = { mx: 0.33, mz: 0.65 } as const;
/** Dónde se para quien trabaja el bancal: a un lado, para que la carretilla quede a mano. */
export const JUNTO = { x: plano.andenes.gradas[0]!.x - 0.04 - RADIO - 0.035, z: 1.12 };
/** Desde dónde se ve entera cada pieza del recorrido por costa, selva y sierra. */
export const MIRADOR: Record<IdNota, Mirador> = {
  clarin: {
    p: { x: plano.caja.x, z: plano.caja.z - plano.caja.fondo / 2 - 0.06 - RADIO - 0.03 },
    giro: Math.PI,
    mira: 0.07,
    a: 2.7,
    ancho: 3.5,
    atras: [0, 2.6],
  },
  /* entre la mesa y la pared */
  caballito: { p: { x: 9.15, z: 3.66 }, giro: Math.PI, mira: 0.1, a: 2.2, ancho: 1.7, atras: [0, 0] },
  kene: { p: { x: 11.72, z: 3.66 }, giro: Math.PI, mira: 0.08, a: 2.64, ancho: 1.5, atras: [0, 0] },
};
