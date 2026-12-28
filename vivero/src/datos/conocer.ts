/** Lo que se aprende de cada planta: de dónde viene, qué tiene de curioso cada parte y qué le pasa cuando algo le falta o le sobra. Todo lleva su fuente. */
import { existe, producto, type Producto } from "./productos";

export type Mal = "sed" | "ahogo" | "sol" | "sombra";
export type Prueba = "noche" | "lluvia" | "acida" | "alcalina";
export interface Fuente {
  nombre: string;
  url: string;
}
/** Una parte de la planta. `id` es el punto que se señala en el modelo (arte/vivero/esqueleto.py); la primera, sin punto, es la planta entera. */
export interface Parte {
  id: string | null;
  titulo: string;
  texto: string;
  /** invita a hacerlo con la planta delante; sin 3D no se dice */ invita?: string;
  fuente: Fuente;
  /** algo que se puede hacer pasar en el modelo */ pruebas?: { que: Prueba; boton: string; luego: string }[];
  /** lleva a verlo pasar en la pestaña de cuidados */ pasa?: { mal: Mal; boton: string };
}
export type Region = "peru" | "america" | "africa" | "asia" | "europa" | "huerto";
export interface Saber {
  id: string;
  region: Region;
  /** en pocas palabras, para el cuaderno */ origen: string;
  partes: Parte[];
  /** para buscarla por el vivero */ pista: string;
}

export const REGIONES: { id: Region; nombre: string }[] = [
  { id: "peru", nombre: "Del Perú" },
  { id: "america", nombre: "Del resto de América" },
  { id: "africa", nombre: "De África y Arabia" },
  { id: "asia", nombre: "De Asia y el Pacífico" },
  { id: "europa", nombre: "De Europa y el Mediterráneo" },
  { id: "huerto", nombre: "Del huerto y la chacra" },
];

const kew = (n: string): Fuente => ({ nombre: "Jardines de Kew", url: `https://powo.science.kew.org/taxon/${n}` }),
  wiki = (p: string): Fuente => ({ nombre: "Wikipedia", url: `https://en.wikipedia.org/wiki/${p}` }),
  f = (nombre: string, url: string): Fuente => ({ nombre, url });
const BERKELEY = "https://botanicalgarden.berkeley.edu/learn/garden-stories/",
  RHS = "Real Sociedad de Horticultura";
const casa = (texto: string, fuente: Fuente): Parte => ({ id: null, titulo: "De dónde viene", texto, fuente });

export const SABERES: Saber[] = [
  {
    id: "algodon",
    region: "peru",
    origen: "Costa del Perú y del Ecuador",
    pista: "De sus capullos sale un hilo que ya nace pardo.",
    partes: [
      casa(
        "De aquí mismo. Se empezó a cultivar entre el noroeste del Perú y el suroeste del Ecuador, donde se han hallado restos de unos 5,500 años.",
        f(
          "Universidad Noruega de Ciencias de la Vida",
          "https://static02.nmbu.no/mina/studier/moppgaver/2004-Westengen.pdf",
        ),
      ),
      {
        id: "fibra",
        titulo: "Un hilo, una célula",
        texto: "Las fibras nacen en la piel de la semilla. Cada una es una sola célula que se estiró muchísimo.",
        fuente: f("Annals of Botany", "https://pmc.ncbi.nlm.nih.gov/articles/PMC2759220"),
      },
      {
        id: "color",
        titulo: "Nace con color",
        texto:
          "No todo el algodón es blanco. En Lambayeque se han identificado quince colores naturales, del crema al marrón, que se hilan sin teñir.",
        fuente: f(
          "Agencia Andina",
          "https://andina.pe/ingles/noticia-investigadores-identifican-15-colores-naturales-algodon-nativo-lambayeque-734175.aspx",
        ),
      },
    ],
  },
  {
    id: "cantuta",
    region: "peru",
    origen: "Andes del Perú, Bolivia y Chile",
    pista: "Los picaflores buscan sus campanas rojas y amarillas.",
    partes: [
      casa(
        "Crece en los Andes del Perú, de Bolivia y del norte de Chile, entre los 1,200 y los 3,800 metros. En Cajamarca también se la encuentra.",
        f("Actualidad Ambiental", "https://www.actualidadambiental.pe/conoce-la-cantuta-la-flor-nacional-del-peru/"),
      ),
      {
        id: "flor",
        titulo: "A la medida del picaflor",
        texto:
          "Su flor es un tubo largo, de color encendido y sin aroma. Quien más la visita, y la poliniza, es el picaflor.",
        fuente: f("Jardín Botánico de San Francisco", "https://legacy.sfbg.org/copy-of-polylepis-spp-april"),
      },
      {
        id: "sagrada",
        titulo: "Sagrada para los incas",
        texto:
          "Los incas la tenían por sagrada. Hoy muchos la llaman flor nacional, aunque en 2021 El Peruano contaba que nunca se había declarado de forma oficial.",
        fuente: f(
          "El Peruano",
          "https://elperuano.pe/noticia/130624-cantuta-la-flor-nacional-del-peru-que-identifica-nuestra-historia-e-identidad-cultural",
        ),
      },
    ],
  },
  {
    id: "fitonia",
    region: "peru",
    origen: "Selva de Sudamérica",
    pista: "Es pequeña y parece que le dibujaron las venas con tiza.",
    partes: [
      casa(
        "Es de la selva de Sudamérica: crece en el Perú, Bolivia, Brasil, Colombia, Ecuador y Venezuela.",
        kew("105033-2"),
      ),
      {
        id: "suelo",
        titulo: "Vive pegada al suelo",
        texto:
          "En el bosque húmedo no trepa ni se levanta: cubre el suelo, a la sombra de todo lo demás. Por eso no quiere sol directo.",
        fuente: f(
          "Universidad Estatal de Carolina del Norte",
          "https://plants.ces.ncsu.edu/plants/fittonia-albivenis/common-name/nerve-plant/",
        ),
      },
      {
        id: "desmayo",
        titulo: "Se desmaya y vuelve",
        texto: "Sin agua se cae entera y parece muerta. La riegas y se levanta.",
        fuente: f(
          "Gardens by the Bay",
          "https://www.gardensbythebay.com.sg/en/learn-with-us/explore-resources/articles/nerve-plant.html",
        ),
        pasa: { mal: "sed", boton: "Ver cómo se desmaya" },
      },
    ],
  },

  {
    id: "monstera",
    region: "america",
    origen: "Sur de México y Guatemala",
    pista: "Sus hojas tienen ventanas.",
    partes: [
      casa("De las selvas húmedas que van del sur de México a Guatemala.", kew("urn:lsid:ipni.org:names:87478-1")),
      {
        id: "ventanas",
        titulo: "¿Para qué los huecos?",
        texto:
          "En total no atrapa más luz con ellos. Se cree que la reparten mejor: la misma hoja abarca más sitio, y se pierde menos de los rayitos de sol que se cuelan entre los árboles.",
        fuente: f("The American Naturalist", "https://pubmed.ncbi.nlm.nih.gov/23348781/"),
      },
      {
        id: "trepa",
        titulo: "Nació para trepar",
        texto:
          "En la selva no se queda en el suelo: sube apoyada en los árboles. En casa dale una estaca donde sostenerse.",
        fuente: kew("urn:lsid:ipni.org:names:87478-1"),
      },
    ],
  },
  {
    id: "calathea",
    region: "america",
    origen: "Este del Brasil",
    pista: "Tiene hojas redondas con rayas, y de noche las levanta.",
    partes: [
      casa("Del bosque atlántico, en el este del Brasil.", kew("60461168-2")),
      {
        id: "noche",
        titulo: "De noche levanta las hojas",
        texto:
          "Al oscurecer las pliega hacia arriba y por la mañana las vuelve a abrir. Todavía se discute para qué lo hace.",
        invita: "Míralo tú.",
        fuente: f("Discover", "https://www.discovermagazine.com/why-some-plants-close-their-leaves-at-night-42688"),
        pruebas: [{ que: "noche", boton: "Que anochezca", luego: "Que amanezca" }],
      },
      {
        id: "codo",
        titulo: "El codo que las mueve",
        texto:
          "Donde el rabito se une a la hoja hay una articulación, el pulvínulo. Se llena de agua más de un lado que del otro, y así la sube o la baja.",
        fuente: f("Discover", "https://www.discovermagazine.com/why-some-plants-close-their-leaves-at-night-42688"),
      },
    ],
  },
  {
    id: "cuna",
    region: "america",
    origen: "Colombia y Venezuela",
    pista: "Lo blanco parece la flor, pero es una hoja.",
    partes: [
      casa("Del trópico húmedo de Colombia y Venezuela.", kew("89011-1")),
      {
        id: "espata",
        titulo: "Esto no es la flor",
        texto: "Lo blanco es una hoja especial, la espata, que acompaña a las flores de verdad.",
        fuente: f(RHS, "https://www.rhs.org.uk/plants/17623/Spathiphyllum-wallisii/Details"),
      },
      {
        id: "espadice",
        titulo: "Las flores están aquí",
        texto: "Son diminutas y van apretadas en esta espiga, que se llama espádice.",
        invita: "Mírala de cerca: cada bultito es una.",
        fuente: f(RHS, "https://www.rhs.org.uk/plants/17623/Spathiphyllum-wallisii/Details"),
      },
    ],
  },
  {
    id: "helecho",
    region: "america",
    origen: "Bosques húmedos de América",
    pista: "No tiene flores ni semillas.",
    partes: [
      casa(
        "Sus parientes silvestres viven en los bosques húmedos de América. Esta forma apareció en 1894, entre las plantas de un envío de Filadelfia a Boston. De ahí su nombre.",
        f(
          "Universidad de Wisconsin",
          "https://hort.extension.wisc.edu/articles/boston-fern-nephrolepis-exaltata-bostoniensis/",
        ),
      ),
      {
        id: "esporas",
        titulo: "Ni flores ni semillas",
        texto:
          "Los helechos se reproducen por esporas, un polvo finísimo. Si ves puntitos ordenados por debajo de una hoja no son una plaga: ahí se forman.",
        fuente: f("Jardín Botánico de Berkeley", BERKELEY + "fern-reproduction"),
      },
      {
        id: "nuevas",
        titulo: "Las hojas nacen enrolladas",
        texto: "Cada hoja nueva sale del centro enroscada como un caracol, y se va desenrollando mientras crece.",
        fuente: f("Jardín Botánico de Berkeley", BERKELEY + "fern-reproduction"),
      },
    ],
  },
  {
    id: "buganvilla",
    region: "america",
    origen: "Sudamérica",
    pista: "Su color fucsia no está en la flor.",
    partes: [
      casa(
        "De Sudamérica. Las de jardín descienden de dos especies: una del Brasil y otra de los Andes del norte, la Bougainvillea peruviana.",
        f("Universidad de Oxford", "https://herbaria.plants.ox.ac.uk/bol/plants400/Profiles/AB/Bougainvillea"),
      ),
      {
        id: "bractea",
        titulo: "El color es de las hojas",
        texto: "Lo fucsia son brácteas: hojas que cambiaron de color y rodean a la flor.",
        fuente: f(
          "Universidad de Florida",
          "https://gardeningsolutions.ifas.ufl.edu/plants/ornamentals/bougainvillea/",
        ),
      },
      {
        id: "flor",
        titulo: "La flor es esto",
        texto: "Este tubito blanco del centro es la flor verdadera.",
        fuente: f("Universidad de Clemson", "https://hgic.clemson.edu/factsheet/bougainvillea/"),
      },
    ],
  },
  {
    id: "echeveria",
    region: "america",
    origen: "Noreste de México",
    pista: "Es una roseta con un polvillo que no hay que frotar.",
    partes: [
      casa(
        "Del noreste de México. Lleva el apellido de Atanasio Echeverría, un dibujante de plantas.",
        wiki("Echeveria_elegans"),
      ),
      {
        id: "polvillo",
        titulo: "No le quites el polvillo",
        texto:
          "Esa capa clara es cera: guarda la humedad y la protege del sol. Si la frotas se va. Riega la tierra y no las hojas.",
        fuente: f(
          "Mountain Crest Gardens",
          "https://faq.mountaincrestgardens.com/en-US/what-is-the-powdery-farina-epicuticular-wax-on-succulent-leaves-43676",
        ),
      },
      {
        id: "roseta",
        titulo: "Si se estira, le falta luz",
        texto: "Con buena luz crece así, apretada y baja. Con poca, la roseta se abre y el centro sube, pálido.",
        fuente: f(
          "Universidad Estatal de Iowa",
          "https://yardandgarden.extension.iastate.edu/how-to/common-problems-and-issues-succulents",
        ),
        pasa: { mal: "sombra", boton: "Ver cómo se estira" },
      },
    ],
  },
  {
    id: "barril",
    region: "america",
    origen: "Querétaro e Hidalgo, México",
    pista: "Es redondo, y cuando llueve engorda.",
    partes: [
      casa(
        "De Querétaro e Hidalgo, en México, y está en peligro. En los noventa una presa inundó buena parte del lugar donde vivía. Hoy hay muchos más en jardines que en la naturaleza.",
        wiki("Kroenleinia_grusonii"),
      ),
      {
        id: "costillas",
        titulo: "Un acordeón para el agua",
        texto: "Cuando llueve, las costillas se abren y el cactus engorda. Cuando no, se vuelven a cerrar.",
        fuente: wiki("Cactus"),
        pruebas: [{ que: "lluvia", boton: "Que llueva", luego: "Que pare la lluvia" }],
      },
      {
        id: "espinas",
        titulo: "Estas son sus hojas",
        texto:
          "Las espinas son hojas que cambiaron. Frenan el aire y dan algo de sombra; de aprovechar la luz se encarga el tallo verde.",
        fuente: wiki("Cactus"),
      },
    ],
  },
  {
    id: "cereus",
    region: "america",
    origen: "Venezuela, Colombia y el Caribe",
    pista: "Le dicen peruano y no es del Perú.",
    partes: [
      casa(
        "En muchos sitios lo llaman cactus peruano, pero no es de aquí: viene de Venezuela, Colombia y el sur del Caribe.",
        kew("urn:lsid:ipni.org:names:130627-1"),
      ),
      {
        id: "costillas",
        titulo: "Respira de noche",
        texto:
          "Abre los poros cuando refresca, para no perder agua bajo el sol. Y guarda mucha: en un cactus puede llegar al 90 % del peso.",
        fuente: f("Jardín Botánico de Bristol", "https://botanic-garden.bristol.ac.uk/?p=2702"),
      },
      {
        id: "noche",
        titulo: "Flores de una sola noche",
        texto:
          "De adulto da flores grandes que abren al oscurecer y duran hasta la mañana. Después viene un fruto sin espinas, que se come.",
        fuente: wiki("Cereus_repandus"),
      },
    ],
  },

  {
    id: "zamio",
    region: "africa",
    origen: "Este de África",
    pista: "Guarda agua bajo la tierra, como en una papa.",
    partes: [
      casa("Del este de África, desde Kenia hasta Sudáfrica.", kew("89402-1")),
      {
        id: "papa",
        titulo: "Un tanque enterrado",
        texto:
          "Bajo la tierra tiene un tallo gordo, parecido a una papa, lleno de agua. Por eso perdona tantos olvidos.",
        fuente: f(RHS, "https://www.rhs.org.uk/plants/19185/fern-arum/details"),
      },
      {
        id: "foliolo",
        titulo: "De una hojita, otra planta",
        texto: "Si plantas una sola de estas hojitas, con paciencia echa raíces y forma una planta nueva.",
        fuente: f("Universidad de Florida", "https://ask.ifas.ufl.edu/ep252"),
      },
      {
        id: "noche",
        titulo: "Un truco para la sequía",
        texto:
          "Cuando le falta agua toma el aire de noche, que es más fresco, y así pierde menos. En su familia no se conoce otra que lo haga.",
        fuente: f("Instituto Smithsonian", "https://repository.si.edu/items/261b02d6-7451-4406-b9d2-3c42f8546a07"),
      },
    ],
  },
  {
    id: "sansevieria",
    region: "africa",
    origen: "Oeste y centro de África",
    pista: "Sus hojas están de pie, como espadas con el borde amarillo.",
    partes: [
      casa("Del oeste y el centro de África, de Nigeria al Congo.", kew("77164235-1")),
      {
        id: "nombre",
        titulo: "Le cambiaron el apellido",
        texto:
          "Durante mucho tiempo fue una Sansevieria. En 2017 los botánicos la pasaron a otro género, y hoy se llama Dracaena trifasciata.",
        fuente: f("Wikispecies", "https://species.wikimedia.org/wiki/Dracaena_trifasciata"),
      },
      {
        id: "rizoma",
        titulo: "Avanza por debajo",
        texto:
          "Tiene tallos enterrados que corren bajo la tierra y sacan hojas más allá. De una sola planta salen varias.",
        fuente: kew("77164235-1"),
      },
    ],
  },
  {
    id: "geranio",
    region: "africa",
    origen: "El Cabo, Sudáfrica",
    pista: "Su flor tiene dos pétalos distintos de los otros tres.",
    partes: [
      casa("Es hijo de dos plantas de la región del Cabo, en Sudáfrica.", wiki("Pelargonium_%C3%97_hortorum")),
      {
        id: "petalos",
        titulo: "No es un geranio",
        texto:
          "Es un pelargonio. La pista está en la flor: los dos pétalos de arriba son distintos de los tres de abajo. En un geranio de verdad los cinco son iguales.",
        fuente: f(
          "Universidad de Stanford",
          "https://web.stanford.edu/group/dahlia_genetics/geraniums/geranium_info.htm",
        ),
      },
      {
        id: "franja",
        titulo: "La franja de la hoja",
        texto: "Muchas hojas llevan una banda más oscura. Por ella lo llaman geranio zonal.",
        fuente: f(
          "Universidad de Stanford",
          "https://web.stanford.edu/group/dahlia_genetics/geraniums/geranium_info.htm",
        ),
      },
    ],
  },
  {
    id: "sabila",
    region: "africa",
    origen: "Norte de Omán",
    pista: "Dentro de sus hojas hay un gel transparente.",
    partes: [
      casa(
        "Parece de todas partes y es de un solo sitio: las montañas del norte de Omán, en Arabia.",
        kew("urn:lsid:ipni.org:names:530017-1"),
      ),
      {
        id: "gel",
        titulo: "Agua guardada",
        texto: "El gel transparente del centro de la hoja es su reserva de agua para la sequía.",
        fuente: f("Molecules", "https://pmc.ncbi.nlm.nih.gov/articles/PMC6349368"),
      },
      {
        id: "latex",
        titulo: "Cuidado con lo amarillo",
        texto: "Justo bajo la piel corre un látex amarillo. No es lo mismo que el gel: irrita.",
        fuente: f("Institutos Nacionales de Salud de EE. UU.", "https://www.niehs.nih.gov/health/topics/agents/aloe"),
      },
    ],
  },

  {
    id: "potus",
    region: "asia",
    origen: "Isla de Moorea, Polinesia",
    pista: "Se derrama por el borde de la maceta y casi nunca florece.",
    partes: [
      casa(
        "De una sola isla, Moorea, en la Polinesia Francesa. Hoy vive en casas de todo el mundo.",
        wiki("Epipremnum_aureum"),
      ),
      {
        id: "florece",
        titulo: "Casi nadie ha visto su flor",
        texto: "No hay registro de que florezca por su cuenta desde 1962: le falta la hormona que da la orden.",
        fuente: f("Scientific Reports", "https://www.nature.com/articles/srep28598"),
      },
      {
        id: "nudo",
        titulo: "De un pedazo, otra planta",
        texto: "Corta una guía por debajo de un nudo y ponla en agua. En tres o cuatro semanas tendrá raíces.",
        fuente: f("Universidad de Wisconsin", "https://hort.extension.wisc.edu/articles/pothos-epipremmum-aureum/"),
      },
    ],
  },
  {
    id: "hortensia",
    region: "asia",
    origen: "Centro y sur del Japón",
    pista: "Cambia de color según la tierra.",
    partes: [
      casa(
        "Del centro y el sur del Japón. Su nombre científico viene del griego «vasija de agua», por la forma del fruto.",
        kew("urn:lsid:ipni.org:names:791637-1"),
      ),
      {
        id: "color",
        titulo: "El color lo pone la tierra",
        texto: "En tierra ácida toma aluminio y sale azul. En tierra que no lo es, sale rosada.",
        invita: "Prueba las dos.",
        fuente: f(
          "Universidad de Massachusetts",
          "https://www.umass.edu/agriculture-food-environment/home-lawn-garden/fact-sheets/growing-tips-hydrangeas-color-fertilizing",
        ),
        pruebas: [
          { que: "acida", boton: "Tierra ácida", luego: "Tierra ácida" },
          { que: "alcalina", boton: "Tierra alcalina", luego: "Tierra alcalina" },
        ],
      },
      {
        id: "sepalos",
        titulo: "Parecen pétalos",
        texto:
          "Lo que luce son sépalos, no pétalos, y estas flores tan vistosas no dan semilla. Las fértiles son pequeñas y pasan desapercibidas.",
        fuente: f(
          "Universidad Estatal de Oregón",
          "https://landscapeplants.oregonstate.edu/plants/hydrangea-macrophylla",
        ),
      },
    ],
  },
  {
    id: "orquidea",
    region: "asia",
    origen: "Del sur de Asia a Australia",
    pista: "En la naturaleza vive subida a los árboles.",
    partes: [
      casa(
        "Del trópico de Asia al noreste de Australia. Allí no crece en la tierra: vive sobre los árboles.",
        kew("urn:lsid:ipni.org:names:30326-1"),
      ),
      {
        id: "raices",
        titulo: "Raíces que avisan",
        texto: "Las cubre una esponja que bebe la humedad. Mojadas se ven verdes. Cuando están plateadas, toca regar.",
        fuente: f(RHS, "https://www.rhs.org.uk/plants/phalaenopsis/growing-guide"),
      },
      {
        id: "labelo",
        titulo: "La pista de aterrizaje",
        texto:
          "Uno de sus tres pétalos es distinto: el labelo. Muchas veces es ahí donde se posa el insecto que la visita.",
        fuente: f("EvoDevo", "https://pmc.ncbi.nlm.nih.gov/articles/PMC7418404"),
      },
    ],
  },
  {
    id: "albahaca",
    region: "asia",
    origen: "Del trópico de Asia a Australia",
    pista: "Si le cortas la punta, crece más.",
    partes: [
      casa(
        "Del trópico de Asia al norte de Australia. Su nombre sale de la palabra griega para rey.",
        kew("452874-1/general-information"),
      ),
      {
        id: "tallo",
        titulo: "Un tallo cuadrado",
        texto:
          "Hazlo rodar entre los dedos: tiene cuatro lados. Es una seña de su familia, que es también la de la hierbabuena, el romero y la lavanda.",
        fuente: wiki("Basil"),
      },
      {
        id: "cortar",
        titulo: "Corta aquí",
        texto: "Córtala justo encima del segundo par de hojas. De ahí mismo salen ramas nuevas.",
        fuente: f("Universidad de California", "https://ucanr.edu/media/265562"),
      },
    ],
  },

  {
    id: "lavanda",
    region: "europa",
    origen: "De España a Italia",
    pista: "Su perfume sale de unas espigas moradas.",
    partes: [
      casa("Crece silvestre desde el noreste de España hasta Italia.", kew("449008-1")),
      {
        id: "aceite",
        titulo: "De dónde sale el olor",
        texto: "El aceite perfumado se guarda en glándulas diminutas, en la base que sostiene cada flor.",
        fuente: f(
          "BMC Plant Biology",
          "https://bmcplantbiol.biomedcentral.com/counter/pdf/10.1186/s12870-023-04275-y.pdf",
        ),
      },
      {
        id: "abejas",
        titulo: "Comida rápida",
        texto:
          "Un abejorro tarda poco más de un segundo en cada flor de lavanda. Una abeja de miel necesita más de tres.",
        fuente: f("Universidad de Sussex", "https://www.sussex.ac.uk/broadcast/read/19067"),
      },
    ],
  },
  {
    id: "romero",
    region: "europa",
    origen: "Costas del Mediterráneo",
    pista: "Huele a cocina y sus hojas parecen agujas.",
    partes: [
      casa("Crece silvestre alrededor del Mediterráneo.", kew("urn:lsid:ipni.org:names:457138-1")),
      {
        id: "hoja",
        titulo: "Parece aguja y es hoja",
        texto: "Es una hoja con los bordes enrollados hacia abajo. Dale la vuelta: por detrás es blanca y suave.",
        fuente: f("Trees and Shrubs Online", "https://www.treesandshrubsonline.org/articles/salvia/salvia-rosmarinus/"),
      },
      {
        id: "nombre",
        titulo: "También es una salvia",
        texto:
          "Hasta 2017 se llamó Rosmarinus officinalis. Resultó ser pariente tan cercano de las salvias que pasó a ser una: Salvia rosmarinus.",
        fuente: f("Historical Records of Australian Science", "https://publish.csiro.au/HC/fulltext/HC15940"),
      },
    ],
  },
  {
    id: "hierbabuena",
    region: "europa",
    origen: "De Europa a China",
    pista: "Avanza por donde puede y huele fresca.",
    partes: [
      casa(
        "Crece silvestre desde Europa hasta China.",
        f("Universidad Estatal de Carolina del Norte", "https://plants.ces.ncsu.edu/plants/mentha-spicata"),
      ),
      {
        id: "tallo",
        titulo: "Le gusta invadir",
        texto: "Avanza con tallos que corren sobre la tierra y por debajo. Tenla sola en su maceta.",
        fuente: wiki("Spearmint"),
      },
      {
        id: "olor",
        titulo: "Ese olor tiene nombre",
        texto: "Se llama carvona. Frota una hoja y es lo que sale.",
        fuente: wiki("Spearmint"),
      },
    ],
  },

  // Las del huerto se conocen al cosecharlas.
  {
    id: "papa",
    region: "huerto",
    origen: "Del huerto",
    pista: "Se siembra y se cosecha en el huerto.",
    partes: [
      {
        id: null,
        titulo: "La papa es un tallo",
        texto:
          "No es una raíz: es un tallo que engordó bajo la tierra. Sus ojos son yemas, y de cada uno puede salir otra planta.",
        fuente: f("Universidad Estatal de Nueva York", "https://milnepublishing.geneseo.edu/botany/chapter/potato/"),
      },
    ],
  },
  {
    id: "maiz",
    region: "huerto",
    origen: "Del huerto",
    pista: "Se siembra y se cosecha en el huerto.",
    partes: [
      {
        id: null,
        titulo: "Un pelo por grano",
        texto: "Cada pelo del choclo lleva a un solo grano. Si a un pelo no le llega polen, su grano no se forma.",
        fuente: f(
          "Universidad Estatal de Iowa",
          "https://crops.extension.iastate.edu/post/birds-and-bees-corn-pollination",
        ),
      },
    ],
  },
  {
    id: "quinua",
    region: "huerto",
    origen: "Del huerto",
    pista: "Se siembra y se cosecha en el huerto.",
    partes: [
      {
        id: null,
        titulo: "Se defiende con amargura",
        texto: "La cubre la saponina, tan amarga que las aves la dejan en paz. Por eso se lava antes de cocinarla.",
        fuente: f(
          "Extension.org",
          "https://poultry.extension.org/articles/feeds-and-feeding-of-poultry/feed-ingredients-for-poultry/cereals-in-poultry-diets/quinoa-in-poultry-diets/",
        ),
      },
    ],
  },
  {
    id: "aji",
    region: "huerto",
    origen: "Del huerto",
    pista: "Se siembra y se cosecha en el huerto.",
    partes: [
      {
        id: null,
        titulo: "No pican las pepas",
        texto:
          "El picor está en la vena blanca que las sostiene. Las aves no lo sienten: se comen el ají y reparten las semillas.",
        fuente: f(
          "Universidad de Washington",
          "https://www.washington.edu/news/2008/08/11/bugs-put-the-heat-in-chili-peppers/",
        ),
      },
    ],
  },
  {
    id: "camote",
    region: "huerto",
    origen: "De la chacra",
    pista: "Se cosecha en la chacra de la costa.",
    partes: [
      {
        id: null,
        titulo: "Cañete, tierra de camote",
        texto:
          "Se siembra todo el año, sobre todo en Lima, Ica, Áncash y Piura. En el departamento de Lima manda el valle de Cañete.",
        fuente: f(
          "Agraria.pe",
          "https://agraria.pe/noticias/peru-siembra-mas-de-16-000-hectareas-de-camote-que-producen--34724",
        ),
      },
    ],
  },
  {
    id: "olluco",
    region: "huerto",
    origen: "De la chacra",
    pista: "Se cosecha en la chacra de la sierra.",
    partes: [
      {
        id: null,
        titulo: "Uno de altura",
        texto:
          "Cusco, Apurímac, Huánuco, Puno y Junín son las regiones que más lo cultivan. En el Cusco se guardan cientos de muestras distintas.",
        fuente: f("INIA", "https://repositorio.inia.gob.pe/bitstreams/9da01c75-e75b-4820-8ac9-256b98ac560f/download"),
      },
    ],
  },
  {
    id: "yuca",
    region: "huerto",
    origen: "De la chacra",
    pista: "Se cosecha en la chacra de la selva.",
    partes: [
      {
        id: null,
        titulo: "Nació por aquí",
        texto:
          "El Perú es centro de origen de la yuca. Loreto cosecha cerca de un tercio de la que se come en el país.",
        fuente: f(
          "Agencia Andina",
          "https://andina.pe/agencia/noticia-peru-es-centro-origen-de-yuca-y-su-consumo-es-clave-para-combatir-anemia-1038459.aspx",
        ),
      },
    ],
  },
  {
    id: "pina",
    region: "huerto",
    origen: "De la chacra",
    pista: "Se cosecha en la chacra de la selva.",
    partes: [
      {
        id: null,
        titulo: "Junín, tierra de piñas",
        texto: "En 2024 salieron de Junín tres de cada cuatro piñas del país. La siguen, de lejos, La Libertad y Puno.",
        fuente: f(
          "Cámara de Comercio de Lima",
          "https://camaralimaplugin.arbitrajeccl.com.pe/wp-content/uploads/2026/03/ESTUDIO-DE-LA-PINA-PRODUCCION-NACIONAL-Y-COMERCIO-EXTERIOR-VF.pdf",
        ),
      },
    ],
  },
];
const DE = new Map(SABERES.map((s) => [s.id, s]));
export const saber = (id: string): Saber | null => DE.get(id) ?? null;
/** ¿Se puede conocer y cuidar en su ficha? Las 22 plantas de maceta; los cultivos se conocen cosechándolos. */
export const seConoce = (id: string): boolean => (DE.get(id)?.region ?? "huerto") !== "huerto";
/** Con qué producto se muestra en el cuaderno. */
export const retratoDe = (id: string): string => (existe(id) ? id : `canasta_${id}`);
export const nombreDe = (id: string): string =>
  ({
    papa: "Papa",
    maiz: "Maíz",
    quinua: "Quinua",
    aji: "Ají",
    camote: "Camote",
    olluco: "Olluco",
    yuca: "Yuca",
    pina: "Piña",
  })[id] ?? producto(id).nombre;
/** Todas las partes vistas: con eso queda anotada en el cuaderno. Cada parte es un bit. */
export const TODO = (id: string): number => (1 << (DE.get(id)?.partes.length ?? 0)) - 1;
/** Cuántas de sus partes se vieron. */
export const cuantasPartes = (vistas: Record<string, number>, id: string): number => {
  let n = 0;
  for (let v = (vistas[id] ?? 0) & TODO(id); v; v &= v - 1) n++;
  return n;
};
export const conocida = (vistas: Record<string, number>, id: string): boolean =>
  (vistas[id] ?? 0) === TODO(id) && DE.has(id);
export const cuantasConoce = (vistas: Record<string, number>): number =>
  SABERES.reduce((n, s) => n + (conocida(vistas, s.id) ? 1 : 0), 0);

// ───────── cuidados
export interface Remedio {
  /** lo que se ve en la planta y en la tierra */ ves: string[];
  hacer: string;
  boton: string;
  /** al recuperarse */ listo: string;
}
export const MALES: { id: Mal; nombre: string }[] = [
  { id: "sed", nombre: "Poca agua" },
  { id: "ahogo", nombre: "Mucha agua" },
  { id: "sol", nombre: "Mucho sol" },
  { id: "sombra", nombre: "Poca luz" },
];
/** A las de pleno sol no les sobra: no se les ofrece. */
export const malesDe = (p: Producto): { id: Mal; nombre: string }[] =>
  MALES.filter((m) => m.id !== "sol" || p.luz !== "sol");
export const fuentesCuidado = (id: string): Fuente[] =>
  CARNOSA.has(id) || CACTUS.has(id) || id === "sansevieria"
    ? [
        f(
          "Universidad Estatal de Iowa",
          "https://yardandgarden.extension.iastate.edu/how-to/common-problems-and-issues-succulents",
        ),
        f("Universidad de California", "https://ucanr.edu/site/uc-marin-master-gardeners/succulent-care"),
      ]
    : id === "orquidea"
      ? [f(RHS, "https://www.rhs.org.uk/plants/phalaenopsis/growing-guide")]
      : [
          f("Universidad de Maryland", "https://extension.umd.edu/resource/overwatered-indoor-plants"),
          f("Universidad de Clemson", "https://hgic.clemson.edu/factsheet/indoor-plants-watering/"),
          f(
            "Universidad Estatal de Iowa",
            "https://yardandgarden.extension.iastate.edu/how-to/diagnosing-houseplant-problems-improper-environmental-conditions",
          ),
        ];
/** Lo primero que hay que saber, antes de tocar nada. */
export const TRUCO =
  "Con sed y con agua de más una planta se cae igual. Para saber cuál es, mete un dedo en la tierra: si sale seco, riega; si sale húmedo, espera.";

const CARNOSA = new Set(["echeveria", "sabila"]),
  CACTUS = new Set(["barril", "cereus"]),
  FLOR = new Set(["cuna", "hortensia", "orquidea", "geranio", "lavanda", "cantuta", "buganvilla", "algodon"]);
const HOJAS: Record<Mal, Remedio> = {
  sed: {
    ves: ["Las hojas cuelgan sin fuerza y las puntas se secan.", "La tierra está clara y seca, y la maceta pesa poco."],
    hacer:
      "Riega hasta que salga agua por abajo y vacía el plato. Si la tierra está seca del todo, mete la maceta un rato en agua y déjala escurrir.",
    boton: "Regarla",
    listo: "Ya bebió. Antes de volver a regar, prueba la tierra con el dedo.",
  },
  ahogo: {
    ves: [
      "También se cae, y por eso engaña. Las hojas de abajo se ponen amarillas.",
      "La tierra está oscura y mojada: a las raíces les falta aire y se pudren.",
    ],
    hacer:
      "No la riegues más. Vacía el plato, deja que se seque la tierra y corta las hojas amarillas, que ya no reverdecen.",
    boton: "Dejarla secar",
    listo: "Las raíces vuelven a tener aire. Regarla otra vez la habría empeorado.",
  },
  sol: {
    ves: ["Las hojas se destiñen y les salen manchas secas y marrones."],
    hacer: "Aléjala del sol directo. Las manchas no se borran; lo que salga nuevo vendrá sano.",
    boton: "Llevarla a la sombra",
    listo: "Así está mejor. Si algún día quieres darle más luz, que sea de a pocos.",
  },
  sombra: {
    ves: ["Los tallos se alargan, pálidos, y se inclinan hacia la luz."],
    hacer: "Acércala a una ventana, de a pocos, y gírala de vez en cuando para que no crezca de lado.",
    boton: "Acercarla a la ventana",
    listo: "Con más luz vuelve a crecer firme y verde.",
  },
};
const GORDAS: Partial<Record<Mal, Partial<Remedio>>> = {
  sed: {
    ves: ["Las hojas se arrugan y adelgazan: está gastando el agua que guardaba.", "La tierra está clara y seca."],
    hacer: "Riega a fondo una vez y espera a que la tierra se seque del todo antes de repetir.",
  },
  ahogo: {
    ves: [
      "Las hojas se ponen amarillas, blandas y casi transparentes. Empieza por abajo.",
      "La tierra está mojada. Es lo que más suculentas mata.",
    ],
    hacer: "Deja de regar. Pásala a una tierra que suelte rápido el agua y no dejes nada en el plato.",
  },
};
const DE_CACTUS: Partial<Record<Mal, Partial<Remedio>>> = {
  sed: {
    ves: ["Se encoge y se arruga: está gastando el agua que guardaba.", "La tierra está clara y seca."],
    hacer: "Riega a fondo una vez y espera a que la tierra se seque del todo antes de repetir.",
  },
  ahogo: {
    ves: ["Se ablanda por la base, se oscurece y se ladea.", "La tierra está mojada. Es lo que más cactus mata."],
    hacer: "Deja de regar. Pásalo a una tierra que suelte rápido el agua y no dejes nada en el plato.",
    boton: "Dejarlo secar",
  },
  sombra: {
    ves: ["Lo que crece nuevo sale flaco, pálido e inclinado hacia la luz."],
    hacer: "Dale más luz, pero de a pocos: si lo sacas de golpe al sol, se quema.",
    boton: "Darle más luz",
    listo: "Lo nuevo volverá a crecer grueso.",
  },
};
const PROPIOS: Record<string, Partial<Record<Mal, Partial<Remedio>>>> = {
  zamio: {
    sed: {
      ves: [
        "Tarda mucho en notarse, porque vive del agua que guarda. Al final las varas se doblan.",
        "La tierra está clara y seca.",
      ],
    },
  },
  sansevieria: {
    sed: {
      ves: ["Tarda mucho en notarse. Las hojas se arrugan y se doblan a lo largo.", "La tierra está clara y seca."],
    },
    ahogo: {
      ves: [
        "Las hojas se ablandan por la base, amarillean y se vencen.",
        "La tierra está mojada: se pudre lo que guarda bajo la tierra.",
      ],
    },
  },
  orquidea: {
    sed: {
      ves: ["Las hojas se arrugan y las raíces se ven plateadas.", "La maceta pesa poco."],
      hacer: "Mete la maceta diez minutos en agua y déjala escurrir bien.",
    },
    ahogo: {
      ves: ["Las hojas se ponen amarillas y flojas, y se caen las flores.", "Las raíces están marrones y blandas."],
      hacer: "Sácala del agua, corta las raíces blandas y cámbiale la corteza por una nueva.",
    },
  },
  echeveria: {
    sombra: {
      ves: ["La roseta se abre y el centro se estira, pálido, buscando la luz."],
      hacer: "Dale más luz, pero de a pocos: si la sacas de golpe al sol, se quema.",
      boton: "Darle más luz",
      listo: "Lo nuevo volverá a crecer apretado.",
    },
  },
};
/** Qué se ve y qué se hace con un mal en una planta. */
export function remedio(id: string, m: Mal): Remedio {
  const r = { ...HOJAS[m], ...(CARNOSA.has(id) ? GORDAS[m] : CACTUS.has(id) ? DE_CACTUS[m] : {}), ...PROPIOS[id]?.[m] };
  return m === "sombra" && FLOR.has(id) ? { ...r, ves: [...r.ves, "Deja de dar flores."] } : r;
}
