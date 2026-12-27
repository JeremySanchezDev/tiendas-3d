"""Cuerpos humanos a partir de la malla base y las formas de MakeHuman (dominio público, CC0). Devuelve vértices en metros, mirando hacia -z, con los pies en y = 0.
Los datos vienen dentro del paquete de Python `anny` (carpeta data/mpfb2); HUMANOS apunta ahí."""

import glob, gzip, json, os
import numpy as np

RAIZ = os.environ.get("HUMANOS", "")
_mem = {}


def base():
    """Malla base: V, caras por grupo (cuadros), UV y sus índices."""
    if "b" in _mem:
        return _mem["b"]
    V, T, G, U, g = [], [], {}, {}, ""
    for l in open(f"{RAIZ}/3dobjs/base.obj", encoding="utf8"):
        p = l.split()
        if not p:
            continue
        if p[0] == "v":
            V.append([float(x) for x in p[1:4]])
        elif p[0] == "vt":
            T.append([float(x) for x in p[1:3]])
        elif p[0] in "go":
            g = p[1] if len(p) > 1 else ""
        elif p[0] == "f":
            q = [a.split("/") for a in p[1:]]
            G.setdefault(g, []).append([int(a[0]) - 1 for a in q])
            U.setdefault(g, []).append([int(a[1]) - 1 for a in q])
    _mem["b"] = (
        np.array(V),
        {k: np.array(v) for k, v in G.items()},
        np.array(T),
        {k: np.array(v) for k, v in U.items()},
    )
    return _mem["b"]


def forma(nombre):
    """Desplazamientos de una forma: «nose/nose-hump-incr», «macrodetails/asian-female-young»…"""
    if nombre in _mem:
        return _mem[nombre]
    r = f"{RAIZ}/targets/{nombre}.target.gz"
    D = np.zeros((len(base()[0]), 3))
    abre = gzip.open
    if not os.path.exists(r):
        r = f"{os.path.dirname(RAIZ)}/faceunits01/targets/{nombre}.target"
        abre = open
    with abre(r, "rt", encoding="utf8") as f:
        for l in f:
            if l[0] in "#\n":
                continue
            i, x, y, z = l.split()
            D[int(i)] = float(x), float(y), float(z)
    _mem[nombre] = D
    return D


def tres(x, a, b, c):
    return [(n, w) for n, w in ((a, max(0, 1 - 2 * x)), (b, 1 - abs(2 * x - 1)), (c, max(0, 2 * x - 1))) if w > 1e-6]


def esculpir(
    hombre=0.0, vejez=0.0, musculo=0.5, peso=0.5, alto=None, ideal=0.6, etnia=(0.45, 0.4, 0.15), detalles=None
):
    """etnia = (asiático, caucásico, africano). vejez 0 = 25 años, 1 = 90. alto en metros."""
    V = base()[0].copy()
    gen = [("male", hombre), ("female", 1 - hombre)]
    ed = [("young", 1 - vejez), ("old", vejez)]
    for e, we in zip(("asian", "caucasian", "african"), etnia):
        for g, wg in gen:
            for a, wa in ed:
                if we * wg * wa > 1e-6:
                    V += forma(f"macrodetails/{e}-{g}-{a}") * we * wg * wa
    for g, wg in gen:
        for a, wa in ed:
            for m, wm in tres(musculo, "minmuscle", "averagemuscle", "maxmuscle"):
                for p, wp in tres(peso, "minweight", "averageweight", "maxweight"):
                    k = wg * wa * wm * wp
                    if k < 1e-6:
                        continue
                    V += forma(f"macrodetails/universal-{g}-{a}-{m}-{p}") * k
                    f = f"macrodetails/proportions/{g}-{a}-{m}-{p}-{'idealproportions' if ideal >= 0.5 else 'uncommonproportions'}"
                    if os.path.exists(f"{RAIZ}/targets/{f}.target.gz"):
                        V += forma(f) * k * abs(2 * ideal - 1)
    for n, k in (detalles or {}).items():
        for m in [n] if not n.count("*") else [n.replace("*", "l"), n.replace("*", "r")]:
            V += forma(m) * k
    V = V * (-0.1, 0.1, -0.1)
    cu = np.unique(base()[1]["body"])
    V[:, 1] -= V[cu, 1].min()
    k = alto / V[cu, 1].max() if alto else 1.0
    _mem["escala"] = k
    return V * k


def gesto(*nombres):
    """Suma de formas en metros y en los ejes de la tienda, a la escala del último cuerpo esculpido. Se escribe «nombre» o («nombre», cuánto)."""
    return (
        sum(forma(n if isinstance(n, str) else n[0]) * (1 if isinstance(n, str) else n[1]) for n in nombres)
        * np.array([-0.1, 0.1, -0.1])
        * _mem["escala"]
    )


def articulacion(V, n):
    """Centro de un cubo «joint-…»."""
    G = base()[1]
    return V[np.unique(G[f"joint-{n}"])].mean(0)


def pesos(cual="default"):
    """{hueso: (índices, pesos)}"""
    k = "w" + cual
    if k not in _mem:
        _mem[k] = {
            h: (np.array([int(a[0]) for a in L], int), np.array([float(a[1]) for a in L]))
            for h, L in json.load(open(f"{RAIZ}/rigs/standard/weights.{cual}.json"))["weights"].items()
            if L
        }
    return _mem[k]


def triangulos(Q):
    return np.concatenate([Q[:, [0, 1, 2]], Q[:, [0, 2, 3]]]) if Q.shape[1] == 4 else Q


# ───────── esqueleto completo y poses
def esqueleto(V):
    """{hueso: (padre, cabeza, cola)} del esqueleto completo, medido sobre los vértices V. Los nombres llevan .L y .R como en el original: L queda en -x."""
    R = json.load(open(f"{RAIZ}/rigs/standard/rig.default.json"))

    def punto(q):
        if q["strategy"] == "CUBE":
            return articulacion(V, q["cube_name"][6:])
        return V[q["vertex_index"]] if q["strategy"] == "VERTEX" else V[q["vertex_indices"]].mean(0)

    return {n: (b["parent"], punto(b["head"]), punto(b["tail"])) for n, b in R.items()}


def arco(a, b):
    """Giro más corto que lleva la dirección a hasta b."""
    a, b = a / np.linalg.norm(a), b / np.linalg.norm(b)
    v, c = np.cross(a, b), float(a @ b)
    K = np.array([[0, -v[2], v[1]], [v[2], 0, -v[0]], [-v[1], v[0], 0]])
    return np.eye(3) + K + K @ K / (1 + c + 1e-9)


def eje(v, grados):
    """Giro alrededor de un eje."""
    v = v / np.linalg.norm(v)
    a = np.radians(grados)
    K = np.array([[0, -v[2], v[1]], [v[2], 0, -v[0]], [-v[1], v[0], 0]])
    return np.eye(3) + np.sin(a) * K + (1 - np.cos(a)) * K @ K


def posar(V, giros):
    """Mueve el cuerpo con el esqueleto completo. giros: {hueso: giro 3x3 en ejes del mundo, aplicado sobre lo que ya giró su padre}."""
    E = esqueleto(V)
    M = {}

    def m(h):
        if h not in M:
            p, c, _ = E[h]
            A = m(p) if p else np.eye(4)
            if h in giros:
                G = np.eye(4)
                G[:3, :3] = giros[h]
                q = A[:3, :3] @ c + A[:3, 3]
                G[:3, 3] = q - giros[h] @ q
                A = G @ A
            M[h] = A
        return M[h]

    S, W = np.zeros((len(V), 3, 4)), np.zeros(len(V))
    for h, (i, w) in pesos().items():
        if h in E:
            S[i] += w[:, None, None] * m(h)[None, :3]
            W[i] += w
    k = W > 1e-6
    S[k] /= W[k, None, None]
    S[~k] = np.eye(4)[:3]
    cub = {g: np.unique(q) for g, q in base()[1].items() if g.startswith("joint")}
    R = (S[..., :3] @ V[..., None])[..., 0] + S[..., 3]
    # los cubos de articulación viajan con el hueso que nace en ellos
    for h, (_, c, _) in E.items():
        for g, q in cub.items():
            if np.linalg.norm(V[q].mean(0) - c) < 1e-6 and not W[q].any():
                R[q] = V[q] @ m(h)[:3, :3].T + m(h)[:3, 3]
    return R
