import type { IdPersona } from "@motor/vecinos";
import type { IdNota } from "./notas";
import { existe, producto, type Zona } from "./productos";

/** Quiénes están en el vivero. Son personajes; lo que cuentan de las plantas es cierto. */
export type { IdPersona };
/** Ante qué está parada una persona: un producto de las mesas, una pieza con historia o los andenes. */
export type Lugar = string;
export const PERSONAS: Record<IdPersona, { nombre: string; cargo: string }> = {
  asesora: { nombre: "Nelly", cargo: "Viverista" },
  cajero: { nombre: "Saúl", cargo: "Caja" },
  cliente: { nombre: "Adrián", cargo: "Busca su primera planta" },
  clienta: { nombre: "Julia", cargo: "Cuida su balcón" },
};
export const esPersona = (q: string): IdPersona | null => (q.startsWith("persona:") ? (q.slice(8) as IdPersona) : null);

type Tema = Zona | "canal" | "caballito" | "kene" | "andenes";
/** Lo que comenta cada cliente según lo que tiene delante. */
export const COMENTA: Record<"cliente" | "clienta", Record<Tema, string>> = {
  cliente: {
    interior: "Mi sala tiene luz, pero el sol no entra de frente. Me dijeron que para eso son las de esta mesa.",
    sombra: "Pensé que sombra era un rincón oscuro. No: es claridad sin sol directo. A oscuras no vive ninguna.",
    sol: "Estas piden varias horas de sol al día. Antes de llevar una voy a mirar cuántas le caen a mi ventana.",
    suculentas: "Guardan agua en las hojas. Por eso se riegan solo cuando la tierra ya se secó del todo.",
    cactus: "Se me murió uno y no fue de sed: lo regaba a cada rato. Con mucha agua se le pudre la raíz.",
    aromaticas: "Voy a empezar por aquí. Las uso en la cocina y, si corto las puntas, salen más ramas.",
    taller: "Siempre reviso que la maceta tenga hueco abajo. Si el agua no sale, la raíz se ahoga.",
    huerto: "Esto se cosecha allá al fondo, en el huerto. Siembras, riegas y te lo llevas.",
    chacra: "Eso se siembra en la chacra. Fui, abrí el surco con la lampa y me traje mi propia canasta.",
    canal: "Es como el canal de Cumbemayo, en Cajamarca. Con sus quiebres el agua baja despacio.",
    caballito: "Con esto se pesca en Huanchaco. Lo tejen con totora, que es una planta de agua.",
    kene: "Es kené, del pueblo shipibo-konibo. Yo pensé que era solo adorno y tiene mucho detrás.",
    andenes: "Son andenes. Con esas terrazas se siembra en la ladera sin que la lluvia se lleve la tierra.",
  },
  clienta: {
    interior: "Meto el dedo en la tierra hasta el nudillo. Si sale húmeda, espero. Así no riego de más.",
    sombra: "Estas las tengo donde llega claridad, lejos del sol de mediodía. Si les da de frente, se queman.",
    sol: "En mi balcón cae sol toda la tarde. Ahí las de esta mesa florecen y las de interior se me queman.",
    suculentas: "Si se estira y se pone pálida, le falta luz. La acerco a la ventana de a pocos.",
    cactus: "Las pongo en tierra que drene rápido, con bastante arena gruesa. La común guarda mucha agua.",
    aromaticas: "La hierbabuena va en su propia maceta. Si la juntas con otras, se adueña de todo.",
    taller: "Al cambiar de maceta subo solo un poco de tamaño. En una enorme la tierra tarda en secar.",
    huerto: "La papa se siembra de otra papa: un pedazo con sus ojos, y de ahí brota la mata.",
    chacra: "En la chacra hay tierra de costa, de sierra y de selva. En cada una se da algo distinto.",
    canal: "Me quedo un rato aquí por el sonido. Mira cómo el agua dobla en cada esquina.",
    caballito: "Le dicen caballito porque el pescador va montado encima, como a caballo.",
    kene: "Mi vecina borda uno así. Me contó que los dibujos se aprenden de madre a hija.",
    andenes: "Fíjate en la quinua: cuando la panoja cambia de color, ya casi está para cosechar.",
  },
};
const temaDe = (l: Lugar | null): Tema => (l && existe(l) ? producto(l).zona : ((l as Tema | null) ?? "interior"));
export const comenta = (q: "cliente" | "clienta", l: Lugar | null): string => COMENTA[q][temaDe(l)];
export const notaDe = (l: Lugar | null): IdNota | null =>
  l === "canal" || l === "caballito" || l === "kene" ? l : null;
