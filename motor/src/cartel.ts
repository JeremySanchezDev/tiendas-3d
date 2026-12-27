import { BufferAttribute, BufferGeometry, CanvasTexture, Mesh, MeshStandardMaterial, SRGBColorSpace } from "three";
import { textoQr } from "./pagos";
import { qr } from "./qr";
export interface Aspecto {
  papel: string;
  tinta: string;
  franja: string;
  enFranja: string;
  fuente: string;
  pesos: [number, number];
}
const W = 384,
  H = 544,
  ANCHO = 0.118,
  ALTO = ANCHO * (H / W),
  CAIDA = 0.24;

/** Tarjeta doblada en carpa para el mostrador, con un QR de verdad: si alguien lo escanea, lee que la tienda es de demostración. */
export async function cartelQr(tienda: string, a: Aspecto, aniso: number): Promise<Mesh> {
  await Promise.all(a.pesos.map((p) => document.fonts.load(`${p} 40px ${a.fuente}`, "Yñ"))).catch(() => undefined);
  const c = document.createElement("canvas");
  c.width = W;
  c.height = H;
  const g = c.getContext("2d", { alpha: false })!,
    [fino, grueso] = a.pesos;
  g.fillStyle = a.papel;
  g.fillRect(0, 0, W, H);
  g.fillStyle = a.franja;
  g.fillRect(0, 0, W, 116);
  g.textAlign = "center";
  const linea = (t: string, y: number, peso: number, tam: number, color: string): void => {
    let k = tam;
    do g.font = `${peso} ${k}px ${a.fuente}`;
    while (g.measureText(t).width > W - 36 && --k > 12);
    g.fillStyle = color;
    g.fillText(t, W / 2, y);
  };
  linea("Paga aquí", 52, grueso, 46, a.enFranja);
  linea("con Yape, Plin o tu banco", 92, fino, 29, a.enFranja);
  const q = qr(textoQr(tienda), 0),
    lado = Math.floor(312 / q.n),
    x0 = Math.round((W - lado * q.n) / 2),
    y0 = 144;
  g.fillStyle = "#101214";
  for (let y = 0; y < q.n; y++)
    for (let x = 0; x < q.n; x++) if (q.lleno(x, y)) g.fillRect(x0 + x * lado, y0 + y * lado, lado, lado);
  linea("Escanéalo con tu billetera", H - 34, fino, 27, a.tinta);
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace;
  t.anisotropy = aniso;
  t.name = "cartel";
  t.onUpdate = () => {
    c.width = c.height = 0;
    t.onUpdate = null;
  };
  // dos hojas unidas arriba, cada una con sus dos caras en el mismo sitio (sin rendija entre ellas); solo la de adelante está impresa
  const y1 = ALTO * Math.cos(CAIDA),
    z1 = ALTO * Math.sin(CAIDA),
    h = ANCHO / 2,
    P: number[] = [],
    N: number[] = [],
    U: number[] = [],
    I: number[] = [],
    papel = [0.5, 0.02],
    hoja = (s: number, fuera: boolean, impresa: boolean): void => {
      const k = P.length / 3,
        m = fuera ? s : -s,
        ny = Math.sin(CAIDA) * (fuera ? 1 : -1),
        nz = Math.cos(CAIDA) * m;
      for (const [x, v] of [
        [-m, 0],
        [m, 0],
        [m, 1],
        [-m, 1],
      ] as const) {
        P.push(x * h, y1 * v, s * z1 * (1 - v));
        N.push(0, ny, nz);
        U.push(...(impresa ? [(x * m + 1) / 2, v] : papel));
      }
      I.push(k, k + 1, k + 2, k, k + 2, k + 3);
    };
  hoja(1, true, true);
  hoja(1, false, false);
  hoja(-1, true, false);
  hoja(-1, false, false);
  const b = new BufferGeometry();
  b.setAttribute("position", new BufferAttribute(new Float32Array(P), 3));
  b.setAttribute("normal", new BufferAttribute(new Float32Array(N), 3));
  b.setAttribute("uv", new BufferAttribute(new Float32Array(U), 2));
  b.setIndex(I);
  const m = new Mesh(b, new MeshStandardMaterial({ map: t, roughness: 0.5 }));
  m.name = "cartel";
  m.castShadow = m.receiveShadow = true;
  m.renderOrder = 1;
  return m;
}
/** Lo apoya en el mostrador. `giro` 0 mira hacia +z. */
export function apoyar(m: Mesh, x: number, y: number, z: number, giro: number): Mesh {
  m.position.set(x, y, z);
  m.rotation.y = giro;
  m.updateMatrix();
  m.matrixAutoUpdate = false;
  return m;
}
