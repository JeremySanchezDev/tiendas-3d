import type { Tramo } from "@motor/ui/Meta";
import { conocida, type Mal, MALES, SABERES, seConoce } from "./conocer";

/** A qué se viene: conocer plantas, saber curarlas y sembrar una. */
export const TITULO = "Aprende a cuidar plantas";
const CUANTAS = 5;
export const tramos = (cuaderno: Record<string, number>, curadas: readonly Mal[]): Omit<Tramo, "hacer">[] => [
  {
    id: "conocer",
    nombre: "Conoce cinco plantas",
    detalle: "Toma una, recorre sus partes y mira de dónde viene. Cada una queda en tu cuaderno.",
    va: Math.min(CUANTAS, SABERES.filter((s) => seConoce(s.id) && conocida(cuaderno, s.id)).length),
    de: CUANTAS,
    boton: "Buscar otra",
    empieza: "Empezar",
  },
  {
    id: "curar",
    nombre: "Cura los cuatro males",
    detalle: "Sed, exceso de agua, mucho sol y falta de luz. Mira cómo se ven en la planta y cómo se arreglan.",
    va: MALES.filter((m) => curadas.includes(m.id)).length,
    de: MALES.length,
    boton: "Practicar",
  },
  {
    id: "sembrar",
    nombre: "Siembra y cosecha",
    detalle:
      "En tu chacra: abre el hoyo, pon la semilla, tápala y riega. Cuando madure, llévate la canasta y págala en la caja.",
    va: SABERES.some((s) => s.region === "huerto" && conocida(cuaderno, s.id)) ? 1 : 0,
    de: 1,
    boton: "Ir a la chacra",
  },
];
export const LOGRO =
  "Lo lograste: ya reconoces plantas, sabes qué les pasa y cómo sembrar. En el cuaderno te esperan las que faltan.";
