import { DataTexture, DataUtils, HalfFloatType, LinearFilter, RepeatWrapping, RGFormat, Vector4 } from "three";
import { lim } from "./suave";

/**
 * Las hojas chocan con quien pasa. Dos partes:
 * - una malla de resortes con peso, de 8 m alrededor de quien visita: se tensa donde hay un cuerpo y, al soltarse, se pasa de largo y oscila hasta quedarse quieta;
 * - los volúmenes de los cuerpos, que el sombreador resta a cada hoja: pase lo que pase, ninguna queda dentro.
 */
export interface Choque {
  x: number;
  z: number;
  /** radio que nada atraviesa */ r: number;
  /** hasta qué altura llega */ alto: number;
  /** empuja también la malla de resortes: lo bajo, como la carretilla, solo aparta lo que toca */ mece: boolean;
}
export const LADO = 8,
  TOPE_CHOQUES = 7,
  /** hasta cuántas veces su radio se nota un cuerpo: ahí las hojas empiezan a ceder */ ALCANCE = 2.3;
const N = 64,
  C = LADO / N,
  /** resorte suelto: poco más de una oscilación por segundo, y se cansa pronto */ SUELTO = 62,
  FRENO = 2.7,
  /** en contacto sigue al cuerpo sin vibrar */ TOCA = 420,
  AGARRE = 36;

/** Cuánto se aparta un punto a `l` metros del centro de un cuerpo de radio `r`: en el centro, todo el radio; en el borde del alcance, nada. */
export const aparta = (l: number, r: number): number => (l < r * ALCANCE ? r * (1 - l / (r * ALCANCE)) : 0);

export class Roce {
  /** posición y velocidad de cada resorte: x, z, vx, vz */ private readonly s = new Float32Array(N * N * 4);
  private readonly meta = new Float32Array(N * N * 2);
  private readonly toca = new Uint8Array(N * N);
  private readonly bx = new Int32Array(N).fill(1 << 20);
  private readonly bz = new Int32Array(N).fill(1 << 20);
  private readonly medio = new Uint16Array(N * N * 2);
  private readonly antes = new Map<number, { x: number; z: number }>();
  readonly tex: DataTexture;
  readonly uniformes: {
    uRoce: { value: DataTexture };
    /** x, z de quien visita y 1 si hay roce */ uCuerpo: { value: Vector4 };
    /** x, z, radio y alto de cada cuerpo */ uChoca: { value: Vector4[] };
    uChocan: { value: number };
  };
  private viva = false;
  /** «Menos movimiento»: ceden igual, pero vuelven sin balancearse */ quieto = false;
  constructor() {
    const t = (this.tex = new DataTexture(this.medio, N, N, RGFormat, HalfFloatType));
    t.wrapS = t.wrapT = RepeatWrapping;
    t.magFilter = t.minFilter = LinearFilter;
    t.needsUpdate = true;
    this.uniformes = {
      uRoce: { value: t },
      uCuerpo: { value: new Vector4() },
      uChoca: { value: Array.from({ length: TOPE_CHOQUES }, () => new Vector4()) },
      uChocan: { value: 0 },
    };
  }
  /** El primero de la lista es quien visita: la malla va con él. */
  paso(dt: number, L: readonly Choque[], si = true): void {
    const u = this.uniformes,
      yo = L[0];
    u.uCuerpo.value.z = si && yo ? 1 : 0;
    if (!si || !yo) {
      u.uChocan.value = 0;
      return;
    }
    u.uCuerpo.value.x = yo.x;
    u.uCuerpo.value.y = yo.z;
    this.seguir(yo.x, yo.z);
    this.toca.fill(0);
    let n = 0,
      hay = false;
    L.forEach((c, i) => {
      const a = this.antes.get(i),
        salto = !a || Math.hypot(a.x - c.x, a.z - c.z) > 0.8 || dt <= 0,
        vx = salto ? 0 : (c.x - a.x) / dt,
        vz = salto ? 0 : (c.z - a.z) / dt;
      this.antes.set(i, { x: c.x, z: c.z });
      if (Math.max(Math.abs(c.x - yo.x), Math.abs(c.z - yo.z)) > LADO / 2 - 0.2 || n >= TOPE_CHOQUES) return;
      u.uChoca.value[n++]!.set(c.x, c.z, c.r, c.alto);
      if (c.mece) hay = this.tensar(c, lim(vx * 0.05, -0.09, 0.09), lim(vz * 0.05, -0.09, 0.09)) || hay;
    });
    u.uChocan.value = n;
    if (!hay && !this.viva) return;
    const pasos = Math.max(1, Math.ceil(Math.min(dt, 0.1) / 0.012));
    for (let k = 0; k < pasos; k++) this.integrar(Math.min(dt, 0.1) / pasos);
    this.subir();
  }
  /** Desvío de la malla en un punto del mundo (la casilla que le toca). */
  en(x: number, z: number): [number, number] {
    const i = 4 * (mod(Math.floor(z / C)) * N + mod(Math.floor(x / C)));
    return [this.s[i]!, this.s[i + 1]!];
  }
  /** La malla se repite cada 8 m: lo que sale por un lado entra limpio por el otro. */
  private seguir(x: number, z: number): void {
    for (let i = 0; i < N; i++) {
      const c = (i + 0.5) * C,
        kx = Math.round((x - c) / LADO),
        kz = Math.round((z - c) / LADO);
      if (kx !== this.bx[i]) {
        this.bx[i] = kx;
        for (let j = 0; j < N; j++) this.s.fill(0, 4 * (j * N + i), 4 * (j * N + i) + 4);
        this.viva = true;
      }
      if (kz !== this.bz[i]) {
        this.bz[i] = kz;
        this.s.fill(0, 4 * i * N, 4 * (i + 1) * N);
        this.viva = true;
      }
    }
  }
  private tensar(c: Choque, ax: number, az: number): boolean {
    const R = c.r * ALCANCE,
      i0 = Math.floor((c.x - R) / C),
      i1 = Math.floor((c.x + R) / C),
      j0 = Math.floor((c.z - R) / C),
      j1 = Math.floor((c.z + R) / C);
    for (let j = j0; j <= j1; j++)
      for (let i = i0; i <= i1; i++) {
        const dx = (i + 0.5) * C - c.x,
          dz = (j + 0.5) * C - c.z,
          l = Math.hypot(dx, dz),
          e = aparta(l, c.r);
        if (e <= 0) continue;
        const q = mod(j) * N + mod(i),
          k = e / c.r,
          m = Math.max(l, 0.02);
        if (!this.toca[q]) this.meta[2 * q] = this.meta[2 * q + 1] = 0;
        this.toca[q] = 1;
        this.meta[2 * q] = this.meta[2 * q]! + (dx / m) * e + ax * k;
        this.meta[2 * q + 1] = this.meta[2 * q + 1]! + (dz / m) * e + az * k;
      }
    return true;
  }
  private integrar(h: number): void {
    const { s, meta, toca } = this;
    let viva = false;
    for (let q = 0; q < N * N; q++) {
      const i = 4 * q,
        t = toca[q];
      if (!t && s[i] === 0 && s[i + 1] === 0 && s[i + 2] === 0 && s[i + 3] === 0) continue;
      /* cada sitio con su propio compás, para que no bailen todas a la vez */
      const K = t ? TOCA : SUELTO * (0.92 + 0.16 * (((q * 73) % 17) / 16)),
        F = t ? AGARRE : this.quieto ? 2 * Math.sqrt(SUELTO) : FRENO;
      for (const e of [0, 1]) {
        s[i + 2 + e] = s[i + 2 + e]! + (K * ((t ? meta[2 * q + e]! : 0) - s[i + e]!) - F * s[i + 2 + e]!) * h;
        s[i + e] = lim(s[i + e]! + s[i + 2 + e]! * h, -0.5, 0.5);
      }
      if (!t && Math.abs(s[i]!) + Math.abs(s[i + 1]!) < 4e-4 && Math.abs(s[i + 2]!) + Math.abs(s[i + 3]!) < 4e-3) s.fill(0, i, i + 4);
      else viva = true;
    }
    this.viva = viva;
  }
  private subir(): void {
    for (let q = 0; q < N * N; q++) {
      this.medio[2 * q] = DataUtils.toHalfFloat(this.s[4 * q]!);
      this.medio[2 * q + 1] = DataUtils.toHalfFloat(this.s[4 * q + 1]!);
    }
    this.tex.needsUpdate = true;
  }
}
const mod = (i: number): number => ((i % N) + N) % N;

export const ROCE_COMUN = /* glsl */ `uniform vec4 uCuerpo; uniform sampler2D uRoce; uniform vec4 uChoca[ ${TOPE_CHOQUES} ]; uniform int uChocan;`;
/** Aparta un vértice ya movido por el aire. `blando`: cuánto cede, de 0 (maceta, tronco) a 1 (punta de una hoja). */
export const apartar = (blando: string): string => /* glsl */ `
      if ( uCuerpo.z > 0. ) {
        #ifdef USE_BATCHING
          mat4 aMundo = modelMatrix * batchingMatrix;
        #elif defined( USE_INSTANCING )
          mat4 aMundo = modelMatrix * instanceMatrix;
        #else
          mat4 aMundo = modelMatrix;
        #endif
        vec3 q = ( aMundo * vec4( transformed, 1. ) ).xyz; vec2 dY = abs( q.xz - uCuerpo.xy ); float hay = smoothstep( ${(LADO / 2 - 0.1).toFixed(2)}, 3.2, max( dY.x, dY.y ) ) * ${blando};
        if ( hay > 0. ) {
          vec2 u = q.xz + texture2D( uRoce, q.xz / ${LADO.toFixed(1)} ).xy * smoothstep( 2.05, 1.6, q.y );
          for ( int i = 0; i < ${TOPE_CHOQUES}; i ++ ) {
            if ( i >= uChocan ) break;
            vec4 c = uChoca[ i ]; vec2 d = u - c.xy; float l = length( d ), R = c.z * ${ALCANCE.toFixed(2)};
            if ( l < R ) u += d / max( l, .01 ) * c.z * ( 1. - l / R ) * smoothstep( c.w + .22, c.w - .08, q.y );
          }
          vec2 m = ( u - q.xz ) * hay; vec3 v = vec3( m.x, - length( m ) * .3, m.y );
          transformed += v * mat3( aMundo ) / dot( aMundo[ 0 ].xyz, aMundo[ 0 ].xyz );
        }
      }`;
