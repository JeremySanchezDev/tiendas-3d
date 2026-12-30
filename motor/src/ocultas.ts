import {
  Box3,
  BoxGeometry,
  type Camera,
  DoubleSide,
  Frustum,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  Scene,
  Vector3,
  type WebGLRenderer,
} from "three";

interface Bulto {
  caja: Box3;
  ver: (si: boolean) => void;
  malla: Mesh;
  /** pregunta que la gráfica aún no contesta */ duda: WebGLQuery | null;
  libre: WebGLQuery | null;
  /** respuestas seguidas de «no se ve» */ nadas: number;
  dentro: boolean;
  visible: boolean;
}
/** aire alrededor de cada caja: la respuesta llega un cuadro o dos tarde, y así aparece antes de asomar */
const AIRE = 0.3,
  _m = new Matrix4(),
  _f = new Frustum(),
  _o = new Vector3();

/**
 * Solo se dibuja lo que se ve desde los ojos. Lo que cae fuera de la vista se descarta con una cuenta; de lo que cae dentro, la gráfica dice si
 * algún punto de su caja asoma por delante de lo ya dibujado (consulta de oclusión): lo que queda entero detrás de una pared no se dibuja.
 */
export class Ocultas {
  private readonly bultos: Bulto[] = [];
  private n = 0;
  private pregunta = false;
  private readonly escena = new Scene();
  private readonly geo = new BoxGeometry(1, 1, 1);
  private readonly mat = new MeshBasicMaterial({ colorWrite: false, depthWrite: false, side: DoubleSide });
  constructor(private readonly r: WebGLRenderer) {
    this.escena.matrixWorldAutoUpdate = false;
    r.domElement.addEventListener("webglcontextrestored", this.olvidar);
  }
  /** Al recuperar la gráfica, las preguntas de antes ya no existen. */
  private olvidar = (): void => {
    for (const b of this.bultos) {
      b.duda = b.libre = null;
      b.nadas = 0;
    }
  };
  /** Todo a la vista: para lo que se dibuja desde otro sitio, como un reflejo. */
  todo(): void {
    for (const b of this.bultos) if (!b.visible) b.ver((b.visible = true));
  }
  vigilar(caja: Box3, ver: (si: boolean) => void): void {
    const gl = this.r.getContext() as WebGL2RenderingContext,
      malla = new Mesh(this.geo, this.mat),
      b: Bulto = { caja: caja.clone().expandByScalar(AIRE), ver, malla, duda: null, libre: null, nadas: 0, dentro: true, visible: true };
    b.caja.getCenter(malla.position);
    b.caja.getSize(malla.scale);
    malla.updateMatrix();
    malla.matrixWorld.copy(malla.matrix);
    malla.matrixAutoUpdate = malla.frustumCulled = false;
    malla.onBeforeRender = () => {
      b.duda = b.libre ?? gl.createQuery();
      b.libre = null;
      if (b.duda) gl.beginQuery(gl.ANY_SAMPLES_PASSED_CONSERVATIVE, b.duda);
    };
    malla.onAfterRender = () => {
      if (b.duda) gl.endQuery(gl.ANY_SAMPLES_PASSED_CONSERVATIVE);
    };
    this.escena.add(malla);
    this.bultos.push(b);
  }
  /** Antes de dibujar: quita lo que no se verá. */
  antes(c: Camera): void {
    const gl = this.r.getContext() as WebGL2RenderingContext,
      n = this.n++,
      /* al rehacer las sombras cuenta también lo que no se ve */ todo = this.r.shadowMap.needsUpdate;
    c.getWorldPosition(_o);
    _f.setFromProjectionMatrix(_m.multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse));
    this.pregunta = false;
    this.bultos.forEach((b, i) => {
      if (b.duda && gl.getQueryParameter(b.duda, gl.QUERY_RESULT_AVAILABLE)) {
        b.nadas = gl.getQueryParameter(b.duda, gl.QUERY_RESULT) ? 0 : b.nadas + 1;
        b.libre = b.duda;
        b.duda = null;
      }
      const entra = _f.intersectsBox(b.caja),
        encima = b.caja.containsPoint(_o);
      /* al volver a entrar en la vista se da por visible hasta que se sepa */
      if (!entra || encima || !b.dentro) b.nadas = 0;
      b.dentro = entra;
      const si = todo || (entra && b.nadas < 2);
      /* lo que ya se ve se vuelve a preguntar por turnos; lo tapado, siempre: así asoma a tiempo */
      b.malla.visible = entra && !encima && !b.duda && (b.nadas > 0 || (n + i) % 8 === 0);
      if (b.malla.visible) this.pregunta = true;
      if (si !== b.visible) b.ver((b.visible = si));
    });
  }
  /** Con lo demás ya dibujado: pregunta por cada caja. No pinta nada. */
  despues(c: Camera): void {
    if (!this.pregunta) return;
    const { r } = this,
      a = r.autoClear;
    r.autoClear = false;
    r.render(this.escena, c);
    r.autoClear = a;
  }
  /** Lo vigilado, lo que está en cámara y lo que se dibuja. */
  censo(): { hay: number; enVista: number; dibuja: number } {
    const B = this.bultos;
    return { hay: B.length, enVista: B.filter((b) => b.dentro).length, dibuja: B.filter((b) => b.visible).length };
  }
  destruir(): void {
    const gl = this.r.getContext() as WebGL2RenderingContext;
    this.r.domElement.removeEventListener("webglcontextrestored", this.olvidar);
    for (const b of this.bultos) for (const q of [b.duda, b.libre]) if (q) gl.deleteQuery(q);
    this.geo.dispose();
    this.mat.dispose();
  }
}
