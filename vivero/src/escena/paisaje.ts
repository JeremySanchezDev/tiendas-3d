import {
  Box3,
  BufferAttribute,
  BufferGeometry,
  Color,
  DoubleSide,
  Float32BufferAttribute,
  Group,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  LinearFilter,
  LinearMipmapLinearFilter,
  Mesh,
  OrthographicCamera,
  type PerspectiveCamera,
  Scene,
  ShaderMaterial,
  Sphere,
  type Texture,
  Vector3,
  type WebGLRenderer,
  WebGLRenderTarget,
} from "three";
import { azar as casilla, uniformesNubes } from "@motor/nubes";
import type { Malla } from "@motor/paquete";
import { mapaSombra } from "@motor/sol";
import { plano } from "../datos/plano";
import { Llamas } from "./llamas";
import type { Punto } from "./obra";
import { ZONA_SOMBRA, pueblo } from "./pueblo";
import { ZONAS } from "../datos/plano";
import { recorte } from "./patio";
import { CASA, CURVAS, JARDINERAS, LUZ, ORILLAS, aCasa, aLaCalle, afuera, altura, camino, rio, ruido, sombra } from "./valle";

/**
 * El valle que rodea al vivero: terreno con relieve de verdad, y encima árboles, chacras, casas y animales.
 * Todo se genera al abrir, sin descargar nada: los árboles son fotos de los modelos de las zonas (impostores) que miran a la cámara.
 */

/** Con su caja y su esfera ya sabidas, three descarta solo lo que cae fuera de la vista. */
function acotar(g: BufferGeometry, caja: Box3): void {
  g.boundingBox = caja;
  g.boundingSphere = caja.getBoundingSphere(new Sphere());
}

// ───────── el terreno
/** en cuántos gajos se parte: de espaldas a uno, sus triángulos no cuestan */ const GAJOS = 10;
/** Abre el suelo del valle donde la chacra de la costa se hunde más que él. El corte queda tapado por su propia tierra. */
function abrirHoya(pos: Float32Array, sol: Float32Array, gajos: number[][]): [Float32Array, Float32Array] {
  const zona = ZONAS.find((z) => z.id === "costa")!,
    lados = [
      [0, zona.x - 2.8, -1],
      [0, zona.x + 2.8, 1],
      [2, zona.z - 4.3, -1],
      [2, zona.z + 4.3, 1],
    ] as const,
    P = Array.from(pos),
    S = Array.from(sol),
    punto = (v: readonly number[]): number => {
      P.push(v[0]!, v[1]!, v[2]!);
      S.push(v[3]!, v[4]!);
      return P.length / 3 - 1;
    };
  for (const I of gajos) {
    const queda: number[] = [];
    for (let i = 0; i < I.length; i += 3) {
      const t = [I[i]!, I[i + 1]!, I[i + 2]!],
        V = t.map((n) => [pos[n * 3]!, pos[n * 3 + 1]!, pos[n * 3 + 2]!, sol[n * 2]!, sol[n * 2 + 1]!]);
      if (lados.some(([eje, v, s]) => V.every((p) => (p[eje]! - v) * s >= 0))) {
        queda.push(...t);
        continue;
      }
      /* de cada lado se guarda lo de fuera; lo que sobra al final es el agujero */
      let dentro = V;
      for (const [eje, v, s] of lados) {
        const fuera = recorte(dentro, eje, v, -s);
        dentro = recorte(dentro, eje, v, s);
        if (fuera.length < 3) continue;
        const n = fuera.map(punto);
        for (let k = 1; k + 1 < n.length; k++) queda.push(n[0]!, n[k]!, n[k + 1]!);
      }
    }
    I.splice(0, I.length);
    for (const n of queda) I.push(n);
  }
  return [new Float32Array(P), new Float32Array(S)];
}
function terreno(tex: Record<string, Texture>, hacia: Vector3, ligera: boolean): Mesh[] {
  const A = ligera ? 280 : 480,
    R = ligera ? 104 : 176,
    /* pocos anillos en lo llano, muchos donde están los cerros */ N = Math.round(R * 0.2),
    alto = new Float32Array((R + 1) * A),
    gajos = Array.from({ length: GAJOS }, (): number[] => []);
  let pos = new Float32Array((R + 1) * A * 3),
    sol = new Float32Array((R + 1) * A * 2);
  for (let j = 0, n = 0; j <= R; j++) {
    const r = j < N ? 7 * Math.pow(60 / 7, j / N) : 60 * Math.pow(560 / 60, (j - N) / (R - N));
    for (let i = 0; i < A; i++, n++) {
      const a = ((i + (j % 2) * 0.5) / A) * Math.PI * 2,
        x = 6 + Math.cos(a) * r,
        z = Math.sin(a) * r,
        y = altura(x, z);
      pos.set([x, y, z], n * 3);
      /* sombra de unos cerros sobre otros, una sola vez */
      let libre = 1;
      if (r > 70)
        for (let k = 1; k <= 7; k++) {
          const t = 5 * k * (1 + k * 0.3),
            falta = altura(x + hacia.x * t, z + hacia.z * t, 2) - (y + hacia.y * t);
          libre = Math.min(libre, 1 - (falta + 1.5) / (2 + t * 0.09));
        }
      sol[n * 2] = Math.max(0, libre);
      alto[n] = y;
      if (j < R) {
        const i2 = (i + 1) % A,
          p = j * A,
          q = p + A,
          indice = gajos[Math.floor((i * GAJOS) / A)]!;
        if (j % 2) indice.push(p + i, q + i2, q + i, p + i, p + i2, q + i2);
        else indice.push(p + i, p + i2, q + i, p + i2, q + i2, q + i);
      }
    }
  }
  /* cuánto se hunde cada punto respecto de su alrededor: quebradas oscuras y húmedas, lomos claros */
  for (let j = 3; j <= R; j++)
    for (let i = 0; i < A; i++) {
      const n = j * A + i,
        en = (dj: number, di: number): number => alto[Math.min(R, j + dj) * A + ((i + di + A) % A)]!,
        paso = (Math.hypot(pos[n * 3]! - 6, pos[n * 3 + 2]!) * 6.2832 * 3) / A,
        cerca = (en(1, 0) + en(-1, 0) + en(0, 1) + en(0, -1)) / 4 - alto[n]!,
        ancho = (en(3, 0) + en(-3, 0) + en(0, 3) + en(0, -3)) / 4 - alto[n]!;
      sol[n * 2 + 1] = Math.max(-1, Math.min(1, (ancho * 2.6 + cerca * 5) / paso));
    }
  [pos, sol] = abrirHoya(pos, sol, gajos) as [typeof pos, typeof sol];
  const geo = new BufferGeometry();
  geo.setAttribute("position", new BufferAttribute(pos, 3));
  geo.setAttribute("sol", new BufferAttribute(sol, 2));
  geo.setIndex(gajos.flat());
  geo.computeVertexNormals();
  const m = new Mesh(
    geo,
    new ShaderMaterial({
      uniforms: {
        ...uniformesNubes(),
        ...sombra,
        haciaSol: { value: hacia },
        tierra: { value: tex.suelo_huerto_albedo },
        roca: { value: tex.roca_albedo },
      },
      side: DoubleSide,
      vertexShader: /* glsl */ `attribute vec2 sol; varying vec3 vP, vN; varying vec2 vSol;
        void main() { vP = position; vN = normal; vSol = sol; gl_Position = projectionMatrix * viewMatrix * vec4( position, 1. ); }`,
      fragmentShader: /* glsl */ `varying vec3 vP, vN; varying vec2 vSol; uniform sampler2D tierra, roca;
        ${LUZ} ${CURVAS}
        void main() {
          vec2 p = vP.xz; vec3 n = normalize( vN ); if ( n.y < 0. ) n = - n;
          float l = distance( cameraPosition, vP ), medio = 1. - smoothstep( 60., 260., l ), cuesta = 1. - n.y, alto = vP.y, hueco = vSol.y;
          vec4 a = texture2D( uFormas, p * .012 ), b = texture2D( uFormas, p * .071 ), c = texture2D( uFormas, p.yx * .43 );
          /* relieve chico, del mismo ruido */
          vec2 e = vec2( texture2D( uFormas, p * .071 + vec2( .012, 0. ) ).g - b.g, texture2D( uFormas, p * .071 + vec2( 0., .012 ) ).g - b.g );
          float monte = smoothstep( 1.5, 9., alto );
          n = normalize( n - vec3( e.x, 0., e.y ) * mix( .5, 1.9, monte ) );
          /* pasto: verde en el valle, dorado de ichu en lo alto */
          vec3 pasto = mix( vec3( .060, .125, .022 ), vec3( .175, .235, .055 ), clamp( b.r * .75 + c.g * .5 - .12, 0., 1. ) );
          pasto = mix( pasto, vec3( .215, .245, .070 ), clamp( smoothstep( .42, .78, a.r ) * .4 + smoothstep( 50., 130., alto ) * .6, 0., .8 ) );
          vec3 col = pasto; float ao = .72 + .28 * c.g;
          /* a los pies: briznas, tréboles, hojas secas y florcitas */
          float pie = 1. - smoothstep( 7., 30., l );
          if ( pie > 0. ) {
            float h1 = texture2D( uFormas, p * vec2( 2.3, 3.1 ) ).g, h2 = texture2D( uFormas, p.yx * vec2( 5.9, 4.7 ) + .37 ).r, h3 = texture2D( uFormas, p * 1.31 + .6 ).g;
            col *= mix( 1., ( .42 + .95 * h1 ) * ( .62 + .76 * h2 ), pie );
            col = mix( col, vec3( .20, .16, .075 ) * ( .6 + h2 ), pie * smoothstep( .60, .78, h3 * .6 + b.g * .5 ) * .6 );
            float flor = smoothstep( .90, .95, h1 ) * step( .56, a.g ) * pie;
            col = mix( col, fract( h3 * 9. ) > .5 ? vec3( .85, .80, .62 ) : vec3( .80, .56, .08 ), flor );
            n = normalize( n + vec3( h1 - .5, 0., h2 - .5 ) * .5 * pie );
          }
          if ( alto < 9. ) {
            /* en el pueblo: pasto pisado y tierra */
            vec2 pv = max( vec2( -84., -14. ) - p, p - vec2( -12., 14. ) ); float villa = 1. - smoothstep( 0., 5., max( pv.x, pv.y ) + ( b.g - .5 ) * 4. );
            col = mix( col, texture2D( tierra, p * .33 ).rgb * vec3( 1.5, 1.28, 1. ), villa * smoothstep( .42, .64, b.r * .6 + c.g * .4 ) * .8 );
            /* praderas: manchas de trébol, de pasto alto y de flores que se ven de lejos */
            float prado = ( 1. - villa ) * ( 1. - monte );
            col = mix( col, vec3( .045, .115, .020 ) * ( .7 + .7 * c.g ), prado * smoothstep( .50, .66, a.g * .6 + b.r * .4 ) * .7 );
            col = mix( col, vec3( .27, .26, .075 ) * ( .7 + .6 * c.g ), prado * smoothstep( .52, .70, a.r * .6 + b.g * .4 ) * .5 );
            col = mix( col, b.b > .5 ? vec3( .30, .20, .42 ) : vec3( .52, .42, .07 ), prado * smoothstep( .62, .74, a.b * .45 + c.g * .55 ) * .5 * medio );
            float dc = abs( p.y - camino( p.x ) ), dr = abs( p.y - rio( p.x ) );
            /* camino de tierra con sus dos huellas */
            col = mix( col, vec3( .36, .275, .18 ) * ( .8 + .4 * c.g ) * ( 1. - .25 * smoothstep( .35, .1, abs( dc - .8 ) ) ), smoothstep( 2.3, 1.6, dc + ( b.g - .5 ) * 1.2 ) );
            /* río: orilla de piedras y agua que corre */
            col = mix( col, mix( vec3( .20, .19, .17 ), vec3( .48, .46, .42 ), c.g ), smoothstep( 6.4, 4.6, dr + ( b.g - .5 ) * 3. ) );
            float agua = smoothstep( 3.7, 3.2, dr + ( b.g - .5 ) * 1.6 );
            if ( agua > 0. ) {
              vec3 v = normalize( cameraPosition - vP ); float o = texture2D( uFormas, vec2( p.x * .16 - uT * .09, p.y * .42 ) ).g + texture2D( uFormas, vec2( p.x * .31 - uT * .13, p.y * .7 ) ).b;
              vec3 na = normalize( vec3( ( o - 1. ) * .22, 1., ( o - 1. ) * .3 ) ); float fr = .05 + .95 * pow( 1. - max( 0., dot( na, v ) ), 4. );
              vec3 w = mix( vec3( .05, .12, .11 ), vec3( .55, .70, .85 ), fr * .85 ) + vec3( 1., .95, .85 ) * pow( max( 0., dot( reflect( - v, na ), haciaSol ) ), 90. ) + smoothstep( 1.22, 1.45, o ) * .35;
              col = mix( col, w * .62, agua );
            }
          }
          if ( monte > 0. ) {
            /* andenes: muros de piedra que siguen la curva del cerro */
            float ande = smoothstep( .50, .58, texture2D( uFormas, p * .0061 + .31 ).r ) * smoothstep( 4., 8., alto ) * ( 1. - smoothstep( 30., 38., alto ) ) * smoothstep( .012, .05, cuesta );
            if ( ande > 0. ) {
              float g = ( alto + ( b.r - .5 ) * .5 ) / 2.8, t = fract( g ), ancho = clamp( fwidth( g ) * 1.4, .02, .5 ), muro = smoothstep( .66 - ancho, .66 + ancho, t ) * ( 1. - smoothstep( 1. - ancho, 1., t ) );
              vec3 terraza = mix( vec3( .10, .185, .035 ), vec3( .17, .215, .055 ), fract( floor( g ) * .37 + a.b ) ) * ( .7 + .6 * c.g );
              col = mix( col, mix( terraza, vec3( .27, .24, .20 ) * ( .6 + .7 * c.g ), muro ), ande * .75 );
              n = normalize( mix( n, muro > .5 ? normalize( vec3( n.x, .12, n.z ) ) : vec3( 0., 1., 0. ), ande * .6 * medio ) );
            }
            /* monte bajo, en manchas */
            /* el agua baja por las quebradas: ahí crece el monte; los lomos quedan pelados y secos */
            col *= 1. - .30 * clamp( hueco, -.6, 1. ); ao *= 1. - .45 * clamp( hueco, 0., 1. );
            col = mix( col, vec3( .24, .26, .080 ) * ( .75 + .5 * c.g ), clamp( - hueco, 0., 1. ) * .45 * monte );
            float mancha = smoothstep( .44, .60, a.g * .55 + b.r * .5 + hueco * .30 ) * ( 1. - ande ) * ( 1. - smoothstep( 60., 104., alto ) );
            col = mix( col, vec3( .030, .070, .018 ) * ( .7 + 1.3 * c.g ), mancha * .8 * monte );
            /* roca donde la cuesta no deja que crezca nada */
            float r = smoothstep( .40, .60, cuesta + ( b.g - .5 ) * .30 + ( a.r - .5 ) * .30 + ( c.g - .5 ) * .10 + smoothstep( 80., 170., alto ) * .16 - hueco * .10 );
            if ( r > .004 ) {
            vec3 e3 = pow( abs( n ), vec3( 3. ) ); e3 /= e3.x + e3.y + e3.z;
            vec3 pena = texture2D( roca, vP.zy * .032 ).rgb * e3.x + texture2D( roca, vP.xz * .032 ).rgb * e3.y + texture2D( roca, vP.xy * .032 ).rgb * e3.z;
            /* capas de la piedra, inclinadas como en la cordillera */
            float capa = texture2D( uFormas, vec2( ( p.x - p.y ) * .0016, ( alto + p.x * .16 ) * .021 ) ).g;
            pena *= mix( vec3( .72, .68, .62 ), vec3( .92, .80, .64 ), capa ) * ( .78 + .36 * capa ) * ( .62 + .7 * b.g );
            col = mix( col, pena, r );
            }
            /* nevados al fondo */
            float nieve = smoothstep( 128., 146., alto + ( b.r - .5 ) * 24. + ( a.g - .5 ) * 30. - cuesta * 46. + hueco * 14. );
            col = mix( col, vec3( .80, .85, .92 ), nieve ); ao = mix( ao, 1., nieve );
          }
          col = alumbra( col, n, vSol.x * nublado( p ) * ( alto < 6. ? bajoSol( vP, vec3( 0., 1., 0. ) ) : 1. ), ao );
          gl_FragColor = vec4( aire( col, vP ), 1. );
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    }),
  );
  return gajos.map((I) => {
    const p = new BufferGeometry(),
      caja = new Box3(),
      v = new Vector3();
    for (const [n, a] of Object.entries(geo.attributes)) p.setAttribute(n, a);
    p.setIndex(I);
    for (const i of I) caja.expandByPoint(v.fromArray(pos, i * 3));
    acotar(p, caja);
    const s = new Mesh(p, m.material);
    s.name = "terreno";
    s.matrixAutoUpdate = false;
    s.renderOrder = 21;
    return s;
  });
}

// ───────── árboles
/** Celdas del atlas: malla, alto y ancho que caben en la foto, giro y copias (x, z, escala) para las matas en grupo. */
interface Foto {
  mallas: [string, number, number, number, number][];
  lado: number;
  /** viene en maceta: la foto se toma de la maceta para arriba */ maceta?: boolean;
}
const FOTOS: Foto[] = [
  { mallas: [["arbol_1_1", 0, 0, 1, 0]], lado: 6.6 },
  { mallas: [["arbol_2_1", 0, 0, 1, 0]], lado: 4.4 },
  { mallas: [["arbol_3_1", 0, 0, 1, 0]], lado: 8.2 },
  { mallas: [["arbol_3_1", 0, 0, 1, 2.1]], lado: 8.2 },
  { mallas: [["palmera_1_1", 0, 0, 1, 0]], lado: 2.5 },
  { mallas: [["platano_1_1", 0, 0, 1, 0], ["platano_2_1", 0.35, -0.3, 0.8, 2]], lado: 2.5 },
  { mallas: [["cantuta_1_1", 0, 0, 1, 0]], lado: 0, maceta: true },
  { mallas: [["hierba_1_1", -0.12, 0, 1.2, 0], ["hierba_2_1", 0.14, 0.1, 1.3, 1], ["hierba_3_1", 0, -0.1, 1.5, 2], ["hierba_1_1", 0.05, 0.05, 1.6, 4]], lado: 0.62 },
  { mallas: [["amancae_1_1", -0.1, 0, 1, 0], ["amancae_2_1", 0.12, 0.05, 0.95, 1.5], ["hierba_2_1", 0, -0.1, 1, 0]], lado: 0 },
  { mallas: [["buganvilla_1_1", 0, 0, 1, 0]], lado: 0, maceta: true },
  { mallas: [["arbol_2_1", 0, 0, 1, 2.4]], lado: 4.4 },
  { mallas: [["arbol_1_1", 0, 0, 1, 1.9]], lado: 6.6 },
];
const [EUCALIPTO, MOLLE, CEDRO, CEDRO_2, PALMERA, PLATANO, CANTUTA, HIERBA, AMANCAE, BUGANVILLA, MOLLE_2, EUCALIPTO_2] = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11] as const;

/** Fotografía cada modelo de frente: color en una imagen y relieve en otra, para alumbrarlo luego con el sol. */
function retratar(r: WebGLRenderer, mallas: Map<string, Malla>, mapa: Texture, celda: number): [Texture, Texture] {
  const toma = (modo: number): Texture => {
      const t = new WebGLRenderTarget(celda * 4, celda * 3, { generateMipmaps: true, minFilter: LinearMipmapLinearFilter, magFilter: LinearFilter });
      t.texture.anisotropy = 4;
      mat.uniforms.modo!.value = modo;
      r.setRenderTarget(t);
      r.setClearColor(0, 0);
      r.clear();
      FOTOS.forEach((f, i) => {
        const e = new Scene(),
          caja = new Box3();
        for (const [n, x, z, escala, giro] of f.mallas) {
          const g = mallas.get(n)?.geo;
          if (!g) continue;
          const m = new Mesh(g, mat);
          m.position.set(x, 0, z);
          m.scale.setScalar(escala);
          m.rotation.y = giro;
          m.frustumCulled = false;
          e.add(m);
          m.updateMatrixWorld();
          g.computeBoundingBox();
          caja.union(g.boundingBox!.clone().applyMatrix4(m.matrixWorld));
        }
        const lado = f.lado || 1.04 * Math.max(caja.max.y, 2 * Math.max(-caja.min.x, caja.max.x)) || 1,
          pie = f.maceta ? lado * 0.3 : 0,
          c = new OrthographicCamera(-lado / 2, lado / 2, lado + pie, pie, -20, 20);
        t.viewport.set((i % 4) * celda, Math.floor(i / 4) * celda, celda, celda);
        r.setRenderTarget(t);
        r.render(e, c);
      });
      return t.texture;
    },
    mat = new ShaderMaterial({
      uniforms: { mapa: { value: mapa }, modo: { value: 0 } },
      side: DoubleSide,
      vertexShader: /* glsl */ `attribute vec4 color; varying vec2 vU; varying vec3 vN; varying vec4 vC; void main() { vU = uv; vC = color; vN = normalMatrix * normal; gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1. ); }`,
      fragmentShader: /* glsl */ `varying vec2 vU; varying vec3 vN; varying vec4 vC; uniform sampler2D mapa; uniform float modo;
        void main() { vec3 n = normalize( vN ) * ( gl_FrontFacing ? 1. : -1. ); vec3 c = texture2D( mapa, vU ).rgb * vC.rgb * ( .35 + .65 * vC.a ); gl_FragColor = modo > .5 ? vec4( n * .5 + .5, 1. ) : vec4( sqrt( c ), 1. ); }`,
    }),
    fondo = r.getClearColor(new Color()),
    opaco = r.getClearAlpha(),
    antes = r.getRenderTarget(),
    auto = r.autoClear,
    sombra = r.shadowMap.needsUpdate;
  r.autoClear = false;
  r.shadowMap.needsUpdate = false;
  const fotos: [Texture, Texture] = [toma(0), toma(1)];
  r.autoClear = auto;
  r.shadowMap.needsUpdate = sombra;
  r.setRenderTarget(antes);
  r.setClearColor(fondo, opaco);
  mat.dispose();
  return fotos;
}

/** Cada árbol: x, y, z, tamaño de la foto, celda, espejo y tono. */
export type Mata = [number, number, number, number, number, number, number];

export function sembrar(ligera: boolean, macetas: readonly Punto[] = []): Mata[] {
  let n = 7;
  const azar = (): number => casilla(n++, 91, 57),
    M: Mata[] = [],
    libre = (x: number, z: number, m: number): boolean =>
      afuera(x, z) > m &&
      aLaCalle(x, z) > 1.5 &&
      Math.abs(z - rio(x)) > 4.6 &&
      Math.abs(z - camino(x)) > 2.8 &&
      aCasa(x, z) > 2.6,
    planta = (x: number, z: number, alto: number, celda: number, y = altura(x, z) - 0.05): void => {
      /* `alto` es el de la planta; la foto deja un poco de aire arriba */
      M.push([x, y, z, alto * 1.06, celda, azar() < 0.5 ? -1 : 1, azar()]);
    },
    k = ligera ? 0.5 : 1;
  /* hileras: eucaliptos en el camino, molles y cedros en el río */
  for (let x = -190; x < 200; x += 6.5) {
    const z = camino(x) + (azar() < 0.5 ? -4.6 : 4.8);
    if (azar() < 0.72 && libre(x, z, 9)) planta(x + azar() * 2, z, 9 + azar() * 7, EUCALIPTO);
  }
  for (let x = -200; x < 210; x += 3.6 / k)
    for (const l of [-1, 1]) {
      const a = x + azar() * 3,
        z = rio(a) + l * (6.5 + azar() * 6);
      if (azar() < 0.62 && libre(a, z, 9)) planta(a, z, 4 + azar() * 5, azar() < 0.5 ? MOLLE : azar() < 0.5 ? CEDRO : CEDRO_2);
    }
  /* bosquecillos y árboles sueltos del valle */
  for (let i = 0; i < 1500 * k; i++) {
    const a = azar() * 6.2832,
      r = 24 + Math.pow(azar(), 0.8) * 150,
      x = 6 + Math.cos(a) * r * 1.35,
      z = Math.sin(a) * r,
      densa = ruido(x / 24, z / 24, 71);
    if (densa < 0.6 - (azar() < 0.05 ? 0.4 : 0) || !libre(x, z, 9)) continue;
    const t = azar();
    planta(x, z, t < 0.3 ? 8 + azar() * 6 : t < 0.55 ? 4 + azar() * 3 : t < 0.86 ? 6 + azar() * 5 : 1.4 + azar(), t < 0.15 ? EUCALIPTO : t < 0.3 ? EUCALIPTO_2 : t < 0.42 ? MOLLE_2 : t < 0.55 ? MOLLE : t < 0.7 ? CEDRO : t < 0.86 ? CEDRO_2 : MOLLE);
  }
  /* laderas */
  for (let i = 0; i < 9000 * k; i++) {
    const a = azar() * 6.2832,
      r = 80 + azar() * 230,
      x = 6 + Math.cos(a) * r * 1.4,
      z = Math.sin(a) * r;
    if (ruido(x / 32, z / 32, 73) < 0.5) continue;
    const y = altura(x, z);
    if (y < 3 || y > 84) continue;
    /* no en los paredones: el pasto y la roca también se tienen que ver */
    if (Math.hypot(altura(x + 3, z, 4) - altura(x - 3, z, 4), altura(x, z + 3, 4) - altura(x, z - 3, 4)) / 6 > 0.75) continue;
    const t = azar();
    planta(x, z, t < 0.35 ? 9 + azar() * 6 : 5 + azar() * 6, t < 0.18 ? EUCALIPTO : t < 0.35 ? EUCALIPTO_2 : t < 0.48 ? MOLLE_2 : t < 0.6 ? MOLLE : t < 0.8 ? CEDRO : CEDRO_2);
  }
  /* cerca de las ventanas: plátanos, palmeras, arbustos y pasto */
  for (let i = 0; i < 46; i++) {
    const a = azar() * 6.2832,
      x = 9 + Math.cos(a) * (30 + azar() * 16),
      z = Math.sin(a) * (24 + azar() * 12);
    if (!libre(x, z, 3.5)) continue;
    const t = azar();
    planta(x, z, t < 0.4 ? 3 + azar() * 1.5 : t < 0.55 ? 5 + azar() * 2 : 1.2 + azar(), t < 0.4 ? PLATANO : t < 0.55 ? PALMERA : MOLLE);
  }
  for (let i = 0; i < 14000 * k; i++) {
    const a = azar() * 6.2832,
      r = Math.pow(azar(), 1.6) * 34,
      x = (azar() < 0.5 ? CASA.x0 : CASA.x1) + Math.cos(a) * r,
      z = (azar() * 2 - 1) * 26 + Math.sin(a) * r * 0.6;
    if (afuera(x, z) > 0.8 || (Math.abs(z) > 7.3 && Math.abs(z) < 34 && (x < -5.6 || x > 6.6) && !(x > 17 && Math.abs(z) < 6.2) && x < 34))
      if (aLaCalle(x, z) > 0.1 && aCasa(x, z) > 0.25 && Math.abs(z - camino(x)) > 2.2) planta(x, z, 0.22 + azar() * 0.34, HIERBA);
  }
  /* árboles que asoman a la calle, los de la plaza en sus jardineras y las flores de ventanas y balcones */
  for (const [x, z, alto] of ORILLAS) planta(x, z, alto, azar() < 0.5 ? MOLLE : MOLLE_2);
  for (const [x, z, alto] of JARDINERAS) planta(x, z, alto, azar() < 0.5 ? MOLLE : MOLLE_2, 0.2);
  for (const [x, y, z] of macetas) planta(x, z, 0.34 + azar() * 0.16, azar() < 0.65 ? BUGANVILLA : HIERBA, y);
  /* flores del valle: cantutas y buganvillas en mata, amancaes en manchas */
  for (let i = 0; i < 2600 * k; i++) {
    const a = azar() * 6.2832,
      r = Math.pow(azar(), 1.3) * 44,
      x = 9 + Math.cos(a) * (r + 24),
      z = Math.sin(a) * (r + 12);
    if (afuera(x, z) < 1 || aLaCalle(x, z) < 0.6 || Math.abs(z - camino(x)) < 2.4 || aCasa(x, z) < 1.4) continue;
    const m = ruido(x / 5, z / 5, 77);
    if (m > 0.66) planta(x, z, 0.4 + azar() * 0.3, AMANCAE);
    else if (m < 0.2 && azar() < 0.16) planta(x, z, 1 + azar() * 0.8, azar() < 0.6 ? CANTUTA : BUGANVILLA);
  }
  return M;
}

/** Dentro de la sombra fija del pueblo, con margen para que ninguna se corte. */
const enZona = (x: number, z: number): boolean => x > ZONA_SOMBRA[0] + 5 && x < ZONA_SOMBRA[2] - 1 && z > ZONA_SOMBRA[1] + 5 && z < ZONA_SOMBRA[3] - 1;
function arboles(r: WebGLRenderer, macetas: readonly Punto[], mallas: Map<string, Malla>, mapa: Texture, hacia: Vector3, ligera: boolean): { copas: Mesh[]; tendidas: Mesh[]; sombrea: Mesh } {
  const [color, relieve] = retratar(r, mallas, mapa, ligera ? 256 : 512),
    M = sembrar(ligera, macetas),
    cuadro = (matas: Mata[]): InstancedBufferGeometry => {
      const g = new InstancedBufferGeometry();
      g.setAttribute("position", new Float32BufferAttribute([-0.5, 0, 0, 0.5, 0, 0, 0.5, 1, 0, -0.5, 1, 0], 3));
      g.setIndex([0, 1, 2, 0, 2, 3]);
      g.setAttribute("sitio", new InstancedBufferAttribute(new Float32Array(matas.flatMap((m) => m.slice(0, 4))), 4));
      g.setAttribute("dato", new InstancedBufferAttribute(new Float32Array(matas.flatMap((m) => m.slice(4))), 3));
      g.instanceCount = matas.length;
      return g;
    },
    /* por gajos alrededor del vivero, y lo de cerca en cuadros: cada trozo se dibuja solo si se ve */
    enTrozos = (matas: Mata[], mat: ShaderMaterial): Mesh[] => {
      const T = new Map<string, Mata[]>();
      for (const m of matas) {
        const x = m[0] - 6,
          r = Math.hypot(x, m[2]),
          k = r < 58 ? `${Math.floor(x / 20)} ${Math.floor(m[2] / 20)}` : `${r < 130 ? "a" : "b"}${Math.floor(((Math.atan2(m[2], x) / Math.PI + 1) / 2) * 11.999)}`;
        const t = T.get(k);
        if (t) t.push(m);
        else T.set(k, [m]);
      }
      return [...T.values()].map((t) => {
        const g = cuadro(t),
          caja = new Box3(),
          v = new Vector3();
        /* también lo que alcanza su sombra acostada */
        for (const [x, y, z, a] of t) {
          caja.expandByPoint(v.set(x - a, y, z - a));
          caja.expandByPoint(v.set(x + a, y + a, z + a));
        }
        acotar(g, caja);
        return new Mesh(g, mat);
      });
    },
    uniformes = { ...uniformesNubes(), haciaSol: { value: hacia }, color: { value: color }, relieve: { value: relieve } },
    CELDA = /* glsl */ `vec2 enAtlas( vec2 u, float celda ) { u = clamp( u, .004, .996 ); return ( u + vec2( mod( celda, 4. ), floor( celda / 4. ) ) ) / vec2( 4., 3. ); }`,
    copas = enTrozos(M,
      new ShaderMaterial({
        uniforms: uniformes,
        side: DoubleSide,
        alphaToCoverage: true,
        vertexShader: /* glsl */ `attribute vec4 sitio; attribute vec3 dato; varying vec2 vU; varying vec3 vP, vLado, vFrente; varying float vTono; uniform float uT; ${CELDA}
          void main() {
            vec4 s4 = sitio;
            vec3 f = cameraPosition - s4.xyz; f.y = 0.; f = normalize( f ); vec3 l = vec3( f.z, 0., - f.x );
            float h = position.y, meneo = sin( uT * 1.1 + s4.x * .35 + s4.z * .27 ) * h * h * .012 * s4.w;
            vP = s4.xyz + l * ( position.x * s4.w + meneo ) + vec3( 0., h * s4.w, 0. );
            vU = enAtlas( vec2( position.x * dato.y + .5, h ), dato.x ); vLado = l * dato.y; vFrente = f; vTono = dato.z;
            gl_Position = projectionMatrix * viewMatrix * vec4( vP, 1. );
          }`,
        fragmentShader: /* glsl */ `varying vec2 vU; varying vec3 vP, vLado, vFrente; varying float vTono; uniform sampler2D color, relieve; ${LUZ}
          void main() {
            vec4 c = texture2D( color, vU ); vec2 px = vU * vec2( textureSize( color, 0 ) );
            float mip = max( 0., .5 * log2( max( dot( dFdx( px ), dFdx( px ) ), dot( dFdy( px ), dFdy( px ) ) ) ) );
            /* de lejos las hojas se promedian con el aire: se compensa para que la copa no se deshaga */
            float a = c.a * ( 1. + mip * .42 ); a = clamp( ( a - .38 ) / max( fwidth( a ), .08 ) + .5, 0., 1. );
            if ( a < .1 ) discard;
            c.rgb /= max( c.a, .02 ); c.rgb *= c.rgb;
            c.rgb = c.rgb * mix( vec3( .78, .90, .70 ), vec3( 1.22, 1.06, .82 ), vTono ) * 1.12;
            vec3 r = texture2D( relieve, vU ).rgb / max( c.a, .02 ) * 2. - 1., n = normalize( vLado * r.x + vec3( 0., r.y + .25, 0. ) + vFrente * max( r.z, .1 ) );
            float sol = nublado( vP.xz ), tras = pow( max( 0., dot( - vFrente, haciaSol ) ), 2. );
            vec3 l = alumbra( c.rgb, n, sol, .85 ) + c.rgb * vec3( 1.2, 1.25, .5 ) * SOL * ( .13 + .45 * tras ) * sol;
            gl_FragColor = vec4( aire( l, vP ), a );
            #include <tonemapping_fragment>
            #include <colorspace_fragment>
          }`,
      }),
    ),
    /* sombra en el suelo, solo en lo llano: la misma silueta acostada */
    tendidas = enTrozos(
      M.filter((m) => m[1] < 2.2 && m[3] > 0.95 && Math.hypot(m[0] - 6, m[2]) < 130 && !enZona(m[0], m[2])),
      new ShaderMaterial({
        uniforms: uniformes,
        transparent: true,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -2,
        polygonOffsetUnits: -6,
        side: DoubleSide,
        vertexShader: /* glsl */ `attribute vec4 sitio; attribute vec3 dato; varying vec2 vU; varying vec3 vP; uniform vec3 haciaSol; ${CELDA}
          void main() {
            vec4 s4 = sitio;
            vec2 s = - haciaSol.xz / haciaSol.y, l = normalize( vec2( s.y, - s.x ) );
            vP = s4.xyz + vec3( l.x * position.x + s.x * position.y, 0., l.y * position.x + s.y * position.y ) * s4.w; vP.y += .1;
            vU = enAtlas( vec2( position.x * dato.y + .5, position.y ), dato.x ); gl_Position = projectionMatrix * viewMatrix * vec4( vP, 1. );
          }`,
        fragmentShader: /* glsl */ `varying vec2 vU; varying vec3 vP; uniform sampler2D color; ${LUZ}
          void main() { float a = texture2D( color, vU, 1.5 ).a; gl_FragColor = vec4( .012, .022, .02, a * .62 * nublado( vP.xz ) * exp( - distance( cameraPosition, vP ) * .006 ) ); }`,
      }),
    );
  for (const m of copas) {
    m.name = "arboleda";
    m.renderOrder = 20;
  }
  for (const m of tendidas) {
    m.name = "sombra de la arboleda";
    m.renderOrder = -4;
  }
  for (const m of [...copas, ...tendidas]) m.matrixAutoUpdate = false;
  /* los del pueblo, de cara al sol, para la sombra fija */
  const sombrea = new Mesh(
    cuadro(M.filter((m) => m[3] > 0.95 && enZona(m[0], m[2]))),
    new ShaderMaterial({
      uniforms: uniformes,
      side: DoubleSide,
      vertexShader: /* glsl */ `attribute vec4 sitio; attribute vec3 dato; varying vec2 vU; uniform vec3 haciaSol; ${CELDA}
        void main() { vec2 f = normalize( haciaSol.xz ); vU = enAtlas( vec2( position.x * dato.y + .5, position.y ), dato.x );
          gl_Position = projectionMatrix * viewMatrix * vec4( sitio.xyz + vec3( f.y * position.x, position.y, - f.x * position.x ) * sitio.w, 1. ); }`,
      fragmentShader: /* glsl */ `varying vec2 vU; uniform sampler2D color; void main() { if ( texture2D( color, vU ).a < .4 ) discard; gl_FragColor = vec4( 1. ); }`,
    }),
  );
  sombrea.frustumCulled = false;
  return { copas, tendidas, sombrea };
}

export class Paisaje {
  readonly grupo = new Group();
  private readonly hacia = new Vector3(...plano.sol).normalize().negate();
  constructor(
    private readonly r: WebGLRenderer,
    private readonly tex: Record<string, Texture>,
    private readonly ligera: boolean,
    /** luz del pueblo, horneada en Blender */ luz: Uint8Array | null,
  ) {
    this.grupo.name = "paisaje";
    const p = pueblo(this.hacia, tex, ligera, luz);
    this.macetas = p.macetas;
    this.casas = p.mallas;
    let n = 0;
    this.llamas = new Llamas(this.hacia, ligera, () => casilla(n++, 17, 83));
    for (const m of this.llamas.manadas) {
      this.bloques.push(m.malla);
      this.grupo.add(m.malla, m.pisada);
    }
    this.bloques.push(...p.mallas);
    this.grupo.add(...terreno(tex, this.hacia, ligera), ...p.mallas, p.lejos);
    this.sombrear();
  }
  /** trozos que pueden quedar enteros detrás de una pared o de una casa */ readonly bloques: Mesh[] = [];
  private readonly macetas: Punto[];
  private readonly casas: Mesh[];
  private readonly llamas: Llamas;
  paso(dt: number, c: PerspectiveCamera): void {
    this.llamas.paso(dt, c);
  }
  private poblado = false;
  /** Los árboles se retratan de los modelos de las zonas. */
  poblar(mallas: Map<string, Malla>): void {
    if (this.poblado) return;
    this.poblado = true;
    const a = arboles(this.r, this.macetas, mallas, this.tex.plantas_albedo!, this.hacia, this.ligera);
    this.bloques.push(...a.copas);
    this.grupo.add(...a.copas, ...a.tendidas);
    this.sombrear(a.sombrea);
    a.sombrea.geometry.dispose();
    (a.sombrea.material as ShaderMaterial).dispose();
  }
  /** La sombra del sol sobre el pueblo se dibuja una vez y queda: mirar la calle no cuesta otra pasada. */
  private sombrear(copas?: Mesh): void {
    const lado = this.ligera ? 1024 : 2048,
      [x0, z0, x1, z1] = ZONA_SOMBRA,
      ojo = new OrthographicCamera(),
      caja = new Box3(),
      v = new Vector3(),
      { r } = this;
    ojo.position.set((x0 + x1) / 2, 0, (z0 + z1) / 2).addScaledVector(this.hacia, 100);
    ojo.lookAt((x0 + x1) / 2, 0, (z0 + z1) / 2);
    ojo.updateMatrixWorld();
    for (const x of [x0, x1]) for (const y of [-1, 12]) for (const z of [z0, z1]) caja.expandByPoint(v.set(x, y, z).applyMatrix4(ojo.matrixWorldInverse));
    ojo.left = caja.min.x;
    ojo.right = caja.max.x;
    ojo.bottom = caja.min.y;
    ojo.top = caja.max.y;
    ojo.near = -caja.max.z;
    ojo.far = -caja.min.z;
    ojo.updateProjectionMatrix();
    this.mapa?.dispose();
    const t = (this.mapa = mapaSombra(lado)),
      liso = new ShaderMaterial({
        side: DoubleSide,
        vertexShader: "void main() { gl_Position = projectionMatrix * viewMatrix * vec4( position, 1. ); }",
        fragmentShader: "void main() { gl_FragColor = vec4( 1. ); }",
      }),
      e = new Scene(),
      antes = r.getRenderTarget(),
      s = r.shadowMap.needsUpdate;
    for (const m of this.casas) e.add(new Mesh(m.geometry, liso));
    if (copas) e.add(copas);
    r.shadowMap.needsUpdate = false;
    sombra.uSombra.value = null;
    r.setRenderTarget(t);
    r.clear();
    r.render(e, ojo);
    r.setRenderTarget(antes);
    r.shadowMap.needsUpdate = s;
    liso.dispose();
    sombra.uSombraM.value.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1).multiply(ojo.projectionMatrix).multiply(ojo.matrixWorldInverse);
    sombra.uSombraPx.value = 1 / lado;
    sombra.uSombra.value = t.depthTexture;
  }
  private mapa: ReturnType<typeof mapaSombra> | null = null;
}
