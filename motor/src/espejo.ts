import {
  Box3,
  Frustum,
  Matrix4,
  type Object3D,
  PerspectiveCamera,
  Plane,
  SRGBColorSpace,
  Vector3,
  Vector4,
  type WebGLRenderer,
  WebGLRenderTarget,
} from "three";

const _f = new Frustum(),
  _m = new Matrix4(),
  _p = new Vector3(),
  _x = new Vector3(),
  _y = new Vector3(),
  _z = new Vector3(),
  _l = new Plane(),
  _c = new Vector4(),
  _q = new Vector4();

/**
 * Reflejo de verdad en un piso de agua: la escena vista desde debajo de la superficie. Solo se dibuja el pedazo que cae dentro del agua, así casi
 * todo queda fuera de cámara y cuesta poco. Guarda colores ya de pantalla, con los mismos sombreadores que el lienzo: no hay que compilar otros.
 */
export class Espejo {
  readonly lienzo: WebGLRenderTarget;
  /** de un punto del mundo a su lugar en la imagen */ readonly matriz = new Matrix4();
  private readonly ojo = new PerspectiveCamera();
  private readonly bulto: Box3;
  constructor(
    private readonly y: number,
    /** x0, z0, x1, z1 del agua */ private readonly caja: readonly [number, number, number, number],
    lado: number,
  ) {
    this.bulto = new Box3(new Vector3(caja[0], y - 0.01, caja[1]), new Vector3(caja[2], y + 0.01, caja[3]));
    this.lienzo = new WebGLRenderTarget(lado, lado);
    this.lienzo.texture.colorSpace = SRGBColorSpace;
    this.lienzo.texture.internalFormat = "RGBA8";
    (this.lienzo as { isXRRenderTarget?: boolean }).isXRRenderTarget = true;
    this.ojo.matrixAutoUpdate = this.ojo.matrixWorldAutoUpdate = false;
  }
  /** Devuelve si había algo que reflejar. */
  tomar(r: WebGLRenderer, escena: Object3D, camara: PerspectiveCamera, oculta: Object3D): boolean {
    const { ojo, y } = this;
    _p.setFromMatrixPosition(camara.matrixWorld);
    if (_p.y < y + 0.05) return false;
    if (!_f.setFromProjectionMatrix(_m.multiplyMatrices(camara.projectionMatrix, camara.matrixWorldInverse)).intersectsBox(this.bulto)) return false;
    camara.matrixWorld.extractBasis(_x, _y, _z);
    _p.y = 2 * y - _p.y;
    _y.y *= -1;
    _z.y *= -1;
    _x.crossVectors(_y, _z);
    ojo.matrixWorld.makeBasis(_x, _y, _z).setPosition(_p);
    ojo.matrixWorldInverse.copy(ojo.matrixWorld).invert();
    /* lo que abarca la cámara (con izquierda y derecha cambiadas), recortado a donde está el agua */
    const P = camara.projectionMatrix.elements,
      lados = [(-1 - P[8]!) / P[0]!, (1 - P[8]!) / P[0]!, (-1 + P[9]!) / P[5]!, (1 + P[9]!) / P[5]!];
    let x0 = Infinity,
      x1 = -Infinity,
      y0 = Infinity,
      y1 = -Infinity,
      cerca = false;
    for (const x of [this.caja[0], this.caja[2]])
      for (const z of [this.caja[1], this.caja[3]]) {
        _x.set(x, y, z).applyMatrix4(ojo.matrixWorldInverse);
        if (_x.z > -0.1) cerca = true;
        else {
          x0 = Math.min(x0, _x.x / -_x.z);
          x1 = Math.max(x1, _x.x / -_x.z);
          y0 = Math.min(y0, _x.y / -_x.z);
          y1 = Math.max(y1, _x.y / -_x.z);
        }
      }
    if (x0 === Infinity) return false;
    if (cerca) [x0, x1, y0, y1] = lados as [number, number, number, number];
    else {
      const mx = (x1 - x0) * 0.04,
        my = (y1 - y0) * 0.04;
      x0 = Math.max(lados[0]!, x0 - mx);
      x1 = Math.min(lados[1]!, x1 + mx);
      y0 = Math.max(lados[2]!, y0 - my);
      y1 = Math.min(lados[3]!, y1 + my);
      if (x0 >= x1 || y0 >= y1) return false;
    }
    const n = 0.05;
    ojo.projectionMatrix.makePerspective(x0 * n, x1 * n, y1 * n, y0 * n, n, camara.far);
    this.matriz
      .set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1)
      .multiply(ojo.projectionMatrix)
      .multiply(ojo.matrixWorldInverse);
    /* el plano cercano se inclina hasta la superficie: lo de abajo no se refleja (Lengyel) */
    _l.setComponents(0, 1, 0, -y).applyMatrix4(ojo.matrixWorldInverse);
    _c.set(_l.normal.x, _l.normal.y, _l.normal.z, _l.constant);
    const E = ojo.projectionMatrix.elements;
    _q.set((Math.sign(_c.x) + E[8]!) / E[0]!, (Math.sign(_c.y) + E[9]!) / E[5]!, -1, (1 + E[10]!) / E[14]!);
    _c.multiplyScalar(2 / _c.dot(_q));
    E[2] = _c.x;
    E[6] = _c.y;
    E[10] = _c.z + 1;
    E[14] = _c.w;
    ojo.projectionMatrixInverse.copy(ojo.projectionMatrix).invert();
    const antes = r.getRenderTarget(),
      s = r.shadowMap.needsUpdate,
      v = oculta.visible;
    oculta.visible = false;
    r.shadowMap.needsUpdate = false;
    r.setRenderTarget(this.lienzo);
    r.render(escena, ojo);
    r.setRenderTarget(antes);
    r.shadowMap.needsUpdate = s;
    oculta.visible = v;
    return true;
  }
  destruir(): void {
    this.lienzo.dispose();
  }
}
