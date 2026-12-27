import {
  BatchedMesh,
  Color,
  Frustum,
  Matrix4,
  Sphere,
  Vector3,
  type BufferGeometry,
  type Camera,
  type Material,
} from "three";
import type { Malla } from "./paquete";

interface Pieza {
  lods: number[];
  lod: number;
  x: number;
  y: number;
  z: number;
  radio: number;
  visible: boolean;
  fija: number;
}
const _m = new Matrix4(),
  _v = new Vector3(),
  _s = new Sphere();

/** Todas las plantas y objetos en una sola malla: una llamada de dibujo, y cada copia con el detalle que pide su distancia. */
export class Lote {
  readonly malla: BatchedMesh;
  private readonly geos = new Map<string, number>();
  private readonly esferas = new Map<number, Sphere>();
  readonly piezas: Pieza[] = [];
  private libres: number[] = [];
  triangulos = 0;
  constructor(material: Material, fuentes: Iterable<[string, Malla]>, capacidad: number) {
    const F = [...fuentes];
    let nv = 0,
      ni = 0;
    for (const [, m] of F) {
      nv += m.geo.attributes.position!.count;
      ni += m.geo.index!.count;
    }
    this.malla = new BatchedMesh(capacidad, nv, ni, material);
    this.malla.sortObjects = true;
    this.malla.perObjectFrustumCulled = true;
    this.malla.frustumCulled = false;
    this.malla.castShadow = this.malla.receiveShadow = true;
    for (const [n, m] of F) {
      const id = this.malla.addGeometry(m.geo);
      this.geos.set(n, id);
      this.esferas.set(id, m.geo.boundingSphere!.clone());
    }
    // las sombras se dibujan siempre con el detalle bajo: son borrosas y salen mucho más baratas
    const m = this.malla,
      base = m.onBeforeShadow;
    m.onBeforeShadow = (...a: Parameters<typeof base>) => {
      this.ponerLods(true);
      base.apply(m, a);
      this.ponerLods(false);
    };
  }
  private ponerLods(minimo: boolean): void {
    this.piezas.forEach((p, i) => {
      if (p.lods.length > 1) {
        const l = p.lods[minimo ? p.lods.length - 1 : p.lod]!;
        if (this.malla.getGeometryIdAt(i) !== l) this.malla.setGeometryIdAt(i, l);
      }
    });
  }
  tiene(n: string): boolean {
    return this.geos.has(n);
  }
  /** nombres: del más detallado al más simple. */
  agrega(nombres: string[], m: Matrix4, color?: Color): number {
    const lods = nombres.map((n) => {
        const g = this.geos.get(n);
        if (g === undefined) throw new Error(`No existe la malla ${n}`);
        return g;
      }),
      id = this.malla.addInstance(lods.at(-1)!);
    this.piezas[id] = { lods, lod: lods.length - 1, x: 0, y: 0, z: 0, radio: 0, visible: true, fija: -1 };
    this.pon(id, m);
    if (color) this.malla.setColorAt(id, color);
    return id;
  }
  pon(id: number, m: Matrix4): void {
    this.malla.setMatrixAt(id, m);
    const p = this.piezas[id]!,
      e = this.esferas.get(p.lods.at(-1)!)!;
    _s.copy(e).applyMatrix4(m);
    p.x = _s.center.x;
    p.y = _s.center.y;
    p.z = _s.center.z;
    p.radio = _s.radius;
  }
  ver(id: number, si: boolean): void {
    const p = this.piezas[id]!;
    if (p.visible !== si) {
      p.visible = si;
      this.malla.setVisibleAt(id, si);
    }
  }
  tono(id: number, c: Color): void {
    this.malla.setColorAt(id, c);
  }
  fijarLod(id: number, l: number): void {
    this.piezas[id]!.fija = l;
  }
  /** Elige el detalle según el tamaño con que se ve (distancia y volumen), con un margen para que no parpadee en el límite. */
  detallar(cam: Vector3, limites: readonly number[]): void {
    for (let i = 0; i < this.piezas.length; i++) {
      const p = this.piezas[i]!;
      if (!p.visible || p.lods.length < 2) continue;
      let l = p.fija;
      if (l < 0) {
        const d = (Math.hypot(p.x - cam.x, p.y - cam.y, p.z - cam.z) - p.radio * 0.5) * Math.min(1.8, 0.34 / p.radio);
        l = p.lods.length - 1;
        for (let k = 0; k < p.lods.length - 1; k++)
          if (d < limites[k]! * (p.lod <= k ? 1.12 : 1)) {
            l = k;
            break;
          }
      }
      if (l !== p.lod) {
        p.lod = l;
        this.malla.setGeometryIdAt(i, p.lods[l]!);
      }
    }
  }
  /** Piezas dentro de cámara y triángulos que suponen (para las mediciones). */
  censo(cam: Camera): { piezas: number; triangulos: number } {
    const f = new Frustum().setFromProjectionMatrix(_m.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse));
    let n = 0,
      t = 0;
    for (const p of this.piezas) {
      if (!p.visible) continue;
      _s.center.set(p.x, p.y, p.z);
      _s.radius = p.radio;
      if (!f.intersectsSphere(_s)) continue;
      n++;
      t += this.malla.getGeometryRangeAt(p.lods[p.lod]!)!.count / 3;
    }
    return { piezas: n, triangulos: t };
  }
  destruir(): void {
    this.malla.dispose();
    this.libres.length = 0;
  }
}
/** vuelco: inclinación hacia su izquierda, antes de girar. */
export const matriz = (x: number, y: number, z: number, giro = 0, escala = 1, vuelco = 0): Matrix4 => {
  const m = new Matrix4().makeRotationY(giro);
  if (vuelco) m.multiply(new Matrix4().makeRotationZ(vuelco));
  return m.scale(_v.set(escala, escala, escala)).setPosition(x, y, z);
};
export type { BufferGeometry };
