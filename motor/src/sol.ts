import {
  DepthTexture,
  type DirectionalLight,
  LessEqualCompare,
  LinearFilter,
  Matrix4,
  RedFormat,
  UnsignedIntType,
  Vector3,
  WebGLRenderTarget,
} from "three";
/**
 * Dónde se dibuja una sombra. Solo se mira su profundidad, pero la gráfica pide además una imagen de color del mismo tamaño: three la hace de cuatro
 * bytes por punto, 60 MB en la del sol. Con uno basta.
 */
export function mapaSombra(ancho: number, alto = ancho): WebGLRenderTarget & { depthTexture: DepthTexture } {
  const d = new DepthTexture(ancho, alto, UnsignedIntType);
  d.compareFunction = LessEqualCompare;
  d.minFilter = d.magFilter = LinearFilter;
  return new WebGLRenderTarget(ancho, alto, {
    depthTexture: d,
    format: RedFormat,
    generateMipmaps: false,
  }) as WebGLRenderTarget & { depthTexture: DepthTexture };
}
/** Apunta la cámara de la sombra del sol a unas esquinas, sin cambiar su mapa. Devuelve el ancho y el alto de lo que abarca. */
export function enfocarSol(s: DirectionalLight, esquinas: readonly [number, number, number][]): [number, number] {
  s.updateMatrixWorld();
  s.target.updateMatrixWorld();
  const c = s.shadow.camera,
    m = new Matrix4()
      .lookAt(s.position, s.target.position, new Vector3(0, 1, 0))
      .setPosition(s.position)
      .invert(),
    v = new Vector3(),
    lo = new Vector3(1e9, 1e9, 1e9),
    hi = new Vector3(-1e9, -1e9, -1e9);
  for (const e of esquinas) {
    v.set(...e).applyMatrix4(m);
    lo.min(v);
    hi.max(v);
  }
  c.left = lo.x;
  c.right = hi.x;
  c.bottom = lo.y;
  c.top = hi.y;
  c.near = -hi.z - 0.2;
  c.far = -lo.z + 0.2;
  c.updateProjectionMatrix();
  return [hi.x - lo.x, hi.y - lo.y];
}
/** Ajusta la cámara de la sombra del sol a las esquinas de la sala, para que ningún punto del mapa se desperdicie. */
export function encuadrarSol(s: DirectionalLight, esquinas: readonly [number, number, number][], lado: number): void {
  const [w, h] = enfocarSol(s, esquinas),
    a = Math.max(w, h);
  s.shadow.mapSize.set(
    Math.min(lado, Math.ceil((lado * w) / a / 64) * 64),
    Math.min(lado, Math.ceil((lado * h) / a / 64) * 64),
  );
  s.shadow.map = mapaSombra(s.shadow.mapSize.x, s.shadow.mapSize.y);
  s.shadow.radius = 1.6;
  s.shadow.bias = -0.00025;
  s.shadow.normalBias = 0.012;
  s.shadow.autoUpdate = true;
}
