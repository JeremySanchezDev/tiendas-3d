import estantes from "./estantes.json";
import plano from "./plano.json";

/** Aparte de plano.ts, que trae la librería 3D: esto lo usa la interfaz antes de que la escena exista. */
const C = plano.caja;
/** Ancho, alto y fondo de la caja de cada producto. */
export const cajas = estantes.cajas as unknown as Record<string, [number, number, number]>;
/** El tablero libre del mostrador: entre el lector de tarjetas y la pantalla. */
export const TABLERO = {
  x0: C.x - 0.44,
  x1: C.x + 0.23,
  y: C.alto,
  cliente: C.z - 0.19,
  pasado: C.z + 0.15,
  /** aire entre una caja y la siguiente */ entre: 0.03,
} as const;
/** Lo que entra de lado a lado. */
export const ANCHO = TABLERO.x1 - TABLERO.x0;
