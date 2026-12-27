import { MeshDepthMaterial, Vector4 } from "three";

/**
 * Cómo está una planta. Los modelos de cerca traen su esqueleto (de qué cuelga cada hoja, hacia dónde y qué edad tiene; arte/vivero/esqueleto.py): con él el sombreador la deja caer,
 * la estira, la quema o la recupera, sin otra malla. Un modelo sin esqueleto no se mueve: el atributo llega en cero y todo cuenta como maceta.
 */
export interface Salud {
  /** de 0 a 1: sed, agua de más, sol de más, poca luz */ mal: { value: Vector4 };
  /** altura de la tierra, radio de la boca y altura del borde de la maceta; altura de la planta */ forma: {
    value: Vector4;
  };
  /** cuánto ceden el tallo, la hoja y la flor; y cuánto tiene de carnosa */ cede: { value: Vector4 };
  /** hojas que se levantan de noche; cactus hinchado de agua; color de la hortensia, de -1 (azul) a 1 (rosada); tierra, de -1 (seca) a 1 (encharcada) */ extra: {
    value: Vector4;
  };
  /** rumbo del que viene la luz */ rumbo: { value: number };
}
export const saludNueva = (): Salud => ({
  mal: { value: new Vector4(0, 0, 0, 0) },
  forma: { value: new Vector4(0.1, 0.1, 0.12, 0.5) },
  cede: { value: new Vector4(0, 0, 0, 0) },
  extra: { value: new Vector4(0, 0, 0, 0) },
  rumbo: { value: 0 },
});

/** `marchita( n, p )` devuelve dónde queda un punto y gira su normal. Deja en tM, edadM, claseM y azarM lo que necesita el color. */
const FORMA = /* glsl */ `attribute vec4 viva; uniform vec4 uMal, uForma, uCede, uExtra; uniform float uRumbo; float tM, edadM, claseM, azarM;
  // gira en el plano vertical del rumbo a: con th > 0 lo que está de pie cae hacia fuera
  vec3 gira( vec3 d, float a, float th ) { float c = cos( a ), s = sin( a ), o = d.x * c + d.z * s, q = d.z * c - d.x * s, C = cos( th ), S = sin( th ), e = o * C + d.y * S; return vec3( e * c - q * s, d.y * C - o * S, e * s + q * c ); }
  // dobla en arco sin cambiar el largo: th es lo que gira la punta
  vec3 arquea( vec3 d, float a, float th ) { float h = th * .5; return gira( d, a, h ) * ( abs( h ) < .002 ? 1. : sin( h ) / h ); }
  // dónde queda un punto del tallo y cuánto gira ahí lo que cuelga de él; depende solo del sitio, así nada se despega
  vec3 tallo( vec3 p, float a, out float g1, out float g2 ) {
    vec3 c = vec3( 0., uForma.x, 0. ), d = p - c; float s = min( length( d ) / ( uForma.w - uForma.x ), 1.2 ), e = uMal.w * ( 1. - uCede.w ), alza = atan( d.y, d.x * cos( a ) + d.z * sin( a ) );
    g1 = ( min( s, .6 ) + max( 0., s - .6 ) * .3 ) * uCede.x * min( 1., uMal.x + uMal.y * .85 ) * 1.15 * clamp( alza + 1., 0., 2.3 ); g2 = s * e * 1.15; d *= vec3( 1. - .2 * e, 1. + .26 * e, 1. - .2 * e ); return c + arquea( arquea( d, a, g1 ), uRumbo, g2 ); }
  // ni la maceta ni la mesa se atraviesan: lo que cae se tiende sobre la tierra, dobla en el borde y sigue por la pared, sin acortarse
  float tapaM( float r ) { float R = uForma.y + .004; return mix( uForma.x + .003, uForma.z + .004, smoothstep( R - .034, R - .014, r ) ); }
  vec3 apoya( vec3 p, float a ) {
    float R = uForma.y + .004, B = uForma.z + .004, r = length( p.xz ), x = r, y = p.y;
    if ( r < R ) { float piso = tapaM( r ); if ( y >= piso ) return p; x = r + piso - y; if ( x < R ) y = tapaM( x ); else { y = B - ( x - R ); x = R + ( x - R ) * .125; } } else x = max( r, R + max( 0., B - y ) * .125 );
    if ( y < .004 ) { x += ( .004 - y ) * .7; y = .004; } vec2 u = normalize( p.xz + .03 * vec2( cos( a ), sin( a ) ) ) * ( x - r ); return mix( p, vec3( p.x + u.x, y, p.z + u.y ), clamp( max( uMal.x, max( uMal.y, uMal.w ) ) * 5., 0., 1. ) ); }
  // gira la hoja sobre su nervio: las dos mitades se cierran hacia abajo
  void pliega( inout vec3 n, inout vec3 d, vec3 lado, float f ) {
    float q = dot( d, lado ), L; vec3 eje = d - lado * q; L = length( eje ); if ( L < 1e-5 ) return; eje /= L; vec3 h = cross( lado, eje ); f *= q / ( abs( q ) + .004 ); float C = cos( f ), S = sin( f ), a = dot( n, h ), b = dot( n, lado );
    d = eje * L + lado * q * C - h * q * S; n = eje * dot( n, eje ) + h * ( a * C - b * S ) + lado * ( a * S + b * C ); }

  vec3 marchita( inout vec3 n, vec3 p ) {
    float cod = floor( flex.w * 255. + .5 ), v = floor( viva.w * 65535. + .5 ), suyo = mod( v, 256. ) * .02454369, a = mod( cod, 32. ) * .19634954; claseM = floor( cod / 32. ); edadM = floor( v / 256. ) / 255.; tM = flex.z;
    azarM = fract( sin( dot( viva.xyz, vec3( 127.1, 311.7, 74.7 ) ) + ( claseM == 7. ? 0. : edadM * 9.7 ) ) * 437.585 ); if ( claseM < .5 || claseM == 4. ) return p; vec4 M = uMal; float carnosa = uCede.w, g1, g2;

    if ( claseM == 5. ) { // cactus: se encoge con la sed, se ablanda por la base con el agua, se afina buscando luz
      float al = viva.y, y = clamp( ( p.y - uForma.x ) / al, 0., 1. ), panza = sin( 3.1416 * min( y, .96 ) ); vec2 eje = viva.xz * ( 1. + .35 * y ), r = p.xz - eje;
      r *= ( 1. - M.x * ( .05 + .15 * panza ) ) * ( 1. + M.y * .11 * ( 1. - y ) * ( 1. - y ) - M.y * .05 * y ) * ( 1. - M.w * .42 * smoothstep( .3, 1., y ) ) * ( 1. + uExtra.y * ( .03 + .11 * panza ) );
      vec3 c = vec3( viva.x, uForma.x, viva.z ), d = vec3( eje.x + r.x, uForma.x + ( p.y - uForma.x ) * ( 1. - .05 * M.x - .07 * M.y + .30 * M.w * y ), eje.y + r.y ) - c; float lado = edadM * 5.1 + .6, cae = M.y * ( .42 + .35 * fract( edadM * 2.3 ) ) * smoothstep( 0., .55, y ), va = M.w * .55 * y;
      n = gira( gira( n, lado, cae ), uRumbo, va ); d = arquea( gira( d, lado, cae ), uRumbo, va ); return c + d; }

    if ( claseM == 1. ) { vec3 q = tallo( mix( p, viva.xyz, M.w * mod( v, 256. ) ), a, g1, g2 ); n = gira( gira( n, a, g1 ), uRumbo, g2 ); return apoya( q, a ); } // el tallo que solo lleva flores se va con ellas

    vec3 b = viva.xyz, d = p - b; vec2 r = vec2( cos( suyo ), sin( suyo ) ); vec3 lado = vec3( - r.y, 0., r.x ); float sed = M.x * ( .84 + .32 * azarM ), agua = smoothstep( .05, .85, M.y * 1.5 - edadM * .65 );
    if ( claseM == 6. ) { // hojas que salen de la tierra: roseta, sábila, sansevieria, orquídea
      float alza = atan( d.y, dot( d.xz, r ) ), th = uCede.y * ( sed * .55 * clamp( alza + .7, 0., 2. ) + agua * .75 * clamp( alza + .25, 0., 1.7 ) ) + carnosa * M.w * .62 * clamp( alza - .05, 0., 1.4 ), base = th * ( .45 + .4 * agua * M.y ), arco = ( th - base ) * 1.5 * tM;
      n = gira( n, suyo, base + arco ); d = arquea( gira( d, suyo, base ), suyo, arco ); d -= lado * dot( d, lado ) * ( .30 * sed * carnosa + .22 * M.w ); d *= 1. + M.w * ( carnosa > .5 ? .24 * edadM : .06 ); pliega( n, d, lado, .85 * uCede.y * sed * ( 1. - carnosa ) );
      float va = M.w * ( 1. - carnosa ) * .5 * tM, sube = M.w * smoothstep( .85, 1., carnosa ) * pow( edadM, 1.2 ) * ( uForma.w - uForma.x ); n = gira( n, uRumbo, va ); return apoya( b + vec3( cos( uRumbo ) * sube * edadM * .45, sube * .95, sin( uRumbo ) * sube * edadM * .45 ) + arquea( d, uRumbo, va ), suyo ); }

    vec3 h = apoya( tallo( b, a, g1, g2 ), a ); d = gira( gira( d, a, g1 ), uRumbo, g2 ); n = gira( gira( n, a, g1 ), uRumbo, g2 );
    if ( claseM == 7. ) { // ramo de florecillas: cabecea entero en la punta de su tallo
      float th = uCede.z * max( sed, agua ) * 1.25; n = gira( n, a, th ); d = gira( d, a, th ) * ( 1. - .16 * max( sed, agua ) ) * ( 1. - M.w ); return apoya( h + d, a ); }

    float flor = claseM == 3. ? 1. : 0., k = mix( uCede.y, uCede.z, flor ) * min( 1.1, max( sed, agua * .9 ) ), alza = atan( d.y, dot( d.xz, r ) ), th = k * clamp( alza + 1.35, 0., 2.6 ), noche = - uExtra.x * clamp( 1.45 - alza, 0., 1.7 ) * ( .86 + .28 * azarM ), base = th * .55 + noche, arco = th * .55 * tM;
    n = gira( n, suyo, base + arco ); d = arquea( gira( d, suyo, base ), suyo, arco ); if ( flor < .5 ) pliega( n, d, lado, .8 * k ); d *= ( 1. - .08 * k ) * ( 1. - M.w * mix( .14 + .26 * edadM, 1., flor ) ); return apoya( h + d, suyo ); }`;

/** Lo que va en el vértice del material, y las dos líneas que lo aplican. */
export const SALUD_VERTICE = `${FORMA}\nvarying vec4 vMal, vSitioM;`;
export const SALUD_NORMAL =
  "vec3 sitioM = marchita( objectNormal, position ); vMal = vec4( tM, edadM, claseM, azarM ); vSitioM = vec4( position, smoothstep( -.3, .75, normal.y ) );";

/** El color de cada mal. Va después de leer la textura: apaga, amarillea, quema o empalidece lo que ya hay, sin perder su dibujo. */
export const SALUD_FRAGMENTO = /* glsl */ `varying vec4 vMal, vSitioM; uniform vec4 uMal, uCede, uExtra; float opacaM = 1., rugosaM = 0., charcoM = 0.;
  float azarV( vec3 p ) { p = fract( p * vec3( .1031, .1030, .0973 ) ); p += dot( p, p.yxz + 33.33 ); return fract( ( p.x + p.y ) * p.z ); }
  float ruidoV( vec3 p ) { vec3 i = floor( p ), f = p - i; f = f * f * ( 3. - 2. * f ); vec2 e = vec2( 0., 1. ); return mix( mix( mix( azarV( i ), azarV( i + e.yxx ), f.x ), mix( azarV( i + e.xyx ), azarV( i + e.yyx ), f.x ), f.y ), mix( mix( azarV( i + e.xxy ), azarV( i + e.yxy ), f.x ), mix( azarV( i + e.xyy ), azarV( i + e.yyy ), f.x ), f.y ), f.z ); }
  void enferma( inout vec3 c ) {
    float cl = floor( vMal.z + .5 ); if ( cl < .5 ) return; float t = vMal.x, edad = vMal.y, azar = vMal.w, lum = dot( c, vec3( .30, .60, .10 ) );
    if ( cl == 4. ) { float h = uExtra.w, seca = max( 0., - h ), moja = max( 0., h ); c *= mix( 1., .36, moja ) * mix( 1., 1.9, seca ); c = mix( c, vec3( dot( c, vec3( .34 ) ) ) * vec3( 1.12, 1., .86 ), seca * .55 ); charcoM = smoothstep( .45, 1., moja ); return; }
    vec3 P = vSitioM.xyz; float R = ruidoV( P * 62. ) * .62 + ruidoV( P * 170. + 7. ) * .38, flor = cl == 3. || cl == 7. ? 1. : 0., sed = uMal.x, agua = uMal.y, sol = uMal.z, sombra = uMal.w; const vec3 PARDO = vec3( .19, .105, .042 ), PAJA = vec3( .50, .36, .17 );
    if ( flor > .5 ) { if ( cl == 7. || uExtra.z != 0. ) { float L = dot( c, vec3( .34, .36, .30 ) ); vec3 azul = L * vec3( .62, .86, 2.35 ), rosa = L * vec3( 2.25, .52, 1.02 ); c = mix( c, uExtra.z < 0. ? azul : rosa, abs( uExtra.z ) ); } float m = max( sed, agua ); c = mix( c, vec3( dot( c, vec3( .36 ) ) ) * vec3( 1.62, 1.28, .96 ), m * ( .26 + .24 * azar ) ); c = mix( c, PARDO * ( 1.6 + R ), m * smoothstep( .66, .92, R + .16 * m ) * .5 ); return; }

    // sed: el verde se apaga y la punta se tuesta
    c = mix( c, vec3( lum ) * vec3( 1.30, 1.16, .62 ), sed * .5 ); float punta = cl == 5. || cl == 1. ? 0. : sed * smoothstep( .0, .12, t - 1.03 + ( .24 - .13 * uCede.w ) * sed + ( R - .5 ) * .26 ); c = mix( c, PARDO * ( .75 + R * .9 ), punta * .92 ); opacaM *= 1. - .8 * punta;
    // agua de más: amarillean primero las hojas viejas, y la base se oscurece
    if ( agua > 0. ) { float y = cl == 5. ? agua * smoothstep( .75, .1, t ) * .8 : smoothstep( edad - .08, edad + .34, agua * ( .66 - .27 * uCede.w ) - .06 + ( azar - .5 ) * .16 + ( R - .5 ) * .34 + ( t - .5 ) * .12 ) * ( cl == 1. ? .7 : 1. ); c = mix( c, vec3( .47, .37, .050 ) * ( .34 + lum * 3.2 ), y * .84 ); float base = cl == 1. ? smoothstep( .55, .0, t ) : cl == 5. ? smoothstep( .34, .05, t + ( R - .5 ) * .2 ) : cl == 6. ? smoothstep( .36, .04, t ) : 0.; c = mix( c, vec3( .075, .045, .020 ), base * agua * .85 ); opacaM *= 1. - .7 * base * agua; }
    // sol de más: descolorida, con manchas secas de borde oscuro
    if ( sol > 0. ) {
      float da = vSitioM.w, m = ruidoV( P * 34. + 2.2 * ruidoV( P * 85. ) + azar * 9. ) * .60 + ruidoV( P * 120. + 3. ) * .26 + ruidoV( P * 360. ) * .14 + ( azar - .5 ) * .20 + .13 * da + .07 * t - ( cl == 1. ? .30 : 0. ), corte = 1.09 - .36 * sol, seca = smoothstep( corte, corte + .06, m );
      c = mix( c, vec3( lum ) * vec3( 2.0, 2.0, 1.0 ) + vec3( .024, .024, .006 ), sol * ( .16 + .30 * da ) ); c = mix( c, vec3( .46, .38, .11 ) * ( .45 + lum * 2.4 ), smoothstep( corte - .17, corte - .02, m ) * .75 );
      c = mix( c, PARDO * ( .75 + .5 * R ), smoothstep( corte - .035, corte + .015, m ) ); c = mix( c, mix( PARDO * 1.5, PAJA, smoothstep( .02, .15, m - corte ) ) * ( .62 + .6 * R ), seca * .9 ); opacaM *= 1. - .85 * seca; rugosaM += seca * .3; }
    // poca luz: verde pálido
    c = mix( c, vec3( lum ) * vec3( 2.1, 2.7, 1.05 ) + vec3( .022, .036, .004 ), sombra * ( cl == 5. ? .30 : .62 ) ); rugosaM += sed * .12; }`;

/** El mismo cambio de forma para la sombra. */
export function sombraSalud(s: Salud): MeshDepthMaterial {
  const m = new MeshDepthMaterial();
  m.onBeforeCompile = (p) => {
    ponUniformes(p.uniforms, s);
    p.vertexShader = p.vertexShader
      .replace("#include <common>", `#include <common>\nattribute vec4 flex; ${FORMA}`)
      .replace("#include <begin_vertex>", "vec3 nM = vec3( 0., 1., 0. ), transformed = marchita( nM, position );");
  };
  m.customProgramCacheKey = () => "sombra-salud";
  return m;
}
export function ponUniformes(u: Record<string, { value: unknown }>, s: Salud): void {
  u.uMal = s.mal;
  u.uForma = s.forma;
  u.uCede = s.cede;
  u.uExtra = s.extra;
  u.uRumbo = s.rumbo;
}
