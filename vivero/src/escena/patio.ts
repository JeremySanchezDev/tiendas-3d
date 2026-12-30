import {
  BackSide,
  BoxGeometry,
  BufferAttribute,
  BufferGeometry,
  CanvasTexture,
  Group,
  Mesh,
  MeshStandardMaterial,
  PlaneGeometry,
  type Scene,
  ShaderMaterial,
  SphereGeometry,
  SRGBColorSpace,
  type Texture,
  Vector3,
} from "three";
import { efectos } from "@motor/calidad";
import { GRANO, reloj } from "@motor/materiales";
import { NUBES, uniformesNubes } from "@motor/nubes";
import { crearParedes } from "./paredes";
import { type Muros, PANO } from "./muros";
import { crearPortada } from "./portada";
import { JAMBA, Reja } from "./reja";
import { ALTO_MURO, ALTO_PUERTA, HUECOS, COPIAS, levantar, MEDIA_ZONA, CANAL, MUDANZAS, QUITADOS, seMuda, ZONAS, plano } from "../datos/plano";

type Vertice = number[];
/** Recorta un polígono y deja el lado donde `v[eje] * signo <= limite * signo`. */
export function recorte(pol: Vertice[], eje: number, limite: number, signo: number): Vertice[] {
  const sale: Vertice[] = [];
  pol.forEach((a, i) => {
    const b = pol[(i + 1) % pol.length]!,
      da = (a[eje]! - limite) * signo,
      db = (b[eje]! - limite) * signo;
    if (da <= 0) sale.push(a);
    if (da * db < 0) sale.push(a.map((v, k) => v + (b[k]! - v) * (da / (da - db))));
  });
  return sale;
}

type Caja = (typeof HUECOS)[number];
/** Ajusta una malla horneada: levanta el techo, muda las mesas y el canal, quita el macetón que estorba y abre los pasos. */
export function abrirPorton(geo: BufferGeometry, quita: readonly (Caja & { y0?: number; y1?: number })[] = [], conCanal = true): BufferGeometry {
  const CORTES: readonly (Caja & { y0?: number; y1?: number })[] = [...HUECOS, ...quita],
    g = geo.index ? geo.toNonIndexed() : geo,
    /* la posición va primero: x, y, z son las columnas 0, 1 y 2 */
    orden = ["position", ...Object.keys(g.attributes).filter((n) => n !== "position")],
    anchos = orden.map((n) => g.attributes[n]!.itemSize),
    /** en qué columna empieza la normal */ N = orden.includes("normal") ? anchos.slice(0, orden.indexOf("normal")).reduce((s, w) => s + w, 0) : 0,
    datos: number[][] = orden.map(() => []),
    vertice = (i: number): Vertice =>
      orden.flatMap((n, j) => Array.from({ length: anchos[j]! }, (_, k) => g.attributes[n]!.getComponent(i, k))),
    poner = (v: Vertice): void => {
      let o = 0;
      anchos.forEach((w, j) => {
        for (let k = 0; k < w; k++) datos[j]!.push(j === 0 && k === 1 ? levantar(v[o++]!) : v[o++]!);
      });
    };
  /* solo se toca lo que hace falta */
  g.computeBoundingBox();
  let cambio = levantar(g.boundingBox!.max.y) > g.boundingBox!.max.y;
  /** Pone lo que queda de un polígono al restarle las cajas desde la `n`. */
  const restar = (pol: Vertice[], n: number): void => {
    const c = CORTES[n];
    if (!c) {
      for (let k = 1; k + 1 < pol.length; k++) [pol[0]!, pol[k]!, pol[k + 1]!].forEach(poner);
      return;
    }
    const lim: [number, number, number][] = [
        [0, c.x0, -1],
        [0, c.x1, 1],
        [2, c.z0, -1],
        [2, c.z1, 1],
        [1, c.y0 ?? 0.01, -1],
        [1, c.y1 ?? ALTO_PUERTA, 1],
      ],
      toca = lim.every(([eje, v, s]) => pol.some((p) => (p[eje]! - v) * s < 0));
    if (!toca) return restar(pol, n + 1);
    cambio = true;
    let dentro = pol;
    for (const [eje, v, s] of lim) {
      const fuera = recorte(dentro, eje, v, -s);
      if (fuera.length > 2) restar(fuera, n + 1);
      dentro = recorte(dentro, eje, v, s);
    }
  };
  for (let i = 0; i < g.attributes.position!.count; i += 3) {
    let t = [vertice(i), vertice(i + 1), vertice(i + 2)];
    const todos = (f: (x: number, y: number, z: number) => boolean): boolean => t.every((v) => f(v[0]!, v[1]!, v[2]!));
    if (QUITADOS.some((m) => todos((x, y, z) => y < 1.3 && Math.hypot(x - m.x, z - m.z) < m.radio + 0.07))) {
      cambio = true;
      continue;
    }
    const K = CANAL.caja;
    if (conCanal && todos((x, y, z) => y < 1.8 && x > K.x0 && x < K.x1 && z > K.z0 && z < K.z1)) {
      cambio = true;
      const { x: mx, y: my, z: mz } = CANAL.mueve;
      for (const v of t) {
        const w = [...v];
        [w[0], w[1], w[2]] = [v[2]! + mx, v[1]! + my, mz - v[0]!];
        if (N > 0) [w[N], w[N + 2]] = [v[N + 2]!, -v[N]!];
        poner(w);
      }
      continue;
    }
    /* lo que se repite; el piso no, que ya está */
    for (const c of COPIAS)
      if (t.some((v) => v[1]! > 0.012) && todos((x, y, z) => seMuda(c, x, y, z))) {
        cambio = true;
        t.forEach((v) => poner(v.map((n, k) => (k === 0 ? n + c.dx : k === 2 ? n + c.dz : n))));
      }
    const m = MUDANZAS.find((c) => todos((x, y, z) => seMuda(c, x, y, z)));
    if (m) {
      cambio = true;
      t = t.map((v) => v.map((n, k) => (k === 0 ? n + m.dx : k === 1 ? n + (m.dy ?? 0) : k === 2 ? n + m.dz : n)));
      t.forEach(poner);
    } else restar(t, 0);
  }
  if (!cambio) return geo;
  const nueva = new BufferGeometry();
  orden.forEach((n, j) => nueva.setAttribute(n, new BufferAttribute(new Float32Array(datos[j]!), anchos[j]!)));
  return nueva;
}

/**
 * El piso trae su luz horneada con las mesas en su sitio de antes: al mudarlas quedan huellas negras. Junto a las paredes toma la luz del pasillo,
 * y en la sala de la Costa, que estaba bajo las terrazas, la del piso justo antes de llegar.
 */
export function borrarHuellas(geo: BufferGeometry): BufferGeometry {
  const g = geo.index ? geo.toNonIndexed() : geo,
    nombres = Object.keys(g.attributes),
    anchos = nombres.map((n) => g.attributes[n]!.itemSize),
    en = (n: string): number => anchos.slice(0, nombres.indexOf(n)).reduce((s, w) => s + w, 0),
    P = en("position"),
    L = en("uv1"),
    BORDE = 4.8,
    PASO = 13.6,
    datos: number[][] = nombres.map(() => []);
  for (let i = 0; i < g.attributes.position!.count; i += 3) {
    let quedan = [
      [0, 1, 2].map((k): Vertice => nombres.flatMap((n, j) => Array.from({ length: anchos[j]! }, (_, c) => g.attributes[n]!.getComponent(i + k, c)))),
    ];
    if (quedan[0]!.every((v) => v[P + 1]! < 0.01)) {
      for (const [eje, v] of [[0, -8], [0, 9.4], [2, -BORDE], [2, BORDE], [0, PASO]] as const)
        quedan = quedan.flatMap((p) => [recorte(p, P + eje, v, 1), recorte(p, P + eje, v, -1)]).filter((p) => p.length > 2);
      /* cuánto cambia la luz al avanzar en z: el mapa del piso es una planta a escala */
      const t = quedan.flat(),
        lejos = t.reduce((m, v) => (Math.abs(v[P + 2]! - t[0]![P + 2]!) > Math.abs(m[P + 2]! - t[0]![P + 2]!) ? v : m), t[0]!),
        paso = (lejos[L + 1]! - t[0]![L + 1]!) / (lejos[P + 2]! - t[0]![P + 2]! || 1),
        otro = t.reduce((m, v) => (Math.abs(v[P]! - t[0]![P]!) > Math.abs(m[P]! - t[0]![P]!) ? v : m), t[0]!),
        pasoX = (otro[L]! - t[0]![L]!) / (otro[P]! - t[0]![P]! || 1);
      for (const p of quedan) {
        const x = p.reduce((s, v) => s + v[P]!, 0) / p.length,
          z = p.reduce((s, v) => s + v[P + 2]!, 0) / p.length;
        if (((x > -8 && x < 9.4) || x > PASO) && Math.abs(z) > BORDE)
          for (const v of p) v[L + 1]! += (Math.sign(z) * BORDE - v[P + 2]!) * paso;
        if (x > PASO) for (const v of p) v[L]! += (PASO - v[P]!) * pasoX;
      }
    }
    for (const p of quedan)
      for (let k = 1; k + 1 < p.length; k++)
        for (const v of [p[0]!, p[k]!, p[k + 1]!]) {
          let o = 0;
          anchos.forEach((w, j) => {
            for (let c = 0; c < w; c++) datos[j]!.push(v[o++]!);
          });
        }
  }
  const nueva = new BufferGeometry();
  nombres.forEach((n, j) => nueva.setAttribute(n, new BufferAttribute(new Float32Array(datos[j]!), anchos[j]!)));
  return nueva;
}

/** Cielo con nubes de ruido: una cúpula por fuera del vivero, que se ve desde los patios. */
function cielo(escena: Scene): void {
  const m = new Mesh(
    new SphereGeometry(38, 32, 16),
    new ShaderMaterial({
      /* el sol se pinta por donde llega la luz que hace las sombras */
      uniforms: { ...uniformesNubes(), haciaSol: { value: new Vector3(...plano.sol).normalize().negate() } },
      side: BackSide,
      depthWrite: false,
      toneMapped: false,
      vertexShader: /* glsl */ `varying vec3 vP; void main() { vec4 p = modelMatrix * vec4( position, 1. ); vP = p.xyz; gl_Position = ( projectionMatrix * viewMatrix * p ).xyww; }`,
      fragmentShader: /* glsl */ `varying vec3 vP; uniform vec3 haciaSol;
        ${NUBES}
        void main() {
          vec3 d = normalize( vP - cameraPosition ), col = min( fondo( d, haciaSol ), vec3( 1. ) );
          gl_FragColor = vec4( col, 1. );
          #include <colorspace_fragment>
        }`,
    }),
  );
  m.position.set(4, -1, 0);
  /* al final de lo opaco: solo se calculan los puntos de cielo que nada tapa */ m.renderOrder = 30;
  m.frustumCulled = false;
  escena.add(m);
}

/** Bruma baja: tres velos de ruido que derivan; juntos se ven con cuerpo. */
function bruma(g: Group, cuanta: number): void {
  const geo = new PlaneGeometry(12.6, 2 * MEDIA_ZONA - 0.1).rotateX(-Math.PI / 2);
  [0.18, 0.42, 0.7].forEach((y, i) => {
    const m = new Mesh(
      geo,
      new ShaderMaterial({
        uniforms: { uT: reloj.uT, uFx: efectos, cuanta: { value: cuanta * (1 - i * 0.25) }, fase: { value: i * 7.3 } },
        transparent: true,
        depthWrite: false,
        vertexShader: /* glsl */ `varying vec2 vU; varying vec3 vP; void main() { vU = uv; vec4 p = modelMatrix * vec4( position, 1. ); vP = p.xyz; gl_Position = projectionMatrix * viewMatrix * p; }`,
        fragmentShader: /* glsl */ `varying vec2 vU; varying vec3 vP; uniform float uT, uFx, cuanta, fase;
          ${GRANO}
          void main() {
            if ( uFx < .5 ) discard;
            vec2 p = vP.xz * .55 + vec2( uT * .06 + fase, uT * .025 );
            /* cada octava va girada: así no se ven las casillas del ruido */
            mat2 r = mat2( .8, .6, -.6, .8 ); p = r * p; float n = grano( p ) * .5 + grano( r * p * 2.1 - uT * .04 ) * .32 + grano( r * r * p * 4.3 ) * .18, borde = smoothstep( 0., .16, vU.x ) * smoothstep( 0., .1, 1. - vU.x ) * smoothstep( 0., .1, vU.y ) * smoothstep( 0., .1, 1. - vU.y );
            float lejos = smoothstep( 1., 4., distance( cameraPosition, vP ) );
            gl_FragColor = vec4( .86, .9, .92, smoothstep( .2, 1., n ) * cuanta * borde * lejos );
            #include <colorspace_fragment>
          }`,
      }),
    );
    m.position.set(-0.6, y, 0);
    g.add(m);
  });
}

/** Cada zona con sus paredes, su piso y un arco con su nombre y color. */
export function crearEntradas(escena: Scene, tex: Record<string, Texture>, muros: Muros["de"]): Reja[] {
  const rejas: Reja[] = [];
  const tierra = tex.suelo_huerto_albedo!,
    ladrillo = tex.ladrillo_albedo!,
    poste = new MeshStandardMaterial({ map: tex.madera_albedo!, roughness: 0.8 }),
    losa = new MeshStandardMaterial({ map: tex.roca_albedo!, roughness: 0.9 });
  cielo(escena);
  crearPortada(escena, muros.costa, tex);
  crearParedes(escena, tex);
  for (const zona of ZONAS) {
    const { id, nombre, color, puerta, giro } = zona,
      pared = muros[id],
      pintura = new MeshStandardMaterial({ color, roughness: 0.7 }),
      propio = new Group(),
      arco = new Group();
    propio.position.set(zona.x, 0, zona.z);
    propio.rotation.y = giro;
    arco.position.set(puerta.x, 0, puerta.z);
    arco.rotation.y = giro;
    const caja = (g: Group, m: MeshStandardMaterial, w: number, h: number, d: number, x: number, y: number, z: number): void => {
        const geo = new BoxGeometry(w, h, d),
          uv = geo.attributes.uv!;
        if (m === pared)
          for (let i = 0; i < uv.count; i++) uv.setXY(i, (uv.getX(i) * Math.max(w, d)) / PANO, (uv.getY(i) * h) / PANO);
        if (m === losa) for (let i = 0, p = geo.attributes.position!; i < uv.count; i++) uv.setXY(i, p.getZ(i) / 0.9, (p.getX(i) + p.getY(i)) / 0.9);
        const c = new Mesh(geo, m);
        c.position.set(x, y, z);
        c.castShadow = c.receiveShadow = true;
        g.add(c);
      },
      piso = (map: Texture, x0: number, x1: number, ancho: number, y: number, tesela: number): void => {
        const w = x1 - x0,
          geo = new PlaneGeometry(w, ancho).rotateX(-Math.PI / 2),
          uv = geo.attributes.uv!;
        for (let i = 0; i < uv.count; i++) uv.setXY(i, (uv.getX(i) * w) / tesela, (uv.getY(i) * ancho) / tesela);
        const m = new Mesh(geo, new MeshStandardMaterial({ map, roughness: 1 }));
        m.position.set((x0 + x1) / 2, y, 0);
        m.receiveShadow = true;
        propio.add(m);
      };
    bruma(propio, { costa: 0.06, sierra: 0.15, selva: 0.13 }[id]);
    /* la pared del vivero queda en x = -7.4 de la zona */
    piso(tierra, -7.4, 6.2, 2 * MEDIA_ZONA, id === "costa" ? -1.35 : -0.22, 1.6);
    piso(ladrillo, -7.4, -5.9, 2 * MEDIA_ZONA, 0.03, 1.2);
    /* los muros nacen de la cara de afuera del vivero, que ahí es maciza, y se cierran en el fondo sin cruzarse */
    const [x0, x1, H] = [-7.3, 6.08, ALTO_MURO];
    for (const l of [-1, 1]) {
      caja(propio, pared, x1 - x0, H, 0.24, (x0 + x1) / 2, H / 2, l * (MEDIA_ZONA + 0.12));
      caja(propio, pintura, x1 - x0, 0.14, 0.32, (x0 + x1) / 2, H + 0.07, l * (MEDIA_ZONA + 0.12));
    }
    caja(propio, pared, 0.24, H, 2 * MEDIA_ZONA + 0.48, x1 + 0.12, H / 2, 0);
    caja(propio, pintura, 0.32, 0.14, 2 * MEDIA_ZONA + 0.56, x1 + 0.12, H + 0.071, 0);
    const medio = puerta.ancho / 2;
    for (const l of [-1, 1]) {
      /* abraza el canto de la pared: si las dos caras quedan en el mismo plano, se ven rayas */
      caja(arco, poste, 0.3, ALTO_PUERTA - 0.05, 0.2, 0.015, (ALTO_PUERTA - 0.05) / 2, l * (medio - JAMBA + 0.1));
      caja(arco, pintura, 0.324, 0.34, 0.224, 0.015, 0.17, l * (medio - JAMBA + 0.1));
    }
    /* el dintel baja un poco del borde de la pared, por lo mismo */
    caja(arco, pintura, 0.36, 0.2, puerta.ancho + 0.5, 0.015, ALTO_PUERTA + 0.04, 0);
    /* una losa tapa la junta entre el piso de la tienda y el de la zona */
    caja(arco, losa, 0.5, 0.08, 2 * (medio - JAMBA), -0.02, 0.004, 0);
    const lienzo = document.createElement("canvas");
    lienzo.width = 512;
    lienzo.height = 144;
    const c = lienzo.getContext("2d")!;
    c.fillStyle = color;
    c.fillRect(0, 0, 512, 144);
    c.strokeStyle = "#fff7e6";
    c.lineWidth = 10;
    c.strokeRect(12, 12, 488, 120);
    c.fillStyle = "#fff7e6";
    c.font = "800 84px sans-serif";
    c.textAlign = "center";
    c.textBaseline = "middle";
    c.fillText(nombre, 256, 78);
    const map = new CanvasTexture(lienzo);
    map.colorSpace = SRGBColorSpace;
    const letrero = new Mesh(new PlaneGeometry(2.1, 0.59), new MeshStandardMaterial({ map, roughness: 0.6 }));
    letrero.rotation.y = -Math.PI / 2;
    /* una tabla con cuerpo, clavada al dintel */
    const frente = -0.11;
    letrero.position.set(frente, ALTO_PUERTA + 0.45, 0);
    caja(arco, pintura, 0.045, 0.62, 2.14, frente + 0.0235, ALTO_PUERTA + 0.45, 0);
    arco.add(letrero);
    /* cerrada hasta que haya un pedido de esta zona */
    const reja = new Reja(zona);
    arco.add(reja.grupo);
    rejas.push(reja);
    escena.add(propio, arco);
  }
  return rejas;
}
