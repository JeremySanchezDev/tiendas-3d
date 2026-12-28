import {
  Bone,
  DetachedBindMode,
  Matrix4,
  type MeshStandardMaterial,
  Quaternion,
  Skeleton,
  SkinnedMesh,
  type Texture,
  Vector3,
} from "three";
import { materialGente } from "./materiales";
import type { Malla } from "./paquete";
import { hacia, mezcla } from "./suave";

/** Cuánto se cierran desde la mano en reposo, en radianes: los nudillos, las falanges de en medio, las puntas y el pulgar. */
type Cierre = readonly [number, number, number, number];
const SUELTA: Cierre = [-0.4, -0.26, -0.16, 0.04],
  /** por delante de los ojos, algo más abiertas */ FRENTE: Cierre = [-0.52, -0.36, -0.22, 0],
  /** alrededor de una barra */ BARRA: Cierre = [0.62, 0.72, 0.42, 0.55],
  /** del pulgar al meñique: los de afuera se recogen más */ PARTE = [1, 0.82, 0.96, 1.08, 1.2],
  UNO = new Vector3(1, 1, 1),
  _q = new Quaternion(),
  _m = new Matrix4();
interface Dedo {
  hueso: number;
  padre: number;
  eje: Vector3;
  /** dedo (0 es el pulgar) y falange */ d: number;
  f: number;
}

/** Las manos de quien visita, con sus cinco dedos (arte/comun/manos.py). Van atadas al antebrazo y a la muñeca de su Persona. */
export class Manos {
  readonly malla: SkinnedMesh;
  readonly material: MeshStandardMaterial;
  /** 1: se dibujan por delante de lo que haya pegado a la cara, como si nunca lo atravesaran */ readonly cerca = {
    value: 0,
  };
  private readonly R: Vector3[];
  private readonly P: Vector3[];
  private readonly Q: Quaternion[];
  private readonly brazos: { ante: number; mano: number; dedos: Dedo[] }[];
  private readonly cierre = [[...SUELTA], [...SUELTA]];
  private readonly esqueleto: Skeleton;
  private t = 0;

  constructor(m: Malla, map: Texture, nra: Texture, velo: { value: number }) {
    const H = (m.extras as { huesos: [string, number, number[], number[] | null][] }).huesos;
    this.R = H.map(([, , p]) => new Vector3().fromArray(p));
    this.P = this.R.map((p) => p.clone());
    this.Q = H.map(() => new Quaternion());
    this.brazos = ["D", "I"].map((l) => ({
      ante: H.findIndex(([n]) => n === `ante${l}`),
      mano: H.findIndex(([n]) => n === `mano${l}`),
      dedos: H.flatMap(([n, padre, , eje], hueso) =>
        eje && n.endsWith(l)
          ? [{ hueso, padre, eje: new Vector3().fromArray(eje), d: Number(n[1]) - 1, f: Number(n[2]) - 1 }]
          : [],
      ),
    }));
    this.material = materialGente({ map, nra, velo, foco: { value: 0 } });
    const antes = this.material.onBeforeCompile.bind(this.material);
    this.material.onBeforeCompile = (s, r) => {
      antes(s, r);
      s.uniforms.uCerca = this.cerca;
      s.vertexShader = s.vertexShader
        .replace("#include <common>", "#include <common>\nuniform float uCerca;")
        .replace(
          "#include <project_vertex>",
          "#include <project_vertex>\ngl_Position.z = mix( gl_Position.z, ( gl_Position.z + gl_Position.w ) * .1 - gl_Position.w, uCerca );",
        );
      // la sombra la dan los puños del cuerpo, que van por dentro de esta malla: sin este margen la pintarían a rayas
      s.fragmentShader = s.fragmentShader.replace("q.z -= .0015", "q.z -= .02");
    };
    this.material.customProgramCacheKey = () => "manos";
    this.esqueleto = new Skeleton(
      H.map(() => new Bone()),
      this.R.map((r) => new Matrix4().makeTranslation(-r.x, -r.y, -r.z)),
    );
    this.malla = new SkinnedMesh(m.geo, this.material);
    this.malla.bindMode = DetachedBindMode;
    this.malla.bind(this.esqueleto, _m.identity());
    this.malla.frustumCulled = false;
    this.malla.receiveShadow = true;
    this.malla.name = "manos";
  }
  /** Pone una mano (0 derecha, 1 izquierda) donde la lleva el cuerpo. `barra`: cuánto agarra; `frente`: cuánto va por delante de los ojos. */
  poner(
    i: number,
    pa: Vector3,
    qa: Quaternion,
    pm: Vector3,
    qm: Quaternion,
    barra: number,
    frente: number,
    dt: number,
  ) {
    const { P, Q, R } = this,
      { ante, mano, dedos } = this.brazos[i]!,
      c = this.cierre[i]!;
    if (!i) this.t += dt;
    P[ante]!.copy(pa);
    Q[ante]!.copy(qa);
    P[mano]!.copy(pm);
    Q[mano]!.copy(qm);
    c.forEach((x, k) => {
      c[k] = mezcla(x, mezcla(mezcla(SUELTA[k]!, FRENTE[k]!, frente), BARRA[k]!, barra), hacia(k ? 0.1 : 0.07, dt));
    });
    for (const { hueso, padre, eje, d, f } of dedos) {
      // nunca del todo quietos: cada dedo respira a su aire
      const vivo = Math.sin(this.t * 0.8 + d * 0.7 + i * 2) * 0.025 * (1 - barra),
        a = d ? (c[f]! + vivo) * PARTE[d]! : c[3]! * (f ? 0.6 : 0.35);
      P[hueso]!.copy(R[hueso]!).sub(R[padre]!).applyQuaternion(Q[padre]!).add(P[padre]!);
      Q[hueso]!.copy(Q[padre]!).multiply(_q.setFromAxisAngle(eje, a));
    }
  }
  /** Lleva los huesos a la malla, cuando ya están puestas las dos. */
  asentar(): void {
    this.esqueleto.bones.forEach((b, i) => b.matrixWorld.compose(this.P[i]!, this.Q[i]!, UNO));
  }
  destruir(): void {
    this.material.dispose();
    this.esqueleto.dispose();
    this.malla.geometry.dispose();
  }
}
