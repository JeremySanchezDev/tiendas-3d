"""Piezas peruanas y herramientas del huerto: torito de Pucará, maceta estilo Chulucanas, chaquitaclla, palita y los instrumentos del carnaval y las faenas de Cajamarca. Todo es diseño propio.
Cada función recibe (d, s): detalle 0 (cerca), 1 (media), 2 (lejos) y variante; devuelve (malla, (radio, altura))."""

import os, sys

sys.path[:0] = [
    os.path.dirname(os.path.abspath(__file__)),
    os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "comun"),
]
import numpy as np
from malla import *
from plantas import R_
from ruido import azar
import sdf as S


def _toro(P):
    e, c, k, u = S.elipsoide, S.capsula, S.cadena, S.une
    Q = P.copy()
    Q[..., 2] = np.abs(Q[..., 2])  # simétrico en z
    d = e(P, (0, 0.078, 0), (0.062, 0.042, 0.040))
    d = u(d, e(P, (0.030, 0.086, 0), (0.036, 0.044, 0.037)), 0.022)
    d = u(d, e(P, (-0.040, 0.084, 0), (0.032, 0.038, 0.037)), 0.022)  # cuerpo
    d = u(d, c(P, (0.046, 0.098, 0), (0.076, 0.130, 0), 0.029, 0.023), 0.020)
    d = u(d, e(P, (0.034, 0.124, 0), (0.026, 0.020, 0.016)), 0.020)  # cuello y morro del lomo
    d = u(d, e(P, (0.088, 0.140, 0), (0.026, 0.021, 0.020)), 0.012)
    d = u(d, e(P, (0.111, 0.130, 0), (0.015, 0.013, 0.015)), 0.012)  # cabeza y hocico
    for x in (0.040, -0.046):
        d = u(
            d,
            k(
                Q,
                [(x, 0.062, 0.023), (x + 0.001, 0.030, 0.025), (x + 0.003, 0.006, 0.025)],
                [0.0165, 0.0125, 0.0135],
                0.006,
            ),
            0.012,
        )
    d = u(
        d,
        k(Q, [(0.080, 0.156, 0.013), (0.083, 0.168, 0.024), (0.092, 0.182, 0.023)], [0.0068, 0.0056, 0.0022], 0.004),
        0.004,
    )
    d = u(d, k(Q, [(0.074, 0.147, 0.018), (0.066, 0.149, 0.034)], [0.0062, 0.0048], 0.004), 0.005)  # cuernos y orejas
    d = u(d, S.esfera(Q, (0.100, 0.147, 0.0155), 0.0072), 0.001)
    d = u(d, c(P, (0.119, 0.121, 0), (0.128, 0.124, 0), 0.0052, 0.0042), 0.003)  # ojos y lengua
    th = np.linspace(0, 1, 9)
    cola = np.stack(
        [
            -0.070 - 0.012 * np.sin(th * 3.0) + 0.020 * th**2,
            0.092 + 0.030 * np.sin(th * 2.6) - 0.004 * th,
            0.000 + 0.026 * np.sin(th * 2.4) * th,
        ],
        1,
    )
    d = u(d, k(P, list(cola), list(np.linspace(0.0062, 0.0052, 9)), 0.003), 0.006)
    asa = np.linspace(0.35, np.pi - 0.35, 9)
    d = u(
        d, k(P, [(-0.006 + 0.021 * np.cos(a), 0.112 + 0.026 * np.sin(a), 0) for a in asa], [0.0050] * 9, 0.003), 0.006
    )
    d = u(d, c(P, (-0.044, 0.112, 0), (-0.046, 0.131, 0), 0.0092, 0.0105), 0.006)
    return S.resta(d, c(P, (-0.044, 0.122, 0), (-0.047, 0.150, 0), 0.0062, 0.0068), 0.001)


def torito(d, s):
    """Torito de Pucará: barro engobado con espirales y flores pintadas. La pintura es una vista de costado (celda torito_1 o torito_2)."""
    m = Malla()
    P, N, I = S.mallar(_toro, (-0.100, -0.012, -0.062), (0.142, 0.200, 0.062), (0.0030, 0.0062, 0.0105)[d])
    a, b, c, e = R_[f"torito_{1 + (s - 1) % 2}"]
    m.agrega(
        P + vec(0, 0.0075, 0),
        np.stack([a + (c - a) * (P[:, 0] + 0.100) / 0.242, b + (e - b) * (P[:, 1] + 0.012) / 0.212], -1),
        (1, 1, 1),
        I,
        N,
    )
    return m, (0.105, 0)


def maceta_chulucanas(d, s):
    """Maceta redonda de barro negro y crema, con grecas y peces, al modo de Chulucanas (Piura)."""
    m = Malla()
    lad = (84, 24, 12)[d]
    R = 0.098
    p = np.array(
        [(0.052, 0), (0.070, 0.010), (0.090, 0.036), (0.098, 0.066), (0.094, 0.096), (0.080, 0.120), (0.074, 0.130)]
    )
    t = np.linspace(0, len(p) - 1, (30, 10, 6)[d])
    from_ = np.stack([np.interp(t, np.arange(len(p)), p[:, k]) for k in (0, 1)], 1)
    if d < 2:
        k = np.array([0.25, 0.5, 0.25])
        f2 = from_.copy()
        f2[1:-1] = k[0] * from_[:-2] + k[1] * from_[1:-1] + k[2] * from_[2:]
        from_ = f2
    torno(m, [[tuple(q) for q in from_]], lad, R_["chulucanas"], (1, 1, 1), escala_v=1.0)
    nb = (0.17, 0.12, 0.09)
    torno(
        m,
        [
            [(0.074, 0.130), (0.078, 0.134), (0.079, 0.139), (0.076, 0.142), (0.070, 0.141)],
            [(0.070, 0.141), (0.066, 0.130), (0.070, 0.112)],
        ],
        lad,
        R_["ceramica"],
        nb,
    )
    ys = 0.124
    if d < 2:
        torno(m, [[(0, ys), (0.071, ys)]], lad, R_["ceramica"], (0.09, 0.06, 0.05))
        torno(m, [[(0.052, 0), (0, 0.001)]], lad, R_["ceramica"], nb)
    else:
        torno(m, [[(0, ys), (0.071, ys)]], lad, R_["ceramica"], (0.09, 0.06, 0.05))
    return m, (R, 0.141)


def chaquitaclla(d, s):
    """Arado de pie andino: mango curvo, pisadera amarrada con cuero y reja de hierro. De pie, con la punta en el origen."""
    m = Malla()
    n = (26, 10, 5)[d]
    t = np.linspace(0, 1, n)
    ma, cu, fe = (0.92, 0.70, 0.48), (0.36, 0.22, 0.14), (0.30, 0.30, 0.32)
    P = np.stack([0.020 * np.sin(t * 2.4), 0.20 + 1.34 * t, 0.045 * np.sin(t * np.pi) * 0.8], 1)
    tubo(m, P, np.interp(t, [0, 0.06, 0.5, 1], [0.019, 0.025, 0.023, 0.020]), (14, 7, 4)[d], R_["corteza"], ma, True)
    fin = P[-1]
    th = np.linspace(0, 1, (12, 6, 3)[d])
    tubo(
        m,
        np.stack([fin[0] + 0.15 * th, fin[1] - 0.06 + 0.07 * np.sin(th * 2.2), fin[2] + 0 * th], 1),
        np.linspace(0.019, 0.015, len(th)),
        (12, 6, 4)[d],
        R_["corteza"],
        ma,
        True,
    )
    pi = vec(0.0, 0.46, 0.030)
    tubo(
        m,
        [pi + vec(-0.05, -0.012, 0), pi + vec(0.06, 0, 0), pi + vec(0.17, 0.010, 0)],
        [0.018, 0.019, 0.017],
        (12, 6, 4)[d],
        R_["corteza"],
        ma,
        True,
    )
    if d < 2:
        for y0, k in ((0.455, 7), (0.245, 6), (1.47, 5)):
            c0 = vec(np.interp(y0, P[:, 1], P[:, 0]), y0, np.interp(y0, P[:, 1], P[:, 2]))
            for i in range(k):
                a = np.linspace(0, 2 * np.pi, (14, 8)[d])
                r = 0.0275 + 0.0015 * (i % 2)
                tubo(
                    m,
                    np.stack(
                        [c0[0] + r * np.cos(a), y0 - 0.018 + i * 0.0062 + 0.006 * np.sin(a), c0[2] + r * np.sin(a)], 1
                    ),
                    0.0034,
                    (6, 4)[d],
                    R_["plastico"],
                    cu,
                )
    b = np.array(
        [(0, 0.028, 0.012), (0.05, 0.036, 0.011), (0.16, 0.033, 0.009), (0.23, 0.020, 0.006), (0.27, 0.003, 0.002)]
    )
    nu = (9, 7, 5)[d]
    w = np.linspace(-1, 1, nu)
    for s_ in (1, -1):
        G = np.stack(
            [np.stack([w * an, np.full(nu, 0.275 - y), s_ * gr * (1 - np.abs(w) ** 3)], -1) for y, an, gr in b]
        )
        q = R_["plastico"]
        UV = np.stack(
            np.broadcast_arrays(
                q[0] + (q[2] - q[0]) * (w[None] + 1) / 2, q[1] + (q[3] - q[1]) * (b[:, 0] / 0.27)[:, None]
            ),
            -1,
        )
        m.rejilla(G, UV, fe, invertir=s_ < 0)
    return m, (0.06, 0)


def palita(d, s):
    """Palita de mano. El origen es la punta y el mango sube hacia +y, echado hacia -z."""
    m = Malla()
    ac, ma = (0.66, 0.68, 0.70), (0.78, 0.52, 0.32)
    nl, na = (18, 10, 5)[d], (10, 6, 4)[d]
    t, w = np.linspace(0, 1, nl), np.linspace(-1, 1, na + 1)
    an = 0.036 * np.clip(t * 3.2, 0, 1) ** 0.62 * (1 - 0.10 * t)
    an[0] = 0.0015
    r = R_["plastico"]
    for s_ in (1, -1):
        G = np.stack(
            np.broadcast_arrays(
                w[None] * an[:, None],
                (0.150 * t)[:, None],
                -0.020 * (np.abs(w[None]) ** 2) * np.clip(t * 2, 0, 1)[:, None] * -1
                - 0.012 * np.sin(t * 2.2)[:, None]
                + s_ * 0.0009,
            ),
            -1,
        )
        m.rejilla(
            G,
            np.stack(
                np.broadcast_arrays(r[0] + (r[2] - r[0]) * (w[None] + 1) / 2, r[1] + (r[3] - r[1]) * t[:, None]), -1
            ),
            ac,
            invertir=s_ < 0,
        )
    q = np.linspace(0, 1, (12, 6, 4)[d])
    tubo(
        m,
        np.stack([0 * q, 0.140 + 0.075 * q, -0.010 - 0.030 * q**1.6], 1),
        np.linspace(0.0065, 0.0048, len(q)),
        (10, 6, 4)[d],
        r,
        ac,
    )
    a, b = vec(0, 0.212, -0.0395), vec(0, 0.325, -0.058)
    D = b - a
    h = np.linspace(0, 1, (20, 8, 4)[d])
    tubo(
        m,
        a + h[:, None] * D,
        np.interp(h, [0, 0.06, 0.30, 0.62, 0.90, 0.97, 1], [0.0095, 0.0128, 0.0118, 0.0150, 0.0138, 0.0108, 0.004]),
        (16, 8, 5)[d],
        R_["corteza"],
        ma,
        True,
    )
    return m, (0.04, 0)


_AX = np.array([[0, 1, 0], [-1, 0, 0], [0, 0, 1.0]])
_AZ = np.array([[1, 0, 0], [0, 0, -1.0], [0, 1, 0]])  # llevan el eje y al x, o al z


def _pon(m, otra, G, mover):
    """Añade una pieza hecha alrededor del eje y, girada y llevada a su sitio."""
    P, N, T, C, I = otra.datos()
    m.agrega(P @ G.T + mover, T, C, I, N @ G.T)


def clarin(d, s):
    """Clarín cajamarquino colgado con la caja y la flauta que lo acompañan: 3 m de carrizo, boquilla con la abertura a un lado y bocina de calabaza.
    El frente mira a +z y la pared queda en z = 0; el origen está en el centro de la caña."""
    m = Malla()
    r = azar(31)
    lad = (16, 8, 5)[d]
    oscuro, hilo, palo = (0.15, 0.10, 0.07), R_["plastico"], (0.86, 0.62, 0.42)
    eje = lambda x: np.stack([x, 0.014 * np.sin(x * 1.25 + 0.5) - 0.006 * x, 0.078 + 0.005 * np.sin(x * 2.1)], -1)
    x0, x1, n = -1.50, 1.46, 11
    cortes = np.linspace(x0, x1, n + 1) + np.concatenate([[0], r.normal(0, 0.012, n - 1), [0]])
    for i in range(n):  # un tramo por entrenudo, con el nudo un poco más grueso
        k = (9, 4, 2)[d]
        x = np.linspace(cortes[i], cortes[i + 1], k)
        q = np.linspace(0, 1, k)
        tubo(
            m,
            eje(x),
            0.0150 + 0.0014 * np.exp(-((q / 0.06) ** 2)) + 0.0008 * np.exp(-(((1 - q) / 0.05) ** 2)),
            lad,
            R_["cana"],
            np.clip(np.array([1, 0.97, 0.92]) * r.uniform(0.86, 1.0), 0, 1),
        )
    tubo(
        m,
        eje(np.linspace(x0 - 0.165, x0 + 0.02, (6, 3, 2)[d])),
        np.linspace(0.0098, 0.0108, (6, 3, 2)[d]),
        lad,
        R_["cana"],
        (0.86, 0.74, 0.58),
        False,
    )  # boquilla
    if d < 2:
        c = eje(np.array(x0 - 0.125))
        a = np.linspace(0, 2 * np.pi, (18, 9)[d] + 1)[:-1]
        u = hilo
        m.agrega(
            np.concatenate(
                [
                    [c + vec(0, 0.0035, 0.0099)],
                    np.stack(
                        [
                            c[0] + 0.0135 * np.cos(a),
                            c[1] + 0.0035 + 0.0052 * np.sin(a),
                            c[2] + 0.0093 - 0.0012 * np.sin(a) ** 2 + 0 * a,
                        ],
                        1,
                    ),
                ]
            ),
            np.tile([(u[0] + u[2]) / 2, (u[1] + u[3]) / 2], (len(a) + 1, 1)),
            (0.05, 0.035, 0.025),
            [[0, 1 + i, 1 + (i + 1) % len(a)] for i in range(len(a))],
        )
    boc = Malla()
    torno(
        boc,
        [
            [
                (0.0170, 0),
                (0.0215, 0.022),
                (0.0330, 0.058),
                (0.0510, 0.100),
                (0.0665, 0.140),
                (0.0745, 0.172),
                (0.0765, 0.188),
            ],
            [(0.0765, 0.188), (0.0755, 0.1915), (0.0735, 0.190)],
            [(0.0735, 0.190), (0.0690, 0.168), (0.0560, 0.132), (0.0400, 0.094), (0.0230, 0.055), (0.0120, 0.020)],
        ]
        if d < 2
        else [
            [(0.017, 0), (0.034, 0.06), (0.066, 0.14), (0.0765, 0.19)],
            [(0.0745, 0.19), (0.045, 0.11), (0.012, 0.03)],
        ],
        (44, 18, 9)[d],
        R_["mate"],
        (1, 1, 1),
        alrededor="u",
    )
    _pon(m, boc, _AX, eje(np.array(x1 - 0.030)))
    for x, lar, col, gr in (
        (x1 - 0.012, 0.046, oscuro, 0.0195),
        (x0 + 0.012, 0.030, oscuro, 0.0172),
        (-0.86, 0.036, (0.62, 0.06, 0.10), 0.0174),
        (0.52, 0.036, (0.62, 0.06, 0.10), 0.0174),
    ):  # amarres
        q = np.linspace(-0.5, 0.5, (8, 4, 2)[d])
        tubo(m, eje(x + q * lar), gr + (0.0007 * np.cos(np.arange(len(q)) * np.pi) if d == 0 else 0), lad, hilo, col)
    for x in (-1.1, 1.1):
        p = eje(np.array(x))
        tubo(
            m,
            [(x, p[1] - 0.026, 0), (x, p[1] - 0.025, 0.060), (x, p[1] - 0.024, 0.104), (x, p[1] - 0.012, 0.112)],
            [0.0085, 0.0085, 0.0080, 0.0070],
            (10, 6, 4)[d],
            R_["corteza"],
            palo,
            True,
        )
    # caja: tamboril de dos parches
    R, h, c = 0.160, 0.130, vec(-0.55, -0.885, 0.104)
    tam = Malla()
    la = (56, 22, 11)[d]
    torno(tam, [[(R, -h / 2), (R * 1.004, 0), (R, h / 2)]], la, R_["cana"], (0.62, 0.40, 0.26), alrededor="v")
    for s_ in (1, -1):
        ra = np.linspace(0, 1, (6, 3, 2)[d])
        th = np.linspace(0, 2 * np.pi, la + 1)
        G = np.stack(
            np.broadcast_arrays(
                (ra[:, None] * R * 0.985) * np.cos(th),
                s_ * (h / 2 + 0.004 - 0.0015 * ra[:, None] ** 2),
                (ra[:, None] * R * 0.985) * np.sin(th),
            ),
            -1,
        )
        u = R_["ceramica"]
        g = np.interp(ra, [0, 0.35, 0.75, 1], [0.80, 0.90, 1, 0.82])
        tam.rejilla(
            G,
            np.stack(
                [
                    u[0] + (u[2] - u[0]) * (0.5 + 0.48 * G[..., 0] / R),
                    u[1] + (u[3] - u[1]) * (0.5 + 0.12 * G[..., 2] / R),
                ],
                -1,
            ),
            np.repeat(g, la + 1)[:, None] * np.array([0.80, 0.66, 0.46]),
            cerrada=True,
            invertir=s_ > 0,
        )
        a = np.linspace(0, 2 * np.pi, la + 1)
        tubo(
            tam,
            np.stack([(R + 0.005) * np.cos(a), np.full(la + 1, s_ * (h / 2 - 0.004)), (R + 0.005) * np.sin(a)], 1),
            0.0095,
            (10, 6, 4)[d],
            R_["cana"],
            (0.80, 0.58, 0.36),
        )
    if d < 2:
        for i in range(24):
            a, b = i * np.pi / 12, (i + 1) * np.pi / 12
            e = 1 if i % 2 else -1
            w = np.linspace(0, 1, 3)
            tubo(
                tam,
                np.stack(
                    [
                        (R + 0.0062) * np.cos(a + (b - a) * w),
                        e * (h / 2 - 0.014) * (1 - 2 * w),
                        (R + 0.0062) * np.sin(a + (b - a) * w),
                    ],
                    1,
                ),
                0.0026,
                (5, 3)[d],
                R_["ceramica"],
                (0.72, 0.60, 0.42),
            )
    _pon(m, tam, _AZ, c)
    g0 = vec(c[0], -0.480, 0.040)
    u = R_["aguayo"]
    for s_ in (-1, 1):  # correa tejida hasta el clavo del riel
        w = np.linspace(0, 1, (10, 5, 3)[d])
        a = c + vec(s_ * 0.118, 0.122, 0.0)
        L_ = np.stack([a[0] + (g0[0] - a[0]) * w, a[1] + (g0[1] - a[1]) * w, a[2] + (g0[2] + 0.012 - a[2]) * w], 1)
        t_ = unit(L_[-1] - L_[0])
        la_ = unit(np.cross(t_, vec(0, 0, 1))) * 0.0125
        m.rejilla(
            np.stack([L_ - la_, L_ + la_], 1),
            np.stack(
                np.broadcast_arrays(
                    np.array([u[0] + (u[2] - u[0]) * 0.06, u[0] + (u[2] - u[0]) * 0.17])[None],
                    (u[1] + (u[3] - u[1]) * (0.05 + 0.9 * w))[:, None],
                ),
                -1,
            ),
            (1, 1, 1),
        )
    tubo(
        m,
        [(g0[0], g0[1], 0), (g0[0], g0[1] - 0.002, 0.045), (g0[0], g0[1] + 0.010, 0.062)],
        0.0065,
        (9, 6, 4)[d],
        R_["corteza"],
        palo,
        True,
    )
    a, b = c + vec(0.205, 0.150, -0.02), c + vec(0.245, -0.140, -0.03)
    w = np.linspace(0, 1, (6, 3, 2)[d])
    tubo(
        m,
        a + w[:, None] * (b - a),
        np.linspace(0.0062, 0.0074, len(w)),
        (9, 5, 4)[d],
        R_["cana"],
        (0.78, 0.52, 0.32),
        True,
    )
    from cultivos import bulto

    bulto(
        m,
        b,
        unit(b - a),
        0.046,
        0.0185,
        R_["ceramica"],
        (0.78, 0.70, 0.56),
        (16, 8, 5)[d],
        (12, 6, 4)[d],
        azar(4),
        0.08,
    )  # baqueta
    if d < 2:
        tubo(
            m,
            [a, a + vec(-0.01, 0.10, 0.01), g0 + vec(0.004, -0.006, 0.030)],
            0.0014,
            4,
            R_["ceramica"],
            (0.72, 0.60, 0.42),
        )
    # flauta de tres agujeros
    f = vec(0.55, -0.600, 0.024)
    y = np.linspace(0, -0.36, (5, 3, 2)[d])
    tubo(
        m,
        np.stack([f[0] + 0 * y, f[1] + y, f[2] + 0 * y], 1),
        [0.0112] * len(y),
        (16, 8, 5)[d],
        R_["cana"],
        (0.92, 0.78, 0.56),
        True,
    )
    for dy, w, h_ in (
        ((-0.044, 0.0048, 0.0032), (-0.255, 0.0036, 0.0036), (-0.284, 0.0036, 0.0036), (-0.311, 0.0036, 0.0036))
        if d < 2
        else ()
    ):
        a = np.linspace(0, 2 * np.pi, (14, 7)[d] + 1)[:-1]
        X = w * np.cos(a)
        m.agrega(
            np.concatenate(
                [
                    [f + vec(0, dy, 0.0116)],
                    np.stack([f[0] + X, f[1] + dy + h_ * np.sin(a), f[2] + np.sqrt(0.0112**2 - X**2) + 0.0004], 1),
                ]
            ),
            np.tile([(hilo[0] + hilo[2]) / 2, (hilo[1] + hilo[3]) / 2], (len(a) + 1, 1)),
            (0.05, 0.035, 0.025),
            [[0, 1 + i, 1 + (i + 1) % len(a)] for i in range(len(a))],
        )
    tubo(
        m,
        [(f[0], -0.480, 0), (f[0], -0.482, 0.030), (f[0], -0.472, 0.042)],
        0.0055,
        (9, 6, 4)[d],
        R_["corteza"],
        palo,
        True,
    )
    if d < 2:
        tubo(
            m,
            [
                f + vec(-0.010, -0.012, 0.003),
                f + vec(-0.004, 0.060, 0.004),
                (f[0], -0.476, 0.026),
                f + vec(0.005, 0.060, 0.004),
                f + vec(0.010, -0.012, 0.003),
            ],
            0.0014,
            4,
            R_["ceramica"],
            (0.62, 0.10, 0.12),
        )
    return m, (1.6, 0)


PIEZAS = dict(
    clarin=clarin, torito=torito, maceta_chulucanas=maceta_chulucanas, chaquitaclla=chaquitaclla, palita=palita
)

if __name__ == "__main__":
    for n, f in PIEZAS.items():
        print(f"{n:18}", [len(f(d, 1)[0].datos()[4]) for d in (0, 1, 2)])
