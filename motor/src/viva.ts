import {
  DoubleSide,
  Matrix4,
  MeshBasicMaterial,
  OrthographicCamera,
  type Object3D,
  Vector3,
  type WebGLRenderer,
  type WebGLRenderTarget,
} from "three";
import { gente, LADO, viva } from "./materiales";
import { mapaSombra } from "./sol";
const SESGO = new Matrix4().set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1);

/**
 * Sombra de lo que acompaña al visitante. La del edificio y las plantas es fija (se calcula una vez); esta es un mapa pequeño
 * que solo cubre lo que está en movimiento y se vuelve a dibujar cuando cambia: cuesta una fracción de rehacer la sombra de toda la sala.
 */
export class SombraViva {
  private readonly rt: WebGLRenderTarget;
  private readonly cam: OrthographicCamera;
  private readonly atras = new Vector3();
  private readonly negro = new MeshBasicMaterial({ colorWrite: false, side: DoubleSide });
  constructor(
    sol: Vector3,
    private readonly radio = 1.05,
    lado = 640,
  ) {
    this.rt = mapaSombra(lado);
    this.cam = new OrthographicCamera(-radio, radio, radio, -radio, 0.01, radio * 4);
    this.atras
      .copy(sol)
      .normalize()
      .multiplyScalar(-radio * 2);
  }
  /** Dibuja solo lo que cuelga de `moviles`, visto desde el sol. Lo que deforma su malla trae su propio material negro (allowOverride = false). */
  dibujar(r: WebGLRenderer, moviles: Object3D & { overrideMaterial: unknown }, x: number, y: number, z: number): void {
    const c = this.cam,
      t = (2 * this.radio) / this.rt.width;
    c.position.set(Math.round(x / t) * t, y, Math.round(z / t) * t).add(this.atras);
    c.lookAt(c.position.x - this.atras.x, y, c.position.z - this.atras.z);
    c.updateMatrixWorld();
    viva.uVivaM.value.copy(SESGO).multiply(c.projectionMatrix).multiply(c.matrixWorldInverse);
    const antes = r.getRenderTarget(),
      pend = r.shadowMap.needsUpdate,
      tapa = moviles.overrideMaterial;
    r.shadowMap.needsUpdate = false;
    viva.uViva.value = 0;
    viva.uVivaMapa.value = null;
    moviles.overrideMaterial = this.negro;
    r.setRenderTarget(this.rt);
    r.render(moviles, c);
    r.setRenderTarget(antes);
    moviles.overrideMaterial = tapa;
    r.shadowMap.needsUpdate = pend;
    viva.uVivaMapa.value = this.rt.depthTexture;
    viva.uVivaPx.value = 1 / this.rt.width;
    viva.uVivaN.value = t * 2.5;
    viva.uViva.value = 1;
  }
  destruir(): void {
    if (viva.uVivaMapa.value === this.rt.depthTexture) {
      viva.uViva.value = 0;
      viva.uVivaMapa.value = null;
    }
    this.rt.depthTexture?.dispose();
    this.rt.dispose();
    this.negro.dispose();
  }
}

/** Sombra del sol de la gente: un mapa partido en cuadros, uno por persona, que siguen a cada una. */
export class SombraGente {
  private readonly rt: WebGLRenderTarget;
  private readonly cam: OrthographicCamera;
  private readonly giro = new Matrix4();
  private readonly negro = new MeshBasicMaterial({ colorWrite: false, side: DoubleSide });
  private readonly e: Vector3[];
  constructor(
    sol: Vector3,
    private readonly radio = 1.02,
    private readonly lado = 1024,
  ) {
    const R = radio,
      c = (this.cam = new OrthographicCamera(-R, R, R, -R, 0.01, R * 4)),
      S = sol.clone().normalize();
    this.rt = mapaSombra((lado / 2) * LADO);
    this.rt.scissorTest = true;
    c.lookAt(S);
    c.updateMatrixWorld();
    this.giro.copy(c.matrixWorldInverse).premultiply(new Matrix4().makeScale(1, 1, -1));
    this.e = [0, 1, 2].map(
      (k) => new Vector3(this.giro.elements[k], this.giro.elements[k + 4], this.giro.elements[k + 8]),
    );
    gente.uGenteM.value.copy(this.giro);
    gente.uGenteK.value.set(1 / (2 * R), 1 / (2 * R), 1 / (R * 4 - 0.01));
    gente.uGentePx.value = 2 / (lado * LADO);
    gente.uGenteMapa.value = this.rt.depthTexture;
  }
  /** Vuelve a dibujar la sombra de la persona `i`, que está en (x, z). `casa` contiene solo lo suyo. */
  dibujar(
    r: WebGLRenderer,
    i: number,
    casa: Object3D & { overrideMaterial: unknown },
    x: number,
    z: number,
    y = 0.84,
  ): void {
    const { cam: c, radio: R, e, lado } = this,
      h = lado / 2,
      t = (4 * R) / lado,
      C = _p.set(x, y, z),
      a = Math.round(C.dot(e[0]!) / t) * t,
      b = Math.round(C.dot(e[1]!) / t) * t,
      d = C.dot(e[2]!) - R * 2;
    c.position.set(0, 0, 0).addScaledVector(e[0]!, a).addScaledVector(e[1]!, b).addScaledVector(e[2]!, d);
    c.updateMatrixWorld();
    gente.uGenteO.value[i]!.set(a - R, b - R, d + 0.01, 1);
    const q = this.rt,
      antes = r.getRenderTarget(),
      pend = r.shadowMap.needsUpdate,
      tapa = casa.overrideMaterial,
      n = gente.uGenteN.value,
      v = viva.uViva.value,
      mapa = gente.uGenteMapa.value,
      X = (i % LADO) * h,
      Y = Math.floor(i / LADO) * h;
    q.viewport.set(X, Y, h, h);
    q.scissor.set(X, Y, h, h);
    r.shadowMap.needsUpdate = false;
    gente.uGenteN.value = 0;
    viva.uViva.value = 0;
    gente.uGenteMapa.value = null;
    casa.overrideMaterial = this.negro;
    r.setRenderTarget(q);
    r.render(casa, c);
    r.setRenderTarget(antes);
    casa.overrideMaterial = tapa;
    r.shadowMap.needsUpdate = pend;
    gente.uGenteN.value = n;
    viva.uViva.value = v;
    gente.uGenteMapa.value = mapa;
  }
  destruir(): void {
    gente.uGenteN.value = 0;
    gente.uGenteMapa.value = null;
    for (const o of gente.uGenteO.value) o.w = 0;
    this.rt.depthTexture?.dispose();
    this.rt.dispose();
    this.negro.dispose();
  }
}
const _p = new Vector3();
