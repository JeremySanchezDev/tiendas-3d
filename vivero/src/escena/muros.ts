import { ClampToEdgeWrapping, DataTexture, type MeshStandardMaterial, NoColorSpace, SRGBColorSpace, type Texture } from "three";
import type { Etapa } from "@motor/etapa";
import { materialMuro } from "@motor/materiales";
import type { IdTierra } from "../datos/chacra";

/** La imagen de un muro mide 3,1 m de lado: su alto entero, con la base abajo. A lo largo se repite. */
export const PANO = 3.1;
/** De qué es el muro de cada zona, cuánto sobresale lo que más sobresale (m) y su color mientras llega la imagen. */
const DE: Record<IdTierra, { imagen: string; relieve: number; color: [number, number, number] }> = {
  costa: { imagen: "adobe", relieve: 0.05, color: [176, 139, 100] },
  sierra: { imagen: "inca", relieve: 0.059, color: [132, 128, 118] },
  selva: { imagen: "cana", relieve: 0.09, color: [168, 135, 82] },
};
const liso = (c: [number, number, number, number], color: boolean): DataTexture => {
  const t = new DataTexture(new Uint8Array(c), 1, 1);
  t.colorSpace = color ? SRGBColorSpace : NoColorSpace;
  t.needsUpdate = true;
  return t;
};

/** Los muros de las tres zonas: adobe con base de canto rodado, piedra labrada y caña amarrada. Se ven desde el primer momento lisos y se visten al llegar sus imágenes. */
export class Muros {
  readonly de: Record<IdTierra, MeshStandardMaterial>;
  private pedidos = false;
  constructor(relieve: boolean) {
    const nra = liso([128, 128, 235, 255], false);
    this.de = Object.fromEntries(
      Object.entries(DE).map(([id, m]) => [id, materialMuro({ map: liso([...m.color, 255], true), nra, fondo: relieve ? m.relieve / PANO : 0 })]),
    ) as Record<IdTierra, MeshStandardMaterial>;
  }
  async vestir(etapa: Etapa): Promise<void> {
    if (this.pedidos) return;
    this.pedidos = true;
    for (const [id, { imagen }] of Object.entries(DE)) {
      const trae = async (n: string, color: boolean): Promise<Texture> => {
          const t = await etapa.textura(`muro_${imagen}_${n}`, { color, repite: true });
          t.wrapT = ClampToEdgeWrapping;
          return t;
        },
        [map, nra] = await Promise.all([trae("albedo", true), trae("nra", false)]).catch(() => {
          this.pedidos = false; // se vuelve a intentar al entrar a una zona
          return [null, null];
        });
      if (!map || !nra) return;
      const m = this.de[id as IdTierra];
      m.map = map;
      m.normalMap = nra;
    }
  }
}
