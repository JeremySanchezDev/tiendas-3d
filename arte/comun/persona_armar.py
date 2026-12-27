"""Junta las piezas de la persona: ropa simulada, cabeza, manos, botas, sombrero o gorra y mochila; reparte la textura, la pinta y ata cada vértice al esqueleto. Cada tienda tiene la suya."""

import os
import numpy as np
from scipy.spatial import cKDTree
from persona import *
from malla import escribir_glb
from ruido import Ruido3, azar, espectral, normal_de, suave, a8
from tejido import dibujo, tejer, HILOS

N_AT = 2048
# carta: ancho y alto en metros, píxeles por metro
CARTAS = dict(
    torso=(1.12, 0.62, 780),
    manga=(0.400, 0.43, 780),
    mangaI=(0.400, 0.43, 780),
    pierna=(0.575, 0.75, 780),
    piernaI=(0.575, 0.75, 780),
    cabeza=(0.570, 0.36, 1500),
    pelo=(0.60, 0.25, 760),
    mano=(0.245, 0.27, 1200),
    bota=(0.47, 0.36, 800),
    copa=(1.07, 0.355, 840),
    bajo=(1.07, 0.136, 700),
    cinta=(0.68, 0.034, 1300),
    mochila=(0.52, 0.53, 1330),
    panel=(0.30, 0.38, 260),
    correa=(0.83, 0.056, 1000),
    gorra=(0.66, 0.30, 1240),
)


def repartir():
    """Coloca las cartas en el atlas, cada una en el hueco donde menos sobre, dejando margen entre ellas."""
    L = sorted(CARTAS, key=lambda n: -max(CARTAS[n][0], CARTAS[n][1]) * CARTAS[n][2])
    libres = [(0, 0, N_AT, N_AT)]
    sal = {}
    for n in L:
        an, al, k = CARTAS[n]
        w, h = int(np.ceil(an * k)) + 12, int(np.ceil(al * k)) + 12
        op = [(q[1] + h, q[0], q[1]) for q in libres if q[2] >= w and q[3] >= h]
        if not op:
            raise SystemExit(f"no cabe {n} {w}x{h}; libres {libres}")
        _, x, y = min(op)
        sal[n] = (x + 6, y + 6, k)
        F = []
        for X, Y, W, H in libres:
            if x >= X + W or x + w <= X or y >= Y + H or y + h <= Y:
                F.append((X, Y, W, H))
                continue
            F += [
                q
                for q in (
                    (X, Y, x - X, H),
                    (x + w, Y, X + W - x - w, H),
                    (X, Y, W, y - Y),
                    (X, y + h, W, Y + H - y - h),
                )
                if q[2] > 20 and q[3] > 20
            ]
        F = list(dict.fromkeys(F))
        libres = [
            a
            for a in F
            if not any(
                a != b and a[0] >= b[0] and a[1] >= b[1] and a[0] + a[2] <= b[0] + b[2] and a[1] + a[3] <= b[1] + b[3]
                for b in F
            )
        ]
    return sal


# ───────── piezas
def diezmar(P, I, caras):
    import bpy
    from bl import limpiar

    if len(I) <= caras:
        return P, I
    limpiar()
    me = bpy.data.meshes.new("d")
    me.from_pydata(P.tolist(), [], I.tolist())
    o = bpy.data.objects.new("d", me)
    bpy.context.scene.collection.objects.link(o)
    m = o.modifiers.new("d", "DECIMATE")
    m.ratio = caras / len(I)
    m.use_collapse_triangulate = True
    e = o.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh()
    e.calc_loop_triangles()
    Q = np.empty(len(e.vertices) * 3, "f4")
    e.vertices.foreach_get("co", Q)
    J = np.empty(len(e.loop_triangles) * 3, "i4")
    e.loop_triangles.foreach_get("vertices", J)
    return alisar(*compacta(Q.reshape(-1, 3).astype(float), J.reshape(-1, 3)))


def alisar(P, I):
    """Quita las astillas (triángulos larguísimos y finos, que salen como rayas negras): se cambia su lado largo por la otra diagonal."""
    for _ in range(12):
        E = P[np.roll(I, -1, 1)] - P[I]
        L = np.linalg.norm(E, axis=2)
        A = np.linalg.norm(np.cross(E[:, 0], E[:, 1]), axis=1)
        malas = np.where(L.max(1) ** 2 > 9 * A)[0]
        if not len(malas):
            break
        lados = {}
        tocados = set()
        cambios = 0
        for t, tri in enumerate(I):
            for j in range(3):
                lados[(tri[j], tri[(j + 1) % 3])] = t
        for t in malas[np.argsort(-(L[malas].max(1) ** 2 / (A[malas] + 1e-15)))]:
            j = int(L[t].argmax())
            a, b, x = I[t][j], I[t][(j + 1) % 3], I[t][(j + 2) % 3]
            u = lados.get((b, a))
            if u is None or t in tocados or u in tocados:
                continue
            y = [v for v in I[u] if v not in (a, b)]
            if len(y) != 1 or y[0] == x or (x, y[0]) in lados or (y[0], x) in lados:
                continue
            I[t] = (a, y[0], x)
            I[u] = (y[0], b, x)
            tocados |= {t, u}
            cambios += 1
        if not cambios:
            break
    return compacta(P, I)


def grad(f, P, h=0.0007):
    return unit(np.stack([f(P + np.eye(3)[k] * h) - f(P - np.eye(3)[k] * h) for k in range(3)], -1))


def solido(f, lo, hi, paso, caras):
    P, _, I = mallar(f, lo, hi, paso)
    P, I = diezmar(P, I, caras)
    return P, grad(f, P), I


def dobladillo(P, N, I, lazo, hacia, atras, k=(0.004, 0.012)):
    """Vuelve la tela hacia dentro en un borde abierto, para que se vea su grosor. hacia: centro del hueco; atras: dirección que entra en la prenda."""
    c = P[lazo].mean(0) if hacia is None else hacia
    d = c - P[lazo]
    d -= np.outer(d @ atras, atras)
    d = unit(d)
    A = P[lazo] + d * k[0] + atras * 0.002
    B = P[lazo] + d * k[0] * 1.6 + atras * k[1]
    ar = cKDTree(P)
    for Z, f in (
        (A, 0.8),
        (B, 1.3),
    ):  # si la prenda se abre hacia el borde, el doblez la sigue por dentro en vez de asomar
        for _ in range(4):
            q = ar.query(Z, k=5)[1]
            h = ((Z[:, None] - P[q]) * N[q]).sum(-1).max(1)
            Z -= N[q[:, 0]] * np.clip(h + k[0] * f, 0, 0.03)[:, None]
    n = len(P)
    m = len(lazo)
    j = np.arange(m)
    s = np.roll(j, -1)
    Q = np.concatenate([P, P[lazo], A, B])
    M = np.concatenate([N, unit(N[lazo] - atras), unit(d - atras * 0.4), d])
    t = lambda a, b: np.concatenate(
        [
            np.stack([n + a * m + s, n + a * m + j, n + b * m + s], 1),
            np.stack([n + a * m + j, n + b * m + j, n + b * m + s], 1),
        ]
    )
    return Q, M, np.concatenate([I, t(0, 1), t(1, 2)])


def prenda(carpeta, n, caras):
    q = np.load(f"{carpeta}/{n}.npz")
    P, I = q["P"].astype(float), q["I"].astype(int)
    M = vecinos(len(P), I)
    bd = np.unique(np.concatenate(bordes(I)))
    L = P.copy()
    for l in bordes(I):
        for _ in range(10):
            L[l] = L[l] * 0.5 + (L[np.roll(l, 1)] + L[np.roll(l, -1)]) * 0.25
    for _ in range(2):
        R = M @ L
        R[bd] = L[bd]
        L = L * 0.55 + R * 0.45
    H = normales(L, I)
    P2, I2 = diezmar(L, I, caras)
    d, k = cKDTree(L).query(P2, k=4)
    w = 1 / (d + 1e-4)
    return P2, unit((H[k] * w[..., None]).sum(1)), I2, (L, H)


def correa(ropa, lado):
    """Tirante plano que se apoya en la camisa."""
    from scipy.interpolate import CubicSpline

    L, H = ropa
    C = np.array(
        [
            (0.058, 1.300, 0.150),
            (0.074, 1.362, 0.112),
            (0.090, 1.392, 0.045),
            (0.098, 1.372, -0.035),
            (0.101, 1.300, -0.092),
            (0.106, 1.210, -0.115),
            (0.124, 1.120, -0.098),
            (0.152, 1.062, -0.045),
            (0.163, 1.030, 0.025),
            (0.138, 1.000, 0.098),
            (0.100, 0.992, 0.150),
        ]
    ) * vec(lado, 1, 1)
    t = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(C, axis=0), axis=1))])
    n = 36
    s = np.linspace(0, t[-1], n)
    Q = CubicSpline(t, C)(s)
    arbol = cKDTree(L)
    M = np.zeros_like(Q)
    for v in range(4):
        d, k = arbol.query(Q, k=8)
        w = (1 / (d + 0.004))[..., None]
        h = unit((H[k] * w).sum(1))
        b = (L[k] * w).sum(1) / w.sum(1)
        alto = ((Q - b) * h).sum(1)
        toca = suave(0.0, 0.05, s) * suave(0.0, 0.05, t[-1] - s)
        Q = Q + h * ((0.0065 - alto) * toca)[:, None]
        M = h
        if v < 3:
            Q[1:-1] = Q[1:-1] * 0.5 + (Q[:-2] + Q[2:]) * 0.25
    M[0] = M[-1] = vec(0, 0.3, 1)
    T = unit(np.gradient(Q, axis=0))
    M = unit(M - T * (M * T).sum(1, keepdims=True))
    B = np.cross(T, M)
    an = np.where(s < t[6], 0.0205, 0.0110)
    an = np.convolve(np.pad(an, 3, "edge"), np.ones(7) / 7, "valid")
    g = 0.0036
    per = np.array([(-1, -1), (-1.0, 0.6), (-0.86, 1), (0, 1.12), (0.86, 1), (1.0, 0.6), (1, -1)])
    n2 = len(per)
    P = Q[:, None] + B[:, None] * (per[None, :, :1] * an[:, None, None]) + M[:, None] * (per[None, :, 1:] * g)
    U = np.stack(np.broadcast_arrays(s[:, None], (per[None, :, 0] + 1.3) * 0.022), -1)
    j = np.arange((n - 1) * n2).reshape(n - 1, n2)[:, :-1].ravel()
    I = np.concatenate([np.stack([j, j + n2, j + 1], 1), np.stack([j + 1, j + n2, j + n2 + 1], 1)])
    P = P.reshape(-1, 3)
    N = normales(P, I)
    if (N * np.repeat(M, n2, 0)).sum(1).mean() < 0:
        I = I[:, ::-1]
        N = -N
    return P, N, I, U.reshape(-1, 2), Q


def mochila(P):
    Q = espejo(P)
    d = caja(P, (0, 1.145, 0.188), (0.122, 0.160, 0.050), 0.042)
    d = une(d, elipsoide(P, (0, 1.105, 0.196), (0.133, 0.130, 0.068)), 0.05)
    s = d - 0.0050 - 0.004 * suave(0.02, 0.0, np.abs(P[..., 1] - 1.168 - Q[..., 0] ** 2 * 2.4))
    tapa = np.maximum(s, 1.165 + Q[..., 0] ** 2 * 2.4 - P[..., 1])
    d = une(d, np.maximum(tapa, 0.150 - P[..., 2]), 0.0025)
    d = une(d, caja(P, (0, 1.048, 0.254), (0.080, 0.052, 0.015), 0.015), 0.008)
    d = une(
        d,
        cadena(
            P,
            [(-0.028, 1.300, 0.165), (-0.020, 1.335, 0.168), (0.020, 1.335, 0.168), (0.028, 1.300, 0.165)],
            [0.0055] * 4,
            0.006,
        ),
        0.004,
    )
    return une(d, esfera(P, (0, 1.158, 0.272), 0.0125), 0.002)


def faja(G, U, fuera):
    """Rejilla de anillos cerrados -> P, N, I, uv con las normales hacia fuera."""
    m, n = G.shape[:2]
    j = np.arange((m - 1) * n).reshape(m - 1, n)[:, :-1].ravel()
    I = np.concatenate([np.stack([j, j + 1, j + n], 1), np.stack([j + 1, j + n + 1, j + n], 1)])
    P = G.reshape(-1, 3)
    N = normales(P, I).reshape(m, n, 3)
    if np.abs(G[:, 0] - G[:, -1]).max() < 1e-9:
        q = unit(N[:, 0] + N[:, -1])
        N[:, 0] = N[:, -1] = q
    N = N.reshape(-1, 3)
    mal = (N * fuera(P)).sum(1).mean() < 0
    return P, -N if mal else N, I[:, ::-1] if mal else I, U.reshape(-1, 2)


def sombrero():
    """Sombrero cajamarquino de palma: copa alta y redonda, ala ancha casi plana, cinta oscura y un lazo plano a la izquierda."""
    n = 56
    th = np.linspace(0, 2 * np.pi, n + 1)
    ax, bz, ALA = 0.0885, 0.1065, 2.42
    fa = azar(5).random(6) * 6.28
    c, s = np.cos(0.075), np.sin(0.075)
    cen = vec(0, 1.624, 0.013)
    copa = [
        (1.055, 0.0065),
        (1.03, 0.014),
        (1.02, 0.035),
        (1.0, 0.070),
        (0.975, 0.100),
        (0.93, 0.124),
        (0.84, 0.140),
        (0.70, 0.149),
        (0.50, 0.1545),
        (0.28, 0.157),
        (0.004, 0.158),
    ]
    eh, ee = [h for _, h in copa[:6]], [e for e, _ in copa[:6]]

    def aro(e, h, th=th):
        ala = np.clip((e - 1.05) / (ALA - 1.05), 0, 1)
        k = ala * ala * (3 - 2 * ala)
        co, se = np.cos(th), np.sin(th)
        y = h + k * (0.014 * co * co - 0.012 * se * se) + ala * 0.0022 * sum(np.sin(q * th + fa[q]) for q in (3, 5))
        z = bz * e * se * (1 - 0.10 * ala)
        return np.stack([ax * e * co, y * c - z * s, y * s + z * c], -1) + cen

    abajo = (
        [(1.02, -0.004)]
        + [(1.02 + 1.40 * t, -0.004) for t in np.linspace(0.10, 0.97, 8)]
        + [(ALA - 0.005, -0.0022), (ALA + 0.005, 0.0002)]
    )
    arriba = (
        [(ALA + 0.005, 0.0002), (ALA - 0.005, 0.0026)]
        + [(1.02 + 1.40 * t, 0.0042) for t in np.linspace(0.97, 0.08, 9)]
        + copa
    )
    sal = []
    for perf, carta, f in ((abajo, "bajo", lambda P: vec(0, -1, 0)), (arriba, "copa", lambda P: vec(0, 1, 0))):
        G = np.array([aro(*q) for q in perf])
        v = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(G, axis=0), axis=2).mean(1))]) + 0.001
        sal.append((*faja(G, np.stack(np.broadcast_arrays((th * 0.160)[None], v[:, None]), -1), f), carta))
    radial = lambda P: unit((P - cen) * vec(1, 0, 1))
    en = lambda h, d, th=th: aro(np.interp(h, eh, ee) + d / 0.0975, h, th)
    h0, h1 = 0.0095, 0.0375
    G = np.array(
        [
            en(h, d)
            for h, d in ((h0, 0.0), (h0 + 0.0006, 0.0015), ((h0 + h1) / 2, 0.0019), (h1 - 0.0006, 0.0015), (h1, 0.0))
        ]
    )
    sal.append(
        (
            *faja(
                G,
                np.stack(
                    np.broadcast_arrays(
                        (th / (2 * np.pi) * 0.64)[None], np.array([0, 0.001, 0.014, 0.027, 0.028])[:, None]
                    ),
                    -1,
                ),
                radial,
            ),
            "cinta",
        )
    )
    for an, al, d, pin in (
        (0.40, 0.0215, 0.0046, 0.52),
        (0.085, 0.0255, 0.0066, 0),
    ):  # el lazo: dos vueltas planas y el nudo que las sujeta
        x, y = np.linspace(-1, 1, 13), np.linspace(-1, 1, 5)
        X, Y = np.meshgrid(x, y)
        H = (h0 + h1) / 2 + Y * al / 2 * (1 - pin * (1 - np.abs(X)) ** 1.6)
        D = (
            0.0012
            + (d - 0.0012) * np.clip(1 - np.abs(Y) ** 6, 0, 1) * np.clip(1 - np.abs(X) ** 8, 0, 1)
            - (0.0018 * (1 - np.abs(X)) ** 3 if pin else 0)
        )
        G = np.array([[en(H[i, j], D[i, j], np.pi + X[i, j] * an / 2) for j in range(len(x))] for i in range(len(y))])
        sal.append(
            (*faja(G, np.stack([0.660 + X * (0.013 if pin else 0.0045), 0.014 + Y * 0.012], -1), radial), "cinta")
        )
    return sal


# ───────── cartas
def angulo(P, c, eje, frente):
    """Ángulo alrededor de una recta, con el corte en el lado opuesto a `frente`."""
    X = unit(frente - eje * np.dot(frente, eje))
    Y = np.cross(eje, X)
    d = P - c
    return np.arctan2(d @ Y, d @ X)


def envolver(P, N, I, ang, v, radio):
    """UV cilíndrica en metros. Los triángulos que cruzan el corte se llevan sus propias copias de los vértices; el que tapa un polo se parte en tres."""
    a = ang[I]
    sal = a.max(1) - a.min(1) > np.pi
    a = np.where(sal[:, None] & (a < 0), a + 2 * np.pi, a)
    polo = a.max(1) - a.min(1) > np.pi
    V = v[I]
    if polo.any():
        T, at, vt = I[polo], a[polo], V[polo]
        n = len(P) + np.arange(len(T))
        P, N = np.concatenate([P, P[T].mean(1)]), np.concatenate([N, unit(N[T].mean(1))])
        L = [(I[~polo], a[~polo], V[~polo])]
        for j in range(3):
            k = (j + 1) % 3
            x = at[:, j]
            y = x + (at[:, k] - x + np.pi) % (2 * np.pi) - np.pi
            b = np.stack([x, y, (x + y) / 2], 1)
            b += 2 * np.pi * (b.min(1) < -np.pi)[:, None]
            L.append((np.stack([T[:, j], T[:, k], n], 1), b, np.stack([vt[:, j], vt[:, k], vt.mean(1)], 1)))
        I, a, V = (np.concatenate([q[z] for q in L]) for z in range(3))
    return esquinas(P, N, I, np.stack([(a + np.pi) * radio, V], -1).reshape(-1, 2))


def esquinas(P, N, I, uv):
    k = np.concatenate([I.ravel()[:, None], np.round(uv * 1e6)], 1)
    _, prim, inv = np.unique(k, axis=0, return_index=True, return_inverse=True)
    q = I.ravel()[prim]
    return P[q], N[q], inv.reshape(-1, 3), uv[prim]


class Cuerpo:
    """Acumula piezas con su carta, su material y sus pesos."""

    def __init__(self, atlas):
        self.a = atlas
        self.L = []
        self.k = 0

    def mete(self, P, N, I, uv, carta, W, tinte=(1, 1, 1), grupo="cuerpo"):
        x, y, k = self.a[carta]
        uv = np.asarray(uv, float)
        dim = np.array(CARTAS[carta][:2])
        cab = np.clip(uv, 0, dim)
        fuera = (np.abs(uv - cab).max(1) > 0.004).mean()
        uv = cab  # nada pinta fuera de su sitio
        if fuera > 0.004:
            print(f"  {carta}: {fuera:.1%} de los vértices no cabe en la carta", flush=True)
        self.L.append(
            dict(
                P=P,
                N=unit(N),
                I=I,
                m=uv,
                UV=(np.asarray(uv) * k + [x, y]) / N_AT,
                carta=carta,
                W=W,
                C=np.broadcast_to(np.asarray(tinte, float), (len(P), 3)),
                g=grupo,
            )
        )

    def junta(self, grupos):
        L = [q for q in self.L if q["g"] in grupos]
        o = np.cumsum([0] + [len(q["P"]) for q in L])
        return {k: np.concatenate([q[k] for q in L]) for k in ("P", "N", "UV", "C", "W")} | {
            "I": np.concatenate([q["I"] + b for q, b in zip(L, o)])
        }


def duro(n, hueso):
    W = np.zeros((n, len(HUESOS)), "f4")
    W[:, NUM[hueso] if isinstance(hueso, str) else hueso] = 1
    return W


def ablandar(W, I, vueltas, quieto=None):
    M = vecinos(len(W), I)
    R = W.copy()
    for _ in range(vueltas):
        R = 0.4 * R + 0.6 * (M @ R)
        if quieto is not None:
            R[quieto] = W[quieto]
    return R / R.sum(1, keepdims=True)


# ───────── pintura
def rasteriza(cu):
    """Para cada píxel del atlas: posición en el cuerpo, normal, coordenadas en metros y a qué carta pertenece."""
    D = np.zeros((N_AT, N_AT, 8), "f4")
    Q = np.full((N_AT, N_AT), -1, "i2")
    nom = list(CARTAS)
    vistas = set()
    for q in cu.L:
        if q["carta"] in vistas and q["g"] == "espejo":
            continue
        vistas.add(q["carta"])
        T = q["UV"] * N_AT - 0.5
        A = np.concatenate([q["P"], q["N"], q["m"]], 1).astype("f4")
        c = nom.index(q["carta"])
        for t in q["I"]:
            p = T[t]
            x0, y0 = np.floor(p.min(0)).astype(int)
            x1, y1 = np.ceil(p.max(0)).astype(int) + 1
            x0, y0 = max(x0, 0), max(y0, 0)
            x1, y1 = min(x1, N_AT), min(y1, N_AT)
            d = (p[1, 0] - p[0, 0]) * (p[2, 1] - p[0, 1]) - (p[2, 0] - p[0, 0]) * (p[1, 1] - p[0, 1])
            if abs(d) < 1e-7 or x1 <= x0 or y1 <= y0:
                continue
            Y, X = np.mgrid[y0:y1, x0:x1]
            b = ((X - p[0, 0]) * (p[2, 1] - p[0, 1]) - (p[2, 0] - p[0, 0]) * (Y - p[0, 1])) / d
            g = ((p[1, 0] - p[0, 0]) * (Y - p[0, 1]) - (X - p[0, 0]) * (p[1, 1] - p[0, 1])) / d
            e = -0.02
            m = (b >= e) & (g >= e) & (b + g <= 1 - e)
            if m.any():
                w = np.stack([1 - b - g, b, g], -1)[m]
                D[Y[m], X[m]] = w @ A[t]
                Q[Y[m], X[m]] = c
    return D, Q, nom


C_ = lambda *c: np.array(c, float) / 255
mez = lambda a, b, t: a + (b - a) * np.clip(t, 0, 1)[..., None]
linea = lambda d, w: np.clip(1 - np.abs(d) / w, 0, 1)


def pintar(cu, z=False):
    D, Q, nom = rasteriza(cu)
    at = cu.a
    A = np.zeros((N_AT, N_AT, 3))
    H = np.zeros((N_AT, N_AT))
    R = np.full((N_AT, N_AT), 0.8)
    O = np.ones((N_AT, N_AT))
    r3 = Ruido3(4)
    r4 = Ruido3(9)
    fi = espectral(N_AT, N_AT, 0.7, 3)
    ve = espectral(N_AT, N_AT, 0.9, 5, estirar=(1, 0.10))
    ho = espectral(N_AT, N_AT, 0.9, 6, estirar=(0.10, 1))
    di = np.roll(ve, 0)
    yy, xx = np.mgrid[0:N_AT, 0:N_AT]
    sarga = np.sin((xx + yy) * 1.9) * 0.5 + fi * 0.5

    def en(*c):
        return np.isin(Q, [nom.index(x) for x in c])

    def pon(m, col, h, r, o=1.0):
        A[m] = np.clip(col, 0, 1)
        H[m] = h
        R[m] = np.clip(r, 0.05, 1)
        O[m] = o

    q = lambda m: (D[m][:, :3].astype(float), D[m][:, 3:6].astype(float), D[m][:, 6:8].astype(float))
    # camisa de lino
    m = en("torso", "manga", "mangaI")
    P, N, U = q(m)
    S = espejo(P)
    lino = 0.5 * ve[m] + 0.5 * ho[m]
    n = r3(P, 0.09)
    tb = (S - HOMBRO) @ A1
    t = (S - CODO) @ A2
    mg = en("manga", "mangaI")[m]
    col = C_(226, 219, 204) * (1 + 0.030 * lino + 0.022 * fi[m] + 0.028 * n)[:, None]
    h = 0.10 * lino + 0.06 * fi[m]
    cos = np.zeros(len(P))
    at_ = P[:, 2] > 0.02
    canesu = at_ & ~mg
    cos = np.maximum(cos, linea(P[:, 1] - 1.272 - S[:, 0] * 0.06, 0.0022) * canesu)
    cos = np.maximum(cos, linea(P[:, 1] - 1.391, 0.0022) * ~mg)
    cos = np.maximum(cos, linea(P[:, 1] - 0.856, 0.0018) * ~mg)
    cos = np.maximum(cos, linea(tb - 0.012, 0.0024) * (S[:, 0] > 0.14))
    cos = np.maximum(cos, linea(t - (PUNO - 0.047), 0.003) * mg)
    tapeta = (P[:, 2] < -0.02) & ~mg
    cos = np.maximum(cos, linea(np.abs(P[:, 0]) - 0.0155, 0.0016) * tapeta)
    bot = np.zeros(len(P))
    aro = np.zeros(len(P))
    for y in (1.372, 1.285, 1.195, 1.105, 1.015, 0.925):
        d = np.hypot(P[:, 0], P[:, 1] - y)
        bot = np.maximum(bot, suave(0.0062, 0.0052, d) * tapeta)
        aro = np.maximum(aro, suave(0.0092, 0.0066, d) * tapeta)
    punt = np.sin((U[:, 0] + U[:, 1]) * 2100) > -0.2
    pes = np.zeros(len(P))
    for d in (P[:, 1] - 1.2675 - S[:, 0] * 0.06, P[:, 1] - 1.2765 - S[:, 0] * 0.06):
        pes = np.maximum(pes, linea(d, 0.0011) * canesu)
    pes = np.maximum(pes, linea(P[:, 1] - 0.861, 0.0011) * ~mg) * punt
    mugre = (suave(0.93, 0.84, P[:, 1]) * 0.35 * ~mg + suave(PUNO - 0.06, PUNO, t) * 0.5 * mg) * (not z)
    col = mez(col, C_(186, 166, 134), mugre * np.clip(0.4 + 0.7 * r4(P, 0.05), 0, 1) * 0.55)
    col = col * (1 - 0.20 * cos - 0.16 * aro * (1 - bot))[:, None]
    col = mez(col, C_(240, 236, 226) * 0.93, pes * 0.7)
    col = mez(col, C_(122, 88, 56), bot)
    pon(
        m,
        col,
        h - 0.9 * cos + 0.5 * pes + 1.4 * bot,
        0.86 + 0.05 * n - 0.45 * bot,
        1 - 0.22 * cos - 0.15 * aro * (1 - bot),
    )
    # vaquero
    m = en("pierna", "piernaI")
    P, N, U = q(m)
    S = espejo(P)
    ej = np.stack(
        [
            np.interp(P[:, 1], [0.26, 0.50, 0.86], [0.098, 0.093, 0.088]),
            P[:, 1],
            np.interp(P[:, 1], [0.26, 0.50, 0.86], [0.02, 0.002, 0.010]),
        ],
        1,
    )
    a = np.arctan2(S[:, 0] - ej[:, 0], -(P[:, 2] - ej[:, 2]))
    n = r3(P, 0.07)
    luz = (
        0.55 * np.exp(-(((a - 0.15) / 0.62) ** 2)) * suave(0.36, 0.52, P[:, 1]) * suave(0.95, 0.74, P[:, 1])
        + 0.42 * np.exp(-(((P[:, 1] - 0.50) / 0.075) ** 2)) * np.exp(-(((a - 0.1) / 0.7) ** 2))
        + 0.34 * np.exp(-(((np.abs(a) - 2.9) / 0.6) ** 2)) * suave(0.58, 0.76, P[:, 1])
        + 0.13
    )
    arr = np.clip(r3(P * vec(1, 3.2, 1), 0.05), -1, 1)
    luz = np.clip(luz + 0.16 * arr * (luz > 0.12) + 0.07 * n, 0, 1)
    hilo = 0.55 * sarga[m] + 0.45 * ve[m]
    col = mez(C_(34, 50, 84), C_(124, 148, 180), luz**1.15 * 0.80) * (1 + 0.085 * hilo + 0.05 * ve[m])[:, None]
    cos = np.maximum(linea(a - 1.58, 0.012), linea(np.abs(S[:, 0]) - 0.001, 0.003) * (P[:, 1] > 0.74))
    pes = np.maximum(linea(np.abs(a - 1.58) - 0.075, 0.011), linea(np.abs(S[:, 0]) - 0.007, 0.0011) * (P[:, 1] > 0.76))
    bx, by = S[:, 0] - 0.088, P[:, 1] - 0.872
    bor = np.maximum(
        np.abs(bx) - 0.064 + 0.10 * np.clip(-by, 0, 1), np.maximum(by - 0.072, -by - 0.082 + np.abs(bx) * 0.34)
    )
    bols = P[:, 2] > 0.03
    pes = np.maximum(pes, linea(bor + 0.004, 0.0012) * bols)
    pes = np.maximum(pes, linea(bor + 0.0105, 0.0011) * bols)
    cos = np.maximum(cos, linea(bor, 0.0024) * bols)
    punt = np.sin((U[:, 0] + U[:, 1]) * 1700) > -0.35
    col = mez(col, col * 0.60, cos)
    col = mez(col, C_(196, 138, 66), pes * punt * 0.85)
    barro = suave(0.40, 0.27, P[:, 1]) * np.clip(0.25 + 0.9 * r4(P, 0.04), 0, 1) * (not z)
    col = mez(col, C_(150, 124, 94), barro * 0.55)
    pon(m, col, 0.22 * hilo - 1.1 * cos + 0.6 * pes * punt + 0.25 * luz, 0.90 - 0.05 * luz, 1 - 0.30 * cos)
    # piel
    m = en("cabeza", "mano")
    P, N, U = q(m)
    S = espejo(P)
    cab = en("cabeza")[m]
    n = r3(P, 0.03)
    base = C_(173, 119, 88)
    rojo = np.zeros(len(P))
    for c, s, f in (
        ((0.040, 1.530, -0.066), 0.019, 0.55),
        ((0, 1.540, -0.105), 0.013, 0.55),
        ((0.080, 1.556, 0.010), 0.022, 0.70),
        ((0, 1.470, -0.075), 0.013, 0.25),
    ):
        rojo += f * np.exp(-((np.linalg.norm(S - vec(*c), axis=1) / s) ** 2)) * cab
    L = np.stack([(S - MUNECA) @ A2, S @ vec(0, 0, -1)], 1)
    rojo += np.where(
        cab, 0, 0.40 * np.exp(-(((L[:, 0] - 0.082) / 0.012) ** 2)) + 0.35 * np.exp(-(((L[:, 0] - 0.108) / 0.010) ** 2))
    )
    col = mez(base, C_(178, 92, 70), rojo) * (1 + 0.035 * n + 0.018 * fi[m])[:, None]
    col = mez(col, C_(138, 88, 64), suave(1.50, 1.40, P[:, 1]) * 0.35 * cab)
    h = 0.05 * fi[m] + 0.10 * r3(P, 0.006, 2)
    ru = 0.52 + 0.05 * n - 0.08 * np.exp(-(((S[:, 0]) / 0.02) ** 2)) * cab
    fr = cab & (P[:, 2] < -0.045)
    ex, ey = S[:, 0] - OJO[0], P[:, 1] - OJO[1]
    ey = ey - ex * 0.10
    w = np.clip(1 - (ex / 0.0142) ** 2, 0, 1)
    su, inf = 0.0056 * w**0.8, -0.0042 * w**0.9
    ab = fr & (w > 0) & (ey < su) & (ey > inf)
    par = fr & (np.abs(ex) < 0.0175) & (np.abs(ey) < 0.012)
    blanco = C_(226, 219, 208) * (1 - 0.34 * suave(0.0024, 0.0, su - ey) - 0.22 * (1 - w))[:, None]
    ri = np.hypot(ex + 0.0004, ey - 0.0004)
    iris = mez(C_(92, 56, 30), C_(38, 22, 14), suave(0.0024, 0.0060, ri) * 0.9)
    iris = mez(iris, C_(10, 7, 6), suave(0.0030, 0.0024, ri))
    o = mez(blanco, iris, suave(0.0063, 0.0056, ri))
    bri = np.hypot(ex * np.sign(P[:, 0]) + 0.0019, ey - 0.0023)
    o = mez(o, np.ones(3), suave(0.0013, 0.0007, bri))
    col = np.where(ab[:, None], o, col)
    ru = np.where(ab, 0.12, ru)
    pest = (
        np.maximum(
            suave(0.0013, 0.0004, np.abs(ey - su - 0.0003)) * (w > 0.02),
            0.45 * suave(0.0009, 0.0002, np.abs(ey - inf)) * (w > 0.1),
        )
        * fr
    )
    col = mez(col, C_(24, 15, 12), pest)
    plie = suave(0.0011, 0.0002, np.abs(ey - su - 0.0036)) * (w > 0.12) * fr
    col = mez(col, C_(118, 72, 52), plie * 0.7)
    h = h + np.where(par & ~ab, 0.9, 0) - 1.2 * plie
    col = mez(col, C_(140, 88, 66), 0.35 * suave(0.012, 0.004, np.abs(ey)) * fr * ~ab * (np.abs(ex) < 0.02))
    cx = ex + 0.001
    cy = P[:, 1] - 1.5840 - 0.0042 * np.clip(1 - ((cx - 0.003) / 0.021) ** 2, -1, 1)
    an = np.interp(cx, [-0.0165, -0.010, 0.012, 0.0235], [0.0016, 0.0030, 0.0024, 0.0004])
    ceja = fr & (cx > -0.0165) & (cx < 0.0235)
    pelos = np.sin((cx * 2.2 + P[:, 1] * 2.6) * 2600 + fi[m] * 2) * 0.5 + 0.5
    ce = suave(1.25, 0.75, np.abs(cy) / np.maximum(an, 1e-5)) * ceja
    col = mez(col, C_(26, 18, 15), ce * (0.62 + 0.38 * pelos))
    h = h + ce * pelos * 0.5
    ly = P[:, 1] - 1.5007 - S[:, 0] * 0.07
    arcs = np.clip(1 - (S[:, 0] / 0.0228) ** 2, 0, 1)
    lab = fr & (ly < 0.0066 * arcs**0.7 - 0.0009 * np.exp(-((S[:, 0] / 0.003) ** 2))) & (ly > -0.0080 * arcs**0.7)
    col = np.where(lab[:, None], mez(col, C_(150, 82, 72), np.full(len(P), 0.72)), col)
    ru = np.where(lab, 0.40, ru)
    boca = fr * suave(0.0010, 0.0003, np.abs(ly)) * suave(0.0245, 0.020, S[:, 0])
    col = mez(col, C_(74, 34, 30), boca * 0.9)
    nar = fr * suave(0.0030, 0.0014, np.linalg.norm((S - vec(0.0060, 1.5325, -0.0985)) * vec(1, 1.3, 0.5), axis=1))
    col = mez(col, C_(58, 30, 24), nar * 0.85)
    oreja = np.linalg.norm((S - vec(0.086, 1.544, 0.004)) / vec(0.026, 0.050, 0.036), axis=1) < 1
    cuero = cab & ~oreja & (pelo(P) < 0.0025) & ((S[:, 0] < 0.0735) | (P[:, 1] > 1.592))
    col = np.where(cuero[:, None], C_(40, 29, 25), col)
    una = ~cab & (L[:, 0] > 0.076) & (L[:, 0] < 0.090) & ((S - MUNECA) @ vec(0, 0, 0) > 1)
    pon(m, np.where(una[:, None], C_(208, 158, 134), col), h, ru, 1 - 0.35 * plie - 0.3 * nar - 0.25 * boca)
    # pelo
    m = en("pelo")
    P, N, U = q(m)
    an_ = np.arctan2(P[:, 0], P[:, 2] - 0.013)
    lac = r3(P * vec(1, 0.16, 1), 0.011, 3)
    mech = r4(P * vec(1, 0.10, 1), 0.030, 2)
    hebra = np.clip(0.46 + 0.30 * lac + 0.20 * mech + 0.13 * ve[m], 0, 1)
    col = mez(C_(17, 12, 11), C_(74, 54, 43), hebra**1.8 * 0.85)
    pon(m, col, 2.4 * hebra, 0.46 + 0.16 * (1 - hebra), 0.55 + 0.45 * hebra)
    if z:
        from persona_tienda import pintar as propias

        propias(en, pon, q, fi, ve, r3)
    else:
        rusticas(at, en, pon, q, fi, ve, r3, r4)
    # sangrado: los colores siguen un poco más allá de cada carta para que no asome el fondo al reducir
    from scipy.ndimage import distance_transform_edt

    d, (jy, jx) = distance_transform_edt(Q < 0, return_indices=True)
    A, H, R, O = A[jy, jx], H[jy, jx], R[jy, jx], O[jy, jx]
    return A, H, R, O


def rusticas(at, en, pon, q, fi, ve, r3, r4):
    """Las cartas propias del vivero: botas de jebe con tierra, sombrero de palma y mochila tejida."""
    # botas de jebe
    m = en("bota")
    P, N, U = q(m)
    S = espejo(P)
    n = r3(P, 0.05)
    su_ = suave(0.0265, 0.0235, P[:, 1])
    tie = np.clip(suave(0.16, 0.01, P[:, 1]) * 1.1 + 0.55 * r4(P, 0.035) - 0.28, 0, 1)
    polvo = np.clip(0.18 + 0.30 * r3(P, 0.018) + 0.3 * suave(0.3, 0.9, N[:, 1]), 0, 1)
    col = mez(C_(38, 52, 40), C_(62, 76, 58), 0.5 + 0.5 * n)
    col = mez(col, C_(150, 122, 78), su_)
    col = mez(col, C_(120, 94, 66), np.clip(tie * 0.85 + polvo * 0.28, 0, 0.92))
    pla = suave(0.314, 0.318, P[:, 1])
    col = mez(col, col * 0.72, pla)
    pon(
        m,
        col,
        0.5 * tie * (1 + r3(P, 0.006, 2)) + 0.06 * fi[m],
        0.38 + 0.42 * tie + 0.20 * polvo + 0.15 * su_,
        1 - 0.25 * suave(0.0300, 0.0245, np.abs(P[:, 1] - 0.0255)) * 0,
    )
    # palma: dos familias de fibras que se cruzan en diagonal, con una vuelta marcada cada 3 cm, donde quien teje añade hebras
    for c in ("copa", "bajo"):
        m = en(c)
        P, N, U = q(m)
        v = np.maximum(U[:, 1], 0)
        k = np.floor(v / 0.030).astype(int)
        f = v / 0.030 - k
        ra = np.hypot(P[:, 0], P[:, 2] - 0.013)
        rk = np.bincount(k, ra) / np.maximum(np.bincount(k), 1)
        s = U[:, 0] / 0.160 / (2 * np.pi) * np.maximum(np.round(2 * np.pi * rk[k] / 0.0066), 8)
        t = f * 5
        a, b = s + t, s - t
        ia, ib = np.floor(a), np.floor(b)
        cima = (ia + ib) % 2 < 1
        fa, lar, i = np.where(cima, a - ia, b - ib), np.where(cima, b - ib, a - ia), np.where(cima, ia, ib + 500)
        w = np.sin(i * 12.9898 + k * 78.233) * 43758.5453
        w = w - np.floor(w)
        lomo = np.sqrt(np.clip(1 - (2 * fa - 1) ** 2, 0, 1)) * (0.55 + 0.45 * np.sin(np.pi * lar))
        vu = suave(0.075, 0.02, np.minimum(f, 1 - f))
        rem = suave(0.0085, 0.0065, v if c == "copa" else v.max() - v)
        tr = np.abs(((U[:, 0] / 0.0052 + v / 0.004) % 1) - 0.5) * 2
        col = (
            mez(C_(204, 178, 126), C_(243, 230, 197), 0.18 + 0.46 * w + 0.30 * lomo + 0.06 * cima)
            * (0.74 + 0.26 * lomo**0.7 - 0.07 * vu)[:, None]
        )
        col = mez(col, C_(222, 199, 150) * (0.70 + 0.30 * tr)[:, None], rem)
        col = col * (1 + 0.035 * r3(P, 0.06) + 0.02 * fi[m])[:, None] * (0.90 if c == "bajo" else 1)
        pon(m, col, 1.1 * lomo * (1 - rem) + 0.7 * vu + 1.3 * tr * rem, 0.66 - 0.08 * lomo, 0.66 + 0.34 * lomo**0.7)

    # cinta de tafetán, y tejidos: mochila y tirantes
    def tejido(c, hx, hy, sem, gira=False, **o):
        x, y, k = at[c]
        w, h = int(CARTAS[c][0] * k) + 2, int(CARTAS[c][1] * k) + 2
        W_, H_ = (h, w) if gira else (w, h)
        T_, al, ao = tejer(W_ * 2, H_ * 2, hy if gira else hx, hx if gira else hy, sem, **o)
        T_ = ((T_**2.2).reshape(H_, 2, W_, 2, 3).mean((1, 3))) ** (1 / 2.2)
        al, ao = (z.reshape(H_, 2, W_, 2).mean((1, 3)) for z in (al, ao))
        if gira:
            T_, al, ao = T_.transpose(1, 0, 2), al.T, ao.T
        F = lambda z: np.zeros((N_AT, N_AT, *z.shape[2:]))
        a, b, d = F(T_), F(al), F(ao)
        a[y : y + h, x : x + w], b[y : y + h, x : x + w], d[y : y + h, x : x + w] = T_, al, ao
        return a, b, d

    m = en("cinta")
    P, N, U = q(m)
    ca = 0.5 + 0.5 * np.sin(U[:, 0] * 2 * np.pi / 0.0023)
    bor = np.maximum(suave(0.0026, 0.0014, U[:, 1]), suave(0.0254, 0.0266, U[:, 1]))
    pon(
        m,
        C_(38, 31, 32) * (0.84 + 0.24 * ca + 0.05 * fi[m])[:, None] * (1 - 0.25 * bor)[:, None],
        0.45 * ca * (1 - bor) + 0.5 * bor,
        0.60 - 0.08 * ca,
        1 - 0.10 * (1 - ca),
    )
    a, b, d = tejido("mochila", 214, 190, 8, banda=16)
    a2, b2, d2 = tejido("mochila", 214, 190, 15, gira=True, banda=16)
    m = en("mochila")
    P, N, U = q(m)
    S = espejo(P)
    bt = P[:, 1] - 1.165 - S[:, 0] ** 2 * 2.4
    tapa = (bt > 0) & (P[:, 2] > 0.150)
    bol = caja(P, (0, 1.048, 0.254), (0.080, 0.052, 0.015), 0.015) < 0.006
    bolb = (
        suave(0.0052, 0.0025, np.abs(np.maximum(np.abs(P[:, 0]) - 0.080, np.abs(P[:, 1] - 1.048) - 0.052) + 0.0052))
        * bol
    )
    col = np.where((tapa | bol)[:, None], a2[m], a[m])
    h = np.where(tapa | bol, b2[m], b[m]) * 1.2
    ao = np.where(tapa | bol, d2[m], d[m])
    cue = np.maximum(suave(0.0135, 0.0115, bt) * (bt > 0) * (P[:, 2] > 0.150), bolb)
    cue = np.maximum(cue, suave(1.306, 1.311, P[:, 1]))
    cue = np.maximum(cue, suave(0.997, 0.990, P[:, 1]))
    lat = suave(
        0.0,
        0.010,
        np.maximum(np.abs(P[:, 0]) - 0.112 - 0.010 * tapa, np.maximum(P[:, 1] - 1.291, 1.000 - P[:, 1]))
        + 0.030 * suave(0.225, 0.185, P[:, 2]),
    ) * suave(0.55, 0.75, np.abs(N[:, 2]) * -1 + 1.30)
    cue = np.maximum(cue, lat * suave(0.35, 0.1, lat) * 0)
    col = mez(col, C_(62, 24, 38) * (1 + 0.07 * fi[m] + 0.05 * ve[m])[:, None], lat)
    h = h * (1 - lat) + 0.5 * ve[m] * lat
    ao = ao * (1 - lat) + 0.95 * lat
    piel_ = C_(104, 62, 34) * (1 + 0.10 * r3(P, 0.02) + 0.04 * fi[m])[:, None]
    col = mez(col, piel_, cue)
    pesp = linea(np.abs(bt - 0.0100), 0.0012) * (np.sin(P[:, 0] * 1500) > -0.3) * (P[:, 2] > 0.150) * cue
    col = mez(col, C_(222, 196, 150), pesp)
    som = suave(0.012, 0.0, -bt) * (bt < 0) * (P[:, 2] > 0.15)
    bo = suave(0.0165, 0.0140, np.linalg.norm(P - vec(0, 1.158, 0.272), axis=1))
    col = mez(col, C_(196, 40, 60) * (0.75 + 0.5 * (fi[m] * 0.2 + 0.5))[:, None], bo)
    pon(
        m,
        col * (1 - 0.35 * som)[:, None],
        h * (1 - cue) + 0.2 * r3(P, 0.004, 2) * cue + 0.5 * pesp + bo * fi[m] * 0.8,
        0.93 - 0.36 * cue * (1 - bo),
        ao * (1 - 0.45 * som) * (1 - cue) + cue * 0.92,
    )
    m = en("panel")
    P, N, U = q(m)
    pon(m, C_(52, 24, 34) * (1 + 0.07 * fi[m] + 0.05 * ve[m])[:, None], 0.5 * ve[m], 0.94)
    a, b, d = tejido("correa", 26, 270, 5, gira=True, tocapu=False, banda=10)
    m = en("correa")
    P, N, U = q(m)
    f = U[:, 1] / 0.022 - 1.3
    lados = suave(0.78, 0.84, np.abs(f))
    fr_ = np.abs(f)
    mot = np.abs(((U[:, 0] / 0.018) % 1) - 0.5) * 2
    ro = suave(0.05, -0.05, fr_ - 0.62 * (1 - mot) - 0.08)
    col = mez(C_(112, 24, 42), C_(232, 176, 58), ro)
    col = mez(col, C_(30, 40, 78), suave(0.05, -0.05, fr_ - 0.30 * (1 - mot) + 0.02))
    col = mez(col, C_(232, 222, 200), linea(fr_ - 0.74, 0.05))
    hil = np.sin(U[:, 0] * 2100) * np.sin(U[:, 1] * 2600)
    pon(
        m,
        mez(col, C_(70, 18, 32), lados) * (0.90 + 0.10 * hil)[:, None],
        0.8 * hil,
        0.93,
        0.86 + 0.14 * np.clip(hil, 0, 1),
    )


def armar(carpeta, salida, tex, tienda):
    """tienda: vivero o zocalo. salida: carpeta donde queda persona_<tienda>.glb"""
    z = tienda == "zocalo"
    import persona_tienda as PT
    from PIL import Image
    from ao import hornea
    import time

    t0 = time.time()
    at = repartir()
    cu = Cuerpo(at)
    up = vec(0, 1, 0)
    nH = len(HUESOS)
    aviso = lambda *a: print(*a, f"{time.time() - t0:.0f} s", flush=True)
    # camisa
    P, N, I, ropa = prenda(carpeta, "camisa", 5200)
    S = espejo(P)
    t = (S - CODO) @ A2
    tb = (S - HOMBRO) @ A1
    mg = (tb > 0.03) & (S[:, 0] > 0.17)
    P = P + N * (0.0042 * mg * suave(PUNO - 0.050, PUNO - 0.040, t))[:, None]
    for l in bordes(I):
        c = P[l].mean(0)
        if c[1] > 1.35:
            P, N, I = dobladillo(P, N, I, l, None, -up, (0.004, 0.03))
        elif abs(c[0]) > 0.2:
            P, N, I = dobladillo(P, N, I, l, None, -A2 * vec(np.sign(c[0]), 1, 1), (0.006, 0.02))
        else:
            P, N, I = dobladillo(P, N, I, l, None, up, (0.003, 0.02))
    S = espejo(P)
    g = P[I].mean(1)
    G = espejo(g)
    tb = (G - HOMBRO) @ A1
    lejos = np.linalg.norm(np.cross(G - HOMBRO, A1), axis=1)
    mg = (
        (G[:, 0] > 0.150)
        & (tb > 0.006)
        & (lejos < 0.16)
        & ((G - vec(0.135, 1.24, 0.02)) @ unit(vec(0.86, 0.42, 0)) > 0)
    )
    W = np.zeros((len(P), nH), "f4")
    y = P[:, 1]
    vb = np.zeros(len(P), bool)
    vb[I[mg].ravel()] = True
    izq = P[:, 0] < 0
    ant = ((S - CODO) @ unit(A1 + A2)) > 0
    W[~vb & (y < 0.985), NUM["cadera"]] = 1
    W[~vb & (y >= 0.985) & (y < 1.125), NUM["columna"]] = 1
    W[~vb & (y >= 1.125), NUM["pecho"]] = 1
    W[~vb & (y >= 1.396)] = 0
    W[~vb & (y >= 1.396), NUM["cuello"]] = 1
    for lado, zo in (("D", ~izq), ("I", izq)):
        W[vb & zo & ~ant, NUM["brazo" + lado]] = 1
        W[vb & zo & ant, NUM["ante" + lado]] = 1
    f = 0.60 * suave(0.955, 0.835, y) * ~vb
    der = suave(-0.05, 0.05, P[:, 0])
    W *= (1 - f)[:, None]
    W[:, NUM["musloD"]] += f * der
    W[:, NUM["musloI"]] += f * (1 - der)
    soldP, inv = np.unique(np.round(P * 1e5).astype(np.int64), axis=0, return_inverse=True)
    inv = inv.ravel()
    acc = np.zeros((len(soldP), nH))
    np.add.at(acc, inv, W)
    acc /= acc.sum(1, keepdims=True)
    W = ablandar(acc, inv[I], 26)[inv]
    k = ~mg
    c = vec(0, 0, 0.012)
    a = angulo(P, c, up, vec(0, 0, 1))
    p, n, i, uv = envolver(P, N, I[k], a, 1.425 - y, 0.1700)
    idx = cKDTree(P).query(p)[1]
    cu.mete(p, n, i, uv, "torso", W[idx], TINTE["camisa"])
    for s, carta in ((1, "manga"), (-1, "mangaI")):
        zo = mg & (g[:, 0] * s > 0)
        e = vec(s, 1, 1)
        q = P * e
        ej = np.where(
            ((q - CODO) @ unit(A1 + A2) > 0)[:, None],
            CODO + np.outer((q - CODO) @ A2, A2),
            HOMBRO + np.outer((q - HOMBRO) @ A1, A1),
        )
        X = unit(vec(1, 0.3, 0) - A1 * np.dot(vec(1, 0.3, 0), A1))
        Y = np.cross(A1, X)
        d = q - ej
        a = np.arctan2(d @ Y, d @ X)
        v = np.where((q - CODO) @ unit(A1 + A2) > 0, 0.275 + (q - CODO) @ A2, (q - HOMBRO) @ A1) + 0.02
        p, n, i, uv = envolver(P, N, I[zo], a, v, 0.0590)
        cu.mete(p, n, i, np.maximum(uv, 0), carta, W[cKDTree(P).query(p)[1]], TINTE["camisa"])
    aviso("camisa", len(I))
    # pantalón
    P, N, I, _ = prenda(carpeta, "pantalon", 4400)
    S = espejo(P)
    y = P[:, 1]
    Pz = PT.alargar(P) if z else P
    izq = P[:, 0] < 0
    W = np.zeros((len(P), nH), "f4")
    ingle = y > 0.895 - 0.9 * np.clip(S[:, 0] - 0.02, 0, 0.02) + 0.35 * np.clip(S[:, 0] - 0.09, -0.03, 1) - 0.05 * (
        P[:, 2] > 0.05
    )
    W[ingle, NUM["cadera"]] = 1
    for lado, zo in (("D", ~izq), ("I", izq)):
        W[~ingle & zo & (y >= 0.49), NUM["muslo" + lado]] = 1
        W[~ingle & zo & (y < 0.49), NUM["pierna" + lado]] = 1
    W = ablandar(W, I, 30)
    g = P[I].mean(1)
    for s, carta in ((1, "pierna"), (-1, "piernaI")):
        lad = g[:, 0] * s > 0
        q = P * vec(s, 1, 1)
        cx = np.interp(y, [0.26, 0.50, 0.86], [0.098, 0.093, 0.088])
        cz = np.interp(y, [0.26, 0.50, 0.86], [0.02, 0.002, 0.012])
        a = np.arctan2(q[:, 2] - cz, q[:, 0] - cx)
        p, n, i, uv = envolver(P, N, I[lad], a, 1.0 - y, 0.0860)
        w = cKDTree(P).query(p)[1]
        cu.mete(Pz[w], n, i, np.maximum(uv, 0), carta, W[w], TINTE["pantalon"])
    aviso("pantalón", len(I))
    # cabeza y pelo
    P, N, I = solido(
        lambda X: np.maximum(cabeza(X), 1.352 - X[..., 1]), (-0.11, 1.34, -0.13), (0.11, 1.70, 0.13), 0.0031, 4600
    )
    y = P[:, 1]
    W = np.zeros((len(P), nH), "f4")
    b = suave(1.415, 1.480, y - (P[:, 2] - 0.0) * 0.25)
    W[:, NUM["cabeza"]] = b
    W[:, NUM["cuello"]] = 1 - b
    a = angulo(P, vec(0, 0, 0.004), up, vec(0, 0, -1))
    p, n, i, uv = envolver(P, N, I, a, 1.70 - y, 0.0860)
    cu.mete(p, n, i, uv, "cabeza", W[cKDTree(P).query(p)[1]])
    P, N, I = solido(pelo, (-0.11, 1.45, -0.12), (0.11, 1.71, 0.14), 0.0052, 1000)
    a = angulo(P, vec(0, 0, 0.013), up, vec(0, 0, 1))
    p, n, i, uv = envolver(P, N, I, a, 1.705 - P[:, 1], 0.0900)
    cu.mete(p, n, i, np.maximum(uv, 0), "pelo", duro(len(p), "cabeza"))
    aviso("cabeza")
    # manos
    f = lambda X: np.maximum(une(mano(X), brazo(X), 0.004), (CODO + A2 * (PUNO - 0.03) - X) @ A2)
    P, N, I = solido(f, (0.34, 0.74, -0.25), (0.60, 1.04, 0.03), 0.0030, 1600)
    t = (P - MUNECA) @ A2
    X = unit(vec(1, 0.4, 0) - A2 * np.dot(vec(1, 0.4, 0), A2))
    Y = np.cross(A2, X)
    d = P - MUNECA
    a = np.arctan2(d @ Y + 0.010 * suave(0.02, 0.06, t), d @ X + 0.012 * suave(0.02, 0.06, t))
    p, n, i, uv = envolver(P, N, I, a, t + 0.155, 0.0350)
    b = suave(-0.030, 0.012, (p - MUNECA) @ A2)
    for s, L in ((1, "D"), (-1, "I")):
        W = np.zeros((len(p), nH), "f4")
        W[:, NUM["mano" + L]] = b
        W[:, NUM["ante" + L]] = 1 - b
        cu.mete(
            p * vec(s, 1, 1),
            n * vec(s, 1, 1),
            i if s > 0 else i[:, ::-1],
            uv,
            "mano",
            W,
            grupo="cuerpo" if s > 0 else "espejo",
        )
    # botas
    P, N, I = solido(bota, (0.03, -0.01, -0.22), (0.18, 0.33, 0.11), 0.0052, 1200)
    I = I[P[I][..., 1].min(1) < 0.15] if z else I
    a = angulo(P, vec(0.103, 0, -0.035), up, vec(0, 0, 1))
    d = np.hypot(P[:, 0] - 0.103, P[:, 2] + 0.035)
    p, n, i, uv = envolver(P, N, I, a, 0.345 - P[:, 1], 0.0700)
    W = np.zeros((len(p), nH), "f4")
    b = suave(0.075, 0.135, p[:, 1] + (p[:, 2] - 0.02) * 0.5)
    u = suave(-0.045, -0.085, p[:, 2]) * (1 - b)
    for s, L in ((1, "D"), (-1, "I")):
        V = W.copy()
        V[:, NUM["pierna" + L]] = b
        V[:, NUM["punta" + L]] = u
        V[:, NUM["pie" + L]] = 1 - b - u
        cu.mete(
            p * vec(s, 1, 1),
            n * vec(s, 1, 1),
            i if s > 0 else i[:, ::-1],
            uv,
            "bota",
            V,
            grupo="cuerpo" if s > 0 else "espejo",
        )
    aviso("manos y botas")
    # mochila
    P, N, I = solido(mochila, (-0.17, 0.95, 0.10), (0.17, 1.36, 0.31), 0.0048, 2800)
    g = P[I].mean(1)
    gn = N[I].mean(1)
    dentro = (g[:, 2] < 0.168) & (gn[:, 2] < -0.55)
    fondo = np.clip(0.232 - P[:, 2], 0, 0.13)
    u = np.clip(P[:, 0], -0.145, 0.145) + np.sign(P[:, 0]) * fondo * suave(0.085, 0.125, np.abs(P[:, 0])) * 0.85
    v = (
        1.335
        - P[:, 1]
        + 0.085
        - fondo * suave(1.262, 1.300, P[:, 1]) * 0.8
        + fondo * suave(1.035, 1.000, P[:, 1]) * 0.8
    )
    p, n, i, uv = esquinas(
        P,
        N,
        I[~dentro],
        np.stack([np.clip(u + 0.26, 0.001, 0.519), np.clip(v, 0.001, 0.529)], -1)[I[~dentro]].reshape(-1, 2),
    )
    cu.mete(p, n, i, uv, "mochila", duro(len(p), "pecho"), grupo="mochila")
    p, n, i, uv = esquinas(P, N, I[dentro], np.stack([P[:, 0] + 0.15, 1.34 - P[:, 1]], -1)[I[dentro]].reshape(-1, 2))
    cu.mete(p, n, i, np.clip(uv, 0, 1), "panel", duro(len(p), "pecho"), grupo="mochila")
    for s in (1, -1):
        p, n, i, uv, _ = correa(ropa, s)
        cu.mete(p, n, i, uv, "correa", duro(len(p), "pecho"), grupo="mochila" if s > 0 else "mochilaI")
    for p, n, i, uv, carta in [(*q, "gorra") for q in PT.gorra(faja)] if z else sombrero():
        cu.mete(p, n, i, uv, carta, duro(len(p), "cabeza"), grupo="gorro")
    aviso("mochila y gorro")
    fin = "persona" if not z else "persona_z"
    A, H, R, O = pintar(cu, z)
    n = normal_de(H, 0.85, False)
    os.makedirs(tex, exist_ok=True)
    Image.fromarray(a8(A)).save(f"{tex}/{fin}_albedo.png")
    Image.fromarray(np.dstack([a8(n[..., 0] * 0.5 + 0.5), a8(n[..., 1] * 0.5 + 0.5), a8(R), a8(O)]), "RGBA").save(
        f"{tex}/{fin}_nra.png"
    )
    aviso("pintura")
    extra = {
        "huesos": [[n_, p_, [round(float(x), 5) for x in o]] for n_, p_, o in HUESOS],
        "a1": A1.round(5).tolist(),
        "a2": A2.round(5).tolist(),
        "agarre": AGARRE.round(5).tolist(),
    }
    nombre = f"persona_{tienda}"
    base = {"cuerpo", "espejo", "mochila", "mochilaI", "gorro"}
    J = cu.junta(base)
    C = J["C"].copy()
    if z:
        C[
            np.concatenate(
                [np.full(len(q["P"]), q["carta"] in ("torso", "manga", "mangaI")) for q in cu.L if q["g"] in base]
            )
        ] = (0.36, 0.40, 0.47)  # camisa azul gris
    Hn = hornea({nombre: (J["P"], J["N"], J["UV"], C, J["I"])}, 0.32, 96, suelo=0)
    P, N, UV, C4, I = Hn[nombre]
    w = J["W"]
    o = np.argsort(-w, 1)[:, :4]
    v = np.take_along_axis(w, o, 1)
    v[v < 0.02] = 0
    v /= v.sum(1, keepdims=True)
    b = np.round(v * 255).astype(int)
    b[:, 0] += 255 - b.sum(1)
    o[b == 0] = 0
    escribir_glb(
        f"{salida}/{nombre}.glb",
        {nombre: (P, N, UV, C4, I, None, None, o.astype("u1"), b.astype("u1"))},
        {nombre: extra},
    )
    aviso(nombre, len(P), "vértices", len(I), "triángulos")


TINTE = {"camisa": (1, 1, 1), "pantalon": (1, 1, 1)}
