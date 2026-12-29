import type { Linea } from "@motor/dinero";
import { type Consejo, Turno } from "@motor/ventas/turno";
import { revisar } from "./datos/compat";
import { type IdPersona, PERSONAS } from "./datos/personas";
import { CATEGORIAS, type Categoria, existe, producto } from "./datos/productos";
import { ANCHO, cajas, TABLERO } from "./datos/tablero";
import { caja } from "./ventas";

const BUSCO: Record<Categoria, string> = {
  cpu: "un procesador",
  placa: "una placa madre",
  ram: "una memoria",
  frio: "un disipador",
  gpu: "una tarjeta gráfica",
  disco: "un disco",
  fuente: "una fuente",
  gabinete: "un gabinete",
};
/** Pregunta por una pieza que vaya con lo que ya tiene. Las razones son las mismas que dan la mesa y el catálogo. */
const pieza = (
  pide: string,
  busca: Categoria,
  tiene: readonly string[],
  pero: (id: string) => string | null = () => null,
): Consejo => ({
  pide,
  peros: (id) => {
    if (!existe(id)) return `Eso después. Primero busco ${BUSCO[busca]}.`;
    const p = producto(id);
    if (p.categoria !== busca) return `Eso es ${BUSCO[p.categoria]}. Yo busco ${BUSCO[busca]}.`;
    const c = revisar([...tiene.map(producto), p]).find((x) => x.piezas.includes(id));
    return c ? `Me fijé en la caja: ${c.texto} ¿Hay otra opción?` : pero(id);
  },
});
export const CONSEJOS: readonly Consejo[] = [
  pieza("Mi placa es una MSI PRO B760M-A DDR4. ¿Qué memoria le va?", "ram", ["placa-b760m"]),
  pieza("Tengo una placa Gigabyte B650M DS3H. ¿Qué procesador le pongo?", "cpu", ["placa-b650m"]),
  pieza("Estoy armando en un Fractal Terra, que es chiquito. ¿Qué disipador entra?", "frio", ["gabinete-mini"]),
  pieza("Mi gabinete es un Fractal Terra. ¿Qué fuente le entra?", "fuente", ["gabinete-mini"]),
  pieza("Tengo un Core i7-13700K y una RTX 4080. ¿Qué fuente les pongo para ir con holgura?", "fuente", [
    "intel-7",
    "gpu-90",
  ]),
  pieza("Armé mi PC con un Core i3-13100F y no sale imagen. ¿Qué me falta?", "gpu", ["intel-3"]),
  pieza("Mi PC demora en abrir todo y mi placa tiene libre la ranura M.2. ¿Qué disco le pongo?", "disco", [], (id) => {
    const p = producto(id);
    return p.categoria === "disco" && p.tipo !== "M.2"
      ? "Ese es SATA. Yo quiero aprovechar la ranura M.2, que es más rápida."
      : null;
  }),
];
/** Lo que se lleva en las manos y entra en el mostrador: un gabinete no, se recoge aparte. */
export const cabeEnCaja = (id: string): boolean =>
  existe(id) && producto(id).categoria !== "gabinete" && cajas[id]![0] + TABLERO.entre <= ANCHO;
/** Nadie lleva a la vez piezas que no encajan, ni más de lo que entra en el mostrador. */
export function juntos(L: readonly Linea[]): boolean {
  const P = L.flatMap((l) => Array.from({ length: l.n }, () => producto(l.id))),
    ancho = P.reduce((s, p) => s + cajas[p.id]![0] + TABLERO.entre, 0);
  return (
    ancho <= ANCHO &&
    P.every((p) => P.filter((q) => q.categoria === p.categoria).length <= CATEGORIAS[p.categoria].tope) &&
    !revisar(P).some((c) => c.nivel === "error")
  );
}
/** Lo que pasa mientras quien visita atiende la caja de Tornillo Suelto. */
export const turno = new Turno<IdPersona>(caja, {
  nombres: Object.fromEntries(Object.entries(PERSONAS).map(([q, p]) => [q, p.nombre])) as Record<IdPersona, string>,
  consejos: CONSEJOS,
  trae: cabeEnCaja,
  juntos,
});
