import { circ, type Obstaculo, rect } from "@motor/choques";
import { Quaternion, Vector3 } from "three";
import { type Equipo, equipoDe, type IdEquipo } from "./equipos";
import type { Mirador } from "@motor/encuadre";
import type { IdNota } from "./notas";
import { type Categoria, producto } from "./productos";
import crudo from "./plano.json";
import estantes from "./estantes.json";
import medidasCrudas from "./medidas.json";
import sondas from "./sondas.json";
export { type Equipo, equipoDe, type IdEquipo };
export interface Modulo {
  id: Categoria;
  x: number;
  /** norte o sur */ lado: "n" | "s";
}
interface Mueble {
  x: number;
  z: number;
  ancho: number;
  fondo: number;
  alto: number;
}
export interface Parte {
  n: string;
  p: [number, number, number];
  q: [number, number, number, number];
}
export const plano = crudo as unknown as {
  sala: { x0: number; x1: number; z0: number; z1: number; alto: number };
  tragaluces: { z: number; ancho: number; x0: number; x1: number }[];
  inicio: { x: number; z: number; giro: number };
  sol: [number, number, number];
  modulo: { ancho: number; fondo: number; alto: number };
  modulos: Modulo[];
  /** mesa de armado */ mesa: Mueble;
  isla: Mueble;
  caja: Mueble;
  tarima: { x: number; z: number; lado: number; alto: number };
  vigas: number[];
  guia: { x: number; y: number; ancho: number; alto: number };
  equipos: Equipo[];
};
export const medidas = medidasCrudas as unknown as {
  escalaLuz: number;
  /** celda de cada letrero en su lienzo: x, y, ancho, alto */ rotulos: Record<
    string,
    [number, number, number, number]
  >;
  lienzo: [number, number];
  /** centro, fondo en x y ancho en z */ tapete: [number, number, number, number, number];
  pantalla: { c: [number, number, number]; n: [number, number, number]; an: number; al: number };
  /** cómo se exhibe cada producto */ piezas: Record<string, { medida: [number, number, number]; partes: Parte[] }>;
  equipos: Record<IdEquipo, [number, number, number]>;
};
/** Ancho, alto y fondo de la caja de cada producto. */
export const cajas = estantes.cajas as unknown as Record<string, [number, number, number]>;
const MODULO = new Map(plano.modulos.map((m) => [m.id, m]));
export const moduloDe = (id: string): Modulo => MODULO.get(producto(id).categoria)!;

/** Una caja del estante, o la pieza que se exhibe fuera de ella (una por producto). */
export interface Unidad {
  id: number;
  producto: string;
  muestra: boolean;
  x: number;
  y: number;
  z: number;
  giro: number;
  /** luz que llega a su sitio, respecto al centro de la sala */ luz: [number, number, number];
}
export function unidades(): Unidad[] {
  const c = sondas.centro as [number, number, number][],
    medio = [0, 1, 2].map((k) => c.reduce((s, v) => s + v[k]!, 0) / c.length);
  return (estantes.puestos as unknown as [string, "caja" | "muestra", number, number, number, number][]).map(
    ([p, q, x, y, z, giro], id) => ({
      id,
      producto: p,
      muestra: q === "muestra",
      x,
      y,
      z,
      giro,
      luz: (sondas.puestos[id] as [number, number, number]).map((v, k) => v / medio[k]!) as [number, number, number],
    }),
  );
}
/** Pila de cajas sobre el palé, por pisos: cada caja apoya en las de abajo. */
export const PILA = { producto: "fuente-650", lado: [4, 3, 2, 1] };
export function pila(): { x: number; y: number; z: number; giro: number }[] {
  const [an, al, fo] = cajas[PILA.producto]!,
    t = plano.tarima,
    L: { x: number; y: number; z: number; giro: number }[] = [];
  let s = 23;
  const azar = (): number => (s = (s * 16807) % 2147483647) / 2147483647 - 0.5;
  PILA.lado.forEach((n, k) => {
    for (let i = 0; i < n; i++)
      for (let j = 0; j < n; j++)
        L.push({
          x: t.x + (i - (n - 1) / 2) * (fo + 0.008) + azar() * 0.004,
          y: t.alto + k * al,
          z: t.z + (j - (n - 1) / 2) * (an + 0.008) + azar() * 0.004,
          giro: -Math.PI / 2 + azar() * 0.03,
        });
  });
  return L;
}

const S = plano.sala,
  G = plano.guia,
  C = plano.caja;
/** Banca del rincón y mostrador hasta la pared: medidas de arte/zocalo/entorno.py. */
export const BANCA: Mueble = { x: G.x, z: S.z0 + 0.24, ancho: 1.7, fondo: 0.36, alto: 0.44 };
export const MOSTRADOR: Mueble = {
  x: C.x,
  z: (C.z - C.fondo / 2 - 0.03 + S.z1) / 2,
  ancho: C.ancho + 0.06,
  fondo: S.z1 - C.z + C.fondo / 2 + 0.03,
  alto: C.alto,
};
const TARIMA: Mueble = {
  x: plano.tarima.x,
  z: plano.tarima.z,
  ancho: plano.tarima.lado,
  fondo: plano.tarima.lado,
  alto: plano.tarima.alto,
};
/** x y z de los módulos: apoyados en su pared. */
export const cuerpoDe = (m: Modulo): Mueble => ({
  x: m.x,
  z: m.lado === "n" ? S.z0 + plano.modulo.fondo / 2 : S.z1 - plano.modulo.fondo / 2,
  ancho: plano.modulo.ancho,
  fondo: plano.modulo.fondo,
  alto: plano.modulo.alto,
});
/** Muebles con su tamaño real. La isla y la mesa tienen el ancho a lo largo de z. */
export const muebles: Mueble[] = [
  ...plano.modulos.map(cuerpoDe),
  { ...plano.isla, ancho: plano.isla.fondo, fondo: plano.isla.ancho },
  { ...plano.mesa, ancho: plano.mesa.fondo, fondo: plano.mesa.ancho },
  MOSTRADOR,
  TARIMA,
  BANCA,
];
/** Lo que no se puede atravesar al caminar. */
export const obstaculos = (): Obstaculo[] => [
  ...muebles.map((m) => rect(m.x, m.z, m.ancho + 0.06, m.fondo + 0.06)),
  circ(S.x0 + 0.18, -1.62, 0.09),
];
export const limites = { x0: S.x0 + 0.12, x1: S.x1 - 0.06, z0: S.z0 + 0.06, z1: S.z1 - 0.06 };
/** Círculo que ocupa quien visita con su carrito. */
export const RADIO = 0.75;
/** Y el que ocupa sin él. */
export const CUERPO = 0.32;
/** Dónde está el carro al entrar: junto a la puerta, con las manijas hacia la sala. Después, donde lo dejen. */
export const NIDO = { x: -6.42, z: 1.62, giro: 0 };
/** Medio ancho y medio largo del carro. */
export const PARQUEO = { mx: 0.28, mz: 0.45 } as const;
const PASO = 0.03 + RADIO + 0.02;
/** Dónde pararse para ver un punto de un estante. */
export const frenteA = (m: Modulo, x: number): { p: { x: number; z: number }; giro: number } => {
  const n = m.lado === "n",
    q = cuerpoDe(m);
  return {
    p: {
      x: Math.min(Math.max(x, m.x - q.ancho / 2 + 0.25), m.x + q.ancho / 2 - 0.25),
      z: q.z + (n ? 1 : -1) * (q.fondo / 2 + PASO + 0.04),
    },
    giro: n ? 0 : Math.PI,
  };
};
export const frenteEquipo = (e: Equipo): { p: { x: number; z: number }; giro: number } => ({
  p: { x: plano.isla.x - plano.isla.fondo / 2 - PASO - 0.16, z: plano.isla.z + e.dz },
  giro: -Math.PI / 2,
});
export const frenteCaja = { p: { x: C.x, z: C.z - C.fondo / 2 - PASO - 0.03 }, giro: Math.PI };
export const frentePila = { p: { x: plano.tarima.x, z: -plano.tarima.lado / 2 - PASO - 0.05 }, giro: Math.PI };
/** Dónde queda el carrito mientras se arma: a un costado de la mesa. */
export const JUNTO = { x: plano.mesa.x - plano.mesa.fondo / 2 - PASO - 0.02, z: 0.92 };
/** Desde dónde se ve entero cada panel. */
export const MIRADOR: Record<IdNota, Mirador> = {
  mural: { p: { x: 3.35, z: 0 }, giro: -Math.PI / 2, mira: 0.03, a: 3.6, ancho: 2.9, atras: [0.3, 0] },
  guia: {
    p: { x: G.x, z: BANCA.z + BANCA.fondo / 2 + PASO + 0.02 },
    giro: 0,
    mira: -0.02,
    a: 1.5,
    ancho: 2,
    atras: [0, -1],
  },
};

/** Pose de un equipo en la isla: de cara a la entrada. */
export const poseEquipo = (e: Equipo): { p: Vector3; q: Quaternion } => ({
  p: new Vector3(plano.isla.x + 0.05, plano.isla.alto, plano.isla.z + e.dz),
  q: new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), -Math.PI / 2),
});
