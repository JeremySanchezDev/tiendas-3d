import { InstancedMesh, PlaneGeometry, ShaderMaterial } from "three";
import { matriz } from "@motor/lote";
import { HUELLAS, medidas, unidades } from "../datos/plano";

/** La sombra de contacto bajo cada maceta de las mesas: sin ella parecen flotar donde no les da el sol. Todas en un solo dibujo. */
export function apoyos(): InstancedMesh {
  const L = unidades().filter((u) => u.mesa.id in HUELLAS),
    m = new InstancedMesh(
      new PlaneGeometry(1, 1).rotateX(-Math.PI / 2),
      new ShaderMaterial({
        transparent: true,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -2,
        polygonOffsetUnits: -2,
        vertexShader: /* glsl */ `varying vec2 vU; void main() { vU = uv * 2. - 1.; gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4( position, 1. ); }`,
        fragmentShader: /* glsl */ `varying vec2 vU; void main() { float r = length( vU ); gl_FragColor = vec4( .05, .035, .02, .62 * ( 1. - smoothstep( .3, 1., r ) ) ); }`,
      }),
      L.length,
    );
  L.forEach((u, i) => m.setMatrixAt(i, matriz(u.x, u.y + 0.0015, u.z, 0, (medidas.plantas[u.producto]?.radio ?? 0.09) * 2.9)));
  m.name = "apoyos";
  m.matrixAutoUpdate = false;
  /* sobre lo opaco y antes de los cristales */ m.renderOrder = -1;
  m.computeBoundingSphere();
  return m;
}
