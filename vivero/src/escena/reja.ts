import {
  BoxGeometry,
  type BufferGeometry,
  CanvasTexture,
  Color,
  ConeGeometry,
  CylinderGeometry,
  ExtrudeGeometry,
  Float32BufferAttribute,
  Group,
  Mesh,
  MeshStandardMaterial,
  Path,
  Shape,
  SRGBColorSpace,
  TorusGeometry,
} from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { ALTO_PUERTA, type ZONAS } from "../datos/plano";

type Zona = (typeof ZONAS)[number];
/** Cuánto entra cada poste en el paso: tapa el canto de la pared. */
export const JAMBA = 0.1;
/** hasta dónde se abre cada hoja, y a cuántos metros de quien llega empieza a abrirse */
export const ABIERTA = 2.06,
  LLEGA = 4.2;
/** alto en las bisagras y en el medio: la curva baja hacia el centro, donde cuelga el letrero */
const [ALTO, BAJO] = [2.24, 1.84],
  BANDA = [0.94, 1.3] as const;

/** El dibujo de hierro de cada tierra, en una casilla de 1 × 1 centrada: pez de la costa, cruz escalonada de la sierra, rombo de la selva. */
const DIBUJO: Record<Zona["id"], () => Shape> = {
  costa: () =>
    figura([[-0.46, 0], [-0.24, 0.2], [0.02, 0.26], [0.2, 0.1], [0.44, 0.26], [0.36, 0], [0.44, -0.26], [0.2, -0.1], [0.02, -0.26], [-0.24, -0.2]], [[-0.26, 0.03], [-0.2, 0.09], [-0.14, 0.03], [-0.2, -0.03]]),
  sierra: () =>
    figura(
      [0, 1, 2, 3].flatMap((k) => {
        const [c, s] = [[1, 0, -1, 0][k]!, [0, 1, 0, -1][k]!];
        return ([[0.42, -0.14], [0.42, 0.14], [0.28, 0.14], [0.28, 0.28], [0.14, 0.28]] as const).map(([x, y]): [number, number] => [x * c - y * s, x * s + y * c]);
      }),
      [[-0.1, -0.1], [-0.1, 0.1], [0.1, 0.1], [0.1, -0.1]],
    ),
  selva: () => figura([[-0.48, 0], [0, 0.44], [0.48, 0], [0, -0.44]], [[-0.26, 0], [0, -0.24], [0.26, 0], [0, 0.24]]),
};
function figura(borde: readonly (readonly [number, number])[], hueco: readonly (readonly [number, number])[]): Shape {
  const traza = <T extends Path>(t: T, L: readonly (readonly [number, number])[]): T => {
      L.forEach(([x, y], i) => (i ? t.lineTo(x, y) : t.moveTo(x, y)));
      t.closePath();
      return t;
    },
    s = traza(new Shape(), borde);
  s.holes.push(traza(new Path(), hueco));
  return s;
}

/** Una hoja: nace en su bisagra y corre `largo` metros por +z. Es igual por los dos lados, así que girada media vuelta sirve para la otra. */
export function hoja(largo: number, id: Zona["id"], color: string): BufferGeometry {
  const hierro = new Color("#2b2d2e"),
    tinte = new Color(color),
    L: BufferGeometry[] = [],
    pon = (g: BufferGeometry, c: Color): void => {
      const n = g.index ? g.toNonIndexed() : g,
        q = n.attributes.position!.count;
      n.deleteAttribute("uv");
      n.setAttribute("color", new Float32BufferAttribute(Array.from({ length: q }, () => [c.r, c.g, c.b]).flat(), 3));
      L.push(n);
    },
    caja = (x: number, y0: number, y1: number, z0: number, z1: number, c = hierro): void =>
      pon(new BoxGeometry(x, y1 - y0, z1 - z0).translate(0, (y0 + y1) / 2, (z0 + z1) / 2), c),
    cima = (z: number): number => BAJO + (ALTO - BAJO) * (1 - Math.sin(((z / largo) * Math.PI) / 2)),
    PIE = 0.1;
  /* parantes y travesaños */
  caja(0.05, PIE, ALTO + 0.02, 0, 0.05);
  caja(0.044, PIE, BAJO + 0.02, largo - 0.044, largo);
  for (const y of [PIE, ...BANDA]) caja(0.036, y, y + 0.036, 0.05, largo - 0.044);
  /* el travesaño de arriba sigue la curva */
  const T = 10,
    paso = (largo - 0.09) / T;
  for (let i = 0; i < T; i++) {
    const z0 = 0.045 + i * paso,
      dy = cima(z0 + paso) - cima(z0);
    pon(new BoxGeometry(0.036, 0.036, Math.hypot(paso, dy) + 0.01).rotateX(-Math.atan2(dy, paso)).translate(0, cima(z0 + paso / 2), z0 + paso / 2), hierro);
  }
  /* barrotes con su punta, cortados por la banda del dibujo; abajo van el doble */
  const n = Math.round(largo / 0.13),
    vara = (y0: number, y1: number, z: number, r: number): void => pon(new CylinderGeometry(r, r, y1 - y0, 6, 1, true).translate(0, (y0 + y1) / 2, z), hierro),
    punta = (y: number, z: number): void => pon(new ConeGeometry(0.024, 0.09, 6).translate(0, y + 0.045, z), tinte);
  for (let i = 1; i < n; i++) {
    const z = (i / n) * largo,
      y = cima(z) + 0.06;
    vara(PIE, BANDA[0], z, 0.011);
    vara(BANDA[1], y, z, 0.011);
    punta(y, z);
  }
  for (let i = 0; i < n; i++) {
    const z = ((i + 0.5) / n) * largo;
    if (z < 0.06 || z > largo - 0.06) continue;
    vara(PIE, 0.52, z, 0.008);
    punta(0.5, z);
  }
  /* la banda con el dibujo de la tierra */
  const alto = BANDA[1] - BANDA[0] - 0.036,
    k = Math.floor((largo - 0.1) / (alto * 1.12)),
    ancho = (largo - 0.094) / k;
  for (let i = 0; i < k; i++)
    pon(
      new ExtrudeGeometry(DIBUJO[id](), { depth: 0.05, bevelEnabled: false })
        .translate(0, 0, -0.025)
        .scale(alto, alto * 1.1, 0.4)
        .rotateY(-Math.PI / 2)
        .translate(0, (BANDA[0] + 0.036 + BANDA[1]) / 2, 0.05 + (i + 0.5) * ancho),
      tinte,
    );
  /* bisagras, y la chapa con su argolla donde se juntan */
  for (const y of [0.34, 1.72]) pon(new CylinderGeometry(0.03, 0.03, 0.12, 10).translate(0, y, 0), hierro);
  caja(0.06, 1.03, 1.21, largo - 0.1, largo - 0.004);
  for (const l of [-1, 1]) pon(new TorusGeometry(0.042, 0.008, 6, 16).rotateY(Math.PI / 2).translate(l * 0.042, 1.08, largo - 0.055), tinte);
  return mergeGeometries(L);
}

function tabla(texto: string, color: string): CanvasTexture {
  const l = document.createElement("canvas");
  l.width = 512;
  l.height = 144;
  const c = l.getContext("2d")!;
  c.fillStyle = "#fff7e6";
  c.fillRect(0, 0, 512, 144);
  c.strokeStyle = c.fillStyle = color;
  c.lineWidth = 8;
  c.strokeRect(11, 11, 490, 122);
  c.font = "800 74px sans-serif";
  c.textAlign = "center";
  c.textBaseline = "middle";
  c.fillText(texto, 256, 77);
  const t = new CanvasTexture(l);
  t.colorSpace = SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

/** La entrada de una zona: dos hojas de hierro que pesan, y un letrero colgado que da la vuelta. En las medidas del arco: la zona queda hacia +x. */
export class Reja {
  readonly grupo = new Group();
  /** abierta para quien trae un pedido de esta zona */ libre = false;
  private readonly hojas: Mesh[];
  private readonly letrero: Mesh;
  private readonly textos: [CanvasTexture, CanvasTexture];
  /** cada hoja: su giro y su velocidad */ private readonly g = [0, 0];
  private readonly v = [0, 0];
  private pide = false;
  private espera = 0;
  /** la vuelta del letrero, de 0 a 1 */ private vuelta = 1;

  constructor(readonly zona: Zona) {
    const medio = zona.puerta.ancho / 2 - JAMBA,
      hierro = new MeshStandardMaterial({ vertexColors: true, roughness: 0.5, metalness: 0.15 }),
      geo = hoja(medio - 0.045, zona.id, zona.color);
    this.hojas = [-1, 1].map((l) => {
      const m = new Mesh(geo, hierro);
      m.position.set(0.17, 0, l * (medio - 0.035));
      m.castShadow = m.receiveShadow = true;
      this.grupo.add(m);
      return m;
    });
    this.textos = [tabla("CERRADO", zona.color), tabla("ABIERTO", zona.color)];
    const cadenas = [-0.4, 0.4].map((z) => new CylinderGeometry(0.007, 0.007, 0.16, 5).translate(0, 0.21, z));
    this.letrero = new Mesh(new BoxGeometry(1, 0.281, 0.03).rotateY(-Math.PI / 2), new MeshStandardMaterial({ map: this.textos[0], roughness: 0.7 }));
    this.letrero.add(new Mesh(mergeGeometries(cadenas), new MeshStandardMaterial({ color: "#2b2d2e", roughness: 0.6 })));
    this.letrero.position.set(-0.03, ALTO_PUERTA - 0.34, 0);
    this.letrero.castShadow = true;
    this.grupo.add(this.letrero);
    this.colocar();
  }
  /** ya se puede pasar sin tocar las hojas */
  get paso(): boolean {
    return Math.min(this.g[0]!, this.g[1]!) > ABIERTA * 0.55;
  }
  /** Mueve las hojas hacia donde toca. `cerca`: quien visita está llegando o ya entró. Devuelve si algo se movió. */
  mover(dt: number, cerca: boolean, quieto: boolean, suena: (abre: boolean, fin: boolean) => void): boolean {
    const abre = this.libre && cerca;
    if (abre !== this.pide) {
      this.pide = abre;
      this.espera = 0;
      suena(abre, false);
    }
    const texto = this.textos[this.libre ? 1 : 0],
      mat = this.letrero.material as MeshStandardMaterial;
    let mueve = false;
    if (mat.map !== texto && this.vuelta >= 1) this.vuelta = 0;
    if (this.vuelta < 1) {
      this.vuelta = Math.min(1, this.vuelta + dt / (quieto ? 0.05 : 0.9));
      if (this.vuelta > 0.25) mat.map = texto;
      mueve = true;
    }
    this.espera += dt;
    const meta = abre ? ABIERTA : 0;
    for (let i = 0; i < 2; i++) {
      if (quieto) {
        if (this.g[i] !== meta) mueve = true;
        this.g[i] = meta;
        this.v[i] = 0;
        continue;
      }
      if (this.g[i] === meta && this.v[i] === 0) continue;
      /* una arranca un poco después que la otra */
      if (this.espera < i * 0.14) continue;
      mueve = true;
      const h = Math.min(dt, 0.04);
      this.v[i] = this.v[i]! + (11 * (meta - this.g[i]!) - 5 * this.v[i]!) * h;
      this.g[i] = this.g[i]! + this.v[i]! * h;
      if (this.g[i]! < 0) {
        /* las hojas topan entre sí y rebotan un poco */
        if (this.v[i]! < -0.12) suena(false, true);
        this.g[i] = 0;
        this.v[i] = -this.v[i]! * 0.22;
      }
      if (Math.abs(meta - this.g[i]!) < 0.002 && Math.abs(this.v[i]!) < 0.01) {
        this.g[i] = meta;
        this.v[i] = 0;
      }
    }
    if (mueve) this.colocar();
    return mueve;
  }
  private colocar(): void {
    /* la de -z nace mirando a +z; la otra es la misma, girada media vuelta */
    this.hojas[0]!.rotation.y = this.g[0]!;
    this.hojas[1]!.rotation.y = Math.PI - this.g[1]!;
    const t = this.vuelta;
    this.letrero.rotation.y = 2 * Math.PI * t * t * (3 - 2 * t);
  }
}
