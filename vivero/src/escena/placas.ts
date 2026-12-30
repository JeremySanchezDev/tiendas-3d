import { BufferGeometry, Float32BufferAttribute, Vector3 } from "three";
import { type Celda, esquinas } from "@motor/etiquetas";
import { HUELLAS, medidas, mesaDe, mesaNueva, plano, ROTULOS_DE_ANTES } from "../datos/plano";

/** Rehace una malla triángulo a triángulo. `hace` recibe los tres vértices, con cada atributo por su nombre, y devuelve los que quedan. */
type Punta = Record<string, number[]>;
function rehacer(geo: BufferGeometry, hace: (t: Punta[]) => Punta[][]): BufferGeometry {
  const g = geo.index ? geo.toNonIndexed() : geo,
    A = Object.entries(g.attributes),
    sal = A.map((): number[] => []),
    nueva = new BufferGeometry();
  for (let i = 0; i < g.attributes.position!.count; i += 3)
    for (const t of hace([0, 1, 2].map((k) => Object.fromEntries(A.map(([n, a]) => [n, Array.from({ length: a.itemSize }, (_, c) => a.getComponent(i + k, c))])))))
      for (const v of t) A.forEach(([n], j) => sal[j]!.push(...v[n]!));
  A.forEach(([n, a], j) => nueva.setAttribute(n, new Float32BufferAttribute(sal[j]!, a.itemSize)));
  return nueva;
}
const SURTIDAS = Object.keys(HUELLAS).map(mesaDe);
/** La placa de metal detrás de cada precio: el edificio las traía donde iban los de antes. Se quitan y se copia una detrás de cada etiqueta de hoy. */
export function mudarSoportes(geo: BufferGeometry): BufferGeometry {
  const molde = mesaDe("W3"),
    borde = molde.z - molde.fondo / 2,
    una: Punta[][] = [];
  let centro: number | null = null;
  const limpia = rehacer(geo, (t) => {
    const P = t.map((v) => v.position!);
    if (!P.every((p) => p[1]! > 0.765 && p[1]! < 0.887)) return [t];
    const m = SURTIDAS.find((q) => P.every((p) => Math.abs(p[0]! - q.x) < q.ancho / 2 && Math.abs(Math.abs(p[2]! - q.z) - q.fondo / 2 - 0.012) < 0.04));
    if (!m) return [t];
    if (m === molde) {
      centro ??= (Math.min(...P.map((p) => p[0]!)) + Math.max(...P.map((p) => p[0]!))) / 2;
      if (P.every((p) => Math.abs(p[0]! - centro!) < 0.2)) una.push(t);
    }
    return [];
  });
  if (!una.length) return geo;
  const X = una.flat().map((v) => v.position![0]!),
    x0 = (Math.min(...X) + Math.max(...X)) / 2,
    nuevas = plano.puestos.flatMap((q) => {
      const m = SURTIDAS.find((c) => c.id === q.mesa);
      return m ? m.frentes.map((f) => ({ x: m.x + q.dx, z: m.z + (f === "s" ? 1 : -1) * (m.fondo / 2), s: f === "s" ? -1 : 1 })) : [];
    });
  let puestas = false;
  return rehacer(limpia, (t) => {
    if (puestas) return [t];
    puestas = true;
    const gira = (v: number[], s: number): number[] => [v[0]! * s, v[1]!, v[2]! * s, ...v.slice(3)];
    return [
      t,
      ...nuevas.flatMap(({ x, z, s }) =>
        una.map((u) =>
          u.map((v) => {
            const [a, b, c] = gira([v.position![0]! - x0, v.position![1]!, v.position![2]! - borde], s) as [number, number, number];
            return { ...v, position: [a + x, b, c + z], normal: gira(v.normal!, s) };
          }),
        ),
      ),
    ];
  });
}
/** Las tablas guardan la sombra de las macetas de antes: cada una toma a lo largo la luz de su punto más limpio, el más lejos de todas ellas. */
export function limpiarTablas(geo: BufferGeometry): BufferGeometry {
  return rehacer(geo, (t) => {
    const P = t.map((v) => v.position!),
      m = t[0]!.uv1 && P.every((p) => p[1]! > 0.773 && p[1]! < 0.783) && SURTIDAS.find((q) => P.every((p) => Math.abs(p[0]! - q.x) < q.ancho / 2 + 0.02 && Math.abs(p[2]! - q.z) < q.fondo / 2 + 0.02));
    if (!m) return [t];
    const [a, b, c] = P as [number[], number[], number[]],
      /* cómo cambia la luz al avanzar en x, con z fija */ det = (b[0]! - a[0]!) * (c[2]! - a[2]!) - (c[0]! - a[0]!) * (b[2]! - a[2]!),
      x0 = Math.min(...P.map((p) => p[0]!)),
      x1 = Math.max(...P.map((p) => p[0]!));
    if (x1 - x0 < 0.3 || Math.abs(det) < 1e-7) return [t];
    const paso = [0, 1].map((k) => ((t[1]!.uv1![k]! - t[0]!.uv1![k]!) * (c[2]! - a[2]!) - (t[2]!.uv1![k]! - t[0]!.uv1![k]!) * (b[2]! - a[2]!)) / det),
      libre = (x: number): number => Math.min(...HUELLAS[m.id]!.map((h) => Math.abs(h - x)));
    let mejor = x0 + 0.03;
    for (let x = x0 + 0.03; x < x1 - 0.03; x += 0.01) if (libre(x) > libre(mejor)) mejor = x;
    return [t.map((v) => ({ ...v, uv1: v.uv1!.map((u, k) => u + (mejor - v.position![0]!) * paso[k]!) }))];
  });
}
/** El lienzo de los rótulos creció con las etiquetas nuevas: lo que traía el edificio vuelve a apuntar a su celda. */
export function ampliar(geo: BufferGeometry): BufferGeometry {
  const g = geo.index ? geo.toNonIndexed() : geo,
    uv = g.getAttribute("uv"),
    R = medidas.rotulos,
    antes = Math.ceil(ROTULOS_DE_ANTES / 4),
    ahora = Math.ceil(R.productos.length / 4),
    zonas = Math.ceil(R.zonas.length / 2),
    sal: number[] = [];
  for (let i = 0; i < uv.count; i += 3) {
    const V = [0, 1, 2].map((k) => uv.getY(i + k) * (antes + zonas)),
      /* los letreros de zona van debajo de todas las etiquetas */ baja = (V[0]! + V[1]! + V[2]!) / 3 > antes ? ahora - antes : 0;
    V.forEach((v, k) => sal.push(uv.getX(i + k), (v + baja) / (ahora + zonas)));
  }
  return g.setAttribute("uv", new Float32BufferAttribute(sal, 2));
}

/** Los letreros de zona sin las etiquetas de precio que traía el edificio: esas se ponen todas de nuevo, según lo que lleva hoy cada mesa. */
export function soloZonas(geo: BufferGeometry): BufferGeometry {
  const R = medidas.rotulos,
    ahora = Math.ceil(R.productos.length / 4),
    alto = ahora + Math.ceil(R.zonas.length / 2),
    uv = geo.getAttribute("uv"),
    quedan: number[] = [],
    g = new BufferGeometry();
  for (let i = 0; i < uv.count; i += 3) if (((uv.getY(i) + uv.getY(i + 1) + uv.getY(i + 2)) / 3) * alto > ahora) quedan.push(i, i + 1, i + 2);
  for (const [n, a] of Object.entries(geo.attributes)) g.setAttribute(n, new Float32BufferAttribute(quedan.flatMap((i) => Array.from({ length: a.itemSize }, (_, k) => a.getComponent(i, k))), a.itemSize));
  return g;
}
/** Las etiquetas de precio: copia la forma de una del edificio y planta cada una en el borde de su mesa, con la misma inclinación. */
export function placasNuevas(rotulos: BufferGeometry, celdas: readonly Celda[]): BufferGeometry {
  const hay = esquinas(rotulos, celdas),
    pos: number[] = [],
    nor: number[] = [],
    uv: number[] = [],
    centro = (P: Vector3[]): Vector3 => P.reduce((s, q) => s.add(q), new Vector3()).divideScalar(4);
  for (const q of plano.puestos) {
    const enteras = hay.filter((h) => h.P.filter(Boolean).length === 4),
      /* todas miden igual: si la suya no venía, sirve la forma de cualquiera */ de = enteras.find((h) => h.id === q.producto) ?? enteras[0],
      celda = celdas.find((c) => c.id === q.producto);
    if (!de || !celda) continue;
    const m = mesaDe(q.mesa),
      /* las del edificio tienen su soporte de metal al centro; en la mesa con manta va más alto y más afuera */ corre = mesaNueva(m.id) ? 0.05 : 0,
      manta = m.manta ?? 0,
      c = centro(de.P),
      y = m.alto + 0.045 + manta,
      n = de.P[1]!.clone().sub(de.P[0]!).cross(de.P[3]!.clone().sub(de.P[0]!)).normalize(),
      T = [
        [celda.x, celda.y + celda.alto],
        [celda.x + celda.ancho, celda.y + celda.alto],
        [celda.x + celda.ancho, celda.y],
        [celda.x, celda.y],
      ] as const;
    /* una por cada lado desde donde se compra; el QR va a su izquierda, por eso no queda al centro */
    for (const f of m.frentes) {
      const s = f === "s" ? 1 : -1,
        gira = (f === "o" ? Math.atan2(-1, 0) : Math.atan2(0, s)) - Math.atan2(0, n.z),
        sitio = f === "o" ? new Vector3(m.x - m.ancho / 2 - 0.012, y, m.z + (q.dz ?? 0) + corre) : new Vector3(m.x + q.dx + s * corre, y, m.z + s * (m.fondo / 2 + 0.012 + manta * 2)),
        arriba = new Vector3(0, 1, 0),
        N = n.clone().applyAxisAngle(arriba, gira),
        /* un pelo por delante de su soporte */
        P = de.P.map((p) => p.clone().sub(c).applyAxisAngle(arriba, gira).add(sitio).addScaledVector(N, 0.0036));
      for (const i of [0, 1, 2, 0, 2, 3]) {
        pos.push(...P[i]!.toArray());
        nor.push(...N.toArray());
        uv.push(...T[i]!);
      }
    }
  }
  return new BufferGeometry()
    .setAttribute("position", new Float32BufferAttribute(pos, 3))
    .setAttribute("normal", new Float32BufferAttribute(nor, 3))
    .setAttribute("uv", new Float32BufferAttribute(uv, 2));
}
/** Dos juegos de etiquetas en uno, con lo que hace falta para encontrar cada una. */
export function juntas(a: BufferGeometry, b: BufferGeometry): BufferGeometry {
  const pos: number[] = [],
    uv: number[] = [];
  for (const g of [a, b]) {
    const p = g.getAttribute("position"),
      t = g.getAttribute("uv"),
      n = g.index?.count ?? p.count;
    for (let k = 0; k < n; k++) {
      const i = g.index ? g.index.getX(k) : k;
      pos.push(p.getX(i), p.getY(i), p.getZ(i));
      uv.push(t.getX(i), t.getY(i));
    }
  }
  return new BufferGeometry().setAttribute("position", new Float32BufferAttribute(pos, 3)).setAttribute("uv", new Float32BufferAttribute(uv, 2));
}
