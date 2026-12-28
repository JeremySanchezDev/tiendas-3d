import { SOLES } from "./precios";
import { medidas } from "./plano";
export type Luz = "sol" | "media" | "sombra";
export type Zona =
  "interior" | "sombra" | "sol" | "suculentas" | "cactus" | "aromaticas" | "taller" | "huerto" | "chacra";
export type Mascotas = "segura" | "toxica" | "leve" | "espinas" | "sin-datos";
export interface Producto {
  id: string;
  nombre: string;
  cientifico?: string;
  precio: number;
  zona: Zona;
  /** null en macetas, tierra, herramientas y cosecha */ luz: Luz | null;
  luzTexto?: string;
  /** cada cuántos días se riega, más o menos */ riego?: number;
  riegoTexto?: string;
  mascotas?: Mascotas;
  mascotasTexto?: string;
  /** 1: aguanta olvidos; 3: pide atención */ atencion?: 1 | 2 | 3;
  intro: string;
  consejo: string;
  busca?: string;
  /** cómo se llama en quechua */ quechua?: string;
}
export const ZONAS: Record<Zona, string> = {
  interior: "Plantas de interior",
  sombra: "Media sombra",
  sol: "Sol y balcón",
  suculentas: "Suculentas",
  cactus: "Cactus y costa",
  aromaticas: "Aromáticas",
  taller: "Macetas y tierra",
  huerto: "Cosecha andina",
  chacra: "Cosecha de la chacra",
};
export const LUCES: Record<Luz, { nombre: string; corto: string }> = {
  sol: { nombre: "Sol directo", corto: "Sol" },
  media: { nombre: "Mucha luz, sin sol directo", corto: "Luz media" },
  sombra: { nombre: "Aguanta poca luz", corto: "Poca luz" },
};
export const MASCOTAS: Record<Mascotas, string> = {
  segura: "Segura para perros y gatos",
  toxica: "Tóxica si la muerden",
  leve: "Mucha cantidad les cae mal",
  espinas: "Tiene espinas",
  "sin-datos": "Sin datos suficientes",
};

const FICHAS: Omit<Producto, "precio">[] = [
  {
    id: "monstera",
    nombre: "Monstera",
    cientifico: "Monstera deliciosa",
    zona: "interior",
    luz: "media",
    riego: 7,
    riegoTexto: "Una vez por semana, cuando la tierra de arriba esté seca",
    mascotas: "toxica",
    atencion: 2,
    intro: "Cada hoja nueva sale más calada que la anterior. Crece rápido si tiene espacio y un tutor donde trepar.",
    consejo: "Limpia las hojas con un paño húmedo una vez al mes para que aprovechen la luz.",
    busca: "costilla de adán",
  },
  {
    id: "calathea",
    nombre: "Calatea orbifolia",
    cientifico: "Goeppertia orbifolia",
    zona: "interior",
    luz: "sombra",
    luzTexto: "Luz suave, lejos del sol",
    riego: 4,
    riegoTexto: "Dos veces por semana, sin dejar que se seque",
    mascotas: "segura",
    atencion: 3,
    intro: "Hojas grandes y redondas con rayas plateadas. Le sienta bien un baño o una cocina con humedad.",
    consejo: "Riégala con agua reposada o de lluvia: el cloro le quema los bordes.",
    busca: "calathea",
  },
  {
    id: "cuna",
    nombre: "Cuna de Moisés",
    cientifico: "Spathiphyllum wallisii",
    zona: "interior",
    luz: "sombra",
    riego: 5,
    riegoTexto: "Cada cinco días",
    mascotas: "toxica",
    atencion: 1,
    intro:
      "Flores blancas sobre hojas oscuras. Se deja caer cuando tiene sed y se levanta a las pocas horas de regarla.",
    consejo: "Si las puntas se ponen marrones, aléjala de la ventana o sube la humedad.",
    busca: "espatifilo lirio de la paz",
  },
  {
    id: "helecho",
    nombre: "Helecho de Boston",
    cientifico: "Nephrolepis exaltata",
    zona: "interior",
    luz: "media",
    riego: 3,
    riegoTexto: "Cada tres días; la tierra siempre algo húmeda",
    mascotas: "segura",
    atencion: 3,
    intro: "Una melena verde para colgar o poner en alto. Agradece los baños con ventana.",
    consejo: "Rocíalo en verano: las puntas secas avisan de que el ambiente está muy seco.",
    busca: "helecho espada",
  },
  {
    id: "zamio",
    nombre: "Zamioculca",
    cientifico: "Zamioculcas zamiifolia",
    zona: "interior",
    luz: "sombra",
    riego: 18,
    riegoTexto: "Cada dos o tres semanas",
    mascotas: "toxica",
    atencion: 1,
    intro: "Guarda agua en sus raíces gruesas, así que perdona los olvidos y los rincones con poca luz.",
    consejo: "Si dudas, no la riegues: el exceso de agua es lo que más la daña.",
    busca: "zz planta zamia",
  },
  {
    id: "sansevieria",
    nombre: "Lengua de suegra",
    cientifico: "Dracaena trifasciata",
    zona: "interior",
    luz: "sombra",
    luzTexto: "Desde poca luz hasta sol",
    riego: 18,
    riegoTexto: "Cada dos o tres semanas",
    mascotas: "toxica",
    atencion: 1,
    intro: "Hojas rectas con borde amarillo. Aguanta casi todo: poca luz, aire seco y viajes largos.",
    consejo: "Moja la tierra, no el centro de las hojas, para que no se pudran.",
    busca: "sansevieria espada de san jorge",
  },
  {
    id: "potus",
    nombre: "Potus",
    cientifico: "Epipremnum aureum",
    zona: "sombra",
    luz: "sombra",
    riego: 7,
    riegoTexto: "Una vez por semana",
    mascotas: "toxica",
    atencion: 1,
    intro: "Cuelga, trepa y crece en casi cualquier sitio. Buena primera planta.",
    consejo: "Corta un tallo con un nudo y ponlo en agua: en unas semanas tendrás otra.",
    busca: "pothos",
  },
  {
    id: "hortensia",
    nombre: "Hortensia",
    cientifico: "Hydrangea macrophylla",
    zona: "sombra",
    luz: "media",
    luzTexto: "Sol suave de la mañana y sombra por la tarde",
    riego: 3,
    riegoTexto: "Cada dos o tres días; se marchita enseguida si pasa sed",
    mascotas: "toxica",
    atencion: 2,
    intro:
      "Florecitas azules en tierra ácida y rosadas en tierra alcalina. En Cajamarca, camino a Otuzco, hay un jardín dedicado a ellas.",
    consejo: "Dale una ventana fresca, sin sol fuerte: es la primera en avisar cuando tiene sed.",
    busca: "hydrangea cajamarca flor azul rosada",
  },
  {
    id: "orquidea",
    nombre: "Orquídea mariposa",
    cientifico: "Phalaenopsis",
    zona: "sombra",
    luz: "media",
    riego: 8,
    riegoTexto: "Cada semana, sumergiendo la maceta diez minutos",
    mascotas: "segura",
    atencion: 3,
    intro: "Cada vara dura florecida dos o tres meses y puede volver a brotar.",
    consejo: "Deja escurrir bien: las raíces no deben quedarse en agua.",
    busca: "orquidea",
  },
  {
    id: "fitonia",
    nombre: "Fitonia",
    cientifico: "Fittonia albivenis",
    zona: "sombra",
    luz: "sombra",
    luzTexto: "Luz suave, nunca sol directo",
    riego: 3,
    riegoTexto: "Cada dos o tres días; se desmaya si se seca y revive al regarla",
    mascotas: "segura",
    atencion: 2,
    intro: "Viene del suelo de la selva peruana. Los shipibo-konibo ven en sus nervaduras los trazos del kené.",
    consejo: "Le encanta la humedad: ponla junto a otras plantas o dentro de un terrario.",
    busca: "fittonia selva kene shipibo planta mosaico nervio amazonia",
  },
  {
    id: "geranio",
    nombre: "Geranio",
    cientifico: "Pelargonium × hortorum",
    zona: "sol",
    luz: "sol",
    riego: 4,
    riegoTexto: "Cada cuatro días",
    mascotas: "toxica",
    atencion: 1,
    intro: "Flor casi todo el año en balcones y ventanas con sol.",
    consejo: "Quita las flores secas y saldrán más.",
  },
  {
    id: "lavanda",
    nombre: "Lavanda",
    cientifico: "Lavandula angustifolia",
    zona: "sol",
    luz: "sol",
    riego: 7,
    riegoTexto: "Una vez por semana",
    mascotas: "toxica",
    atencion: 2,
    intro: "Aroma limpio y flores que atraen abejas. Quiere sol y tierra que no guarde agua.",
    consejo: "Pódala después de la floración, sin llegar a la madera vieja.",
  },
  {
    id: "cantuta",
    nombre: "Cantuta",
    cientifico: "Cantua buxifolia",
    zona: "sol",
    luz: "sol",
    luzTexto: "Sol suave, mejor por la mañana",
    riego: 4,
    riegoTexto: "Cada cuatro o cinco días",
    mascotas: "sin-datos",
    atencion: 2,
    intro: "Conocida como la flor nacional del Perú: campanas rojas y amarillas que visitan los picaflores.",
    consejo: "En la costa dale sombra por la tarde; viene de los valles andinos y prefiere el fresco.",
    busca: "kantuta flor nacional",
  },
  {
    id: "buganvilla",
    nombre: "Buganvilla",
    cientifico: "Bougainvillea",
    zona: "sol",
    luz: "sol",
    riego: 6,
    riegoTexto: "Cada seis días",
    mascotas: "espinas",
    mascotasTexto: "Tiene espinas y su savia irrita",
    atencion: 1,
    intro: "Lo que parece flor son hojas de color que duran semanas. Cubre muros y rejas.",
    consejo: "Riégala menos cuando quieras que florezca.",
    busca: "papelillo",
  },
  {
    id: "echeveria",
    nombre: "Echeveria",
    cientifico: "Echeveria elegans",
    zona: "suculentas",
    luz: "sol",
    riego: 14,
    riegoTexto: "Cada dos semanas",
    mascotas: "segura",
    atencion: 1,
    intro: "Roseta compacta que cabe en cualquier repisa con sol.",
    consejo: "Gira la maceta cada semana para que no se incline hacia la luz.",
    busca: "suculenta rosa de alabastro",
  },
  {
    id: "sabila",
    nombre: "Sábila",
    cientifico: "Aloe vera",
    zona: "suculentas",
    luz: "sol",
    riego: 14,
    riegoTexto: "Cada dos semanas",
    mascotas: "toxica",
    atencion: 1,
    intro: "La planta de la casa de la abuela: ocupa poco, vive años y casi no pide cuidados.",
    consejo: "Maceta con hueco y tierra arenosa: no soporta el agua estancada.",
    busca: "aloe",
  },
  {
    id: "barril",
    nombre: "Barril de oro",
    cientifico: "Kroenleinia grusonii",
    zona: "cactus",
    luz: "sol",
    riego: 20,
    riegoTexto: "Cada tres semanas",
    mascotas: "espinas",
    atencion: 1,
    intro: "Esfera de espinas doradas que crece despacio durante décadas.",
    consejo: "En invierno basta con regarlo una vez al mes.",
    busca: "asiento de suegra cactus",
  },
  {
    id: "cereus",
    nombre: "Cactus columna",
    cientifico: "Cereus repandus",
    zona: "cactus",
    luz: "sol",
    riego: 20,
    riegoTexto: "Cada tres semanas",
    mascotas: "espinas",
    atencion: 1,
    intro: "Crece recto y da altura sin ocupar suelo. De adulto florece de noche.",
    consejo: "Para moverlo, envuélvelo en papel periódico doblado.",
    busca: "cereus cactus peruano",
  },
  {
    id: "algodon",
    nombre: "Algodón nativo",
    cientifico: "Gossypium barbadense",
    zona: "cactus",
    luz: "sol",
    riego: 5,
    riegoTexto: "Cada cinco días; menos cuando abren los capullos",
    mascotas: "sin-datos",
    atencion: 2,
    intro:
      "En la costa norte crece algodón que ya nace pardo, crema o canela. Las artesanas de Lambayeque lo hilan sin teñirlo.",
    consejo: "Dale todo el sol que puedas y cosecha el capullo cuando se abra solo.",
    busca: "algodon de color costa lambayeque morrope pardo capullo",
  },
  {
    id: "romero",
    nombre: "Romero",
    cientifico: "Salvia rosmarinus",
    zona: "aromaticas",
    luz: "sol",
    riego: 7,
    riegoTexto: "Una vez por semana",
    mascotas: "segura",
    atencion: 1,
    intro: "Aromático, de cocina y de sol. Vive años en la misma maceta.",
    consejo: "Corta las puntas cuando cocines: así se ramifica.",
  },
  {
    id: "albahaca",
    nombre: "Albahaca",
    cientifico: "Ocimum basilicum",
    zona: "aromaticas",
    luz: "sol",
    riego: 2,
    riegoTexto: "Cada dos días",
    mascotas: "segura",
    atencion: 3,
    intro: "Para la cocina, siempre a mano. Crece deprisa si la cortas seguido.",
    consejo: "Quita las flores en cuanto salgan para que siga dando hojas.",
  },
  {
    id: "hierbabuena",
    nombre: "Hierbabuena",
    cientifico: "Mentha spicata",
    zona: "aromaticas",
    luz: "media",
    riego: 3,
    riegoTexto: "Cada tres días; le gusta la humedad",
    mascotas: "leve",
    atencion: 2,
    intro: "Para infusiones, postres y sopas. Se extiende rápido.",
    consejo: "Ponla sola en su maceta: invade a las demás.",
    busca: "menta yerbabuena",
  },
  {
    id: "maceta_barro",
    nombre: "Maceta de barro",
    zona: "taller",
    luz: null,
    intro: "18 cm de boca y hueco de drenaje. El barro deja respirar las raíces.",
    consejo: "Remójala una hora antes de plantar para que no le robe agua a la tierra.",
    busca: "terracota arcilla",
  },
  {
    id: "sustrato",
    nombre: "Sustrato universal, 20 L",
    zona: "taller",
    luz: null,
    intro: "Tierra preparada con compost, fibra de coco y perlita. Alcanza para unas seis macetas de 18 cm.",
    consejo: "Para cactus y suculentas mézclalo a medias con arena gruesa.",
    busca: "tierra abono",
  },
  {
    id: "regadera",
    nombre: "Regadera de metal, 2 L",
    zona: "taller",
    luz: null,
    intro: "Pico largo para mojar la tierra sin tocar las hojas.",
    consejo: "Llénala la noche anterior: el agua reposada pierde cloro.",
  },
  {
    id: "canasta_papa",
    nombre: "Papa nativa, 2 kg",
    quechua: "Papa",
    zona: "huerto",
    luz: null,
    intro: "Moradas, rosadas y amarillas en la misma canasta. En los Andes se cultivan más de 3,000 variedades.",
    consejo: "Sancóchalas con cáscara: así guardan el color y el sabor.",
    busca: "papas tuberculo huayro canasta andenes",
  },
  {
    id: "canasta_maiz",
    nombre: "Maíz morado, 1 kg",
    quechua: "Kulli sara",
    zona: "huerto",
    luz: null,
    intro: "Mazorcas enteras y secas, de color parejo hasta la coronta.",
    consejo: "Para la chicha morada hiérvelo con cáscara de piña, canela y clavo.",
    busca: "choclo chicha mazorca canasta andenes sara",
  },
  {
    id: "canasta_quinua",
    nombre: "Quinua, 500 g",
    quechua: "Kinwa",
    zona: "huerto",
    luz: null,
    intro: "Grano que se cultiva en el altiplano desde hace unos cinco mil años.",
    consejo: "Enjuágala hasta que el agua deje de hacer espuma y no amargará.",
    busca: "quinoa grano panoja canasta andenes kinwa",
  },
  {
    id: "canasta_aji",
    nombre: "Ají amarillo, 500 g",
    quechua: "Q\u2019illu uchu",
    zona: "huerto",
    luz: null,
    intro: "La base del ají de gallina, la causa y la papa a la huancaína.",
    consejo: "Quítale las venas y las pepas si lo quieres menos picante.",
    busca: "chile escabeche canasta andenes uchu picante",
  },
  {
    id: "canasta_aguaymanto",
    nombre: "Aguaymanto, 500 g",
    cientifico: "Physalis peruviana",
    zona: "huerto",
    luz: null,
    intro:
      "Ácido y dulce a la vez, envuelto en su propio farolito de papel. Cajamarca es una de las regiones que más lo cultivan.",
    consejo: "Guárdalo con su cáscara: aguanta varias semanas en un lugar fresco.",
    busca: "physalis fruta cajamarca celendin capuli canasta uchuva",
  },
  {
    id: "canasta_camote",
    nombre: "Camote, 2 kg",
    quechua: "Apichu",
    zona: "chacra",
    luz: null,
    intro: "Dulce y de pulpa anaranjada. Compañero del cebiche y del pan con chicharrón.",
    consejo: "Al horno y con cáscara queda más dulce que sancochado.",
    busca: "batata raiz canete lima costa canasta apichu",
  },
  {
    id: "canasta_olluco",
    nombre: "Olluco, 1 kg",
    quechua: "Ulluku",
    zona: "chacra",
    luz: null,
    intro: "Amarillo, rosado y con pintas. Se cultiva entre los 3,000 y los 3,900 metros de altura.",
    consejo: "Córtalo en tiras finas, sin pelar, y tendrás un olluquito con carne.",
    busca: "papalisa tuberculo apurimac sierra canasta ulluku charqui",
  },
  {
    id: "canasta_yuca",
    nombre: "Yuca, 2 kg",
    zona: "chacra",
    luz: null,
    intro: "Raíz blanca y harinosa, de las que se cosechan todo el año en la selva.",
    consejo: "Cómela siempre bien cocida, nunca cruda. Sancochada y luego frita queda crocante.",
    busca: "mandioca casava raiz loreto amazonas selva canasta",
  },
  {
    id: "canasta_pina",
    nombre: "Piñas, 2 unidades",
    zona: "chacra",
    luz: null,
    intro: "De pulpa amarilla y dulce, como las de la selva central de Junín.",
    consejo: "Guarda la cáscara: hervida con maíz morado le da el gusto a la chicha.",
    busca: "anana fruta chanchamayo satipo junin selva canasta golden",
  },
];
export const PRODUCTOS: Producto[] = FICHAS.map((p) => ({ ...p, precio: SOLES[p.id]! }));
const POR_ID = new Map(PRODUCTOS.map((p) => [p.id, p]));
export const producto = (id: string): Producto => {
  const p = POR_ID.get(id);
  if (!p) throw new Error(`No existe el producto ${id}`);
  return p;
};
export const existe = (id: string): boolean => POR_ID.has(id);
export const altoCm = (id: string): number => Math.round(medidas.plantas[id]!.alto * 100);
/** Texto sin tildes ni mayúsculas, para buscar. */
export const llano = (t: string): string =>
  t
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
const INDICE = new Map(PRODUCTOS.map((p) => [p.id, llano([p.nombre, p.cientifico, p.busca, ZONAS[p.zona]].join(" "))]));

export type Orden = "tienda" | "barato" | "caro" | "facil";
export interface Filtro {
  texto: string;
  luz: Luz | null;
  mascotas: boolean;
  zona: Zona | null;
  orden: Orden;
}
export const SIN_FILTRO: Filtro = { texto: "", luz: null, mascotas: false, zona: null, orden: "tienda" };
export function filtrar(f: Filtro): Producto[] {
  const T = llano(f.texto).split(/\s+/).filter(Boolean),
    L = PRODUCTOS.filter(
      (p) =>
        T.every((t) => INDICE.get(p.id)!.includes(t)) &&
        (!f.luz || p.luz === f.luz) &&
        (!f.mascotas || p.mascotas === "segura" || p.luz === null) &&
        (!f.zona || p.zona === f.zona),
    );
  if (f.orden === "barato") return L.sort((a, b) => a.precio - b.precio);
  if (f.orden === "caro") return L.sort((a, b) => b.precio - a.precio);
  if (f.orden === "facil")
    return L.sort((a, b) => (a.atencion ?? 9) - (b.atencion ?? 9) || (b.riego ?? 0) - (a.riego ?? 0));
  return L;
}

/** «Ayúdame a elegir»: tres respuestas y las tres plantas que mejor encajan, con el porqué. */
export interface Respuestas {
  luz: Luz;
  mascotas: boolean;
  memoria: "siempre" | "semana" | "nunca";
}
export interface Sugerencia {
  p: Producto;
  puntos: number;
  porque: string;
}
export function sugerir(r: Respuestas, cuantas = 3): Sugerencia[] {
  const L: Sugerencia[] = [];
  for (const p of PRODUCTOS) {
    if (!p.luz) continue;
    if (r.mascotas && p.mascotas !== "segura") continue;
    let n = 0;
    const porque: string[] = [];
    if (p.luz === r.luz) {
      n += 5;
      porque.push(
        r.luz === "sol"
          ? "quiere sol directo"
          : r.luz === "media"
            ? "le basta una ventana sin sol directo"
            : "aguanta poca luz",
      );
    } else if (r.luz === "media" && p.luz === "sombra") {
      n += 3.5;
      porque.push("crece bien con buena luz, aunque no la exige");
    } else if (r.luz === "sol" && p.id === "sansevieria") {
      n += 3;
      porque.push("se adapta al sol");
    } else continue;
    const d = p.riego!,
      m = r.memoria;
    n += m === "nunca" ? Math.min(4, d / 4.5) : m === "semana" ? (d >= 5 ? 3 : 0.5) : d <= 5 ? 3 : 2;
    if (m === "nunca" && d < 7) continue;
    porque.push(
      d >= 14
        ? "se riega cada dos o tres semanas"
        : d >= 6
          ? "se riega una vez por semana"
          : `se riega cada ${["", "", "dos", "tres", "cuatro", "cinco"][d]} días`,
    );
    if (r.mascotas) porque.push("es segura para perros y gatos");
    n += (4 - p.atencion!) * 0.4;
    const t = porque.join(", ").replace(/, ([^,]*)$/, " y $1");
    L.push({ p, puntos: n, porque: t[0]!.toUpperCase() + t.slice(1) + "." });
  }
  return L.sort((a, b) => b.puntos - a.puntos).slice(0, cuantas);
}
