import { type PerspectiveCamera, Ray, Vector3 } from "three";
import type { Aparcado } from "@motor/aparcado";
import type { Punto } from "@motor/choques";
import type { Selector } from "@motor/seleccion";
import type { IdNota } from "../datos/notas";
import type { IdPersona } from "../datos/personas";
import { CABALLITO, plano, PORTADA, esMuestra, type Mesa, type Tomable } from "../datos/plano";

/** Muebles que tapan el piso y las plantas de detrás. */
interface Bloque {
  x0: number;
  x1: number;
  /** 0 si no se dice: apoya en el piso */ y0?: number;
  y1: number;
  z0: number;
  z1: number;
  que: "mesa" | "carro" | "caja" | "huerto" | "nota" | "otro";
  mesa?: Mesa;
  nota?: IdNota;
}
export type Bajo =
  | { que: "planta"; unidad: Tomable }
  | { que: "mesa"; mesa: Mesa; x: number; z: number }
  | { que: "caja" }
  | { que: "persona"; quien: IdPersona }
  | { que: "carro" }
  /** algo que ya va en la carretilla */ | { que: "llevada"; producto: string }
  | { que: "huerto"; z: number }
  | { que: "nota"; nota: IdNota }
  | { que: "piso"; p: Punto }
  | { que: "nada" };
/** Lo apuntado y a cuántos metros de la cámara le da el rayo. */
export type Apuntado = Bajo & { t: number };

const bloque = (
  q: { x: number; z: number; ancho: number; fondo: number; alto: number },
  que: Bloque["que"],
  mesa?: Mesa,
): Bloque => ({
  x0: q.x - q.ancho / 2,
  x1: q.x + q.ancho / 2,
  y1: q.alto,
  z0: q.z - q.fondo / 2,
  z1: q.z + q.fondo / 2,
  que,
  ...(mesa ? { mesa } : {}),
});
const K = plano.decoracion.find((d) => d.planta === "clarin")!,
  J = plano.jardin,
  H = CABALLITO,
  TK = plano.decoracion.find((d) => d.planta === "tela_kene")!,
  TI = plano.decoracion.find((d) => d.planta === "tinaja")!,
  TO = plano.decoracion.find((d) => d.planta === "totora")!,
  S = plano.sala;
const BLOQUES: Bloque[] = [
  ...plano.mesas.map((m) => bloque(m, "mesa", m)),
  bloque(plano.caja, "caja"),
  bloque(plano.trasplante, "otro"),
  { x0: J.x0, x1: J.x1, y1: 1.1, z0: J.z0, z1: J.z1, que: "otro" },
  ...PORTADA.esquinas.map(({ x0, x1, z0, z1 }): Bloque => ({ x0, x1, z0, z1, y1: 0.78, que: "otro" })),
  /* el clarín cuelga con su caja y su flauta detrás del mostrador */ {
    x0: K.x - 1.75,
    x1: K.x + 1.75,
    y0: K.y! - 1.1,
    y1: K.y! + 0.16,
    z0: K.z - 0.24,
    z1: K.z + 0.02,
    que: "nota",
    nota: "clarin",
  },
  /* costa: el caballito con su plaquita y la mata de totora */ {
    x0: H.x - 0.42,
    x1: H.x + 1.02,
    y1: 3.1,
    z0: H.z - 0.3,
    z1: S.z1,
    que: "nota",
    nota: "caballito",
  },
  { x0: TO.x - 0.42, x1: TO.x + 0.42, y1: 2.1, z0: TO.z - 0.42, z1: TO.z + 0.42, que: "nota", nota: "caballito" },
  /* selva: la tela, la tinaja y la plaquita del bordillo */ {
    x0: TK.x - 0.74,
    x1: TK.x + 0.74,
    y0: TK.y! - 0.88,
    y1: TK.y! + 0.1,
    z0: TK.z - 0.06,
    z1: TK.z + 0.06,
    que: "nota",
    nota: "kene",
  },
  {
    x0: TI.x - 0.24,
    x1: TI.x + 0.24,
    y0: J.alto,
    y1: 0.92,
    z0: J.z0 - 0.02,
    z1: TI.z + 0.24,
    que: "nota",
    nota: "kene",
  },
  { x0: TI.x - 0.36, x1: TI.x + 0.28, y0: 0.08, y1: 0.32, z0: J.z0 - 0.04, z1: J.z0 + 0.02, que: "nota", nota: "kene" },
];

/** El carro donde lo dejaron: la caja recta que lo encierra, esté como esté girado. */
function bloqueDe({ p, giro, m }: Aparcado): Bloque {
  const s = Math.abs(Math.sin(giro)),
    c = Math.abs(Math.cos(giro)),
    x = m.mx * c + m.mz * s,
    z = m.mx * s + m.mz * c;
  return { x0: p.x - x, x1: p.x + x, y0: 0, y1: 0.95, z0: p.z - z, z1: p.z + z, que: "carro" };
}
const NDC = new Vector3();
export function rayoDe(cam: PerspectiveCamera, x: number, y: number, ancho: number, alto: number): Ray {
  const o = new Vector3().setFromMatrixPosition(cam.matrixWorld);
  return new Ray(
    o,
    NDC.set((x / ancho) * 2 - 1, 1 - (y / alto) * 2, 0.5)
      .unproject(cam)
      .sub(o)
      .normalize()
      .clone(),
  );
}
function choca(r: Ray, b: Bloque): number {
  let n = -Infinity,
    f = Infinity;
  for (const [k, lo, hi] of [
    ["x", b.x0, b.x1],
    ["y", b.y0 ?? 0, b.y1],
    ["z", b.z0, b.z1],
  ] as const) {
    const i = 1 / r.direction[k],
      s = (lo - r.origin[k]) * i,
      t = (hi - r.origin[k]) * i;
    n = Math.max(n, Math.min(s, t));
    f = Math.min(f, Math.max(s, t));
  }
  return f > Math.max(n, 0) ? Math.max(n, 0) : Infinity;
}

/** Qué hay bajo un punto de la pantalla. El dedo es menos fino que el ratón: se le da un margen. */
export function apuntar(
  r: Ray,
  sel: Selector,
  unidades: readonly Tomable[],
  tactil: boolean,
  gente: { quien: IdPersona; t: number } | null = null,
  carro: Aparcado | null = null,
): Apuntado {
  const a = sel.lanza(r, tactil ? 0.02 : 0, 16);
  let t = Infinity,
    b: Bloque | null = null;
  for (const q of carro ? [...BLOQUES, bloqueDe(carro)] : BLOQUES) {
    const d = choca(r, q);
    if (d < t) {
      t = d;
      b = q;
    }
  }
  const piso = r.direction.y < -0.02 ? -r.origin.y / r.direction.y : Infinity;
  if (gente && gente.t < Math.min(t, piso, a?.t ?? Infinity)) return { que: "persona", quien: gente.quien, t: gente.t };
  if (a) {
    const u = unidades[a.id]!;
    /* las sembradas tienen hojas anchas: solo cuentan si se señala una, y no a través de una pieza del recorrido */
    if (esMuestra(u) ? (a.exacto || tactil) && !(b?.nota && a.t > t + 0.6) : a.exacto || a.t < t + 0.25) return { que: "planta", unidad: u, t: a.t };
  }
  if (b && t < piso) {
    if (b.que === "caja" || b.que === "carro") return { que: b.que, t };
    if (b.que === "huerto") return { que: "huerto", z: r.origin.z + r.direction.z * t, t };
    if (b.nota) return { que: "nota", nota: b.nota, t };
    return b.mesa ? { que: "mesa", mesa: b.mesa, x: r.origin.x + r.direction.x * t, z: r.origin.z + r.direction.z * t, t } : { que: "nada", t };
  }
  if (piso > 32) return { que: "nada", t: Infinity };
  const p = { x: r.origin.x + r.direction.x * piso, z: r.origin.z + r.direction.z * piso };
  return p.x > S.x0 && p.x < S.x1 && p.z > S.z0 && p.z < S.z1 ? { que: "piso", p, t: piso } : { que: "nada", t: piso };
}
