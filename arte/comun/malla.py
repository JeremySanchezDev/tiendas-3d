"""Constructor de mallas en numpy. Coordenadas de three.js: x derecha, y arriba, z hacia el sur. Metros."""

import json, struct
import numpy as np


def vec(*a):
    return np.array(a, float)


def unit(v):
    v = np.asarray(v, float)
    return v / (np.linalg.norm(v, axis=-1, keepdims=True) + 1e-12)


class Malla:
    def __init__(self):
        self.p, self.n, self.t, self.c, self.i, self.k = [], [], [], [], [], 0

    def agrega(self, P, T, C, I, N=None):
        P = np.asarray(P, float).reshape(-1, 3)
        I = np.asarray(I, int).reshape(-1, 3)
        if N is None:
            N = np.zeros_like(P)
            f = np.cross(P[I[:, 1]] - P[I[:, 0]], P[I[:, 2]] - P[I[:, 0]])
            for j in range(3):
                np.add.at(N, I[:, j], f)
        self.p.append(P)
        self.n.append(unit(N))
        self.t.append(np.asarray(T, float).reshape(-1, 2))
        C = np.asarray(C, float)
        self.c.append(np.broadcast_to(C, (len(P), 3)) if C.ndim == 1 else C.reshape(-1, 3))
        self.i.append(I + self.k)
        self.k += len(P)

    def rejilla(self, P, T, C, cerrada=False, invertir=False):
        """P (a, b, 3). cerrada: la última columna coincide con la primera y se suavizan juntas."""
        a, b = P.shape[:2]
        j = np.arange((a - 1) * b).reshape(a - 1, b)[:, :-1].ravel()
        I = np.concatenate([np.stack([j, j + 1, j + b], 1), np.stack([j + 1, j + b + 1, j + b], 1)])
        if invertir:
            I = I[:, ::-1]
        Q = P.reshape(-1, 3)
        N = np.zeros_like(Q)
        f = np.cross(Q[I[:, 1]] - Q[I[:, 0]], Q[I[:, 2]] - Q[I[:, 0]])
        for q in range(3):
            np.add.at(N, I[:, q], f)
        if cerrada:
            G = N.reshape(a, b, 3)
            s = G[:, 0] + G[:, -1]
            G[:, 0] = s
            G[:, -1] = s
        ok = np.linalg.norm(f, axis=1) > 1e-14
        self.agrega(Q, T, C, I[ok], N)

    def une(self, otra, giro=0.0, mover=(0, 0, 0), escala=1.0):
        P, N, T, C, I = otra.datos()
        c, s = np.cos(giro), np.sin(giro)
        M = np.array([[c, 0, s], [0, 1, 0], [-s, 0, c]])
        self.p.append(P @ M.T * escala + mover)
        self.n.append(N @ M.T)
        self.t.append(T)
        self.c.append(C[:, :3])
        self.i.append(I + self.k)
        self.k += len(P)

    def datos(self):
        return (
            np.concatenate(self.p),
            np.concatenate(self.n),
            np.concatenate(self.t),
            np.concatenate(self.c),
            np.concatenate(self.i),
        )

    @property
    def tris(self):
        return sum(len(i) for i in self.i)


def tubo(m, puntos, radios, lados, rect, tinte=(1, 1, 1), tapa=False):
    """Tubo que sigue una línea. Marco transportado para que no se retuerza."""
    P = np.asarray(puntos, float)
    n = len(P)
    radios = np.broadcast_to(radios, n)
    T = unit(np.gradient(P, axis=0))
    ref = vec(0, 0, 1) if abs(T[0, 1]) > 0.9 else vec(0, 1, 0)
    A = unit(np.cross(T[0], ref))
    marcos = []
    for i in range(n):
        A = unit(A - T[i] * np.dot(A, T[i]))
        marcos.append((A, np.cross(T[i], A)))
    th = np.linspace(0, 2 * np.pi, lados + 1)
    G = np.stack(
        [P[i] + radios[i] * (np.cos(th)[:, None] * marcos[i][0] + np.sin(th)[:, None] * marcos[i][1]) for i in range(n)]
    )
    u0, v0, u1, v1 = rect
    s = np.linspace(0, 1, n)
    UV = np.stack(np.broadcast_arrays(u0 + (u1 - u0) * (th / (2 * np.pi))[None, :], v0 + (v1 - v0) * s[:, None]), -1)
    m.rejilla(G, UV, tinte, cerrada=True)
    if tapa:
        c = np.concatenate([G[-1, :-1], [P[-1] + T[-1] * radios[-1] * 0.5]])
        k = lados
        m.agrega(c, np.tile(UV[-1, 0], (k + 1, 1)), tinte, [[i, (i + 1) % k, k] for i in range(k)])


def torno(m, perfil, lados, rect, tinte=(1, 1, 1), centro=(0, 0, 0), alrededor="v", escala_v=1.0):
    """Cuerpo de revolución. perfil: lista de tramos [(r, y), ...]; cada tramo tiene su propio suavizado."""
    th = np.linspace(0, 2 * np.pi, lados + 1)
    u0, v0, u1, v1 = rect
    total = sum(np.sum(np.linalg.norm(np.diff(np.array(t, float), axis=0), axis=1)) for t in perfil)
    ac = 0.0
    for tramo in perfil:
        t = np.array(tramo, float)
        s = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(t, axis=0), axis=1))])
        f = (ac + s) / total
        ac += s[-1]
        G = (
            np.stack(np.broadcast_arrays(t[:, 0:1] * np.cos(th)[None], t[:, 1:2], t[:, 0:1] * np.sin(th)[None]), -1)
            + centro
        )
        g = th / (2 * np.pi) * escala_v
        if alrededor == "v":
            UV = np.stack(np.broadcast_arrays(u0 + (u1 - u0) * f[:, None], v0 + (v1 - v0) * g[None]), -1)
        else:
            UV = np.stack(np.broadcast_arrays(u0 + (u1 - u0) * g[None], v0 + (v1 - v0) * f[:, None]), -1)
        m.rejilla(G, UV, tinte, cerrada=True, invertir=True)


def curvar(X, Y, Z, base, az, el, largo, curva, torsion=0.0, giro=0.0):
    """Lleva una hoja plana (X adelante, Y al lado, Z normal) al espacio con curvatura constante hacia abajo."""
    a = giro + torsion * np.clip(X / largo, 0, 1)
    c, s = np.cos(a), np.sin(a)
    Y, Z = Y * c - Z * s, Y * s + Z * c
    k = curva / largo if abs(curva) > 1e-5 else 1e-5 / largo
    e = el - k * np.maximum(X, 0)
    h = (np.sin(el) - np.sin(e)) / k
    v = (np.cos(e) - np.cos(el)) / k
    atras = np.minimum(X, 0)
    h = h + atras * np.cos(el)
    v = v + atras * np.sin(el)
    h = h - np.sin(e) * Z
    v = v + np.cos(e) * Z
    ca, sa = np.cos(az), np.sin(az)
    return np.stack([base[0] + h * ca - Y * sa, base[1] + v, base[2] + h * sa + Y * ca], -1)


PERFILES = {
    "ovada": lambda s: np.sin(np.pi * np.clip(s, 0, 1) ** 0.72) ** 0.80,
    "lanceolada": lambda s: np.sin(np.pi * np.clip(s, 0, 1) ** 0.80) ** 1.05,
    "eliptica": lambda s: np.sin(np.pi * np.clip(s, 0, 1)) ** 0.75,
    "redonda": lambda s: np.sqrt(np.clip(1 - (2 * s - 1) ** 2, 0, 1)) ** 0.9,
    "espada": lambda s: (0.62 + 0.38 * np.sin(np.pi * np.clip(s * 1.15, 0, 1))) * np.clip((1 - s) * 5.0, 0, 1) ** 0.62,
    "cinta": lambda s: np.clip(s * 9, 0.35, 1) * np.clip((1 - s) * 3.0, 0, 1) ** 0.7,
    "espatula": lambda s: (
        (0.34 + 0.66 * np.sin(np.pi * np.clip(s, 0, 1) ** 1.9 * 0.93) ** 0.8) * np.clip((1 - s) * 7, 0, 1) ** 0.5
    ),
    "sabila": lambda s: np.clip(1 - s, 0, 1) ** 0.78 * (1 - 0.12 * np.exp(-s * 14)),
}


def hoja(
    m,
    base,
    az,
    el,
    largo,
    ancho,
    rect,
    tinte=(1, 1, 1),
    perfil="ovada",
    curva=0.6,
    pliegue=0.25,
    onda=0.0,
    ondas=3.0,
    nl=6,
    na=2,
    torsion=0.0,
    giro=0.0,
    abanico=None,
    copa=0.0,
    sierra=0.0,
):
    """Hoja plana con nervio central. abanico=(a0, a1): ángulo de los nervios laterales en base y punta (forma de corazón)."""
    s = np.linspace(0, 1, nl + 1)
    u = np.linspace(-1, 1, 2 * na + 1) if na else np.array([-1.0, 1.0])
    w = PERFILES[perfil](s) * ancho / 2
    w[0] = max(w[0], ancho * 0.02)
    if sierra:
        w = w * (1 - sierra * (np.arange(nl + 1) % 2))
    S, Q = np.meshgrid(s, u, indexing="ij")
    W = np.broadcast_to(w[:, None], S.shape)
    A = np.abs(Q)
    if abanico:
        a = abanico[0] + (abanico[1] - abanico[0]) * S
        X = S * largo * 0.80 + A * W * 2 * 0.5 * np.cos(a) * 1.15 + S**3 * largo * 0.20 * (1 - A * (1 - S**5))
        Y = np.sign(Q) * A * W * np.sin(a) * 1.12
    else:
        X, Y = S * largo, Q * W
    Z = (
        A * W * np.sin(pliegue)
        + onda * largo * np.sin(S * ondas * 2 * np.pi + np.sign(Q) * 0.7) * A**2 * np.sin(np.pi * np.clip(S, 0, 1))
        + copa * W * A**2
    )
    Y = Y * np.cos(pliegue)
    P = curvar(X, Y, Z, base, az, el, largo, curva, torsion, giro)
    u0, v0, u1, v1 = rect
    UV = np.stack([u0 + (u1 - u0) * (Q + 1) / 2, v0 + (v1 - v0) * S], -1)
    m.rejilla(P, UV, tinte, invertir=False)
    return P


def hoja_gorda(
    m,
    base,
    az,
    el,
    largo,
    ancho,
    grosor,
    rect,
    tinte=(1, 1, 1),
    perfil="espatula",
    curva=-0.5,
    nl=5,
    lados=6,
    concava=0.25,
    arriba=0.45,
):
    """Hoja carnosa cerrada (suculentas)."""
    s = np.linspace(0, 1, nl + 1)
    th = np.linspace(0, 2 * np.pi, lados + 1)
    w = np.maximum(PERFILES[perfil](s) * ancho / 2, ancho * 0.004)
    g = np.maximum(grosor * (PERFILES[perfil](s) ** 0.6) * (1 - 0.35 * s), 1e-4)
    c, z = np.cos(th), np.sin(th)
    X = np.broadcast_to((s * largo)[:, None], (nl + 1, lados + 1))
    Y = w[:, None] * c[None]
    Z = g[:, None] * np.where(z > 0, z * arriba, z)[None] + (w[:, None] * concava) * (c[None] ** 2)
    P = curvar(X, Y, Z, base, az, el, largo, curva)
    u0, v0, u1, v1 = rect
    UV = np.stack(np.broadcast_arrays(u0 + (u1 - u0) * (c[None] + 1) / 2, v0 + (v1 - v0) * s[:, None]), -1)
    m.rejilla(P, UV, tinte, cerrada=True, invertir=True)
    return P


def arco(base, az, el, largo, curva, n):
    """Puntos y dirección final de un tallo o pecíolo con curvatura constante."""
    X = np.linspace(0, largo, n)
    O = np.zeros_like(X)
    P = curvar(X, O, O, base, az, el, largo, curva)
    return P, el - curva


def escribir_glb(ruta, mallas, extras=None, color=True):
    """GLB mínimo: una malla y un nodo por entrada. mallas: {nombre: (P, N, UV, C[n,4], I[, UV2[, VIDA[, HUESO, PESO[, GESTOS]]]])}. VIDA = punto de brote (xyz) y momento en que nace (0..1). HUESO y PESO = cuatro huesos por vértice (0..255)."""
    bins, vistas, accs, ms, nodos = [], [], [], [], []
    largo = 0

    def mete(arr, comp, tipo, destino, norm=False, lim=False):
        nonlocal largo
        b = arr.tobytes()
        b += b"\0" * (-len(b) % 4)
        vistas.append({"buffer": 0, "byteOffset": largo, "byteLength": len(b), "target": destino})
        bins.append(b)
        largo += len(b)
        a = {"bufferView": len(vistas) - 1, "componentType": comp, "count": len(arr), "type": tipo}
        if norm:
            a["normalized"] = True
        if lim:
            a["min"] = arr.min(0).tolist()
            a["max"] = arr.max(0).tolist()
        accs.append(a)
        return len(accs) - 1

    for nombre, d in mallas.items():
        P, N, T, C, I = d[:5]
        at = {
            "POSITION": mete(P.astype("<f4"), 5126, "VEC3", 34962, lim=True),
            "NORMAL": mete(N.astype("<f4"), 5126, "VEC3", 34962),
        }
        if T is not None:
            at["TEXCOORD_0"] = mete(T.astype("<f4"), 5126, "VEC2", 34962)
        if len(d) > 5 and d[5] is not None:
            at["TEXCOORD_1"] = mete(d[5].astype("<f4"), 5126, "VEC2", 34962)
        if color and C is not None:
            at["COLOR_0"] = mete((np.clip(C, 0, 1) * 255 + 0.5).astype("u1"), 5121, "VEC4", 34962, norm=True)
        if len(d) > 6 and d[6] is not None:
            at["_VIDA"] = mete(d[6].astype("<f4"), 5126, "VEC4", 34962)
        if len(d) > 8 and d[7] is not None:
            at["JOINTS_0"] = mete(d[7].astype("u1"), 5121, "VEC4", 34962)
            at["WEIGHTS_0"] = mete(d[8].astype("u1"), 5121, "VEC4", 34962, norm=True)
        for k, g in enumerate(d[9] if len(d) > 9 and d[9] is not None else []):
            at[f"_GESTO{k}"] = mete(g.astype("<f4"), 5126, "VEC3", 34962)
        idx = mete(I.astype("<u4").reshape(-1), 5125, "SCALAR", 34963)
        ms.append({"name": nombre, "primitives": [{"attributes": at, "indices": idx}]})
        nodo = {"name": nombre, "mesh": len(ms) - 1}
        if extras and nombre in extras:
            nodo["extras"] = extras[nombre]
        nodos.append(nodo)
    g = {
        "asset": {"version": "2.0", "generator": "tiendas-3d/arte"},
        "scene": 0,
        "scenes": [{"nodes": list(range(len(nodos)))}],
        "nodes": nodos,
        "meshes": ms,
        "accessors": accs,
        "bufferViews": vistas,
        "buffers": [{"byteLength": largo}],
    }
    j = json.dumps(g, separators=(",", ":")).encode()
    j += b" " * (-len(j) % 4)
    bi = b"".join(bins)
    with open(ruta, "wb") as f:
        f.write(
            struct.pack("<III", 0x46546C67, 2, 12 + 8 + len(j) + 8 + len(bi))
            + struct.pack("<II", len(j), 0x4E4F534A)
            + j
            + struct.pack("<II", len(bi), 0x004E4942)
            + bi
        )


def leer_glb(ruta):
    """Lo contrario de escribir_glb: {nombre: (P, N, UV, C, I[, UV2])}."""
    import json

    with open(ruta, "rb") as f:
        b = f.read()
    lj = int.from_bytes(b[12:16], "little")
    j = json.loads(b[20 : 20 + lj])
    base = 20 + lj + 8
    tipos = {5126: "<f4", 5125: "<u4", 5121: "u1"}
    anchos = {"SCALAR": 1, "VEC2": 2, "VEC3": 3, "VEC4": 4}

    def lee(k):
        a = j["accessors"][k]
        v = j["bufferViews"][a["bufferView"]]
        t = np.dtype(tipos[a["componentType"]])
        n = anchos[a["type"]]
        x = np.frombuffer(b, t, a["count"] * n, base + v["byteOffset"]).reshape(-1, n)
        return x.astype("f8") / (255 if a.get("normalized") else 1) if t.kind == "f" or a.get("normalized") else x

    sal = {}
    for nodo in j["nodes"]:
        p = j["meshes"][nodo["mesh"]]["primitives"][0]
        A = p["attributes"]
        d = [
            lee(A["POSITION"]),
            lee(A["NORMAL"]),
            lee(A["TEXCOORD_0"]) if "TEXCOORD_0" in A else None,
            lee(A["COLOR_0"]) if "COLOR_0" in A else None,
            lee(p["indices"]).reshape(-1, 3).astype("i4"),
        ]
        sal[nodo["name"]] = tuple(d + ([lee(A["TEXCOORD_1"])] if "TEXCOORD_1" in A else []))
    return sal
