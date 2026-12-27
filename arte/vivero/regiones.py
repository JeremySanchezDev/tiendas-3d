"""Costa y selva del vivero: algodón nativo, totora y caballito de Huanchaco; fitonia, tinaja y tela con un dibujo propio inspirado en el kené shipibo-konibo.
Cada función recibe (d, s): detalle 0 (cerca), 1 (media), 2 (lejos) y variante; devuelve (malla, (radio, altura de la maceta))."""

import os, sys

sys.path[:0] = [
    os.path.dirname(os.path.abspath(__file__)),
    os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "comun"),
]
import numpy as np
from malla import *
from plantas import AUREO, L, R_, maceta, tallo, tono
from ruido import azar


# ---------------------------------------------------------------- Selva
def fitonia(d, s):
    """Mata baja y tupida; la segunda variante tiene la nervadura rosada."""
    m = Malla()
    r = azar(s + 30)
    ys = maceta(m, d, "plastico", 0.064, 0.048, 0.092, (0.80, 0.52, 0.40))
    col = np.array([(1, 1, 1), (1.0, 0.46, 0.56)][(s - 1) % 2])
    n_ = 26
    for i in range(n_):
        f = np.sqrt((i + 0.5) / n_)
        az = i * AUREO + r.normal(0, 0.12)
        el = L(1.45, 0.42, f) + r.normal(0, 0.07)
        la = L(0.062, 0.098, f) * r.uniform(0.9, 1.1)
        b = vec(np.cos(az) * 0.030 * f, ys, np.sin(az) * 0.030 * f)
        n = (5, 3, 2)[d]
        P, e = arco(b, az, el, la, 0.25, n)
        tubo(
            m, P, np.linspace(0.0019, 0.0013, n), (7, 4, 3)[d], R_["tallo"], np.array([0.86, 0.78, 0.62]) * np.sqrt(col)
        )
        for j in range(3):
            v = (0.42, 0.74, 1.0)[j]
            p = curvar(np.array([v * la]), np.zeros(1), np.zeros(1), b, az, el, la, 0.25)[0]
            esc = (1.05, 1.0, 0.72)[j]
            for lado in (0, np.pi):
                w = r.normal(0, 1, 4)
                tt = np.clip(tono(r, 0.16, 0.02) * col, 0, 1)
                if d == 2 and (j == 0 or (lado and i % 2)):
                    continue
                hoja(
                    m,
                    p,
                    az + j * np.pi / 2 + lado + w[0] * 0.18,
                    (0.12, 0.20, 0.52)[j] + w[1] * 0.10,
                    0.050 * esc * (1.22 if d == 2 else 1),
                    0.036 * esc * (1.15 if d == 2 else 1),
                    R_["fitonia"],
                    tt,
                    "ovada",
                    0.55,
                    0.16,
                    0.012 if d == 0 else 0,
                    2,
                    (12, 4, 2)[d],
                    (3, 1, 0)[d],
                    copa=-0.12,
                )
    return m, (0.064, 0.092)


def _teja(m, F, rec, izquierda, nu, nv, filas, cols, tinte=(1, 1, 1), invertir=False):
    """Cubre una superficie F(u, v) -> puntos con cuartos de dibujo en espejo. u y v van de 0 a 1."""
    u0, v0, u1, v1 = rec
    g = (u1 - u0) / 64
    a, b = (u0, (u0 + u1) / 2 - g) if izquierda else ((u0 + u1) / 2 + g, u1)
    for i in range(filas):
        for j in range(cols):
            q, p = np.linspace(0, 1, nu + 1), np.linspace(0, 1, nv + 1)
            U, V = np.meshgrid(q, p)
            P = F((j + U) / cols, (i + V) / filas)
            T = np.stack([L(a, b, U if j % 2 == 0 else 1 - U), L(v0, v1, V if i % 2 == 0 else 1 - V)], -1)
            m.rejilla(P, T, tinte, invertir=invertir)


def _suaviza(m):
    """Iguala las normales de los vértices que coinciden (las tejas se juntan sin costura)."""
    P, N = np.concatenate(m.p), np.concatenate(m.n)
    _, k = np.unique(np.round(P, 5), axis=0, return_inverse=True)
    k = k.ravel()
    S = np.zeros((k.max() + 1, 3))
    np.add.at(S, k, N)
    N = unit(S[k])
    q = 0
    for i, n in enumerate(m.n):
        m.n[i] = N[q : q + len(n)]
        q += len(n)


def tinaja(d, s):
    """Tinaja de barro engobado; el dibujo cubre la mitad de arriba."""
    m = Malla()
    per = np.array(
        [
            (0.000, 0.004),
            (0.074, 0.000),
            (0.100, 0.012),
            (0.150, 0.062),
            (0.188, 0.122),
            (0.208, 0.180),
            (0.212, 0.222),
            (0.204, 0.268),
            (0.182, 0.314),
            (0.150, 0.352),
            (0.122, 0.380),
            (0.106, 0.404),
            (0.099, 0.430),
            (0.102, 0.456),
            (0.114, 0.480),
            (0.130, 0.496),
            (0.134, 0.502),
            (0.130, 0.507),
            (0.118, 0.500),
            (0.096, 0.470),
            (0.086, 0.430),
            (0.090, 0.396),
        ]
    )
    t = np.arange(len(per))
    fino = lambda a, b, n: np.stack([np.interp(np.linspace(a, b, n), t, per[:, k]) for k in (0, 1)], 1)

    def suav(p):
        q = p.copy()
        q[1:-1] = 0.25 * p[:-2] + 0.5 * p[1:-1] + 0.25 * p[2:]
        return q

    lad = (96, 32, 16)[d]
    an, al = suav(fino(3, 10, (33, 9, 5)[d])), 0.30
    pie = np.concatenate([fino(0, 3, (10, 4, 3)[d])[:-1], an[:1]])
    cue = np.concatenate([an[-1:], suav(fino(10, 21, (34, 9, 6)[d]))[1:]])
    torno(m, [[tuple(q) for q in pie]], lad, R_["barro"], (0.62, 0.42, 0.36))
    dentro = [(0.090, 0.396), (0.114, 0.374), (0.142, 0.345), (0.174, 0.306), (0.195, 0.264), (0.203, 0.222)]
    dentro += [(0.199, 0.182), (0.179, 0.126), (0.142, 0.068), (0.094, 0.021), (0.0, 0.012)]
    torno(m, [dentro], lad, R_["barro"], (0.58, 0.40, 0.34))  # por dentro no va pintada
    s_ = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(an, axis=0), axis=1))])
    s_ /= s_[-1]

    def F(u, v):
        th = u * 2 * np.pi
        rr, y = np.interp(v, s_, an[:, 0]), np.interp(v, s_, an[:, 1])
        return np.stack([rr * np.cos(th), y, rr * np.sin(th)], -1)

    a = Malla()
    _teja(a, F, R_["kene"], False, (12, 4, 2)[d], (16, 4, 2)[d], 2, 8, invertir=True)
    _suaviza(a)
    m.une(a)
    torno(m, [[tuple(q) for q in cue]], lad, R_["barro"], (0.60, 0.36, 0.30))
    if d < 2:
        for y, g in ((0.404, 0.0032), (0.418, 0.0032)):
            q = float(
                np.interp(
                    y,
                    an[:, 1].tolist() + cue[1 : 14 if d == 0 else 4, 1].tolist(),
                    an[:, 0].tolist() + cue[1 : 14 if d == 0 else 4, 0].tolist(),
                )
            )
            torno(
                m,
                [[(q + 0.0004, y - g), (q + 0.0022, y), (q + 0.0004, y + g)]],
                lad,
                R_["ceramica"],
                (0.88, 0.80, 0.66),
            )
    return m, (0.212, 0.507)


def tela_kene(d, s):
    """Tela de algodón pintada, colgada de una caña. El origen es el centro de la caña; cae hacia -y."""
    m = Malla()
    W, H, cx, cy = 1.26, 0.84, 6, 4
    onda = lambda x, y: (
        (0.016 * np.sin(x * 7.2 + 0.5) + 0.007 * np.sin(x * 15 + 1.3)) * np.clip(-y / 0.5, 0, 1) ** 0.8
        + 0.010 * np.sin(-y * 3.4) * np.clip(-y / 0.3, 0, 1)
    )

    def F(u, v, z=0.0):
        x, y = (u - 0.5) * W * (1 - 0.010 * np.sin(v * np.pi)), -0.020 - v * H
        return np.stack([x, y, onda(x, y) + z], -1)

    n = (6, 2, 1)[d]
    for z, inv in ((0.0011, False), (-0.0011, True)):
        a = Malla()
        _teja(a, lambda u, v: F(u, v, z), R_["kene"], True, n, n, cy, cx, invertir=not inv)
        _suaviza(a)
        m.une(a)
    # orillo cosido, y la tela que da la vuelta a la caña
    u0, v0, u1, v1 = R_["aguayo"]
    k = (36, 12, 6)[d]
    osc = (0.30, 0.20, 0.16)
    for a, b in (((0, 0), (0, 1)), ((1, 0), (1, 1)), ((0, 1), (1, 1))):
        t = np.linspace(0, 1, k + 1)
        P = np.stack([F(L(a[0], b[0], q), L(a[1], b[1], q)) for q in t])
        tubo(m, P, 0.0044, (6, 4, 3)[d], R_["corteza"], osc)
    th = np.linspace(-0.25, 2 * np.pi + 0.25 - np.pi, (12, 6, 4)[d])
    X = np.linspace(-W / 2, W / 2, (25, 7, 4)[d])
    for lado in (1,):
        G = np.stack(
            [
                np.stack([X, np.full_like(X, 0.0205 * np.sin(a) - 0.0), np.full_like(X, 0.0205 * np.cos(a))], -1)
                for a in np.linspace(-0.9, np.pi + 0.9, (14, 7, 5)[d])
            ]
        )
        m.rejilla(
            G,
            np.stack(
                np.broadcast_arrays(
                    L(*[R_["fibra"][0], R_["fibra"][2]], (X / W + 0.5)[None]),
                    L(R_["fibra"][1], R_["fibra"][3], np.linspace(0, 1, len(G))[:, None]),
                ),
                -1,
            ),
            (0.74, 0.64, 0.49),
            invertir=True,
        )
    tubo(
        m,
        [(-W / 2 - 0.085, 0.002, 0), (0, 0, 0), (W / 2 + 0.085, -0.002, 0)],
        0.0185,
        (14, 7, 4)[d],
        R_["cana"],
        (0.96, 0.90, 0.80),
        True,
    )
    tubo(
        m,
        [(W / 2 + 0.084, -0.002, 0), (-W / 2 - 0.086, 0.002, 0)],
        0.0180,
        (14, 7, 4)[d],
        R_["cana"],
        (0.96, 0.90, 0.80),
        True,
    )
    if d < 2:
        for x in (-W / 2 - 0.045, W / 2 + 0.045):
            tubo(
                m,
                [(x, 0.0, 0.0205), (x, 0.030, 0.012), (x * 0.995, 0.20, -0.026), (x * 0.985, 0.64, -0.10)],
                0.0026,
                (6, 4)[d],
                R_["corteza"],
                (0.86, 0.76, 0.58),
            )
    return m, (0.70, 0)


# ---------------------------------------------------------------- Costa
CEN, LAR = np.array([-1.90, -0.98, 0, 0.98, 1.90]), np.array([0.66, 0.90, 1.0, 0.90, 0.66])


def _radio(th):
    """Contorno de la hoja de algodón: cinco lóbulos en punta alrededor del pecíolo."""
    k = np.abs(th[..., None] - CEN).argmin(-1)
    a = np.abs(th - CEN[k])
    g = np.clip(a / 0.49, 0, 1)
    return (
        LAR[k]
        * (1 - 0.56 * g**0.80)
        * (1 + 0.05 * np.exp(-((a / 0.05) ** 2)))
        * np.where(np.abs(th) > 2.38, 1 - 0.30 * np.clip((np.abs(th) - 2.38) / 0.34, 0, 1), 1)
    )


def _palma(m, d, c, az, el, rad, tt, giro, copa=0.22):
    ab = 2.72
    rec = R_["hoja_algodon"]
    th = np.sort(
        np.unique(
            np.concatenate(
                [np.linspace(-ab, ab, (41, 2, 2)[d]), CEN, (CEN[1:] + CEN[:-1]) / 2]
                + ([CEN - 0.2, CEN + 0.2] if d == 1 else [])
            ).round(4)
        )
    )
    v = np.linspace(0, 1, (7, 3, 2)[d])
    V, H = np.meshgrid(v, th, indexing="ij")
    R = _radio(H)
    rr = rad * V * L(np.minimum(R, 0.52), R, np.clip((V - 0.3) / 0.7, 0, 1) ** 0.9)
    k = np.abs(H[..., None] - CEN).argmin(-1)
    q = np.clip(np.abs(H - CEN[k]) / 0.49, 0, 1)
    Z = rad * (copa * V**2 + 0.09 * q * V - 0.16 * V**3)
    P = curvar(rr * np.cos(H), rr * np.sin(H), Z, c, az, el, rad * 2, 0.30, giro=giro)
    m.rejilla(P, np.stack([L(rec[0], rec[2], (H / ab + 1) / 2), L(rec[1], rec[3], V)], -1), tt)


def _bolita(m, c, eje, a, b, nu, nv, rect, tinte, r, tosco, gira=0.0):
    """Elipsoide blando con bultos: un gajo de algodón."""
    T = unit(eje)
    A = unit(np.cross(T, vec(0.31, 0.2, 1)))
    B = np.cross(T, A)
    t, ph = np.linspace(0, np.pi, nv + 1), np.linspace(0, 2 * np.pi, nu + 1)
    TH, PH = np.meshgrid(t, ph, indexing="ij")
    f = r.uniform(0, 6.3, 6)
    q = 1 + tosco * (
        0.75 * np.sin(PH * 2 + f[0] + TH * 2) * np.sin(TH * 2 + f[1])
        + 0.42 * np.sin(PH * 4 + f[2] - TH) * np.sin(TH * 3 + f[3])
        + 0.16 * np.sin(PH * 7 + f[4] - TH * 3) * np.sin(TH * 5 + f[5])
    ) * np.sin(TH)
    P = (
        c
        + (np.cos(TH) * a * q)[..., None] * T
        + (np.sin(TH) * np.cos(PH) * b * q)[..., None] * A
        + (np.sin(TH) * np.sin(PH) * b * q)[..., None] * B
    )
    u0, v0, u1, v1 = rect
    m.rejilla(
        P, np.stack([L(u0, u1, np.abs(PH / np.pi - 1)), L(v0, v1, TH / np.pi)], -1), tinte, cerrada=True, invertir=True
    )


def _capullo(m, d, c, eje, col, r, tam=1.0):
    """Cápsula abierta: tres gajos esponjosos sobre sus valvas secas."""
    T = unit(eje)
    A = unit(np.cross(T, vec(0.4, 0.1, 1)))
    B = np.cross(T, A)
    g = r.uniform(0, 2.1)
    for k in range(3):
        a = g + k * 2.0944
        E = np.cos(a) * A + np.sin(a) * B
        w = r.uniform(0.92, 1.08)
        ti = np.clip(np.array(col) * r.uniform(0.95, 1.04), 0, 1)
        if d == 2:
            if k == 0:
                _bolita(m, c + T * 0.021 * tam, T, 0.024 * tam, 0.029 * tam, 6, 4, R_["fibra"], ti, r, 0.10)
            continue
        _bolita(
            m,
            c + (T * 0.021 + E * 0.0125) * tam,
            T * 0.80 + E * 0.52,
            0.0215 * tam * w,
            0.0168 * tam * w,
            (18, 7)[d],
            (13, 5)[d],
            R_["fibra"],
            ti,
            r,
            0.13,
        )
        az, el = np.arctan2(E[2] + T[2] * 0.1, E[0] + T[0] * 0.1), np.arcsin(np.clip((E * 0.75 + T * 0.5)[1], -1, 1))
        hoja_gorda(
            m,
            c - T * 0.001,
            az,
            el,
            0.031 * tam,
            0.017 * tam,
            0.0016,
            R_["corteza"],
            (0.62, 0.42, 0.28),
            "lanceolada",
            -0.5,
            (7, 3)[d],
            (8, 4)[d],
            0.30,
        )
    for k in range(3):
        if d == 2:
            break
        a = g + 1.05 + k * 2.0944
        E = np.cos(a) * A + np.sin(a) * B
        az, el = np.arctan2(E[2], E[0]), np.arcsin(np.clip((E * 0.9 - T * 0.15)[1], -1, 1))
        hoja(
            m,
            c - T * 0.004,
            az,
            el,
            0.034 * tam,
            0.028 * tam,
            R_["panca"],
            (0.70, 0.52, 0.36),
            "ovada",
            0.5,
            0.3,
            0.05 if d == 0 else 0,
            3,
            (13, 3)[d],
            (2, 1)[d],
            sierra=0.34 if d == 0 else 0,
        )


NATURAL = [(0.70, 0.45, 0.27), (1.0, 0.97, 0.90), (0.84, 0.66, 0.46)]


def algodon(d, s):
    """Algodonero joven con capullos abiertos. Cada mata da un solo color natural: pardo, crema o canela."""
    m = Malla()
    r = azar(s + 50)
    ys = maceta(m, d, "barro", 0.100, 0.074, 0.160)
    col = NATURAL[(s - 1) % 3]
    tro = (0.80, 0.66, 0.56)
    al = 0.40
    n = (9, 5, 3)[d]
    b = vec(0, ys - 0.004, 0)
    P, e = arco(b, 0.7, 1.50, al, 0.10, n)
    tubo(m, P, np.linspace(0.0070, 0.0030, n), (10, 6, 3)[d], R_["corteza"], tro)
    eje = lambda v: curvar(np.array([v * al]), np.zeros(1), np.zeros(1), b, 0.7, 1.50, al, 0.10)[0]
    k = 0
    for i in range(11):
        v = L(0.16, 1.0, i / 10)
        az = i * AUREO + r.normal(0, 0.15)
        el = L(0.40, 0.95, v) + r.normal(0, 0.06)
        la = L(0.185, 0.070, v**1.4) * r.uniform(0.9, 1.1)
        p = eje(v)
        nn = (7, 4, 3)[d]
        Q, e2 = arco(p, az, el, la, 0.30, nn)
        tubo(m, Q, np.linspace(0.0032, 0.0016, nn), (8, 5, 3)[d], R_["corteza"], tro)
        en = lambda x: curvar(np.array([x * la]), np.zeros(1), np.zeros(1), p, az, el, la, 0.30)[0]
        for j, x in enumerate((0.30, 0.58, 0.86)):
            w = r.normal(0, 1, 5)
            a = az + (1.0, -1.1, 0.8)[j] + w[0] * 0.25
            pe = L(0.066, 0.036, v) * (1 + 0.1 * w[1])
            tt = tono(r, 0.20, 0.06)
            rad = L(0.082, 0.046, v) * (1 + 0.08 * w[2]) * (1.05, 1.0, 0.82)[j]
            if d == 2 and j == 1:
                continue
            f, _, _ = tallo(
                m,
                d,
                en(x),
                a,
                0.62 + w[3] * 0.1,
                pe,
                0.2,
                0.0013,
                0.0010,
                tinte=(0.86, 0.74, 0.50),
                n=(5, 2, 1),
                lad=(6, 3, 3),
            )
            _palma(m, d, f, a, 0.02 + w[4] * 0.14, rad * (1.12 if d == 2 else 1), tt, w[2] * 0.15)
        f = Q[-1]
        dirf = unit(Q[-1] - Q[-2])
        if i in (0, 1, 2, 4, 5, 7):
            _capullo(m, d, f, dirf * 0.75 + vec(0, 0.62, 0), col, r, r.uniform(0.96, 1.14))
            k += 1
        elif i in (3, 8):  # flor de color amarillo pálido con la garganta oscura
            for q in range(5):
                a = az + q * 2 * np.pi / 5
                if d < 2 or q % 2 == 0:
                    hoja(
                        m,
                        f + vec(0, 0.004, 0),
                        a,
                        0.92,
                        0.036,
                        0.036 * (1.2 if d == 2 else 1),
                        R_["petalo"],
                        (1, 0.87, 0.30),
                        "redonda",
                        0.75,
                        0.10,
                        0.02 if d == 0 else 0,
                        2,
                        (9, 3, 2)[d],
                        (3, 1, 0)[d],
                        copa=-0.2,
                    )
            if d < 2:
                tubo(
                    m,
                    [f, f + vec(0, 0.012, 0), f + vec(0, 0.022, 0)],
                    [0.0022, 0.0034, 0.0012],
                    (8, 4)[d],
                    R_["petalo"],
                    (0.95, 0.74, 0.30),
                )
                torno(
                    m,
                    [[(0, 0.0035), (0.0075, 0.0085), (0.0095, 0.0125)]],
                    (12, 5)[d],
                    R_["petalo"],
                    (0.46, 0.10, 0.20),
                    f,
                )
        else:  # cápsula verde, todavía cerrada
            torno(
                m,
                [[(0, 0), (0.0085, 0.002), (0.0125, 0.010), (0.0110, 0.020), (0.0050, 0.030), (0, 0.034)]],
                (14, 6, 4)[d],
                R_["aji_piel"],
                (0.42, 0.62, 0.26),
                f,
            )
            if d < 2:
                for q in range(3):
                    hoja(
                        m,
                        f - vec(0, 0.002, 0),
                        az + q * 2.0944,
                        0.70,
                        0.030,
                        0.024,
                        R_["hoja_algodon"],
                        (0.9, 1, 0.8),
                        "ovada",
                        -0.5,
                        0.3,
                        0,
                        1,
                        (11, 3)[d],
                        (2, 1)[d],
                        sierra=0.30 if d == 0 else 0,
                    )
    return m, (0.100, 0.160)


def totora(d, s):
    """Mata de totora con los pies en el agua. El origen queda a ras de la tierra del macetón."""
    m = Malla()
    r = azar(s + 80)
    R = 0.285
    lad = (48, 18, 10)[d]
    torno(m, [[(0, 0.024), (R, 0.024)]], lad, R_["ceramica"], (0.055, 0.075, 0.060))
    n_ = 74
    for i in range(n_):
        f = np.sqrt((i + 0.5) / n_)
        a = i * AUREO + r.normal(0, 0.2)
        w = r.normal(0, 1, 4)
        la = L(2.02, 1.42, f) * r.uniform(0.80, 1.06)
        g = 0.0068 * r.uniform(0.82, 1.15)
        b = vec(np.cos(a) * 0.205 * f, 0.018, np.sin(a) * 0.205 * f)
        az = a + w[0] * 0.4
        el = 1.555 - 0.075 * f - abs(w[1]) * 0.028
        tt = np.clip(
            tono(r, 0.24, 0.06) * L(np.array([0.80, 0.96, 0.56]), np.array([0.98, 0.92, 0.50]), max(0, w[2] * 0.5)),
            0,
            1,
        )
        seca = i % 13 == 7
        tt = np.array([0.96, 0.80, 0.48]) if seca else tt
        if d == 2 and i % 3 == 1:
            continue
        n = (9, 5, 3)[d]
        cu = 0.07 + abs(w[3]) * 0.08 + (0.45 if seca else 0)
        P, e = arco(b, az, el, la, cu, n)
        q = np.linspace(0, 1, n)
        tubo(
            m,
            P,
            g * np.interp(q, [0, 0.6, 0.93, 1], [1, 0.86, 0.50, 0.10]) * (1.35 if d == 2 else 1),
            (7, 4, 3)[d],
            R_["tallo"],
            tt,
        )
        if i % 5 in (0, 2, 3) and not seca:  # espiguillas pardas cerca de la punta
            c = curvar(np.array([la * 0.945]), np.zeros(1), np.zeros(1), b, az, el, la, cu)[0]
            for j in range((13, 6, 2)[d]):
                t = r.normal(0, 1, 3)
                aa = az + j * AUREO
                pe = r.uniform(0.012, 0.046)
                D = unit(vec(np.cos(aa), 0.35 + 0.3 * t[0] - 0.5 * pe / 0.046, np.sin(aa)))
                p = c + D * pe
                k = (0.0040, 0.0052, 0.0095)[d]
                esp = (0.92, 0.62 + 0.05 * t[1], 0.40)
                if d == 0:
                    tubo(m, [c, c + D * pe * 0.6 + vec(0, 0.003, 0), p], 0.00055, 3, R_["tallo"], (0.78, 0.74, 0.44))
                torno(
                    m,
                    [[(0, -0.011), (k * 0.8, -0.006), (k, 0), (k * 0.55, 0.007), (0, 0.010)]]
                    if d == 0
                    else [[(0, -0.011), (k, -0.001), (0, 0.010)]],
                    (6, 4, 3)[d],
                    R_["corteza"],
                    esp,
                    p,
                )
    return m, (R, 0)


def _haz(m, d, eje, radios, vueltas, sem, tinte, largo_teja=0.36, nk=(5, 3, 2), aplana=1.0):
    """Atado de cañas secas a lo largo de `eje` (puntos) con radio variable; la textura se repite en espejo."""
    P = np.asarray(eje, float)
    T = unit(np.gradient(P, axis=0))
    A = np.broadcast_to(vec(1, 0, 0), P.shape)
    A = unit(A - (A * T).sum(1, keepdims=True) * T)
    B = np.cross(T, A)
    s = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))])
    nt = max(1, round(s[-1] / largo_teja))
    r = azar(sem)
    u0, v0, u1, v1 = R_["totora"]
    fa = r.uniform(0, 6.3, 6)
    k = nk[d]
    kv = (4, 2, 2)[d]
    trozos = Malla()
    for i in range(nt):
        q = np.linspace(i / nt, (i + 1) / nt, kv + 1) * s[-1]
        c = np.stack([np.interp(q, s, P[:, j]) for j in range(3)], 1)
        a = np.stack([np.interp(q, s, A[:, j]) for j in range(3)], 1)
        b = np.stack([np.interp(q, s, B[:, j]) for j in range(3)], 1)
        rr = np.interp(q, s, radios)
        v = np.linspace(0, 1, kv + 1) if i % 2 == 0 else np.linspace(1, 0, kv + 1)
        for j in range(vueltas):
            th = np.linspace(j, j + 1, k + 1) / vueltas * 2 * np.pi
            bul = 1 + (
                0.022 * np.sin(th * 7 + fa[0]) + 0.016 * np.sin(th * 13 + fa[1]) + 0.010 * np.sin(th * 23 + fa[2])
            )[None] * (1 if d == 0 else 0.5)
            G = c[:, None] + rr[:, None, None] * bul[..., None] * (
                np.cos(th)[None, :, None] * a[:, None] + aplana * np.sin(th)[None, :, None] * b[:, None]
            )
            u = np.linspace(0, 1, k + 1) if j % 2 == 0 else np.linspace(1, 0, k + 1)
            ti = np.asarray(tinte) * (1 + 0.05 * np.sin(fa[3] + j * 2.1 + i * 0.4))
            trozos.rejilla(
                G, np.stack(np.broadcast_arrays(L(u0, u1, u[None]), L(v0, v1, v[:, None])), -1), np.clip(ti, 0, 1)
            )
    _suaviza(trozos)
    m.une(trozos)
    return A, B


def _cuerda(m, d, C, R, centro, D1, D2, g, tinte, n):
    """Vuelta de cuerda ceñida a varios haces: sigue el contorno que los envuelve a todos."""
    th = np.linspace(0, 2 * np.pi, n + 1)
    q = np.stack([np.cos(th), np.sin(th)], 1)
    C = np.asarray(C, float)
    s = q @ C.T + np.asarray(R)[None]
    k = s.argmax(1)
    p = C[k] + q * (np.asarray(R)[k] + g * 0.72)[:, None]
    P = centro + p[:, :1] * D1 + p[:, 1:] * D2
    P[-1] = P[0]
    tubo(m, P, g, (6, 4, 3)[d], R_["corteza"], tinte)


def caballito(d, s):
    """Caballito de totora de pie, con la popa en el suelo (origen) y la proa arriba, curvada hacia la cubierta (+x). Mide tres metros: es más corto que los de Huanchaco."""
    m = Malla()
    n = 41
    t = np.linspace(0, 1, n)
    H = 3.02
    y = H * t - 0.10 * t**6
    rM = np.interp(
        t, [0, 0.10, 0.30, 0.50, 0.66, 0.80, 0.92, 1.0], [0.150, 0.162, 0.168, 0.150, 0.118, 0.080, 0.044, 0.016]
    )
    sep = np.interp(t, [0, 0.3, 0.5, 0.7, 0.86, 1], [0.150, 0.160, 0.144, 0.100, 0.050, 0.010])
    z = 0.40 * np.clip((t - 0.50) / 0.50, 0, 1) ** 2.3 - 0.030 * np.sin(t * np.pi)
    paja = (1.0, 0.97, 0.88)
    M = [np.stack([l * sep, y, z], 1) for l in (-1, 1)]
    [_haz(m, d, q, rM, 6, 3 + i, paja) for i, q in enumerate(M)]
    # dos haces menores encima: dejan libre la popa, donde va sentado el pescador
    tc = np.linspace(0.30, 0.985, 31)
    rm = np.interp(tc, [0.30, 0.36, 0.60, 0.80, 0.94, 0.985], [0.072, 0.086, 0.080, 0.056, 0.030, 0.014])
    yh, zh, rh, sh = (np.interp(tc, t, q) for q in (y, z, rM, sep))
    tg = np.gradient(zh, yh)
    nn = np.stack([-tg, np.ones_like(tg)], 1) / np.sqrt(1 + tg**2)[:, None]
    sl = sh * 0.50
    al = np.sqrt(np.clip((rh + rm * 0.86) ** 2 - (sh - sl) ** 2, 1e-5, None))
    K = [np.stack([l * sl, yh + nn[:, 0] * al, zh + nn[:, 1] * al], 1) for l in (-1, 1)]
    [_haz(m, d, q, rm, 3, 13 + i, (0.96, 0.93, 0.80)) for i, q in enumerate(K)]
    # tapas: manojo de cañas cortadas en la popa y arranque de los haces de arriba
    if d < 2:
        r = azar(5)
        u0, v0, u1, v1 = R_["totora"]
        for q, ra, D in [(M[0], rM, -1), (M[1], rM, -1), (K[0], rm, -1), (K[1], rm, -1)]:
            c, T = q[0], unit(q[1] - q[0])
            A = unit(np.cross(T, vec(0, 0, 1)))
            B = np.cross(T, A)
            nc = (46, 0)[d] if ra is rm else 0
            for j in range(nc):
                f = np.sqrt((j + 0.5) / nc)
                a = j * AUREO
                p = c + (A * np.cos(a) + B * np.sin(a)) * ra[0] * 0.93 * f
                tubo(
                    m,
                    [p + T * 0.05, p - T * r.uniform(0.006, 0.040)],
                    0.0062,
                    5,
                    (u0 + (u1 - u0) * 0.30, v0, u0 + (u1 - u0) * 0.36, v1),
                    np.array([1, 0.96, 0.82]) * r.uniform(0.82, 1),
                    True,
                )
            if d == 1:
                P = np.concatenate(
                    [
                        [c - T * 0.004],
                        c
                        + ra[0]
                        * (
                            np.cos(np.linspace(0, 2 * np.pi, 13))[:, None] * A
                            + np.sin(np.linspace(0, 2 * np.pi, 13))[:, None] * B
                        ),
                    ]
                )
                m.agrega(
                    P,
                    np.tile([[(u0 + u1) / 2, (v0 + v1) / 2]], (14, 1)),
                    (0.62, 0.56, 0.44),
                    [[0, i, i + 1] for i in range(1, 13)] + [[0, i + 1, i] for i in range(1, 13)],
                )
    # amarres
    cu = (0.90, 0.84, 0.70)
    g = 0.0062
    for i, a in enumerate(np.linspace(0.045, 0.955, (15, 11, 7)[d])):
        c = np.array([0, np.interp(a, t, y), np.interp(a, t, z)])
        T = unit(
            np.array(
                [
                    0,
                    np.interp(min(a + 0.02, 1), t, y) - np.interp(a - 0.02, t, y),
                    np.interp(min(a + 0.02, 1), t, z) - np.interp(a - 0.02, t, z),
                ]
            )
        )
        D2 = unit(np.cross(vec(1, 0, 0), T)) * -1
        D2 = D2 if D2[2] > 0 else -D2
        se, ra = np.interp(a, t, sep), np.interp(a, t, rM)
        C, Ra = [(-se, 0), (se, 0)], [ra, ra]
        if a > 0.335:
            qq = np.interp(a, tc, sl), np.interp(a, tc, al), np.interp(a, tc, rm)
            C += [(-qq[0], qq[1]), (qq[0], qq[1])]
            Ra += [qq[2]] * 2
        for j in range((3, 2, 1)[d]):
            _cuerda(
                m,
                d,
                C,
                Ra,
                c + T * (j - 1) * g * 1.9,
                vec(1, 0, 0),
                D2,
                g * (1 if d < 2 else 1.7),
                np.array(cu) * (1 - 0.06 * (j % 2)),
                (56, 24, 14)[d],
            )
    # puntas sueltas en la proa
    if d < 2:
        r = azar(9)
        fin, T = vec(0, y[-1], z[-1]), unit(vec(0, y[-1] - y[-3], z[-1] - z[-3]))
        for j in range((22, 8)[d]):
            D = unit(T + r.normal(0, 0.10, 3))
            p = fin - T * 0.05 + r.normal(0, 0.007, 3)
            tubo(
                m,
                [p, p + D * r.uniform(0.07, 0.15)],
                [0.0042, 0.0024],
                (5, 3)[d],
                (u0 + (u1 - u0) * 0.30, v0, u0 + (u1 - u0) * 0.36, v1),
                np.array([1, 0.95, 0.80]) * r.uniform(0.8, 1),
                True,
            )
    f = Malla()
    f.une(m, np.pi / 2)
    return f, (0.34, 0)


PLANTAS_R = dict(fitonia=fitonia, algodon=algodon)
PIEZAS_R = dict(totora=totora, caballito=caballito, tinaja=tinaja, tela_kene=tela_kene)

if __name__ == "__main__":
    # HILOS=5 python regiones.py salida.png tex detalle pieza:variante:x:y:z:giro... cam=x,y,z,hx,hy,hz,fov   vista de prueba
    import bpy
    from bl import *

    sal, tex, d, *nom = sys.argv[1:]
    cam = [float(q) for q in nom.pop()[4:].split(",")]
    limpiar()
    mat = material_atlas("p", f"{tex}/plantas_albedo.png", f"{tex}/plantas_nra.png")
    T_ = {**PLANTAS_R, **PIEZAS_R}
    for q in nom:
        n, v, x, y, z, g = q.split(":")
        D = T_[n](int(d), int(v))[0].datos()
        P, N, T, C, I = D
        print(n, v, "tri", len(I), "medidas", np.round(P.min(0), 3), np.round(P.max(0), 3))
        objeto(n + v, (P, N, T, C, I), mat, (float(x), float(y), float(z)), float(g))
    bpy.ops.mesh.primitive_plane_add(size=30)
    bpy.context.object.data.materials.append(material_liso("piso", (0.42, 0.40, 0.37), 0.8))
    cielo((0.75, 0.86, 1), 0.75)
    sol((-0.45, -0.8, -0.5), 4.2)
    camara(tuple(cam[:3]), tuple(cam[3:6]), cam[6])
    render(sal, 1100, 900, int(os.environ.get("MU", 40)))
