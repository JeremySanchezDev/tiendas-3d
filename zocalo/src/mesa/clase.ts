import { consumo, una } from "../datos/compat";
import { type Categoria, producto } from "../datos/productos";

/** El equipo que se arma en la clase: uno equilibrado, con una pieza de cada tipo. */
export const PRACTICA: readonly string[] = [
  "kuntur-5",
  "pacha-b65m",
  "yachay-d5-32",
  "yachay-m2-1",
  "wayra-torre",
  "qori-650",
  "inti-60",
  "rumi-m",
];
const L = PRACTICA.map(producto);

/** Desde dónde se mira en cada momento. Las medidas están en escena/leccion.ts. */
export type Vista =
  | "inicio"
  | "zocalo"
  | "ranuras"
  | "abajo"
  | "armar"
  | "tapa"
  | "placa"
  | "fondo"
  | "pasar"
  | "gabinete"
  | "base"
  | "lado"
  | "corriente"
  | "tarjeta"
  | "atras"
  | "boton"
  | "prendida";
export type Cable = "atx" | "eps" | "monitor";
export interface Opcion {
  readonly id: string;
  /** qué es, para quien no lo ve */ readonly nombre: string;
  /** por qué no. Sin esto, es la respuesta */ readonly no?: string;
}
interface Comun {
  /** lo que hay que hacer */ readonly pide: string;
  /** lo que se aprende al hacerlo */ readonly si: string;
  readonly vista: Vista;
}
export type Tarea = Comun &
  (
    | {
        readonly t: "toca";
        readonly puntos: readonly Opcion[];
        /** al acertar uno, cuando falta otro */ readonly falta?: string;
        /** cable que se tiende al acertar */ readonly cable?: Cable;
        /** es una acción y no una pregunta: no cuenta en el puntaje */ readonly libre?: true;
      }
    | { readonly t: "elige"; readonly opciones: readonly Opcion[] }
    | { readonly t: "pon"; readonly cat: Categoria }
  );
export interface Paso {
  readonly id: string;
  readonly titulo: string;
  readonly que: string;
  readonly tareas: readonly Tarea[];
  /** cómo se ve al terminar */ readonly fin: Vista;
  /** el cuidado que hay que tener */ readonly ojo: string;
  /** lo mismo, para leer con las piezas en la mano */ readonly guia: readonly string[];
}

const NO_TRIANGULO = "Ahí no hay triángulo. Es pequeño, dorado y está en una sola esquina.",
  NO_RANURA = "Esa queda libre por ahora. Se empieza por la segunda y se deja una ranura vacía entre los dos módulos.";
const X16: Opcion = { id: "x16", nombre: "Ranura larga de arriba" },
  EPS: Opcion = { id: "eps", nombre: "Conector pequeño de arriba, junto al procesador" },
  SATA: Opcion = { id: "sata", nombre: "Conectores de abajo, en el borde derecho" },
  USB: Opcion = {
    id: "usb3",
    nombre: "Conector azul del borde derecho",
    no: "Ahí van los puertos USB del frente del gabinete.",
  };

export const PASOS: readonly Paso[] = [
  {
    id: "antes",
    fin: "inicio",
    titulo: "Antes de empezar",
    que: "Trabaja en una mesa despejada, de pie sobre un piso sin alfombra y con todo desenchufado. Tu ropa junta electricidad estática, y una chispa que ni sientes puede dañar un chip.",
    tareas: [
      {
        t: "toca",
        libre: true,
        vista: "inicio",
        pide: "Toca el metal del gabinete para descargarte.",
        puntos: [{ id: "metal", nombre: "Metal del gabinete" }],
        si: "Listo. Repítelo cada vez que vuelvas a la mesa.",
      },
    ],
    ojo: "Si tu piso tiene alfombra, usa una pulsera antiestática.",
    guia: [
      "Despeja una mesa amplia y trabaja de pie, sobre un piso sin alfombra.",
      "Deja todo desenchufado hasta el final.",
      "Toca el metal del gabinete antes de tomar una pieza y cada vez que vuelvas a la mesa.",
      "Ten a la mano un destornillador de estrella y el manual de la placa.",
    ],
  },
  {
    id: "cpu",
    fin: "zocalo",
    titulo: "El procesador",
    que: "Es el cerebro de la computadora. Solo entra de una forma: el triángulo dorado de su esquina va con el del zócalo.",
    tareas: [
      {
        t: "toca",
        vista: "zocalo",
        pide: "Toca la esquina del zócalo que tiene el triángulo.",
        puntos: [
          { id: "zoc-ai", nombre: "Esquina de arriba a la izquierda", no: NO_TRIANGULO },
          { id: "zoc-ad", nombre: "Esquina de arriba a la derecha", no: NO_TRIANGULO },
          { id: "zoc-bi", nombre: "Esquina de abajo a la izquierda" },
          { id: "zoc-bd", nombre: "Esquina de abajo a la derecha", no: NO_TRIANGULO },
        ],
        si: "Esa es: triángulo con triángulo.",
      },
      {
        t: "pon",
        cat: "cpu",
        vista: "armar",
        pide: "Lleva el procesador al zócalo.",
        si: "Se apoya solo, sin empujar. Después bajas el marco y la palanca, que sí pone resistencia.",
      },
    ],
    ojo: "Si no entra, no lo fuerces. Revisa los triángulos: los contactos del zócalo se doblan con facilidad.",
    guia: [
      "Levanta la palanca y abre el marco del zócalo.",
      "Toma el procesador por los bordes, sin tocar sus contactos.",
      "Haz coincidir su triángulo con el del zócalo y apóyalo. No se empuja.",
      "Baja el marco y la palanca. Es normal que la palanca cueste un poco.",
    ],
  },
  {
    id: "ram",
    fin: "ranuras",
    titulo: "La memoria",
    que: "Guarda lo que usas en este momento. Con dos módulos, la placa lee de los dos a la vez, pero solo si van en las ranuras correctas.",
    tareas: [
      {
        t: "toca",
        vista: "ranuras",
        pide: "Toca las dos ranuras que usarías.",
        puntos: [
          { id: "ram-1", nombre: "Primera ranura, la más cercana al procesador", no: NO_RANURA },
          { id: "ram-2", nombre: "Segunda ranura" },
          { id: "ram-3", nombre: "Tercera ranura", no: NO_RANURA },
          { id: "ram-4", nombre: "Cuarta ranura, la más lejana" },
        ],
        falta: "Esa sí. Falta la otra.",
        si: "La segunda y la cuarta, contando desde el procesador. Es lo habitual con cuatro ranuras; el manual de tu placa lo confirma.",
      },
      {
        t: "pon",
        cat: "ram",
        vista: "armar",
        pide: "Lleva la memoria a la placa.",
        si: "Se empuja parejo, de los dos lados, hasta oír el clic.",
      },
    ],
    ojo: "La muesca no está al centro. Si el módulo no baja, dale la vuelta.",
    guia: [
      "Con dos módulos, usa la segunda y la cuarta ranura contando desde el procesador. Confírmalo en el manual.",
      "Abre los seguros de esas ranuras.",
      "Alinea la muesca del módulo con la de la ranura.",
      "Empuja parejo, de los dos lados, hasta oír el clic.",
    ],
  },
  {
    id: "disco",
    fin: "abajo",
    titulo: "El disco",
    que: "Aquí viven Windows, tus programas y tus archivos. Este es un M.2: una tarjetita que va directo en la placa, sin cables.",
    tareas: [
      {
        t: "toca",
        vista: "abajo",
        pide: "Toca la ranura del disco.",
        puntos: [
          { id: "m2", nombre: "Ranura angosta, debajo del procesador" },
          { ...X16, nombre: "Ranura larga", no: "Esa, la larga, es para la tarjeta gráfica." },
          { ...SATA, no: "Ahí se enchufan los discos con cable, los SATA." },
        ],
        si: "Esa: es angosta y al otro extremo tiene su tornillo.",
      },
      {
        t: "pon",
        cat: "disco",
        vista: "armar",
        pide: "Lleva el disco a su ranura.",
        si: "Entra inclinado, se baja y se sujeta con su tornillo.",
      },
    ],
    ojo: "El tornillo es diminuto. Quítalo antes de poner el disco y déjalo a la vista.",
    guia: [
      "Quita el tornillito del extremo de la ranura M.2 y déjalo a la vista.",
      "Mete el disco inclinado, hasta el fondo.",
      "Bájalo y ponle su tornillo, sin apretar de más.",
      "Si tu placa trae una tapa de metal para el disco, va encima al final.",
    ],
  },
  {
    id: "frio",
    fin: "placa",
    titulo: "La pasta y el disipador",
    que: "El disipador se lleva el calor del procesador. La pasta térmica llena los huecos, tan pequeños que no se ven, que quedan entre los dos.",
    tareas: [
      {
        t: "elige",
        vista: "tapa",
        pide: "¿Cuánta pasta pones?",
        opciones: [
          { id: "nada", nombre: "Nada", no: "Sin pasta queda aire en medio y el calor no pasa bien." },
          { id: "punto", nombre: "Un punto como un grano de arroz" },
          {
            id: "mucha",
            nombre: "Toda la tapa, bien cargada",
            no: "Demasiada: se desborda por los lados y enfría peor.",
          },
        ],
        si: "Con eso alcanza: al apretar el disipador, se reparte sola.",
      },
      {
        t: "pon",
        cat: "frio",
        vista: "placa",
        pide: "Lleva el disipador al procesador.",
        si: "Ajusta sus tornillos en cruz y de a pocos. Su ventilador se conecta donde dice CPU_FAN.",
      },
    ],
    ojo: "Quita antes la lámina de plástico de su base. Y si ya trae pasta, no pongas más.",
    guia: [
      "Quita la lámina de plástico de la base del disipador.",
      "Si no trae pasta, pon al centro un punto como un grano de arroz. Algunas marcas piden varios puntos: sigue su guía.",
      "Apoya el disipador y ajusta sus tornillos en cruz, de a pocos.",
      "Conecta su ventilador donde dice CPU_FAN.",
    ],
  },
  {
    id: "placa",
    fin: "gabinete",
    titulo: "La placa, al gabinete",
    que: "Si la placa toca el fondo de metal, hace cortocircuito. Por eso va un poco levantada.",
    tareas: [
      {
        t: "toca",
        vista: "fondo",
        pide: "Toca lo que la mantiene levantada.",
        puntos: [
          { id: "separador", nombre: "Pieza dorada del fondo" },
          {
            id: "goma",
            nombre: "Hueco con borde de goma",
            no: "Por ahí pasan los cables hacia atrás, para que no estorben.",
          },
          { id: "tabique", nombre: "Pared de metal", no: "Esa pared separa la fuente de lo demás." },
        ],
        si: "Son los separadores: uno debajo de cada agujero de la placa, ni más ni menos.",
      },
      {
        t: "pon",
        cat: "placa",
        vista: "pasar",
        pide: "Lleva la placa al gabinete.",
        si: "Pon todos los tornillos sin apretar y recién después ajústalos.",
      },
    ],
    ojo: "Si la chapa de los puertos viene suelta, va antes que la placa. Cuidado: tiene filo.",
    guia: [
      "Revisa que haya un separador debajo de cada agujero de la placa y ninguno de más.",
      "Si la chapa de los puertos viene suelta, encájala primero, por dentro. Cuidado con sus bordes.",
      "Baja la placa hasta que sus puertos asomen por la chapa.",
      "Pon todos los tornillos sin apretar y después ajústalos.",
    ],
  },
  {
    id: "fuente",
    fin: "gabinete",
    titulo: "La fuente de poder",
    que: `Cambia la corriente de la pared por la que usan las piezas. Esta da ${una(L, "fuente")!.vatios} W y el equipo pide hasta ${consumo(L)}: trabaja con holgura.`,
    tareas: [
      {
        t: "toca",
        vista: "base",
        pide: "Toca hacia dónde tiene que mirar su ventilador.",
        puntos: [
          { id: "rejilla", nombre: "Rejilla de la base" },
          {
            id: "adentro",
            nombre: "Interior del gabinete",
            no: "Ahí respiraría el aire que ya calentó la tarjeta gráfica.",
          },
          { id: "frente", nombre: "Frente del gabinete", no: "Por el frente entra el aire para las demás piezas." },
        ],
        si: "Hacia la rejilla, para que tome aire fresco de afuera.",
      },
      {
        t: "pon",
        cat: "fuente",
        vista: "lado",
        pide: "Lleva la fuente a su lugar.",
        si: "Se sujeta por atrás con cuatro tornillos.",
      },
    ],
    ojo: "Nunca abras la fuente: aun desenchufada, guarda una carga que puede matar.",
    guia: [
      "Comprueba que la fuente dé más vatios de los que pide tu equipo.",
      "Ponla con su ventilador hacia la rejilla del gabinete.",
      "Sujétala por atrás con sus cuatro tornillos.",
      "Nunca la abras: aun desenchufada, guarda una carga que puede matar.",
    ],
  },
  {
    id: "cables",
    fin: "corriente",
    titulo: "Los cables",
    que: "De la fuente salen dos que no pueden faltar. El más ancho, de 24 pines, alimenta la placa.",
    tareas: [
      {
        t: "toca",
        cable: "atx",
        vista: "corriente",
        pide: "Toca dónde se enchufa el de 24 pines.",
        puntos: [
          { id: "atx", nombre: "Conector largo del borde derecho" },
          { ...EPS, no: "Ese es para el de 8 pines, el del procesador. Ya le toca." },
          USB,
        ],
        si: "Ese. Entra hasta que su seguro hace clic.",
      },
      {
        t: "toca",
        cable: "eps",
        vista: "corriente",
        pide: "Toca dónde se enchufa el de 8 pines, que alimenta al procesador.",
        puntos: [EPS, USB, { ...SATA, no: "Ahí van los datos de los discos SATA." }],
        si: "Arriba, junto al procesador. Quedan los pequeños, como el del botón de encendido: la placa los tiene rotulados.",
      },
    ],
    ojo: "Si al encender giran los ventiladores pero no hay imagen, revisa este cable y la memoria.",
    guia: [
      "Enchufa el de 24 pines en el borde de la placa, hasta que su seguro haga clic.",
      "Enchufa el de 8 pines arriba, junto al procesador.",
      "Conecta los pequeños donde lo indica la placa: botón de encendido, USB y audio del frente, y ventiladores.",
      "Pasa por detrás lo que sobre, para que el aire corra.",
    ],
  },
  {
    id: "gpu",
    fin: "gabinete",
    titulo: "La tarjeta gráfica",
    que: "Dibuja todo lo que ves en la pantalla. Es la que más cuenta para jugar, y también ayuda en video y 3D.",
    tareas: [
      {
        t: "toca",
        vista: "tarjeta",
        pide: "Toca la ranura donde va.",
        puntos: [
          X16,
          { id: "x1", nombre: "Ranura corta", no: "Muy corta: ahí van tarjetas pequeñas, como una de red." },
          {
            id: "x16b",
            nombre: "Ranura larga de abajo",
            no: "Entraría, pero en muchas placas esa ranura trabaja más lento.",
          },
        ],
        si: "La larga de arriba, la más cercana al procesador.",
      },
      {
        t: "pon",
        cat: "gpu",
        vista: "lado",
        pide: "Lleva la tarjeta a su ranura.",
        si: "Se empuja hasta oír el clic, se sujeta con sus tornillos y se enchufa su cable, si lo lleva.",
      },
    ],
    ojo: "Antes se quitan las tapitas de metal que va a ocupar, en la parte de atrás del gabinete.",
    guia: [
      "Quita las tapitas de metal de atrás que va a ocupar la tarjeta.",
      "Ponla en la ranura larga de arriba y empuja hasta oír el clic.",
      "Sujétala al gabinete con sus tornillos: pesa.",
      "Enchufa su cable de corriente, si lo lleva.",
    ],
  },
  {
    id: "encender",
    fin: "prendida",
    titulo: "El primer encendido",
    que: "Se cierra el gabinete, se enchufa y se prende el interruptor de la fuente, que está atrás. Falta el monitor.",
    tareas: [
      {
        t: "toca",
        cable: "monitor",
        vista: "atras",
        pide: "Toca dónde va el cable del monitor.",
        puntos: [
          { id: "video", nombre: "Salida de video de la tarjeta gráfica" },
          {
            id: "video-placa",
            nombre: "Salida de video de la placa",
            no: "Esa es de la placa: usarías los gráficos del procesador y no tu tarjeta.",
          },
          { id: "audio", nombre: "Tomas redondas de audio", no: "Esas son para los parlantes y el micrófono." },
        ],
        si: "En la tarjeta gráfica, que es la que dibuja.",
      },
      {
        t: "toca",
        libre: true,
        vista: "boton",
        pide: "Toca el botón de encendido.",
        puntos: [{ id: "boton", nombre: "Botón de encendido" }],
        si: "¡Encendió! Ahora entra a la BIOS, mira que estén el procesador, la memoria y el disco, e instala Windows desde un USB.",
      },
    ],
    ojo: "¿No da imagen? Suele ser un cable mal puesto o la memoria.",
    guia: [
      "Cierra el gabinete y conecta el monitor a la tarjeta gráfica, no a la placa.",
      "Enchufa la computadora y prende el interruptor de atrás de la fuente.",
      "Enciende y entra a la BIOS: deben aparecer el procesador, la memoria y el disco.",
      "Instala Windows desde un USB.",
    ],
  },
];
/** Qué mirar si la computadora no prende o no da imagen, en este orden. */
export const NO_ENCIENDE: readonly string[] = [
  "Que el interruptor de atrás de la fuente esté prendido.",
  "Que el cable de 24 pines y el de 8 pines estén metidos hasta el fondo.",
  "La memoria: sácala y vuelve a ponerla hasta el clic. Prueba también con un solo módulo.",
  "Que el monitor esté conectado a la tarjeta gráfica y no a la placa.",
];
export const FUENTES: readonly (readonly [string, string])[] = [
  [
    "Intel, cómo armar una PC",
    "https://www.intel.com/content/www/us/en/gaming/resources/how-to-build-a-gaming-pc.html",
  ],
  ["ASUS, cuando no hay imagen", "https://www.asus.com/global/support/faq/1042632/"],
  [
    "Corsair, ranuras de memoria",
    "https://www.corsair.com/us/en/explorer/diy-builder/memory/which-ram-slots-should-i-use/",
  ],
  [
    "Corsair, por qué no abrir la fuente",
    "https://www.corsair.com/br/en/explorer/diy-builder/power-supply-units/can-i-open-up-my-power-supply/",
  ],
  [
    "Noctua, cuánta pasta térmica",
    "https://www.noctua.at/en/support/faqs/how-should-i-apply-the-nt-h1-or-nt-h2-thermal-paste-on-the-cpu-and-how-can-i-remove-it",
  ],
];

/** Por dónde va la persona. Todo lo demás (piezas puestas, cables, a dónde se mira) sale de aquí. */
export interface Avance {
  /** el paso en curso; PASOS.length al terminar */ readonly paso: number;
  /** la tarea en curso; tantas como tenga el paso cuando ya está hecho */ readonly tarea: number;
  /** en esta tarea: lo que ya acertó, lo que falló y lo último que respondió */ readonly van: readonly string[];
  readonly mal: readonly string[];
  readonly ultimo: string | null;
  /** preguntas respondidas: si acertó a la primera */ readonly notas: Readonly<Record<string, boolean>>;
}
export const EMPIEZA: Avance = { paso: 0, tarea: 0, van: [], mal: [], ultimo: null, notas: {} };
export const fin = (a: Avance): boolean => a.paso >= PASOS.length;
export const pasoDe = (a: Avance): Paso | null => PASOS[a.paso] ?? null;
export const tareaDe = (a: Avance): Tarea | null => pasoDe(a)?.tareas[a.tarea] ?? null;
/** El paso está completo y solo queda leer y seguir. */
export const hecho = (a: Avance): boolean => !fin(a) && !tareaDe(a);
const opciones = (t: Tarea | null): readonly Opcion[] =>
  t?.t === "toca" ? t.puntos : t?.t === "elige" ? t.opciones : [];
const cuenta = (t: Tarea): boolean => t.t === "elige" || (t.t === "toca" && !t.libre);
const limpia = { van: [], mal: [], ultimo: null } as const;
const avanza = (a: Avance): Avance => ({ ...a, ...limpia, tarea: a.tarea + 1 });

/** Tocó un punto o eligió una opción. */
export function responder(a: Avance, id: string): Avance {
  const t = tareaDe(a),
    O = opciones(t),
    o = O.find((x) => x.id === id);
  if (!t || !o || a.van.includes(id)) return a;
  const k = `${a.paso}.${a.tarea}`,
    nota = (si: boolean): Avance["notas"] => (cuenta(t) && !(k in a.notas) ? { ...a.notas, [k]: si } : a.notas);
  if (o.no) return { ...a, mal: a.mal.includes(id) ? a.mal : [...a.mal, id], ultimo: id, notas: nota(false) };
  const van = [...a.van, id];
  return O.every((x) => x.no || van.includes(x.id)) ? avanza({ ...a, notas: nota(true) }) : { ...a, van, ultimo: id };
}
/** Puso una pieza en su hueco. */
export function puso(a: Avance, cat: Categoria): Avance {
  const t = tareaDe(a);
  return t?.t === "pon" && t.cat === cat ? avanza(a) : a;
}
export const seguir = (a: Avance): Avance => (hecho(a) ? { ...a, ...limpia, paso: a.paso + 1, tarea: 0 } : a);
/** Vuelve al comienzo de este paso; si ya estaba ahí, al del anterior. */
export function volver(a: Avance): Avance {
  const p = a.tarea || a.van.length || a.mal.length ? a.paso : a.paso - 1;
  return p < 0 ? a : { ...a, ...limpia, paso: Math.min(p, PASOS.length - 1), tarea: 0 };
}
/** [a la primera, preguntas en total] */
export const aciertos = (a: Avance): [number, number] => [
  Object.values(a.notas).filter(Boolean).length,
  PASOS.reduce((n, p) => n + p.tareas.filter(cuenta).length, 0),
];

export interface Dicho {
  /** explicación, o lo que se acaba de aprender */ texto: string;
  bien: boolean;
  /** lo que toca hacer; null si ya no queda nada en este paso */ pide: string | null;
  /** por qué no era eso */ no: string | null;
}
/** Lo que se lee ahora mismo. */
export function dice(a: Avance): Dicho {
  const p = pasoDe(a);
  if (!p) return { texto: "", bien: true, pide: null, no: null };
  const t = tareaDe(a),
    previa = p.tareas[a.tarea - 1],
    ult = opciones(t).find((o) => o.id === a.ultimo),
    falta = t?.t === "toca" && a.van.length ? t.falta : undefined;
  return { texto: falta ?? previa?.si ?? p.que, bien: !!(falta ?? previa), pide: t?.pide ?? null, no: ult?.no ?? null };
}

/** Cómo tiene que estar la mesa. */
export interface Escena {
  readonly paso: number;
  readonly titulo: string;
  readonly vista: Vista;
  readonly puntos: readonly string[];
  /** la pieza que toca poner */ readonly pon: Categoria | null;
  /** en el orden en que se pusieron */ readonly puestas: readonly Categoria[];
  readonly cables: readonly Cable[];
  /** pasta sobre el procesador: nada, un punto o demasiada */ readonly pasta: 0 | 1 | 2;
  readonly cerrada: boolean;
  readonly prendida: boolean;
}
export function escenaDe(a: Avance): Escena {
  const p = pasoDe(a),
    t = tareaDe(a),
    puestas: Categoria[] = [],
    cables: Cable[] = [];
  let pasta: Escena["pasta"] = 0,
    prendida = false;
  PASOS.slice(0, a.paso + 1).forEach((q, i) =>
    q.tareas.slice(0, i < a.paso ? undefined : a.tarea).forEach((x) => {
      if (x.t === "pon") puestas.push(x.cat);
      else if (x.t === "elige") pasta = 1;
      else if (x.cable) cables.push(x.cable);
      if (x.t === "toca" && x.puntos[0]!.id === "boton") prendida = true;
    }),
  );
  if (t?.t === "elige" && a.ultimo === "mucha") pasta = 2;
  const q = p ?? PASOS.at(-1)!;
  return {
    paso: Math.min(a.paso, PASOS.length - 1),
    titulo: q.titulo,
    vista: t?.vista ?? q.fin,
    puntos: t?.t === "toca" ? t.puntos.map((o) => o.id) : [],
    pon: t?.t === "pon" ? t.cat : null,
    puestas,
    cables,
    pasta,
    cerrada: a.paso >= PASOS.findIndex((q) => q.id === "encender"),
    prendida,
  };
}

/** Lo guardado en este navegador, si todavía tiene sentido. Se retoma al comienzo del paso. */
export function revivir(j: unknown): Avance | null {
  const o = j as Partial<Avance> | null;
  if (!o || typeof o !== "object" || !Number.isInteger(o.paso) || o.paso! < 0 || o.paso! > PASOS.length) return null;
  const notas: Record<string, boolean> = {};
  for (const [k, v] of Object.entries(o.notas ?? {})) {
    const [p, t] = k.split(".").map(Number),
      q = PASOS[p!]?.tareas[t!];
    if (typeof v === "boolean" && q && cuenta(q)) notas[k] = v;
  }
  return { ...EMPIEZA, paso: o.paso!, notas };
}
/** ¿Hay algo a medias que valga la pena retomar? */
export const empezada = (a: Avance | null): a is Avance => !!a && a.paso > 0 && !fin(a);
