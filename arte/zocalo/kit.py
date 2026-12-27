"""Herramientas para modelar piezas técnicas en milímetros: cajas con cantos, placas recortadas, cilindros, cables, ventiladores y tornillos.
Ejes: x a la derecha, y hacia arriba, z hacia quien mira. Cada cara toma su trozo del atlas al tamaño real."""

import os, sys

AQ = os.path.dirname(os.path.abspath(__file__))
sys.path[:0] = [AQ, os.path.join(AQ, "..", "comun")]
import numpy as np
from atlas_piezas import LUCES, rect
from laminas import MM
from malla import Malla, unit, vec
from ruido import azar

E3 = np.eye(3)
T2 = 2 * np.pi
NEUTRAS = {
    "aletas",
    "hex",
    "malla",
    "bobina",
    "tapa_cap",
    "conector",
    "ranura",
    "tornillo",
    "contactos",
}  # celdas grises que toman el color de la pieza; las demás ya traen el suyo
# cara -> (eje, signo, derecha, abajo) vistas desde fuera
CARAS = {
    "X": (0, 1, -E3[2], -E3[1]),
    "x": (0, -1, E3[2], -E3[1]),
    "Y": (1, 1, E3[0], E3[2]),
    "y": (1, -1, E3[0], -E3[2]),
    "Z": (2, 1, E3[0], -E3[1]),
    "z": (2, -1, -E3[0], -E3[1]),
}
NEGRO, GRAF, GRIS, PLATA, BLANCO, ORO = (
    (0.022, 0.023, 0.025),
    (0.055, 0.057, 0.062),
    (0.28, 0.285, 0.29),
    (0.80, 0.81, 0.82),
    (0.86, 0.865, 0.86),
    (0.90, 0.66, 0.30),
)


def rot(eje, a):
    c, s = np.cos(a), np.sin(a)
    return {
        "x": np.array([[1, 0, 0], [0, c, -s], [0, s, c]]),
        "y": np.array([[c, 0, s], [0, 1, 0], [-s, 0, c]]),
        "z": np.array([[c, -s, 0], [s, c, 0], [0, 0, 1]]),
    }[eje]


class Kit:
    def __init__(s, d=0, sem=1):
        s.m, s.d, s.r, s.pila, s.M, s.t = Malla(), d, azar(sem), [], np.eye(3), np.zeros(3)
        s.luz, s._L = 0.0, []  # luz: cuánto alumbra lo que se dibuje desde ahora

    # ── marco de referencia
    def en(s, t=(0, 0, 0), R=None):
        s.pila.append((s.M, s.t))
        s.t = s.t + s.M @ np.asarray(t, float)
        s.M = s.M @ (np.eye(3) if R is None else R)
        return s

    def __enter__(s):
        return s

    def __exit__(s, *a):
        s.M, s.t = s.pila.pop()

    def _mete(s, P, T, tin, I, N):
        P = np.asarray(P, float).reshape(-1, 3)
        s._L.append(np.full(len(P), s.luz))
        s.m.agrega(P @ s.M.T + s.t, T, tin, I, None if N is None else np.asarray(N, float) @ s.M.T)

    def seg(s, n, minimo=4):
        return max(minimo, int(round(n * (1, 0.55, 0.32)[s.d])))

    # ── trozos del atlas
    def trozo(s, mat, w, h, veta=None):
        """Rectángulo de textura para una cara de w x h mm. veta: 'u' o 'v' fuerza hacia dónde corre el cepillado."""
        a = np.array(rect(mat))
        mw, mh = MM.get(mat, (w, h))
        gira = (veta == "v") if veta else (mat in ("metal", "madera") and h > w * 1.2)
        w, h = (h, w) if gira else (w, h)
        fw, fh = min(1, w / mw), min(1, h / mh)
        o = s.r.random(2) * (1 - np.array([fw, fh]))
        u0, v0 = a[:2] + o * (a[2:] - a[:2])
        du, dv = np.array([fw, fh]) * (a[2:] - a[:2])
        return u0, v0, du, dv, gira

    def uv(s, mat, w, h, S, veta=None):
        """S: coordenadas (0..1, 0..1) dentro de la cara -> atlas."""
        u0, v0, du, dv, g = s.trozo(mat, w, h, veta)
        S = np.asarray(S, float)
        S = S[..., ::-1] if g else S
        return np.stack([u0 + S[..., 0] * du, v0 + S[..., 1] * dv], -1)

    def deco(s, celda, S, r=None):
        """Celda entera (o el recorte r = x0, y0, x1, y1 de 0 a 1) sobre la cara."""
        a = np.array(rect(celda, 2))
        r = r or (0, 0, 1, 1)
        S = np.asarray(S, float)
        return np.stack(
            [
                a[0] + (r[0] + S[..., 0] * (r[2] - r[0])) * (a[2] - a[0]),
                a[1] + (r[1] + S[..., 1] * (r[3] - r[1])) * (a[3] - a[1]),
            ],
            -1,
        )

    def cuad(s, o, u, v, mat, tin=(1, 1, 1), deco=None, nu=1, nv=1, veta=None, N=None):
        """Cara plana: o = esquina superior izquierda, u hacia la derecha, v hacia abajo (como se ve de frente)."""
        o, u, v = (np.asarray(q, float) for q in (o, u, v))
        U, V = np.meshgrid(np.linspace(0, 1, nu + 1), np.linspace(0, 1, nv + 1))
        S = np.stack([U, V], -1)
        P = o + U[..., None] * u + V[..., None] * v
        n = unit(np.cross(v, u)) if N is None else N
        j = np.arange(nv * (nu + 1)).reshape(nv, nu + 1)[:, :-1].ravel()
        b = nu + 1
        T = (
            s.deco(deco[0], S, deco[1] if len(deco) > 1 else None)
            if deco
            else s.uv(mat, np.linalg.norm(u), np.linalg.norm(v), S, veta)
        )
        s._mete(
            P,
            T,
            tin,
            np.concatenate([np.stack([j, j + b, j + b + 1], 1), np.stack([j, j + b + 1, j + 1], 1)]),
            np.broadcast_to(n, P.shape).reshape(-1, 3),
        )

    def caja(s, c, t, mat, tin=(1, 1, 1), b=0.0, caras="xXyYzZ", deco=None, veta=None, mats=None, cantos=""):
        """Caja centrada en c. deco: {cara: (celda, recorte?)}; mats: {cara: (material, tinte)}. cantos: caras que pone
        otra pieza, pero con su bisel aquí. Hacia una cara que falta, las de al lado llegan hasta el borde."""
        c, h = np.asarray(c, float), np.abs(np.asarray(t, float)) / 2
        b = 0 if s.d == 2 else min(b, h.min() * 0.7)
        deco = deco or {}
        mats = mats or {}
        esq = {}

        def borde(E):
            """De o a cada lado de la cara, a lo largo de E: (atrás, adelante)."""
            e = np.abs(E).argmax()
            ida, vuelta = ("xyz"[e], "XYZ"[e]) if E[e] > 0 else ("XYZ"[e], "xyz"[e])
            return [E * q * (h[e] - (b if k_ in caras + cantos else 0)) for q, k_ in ((-1, ida), (1, vuelta))]

        for k in caras + cantos:
            a, sg, R, D = CARAS[k]
            n = E3[a] * sg
            hu, hv = np.abs(R) @ h, np.abs(D) @ h
            o = c + n * h[a]
            (u0, u1), (v0, v1) = borde(R), borde(D)
            m, ti = mats.get(k, (mat, (1, 1, 1) if k in deco and deco[k][0] not in NEUTRAS else tin))
            S = np.array([[0, 0], [1, 0], [1, 1], [0, 1]], float)
            P = np.array([o + u0 + v0, o + u1 + v0, o + u1 + v1, o + u0 + v1])
            T = (
                s.deco(deco[k][0], S, deco[k][1] if len(deco[k]) > 1 else None)
                if k in deco
                else s.uv(m, 2 * hu, 2 * hv, S, veta)
            )
            if k in caras:
                s._mete(P, T, ti, [[0, 3, 2], [0, 2, 1]], np.tile(n, (4, 1)))
            esq[(a, sg)] = (
                {tuple(np.sign(np.round((p - c) / h * (1 - 1e-9), 6)).astype(int)): (p, t_) for p, t_ in zip(P, T)},
                n,
                ti,
            )
        if b <= 0:
            return
        for a in range(3):  # cantos
            for a2 in range(a + 1, 3):
                e = 3 - a - a2
                for q in (-1, 1):
                    for q2 in (-1, 1):
                        A, B = esq.get((a, q)), esq.get((a2, q2))
                        if A is None or B is None:
                            continue
                        v = []
                        for z in (-1, 1):
                            g = [0, 0, 0]
                            g[a], g[a2], g[e] = q, q2, z
                            pa, ta = A[0][tuple(g)]
                            pb, _ = B[0][tuple(g)]
                            v.append((pa, ta, pb))
                        P = np.array([v[0][0], v[1][0], v[1][2], v[0][2]])
                        f = np.cross(P[1] - P[0], P[2] - P[0])
                        s._mete(
                            P,
                            [v[0][1], v[1][1], v[1][1], v[0][1]],
                            A[2],
                            [[0, 1, 2], [0, 2, 3]] if f @ (A[1] + B[1]) > 0 else [[0, 2, 1], [0, 3, 2]],
                            [A[1], A[1], B[1], B[1]],
                        )
        for g in np.array(np.meshgrid([-1, 1], [-1, 1], [-1, 1])).T.reshape(-1, 3):
            F = [esq.get((a, g[a])) for a in range(3)]
            if any(f is None for f in F):
                continue
            v = [f[0][tuple(g)] for f in F]
            P = np.array([x[0] for x in v])
            f = np.cross(P[1] - P[0], P[2] - P[0])
            s._mete(P, [v[0][1]] * 3, F[0][2], [[0, 1, 2]] if f @ g > 0 else [[0, 2, 1]], [x[1] for x in F])

    def viga(s, p0, p1, an, al, mat, tin=(1, 1, 1), b=0.0, arriba=(0, 1, 0), caras="xXyYzZ"):
        p0, p1 = np.asarray(p0, float), np.asarray(p1, float)
        X = unit(p1 - p0)
        ar = np.asarray(arriba, float)
        ar = vec(0, 0, 1) if abs(X @ ar) > 0.98 else ar
        Z = unit(np.cross(X, ar))
        Y = np.cross(Z, X)
        with s.en((p0 + p1) / 2, np.stack([X, Y, Z], 1)):
            s.caja((0, 0, 0), (np.linalg.norm(p1 - p0), al, an), mat, tin, b, caras)

    def placa(
        s,
        borde,
        h0,
        h1,
        mat,
        tin=(1, 1, 1),
        b=0.0,
        huecos=(),
        caras="yY",
        lados=True,
        deco=None,
        mat_lado=None,
        tin_lado=None,
        veta=None,
        paso=0,
    ):
        """Plancha recortada: contorno (x, z) con huecos, entre las alturas h0 y h1. b = bisel de los cantos. paso: puntos interiores cada tantos mm, para que la sombra horneada tenga dónde apoyarse."""
        from mathutils.geometry import delaunay_2d_cdt

        def orienta(P, pos):
            P = np.asarray(P, float)
            a = np.sum(P[:, 0] * np.roll(P[:, 1], -1) - np.roll(P[:, 0], -1) * P[:, 1])
            return P if (a > 0) == pos else P[::-1]

        L = [orienta(borde, True)] + [orienta(q, False) for q in huecos]
        b = 0 if s.d == 2 else b
        todo = np.concatenate(L)
        lo, w = todo.min(0), np.ptp(todo, axis=0)

        def normales(P):
            d = unit(np.roll(P, -1, 0) - P)
            return np.stack([d[:, 1], -d[:, 0]], 1)  # hacia fuera del material

        def mete(P, k):
            n = normales(P)
            na = np.roll(n, 1, 0)
            return P - (n + na) / np.maximum(1 + (n * na).sum(1, keepdims=True), 0.35) * k

        X = np.concatenate([mete(P, b) for P in L])
        ar, k = [], 0
        for P in L:
            ar += [(k + i, k + (i + 1) % len(P)) for i in range(len(P))]
            k += len(P)
        if paso and s.d < 2:  # lejos de los bordes, para no hacer triángulos finos
            gx, gz = np.meshgrid(
                np.arange(lo[0] + paso / 2, lo[0] + w[0], paso), np.arange(lo[1] + paso / 2, lo[1] + w[1], paso)
            )
            G = np.stack([gx.ravel(), gz.ravel()], 1)
            lej = np.full(len(G), 1e9)
            for P in L:
                a_, d_ = P, np.roll(P, -1, 0) - P
                u_ = np.clip(((G[:, None] - a_) * d_).sum(-1) / np.maximum((d_ * d_).sum(-1), 1e-9), 0, 1)
                lej = np.minimum(lej, np.linalg.norm(G[:, None] - a_ - u_[..., None] * d_, axis=-1).min(1))
            X = np.concatenate([X, G[lej > paso * 0.35]])
        V, _, F, *_ = delaunay_2d_cdt([tuple(p) for p in X], ar, [], 0, 1e-6)
        V = np.array([tuple(v) for v in V])
        F = np.array([list(f) for f in F])
        c = V[F].mean(1)
        dentro = np.zeros(len(c), int)
        k = 0
        for P in L:
            Q = X[k : k + len(P)]
            k += len(P)
            a, b_ = Q, np.roll(Q, -1, 0)
            cr = ((a[None, :, 1] > c[:, None, 1]) != (b_[None, :, 1] > c[:, None, 1])) & (
                c[:, None, 0]
                < (b_[None, :, 0] - a[None, :, 0])
                * (c[:, None, 1] - a[None, :, 1])
                / (b_[None, :, 1] - a[None, :, 1] + 1e-12)
                + a[None, :, 0]
            )
            dentro += cr.sum(1)
        F = F[dentro % 2 == 1]
        f = V[F[:, 1]] - V[F[:, 0]]
        g = V[F[:, 2]] - V[F[:, 0]]
        z = f[:, 0] * g[:, 1] - f[:, 1] * g[:, 0]
        F = np.where((z > 0)[:, None], F[:, ::-1], F)
        S = (V - lo) / np.maximum(w, 1e-6)  # queda mirando a +y
        for cara, y, I, ny in (("Y", h1, F, 1), ("y", h0, F[:, ::-1], -1)):
            if cara in caras:
                P = np.stack([V[:, 0], np.full(len(V), y), V[:, 1]], 1)
                T = (
                    s.deco(
                        deco[cara][0],
                        S if ny > 0 else S * [1, -1] + [0, 1],
                        deco[cara][1] if len(deco[cara]) > 1 else None,
                    )
                    if deco and cara in deco
                    else s.uv(mat, *w, S, veta)
                )
                s._mete(
                    P,
                    T,
                    (1, 1, 1) if deco and cara in deco and deco[cara][0] not in NEUTRAS else tin,
                    I,
                    np.tile([0, ny, 0], (len(P), 1)),
                )
        if not lados:
            return
        ml, tl = mat_lado or mat, tin if tin_lado is None else tin_lado
        k = 0
        for P in L:
            n = normales(P)
            na = np.roll(n, 1, 0)
            Pi = X[k : k + len(P)]
            k += len(P)
            suave_ = (n * na).sum(1) > 0.80
            j = np.arange(len(P))
            sig = np.roll(j, -1)
            largo = np.linalg.norm(P[sig] - P, axis=1)
            N0 = np.where(suave_[:, None], unit(n + na), n)
            N1 = np.where(suave_[sig][:, None], unit(n + n[sig]), n)  # normal al empezar y al acabar cada lado
            y0, y1 = h0 + (b if "y" in caras else 0), h1 - (b if "Y" in caras else 0)
            u0, v0, du, dv, gi = s.trozo(ml, max(largo.sum(), 1), max(h1 - h0, 0.5), veta)
            ac = np.concatenate([[0], np.cumsum(largo)])
            ac = ac / max(ac[-1], 1e-6)

            def tex(a, v_):
                return np.stack([u0 + (v_ if gi else a) * du, v0 + (a if gi else v_) * dv], -1)

            Q = []
            Nn = []
            T = []
            I = []
            q = 0
            ny = lambda M_: np.stack([M_[:, 0], 0 * M_[:, 0], M_[:, 1]], 1)

            def tira(PA, PB, ya, yb, Na, Nb, va, vb):
                nonlocal q  # PA/PB: contornos abajo y arriba
                m = len(P)
                A0 = np.stack([PA[:, 0], np.full(m, ya), PA[:, 1]], 1)
                A1 = A0[sig]
                B0 = np.stack([PB[:, 0], np.full(m, yb), PB[:, 1]], 1)
                B1 = B0[sig]
                Q.append(np.concatenate([A0, A1, B1, B0]))
                Nn.append(np.concatenate([Na[0], Na[1], Nb[1], Nb[0]]))
                T.append(
                    np.concatenate(
                        [
                            tex(ac[:-1], np.full(m, va)),
                            tex(ac[1:], np.full(m, va)),
                            tex(ac[1:], np.full(m, vb)),
                            tex(ac[:-1], np.full(m, vb)),
                        ]
                    )
                )
                I.append(
                    np.concatenate([np.stack([j, j + 2 * m, j + m], 1), np.stack([j, j + 3 * m, j + 2 * m], 1)]) + q
                )
                q += 4 * m

            lado = (ny(N0), ny(N1))
            arriba = (np.tile([0.0, 1, 0], (len(P), 1)),) * 2
            abajo = (np.tile([0.0, -1, 0], (len(P), 1)),) * 2
            tira(P, P, y0, y1, lado, lado, 1, 0)
            if b > 0 and "Y" in caras:
                tira(P, Pi, y1, h1, lado, arriba, 0.02, 0)
            if b > 0 and "y" in caras:
                tira(Pi, P, h0, y0, abajo, lado, 1, 0.98)
            s._mete(np.concatenate(Q), np.concatenate(T), tl, np.concatenate(I), np.concatenate(Nn))

    def panel(s, x0, z0, x1, z1, y, mat, tin=(1, 1, 1), abajo=False, lado=None):
        """Plancha perforada: repite la celda a tamaño real. abajo: mira hacia -y; lado: normal propia por marco."""
        p = MM[mat][0] * (1 if s.d == 0 else 1)
        a = np.array(rect(mat))
        X = np.append(np.arange(x0, x1 - 1e-6, p), x1)
        Z = np.append(np.arange(z0, z1 - 1e-6, p), z1)
        for i in range(len(X) - 1):
            for j in range(len(Z) - 1):
                w, h = X[i + 1] - X[i], Z[j + 1] - Z[j]
                P = np.array([[X[i], y, Z[j]], [X[i] + w, y, Z[j]], [X[i] + w, y, Z[j] + h], [X[i], y, Z[j] + h]])
                T = a[:2] + np.array([[0, 0], [w / p, 0], [w / p, h / p], [0, h / p]]) * (a[2:] - a[:2])
                s._mete(
                    P,
                    T,
                    tin,
                    [[0, 1, 2], [0, 2, 3]] if abajo else [[0, 3, 2], [0, 2, 1]],
                    np.tile([0, -1 if abajo else 1, 0], (4, 1)),
                )

    def cil(
        s,
        c,
        r,
        h,
        mat,
        tin=(1, 1, 1),
        n=16,
        b=0.0,
        tapa=None,
        eje="y",
        r1=None,
        tin_tapa=None,
        abajo=False,
        mat_tapa=None,
    ):
        """Cilindro (o cono si se da r1) apoyado en c, que crece h sobre su eje."""
        n = s.seg(n, 5)
        r1 = r if r1 is None else r1
        b = 0 if s.d == 2 else b
        R = {
            "y": np.eye(3),
            "x": rot("z", -np.pi / 2),
            "z": rot("x", np.pi / 2),
            "-x": rot("z", np.pi / 2),
            "-z": rot("x", -np.pi / 2),
            "-y": rot("x", np.pi),
        }[eje]
        with s.en(c, R):
            t = np.linspace(0, T2, n + 1)
            co, si = np.cos(t), np.sin(t)
            perf = [(r, 0, 0)] + ([(r1, h - b, 0), (r1 - b, h, 1)] if b else [(r1, h, 0)])
            u0, v0, du, dv, g = s.trozo(mat, T2 * r, max(h, 0.5))
            f = np.array([0, (h - b) / h, 1] if b else [0, 1])
            P = np.stack([np.stack([q[0] * co, np.full(n + 1, q[1]), q[0] * si], -1) for q in perf])
            N = np.stack(
                [
                    np.stack([co, 0 * co, si], -1) if q[2] == 0 else np.stack([0 * co, 0 * co + 1, 0 * co], -1)
                    for q in perf
                ]
            )
            a = t / T2
            T = np.stack(
                [
                    np.stack([u0 + (v if g else a) * du, v0 + (a if g else v) * dv], -1)
                    if not np.isscalar(v)
                    else np.stack(
                        [u0 + (np.full(n + 1, v) if g else a) * du, v0 + (a if g else np.full(n + 1, v)) * dv], -1
                    )
                    for v in 1 - f
                ]
            )
            k = n + 1
            j = np.arange(n)
            I = [
                np.concatenate(
                    [
                        np.stack([j + k * q, j + k * (q + 1), j + k * (q + 1) + 1], 1),
                        np.stack([j + k * q, j + k * (q + 1) + 1, j + k * q + 1], 1),
                    ]
                )
                for q in range(len(perf) - 1)
            ]
            s._mete(P.reshape(-1, 3), T.reshape(-1, 2), tin, np.concatenate(I), N.reshape(-1, 3))
            rt = perf[-1][0]
            for y, sg in ((h, 1),) + (((0, -1),) if abajo else ()):
                q = rt if sg > 0 else r
                C = np.concatenate([np.stack([q * co[:-1], np.full(n, y), q * si[:-1]], 1), [[0, y, 0]]])
                S = np.concatenate([np.stack([co[:-1], si[:-1]], 1) * 0.5 + 0.5, [[0.5, 0.5]]])
                T = s.deco(tapa, S) if tapa and sg > 0 else s.uv(mat_tapa or mat, 2 * q, 2 * q, S)
                i = np.arange(n)
                s._mete(
                    C,
                    T,
                    tin if tin_tapa is None else tin_tapa,
                    np.stack([i, np.full(n, n), (i + 1) % n], 1)
                    if sg > 0
                    else np.stack([i, (i + 1) % n, np.full(n, n)], 1),
                    np.tile([0, sg, 0], (n + 1, 1)),
                )

    def tubo(s, P, r, mat, tin=(1, 1, 1), n=8, tapas=False, suave=0):
        """Cable o tubo por la línea P; la trama se repite a tamaño real."""
        P = np.asarray(P, float)
        n = s.seg(n, 4)
        if suave:  # Catmull-Rom
            m = max(2, s.seg(suave, 2))
            Q = np.concatenate([[2 * P[0] - P[1]], P, [2 * P[-1] - P[-2]]])
            t = np.linspace(0, 1, m, endpoint=False)[:, None]
            P = np.concatenate(
                [
                    0.5
                    * (
                        2 * Q[i]
                        + (Q[i + 1] - Q[i - 1]) * t
                        + (2 * Q[i - 1] - 5 * Q[i] + 4 * Q[i + 1] - Q[i + 2]) * t**2
                        + (3 * Q[i] - Q[i - 1] - 3 * Q[i + 1] + Q[i + 2]) * t**3
                    )
                    for i in range(1, len(Q) - 2)
                ]
                + [P[-1:]]
            )
        r = (
            np.broadcast_to(np.asarray(r, float), len(P))
            if np.ndim(r) == 0 or len(np.atleast_1d(r)) == len(P)
            else np.interp(np.linspace(0, 1, len(P)), np.linspace(0, 1, len(r)), r)
        )
        D = unit(np.gradient(P, axis=0))
        A = unit(np.cross(D[0], vec(0, 0, 1) if abs(D[0, 1]) > 0.9 else vec(0, 1, 0)))
        th = np.linspace(0, T2, n + 1)
        G, N = [], []
        for i in range(len(P)):
            A = unit(A - D[i] * (A @ D[i]))
            B = np.cross(D[i], A)
            q = np.cos(th)[:, None] * A + np.sin(th)[:, None] * B
            N.append(q)
            G.append(P[i] + q * r[i])
        G, N = np.array(G), np.array(N)
        L = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))])
        a = np.array(rect(mat))
        mh = MM[mat][1]
        per = mat in ("cable", "tela")
        rep = max(1, round(T2 * r.mean() / MM[mat][0])) if per else 1
        for i in range(len(P) - 1):
            v0 = (L[i] % mh) / mh if per else L[i] / max(L[-1], mh)
            v1 = min(1, v0 + (L[i + 1] - L[i]) / (mh if per else max(L[-1], mh)))
            u = a[0] + ((np.arange(n + 1) / n * rep) % 1.0001 if per and rep > 1 else np.arange(n + 1) / n) * (
                a[2] - a[0]
            )
            T = np.stack([np.tile(u, 2), np.repeat([a[1] + v0 * (a[3] - a[1]), a[1] + v1 * (a[3] - a[1])], n + 1)], 1)
            j = np.arange(n)
            k = n + 1
            s._mete(
                G[i : i + 2].reshape(-1, 3),
                T,
                tin,
                np.concatenate([np.stack([j, j + 1, j + k], 1), np.stack([j + 1, j + k + 1, j + k], 1)]),
                N[i : i + 2].reshape(-1, 3),
            )
        if tapas:
            for i, sg in ((0, -1), (-1, 1)):
                C = np.concatenate([G[i][:-1], [P[i]]])
                j = np.arange(n)
                s._mete(
                    C,
                    np.tile(s.uv(mat, 1, 1, np.array([0.5, 0.5])), (n + 1, 1)),
                    tin,
                    np.stack([j, (j + 1) % n, np.full(n, n)], 1)
                    if sg > 0
                    else np.stack([j, np.full(n, n), (j + 1) % n], 1),
                    np.tile(D[i] * sg, (n + 1, 1)),
                )

    def tornillo(s, c, r=3.0, eje="y", alto=1.6, tin=(1, 1, 1)):
        if s.d < 2:
            s.cil(c, r, alto, "niquel", tin, 10, 0.4, "tornillo", eje, tin_tapa=tin)

    def aspas(s, c, r0, r1, n, alto, tin=GRAF, eje="y", vuelo=0.62, sentido=1, mat="plastico"):
        """Palas de un ventilador: alabeadas, con las dos caras."""
        nr, na = (5, 4) if s.d == 0 else (3, 2) if s.d == 1 else (1, 1)
        R = np.linspace(r0, r1, nr + 1)
        u = np.linspace(0, 1, na + 1)
        paso = T2 / n
        g = alto * 0.055 if s.d < 2 else 0  # de lejos, sin grosor: así no hace falta el canto
        with s.en(
            c, {"y": np.eye(3), "z": rot("x", np.pi / 2), "-z": rot("x", -np.pi / 2), "x": rot("z", -np.pi / 2)}[eje]
        ):
            for k in range(n):
                RR, U = np.meshgrid(R, u, indexing="ij")
                f = (RR - r0) / (r1 - r0)
                an = k * paso + sentido * (paso * (1.04 - 0.20 * f) * U + vuelo * f**1.4 * 0.9)
                y = alto * (0.5 - U) * (0.96 - 0.24 * f) + alto * 0.10 * np.sin(np.pi * U)
                P = np.stack([RR * np.cos(an), y, RR * np.sin(an)], -1)
                S = np.stack([f, U], -1)
                T = s.uv(mat, r1 - r0, 24, S)
                du = np.gradient(P, axis=1)
                dr = np.gradient(P, axis=0)
                N = unit(np.cross(du, dr)) * sentido
                N = np.where(N[..., 1:2] < 0, -N, N)
                q = na + 1
                j = (np.arange(nr)[:, None] * q + np.arange(na)).ravel()
                I = np.concatenate([np.stack([j, j + 1, j + q], 1), np.stack([j + 1, j + q + 1, j + q], 1)])
                W = P.reshape(-1, 3)
                z = np.cross(W[I[0, 1]] - W[I[0, 0]], W[I[0, 2]] - W[I[0, 0]])[1]
                I = I if z > 0 else I[:, ::-1]
                U = W - N.reshape(-1, 3) * g
                T = T.reshape(-1, 2)
                s._mete(W, T, tin, I, N.reshape(-1, 3))
                s._mete(U, T, tin, I[:, ::-1], -N.reshape(-1, 3))
                if s.d < 2:  # el canto de la pala: los lados que solo tiene un triángulo
                    E = np.concatenate([I[:, [0, 1]], I[:, [1, 2]], I[:, [2, 0]]])
                    _, a, b = np.unique(np.sort(E, 1), axis=0, return_index=True, return_counts=True)
                    i, j = E[a[b == 1]].T
                    C = np.stack([W[j], W[i], U[i], U[j]], 1)
                    M = unit(np.cross(C[:, 1] - C[:, 0], C[:, 2] - C[:, 0]))
                    q = np.arange(len(i))[:, None] * 4
                    s._mete(
                        C.reshape(-1, 3),
                        T[np.stack([j, i, i, j], 1).ravel()],
                        tin,
                        np.concatenate([q + [0, 1, 2], q + [0, 2, 3]]),
                        np.repeat(M, 4, 0),
                    )

    def rotor(s, c, r, esp, n=9, tin=GRAF, eje="y", hub="aspa_wayra", aro=False, tin_hub=None, sentido=1, cubo=0.32):
        """Ventilador sin marco: cubo con su emblema y palas."""
        h = r * cubo
        s.aspas(c, h * 0.96, r, n, esp * 0.78, tin, eje, sentido=sentido)
        R = {"y": np.eye(3), "z": rot("x", np.pi / 2), "-z": rot("x", -np.pi / 2), "x": rot("z", -np.pi / 2)}[eje]
        with s.en(c, R):
            s.cil(
                (0, -esp * 0.42, 0),
                h,
                esp * 0.92,
                "plastico",
                tin if tin_hub is None else tin_hub,
                24,
                1.2,
                hub,
                tin_tapa=(1, 1, 1),
                abajo=True,
            )
            if aro:
                anillo(s, r + 0.2, r - 1.2, -esp * 0.30, esp * 0.30, "plastico", tin, 40)

    def datos(s, R=None, t=(0, 0, 0)):
        """(P en metros, N, UV, color, índices, luz) con un giro y un traslado opcionales."""
        P, N, T, C, I = s.m.datos()
        R = np.eye(3) if R is None else np.asarray(R, float)
        a = np.array([rect(c, 0) for c in LUCES])
        L = np.concatenate(s._L)
        d = ((T[:, None] >= a[None, :, :2] - 1e-6) & (T[:, None] <= a[None, :, 2:] + 1e-6)).all(-1)
        L = np.where(d[:, 0], 1.0, np.where(d[:, 1:].any(1), 0.8, L))
        return ((P @ R.T + t) / 1000, N @ R.T, T, C, I, L)


def anillo(s, re, ri, y0, y1, mat, tin, n=40, b=0.0):
    c = lambda r, m: [(r * np.cos(a), r * np.sin(a)) for a in np.linspace(0, T2, m, endpoint=False)]
    m = s.seg(n, 10)
    s.placa(c(re, m), y0, y1, mat, tin, b, [c(ri, m)])


def circ(x, z, r, n=32):
    return [(x + r * np.cos(a), z + r * np.sin(a)) for a in np.linspace(0, T2, n, endpoint=False)]


def rrect(x0, z0, x1, z1, r=0.0, n=4):
    if r <= 0:
        return [(x0, z0), (x1, z0), (x1, z1), (x0, z1)]
    P = []
    for cx, cz, a in ((x1 - r, z0 + r, -90), (x1 - r, z1 - r, 0), (x0 + r, z1 - r, 90), (x0 + r, z0 + r, 180)):
        P += [(cx + r * np.cos(np.radians(t)), cz + r * np.sin(np.radians(t))) for t in np.linspace(a, a + 90, n + 1)]
    return P


def marco_vent(s, c, lado, esp, tin=NEGRO, eje="y", hueco=None):
    """Marco cuadrado de ventilador con su boca redonda, puntales y tornillos."""
    L = lado / 2
    R = {"y": np.eye(3), "z": rot("x", np.pi / 2), "-z": rot("x", -np.pi / 2), "x": rot("z", -np.pi / 2)}[eje]
    hu = hueco or L - 2.6
    with s.en(c, R):
        o = (
            [circ(x, z, 2.2, s.seg(10, 5)) for x in (-L + 7.5, L - 7.5) for z in (-L + 7.5, L - 7.5)]
            if s.d == 0
            else []
        )
        n = s.seg(48, 12)
        for y0, y1, k in ((-esp / 2, -esp / 2 + 4, 0), (esp / 2 - 4, esp / 2, 1)):
            s.placa(
                rrect(-L, -L, L, L, 6 if s.d < 2 else 0, 4 if s.d == 0 else 2),
                y0,
                y1,
                "plastico",
                tin,
                0.5,
                [circ(0, 0, hu, n), *o],
            )
        t = np.linspace(0, T2, n + 1)
        P = np.stack(
            [np.stack([hu * np.cos(t), np.full(n + 1, y), hu * np.sin(t)], -1) for y in (-esp / 2 + 3.5, esp / 2 - 3.5)]
        )
        N = -np.stack([np.stack([np.cos(t), 0 * t, np.sin(t)], -1)] * 2)
        S = np.stack(np.broadcast_arrays(t[None] / T2, np.array([[0.0], [1]])), -1)
        j = np.arange(n)
        k = n + 1
        I = np.concatenate([np.stack([j, j + 1, j + k], 1), np.stack([j + 1, j + k + 1, j + k], 1)])
        s._mete(P.reshape(-1, 3), s.uv("plastico", 300, esp, S).reshape(-1, 2), tin, I, N.reshape(-1, 3))
        s._mete(
            (P - N * 1.6).reshape(-1, 3),
            s.uv("plastico", 300, esp, S).reshape(-1, 2),
            tin,
            I[:, ::-1],
            -N.reshape(-1, 3),
        )  # canal por dentro y por fuera
        for a in (0.6, 0.6 + T2 / 4, 0.6 + T2 / 2, 0.6 + 3 * T2 / 4):
            s.viga(
                (hu * 0.28 * np.cos(a), -esp / 2 + 1.6, hu * 0.28 * np.sin(a)),
                (hu * 1.0 * np.cos(a + 0.35), -esp / 2 + 1.6, hu * 1.0 * np.sin(a + 0.35)),
                4,
                2.4,
                "plastico",
                tin,
            )
        if s.d == 0:
            [
                s.cil((x, -esp / 2 + 4, z), 3.6, esp - 8, "plastico", tin, 10)
                for x in (-L + 7.5, L - 7.5)
                for z in (-L + 7.5, L - 7.5)
            ]
