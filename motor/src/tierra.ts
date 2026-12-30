import {
  BufferAttribute,
  BufferGeometry,
  Color,
  DynamicDrawUsage,
  Mesh,
  MeshStandardMaterial,
  Sphere,
  type Texture,
  Vector3,
  Vector4,
  type WebGLProgramParametersWithUniforms,
} from "three";
import { edificar } from "./materiales";
import { lim, suave } from "./suave";

/**
 * Un pedazo de tierra que se cava, se surca y se moja. Guarda por cada punto la altura, el agua y si está recién removida.
 * `a` corre a lo largo (izquierda a derecha de quien trabaja) y `b` hacia el fondo, en metros. Lo que se saca de un hoyo se amontona al lado: el volumen se conserva.
 */
export class Campo {
  readonly alto: Float32Array;
  readonly agua: Float32Array;
  readonly suelta: Float32Array;
  readonly base: Float32Array;
  /** cielo que dejan pasar las matas: 1 a la intemperie */ readonly techo: Float32Array;
  readonly da: number;
  readonly db: number;
  /** zona que cambió desde la última vez que se leyó: [i0, j0, i1, j1] */ sucio:
    [number, number, number, number] | null;
  private viva: { i0: number; j0: number; i1: number; j1: number; t: number }[] = [];
  private seco = 0;
  private turno = 0;
  private readonly otra: Float32Array;
  constructor(
    readonly na: number,
    readonly nb: number,
    readonly largo: number,
    readonly fondo: number,
    perfil: (a: number, b: number) => number,
    readonly ambiente = 0.1,
    /** en cuántas franjas se reparte el secado: un terreno grande se pone al día por turnos */ private readonly franjas = 1,
  ) {
    const n = na * nb;
    this.alto = new Float32Array(n);
    this.agua = new Float32Array(n).fill(ambiente);
    this.suelta = new Float32Array(n);
    this.otra = new Float32Array(n);
    this.techo = new Float32Array(n).fill(1);
    this.da = largo / (na - 1);
    this.db = fondo / (nb - 1);
    for (let j = 0; j < nb; j++) for (let i = 0; i < na; i++) this.alto[j * na + i] = perfil(i * this.da, j * this.db);
    this.base = this.alto.slice();
    this.sucio = [0, 0, na - 1, nb - 1];
  }
  /** Le da otra forma: vuelve a su nivel de siempre, sin agua ni nada cavado. */
  rehacer(perfil: (a: number, b: number) => number): void {
    const { na, nb } = this;
    for (let j = 0; j < nb; j++) for (let i = 0; i < na; i++) this.base[j * na + i] = perfil(i * this.da, j * this.db);
    this.alto.set(this.base);
    this.agua.fill(this.ambiente);
    this.suelta.fill(0);
    this.techo.fill(1);
    this.viva = [];
    this.sucio = [0, 0, na - 1, nb - 1];
  }
  /** 0 en el borde del terreno y 1 a cinco centímetros: el borde no sube ni baja, y así no se abre un hueco con la tierra de al lado. */
  private orilla(i: number, j: number): number {
    return Math.min(1, Math.min(i, this.na - 1 - i) * this.da * 20, Math.min(j, this.nb - 1 - j) * this.db * 20);
  }
  private zona(a: number, b: number, r: number): [number, number, number, number] {
    return [
      Math.max(0, Math.floor((a - r) / this.da)),
      Math.max(0, Math.floor((b - r) / this.db)),
      Math.min(this.na - 1, Math.ceil((a + r) / this.da)),
      Math.min(this.nb - 1, Math.ceil((b + r) / this.db)),
    ];
  }
  private ensucia(z: [number, number, number, number], derrumba = 0): void {
    const s = this.sucio;
    this.sucio = s ? [Math.min(s[0], z[0]), Math.min(s[1], z[1]), Math.max(s[2], z[2]), Math.max(s[3], z[3])] : [...z];
    if (derrumba) {
      const [i0, j0, i1, j1] = z,
        v = this.viva.find((q) => q.i0 <= i1 && q.i1 >= i0 && q.j0 <= j1 && q.j1 >= j0);
      if (v) {
        v.i0 = Math.min(v.i0, i0);
        v.j0 = Math.min(v.j0, j0);
        v.i1 = Math.max(v.i1, i1);
        v.j1 = Math.max(v.j1, j1);
        v.t = Math.max(v.t, derrumba);
      } else this.viva.push({ i0, j0, i1, j1, t: derrumba });
    }
  }
  private lee(c: Float32Array, a: number, b: number): number {
    const x = lim(a / this.da, 0, this.na - 1.001),
      y = lim(b / this.db, 0, this.nb - 1.001),
      i = Math.floor(x),
      j = Math.floor(y),
      u = x - i,
      v = y - j,
      k = j * this.na + i;
    return (c[k]! * (1 - u) + c[k + 1]! * u) * (1 - v) + (c[k + this.na]! * (1 - u) + c[k + this.na + 1]! * u) * v;
  }
  altura(a: number, b: number): number {
    return this.lee(this.alto, a, b);
  }
  humedad(a: number, b: number): number {
    return this.lee(this.agua, a, b);
  }
  /** Pendiente del terreno: hacia dónde rueda algo. */
  pendiente(a: number, b: number): [number, number] {
    const e = this.da * 1.5;
    return [
      (this.altura(a + e, b) - this.altura(a - e, b)) / (2 * e),
      (this.altura(a, b + e) - this.altura(a, b - e)) / (2 * e),
    ];
  }
  volumen(): number {
    let s = 0;
    for (const h of this.alto) s += h;
    return s * this.da * this.db;
  }

  /** Saca tierra de un hoyo redondo (hasta `tope` bajo el nivel de siempre) y la amontona alrededor, más hacia el lado `lado` (radianes). */
  cavar(a: number, b: number, r: number, cuanto: number, tope: number, lado = 0.9): number {
    const { na, da, db, alto, base } = this,
      z = this.zona(a, b, r * 1.95),
      [i0, j0, i1, j1] = z;
    let v = 0,
      w = 0;
    const peso = (d: number, x: number, y: number): number => {
      const q = 1 - Math.abs(d - r * 1.32) / (r * 0.58);
      return q <= 0 ? 0 : q * (1 + 0.85 * Math.cos(Math.atan2(y, x) - lado));
    };
    for (let j = j0; j <= j1; j++)
      for (let i = i0; i <= i1; i++) {
        const k = j * na + i,
          x = i * da - a,
          y = j * db - b,
          d = Math.hypot(x, y),
          o = this.orilla(i, j);
        w += peso(d, x, y) * o;
        if (d >= r) continue;
        const q = 1 - (d / r) ** 2,
          piso = base[k]! - tope * q ** 0.75,
          h = alto[k]!,
          quita = Math.min(cuanto * q, Math.max(0, h - piso)) * o;
        alto[k] = h - quita;
        v += quita;
        this.suelta[k] = Math.max(this.suelta[k]!, Math.min(1, q * 2));
        this.agua[k] = Math.max(this.agua[k]!, 0.34 * q);
      }
    if (v > 0 && w > 0)
      for (let j = j0; j <= j1; j++)
        for (let i = i0; i <= i1; i++) {
          const x = i * da - a,
            y = j * db - b,
            p = peso(Math.hypot(x, y), x, y) * this.orilla(i, j);
          if (!p) continue;
          const k = j * na + i;
          alto[k]! += (v * p) / w;
          this.suelta[k] = Math.min(1, this.suelta[k]! + p * cuanto * 60);
        }
    this.ensucia(z, 1.2);
    return v * da * db;
  }
  /** Pasa la mano o la pala de un punto a otro: abre un surco y empuja la tierra a los lados. */
  surcar(a0: number, b0: number, a1: number, b1: number, r: number, hondo: number): void {
    const { na, da, db, alto, base } = this,
      L = Math.hypot(a1 - a0, b1 - b0);
    if (L < 1e-5) return;
    const ux = (a1 - a0) / L,
      uy = (b1 - b0) / L,
      z = this.zona(a1, b1, r * 2.1),
      [i0, j0, i1, j1] = z,
      fuerza = Math.min(1, L / (r * 0.5));
    let v = 0,
      w = 0;
    const peso = (x: number, y: number): number => {
      const lat = Math.abs(x * -uy + y * ux),
        lon = x * ux + y * uy;
      return (
        Math.max(0, 1 - Math.abs(lat - r * 1.25) / (r * 0.7)) * Math.max(0, 1 - Math.abs(lon) / (r * 1.1)) +
        0.5 * Math.max(0, 1 - Math.hypot(lon - r * 1.2, lat) / (r * 0.8))
      );
    };
    for (let j = j0; j <= j1; j++)
      for (let i = i0; i <= i1; i++) {
        const x = i * da - a1,
          y = j * db - b1,
          d = Math.hypot(x, y),
          o = this.orilla(i, j);
        w += peso(x, y) * o;
        if (d >= r) continue;
        const k = j * na + i,
          q = 1 - (d / r) ** 2,
          quita = Math.max(0, alto[k]! - (base[k]! - hondo * q)) * 0.55 * fuerza * o;
        alto[k]! -= quita;
        v += quita;
        this.suelta[k] = Math.max(this.suelta[k]!, q);
      }
    if (v > 0 && w > 0)
      for (let j = j0; j <= j1; j++)
        for (let i = i0; i <= i1; i++) {
          const p = peso(i * da - a1, j * db - b1) * this.orilla(i, j);
          if (p) {
            const k = j * na + i;
            alto[k]! += (v * p) / w;
            this.suelta[k] = Math.max(this.suelta[k]!, Math.min(0.8, p));
          }
        }
    this.ensucia(z, 0.8);
  }
  /** Devuelve la tierra al hoyo y deja un montículo pequeño encima. `k` es cuánto se avanza de una vez (0 a 1). */
  tapar(a: number, b: number, r: number, k: number, monte = 0.012): void {
    const { na, da, db } = this,
      z = this.zona(a, b, r * 2),
      [i0, j0, i1, j1] = z;
    for (let j = j0; j <= j1; j++)
      for (let i = i0; i <= i1; i++) {
        const d = Math.hypot(i * da - a, j * db - b) / r;
        if (d >= 2) continue;
        const q = j * na + i,
          meta = this.base[q]! + monte * suave(1.15, 0, d),
          f = k * suave(2, 1.5, d);
        this.alto[q]! += (meta - this.alto[q]!) * f;
        if (d < 1.2) this.suelta[q] = 1;
      }
    this.ensucia(z, 0.5);
  }
  mojar(a: number, b: number, r: number, cuanto: number): void {
    const { na, da, db } = this,
      z = this.zona(a, b, r),
      [i0, j0, i1, j1] = z;
    for (let j = j0; j <= j1; j++)
      for (let i = i0; i <= i1; i++) {
        const d2 = ((i * da - a) ** 2 + (j * db - b) ** 2) / (r * r);
        if (d2 >= 1) continue;
        const k = j * na + i;
        this.agua[k] = Math.min(1, this.agua[k]! + cuanto * (1 - d2) ** 1.5);
      }
    this.ensucia(z);
  }
  /** Penumbra al pie de las matas: cada una quita parte de la luz del cielo en un radio r. */
  cubrir(L: readonly { a: number; b: number; r: number; f: number }[]): void {
    const { na, nb, da, db, techo } = this;
    techo.fill(1);
    for (const q of L) {
      const [i0, j0, i1, j1] = this.zona(q.a, q.b, q.r);
      for (let j = j0; j <= j1; j++)
        for (let i = i0; i <= i1; i++) {
          const d2 = ((i * da - q.a) ** 2 + (j * db - q.b) ** 2) / (q.r * q.r);
          if (d2 < 1) techo[j * na + i]! *= 1 - q.f * (1 - d2) ** 2;
        }
    }
    this.ensucia([0, 0, na - 1, nb - 1]);
  }
  /** Un golpe pequeño: el hoyito que deja una gota o un terrón al caer. */
  picar(a: number, b: number, r: number, hondo: number): void {
    const { na, da, db } = this,
      z = this.zona(a, b, r),
      [i0, j0, i1, j1] = z;
    for (let j = j0; j <= j1; j++)
      for (let i = i0; i <= i1; i++) {
        const d2 = ((i * da - a) ** 2 + (j * db - b) ** 2) / (r * r);
        if (d2 < 1) {
          const k = j * na + i;
          this.alto[k] = Math.max(this.base[k]! - 0.09, this.alto[k]! - hondo * (1 - d2));
        }
      }
    this.ensucia(z);
  }

  /** Avanza el tiempo: la tierra empinada se desliza (la mojada aguanta más) y el agua se va secando. */
  paso(dt: number, secado = 1): void {
    const { na, nb, alto, agua, base } = this;
    for (const v of this.viva) {
      v.t -= dt;
      let movio = 0;
      const i0 = Math.max(2, v.i0 - 2),
        i1 = Math.min(na - 3, v.i1 + 2),
        j0 = Math.max(2, v.j0 - 2),
        j1 = Math.min(nb - 3, v.j1 + 2);
      for (let vuelta = 0; vuelta < 3; vuelta++)
        for (let j = j0; j <= j1; j++)
          for (let i = i0; i <= i1; i++) {
            const k = j * na + i,
              tal = 0.84 + 0.4 * agua[k]!,
              h = alto[k]!,
              /* una cuesta o un muro que ya estaba no se derrumba solo */
              q = base[k]!;
            let e = h - alto[k + 1]! - Math.max(tal * this.da, q - base[k + 1]!);
            if (e > 0) {
              e *= 0.24;
              alto[k]! -= e;
              alto[k + 1]! += e;
              movio += e;
            }
            e = h - alto[k - 1]! - Math.max(tal * this.da, q - base[k - 1]!);
            if (e > 0) {
              e *= 0.24;
              alto[k]! -= e;
              alto[k - 1]! += e;
              movio += e;
            }
            e = h - alto[k + na]! - Math.max(tal * this.db, q - base[k + na]!);
            if (e > 0) {
              e *= 0.24;
              alto[k]! -= e;
              alto[k + na]! += e;
              movio += e;
            }
            e = h - alto[k - na]! - Math.max(tal * this.db, q - base[k - na]!);
            if (e > 0) {
              e *= 0.24;
              alto[k]! -= e;
              alto[k - na]! += e;
              movio += e;
            }
          }
      if (movio > 1e-4) {
        v.i0 = i0;
        v.i1 = i1;
        v.j0 = j0;
        v.j1 = j1;
        this.ensucia([i0 - 1, j0 - 1, i1 + 1, j1 + 1]);
      } else v.t = Math.min(v.t, 0.1);
    }
    this.viva = this.viva.filter((v) => v.t > 0);
    const { franjas } = this;
    this.seco += dt;
    if (this.seco < 0.2 / franjas) return;
    const pasa = this.seco * franjas,
      s = pasa * secado,
      corre = Math.min(0.8, pasa * 1.7),
      f0 = Math.floor((nb * this.turno) / franjas),
      f1 = Math.floor((nb * (this.turno + 1)) / franjas);
    this.seco = 0;
    this.turno = (this.turno + 1) % franjas;
    let hubo = false;
    // el agua se va corriendo hacia la tierra seca de al lado
    const w2 = this.otra;
    w2.set(agua.subarray(Math.max(0, f0 - 1) * na, Math.min(nb, f1 + 1) * na), Math.max(0, f0 - 1) * na);
    for (let j = f0, k = f0 * na; j < f1; j++)
      for (let i = 0; i < na; i++, k++) {
        const w = w2[k]!;
        agua[k] =
          w +
          ((i ? w2[k - 1]! - w : 0) +
            (i < na - 1 ? w2[k + 1]! - w : 0) +
            (j ? w2[k - na]! - w : 0) +
            (j < nb - 1 ? w2[k + na]! - w : 0)) *
            0.25 *
            corre;
      }
    for (let k = f0 * na; k < f1 * na; k++) {
      const w = agua[k]!;
      if (w > this.ambiente + 0.002) {
        agua[k] = Math.max(this.ambiente, w - s * (0.026 + 0.022 * w));
        hubo = true;
      }
      const q = this.suelta[k]!;
      if (q > 0.002) {
        this.suelta[k] = q - s * 0.01;
        hubo = true;
      }
    }
    if (hubo) this.ensucia([0, f0, na - 1, f1 - 1]);
  }
}

export interface OpcionesTierra {
  map: Texture;
  nra: Texture;
  luz: Texture;
  intensidad: number;
  /** metros que mide la textura */ tesela: number;
  /** esquina (a=0, b=0) en el mundo; a corre hacia +z y b hacia +x */ x: number;
  y: number;
  z: number;
  /** luz horneada en las esquinas: a=0 b=0, a=1 b=0, a=0 b=1 */ uvLuz: [number, number][];
  /** metros que la tierra se mete por debajo del muro del fondo */ falda?: number;
  /** color de la tierra de cada lugar; blanco si no se dice */ tinte?: Color;
}

/** La tierra como material. `suelta`: para el campo de alrededor, con color y transparencia por vértice y sin nada que cavar. */
export function materialTierra(
  op: Pick<OpcionesTierra, "map" | "nra" | "luz" | "intensidad" | "tinte"> & { x: number; z: number },
  aro: { value: Vector4 },
  alrededor = false,
): MeshStandardMaterial {
  const m = new MeshStandardMaterial({
    map: op.map,
    normalMap: op.nra,
    lightMap: op.luz,
    lightMapIntensity: op.intensidad,
    roughness: 1,
    metalness: 0,
    vertexColors: alrededor,
    transparent: alrededor,
  });
  if (op.tinte) m.color.copy(op.tinte);
  const pon = (t: string, de: string, a: string): string => {
    if (!t.includes(de)) throw new Error(`El sombreador ya no contiene: ${de.slice(0, 60)}`);
    return t.replace(de, () => a);
  };
  m.onBeforeCompile = (s: WebGLProgramParametersWithUniforms) => {
    s.uniforms.uMicro = { value: op.map };
    s.uniforms.uAro = aro;
    s.uniforms.uOrigen = { value: new Vector4(op.z, op.x, 0, 0) };
    s.vertexShader = pon(
      pon(
        s.vertexShader,
        "#include <common>",
        "#include <common>\nattribute float alto; attribute vec4 estado; varying vec4 vEstado; varying vec2 vLugar; uniform sampler2D uMicro; uniform vec4 uOrigen;",
      ),
      "#include <begin_vertex>",
      "#include <begin_vertex>\nvEstado = estado; vLugar = position.zx - uOrigen.xy; transformed.y += alto + ( textureLod( uMicro, uv, 2.5 ).a - .5 ) * mix( .010, .017, estado.y );",
    );
    let f = pon(
      s.fragmentShader,
      "#include <common>",
      "#include <common>\nvarying vec4 vEstado; varying vec2 vLugar; uniform vec4 uAro;",
    );
    f = pon(
      f,
      "#include <map_fragment>",
      `#include <map_fragment>
      float micro = diffuseColor.a; diffuseColor.a = 1.; float agua = vEstado.x, mojado = smoothstep( .16, .50, agua + ( .52 - micro ) * .42 * smoothstep( .04, .2, agua ) ), charco = smoothstep( .80, .99, agua ) * smoothstep( .46, .26, micro );
      diffuseColor.rgb *= mix( vec3( 1.12, 1.08, 1.02 ), vec3( .80, .74, .68 ), vEstado.y * .8 ); diffuseColor.rgb *= mix( vec3( 1. ), vec3( .43, .365, .32 ), mojado );`,
    );
    s.fragmentShader = f;
    edificar(s, {
      oclusion: " * vEstado.z",
      rugosidad:
        "roughnessFactor = mix( roughnessFactor, .60 + .28 * micro, mojado * .85 ); roughnessFactor = mix( roughnessFactor, .26, charco );",
      normal: "mapN.xy *= 1. - .6 * charco;",
    });
    s.fragmentShader = pon(
      s.fragmentShader,
      "#include <emissivemap_fragment>",
      "#include <emissivemap_fragment>\n{ float d = length( vLugar - uAro.xy ) - uAro.z, w = fwidth( d ); totalEmissiveRadiance += vec3( 1., .95, .78 ) * uAro.w * ( smoothstep( .0022 + w, .0022, abs( d ) ) * .75 + smoothstep( .0, - uAro.z, d ) * .05 ); }",
    );
  };
  m.customProgramCacheKey = () => (alrededor ? "tierra-alrededor" : "tierra");
  return m;
}

/** El campo convertido en malla: cada punto es un vértice y solo se sube a la gráfica la franja que cambió. */
export class Tierra {
  readonly malla: Mesh<BufferGeometry, MeshStandardMaterial>;
  /** aro que marca dónde se va a trabajar: a, b, radio, fuerza */ readonly aro = { value: new Vector4(0, 0, 0.06, 0) };
  private readonly alto: BufferAttribute;
  private readonly estado: BufferAttribute;
  private readonly normal: BufferAttribute;
  private readonly fino: BufferAttribute;
  private readonly grueso: BufferAttribute;
  constructor(
    readonly campo: Campo,
    readonly op: OpcionesTierra,
  ) {
    const c = campo,
      n = c.na * c.nb,
      g = new BufferGeometry(),
      P = new Float32Array(n * 3),
      U = new Float32Array(n * 2),
      L = new Float32Array(n * 2),
      [q0, q1, q2] = op.uvLuz as [[number, number], [number, number], [number, number]];
    for (let j = 0, k = 0; j < c.nb; j++)
      for (let i = 0; i < c.na; i++, k++) {
        const a = i * c.da,
          b = j * c.db + (j === c.nb - 1 ? (op.falda ?? 0) : 0),
          s = i / (c.na - 1),
          t = j / (c.nb - 1);
        P[k * 3] = op.x + b;
        P[k * 3 + 1] = op.y;
        P[k * 3 + 2] = op.z + a;
        U[k * 2] = (op.x + b) / op.tesela;
        U[k * 2 + 1] = (op.z + a) / op.tesela;
        for (let e = 0; e < 2; e++) L[k * 2 + e] = q0[e]! + (q1[e]! - q0[e]!) * s + (q2[e]! - q0[e]!) * t;
      }
    this.debe = new Uint8Array(c.nb);
    this.alto = new BufferAttribute(new Float32Array(n), 1);
    this.estado = new BufferAttribute(new Uint8Array(n * 4), 4, true);
    this.normal = new BufferAttribute(new Int8Array(n * 4), 4, true);
    for (const x of [this.alto, this.estado, this.normal]) x.setUsage(DynamicDrawUsage);
    g.setAttribute("position", new BufferAttribute(P, 3));
    g.setAttribute("uv", new BufferAttribute(U, 2));
    g.setAttribute("uv1", new BufferAttribute(L, 2));
    g.setAttribute("alto", this.alto);
    g.setAttribute("estado", this.estado);
    g.setAttribute("normal", this.normal);
    const caras = (p: number): BufferAttribute => {
      const I: number[] = [],
        sa: number[] = [],
        sb: number[] = [];
      for (let i = 0; i < c.na - 1; i += p) sa.push(i);
      sa.push(c.na - 1);
      for (let j = 0; j < c.nb - 1; j += p) sb.push(j);
      sb.push(c.nb - 1);
      for (let y = 0; y < sb.length - 1; y++)
        for (let x = 0; x < sa.length - 1; x++) {
          const A = sb[y]! * c.na + sa[x]!,
            B = sb[y]! * c.na + sa[x + 1]!,
            C = sb[y + 1]! * c.na + sa[x]!,
            D = sb[y + 1]! * c.na + sa[x + 1]!;
          I.push(A, B, C, B, D, C);
        }
      return new BufferAttribute(n > 65535 ? new Uint32Array(I) : new Uint16Array(I), 1);
    };
    this.fino = caras(1);
    this.grueso = caras(4);
    g.setIndex(this.grueso);
    g.boundingSphere = new Sphere(
      new Vector3(op.x + c.fondo / 2, op.y, op.z + c.largo / 2),
      Math.hypot(c.largo, c.fondo) / 2 + 0.4,
    );
    this.malla = new Mesh(g, materialTierra(op, this.aro));
    this.malla.receiveShadow = true;
    this.malla.matrixAutoUpdate = false;
    this.malla.name = "tierra viva";
    this.subir();
  }
  /** Con todo su detalle al trabajarla; de lejos basta una malla dieciséis veces más ligera. */
  detalle(si: boolean): void {
    this.malla.geometry.setIndex(si ? this.fino : this.grueso);
  }
  /** Pasa a la malla lo que cambió en el campo. */
  subir(): boolean {
    const c = this.campo,
      z = c.sucio;
    if (!z) return false;
    c.sucio = null;
    this.sinRangos();
    this.pasar(
      Math.max(0, z[0] - 6),
      Math.min(c.na - 1, z[2] + 6),
      Math.max(0, z[1] - 6),
      Math.min(c.nb - 1, z[3] + 6),
    );
    return true;
  }
  private readonly debe: Uint8Array;
  private cursor = 0;
  /** Lo mismo en un terreno grande: hasta `tope` filas por cuadro, por turnos, para que ninguno pese más que otro. */
  subirPorTurnos(tope: number): boolean {
    const c = this.campo,
      { nb, na } = c,
      z = c.sucio,
      D = this.debe;
    if (z) {
      D.fill(1, Math.max(0, z[1] - 6), Math.min(nb, z[3] + 7));
      c.sucio = null;
    }
    let quedan = tope,
      hubo = false,
      desde = -1;
    const cierra = (hasta: number): void => {
      if (desde < 0) return;
      if (!hubo) this.sinRangos();
      hubo = true;
      this.pasar(0, na - 1, desde, hasta);
      desde = -1;
    };
    for (let k = 0; k < nb && quedan > 0; k++) {
      const j = this.cursor;
      if (D[j]) {
        D[j] = 0;
        quedan--;
        if (desde < 0) desde = j;
      } else cierra(j - 1);
      this.cursor = j + 1;
      if (this.cursor === nb) {
        cierra(j);
        this.cursor = 0;
      }
    }
    cierra(this.cursor - 1);
    return hubo;
  }
  private sinRangos(): void {
    for (const x of [this.alto, this.estado, this.normal]) x.clearUpdateRanges();
  }
  private pasar(i0: number, i1: number, j0: number, j1: number): void {
    const c = this.campo,
      { na, nb, alto, agua, suelta, techo } = c,
      A = this.alto.array as Float32Array,
      E = this.estado.array as Uint8Array,
      N = this.normal.array as Int8Array,
      h = (i: number, j: number): number =>
        alto[(j < 0 ? 0 : j >= nb ? nb - 1 : j) * na + (i < 0 ? 0 : i >= na ? na - 1 : i)]!;
    for (let j = j0; j <= j1; j++)
      for (let i = i0; i <= i1; i++) {
        const k = j * na + i,
          y = alto[k]!;
        A[k] = y;
        const ga = (h(i + 1, j) - h(i - 1, j)) / (2 * c.da),
          gb = (h(i, j + 1) - h(i, j - 1)) / (2 * c.db),
          l = 126 / Math.sqrt(1 + ga * ga + gb * gb);
        N[k * 4] = -gb * l;
        N[k * 4 + 1] = l;
        N[k * 4 + 2] = -ga * l;
        // cuánto cielo ve: compara la altura con la del entorno a 2 y a 5 cm
        const cerca = (h(i - 3, j) + h(i + 3, j) + h(i, j - 3) + h(i, j + 3)) / 4,
          lejos =
            (h(i - 6, j) +
              h(i + 6, j) +
              h(i, j - 6) +
              h(i, j + 6) +
              h(i - 4, j - 4) +
              h(i + 4, j - 4) +
              h(i - 4, j + 4) +
              h(i + 4, j + 4)) /
            8,
          o = 1 - lim((cerca - y) * 10 + (lejos - y) * 14, 0, 0.84);
        E[k * 4] = agua[k]! * 255;
        E[k * 4 + 1] = suelta[k]! * 255;
        E[k * 4 + 2] = o * techo[k]! * 255;
      }
    for (const x of [this.alto, this.estado, this.normal]) {
      x.addUpdateRange(j0 * na * x.itemSize, (j1 - j0 + 1) * na * x.itemSize);
      x.needsUpdate = true;
    }
  }
  destruir(): void {
    this.malla.geometry.dispose();
    this.malla.material.dispose();
  }
}
