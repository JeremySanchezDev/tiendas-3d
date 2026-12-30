import { Color, type Texture } from "three";
import type { Dibujo } from "@motor/materiales";
import { ZONAS } from "../datos/plano";

/** Medias medidas del suelo de piedra: el paseo que va de la entrada a la Costa y el que une la Sierra con la Selva. */
export const PASEO = 1.6,
  CRUCE = 3.4,
  /** ancho de la cenefa que los bordea */ CENEFA = 0.24;

/**
 * El suelo: losas claras en los dos paseos que se cruzan, una cenefa escalonada del color de la zona a la que llevan y, en el cruce, una rosa de rumbos.
 * En los pasillos de las mesas sigue el ladrillo. Lo dibuja el sombreador sobre el mismo piso, así conserva su luz y no cuesta ni un triángulo más.
 */
export function pisoDibujado(losa: Texture, nra: Texture): Dibujo {
  const color = (id: string): Color => new Color(ZONAS.find((z) => z.id === id)!.color);
  return {
    clave: "paseos",
    uniformes: {
      uLosa: { value: losa },
      uLosaN: { value: nra },
      uRumbo: { value: [color("sierra"), color("selva"), color("costa")] },
    },
    cabeza: /* glsl */ `uniform sampler2D uLosa, uLosaN; uniform vec3 uRumbo[ 3 ];
      float azarL( vec2 c ) { uvec2 q = uvec2( ivec2( c ) ) * uvec2( 1597334677u, 3812015801u ); uint n = ( q.x ^ q.y ) * 1597334677u; n ^= n >> 15; n *= 2246822519u; return float( n >> 8 ) / 16777216.; }
      /* un pétalo de la rosa: x, a lo largo; y, a lo ancho. Devuelve cuánto cubre y de qué lado cae */
      vec2 petalo( vec2 q, float L, float w, float a ) { float u = q.x / L, e = w * min( u / .3, ( 1. - u ) / .7 ); return vec2( smoothstep( - a, a, e - abs( q.y ) ) * step( 0., u ), smoothstep( - a, a, q.y ) ); }`,
    color: /* glsl */ `float esLosa = 0.; vec4 nraLosa = vec4( .5, .5, 1., 1. );
      { vec2 P = vMundo.xz; float ax = max( length( dFdx( P ) ), length( dFdy( P ) ) ) * .7 + .0004, eje = abs( P.y ) - ${PASEO.toFixed(2)}, cruz = abs( P.x ) - ${CRUCE.toFixed(2)}, d = min( eje, cruz );
        vec2 gx = dFdx( P ), gy = dFdy( P );
        esLosa = smoothstep( ax, - ax, d );
        if ( esLosa > 0. ) {
          bool nave = eje < cruz; vec2 q = nave ? P : P.yx; float dentro = - d, s = q.x;
          vec3 rumbo = nave ? uRumbo[ 2 ] : P.y < 0. ? uRumbo[ 0 ] : uRumbo[ 1 ];
          /* losas trabadas, cada una con su tono y su trozo de piedra */
          vec2 T = nave ? vec2( 1.02, .68 ) : vec2( 1.02, .632 ); float fila = floor( q.y / T.y ); vec2 c = vec2( q.x / T.x + .5 * mod( fila, 2. ), q.y / T.y ), id = floor( c ) + ( nave ? 100. : 300. ), b = ( .5 - abs( fract( c ) - .5 ) ) * T;
          float az = azarL( id ), junta = min( b.x, b.y ); bool cen = dentro < ${CENEFA.toFixed(2)};
          vec2 uvL = ( cen ? P : P + vec2( az, azarL( id + 7. ) ) * 3.7 ) * .62; if ( ! cen && az > .5 ) uvL = - uvL;
          vec3 media = textureLod( uLosa, vec2( .5 ), 12. ).rgb, veta = textureGrad( uLosa, uvL, gx * .62, gy * .62 ).rgb / max( media, .01 );
          nraLosa = textureGrad( uLosaN, uvL, gx * .62, gy * .62 ); veta = mix( vec3( 1. ), veta, .55 );
          vec3 piedra = vec3( .45, .405, .33 ) * ( .84 + .30 * az ) * mix( vec3( 1. ), vec3( 1.05, .99, .90 ), azarL( id + 13. ) ), oscura = vec3( .055, .052, .05 );
          float j = smoothstep( .0035 + ax, .0035 - ax, junta ), canto = smoothstep( .016 + ax, .0, junta ); vec3 col = mix( piedra * ( 1. - .16 * canto ), vec3( .13, .115, .095 ), j * min( 1., .006 / ax + .15 ) );
          float pulida = .52 + .16 * az; pulida = mix( pulida, 1., j );
          if ( cen ) {
            /* escalones de tejido: cuatro peldaños que suben y bajan */
            float t = ( dentro - .035 ) / ${(CENEFA - 0.07).toFixed(3)}, k = abs( fract( s / .48 ) - .5 ) * 2., alto = ( floor( k * 4. ) + .5 ) / 4., at = ax / ${(CENEFA - 0.07).toFixed(3)};
            col = mix( vec3( .52, .46, .36 ), rumbo * .72, mix( smoothstep( at, - at, t - alto ), .5, smoothstep( .02, .09, ax ) ) );
            col = mix( oscura, col, smoothstep( - at, at, t ) * smoothstep( - at, at, 1. - t ) ); pulida = .8; nraLosa.xy = mix( vec2( .5 ), nraLosa.xy, .3 );
          }
          /* la rosa del cruce señala las zonas: Sierra al norte, Selva al sur, Costa al este y la calle al oeste */
          float r = length( P );
          if ( r < 1.32 ) {
            vec3 ro = mix( vec3( .56, .51, .42 ), oscura, smoothstep( - ax, ax, abs( r - 1.0 ) * - 1. + .02 ) ); vec2 D = vec2( P.x + P.y, P.y - P.x ) * .7071; vec2 h;
            for ( int i = 0; i < 4; i ++ ) { h = petalo( D, .84, .17, ax ); ro = mix( ro, mix( vec3( .60, .36, .13 ), vec3( .30, .16, .06 ), h.y ), h.x ); D = vec2( - D.y, D.x ); }
            D = P; vec3 cr[ 4 ]; cr[ 0 ] = uRumbo[ 2 ]; cr[ 1 ] = uRumbo[ 0 ]; cr[ 2 ] = vec3( .16, .15, .14 ); cr[ 3 ] = uRumbo[ 1 ];
            for ( int i = 0; i < 4; i ++ ) { h = petalo( D, 1.19, .22, ax ); ro = mix( ro, cr[ i ] * mix( .95, .5, h.y ), h.x ); D = vec2( - D.y, D.x ); }
            ro = mix( oscura, ro, smoothstep( - ax, ax, 1.25 - r ) ); float en = smoothstep( ax, - ax, r - 1.32 ); col = mix( col, ro, en ); pulida = mix( pulida, .6, en ); nraLosa.xy = mix( nraLosa.xy, vec2( .5 ), .6 * en );
          }
          diffuseColor.rgb = mix( diffuseColor.rgb, col * veta, esLosa ); nraLosa.b *= pulida; nraLosa.a *= 1. - .35 * canto * ( cen ? 0. : 1. );
        } }`,
    rugosidad: /* glsl */ `nra = mix( nra, nraLosa, esLosa ); roughnessFactor = clamp( roughness * nra.b, .05, 1. );`,
  };
}
