import {
  type BufferGeometry,
  DoubleSide,
  DynamicDrawUsage,
  InstancedBufferAttribute,
  InstancedMesh,
  type Matrix4,
  MeshBasicMaterial,
  MeshDepthMaterial,
  type MeshStandardMaterial,
  type Texture,
  type WebGLProgramParametersWithUniforms,
} from "three";
import { CRECER, materialPlanta } from "./materiales";

/** Lo que se sabe de una mata al dibujarla. */
export interface Aspecto {
  /** 0 recién brota, 1 madura */ vida: number;
  /** 0 fresca, 1 marchita */ sed: number;
  azar: number;
  /** 1: ya sin su fruto */ corte: number;
}
const brotar = (s: WebGLProgramParametersWithUniforms, corte: { value: number }): void => {
  s.uniforms.uCorte = corte;
  s.vertexShader = s.vertexShader
    .replace("#include <common>", () => `#include <common>\n${CRECER}`)
    .replace("#include <begin_vertex>", () => "#include <begin_vertex>\ntransformed = brotar( transformed );");
};

/** Todas las matas de un mismo cultivo: una sola llamada de dibujo y cada una en su propio momento de vida. */
export class Cultivo {
  readonly malla: InstancedMesh;
  /** la misma mata en negro, para la sombra que se redibuja al crecer */ readonly sombra: InstancedMesh;
  private readonly datos: InstancedBufferAttribute;
  private readonly materiales: { dispose(): void }[];
  constructor(geo: BufferGeometry, tex: { map: Texture; nra: Texture }, corte: number, tope: number, nombre: string) {
    const uCorte = { value: corte },
      g = geo.clone();
    this.datos = new InstancedBufferAttribute(new Float32Array(tope * 4), 4);
    this.datos.setUsage(DynamicDrawUsage);
    g.setAttribute("mata", this.datos);
    const mat: MeshStandardMaterial = materialPlanta({ ...tex, crece: uCorte }),
      negro = new MeshBasicMaterial({ colorWrite: false, side: DoubleSide }),
      hondo = new MeshDepthMaterial({ side: DoubleSide });
    negro.allowOverride = false;
    for (const [m, k] of [
      [negro, "mata negra"],
      [hondo, "mata honda"],
    ] as const) {
      m.onBeforeCompile = (s: WebGLProgramParametersWithUniforms) => brotar(s, uCorte);
      m.customProgramCacheKey = () => k;
    }
    this.malla = new InstancedMesh(g, mat, tope);
    this.malla.customDepthMaterial = hondo;
    this.sombra = new InstancedMesh(g, negro, tope);
    this.sombra.instanceMatrix = this.malla.instanceMatrix;
    for (const m of [this.malla, this.sombra]) {
      m.frustumCulled = false;
      m.count = 0;
      m.matrixAutoUpdate = false;
    }
    this.malla.receiveShadow = this.malla.castShadow = true;
    this.malla.instanceMatrix.setUsage(DynamicDrawUsage);
    this.malla.name = nombre;
    this.sombra.visible = false;
    this.materiales = [mat, negro, hondo];
  }
  pon(i: number, m: Matrix4, a: Aspecto): void {
    this.malla.setMatrixAt(i, m);
    this.datos.setXYZW(i, a.vida, a.sed, a.azar, a.corte);
    this.malla.instanceMatrix.needsUpdate = this.datos.needsUpdate = true;
  }
  set cuantas(n: number) {
    this.malla.count = this.sombra.count = n;
  }
  get cuantas(): number {
    return this.malla.count;
  }
  destruir(): void {
    this.malla.geometry.dispose();
    this.malla.dispose();
    this.sombra.dispose();
    for (const m of this.materiales) m.dispose();
  }
}
