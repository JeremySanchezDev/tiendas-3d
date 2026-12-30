import { BufferAttribute, BufferGeometry } from "three";
import type { Malla } from "@motor/paquete";
import { EN_MACETA, TIERRA_MACETA } from "../datos/plano";

/** Los triángulos de una planta de mesa que son maceta y tierra. */
function maceta(g: BufferGeometry): number[] {
  const P = g.attributes.position!,
    I = g.index!,
    sal: number[] = [];
  for (let i = 0; i < I.count; i += 3) {
    const t = [I.getX(i), I.getX(i + 1), I.getX(i + 2)],
      radio = t.map((k) => Math.hypot(P.getX(k), P.getZ(k)));
    if (t.every((k, j) => P.getY(k) < 0.165 && radio[j]! < 0.115) && radio.some((r) => r > 0.025)) sal.push(...t);
  }
  return sal;
}
/** Una planta joven de las que crecen en el suelo, puesta en la maceta de otra. */
function juntar(planta: BufferGeometry, otra: BufferGeometry, escala: number): BufferGeometry {
  const suya = maceta(otra),
    usa = [...new Set(suya)],
    en = new Map(usa.map((k, i) => [k, i])),
    n = usa.length,
    np = planta.attributes.position!.count,
    g = new BufferGeometry();
  for (const [nombre, a] of Object.entries(planta.attributes)) {
    const b = otra.attributes[nombre];
    if (!b) continue;
    const w = a.itemSize,
      Tipo = a.array.constructor as new (n: number) => Float32Array,
      sal = new Tipo((n + np) * w);
    usa.forEach((k, i) => {
      for (let c = 0; c < w; c++) sal[i * w + c] = b.array[k * w + c]!;
    });
    sal.set(a.array as Float32Array, n * w);
    if (nombre === "position")
      for (let i = n; i < n + np; i++) for (let c = 0; c < 3; c++) sal[i * 3 + c] = sal[i * 3 + c]! * escala + (c === 1 ? TIERRA_MACETA : 0);
    g.setAttribute(nombre, new BufferAttribute(sal, w, a.normalized));
  }
  g.setIndex([...suya.map((k) => en.get(k)!), ...Array.from(planta.index!.array, (k) => k + n)]);
  g.computeBoundingBox();
  g.computeBoundingSphere();
  return g;
}
/** Añade a las plantas las que se llevan en maceta aunque en el vivero crezcan en el suelo. `zonas`: los modelos de las tres zonas, si llegaron. */
export function ponerEnMaceta(P: Map<string, Malla>, zonas: Map<string, Malla> | null = null): void {
  for (const [id, { de, escala, malla }] of Object.entries(EN_MACETA))
    for (const v of [1, 2])
      for (const lod of [1, 2]) {
        /* algunas tienen un solo modelo; y sin los de las zonas, su sitio lo ocupa otra mata */
        const busca = (n: string): Malla | undefined => P.get(n) ?? zonas?.get(n),
          m = busca(malla ? `${malla}_${lod}` : `${de}_${v}_${lod}`) ?? busca(`${de}_1_${lod}`) ?? P.get(`aji_${v}_${lod}`)!,
          geo = juntar(m.geo, P.get(`algodon_${v}_${lod}`)!.geo, escala);
        P.set(`${id}_${v}_${lod}`, { ...m, geo, caja: geo.boundingBox!, niveles: [[0, geo.index!.count]] });
      }
}
