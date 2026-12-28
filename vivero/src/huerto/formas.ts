import type { Cultivo } from "./parcela";

/** Qué tan grande crece cada mata, desde qué momento se considera fruto y qué se le recoge. cara: giro con el que muestra su lado ancho. */
export interface Forma {
  escala: number;
  corte: number;
  copa: number;
  fruto: string;
  variantes: number;
  cuantos: number;
  talla: number;
  cara?: number;
  /** lo que se come está bajo tierra: se saca la mata entera */ raiz?: boolean;
}
export const FORMA: Record<Cultivo, Forma> = {
  papa: { escala: 0.74, corte: 2, copa: 0.2, fruto: "papa_cosecha", variantes: 5, cuantos: 7, talla: 1.12, raiz: true },
  maiz: { escala: 0.6, corte: 0.73, copa: 0.16, fruto: "mazorca", variantes: 2, cuantos: 4, talla: 1, cara: 1.107 },
  quinua: { escala: 0.66, corte: 0.595, copa: 0.09, fruto: "panoja", variantes: 3, cuantos: 4, talla: 0.62 },
  aji: { escala: 0.92, corte: 0.695, copa: 0.2, fruto: "aji_cosecha", variantes: 3, cuantos: 7, talla: 1, cara: 1.571 },
  camote: { escala: 0.9, corte: 2, copa: 0.3, fruto: "camote_cosecha", variantes: 3, cuantos: 6, talla: 1, raiz: true },
  olluco: { escala: 1, corte: 2, copa: 0.16, fruto: "olluco_cosecha", variantes: 3, cuantos: 8, talla: 1, raiz: true },
  yuca: { escala: 0.9, corte: 2, copa: 0.26, fruto: "yuca_cosecha", variantes: 2, cuantos: 4, talla: 1, raiz: true },
  pina: { escala: 1, corte: 0.95, copa: 0.3, fruto: "pina_cosecha", variantes: 2, cuantos: 1, talla: 1 },
};
/** Semillas, o el pedazo de planta con que se siembra: cuántas caen, de qué tamaño y color. */
export const SEMILLA: Record<Cultivo, { n: number; r: number; color: number }> = {
  papa: { n: 2, r: 0.015, color: 0xd9a08f },
  maiz: { n: 5, r: 0.0058, color: 0x3a1a3c },
  quinua: { n: 22, r: 0.0024, color: 0xf0dcae },
  aji: { n: 7, r: 0.0036, color: 0xf2dfa8 },
  camote: { n: 2, r: 0.013, color: 0x7f9a4a },
  olluco: { n: 3, r: 0.012, color: 0xe5b23c },
  yuca: { n: 2, r: 0.016, color: 0x9a7a58 },
  pina: { n: 1, r: 0.024, color: 0x6f8a3c },
};
export const contar = (): Record<Cultivo, number> => ({
  papa: 0,
  maiz: 0,
  quinua: 0,
  aji: 0,
  camote: 0,
  olluco: 0,
  yuca: 0,
  pina: 0,
});
