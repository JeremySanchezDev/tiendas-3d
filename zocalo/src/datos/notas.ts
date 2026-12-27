/** Lo que se cuenta junto a dos paredes de la tienda. Fuentes del canal: agencia Andina; Deza y Castañeda. */
export type IdNota = "mural" | "guia";
export interface Nota {
  titulo: string;
  parrafos: string[];
  /** por dónde seguir */ accion: "armar" | "elegir";
}
export const NOTAS: Record<IdNota, Nota> = {
  mural: {
    titulo: "Un canal que se vuelve circuito",
    accion: "armar",
    parrafos: [
      "Cerca de la ciudad de Cajamarca, a unos 3,500 metros de altura, el canal de Cumbemayo lleva cerca de tres mil años tallado en la roca. Gira en ángulos rectos, como las pistas de una placa madre.",
      "Por eso en este mural el agua termina convertida en señal, justo sobre la mesa donde se arma.",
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
