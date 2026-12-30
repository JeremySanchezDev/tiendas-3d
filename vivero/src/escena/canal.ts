import {
  BufferGeometry,
  DataTexture,
  Float32BufferAttribute,
  FramebufferTexture,
  Group,
  LinearFilter,
  LinearMipmapLinearFilter,
  Matrix4,
  Mesh,
  MeshStandardMaterial,
  type Object3D,
  type PerspectiveCamera,
  RepeatWrapping,
  RGBAFormat,
  RGBFormat,
  Vector2,
  type WebGLProgramParametersWithUniforms,
  type WebGLRenderer,
} from "three";
import { efectos } from "@motor/calidad";
import { Espejo } from "@motor/espejo";
import { conSol, pon, reloj } from "@motor/materiales";
import { CANAL, plano } from "../datos/plano";

/** Olas pequeñas que se repiten sin costura: pendiente en x y z, y en azul la red de luz que el agua dibuja sobre la piedra. */
function ondas(lado = 128): DataTexture {
  let s = 8123;
  const azar = (): number => (s = (s * 16807) % 2147483647) / 2147483647,
    L: [number, number, number, number][] = [];
  for (let i = 0; i < 46; i++) {
    const f = 1 + Math.floor(azar() ** 1.6 * 13),
      a = azar() * 6.2832;
    L.push([Math.round(Math.cos(a) * f), Math.round(Math.sin(a) * f), azar() * 6.2832, 1 / (f + 1.4) ** 1.25]);
  }
  const d = new Uint8Array(lado * lado * 4),
    H = new Float32Array(lado * lado),
    X = new Float32Array(lado * lado),
    Z = new Float32Array(lado * lado),
    w = (2 * Math.PI) / lado;
  let mh = 0,
    mp = 0;
  for (let j = 0; j < lado; j++)
    for (let i = 0; i < lado; i++) {
      let h = 0,
        x = 0,
        z = 0;
      for (const [a, b, f, k] of L) {
        const q = (a * i + b * j) * w + f,
          c = Math.cos(q) * k;
        h += Math.sin(q) * k;
        x += a * c;
        z += b * c;
      }
      const n = j * lado + i;
      H[n] = h;
      X[n] = x;
      Z[n] = z;
      mh = Math.max(mh, Math.abs(h));
      mp = Math.max(mp, Math.abs(x), Math.abs(z));
    }
  for (let n = 0; n < H.length; n++) {
    d[n * 4] = 127.5 + (127.5 * X[n]!) / mp;
    d[n * 4 + 1] = 127.5 + (127.5 * Z[n]!) / mp;
    d[n * 4 + 2] = 255 * (1 - Math.min(1, Math.abs(H[n]! / mh) * 2.6)) ** 3;
    d[n * 4 + 3] = 255;
  }
  const t = new DataTexture(d, lado, lado, RGBAFormat);
  t.wrapS = t.wrapT = RepeatWrapping;
  t.magFilter = LinearFilter;
  t.minFilter = LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = 4;
  t.needsUpdate = true;
  return t;
}

/** Láminas de agua: cada vértice sabe hacia dónde corre el agua ahí y a qué velocidad. */
export function lamina(): BufferGeometry {
  const c = plano.canal,
    an = c.ancho / 2,
    F = 0.024,
    P: number[] = [],
    V: number[] = [],
    I: number[] = [],
    K = c.camino,
    u = (a: readonly number[], b: readonly number[]): [number, number] => {
      const x = b[0]! - a[0]!,
        z = b[1]! - a[1]!,
        l = Math.hypot(x, z);
      return [x / l, z / l];
    };
  const cuadro = (
    x0: number,
    z0: number,
    x1: number,
    z1: number,
    flujo: (x: number, z: number) => [number, number],
    nx = 1,
    nz = 1,
  ): void => {
    const b = P.length / 3;
    for (let j = 0; j <= nz; j++)
      for (let i = 0; i <= nx; i++) {
        const x = x0 + ((x1 - x0) * i) / nx,
          z = z0 + ((z1 - z0) * j) / nz;
        P.push(x, c.agua, z);
        V.push(...flujo(x, z));
      }
    for (let j = 0; j < nz; j++)
      for (let i = 0; i < nx; i++) {
        const a = b + j * (nx + 1) + i,
          e = a + nx + 1;
        I.push(a, e, a + 1, a + 1, e, e + 1);
      }
  };
  const [px, pz, pr] = c.poza,
    poza = pr + F;
  K.slice(1).forEach((b, i) => {
    // tramo recto, sin las esquinas
    const a = K[i]!,
      d = u(a, b),
      n = i === K.length - 2,
      ini = i ? an + F : -an - F,
      x0 = a[0] + d[0] * ini,
      z0 = a[1] + d[1] * ini;
    let x1 = b[0] - d[0] * (an + F),
      z1 = b[1] - d[1] * (an + F);
    if (n) {
      x1 = b[0];
      z1 = pz + poza;
    }
    const m = an + F,
      h = Math.abs(d[1]) > 0.5;
    if (h) cuadro(a[0] - m, Math.min(z0, z1), a[0] + m, Math.max(z0, z1), () => d);
    else cuadro(Math.min(x0, x1), a[1] - m, Math.max(x0, x1), a[1] + m, () => d);
    if (n) return;
    const e = u(b, K[i + 2]!),
      q = (x: number, z: number): [number, number] => {
        const s = ((x - b[0]) * d[0] + (z - b[1]) * d[1]) / m,
          t = ((x - b[0]) * e[0] + (z - b[1]) * e[1]) / m,
          k = Math.min(1, Math.max(0, 0.5 + (s + t) * 0.5)),
          g = 0.62 + 0.38 * Math.min(1, Math.abs(s - t));
        return [(d[0] * (1 - k) + e[0] * k) * g, (d[1] * (1 - k) + e[1] * k) * g];
      };
    cuadro(b[0] - m, b[1] - m, b[0] + m, b[1] + m, q, 4, 4); // la esquina: el agua dobla
  });
  cuadro(
    px - poza,
    pz - poza,
    px + poza,
    pz + poza,
    (x, z) => {
      const t = (pz + poza - z) / (2 * poza),
        x0 = (x - K.at(-1)![0]) / poza;
      return [x0 * 0.35 * t, -0.9 * Math.max(0, 1 - t) ** 1.5 * Math.exp(-x0 * x0 * 2.2)];
    },
    8,
    8,
  );
  const g = new BufferGeometry();
  g.setAttribute("position", new Float32BufferAttribute(P, 3));
  g.setAttribute(
    "normal",
    new Float32BufferAttribute(
      P.map((_, i) => (i % 3 === 1 ? 1 : 0)),
      3,
    ),
  );
  g.setAttribute("flujo", new Float32BufferAttribute(V, 2));
  g.setIndex(I);
  return g;
}

/** Por dónde cae el agua del caño: resbala por la piedra, salta y se estrecha. */
const SALTO = { v: 0.36, g: 9.8 };
export function chorro(): { geo: BufferGeometry; cae: [number, number] } {
  const c = plano.canal,
    [cx, cy, cz] = c.cano,
    y0 = cy + 0.004,
    T = Math.sqrt((2 * (y0 - c.agua)) / SALTO.g),
    N = 16,
    L = 14,
    P: number[] = [],
    Q: number[] = [],
    V: number[] = [],
    I: number[] = [];
  let s = 0,
    ant: [number, number] | null = null;
  for (let j = 0; j <= N; j++) {
    const f = j / N,
      t = (f - 0.22) / 0.78,
      x = t < 0 ? cx + 0.1 * (-t / 0.282) : cx - SALTO.v * t * T,
      y = t < 0 ? y0 : y0 - 0.5 * SALTO.g * (t * T) ** 2 - (j === N ? 0.006 : 0),
      v = t < 0 ? 0 : (SALTO.g * t * T) / SALTO.v,
      k = 1 / Math.hypot(1, v),
      cae = Math.max(0, t),
      medio = 0.0275 - 0.0165 * cae ** 0.7,
      grueso = 0.0045 + 0.0055 * cae;
    if (ant) s += Math.hypot(x - ant[0], y - ant[1]);
    ant = [x, y];
    for (let i = 0; i <= L; i++) {
      const a = (i / L) * 2 * Math.PI,
        w = 1 + 0.1 * Math.sin(a * 3 + j) * cae,
        dz = Math.cos(a) * medio * w,
        dn = Math.sin(a) * grueso * w;
      P.push(x + dn * v * k * -1, y + dn * k, cz + dz);
      Q.push(-v * k * Math.sin(a), k * Math.sin(a), Math.cos(a));
      V.push(i / L, s);
    }
  }
  for (let j = 0; j < N; j++)
    for (let i = 0; i < L; i++) {
      const a = j * (L + 1) + i,
        e = a + L + 1;
      I.push(a, a + 1, e, a + 1, e + 1, e);
    }
  const geo = new BufferGeometry();
  geo.setAttribute("position", new Float32BufferAttribute(P, 3));
  geo.setAttribute("normal", new Float32BufferAttribute(Q, 3));
  geo.setAttribute("flujo", new Float32BufferAttribute(V, 2));
  geo.setIndex(I);
  return { geo, cae: [cx - SALTO.v * T, cz] };
}

/** Desde dónde el reflejo ya no se distingue, y dónde empieza a irse: más lejos no se dibuja. */
const LEJOS = 8,
  CERCA = 5.5;
const suave = (a: number, b: number, x: number): number => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
/** El agua del canal: transparente vista desde arriba, espejo vista de lado, y corre por los quiebres. */
export class Canal {
  readonly grupo = new Group();
  private readonly t = ondas();
  private readonly espejo: Espejo;
  /** lo que ya se dibujó detrás del agua, para verlo doblado */ private fondo: FramebufferTexture | null = null;
  private readonly u = {
    uFondo: { value: null as FramebufferTexture | null },
    uEspejo: { value: null as unknown },
    uEspM: { value: new Matrix4() },
    uVP: { value: new Matrix4() },
    uPx: { value: new Vector2(1, 1) },
    /** 1 si hay copia del fondo */ uHay: { value: 0 },
    /** cuánto del reflejo es el de verdad */ uEsp: { value: 0 },
  };
  private cuadros = 0;
  /** hay reflejo tomado para este cuadro */ private fresco = false;
  constructor() {
    const { geo, cae } = chorro(),
      lisa = lamina(),
      { mueve: v, giro } = CANAL,
      sitio = new Matrix4().makeRotationY(giro).setPosition(v.x, v.y, v.z),
      F = lisa.attributes.flujo!,
      donde: [number, number] = [cae[1] + v.x, v.z - cae[0]];
    /* la piedra se mudó a la Sierra con un cuarto de vuelta: el agua va con ella, y su corriente también gira */
    for (const g of [lisa, geo]) g.applyMatrix4(sitio);
    for (let i = 0; i < F.count; i++) F.setXY(i, F.getY(i), -F.getX(i));
    const agua = new Mesh(lisa, this.material(false, donde)),
      cano = new Mesh(geo, this.material(true, donde));
    agua.renderOrder = 10;
    cano.renderOrder = 11;
    for (const m of [agua, cano]) {
      m.receiveShadow = true;
      m.matrixAutoUpdate = false;
      this.grupo.add(m);
    }
    this.grupo.name = "agua";
    const { x0, z0, x1, z1, agua: y } = CANAL;
    this.espejo = new Espejo(y, [x0, z0, x1, z1], 384);
    this.u.uEspejo.value = this.espejo.lienzo.texture;
    this.u.uEspM.value = this.espejo.matriz;
    agua.geometry.computeBoundingSphere();
    agua.onBeforeRender = (r, _e, c) => this.fotografiar(r, c as PerspectiveCamera);
    agua.onAfterRender = () => {
      /* el chorro sale justo después y usa la misma foto; el próximo cuadro la vuelve a pedir */
      this.fresco = false;
    };
  }
  private lejos(c: Object3D): number {
    const { x0, z0, x1, z1, agua } = CANAL,
      [x, y, z] = c.matrixWorld.elements.slice(12, 15) as [number, number, number];
    return Math.hypot(Math.max(x0 - x, 0, x - x1), y - agua, Math.max(z0 - z, 0, z - z1));
  }
  /** Antes de dibujar la sala: el reflejo, un cuadro sí y otro no (se coloca según dónde se tomó, así que no se nota). */
  reflejar(r: WebGLRenderer, escena: Object3D, c: PerspectiveCamera): void {
    const d = this.lejos(c);
    this.fresco = false;
    this.u.uHay.value = 0;
    if (!efectos.value || d > LEJOS) {
      this.cuadros = 0;
      return;
    }
    if (this.cuadros++ % 2 === 0 && !this.espejo.tomar(r, escena, c, this.grupo)) {
      this.cuadros = 0;
      return;
    }
    this.fresco = true;
    this.u.uEsp.value = 1 - suave(CERCA, LEJOS, d);
  }
  /** Lo que hay detrás del agua, tal como quedó en el lienzo. */
  private fotografiar(r: WebGLRenderer, c: PerspectiveCamera): void {
    const u = this.u;
    if (!this.fresco || r.getRenderTarget()) {
      u.uHay.value = 0;
      return;
    }
    const t = r.getDrawingBufferSize(u.uPx.value);
    if (this.fondo?.image.width !== t.x || this.fondo.image.height !== t.y) {
      this.fondo?.dispose();
      const f = (this.fondo = u.uFondo.value = new FramebufferTexture(t.x, t.y));
      /* el lienzo no tiene alfa */ f.format = RGBFormat;
      f.internalFormat = "RGB8";
      f.minFilter = f.magFilter = LinearFilter;
    }
    r.copyFramebufferToTexture(this.fondo);
    u.uVP.value.multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse);
    u.uHay.value = 1;
  }
  private material(salta: boolean, cae: [number, number]): MeshStandardMaterial {
    const m = new MeshStandardMaterial({
        color: salta ? 0x9fb0a8 : 0x16241c,
        roughness: salta ? 0.12 : 0.06,
        metalness: 0,
        transparent: true,
        depthWrite: false,
        envMapIntensity: salta ? 0.9 : 0.8,
      }),
      [x, z] = cae;
    m.onBeforeCompile = (s: WebGLProgramParametersWithUniforms) => {
      s.uniforms.uT = reloj.uT;
      s.uniforms.uOndas = { value: this.t };
      Object.assign(s.uniforms, this.u);
      s.vertexShader = pon(
        pon(s.vertexShader, "#include <common>", "#include <common>\nattribute vec2 flujo; varying vec2 vFlujo;"),
        "#include <begin_vertex>",
        "#include <begin_vertex>\nvFlujo = flujo;",
      );
      let f = pon(
        s.fragmentShader,
        "#include <common>",
        "#include <common>\nuniform float uT; uniform sampler2D uOndas; varying vec2 vFlujo; float red = 0., espuma = 0., canto = 0.; vec2 ola = vec2( 0. );\nuniform sampler2D uFondo, uEspejo; uniform mat4 uEspM, uVP; uniform vec2 uPx; uniform float uHay, uEsp;",
      );
      f = salta
        ? pon(
            f,
            "#include <normal_fragment_maps>",
            /* glsl */ `{ vec3 o = texture2D( uOndas, vec2( vFlujo.x * 2., vFlujo.y * 2.6 - uT * 2.1 ) ).rgb + texture2D( uOndas, vec2( vFlujo.x * 3. + .4, vFlujo.y * 4.1 - uT * 2.9 ) ).rgb - 1.; vec3 mz = normalize( ( viewMatrix * vec4( 1., 0., 0., 0. ) ).xyz ); normal = normalize( normal + mz * o.x * .9 + ( viewMatrix * vec4( 0., 1., 0., 0. ) ).xyz * o.y * .5 ); espuma = clamp( o.z * 1.4 + .3, 0., 1. ); }`,
          )
        : pon(
            f,
            "#include <normal_fragment_maps>",
            /* glsl */ `{ vec2 p = vMundo.xz * 3.1, v = vFlujo * .95; float a = fract( uT * .8 ), b = fract( a + .5 ), k = abs( a * 2. - 1. );
            vec3 o = mix( texture2D( uOndas, p - v * a ).rgb, texture2D( uOndas, p + .37 - v * b ).rgb, k ) * 2. - 1.; vec3 o2 = mix( texture2D( uOndas, p * 2.3 + .7 - v * 1.7 * a ).rgb, texture2D( uOndas, p * 2.3 + .11 - v * 1.7 * b ).rgb, k ) * 2. - 1.;
            vec2 d = vMundo.xz - vec2( ${x.toFixed(4)}, ${z.toFixed(4)} ); float r = length( d ) + 1e-4, w = exp( - r * 9. ), corre = .35 + .65 * min( 1., length( vFlujo ) ); vec2 n = ( o.xy * .15 + o2.xy * .10 ) * corre + d / r * sin( r * 105. - uT * 15. ) * w * .34;
            ola = n; normal = normalize( ( viewMatrix * vec4( - n.x, 1., - n.y, 0. ) ).xyz ); red = ( .5 + .5 * o.z ) * ( .5 + .5 * o2.z ) * 1.6; espuma = smoothstep( .30, .85, exp( - r * r * 420. ) * 1.25 + ( o2.x + o.y ) * .28 * exp( - r * r * 90. ) ); }`,
          );
      f = pon(
        f,
        "#include <opaque_fragment>",
        /* glsl */ `{ float c = saturate( dot( geometryNormal, geometryViewDir ) ), F = .02 + .98 * pow( 1. - c, 5. ), br = dot( reflectedLight.directSpecular, vec3( .33 ) );
          ${salta ? "diffuseColor.a = clamp( .26 + F * .7 + br * .6 + espuma * .38, 0., .92 ); outgoingLight += espuma * ( reflectedLight.indirectDiffuse + reflectedLight.directDiffuse ) * .8;" : "float real = uHay * uEsp; canto = ( .11 + .89 * pow( 1. - c, 3.6 ) ) * real; diffuseColor.a = clamp( mix( .30, .16, uHay ) + F * 1.1 * ( 1. - real ) + br + espuma * .55, 0., .96 ); outgoingLight = ( outgoingLight - reflectedLight.indirectSpecular * real ) * ( 1. + 1.4 * F ) + espuma * vec3( .55, .58, .56 );"} }
        #include <opaque_fragment>`,
      );
      /* de aquí en adelante, en colores de pantalla: el fondo doblado por el agua, el agua encima y el reflejo según el ángulo */
      f = pon(
        f,
        "#include <colorspace_fragment>",
        salta
          ? /* glsl */ `#include <colorspace_fragment>
        if ( uHay > .5 ) gl_FragColor = vec4( mix( texture2D( uFondo, gl_FragCoord.xy / uPx + normal.xy * .012 ).rgb, gl_FragColor.rgb, gl_FragColor.a ), 1. );`
          : /* glsl */ `#include <colorspace_fragment>
        if ( uHay > .5 ) {
          vec3 v = normalize( vMundo - cameraPosition ), d = refract( v, normalize( vec3( - ola.x * .55, 1., - ola.y * .55 ) ), .75 );
          float largo = ${(plano.canal.agua - plano.canal.suelo).toFixed(4)} / max( .3, - d.y );
          vec4 q = uVP * vec4( vMundo + d * largo, 1. );
          /* el agua se come primero el rojo */
          vec3 hondo = texture2D( uFondo, clamp( q.xy / q.w * .5 + .5, .001, .999 ) ).rgb * exp( - largo * vec3( 2.5, .9, 1.4 ) );
          vec3 total = mix( hondo, gl_FragColor.rgb, gl_FragColor.a );
          q = uEspM * vec4( vMundo + vec3( ola.x, 0., ola.y ) * .16, 1. );
          total = mix( total, texture2D( uEspejo, clamp( q.xy / q.w, .002, .998 ) ).rgb, canto * ( 1. - espuma * .7 ) );
          gl_FragColor = vec4( total, 1. );
        }`,
      );
      s.fragmentShader = f;
      conSol(
        s,
        salta
          ? ""
          : "reflectedLight.directDiffuse += directLight.color * red * vec3( .115, .125, .095 ) * saturate( directLight.direction.y * 2. );",
      );
    };
    m.customProgramCacheKey = () => (salta ? "agua-chorro" : "agua");
    return m;
  }
  destruir(): void {
    this.t.dispose();
    this.espejo.destruir();
    this.fondo?.dispose();
    for (const m of this.grupo.children as Mesh<BufferGeometry, MeshStandardMaterial>[]) {
      m.geometry.dispose();
      m.material.dispose();
    }
  }
}
