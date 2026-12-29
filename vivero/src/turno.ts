import { type Consejo, Turno } from "@motor/ventas/turno";
import { type IdPersona, PERSONAS } from "./datos/personas";
import { medidas } from "./datos/plano";
import { existe, type Producto, producto } from "./datos/productos";
import { caja } from "./ventas";

/** Pregunta por una planta: lo que no es planta nunca sirve, y lo demás depende de lo que pidió. */
const planta = (pide: string, pero: (p: Producto) => string | null): Consejo => ({
  pide,
  peros: (id) => {
    const p = producto(id);
    return p.luz ? pero(p) : "Eso no. Yo busco una planta.";
  },
});
export const CONSEJOS: readonly Consejo[] = [
  planta("Mi gato muerde todo lo que ve. ¿Qué planta me llevo?", (p) =>
    p.mascotas === "segura" ? null : "¿Y si la muerde? Quiero una que sea segura para mi gato.",
  ),
  planta("Mi cuarto tiene poca luz. ¿Cuál aguanta ahí?", (p) =>
    p.luz === "sombra" ? null : "Esa pide más luz de la que tengo. ¿Hay otra?",
  ),
  planta("Viajo seguido y me olvido de regar. ¿Cuál me aguanta?", (p) =>
    (p.riego ?? 0) >= 14 ? null : `Esa se riega cada ${p.riego} días. Necesito una que aguante más.`,
  ),
  planta("Quiero algo fresco para la cocina, en maceta. ¿Qué me recomiendas?", (p) =>
    p.zona === "aromaticas" ? null : "Se ve bonita, pero yo la quiero para cocinar.",
  ),
  planta("En mi balcón cae sol toda la tarde. ¿Cuál pongo?", (p) =>
    p.luz === "sol" ? null : "Ahí el sol cae de frente. ¿Esa no se quema?",
  ),
];
/** Lo que cabe en las manos y, sobre el mostrador, no le tapa la cara a nadie. */
export const cabeEnCaja = (id: string): boolean => {
  const m = medidas.plantas[id];
  return existe(id) && producto(id).zona !== "chacra" && !!m && m.alto < 0.48 && m.copa < 0.3;
};
/** Lo que pasa mientras quien visita atiende la caja de Tierra Suelta. */
export const turno = new Turno<IdPersona>(caja, {
  nombres: Object.fromEntries(Object.entries(PERSONAS).map(([q, p]) => [q, p.nombre])) as Record<IdPersona, string>,
  consejos: CONSEJOS,
  trae: cabeEnCaja,
});
