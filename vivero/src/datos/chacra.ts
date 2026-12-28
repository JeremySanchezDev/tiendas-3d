/** Las tres tierras donde se puede sembrar y lo que se cuenta en cada una.
 * Fuentes. Camote: agraria.pe. Maíz morado y amancaes: El Peruano. Adobitos: Huaca Pucllana (Dialnet 6085978). Olluco: INIA. Mate burilado: Ministerio de Cultura.
 * Retablo: Andina y catálogo del Instituto Riva-Agüero. Yuca: agraria.pe y Andina. Piña: Idexcam con datos de Midagri. Cerámica awajún: UNESCO, 2021. */
import type { Cultivo } from "../huerto/parcela";

export type IdTierra = "costa" | "sierra" | "selva";
export type IdPieza = "amancaes" | "adobitos" | "mate" | "retablo" | "awajun" | "yucas";
export interface Tierra {
  id: IdTierra;
  nombre: string;
  lugar: string;
  /** qué se siembra ahí */ cultivos: readonly Cultivo[];
  /** al llegar */ dice: string;
}
export const TIERRAS: readonly Tierra[] = [
  {
    id: "costa",
    nombre: "Costa",
    lugar: "Cañete, Lima",
    cultivos: ["camote", "maiz", "aji"],
    dice: "Tierra de valle entre cerros secos. Casi no llueve: aquí se riega por surcos.",
  },
  {
    id: "sierra",
    nombre: "Sierra",
    lugar: "Andahuaylas, Apurímac",
    cultivos: ["papa", "quinua", "olluco"],
    dice: "Tierra fría y oscura, a más de 3,000 metros. Papa, quinua y olluco crecen bien acá.",
  },
  {
    id: "selva",
    nombre: "Selva",
    lugar: "Chanchamayo, Junín",
    cultivos: ["yuca", "pina"],
    dice: "Tierra roja y cálida, al pie de las lomas. Buena para la yuca y la piña.",
  },
];
export const tierra = (id: IdTierra): Tierra => TIERRAS.find((t) => t.id === id)!;
/** Dónde se siembra cada cosa. */
export const tierraDe = (c: Cultivo): IdTierra => TIERRAS.find((t) => t.cultivos.includes(c))!.id;

export interface Pieza {
  tierra: IdTierra;
  /** en el botón: «Conocer…» */ corto: string;
  titulo: string;
  lugar: string;
  parrafos: readonly string[];
}
export const PIEZAS: Record<IdPieza, Pieza> = {
  amancaes: {
    tierra: "costa",
    corto: "la flor de amancaes",
    titulo: "La flor de amancaes",
    lugar: "Lomas de Lima",
    parrafos: [
      "Solo crece en las lomas de la costa, cerca de Lima. Pasa casi todo el año bajo tierra y brota en junio, cuando llega la neblina.",
      "Es un símbolo de la ciudad: antes se la celebraba cada 24 de junio en la pampa de Amancaes, en el Rímac.",
    ],
  },
  adobitos: {
    tierra: "costa",
    corto: "los adobitos",
    titulo: "Adobitos puestos como libros",
    lugar: "Huaca Pucllana, Lima",
    parrafos: [
      "La cultura Lima levantó sus pirámides con millares de adobes pequeños, parados uno al lado del otro como libros en un estante.",
      "Se ven en la Huaca Pucllana, en Miraflores, hecha entre los años 450 y 700. Este murito es un homenaje.",
    ],
  },
  mate: {
    tierra: "sierra",
    corto: "el mate burilado",
    titulo: "Mate burilado",
    lugar: "Cochas, Junín",
    parrafos: [
      "Es una calabaza seca dibujada a mano con un buril. En Cochas Chico y Cochas Grande, cerca de Huancayo, familias enteras viven de ese oficio.",
      "Cuentan cosechas, fiestas y viajes alrededor de la calabaza. Es Patrimonio Cultural de la Nación.",
    ],
  },
  retablo: {
    tierra: "sierra",
    corto: "el retablo",
    titulo: "El retablo ayacuchano",
    lugar: "Ayacucho",
    parrafos: [
      "Viene del cajón de San Marcos, un altar que se llevaba al campo para pedir por el ganado: arriba los santos, abajo los animales.",
      "Con Joaquín López Antay empezó a contar también la vida diaria. Es Patrimonio Cultural de la Nación desde 2019.",
    ],
  },
  awajun: {
    tierra: "selva",
    corto: "la cerámica awajún",
    titulo: "Cerámica awajún",
    lugar: "Amazonas",
    parrafos: [
      "Las mujeres awajún la modelan, la queman y la pintan. Las mayores, las dukúg, enseñan a las demás; el rojo sale del achiote.",
      "La Unesco la reconoció en 2021 como patrimonio de la humanidad. Esta vasija es un homenaje, no una obra awajún.",
    ],
  },
  yucas: {
    tierra: "selva",
    corto: "la historia de la yuca",
    titulo: "La yuca es de por aquí",
    lugar: "Loreto y Amazonas",
    parrafos: [
      "El Perú es uno de los lugares donde nació la yuca. Se siembra con un pedazo de su propio tallo, no con semilla.",
      "Cerca de un tercio de la que se come en el país viene de Loreto. Amazonas también es tierra yuquera.",
    ],
  },
};
