import {
  BufferAttribute,
  type BufferGeometry,
  Color,
  DynamicDrawUsage,
  IcosahedronGeometry,
  InstancedMesh,
  type Material,
  Matrix4,
  MeshBasicMaterial,
  OctahedronGeometry,
  Quaternion,
  Vector3,
} from "three";
import { mergeVertices } from "three/addons/utils/BufferGeometryUtils.js";
import { lim } from "./suave";

/** Lo que las partículas necesitan saber del terreno. */
export interface Terreno {
  /** altura en el mundo, o null si ahí no hay terreno */ piso(x: number, z: number): number | null;
  /** hacia dónde baja la pendiente (x, z) */ cuesta(x: number, z: number): [number, number];
}
const _p = new Vector3(),
  _q = new Quaternion(),
  _s = new Vector3(),
  _m = new Matrix4(),
  _e = new Vector3(),
  ARRIBA = new Vector3(0, 1, 0);

/** Un terrón irregular con el relieve de la tierra. */
export function terron(sem = 7): BufferGeometry {
  let s = sem;
  const azar = (): number => (s = (s * 16807) % 2147483647) / 2147483647;
  const b = new IcosahedronGeometry(1, 1);
  b.deleteAttribute("uv");
  b.deleteAttribute("normal");
  const g = mergeVertices(b, 1e-3),
    P = g.attributes.position as BufferAttribute,
    n = P.count,
    dirs = Array.from({ length: 7 }, () => new Vector3(azar() - 0.5, azar() - 0.5, azar() - 0.5).normalize()),
    corte = dirs.map(() => 0.62 + azar() * 0.3),
    uv = new Float32Array(n * 2);
  for (let i = 0; i < n; i++) {
    _p.fromBufferAttribute(P, i);
    let r = 1;
    dirs.forEach((d, k) => {
      const c = d.dot(_p);
      if (c > corte[k]!) r = Math.min(r, corte[k]! / c);
    });
    r *= 1 + 0.07 * Math.sin(_p.x * 7 + 1) * Math.sin(_p.y * 6 + 2) * Math.sin(_p.z * 8);
    uv[i * 2] = 0.5 + Math.atan2(_p.z, _p.x) * 0.02;
    uv[i * 2 + 1] = 0.5 + _p.y * 0.035;
    _p.multiplyScalar(r);
    P.setXYZ(i, _p.x, _p.y, _p.z);
  }
  g.setAttribute("uv", new BufferAttribute(uv, 2));
  g.setAttribute("flex", new BufferAttribute(new Uint8Array(n * 4), 4, true));
  const col = new Uint8Array(n * 4).fill(255);
  g.setAttribute("color", new BufferAttribute(col, 4, true));
  g.computeVertexNormals();
  return g;
}

/** Terrones y semillas: vuelan, rebotan apenas, ruedan cuesta abajo y se quedan sobre la tierra (si la cavan debajo, vuelven a caer). */
export class Terrones {
  readonly malla: InstancedMesh;
  private readonly P: Float32Array;
  private readonly V: Float32Array;
  private readonly R: Float32Array;
  private readonly Q: Quaternion[];
  private readonly W: Vector3[];
  /** 0 libre, 1 volando, 2 en reposo, 3 se va */ private readonly E: Uint8Array;
  private readonly T: Float32Array;
  private sig = 0;
  private quietos = true;
  constructor(
    geo: BufferGeometry,
    mat: Material,
    readonly tope: number,
    private readonly suelo: Terreno,
    private readonly alCaer?: (x: number, z: number, r: number, v: number) => void,
  ) {
    this.malla = new InstancedMesh(geo, mat, tope);
    this.malla.instanceMatrix.setUsage(DynamicDrawUsage);
    this.malla.frustumCulled = false;
    this.malla.matrixAutoUpdate = false;
    this.malla.receiveShadow = true;
    this.P = new Float32Array(tope * 3);
    this.V = new Float32Array(tope * 3);
    this.R = new Float32Array(tope);
    this.T = new Float32Array(tope);
    this.E = new Uint8Array(tope);
    this.Q = Array.from({ length: tope }, () => new Quaternion().random());
    this.W = Array.from({ length: tope }, () => new Vector3());
    _m.makeScale(0, 0, 0);
    for (let i = 0; i < tope; i++) this.malla.setMatrixAt(i, _m);
  }
  /** Suelta uno. Sin velocidad queda posado en el terreno. */
  suelta(x: number, y: number, z: number, r: number, v?: Vector3, color?: Color): number {
    let i = this.sig;
    for (let k = 0; k < this.tope; k++) {
      const j = (this.sig + k) % this.tope;
      if (this.E[j] === 0 || this.E[j] === 3) {
        i = j;
        break;
      }
    }
    this.sig = (i + 1) % this.tope;
    this.P.set([x, y, z], i * 3);
    this.R[i] = r;
    this.T[i] = 0;
    this.V.set(v ? [v.x, v.y, v.z] : [0, 0, 0], i * 3);
    this.E[i] = v ? 1 : 2;
    this.W[i]!.set(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).multiplyScalar(v ? 14 : 0);
    if (!v) this.P[i * 3 + 1] = (this.suelo.piso(x, z) ?? y) + r * 0.35;
    if (color) this.malla.setColorAt(i, color);
    if (color && this.malla.instanceColor) this.malla.instanceColor.needsUpdate = true;
    this.escribe(i);
    this.quietos = false;
    return i;
  }
  /** El suelo cambió: los que descansaban cerca de (x, z) se vuelven a acomodar. */
  despierta(x: number, z: number, radio: number): void {
    for (let i = 0; i < this.tope; i++)
      if (this.E[i] === 2 && Math.hypot(this.P[i * 3]! - x, this.P[i * 3 + 2]! - z) < radio) {
        this.E[i] = 1;
        this.quietos = false;
      }
  }
  /** Encoge y quita los que estén cerca (la semilla que se entierra, el montón que se recoge). */
  quita(x: number, z: number, radio: number): void {
    for (let i = 0; i < this.tope; i++)
      if ((this.E[i] === 1 || this.E[i] === 2) && Math.hypot(this.P[i * 3]! - x, this.P[i * 3 + 2]! - z) < radio) {
        this.E[i] = 3;
        this.T[i] = 0;
        this.quietos = false;
      }
  }
  private escribe(i: number): void {
    const r = this.R[i]! * (this.E[i] === 3 ? Math.max(0, 1 - this.T[i]! / 0.35) : 1);
    _p.set(this.P[i * 3]!, this.P[i * 3 + 1]!, this.P[i * 3 + 2]!);
    this.malla.setMatrixAt(i, _m.compose(_p, this.Q[i]!, _s.set(r, r, r)));
    this.malla.instanceMatrix.needsUpdate = true;
  }
  /** true si algo se movió. */
  paso(dt: number): boolean {
    if (this.quietos) return false;
    let vivos = 0;
    const { P, V, E, R, T } = this;
    for (let i = 0; i < this.tope; i++) {
      if (E[i] === 3) {
        T[i]! += dt;
        vivos++;
        this.escribe(i);
        if (T[i]! >= 0.35) E[i] = 0;
        continue;
      }
      if (E[i] !== 1) continue;
      vivos++;
      const k = i * 3,
        r = R[i]!;
      T[i]! += dt;
      V[k + 1]! -= 9.81 * dt;
      P[k]! += V[k]! * dt;
      P[k + 1]! += V[k + 1]! * dt;
      P[k + 2]! += V[k + 2]! * dt;
      const w = this.W[i]!,
        wl = w.length();
      if (wl > 0.01) this.Q[i]!.premultiply(_q.setFromAxisAngle(_e.copy(w).divideScalar(wl), wl * dt));
      const y = this.suelo.piso(P[k]!, P[k + 2]!);
      if (y === null) {
        if (P[k + 1]! < -0.5 || T[i]! > 3) {
          E[i] = 0;
          _m.makeScale(0, 0, 0);
          this.malla.setMatrixAt(i, _m);
          this.malla.instanceMatrix.needsUpdate = true;
          continue;
        }
      } else if (P[k + 1]! < y + r * 0.4) {
        const golpe = -V[k + 1]!;
        if (golpe > 0.5) this.alCaer?.(P[k]!, P[k + 2]!, r, golpe);
        P[k + 1] = y + r * 0.4;
        const [gx, gz] = this.suelo.cuesta(P[k]!, P[k + 2]!),
          emp = Math.hypot(gx, gz);
        V[k + 1] = golpe > 0.9 ? golpe * 0.16 : 0;
        const f = Math.exp(-dt * 16);
        V[k] = V[k]! * f + (emp > 0.55 ? gx * 4 * dt : 0);
        V[k + 2] = V[k + 2]! * f + (emp > 0.55 ? gz * 4 * dt : 0);
        w.set(V[k + 2]! / r, 0, -V[k]! / r).clampLength(0, 20);
        if (golpe < 0.4 && Math.hypot(V[k]!, V[k + 2]!) < 0.03) {
          E[i] = 2;
          w.set(0, 0, 0);
        }
      }
      this.escribe(i);
    }
    this.quietos = vivos === 0;
    return true;
  }
  destruir(): void {
    this.malla.geometry.dispose();
    this.malla.dispose();
  }
}

/** Agua de la regadera: hilos de gotas que caen, mojan y salpican. */
export class Gotas {
  readonly malla: InstancedMesh;
  private readonly P: Float32Array;
  private readonly V: Float32Array;
  private readonly T: Float32Array;
  private sig = 0;
  private resto = 0;
  private vivas = 0;
  constructor(
    readonly tope: number,
    private readonly suelo: Terreno,
    private readonly alMojar: (x: number, z: number) => void,
  ) {
    const g = new OctahedronGeometry(1, 1),
      m = new MeshBasicMaterial({
        color: new Color(0.8, 0.9, 0.97),
        transparent: true,
        opacity: 0.62,
        depthWrite: false,
      });
    this.malla = new InstancedMesh(g, m, tope);
    this.malla.instanceMatrix.setUsage(DynamicDrawUsage);
    this.malla.frustumCulled = false;
    this.malla.matrixAutoUpdate = false;
    this.malla.renderOrder = 7;
    this.malla.visible = false;
    this.P = new Float32Array(tope * 3);
    this.V = new Float32Array(tope * 3);
    this.T = new Float32Array(tope).fill(-1);
  }
  private nace(p: Vector3, v: Vector3, chica = false): void {
    const i = this.sig;
    this.sig = (i + 1) % this.tope;
    this.P.set([p.x, p.y, p.z], i * 3);
    this.V.set([v.x, v.y, v.z], i * 3);
    this.T[i] = chica ? 10 : 0;
  }
  /** Echa agua desde `boca` hacia `meta` durante dt. */
  echa(dt: number, boca: Vector3, meta: Vector3, porSegundo = 210): void {
    this.resto += dt * porSegundo;
    const h = Math.max(0.05, boca.y - meta.y),
      t = Math.sqrt((2 * h) / 9.81) * 0.93,
      vx = (meta.x - boca.x) / t,
      vz = (meta.z - boca.z) / t;
    for (; this.resto >= 1; this.resto--) {
      const a = Math.random() * 6.283,
        r = Math.sqrt(Math.random()),
        k = this.resto % 1;
      _p.set(boca.x + Math.cos(a) * r * 0.02, boca.y + Math.sin(a) * r * 0.014, boca.z + Math.sin(a) * r * 0.02);
      _e.set(
        vx + Math.cos(a) * r * 0.36 + (Math.random() - 0.5) * 0.07,
        -0.25 + (Math.random() - 0.5) * 0.2,
        vz + Math.sin(a) * r * 0.36 + (Math.random() - 0.5) * 0.07,
      );
      _p.addScaledVector(_e, k * dt);
      this.nace(_p, _e);
    }
  }
  paso(dt: number): boolean {
    let n = 0;
    const { P, V, T } = this;
    for (let i = 0; i < this.tope; i++) {
      if (T[i]! < 0) continue;
      const k = i * 3,
        chica = T[i]! >= 10;
      T[i]! += dt;
      V[k + 1]! -= 9.81 * dt;
      P[k]! += V[k]! * dt;
      P[k + 1]! += V[k + 1]! * dt;
      P[k + 2]! += V[k + 2]! * dt;
      const y = this.suelo.piso(P[k]!, P[k + 2]!);
      if ((y !== null && P[k + 1]! < y) || P[k + 1]! < 0 || T[i]! > (chica ? 10.35 : 2)) {
        T[i] = -1;
        if (!chica && y !== null) {
          this.alMojar(P[k]!, P[k + 2]!);
          if (Math.random() < 0.3) {
            _p.set(P[k]!, y + 0.004, P[k + 2]!);
            _e.set((Math.random() - 0.5) * 0.9, 0.35 + Math.random() * 0.55, (Math.random() - 0.5) * 0.9);
            this.nace(_p, _e, true);
          }
        }
        continue;
      }
      _p.set(P[k]!, P[k + 1]!, P[k + 2]!);
      _e.set(V[k]!, V[k + 1]!, V[k + 2]!);
      const v = _e.length();
      _q.setFromUnitVectors(ARRIBA, _e.divideScalar(v || 1));
      const r = chica ? 0.0011 : 0.0014;
      this.malla.setMatrixAt(n++, _m.compose(_p, _q, _s.set(r, lim(v * 0.011, r, 0.03), r)));
    }
    const antes = this.vivas;
    this.vivas = n;
    this.malla.count = n;
    this.malla.visible = n > 0;
    if (n) this.malla.instanceMatrix.needsUpdate = true;
    return n > 0 || antes > 0;
  }
  destruir(): void {
    this.malla.geometry.dispose();
    (this.malla.material as Material).dispose();
    this.malla.dispose();
  }
}
