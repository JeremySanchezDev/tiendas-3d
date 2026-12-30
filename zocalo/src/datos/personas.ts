import type { IdPersona as Cualquiera } from "@motor/vecinos";
import type { Categoria } from "./productos";

/** Quiénes están en la tienda. Son personajes; lo que cuentan de las piezas es cierto. */
export type IdPersona = Extract<Cualquiera, "asesora" | "cajero" | "cliente" | "clienta">;
export type Lugar = Categoria | "isla" | "mural" | "guia" | "caja";
export const PERSONAS: Record<IdPersona, { nombre: string; cargo: string }> = {
  asesora: { nombre: "Maribel", cargo: "Asesora" },
  cajero: { nombre: "Wilmer", cargo: "Caja" },
  cliente: { nombre: "Renzo", cargo: "Arma su primera PC" },
  clienta: { nombre: "Elvira", cargo: "Compra para su bodega" },
};
export const esPersona = (q: string): IdPersona | null => (q.startsWith("persona:") ? (q.slice(8) as IdPersona) : null);

/** Lo que comenta cada cliente según el estante que está mirando. */
export const COMENTA: Record<"cliente" | "clienta", Record<Lugar, string>> = {
  cliente: {
    cpu: "Empecé por el procesador. Su zócalo decide qué placas puedo usar, así que lo demás viene después.",
    placa: "De la placa miro tres cosas: el zócalo, si usa DDR4 o DDR5 y el tamaño. Si una falla, no arma.",
    ram: "Voy a llevar dos módulos iguales y no uno solo. De a dos trabajan juntos y rinden más.",
    frio: "Antes de elegir disipador medí mi gabinete. El más alto de aquí pasa los quince centímetros.",
    gpu: "Me gusta la grande, pero mide casi 34 centímetros. Primero veo si entra en mi gabinete y si mi fuente la aguanta.",
    disco: "El sistema lo pongo en un M.2, que es el rápido. El SATA me sirve para juegos y copias.",
    fuente: "Sumé lo que gastan el procesador y la tarjeta y le dejé un margen. Una fuente al límite calienta más.",
    gabinete: "Quiero uno con malla al frente, para que entre aire. Y que reciba el tamaño de mi placa.",
    isla: "Estas ya están armadas. Miro qué piezas llevan y de ahí saco ideas para la mía.",
    mural: "Antes de comprar me aprendí este dibujo. Ahora sé qué hace cada pieza y no elijo a ciegas.",
    guia: "Tomé foto a este panel. Si esas cuatro cosas coinciden, la computadora arma.",
    caja: "Ya elegí. Solo me falta pagar.",
  },
  clienta: {
    cpu: "A mí me explicaron que, si el nombre termina en F, el procesador no da imagen solo: pide una tarjeta aparte.",
    placa: "No busco la más grande. Con una mediana me alcanza y cabe en más gabinetes.",
    ram: "Ojo con la memoria: DDR4 y DDR5 no entran en la misma placa. La muesca está en otro sitio.",
    frio: "En mi bodega paso todo el día junto a la máquina, así que busco uno callado. Los ventiladores grandes giran más despacio.",
    gpu: "Yo solo hago boletas e inventario. Con un procesador que ya da imagen no necesito tarjeta.",
    disco:
      "Tenía un disco de los antiguos y prender la computadora tomaba minutos. Con uno sólido cambió por completo.",
    fuente: "En la fuente no ahorro: de ella comen todas las demás piezas.",
    gabinete: "Mido el sitio donde va a quedar. El más grande mide casi medio metro de alto.",
    isla: "La de estudiar me alcanza para la bodega. No hace falta pagar por la más potente.",
    mural: "Yo pensaba que la memoria y el almacenamiento eran lo mismo. Con este mural lo entendí.",
    guia: "Con este panel entendí por qué la memoria que me prestaron no entraba.",
    caja: "Ya elegí. Solo me falta pagar.",
  },
};
