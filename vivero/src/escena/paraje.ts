import {
  BackSide,
  BufferAttribute,
  BufferGeometry,
  Color,
  DataTexture,
  DirectionalLight,
  Float32BufferAttribute,
  type Material,
  Mesh,
  PlaneGeometry,
  PMREMGenerator,
  RGBAFormat,
  Scene,
  ShaderMaterial,
  SphereGeometry,
  type Texture,
  Vector3,
  Vector4,
  type WebGLRenderTarget,
} from "three";
import { circ, type Obstaculo, rect } from "@motor/choques";
import type { Etapa } from "@motor/etapa";
import type { Tope } from "@motor/lejos";
import { Lote, matriz } from "@motor/lote";
import { reloj } from "@motor/materiales";
import type { Malla } from "@motor/paquete";
import { mateBurilado } from "./mate";
import { encuadrarSol } from "@motor/sol";
import { lim, mezcla, suave } from "@motor/suave";
import { materialTierra } from "@motor/tierra";
import type { IdPieza, IdTierra } from "../datos/chacra";
import { plano } from "../datos/plano";

/** El terreno de labranza, por dónde se puede caminar y cómo van los surcos: doce, a lo ancho. */
export const CAMPO = { x0: -3.5, x1: 3.5, z0: -5, z1: 5 } as const,
  LINDE = { x0: -6.5, x1: 3.62, z0: -8.3, z1: 8.3 } as const,
  LARGO = CAMPO.z1 - CAMPO.z0,
  FONDO = CAMPO.x1 - CAMPO.x0,
  SURCOS = 12,
  ENTRE = LARGO / SURCOS;
const TESELA = 1.5,
  RADIO = 36,
  COBERTIZO = { x: 1.3, z: -7.15 },
  MESA = 0.785,
  ACEQUIA = 4.15;

/** Azar que siempre da lo mismo: cada tierra se ve igual en cada visita. */
export const sembrador = (s: number) => (): number => (s = (s * 16807) % 2147483647) / 2147483647;
const trozo = (x: number, z: number): number => {
  const n = Math.sin(x * 127.1 + z * 311.7) * 43758.5453;
  return n - Math.floor(n);
};
/** Manchas suaves, de 0 a 1. */
export const manchas = (x: number, z: number): number => {
  const i = Math.floor(x),
    j = Math.floor(z),
    u = suave(0, 1, x - i),
    v = suave(0, 1, z - j);
  return mezcla(mezcla(trozo(i, j), trozo(i + 1, j), u), mezcla(trozo(i, j + 1), trozo(i + 1, j + 1), u), v);
};
/** Altura de los surcos: `a` a lo largo del terreno. En el borde se funde con el suelo de alrededor. */
export function surcos(a: number, b: number): number {
  const borde = Math.min(suave(0, 0.32, Math.min(a, LARGO - a)), suave(0, 0.35, Math.min(b, FONDO - b))),
    ola = -Math.cos((a / ENTRE) * 2 * Math.PI);
  return (
    borde *
    (0.052 * Math.sign(ola) * Math.abs(ola) ** 0.8 +
      (manchas(a * 5, b * 5) - 0.5) * 0.02 +
      (manchas(a * 13 + 7, b * 13) - 0.5) * 0.012)
  );
}
/** El lomo más cercano: ahí se siembra. */
export const lomo = (a: number): number => (lim(Math.floor(a / ENTRE), 0, SURCOS - 1) + 0.5) * ENTRE;
const afuera = (x: number, z: number): number =>
  Math.hypot(Math.max(CAMPO.x0 - x, 0, x - CAMPO.x1), Math.max(CAMPO.z0 - z, 0, z - CAMPO.z1));
/** Altura del suelo fuera del terreno: apenas ondulado donde se camina, más lejos con lomas bajas. */
export function loma(x: number, z: number): number {
  const d = afuera(x, z);
  return (
    (manchas(x * 0.45 + 3, z * 0.45) - 0.5) * 0.05 * suave(0.2, 1.6, d) +
    (manchas(x * 0.13 + 9, z * 0.13 + 4) - 0.45) * 0.9 * suave(9, 24, d)
  );
}

interface Rasgos {
  tinte: Color;
  /** color del pasto que se asoma en la tierra, y cuánto cubre */ pasto: Color;
  verde: number;
  cenit: number;
  suelo: number;
  sol: number;
  /** luz del cielo que llega a la tierra */ cielo: Color;
  /** entorno: cuánto rellena las sombras */ aire: number;
  hierbas: number;
  matiz: Color;
  arbol: string;
  arboles: [number, number, number][];
}
const RASGOS: Record<IdTierra, Rasgos> = {
  costa: {
    tinte: new Color(1.32, 1.2, 1.02),
    pasto: new Color(0.95, 1.3, 0.62),
    verde: 0.45,
    cenit: 0xc8d9e7,
    suelo: 0xb29974,
    sol: 4.7,
    cielo: new Color(0.4, 0.44, 0.48),
    aire: 1,
    hierbas: 90,
    matiz: new Color(1.02, 1, 0.8),
    arbol: "arbol_2",
    arboles: [
      [-11, -9.5, 1],
      [10.5, -12, 1.1],
      [13, 5.5, 0.95],
      [-9.5, 12.5, 0.9],
    ],
  },
  sierra: {
    tinte: new Color(0.86, 0.8, 0.76),
    pasto: new Color(1.15, 1.75, 0.62),
    verde: 0.72,
    cenit: 0x79a3db,
    suelo: 0x998a5c,
    sol: 5.3,
    cielo: new Color(0.32, 0.4, 0.53),
    aire: 0.95,
    hierbas: 170,
    matiz: new Color(1.05, 1, 0.72),
    arbol: "arbol_1",
    arboles: [
      [12, -9, 1],
      [13.6, -6.2, 0.86],
      [11.6, 10.4, 1.05],
      [-10, -12.5, 0.92],
      [-12, 9, 1.08],
    ],
  },
  selva: {
    tinte: new Color(1.34, 0.82, 0.6),
    pasto: new Color(0.52, 1.5, 0.42),
    verde: 0.85,
    cenit: 0xa4c7e8,
    suelo: 0xb8a66d,
    sol: 4.8,
    cielo: new Color(0.36, 0.42, 0.46),
    aire: 1.05,
    hierbas: 230,
    matiz: new Color(0.78, 1.02, 0.66),
    arbol: "arbol_3",
    arboles: [
      [11.5, -8.5, 1],
      [13.4, 1.6, 0.82],
      [11, 11, 1.06],
      [-10.4, -11, 0.9],
      [-12.5, 5.5, 1],
      [2, 14.5, 0.94],
    ],
  },
};
/** Dónde está cada pieza que cuenta algo, desde dónde se la mira y qué tan grande es para el dedo. */
export interface Muestra {
  id: IdPieza;
  p: Vector3;
  r: number;
  desde: { x: number; z: number };
  giro: number;
  mira: number;
}
const enMesa = (id: IdPieza, dx: number, r: number): Muestra => ({
  id,
  p: new Vector3(COBERTIZO.x + dx, MESA + r * 0.7, COBERTIZO.z - 0.56),
  r,
  desde: { x: COBERTIZO.x + dx, z: COBERTIZO.z + 0.3 },
  giro: 0,
  mira: -0.66,
});
const enSuelo = (id: IdPieza, x: number, z: number, y: number, r: number, lejos: number): Muestra => ({
  id,
  p: new Vector3(x, y, z),
  r,
  desde: { x, z: z + lejos },
  giro: 0,
  mira: -Math.atan((1.62 - y) / lejos),
});
export const MUESTRAS: Record<IdTierra, readonly Muestra[]> = {
  costa: [enSuelo("adobitos", -1.75, -7.5, 0.45, 0.62, 1.5), enSuelo("amancaes", -4.3, -7.1, 0.14, 0.42, 1.05)],
  sierra: [enMesa("retablo", 0.42, 0.3), enMesa("mate", -0.45, 0.16)],
  selva: [enMesa("awajun", 0.1, 0.16), enSuelo("yucas", -2.2, -7.5, 0.7, 0.62, 1.6)],
};
export const obstaculosDe = (id: IdTierra): Obstaculo[] => {
  const { x, z } = COBERTIZO,
    L: Obstaculo[] = [
      ...[-1.3, 1.3].flatMap((dx) => [-1, 1].map((dz) => circ(x + dx, z + dz, 0.09))),
      rect(x, z - 0.62, 2.0, 0.66),
    ];
  if (id === "costa") L.push(rect(-1.75, -7.5, 1.64, 0.4), circ(-4.3, -7.1, 0.4));
  if (id === "selva") L.push(circ(-2.2, -7.5, 0.55));
  return L;
};
export const topesDe = (id: IdTierra): Tope[] => {
  const { x, z } = COBERTIZO,
    L: Tope[] = [
      { x0: x - 1.75, x1: x + 1.75, y0: 2.02, y1: 2.65, z0: z - 1.45, z1: z + 1.6 },
      { x0: x - 1, x1: x + 1, y0: 0, y1: 0.85, z0: z - 0.92, z1: z - 0.28 },
    ];
  if (id === "costa") L.push({ x0: -2.55, x1: -0.95, y0: 0, y1: 0.9, z0: -7.7, z1: -7.3 });
  if (id === "selva") L.push({ x0: -2.8, x1: -1.6, y0: 0, y1: 1.5, z0: -8.1, z1: -6.9 });
  return L;
};
/** Lo que no debe atravesar la cámara: del suelo al cielo, hasta el cerco. */
export const AIRE: Tope = { x0: -7.1, x1: 8, y0: 0.05, y1: 9, z0: -8.9, z1: 8.9 };

/** Agua que corre: un color de barro que se vuelve cielo al mirarla de lado. `frente`: hasta dónde llegó, en x (viene desde el lado de la acequia). */
function materialAgua(fx: number, fz: number): ShaderMaterial {
  return new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: {
      uT: reloj.uT,
      uF: { value: new Vector4(fx, fz, -99, 1) },
      cielo: { value: new Color() },
      barro: { value: new Color(0.17, 0.105, 0.048) },
      sol: { value: new Vector3() },
    },
    vertexShader: /* glsl */ `varying vec3 vP; void main() { vec4 p = modelMatrix * vec4( position, 1. ); vP = p.xyz; gl_Position = projectionMatrix * viewMatrix * p; }`,
    fragmentShader: /* glsl */ `varying vec3 vP; uniform float uT; uniform vec4 uF; uniform vec3 cielo, barro, sol;
      void main() {
        vec2 f = uF.xy, q = vec2( dot( vP.xz, f ), dot( vP.xz, vec2( - f.y, f.x ) ) ); float t = uT * 1.5;
        vec2 g = vec2( cos( q.x * 17. - t * 6. + sin( q.y * 23. ) * 1.3 ) + .7 * cos( q.x * 39. - t * 11. + q.y * 31. ), cos( q.y * 34. + sin( q.x * 11. - t * 4. ) * 2. ) + .6 * cos( q.x * 27. - t * 8. - q.y * 45. ) ) * .085;
        vec3 n = normalize( vec3( - g.x * f.x + g.y * f.y, 1., - g.x * f.y - g.y * f.x ) ), v = normalize( cameraPosition - vP ), r = reflect( - v, n );
        float fr = .03 + .97 * pow( 1. - max( 0., dot( n, v ) ), 5. ), s = max( 0., dot( r, sol ) );
        vec3 c = mix( barro, cielo, clamp( fr * 1.7 + .03 + .5 * max( 0., g.x ), 0., 1. ) ) + vec3( 1., .93, .8 ) * ( pow( s, 520. ) * 1.1 + pow( s, 40. ) * .08 );
        float a = mix( .66, .97, fr ) * uF.w * smoothstep( 0., .35, vP.x - uF.z + .1 * sin( vP.z * 9. ) ); gl_FragColor = vec4( c, a );
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
}

/** Todo lo que rodea al terreno en una de las tres tierras: cielo, suelo, cerco, cobertizo, árboles y lo que se cuenta de ella. */
export class Paraje {
  readonly sol: DirectionalLight;
  readonly cielo: Mesh<SphereGeometry, ShaderMaterial>;
  /** el agua que entra por los surcos */ readonly riego: Mesh<PlaneGeometry, ShaderMaterial>;
  readonly tinte: Color;
  /** luz pareja del cielo, para la tierra */ readonly luz: DataTexture;
  private readonly lote: Lote;
  private readonly sueltas: { dispose(): void }[] = [];
  private readonly entorno: WebGLRenderTarget;
  constructor(
    readonly id: IdTierra,
    private readonly etapa: Etapa,
    readonly escena: Scene,
    mallas: Map<string, Malla>,
    tex: Record<string, Texture>,
    pano: Texture,
    planta: Material,
  ) {
    const R = RASGOS[id],
      rumbo = new Vector3(...plano.sol).normalize(),
      haciaSol = rumbo.clone().negate(),
      ligera = etapa.perfil.ligera;
    this.tinte = R.tinte;
    // ── cielo
    this.cielo = new Mesh(
      new SphereGeometry(58, 48, 32),
      new ShaderMaterial({
        side: BackSide,
        depthWrite: false,
        toneMapped: false,
        uniforms: {
          pano: { value: pano },
          cenit: { value: new Color(R.cenit) },
          suelo: { value: new Color(R.suelo) },
          sol: { value: haciaSol },
        },
        vertexShader: /* glsl */ `varying vec3 vD; void main() { vD = position; gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1. ); }`,
        fragmentShader: /* glsl */ `varying vec3 vD; uniform sampler2D pano; uniform vec3 cenit, suelo, sol;
          void main() {
            vec3 d = normalize( vD ); float lat = degrees( asin( clamp( d.y, - 1., 1. ) ) );
            vec3 c = textureLod( pano, vec2( .5 + atan( d.z, d.x ) / 6.2831853, clamp( 1. - ( lat + 8. ) / 54., .003, .997 ) ), 0. ).rgb;
            c = mix( c, cenit, smoothstep( 32., 45., lat ) ); c = mix( c, suelo, smoothstep( - 5., - 8., lat ) );
            float g = max( 0., dot( d, sol ) ); c += vec3( 1., .94, .82 ) * ( pow( g, 18. ) * .16 + pow( g, 700. ) * 1.4 );
            gl_FragColor = vec4( min( c, 1. ), 1. );
            #include <colorspace_fragment>
          }`,
      }),
    );
    this.cielo.name = "cielo";
    this.cielo.renderOrder = 9; // lo último de lo opaco: solo se pinta donde no hay nada delante
    this.cielo.frustumCulled = false;
    // ── la luz que rebota del cielo y del suelo
    const aparte = new Scene(),
      g = new PMREMGenerator(etapa.r),
      tono = etapa.r.toneMapping;
    aparte.add(this.cielo);
    this.entorno = g.fromScene(aparte, 0, 0.1, 100, { size: 256 });
    etapa.r.toneMapping = tono;
    g.dispose();
    escena.add(this.cielo);
    escena.environment = this.entorno.texture;
    escena.environmentIntensity = R.aire;
    const c = R.cielo;
    this.luz = new DataTexture(new Uint8Array([c.r * 255, c.g * 255, c.b * 255, 255]), 1, 1, RGBAFormat);
    this.luz.channel = 1;
    this.luz.needsUpdate = true;
    // ── sol
    this.sol = new DirectionalLight(new Color(1, 0.945, 0.86), R.sol);
    this.sol.position.copy(rumbo).multiplyScalar(-16);
    this.sol.castShadow = true;
    escena.add(this.sol, this.sol.target);
    encuadrarSol(
      this.sol,
      [-6.4, 5.4].flatMap((x) =>
        [-8.9, 6.4].flatMap((z): [number, number, number][] => [
          [x, -0.1, z],
          [x, 2, z],
        ]),
      ),
      Math.min(etapa.perfil.sombra, ligera ? 1536 : 2048),
    );
    // ── suelo
    const mt = materialTierra(
      {
        map: tex.suelo_huerto_albedo!,
        nra: tex.suelo_huerto_nra!,
        luz: this.luz,
        intensidad: Math.PI,
        tinte: R.tinte,
        x: 0,
        z: 0,
      },
      { value: new Vector4(0, 0, 0, 0) },
      true,
    );
    const suelo = new Mesh(this.alrededor(R), mt),
      zanja = new Mesh(this.zanja(R), mt);
    suelo.name = "alrededor";
    zanja.name = "acequia";
    suelo.renderOrder = 1;
    zanja.renderOrder = 2;
    for (const m of [suelo, zanja]) {
      m.receiveShadow = true;
      m.matrixAutoUpdate = false;
      escena.add(m);
      this.sueltas.push(m.geometry);
    }
    // ── agua
    const claro = new Color(R.cenit),
      corre = new Mesh(new PlaneGeometry(0.34, 17.4).rotateX(-Math.PI / 2), materialAgua(0, 1));
    corre.position.set(ACEQUIA, 0.03, 0);
    corre.renderOrder = 3;
    corre.name = "agua de la acequia";
    this.riego = new Mesh(new PlaneGeometry(FONDO - 0.12, LARGO - 0.7).rotateX(-Math.PI / 2), materialAgua(-1, 0));
    this.riego.position.set(0, -0.09, 0);
    this.riego.renderOrder = 4;
    this.riego.visible = false;
    this.riego.name = "riego";
    for (const m of [corre, this.riego]) {
      m.material.uniforms.cielo!.value.copy(claro);
      m.material.uniforms.sol!.value.copy(haciaSol);
      escena.add(m);
      this.sueltas.push(m.geometry, m.material);
    }
    this.sueltas.push(mt, this.luz, this.cielo.geometry, this.cielo.material, this.sol.shadow);
    // ── lo que hay encima
    const mias = new Map([...mallas].filter(([n]) => !n.startsWith("lampa")));
    this.lote = new Lote(planta, mias, 620);
    this.lote.malla.name = "cosas de la chacra";
    escena.add(this.lote.malla);
    this.poblar(R, ligera);
  }
  /** Del borde del terreno al horizonte: la misma tierra, que se va llenando de pasto y se funde con el paisaje pintado. */
  private alrededor(R: Rasgos): BufferGeometry {
    const B: [number, number][] = [],
      paso = 0.25,
      { x0, x1, z0, z1 } = CAMPO;
    for (let x = x0; x < x1 - 1e-6; x += paso) B.push([x, z0]);
    for (let z = z0; z < z1 - 1e-6; z += paso) B.push([x1, z]);
    for (let x = x1; x > x0 + 1e-6; x -= paso) B.push([x, z1]);
    for (let z = z1; z > z0 + 1e-6; z -= paso) B.push([x0, z]);
    const n = B.length,
      A = 44,
      P: number[] = [],
      C: number[] = [],
      E: number[] = [],
      I: number[] = [],
      tono = new Color();
    for (let k = -1; k <= A; k++)
      for (const [bx, bz] of B) {
        const t = Math.max(0, k / A) ** 2.1,
          w = Math.atan2(bz, bx),
          x = k < 0 ? bx * 0.985 : mezcla(bx, Math.cos(w) * RADIO, t),
          z = k < 0 ? bz * 0.985 : mezcla(bz, Math.sin(w) * RADIO, t),
          d = afuera(x, z),
          m = manchas(x * 0.6, z * 0.6) * 0.6 + manchas(x * 2.1 + 5, z * 2.1) * 0.4,
          // junto al terreno y hacia el cobertizo la tierra está pisada
          pisada = Math.max(1 - suave(0.7, 2.6, d), 1 - suave(1.6, 2.8, Math.hypot(x - COBERTIZO.x, z - COBERTIZO.z))),
          hierba = lim((m - (1 - R.verde)) * 3.2 + 0.35, 0, 1) * (1 - 0.85 * pisada) * suave(0, 0.6, d),
          claro = 0.84 + 0.3 * manchas(x * 1.3 + 20, z * 1.3);
        tono.setRGB(claro, claro, claro).lerp(_c.copy(R.pasto).multiplyScalar(claro), hierba * 0.85);
        P.push(x, k < 0 ? -0.05 : loma(x, z), z);
        C.push(tono.r, tono.g, tono.b, 1 - suave(22, RADIO - 1.5, Math.hypot(x, z)));
        const techo = 1 - 0.5 * suave(1.9, 1.2, Math.abs(x - COBERTIZO.x)) * suave(1.7, 0.9, Math.abs(z - COBERTIZO.z));
        E.push(0.1, 0.12 + 0.3 * pisada * m, techo, 1);
      }
    for (let k = 0; k <= A; k++)
      for (let i = 0; i < n; i++) {
        const a = k * n + i,
          b = k * n + ((i + 1) % n);
        I.push(a, b, a + n, b, b + n, a + n);
      }
    return terreno(P, C, E, I);
  }
  /** La acequia: dos bordos de tierra y el fondo por donde corre el agua. */
  private zanja(R: Rasgos): BufferGeometry {
    const perfil: [number, number][] = [
        [-0.52, -0.04],
        [-0.42, 0.03],
        [-0.31, 0.095],
        [-0.22, 0.1],
        [-0.165, 0.045],
        [-0.13, -0.02],
        [0.13, -0.02],
        [0.165, 0.045],
        [0.22, 0.1],
        [0.31, 0.095],
        [0.42, 0.03],
        [0.52, -0.04],
      ],
      N = 90,
      n = perfil.length,
      P: number[] = [],
      C: number[] = [],
      E: number[] = [],
      I: number[] = [];
    for (let j = 0; j <= N; j++)
      for (let i = 0; i < n; i++) {
        const z = -8.7 + (17.4 * j) / N,
          [dx, y] = perfil[i]!,
          m = manchas(z * 2.3 + i * 0.7, i * 0.9),
          dentro = Math.abs(dx) < 0.2,
          h = !dentro && m > 0.52 ? R.verde : 0;
        P.push(ACEQUIA + dx + (m - 0.5) * 0.05, y + (dentro ? 0 : (m - 0.4) * 0.05), z);
        C.push(mezcla(1, R.pasto.r, h), mezcla(1, R.pasto.g, h), mezcla(1, R.pasto.b, h), 1);
        E.push(dentro ? 0.7 : 0.16, 0.3, dentro ? 0.6 : 1, 1);
      }
    for (let j = 0; j < N; j++)
      for (let i = 0; i < n - 1; i++) {
        const a = j * n + i;
        I.push(a, a + n, a + 1, a + 1, a + n, a + n + 1);
      }
    return terreno(P, C, E, I);
  }
  private pon(n: string, x: number, y: number, z: number, giro = 0, escala = 1, color?: Color, vuelco = 0): void {
    this.lote.agrega([`${n}_1`, `${n}_2`], matriz(x, y, z, giro, escala, vuelco), color);
  }
  private poblar(R: Rasgos, ligera: boolean): void {
    const azar = sembrador({ costa: 71, sierra: 137, selva: 401 }[this.id]),
      { x, z } = COBERTIZO,
      cual = { costa: 1, sierra: 2, selva: 3 }[this.id],
      en = (n: string, px: number, pz: number, giro = 0, e = 1, color?: Color): void =>
        this.pon(n, px, loma(px, pz), pz, giro, e, color);
    en(`cobertizo_${cual}`, x, z, 0, 1, this.id === "sierra" ? new Color(0.84, 0.94, 1.1) : undefined);
    // cerco: deja una entrada a la espalda de quien llega
    for (let i = 0; i < 10; i++) {
      const px = -7.2 + 0.9 + i * 1.8;
      en("cerco_1", px, -9.1, (azar() - 0.5) * 0.04);
      en("cerco_1", px, 9.1, Math.PI + (azar() - 0.5) * 0.04);
      const pz = -9.1 + 0.9 + i * 1.8 + 0.1;
      if (Math.abs(pz) > 1.2) en("cerco_1", -7.2, pz, Math.PI / 2 + (azar() - 0.5) * 0.04);
    }
    en("espantapajaros_1", 5.15, 0.9, -Math.PI / 2);
    for (const [ax, az, e] of R.arboles) en(R.arbol, ax, az, azar() * 6.28, e);
    en("costal_1", x + 1.02, z - 0.02, 0.4);
    en("costal_1", x + 0.86, z + 0.42, 2.1, 0.94);
    if (this.id === "costa") {
      en("adobitos_1", -1.75, -7.5, 0, 1, new Color(0.62, 0.78, 1.02));
      for (let i = 0; i < 11; i++) {
        const w = i * 2.4,
          r = 0.09 + 0.3 * Math.sqrt(i / 11);
        en(`amancae_${1 + (i % 2)}`, -4.3 + Math.cos(w) * r, -7.1 + Math.sin(w) * r, w * 1.7, 0.85 + azar() * 0.35);
      }
      this.pon("canasta_camote_1", x - 0.5, MESA, z - 0.56, 0.6);
      this.pon("camote_cosecha_1", x + 0.1, MESA + 0.02, z - 0.5, 1.1);
      this.pon("camote_cosecha_2", x + 0.26, MESA + 0.02, z - 0.62, 2.3);
    } else if (this.id === "sierra") {
      this.pon("retablo_1", x + 0.42, MESA, z - 0.6);
      const q = mateBurilado();
      q.malla.position.set(x - 0.45, MESA + loma(x, z), z - 0.52);
      q.malla.scale.setScalar(1.35);
      this.escena.add(q.malla);
      this.sueltas.push({ dispose: q.destruir });
      this.pon("canasta_olluco_1", x - 0.02, MESA, z - 0.6, 0.6);
    } else {
      this.pon("vasija_awajun_1", x + 0.1, MESA, z - 0.55, 0.3);
      this.pon("canasta_yuca_1", x - 0.55, MESA, z - 0.55, 0.4);
      this.pon("canasta_pina_1", x + 0.62, MESA, z - 0.55, 1.2);
      for (let i = 0; i < 5; i++) {
        const w = i * 2.4,
          r = 0.12 + 0.4 * Math.sqrt(i / 5);
        en("yuca_1", -2.2 + Math.cos(w) * r, -7.5 + Math.sin(w) * r, w * 1.3, 0.92 + azar() * 0.22);
      }
    }
    // pasto y piedras: nunca donde se trabaja
    const libre = (px: number, pz: number, d: number): boolean =>
      afuera(px, pz) > d &&
      !(Math.abs(px - x) < 2 && pz < z + 1.9) &&
      Math.abs(px - ACEQUIA) > 0.62 &&
      !(px < -3.6 && Math.abs(pz) < 3.4 && px > -8);
    const n = Math.round(R.hierbas * (ligera ? 0.55 : 1));
    for (let i = 0, van = 0; van < n && i < n * 6; i++) {
      const w = azar() * 6.2832,
        r = 5 + 15 * azar() ** 1.3,
        px = Math.cos(w) * r * 0.86,
        pz = Math.sin(w) * r * 1.08;
      if (!libre(px, pz, 0.55)) continue;
      van++;
      _t.copy(R.matiz).multiplyScalar(0.72 + azar() * 0.5);
      en(`hierba_${1 + (i % 3)}`, px, pz, azar() * 6.28, 0.75 + azar() * 0.9 + (r > 11 ? 0.5 : 0), _t);
    }
    for (let i = 0, van = 0; van < 34 && i < 300; i++) {
      const w = azar() * 6.2832,
        r = 5 + 11 * azar(),
        px = Math.cos(w) * r * 0.9,
        pz = Math.sin(w) * r * 1.1;
      if (!libre(px, pz, 0.3)) continue;
      van++;
      en(`piedra_${1 + (i % 3)}`, px, pz, azar() * 6.28, 0.3 + azar() ** 2 * (afuera(px, pz) > 4 ? 1.5 : 0.35));
    }
  }
  /** El cielo va siempre alrededor de quien mira. */
  paso(ojo: Vector3): void {
    this.cielo.position.copy(ojo);
    this.lote.detallar(ojo, this.etapa.perfil.lod);
  }
  destruir(): void {
    this.escena.remove(...this.escena.children.filter((o) => PROPIAS.has(o.name)), this.sol, this.sol.target);
    this.lote.destruir();
    this.entorno.dispose();
    for (const s of this.sueltas) s.dispose();
  }
}
const PROPIAS = new Set([
    "cielo",
    "alrededor",
    "acequia",
    "agua de la acequia",
    "riego",
    "cosas de la chacra",
    "mate burilado",
  ]),
  _c = new Color(),
  _t = new Color();
function terreno(P: number[], C: number[], E: number[], I: number[]): BufferGeometry {
  const g = new BufferGeometry(),
    n = P.length / 3;
  g.setAttribute("position", new Float32BufferAttribute(P, 3));
  g.setAttribute("color", new Float32BufferAttribute(C, 4));
  g.setAttribute("estado", new Float32BufferAttribute(E, 4));
  g.setAttribute("alto", new BufferAttribute(new Float32Array(n), 1));
  g.setAttribute("uv1", new BufferAttribute(new Float32Array(n * 2), 2));
  g.setAttribute(
    "uv",
    new Float32BufferAttribute(
      Array.from({ length: n * 2 }, (_, k) => P[(k >> 1) * 3 + (k & 1 ? 2 : 0)]! / TESELA),
      2,
    ),
  );
  g.setIndex(I);
  g.computeVertexNormals();
  return g;
}
export { TESELA };
