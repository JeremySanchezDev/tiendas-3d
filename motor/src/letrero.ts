import { Group, Mesh, MeshBasicMaterial, MeshStandardMaterial } from "three";
import type { Malla } from "./paquete";

/** El letrero con volumen de la tienda (arte/comun/letreros.py). Su origen es de donde cuelga. */
export function letrero(M: Map<string, Malla>, x: number, y: number, z: number, sombra: boolean): Group {
  const g = new Group();
  g.name = "letrero";
  g.position.set(x, y, z);
  for (const [n, { geo }] of M) {
    const m = new Mesh(
      geo,
      n === "luz"
        ? new MeshBasicMaterial({ vertexColors: true })
        : new MeshStandardMaterial({ vertexColors: true, roughness: 0.42, metalness: 0.05 }),
    );
    m.name = `letrero_${n}`;
    m.castShadow = sombra;
    m.receiveShadow = n !== "luz";
    m.matrixAutoUpdate = false;
    g.add(m);
  }
  return g;
}
