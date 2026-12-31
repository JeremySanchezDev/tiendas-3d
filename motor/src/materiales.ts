import { efectos } from "./calidad";
import {
  Color,
  type DepthTexture,
  type Material,
  Matrix4,
  MeshStandardMaterial,
  ShaderChunk,
  ShaderMaterial,
  type Texture,
  Vector2,
  Vector3,
  Vector4,
  type WebGLProgramParametersWithUniforms,
} from "three";
import { apartar, type Choque, Roce, ROCE_COMUN } from "./roce";
import { ponUniformes, type Salud, SALUD_FRAGMENTO, SALUD_NORMAL, SALUD_VERTICE } from "./salud";

type Sombreador = WebGLProgramParametersWithUniforms;
/** Cambia un trozo de sombreador y avisa si three lo movió de sitio. */
export const pon = (t: string, de: string, a: string): string => {
  if (!t.includes(de)) throw new Error(`El sombreador ya no contiene: ${de.slice(0, 60)}`);
  return t.replace(de, () => a);
};
/**
 * Sombras del sol sin grano: three r188 gira las muestras al azar en cada punto y deja un punteado en los bordes. Aquí se promedian con pesos fijos
 * (3x3 con 4 lecturas o 5x5 con 9, aprovechando el filtro de la gráfica), así el borde queda como un degradado limpio. Hay que llamarla antes de compilar nada.
 */
export function sombrasLimpias(nucleo: 3 | 5): void {
  const t = ShaderChunk.shadowmap_pars_fragment,
    i = t.indexOf("float getShadow( sampler2DShadow"),
    j = t.indexOf("#elif defined( SHADOWMAP_TYPE_VSM )", i);
  if (i < 0 || j < 0) return;
  const pesos =
    nucleo === 5
      ? "vec2 w0 = 4. - 3. * s, w1 = vec2( 7. ), w2 = 1. + 3. * s, a0 = ( 3. - 2. * s ) / w0 - 2., a1 = ( 3. + s ) / 7., a2 = s / w2 + 2.;"
      : "vec2 w0 = 3. - 2. * s, w1 = 1. + 2. * s, a0 = ( 2. - s ) / w0 - 1., a1 = s / w1 + 1.;";
  const n = nucleo === 5 ? 3 : 2,
    sum: string[] = [];
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++)
      sum.push(`w${x}.x * w${y}.y * texture( shadowMap, vec3( b + vec2( a${x}.x, a${y}.y ) * px, q.z ) )`);
  ShaderChunk.shadowmap_pars_fragment = `${t.slice(0, i)}float getShadow( sampler2DShadow shadowMap, vec2 shadowMapSize, float shadowIntensity, float shadowBias, float shadowRadius, vec4 shadowCoord ) {
      vec3 q = shadowCoord.xyz / shadowCoord.w; q.z += shadowBias; if ( any( lessThan( q.xy, vec2( 0. ) ) ) || any( greaterThan( q, vec3( 1. ) ) ) ) return 1.;
      vec2 px = 1. / shadowMapSize, p = q.xy * shadowMapSize + .5, b = floor( p ), s = p - b; b = ( b - .5 ) * px; ${pesos}
      return mix( 1., ( ${sum.join(" + ")} ) / ${nucleo === 5 ? "144." : "16."}, shadowIntensity ); }
    ${t.slice(j)}`;
}
/** Uniformes que comparten todos los materiales. */
/**
 * Ruido suave para nubes y bruma. El azar sale de enteros: con `sin()` algunas gráficas redondean distinto a cada lado de una casilla y las nubes
 * se ven cortadas a cuadros.
 */
export const GRANO = /* glsl */ `float azar( ivec2 c ) { uvec2 q = uvec2( c ) * uvec2( 1597334677u, 3812015801u ); uint n = ( q.x ^ q.y ) * 1597334677u; n ^= n >> 15; n *= 2246822519u; return float( n >> 8 ) / 16777216.; }
      float grano( vec2 p ) { ivec2 i = ivec2( floor( p ) ); vec2 f = fract( p ); f = f * f * f * ( f * ( f * 6. - 15. ) + 10. );
        return mix( mix( azar( i ), azar( i + ivec2( 1, 0 ) ), f.x ), mix( azar( i + ivec2( 0, 1 ) ), azar( i + ivec2( 1, 1 ) ), f.x ), f.y ); }`;
export const reloj = { uT: { value: 0 }, uViento: { value: 1 } };
/** Sombra del sol de lo que se mueve con el visitante (ver viva.ts) y su oclusión sobre el piso. uCarro: x, z, seno y coseno del giro. */
/** Cuántas personas, además de quien visita, dejan sombra a la vez. */
export const GENTE = 8;
/** Su mapa de sombra se parte en LADO × LADO cuadros. */
export const LADO = Math.ceil(Math.sqrt(GENTE));
/**
 * La gente de la tienda. Su sombra va en un mapa aparte, partido en cuadros: cada persona se vuelve a dibujar solo cuando se mueve.
 * uGenteM lleva del mundo a la luz del sol, en metros; uGenteO es la esquina del cuadro de cada una (w: 1 si hay sombra) y uGenteP dónde apoya los pies.
 */
export const gente = {
  uGenteN: { value: 0 },
  uGenteM: { value: new Matrix4() },
  uGenteO: { value: Array.from({ length: GENTE }, () => new Vector4(0, 0, 0, 0)) },
  uGenteK: { value: new Vector3(1, 1, 1) },
  uGenteMapa: { value: null as DepthTexture | null },
  uGentePx: { value: 1 / 1024 },
  uGenteP: { value: Array.from({ length: GENTE }, () => new Vector4(99, 99, 99, 99)) },
  /** cuánto se nota cada una */ uGenteF: { value: new Array<number>(GENTE).fill(0) },
};
export const viva = {
  uViva: { value: 0 },
  uVivaM: { value: new Matrix4() },
  uVivaMapa: { value: null as DepthTexture | null },
  /** lado de un punto del mapa */ uVivaPx: { value: 1 / 640 },
  /** cuánto se despega de la superficie el punto donde se mira la sombra, en metros: una pared casi paralela al sol se daría sombra a sí misma a rayas */ uVivaN:
    {
      value: 0.008,
    },
  uCarro: { value: new Vector4(0, 0, 0, 1) },
  /** x, z y 1 si se ve a la persona */ uPersona: { value: new Vector3(0, 0, 0) },
};

const VIVA_VERTICE = /* glsl */ `#include <worldpos_vertex>
  { vec4 enMundo = vec4( transformed, 1. );
    #ifdef USE_BATCHING
      enMundo = batchingMatrix * enMundo;
    #endif
    #ifdef USE_INSTANCING
      enMundo = instanceMatrix * enMundo;
    #endif
    enMundo = modelMatrix * enMundo; vMundo = enMundo.xyz; vViva = ( uVivaM * vec4( vMundo + normalize( ( vec4( transformedNormal, 0. ) * viewMatrix ).xyz ) * uVivaN, 1. ) ).xyz; vSol = ( uGenteM * enMundo ).xyz; }`;
/** En Direct3D, leer un mapa de sombras por nivel dentro de un bucle pide derivadas que ahí no existen; con gradiente cero va directo. En las demás gráficas basta el nivel. */
let LEE = "textureLod( m, P, 0. )";
export const conDirect3D = (si: boolean): void => {
  LEE = si ? "textureGrad( m, P, vec2( 0. ), vec2( 0. ) )" : "textureLod( m, P, 0. )";
};
const fragmentoVivo =
  (): string => /* glsl */ `varying vec3 vViva, vMundo, vSol; uniform float uViva, uVivaPx, uGentePx; uniform highp sampler2DShadow uVivaMapa, uGenteMapa; uniform int uGenteN; uniform vec4 uGenteO[ ${GENTE} ]; uniform vec3 uGenteK;
  float lee( highp sampler2DShadow m, vec3 P ) { return ${LEE}; }
  float borde( highp sampler2DShadow m, vec3 q, float px ) {
    vec2 p = q.xy / px + .5, b = floor( p ), s = p - b, w0 = 3. - 2. * s, w1 = 1. + 2. * s, a0 = ( 2. - s ) / w0 - 1., a1 = s / w1 + 1.; b = ( b - .5 ) * px; a0 = b + a0 * px; a1 = b + a1 * px;
    return ( w0.x * w0.y * lee( m, vec3( a0, q.z ) ) + w1.x * w0.y * lee( m, vec3( a1.x, a0.y, q.z ) ) + w0.x * w1.y * lee( m, vec3( a0.x, a1.y, q.z ) ) + w1.x * w1.y * lee( m, vec3( a1, q.z ) ) ) / 16.;
  }
  float sombraViva() { vec3 q = vViva; if ( uViva < .5 || any( lessThan( q, vec3( .004 ) ) ) || any( greaterThan( q, vec3( .996 ) ) ) ) return 1.; q.z -= .0015; return borde( uVivaMapa, q, uVivaPx ); }
  float sombraGente() {
    float s = 1.; for ( int i = 0; i < uGenteN; i ++ ) { vec3 q = ( vSol - uGenteO[ i ].xyz ) * uGenteK; if ( uGenteO[ i ].w < .5 || any( lessThan( q, vec3( .008 ) ) ) || any( greaterThan( q, vec3( .992 ) ) ) ) continue; q.xy = ( q.xy + vec2( i % ${LADO}, i / ${LADO} ) ) / ${LADO}.; q.z -= .0035; s = min( s, borde( uGenteMapa, q, uGentePx ) ); } return s;
  }`;
const DIRECTA =
  "RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );";
/** Añade la sombra viva a un material y permite sumar algo más tras la luz del sol. */
export function conSol(s: Sombreador, extra = ""): void {
  Object.assign(s.uniforms, viva, gente);
  s.vertexShader = pon(
    pon(
      s.vertexShader,
      "#include <common>",
      "#include <common>\nuniform mat4 uVivaM, uGenteM; uniform float uVivaN; varying vec3 vViva, vMundo, vSol;",
    ),
    "#include <worldpos_vertex>",
    VIVA_VERTICE,
  );
  const L = ShaderChunk.lights_fragment_begin,
    i = L.indexOf("#if ( NUM_DIR_LIGHTS > 0 ) && defined( RE_Direct )");
  if (i < 0) throw new Error("El sombreador ya no tiene la sección de luz direccional");
  s.fragmentShader = pon(
    pon(s.fragmentShader, "#include <common>", `#include <common>\n${fragmentoVivo()}`),
    "#include <lights_fragment_begin>",
    L.slice(0, i) + pon(L.slice(i), DIRECTA, `directLight.color *= sombraViva() * sombraGente(); ${DIRECTA}\n${extra}`),
  );
}

const NRA_RUGOSIDAD = /* glsl */ `vec4 nra = texture2D( normalMap, vNormalMapUv ); float roughnessFactor = clamp( roughness * nra.b, .05, 1. );`;
const NRA_NORMAL = /* glsl */ `{ vec3 mapN; mapN.xy = nra.xy * 2. - 1.; mapN.z = sqrt( max( 0., 1. - dot( mapN.xy, mapN.xy ) ) ); mapN.xy *= normalScale; normal = normalize( tbn * mapN ); }`;
const oclusion = (extra: string): string =>
  /* glsl */ `{ float ao = nra.a${extra}; reflectedLight.indirectDiffuse *= computeMultiBounceOcclusion( ao, material.diffuseContribution ); float so = computeSpecularOcclusion( saturate( dot( geometryNormal, geometryViewDir ) ), ao, material.roughness ); reflectedLight.indirectSpecular *= so OCLUSION_LUZ; }`;

/** El carro tapa parte de la luz del cielo. `forma` suma en `o` cuánta falta en el punto `l`, medido en el sistema del carro (x derecha, y atrás). */
const bajoCarro = (forma: string): string => /* glsl */ `
  { vec2 l = vMundo.xz - uCarro.xy; if ( uViva > .5 && vMundo.y < .12 && dot( l, l ) < 1.7 ) { l = vec2( l.x * uCarro.w - l.y * uCarro.z, l.x * uCarro.z + l.y * uCarro.w ); float o = 0.; vec2 p; ${forma} p = vMundo.xz - uPersona.xy; o += uPersona.z * .42 * exp( - dot( p, p ) * 13. ); reflectedLight.indirectDiffuse *= 1. - min( o, .8 ) * smoothstep( .12, .0, vMundo.y ); } }
  if ( vMundo.y < .12 ) for ( int i = 0; i < uGenteN; i ++ ) { vec2 a = vMundo.xz - uGenteP[ i ].xy, b = vMundo.xz - uGenteP[ i ].zw, c = ( a + b ) * .5; float d = dot( c, c ); if ( d < .9 ) reflectedLight.indirectDiffuse *= 1. - uGenteF[ i ] * min( .30 * exp( - d * 9. ) + .36 * ( exp( - dot( a, a ) * 75. ) + exp( - dot( b, b ) * 75. ) ), .75 ) * smoothstep( .12, .0, vMundo.y ); }`;
/** Carretilla: una mancha amplia bajo la bandeja, otra en la rueda y dos en las patas. */
const CARRETILLA = /* glsl */ `p = max( abs( l - vec2( 0., - .2 ) ) - vec2( .15, .23 ), 0. ); o += .50 * exp( - dot( p, p ) * 11. ); p = l - vec2( 0., - .5 ); o += .45 * exp( - dot( p, p ) * 190. ); p = vec2( abs( l.x ) - .245, l.y - .14 ); o += .35 * exp( - dot( p, p ) * 700. );`;

/** Grano fino que se repite muchas veces por baldosa: de cerca da nitidez a la piedra; de lejos se promedia y no se nota. x: repeticiones, y: contraste, z: relieve. */
export interface Grano {
  t: Texture;
  k: [number, number, number];
}
/** Los reflejos se tomaron desde un punto de la sala. Con las medidas de la sala se corrigen para que cada luz se refleje donde toca. */
export interface Sala {
  lo: Vector3;
  hi: Vector3;
  /** desde dónde se tomaron */ ojo: Vector3;
}
const EN_SALA = "reflectVec = transformDirectionByInverseViewMatrix( reflectVec, viewMatrix );";
/** Cambios de sombreador de las superficies con luz horneada. Los extras permiten que la tierra mojada brille o que un hoyo se oscurezca. */
export function edificar(
  s: Sombreador,
  extra: {
    oclusion?: string;
    rugosidad?: string;
    normal?: string;
    /** hueco que deja el carro en la luz */ bajo?: string;
    sala?: Sala;
  } = {},
): void {
  let f = s.fragmentShader;
  if (extra.sala) {
    Object.assign(s.uniforms, {
      uSalaA: { value: extra.sala.lo },
      uSalaB: { value: extra.sala.hi },
      uSalaO: { value: extra.sala.ojo },
    });
    f = pon(
      pon(
        f,
        "#include <envmap_physical_pars_fragment>",
        pon(
          ShaderChunk.envmap_physical_pars_fragment,
          EN_SALA,
          `${EN_SALA} { vec3 r = reflectVec + step( abs( reflectVec ), vec3( 1e-5 ) ) * 2e-5, h = max( ( uSalaA - vMundo ) / r, ( uSalaB - vMundo ) / r ); reflectVec = normalize( vMundo + r * max( min( h.x, min( h.y, h.z ) ), 0. ) - uSalaO ); }`,
        ),
      ),
      "#include <common>",
      "#include <common>\nuniform vec3 uSalaA, uSalaB, uSalaO;",
    );
  }
  f = pon(f, "#include <roughnessmap_fragment>", `${NRA_RUGOSIDAD} ${extra.rugosidad ?? ""}`);
  f = pon(
    f,
    "#include <normal_fragment_maps>",
    extra.normal ? pon(NRA_NORMAL, "mapN.z =", `${extra.normal} mapN.z =`) : NRA_NORMAL,
  );
  f = pon(
    f,
    "#include <lights_fragment_maps>",
    pon(ShaderChunk.lights_fragment_maps, "irradiance += getIBLIrradiance( geometryNormal );", ""),
  );
  f = pon(
    f,
    "#include <aomap_fragment>",
    oclusion(extra.oclusion ?? "").replace(
      "OCLUSION_LUZ",
      "* clamp( dot( lightMapIrradiance, vec3( .32 ) ) * .9, .06, 1. )",
    ) + bajoCarro(extra.bajo ?? CARRETILLA),
  );
  f = pon(
    f,
    "#include <common>",
    `#include <common>\nuniform vec4 uCarro, uGenteP[ ${GENTE} ]; uniform float uGenteF[ ${GENTE} ]; uniform vec3 uPersona;`,
  );
  s.fragmentShader = f;
  conSol(s);
}

/** Un suelo dibujado por el sombreador: `cabeza` declara funciones; `color` cambia `diffuseColor` y `rugosidad` cambia `nra`. */
export interface Dibujo {
  clave: string;
  uniformes: Record<string, { value: unknown }>;
  cabeza: string;
  color: string;
  rugosidad: string;
}
/** Superficies del edificio: color repetido, textura NRA (normal xy, rugosidad, oclusión) y mapa de luz. La luz ambiente difusa sale solo del mapa. */
export function materialEdificio(op: {
  map: Texture;
  nra: Texture;
  luz: Texture;
  intensidad: number;
  uv: [number, number, number, number];
  metal?: number;
  relieve?: number;
  grano?: Grano;
  bajo?: string;
  sala?: Sala;
  /** un dibujo que se pinta encima de la textura, siguiendo al mundo */ dibujo?: Dibujo;
}): MeshStandardMaterial {
  const map = op.map.clone(),
    nra = op.nra.clone();
  for (const t of [map, nra]) {
    t.offset.set(op.uv[0], op.uv[1]);
    t.repeat.set(op.uv[2], op.uv[3]);
    t.needsUpdate = true;
  }
  const m = new MeshStandardMaterial({
    map,
    normalMap: nra,
    lightMap: op.luz,
    lightMapIntensity: op.intensidad,
    vertexColors: true,
    metalness: op.metal ?? 0,
    roughness: 1,
  });
  m.normalScale.setScalar(op.relieve ?? 1);
  const g = op.grano,
    d = op.dibujo;
  m.onBeforeCompile = (s: Sombreador) => {
    edificar(s, {
      ...(g ? { normal: "mapN.xy += grano.yz * uGranoK.z;" } : {}),
      ...(op.bajo ? { bajo: op.bajo } : {}),
      ...(op.sala ? { sala: op.sala } : {}),
      ...(d ? { rugosidad: d.rugosidad } : {}),
    });
    if (d) {
      Object.assign(s.uniforms, d.uniformes);
      s.fragmentShader = pon(s.fragmentShader, "#include <lights_physical_pars_fragment>", `#include <lights_physical_pars_fragment>\n${d.cabeza}`);
      s.fragmentShader = pon(s.fragmentShader, "#include <color_fragment>", `${d.color}\n#include <color_fragment>`);
    }
    if (!g) return;
    s.uniforms.uGrano = { value: g.t };
    s.uniforms.uGranoK = { value: new Vector3(...g.k) };
    s.fragmentShader = pon(
      pon(s.fragmentShader, "#include <common>", "#include <common>\nuniform sampler2D uGrano; uniform vec3 uGranoK;"),
      "#include <map_fragment>",
      "#include <map_fragment>\nvec3 grano = texture2D( uGrano, vMapUv * uGranoK.x ).rgb * 2. - 1.; diffuseColor.rgb *= 1. + grano.r * uGranoK.y;",
    );
  };
  m.customProgramCacheKey = () =>
    `edificio${g ? "-grano" : ""}${op.bajo ? `-bajo:${op.bajo}` : ""}${op.sala ? "-sala" : ""}${d ? `-${d.clave}` : ""}`;
  return m;
}

/**
 * Un muro en relieve. El alfa del color es la altura de cada punto: de cerca se camina por ella (parallax) y las piedras se tapan unas a otras de verdad;
 * de lejos basta la textura. `fondo` es cuánto se hunde, en partes de la imagen; 0, sin relieve.
 */
export function materialMuro(op: { map: Texture; nra: Texture; fondo: number; claro?: number }): MeshStandardMaterial {
  const m = new MeshStandardMaterial({ map: op.map, normalMap: op.nra, metalness: 0, roughness: 1 });
  if (op.claro) m.color.setScalar(op.claro);
  m.onBeforeCompile = (s: Sombreador) => {
    s.uniforms.uFondo = { value: op.fondo };
    let f = pon(s.fragmentShader, "#include <common>", "#include <common>\nuniform float uFondo;");
    f = pon(
      f,
      "#include <map_fragment>",
      /* glsl */ `vec2 uvM = vMapUv, uvDx = dFdx( vMapUv ), uvDy = dFdy( vMapUv );
      ${op.fondo ? `{ float lejos = length( vViewPosition ), hay = 1. - smoothstep( 4.5, 7., lejos ); mat3 T = getTangentFrame( - vViewPosition, normalize( vNormal ), vMapUv );
        if ( hay > 0. ) { vec3 V = normalize( vViewPosition ) * T; vec2 paso = - V.xy / max( V.z, .22 ) * uFondo * hay / 12.; float h = 1., a = textureGrad( map, uvM, uvDx, uvDy ).a, antes = a;
          for ( int i = 0; i < 12 && a < h; i ++ ) { uvM += paso; h -= 1. / 12.; antes = a; a = textureGrad( map, uvM, uvDx, uvDy ).a; }
          if ( h < 1. ) { float d1 = a - h, d0 = h + 1. / 12. - antes; uvM -= paso * d1 / max( d1 + d0, 1e-4 ); } } }` : ""}
      diffuseColor.rgb *= textureGrad( map, uvM, uvDx, uvDy ).rgb;`,
    );
    f = pon(f, "#include <roughnessmap_fragment>", pon(NRA_RUGOSIDAD, "texture2D( normalMap, vNormalMapUv )", "textureGrad( normalMap, uvM, uvDx, uvDy )"));
    f = pon(f, "#include <normal_fragment_maps>", NRA_NORMAL);
    f = pon(f, "#include <aomap_fragment>", oclusion("").replace("OCLUSION_LUZ", ""));
    s.fragmentShader = f;
    conSol(s);
  };
  m.customProgramCacheKey = () => `muro${op.fondo ? "-relieve" : ""}`;
  return m;
}

/**
 * Crecimiento hoja por hoja. Cada vértice sabe de qué punto del tallo brota y cuándo (`viva`: xyz + momento); cada mata, cuánto ha vivido, su sed,
 * un número al azar y si ya se le quitó el fruto (`mata`). El tallo sube, las hojas salen plegadas hacia arriba y se abren.
 */
export const CRECER = /* glsl */ `attribute vec4 viva, mata; uniform float uCorte;
  vec3 brotar( vec3 p ) {
    const float W = .36; float v = mata.x, e = clamp( ( v - viva.w * ( 1. - W ) ) / W, 0., 1. ), g = v * ( 1.7 - .7 * v ); e = e * e * ( 3. - 2. * e ) * ( 1. - mata.w * step( uCorte, viva.w ) );
    vec3 base = viva.xyz * vec3( mix( .3, 1., g ), g, mix( .3, 1., g ) ), d = p - viva.xyz; float L = length( d ), c = 1. - e; d = mix( d, normalize( vec3( d.x * .3, abs( d.y ) + L * .8 + 1e-5, d.z * .3 ) ) * L, c * c * .9 );
    d.y -= mata.y * length( d.xz ) * .85 * e; base.xz += mata.y * base.y * .10 * vec2( sin( mata.z * 6.2832 ), cos( mata.z * 6.2832 ) ); return base + d * e; }`;

/** Dónde deja el aire a un punto suelto: la misma cuenta que hace el sombreador. `w` y `fase` son los de su vértice (`flex`) y `lugar`, el sitio de la planta. */
export function mecer(p: Vector3, w: number, fase: number, lugar: Vector3, sal: Vector3): Vector3 {
  const t = reloj.uT.value,
    f = w * reloj.uViento.value,
    fz = fase * 6.2832,
    a = t * 1.2 + lugar.x * 0.9 + lugar.z * 1.1;
  return sal.set(
    p.x + f * (Math.sin(a) * 0.011 + Math.sin(t * 2.6 + fz) * 0.006),
    p.y + f * Math.sin(t * 2.9 + fz) * 0.004,
    p.z + f * (Math.cos(a * 0.83) * 0.009 + Math.sin(t * 2.2 + fz * 1.7) * 0.006),
  );
}

const roce = new Roce();
export const roceQuieto = (si: boolean): void => void (roce.quieto = si);
/** Las hojas chocan con quien visita (sus pies, en x y z), con la gente que se ve y con lo que se empuje, y vuelven solas a su sitio. */
export function rozar(x: number, z: number, dt: number, si = true, mas: readonly Choque[] = []): void {
  const L: Choque[] = [{ x, z, r: 0.3, alto: 1.86, mece: true }];
  gente.uGenteP.value.forEach((p, i) => {
    /* siempre en el mismo puesto de la lista: así cada una conserva su velocidad */
    const ve = gente.uGenteF.value[i]! > 0.5;
    L.push({ x: ve ? (p.x + p.z) / 2 : 1e4, z: ve ? (p.y + p.w) / 2 : 1e4, r: 0.23, alto: 1.75, mece: true });
  });
  roce.paso(dt, [...L, ...mas], si);
}
const SIN_MURO = new Vector2(1e3, 1e3);
/** Las hojas que llegan al vidrio se aprietan contra él, sin cruzarlo ni quedar pegadas unas a otras. */
const APRETAR = /* glsl */ `
        #ifdef USE_BATCHING
          mat3 giroB = mat3( batchingMatrix ); vec3 sitioB = giroB * transformed + lugar;
          vec2 sobra = max( vec2( sitioB.x, abs( sitioB.z ) ) - uMuro + .15, 0. );
          if ( sobra.x + sobra.y > 0. ) { sobra -= .15 * ( 1. - exp( sobra / - .15 ) ); sitioB -= vec3( sobra.x, 0., sign( sitioB.z ) * sobra.y ); transformed = ( sitioB - lugar ) * giroB / dot( giroB[ 0 ], giroB[ 0 ] ); }
        #endif
        `;
/** Plantas, macetas y objetos sueltos: un solo material para todo. Hojas que dejan pasar la luz y se mecen. */
export function materialPlanta(op: {
  map: Texture;
  nra: Texture;
  opaco?: boolean;
  /** momento desde el que nace el fruto, en las matas que crecen */ crece?: { value: number };
  /** deja ver a través, de 0 (nada) a 1 (entero) */ velo?: { value: number };
  /** cómo está la planta, en los modelos de cerca */ salud?: Salud;
  /** hasta dónde llegan las hojas de un lote: x y |z| de la cara de adentro de los muros */ muro?: Vector2;
}): MeshStandardMaterial {
  const m = new MeshStandardMaterial({
    map: op.map,
    normalMap: op.nra,
    vertexColors: true,
    metalness: 0,
    roughness: 1,
    side: op.opaco ? 0 : 2,
    transparent: !!op.velo,
  });
  m.onBeforeCompile = (s: Sombreador) => {
    s.uniforms.uT = reloj.uT;
    s.uniforms.uViento = reloj.uViento;
    let v = s.vertexShader,
      f = s.fragmentShader;
    v = pon(
      v,
      "#include <common>",
      "#include <common>\nattribute vec4 flex; uniform float uT; uniform float uViento;" +
        (op.crece ? `\nvarying float vSed; ${CRECER}` : "") +
        (op.salud ? `\n${SALUD_VERTICE}` : "") +
        `\nuniform vec2 uMuro; ${ROCE_COMUN}`,
    );
    s.uniforms.uMuro = { value: op.muro ?? SIN_MURO };
    Object.assign(s.uniforms, roce.uniformes);
    if (op.crece) s.uniforms.uCorte = op.crece;
    if (op.salud) {
      ponUniformes(s.uniforms, op.salud);
      v = pon(v, "#include <beginnormal_vertex>", `#include <beginnormal_vertex>\n${SALUD_NORMAL}`);
    }
    v = pon(
      v,
      "#include <begin_vertex>",
      /* glsl */ `#include <begin_vertex>
      ${op.crece ? "transformed = brotar( transformed ); vSed = mata.y;" : ""}${op.salud ? "transformed = sitioM;" : ""}
      if ( flex.x > 0. ) { float w = flex.x * uViento, fz = flex.y * 6.2832;
        #ifdef USE_BATCHING
          vec3 lugar = batchingMatrix[ 3 ].xyz;
        #elif defined( USE_INSTANCING )
          vec3 lugar = instanceMatrix[ 3 ].xyz;
        #else
          vec3 lugar = modelMatrix[ 3 ].xyz;
        #endif
        float a = uT * 1.2 + lugar.x * .9 + lugar.z * 1.1; transformed.x += w * ( sin( a ) * .011 + sin( uT * 2.6 + fz ) * .006 ); transformed.z += w * ( cos( a * .83 ) * .009 + sin( uT * 2.2 + fz * 1.7 ) * .006 ); transformed.y += w * sin( uT * 2.9 + fz ) * .004;${APRETAR} }
      ${op.salud || op.velo || op.opaco ? "" : apartar(op.crece ? "smoothstep( .04, .5, transformed.y )" : "smoothstep( .01, .11, flex.x )")}`,
    );
    f = pon(
      f,
      "#include <map_fragment>",
      `#include <map_fragment>\nfloat pasa = ${op.opaco ? "0." : "diffuseColor.a"}; diffuseColor.a = 1.;`,
    );
    f = pon(
      f,
      "#include <color_fragment>",
      `#include <color_fragment>\nfloat aoV = vColor.a; diffuseColor.a = 1.; ${op.crece ? "diffuseColor.rgb = mix( diffuseColor.rgb, vec3( dot( diffuseColor.rgb, vec3( .5, .6, .1 ) ) ) * vec3( 1.15, .98, .42 ), clamp( vSed * .7, 0., .8 ) );" : ""}${op.salud ? "enferma( diffuseColor.rgb ); pasa *= opacaM;" : ""}`,
    );
    if (op.crece) f = pon(f, "#include <common>", "#include <common>\nvarying float vSed;");
    f = pon(
      f,
      "#include <roughnessmap_fragment>",
      NRA_RUGOSIDAD +
        (op.salud ? "\nroughnessFactor = mix( min( 1., roughnessFactor + rugosaM ), .07, charcoM );" : ""),
    );
    f = pon(
      f,
      "#include <normal_fragment_maps>",
      (op.salud ? "vec3 lisaM = normal;\n" : "") +
        NRA_NORMAL +
        (op.salud ? "\nnormal = normalize( mix( normal, lisaM, charcoM * .88 ) );" : ""),
    );
    f = pon(f, "#include <aomap_fragment>", oclusion(" * aoV").replace("OCLUSION_LUZ", ""));
    if (op.salud) f = pon(f, "#include <common>", `#include <common>\n${SALUD_FRAGMENTO}`);
    if (op.velo) {
      s.uniforms.uVelo = op.velo;
      f = pon(
        pon(f, "#include <common>", "#include <common>\nuniform float uVelo;"),
        "#include <opaque_fragment>",
        "diffuseColor.a = uVelo;\n#include <opaque_fragment>",
      );
    }
    s.vertexShader = v;
    s.uniforms.uFx = efectos;
    f = pon(pon(f, "#include <common>", "#include <common>\nuniform float uFx;"), "#include <opaque_fragment>", "outgoingLight += uFx * pow( 1. - saturate( dot( normal, normalize( vViewPosition ) ) ), 3. ) * ( diffuseColor.rgb + vec3( .06, .09, .03 ) ) * .55;\n#include <opaque_fragment>");
    s.fragmentShader = f;
    // contraluz: el sol que da por detrás atraviesa la hoja. Lo verde sale más amarillo; un pétalo blanco sigue blanco
    conSol(
      s,
      "{ vec3 cM = material.diffuseContribution; float verdeM = saturate( ( cM.g - max( cM.r, cM.b ) ) / max( cM.g, .001 ) * 3. ); reflectedLight.directDiffuse += directLight.color * pasa * ( .30 + .70 * aoV ) * saturate( - dot( geometryNormal, directLight.direction ) ) * BRDF_Lambert( cM * mix( vec3( 1.30, 1.22, 1.08 ), vec3( 1.75, 1.55, .55 ), verdeM ) ); }",
    );
  };
  m.customProgramCacheKey = () =>
    op.salud ? "salud" : op.crece ? "mata" : op.velo ? "objeto-velo" : op.opaco ? "objeto" : "planta";
  return m;
}

/**
 * Piezas de computadora y sus cajas, sin nada que se meza. El alfa del color dice qué es metal en las piezas y cuán mate es el cartón en las cajas (sin `nra`).
 * El color de cada copia del lote no la tiñe: es la luz que llega a su sitio.
 */
/** Una luz cercana sin sombra, que solo cuenta para las piezas que la llevan. */
export interface Foco {
  p: Vector3;
  c: Color;
}
const FOCO = /* glsl */ `{ vec3 a = ( viewMatrix * vec4( uFocoP, 1. ) ).xyz - geometryPosition; float r2 = dot( a, a ); IncidentLight foco; foco.color = uFocoC / ( r2 + .014 ); foco.direction = a * inversesqrt( r2 + 1e-6 ); foco.visible = true; RE_Direct( foco, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight ); }`;
export function materialPieza(op: {
  map: Texture;
  nra?: Texture;
  /** luces de ventiladores y memoria: 0 apagadas */ luces?: { value: number };
  velo?: { value: number };
  foco?: Foco;
}): MeshStandardMaterial {
  const m = new MeshStandardMaterial({
    map: op.map,
    normalMap: op.nra ?? null,
    vertexColors: true,
    metalness: 1,
    roughness: 1,
    transparent: !!op.velo,
  });
  m.onBeforeCompile = (s: Sombreador) => {
    let v = s.vertexShader,
      f = s.fragmentShader;
    s.uniforms.uLuces = op.luces ?? { value: 0 };
    v = pon(v, "#include <common>", "#include <common>\nattribute vec4 flex; varying float vLuz; varying vec3 vSitio;");
    v = pon(
      v,
      "#include <color_vertex>",
      "vColor = color; vLuz = flex.z; vSitio = vec3( 1. );\n#ifdef USE_BATCHING_COLOR\n vSitio = getBatchingColor( getIndirectIndex( gl_DrawID ) ).rgb;\n#endif",
    );
    f = pon(
      f,
      "#include <common>",
      `#include <common>\nvarying float vLuz; varying vec3 vSitio; uniform float uLuces;${op.velo ? " uniform float uVelo;" : ""}`,
    );
    f = pon(f, "#include <map_fragment>", "#include <map_fragment>\nfloat alfa = diffuseColor.a;");
    f = pon(f, "#include <color_fragment>", "#include <color_fragment>\nfloat aoV = vColor.a; diffuseColor.a = 1.;");
    f = pon(
      f,
      "#include <roughnessmap_fragment>",
      op.nra ? NRA_RUGOSIDAD : "vec4 nra = vec4( .5, .5, 1., 1. ); float roughnessFactor = clamp( alfa, .08, 1. );",
    );
    f = pon(f, "#include <metalnessmap_fragment>", `float metalnessFactor = ${op.nra ? "alfa" : "0."};`);
    f = pon(f, "#include <normal_fragment_maps>", op.nra ? NRA_NORMAL : "");
    f = pon(
      f,
      "#include <emissivemap_fragment>",
      "totalEmissiveRadiance += diffuseColor.rgb * vec3( 3.6, 2.9, 1.7 ) * vLuz * uLuces;",
    );
    f = pon(
      f,
      "#include <aomap_fragment>",
      `${oclusion(" * aoV").replace("OCLUSION_LUZ", "")} reflectedLight.indirectDiffuse *= vSitio; reflectedLight.indirectSpecular *= mix( vec3( 1. ), vSitio, .7 );`,
    );
    if (op.velo) {
      s.uniforms.uVelo = op.velo;
      f = pon(f, "#include <opaque_fragment>", "diffuseColor.a = uVelo;\n#include <opaque_fragment>");
    }
    if (op.foco) {
      s.uniforms.uFocoP = { value: op.foco.p };
      s.uniforms.uFocoC = { value: op.foco.c };
      f = pon(f, "#include <common>", "#include <common>\nuniform vec3 uFocoP, uFocoC;");
    }
    s.vertexShader = v;
    s.fragmentShader = f;
    conSol(s, op.foco ? FOCO : "");
  };
  m.customProgramCacheKey = () => `pieza${op.nra ? "" : "-caja"}${op.velo ? "-velo" : ""}${op.foco ? "-foco" : ""}`;
  return m;
}

/**
 * La gente. El color de cada vértice no tiñe: dice qué es (rojo piel, verde tela, azul pelo) y su alfa es la oclusión; `flex` lleva la dirección de la hebra.
 * El pelo y las pestañas se recortan con el alfa de la textura, y con las muestras del suavizado los bordes salen limpios. `velo` la desvanece con un punteado fino.
 */
export function materialGente(op: {
  map: Texture;
  nra: Texture;
  velo: { value: number };
  /** 1 mientras se conversa con ella: la cara recibe más luz de frente */ foco: { value: number };
}): MeshStandardMaterial {
  const m = new MeshStandardMaterial({
    map: op.map,
    normalMap: op.nra,
    vertexColors: true,
    metalness: 0,
    roughness: 1,
    side: 2,
    alphaTest: 0.42,
    alphaToCoverage: true,
  });
  m.onBeforeCompile = (s: Sombreador) => {
    s.uniforms.uVelo = op.velo;
    s.uniforms.uFoco = op.foco;
    s.vertexShader = pon(
      pon(s.vertexShader, "#include <common>", "#include <common>\nattribute vec4 flex; varying vec3 vHebra;"),
      "#include <skinnormal_vertex>",
      `#include <skinnormal_vertex>
      { vec3 h = flex.xyz * 2. - 1.;
        #ifdef USE_SKINNING
          h = ( skinMatrix * vec4( h, 0. ) ).xyz;
        #endif
        vHebra = normalMatrix * h; }`,
    );
    let f = pon(
      s.fragmentShader,
      "#include <common>",
      "#include <common>\nvarying vec3 vHebra; uniform float uVelo, uFoco;",
    );
    // de lejos el alfa promediado adelgaza el pelo: se compensa según el nivel de la textura
    f = pon(
      f,
      "#include <color_fragment>",
      `float aoV = vColor.a; vec3 tipo = vColor.rgb; { vec2 t = vMapUv * vec2( textureSize( map, 0 ) ); float mip = max( 0., .25 * log2( max( dot( dFdx( t ), dFdx( t ) ), dot( dFdy( t ), dFdy( t ) ) ) ) ); diffuseColor.a = tipo.b > .5 ? diffuseColor.a * ( 1. + mip * .5 ) : 1.; }
      if ( uVelo < .995 && fract( 52.9829189 * fract( dot( gl_FragCoord.xy, vec2( .06711056, .00583715 ) ) ) ) > uVelo ) discard;`,
    );
    f = pon(f, "#include <roughnessmap_fragment>", NRA_RUGOSIDAD);
    f = pon(
      f,
      "#include <normal_fragment_begin>",
      "#include <normal_fragment_begin>\nif ( tipo.b > .5 ) { normal *= faceDirection; tbn[ 2 ] = normal; }",
    );
    f = pon(f, "#include <normal_fragment_maps>", NRA_NORMAL);
    // el pelo brilla en una banda a lo ancho de la hebra: una luz desde arriba, del color de la sala, con un reflejo claro y otro teñido
    f = pon(
      f,
      "#include <aomap_fragment>",
      `${oclusion(" * aoV").replace("OCLUSION_LUZ", "")}
      vec3 arriba = ( viewMatrix * vec4( .12, .98, .1, 0. ) ).xyz; reflectedLight.indirectDiffuse += BRDF_Lambert( material.diffuseContribution ) * getIBLIrradiance( arriba ) * ( .12 + .26 * tipo.r + uFoco * ( .30 + .30 * tipo.r ) ) * nra.a * aoV * ( .3 + .7 * saturate( dot( geometryNormal, geometryViewDir ) ) ); // la sala también devuelve luz desde donde se mira: que las caras se lean a contraluz
      if ( tipo.b > .02 ) { vec3 H = normalize( vHebra ), m = normalize( arriba + geometryViewDir ); float t1 = dot( normalize( H + geometryNormal * ( .10 + ( nra.x - .5 ) * .5 ) ), m ), t2 = dot( normalize( H - geometryNormal * ( .12 - ( nra.y - .5 ) * .5 ) ), m ), da = smoothstep( - .25, .55, dot( geometryNormal, arriba ) ) * nra.a * aoV; vec3 luz = getIBLIrradiance( arriba );
        reflectedLight.indirectSpecular = mix( reflectedLight.indirectSpecular, reflectedLight.indirectSpecular * .35 + luz * da * ( .020 * pow( max( 0., 1. - t1 * t1 ), 60. ) + .26 * diffuseColor.rgb * pow( max( 0., 1. - t2 * t2 ), 14. ) ), tipo.b ); }`,
    );
    s.uniforms.uFx = efectos;
    f = pon(pon(f, "#include <common>", "#include <common>\nuniform float uFx;"), "#include <opaque_fragment>", "outgoingLight += uFx * pow( 1. - saturate( dot( normal, normalize( vViewPosition ) ) ), 3. ) * ( diffuseColor.rgb + vec3( .05 ) ) * .5;\n#include <opaque_fragment>");
    s.fragmentShader = f;
    // bajo la piel la luz se reparte: el paso a la sombra es más suave y rojizo
    conSol(
      s,
      "{ float nl = dot( geometryNormal, directLight.direction ); reflectedLight.directDiffuse += directLight.color * tipo.r * ( saturate( ( nl + .32 ) / 1.32 ) - saturate( nl ) ) * vec3( .95, .34, .20 ) * BRDF_Lambert( material.diffuseContribution ); }",
    );
  };
  m.customProgramCacheKey = () => "gente";
  return m;
}

/** Vitrina a la calle: un solo dibujo opaco. Detrás del vidrio, la fachada de enfrente (plano x = `frente`) y la vereda; hacia arriba, cielo. */
export function materialCalle(op: {
  calle: Texture;
  vereda: Texture;
  suciedad: Texture;
  sol: Vector3;
  brillo: number;
  uv: [number, number, number, number];
  frente: number;
  /** ancho y alto de la fachada, y altura de la vereda */ medidas: [number, number, number];
  /** ancho y fondo de la vereda */ piso: [number, number];
}): ShaderMaterial {
  return new ShaderMaterial({
    uniforms: {
      calle: { value: op.calle },
      vereda: { value: op.vereda },
      suc: { value: op.suciedad },
      sol: { value: op.sol.clone().normalize().negate() },
      k: { value: op.brillo },
      uvT: { value: op.uv },
      F: { value: new Vector4(op.frente, ...op.medidas) },
      P: { value: op.piso },
    },
    vertexShader: /* glsl */ `varying vec3 vP, vN; varying vec2 vU; uniform vec4 uvT; void main() { vU = uv * uvT.zw + uvT.xy; vec4 p = modelMatrix * vec4( position, 1. ); vP = p.xyz; vN = normal; gl_Position = projectionMatrix * viewMatrix * p; }`,
    fragmentShader: /* glsl */ `varying vec3 vP, vN; varying vec2 vU; uniform sampler2D calle, vereda, suc; uniform vec3 sol; uniform float k; uniform vec4 F; uniform vec2 P;
      void main() {
        vec3 o = cameraPosition, d = normalize( vP - o ); vec3 a = o + d * ( ( F.x - o.x ) / min( d.x, - .02 ) ), b = o + d * ( ( F.w - o.y ) / min( d.y, - .004 ) );
        vec2 uA = vec2( .5 - a.z / F.y, 1. - ( a.y - F.w ) / F.z ), uB = vec2( b.z / P.x, .06 + .94 * ( b.x - F.x ) / P.y ); vec3 fa = texture2D( calle, clamp( uA, .002, .998 ) ).rgb, ve = texture2D( vereda, clamp( uB, vec2( - 99., .06 ), vec2( 99., .995 ) ) ).rgb;
        float s = b.x - F.x, piso = d.y < - .004 ? clamp( s / max( fwidth( s ), 1e-4 ) + .5, 0., 1. ) : 0.; vec3 col = mix( fa, ve, piso ), cielo = mix( vec3( .74, .85, .96 ), vec3( .36, .58, .90 ), smoothstep( .1, .95, d.y ) ); col = mix( col, cielo, max( smoothstep( .10, - .04, uA.y ) * step( 0., d.y ), smoothstep( - .10, .06, d.x ) ) );
        float g = max( 0., dot( d, sol ) ), roce = pow( 1. - abs( dot( d, normalize( vN ) ) ), 4. ); col = col * k + vec3( 1., .93, .80 ) * ( pow( g, 24. ) * .5 + pow( g, 260. ) * 2.2 ); vec3 m = texture2D( suc, vU ).rgb; col *= mix( vec3( 1. ), m * 1.12, .28 ); col = mix( col, vec3( .62, .61, .58 ), .04 + .42 * roce ); gl_FragColor = vec4( col, 1. );
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
}

/** Vidrio que deja ver lo de afuera: apenas una pátina, más reflejo de canto y el destello del sol. */
export function materialCristal(op: { suciedad: Texture; sol: Vector3; uv: [number, number, number, number] }): ShaderMaterial {
  return new ShaderMaterial({
    uniforms: { suc: { value: op.suciedad }, sol: { value: op.sol.clone().normalize().negate() }, uvT: { value: op.uv } },
    transparent: true,
    premultipliedAlpha: true,
    depthWrite: false,
    vertexShader: /* glsl */ `varying vec3 vP, vN; varying vec2 vU; uniform vec4 uvT; void main() { vU = uv * uvT.zw + uvT.xy; vN = normal; vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1. ); }`,
    fragmentShader: /* glsl */ `varying vec3 vP, vN; varying vec2 vU; uniform sampler2D suc; uniform vec3 sol;
      void main() {
        vec3 d = normalize( vP - cameraPosition ), s = texture2D( suc, vU ).rgb; float canto = pow( 1. - abs( dot( normalize( vN ), d ) ), 4. ), g = max( 0., dot( d, sol ) );
        float polvo = clamp( 1. - dot( s, vec3( .333 ) ) * 1.15, 0., 1. ), a = clamp( .03 + polvo * .16 + canto * .34, 0., .5 );
        vec3 c = mix( vec3( .74, .84, .88 ), vec3( .50, .54, .46 ), polvo ) * a + vec3( 1., .92, .76 ) * ( pow( g, 24. ) * .22 + pow( g, 260. ) * .5 );
        /* ya en colores de pantalla: convertir algo multiplicado por su alfa lo volvería lechoso */ gl_FragColor = vec4( c, a );
      }`,
  });
}
export function soltar(m: Material | Material[]): void {
  for (const x of Array.isArray(m) ? m : [m]) x.dispose();
}
