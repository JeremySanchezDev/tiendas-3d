import type { IdPersona } from "@motor/vecinos";
import type { IdNota } from "./notas";
import { existe, producto, type Zona } from "./productos";

/** Quiénes están en el vivero. Son personajes; lo que cuentan de las plantas es cierto. */
export type { IdPersona };
/** Ante qué está parada una persona: un producto de las mesas, una pieza con historia o la portada de la Costa. */
export type Lugar = string;
/** Solo la viverista tiene nombre: a los demás se les trata como a cualquiera que uno se cruza en una tienda. */
export const PERSONAS: Record<
  IdPersona,
  {
    /** cómo se le llama */ nombre: string;
    /** «hablar con…» */ con: string;
    /** «… se llevó una planta» */ una: string;
    cargo: string;
    /** lo que se le dice al acercarse */ saludo: string;
  }
> = {
  asesora: { nombre: "Nelly", con: "Nelly", una: "Nelly", cargo: "Viverista", saludo: "Hola, Nelly." },
  cajero: { nombre: "Cajero", con: "el cajero", una: "El cajero", cargo: "Cobra y entrega pedidos", saludo: "Buenas, amigo." },
  cliente: { nombre: "Joven", con: "el joven", una: "Un joven", cargo: "Busca su primera planta", saludo: "Joven, ¿ya se decidió?" },
  clienta: { nombre: "Señora", con: "la señora", una: "Una señora", cargo: "Cuida su balcón", saludo: "Disculpe, señora, ¿usted sabe de plantas?" },
  senor: { nombre: "Señor", con: "el señor", una: "Un señor", cargo: "Arregla su patio", saludo: "Buenos días, señor. ¿Qué anda mirando?" },
  senora: { nombre: "Señora", con: "la señora", una: "Una señora", cargo: "Busca un regalo", saludo: "Señora, ¿qué le parece este sitio?" },
  senorita: { nombre: "Señorita", con: "la señorita", una: "Una señorita", cargo: "Trabaja en Al Cubo", saludo: "Señorita, ¿también viene por plantas?" },
  joven: { nombre: "Joven", con: "el joven", una: "Un joven", cargo: "Trabaja en Al Cubo", saludo: "Joven, ¿qué está buscando?" },
};
export const esPersona = (q: string): IdPersona | null => (q.startsWith("persona:") ? (q.slice(8) as IdPersona) : null);

type Tema = Zona | "caballito" | "kene" | "portada";
/** Lo que comenta cada cliente según lo que tiene delante. */
export type Visita = Exclude<IdPersona, "asesora" | "cajero">;
export const COMENTA: Record<Visita, Record<Tema, string>> = {
  cliente: {
    interior: "Mi sala tiene luz, pero el sol no entra de frente. Me dijeron que para eso son las de esta mesa.",
    sombra: "Pensé que sombra era un rincón oscuro. No: es claridad sin sol directo. A oscuras no vive ninguna.",
    sol: "Estas piden varias horas de sol al día. Antes de llevar una voy a mirar cuántas le caen a mi ventana.",
    suculentas: "Guardan agua en las hojas. Por eso se riegan solo cuando la tierra ya se secó del todo.",
    cactus: "Se me murió uno y no fue de sed: lo regaba a cada rato. Con mucha agua se le pudre la raíz.",
    frutales: "Todas dan fruta de acá, del Perú. Pregunté cuánto tardan: algunas, varios años. Hay que tener paciencia.",
    medicinales: "Mi mamá siempre tuvo una de estas en la ventana. Igual, si algo me duele de verdad, voy al médico.",
    aromaticas: "Voy a empezar por aquí. Las uso en la cocina y, si corto las puntas, salen más ramas.",
    taller: "Siempre reviso que la maceta tenga hueco abajo. Si el agua no sale, la raíz se ahoga.",
    huerto: "Esto se cosecha allá al fondo, en el huerto. Siembras, riegas y te lo llevas.",
    chacra: "Eso se siembra en la chacra. Fui, abrí el surco con la lampa y me traje mi propia canasta.",
    caballito: "Con esto se pesca en Huanchaco. Lo tejen con totora, que es una planta de agua.",
    kene: "Es kené, del pueblo shipibo-konibo. Yo pensé que era solo adorno y tiene mucho detrás.",
    portada: "Los peces de este muro son de barro, como los que se ven en Chan Chan, cerca de Trujillo.",
  },
  clienta: {
    interior: "Meto el dedo en la tierra hasta el nudillo. Si sale húmeda, espero. Así no riego de más.",
    sombra: "Estas las tengo donde llega claridad, lejos del sol de mediodía. Si les da de frente, se queman.",
    sol: "En mi balcón cae sol toda la tarde. Ahí las de esta mesa florecen y las de interior se me queman.",
    suculentas: "Si se estira y se pone pálida, le falta luz. La acerco a la ventana de a pocos.",
    cactus: "Las pongo en tierra que drene rápido, con bastante arena gruesa. La común guarda mucha agua.",
    frutales: "A la que ya tiene fruta le pongo una caña de apoyo. Si no, la rama se vence con el peso.",
    medicinales: "Corto pocas hojas y de distintas ramas. Así la planta se recupera rápido.",
    aromaticas: "La hierbabuena va en su propia maceta. Si la juntas con otras, se adueña de todo.",
    taller: "Al cambiar de maceta subo solo un poco de tamaño. En una enorme la tierra tarda en secar.",
    huerto: "La papa se siembra de otra papa: un pedazo con sus ojos, y de ahí brota la mata.",
    chacra: "En la chacra hay tierra de costa, de sierra y de selva. En cada una se da algo distinto.",
    caballito: "Le dicen caballito porque el pescador va montado encima, como a caballo.",
    kene: "Mi vecina borda uno así. Me contó que los dibujos se aprenden de madre a hija.",
    portada: "Lo alto va al fondo y lo bajo adelante. Así ninguna planta le quita el sol a otra.",
  },
  senor: {
    interior: "Yo las quería para el patio, pero estas son de adentro. El sol fuerte les quema la hoja.",
    sombra: "Al fondo de mi patio no llega el sol. Con unos helechos eso cambia por completo.",
    sol: "Para mi pared, una que trepe y aguante sol. La buganvilla hace las dos cosas.",
    suculentas: "Las planté en una maceta sin hueco y se me pudrieron. Ahora primero miro el fondo.",
    cactus: "Mi abuelo cercaba el terreno con cactus. No hay perro que se anime a cruzar.",
    frutales: "Donde vivía mi abuelo había un lúcumo enorme. Nos subíamos a comer arriba mismo.",
    medicinales: "En mi casa había muña para después del almuerzo. Uno se acuerda de la gente por el olor.",
    aromaticas: "Un romero junto a la puerta. Paso, lo rozo y huele a cocina de domingo.",
    taller: "Me llevo un costal de tierra. La de mi patio está tan dura que el agua ni entra.",
    huerto: "De chico ayudaba a cosechar. La papa sale del suelo y parece que uno encuentra un tesoro.",
    chacra: "Pregunté si se podía cosechar uno mismo. Con una compra de veinte soles, te abren la zona.",
    caballito: "En Huanchaco los vi parados en la playa, secándose al sol, como una fila de colmillos.",
    kene: "Dicen que cada mujer tiene su manera de dibujarlo. No hay dos telas iguales.",
    portada: "Eso es barro con relieve. En la costa casi no llueve, y por eso aguanta tanto.",
  },
  senora: {
    interior: "Es para mi hija, que recién se muda. Algo de interior que no le dé trabajo.",
    sombra: "Busco una que no pida mucho. La persona que la va a cuidar se olvida hasta del cumpleaños.",
    sol: "Una con flor siempre queda bien de regalo. Eso sí, pregunto antes si en esa casa entra sol.",
    suculentas: "Chiquitas, bonitas y no piden agua a cada rato. Para regalar, no hay pierde.",
    cactus: "¿Un cactus de regalo? Depende de a quién se lo des. A mi cuñada, sí.",
    frutales: "Regalar un árbol de fruta es regalar para muchos años. Más que cualquier adorno.",
    medicinales: "Huelen tan rico que dan ganas de llevarse todas. Pero antes de tomar algo, siempre pregunto.",
    aromaticas: "Una maceta de albahaca dura más que un ramo, y encima termina en el tallarín.",
    taller: "Le pongo una maceta de barro y ya parece otro regalo. El barro respira y la raíz lo agradece.",
    huerto: "A los nietos les encanta ver de dónde sale la comida. En el mercado eso no se ve.",
    chacra: "Una canasta con cosecha de aquí también es un buen regalo. Y se come.",
    caballito: "Tan delgado que se ve y entra al mar con un hombre encima. Qué oficio, de verdad.",
    kene: "Pensé en llevarme una tela así. Primero quiero saber quién la hizo y pagarle lo justo.",
    portada: "Me gustan esos peces. Le dan otra vida a un simple muro de barro.",
  },
  senorita: {
    interior: "Trabajo en Al Cubo, la tienda de computadoras. Quiero algo verde al lado de mi monitor.",
    sombra: "En la tienda no hay ventanas cerca de mi sitio. Me dijeron que ni las de sombra viven sin luz.",
    sol: "Estas no me sirven para la oficina: piden sol directo. Las miro para mi azotea.",
    suculentas: "Mi compañero tiene una junto al teclado. La riega solo cuando la tierra está seca del todo.",
    cactus: "Dicen que el cactus absorbe la radiación de la pantalla. Es mentira, pero se ve lindo.",
    frutales: "No sabía que la mazorca del cacao sale pegada al tronco. Parece puesta con goma.",
    medicinales: "Leí la etiqueta antes de tomarle foto. La uña de gato tiene ganchos de verdad.",
    aromaticas: "La hierbabuena para el té de la tarde. Corto una ramita, agua caliente y listo.",
    taller: "Ojo con el plato de la maceta. Cerca de un enchufe, prefiero vaciarlo siempre.",
    huerto: "Paso el día entre pantallas. Meter las manos en la tierra me cambia el humor.",
    chacra: "Fui en mi hora de almuerzo y volví con barro hasta las rodillas. Valió la pena.",
    caballito: "Ni un tornillo, ni un cable. Pura totora amarrada, y flota. Eso es ingeniería.",
    kene: "Mira cómo se repite y nunca se corta. Me recuerda a las pistas de una placa madre.",
    portada: "Los peces se repiten como en un tejido. En Chan Chan los muros están llenos de dibujos así.",
  },
  joven: {
    interior: "Trabajo aquí al lado, armando computadoras. Vengo por una planta que aguante mi escritorio.",
    sombra: "Me gustan las de hoja grande. De vez en cuando hay que pasarles un trapo: el polvo les tapa la luz.",
    sol: "Mi cuarto da al oeste y en la tarde quema. Creo que una de estas sí la hace.",
    suculentas: "Regla de mi jefa: si dudas entre regar o no regar, no riegues.",
    cactus: "Lento pero seguro. Algunos tardan años en dar su primera flor.",
    frutales: "Para mi azotea quiero el aguaymanto. Cabe en maceta y la fruta viene envuelta.",
    medicinales: "El achiote da el color del aderezo. Yo pensaba que salía de un sobre.",
    aromaticas: "Vivo solo y aprendí a cocinar. Con romero, hasta unas papas quedan de restaurante.",
    taller: "Una regadera de pico largo. Así el agua va a la tierra y no me moja las hojas.",
    huerto: "Nunca había visto una mata de papa. La flor es bonita, no me lo esperaba.",
    chacra: "Un compañero cosechó su propio maíz. Desde entonces no habla de otra cosa.",
    caballito: "Se seca, se gasta y se teje otro. Nada de plástico tirado en la playa.",
    kene: "Yo no puedo dibujar una línea recta. Y estas señoras hacen todo eso a pulso.",
    portada: "Barro, arena y paciencia. Con eso levantaron ciudades enteras en la costa.",
  },
};
const temaDe = (l: Lugar | null): Tema => (l && existe(l) ? producto(l).zona : ((l as Tema | null) ?? "interior"));
export const comenta = (q: Visita, l: Lugar | null): string => COMENTA[q][temaDe(l)];
export const notaDe = (l: Lugar | null): IdNota | null =>
  l === "caballito" || l === "kene" ? l : null;
