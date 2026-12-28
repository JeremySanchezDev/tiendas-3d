"""La chacra: cultivos de costa, sierra y selva (camote, olluco, yuca y piña), herramientas de campo y lo que hay alrededor del terreno.
Cada función recibe (d, s): detalle 0 (cerca), 1 (media), 2 (lejos) y semilla. y=0 es la tierra."""

import os, sys

sys.path[:0] = [
    os.path.dirname(os.path.abspath(__file__)),
    os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "comun"),
]
import numpy as np
from malla import *
from plantas import AUREO, L, R_, tono
from cultivos import Viva, bulto, nv, _llena, _derecha
from ruido import azar

MADERA = (0.80, 0.62, 0.44)


def _gira(m, otra, G, mover=(0, 0, 0), esc=1.0):
    """Añade otra malla girada por la matriz G."""
    P, N, T, C, I = otra.datos()
    m.agrega(P * esc @ G.T + mover, T, C, I, N @ G.T)


def _rot(x=0.0, y=0.0, z=0.0):
    cx, sx, cy, sy, cz, sz = np.cos(x), np.sin(x), np.cos(y), np.sin(y), np.cos(z), np.sin(z)
    X = np.array([[1, 0, 0], [0, cx, -sx], [0, sx, cx]])
    Y = np.array([[cy, 0, sy], [0, 1, 0], [-sy, 0, cy]])
    Z = np.array([[cz, -sz, 0], [sz, cz, 0], [0, 0, 1]])
    return Y @ X @ Z


def caja(m, lo, hi, rect, tinte=(1, 1, 1), tuerce=0.0, r=None):
    """Bloque de seis caras planas; tuerce mueve las esquinas para que no parezca de fábrica."""
    lo, hi = np.array(lo, float), np.array(hi, float)
    E = np.array([[x, y, z] for x in (0, 1) for y in (0, 1) for z in (0, 1)], float)
    P = lo + E * (hi - lo)
    if tuerce:
        P += r.normal(0, tuerce, P.shape)
    u0, v0, u1, v1 = rect
    for q in ((0, 1, 3, 2), (5, 4, 6, 7), (4, 5, 1, 0), (2, 3, 7, 6), (4, 0, 2, 6), (1, 5, 7, 3)):
        a = r.random(2) * 0.4 if r is not None else (0, 0)
        U = [(u0 + (u1 - u0) * (a[0] + x * 0.6), v0 + (v1 - v0) * (a[1] + y * 0.6)) for x, y in ((0, 0), (1, 0), (1, 1), (0, 1))]
        m.agrega(P[list(q)], U, tinte, [[0, 1, 2], [0, 2, 3]])


# ---------------------------------------------------------------- matas
def camote(d, s):
    """Camote: guías que se echan por el suelo con hojas en forma de corazón y alguna flor morada."""
    m = Viva()
    r = azar(s + 400)
    N_ = 13
    for i in range(N_):
        az = i * AUREO + r.normal(0, 0.2)
        la = r.uniform(0.26, 0.50)
        n = nv(d, 14, 7, 4)
        q = np.linspace(0, 1, n)
        va = r.normal(0, 0.5)
        A = az + va * q
        P = np.stack([np.cumsum(np.cos(A)) * la / n, 0.012 + 0.055 * np.sin(q * np.pi) * (1 - 0.4 * q), np.cumsum(np.sin(A)) * la / n], 1)
        P[0] = (0, 0, 0)
        t0 = 0.04 + 0.10 * (i / N_)
        m.brote(np.repeat(P * 0.35, nv(d, 7, 5, 3) + 1, 0), t0)
        tubo(m, P, np.linspace(0.0042, 0.0020, n), nv(d, 7, 5, 3), R_["tallo"], (0.66, 0.48, 0.52))
        H = 6
        for j in range(H):
            v = (j + 0.7) / H
            b = np.array([np.interp(v, q, P[:, k]) for k in range(3)])
            w = r.normal(0, 1, 5)
            a2 = az + va * v + (1 if j % 2 else -1) * (0.9 + 0.35 * w[0])
            alto = L(0.150, 0.060, v) * r.uniform(0.85, 1.2)
            na = t0 + 0.46 * v
            m.brote(b, na)
            Q, e = arco(b, a2, 1.25, alto, 0.7, nv(d, 6, 3, 2))
            if d < 2:
                tubo(m, Q, np.linspace(0.0017, 0.0012, len(Q)), nv(d, 5, 3, 3), R_["tallo"], (0.78, 0.56, 0.52))
            esc = L(1.12, 0.80, v) * r.uniform(0.88, 1.12) * nv(d, 1, 1.06, 1.3)
            hoja(
                m, Q[-1], a2, -0.12 + 0.16 * w[1], 0.112 * esc, 0.106 * esc, R_["hoja_hortensia"],
                np.clip(tono(r, 0.20, 0.06) * np.array([0.98, 0.98, 0.80]), 0, 1), "ovada", 0.45, 0.20, 0.022, 2,
                nv(d, 10, 3, 2), nv(d, 3, 1, 1), giro=w[2] * 0.2, abanico=(2.35, 0.8),
            )
        if i % 4 == 0 and d < 2:  # flor en embudo
            b = np.array([np.interp(0.5, q, P[:, k]) for k in range(3)]) + vec(0, 0.13, 0)
            m.brote(b, 0.70)
            th = np.linspace(0, 2 * np.pi, nv(d, 16, 10, 6))
            pr = np.array([(0.003, 0), (0.0045, 0.014), (0.010, 0.026), (0.021, 0.034)])
            G = b + np.stack(np.broadcast_arrays(pr[:, :1] * np.cos(th), pr[:, 1:], pr[:, :1] * np.sin(th)), -1)
            u0, v0, u1, v1 = R_["petalo_geranio"]
            m.rejilla(
                G,
                np.stack(np.broadcast_arrays(u0 + (u1 - u0) * (th / 6.2832)[None], np.linspace(v1, v0, 4)[:, None]), -1),
                (0.70, 0.30, 0.78),
                cerrada=True,
            )
    return m


def olluco(d, s):
    """Olluco: mata baja y jugosa, de tallos rojizos y hojas gruesas y redondeadas."""
    m = Viva()
    r = azar(s + 420)
    for i in range(11):
        az = i * AUREO + r.normal(0, 0.15)
        f = i / 10
        el, la = L(0.45, 1.35, f), r.uniform(0.17, 0.26)
        cu = r.uniform(-0.5, 0.1)
        n = nv(d, 9, 5, 3)
        P, _ = arco(vec(0, 0, 0), az, el, la, cu, n)
        m.eje(P, np.linspace(0.0056, 0.0030, n), nv(d, 8, 5, 3), R_["tallo"], (0.86, 0.46, 0.44), 0.03 + 0.05 * f)
        H = 7
        for j in range(H):
            v = 0.24 + 0.76 * j / (H - 1)
            b = np.array([np.interp(v, np.linspace(0, 1, n), P[:, k]) for k in range(3)])
            w = r.normal(0, 1, 4)
            a2 = az + j * AUREO
            esc = L(1.12, 0.62, v) * r.uniform(0.88, 1.12) * nv(d, 1, 1.05, 1.3)
            m.brote(b, 0.10 + 0.58 * v)
            Q, _ = arco(b, a2, 0.7, 0.030 * esc, 0.3, nv(d, 4, 2, 2))
            if d < 2:
                tubo(m, Q, 0.0018, nv(d, 5, 3, 3), R_["tallo"], (0.86, 0.60, 0.48))
            hoja(
                m, Q[-1], a2, 0.22 + 0.2 * w[1], 0.060 * esc, 0.062 * esc, R_["albahaca"],
                np.clip(tono(r, 0.20, 0.03) * np.array([0.78, 0.86, 0.80]), 0, 1), "redonda", 0.35, 0.34, 0.008, 2,
                nv(d, 9, 3, 2), nv(d, 3, 1, 1), copa=0.10, giro=w[2] * 0.15, abanico=(1.9, 0.9),
            )
    return m


def yuca(d, s):
    """Yuca: caña nudosa y hojas abiertas como una mano sobre pecíolos rojos."""
    m = Viva()
    r = azar(s + 440)
    for t_ in range(3):
        al = (1.46, 1.18, 0.98)[t_]
        a0 = 2.2 + t_ * 2.2
        n = nv(d, 34, 12, 4)
        y = np.linspace(0, al, n)
        P = np.stack([np.cos(a0) * (0.03 + 0.24 * (y / al) ** 1.3), y, np.sin(a0) * (0.03 + 0.24 * (y / al) ** 1.3)], 1)
        m.eje(
            P, np.interp(y, [0, al * 0.7, al], [0.0145, 0.0105, 0.0055]) * (1 + 0.13 * np.cos(y * 74)), nv(d, 11, 6, 4),
            R_["corteza"], (0.80, 0.72, 0.60),
        )
        H = (15, 13, 11)[t_]
        for i in range(H):
            f = i / (H - 1)
            h = L(al * 0.40, al, f**0.85)
            b = np.array([np.interp(h, y, P[:, k]) for k in range(3)])
            az = i * AUREO + t_
            w = r.normal(0, 1, 5)
            lp = L(0.25, 0.10, f) * r.uniform(0.9, 1.1)
            na = 0.10 + 0.60 * f
            m.brote(b, na)
            Q, e = arco(b, az, L(0.42, 1.10, f) + 0.1 * w[0], lp, 0.55, nv(d, 8, 4, 2))
            tubo(m, Q, np.linspace(0.0030, 0.0020, len(Q)), nv(d, 7, 4, 3), R_["tallo"], (0.92, 0.42, 0.34))
            K = nv(d, 7, 7, 5)
            la = L(0.205, 0.100, f) * r.uniform(0.92, 1.08)
            tt = np.clip(tono(r, 0.16, 0.04) * np.array([0.82, 0.96, 0.78]), 0, 1)
            for k in range(K):
                g = (k - (K - 1) / 2) / ((K - 1) / 2)
                hoja(
                    m, Q[-1], az + g * 2.05, -0.22 + 0.10 * np.cos(g * 2) + 0.08 * w[2],
                    la * (1 - 0.34 * abs(g) ** 1.6), la * 0.27 * nv(d, 1, 1, 1.35), R_["hoja_aji"], tt, "lanceolada",
                    0.62, 0.26, 0.010, 2, nv(d, 10, 4, 2), nv(d, 2, 1, 0),
                )
    return m


def _corona(m, d, c, eje, r, esc=1.0, col=(0.80, 0.94, 0.80)):
    """Penacho de la piña."""
    T = unit(eje)
    A = unit(np.cross(T, vec(0.3, 0.1, 0.95)))
    G = np.stack([A, T, np.cross(A, T)], 1)
    o = Malla()
    N_ = nv(d, 26, 16, 9)
    for i in range(N_):
        f = i / (N_ - 1)
        hoja(
            o, vec(0, 0.004 + 0.022 * f, 0) * esc, i * AUREO, L(0.55, 1.48, f), L(0.075, 0.058, f) * esc * r.uniform(0.9, 1.1),
            0.017 * esc * nv(d, 1, 1.15, 1.7), R_["sabila"], tono(r, 0.16) * col, "sabila", L(-0.2, 0.5, 1 - f), 0.55, 0, 1,
            nv(d, 6, 3, 2), 1,
        )
    _gira(m, o, G, c)


def _pina_fruto(m, d, c, eje, esc, r, col=(1.0, 0.50, 0.05)):
    """Fruto con sus ojos en espiral: cada ojo sobresale y termina en una punta seca."""
    T = unit(eje)
    A = unit(np.cross(T, vec(0.3, 0.1, 0.95)))
    B = np.cross(T, A)
    al, ra = 0.150 * esc, 0.052 * esc
    na, nu = nv(d, 44, 16, 6), nv(d, 52, 18, 8)
    t = np.linspace(0, 1, na)
    th = np.linspace(0, 2 * np.pi, nu + 1)
    f = np.interp(t, [0, 0.03, 0.10, 0.30, 0.60, 0.86, 0.97, 1], [0.02, 0.66, 0.90, 1, 0.98, 0.80, 0.52, 0.20])
    f = f if d == 2 else np.convolve(np.pad(f, 1, "edge"), [0.25, 0.5, 0.25], "valid")
    TT, TH = np.meshgrid(t, th, indexing="ij")
    k1, k2 = 8 * TH + TT * 6.2832 * 3.4, 8 * TH - TT * 6.2832 * 3.4
    ojo = np.abs(np.sin(k1 / 2) * np.sin(k2 / 2))
    R = ra * f[:, None] * (1 + (0.085 * (ojo**0.7) - 0.03 if d < 2 else 0))
    P = c + ((TT * al)[..., None] * T) + (R * np.cos(TH))[..., None] * A + (R * np.sin(TH))[..., None] * B
    u0, v0, u1, v1 = R_["papa_piel"]
    C = np.array(col) * (0.16 + 0.92 * ojo[..., None] ** 0.9)
    C = C * (1 - 0.20 * (1 - TT[..., None])) + np.array([-0.10, 0.03, 0.0]) * TT[..., None] ** 2
    m.rejilla(P, np.stack([u0 + (u1 - u0) * TH / 6.2832, v0 + (v1 - v0) * TT], -1), np.clip(C, 0, 1), cerrada=True)
    if d < 1.6:
        for i in range(9):
            for j in range(8):
                tt = (i + 0.5 + 0.5 * (j % 2) * 0) / 9.2
                a = (j + 0.5 * (i % 2)) * 0.7854 + 0.3927
                q = np.interp(tt, t, f) * ra * 1.02
                O = np.cos(a) * A + np.sin(a) * B
                b = c + T * tt * al + O * q
                La = np.cross(T, O)
                m.agrega(
                    [b - La * 0.0036 * esc, b + La * 0.0036 * esc, b + O * 0.0045 * esc + T * 0.0095 * esc],
                    [(R_["panca"][0], R_["panca"][1]), (R_["panca"][2], R_["panca"][1]), (R_["panca"][0], R_["panca"][3])],
                    (0.80, 0.66, 0.44), [[0, 1, 2]],
                )
    return c + T * al * 0.985


def pina(d, s):
    """Piña: roseta de hojas largas y duras con el fruto al centro."""
    m = Viva()
    r = azar(s + 460)
    N_ = nv(d, 40, 30, 18)
    for i in range(N_):
        f = i / (N_ - 1)
        az = i * AUREO
        b = vec(np.cos(az) * 0.016, 0.015 + 0.12 * f, np.sin(az) * 0.016)
        m.brote(b, 0.02 + 0.58 * f)
        w = r.normal(0, 1, 3)
        la = L(0.42, 0.34, f) * np.interp(f, [0, 0.35, 1], [0.75, 1.12, 0.90]) * r.uniform(0.92, 1.08)
        tt = np.clip(tono(r, 0.18) * np.array([L(0.98, 0.72, f), 0.92, L(0.70, 0.80, f)]), 0, 1)
        hoja(
            m, b, az, L(0.34, 1.32, f) + 0.05 * w[0], la, 0.040 * nv(d, 1, 1.05, 1.4), R_["sabila"], tt, "sabila",
            L(0.85, 0.30, f), 0.55, 0.004, 2, nv(d, 16, 7, 3), nv(d, 2, 1, 1), giro=0.1 * w[1],
        )
    m.eje([[0, 0.05, 0], [0, 0.16, 0], [0, 0.235, 0]], [0.013, 0.012, 0.013], nv(d, 10, 6, 4), R_["tallo"], (0.80, 0.92, 0.62), 0.45)
    m.brote(vec(0, 0.225, 0), 0.72)
    p = _pina_fruto(m, d, vec(0, 0.225, 0), vec(0.05, 1, 0.03), 0.86, r)
    _corona(m, d, p - vec(0, 0.006, 0), vec(0.05, 1, 0.03), r, 0.95)
    return m


# ---------------------------------------------------------------- cosecha suelta
def camote_cosecha(d, s):
    m = Malla()
    r = azar(s + 500)
    col = [(0.98, 0.30, 0.10), (0.52, 0.10, 0.17), (1.0, 0.42, 0.15)][s % 3]
    f = lambda x: np.interp(x, [0, 0.05, 0.18, 0.42, 0.70, 0.90, 1], [0.06, 0.22, 0.66, 1, 0.76, 0.26, 0.03])
    bulto(
        m, vec(0, 0, 0), vec(1, 0, 0), r.uniform(0.128, 0.150), r.uniform(0.027, 0.032), R_["papa_piel"], col,
        nv(d, 26, 11, 6), nv(d, 26, 10, 5), r, 0.16, f, 7, np.array(col) * 0.6, 0.22,
    )
    return m


def olluco_cosecha(d, s):
    m = Malla()
    r = azar(s + 520)
    col, pinta = [((0.98, 0.62, 0.05), (0.72, 0.06, 0.16)), ((0.94, 0.30, 0.20), (0.55, 0.03, 0.10)), ((0.80, 0.70, 0.12), (0.74, 0.14, 0.14))][s % 3]
    bulto(
        m, vec(0, 0, 0), vec(1, 0, 0), r.uniform(0.056, 0.082), r.uniform(0.0135, 0.0165), R_["aji_piel"], col,
        nv(d, 18, 8, 5), nv(d, 18, 8, 4), r, 0.10, None, 10, pinta, 0.12,
    )
    return m


def yuca_cosecha(d, s):
    m = Malla()
    r = azar(s + 540)
    f = lambda x: np.interp(x, [0, 0.03, 0.12, 0.45, 0.80, 0.95, 1], [0.30, 0.55, 0.92, 1, 0.70, 0.26, 0.04])
    bulto(
        m, vec(0, 0, 0), vec(1, 0, 0), r.uniform(0.21, 0.25), r.uniform(0.022, 0.026), R_["corteza"], (0.78, 0.56, 0.40),
        nv(d, 22, 9, 5), nv(d, 26, 9, 4), r, 0.10, f, 0, None, 0.10,
    )
    bulto(m, vec(-0.112, 0, 0), vec(1, 0, 0), 0.030, 0.010, R_["corteza"], (0.96, 0.88, 0.76), nv(d, 12, 6, 4), nv(d, 8, 4, 3), r, 0.08)
    return m


def pina_cosecha(d, s):
    m = Malla()
    r = azar(s + 560)
    p = _pina_fruto(m, d, vec(-0.085, 0, 0), vec(1, 0, 0), 1.0, r, [(1.0, 0.50, 0.05), (0.92, 0.38, 0.04)][s % 2])
    _corona(m, d, p - vec(0.006, 0, 0), vec(1, 0, 0), r, 1.05)
    return m


canasta_camote = lambda d, s: _llena(d, s, camote_cosecha if d else (lambda _, k: camote_cosecha(1, k)), nv(d, 9, 9, 7), nv(d, 3, 3, 2), 0.25, corta=0.030)
canasta_olluco = lambda d, s: _llena(d, s, olluco_cosecha if d else (lambda _, k: olluco_cosecha(1, k)), nv(d, 24, 22, 13), nv(d, 3, 3, 2), 0.4, corta=0.016)
canasta_yuca = _derecha(yuca_cosecha, 8, 0.140, esc=0.86)
canasta_pina = _derecha(pina_cosecha, 3, 0.135, R=0.115, esc=0.92)


# ---------------------------------------------------------------- herramientas
def lampa(d, s):
    """Lampa de campo: hoja de hierro y mango largo de madera. El origen es el filo y el mango sube hacia +y."""
    m = Malla()
    t = np.linspace(0, 1, nv(d, 26, 10, 4))
    tubo(
        m, np.stack([0.012 * np.sin(t * 5.1), 0.225 + 1.12 * t, 0.010 * np.sin(t * 3.1)], 1),
        np.interp(t, [0, 0.4, 0.96, 1], [0.0165, 0.0160, 0.0172, 0.010]), nv(d, 14, 7, 5), R_["corteza"], (1.0, 0.80, 0.56), True,
    )
    r = R_["plastico"]
    fe, filo = np.array((0.115, 0.108, 0.108)), np.array((0.42, 0.42, 0.44))
    nl, na = nv(d, 14, 7, 4), nv(d, 12, 7, 4)
    v, w = np.linspace(0, 1, nl), np.linspace(-1, 1, na)
    an = np.interp(v, [0, 0.12, 0.5, 0.86, 1], [0.040, 0.082, 0.092, 0.090, 0.060])
    for s_ in (1, -1):
        G = np.stack(
            np.broadcast_arrays(
                w[None] * an[:, None],
                (0.245 * v)[:, None] - 0.030 * (1 - np.abs(w[None]) ** 2) * (1 - v[:, None]) ** 3,
                0.020 * np.abs(w[None]) ** 2 - 0.012 * np.sin(v * 2.6)[:, None] + s_ * 0.0018,
            ),
            -1,
        )
        C = fe + (filo - fe) * np.clip(1 - v * 5, 0, 1)[:, None, None]
        m.rejilla(
            G, np.stack(np.broadcast_arrays(r[0] + (r[2] - r[0]) * (w[None] + 1) / 2, r[1] + (r[3] - r[1]) * v[:, None]), -1),
            np.broadcast_to(C, G.shape), invertir=s_ < 0,
        )
    q = np.linspace(0, 1, nv(d, 8, 4, 2))
    tubo(m, np.stack([0 * q, 0.17 + 0.17 * q, -0.008 + 0.010 * q], 1), L(0.013, 0.0195, q), nv(d, 14, 8, 5), r, fe)
    return m, (0.09, 0)


def costal(d, s):
    """Costal de semillas abierto."""
    m = Malla()
    r = azar(s + 580)
    lad = nv(d, 40, 18, 9)
    th = np.linspace(0, 2 * np.pi, lad + 1)
    per = np.array([(0.0, 0.0), (0.145, 0.004), (0.178, 0.05), (0.182, 0.16), (0.168, 0.27), (0.172, 0.315), (0.192, 0.335), (0.196, 0.310), (0.176, 0.300), (0.160, 0.290)])
    on = 1 + 0.045 * np.sin(5 * th + 1) + 0.03 * np.sin(9 * th)
    P = np.stack(np.broadcast_arrays(per[:, :1] * on * np.cos(th), per[:, 1:] * (1 + 0.03 * np.sin(3 * th)), per[:, :1] * on * np.sin(th) * 0.86), -1)
    u0, v0, u1, v1 = R_["fibra"]
    m.rejilla(
        P, np.stack(np.broadcast_arrays(u0 + (u1 - u0) * (0.5 - 0.5 * np.cos(th * 2)), np.linspace(v1, v0, len(per))[:, None]), -1),
        (0.80, 0.62, 0.40), cerrada=True, invertir=True,
    )
    for i in range(nv(d, 60, 26, 8)):
        q = 0.15 * np.sqrt((i + 0.5) / nv(d, 60, 26, 8))
        bulto(
            m, vec(q * np.cos(i * AUREO), 0.285 + 0.03 * (1 - q / 0.15) + r.uniform(0, 0.01), q * np.sin(i * AUREO) * 0.86),
            vec(np.cos(i), 0.2, np.sin(i)), 0.052, 0.019, R_["papa_piel"],
            [(0.78, 0.50, 0.18), (0.70, 0.22, 0.20), (0.30, 0.12, 0.26)][i % 3], nv(d, 10, 6, 4), nv(d, 8, 5, 3), r, 0.14,
        )
    return m, (0.19, 0.33)


# ---------------------------------------------------------------- alrededor del terreno
def espantapajaros(d, s):
    """Espantapájaros: dos palos en cruz, camisa vieja, pantalón relleno de paja y sombrero de ala ancha."""
    m = Malla()
    r = azar(s + 600)
    lad = nv(d, 8, 6, 4)
    tubo(m, [[0, 0, 0], [0.01, 0.9, 0], [0, 1.78, 0.01]], 0.022, lad, R_["corteza"], MADERA)
    tubo(m, [[-0.68, 1.36, 0], [0, 1.40, 0.01], [0.68, 1.35, 0]], 0.018, lad, R_["corteza"], MADERA)
    nu, na = nv(d, 30, 18, 9), nv(d, 16, 9, 5)
    th = np.linspace(0, 2 * np.pi, nu + 1)

    def tela(per, col, celda="fibra", c=(0, 0, 0), arruga=0.05, fran=None):
        per = np.array(per, float)
        t = np.linspace(0, 1, na)
        k = np.linspace(0, 1, len(per))
        rx, rz, y = (np.interp(t, k, per[:, j]) for j in range(3))
        w = 1 + arruga * (np.sin(4 * th[None] + 9 * t[:, None] + s) + 0.6 * np.sin(7 * th[None] - 13 * t[:, None]))
        P = np.stack(np.broadcast_arrays(rx[:, None] * w * np.cos(th), y[:, None], rz[:, None] * w * np.sin(th)), -1) + c
        u0, v0, u1, v1 = R_[celda]
        C = np.broadcast_to(np.array(col, float), P.shape).copy()
        if fran is not None:
            C[(np.floor(t * 14) % 2).astype(bool)] = fran
        m.rejilla(P, np.stack(np.broadcast_arrays(u0 + (u1 - u0) * (0.5 - 0.5 * np.cos(th * 3)), v0 + (v1 - v0) * t[:, None]), -1), C, cerrada=True, invertir=True)

    tela([(0.21, 0.13, 0.86), (0.20, 0.13, 1.05), (0.19, 0.125, 1.24), (0.21, 0.12, 1.37), (0.12, 0.09, 1.46), (0.05, 0.05, 1.49)], (0.56, 0.055, 0.045), fran=(0.92, 0.74, 0.48))
    for x in (-1, 1):
        o = Malla()
        t = np.linspace(0, 1, nv(d, 9, 6, 3))
        P = np.stack([x * (0.17 + 0.37 * t), 1.385 - 0.035 * t - 0.03 * t**2, 0 * t], 1)
        tubo(m, P, L(0.066, 0.060, t) * (1 + 0.06 * np.sin(t * 17)), nv(d, 14, 9, 5), R_["fibra"], (0.56, 0.055, 0.045))
        for i in range(nv(d, 16, 9, 4)):  # paja en los puños
            a = r.uniform(0, 6.28)
            b = vec(x * 0.53, 1.325 + 0.03 * np.sin(a), 0.03 * np.cos(a))
            tubo(m, [b, b + vec(x * r.uniform(0.07, 0.13), 0.04 * np.sin(a) - 0.02, 0.05 * np.cos(a))], [0.0035, 0.0015], 3, R_["panca"], (0.98, 0.86, 0.50))
        tela([(0.085, 0.085, 0.36), (0.088, 0.09, 0.56), (0.10, 0.11, 0.76), (0.115, 0.125, 0.90)], (0.10, 0.16, 0.30), c=(x * 0.088, 0, 0))
        for i in range(nv(d, 12, 7, 3)):
            a = r.uniform(0, 6.28)
            b = vec(x * 0.088 + 0.05 * np.cos(a), 0.37, 0.05 * np.sin(a))
            tubo(m, [b, b + vec(0.03 * np.cos(a), -r.uniform(0.07, 0.13), 0.03 * np.sin(a))], [0.0035, 0.0015], 3, R_["panca"], (0.98, 0.86, 0.50))
    bulto(m, vec(0, 1.62, 0.01), vec(0, 1, 0), 0.26, 0.108, R_["fibra"], (0.96, 0.82, 0.60), nv(d, 24, 12, 7), nv(d, 16, 8, 5), r, 0.05)
    for x in (-1, 1):  # ojos de botón y boca cosida
        bulto(m, vec(x * 0.042, 1.645, 0.112), vec(0, 0, 1), 0.012, 0.014, R_["plastico"], (0.08, 0.06, 0.05), nv(d, 10, 6, 4), 4, r, 0.0)
    if d < 2:
        q = np.linspace(-1, 1, 9)
        tubo(m, np.stack([q * 0.055, 1.575 + 0.018 * q**2, 0.112 - 0.020 * q**2], 1), 0.0035, 5, R_["plastico"], (0.36, 0.12, 0.08))
    torno(
        m,
        [[(0.315, 1.690), (0.245, 1.706), (0.135, 1.712)], [(0.135, 1.712), (0.128, 1.775), (0.105, 1.835), (0.055, 1.858), (0, 1.862)],
         [(0.118, 1.704), (0.240, 1.698), (0.315, 1.690)]][: 3 if d < 2 else 2],
        nv(d, 36, 20, 10), R_["mimbre"], (1.0, 0.88, 0.60), alrededor="u",
    )
    return m, (0.12, 0)


def hierba(d, s):
    """Mata de pasto."""
    m = Malla()
    r = azar(s + 620)
    N_ = nv(d, 26, 15, 8)
    seca = s % 3 == 0
    for i in range(N_):
        q = 0.07 * np.sqrt(i / N_)
        az = i * AUREO + r.normal(0, 0.4)
        c = (1.0, 0.92, 0.52) if seca or r.random() < 0.16 else (0.86, 1.0, 0.62)
        hoja(
            m, vec(q * np.cos(az), -0.01, q * np.sin(az)), az, r.uniform(0.85, 1.45), r.uniform(0.11, 0.27),
            0.0085 * nv(d, 1, 1.3, 2.4), R_["hoja_maiz"], tono(r, 0.25) * np.array(c), "cinta", r.uniform(0.4, 1.5), 0.3, 0, 1, nv(d, 5, 3, 2), 0,
        )
    return m


def amancae(d, s):
    """Flor de amancaes (Ismene amancaes): amarilla, con su corona en copa. Brota en las lomas de Lima con la neblina de junio."""
    m = Malla()
    r = azar(s + 640)
    for i in range(5):
        hoja(
            m, vec(0, 0, 0), i * AUREO, r.uniform(0.8, 1.2), r.uniform(0.17, 0.24), 0.022, R_["hoja_maiz"], tono(r, 0.15) * np.array((0.80, 1, 0.66)),
            "cinta", 0.9, 0.4, 0, 1, nv(d, 8, 4, 2), nv(d, 1, 1, 0),
        )
    for k in range(2):
        az = k * 2.6 + s
        P, _ = arco(vec(0, 0, 0), az, 1.42, 0.24 - 0.04 * k, 0.2, nv(d, 8, 4, 2))
        tubo(m, P, 0.0032, nv(d, 6, 4, 3), R_["tallo"], (0.70, 0.90, 0.46))
        c = P[-1]
        E = unit(vec(np.cos(az) * 0.75, 0.62, np.sin(az) * 0.75))
        A = unit(np.cross(E, vec(0, 1, 0.1)))
        G = np.stack([A, E, np.cross(A, E)], 1)
        o = Malla()
        am = np.array((1.0, 0.66, 0.015))
        for i in range(6):
            hoja(o, vec(0, 0.018, 0), i * np.pi / 3, 0.55, 0.062, 0.020, R_["petalo_geranio"], am * r.uniform(0.92, 1), "lanceolada", 0.9, 0.2, 0.02, 2, nv(d, 8, 4, 2), nv(d, 1, 1, 0))
        n = nv(d, 36, 18, 8)
        th = np.linspace(0, 2 * np.pi, n + 1)
        pr = np.array([(0.003, 0.0), (0.006, 0.018), (0.013, 0.032), (0.024, 0.044), (0.029, 0.047)])
        fl = 1 + np.linspace(0, 0.16, 5)[:, None] * np.cos(12 * th)[None] * (d < 2)
        Q = np.stack(np.broadcast_arrays(pr[:, :1] * fl * np.cos(th), pr[:, 1:], pr[:, :1] * fl * np.sin(th)), -1)
        u0, v0, u1, v1 = R_["petalo_geranio"]
        o.rejilla(Q, np.stack(np.broadcast_arrays(u0 + (u1 - u0) * (th / 6.2832)[None], np.linspace(v0, v1, 5)[:, None]), -1), am * np.array((1, 0.98, 1)), cerrada=True)
        _gira(m, o, G, c)
    return m


def arbol(d, s):
    """Árboles del borde. s=1: eucalipto alto y delgado (sierra); s=2: pacae de copa ancha (costa); s=3: árbol de monte (selva)."""
    m = Malla()
    r = azar(s + 660)
    al, copa, base, hj, an, col, cor = {
        1: (6.6, 0.85, 1.5, 0.30, 0.055, (0.72, 0.90, 0.80), (0.92, 0.86, 0.74)),
        2: (3.5, 1.75, 1.0, 0.26, 0.095, (0.62, 0.88, 0.46), (0.62, 0.54, 0.44)),
        3: (7.4, 2.5, 3.4, 0.46, 0.20, (0.46, 0.80, 0.42), (0.74, 0.70, 0.62)),
    }[s]
    n = nv(d, 12, 8, 4)
    t = np.linspace(0, 1, n)
    P = np.stack([0.18 * np.sin(t * 2.6 + s), al * 0.92 * t, 0.14 * np.sin(t * 3.3)], 1)
    P[:, 0] -= P[0, 0]
    r0 = al * 0.022
    tubo(m, P, L(r0, r0 * 0.25, t) * (1 + 0.5 * np.exp(-t * 26)), nv(d, 12, 8, 5), R_["corteza"], cor)
    en = lambda h: np.array([np.interp(h, P[:, 1], P[:, k]) for k in range(3)])
    R = nv(d, 40, 34, 20)
    for i in range(R):
        f = (i + 0.5) / R
        h = L(base, al * 0.90, f)
        b = en(h)
        az = i * AUREO
        an_c = copa * (np.sin(np.pi * (0.16 + 0.80 * f)) ** 0.7) * r.uniform(0.75, 1.15)
        el = L(0.35, 1.05, f)
        Q, e = arco(b, az, el, an_c, L(0.2, -0.1, f), nv(d, 6, 4, 2))
        tubo(m, Q, np.linspace(r0 * 0.30, r0 * 0.06, len(Q)), nv(d, 6, 4, 3), R_["corteza"], cor)
        H = nv(d, 32, 24, 12)
        for j in range(H):
            v = 0.30 + 0.72 * j / H
            q = np.array([np.interp(v, np.linspace(0, 1, len(Q)), Q[:, k]) for k in range(3)]) + r.normal(0, 0.11 * copa**0.6, 3)
            a2 = r.uniform(0, 6.28)
            esc = r.uniform(0.8, 1.3) * nv(d, 1.35, 1.55, 2.3)
            luz = 0.62 + 0.38 * np.clip(np.hypot(q[0] - b[0], q[2] - b[2]) / an_c * 0.7 + 0.35 * f, 0, 1)
            hoja(
                m, q, a2, r.uniform(-1.1 if s == 1 else -0.5, 0.35), hj * esc, an * esc, R_["hoja_aji"], np.array(col) * tono(r, 0.28, 0.05) * luz,
                "lanceolada" if s == 1 else "ovada", 0.8, 0.22, 0, 1, nv(d, 3, 2, 1), 0,
            )
    return m


def piedra(d, s):
    m = Malla()
    r = azar(s + 680)
    f = [(0.30, 0.13), (0.22, 0.105), (0.16, 0.075)][s % 3]
    bulto(m, vec(0, f[1] * 0.30, 0), vec(1, 0.1, 0.2), f[0], f[1], R_["papa_piel"], np.array((0.34, 0.31, 0.27)) * r.uniform(0.85, 1.1), nv(d, 20, 12, 6), nv(d, 14, 8, 4), r, 0.24)
    return m


def cerco(d, s):
    """Tramo de cerco de palos amarrados, de 1,6 m, a lo largo de x."""
    m = Malla()
    r = azar(s + 700)
    lad = nv(d, 8, 6, 4)
    for x in (-0.8, 0.0):
        w = r.normal(0, 0.018, 3)
        tubo(m, [[x, -0.05, 0], [x + w[0], 0.5, w[1]], [x + w[0] * 2, 1.02 + w[2], w[1] * 2]], [0.036, 0.034, 0.030], lad, R_["corteza"], np.array(MADERA) * r.uniform(0.85, 1.05), True)
    for y in (0.36, 0.74):
        w = r.normal(0, 0.02, 3)
        tubo(m, [[-0.90, y + w[0], 0.045], [0, y + w[1], 0.050], [0.90, y + w[2], 0.045]], [0.022, 0.024, 0.021], lad, R_["corteza"], np.array(MADERA) * r.uniform(0.9, 1.1), True)
        if d < 2:
            for x in (-0.8, 0.0):
                for k in range(3):
                    a = np.linspace(0, 2 * np.pi, nv(d, 12, 8, 5))
                    tubo(m, np.stack([x + 0.045 * np.cos(a), y + 0.036 * np.sin(a) * (1 if k % 2 else -1), 0.024 + 0.052 * np.sin(a) + 0.006 * k], 1), 0.0045, 4, R_["fibra"], (0.90, 0.76, 0.52))
    return m


def adobitos(d, s):
    """Tramo de muro con adobes pequeños puestos de pie, como libros en un estante: el modo de construir de la cultura Lima (Huaca Pucllana). 1,6 m a lo largo de x."""
    m = Malla()
    r = azar(s + 720)
    H, F = 5, 0.30
    y = 0.0
    if d == 2:
        caja(m, (-0.8, 0, -F / 2), (0.8, 0.86, F / 2), R_["mate"], (0.94, 0.98, 0.98))
        return m
    for f in range(H):
        h = 0.168 * r.uniform(0.97, 1.03)
        x = -0.80
        while x < 0.80 - 0.02:
            w = min(r.uniform(0.052, 0.072), 0.80 - x)
            g = r.normal(0, 0.007)
            c = np.array((0.94, 0.98, 0.98)) * r.uniform(0.74, 1.06) * np.array([1, r.uniform(0.96, 1.02), r.uniform(0.90, 1.05)])
            caja(m, (x + 0.004, y + 0.006, -F / 2 + g), (x + w - 0.004, y + h - 0.008 * r.random(), F / 2 + g), R_["mate"], c, 0.0022, r)
            x += w
        caja(m, (-0.80, y, -F / 2 + 0.014), (0.80, y + h, F / 2 - 0.014), R_["mate"], (0.62, 0.64, 0.62))
        y += h
        caja(m, (-0.80, y - 0.004, -F / 2 - 0.002), (0.80, y + 0.010, F / 2 + 0.002), R_["mate"], (0.88, 0.92, 0.92), 0.002, r)
        y += 0.008
    return m


def cobertizo(d, s):
    """Cobertizo de 2,6 x 2 m con mesa. s=1: estera y caña (costa); s=2: teja (sierra); s=3: hoja de palma (selva). Abierto hacia +z."""
    m = Malla()
    r = azar(s + 740)
    X, Z = 1.30, 1.0
    lad = nv(d, 10, 7, 5)
    col = np.array([(0.95, 0.80, 0.52), (0.78, 0.60, 0.42), (0.66, 0.52, 0.38)][s - 1])
    for x in (-X, X):
        for z, h in ((-Z, 2.02), (Z, 2.36)):
            tubo(m, [[x, -0.05, z], [x + r.normal(0, 0.01), h * 0.5, z], [x, h, z]], [0.058, 0.054, 0.050], lad, R_["corteza"], col, True)
        tubo(m, [[x, 1.96, -Z - 0.30], [x, 2.16, 0], [x, 2.42, Z + 0.35]], 0.042, lad, R_["corteza"], col, True)
    for z, y in ((-Z, 2.03), (0, 2.20), (Z, 2.38)):
        tubo(m, [[-X - 0.28, y, z], [0, y + 0.01, z], [X + 0.28, y, z]], 0.036, lad, R_["corteza"], col, True)
    k = 0.46 / 2.65  # caída del techo
    te = lambda x, z: 2.44 + 0.0 * x + (z - Z) * k * 1.04
    ax, z0, z1 = X + 0.34, -Z - 0.42, Z + 0.46
    if s == 1:  # estera tejida
        for lado, e in ((1, 0.012), (-1, 0.0)):
            nx, nz = nv(d, 24, 12, 4), nv(d, 18, 9, 3)
            x, z = np.linspace(-ax, ax, nx), np.linspace(z0, z1, nz)
            G = np.stack(np.broadcast_arrays(x[None], te(0, z)[:, None] + e + 0.014 * np.sin(x * 9)[None] + 0.010 * np.sin(z * 7)[:, None], z[:, None]), -1)
            u0, v0, u1, v1 = R_["mimbre"]
            tri = lambda q: np.abs((q % 2) - 1)
            for j in range(nz - 1):
                for i in range(nx - 1):
                    f0 = (i % 2, j % 2)
                    U = [(u0 + (u1 - u0) * (a if f0[0] == 0 else 1 - a), v0 + (v1 - v0) * (b if f0[1] == 0 else 1 - b)) for b in (0, 1) for a in (0, 1)]
                    q = G[j : j + 2, i : i + 2].reshape(-1, 3)
                    I = [[0, 2, 1], [1, 2, 3]] if lado > 0 else [[0, 1, 2], [1, 3, 2]]
                    m.agrega(q, U, np.array((1.0, 0.90, 0.66)) * (1 if lado > 0 else 0.7), I)
        for i in range(nv(d, 15, 9, 5)):
            x = -ax + 2 * ax * (i + 0.5) / nv(d, 15, 9, 5)
            tubo(m, [[x, te(0, z0) - 0.02, z0], [x, te(0, z1) - 0.02, z1]], 0.013, nv(d, 7, 5, 3), R_["cana"], (1.0, 0.90, 0.62), True)
    elif s == 2:  # tejas de barro
        cx, cz = nv(d, 17, 17, 9), nv(d, 7, 7, 4)
        an = 2 * ax / cx
        n = nv(d, 8, 5, 3)
        a = np.linspace(0, np.pi, n)
        for tapa in (0, 1):
            for i in range(cx - tapa):
                for j in range(cz):
                    x = -ax + an * (i + 0.5 + 0.5 * tapa)
                    za, zb = z0 + (z1 - z0) * j / cz, z0 + (z1 - z0) * (j + 1.12) / cz
                    c = np.array((1.0, 0.72, 0.54)) * r.uniform(0.70, 1.10)
                    s_ = 1 if tapa else -1
                    ra = an * (0.52 if tapa else 0.46)
                    G = []
                    for z, e, rr in ((za, 0.0, 0.92), (zb, 0.016, 1.06)):
                        G.append(np.stack([x + ra * rr * np.cos(a), te(0, z) + 0.040 * tapa + e + s_ * ra * rr * 0.62 * np.sin(a) + (0 if tapa else 0.05), np.full(n, z)], -1))
                    G = np.array(G)
                    u0, v0, u1, v1 = R_["barro"]
                    b = r.random() * 0.5
                    UV = np.stack(np.broadcast_arrays(u0 + (u1 - u0) * (b + 0.4 * np.linspace(0, 1, n))[None], v0 + (v1 - v0) * (b + 0.4 * np.array([0, 1]))[:, None]), -1)
                    m.rejilla(G, UV, c, invertir=bool(tapa))
        caja(m, (-ax, te(0, z0) - 0.03, z0 + 0.02), (ax, te(0, z0) - 0.005, z0 + 0.06), R_["corteza"], col)
        n2 = nv(d, 12, 8, 4)
        for i in range(n2):  # caña que sostiene la teja
            z = z0 + (z1 - z0) * (i + 0.5) / n2
            tubo(m, [[-ax, te(0, z) - 0.012, z], [ax, te(0, z) - 0.012, z]], 0.014, nv(d, 6, 4, 3), R_["cana"], (0.90, 0.76, 0.52))
    else:  # palma: hileras de tiras que se montan unas sobre otras
        F = nv(d, 9, 8, 5)
        T_ = nv(d, 74, 46, 18)
        for j in range(F):
            z = z1 - 0.06 - (z1 - z0 - 0.35) * j / (F - 1)
            for i in range(T_):
                x = -ax + 2 * ax * (i + r.uniform(0.2, 0.8)) / T_
                hoja(
                    m, vec(x, te(0, z - 0.32) + 0.050 + 0.014 * r.random(), z - 0.36), np.pi / 2 + r.normal(0, 0.12), 0.20 + r.normal(0, 0.03), 0.50 * r.uniform(0.85, 1.12),
                    0.060 * nv(d, 1, 1.5, 3.4), R_["cana"], np.array((0.86, 0.74, 0.60)) * r.uniform(0.45, 1.0), "cinta", 0.28, 0.3, 0, 1, nv(d, 4, 2, 1), 0,
                )
        for lado in (1, -1):
            u0, v0, u1, v1 = R_["totora"]
            G = np.array([[[-ax, te(0, z0), z0], [ax, te(0, z0), z0]], [[-ax, te(0, z1) - 0.01, z1 - 0.1], [ax, te(0, z1) - 0.01, z1 - 0.1]]]) + vec(0, 0.02, 0)
            m.rejilla(G, np.array([[[u0, v0], [u1, v0]], [[u0, v1], [u1, v1]]]), (0.70, 0.56, 0.36), invertir=lado > 0)
    # mesa de trabajo
    for i in range(3):
        caja(m, (-0.95, 0.745, -0.86 + 0.19 * i), (0.95, 0.785, -0.86 + 0.19 * i + 0.18), R_["corteza"], col * r.uniform(0.95, 1.12), 0.002, r)
    for x in (-0.84, 0.84):
        for z in (-0.80, -0.36):
            tubo(m, [[x, -0.02, z], [x, 0.75, z]], 0.034, lad, R_["corteza"], col)
    if s == 1:  # pared del fondo: quincha de caña
        n3 = nv(d, 46, 30, 14)
        for i in range(n3):
            x = -X + 2 * X * (i + 0.5) / n3
            tubo(m, [[x, 0, -Z], [x + r.normal(0, 0.006), 1.0, -Z + r.normal(0, 0.006)], [x, 1.98, -Z]], X / n3 * 0.92, nv(d, 7, 5, 4), R_["cana"], np.array((1.0, 0.90, 0.62)) * r.uniform(0.78, 1.05))
    elif s == 2:  # adobe
        h, f = 0.20, 0
        while h * f < 1.98:
            x = -X - (0.2 if f % 2 else 0)
            while x < X:
                caja(m, (max(x, -X) + 0.004, h * f + 0.005, -Z - 0.10), (min(x + 0.40, X) - 0.004, min(h * (f + 1), 1.98) - 0.004, -Z + 0.10), R_["mate"], np.array((0.86, 0.80, 0.78)) * r.uniform(0.80, 1.08), 0.003 if d < 2 else 0, r)
                x += 0.40
            f += 1
        caja(m, (-X + 0.004, 0, -Z - 0.092), (X - 0.004, 1.97, -Z + 0.092), R_["mate"], (0.58, 0.55, 0.52))
    return m


def mate_burilado(d, s):
    """Mate burilado de Huancayo (Junín): calabaza seca con franjas talladas y quemadas. El dibujo es propio."""
    m = Malla()
    per = [(0.0, 0.0), (0.045, 0.003), (0.085, 0.030), (0.105, 0.075), (0.104, 0.115), (0.084, 0.155), (0.052, 0.182), (0.036, 0.205), (0.034, 0.232), (0.040, 0.248), (0.030, 0.256), (0.0, 0.258)]
    n = nv(d, 60, 24, 12)
    t = np.linspace(0, 1, nv(d, 40, 18, 9))
    k = np.linspace(0, 1, len(per))
    q = np.stack([np.interp(t, k, np.array(per)[:, j]) for j in (0, 1)], 1)
    th = np.linspace(0, 2 * np.pi, n + 1)
    G = np.stack(np.broadcast_arrays(q[:, :1] * np.cos(th), q[:, 1:], q[:, :1] * np.sin(th)), -1)
    y = q[:, 1:]
    osc = (0.5 + 0.5 * np.sign(np.sin(12 * th[None]) * np.sin(y * 190))) * ((y > 0.055) & (y < 0.135))
    osc = np.maximum(osc, ((np.abs(y - 0.050) < 0.004) | (np.abs(y - 0.140) < 0.004) | (np.abs(y - 0.196) < 0.005)) * 1.0)
    C = np.array((0.98, 0.72, 0.38)) * (1 - 0.80 * osc[..., None]) if d < 2 else (0.72, 0.50, 0.28)
    u0, v0, u1, v1 = R_["mate"]
    m.rejilla(G, np.stack(np.broadcast_arrays(u0 + (u1 - u0) * (0.5 - 0.5 * np.cos(th)), v0 + (v1 - v0) * t[:, None]), -1), C, cerrada=True, invertir=True)
    return m, (0.105, 0)


def vasija_awajun(d, s):
    """Cuenco de cerámica en homenaje al trabajo de las alfareras awajún. El dibujo es propio: no copia ninguna pieza."""
    m = Malla()
    per = np.array([(0.0, 0.002), (0.050, 0.0), (0.082, 0.022), (0.122, 0.070), (0.140, 0.112), (0.134, 0.142), (0.126, 0.158), (0.136, 0.172), (0.130, 0.176), (0.118, 0.158), (0.124, 0.130), (0.112, 0.076), (0.070, 0.024), (0.0, 0.014)])
    n = nv(d, 144, 72, 14)
    t = np.linspace(0, len(per) - 1, nv(d, 100, 53, 14))
    q = np.stack([np.interp(t, np.arange(len(per)), per[:, j]) for j in (0, 1)], 1)
    th = np.linspace(0, 2 * np.pi, n + 1)
    G = np.stack(np.broadcast_arrays(q[:, :1] * np.cos(th), q[:, 1:], q[:, :1] * np.sin(th)), -1)
    y = np.broadcast_to(q[:, 1:], G.shape[:2])
    fu = (t < 6.2)[:, None]
    ro, cr, ne = np.array((0.46, 0.075, 0.035)), np.array((0.92, 0.74, 0.50)), np.array((0.035, 0.018, 0.014))
    C = np.where(fu[..., None] & (y > 0.060)[..., None], cr, ro * 0.95)
    z = np.abs(((th[None] * 6 / np.pi) % 2) - 1) * 0.040 + 0.079
    C = np.where((fu & (np.abs(y - z) < 0.0065))[..., None], ne, C)
    C = np.where((fu & ((np.abs(y - 0.064) < 0.005) | (np.abs(y - 0.134) < 0.005)))[..., None], ro, C)
    u0, v0, u1, v1 = R_["ceramica"]
    m.rejilla(G, np.stack(np.broadcast_arrays(u0 + (u1 - u0) * (0.5 - 0.5 * np.cos(th)), v0 + (v1 - v0) * np.linspace(0, 1, len(t))[:, None]), -1), C, cerrada=True, invertir=True)
    return m, (0.14, 0)


def retablo(d, s):
    """Retablo ayacuchano: caja blanca con flores pintadas, dos puertas abiertas y una escena de cosecha adentro. Composición propia."""
    m = Malla()
    r = azar(s + 780)
    B, Q = R_["ceramica"], R_["petalo_geranio"]
    bl = (0.97, 0.95, 0.90)
    W, H, F = 0.15, 0.36, 0.09
    caja(m, (-W, 0, -F), (W, H, -F + 0.010), B, (0.10, 0.32, 0.52))
    for x in (-W, W - 0.010):
        caja(m, (x, 0, -F), (x + 0.010, H, F * 0.55), B, bl)
    for y, c in ((0, bl), (H * 0.5, (0.72, 0.045, 0.035)), (H - 0.010, bl)):
        caja(m, (-W, y, -F), (W, y + 0.012, F * 0.55), B, c)
    m.agrega([(-W, H, -F), (W, H, -F), (0, H + 0.085, -F), (-W, H, F * 0.55), (W, H, F * 0.55), (0, H + 0.085, F * 0.55)],
             [(B[0], B[1])] * 6, (0.72, 0.045, 0.035), [[0, 2, 1], [3, 4, 5], [0, 3, 5], [0, 5, 2], [4, 1, 2], [4, 2, 5]])

    def flor(c, n, u, v, e, col):
        for i in range(5):
            a = i * 1.2566
            D = u * np.cos(a) + v * np.sin(a)
            La = np.cross(n, D)
            m.agrega([c, c + D * e * 0.62 + La * e * 0.34, c + D * e, c + D * e * 0.62 - La * e * 0.34], [(Q[0], Q[1]), (Q[2], Q[1]), (Q[2], Q[3]), (Q[0], Q[3])], col, [[0, 1, 2], [0, 2, 3]])
        m.agrega(c + n * 0.0008 + e * 0.26 * np.array([u, v, -u, -v]), [(Q[0], Q[1])] * 4, (1, 0.82, 0.16), [[0, 1, 2], [0, 2, 3]])

    for x in (-1, 1):  # puertas abiertas
        a = x * 0.62
        o = vec(x * W, 0, F * 0.55)
        U = vec(np.cos(a), 0, abs(np.sin(a)) * 1.0) * vec(x, 1, 1)
        U = unit(vec(x * np.cos(0.62), 0, np.sin(0.62)))
        N_ = unit(np.cross(U, vec(0, 1, 0))) * (1 if x < 0 else -1)
        P = np.array([o, o + U * W, o + U * W + vec(0, H, 0), o + vec(0, H, 0)])
        for s_ in (1, -1):
            m.agrega(P + N_ * 0.004 * s_, [(B[0], B[1]), (B[2], B[1]), (B[2], B[3]), (B[0], B[3])], bl, [[0, 1, 2], [0, 2, 3]] if (s_ > 0) == (x < 0) else [[0, 2, 1], [0, 3, 2]])
        if d < 2:
            for i in range(6):
                c = o + U * W * (0.30 + 0.40 * (i % 2)) + vec(0, H * (0.12 + 0.15 * i), 0) - N_ * 0.0052 * (1 if x < 0 else 1)
                for g in (1, -1):
                    flor(o + U * W * (0.30 + 0.40 * (i % 2)) + vec(0, H * (0.12 + 0.15 * i), 0) + N_ * 0.0054 * g, N_ * g, U, vec(0, 1, 0), 0.021, [(0.74, 0.02, 0.05), (0.90, 0.16, 0.34), (0.05, 0.16, 0.52)][i % 3])
    ropa = [(0.70, 0.03, 0.05), (0.03, 0.15, 0.42), (0.90, 0.40, 0.02), (0.05, 0.26, 0.10), (0.45, 0.06, 0.34)]
    for piso, y in enumerate((0.012, H * 0.5 + 0.012)):
        for i in range(4):
            x, z = -0.10 + 0.066 * i + r.normal(0, 0.004), -0.02 + 0.03 * (i % 2)
            c = ropa[(i + piso * 2) % 5]
            torno(m, [[(0.020, 0), (0.017, 0.030), (0.010, 0.056)]], nv(d, 14, 8, 5), B, c, (x, y, z))
            torno(m, [[(0.0, 0.052), (0.009, 0.057), (0.012, 0.066), (0.009, 0.075), (0, 0.079)]], nv(d, 12, 7, 5), B, (0.46, 0.20, 0.10), (x, y, z))
            torno(m, [[(0.021, 0.074), (0.011, 0.077), (0.009, 0.088), (0, 0.090)]], nv(d, 14, 8, 5), B, (0.96, 0.86, 0.58), (x, y, z))
        for i in range(5):
            torno(m, [[(0, 0), (0.011, 0.002), (0.013, 0.012), (0, 0.017)]], nv(d, 10, 6, 4), B, [(0.92, 0.72, 0.34), (0.56, 0.30, 0.52)][i % 2], (-0.115 + 0.056 * i, y, 0.036))
    return m, (0.15, 0)


MATAS = dict(camote=camote, olluco=olluco, yuca=yuca, pina=pina)
VIVO = dict(camote=0.95, olluco=0.90, yuca=0.95, pina=0.95)
SUELTAS = dict(camote_cosecha=(camote_cosecha, 3), olluco_cosecha=(olluco_cosecha, 3), yuca_cosecha=(yuca_cosecha, 2), pina_cosecha=(pina_cosecha, 2))
CANASTAS = dict(canasta_camote=canasta_camote, canasta_olluco=canasta_olluco, canasta_yuca=canasta_yuca, canasta_pina=canasta_pina)
PIEZAS = dict(lampa=lampa, costal=costal, espantapajaros=espantapajaros, mate_burilado=mate_burilado, vasija_awajun=vasija_awajun, retablo=retablo)
CAMPO = dict(hierba=(hierba, 3), amancae=(amancae, 2), arbol=(arbol, 3), piedra=(piedra, 3), cerco=(cerco, 1), adobitos=(adobitos, 2), cobertizo=(cobertizo, 3))

if __name__ == "__main__":
    for n, f in {**MATAS, **CANASTAS, **PIEZAS, **{k: v for k, (v, _) in {**SUELTAS, **CAMPO}.items()}}.items():
        o = []
        for d in (0, 1, 2):
            x = f(d, 1)
            x = x[0] if isinstance(x, tuple) else x
            D = x.datos()
            o.append((len(D[0]), len(D[4])))
        print(f"{n:16s}", o)
