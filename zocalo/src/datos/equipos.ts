import plano from "./plano.json";
import { type Producto, producto } from "./productos";
export type IdEquipo = "estudio" | "juego" | "viaje";
/** Computadora ya armada, en la isla. */
export interface Equipo {
  id: IdEquipo;
  nombre: string;
  dz: number;
  piezas: string[];
}
export const EQUIPOS = plano.equipos as Equipo[];
export const equipoDe = (id: IdEquipo): Equipo => EQUIPOS.find((e) => e.id === id)!;
export const piezasDe = (id: IdEquipo): Producto[] => equipoDe(id).piezas.map(producto);
export const INTRO: Record<IdEquipo, string> = {
  estudio:
    "Clases, documentos, muchas pestañas y algún juego sencillo. Fresca, silenciosa y con espacio para sumarle una tarjeta después.",
  juego: "La más potente que armamos aquí: juegos en 4K, video y 3D. Todo dentro de un gabinete con aire de sobra.",
  viaje: "Trece litros y una tarjeta que no pide cables. Cabe en una mochila y juega en 1080p sin quejarse.",
};
