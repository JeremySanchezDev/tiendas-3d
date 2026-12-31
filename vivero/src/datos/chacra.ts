/** Las tres tierras donde se puede sembrar y lo que se cuenta en cada una.
 * Fuentes. Camote: agraria.pe. Maíz morado y amancaes: El Peruano. Adobitos: Huaca Pucllana (Dialnet 6085978). Olluco: INIA. Mate burilado: Ministerio de Cultura.
 * Retablo: Andina y catálogo del Instituto Riva-Agüero. Yuca: agraria.pe y Andina. Piña: Idexcam con datos de Midagri. Cerámica awajún: UNESCO, 2021.
 * Hoyas de Chilca: Knapp, American Antiquity, 1982. Puquios: Schreiber y Lancho, PUCP, 2006. Andenes: El Peruano y revista Ferti, 2009. Terra preta: Pesquisa FAPESP.
 * Canal de Cumbemayo: Andina, Deza y Castañeda. */
import type { Cultivo } from "../huerto/parcela";
import type { IdTierra } from "./productos";

export type { IdTierra } from "./productos";
export type IdPieza = "amancaes" | "adobitos" | "mate" | "retablo" | "awajun" | "yucas" | "puquio" | "canal" | "andenes" | "terrapreta";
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
    dice: "Una chacra hundida en la arena, más cerca del agua que corre bajo tierra. Baja a sembrar.",
  },
  {
    id: "sierra",
    nombre: "Sierra",
    lugar: "Andahuaylas, Apurímac",
    cultivos: ["papa", "quinua", "olluco"],
    dice: "Andenes a más de 3,000 metros. Sube por las gradas del medio: hay tierra en los tres.",
  },
  {
    id: "selva",
    nombre: "Selva",
    lugar: "Chanchamayo, Junín",
    cultivos: ["yuca", "pina"],
    dice: "Camellones de tierra negra con agua entre uno y otro. Buenos para la yuca y la piña.",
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
  puquio: {
    tierra: "costa",
    corto: "el puquio",
    titulo: "Sembrar donde no llueve",
    lugar: "Nasca, Ica, y Chilca, Lima",
    parrafos: [
      "Los nasca llevaron agua del subsuelo por galerías. A los ojos de Cantalloc se baja en espiral, y varios puquios todavía riegan.",
      "En Chilca hay chacras hundidas: se cree que las cavaban para acercarse a la humedad, aunque algunos ven en ellas defensas contra las crecidas.",
    ],
  },
  canal: {
    tierra: "sierra",
    corto: "el canal de Cumbemayo",
    titulo: "Un canal como el de Cumbemayo",
    lugar: "Cajamarca",
    parrafos: [
      "A unos 3,500 metros de altura, cerca de la ciudad de Cajamarca, hay un canal tallado en la roca hace cerca de tres mil años. Este es un homenaje en pequeño.",
      "El original gira en ángulos rectos y baja apenas milímetro y medio por cada metro. Todavía no se sabe con certeza para qué servían esos quiebres.",
    ],
  },
  andenes: {
    tierra: "sierra",
    corto: "los andenes",
    titulo: "Andenes: escalones para sembrar",
    lugar: "Los Andes",
    parrafos: [
      "Cada muro sostiene tierra pareja en plena ladera. Detrás va piedra menuda, que deja salir el agua de más.",
      "De día la piedra guarda calor y ayuda a cuidar las plantas de la helada. Muchos andenes antiguos se siguen cultivando.",
    ],
  },
  terrapreta: {
    tierra: "selva",
    corto: "la tierra negra",
    titulo: "Terra preta, la tierra negra",
    lugar: "Cuenca del Amazonas",
    parrafos: [
      "Pueblos antiguos de la Amazonía dejaron en el suelo carbón, restos de comida y vasijas rotas. Siglos después esa tierra sigue siendo oscura y fértil.",
      "Aquí forma camellones: lomos altos que mantienen las raíces fuera del agua. Los tocones recuerdan la roza y quema.",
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
