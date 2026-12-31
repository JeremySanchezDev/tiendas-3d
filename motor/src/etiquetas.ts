import {
  BufferGeometry,
  CanvasTexture,
  Float32BufferAttribute,
  Mesh,
  MeshStandardMaterial,
  type PerspectiveCamera,
  type Ray,
  SRGBColorSpace,
  Vector2,
  Vector3,
} from "three";
import { qr } from "./qr";

/** Dónde está la etiqueta de un producto dentro del lienzo de los rótulos, de 0 a 1. */
export interface Celda {
  id: string;
  x: number;
  y: number;
  ancho: number;
  alto: number;
}
const POR_FILA = 6,
  /** puntos por lado que ocupa el código más grande, con su margen blanco */ LADO = 45,
  AIRE = 0.007,
  GRUESO = 0.004,
  /** lo que la placa asoma alrededor */ BORDE = 0.0035;

/** Las cuatro esquinas de cada etiqueta: abajo izquierda, abajo derecha, arriba derecha, arriba izquierda. */
export function esquinas(geo: BufferGeometry, celdas: readonly Celda[]): { id: string; P: Vector3[] }[] {
  const pos = geo.getAttribute("position"),
    uv = geo.getAttribute("uv"),
    ix = geo.index,
    n = ix ? ix.count : pos.count,
    v = (k: number): number => (ix ? ix.getX(k) : k),
    sueltos = new Map<string, { id: string; P: Vector3[] }[]>(),
    t = new Vector2(),
    r: { id: string; P: Vector3[] }[] = [];
  for (let k = 0; k < n; k += 3) {
    const V = [v(k), v(k + 1), v(k + 2)],
      cx = V.reduce((s, i) => s + uv.getX(i), 0) / 3,
      cy = V.reduce((s, i) => s + uv.getY(i), 0) / 3,
      c = celdas.find((q) => cx > q.x && cx < q.x + q.ancho && cy > q.y && cy < q.y + q.alto);
    if (!c) continue;
    const P: Vector3[] = [];
    for (const i of V) {
      t.set(uv.getX(i), uv.getY(i));
      const der = t.x > c.x + c.ancho / 2,
        sube = t.y < c.y + c.alto / 2;
      P[sube ? (der ? 2 : 3) : der ? 1 : 0] = new Vector3().fromBufferAttribute(pos, i);
    }
    // cada etiqueta son dos triángulos que comparten dos esquinas
    const L = sueltos.get(c.id) ?? [],
      par = L.find(
        (q) => [0, 1, 2, 3].filter((i) => P[i] && q.P[i] && P[i].distanceToSquared(q.P[i]) < 1e-8).length === 2,
      );
    if (par) {
      for (let i = 0; i < 4; i++) par.P[i] ??= P[i]!;
      L.splice(L.indexOf(par), 1);
      r.push(par);
    } else L.push({ id: c.id, P });
    sueltos.set(c.id, L);
  }
  return r;
}
/** El producto de la placa que se está tocando, si hay alguna. */
export function placaBajo(placas: Mesh, r: Ray): string | null {
  let cual: string | null = null,
    cerca = Infinity;
  for (const { id, c, n, radio } of placas.userData.zonas as Zona[]) {
    if (r.direction.dot(n) >= 0) continue; // por detrás no se ve
    const d = r.origin.distanceTo(c);
    if (d < cerca && r.distanceSqToPoint(c) < radio * radio) {
      cerca = d;
      cual = id;
    }
  }
  return cual;
}
/** Un código que entra en el visor: cuál es, dónde está y a cuánto de quien lo mira. */
export interface EnVisor {
  id: string;
  c: Vector3;
  radio: number;
  lejos: number;
}
const _v = new Vector3();
/** El más centrado de los que se ven de frente dentro del visor. `hueco`: centro y medio lado, de -1 a 1. `ojos`: de quien sostiene el celular. */
export function placaEnVisor(
  placas: Mesh,
  cam: PerspectiveCamera,
  hueco: { x: number; y: number; w: number; h: number },
  ojos: Vector3,
  tope: number,
): EnVisor | null {
  let mejor: EnVisor | null = null,
    menos = Infinity;
  for (const { id, c, n, radio } of placas.userData.zonas as Zona[]) {
    const lejos = ojos.distanceTo(c);
    if (lejos > tope || _v.subVectors(c, cam.position).normalize().dot(n) > -0.2) continue; // de canto no se lee
    _v.copy(c).project(cam);
    if (_v.z > 1) continue;
    const x = Math.abs(_v.x - hueco.x) / hueco.w,
      y = Math.abs(_v.y - hueco.y) / hueco.h;
    if (x > 1 || y > 1) continue;
    const d = Math.hypot(x, y) + lejos * 0.25;
    if (d < menos) {
      menos = d;
      mejor = { id, c, radio, lejos };
    }
  }
  return mejor;
}
/** Dónde está cada código de la tienda. */
export const codigosDe = (placas: Mesh): readonly { id: string; c: Vector3; n: Vector3 }[] =>
  placas.userData.zonas as Zona[];
interface Zona {
  id: string;
  c: Vector3;
  n: Vector3;
  radio: number;
}
/** Una placa con el código QR de cada producto, junto a su etiqueta de precio. Todas en una sola malla y un solo lienzo. */
export function placasQr(
  rotulos: BufferGeometry,
  celdas: readonly Celda[],
  texto: (id: string) => string,
  { punto, aniso, fondo }: { /** píxeles por punto */ punto: number; aniso: number; fondo: string },
): Mesh {
  const L = esquinas(rotulos, celdas),
    ids = [...new Set(L.map((q) => q.id))],
    filas = Math.ceil((ids.length + 1) / POR_FILA),
    lado = LADO * punto,
    c = document.createElement("canvas");
  c.width = POR_FILA * lado;
  c.height = filas * lado;
  const g = c.getContext("2d", { alpha: false })!;
  g.fillStyle = "#fff";
  g.fillRect(0, 0, c.width, c.height);
  ids.forEach((id, k) => {
    const q = qr(texto(id), 0),
      x0 = (k % POR_FILA) * lado + Math.floor((LADO - q.n) / 2) * punto,
      y0 = Math.floor(k / POR_FILA) * lado + Math.floor((LADO - q.n) / 2) * punto;
    g.fillStyle = "#111";
    for (let y = 0; y < q.n; y++)
      for (let x = 0; x < q.n; x++) if (q.lleno(x, y)) g.fillRect(x0 + x * punto, y0 + y * punto, punto, punto);
  });
  // la celda que sobra pinta los cantos de la placa
  const s = ids.length,
    canto = [((s % POR_FILA) + 0.5) / POR_FILA, (Math.floor(s / POR_FILA) + 0.5) / filas] as const;
  g.fillStyle = fondo;
  g.fillRect((s % POR_FILA) * lado, Math.floor(s / POR_FILA) * lado, lado, lado);

  const p: number[] = [],
    n: number[] = [],
    t: number[] = [],
    zonas: Zona[] = [],
    cara = (E: Vector3[], nn: Vector3, T: readonly (readonly [number, number])[]): void => {
      for (const i of [0, 1, 2, 0, 2, 3]) {
        p.push(...E[i]!.toArray());
        n.push(...nn.toArray());
        t.push(...T[i]!);
      }
    },
    liso = [canto, canto, canto, canto];
  for (const { id, P } of L) {
    const u = P[1]!.clone().sub(P[0]!).normalize(),
      v = P[3]!.clone().sub(P[0]!),
      al = v.length(),
      nn = u.clone().cross(v.normalize()).normalize(),
      en = (x: number, y: number, z: number): Vector3 =>
        P[0]!.clone().addScaledVector(u, x).addScaledVector(v, y).addScaledVector(nn, z),
      x1 = -AIRE - BORDE,
      x0 = x1 - al,
      k = ids.indexOf(id),
      a = (k % POR_FILA) / POR_FILA,
      b = Math.floor(k / POR_FILA) / filas,
      da = 1 / POR_FILA,
      db = 1 / filas;
    cara([en(x0, 0, 0), en(x1, 0, 0), en(x1, al, 0), en(x0, al, 0)], nn, [
      [a, b + db],
      [a + da, b + db],
      [a + da, b],
      [a, b],
    ]);
    // la placa de atrás, con sus cantos
    const [X0, X1, Y0, Y1] = [x0 - BORDE, x1 + BORDE, -BORDE, al + BORDE],
      f = [en(X0, Y0, -0.0006), en(X1, Y0, -0.0006), en(X1, Y1, -0.0006), en(X0, Y1, -0.0006)],
      d = [en(X0, Y0, -GRUESO), en(X1, Y0, -GRUESO), en(X1, Y1, -GRUESO), en(X0, Y1, -GRUESO)],
      menos = nn.clone().negate();
    zonas.push({ id, c: en((x0 + x1) / 2, al / 2, 0), n: nn, radio: al * 0.6 });
    cara(f, nn, liso);
    cara([d[1]!, d[0]!, d[3]!, d[2]!], menos, liso);
    for (let i = 0; i < 4; i++) {
      const j = (i + 1) % 4,
        fuera = f[j]!.clone().sub(f[i]!).cross(nn).normalize();
      cara([d[i]!, d[j]!, f[j]!, f[i]!], fuera, liso);
    }
  }
  const geo = new BufferGeometry()
      .setAttribute("position", new Float32BufferAttribute(p, 3))
      .setAttribute("normal", new Float32BufferAttribute(n, 3))
      .setAttribute("uv", new Float32BufferAttribute(t, 2)),
    map = new CanvasTexture(c);
  map.colorSpace = SRGBColorSpace;
  map.anisotropy = aniso;
  map.flipY = false;
  map.name = "codigos";
  map.onUpdate = () => {
    c.width = c.height = 0;
    map.onUpdate = null;
  };
  const m = new Mesh(geo, new MeshStandardMaterial({ map, roughness: 0.6 }));
  m.name = "codigos";
  m.userData.zonas = zonas;
  m.receiveShadow = true;
  m.matrixAutoUpdate = false;
  m.renderOrder = 1;
  return m;
}
