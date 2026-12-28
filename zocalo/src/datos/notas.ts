/** Lo que se cuenta junto a dos paredes de la tienda. */
export type IdNota = "mural" | "guia";
export interface Nota {
  titulo: string;
  parrafos: string[];
  /** por dónde seguir */ accion: "armar" | "elegir";
}
export const NOTAS: Record<IdNota, Nota> = {
  mural: {
    titulo: "Ocho piezas, un solo equipo",
    accion: "armar",
    parrafos: [
      "Al abrir un programa, el almacenamiento lo entrega a la memoria, el procesador hace las cuentas y la tarjeta gráfica dibuja el resultado. Todo pasa por la placa madre.",
      "La fuente los alimenta, la refrigeración se lleva el calor y el gabinete los protege. Los números del mural siguen el orden de los estantes.",
    ],
  },
  guia: {
    titulo: "Cuatro cosas que deben coincidir",
    accion: "elegir",
    parrafos: [
      "El zócalo del procesador con el de la placa. El tipo de memoria, DDR4 o DDR5. El tamaño de la placa y el largo de la tarjeta con el gabinete. Y los vatios de la fuente.",
      "No hace falta memorizarlo: cada pieza que mires se compara con las que ya llevas.",
    ],
  },
};
