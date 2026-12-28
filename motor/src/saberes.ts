/** Un dato que alguien de la tienda puede contar. */
export interface Dato {
  /** de qué producto o cosa habla */ de: string;
  /** las palabras con que se pregunta por esto */ temas: string;
  texto: string;
}
export interface Hallado {
  dato: Dato;
  puntos: number;
}
/** Lo que no dice de qué se habla. */
const VACIAS = new Set(
  (
    "a al algo algun alguna ante aqui asi aunque buen buena buenas bueno cada con como cosa cual cuales cuando cuanta cuantas cuanto cuantos " +
    "da dame de debe debo decir del desde dime donde dos el ella ellas ellos en entre era eres es esa ese eso esta estan estar este esto estoy fue " +
    "ha hace hacer hago hay haya hola la las le les lo los mas me mi mis mucha mucho muy nada ni no nos o oye para pero poco podria por porque " +
    "pues puede puedes puedo que quien quiero quisiera saber sabes se sea ser seria si sin sirve sirven sobre solo son soy su sus tan te tener tengo ti tiene " +
    "tienen tienes tu tus un una uno unos usted va vas ver voy y ya yo favor cuentame explicame habla hablame necesito significa funciona"
  ).split(" "),
);
/** Minúsculas y sin tildes; cada palabra, recortada para que «procesadores» y «procesador» sean la misma. */
export const llano = (t: string): string =>
  t
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
export const palabras = (t: string): string[] => [
  ...new Set(
    (llano(t).match(/[a-z0-9]+/g) ?? [])
      .filter((p) => (p.length > 1 || /\d/.test(p)) && !VACIAS.has(p))
      .map((p) => (/\d/.test(p) ? p : p.replace(/(?<=..[^s])e?s$/, "").slice(0, 6))),
  ),
];

/** Busca entre los datos de la tienda sin salir del navegador: una palabra pesa más cuanto menos se repite en todos. */
export class Saberes {
  private readonly fichas: { dato: Dato; de: Set<string>; temas: Set<string>; texto: Set<string> }[];
  private readonly peso = new Map<string, number>();
  constructor(readonly datos: readonly Dato[]) {
    this.fichas = datos.map((dato) => ({
      dato,
      de: new Set(palabras(dato.de)),
      temas: new Set(palabras(dato.temas)),
      texto: new Set(palabras(dato.texto)),
    }));
    const veces = new Map<string, number>();
    for (const f of this.fichas)
      for (const p of new Set([...f.de, ...f.temas, ...f.texto])) veces.set(p, (veces.get(p) ?? 0) + 1);
    const N = Math.log(1 + datos.length);
    for (const [p, n] of veces) this.peso.set(p, Math.log(1 + datos.length / n) / N);
  }
  /** Los datos que mejor responden. `previo`: de qué se venía hablando, por si la pregunta no lo repite. */
  buscar(pregunta: string, cuantos = 1, previo: Dato | null = null): Hallado[] {
    const P = palabras(pregunta),
      nombra = P.some((p) => this.fichas.some((f) => f.de.has(p))),
      suyo = previo ? palabras(previo.de) : [],
      /* «Monstera» y «Monstera deliciosa» son lo mismo */
      mismo = (de: Set<string>): boolean => suyo.every((p) => de.has(p)) || [...de].every((p) => suyo.includes(p)),
      L: Hallado[] = [];
    for (const f of this.fichas) {
      let puntos = 0;
      for (const p of P) {
        const w = this.peso.get(p) ?? 0;
        puntos += w * (f.de.has(p) ? 3 : f.temas.has(p) ? 2.4 : f.texto.has(p) ? 0.8 : 0);
      }
      if (puntos && !nombra && previo && mismo(f.de)) puntos += 1.2;
      if (puntos >= 1) L.push({ dato: f.dato, puntos });
    }
    return L.sort((a, b) => b.puntos - a.puntos).slice(0, cuantos);
  }
}

export interface Voz {
  /** cómo se presenta */ soy: string;
  /** su carácter y su día a día, para conversar de lo que sea */ vida: string;
  /** lo que dice si no lo sabe o no viene al caso */ nose: string;
  /** su excusa cuando la inteligencia artificial deja de responder; la dice una vez y sigue con lo que sabe */ cansa: string;
}
const HOLA = "(hola|buenas|buenos dias|buenas tardes|buenas noches|que tal|hey|oe|oye)",
  LINDA = "(lind|bonit|guap|hermos|bell|simpatic|atractiv|churr|precios)[oa]s?";
/** Lo que se contesta igual siempre y sin buscar nada: solo si el mensaje es eso y nada más. */
const SALUDOS: [RegExp, (v: Voz) => string][] = [
  [
    /^(muchas |mil )?gracias( por todo| por la ayuda)?$|^muy amable$/,
    () => "De nada. Si te queda otra duda, aquí estoy.",
  ],
  [/^(chau|adios|hasta luego|nos vemos)( chau| gracias)?$/, () => "Nos vemos. Que te vaya bien."],
  [new RegExp(`^${HOLA}( ${HOLA})?$`), (v) => `¡Hola! ${v.soy}`],
];
/** Conversación de todos los días, para cuando no hay inteligencia artificial que la siga. */
const CHARLAS: [RegExp, (v: Voz) => string][] = [
  [/\b(quien eres|como te llamas|tu nombre|eres (una? )?(ia|bot|robot|real|human[oa]|persona))\b/, (v) => v.soy],
  [
    new RegExp(`\\b(estas|eres|te ves|que|muy) (muy |tan |bien |re )?${LINDA}\\W*$|\\bme (gustas|encantas)\\b`),
    () => "¡Ay, gracias! Me alegraste el día. ¿Y a ti qué te trae por aquí?",
  ],
  [
    /\b(como estas|como te va|como andas|que haces|que cuentas|todo bien)\b/,
    () => "Muy bien, gracias, por aquí entre clientes. ¿Y tú, qué tal?",
  ],
  [
    /\b(novi[oa]|casad[oa]|solter[oa]|salir conmigo|tu numero|cuantos anos tienes|tu edad)\b/,
    () => "¡Qué preguntas haces! Eso me lo guardo. Mejor cuéntame qué andas buscando.",
  ],
  [
    /\b(chiste|hazme reir|aburrid[oa])\b/,
    () => "Los chistes no son lo mío, pero conversar sí. ¿Damos una vuelta y te enseño algo?",
  ],
  [
    /\b(estoy (triste|cansad[oa]|mal)|mal dia)\b/,
    () => "Uy, lo siento. Quédate un rato mirando con calma, que aquí nadie te apura.",
  ],
  [
    /\b(jaja+|jeje+|eres genial|me caes bien|que crack|bacan)\b/,
    () => "¡Tú también me caes bien! Aquí estoy para lo que quieras saber.",
  ],
];
const plano = (t: string): string =>
  llano(t)
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
const primera = (L: typeof SALUDOS, pregunta: string, voz: Voz): string | null =>
  L.find(([r]) => r.test(plano(pregunta)))?.[1](voz) ?? null;
/** Saludos y despedidas: se contestan al momento. */
export const cortesia = (pregunta: string, voz: Voz): string | null => primera(SALUDOS, pregunta, voz);
/** Cumplidos, «¿cómo estás?» y bromas. */
export const charla = (pregunta: string, voz: Voz): string | null => primera(CHARLAS, pregunta, voz);
