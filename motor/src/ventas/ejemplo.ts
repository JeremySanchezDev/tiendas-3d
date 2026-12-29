import { total } from "../dinero";
import { impide, type Pago, PAGOS } from "../pagos";
import { type Articulo, type Datos, type Estado, numeroLibre, stockDe, VACIO, type Venta } from "./libro";

const NOMBRES = [
    "Rosa Quispe",
    "Luis Paredes",
    "Carmen Huamán",
    "Jorge Salazar",
    "Milagros Ríos",
    "Pedro Ccori",
    "Ana Lucía Vega",
    "Walter Chávez",
    "Yolanda Tello",
    "Diego Farfán",
    "Flor Mamani",
    "César Arana",
  ],
  FORMAS: Pago[] = ["yape", "yape", "yape", "recibir", "recibir", "plin", "tarjeta", "banco"],
  DIA = 864e5;
/** Azar que siempre sale igual con la misma semilla. */
export function dado(semilla: number): () => number {
  let s = semilla >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export const inicioDelDia = (t: number): number => new Date(t).setHours(0, 0, 0, 0);
/** Dos semanas de ventas inventadas, marcadas como ejemplo, para que se vea cómo trabaja el sistema. */
export function deEjemplo(catalogo: readonly Articulo[], ahora: number): Datos {
  const az = dado(2026),
    ent = (a: number, b: number): number => a + Math.floor(az() * (b - a + 1)),
    uno = <X>(L: readonly X[]): X => L[ent(0, L.length - 1)]!,
    hoy = inicioDelDia(ahora),
    ventas: Venta[] = [];
  for (let k = 13; k >= 0; k--) {
    const dia = inicioDelDia(hoy - k * DIA + DIA / 2),
      finde = [0, 6].includes(new Date(dia).getDay());
    for (let i = ent(finde ? 6 : 3, finde ? 10 : 7); i > 0; i--) {
      const cuando = dia + ent(9 * 60, 18 * 60 + 50) * 6e4,
        ids = new Set(Array.from({ length: ent(1, 3) }, () => uno(catalogo).id)),
        renglones = [...ids].map((id) => {
          const { precio } = catalogo.find((a) => a.id === id)!;
          return { id, n: precio < 60 ? ent(1, 3) : 1, precio };
        }),
        web = az() < 0.35,
        suma = total(renglones, (id) => renglones.find((r) => r.id === id)!.precio),
        medio = uno(FORMAS),
        pago = impide(medio, suma) ? "tarjeta" : medio,
        estado: Estado = "entregada";
      if (cuando > ahora) continue;
      ventas.push({
        numero: numeroLibre({ ...VACIO, ventas }, web ? "web" : "mostrador", cuando, az),
        cuando,
        canal: web ? "web" : "mostrador",
        cliente: uno(NOMBRES),
        renglones,
        envio: 0,
        total: suma,
        pago,
        detalle: pago === "recibir" ? "Efectivo" : PAGOS[pago].nombre,
        cobrada: true,
        estado,
        ejemplo: true,
      });
    }
  }
  ventas.sort((a, b) => b.cuando - a.cuando);
  // dos pedidos de la web a medio atender, para que haya trabajo desde el primer momento
  const web = ventas.filter((v) => v.canal === "web").slice(0, 2);
  web.forEach((v, i) => {
    v.estado = i ? "lista" : "por-preparar";
    if (!i) Object.assign(v, { pago: "recibir", detalle: "Al recibir", cobrada: false });
  });
  return {
    v: 1,
    stock: Object.fromEntries(catalogo.map((a, i) => [a.id, stockDe(a, i % 9 === 4 ? ent(2, 4) : ent(8, 24))])),
    ventas,
    movimientos: [],
  };
}
