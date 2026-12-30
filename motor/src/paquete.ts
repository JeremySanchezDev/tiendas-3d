import { Box3, BufferAttribute, BufferGeometry, Sphere, Vector3 } from "three";
import { MeshoptDecoder } from "meshoptimizer/decoder";
import { bajar } from "./red";

/** Mallas empaquetadas por herramientas/paquete.mjs: un JSON y flujos comprimidos, todo con gzip. */
interface Cabecera {
  nv: number;
  ni: number;
  lo: number[];
  esc: number[];
  flujos: Record<string, [number, number, number]>;
  mallas: {
    n: string;
    v: [number, number];
    i: [number, number];
    c: number[];
    u?: [number, number, number, number];
    /** cuánto mide cada gesto */ g?: number[];
    /** tramos de índices, del más detallado al más ligero */ l?: [number, number][];
    x?: unknown;
  }[];
}
export interface Malla {
  geo: BufferGeometry;
  /** desplazamiento y escala de la UV: real = uv * [2,3] + [0,1] */ uv: [number, number, number, number];
  caja: Box3;
  extras: unknown;
  /** versiones con menos triángulos: dónde empieza cada una y cuántos índices usa. La primera es la completa */ niveles: [
    number,
    number,
  ][];
}

/** Deja pasar lo que esté esperando: un dedo que toca, el siguiente fotograma. */
const cede = (): Promise<void> =>
  new Promise((r) => {
    const { port1, port2 } = new MessageChannel();
    port1.onmessage = () => {
      port1.close();
      r();
    };
    port2.postMessage(0);
  });
const TRAMO = 8192,
  TURNO = 4; // vértices por tramo, y milisegundos seguidos antes de ceder el paso

/** Baja un archivo de bytes sueltos, comprimido con gzip. */
export async function abrirBytes(url: string, avance?: (bytes: number) => void): Promise<Uint8Array> {
  const b = await bajar(url, avance),
    m = new Uint8Array(b, 0, 2);
  if (m[0] !== 0x1f || m[1] !== 0x8b) return new Uint8Array(b);
  return new Uint8Array(await new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream("gzip"))).arrayBuffer());
}

/** Baja y abre un paquete. Trabaja a ratos: una planta detallada son 80 mil vértices, y de un tirón se comería tres o cuatro fotogramas mientras vuela hacia la persona. */
export async function abrirPaquete(url: string, avance?: (bytes: number) => void): Promise<Map<string, Malla>> {
  let b = await bajar(url, avance);
  const m = new Uint8Array(b, 0, 2);
  if (m[0] === 0x1f && m[1] === 0x8b)
    b = await new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream("gzip"))).arrayBuffer();
  await MeshoptDecoder.ready;
  const d = new DataView(b);
  if (d.getUint32(0, true) !== 0x44334954) throw new Error(`${url} no es un paquete de mallas`);
  const lj = d.getUint32(4, true),
    cab = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 8, lj))) as Cabecera,
    base = 8 + lj,
    { nv, ni, lo, esc } = cab;
  let desde = performance.now();
  const turno = async (): Promise<void> => {
    if (performance.now() - desde > TURNO) {
      await cede();
      desde = performance.now();
    }
  };
  const porTramos = async (f: (de: number, a: number) => void): Promise<void> => {
    for (let i = 0; i < nv; i += TRAMO) {
      f(i, Math.min(nv, i + TRAMO));
      await turno();
    }
  };
  const abre = (k: string): Uint8Array | null => {
    const f = cab.flujos[k];
    if (!f) return null;
    const [o, l, t] = f,
      n = k === "idx" ? ni : nv,
      sal = new Uint8Array(n * t),
      src = new Uint8Array(b, base + o, l);
    if (k === "idx") MeshoptDecoder.decodeIndexBuffer(sal, n, t, src);
    else MeshoptDecoder.decodeVertexBuffer(sal, n, t, src);
    return sal;
  };
  const F: Record<string, Uint8Array | null> = {};
  for (const k of ["pos", "nor", "uv", "uv2", "col", "flex", "viva", "hueso", "peso", "idx"]) {
    F[k] = abre(k);
    await turno();
  }
  const [ex, ey, ez] = esc as [number, number, number],
    [lx, ly, lz] = lo as [number, number, number],
    q = new Uint16Array(F.pos!.buffer),
    pos = new Float32Array(nv * 3);
  await porTramos((de, a) => {
    for (let i = de; i < a; i++) {
      pos[i * 3] = q[i * 4]! * ex + lx;
      pos[i * 3 + 1] = q[i * 4 + 1]! * ey + ly;
      pos[i * 3 + 2] = q[i * 4 + 2]! * ez + lz;
    }
  });
  const nor = new Int8Array(F.nor!.buffer),
    { uv, uv2, col, flex, viva: brote, hueso, peso } = F,
    ix = F.idx!,
    idx = cab.flujos.idx![2] === 2 ? new Uint16Array(ix.buffer) : new Uint32Array(ix.buffer);
  const uvs = uv && new Uint16Array(uv.buffer),
    uv2s = uv2 && new Uint16Array(uv2.buffer),
    sal = new Map<string, Malla>(),
    gestos: Uint8Array[] = [];
  let viva: Float32Array | null = null;
  if (brote) {
    const v = new Uint16Array(brote.buffer),
      w = (viva = new Float32Array(nv * 4));
    await porTramos((de, a) => {
      for (let i = de * 4; i < a * 4; i += 4) {
        w[i] = v[i]! * ex + lx;
        w[i + 1] = v[i + 1]! * ey + ly;
        w[i + 2] = v[i + 2]! * ez + lz;
        w[i + 3] = v[i + 3]! / 65535;
      }
    });
  }
  for (const x of cab.mallas) {
    const g = new BufferGeometry(),
      [v0, n] = x.v,
      [i0, m2] = x.i;
    g.setAttribute("position", new BufferAttribute(pos.subarray(v0 * 3, (v0 + n) * 3), 3));
    g.setAttribute("normal", new BufferAttribute(nor.subarray(v0 * 4, (v0 + n) * 4), 4, true));
    if (uvs) g.setAttribute("uv", new BufferAttribute(uvs.subarray(v0 * 2, (v0 + n) * 2), 2, true));
    if (uv2s) g.setAttribute("uv1", new BufferAttribute(uv2s.subarray(v0 * 2, (v0 + n) * 2), 2, true));
    if (col) g.setAttribute("color", new BufferAttribute(col.subarray(v0 * 4, (v0 + n) * 4), 4, true));
    if (flex) g.setAttribute("flex", new BufferAttribute(flex.subarray(v0 * 4, (v0 + n) * 4), 4, true));
    if (viva) g.setAttribute("viva", new BufferAttribute(viva.subarray(v0 * 4, (v0 + n) * 4), 4));
    if (x.g) {
      g.morphTargetsRelative = true;
      g.morphAttributes.position = x.g.map((e, k) => {
        const d = new Int8Array((gestos[k] ??= abre(`gesto${k}`)!).buffer),
          a = new Float32Array(n * 3),
          f = e / 127;
        for (let i = 0; i < n; i++) for (let c = 0; c < 3; c++) a[i * 3 + c] = d[(v0 + i) * 4 + c]! * f;
        return new BufferAttribute(a, 3);
      });
    }
    if (hueso && peso) {
      g.setAttribute("skinIndex", new BufferAttribute(hueso.subarray(v0 * 4, (v0 + n) * 4), 4));
      g.setAttribute("skinWeight", new BufferAttribute(peso.subarray(v0 * 4, (v0 + n) * 4), 4, true));
    }
    g.setIndex(new BufferAttribute(idx.subarray(i0, i0 + m2), 1));
    const c = x.c,
      caja = new Box3(new Vector3(c[0], c[1], c[2]), new Vector3(c[3], c[4], c[5]));
    g.boundingBox = caja.clone();
    g.boundingSphere = caja.getBoundingSphere(new Sphere());
    g.name = x.n;
    sal.set(x.n, { geo: g, uv: x.u ?? [0, 0, 1, 1], caja, extras: x.x, niveles: x.l ?? [[0, m2]] });
    if (x.l) g.setDrawRange(0, x.l[0]![1]);
    await turno();
  }
  return sal;
}
