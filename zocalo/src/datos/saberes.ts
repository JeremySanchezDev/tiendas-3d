import { type Dato, Saberes, type Voz } from "@motor/saberes";
import { soles } from "@motor/dinero";
import { NO_ENCIENDE, PASOS } from "../mesa/clase";
import { EQUIPOS, INTRO, piezasDe } from "./equipos";
import { ARMADO, ENVIO, GRATIS_DESDE } from "./pedido";
import type { IdPersona } from "./personas";
import { PRECIOS_DE } from "./precios";
import { CATEGORIAS, ORDEN, type Producto, PRODUCTOS } from "./productos";

const d = (de: string, temas: string, texto: string): Dato => ({ de, temas, texto });
/** La ficha de una pieza, en una frase. */
export function cifras(p: Producto): string {
  switch (p.categoria) {
    case "cpu":
      return `${p.nucleos} núcleos, ${p.hilos} hilos, hasta ${p.ghz} GHz, zócalo ${p.zocalo} y ${p.vatios} W. ${p.video ? "Trae gráficos propios." : "No trae gráficos: pide una tarjeta."}`;
    case "placa":
      return `Zócalo ${p.zocalo}, memoria ${p.ddr}, tamaño ${p.formato}, ${p.ranuras} ranuras de memoria y ${p.m2} para discos M.2.`;
    case "ram":
      return `${p.gb} GB ${p.ddr} a ${p.mts} MT/s, en ${p.modulos} módulos.`;
    case "frio":
      return `${p.tipo === "aire" ? "Enfría con aire" : `Enfría con agua, radiador de ${p.radiador} mm`}. Mide ${p.alto} mm de alto y saca hasta ${p.capacidad} W. Entra en ${p.zocalos.join(" y ")}.`;
    case "gpu":
      return `${p.gb} GB de memoria, ${p.largo} mm de largo y ${p.vatios} W.`;
    case "disco":
      return `${p.gb >= 1000 ? `${p.gb / 1000} TB` : `${p.gb} GB`}, conexión ${p.tipo} y lee a ${p.mbs} MB/s.`;
    case "fuente":
      return `${p.vatios} W, tamaño ${p.formato}.`;
    case "gabinete":
      return `Recibe placas ${p.placas.join(", ")}, tarjetas de hasta ${p.largoGpu} mm y disipadores de hasta ${p.altoFrio} mm.`;
  }
}
const dePieza = (p: Producto): Dato[] => {
  const de = `${p.nombre} ${p.modelo}`;
  return [
    d(de, `${CATEGORIAS[p.categoria].una} caracteristicas medidas datos`, `${p.nombre}: ${cifras(p)} ${p.consejo}`),
    d(
      de,
      "precio cuesta costo vale soles",
      `${p.nombre} está a ${soles(p.precio)}. Es un precio de referencia de ${PRECIOS_DE}: en tienda puede variar.`,
    ),
  ];
};
const deCategoria = (c: (typeof ORDEN)[number]): Dato => {
  const L = PRODUCTOS.filter((p) => p.categoria === c).sort((a, b) => a.precio - b.precio),
    [a, z] = [L[0]!, L.at(-1)!];
  return d(
    `${CATEGORIAS[c].nombre} ${CATEGORIAS[c].una}`,
    "barato economico caro mejor potente opciones recomiendas precio cuesta modelos",
    `En ${CATEGORIAS[c].nombre.toLowerCase()} hay ${L.length} opciones: desde ${a.nombre}, a ${soles(a.precio)}, hasta ${z.nombre}, a ${soles(z.precio)}.`,
  );
};
const CONCEPTOS: Dato[] = [
  d(
    "zocalo socket",
    "coincidir compatible procesador placa am5 lga1700",
    "El zócalo es donde se apoya el procesador. El de la placa y el del procesador deben ser el mismo: aquí hay AM5, de AMD, y LGA1700, de Intel. Si no coinciden, no entra.",
  ),
  d(
    "ddr4 ddr5",
    "diferencia memoria ram compatible muesca mejor",
    "DDR5 es más nueva y más rápida que DDR4. No se mezclan: la muesca está en otro sitio, y la placa solo acepta una de las dos.",
  ),
  d(
    "memoria ram",
    "cuanta gb gigas suficiente minimo jugar estudiar editar",
    "Con 16 GB alcanza para estudiar y para muchos juegos. Con 32 GB juegas y editas con holgura. Más de eso es para video pesado y 3D.",
  ),
  d(
    "doble canal",
    "dos modulos pares memoria ram dual channel ranuras",
    "Dos módulos iguales trabajan a la vez y rinden más que uno solo del mismo total. En placas de cuatro ranuras suelen ir en la segunda y la cuarta; el manual lo confirma.",
  ),
  d(
    "almacenamiento disco",
    "ssd m2 nvme sata hdd duro diferencia rapido solido",
    "Un M.2 NVMe va directo en la placa y es el más rápido: ahí conviene el sistema. Un SATA usa cable y sirve para juegos y copias. Los de platos son los más lentos.",
  ),
  d(
    "vatios fuente",
    "potencia cuantos w watts calcular margen certificacion plus",
    "Suma lo que gastan el procesador y la tarjeta, agrega unos 100 W para el resto y deja margen. Al armar en la mesa, aquí se calcula solo.",
  ),
  d(
    "pasta termica",
    "disipador procesador cambiar poner cantidad calor",
    "Va entre el procesador y el disipador para que el calor pase bien. Basta con una gota al centro, del tamaño de un grano de arroz. Al quitar el disipador se limpia y se pone nueva.",
  ),
  d(
    "refrigeracion agua aire liquida",
    "disipador mejor diferencia ventilador temperatura calienta",
    "Un buen disipador de aire alcanza para casi todos y no tiene bomba que falle. La líquida ayuda con procesadores que gastan mucho y deja libre el espacio sobre la placa.",
  ),
  d(
    "graficos integrados",
    "tarjeta grafica video imagen sin dedicada apu f letra",
    "Algunos procesadores dan imagen solos, como el Ryzen 5 8600G. Los de Intel terminados en F no: necesitan tarjeta gráfica.",
  ),
  d(
    "tarjeta grafica gpu",
    "resolucion 1080p 1440p 4k jugar juegos fps cual conviene",
    "Para jugar es la pieza que más se nota. La RTX 3050 y la 5060 van bien en 1080p; la 4070 SUPER, en 1440p, y la 4080, en 4K. Revisa que entre en tu gabinete y que la fuente la aguante.",
  ),
  d(
    "cuello botella",
    "frena procesador tarjeta desequilibrio limita",
    "Pasa cuando una pieza espera a otra: por ejemplo, una tarjeta muy potente con un procesador lento. Mejor un equipo parejo que una sola pieza carísima.",
  ),
  d(
    "tamaño formato placa atx itx micro",
    "gabinete entra cabe grande chica",
    "De mayor a menor: ATX, Micro-ATX y Mini-ITX. Un gabinete grande acepta placas chicas, pero no al revés.",
  ),
  d(
    "laptop portatil notebook",
    "mejorar cambiar componentes memoria disco",
    "En una laptop casi siempre se puede cambiar solo el disco y, a veces, la memoria. En «Asesoría» te digo qué admite la tuya.",
  ),
  d(
    "mejorar computadora pc lenta",
    "cambiar actualizar vieja primero conviene upgrade",
    "Depende de qué la frena. Si todavía usa disco de platos, cambiarlo por uno sólido es lo que más se nota. Maribel la revisa en «Asesoría».",
  ),
  d(
    "armar computadora pc",
    "orden pasos empezar primero dificil aprender ensamblar herramientas tiempo",
    `El orden es: ${PASOS.slice(1)
      .map((p) => p.titulo.toLowerCase())
      .join(", ")}. Solo pide un destornillador de estrella y paciencia. En la clase lo haces paso a paso.`,
  ),
  d(
    "prende enciende imagen",
    "no falla pantalla negra problema arranca pc computadora",
    `Revisa en este orden. ${NO_ENCIENDE.join(" ")}`,
  ),
  d(
    "recomiendas recomendacion aconsejas",
    "elegir conviene ayuda cual comprar mejor",
    `Depende de para qué la quieras. ${EQUIPOS.map((e) => `«${e.nombre}» suma ${soles(piezasDe(e.id).reduce((s, p) => s + p.precio, 0))}`).join(", ")}. Dime tu presupuesto en «Elegir una nueva» y te armo una lista a tu medida.`,
  ),
  d(
    "monitor teclado mouse windows",
    "incluye viene sistema operativo perifericos",
    "No vienen incluidos: aquí se eligen solo las piezas de la computadora. Windows se instala desde un USB al terminar de armar.",
  ),
  d(
    "bios xmp expo",
    "velocidad memoria activar configurar perfil",
    "Al estrenar la memoria suele ir más lenta de lo que dice la caja. En la BIOS se activa el perfil XMP o EXPO y alcanza su velocidad.",
  ),
  d(
    "precios",
    "reales cambian actualizados referencia soles dolar fecha",
    `Son precios de referencia en soles, de ${PRECIOS_DE}. Cambian seguido, sobre todo los de memoria, discos y tarjetas: antes de comprar de verdad, compáralos en una tienda.`,
  ),
  d(
    "pago yape plin tarjeta transferencia",
    "pagar metodos banco efectivo aceptan",
    "En la caja se elige Yape, Plin, tarjeta, transferencia o pagar al recibir. Es una práctica: no se cobra nada.",
  ),
  d(
    "al cubo nombre tienda",
    "llama letrero logo significa",
    "La tienda se llama Al Cubo: el gabinete es una caja y lo que armas en ella rinde al cubo. Por eso cuelga uno del techo, con un 3 en cada cara.",
  ),
  d(
    "envio recojo entrega",
    "delivery domicilio cuesta demora armada armado servicio",
    `Puedes recoger el pedido o pedir envío por ${soles(ENVIO)}, gratis desde ${soles(GRATIS_DESDE)}. Si quieres recibirla armada son ${soles(ARMADO)} más. Todo es de práctica.`,
  ),
];
const DATOS: Dato[] = [
  ...CONCEPTOS,
  ...PASOS.map((p) =>
    d(`paso ${p.titulo}`, "colocar instalar poner montar conectar pasos", `${p.guia.join(" ")} ${p.ojo ?? ""}`.trim()),
  ),
  ...ORDEN.map(deCategoria),
  ...EQUIPOS.map((e) => {
    const L = piezasDe(e.id);
    return d(
      `equipo ${e.nombre}`,
      "armado listo computadora completa precio cuesta",
      `«${e.nombre}»: ${INTRO[e.id]} Suma ${soles(L.reduce((s, p) => s + p.precio, 0))}.`,
    );
  }),
  ...PRODUCTOS.flatMap(dePieza),
];
export const SABERES = new Saberes(DATOS);

const TEMAS = "de las piezas, de cómo se arma una computadora o de los precios";
export const VOCES: Record<IdPersona, Voz> = {
  asesora: {
    soy: "Soy Maribel, la asesora: un personaje de esta tienda. Te ayudo a elegir y a armar tu computadora.",
    vida: "Segura, cálida y con chispa. Armaste tu primera computadora a los quince con piezas usadas, juegas de noche y te gustan el café y el rock en español.",
    nose: `Eso no lo sé. Pregúntame ${TEMAS}.`,
    cansa: "Uf, llevo todo el día de pie y ya se me cruzan los cables. Te respondo cortito.",
  },
  cajero: {
    soy: "Soy Wilmer y estoy en la caja: soy un personaje de esta tienda. Te cuento de precios, pagos y envíos.",
    vida: "Ordenado y de humor seco. Coleccionas mouses viejos, eres hincha del fútbol y siempre pides ceviche los domingos.",
    nose: `Ahí no te puedo ayudar. Pregúntame ${TEMAS}.`,
    cansa: "Perdona, se me juntó la caja y ando corto de cabeza. Voy al grano.",
  },
  cliente: {
    soy: "Soy Renzo, un personaje de esta tienda. Estoy armando mi primera computadora y algo he aprendido.",
    vida: "Entusiasta y curioso. Estudias, ahorras de a pocos para tu computadora y juegas con tus primos los fines de semana.",
    nose: `Uy, de eso no sé. Si es ${TEMAS}, quizá sí.`,
    cansa: "Ya me dio sueño de tanto comparar piezas. Te digo lo que recuerdo.",
  },
  clienta: {
    soy: "Soy Elvira, un personaje de esta tienda. Tengo una bodega y busco una computadora para llevar las cuentas.",
    vida: "Práctica y conversadora. Abres tu bodega a las seis, conoces a todo el barrio y tu sobrino te convenció de dejar el cuaderno de cuentas.",
    nose: `De eso no sabría decirte. Pregúntame ${TEMAS}.`,
    cansa: "Ando pensando en mi bodega y me distraigo. Te cuento lo que sé.",
  },
};
