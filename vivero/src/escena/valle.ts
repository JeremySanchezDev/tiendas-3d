import { type DepthTexture, Matrix4 } from "three";
import { azar as casilla } from "@motor/nubes";

/** El suelo del valle y dónde va cada cosa: calles, río, camino y casas. Lo usan el terreno, el pueblo y los árboles. */

/** vivero y patios: ahí el suelo es llano y no se planta nada */ export const CASA = { x0: -12.5, x1: 32, z0: -20.5, z1: 20.5 };
/** Lo empedrado frente a la entrada: x0, z0, x1, z1. La puerta da a la vereda, cruza la calle y sigue la avenida hasta la plaza y la iglesia. */
export const CALLE = { cruce: [-20.4, -45, -14.8, 38.6], avenida: [-50, -2.7, -20.4, 2.7], plaza: [-66, -13, -50, 13] } as const;
export const VEREDAS = [
  /* la del vivero */ [-14.8, -8, -10.9, 8],
  [-22.2, -30, -20.4, -2.7],
  [-22.2, 2.7, -20.4, 30],
  [-50, -4.7, -22.2, -2.7],
  [-50, 2.7, -22.2, 4.7],
] as const;
/** Lo que falta para pisar el empedrado. */
export const aLaCalle = (x: number, z: number): number =>
  Math.min(...[[-22.2, -45, -10.9, 38.6], [-50, -4.7, -20, 4.7], CALLE.plaza].map(([a, b, c, d]) => Math.hypot(Math.max(a! - x, 0, x - c!), Math.max(b! - z, 0, z - d!))));
export const rio = (x: number): number => -52 + 9 * Math.sin(x * 0.021) + 5 * Math.sin(x * 0.047 + 1.3);
export const camino = (x: number): number => 39 + 6 * Math.sin(x * 0.018 + 0.6);
export const CURVAS = /* glsl */ `float rio( float x ) { return -52. + 9. * sin( x * .021 ) + 5. * sin( x * .047 + 1.3 ); } float camino( float x ) { return 39. + 6. * sin( x * .018 + .6 ); }`;

export const suave = (a: number, b: number, x: number): number => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
export function ruido(x: number, z: number, s: number): number {
  const i = Math.floor(x),
    j = Math.floor(z),
    a = suave(0, 1, x - i),
    b = suave(0, 1, z - j);
  return (
    (casilla(i, j, s) * (1 - a) + casilla(i + 1, j, s) * a) * (1 - b) +
    (casilla(i, j + 1, s) * (1 - a) + casilla(i + 1, j + 1, s) * a) * b
  );
}
/** Lo que falta para salir de la casa. */
export const afuera = (x: number, z: number): number =>
  Math.hypot(Math.max(CASA.x0 - x, 0, x - CASA.x1), Math.max(CASA.z0 - z, 0, z - CASA.z1));
/** Ruido suave con su pendiente: valor, d/dx, d/dz. */
function monte(x: number, z: number, s: number): [number, number, number] {
  const i = Math.floor(x),
    j = Math.floor(z),
    u = x - i,
    v = z - j,
    a = u * u * u * (u * (u * 6 - 15) + 10),
    b = v * v * v * (v * (v * 6 - 15) + 10),
    p = casilla(i, j, s),
    q = casilla(i + 1, j, s),
    r = casilla(i, j + 1, s),
    t = casilla(i + 1, j + 1, s),
    k = p - q - r + t;
  return [p + (q - p) * a + (r - p) * b + k * a * b, 30 * u * u * (u * (u - 2) + 1) * (q - p + k * b), 30 * v * v * (v * (v - 2) + 1) * (r - p + k * a)];
}
/** Altura del suelo. El valle corre de este a oeste; a los lados suben los cerros, con quebradas y filos. */
export function altura(x: number, z: number, octavas = 7): number {
  const d = Math.hypot((x - 4) * 0.6, z) + (ruido(x / 70, z / 70, 21) - 0.5) * 60,
    sube = suave(74, 290, d);
  let y = -0.36 + (ruido(x / 17, z / 17, 22) - 0.4) * 1.5 * suave(4, 40, afuera(x, z)) * suave(6, 26, aLaCalle(x, z)) * (1 - sube);
  if (sube > 0) {
    /* cerros gastados por el agua: donde ya hay cuesta entra menos detalle, así quedan lomos redondos, quebradas y ninguna punta suelta */
    const tx = (x + (ruido(x / 60, z / 60, 24) - 0.5) * 34) / 128,
      tz = (z + (ruido(x / 60, z / 60, 25) - 0.5) * 34) / 128;
    let px = tx + 3.7,
      pz = tz + 9.2,
      a = 0,
      peso = 0.5,
      dx = 0,
      dz = 0;
    for (let k = 0; k < octavas; k++) {
      const n = monte(px, pz, 30 + k);
      dx += n[1] * peso * 1.6;
      dz += n[2] * peso * 1.6;
      a += (peso * n[0]) / (1 + dx * dx + dz * dz);
      peso *= 0.5;
      const q = 1.6 * px - 1.2 * pz;
      pz = 1.2 * px + 1.6 * pz;
      px = q;
    }
    /* primero lomas bajas, detrás la cordillera */
    const lejos = suave(150, 330, d);
    y += sube * (5 + 24 * ruido(x / 74, z / 74, 40) + (62 + 120 * lejos) * a) + suave(230, 470, d) * (18 + 62 * ruido(x / 130, z / 130, 41));
  }
  return y;
}

export /** La sombra que el sol echa sobre el pueblo: se dibuja una sola vez, porque ni el sol ni las casas se mueven. */
const sombra = {
  uSombra: { value: null as DepthTexture | null },
  uSombraM: { value: new Matrix4() },
  uSombraPx: { value: 1 / 2048 },
};
export const LUZ = /* glsl */ `uniform highp sampler2DShadow uSombra; uniform mat4 uSombraM; uniform float uSombraPx;
  float bajoSol( vec3 p, vec3 n ) {
    vec3 q = ( uSombraM * vec4( p + n * .05, 1. ) ).xyz; if ( any( lessThan( q, vec3( .003 ) ) ) || any( greaterThan( q, vec3( .997 ) ) ) ) return 1.;
    q.z -= .0006; float a = uSombraPx * .9, b = uSombraPx * .4;
    return .25 * ( texture( uSombra, q + vec3( a, b, 0. ) ) + texture( uSombra, q + vec3( - b, a, 0. ) ) + texture( uSombra, q + vec3( - a, - b, 0. ) ) + texture( uSombra, q + vec3( b, - a, 0. ) ) );
  }
  uniform sampler2D uFormas; uniform float uT; uniform vec3 haciaSol;
  const vec3 SOL = vec3( 1.72, 1.56, 1.30 ), CIELO = vec3( .34, .46, .64 ), REBOTE = vec3( .17, .16, .09 );
  /* la sombra de las nubes pasea por el valle */
  float nublado( vec2 p ) { return 1. - .52 * smoothstep( .47, .62, textureLod( uFormas, p * .0031 + vec2( uT * .0011, uT * .0004 ), 0. ).r ); }
  vec3 alumbra( vec3 c, vec3 n, float sol, float ao ) { return c * ( SOL * max( 0., dot( n, haciaSol ) ) * sol + mix( REBOTE, CIELO, n.y * .5 + .5 ) * ao ); }
  /* el aire entre medio: azul a lo lejos, dorado hacia el sol, más denso abajo */
  vec3 aire( vec3 c, vec3 mundo ) {
    vec3 v = mundo - cameraPosition; float l = length( v ), g = max( 0., dot( v / l, haciaSol ) );
    float k = 1. - exp( - l * .00165 * exp( - max( 0., mundo.y ) * .0065 ) );
    return mix( c, mix( vec3( .50, .65, .82 ), vec3( .98, .88, .70 ), pow( g, 5. ) * .55 ), k );
  }`;

export type Casa = readonly [x: number, z: number, giro: number, ancho: number, fondo: number, alto?: number];
const M = Math.PI;
/** Las de la avenida y la plaza, pared con pared y con la fachada pegada a la vereda. */
export const EN_CALLE: readonly Casa[] = [
  [-26.7, -7.2, 0, 8.2, 5, 3.1], [-35, -7.2, 0, 8.4, 5, 5.6], [-44.2, -7.2, 0, 10, 5, 3.3],
  [-26.5, 7.2, M, 7.8, 5, 5.5], [-34.9, 7.2, M, 9, 5, 3.1], [-44.3, 7.2, M, 9.8, 5, 3.5],
  [-57.5, -15.7, 0, 11, 5, 5.6], [-57.5, 15.7, M, 11, 5, 5.5], [-69, -10, M / 2, 7.4, 5, 3.4], [-69, 10, M / 2, 7.4, 5, 3.3],
];
const LEJOS: readonly Casa[] = [
  [-48, 25, 1.3, 9, 5], [-63, 28, 0.2, 8, 5], [-84, -9, 1.2, 8, 5], [-86, 9, 1.7, 7, 4.6], [-78, 23, 0.6, 9, 5], [-74, -24, 0.3, 7, 4.6],
  [-28, -41, 0.15, 8, 5], [9, -36, -0.2, 7, 4.6], [34, -34, 0.35, 8, 5], [-6, -72, 0.1, 8, 5], [22, -74, -0.3, 7, 4.8],
  [-5, 31, 0.05, 8, 5], [16, 51, 3.3, 9, 5], [-4, 56, 2.9, 7, 4.6], [38, 52, 3.4, 8, 5], [56, -14, -1.4, 8, 5],
  [60, 12, -1.7, 9, 5], [74, -2, -1.5, 7, 4.8], [71, 24, -1.2, 8, 5], [48, 30, -2.2, 7, 4.6],
];
/** Las sueltas por el valle; una de cada tres lleva un cuarto pegado, más bajo. */
export const SUELTAS: readonly Casa[] = LEJOS.flatMap((c, i): Casa[] => {
  const [x, z, g, w, d] = c,
    l = w / 2 + 1.7;
  return i % 3 ? [c] : [c, [x + Math.cos(g) * l, z - Math.sin(g) * l, g, 3.4, d * 0.8, 2.1]];
});
export const IGLESIA: Casa = [-73, 0, M / 2, 9, 14.6, 5.4];
/** Metros que faltan para tocar una casa. */
export const aCasa = (x: number, z: number): number =>
  Math.min(
    ...[...EN_CALLE, ...SUELTAS, IGLESIA].map(([cx, cz, g, w, d]) => {
      const c = Math.cos(g),
        s = Math.sin(g),
        dx = x - cx,
        dz = z - cz;
      return Math.hypot(Math.max(0, Math.abs(dx * c - dz * s) - w / 2), Math.max(0, Math.abs(dx * s + dz * c) - d / 2));
    }),
  );
/** Árboles de la plaza, cada uno en su jardinera: x, z, alto. */
export const JARDINERAS = [[-53, -9.6, 5.2], [-53, 9.6, 5.5], [-63, -9.6, 5.6], [-63, 9.6, 5.1], [-58, -10.6, 4.8], [-58, 10.6, 5]] as const;
/** Árboles que asoman a la calle desde el otro lado de la pirca: la vereda queda libre. */
export const ORILLAS = [[-12.7, -11.6, 3.4], [-12.7, 11.6, 3.6], [-25, -16.4, 4.6], [-25.3, -22.5, 4.9], [-24.9, -28.6, 4.4], [-25, 16.4, 4.7], [-25.3, 22.5, 4.4], [-24.9, 28.6, 4.9]] as const;
