import {
  Box3,
  type BufferGeometry,
  DoubleSide,
  Float32BufferAttribute,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  Mesh,
  type PerspectiveCamera,
  ShaderMaterial,
  Sphere,
  Vector3,
} from "three";
import { uniformesNubes } from "@motor/nubes";
import { LUZ, aCasa, aLaCalle, afuera, altura, camino, sombra } from "./valle";

/**
 * Las llamas del valle: pastan, levantan la cabeza, miran alrededor y caminan a otra mata. El cuerpo es una sola piel que sigue el espinazo
 * (nada de esferas pegadas), con varias capas de lana encima. Todo el movimiento lo hace el sombreador a partir de cuatro números por animal.
 */

/** Un anillo de la piel: dónde está (de perfil), y su medio alto y medio ancho. */
type Anillo = readonly [x: number, y: number, alto: number, ancho: number];
/** De qué es: 0 lana, 1 pelo corto, 2 ojo y pezuña, 3 manta y borlas. */
type Tipo = 0 | 1 | 2 | 3;
const CUERPO: readonly Anillo[] = [
    [-0.665, 1.0, 0.03, 0.03], [-0.63, 0.99, 0.15, 0.13], [-0.5, 0.98, 0.235, 0.21], [-0.26, 0.955, 0.275, 0.25], [0, 0.94, 0.295, 0.26],
    [0.22, 0.955, 0.295, 0.25], [0.38, 1.0, 0.265, 0.225], [0.49, 1.09, 0.205, 0.18], [0.565, 1.21, 0.155, 0.145], [0.615, 1.35, 0.125, 0.12],
    [0.645, 1.49, 0.105, 0.105], [0.665, 1.62, 0.095, 0.095], [0.695, 1.715, 0.098, 0.09], [0.755, 1.76, 0.098, 0.084], [0.83, 1.762, 0.078, 0.068],
    [0.9, 1.74, 0.056, 0.05], [0.955, 1.722, 0.047, 0.043], [0.985, 1.71, 0.034, 0.032], [0.992, 1.706, 0.004, 0.004],
  ],
  PATA: readonly Anillo[] = [[0, 0.96, 0.15, 0.1], [0.005, 0.76, 0.118, 0.088], [0.01, 0.6, 0.074, 0.064], [0, 0.49, 0.053, 0.05], [0, 0.32, 0.037, 0.036], [0, 0.13, 0.035, 0.034], [0.012, 0.055, 0.046, 0.04], [0.016, 0, 0.05, 0.043]],
  OREJA: readonly Anillo[] = [[0.71, 1.82, 0.024, 0.017], [0.698, 1.875, 0.03, 0.019], [0.7, 1.935, 0.024, 0.015], [0.722, 1.985, 0.004, 0.004]],
  COLA: readonly Anillo[] = [[-0.62, 1.12, 0.05, 0.045], [-0.7, 1.1, 0.075, 0.07], [-0.755, 1.0, 0.08, 0.075], [-0.765, 0.89, 0.045, 0.045], [-0.76, 0.84, 0.005, 0.005]],
  /** de dónde se dobla el cuello */ BASE = [0.42, 0.92] as const,
  /** y la cabeza */ NUCA = [0.68, 1.68] as const,
  suave = (a: number, b: number, v: number): number => {
    const t = Math.min(1, Math.max(0, (v - a) / (b - a)));
    return t * t * (3 - 2 * t);
  };

class Piel {
  readonly pos: number[] = [];
  readonly nor: number[] = [];
  /** tipo, cuello, cabeza, pata */ readonly parte: number[] = [];
  readonly capa: number[] = [];
  readonly I: number[] = [];
  /** Envuelve los anillos. `parte` dice qué es cada punto; `arco`, hasta dónde rodea (la manta no pasa por debajo). */
  piel(A: readonly Anillo[], z: number, gajos: number, parte: (x: number, y: number, t: number) => readonly [Tipo, number, number, number], op: { capa?: number; infla?: number; arco?: number; fino?: number } = {}): void {
    const { infla = 0, arco = Math.PI, fino = 2, capa = 0 } = op,
      R: Anillo[] = [];
    /* anillos intermedios, por una curva que pasa por todos */
    for (let i = 0; i + 1 < A.length; i++)
      for (let k = 0; k < fino; k++) {
        const t = k / fino,
          P = [A[Math.max(0, i - 1)]!, A[i]!, A[i + 1]!, A[Math.min(A.length - 1, i + 2)]!] as const,
          c = (j: 0 | 1 | 2 | 3): number => {
            const [a, b, d, e] = [P[0][j], P[1][j], P[2][j], P[3][j]];
            return b + 0.5 * t * (d - a + t * (2 * a - 5 * b + 4 * d - e + t * (3 * (b - d) + e - a)));
          };
        R.push([c(0), c(1), Math.max(0.003, c(2)), Math.max(0.003, c(3))]);
      }
    R.push(A.at(-1)!);
    const n0 = this.pos.length / 3,
      m = gajos + 1,
      N: Vector3[] = [];
    R.forEach(([x, y, h, w], i) => {
      const a = R[Math.max(0, i - 1)]!,
        b = R[Math.min(R.length - 1, i + 1)]!,
        l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1,
        tx = (b[0] - a[0]) / l,
        ty = (b[1] - a[1]) / l;
      for (let k = 0; k < m; k++) {
        const g = -arco + (2 * arco * k) / gajos,
          u = Math.cos(g) * (h + infla),
          v = Math.sin(g) * (w + infla);
        this.pos.push(x - ty * u, y + tx * u, z + v);
        this.parte.push(...parte(x, y, i / (R.length - 1)));
        this.capa.push(capa);
        N.push(new Vector3());
      }
    });
    const p = (i: number): Vector3 => new Vector3().fromArray(this.pos, (n0 + i) * 3);
    for (let i = 0; i + 1 < R.length; i++)
      for (let k = 0; k < gajos; k++) {
        const [a, b, c, d] = [i * m + k, i * m + k + 1, (i + 1) * m + k + 1, (i + 1) * m + k],
          n = p(c).sub(p(a)).cross(p(d).sub(p(b)));
        /* hacia afuera del espinazo */
        const s = n.dot(p(a).add(p(c)).multiplyScalar(0.5).sub(new Vector3((R[i]![0] + R[i + 1]![0]) / 2, (R[i]![1] + R[i + 1]![1]) / 2, z))) < 0 ? -1 : 1;
        for (const q of [a, b, c, d]) N[q]!.addScaledVector(n, s);
        this.I.push(...[a, b, c, a, c, d].map((q) => q + n0));
      }
    if (arco === Math.PI)
      for (let i = 0; i < R.length; i++) {
        /* la costura de abajo no se nota */
        const s = N[i * m]!.clone().add(N[i * m + gajos]!);
        N[i * m]!.copy(s);
        N[i * m + gajos]!.copy(s);
      }
    for (const n of N) this.nor.push(...n.normalize().toArray());
  }
}

function modelo(capas: number): Piel {
  const q = new Piel(),
    cuello = (x: number, y: number): number => suave(0.33, 0.57, Math.max(x, y > 1.3 ? 1 : 0)),
    cabeza = (x: number, y: number): number => suave(1.6, 1.73, y + Math.max(0, x - 0.72) * 1.4),
    lomo = (x: number, y: number): readonly [Tipo, number, number, number] => [x > 0.79 && y > 1.6 ? 1 : 0, cuello(x, y), cabeza(x, y), 0];
  for (let c = 0; c <= capas; c++) {
    const op = { capa: c / Math.max(1, capas) };
    q.piel(c ? CUERPO.slice(0, 15) : CUERPO, 0, 14, lomo, op);
    q.piel(COLA, 0, 8, () => [0, 0, 0, 5], op);
    for (const l of [-1, 1])
      for (const [i, x] of [0.37, -0.43].entries())
        q.piel((c ? PATA.slice(0, 4) : PATA).map(([a, y, h, w]): Anillo => [x + a, y, h, w]), l * 0.135, 8, (_, y) => [y < 0.045 ? 2 : y < 0.52 ? 1 : 0, 0, 0, 1 + i * 2 + (l > 0 ? 1 : 0)], op);
  }
  for (const l of [-1, 1]) {
    q.piel(OREJA, l * 0.05, 6, () => [1, 1, 1, 6]);
    q.piel([[0.822, 1.782, 0.002, 0.002], [0.829, 1.782, 0.015, 0.012], [0.845, 1.782, 0.015, 0.012], [0.852, 1.782, 0.002, 0.002]], l * 0.0655, 6, () => [2, 1, 1, 0], { fino: 1 });
    q.piel([[0.695, 1.965, 0.003, 0.003], [0.71, 1.965, 0.024, 0.024], [0.735, 1.965, 0.024, 0.024], [0.75, 1.965, 0.003, 0.003]], l * 0.055, 6, () => [3, 1, 1, 6], { fino: 1 });
  }
  q.piel(CUERPO.slice(3, 6), 0, 14, () => [3, 0, 0, 0], { infla: 0.045, arco: 1.9 });
  return q;
}

const GIRA = /* glsl */ `vec2 gira( vec2 v, float a ) { float c = cos( a ), s = sin( a ); return vec2( v.x * c - v.y * s, v.x * s + v.y * c ); }`,
  VERTICE = /* glsl */ `attribute vec4 parte, sitio, gesto, pelo; attribute float capa; varying vec3 vP, vN, vO, vL; varying vec4 vD; uniform float uT; ${GIRA}
    void main() {
      vec3 p = position, n = normal; vO = p; float talla = fract( pelo.w ), adorno = mod( floor( pelo.w ), 2. ), suyo = mod( floor( pelo.w * .5 ) * 1.7, 6.2832 );
      if ( parte.x > 2.5 ) p = mix( vec3( 0., .95, 0. ), p, adorno );
      if ( parte.x < .5 ) p += n * capa * .038 * ( 1. - .55 * parte.y );
      /* respira */
      if ( parte.w < .5 ) p.z *= 1. + .014 * ( 1. - parte.y ) * sin( uT * 1.7 + suyo );
      if ( parte.w > .5 && parte.w < 4.5 ) {
        float tras = step( 2.5, parte.w ), lado = mod( parte.w, 2. ), f = gesto.x + lado * 3.1416 + tras * 4.4, x = mix( .37, - .43, tras ), k = smoothstep( .98, .72, p.y );
        float a = sin( f ) * .40 * gesto.y * k, r = max( 0., cos( f ) ) * .85 * gesto.y * smoothstep( .56, .44, p.y ) * ( tras > .5 ? - 1. : 1. );
        vec2 c = vec2( x, .5 ); p.xy = c + gira( p.xy - c, - r ); n.xy = gira( n.xy, - r );
        c = vec2( x, .92 ); p.xy = c + gira( p.xy - c, a ); n.xy = gira( n.xy, a );
      }
      if ( parte.w > 4.5 && parte.w < 5.5 ) p.z += sin( uT * 2.6 + suyo ) * .5 * pow( max( 0., sin( uT * .43 + suyo * 2. ) ), 6. ) * ( 1.12 - p.y );
      if ( parte.w > 5.5 ) p.x -= ( p.y - 1.82 ) * .9 * pow( max( 0., sin( uT * .9 + suyo * 3. + sign( p.z ) ) ), 24. );
      if ( parte.y > 0. ) {
        float masca = gesto.z * sin( uT * 5.2 + suyo ) * .05, b = ( gesto.z * 1.15 + masca + sin( uT * .5 + suyo ) * .05 ) * parte.z, A = max( .02, gesto.z * 2.42 + .06 * sin( gesto.x * 2. ) * gesto.y );
        vec2 c = vec2( ${NUCA.join(", ")} ); p.xy = c + gira( p.xy - c, b ); n.xy = gira( n.xy, b );
        /* el cuello se dobla en curva desde el pecho, sin quebrarse, y se estira un poco para llegar al pasto */
        c = vec2( ${BASE.join(", ")} ); const vec2 e = vec2( .3237, .9462 ), d = vec2( .9462, - .3237 ); const float L1 = .3; vec2 q = p.xy - c; float u = dot( q, e ), w = dot( q, d ), g = gesto.w * parte.y * smoothstep( .1, .8, u );
        if ( u > 0. ) {
          u *= 1. + .22 * gesto.z; float o = A * min( u / L1, 1. ), R = L1 / A;
          vec2 m = e * ( R * sin( o ) ) + d * ( R * ( 1. - cos( o ) ) ) + max( u - L1, 0. ) * ( e * cos( A ) + d * sin( A ) );
          p.xy = mix( p.xy, c + m + ( d * cos( o ) - e * sin( o ) ) * w, parte.y ); n.xy = gira( n.xy, - o * parte.y );
        }
        p.xz = vec2( c.x, 0. ) + gira( p.xz - vec2( c.x, 0. ), g ); n.xz = gira( n.xz, g );
      }
      p.y += abs( sin( gesto.x ) ) * .018 * gesto.y; p *= talla * 2.;
      float c = cos( sitio.w ), s = sin( sitio.w );
      vP = sitio.xyz + vec3( p.x * c + p.z * s, p.y, p.z * c - p.x * s ); vN = vec3( n.x * c + n.z * s, n.y, n.z * c - n.x * s );
      vL = pelo.rgb; vD = vec4( parte.x, capa, parte.z, suyo ); gl_Position = projectionMatrix * viewMatrix * vec4( vP, 1. );
    }`,
  TROZO = /* glsl */ `varying vec3 vP, vN, vO, vL; varying vec4 vD; ${LUZ}
    vec4 pelaje( vec3 p, vec3 e ) { return texture2D( uFormas, p.zy ) * e.x + texture2D( uFormas, p.xz ) * e.y + texture2D( uFormas, p.xy ) * e.z; }
    void main() {
      vec3 n = normalize( vN ) * ( gl_FrontFacing ? 1. : - 1. ), v = normalize( cameraPosition - vP ), c = vL, e = abs( n ); e /= e.x + e.y + e.z; float brillo = 0., pelusa = 0., ao = .62 + .38 * smoothstep( - .7, .5, n.y );
      if ( vD.x < 1.5 ) {
        /* vellones: mechones que caen, con su sombra entre uno y otro */
        vec3 q = vO * vec3( 1., .62, 1. ); vec4 m = pelaje( q * 1.9 + vD.w, e ), f = pelaje( q * 6.3 + vD.w * 2., e ); float corto = step( .5, vD.x ), hebra = f.b * .6 + f.g * .4, mecha = m.g * .55 + hebra * .45;
        if ( vD.y > 0. && mecha < .30 + vD.y * .42 ) discard;
        /* manchada, o de un solo color, según el animal */
        float mancha = smoothstep( .54, .60, pelaje( vO * .33 + vD.w * 1.7, e ).r ) * step( 3.4, vD.w );
        c = mix( c, c.r > .5 ? vec3( .30, .17, .09 ) : vec3( .80, .76, .68 ), mancha );
        c = mix( c, mix( c, vec3( .80, .72, .58 ), .22 ), smoothstep( .86, .62, vO.y ) * ( 1. - corto ) );
        c *= mix( ( .52 + .85 * mecha ) * ( .70 + .42 * vD.y ), .74 + .4 * hebra, corto );
        c = mix( c, c * .34, max( smoothstep( .90, .96, vO.x ) * vD.z, corto * smoothstep( .16, .05, vO.y ) ) );
        n = normalize( n + ( vec3( m.r, m.b, m.g ) - .5 ) * ( corto > .5 ? .25 : .8 ) ); pelusa = 1. - corto * .7;
      } else if ( vD.x < 2.5 ) { c = vec3( .012, .009, .007 ); brillo = vO.y > 1. ? 1.2 : .1; }
      else {
        /* manta tejida: franjas y rombos de la sierra */
        float x = vO.x * 21. + 40., b = mod( floor( x ), 7. ), d = abs( fract( x ) - .5 ) + abs( fract( vO.z * 14. + vO.y * 6. ) - .5 );
        c = b < 1. ? vec3( .52, .03, .06 ) : b < 2. ? vec3( .78, .42, .03 ) : b < 3. ? vec3( .06, .20, .10 ) : b < 4. ? vec3( .56, .03, .20 ) : b < 5. ? vec3( .05, .10, .30 ) : b < 6. ? vec3( .52, .03, .06 ) : vec3( .74, .66, .52 );
        if ( mod( b, 3. ) < .5 && d < .42 ) c = vec3( .80, .62, .20 );
        if ( vO.y > 1.7 ) c = vec3( .62, .04, .12 ); c *= .8 + .3 * sin( vO.y * 420. );
      }
      float s = bajoSol( vP, n ) * nublado( vP.xz ), canto = pow( 1. - max( 0., dot( n, v ) ), 3. );
      vec3 l = alumbra( c, n, s, ao ) + c * SOL * s * pelusa * canto * ( .2 + .5 * pow( max( 0., dot( - v, haciaSol ) ), 2. ) ) + brillo * SOL * s * pow( max( 0., dot( reflect( - v, n ), haciaSol ) ), 60. );
      gl_FragColor = vec4( aire( l, vP ), 1. );
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`;

interface Llama {
  x: number;
  z: number;
  giro: number;
  fase: number;
  paso: number;
  baja: number;
  mira: number;
  hace: "pasta" | "mira" | "anda";
  /** cuánto le queda haciendo lo mismo */ falta: number;
  /** hacia dónde va, o hacia dónde mira */ meta: [number, number];
  talla: number;
}
const LANAS = [[0.66, 0.54, 0.38], [0.3, 0.165, 0.09], [0.82, 0.77, 0.68], [0.47, 0.3, 0.165], [0.74, 0.66, 0.54]] as const,
  /** centro de cada manada, y cuántas son */ MANADAS = [[-43, -20, 6], [42, 4, 6], [-24, -36, 5], [22, 34, 5], [2, 28, 5]] as const,
  AMPLIO = 7.5,
  libre = (x: number, z: number): boolean => afuera(x, z) > 4 && aLaCalle(x, z) > 2.4 && aCasa(x, z) > 1.6 && Math.abs(z - camino(x)) > 3.4;

class Manada {
  readonly malla: Mesh;
  readonly pisada: Mesh;
  private readonly L: Llama[] = [];
  private readonly sitio: InstancedBufferAttribute;
  private readonly gesto: InstancedBufferAttribute;
  constructor(
    base: BufferGeometry,
    sombra: BufferGeometry,
    [mat, matSombra]: readonly [ShaderMaterial, ShaderMaterial],
    private readonly cx: number,
    private readonly cz: number,
    n: number,
    private readonly azar: () => number,
  ) {
    for (let k = 0; this.L.length < n && k < 200; k++) {
      const [x, z] = this.punto();
      if (!libre(x, z) || this.L.some((o) => Math.hypot(o.x - x, o.z - z) < 2.2)) continue;
      this.L.push({ x, z, giro: azar() * 6.28, fase: azar() * 6, paso: 0, baja: 0, mira: 0, hace: azar() < 0.6 ? "pasta" : "mira", falta: azar() * 8, meta: [0, 0], talla: this.L.length === n - 1 ? 0.62 : 0.88 + azar() * 0.2 });
    }
    const m = this.L.length,
      caja = new Box3();
    for (const x of [-1, 0, 1]) for (const z of [-1, 0, 1]) caja.expandByPoint(new Vector3(cx + x * (AMPLIO + 1.5), altura(cx + x * AMPLIO, cz + z * AMPLIO), cz + z * (AMPLIO + 1.5)));
    caja.min.y -= 0.8;
    caja.max.y += 2.8;
    this.sitio = new InstancedBufferAttribute(new Float32Array(m * 4), 4);
    this.gesto = new InstancedBufferAttribute(new Float32Array(m * 4), 4);
    const pelo = new InstancedBufferAttribute(new Float32Array(this.L.flatMap((l, i) => [...LANAS[Math.floor(azar() * LANAS.length)]!, l.talla / 2 + (i % 3 === 0 ? 1 : 0) + 2 * Math.floor(azar() * 40)])), 4),
      viste = (g: BufferGeometry, q: ShaderMaterial): Mesh => {
        const h = new InstancedBufferGeometry();
        h.setIndex(g.index);
        for (const [k, a] of Object.entries(g.attributes)) h.setAttribute(k, a as Float32BufferAttribute);
        h.setAttribute("sitio", this.sitio);
        h.setAttribute("gesto", this.gesto);
        h.setAttribute("pelo", pelo);
        h.instanceCount = m;
        h.boundingBox = caja;
        h.boundingSphere = caja.getBoundingSphere(new Sphere());
        const o = new Mesh(h, q);
        o.matrixAutoUpdate = false;
        return o;
      };
    this.malla = viste(base, mat);
    this.malla.name = "llamas";
    this.malla.renderOrder = 19;
    this.pisada = viste(sombra, matSombra);
    this.pisada.name = "sombra de las llamas";
    this.pisada.renderOrder = -3;
    this.paso(0);
  }
  private punto(): [number, number] {
    const a = this.azar() * 6.28,
      r = Math.sqrt(this.azar()) * AMPLIO;
    return [this.cx + Math.cos(a) * r, this.cz + Math.sin(a) * r];
  }
  private decidir(l: Llama): void {
    const t = this.azar();
    l.falta = 4 + this.azar() * 9;
    if (l.hace !== "anda" && t < 0.5) {
      const [x, z] = this.punto(),
        d = Math.hypot(x - l.x, z - l.z);
      /* ni muy lejos, ni cruzando a otra, ni por donde no se puede */
      if (d > 1.6 && d < 7 && libre(x, z) && libre((x + l.x) / 2, (z + l.z) / 2) && this.L.every((o) => o === l || Math.hypot(o.x - x, o.z - z) > 1.9)) {
        l.hace = "anda";
        l.meta = [x, z];
        l.falta = 20;
        return;
      }
    }
    l.hace = t < 0.78 ? "pasta" : "mira";
    l.meta = [(this.azar() - 0.5) * 2.2, this.azar()];
    if (l.hace === "mira") l.falta *= 0.6;
  }
  paso(dt: number): void {
    this.L.forEach((l, i) => {
      if ((l.falta -= dt) <= 0) this.decidir(l);
      const anda = l.hace === "anda",
        dx = l.meta[0] - l.x,
        dz = l.meta[1] - l.z;
      let quiere = 0;
      if (anda) {
        const d = Math.hypot(dx, dz);
        if (d < 0.25) l.falta = 0;
        else {
          let g = Math.atan2(-dz, dx) - l.giro;
          g = Math.atan2(Math.sin(g), Math.cos(g));
          l.giro += Math.max(-1, Math.min(1, g * 2)) * dt;
          /* primero se da la vuelta; no camina de lado ni encima de otra */
          quiere = Math.max(0, Math.cos(g)) * (this.L.some((o) => o !== l && Math.hypot(o.x - l.x - dx / d, o.z - l.z - dz / d) < 1.1) ? 0 : 1);
        }
      }
      const k = (s: number): number => 1 - Math.exp(-dt * s);
      l.paso += (quiere - l.paso) * k(3);
      l.baja += ((l.hace === "pasta" ? 1 : 0) - l.baja) * k(1.7);
      l.mira += ((l.hace === "mira" ? l.meta[0] : l.hace === "pasta" ? l.meta[0] * 0.25 : 0) - l.mira) * k(1.4);
      const v = 0.72 * l.talla * l.paso * dt;
      l.x += Math.cos(l.giro) * v;
      l.z -= Math.sin(l.giro) * v;
      l.fase = (l.fase + (v / l.talla) * 4.6) % 6.28319;
      this.sitio.setXYZW(i, l.x, altura(l.x, l.z) - 0.02, l.z, l.giro);
      this.gesto.setXYZW(i, l.fase, l.paso, l.baja, l.mira);
    });
    this.sitio.needsUpdate = this.gesto.needsUpdate = true;
  }
}

export class Llamas {
  readonly manadas: Manada[];
  constructor(hacia: Vector3, ligera: boolean, azar: () => number) {
    const q = modelo(ligera ? 0 : 3),
      g = new InstancedBufferGeometry(),
      s = new InstancedBufferGeometry(),
      uniforms = { ...uniformesNubes(), ...sombra, haciaSol: { value: hacia } };
    g.setAttribute("position", new Float32BufferAttribute(q.pos, 3));
    g.setAttribute("normal", new Float32BufferAttribute(q.nor, 3));
    g.setAttribute("parte", new Float32BufferAttribute(q.parte, 4));
    g.setAttribute("capa", new Float32BufferAttribute(q.capa, 1));
    g.setIndex(q.I);
    s.setAttribute("position", new Float32BufferAttribute([-1, 0, -1, 1, 0, -1, 1, 0, 1, -1, 0, 1], 3));
    s.setIndex([0, 2, 1, 0, 3, 2]);
    const mats = [
      new ShaderMaterial({ uniforms, side: DoubleSide, vertexShader: VERTICE, fragmentShader: TROZO }),
      /* bajo el cuerpo, y corrida hacia donde da el sol */
      new ShaderMaterial({
        uniforms,
        transparent: true,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -2,
        polygonOffsetUnits: -6,
        vertexShader: /* glsl */ `attribute vec4 sitio, pelo; varying vec2 vU; varying vec3 vP; uniform vec3 haciaSol;
          void main() { vU = position.xz; float t = fract( pelo.w ) * 2., c = cos( sitio.w ), s = sin( sitio.w ); vec2 q = vU * vec2( 1.15, .62 ) * t, d = - haciaSol.xz / haciaSol.y; vP = sitio.xyz + vec3( q.x * c + q.y * s, .07, q.y * c - q.x * s ); vP.xz += d * ( .55 + .45 * dot( vU, vec2( c * d.x - s * d.y, s * d.x + c * d.y ) ) ) * t; gl_Position = projectionMatrix * viewMatrix * vec4( vP, 1. ); }`,
        fragmentShader: /* glsl */ `varying vec2 vU; varying vec3 vP; ${LUZ} void main() { float a = smoothstep( 1., .25, length( vU ) ); gl_FragColor = vec4( .012, .022, .02, a * .6 * nublado( vP.xz ) * exp( - distance( cameraPosition, vP ) * .006 ) ); }`,
      }),
    ] as const;
    this.manadas = MANADAS.map(([x, z, n]) => new Manada(g, s, mats, x, z, n, azar));
  }
  /** Solo se mueven las que están en la vista: las demás esperan. */
  paso(dt: number, c: PerspectiveCamera): void {
    if (dt <= 0) return;
    for (const m of this.manadas) if (m.malla.visible && c.position.distanceTo(m.malla.geometry.boundingSphere!.center) < 110) m.paso(dt);
  }
}
