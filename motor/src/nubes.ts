import { DataTexture, LinearFilter, LinearMipmapLinearFilter, RepeatWrapping, RGBAFormat } from "three";
import { efectos } from "./calidad";
import { reloj } from "./materiales";

/** Azar fijo de una casilla, de 0 a 1. */
export const azar = (x: number, y: number, s: number): number => {
  let n = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(s, 1274126177);
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
};
const suave = (t: number): number => t * t * t * (t * (t * 6 - 15) + 10);
/** Ruido suave que se repite cada `c` casillas; `u` y `v` van de 0 a 1. */
function ondas(u: number, v: number, c: number, s: number): number {
  const x = u * c,
    y = v * c,
    i = Math.floor(x),
    j = Math.floor(y),
    a = suave(x - i),
    b = suave(y - j),
    en = (p: number, q: number): number => azar((i + p) % c, (j + q) % c, s);
  return (en(0, 0) * (1 - a) + en(1, 0) * a) * (1 - b) + (en(0, 1) * (1 - a) + en(1, 1) * a) * b;
}
/** Bolas apretadas, como coliflor: 1 en el centro de cada una. También se repite. */
function bolas(u: number, v: number, c: number, s: number): number {
  const x = u * c,
    y = v * c,
    i = Math.floor(x),
    j = Math.floor(y);
  let cerca = 2;
  for (let q = -1; q <= 1; q++)
    for (let p = -1; p <= 1; p++) {
      const a = (i + p + c) % c,
        b = (j + q + c) % c,
        dx = i + p + azar(a, b, s) - x,
        dy = j + q + azar(a, b, s + 9) - y;
      cerca = Math.min(cerca, dx * dx + dy * dy);
    }
  return 1 - Math.min(1, Math.sqrt(cerca));
}

const LADO = 256;
let hecho: DataTexture | null = null;
/** La forma de las nubes, calculada una vez. Rojo: los cúmulos. Verde: sus grumos. Azul: hebras altas. */
function formas(): DataTexture {
  if (hecho) return hecho;
  const n = LADO * LADO,
    capas = [new Float32Array(n), new Float32Array(n), new Float32Array(n)];
  for (let j = 0, k = 0; j < LADO; j++)
    for (let i = 0; i < LADO; i++, k++) {
      const u = i / LADO,
        v = j / LADO;
      capas[0]![k] =
        ondas(u, v, 4, 1) * 0.5 + ondas(u, v, 9, 2) * 0.22 + bolas(u, v, 8, 3) * 0.34 + bolas(u, v, 17, 4) * 0.16;
      capas[1]![k] = bolas(u, v, 10, 5) * 0.55 + bolas(u, v, 21, 6) * 0.3 + bolas(u, v, 43, 7) * 0.15;
      /* se tuercen y se estiran para que parezcan peinadas por el viento */
      const w = (v + ondas(u, v, 3, 8) * 0.22 + 1) % 1;
      capas[2]![k] = ondas(u, w, 24, 9) * 0.3 + ondas(u, w, 6, 10) * 0.45 + ondas(u, v, 5, 11) * 0.45;
    }
  const d = new Uint8Array(n * 4).fill(255);
  capas.forEach((c, i) => {
    const lo = c.reduce((a, b) => Math.min(a, b)),
      hi = c.reduce((a, b) => Math.max(a, b));
    for (let k = 0; k < n; k++) d[k * 4 + i] = ((c[k]! - lo) / (hi - lo)) * 255;
  });
  const t = new DataTexture(d, LADO, LADO, RGBAFormat);
  t.wrapS = t.wrapT = RepeatWrapping;
  t.magFilter = LinearFilter;
  t.minFilter = LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.needsUpdate = true;
  return (hecho = t);
}

export const uniformesNubes = (): Record<string, { value: unknown }> => ({
  uFormas: { value: formas() },
  uT: reloj.uT,
  uFx: efectos,
});

/**
 * Nubes con cuerpo. El rayo cruza una capa en pocos pasos y en cada uno mira cuánta nube tiene encima hacia el sol: de ahí salen las panzas grises y
 * los bordes encendidos. Todo son lecturas de una textura chica; sin «Efectos visuales» da la mitad de los pasos.
 */
export const NUBES = /* glsl */ `uniform sampler2D uFormas; uniform float uT, uFx;
  float masa( vec2 p, float h ) {
    float forma = textureLod( uFormas, p * .085, 0. ).r, grumo = textureLod( uFormas, p * .31 + h * .03, 0. ).g;
    return forma - .53 - h * h * .20 - ( .72 - grumo ) * .24;
  }
  float densa( float m ) { return clamp( m * 5., 0., 1. ); }
  /* d: hacia dónde se mira; s: hacia el sol. Devuelve el cielo con sus nubes */
  vec3 conNubes( vec3 cielo, vec3 d, vec3 s ) {
    if ( d.y < .015 ) return cielo;
    float lejos = 1. / ( d.y + .13 ), g = max( 0., dot( d, s ) ), velo = smoothstep( .015, .2, d.y );
    vec2 base = d.xz * lejos * 3.2 + vec2( uT * .016, uT * .006 );
    float hebra = textureLod( uFormas, base * vec2( .035, .085 ) + 7.3, 0. ).b;
    cielo = mix( cielo, vec3( .93, .96, 1. ), smoothstep( .48, .95, hebra ) * .42 * velo );
    /* el grano fino se lee una vez por punto: dentro del bucle dejaría rayas */
    vec2 b2 = base * 1.04; float fino = ( .62 - textureLod( uFormas, b2 * 1.13, 0. ).g ) * .13 + ( .6 - textureLod( uFormas, b2.yx * 2.9, 0. ).g ) * .055;
    float pasos = uFx > .5 ? 8. : 4., queda = 1.; vec3 suma = vec3( 0. );
    float salto = fract( 52.9829189 * fract( dot( gl_FragCoord.xy, vec2( .06711056, .00583715 ) ) ) );
    for ( float i = 0.; i < pasos; i ++ ) {
      float h = ( i + salto ) / pasos; vec2 p = base * ( 1. + h * .075 );
      float m = masa( p, h );
      m = clamp( ( m - fino ) * 11., 0., 1. );
      m *= 1. - .92 * smoothstep( .955, .992, g ); // un claro alrededor del sol
      if ( m > .01 ) {
        float encima = densa( masa( p + s.xz * .22, h + .16 ) ) + densa( masa( p + s.xz * .55, h + .4 ) ) * .8;
        float luz = exp( - encima * 1.15 ) * ( .55 + .45 * h );
        vec3 c = mix( vec3( .56, .64, .75 ), vec3( 1., .985, .95 ), clamp( luz * 1.45, 0., 1. ) ) + vec3( 1., .9, .7 ) * pow( g, 10. ) * exp( - encima * 2.5 ) * .35;
        float a = 1. - exp( - m * 9. / pasos );
        suma += c * a * queda; queda *= 1. - a;
        if ( queda < .03 ) break;
      }
    }
    /* a lo lejos el aire las aclara */
    vec3 nube = mix( vec3( .86, .91, .96 ) * ( 1. - queda ), suma, smoothstep( .02, .38, d.y ) );
    return mix( cielo, cielo * queda + nube, velo );
  }
  /* Cielo, sol y nubes. Bajo el horizonte, la bruma del valle. */
  vec3 fondo( vec3 d, vec3 s ) {
    if ( d.y < 0. ) return vec3( .42, .52, .50 );
    float g = max( 0., dot( d, s ) );
    vec3 c = mix( vec3( .74, .85, .94 ), vec3( .16, .38, .74 ), pow( smoothstep( 0., .85, max( d.y, 0. ) ), .7 ) );
    c += vec3( 1., .86, .60 ) * ( pow( g, 6. ) * .12 + pow( g, 40. ) * .2 + pow( g, 260. ) * .5 ) + vec3( 1., .97, .88 ) * smoothstep( .9988, .9994, g ) * 2.;
    return conNubes( min( c, vec3( 1.3 ) ), d, s );
  }`;
