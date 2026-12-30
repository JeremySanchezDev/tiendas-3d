import { type Dato, Saberes, type Voz } from "@motor/saberes";
import { soles } from "@motor/dinero";
import { PIEZAS, TIERRAS } from "./chacra";
import { malesDe, nombreDe, remedio, SABERES as FICHAS, TRUCO } from "./conocer";
import { NOTAS } from "./notas";
import { ENVIO, GRATIS_DESDE } from "./pedido";
import type { IdPersona } from "./personas";
import { PRECIOS_DE } from "./precios";
import { CULTIVOS } from "../huerto/parcela";
import { LUCES, MASCOTAS, type Producto, PRODUCTOS, ZONAS } from "./productos";

const d = (de: string, temas: string, texto: string): Dato => ({ de, temas, texto });
const punto = (t: string): string => (/[.!?]$/.test(t) ? t : `${t}.`);
const PREGUNTAN = {
  sed: "poca agua sed seca arrugada caida",
  ahogo: "mucha agua ahogada amarilla amarillas podrida blanda exceso",
  sol: "quemada manchas marrones mucho sol",
  sombra: "poca luz estirada palida oscuro",
} as const;
const dePlanta = (p: Producto): Dato[] => {
  const de = `${p.nombre} ${p.cientifico ?? ""} ${p.busca ?? ""}`,
    L = [
      d(de, "cuentas general", `${p.nombre}: ${p.intro} ${p.consejo}`),
      d(
        de,
        "precio cuesta costo vale soles",
        `${p.nombre} está a ${soles(p.precio)}. Es un precio de referencia de ${PRECIOS_DE}: en un vivero puede variar.`,
      ),
    ];
  if (p.riego)
    L.push(
      d(
        de,
        "riego regar riega regarla agua dias semana frecuencia",
        `${p.nombre}: ${punto(p.riegoTexto ?? `cada ${p.riego} días, más o menos`)} Antes de regar, prueba la tierra con el dedo.`,
      ),
    );
  if (p.luz)
    L.push(
      d(de, "luz sol sombra ventana ubicar poner lugar", `${p.nombre}: ${punto(p.luzTexto ?? LUCES[p.luz].nombre)}`),
    );
  if (p.mascotas)
    L.push(
      d(
        de,
        "mascota perro gato toxica venenosa segura espinas",
        `${p.nombre}: ${punto(MASCOTAS[p.mascotas])} ${p.mascotasTexto ? punto(p.mascotasTexto) : ""}`.trim(),
      ),
    );
  if (p.luz)
    for (const m of malesDe(p)) {
      const r = remedio(p.id, m.id);
      L.push(d(de, `enferma problema mal ${PREGUNTAN[m.id]}`, `${m.nombre} en ${p.nombre}: ${r.ves[0]} ${r.hacer}`));
    }
  return L;
};
const enSoles = (L: Producto[]): string => L.map((p) => `${p.nombre.toLowerCase()} (${soles(p.precio)})`).join(", ");
const VIVAS = PRODUCTOS.filter((p) => p.luz),
  FACILES = VIVAS.filter((p) => p.atencion === 1),
  SEGURAS = VIVAS.filter((p) => p.mascotas === "segura"),
  BARATAS = [...VIVAS].sort((a, b) => a.precio - b.precio).slice(0, 4);
const CONCEPTOS: Dato[] = [
  d("riego", "regar cada dias cuando agua frecuencia dedo", TRUCO),
  d(
    "hojas amarillas",
    "planta enferma caen caidas amarillas tristes amarillean problema",
    "Lo más común es agua de más. Toca la tierra: si está mojada, deja de regar, vacía el plato y corta las hojas amarillas, que ya no reverdecen.",
  ),
  d(
    "trasplante trasplantar maceta",
    "cambiar plantar pasar grande tamaño raices cuando",
    "Cuando las raíces asoman por abajo, pásala a una maceta apenas más ancha, con hueco para que salga el agua. Ponle tierra nueva alrededor, sin enterrar el tallo, y riégala.",
  ),
  d(
    "tierra sustrato",
    "cual drenaje arena cactus preparar mezcla",
    "Para la mayoría sirve el sustrato universal. Para cactus y suculentas mézclalo con bastante arena gruesa, así el agua pasa rápido.",
  ),
  d(
    "primera planta principiante",
    "facil empezar resistente olvido novato recomiendas dura",
    `Las que más olvidos perdonan aquí: ${enSoles(FACILES.slice(0, 5))}.`,
  ),
  d(
    "mascotas perro gato",
    "segura seguras toxicas plantas casa cuales",
    `Seguras para perros y gatos: ${SEGURAS.map((p) => p.nombre.toLowerCase()).join(", ")}. Igual conviene que no las muerdan.`,
  ),
  d("baratas economicas", "precio menos cuesta plantas barata", `Las de menor precio: ${enSoles(BARATAS)}.`),
  d(
    "abono fertilizante",
    "abonar nutrir comida cuando",
    "Se abona cuando la planta está creciendo, y poco: siempre con la tierra húmeda y menos de lo que diga el envase. Una planta recién trasplantada o enferma puede esperar.",
  ),
  d(
    "plaga bichos cochinilla pulgon",
    "insectos hormigas blanco pegajoso hojas",
    "Aparta la planta de las demás y mira debajo de las hojas. Si son pocos, quítalos con un paño y agua con un poco de jabón, y repite en unos días.",
  ),
  d(
    "esqueje reproducir multiplicar",
    "sacar hijos cortar enraizar propagar",
    "Muchas salen de un tallo cortado. El potus es el más fácil: corta bajo un nudo, ponlo en agua y en unas semanas da raíces.",
  ),
  d(
    "huerto sembrar cosechar",
    "papa maiz quinua aji aguaymanto semilla bancal como",
    "En el bancal del fondo aflojas la tierra, siembras, riegas y esperas. Aquí el tiempo corre más rápido que en una chacra de verdad.",
  ),
  d(
    "chacra campo campesino",
    "sembrar cosechar costa sierra selva provincia lima caminar tierra surcos comprar cosecha",
    "Con el botón Chacra sales al campo: caminas sobre la tierra, abres el hoyo con la lampa, siembras, riegas por surcos y cosechas. La canasta va a tu carretilla y se paga en la caja.",
  ),
  ...TIERRAS.map((t) =>
    d(
      `chacra ${t.nombre} ${t.lugar}`,
      "que se siembra cultivos tierra region",
      `${t.nombre}, ${t.lugar}: ${t.dice} Se siembra ${t.cultivos.map((c) => CULTIVOS[c].nombre.toLowerCase()).join(", ")}.`,
    ),
  ),
  ...Object.values(PIEZAS).map((p) =>
    d(`${p.titulo} ${p.lugar}`, `${p.tierra} chacra cultura historia`, p.parrafos.join(" ")),
  ),
  d(
    "podar poda",
    "cortar ramas puntas aromaticas flores secas",
    "Corta con tijera limpia, justo encima de un nudo. A las aromáticas les hace bien: si les cortas las puntas, sacan más ramas.",
  ),
  d(
    "precios",
    "reales cambian actualizados referencia soles fecha",
    `Son precios de referencia en soles, de ${PRECIOS_DE}, y varios son estimados. En cada vivero cambian con el tamaño y la temporada.`,
  ),
  d(
    "pago yape plin tarjeta transferencia",
    "pagar metodos banco efectivo aceptan",
    "En la caja se elige Yape, Plin, tarjeta, transferencia o pagar al recibir. Es una práctica: no se cobra nada.",
  ),
  d(
    "raiz cuadrada nombre vivero tienda",
    "llama letrero logo significa brote",
    "El vivero se llama Raíz Cuadrada: raíz por las plantas, y en el letrero la raíz de los cuadernos, con un brote encima.",
  ),
  d(
    "envio recojo entrega",
    "delivery domicilio cuesta demora",
    `Puedes recoger el pedido o pedir envío por ${soles(ENVIO)}, gratis desde ${soles(GRATIS_DESDE)}. Todo es de práctica.`,
  ),
];
const DATOS: Dato[] = [
  ...CONCEPTOS,
  ...Object.values(NOTAS).map((n) =>
    d(`${n.placa} ${n.lugar}`, `${n.region} cultura historia instrumento`, n.parrafos.join(" ")),
  ),
  ...Object.entries(ZONAS).map(([z, nombre]) => {
    const L = PRODUCTOS.filter((p) => p.zona === z);
    return d(nombre, "cuales opciones hay venden recomiendas", `En ${nombre.toLowerCase()} hay ${enSoles(L)}.`);
  }),
  ...FICHAS.flatMap((s) =>
    s.partes.map((p) =>
      d(
        nombreDe(s.id),
        `${p.titulo} ${p.id ? "" : "origen viene pais historia nativa"}`,
        `${nombreDe(s.id)}. ${p.id ? `${punto(p.titulo)} ` : ""}${p.texto}`,
      ),
    ),
  ),
  ...PRODUCTOS.flatMap(dePlanta),
];
export const SABERES = new Saberes(DATOS);

const TEMAS = "de plantas, de cómo se cuidan o de lo que ves en el vivero";
export const VOCES: Record<IdPersona, Voz> = {
  asesora: {
    soy: "Soy Nelly, la viverista: un personaje de este vivero. Te ayudo a conocer las plantas y a cuidarlas.",
    vida: "Alegre y cariñosa. Creciste ayudando a tu abuela en su chacra de Cajamarca, les pones nombre a tus plantas y te encantan el café y los huainos.",
    nose: `Eso no lo sé. Pregúntame ${TEMAS}.`,
    cansa: "Uf, regué todo el vivero y estoy molida. Te respondo cortito.",
  },
  cajero: {
    soy: "Soy el cajero, un personaje de este vivero. Te cuento de precios, pagos y envíos.",
    vida: "Tranquilo y bromista. Eres hincha del fútbol, tomas emoliente por las mañanas y tu suculenta de la caja se llama Vuelto.",
    nose: `Ahí no te puedo ayudar. Pregúntame ${TEMAS}.`,
    cansa: "Perdona, vengo de cargar macetas y ando corto de aire. Voy al grano.",
  },
  cliente: {
    soy: "Soy un cliente, un personaje de este vivero. Busco mi primera planta y algo he aprendido.",
    vida: "Curioso y algo despistado. Te acabas de mudar solo, cocinas a medias y ya se te murió un cactus por regarlo de más.",
    nose: `Uy, de eso no sé. Si es ${TEMAS}, quizá sí.`,
    cansa: "Ya me mareé de tanto mirar plantas. Te digo lo que recuerdo.",
  },
  clienta: {
    soy: "Soy una clienta, un personaje de este vivero. Tengo el balcón lleno de macetas.",
    vida: "Conversadora y detallista. Pasas las tardes en tu balcón con música criolla y tu gata Canela, que duerme entre las macetas.",
    nose: `De eso no sabría decirte. Pregúntame ${TEMAS}.`,
    cansa: "Me quedé pensando en mis macetas y me distraje. Te cuento lo que sé.",
  },
  senor: {
    soy: "Soy un cliente, un personaje de este vivero. Estoy arreglando mi patio con mis propias manos.",
    vida: "Práctico y de pocas palabras, con humor seco. Eres jubilado, arreglas todo tú mismo y los domingos preparas parrilla en el patio que estás plantando.",
    nose: `De eso no sé, para qué le voy a mentir. Pregúnteme ${TEMAS}.`,
    cansa: "Déjeme tomar aire, que vengo de cargar tierra. Le digo lo que sé.",
  },
  senora: {
    soy: "Soy una clienta, un personaje de este vivero. Busco un regalo para mi hija, que recién se muda.",
    vida: "Risueña y observadora. Tienes tres nietos, te gusta regalar cosas que duren y siempre encuentras con quién conversar.",
    nose: `Ay, eso no lo sé. Si me preguntas ${TEMAS}, conversamos.`,
    cansa: "Se me fue el hilo pensando en el regalo. Te cuento lo que recuerdo.",
  },
  senorita: {
    soy: "Soy un personaje: trabajo en Al Cubo, la tienda de computadoras, y vengo por una planta para mi escritorio.",
    vida: "Despierta y bromista. Asesoras en una tienda de computadoras, juegas en línea por las noches y quieres llenar de verde tu escritorio.",
    nose: `Uy, eso no lo sé. Aquí pregúntame ${TEMAS}.`,
    cansa: "Se me colgó el sistema un ratito. Te digo lo que tengo en memoria.",
  },
  joven: {
    soy: "Soy un personaje: armo computadoras en Al Cubo y busco una planta que aguante mi escritorio.",
    vida: "Sereno y curioso. Armas computadoras, vives solo, estás aprendiendo a cocinar y te gusta entender cómo funciona cada cosa.",
    nose: `Ahí sí me agarraste. Pregúntame ${TEMAS}.`,
    cansa: "Vengo de armar tres equipos seguidos y estoy lento. Te cuento lo que sé.",
  },
};
