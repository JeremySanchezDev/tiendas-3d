"""Cultivos andinos del huerto (papa nativa, maíz morado, quinua y ají amarillo), su cosecha y las canastas.
Las matas llevan en cada vértice de qué punto brotan y en qué momento de la vida (`vida`): con eso la web las hace crecer hoja por hoja.
Cada función recibe (d, s): detalle 0 (cerca), 1 (media), 2 (lejos) y semilla."""

import os, sys

sys.path[:0] = [
    os.path.dirname(os.path.abspath(__file__)),
    os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "comun"),
]
import numpy as np
from malla import *
from plantas import AUREO, L, R_, tono
from ruido import azar


def nv(d, *t):
    """Valor que toca según el detalle. Con d fraccionario da uno intermedio: lo usan las matas que crecen a la vista."""
    i = int(d)
    a, b = t[i], t[min(i + 1, len(t) - 1)]
    q = a + (b - a) * (d - i)
    return int(round(q)) if isinstance(a, int) else q


class Viva(Malla):
    """Malla que recuerda de dónde y cuándo brota cada parte."""

    def __init__(self):
        super().__init__()
        self.v = []
        self.pv = vec(0, 0, 0)
        self.na = 0.0

    def brote(self, p, nace):
        self.pv, self.na = np.asarray(p, float), float(nace)
        return self

    def agrega(self, P, T, C, I, N=None):
        k = self.k
        super().agrega(P, T, C, I, N)
        n = self.k - k
        self.v.append(np.column_stack([np.broadcast_to(self.pv, (n, 3)), np.full(n, self.na)]))

    def eje(self, P, radios, lados, rect, tinte=(1, 1, 1), nace=0.0):
        """Tallo que engorda sobre su propio eje."""
        P = np.asarray(P, float)
        self.brote(np.repeat(P, lados + 1, 0), nace)
        tubo(self, P, radios, lados, rect, tinte)

    def vida(self):
        return np.concatenate(self.v)


def bulto(m, c, eje, largo, radio, rect, tinte, nu, nv, r, tosco=0.12, forma=None, ojos=0, tinte2=None, curva=0.0):
    """Cuerpo cerrado irregular (papas, ajíes, granos). forma(t): radio relativo a lo largo; el tinte puede variar por el cuerpo."""
    T = unit(eje)
    A = unit(np.cross(T, vec(0.31, 0.17, 0.93) if abs(T[1]) > 0.8 else vec(0, 1, 0)))
    B = np.cross(T, A)
    t = np.linspace(0, 1, nv + 1)
    th = np.linspace(0, 2 * np.pi, nu + 1)
    f = np.sqrt(np.clip(1 - (2 * t - 1) ** 2, 0, 1)) if forma is None else np.array([forma(x) for x in t])
    X, Y, Z = (
        np.cos(th)[None] * f[:, None],
        np.sin(th)[None] * f[:, None],
        np.broadcast_to((2 * t - 1)[:, None], (nv + 1, nu + 1)),
    )
    h = np.zeros_like(X)
    for fr, a in ((1.4, 0.55), (2.6, 0.30), (4.5, 0.15)):
        for _ in range(3):
            k = r.normal(size=3)
            k /= np.linalg.norm(k)
            h += a * np.sin((X * k[0] + Y * k[1] + Z * k[2]) * fr * 1.9 + r.uniform(0, 6.3)) / 1.7
    C = np.broadcast_to(np.asarray(tinte, float), (nv + 1, nu + 1, 3)).copy()
    for _ in range(ojos):
        k = r.normal(size=3)
        k /= np.linalg.norm(k)
        d = np.sqrt((X - k[0]) ** 2 + (Y - k[1]) ** 2 + (Z - k[2]) ** 2)
        g = np.exp(-((d / 0.22) ** 2))
        h = h - 0.9 * g
        C = C + (np.asarray(tinte2 if tinte2 is not None else tinte) - C) * (g * 0.9)[..., None]
    q = 1 + tosco * h
    cu = curva * (t - 0.5) ** 2 * largo
    P = (
        c
        + (X * q * radio)[..., None] * A
        + (Y * q * radio)[..., None] * B
        + ((t[:, None] - 0.5) * largo * np.ones(nu + 1))[..., None] * T
        + (cu[:, None] * np.ones(nu + 1))[..., None] * A
    )
    u0, v0, u1, v1 = rect
    m.rejilla(
        P,
        np.stack(np.broadcast_arrays(u0 + (u1 - u0) * (th / (2 * np.pi))[None], v0 + (v1 - v0) * t[:, None]), -1),
        np.clip(C, 0, 1).reshape(-1, 3),
        cerrada=True,
    )
    return P


# ---------------------------------------------------------------- matas
def papa(d, s):
    m = Viva()
    r = azar(s + 40)
    flores = [(0.66, 0.46, 0.86), (0.93, 0.90, 0.97), (0.80, 0.42, 0.66)][s % 3]
    for i in range(7):
        az = i * AUREO + r.normal(0, 0.2)
        el = L(0.72, 1.42, i / 6) + r.normal(0, 0.05)
        la = r.uniform(0.36, 0.46)
        cu = r.uniform(0.25, 0.6)
        n = nv(d, 12, 5, 3)
        b = vec(np.cos(az) * 0.018, 0, np.sin(az) * 0.018)
        P, e = arco(b, az, el, la, cu, n)
        m.eje(P, np.linspace(0.0052, 0.0024, n), nv(d, 8, 4, 3), R_["tallo"], (0.72, 0.74, 0.52))
        for j in range(8):
            v = 0.16 + 0.84 * j / 7
            p = curvar(np.array([v * la]), np.zeros(1), np.zeros(1), b, az, el, la, cu)[0]
            a2 = az + j * AUREO + r.normal(0, 0.2)
            w = r.normal(0, 1, 6)
            tt = tono(r, 0.18, 0.06)
            lr = L(0.150, 0.085, abs(v - 0.45) * 1.6) * r.uniform(0.85, 1.12)
            e2 = L(0.25, 0.85, v) + w[0] * 0.14
            m.brote(p, 0.06 + 0.55 * v)
            if d == 2:
                hoja(m, p, a2, e2, lr * 1.25, lr * 0.95, R_["hoja_papa"], tt, "ovada", 0.7, 0.2, 0, 1, 2, 0)
                continue
            Q, _ = arco(p, a2, e2, lr, 0.55, nv(d, 6, 3))
            tubo(m, Q, np.linspace(0.0016, 0.0008, len(Q)), nv(d, 5, 3), R_["tallo"], (0.72, 0.82, 0.5))
            q = lambda t: curvar(np.array([t * lr]), np.zeros(1), np.zeros(1), p, a2, e2, lr, 0.55)[0]
            hoja(
                m,
                q(1),
                a2,
                e2 - 0.55,
                0.066,
                0.044,
                R_["hoja_papa"],
                tt,
                "ovada",
                0.6,
                0.22,
                0.02,
                2,
                nv(d, 9, 3),
                nv(d, 3, 1),
            )
            for k, t in enumerate((0.80, 0.52, 0.26)):
                for lado in (-1, 1):
                    hoja(
                        m,
                        q(t),
                        a2 + lado * (1.0 + 0.06 * w[1 + k]),
                        e2 - 0.35,
                        (0.054, 0.044, 0.032)[k],
                        (0.036, 0.029, 0.021)[k],
                        R_["hoja_papa"],
                        tt * r.uniform(0.94, 1.04),
                        "ovada",
                        0.55,
                        0.22,
                        0.02,
                        2,
                        nv(d, 8, 2),
                        nv(d, 2, 1),
                        giro=lado * 0.25,
                    )
        if i in (3, 5, 6):
            for k in range(4):
                a2 = az + k * 1.7
                m.brote(P[-1], 0.80)
                c, e3 = arco(P[-1], a2, 1.1, 0.055, 0.5, 3)
                D = vec(np.cos(a2) * 0.5, 0.75, np.sin(a2) * 0.5)
                D = unit(D)
                if d < 2:
                    tubo(m, c, 0.0011, 3, R_["tallo"], (0.7, 0.8, 0.5))
                T1 = unit(np.cross(D, vec(0.3, 1, 0.2)))
                T2 = np.cross(D, T1)
                for q_ in range(5):
                    aa = q_ * 2 * np.pi / 5
                    E = unit(np.cos(aa) * T1 + np.sin(aa) * T2 + D * 0.30)
                    ae, ee = np.arctan2(E[2], E[0]), np.arcsin(np.clip(E[1], -1, 1))
                    hoja(
                        m,
                        c[-1],
                        ae,
                        ee,
                        0.017,
                        0.017,
                        R_["petalo_geranio"],
                        flores,
                        "ovada",
                        0.3,
                        0.1,
                        0,
                        1,
                        nv(d, 4, 2, 1),
                        nv(d, 1, 0, 0),
                    )
                tubo(
                    m,
                    [c[-1], c[-1] + D * 0.007, c[-1] + D * 0.010],
                    [0.0026, 0.0022, 0.0006],
                    nv(d, 7, 4, 3),
                    R_["ceramica"],
                    (0.98, 0.76, 0.18),
                )
    return m


def _panoja(m, d, r, y0, y1, col, nace):
    """Panoja de quinua: racimos apretados que suben por el eje."""
    n = nv(d, 90, 58, 20)
    for i in range(n):
        t = (i + 0.5) / n
        y = L(y0, y1, t**0.9)
        az = i * AUREO + r.normal(0, 0.2)
        gr = np.sin(np.pi * np.clip(t * 0.82 + 0.14, 0, 1)) ** 0.7
        la = (0.034 + 0.062 * gr) * r.uniform(0.8, 1.15) * nv(d, 1, 1, 1.35)
        ra = (0.0085 + 0.0095 * gr) * nv(d, 1, 1.05, 1.7)
        e = L(0.75, 1.35, t)
        D = vec(np.cos(e) * np.cos(az), np.sin(e), np.cos(e) * np.sin(az))
        p = vec(np.cos(az) * 0.006, y, np.sin(az) * 0.006)
        m.brote(p, nace + 0.12 * t)
        bulto(
            m,
            p + D * la * 0.5,
            D,
            la,
            ra,
            R_["quinua_grano"],
            np.clip(np.array(col) * r.uniform(0.78, 1.14), 0, 1),
            nv(d, 9, 5, 4),
            nv(d, 9, 4, 2),
            r,
            0.34,
            lambda x: (np.clip(x * 5, 0, 1) ** 0.5) * np.clip((1 - x) * 2.6, 0, 1) ** 0.6,
        )


COL_QUINUA = [(0.80, 0.12, 0.26), (0.94, 0.58, 0.16), (0.92, 0.36, 0.42)]


def quinua(d, s):
    m = Viva()
    r = azar(s + 60)
    al = 1.12
    col = COL_QUINUA[s % 3]
    n = nv(d, 14, 6, 3)
    P = np.stack([0.012 * np.sin(np.linspace(0, 5, n)), np.linspace(0, al, n), 0.010 * np.cos(np.linspace(0, 4, n))], 1)
    m.eje(
        P,
        np.interp(np.linspace(0, 1, n), [0, 0.6, 1], [0.0085, 0.0055, 0.002]),
        nv(d, 9, 5, 3),
        R_["tallo"],
        (0.86, 0.72, 0.52) if s % 3 == 1 else (0.88, 0.52, 0.52),
    )
    N_ = 38
    for i in range(N_):
        t = (i + 0.5) / N_
        y = L(0.05, 0.72, t)
        az = i * AUREO
        w = r.normal(0, 1, 4)
        esc = np.interp(t, [0, 0.25, 0.8, 1], [1.05, 1.45, 1.05, 0.62])
        tt = tono(r, 0.16, 0.06)
        tt = tt if t < 0.75 else np.clip(tt * np.array([1.05, 0.86, 0.86]), 0, 1)
        if d == 2 and i % 2:
            continue
        p = vec(0, y, 0)
        lp = 0.050 * esc
        m.brote(p, 0.04 + 0.62 * t)
        el = L(0.35, 0.95, t) + w[0] * 0.12
        Q, e2 = arco(p, az, el, lp, 0.3, 3)
        if d < 2:
            tubo(m, Q, [0.0014, 0.0012, 0.0010], nv(d, 5, 3), R_["tallo"], (0.85, 0.78, 0.55))
        hoja(
            m,
            Q[-1],
            az + w[1] * 0.1,
            e2 - 0.25 + w[2] * 0.12,
            0.078 * esc * nv(d, 1, 1, 1.4),
            0.066 * esc * nv(d, 1, 1, 1.4),
            R_["hoja_quinua"],
            tt,
            "ovada",
            0.5,
            0.16,
            0.015,
            2,
            nv(d, 10, 3, 1),
            nv(d, 3, 1, 0),
        )
    _panoja(m, d, r, 0.66, al - 0.02, col, 0.60)
    return m


def _mazorca(m, d, c, eje, largo, r, abierta=0.35):
    """Mazorca con su panca. abierta: cuánto grano se ve."""
    T = unit(eje)
    lad, na = nv(d, 22, 9, 5), nv(d, 20, 7, 3)
    f = lambda x: np.clip(x * 9, 0, 1) ** 0.5 * np.clip((1 - x) * 3.2, 0, 1) ** 0.55 * (1 - 0.22 * x)
    bulto(m, c + T * largo * 0.5, T, largo, 0.0235, R_["mazorca"], (1, 1, 1), lad, na, r, 0.03, f)
    if abierta < 1:
        k = 5
        for i in range(k):
            a = i * 2 * np.pi / k + 0.3
            A = unit(np.cross(T, vec(0.2, 0.3, 1)))
            B = np.cross(T, A)
            q = np.linspace(0, 1, nv(d, 12, 5, 3))
            w = np.linspace(-1, 1, nv(d, 7, 4, 3))
            la = largo * r.uniform(0.80, 1.02)
            ab = np.clip((q - (1 - abierta)) / max(abierta, 0.05), 0, 1) ** 1.5 * 0.035
            ra = 0.0265 * np.interp(q, [0, 0.12, 0.6, 1], [0.55, 1.05, 1.05, 0.82]) + ab
            th = a + w[None] * 0.72 * np.interp(q, [0, 0.7, 1], [1, 1, 0.25])[:, None]
            P = (
                c
                + (q * la)[:, None, None] * T
                + (ra[:, None] * np.cos(th))[..., None] * A
                + (ra[:, None] * np.sin(th))[..., None] * B
            )
            u0, v0, u1, v1 = R_["panca"]
            m.rejilla(
                P,
                np.stack(np.broadcast_arrays(u0 + (u1 - u0) * (w[None] + 1) / 2, v0 + (v1 - v0) * q[:, None]), -1),
                tono(r, 0.12),
                invertir=False,
            )


def maiz(d, s):
    m = Viva()
    r = azar(s + 80)
    al = 1.62
    n = nv(d, 22, 9, 4)
    y = np.linspace(0, al, n)
    P = np.stack([0.018 * np.sin(y * 2.2 + s), y, 0.014 * np.cos(y * 1.7)], 1) - vec(0.018 * np.sin(s), 0, 0.014)
    m.eje(
        P,
        np.interp(y, [0, al * 0.7, al], [0.0135, 0.0100, 0.0045]) * (1 + 0.10 * np.cos(y * 38)),
        nv(d, 12, 6, 4),
        R_["tallo"],
        (0.72, 0.62, 0.56),
    )
    N_ = 12
    en = lambda h: vec(np.interp(h, y, P[:, 0]), h, np.interp(h, y, P[:, 2]))
    az0 = r.uniform(0, 6)
    for i in range(N_):
        t = i / (N_ - 1)
        p = en(L(0.10, al * 0.90, t))
        az = az0 + (i % 2) * np.pi + r.normal(0, 0.28)
        la = np.interp(t, [0, 0.35, 0.8, 1], [0.46, 0.78, 0.62, 0.40]) * r.uniform(0.9, 1.08)
        an = np.interp(t, [0, 0.4, 1], [0.052, 0.080, 0.050])
        m.brote(p, 0.03 + 0.60 * t)
        hoja(
            m,
            p,
            az,
            L(1.05, 1.28, t),
            la,
            an * nv(d, 1, 1, 1.15),
            R_["hoja_maiz"],
            tono(r, 0.14, 0.06),
            "cinta",
            L(2.3, 1.5, t) * r.uniform(0.85, 1.1),
            0.30,
            0.013,
            3.4,
            nv(d, 34, 12, 4),
            nv(d, 4, 1, 0),
            torsion=r.normal(0, 0.5),
            giro=r.normal(0, 0.15),
        )
    c = en(al)
    m.brote(c, 0.62)  # espiga
    for i in range(11):
        el = 1.45 if i == 0 else L(0.75, 1.25, (i % 5) / 4)
        Q, _ = arco(
            c - vec(0, 0.05 * (i / 10), 0),
            i * AUREO,
            el,
            0.20 if i == 0 else r.uniform(0.13, 0.17),
            0.5,
            nv(d, 8, 4, 2),
        )
        tubo(
            m,
            Q,
            np.linspace(0.0034, 0.0016, len(Q)) * nv(d, 1, 1.2, 1.7),
            nv(d, 6, 3, 3),
            R_["panca"],
            (0.96, 0.82, 0.60),
        )
    for h, a in ((0.62, 0.5), (0.84, 3.6)):  # mazorcas
        p = en(h * al / 1.62)
        az = az0 + a
        D = unit(vec(np.cos(az) * 0.42, 1, np.sin(az) * 0.42))
        m.brote(p, 0.74)
        _mazorca(m, d, p + D * 0.012, D, 0.165, r, 0.30)
        for i in range(nv(d, 26, 10, 4)):
            w = r.normal(0, 1, 3)
            top = p + D * 0.172
            Q = np.array(
                [
                    top,
                    top + D * 0.02 + w * 0.006,
                    top + D * 0.022 + w * 0.018 - vec(0, 0.018, 0),
                    top + w * 0.024 - vec(0, 0.050, 0),
                ]
            )
            tubo(m, Q, nv(d, 0.0006, 0.0012, 0.0026), 3, R_["ceramica"], (0.58, 0.22, 0.20))
    return m


def _aji(m, d, c, eje, largo, col, r, curva=0.35):
    """Ají amarillo con su cáliz. c es donde cuelga."""
    T = unit(eje)
    f = lambda x: np.interp(x, [0, 0.03, 0.10, 0.35, 0.70, 0.92, 1], [0.25, 0.82, 1, 1, 0.72, 0.28, 0.02])
    bulto(
        m,
        c + T * largo * 0.5,
        T,
        largo,
        largo * 0.118,
        R_["aji_piel"],
        col,
        nv(d, 22, 8, 4),
        nv(d, 24, 7, 3),
        r,
        0.05,
        f,
        curva=curva,
    )
    torno_ = [(0.0, -0.004), (largo * 0.10, 0.001), (largo * 0.085, 0.007)]
    A = unit(np.cross(T, vec(0.3, 0.2, 1)))
    B = np.cross(T, A)
    th = np.linspace(0, 2 * np.pi, nv(d, 16, 7, 5))
    u0, v0, u1, v1 = R_["tallo"]
    q = np.array([-0.006, 0.0005, 0.0065])
    ra = np.array([0.0018, largo * 0.098, largo * 0.104])
    off = curva * 0.25 * largo
    P = (
        c
        + off * A
        + q[:, None, None] * T
        + (ra[:, None] * np.cos(th))[..., None] * A
        + (ra[:, None] * np.sin(th))[..., None] * B
    )
    m.rejilla(
        P,
        np.stack(
            np.broadcast_arrays(
                u0 + (u1 - u0) * (th / 6.2832)[None], v0 + (v1 - v0) * np.array([0, 0.2, 0.4])[:, None]
            ),
            -1,
        ),
        (0.62, 0.80, 0.42),
        cerrada=True,
    )
    return c + off * A - T * 0.006


def aji(d, s):
    m = Viva()
    r = azar(s + 100)
    h0 = 0.17
    m.eje(
        [[0, 0, 0], [0.004, h0 * 0.5, 0.003], [0, h0, 0]],
        [0.0085, 0.0075, 0.0065],
        nv(d, 10, 5, 3),
        R_["corteza"],
        (0.80, 0.90, 0.62),
    )
    puntas = []
    for i in range(8):
        az = i * AUREO + r.normal(0, 0.15)
        el = L(0.62, 1.40, i / 7)
        la = r.uniform(0.26, 0.36)
        b = vec(0, h0 * L(0.72, 1, i / 7), 0)
        n = nv(d, 12, 5, 3)
        cu = r.uniform(0.1, 0.4)
        P, e = arco(b, az, el, la, cu, n)
        m.eje(P, np.linspace(0.0050, 0.0022, n), nv(d, 8, 4, 3), R_["tallo"], (0.62, 0.74, 0.42), 0.05)
        fr = r.permutation(9)[:2]
        for j in range(9):
            v = 0.22 + 0.78 * j / 8
            p = curvar(np.array([v * la]), np.zeros(1), np.zeros(1), b, az, el, la, cu)[0]
            w = r.normal(0, 1, 5)
            tt = tono(r, 0.18, 0.05)
            esc = L(1.1, 0.75, v) * r.uniform(0.85, 1.12)
            a2 = az + j * AUREO
            m.brote(p, 0.10 + 0.50 * v)
            if not (d == 2 and j % 2):
                hoja(
                    m,
                    p,
                    a2,
                    L(0.0, 0.55, v) + w[0] * 0.2,
                    0.096 * esc * nv(d, 1, 1, 1.35),
                    0.046 * esc * nv(d, 1, 1, 1.35),
                    R_["hoja_aji"],
                    tt,
                    "ovada",
                    0.85,
                    0.24,
                    0.018,
                    2,
                    nv(d, 12, 3, 2),
                    nv(d, 3, 1, 0),
                    giro=w[1] * 0.2,
                )
            if j in fr or j == 7:
                m.brote(p, 0.70 + 0.14 * r.random())
                D = unit(vec(np.cos(a2 + 2) * 0.30, -1, np.sin(a2 + 2) * 0.30))
                c = p + vec(np.cos(a2 + 2) * 0.018, -0.012, np.sin(a2 + 2) * 0.018)
                col = (0.98, 0.52, 0.06) if r.random() < 0.8 else (0.62, 0.74, 0.20)
                q = _aji(m, d, c, D, r.uniform(0.088, 0.112), col, r)
                if d < 2:
                    tubo(
                        m,
                        [p, (p + q) / 2 + vec(0, 0.006, 0), q],
                        [0.0014, 0.0015, 0.0020],
                        nv(d, 6, 3),
                        R_["tallo"],
                        (0.62, 0.80, 0.42),
                    )
            elif j % 4 == 2 and d < 2:
                m.brote(p, 0.62)
                c = p + unit(vec(np.cos(a2 + 1), 0.1, np.sin(a2 + 1))) * 0.020
                for q_ in range(5):
                    hoja(
                        m,
                        c,
                        q_ * 1.2566 + a2,
                        -0.15,
                        0.010,
                        0.0075,
                        R_["petalo_geranio"],
                        (1, 1, 0.97),
                        "ovada",
                        0.3,
                        0.1,
                        0,
                        1,
                        nv(d, 3, 1),
                        0,
                    )
    return m


# ---------------------------------------------------------------- cosecha suelta
VARIEDADES = [
    ((0.30, 0.13, 0.34), (0.62, 0.40, 0.60)),
    ((0.74, 0.24, 0.28), (0.92, 0.60, 0.52)),
    ((0.90, 0.70, 0.38), (0.70, 0.32, 0.36)),
    ((0.22, 0.13, 0.22), (0.86, 0.72, 0.50)),
    ((0.84, 0.48, 0.46), (0.58, 0.16, 0.26)),
]


def papa_cosecha(d, s):
    """Una papa nativa. s elige forma y color."""
    m = Malla()
    r = azar(s + 200)
    col, ojo = VARIEDADES[s % 5]
    la, ra, to = [
        (0.074, 0.026, 0.16),
        (0.062, 0.029, 0.13),
        (0.095, 0.021, 0.20),
        (0.066, 0.027, 0.26),
        (0.080, 0.025, 0.15),
    ][s % 5]
    bulto(
        m,
        vec(0, 0, 0),
        vec(1, 0, 0),
        la,
        ra,
        R_["papa_piel"],
        col,
        nv(d, 28, 12, 7),
        nv(d, 24, 9, 5),
        r,
        to,
        None,
        11,
        ojo,
        0.18,
    )
    return m


def mazorca(d, s, panca=True):
    """Maíz morado ya deshojado, con la panca recogida atrás."""
    m = Malla()
    r = azar(s + 220)
    T = vec(1, 0, 0)
    _mazorca(m, d, vec(-0.075, 0, 0), T, 0.165, r, 1)
    for i in range(6 if panca else 0):
        a = i * 1.047
        b = vec(-0.070, np.cos(a) * 0.014, np.sin(a) * 0.014)
        D = unit(vec(-0.55, np.cos(a) * 0.8, np.sin(a) * 0.8))
        hoja(
            m,
            b,
            np.arctan2(D[2], D[0]),
            np.arcsin(D[1]),
            r.uniform(0.085, 0.115),
            0.036,
            R_["panca"],
            tono(r, 0.1),
            "lanceolada",
            0.9,
            0.3,
            0.02,
            2,
            nv(d, 10, 4, 2),
            nv(d, 3, 1, 0),
        )
    return m


def aji_cosecha(d, s):
    m = Malla()
    r = azar(s + 240)
    _aji(
        m,
        d,
        vec(-0.052, 0, 0),
        vec(1, 0, 0),
        0.105,
        [(0.99, 0.55, 0.06), (0.97, 0.42, 0.05), (1, 0.66, 0.12)][s % 3],
        r,
        0.30,
    )
    return m


def panoja(d, s):
    """Panoja de quinua cortada."""
    m = Viva()
    r = azar(s + 260)
    tubo(
        m,
        [[0, -0.16, 0], [0, 0.05, 0], [0.004, 0.30, 0]],
        [0.0055, 0.0045, 0.002],
        nv(d, 9, 5, 3),
        R_["tallo"],
        (0.88, 0.56, 0.52),
    )
    _panoja(m, d, r, 0.0, 0.30, COL_QUINUA[s % 3], 0)
    M = Malla()
    P, N, T, C, I = m.datos()
    G = np.array([[0, 1, 0], [-1, 0, 0], [0, 0, 1.0]])
    M.agrega(P @ G.T, T, C, I, N @ G.T)
    return M


def aguaymanto_cosecha(d, s):
    """Aguaymanto: la mayoría en su cáliz de papel, algunos abiertos y otros ya pelados."""
    m = Malla()
    r = azar(s + 280)
    T = vec(1, 0, 0)
    forma = (0, 1, 0, 2, 0, 1, 2)[s % 7]
    abierto = forma > 0
    largo, ra = r.uniform(0.040, 0.047), r.uniform(0.0150, 0.0178)
    tt = np.clip(np.array([1, r.uniform(0.92, 1), r.uniform(0.84, 1)]) * r.uniform(0.94, 1.12), 0, 1)
    u0, v0, u1, v1 = R_["farol"]
    A, B = vec(0, 1, 0), vec(0, 0, 1)
    if not abierto:
        nu, na = nv(d, 30, 8, 5), nv(d, 16, 5, 4)
        t = np.linspace(0, 1, na)
        th = np.linspace(0, 2 * np.pi, nu + 1)
        f = np.interp(t, [0, 0.05, 0.16, 0.34, 0.52, 0.72, 0.88, 1], [0.16, 0.50, 0.84, 1, 0.96, 0.66, 0.30, 0.05])
        cos = (
            1
            + 0.085 * np.cos(5 * th[None]) * np.sin(np.pi * t)[:, None]
            + (0.035 * np.sin(3 * th[None] + 9 * t[:, None] + s) if d < 2 else 0)
        )
        P = (
            ((t - 0.45) * largo)[:, None, None] * T
            + (f[:, None] * cos * np.cos(th)[None])[..., None] * ra * A
            + (f[:, None] * cos * np.sin(th)[None])[..., None] * ra * B
        )
        m.rejilla(
            P,
            np.stack(np.broadcast_arrays(u0 + (u1 - u0) * (th / 6.2832)[None], v0 + (v1 - v0) * t[:, None]), -1),
            tt,
            cerrada=True,
        )
    else:
        bulto(
            m,
            vec(0, 0, 0),
            T,
            0.0225,
            0.0112,
            R_["aji_piel"],
            (1, r.uniform(0.40, 0.52), 0.02),
            nv(d, 20, 8, 5),
            nv(d, 14, 5, 3),
            r,
            0.02,
        )
        for i in range(5 if forma == 1 else 0):
            a = i * 2 * np.pi / 5 + r.normal(0, 0.12)
            O = np.cos(a) * A + np.sin(a) * B
            La = np.cross(T, O)
            q, w = np.linspace(0, 1, nv(d, 9, 4, 3)), np.linspace(-1, 1, nv(d, 5, 3, 2))
            ab = r.uniform(0.7, 1.15)
            an = np.interp(q, [0, 0.2, 0.5, 0.8, 1], [0.30, 0.85, 1, 0.62, 0.06]) * ra * 0.66
            al = q * largo * 0.86
            cu = al * ab * 26
            c = (
                vec(-0.0105, 0, 0)
                + (np.sin(np.minimum(cu, 2.6)) / (ab * 26))[:, None] * O
                + ((1 - np.cos(np.minimum(cu, 2.6))) / (ab * 26))[:, None] * T * 0.9
                + (O * 0.001)
            )
            P = (
                c[:, None]
                + (w[None] * an[:, None])[..., None] * La
                + ((np.abs(w[None]) ** 2) * an[:, None] * 0.22)[..., None] * T
            )
            k = i / 5
            m.rejilla(
                P,
                np.stack(
                    np.broadcast_arrays(
                        u0 + (u1 - u0) * (k + 0.1 + w[None] * 0.095), v0 + (v1 - v0) * (0.05 + 0.9 * q[:, None])
                    ),
                    -1,
                ),
                tt,
            )
    pe = np.array(
        [
            [-0.45 * largo if not abierto else -0.0105, 0, 0],
            [-0.45 * largo - 0.006 if not abierto else -0.016, 0.001, 0],
            [-0.45 * largo - 0.013 if not abierto else -0.023, 0.004, 0.001],
        ]
    )
    if forma < 2:
        tubo(m, pe, [0.0013, 0.0010, 0.0011], nv(d, 6, 4, 3), R_["tallo"], (0.86, 0.78, 0.48))
    return m


# ---------------------------------------------------------------- canastas
def canasta(m, d, R=0.125, h=0.105):
    """Canasta de mimbre con dos asas. Devuelve la altura del relleno."""
    lad = nv(d, 72, 20, 11)
    e = 0.007
    b = R * 0.80
    torno(
        m,
        [
            [(0, 0.003), (b * 0.96, 0.003)],
            [(b * 0.96, 0.002), (b, 0.006), (L(b, R, 0.5) * 1.02, h * 0.5), (R, h - 0.004)],
            [(R, h - 0.004), (R + 0.0055, h), (R + 0.003, h + 0.0055), (R - e, h + 0.003)],
            [(R - e, h + 0.002), (L(b, R, 0.5) - e, h * 0.5), (b - e, 0.012), (0, 0.012)],
        ]
        if d < 2
        else [[(b, 0), (R, h), (R - e, h), (b - e, 0.02)]],
        lad,
        R_["mimbre"],
        (1, 1, 1),
        alrededor="u",
    )
    for s in (-1, 1):
        th = np.linspace(-0.42, 0.42, nv(d, 16, 7, 4))
        P = np.stack(
            [
                s * (R + 0.004 + 0.010 * np.cos(th / 0.42 * np.pi / 2)) * np.cos(th),
                h - 0.012 + 0.040 * np.cos(th / 0.42 * np.pi / 2),
                (R + 0.004) * np.sin(th),
            ],
            1,
        )
        tubo(m, P, 0.0048, nv(d, 10, 5, 3), R_["mimbre"], (0.92, 0.88, 0.80))
    return h


def _llena(d, s, pieza, n, capas, inclina, R=0.125, h=0.105, esc=1.0, corta=0.014):
    m = Malla()
    r = azar(s + 300)
    canasta(m, d, R, h)
    f = Malla()
    u0, v0, u1, v1 = R_["mimbre"]
    torno(
        m,
        [[(0, h * 0.55), (R * 0.90, h * 0.55)]],
        nv(d, 30, 12, 7),
        R_["mimbre"],
        (0.30, 0.26, 0.22),
        alrededor="u",
    )
    for c in range(capas):
        k = max(1, round(n * (1 - c / capas * 0.72)))
        for i in range(k):
            rr = max(0, R * (0.86 - 0.22 * c) - corta) * np.sqrt((i + 0.5) / k) * 0.92
            az = i * AUREO + c
            p = vec(rr * np.cos(az), h * 0.62 + c * 0.030 + 0.018 * (1 - (rr / R) ** 2), rr * np.sin(az))
            o = pieza(d if d else 0, int(r.integers(1000)))
            P, N, T, C, I = o.datos()
            a, b, g = (
                (-az + 1.5708 + r.normal(0, 0.5)) if rr > R * 0.3 else r.uniform(0, 6.28),
                r.normal(0, inclina),
                r.uniform(0, 6.28),
            )
            Rg = np.array([[1, 0, 0], [0, np.cos(g), -np.sin(g)], [0, np.sin(g), np.cos(g)]])
            Rb = np.array([[np.cos(b), -np.sin(b), 0], [np.sin(b), np.cos(b), 0], [0, 0, 1]])
            Ra = np.array([[np.cos(a), 0, np.sin(a)], [0, 1, 0], [-np.sin(a), 0, np.cos(a)]])
            G = Ra @ Rb @ Rg
            m.agrega(P * esc @ G.T + p, T, C, I, N @ G.T)
    return m, (R + 0.012, h)


def canasta_papa(d, s):
    return _llena(
        d, s, papa_cosecha if d else (lambda _, k: papa_cosecha(1, k)), nv(d, 13, 13, 9), nv(d, 3, 3, 2), 0.35
    )


def canasta_aji(d, s):
    return _llena(
        d,
        s,
        aji_cosecha if d else (lambda _, k: aji_cosecha(1, k)),
        nv(d, 16, 15, 9),
        nv(d, 3, 3, 2),
        0.22,
        corta=0.034,
    )


def _derecha(pieza, n, alto, R=0.105, h=0.125, esc=1.0, media=1):
    """Piezas largas de pie, como un ramo dentro de la canasta."""

    def f(d, s):
        m = Malla()
        r = azar(s + 320)
        canasta(m, d, R, h)
        k = (n, n, max(4, n - 4))[d]
        for i in range(k):
            rr = R * 0.66 * np.sqrt((i + 0.3) / k)
            az = i * AUREO
            o = pieza((1, media, 2)[d], s * 5 + i)
            P, N, T, C, I = o.datos()
            inc = rr / R * 0.55 + r.normal(0, 0.05)
            g = r.uniform(0, 6.28)
            Rg = np.array([[1, 0, 0], [0, np.cos(g), -np.sin(g)], [0, np.sin(g), np.cos(g)]])
            De = vec(np.cos(az) * np.sin(inc), np.cos(inc), np.sin(az) * np.sin(inc))
            B = unit(np.cross(De, vec(np.sin(az), 0.01, -np.cos(az))))
            C2 = np.cross(De, B)
            G = np.stack([De, B, C2], 1) @ Rg
            m.agrega(
                P * esc @ G.T + vec(rr * np.cos(az) * 0.8, alto * r.uniform(0.92, 1.06), rr * np.sin(az) * 0.8),
                T,
                C,
                I,
                N @ G.T,
            )
        return m, (R + 0.012, h)

    return f


canasta_maiz = _derecha(lambda d, s: mazorca(d, s, False), 9, 0.115)
canasta_quinua = _derecha(panoja, 9, 0.130, esc=0.62, media=1.7)


def canasta_aguaymanto(d, s):
    return _llena(
        d, s, lambda e, k: aguaymanto_cosecha((0.7, 1, 2)[d], k), nv(d, 30, 26, 13), nv(d, 3, 3, 2), 0.7, corta=0.020
    )


def canasta_vacia(d, s):
    m = Malla()
    canasta(m, d)
    return m, (0.137, 0.105)


MATAS = dict(papa=papa, maiz=maiz, quinua=quinua, aji=aji)
VIVO = dict(papa=0.72, maiz=0.45, quinua=0.62, aji=0.72)  # detalle de la mata que se cultiva en el huerto
SUELTAS = dict(papa_cosecha=(papa_cosecha, 5), mazorca=(mazorca, 2), aji_cosecha=(aji_cosecha, 3), panoja=(panoja, 3))
CANASTAS = dict(
    canasta_papa=canasta_papa,
    canasta_maiz=canasta_maiz,
    canasta_quinua=canasta_quinua,
    canasta_aji=canasta_aji,
    canasta_aguaymanto=canasta_aguaymanto,
)

if __name__ == "__main__":
    for n, f in {**MATAS, **CANASTAS}.items():
        o = []
        for d in (0, 1, 2):
            x = f(d, 1)
            x = x[0] if isinstance(x, tuple) else x
            D = x.datos()
            o.append((len(D[0]), len(D[4])))
        print(f"{n:16s}", o)
    for n, (f, _) in SUELTAS.items():
        print(f"{n:16s}", [len(f(d, 1).datos()[4]) for d in (0, 1, 2)])
