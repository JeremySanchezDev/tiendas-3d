// Empaqueta mallas GLB (las que escribe arte/) en un solo binario: cabecera JSON + flujos comprimidos con meshoptimizer + gzip.
import fs from "node:fs";
import zlib from "node:zlib";
import { MeshoptEncoder } from "meshoptimizer/encoder";
await MeshoptEncoder.ready;

/** Lee el GLB mínimo de arte/comun/malla.py */
export function leerGlb(ruta) {
  const b = fs.readFileSync(ruta),
    lj = b.readUInt32LE(12),
    j = JSON.parse(b.subarray(20, 20 + lj).toString()),
    bi = 20 + lj + 8;
  const T = { 5126: Float32Array, 5125: Uint32Array, 5121: Uint8Array },
    N = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 };
  const lee = (k) => {
    const a = j.accessors[k],
      v = j.bufferViews[a.bufferView],
      C = T[a.componentType],
      n = a.count * N[a.type];
    const o = bi + v.byteOffset;
    return new C(b.buffer.slice(b.byteOffset + o, b.byteOffset + o + n * C.BYTES_PER_ELEMENT));
  };
  return j.nodes.map((n) => {
    const p = j.meshes[n.mesh].primitives[0],
      A = p.attributes;
    return {
      nombre: n.name,
      extras: n.extras,
      P: lee(A.POSITION),
      N: lee(A.NORMAL),
      T: A.TEXCOORD_0 != null ? lee(A.TEXCOORD_0) : null,
      T2: A.TEXCOORD_1 != null ? lee(A.TEXCOORD_1) : null,
      C: A.COLOR_0 != null ? lee(A.COLOR_0) : null,
      V: A._VIDA != null ? lee(A._VIDA) : null,
      H: A.JOINTS_0 != null ? lee(A.JOINTS_0) : null,
      W: A.WEIGHTS_0 != null ? lee(A.WEIGHTS_0) : null,
      G: Object.keys(A)
        .filter((k) => k.startsWith("_GESTO"))
        .sort()
        .map((k) => lee(A[k])),
      I: lee(p.indices),
    };
  });
}

/**
 * Un vértice con la normal en cero (dos caras opuestas que se anulan, o una punta sin área) da un color imposible; si entra en el reflejo de la sala,
 * la ennegrece entera. Toma la de su cara más grande y, si ninguna tiene área, mira hacia fuera.
 */
export function enderezar({ P, N, I }) {
  const area = new Map(),
    nula = (i) => !(Math.hypot(N[i * 3], N[i * 3 + 1], N[i * 3 + 2]) > 0.5);
  for (let i = 0; i < N.length / 3; i++) if (nula(i)) area.set(i, [1e-14, null]);
  if (!area.size) return 0;
  for (let t = 0; t < I.length; t += 3) {
    const [a, b, c] = [I[t], I[t + 1], I[t + 2]];
    if (!area.has(a) && !area.has(b) && !area.has(c)) continue;
    const u = [0, 1, 2].map((k) => P[b * 3 + k] - P[a * 3 + k]),
      v = [0, 1, 2].map((k) => P[c * 3 + k] - P[a * 3 + k]),
      n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]],
      l = Math.hypot(...n);
    for (const i of [a, b, c]) if (area.has(i) && l > area.get(i)[0]) area.set(i, [l, n.map((x) => x / l)]);
  }
  for (const [i, [, n]] of area) {
    const x = P[i * 3],
      z = P[i * 3 + 2],
      l = Math.hypot(x, 0.05, z);
    N.set(n ?? [x / l, 0.05 / l, z / l], i * 3);
  }
  return area.size;
}
/** mallas: [{nombre, P, N, T, T2?, C?, F?, V?, I, extras?}] ; F = Uint8 x4 (flexión, fase y, en los modelos de cerca, lo lejos que está de su bisagra y qué es) ; V = Float32 x4 (punto del que brota o del que cuelga, momento en que nace) ; H y W = Uint8 x4 (cuatro huesos y sus pesos) ; G = gestos, cuánto se mueve cada vértice en cada uno ; niveles = (I, viejo) => versiones con menos triángulos sobre los mismos vértices (viejo: qué vértice era cada uno) */
export function empacar(mallas, salida) {
  for (const m of mallas) enderezar(m);
  const con = {
      uv: mallas.some((m) => m.T),
      uv2: mallas.some((m) => m.T2),
      col: mallas.some((m) => m.C),
      flex: mallas.some((m) => m.F),
      viva: mallas.some((m) => m.V),
      hueso: mallas.some((m) => m.H),
    },
    gestos = Math.max(0, ...mallas.map((m) => m.G?.length ?? 0)),
    oH = con.viva ? 40 : 32,
    oG = oH + (con.hueso ? 8 : 0),
    R = oG + 4 * gestos;
  let lo = [1e9, 1e9, 1e9],
    hi = [-1e9, -1e9, -1e9];
  for (const m of mallas)
    for (let i = 0; i < m.P.length; i++) {
      const k = i % 3;
      lo[k] = Math.min(lo[k], m.P[i]);
      hi[k] = Math.max(hi[k], m.P[i]);
    }
  for (const m of mallas)
    if (m.V)
      for (let i = 0; i < m.V.length; i++) {
        const k = i % 4;
        if (k < 3) {
          lo[k] = Math.min(lo[k], m.V[i]);
          hi[k] = Math.max(hi[k], m.V[i]);
        }
      }
  const esc = hi.map((h, k) => Math.max(h - lo[k], 1e-6) / 65535);
  const F = { pos: [], nor: [], uv: [], uv2: [], col: [], flex: [], viva: [], hueso: [], peso: [], idx: [] },
    FG = Array.from({ length: gestos }, () => []),
    lista = [];
  let nv = 0,
    ni = 0,
    corto = true;
  for (const m of mallas) {
    const n = m.P.length / 3;
    let uvT = null;
    if (m.T) {
      let a = [1e9, 1e9],
        b = [-1e9, -1e9];
      for (let i = 0; i < m.T.length; i++) {
        a[i & 1] = Math.min(a[i & 1], m.T[i]);
        b[i & 1] = Math.max(b[i & 1], m.T[i]);
      }
      if (a[0] < -1e-6 || a[1] < -1e-6 || b[0] > 1 + 1e-6 || b[1] > 1 + 1e-6)
        uvT = [...a, b[0] - a[0] || 1, b[1] - a[1] || 1];
    }
    const V = new Uint8Array(n * R),
      D = new DataView(V.buffer); // pos 8 | nor 4 | uv 4 | uv2 4 | col 4 | flex 4 | relleno 4 | viva 8 | hueso 4 | peso 4 | gestos 4 c/u
    const eg = (m.G ?? []).map((g) =>
      Math.max(
        1e-9,
        g.reduce((s, x) => Math.max(s, Math.abs(x)), 0),
      ),
    );
    const u16 = (x) => Math.max(0, Math.min(65535, Math.round(x * 65535)));
    for (let i = 0; i < n; i++) {
      const o = i * R;
      for (let k = 0; k < 3; k++) D.setUint16(o + k * 2, Math.round((m.P[i * 3 + k] - lo[k]) / esc[k]), true);
      const L = Math.hypot(m.N[i * 3], m.N[i * 3 + 1], m.N[i * 3 + 2]) || 1;
      for (let k = 0; k < 3; k++) D.setInt8(o + 8 + k, Math.round((m.N[i * 3 + k] / L) * 127));
      if (m.T)
        for (let k = 0; k < 2; k++)
          D.setUint16(o + 12 + k * 2, u16(uvT ? (m.T[i * 2 + k] - uvT[k]) / uvT[k + 2] : m.T[i * 2 + k]), true);
      if (m.T2) for (let k = 0; k < 2; k++) D.setUint16(o + 16 + k * 2, u16(m.T2[i * 2 + k]), true);
      for (let k = 0; k < 4; k++) {
        D.setUint8(o + 20 + k, m.C ? m.C[i * 4 + k] : 255);
        D.setUint8(o + 24 + k, m.F ? m.F[i * 4 + k] : 0);
      }
      if (m.H)
        for (let k = 0; k < 4; k++) {
          D.setUint8(o + oH + k, m.H[i * 4 + k]);
          D.setUint8(o + oH + 4 + k, m.W[i * 4 + k]);
        }
      eg.forEach((e, q) => {
        for (let k = 0; k < 3; k++) D.setInt8(o + oG + q * 4 + k, Math.round((m.G[q][i * 3 + k] / e) * 127));
      });
      if (m.V)
        for (let k = 0; k < 4; k++)
          D.setUint16(
            o + 32 + k * 2,
            k < 3 ? Math.round((m.V[i * 4 + k] - lo[k]) / esc[k]) : u16(m.V[i * 4 + 3]),
            true,
          );
    }
    const mapa = new Map(),
      rem = new Uint32Array(n),
      uni = [];
    for (let i = 0; i < n; i++) {
      const k = String.fromCharCode(...new Uint16Array(V.buffer, i * R, R / 2));
      let j = mapa.get(k);
      if (j === undefined) {
        j = uni.length;
        mapa.set(k, j);
        uni.push(i);
      }
      rem[i] = j;
    }
    let I = [];
    for (let i = 0; i < m.I.length; i += 3) {
      const a = rem[m.I[i]],
        b = rem[m.I[i + 1]],
        c = rem[m.I[i + 2]];
      if (a !== b && b !== c && a !== c) I.push(a, b, c);
    }
    I = new Uint32Array(I);
    const [orden, cuantos] = MeshoptEncoder.reorderMesh(I, true, true);
    const W = new Uint8Array(cuantos * R),
      viejo = new Uint32Array(cuantos);
    for (let j = 0; j < Math.min(uni.length, orden.length); j++)
      if (orden[j] !== 0xffffffff) {
        W.set(V.subarray(uni[j] * R, uni[j] * R + R), orden[j] * R);
        viejo[orden[j]] = uni[j];
      }
    const niveles = m.niveles?.(I, viejo) ?? [],
      tramos = [];
    if (niveles.length) {
      let t = 0;
      const todos = [I, ...niveles],
        J = new Uint32Array(todos.reduce((s, x) => s + x.length, 0));
      for (const x of todos) {
        J.set(x, t);
        tramos.push([t, x.length]);
        t += x.length;
      }
      I = J;
    }
    const saca = (o, t) => {
      const r = new Uint8Array(cuantos * t);
      for (let i = 0; i < cuantos; i++) r.set(W.subarray(i * R + o, i * R + o + t), i * t);
      return r;
    };
    F.pos.push(saca(0, 8));
    F.nor.push(saca(8, 4));
    F.uv.push(saca(12, 4));
    F.uv2.push(saca(16, 4));
    F.col.push(saca(20, 4));
    F.flex.push(saca(24, 4));
    if (con.viva) F.viva.push(saca(32, 8));
    if (con.hueso) {
      F.hueso.push(saca(oH, 4));
      F.peso.push(saca(oH + 4, 4));
    }
    FG.forEach((f, k) => f.push(saca(oG + k * 4, 4)));
    F.idx.push(I);
    if (cuantos > 65535) corto = false;
    const a = [1e9, 1e9, 1e9],
      b = [-1e9, -1e9, -1e9];
    for (let i = 0; i < m.P.length; i++) {
      const k = i % 3;
      a[k] = Math.min(a[k], m.P[i]);
      b[k] = Math.max(b[k], m.P[i]);
    }
    lista.push({
      n: m.nombre,
      v: [nv, cuantos],
      i: [ni, I.length],
      c: [...a, ...b].map((x) => +x.toFixed(4)),
      ...(uvT ? { u: uvT.map((x) => +x.toFixed(6)) } : {}),
      ...(eg.length ? { g: eg } : {}),
      ...(tramos.length ? { l: tramos } : {}),
      ...(m.extras ? { x: m.extras } : {}),
    });
    nv += cuantos;
    ni += I.length;
  }
  const une = (L) => {
    const r = new Uint8Array(L.reduce((s, x) => s + x.byteLength, 0));
    let o = 0;
    for (const x of L) {
      r.set(new Uint8Array(x.buffer, x.byteOffset, x.byteLength), o);
      o += x.byteLength;
    }
    return r;
  };
  const flujos = {},
    partes = [];
  let o = 0;
  const mete = (k, b, t) => {
    flujos[k] = [o, b.length, t];
    const r = new Uint8Array(Math.ceil(b.length / 4) * 4);
    r.set(b);
    partes.push(r);
    o += r.length;
  };
  const ver = (k, t) => mete(k, MeshoptEncoder.encodeVertexBufferLevel(une(F[k]), nv, t, 3, 1), t);
  ver("pos", 8);
  ver("nor", 4);
  if (con.uv) ver("uv", 4);
  if (con.uv2) ver("uv2", 4);
  if (con.col) ver("col", 4);
  if (con.flex) ver("flex", 4);
  if (con.viva) ver("viva", 8);
  if (con.hueso) {
    ver("hueso", 4);
    ver("peso", 4);
  }
  FG.forEach((f, k) => {
    F[`gesto${k}`] = f;
    ver(`gesto${k}`, 4);
  });
  const It = corto ? Uint16Array : Uint32Array;
  const idx = new It(ni);
  let q = 0;
  for (const x of F.idx) {
    idx.set(x, q);
    q += x.length;
  }
  mete(
    "idx",
    MeshoptEncoder.encodeIndexBuffer(new Uint8Array(idx.buffer), ni, It.BYTES_PER_ELEMENT),
    It.BYTES_PER_ELEMENT,
  );
  let j = JSON.stringify({ v: 1, nv, ni, lo, esc, flujos, mallas: lista });
  while (Buffer.byteLength(j) % 4) j += " ";
  const cab = Buffer.alloc(8);
  cab.write("TI3D");
  cab.writeUInt32LE(Buffer.byteLength(j), 4);
  const todo = zlib.gzipSync(Buffer.concat([cab, Buffer.from(j), ...partes]), { level: 9 });
  fs.writeFileSync(salida, todo);
  return { nv, tri: ni / 3, kb: Math.round(todo.length / 1024), mallas: lista.length };
}
