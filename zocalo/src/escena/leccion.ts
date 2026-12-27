import type { Vista } from "../mesa/clase";
import type { Categoria } from "../datos/productos";
/** Las medidas de la clase, en metros: desde dónde se mira, dónde se toca y dónde espera cada pieza. Son las del equipo de práctica. */
type P = readonly [number, number, number];
/** Respecto a qué se mide: la mesa (x a la derecha de quien arma, z hacia él) o una de sus piezas. */
export type Marco = "mesa" | "placa" | "gabinete" | "gpu";
export interface Encuadre {
  readonly en: Marco;
  /** lo que tiene que verse entero */ readonly ver: readonly P[];
  /** cuánto baja la vista */ readonly baja: number;
  /** cuánto se rodea lo que se mira */ readonly gira?: number;
  /** cómo queda girado el gabinete, ya de pie */ readonly giro?: number;
}
const caja = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number): P[] =>
  [x0, x1].flatMap((x) => [y0, y1].flatMap((y) => [z0, z1].map((z): P => [x, y, z])));
/** De pie: mostrando el vidrio, o la parte de atrás. */
export const DE_FRENTE = -0.42,
  DE_ATRAS = 1.27;

export const ENCUADRES: Record<Vista, Encuadre> = {
  inicio: { en: "mesa", ver: caja(-0.74, 0.72, 0, 0.1, -0.27, 0.33), baja: -0.8 },
  zocalo: { en: "placa", ver: caja(0.058, 0.156, 0, 0.006, 0.034, 0.13), baja: -1.12 },
  ranuras: { en: "placa", ver: caja(0.07, 0.206, 0, 0.014, 0, 0.16), baja: -1.08 },
  abajo: { en: "placa", ver: caja(0.03, 0.256, 0, 0.012, 0.128, 0.24), baja: -1.02 },
  armar: { en: "mesa", ver: caja(-0.44, -0.15, 0, 0.02, -0.16, 0.205), baja: -1.0 },
  tapa: { en: "placa", ver: caja(0.066, 0.148, 0, 0.01, 0.04, 0.124), baja: -1.0 },
  placa: { en: "mesa", ver: caja(-0.43, 0.06, 0, 0.15, -0.15, 0.09), baja: -0.8 },
  fondo: { en: "gabinete", ver: caja(0.0, 0.29, 0, 0.06, 0, 0.31), baja: -1.14 },
  pasar: { en: "mesa", ver: caja(-0.44, 0.51, 0, 0.12, -0.27, 0.15), baja: -1.06 },
  gabinete: { en: "gabinete", ver: caja(0, 0.4, 0.02, 0.2, 0, 0.4), baja: -1.14 },
  base: { en: "gabinete", ver: caja(0, 0.41, 0, 0.21, 0.12, 0.41), baja: -0.66 },
  lado: { en: "mesa", ver: caja(-0.18, 0.51, 0, 0.16, -0.27, 0.15), baja: -1.06 },
  corriente: { en: "placa", ver: caja(0.0, 0.262, 0, 0.03, -0.02, 0.215), baja: -1.18 },
  tarjeta: { en: "placa", ver: caja(0.02, 0.18, 0, 0.02, 0.14, 0.246), baja: -1.46 },
  atras: { en: "gabinete", ver: caja(0, 0.01, 0.01, 0.2, 0.03, 0.27), baja: -0.12, giro: DE_ATRAS },
  boton: { en: "gabinete", ver: caja(0.2, 0.4, 0.03, 0.21, -0.01, 0.16), baja: -0.62, giro: DE_FRENTE },
  prendida: { en: "mesa", ver: caja(-0.29, 0.88, 0.0, 0.54, -0.4, 0.06), baja: -0.3, giro: DE_FRENTE },
};
/** En pantallas altas no cabe toda la mesa: se mira solo lo que importa. */
export const ANGOSTOS: Partial<Record<Vista, Encuadre>> = {
  inicio: { en: "mesa", ver: caja(0.09, 0.51, 0, 0.2, -0.27, 0.16), baja: -0.95 },
  // desde la derecha: así el monitor y el gabinete quedan más juntos y caben los dos
  prendida: { en: "mesa", ver: caja(-0.24, 0.7, 0.02, 0.52, -0.36, -0.02), baja: -0.24, gira: 0.4, giro: -0.02 },
  // de más arriba, para que la tapa de la fuente no esconda el borde de la placa
  corriente: { en: "placa", ver: caja(0.0, 0.262, 0, 0.03, -0.02, 0.215), baja: -1.42 },
  fondo: { en: "gabinete", ver: caja(0.0, 0.29, 0, 0.06, 0, 0.31), baja: -1.34 },
};

export interface Punto {
  readonly en: Exclude<Marco, "mesa">;
  readonly p: P;
}
const Z = 0.01835,
  CX = 0.107,
  CZ = 0.082,
  pl = (x: number, y: number, z: number): Punto => ({ en: "placa", p: [x, y, z] }),
  gb = (x: number, y: number, z: number): Punto => ({ en: "gabinete", p: [x, y, z] });
export const PUNTOS: Record<string, Punto> = {
  metal: gb(0.003, 0.195, 0.2),
  "zoc-ai": pl(CX - Z, 0.0045, CZ - Z),
  "zoc-ad": pl(CX + Z, 0.0045, CZ - Z),
  "zoc-bi": pl(CX - Z, 0.0045, CZ + Z),
  "zoc-bd": pl(CX + Z, 0.0045, CZ + Z),
  // escalonados a lo largo: las ranuras están tan juntas que sus botones se taparían
  "ram-1": pl(0.16, 0.0085, 0.026),
  "ram-2": pl(0.1696, 0.0085, 0.062),
  "ram-3": pl(0.1792, 0.0085, 0.098),
  "ram-4": pl(0.1888, 0.0085, 0.134),
  m2: pl(0.136, 0.004, 0.146),
  x16: pl(0.078, 0.011, 0.17),
  x1: pl(0.0645, 0.011, 0.1903),
  x16b: pl(0.097, 0.011, 0.231),
  sata: pl(0.24, 0.008, 0.2005),
  usb3: pl(0.236, 0.009, 0.155),
  atx: pl(0.235, 0.012, 0.116),
  eps: pl(0.052, 0.012, 0.007),
  separador: gb(0.173, 0.0225, 0.037),
  goma: gb(0.2615, 0.021, 0.161),
  tabique: gb(0.075, 0.2, 0.3006),
  rejilla: gb(0.087, 0.099, 0.3985),
  adentro: gb(0.215, 0.1, 0.205),
  frente: gb(0.386, 0.2, 0.18),
  video: { en: "gpu", p: [-0.0025, 0.0984, 0.0054] },
  "video-placa": pl(-0.0022, 0.015, 0.0513),
  audio: pl(-0.0022, 0.0179, 0.1139),
  boton: gb(0.366, 0.176, -0.0035),
};
/** Al llegarle el turno, la pieza se acerca a donde va: así entra con ella en el mismo encuadre. x, z, giro. */
export const PUESTOS: Partial<Record<Categoria, readonly (readonly [number, number, number])[]>> = {
  cpu: [[-0.315, 0.142, -0.22]],
  ram: [
    [-0.235, 0.128, 0],
    [-0.235, 0.168, 0],
  ],
  disco: [[-0.345, 0.142, 0]],
  frio: [[-0.045, 0.0, -0.75]],
  fuente: [[-0.07, -0.02, 0]],
  gpu: [[-0.155, 0.06, 0]],
};
