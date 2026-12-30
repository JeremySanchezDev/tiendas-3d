"""Frutales, medicinales y decorativas del Perú, en maceta. Usan las hojas y pétalos del mismo atlas, teñidos.
Cada función recibe (d, s): detalle 1 (en la mesa y en la ficha) o 2 (de lejos) y semilla.
python peru.py salida      hornea la sombra de cada planta y escribe un GLB por planta y detalle"""

import os, sys

sys.path[:0] = [os.path.dirname(os.path.abspath(__file__)), os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "comun")]
import numpy as np
from malla import *
from plantas import AUREO, L, R_, _arbusto, maceta, tallo, tono
from cultivos import bulto, nv
from ruido import azar

ARRIBA = vec(0, 1, 0)
_hoja = hoja


def hoja(m, base, az, el, largo, ancho, rect, tinte=(1, 1, 1), perfil="ovada", curva=0.6, pliegue=0.25, onda=0.0, ondas=3.0, nl=6, na=2, **k):
    """La de siempre; las muy pequeñas son un rombo doblado por el nervio: dos triángulos."""
    if nl > 1:
        return _hoja(m, base, az, el, largo, ancho, rect, tinte, perfil, curva, pliegue, onda, ondas, nl, na, **k)
    w = ancho * 0.5
    X, Y, Z = np.array([0, 0.46, 1, 0.46]) * largo, np.array([0, -w, 0, w]), np.array([0, w, 0, w]) * np.sin(pliegue)
    u0, v0, u1, v1 = rect
    uv = np.array([[0.5, 0.03], [0.06, 0.46], [0.5, 0.97], [0.94, 0.46]]) * [u1 - u0, v1 - v0] + [u0, v0]
    m.agrega(curvar(X, Y, Z, base, az, el, largo, curva), uv, tinte, [[0, 1, 2], [0, 2, 3]])


def giros(D):
    """Rumbo y elevación de una dirección."""
    D = unit(np.asarray(D, float))
    return np.arctan2(D[2], D[0]), np.arcsin(np.clip(D[1], -1, 1))


def marco(T):
    T = unit(np.asarray(T, float))
    A = unit(np.cross(T, vec(0.21, 0.13, 0.97) if abs(T[1]) > 0.6 else ARRIBA))
    return T, A, np.cross(T, A)


def rumbo(a, alza=0.0):
    return vec(np.cos(a) * np.cos(alza), np.sin(alza), np.sin(a) * np.cos(alza))


def lamina(m, d, p, a, el, la, an, celda, tt, perfil="ovada", curva=0.6, pliegue=0.22, nl=3, na=1, crece=1.25, **k):
    """Una hoja: de lejos es más simple y algo más grande, para que la copa no se vacíe."""
    q = crece if d == 2 else 1
    hoja(m, p, a, el, la * q, an * q, R_[celda], tt, perfil, curva, pliegue, k.pop("onda", 0.0), 2, 2 if d == 2 else nl, 0 if d == 2 else na, **k)


def flor(m, d, c, eje, n, largo, ancho, celda, col, abre=1.1, perfil="ovada", curva=0.3, centro=None, gira=0.0, r0=0.0, nl=3):
    """Pétalos alrededor de un eje. `abre`: 0 cerrada, 1.57 plana."""
    T, A, B = marco(eje)
    for i in range(n):
        a = gira + i * 2 * np.pi / n
        E = np.cos(a) * A + np.sin(a) * B
        az, el = giros(np.cos(abre) * T + np.sin(abre) * E)
        hoja(m, c + E * r0, az, el, largo, ancho, R_[celda], col, perfil, curva, 0.15, 0, 1, 1 if d == 2 else nl, 0 if d == 2 else 1)
    if centro is not None and d < 2:
        ra, cc = centro
        bulto(m, c + T * ra * 0.4, T, ra * 1.4, ra, R_["ceramica"], cc, 6, 3, azar(3), 0.05)


def fruta(m, d, c, eje, largo, radio, celda, col, r, forma=None, tosco=0.05, fino=(9, 6), **k):
    bulto(m, c, eje, largo, radio, R_[celda], col, 5 if d == 2 else fino[0], 3 if d == 2 else fino[1], r, tosco, forma, **k)


def pluma(m, d, b, az, el, la, curva, pares, hl, ha, celda, tt, perfil="lanceolada", raq=0.0009, caida=0.0, sola=True, nl=2):
    """Hoja compuesta: foliolos a los dos lados de un eje. De lejos queda en la mitad."""
    n = 5 if d == 1 else 3
    P, e = arco(b, az, el, la, curva, n)
    if d < 2:
        tubo(m, P, np.linspace(raq * 1.4, raq * 0.6, n), 3, R_["tallo"], tt * np.array((0.86, 0.96, 0.62)))
    k = pares if d < 2 else max(2, pares // 2)
    for j in range(k):
        v = 0.22 + 0.76 * (j + 0.5) / k
        p = curvar(np.array([v * la]), np.zeros(1), np.zeros(1), b, az, el, la, curva)[0]
        w = np.sin(np.pi * (0.16 + 0.74 * v)) ** 0.6
        for lado in (-1, 1):
            hoja(m, p, az + lado * 1.05, el - curva * v - caida, hl * w * (1.5 if d == 2 else 1), ha * w * (1.7 if d == 2 else 1), R_[celda], tt, perfil, 0.35, 0.18, 0, 1, 1 if d == 2 else nl, 0)
    if sola:
        hoja(m, P[-1], az, e, hl, ha * (1.5 if d == 2 else 1), R_[celda], tt, perfil, 0.3, 0.18, 0, 1, 1 if d == 2 else nl, 0)
    return P[-1]


def canas(m, d, ys, alto, r=0.052, n=3, inclina=0.35):
    """Tutor de cañas atadas arriba, para las que trepan."""
    top = vec(0, ys + alto, 0)
    for i in range(n):
        a = i * 2 * np.pi / n + 0.5
        b = vec(np.cos(a) * r, ys - 0.01, np.sin(a) * r)
        t = top + (top - b) * 0.08 + vec(np.cos(a + 2) * 0.006, 0, np.sin(a + 2) * 0.006)
        tubo(m, [b, (b + t) / 2, t], 0.0042, 5 if d == 1 else 3, R_["cana"], (1, 0.94, 0.80), tapa=True)
    if d == 1:
        tubo(m, [top + vec(0, k, 0) for k in (-0.012, 0.0, 0.012)], [0.0085, 0.0105, 0.0085], 7, R_["fibra"], (0.80, 0.66, 0.44))


def guia(ys, alto, vueltas, r0, r1, n, fase=0.0):
    """Por dónde sube una enredadera alrededor de su tutor."""
    t = np.linspace(0, 1, n)
    a = fase + t * vueltas * 2 * np.pi
    q = L(r0, r1, t) * np.minimum(1, 0.25 + t * 6)
    return np.stack([q * np.cos(a), ys + alto * t, q * np.sin(a)], 1), a


def tronco(m, d, ys, alto, r0, r1, r, tinte=(1, 1, 1), dobla=0.02):
    t = np.linspace(0, 1, 6 if d == 1 else 3)
    f = r.uniform(0, 6)
    P = np.stack([dobla * np.sin(t * 2.4 + f) * t, ys - 0.006 + alto * t, dobla * np.cos(t * 2.1 + f) * t], 1)
    tubo(m, P, L(r0, r1, t) * (1 + 0.5 * np.exp(-t * 14)), 7 if d == 1 else 4, R_["corteza"], tinte)
    return P


def en(P, f):
    k = np.linspace(0, 1, len(P))
    return np.array([np.interp(f, k, P[:, i]) for i in range(3)])


# ---------------------------------------------------------------- Costa
def lucumo(d, s):
    """Lúcumo joven: hojas apretadas en la punta de cada rama y lúcumas de cáscara verde que amarillea."""
    m = Malla()
    r = azar(s + 900)
    ys = maceta(m, d, "barro", 0.104, 0.078, 0.165)
    P = tronco(m, d, ys, 0.34, 0.0095, 0.0065, r, (0.92, 0.86, 0.78))
    for i in range(9):
        f = i / 8
        az, el = i * AUREO + r.normal(0, 0.12), L(0.42, 1.30, f)
        la = L(0.17, 0.22, f) * r.uniform(0.9, 1.1)
        b = en(P, L(0.52, 1, f))
        Q, e = arco(b, az, el, la, -0.25, 4 if d == 1 else 2)
        tubo(m, Q, np.linspace(0.0046, 0.0026, len(Q)), 5 if d == 1 else 3, R_["corteza"], (0.94, 0.88, 0.78))
        N = 13 if d == 1 else 8
        for j in range(N):
            v = L(0.42, 1.0, (j / (N - 1)) ** 0.6)
            tt = tono(r, 0.20, 0.04) * np.array((0.74, 0.90, 0.72) if v < 0.96 else (0.98, 1, 0.66))
            lamina(m, d, en(Q, v), az + j * AUREO, L(-0.05, 0.95, v**3) + r.normal(0, 0.14), r.uniform(0.078, 0.104), 0.034, "zamio" if j % 3 else "hoja_aji", tt * (1.55 if j % 3 else 1), "espatula", 0.7, 0.2)
        if i in (0, 2, 3, 5):
            p = en(Q, 0.62)
            c = p + vec(np.cos(az + 1) * 0.022, -0.044, np.sin(az + 1) * 0.022)
            if d == 1:
                tubo(m, [p, (p + c) / 2 + vec(0, 0.006, 0), c + vec(0, 0.024, 0)], 0.0016, 3, R_["tallo"], (0.6, 0.66, 0.36))
            madura = i != 3
            fruta(m, d, c, vec(0.05, -1, 0.08), 0.066, 0.031, "papa_piel" if False else "aji_piel", (0.72, 0.68, 0.16) if madura else (0.42, 0.56, 0.18), r, lambda x: np.interp(x, [0, 0.06, 0.25, 0.55, 0.8, 0.94, 1], [0.1, 0.55, 0.95, 1, 0.76, 0.36, 0.06]), 0.03, (11, 8))
    return m, (0.104, 0.165)


def molle(d, s):
    """Molle: ramas que cuelgan, hojas finas como plumas y racimos de granos rosados."""
    m = Malla()
    r = azar(s + 910)
    ys = maceta(m, d, "barro", 0.104, 0.078, 0.165)
    P = tronco(m, d, ys, 0.40, 0.0115, 0.0070, r, (0.86, 0.74, 0.62), 0.035)
    for i in range(13):
        f = i / 12
        az = i * AUREO + r.normal(0, 0.15)
        la = r.uniform(0.27, 0.36)
        b = en(P, L(0.60, 1, f))
        el, cu = L(0.55, 1.35, f), L(1.6, 2.35, f)
        Q, e = arco(b, az, el, la, cu, 6 if d == 1 else 3)
        tubo(m, Q, np.linspace(0.0034, 0.0010, len(Q)), 4 if d == 1 else 3, R_["corteza"], (0.80, 0.80, 0.60))
        n = 7 if d == 1 else 5
        for j in range(n):
            v = 0.28 + 0.72 * (j + 0.5) / n
            p = curvar(np.array([v * la]), np.zeros(1), np.zeros(1), b, az, el, la, cu)[0]
            tt = tono(r, 0.18, 0.05) * np.array((0.84, 1, 0.66))
            pluma(m, d, p, az + (0.8 if j % 2 else -0.8), el - cu * v - 0.10, 0.085, 0.7, 7, 0.030, 0.0078, "hoja_aji", tt, caida=0.25, raq=0.0006, nl=1)
        if i % 3 != 1:
            p = en(Q, 0.74)
            for q in range(15 if d == 1 else 6):
                c = p + vec(r.normal(0, 0.011), -0.012 - 0.0042 * q * (1 if d == 1 else 2.4), r.normal(0, 0.011))
                fruta(m, d, c, ARRIBA, 0.0092 if d == 1 else 0.015, 0.0046 if d == 1 else 0.0078, "aji_piel", np.array((0.94, 0.30, 0.34)) * r.uniform(0.78, 1.06), r, None, 0.0, (5, 3))
    return m, (0.104, 0.165)


def maracuya(d, s):
    """Maracuyá en su tutor: hojas de tres lóbulos, la flor con su corona morada y frutos amarillos."""
    m = Malla()
    r = azar(s + 920)
    ys = maceta(m, d, "barro", 0.104, 0.078, 0.165)
    canas(m, d, ys, 0.50)
    for g in range(2):
        P, A = guia(ys, 0.50, 1.7, 0.058, 0.022, 26 if d == 1 else 12, g * np.pi + 0.3)
        tubo(m, P, np.linspace(0.0032, 0.0016, len(P)), 4 if d == 1 else 3, R_["tallo"], (0.60, 0.76, 0.38))
        n = 17 if d == 1 else 12
        for j in range(n):
            f = 0.05 + 0.95 * j / (n - 1)
            p, a = en(P, f), np.interp(f, np.linspace(0, 1, len(A)), A) + r.normal(0, 0.5)
            fin = p + rumbo(a, 0.35) * r.uniform(0.028, 0.044)
            if d == 1:
                tubo(m, [p, fin], 0.0011, 3, R_["tallo"], (0.66, 0.82, 0.42))
            tt, es = tono(r, 0.20, 0.05) * np.array((0.86, 0.98, 0.74)), L(1.12, 0.66, f)
            el = r.uniform(-0.35, 0.25)
            for k, la in ((0, 0.092), (0.78, 0.070), (-0.78, 0.070)):
                lamina(m, d, fin, a + k, el, la * es, 0.040 * es, "hoja_hortensia", tt, "eliptica", 0.75, 0.24, crece=1.1)
        for f, abierta in ((0.45, True), (0.80, g == 0)):
            p, a = en(P, f), np.interp(f, np.linspace(0, 1, len(A)), A)
            T = rumbo(a, 0.30)
            c = p + T * 0.056
            if d == 1:
                tubo(m, [p, c], 0.0013, 3, R_["tallo"], (0.66, 0.82, 0.42))
            if abierta:
                flor(m, d, c, T, 10, 0.034, 0.013, "petalo_geranio", (0.97, 0.98, 0.94), 1.42, "eliptica", 0.25)
                if d == 1:
                    flor(m, d, c + T * 0.002, T, 26, 0.026, 0.0021, "ceramica", (0.44, 0.13, 0.52), 1.18, "cinta", -0.35, None, 0, 0, 2)
                    tubo(m, [c, c + T * 0.016], [0.0024, 0.0016], 5, R_["tallo"], (0.82, 0.92, 0.42))
                    flor(m, d, c + T * 0.014, T, 5, 0.010, 0.0040, "ceramica", (0.93, 0.82, 0.32), 1.6, "eliptica", 0.7, None, 0.2)
                else:
                    flor(m, d, c + T * 0.004, T, 6, 0.018, 0.012, "ceramica", (0.44, 0.13, 0.52), 1.35)
        for f, col in ((0.30, (0.98, 0.70, 0.08)), (0.62, (0.96, 0.76, 0.12) if g else (0.52, 0.66, 0.20))):
            p, a = en(P, f), np.interp(f, np.linspace(0, 1, len(A)), A) + 0.6
            c = p + rumbo(a) * 0.034 + vec(0, -0.046, 0)
            if d == 1:
                tubo(m, [p, p + rumbo(a) * 0.03, c + vec(0, 0.026, 0)], 0.0013, 3, R_["tallo"], (0.66, 0.78, 0.40))
            fruta(m, d, c, ARRIBA, 0.058, 0.0265, "aji_piel", col, r, None, 0.02, (11, 7))
    return m, (0.104, 0.165)


def paico(d, s):
    """Paico: tallos rojizos, hojas alargadas de borde dentado y espigas verdes."""
    m = Malla()
    r = azar(s + 930)
    ys = maceta(m, d, "plastico", 0.080, 0.062, 0.130, (0.62, 0.30, 0.16))
    for i in range(12):
        f = i / 11
        az, el, la = i * AUREO + r.normal(0, 0.1), L(0.85, 1.52, f), L(0.24, 0.36, f) * r.uniform(0.9, 1.06)
        b = vec(np.cos(az) * 0.030 * (1 - f), ys, np.sin(az) * 0.030 * (1 - f))
        Q, e = arco(b, az, el, la, 0.16, 4 if d == 1 else 2)
        tubo(m, Q, np.linspace(0.0027, 0.0012, len(Q)), 4 if d == 1 else 3, R_["tallo"], (0.80, 0.50, 0.40))
        n = 13 if d == 1 else 9
        for j in range(n):
            v = 0.12 + 0.70 * j / (n - 1)
            p = en(Q, v)
            lamina(m, d, p, az + j * AUREO, L(0.15, 0.7, v), L(0.082, 0.040, v), L(0.025, 0.013, v), "hoja_papa", tono(r, 0.2, 0.06) * np.array((1.0, 1, 0.78)), "lanceolada", 0.6, 0.2, nl=6, sierra=0.26 if d == 1 else 0)
        for k in range(5 if d == 1 else 2):
            v = 0.72 + 0.28 * k / 4
            p = en(Q, v)
            a, l2 = az + k * 2.2, 0.05 * (1.25 - v * 0.4)
            T = rumbo(a, 1.05)
            tubo(m, [p, p + T * l2 * 0.5, p + T * l2], [0.0026, 0.0040, 0.0016], 5 if d == 1 else 3, R_["quinua_grano"], (0.74, 0.90, 0.36))
    return m, (0.080, 0.130)


def heliotropo(d, s):
    """Heliotropo: hojas rugosas y oscuras, y ramilletes morados que se enroscan."""
    m = Malla()
    r = azar(s + 940)
    ys = maceta(m, d, "ceramica", 0.084, 0.064, 0.130, (0.86, 0.80, 0.66))

    def fh(p, a, w, v, tt):
        lamina(m, d, p, a, 0.25 + w[0] * 0.2, L(0.066, 0.046, v), L(0.027, 0.019, v), "hoja_papa", tt * np.array((0.66, 0.80, 0.70)), "eliptica", 0.7, 0.26)

    fin = _arbusto(m, d, r, ys, 14, 0.21, 0.55, 1.48, 0.55, 12, fh, 0.0036, tronco=0.03)
    for i, (p, az, e) in enumerate(fin):
        if i % 5 == 4:
            continue
        N = 34 if d == 1 else 9
        R0 = r.uniform(0.026, 0.034)
        for j in range(N):
            f = (j + 0.5) / N
            a, q = j * AUREO, R0 * np.sqrt(f)
            T = unit(vec(np.cos(a) * f * 1.1, 1, np.sin(a) * f * 1.1))
            c = p + vec(np.cos(a) * q, 0.016 * (1 - f * f) + 0.004, np.sin(a) * q)
            col = np.array((0.50, 0.24, 0.72)) * r.uniform(0.78, 1.18) + (0.10 if r.random() < 0.2 else 0)
            if d == 1:
                flor(m, 2, c, T, 4, 0.0088, 0.0090, "sepalo", np.clip(col, 0, 1), 1.25, "redonda", 0.2)
            else:
                flor(m, 2, c, T, 3, 0.0150, 0.0150, "sepalo", np.clip(col, 0, 1), 1.25)
    return m, (0.084, 0.130)


def mastuerzo(d, s):
    """Mastuerzo: hojas redondas como platitos y flores anaranjadas con espolón. Se descuelga de su maceta."""
    m = Malla()
    r = azar(s + 950)
    ys = maceta(m, d, "barro", 0.092, 0.068, 0.120)
    N = 46 if d == 1 else 30
    for i in range(N):
        f = (i + 0.5) / N
        az, el = i * AUREO + r.normal(0, 0.1), L(0.15, 1.45, f) + r.normal(0, 0.08)
        la = L(0.17, 0.13, f) * r.uniform(0.8, 1.15)
        b = vec(np.cos(az) * 0.05 * (1 - f), ys + 0.004, np.sin(az) * 0.05 * (1 - f))
        cu = L(1.25, 0.25, f)
        Q, e = arco(b, az, el, la, cu, 4 if d == 1 else 2)
        tubo(m, Q, 0.0012, 3, R_["tallo"], (0.70, 0.88, 0.46))
        ra = r.uniform(0.019, 0.028) * (1.12 if d == 2 else 1)
        T, A, B = marco(unit(vec(np.cos(az) * 0.55 * (1 - f), 1, np.sin(az) * 0.55 * (1 - f)) + r.normal(0, 0.12, 3)))
        lad = 12 if d == 1 else 7
        th = np.linspace(0, 2 * np.pi, lad + 1)[:-1]
        c = Q[-1]
        borde = c + T * 0.0035 + (np.cos(th)[:, None] * A + np.sin(th)[:, None] * B) * ra * (1 + 0.05 * np.cos(5 * th + i))[:, None]
        # los nervios salen del centro: cada tajada toma media hoja
        u0, v0, u1, v1 = R_["geranio"] if False else R_["hoja_hortensia"]
        tt = tono(r, 0.18, 0.05) * np.array((1.0, 1.0, 0.86))
        uv = np.stack([u0 + (u1 - u0) * (0.5 + 0.44 * np.cos(th)), v0 + (v1 - v0) * (0.5 + 0.30 * np.sin(th))], -1)
        m.agrega(np.concatenate([borde, [c]]), np.concatenate([uv, [[(u0 + u1) / 2, (v0 + v1) / 2]]]), tt, [[k, lad, (k + 1) % lad] for k in range(lad)])
        if i % 4 == 1 and (i > 6):
            a2 = az + 0.5
            P, _ = arco(b, a2, min(1.4, el + 0.2), la * 1.28, cu * 0.7, 4 if d == 1 else 2)
            tubo(m, P, 0.0011, 3, R_["tallo"], (0.78, 0.80, 0.44))
            T = unit(rumbo(a2, 0.35))
            col = [(1.0, 0.40, 0.03), (1.0, 0.62, 0.05), (0.92, 0.16, 0.05)][(i // 4) % 3]
            flor(m, d, P[-1], T, 5, 0.026, 0.024, "petalo", col, 0.95, "espatula", 0.55, (0.0035, (0.95, 0.75, 0.15)))
            if d == 1:
                tubo(m, [P[-1], P[-1] - T * 0.012 + vec(0, -0.003, 0), P[-1] - T * 0.022 + vec(0, -0.010, 0)], [0.0032, 0.0018, 0.0006], 4, R_["ceramica"], col)
    return m, (0.092, 0.120)


def nolana(d, s):
    """Nolana de las lomas: rastrera, de hojas gorditas y campanas celestes con el fondo claro."""
    m = Malla()
    r = azar(s + 960)
    ys = maceta(m, d, "ceramica", 0.092, 0.072, 0.100, (0.92, 0.90, 0.84))
    for i in range(15):
        f = i / 14
        az, la = i * AUREO + r.normal(0, 0.15), L(0.19, 0.09, f) * r.uniform(0.9, 1.1)
        el, cu = L(0.45, 1.35, f), L(1.55, 0.5, f)
        b = vec(np.cos(az) * 0.03 * (1 - f), ys + 0.003, np.sin(az) * 0.03 * (1 - f))
        Q, e = arco(b, az, el, la, cu, 5 if d == 1 else 3)
        tubo(m, Q, np.linspace(0.0023, 0.0012, len(Q)), 4 if d == 1 else 3, R_["tallo"], (0.64, 0.72, 0.44))
        n = 13 if d == 1 else 8
        for j in range(n):
            v = 0.10 + 0.90 * j / (n - 1)
            lamina(m, d, en(Q, v), az + j * AUREO, r.uniform(0.1, 0.8), r.uniform(0.026, 0.036), 0.0135, "hoja_quinua", tono(r, 0.16, 0.03) * np.array((0.92, 1, 0.80)), "espatula", 0.4, 0.3, nl=2, crece=1.4)
        for v in ((0.62, 0.98) if i % 2 else (0.84,)):
            p = en(Q, v)
            T = unit(rumbo(az + r.normal(0, 0.6), r.uniform(0.75, 1.3)))
            c = p + T * 0.012
            flor(m, d, c, T, 5, 0.026, 0.024, "sepalo", np.array((0.42, 0.52, 0.95)) * r.uniform(0.92, 1.05), 0.82, "espatula", 0.75, None, r.uniform(0, 1))
            flor(m, 2, c + T * 0.002, T, 5, 0.013, 0.011, "ceramica", (0.97, 0.96, 0.80), 0.80, "eliptica", 0.4)
    return m, (0.092, 0.100)


# ---------------------------------------------------------------- Sierra
def aguaymanto(d, s):
    """Aguaymanto: hojas de corazón y farolitos de papel; dentro de cada uno, un fruto dorado."""
    m = Malla()
    r = azar(s + 970)
    ys = maceta(m, d, "barro", 0.100, 0.074, 0.155)
    faroles = []

    def fh(p, a, w, v, tt):
        lamina(m, d, p, a, 0.10 + w[0] * 0.25, L(0.076, 0.052, v), L(0.052, 0.036, v), "hoja_papa", tt * np.array((1.0, 1.04, 0.92)), "ovada", 0.85, 0.24, onda=0.01)
        if w[3] > 0.15 and v > 0.25:
            faroles.append((p, a + 1.9, w[2]))

    for p, az, e in _arbusto(m, d, r, ys, 11, 0.29, 0.55, 1.48, 0.75, 10, fh, 0.0042, (0.78, 0.92, 0.60), 0.05):
        for q in range(3):
            lamina(m, d, p, az + q * 2.1, 0.7, 0.045, 0.030, "hoja_papa", tono(r, 0.15) * np.array((1.1, 1.1, 0.86)), "ovada", 0.5, 0.24)
    u0, v0, u1, v1 = R_["farol"]
    for i, (p, a, w) in enumerate(faroles[: 30 if d == 1 else 24]):
        c = p + rumbo(a) * 0.012 + vec(0, -0.014, 0)
        if d == 1:
            tubo(m, [p, p + rumbo(a) * 0.010, c], 0.0008, 3, R_["tallo"], (0.72, 0.84, 0.44))
        lad = 10 if d == 1 else 5
        t = np.array([0, 0.10, 0.34, 0.62, 0.84, 1.0]) if d == 1 else np.array([0, 0.34, 1.0])
        f = np.interp(t, [0, 0.10, 0.34, 0.62, 0.84, 1], [0.12, 0.66, 1, 0.80, 0.36, 0.04])
        th = np.linspace(0, 2 * np.pi, lad + 1)
        ra, al = 0.0150, 0.036
        k = 1 + 0.10 * np.cos(5 * th[None]) * np.sin(np.pi * t)[:, None]
        G = c + np.stack(np.broadcast_arrays(ra * f[:, None] * k * np.cos(th)[None], -(t * al)[:, None], ra * f[:, None] * k * np.sin(th)[None]), -1)
        col = (0.84, 0.96, 0.46) if i % 3 == 0 else (1.0, 0.93, 0.74)
        m.rejilla(G, np.stack(np.broadcast_arrays(u0 + (u1 - u0) * (th / 6.2832)[None], v0 + (v1 - v0) * t[:, None]), -1), col, cerrada=True)
        if i % 6 == 2:
            fruta(m, d, c + vec(0.004, -0.040, 0.003), ARRIBA, 0.021, 0.0105, "aji_piel", (1.0, 0.56, 0.04), r, None, 0.02, (8, 5))
    return m, (0.100, 0.155)


def sauco(d, s):
    """Saúco: hojas compuestas, sombrillas de flor crema y racimos de bayas casi negras."""
    m = Malla()
    r = azar(s + 980)
    ys = maceta(m, d, "barro", 0.104, 0.078, 0.165)
    P = tronco(m, d, ys, 0.30, 0.0115, 0.0080, r, (1, 0.92, 0.80))
    for i in range(10):
        f = i / 9
        az, el, la = i * AUREO + r.normal(0, 0.12), L(0.50, 1.40, f), L(0.17, 0.24, f)
        Q, e = arco(en(P, L(0.45, 1, f)), az, el, la, 0.25, 4 if d == 1 else 2)
        tubo(m, Q, np.linspace(0.0048, 0.0022, len(Q)), 5 if d == 1 else 3, R_["corteza"], (0.90, 0.92, 0.66))
        for j in range(4):
            v = (0.42, 0.62, 0.82, 1.0)[j]
            tt = tono(r, 0.18, 0.05) * np.array((0.86, 1, 0.74))
            pluma(m, d, en(Q, v), az + (1.1 if j % 2 else -1.1) * (j < 3) + r.normal(0, 0.15), L(0.10, 0.55, v), 0.125, 0.85, 3, 0.062, 0.022, "hoja_hortensia", tt, "lanceolada", 0.0011, nl=3)
        if i % 4 == 3:
            continue
        p, flores = Q[-1], i % 4 == 1
        N = (26 if flores else 24) if d == 1 else 9
        T, A, B = marco(vec(np.cos(az) * 0.3, 1, np.sin(az) * 0.3) if flores else vec(np.cos(az) * 0.8, -0.55, np.sin(az) * 0.8))
        for j in range(N):
            g = (j + 0.5) / N
            a, q = j * AUREO, 0.038 * np.sqrt(g)
            c = p + T * (0.034 - 0.008 * g) + (np.cos(a) * A + np.sin(a) * B) * q
            if d == 1 and j % 3 == 0:
                tubo(m, [p, c], 0.0007, 3, R_["tallo"], (0.66, 0.60, 0.40) if flores else (0.62, 0.22, 0.30))
            if flores:
                flor(m, 2, c, T, 4 if d == 1 else 3, 0.0098 if d == 1 else 0.017, 0.0104 if d == 1 else 0.017, "sepalo", (1.0, 0.98, 0.84), 1.3, "redonda", 0.1)
            else:
                fruta(m, d, c, ARRIBA, 0.0112 if d == 1 else 0.018, 0.0056 if d == 1 else 0.0095, "aji_piel", np.array((0.13, 0.06, 0.17)) * r.uniform(0.8, 1.4), r, None, 0.0, (6, 4))
    return m, (0.104, 0.165)


def muna(d, s):
    """Muña: matita leñosa, muy ramificada, de hojas diminutas y flores blancas en cada nudo."""
    m = Malla()
    r = azar(s + 990)
    ys = maceta(m, d, "plastico", 0.080, 0.062, 0.130, (0.13, 0.14, 0.13))
    for i in range(25):
        f = i / 24
        az, el, la = i * AUREO + r.normal(0, 0.15), L(0.70, 1.52, f), r.uniform(0.19, 0.29)
        b = vec(np.cos(az) * 0.034 * (1 - f), ys, np.sin(az) * 0.034 * (1 - f))
        Q, e = arco(b, az, el, la, r.uniform(0.1, 0.5), 4 if d == 1 else 2)
        tubo(m, Q, np.linspace(0.0021, 0.0009, len(Q)), 3, R_["corteza"], (0.96, 0.80, 0.62))
        n = 14 if d == 1 else 7
        for j in range(n):
            v = 0.16 + 0.84 * j / (n - 1)
            p = en(Q, v)
            for lado in (0, np.pi):
                lamina(m, d, p, j * np.pi / 2 + lado + i, 0.45 + r.normal(0, 0.15), r.uniform(0.020, 0.028), 0.0140, "hierbabuena", tono(r, 0.22, 0.05) * np.array((0.92, 1, 0.86)), "ovada", 0.4, 0.25, nl=1, na=0, crece=2.0)
            if v > 0.45 and d == 1 and j % 2:
                for k in range(2):
                    flor(m, 2, p + vec(0, 0.003, 0), rumbo(i + j + k * 3.1, 0.7), 3, 0.0068, 0.0052, "sepalo", (1, 0.99, 0.97), 0.9)
        if d == 2 and i % 2:
            flor(m, 2, Q[-1], ARRIBA, 3, 0.012, 0.010, "sepalo", (1, 0.99, 0.97), 1.0)
    return m, (0.080, 0.130)


def huacatay(d, s):
    """Huacatay: tallos rectos, hojas recortadas en tiras finas y manojitos de flor amarilla."""
    m = Malla()
    r = azar(s + 1000)
    ys = maceta(m, d, "plastico", 0.080, 0.062, 0.130, (0.62, 0.30, 0.16))
    for i in range(9):
        f = i / 8
        az, el, la = i * AUREO + r.normal(0, 0.1), L(1.05, 1.54, f), L(0.33, 0.44, f)
        b = vec(np.cos(az) * 0.034 * (1 - f), ys, np.sin(az) * 0.034 * (1 - f))
        Q, e = arco(b, az, el, la, 0.10, 4 if d == 1 else 2)
        tubo(m, Q, np.linspace(0.0032, 0.0016, len(Q)), 4 if d == 1 else 3, R_["tallo"], (0.72, 0.84, 0.44))
        n = 7
        for j in range(n):
            v = 0.12 + 0.80 * j / (n - 1)
            tt = tono(r, 0.18, 0.06) * np.array((0.96, 1.06, 0.74))
            for lado in (0, np.pi):
                if d == 2 and lado and j % 2:
                    continue
                pluma(m, d, en(Q, v), j * np.pi / 2 + lado + i, L(0.35, 0.75, v), L(0.092, 0.055, v), 0.55, 7, 0.032, 0.0086, "hoja_aji", tt, raq=0.0007, nl=1)
        for k in range(12 if d == 1 else 4):
            a = k * AUREO
            q = 0.020 * np.sqrt((k + 0.5) / 12)
            c = Q[-1] + vec(np.cos(a) * q, 0.020 - 0.010 * (k / 12), np.sin(a) * q)
            tubo(m, [Q[-1], c], [0.0008, 0.0018], 3, R_["tallo"], (0.76, 0.90, 0.42))
            flor(m, 2, c, ARRIBA, 3, 0.0062 if d == 1 else 0.012, 0.0056 if d == 1 else 0.011, "petalo_geranio", (1, 0.84, 0.16), 1.0)
    return m, (0.080, 0.130)


def zapatito(d, s):
    """Zapatito (Calceolaria): hojas arrugadas al pie y flores infladas como una bolsita amarilla."""
    m = Malla()
    r = azar(s + 1010)
    ys = maceta(m, d, "ceramica", 0.086, 0.066, 0.120, (0.36, 0.50, 0.62))
    N = 26 if d == 1 else 18
    for i in range(N):
        f = i / (N - 1)
        lamina(m, d, vec(0, ys + 0.004 + 0.045 * f, 0), i * AUREO, L(0.42, 1.10, f), L(0.112, 0.064, f), L(0.066, 0.040, f), "hierbabuena", tono(r, 0.18, 0.05) * np.array((1.05, 1.08, 0.86)), "ovada", 0.9, 0.22, nl=4, onda=0.02)
    for i in range(12):
        f = i / 11
        az, el, la = i * AUREO + 0.4, L(0.85, 1.52, f), L(0.17, 0.24, f)
        Q, e = arco(vec(0, ys + 0.02, 0), az, el, la, 0.30, 4 if d == 1 else 2)
        tubo(m, Q, 0.0016, 3, R_["tallo"], (0.74, 0.86, 0.46))
        for k in range(4 if d == 1 else 3):
            a = az + (k - 1.5) * 1.1
            c = Q[-1] + rumbo(a, 0.25) * 0.022 + vec(0, 0.006 - 0.005 * k, 0)
            tubo(m, [Q[-1] - vec(0, 0.012, 0), c], 0.0008, 3, R_["tallo"], (0.74, 0.86, 0.46))
            T = unit(rumbo(a, -0.5))
            col = np.array((1.0, 0.76, 0.03)) * r.uniform(0.92, 1.0)
            # la bolsita: chata por arriba, inflada por abajo y con la boca hundida, de motitas rojas
            nu, na = (10, 6) if d == 1 else (6, 3)
            t, th = np.linspace(0, 1, na + 1), np.linspace(0, 2 * np.pi, nu + 1)
            fo = np.interp(t, [0, 0.12, 0.40, 0.72, 0.92, 1], [0.10, 0.50, 0.86, 1.0, 0.62, 0.04])[:, None]
            _, A, B = marco(T)
            A, B = (B, A) if abs(A[1]) > abs(B[1]) else (A, B)
            B = B * (1 if B[1] > 0 else -1)
            A = A * (1 if np.dot(np.cross(A, B), T) > 0 else -1)
            y = np.sin(th)[None] * np.where(np.sin(th)[None] > 0, 0.50, 0.92)
            G = c + (t * 0.0225)[:, None, None] * T + (fo * np.cos(th)[None] * 0.0098)[..., None] * A + (fo * y * 0.0098)[..., None] * B
            boca = np.exp(-(((t[:, None] - 0.30) / 0.17) ** 2) - ((th[None] - np.pi / 2) / 0.75) ** 2)
            C = col + (np.array((0.66, 0.12, 0.02)) - col) * boca[..., None] * 0.85
            u0, v0, u1, v1 = R_["ceramica"]
            m.rejilla(G, np.stack(np.broadcast_arrays(u0 + (u1 - u0) * (th / 6.2832)[None], v0 + (v1 - v0) * t[:, None]), -1), C.reshape(-1, 3), cerrada=True)
            for q in (-0.5, 0.5):
                hoja(m, c, a + q, 0.95, 0.0085, 0.0085, R_["ceramica"], col, "redonda", 0.5, 0.2, 0, 1, 1, 0)
    return m, (0.086, 0.120)


def tarwi(d, s):
    """Tarwi: hojas en forma de mano y espigas de flor azul con su mancha clara."""
    m = Malla()
    r = azar(s + 1020)
    ys = maceta(m, d, "barro", 0.096, 0.072, 0.145)
    for i in range(7):
        f = i / 6
        az, el, la = i * AUREO + r.normal(0, 0.1), L(1.00, 1.55, f), L(0.26, 0.36, f)
        b = vec(np.cos(az) * 0.030 * (1 - f), ys, np.sin(az) * 0.030 * (1 - f))
        Q, e = arco(b, az, el, la, 0.12, 4 if d == 1 else 2)
        tubo(m, Q, np.linspace(0.0042, 0.0024, len(Q)), 5 if d == 1 else 3, R_["tallo"], (0.66, 0.78, 0.50))
        n = 7 if d == 1 else 5
        for j in range(n):
            v = 0.16 + 0.58 * j / (n - 1)
            a = az + j * AUREO
            p = en(Q, v)
            c = p + rumbo(a, 0.45) * L(0.056, 0.036, v)
            tubo(m, [p, c], 0.0010, 3, R_["tallo"], (0.72, 0.86, 0.52))
            tt = tono(r, 0.16, 0.04) * np.array((0.86, 1, 0.86))
            T = unit(rumbo(a, 1.0))
            flor(m, d, c, T, 8 if d == 1 else 6, 0.044 * L(1, 0.75, v), 0.0125 * (1.4 if d == 2 else 1), "hoja_quinua", tt, 1.15, "espatula", 0.35, None, r.uniform(0, 1), nl=2)
        # la espiga: verticilos que se achican hacia la punta
        E = unit(Q[-1] - en(Q, 0.7))
        al = L(0.115, 0.150, f)
        tubo(m, [Q[-1], Q[-1] + E * al], [0.0024, 0.0008], 4 if d == 1 else 3, R_["tallo"], (0.62, 0.72, 0.56))
        V = 10 if d == 1 else 6
        for j in range(V):
            v = j / (V - 1)
            c0 = Q[-1] + E * al * (0.06 + 0.92 * v)
            k_ = 6 if d == 1 else 4
            for k in range(k_ if v < 0.9 else 3):
                a = k * 2 * np.pi / k_ + j * 0.5
                es = L(1.0, 0.34, v**1.3)
                T = rumbo(a, L(0.10, 1.0, v))
                c = c0 + T * 0.0075 * es
                col = (0.30, 0.32, 0.86) if v < 0.72 else (0.52, 0.62, 0.86)
                if d == 1:
                    lamina(m, 1, c, a, L(-0.05, 0.9, v), 0.0200 * es, 0.0150 * es, "sepalo", np.array(col) * r.uniform(0.9, 1.1), "eliptica", -0.4, 0.9, 2, 1)
                    lamina(m, 1, c, a, L(0.95, 1.25, v), 0.0180 * es, 0.0195 * es, "sepalo", (0.72, 0.70, 0.98) if (j + k) % 3 else (0.98, 0.94, 0.78), "redonda", -0.3, 0.3, 1, 1)
                else:
                    lamina(m, 2, c, a, L(0.3, 1.0, v), 0.022 * es, 0.022 * es, "sepalo", col, "redonda", 0.2, 0.3)
    return m, (0.096, 0.145)


# ---------------------------------------------------------------- Selva
def cacao(d, s):
    """Cacao: hojas grandes que cuelgan, las nuevas rojizas, y mazorcas pegadas al tronco."""
    m = Malla()
    r = azar(s + 1030)
    ys = maceta(m, d, "barro", 0.108, 0.080, 0.170)
    P = tronco(m, d, ys, 0.40, 0.0130, 0.0090, r, (0.86, 0.72, 0.60), 0.012)
    for i in range(8):
        f = i / 7
        az, el, la = i * AUREO + r.normal(0, 0.12), L(0.45, 1.30, f), L(0.18, 0.21, f)
        Q, e = arco(en(P, L(0.72, 1, f)), az, el, la, 0.20, 4 if d == 1 else 2)
        tubo(m, Q, np.linspace(0.0056, 0.0030, len(Q)), 5 if d == 1 else 3, R_["corteza"], (0.88, 0.80, 0.62))
        n = 7 if d == 1 else 6
        for j in range(n):
            v = L(0.35, 1.0, j / (n - 1))
            nueva = j == n - 1 and i % 2 == 0
            tt = tono(r, 0.16, 0.04) * np.array((1.9, 0.82, 0.66) if nueva else (0.80, 0.96, 0.74))
            la2 = r.uniform(0.150, 0.190) * (0.62 if nueva else 1)
            lamina(m, d, en(Q, v), az + (1 if j % 2 else -1) * L(1.25, 0.2, v), 0.12 + r.normal(0, 0.12), la2, la2 * 0.34, "hoja_hortensia", np.clip(tt, 0, 1), "eliptica", 1.30, 0.22, nl=5, onda=0.012, crece=1.08)
    COL = [(0.96, 0.52, 0.06), (0.72, 0.16, 0.09), (0.93, 0.66, 0.10), (0.56, 0.62, 0.16)]
    for k, (f, a) in enumerate(((0.34, 0.4), (0.54, 2.7), (0.70, 4.7), (0.80, 1.4))):
        p = en(P, f)
        c = p + rumbo(a) * 0.034 + vec(0, -0.038, 0)
        tubo(m, [p, p + rumbo(a) * 0.022, c + vec(0, 0.038, 0)], 0.0024, 4 if d == 1 else 3, R_["corteza"], (0.8, 0.7, 0.5))
        lad, t = (20 if d == 1 else 6), np.linspace(0, 1, 9 if d == 1 else 4)
        th = np.linspace(0, 2 * np.pi, lad + 1)
        fo = np.interp(t, [0, 0.05, 0.22, 0.5, 0.78, 0.94, 1], [0.08, 0.48, 0.92, 1, 0.70, 0.24, 0.03])
        co = 1 + 0.085 * np.cos(10 * th[None]) * np.sin(np.pi * t)[:, None] * (d == 1)
        u0, v0, u1, v1 = R_["aji_piel"]
        G = c + np.stack(np.broadcast_arrays(0.0265 * fo[:, None] * co * np.cos(th)[None], ((0.5 - t) * 0.096)[:, None], 0.0265 * fo[:, None] * co * np.sin(th)[None]), -1)
        m.rejilla(G, np.stack(np.broadcast_arrays(u0 + (u1 - u0) * (th / 6.2832)[None], v0 + (v1 - v0) * t[:, None]), -1), COL[(k + s) % 4], cerrada=True)
    return m, (0.108, 0.170)


def camu_camu(d, s):
    """Camu camu: arbusto fino de hojas en punta, con frutos redondos pegados a las ramas, del verde al granate."""
    m = Malla()
    r = azar(s + 1040)
    ys = maceta(m, d, "barro", 0.100, 0.074, 0.155)
    frutos = []

    def fh(p, a, w, v, tt):
        for q in (0, np.pi):
            lamina(m, d, p, a + q, 0.05 + w[0] * 0.2, r.uniform(0.056, 0.074), 0.0195, "hoja_aji", tt * np.array((0.86, 1, 0.72)), "lanceolada", 0.65, 0.22, nl=2, crece=1.3)
        if w[3] > 0.05 and v < 0.85:
            frutos.append((p, a + 1.3, w[2]))

    for p, az, e in _arbusto(m, d, r, ys, 13, 0.34, 0.72, 1.50, 0.45, 11, fh, 0.0038, (1.0, 0.82, 0.66), 0.05):
        for q in range(4):
            lamina(m, d, p, az + q * 1.57, 0.75, 0.056, 0.017, "hoja_aji", tono(r, 0.15) * np.array((1.0, 1, 0.70)), "lanceolada", 0.5, 0.22, nl=2)
    COL = [(0.62, 0.06, 0.12), (0.42, 0.04, 0.12), (0.86, 0.22, 0.12), (0.62, 0.70, 0.22)]
    for i, (p, a, w) in enumerate(frutos[: 40 if d == 1 else 26]):
        ra = 0.0112 + 0.0010 * np.clip(w, -1, 1)
        fruta(m, d, p + rumbo(a) * (ra + 0.002) + vec(0, -0.004, 0), ARRIBA, ra * 2, ra * (1.15 if d == 2 else 1), "aji_piel", COL[(i * 7 + s) % 4], r, None, 0.0, (8, 5))
    return m, (0.100, 0.155)


def una_gato(d, s):
    """Uña de gato: enredadera leñosa, con dos hojas y dos ganchos en cada nudo."""
    m = Malla()
    r = azar(s + 1050)
    ys = maceta(m, d, "barro", 0.104, 0.078, 0.165)
    canas(m, d, ys, 0.52)
    for g in range(3):
        P, A = guia(ys, 0.53, 1.25, 0.060, 0.026, 24 if d == 1 else 10, g * 2.094)
        tubo(m, P, np.linspace(0.0046, 0.0020, len(P)), 5 if d == 1 else 3, R_["corteza"], (0.98, 0.80, 0.56))
        n = 12 if d == 1 else 9
        for j in range(n):
            f = 0.04 + 0.96 * j / (n - 1)
            p, a = en(P, f), np.interp(f, np.linspace(0, 1, len(A)), A)
            tt = tono(r, 0.18, 0.05) * np.array((0.90, 1, 0.72))
            es = L(1.1, 0.72, f)
            for lado in (-1, 1):
                b = a + lado * 0.85 + r.normal(0, 0.12)
                q = p + rumbo(b, 0.3) * 0.010
                lamina(m, d, q, b, 0.28 + r.normal(0, 0.14), 0.092 * es, 0.046 * es, "hoja_hortensia" if j % 2 else "cuna", tt * (1 if j % 2 else 1.35), "eliptica", 0.80, 0.18, nl=4)
                if d == 1:
                    h = rumbo(b + lado * 0.5, 0.1)
                    tubo(m, [p, p + h * 0.012 + vec(0, 0.002, 0), p + h * 0.019 + vec(0, -0.005, 0), p + h * 0.015 + vec(0, -0.012, 0)], [0.0021, 0.0017, 0.0011, 0.0002], 4, R_["corteza"], (1.0, 0.72, 0.42))
        # sus flores, bolitas amarillas
        if g < 2:
            for f in (0.72, 0.92):
                p, a = en(P, f), np.interp(f, np.linspace(0, 1, len(A)), A)
                c = p + rumbo(a, 0.5) * 0.050
                tubo(m, [p, c], 0.0009, 3, R_["tallo"], (0.76, 0.86, 0.44))
                for k in range(26 if d == 1 else 6):
                    y = 1 - 2 * (k + 0.5) / (26 if d == 1 else 6)
                    T = vec(np.cos(k * AUREO) * np.sqrt(1 - y * y), y, np.sin(k * AUREO) * np.sqrt(1 - y * y))
                    az, el = giros(T)
                    hoja(m, c, az, el, 0.0125, 0.0036 if d == 1 else 0.010, R_["petalo_geranio"], (0.98, 0.84, 0.30), "espatula", 0.0, 0.1, 0, 1, 1, 0)
    return m, (0.104, 0.165)


def achiote(d, s):
    """Achiote: hojas de corazón y racimos de cápsulas rojas, peludas como erizos."""
    m = Malla()
    r = azar(s + 1060)
    ys = maceta(m, d, "barro", 0.100, 0.074, 0.155)

    def fh(p, a, w, v, tt):
        c = p + rumbo(a, 0.4) * 0.022
        if d == 1:
            tubo(m, [p, c], 0.0011, 3, R_["tallo"], (0.86, 0.62, 0.42))
        lamina(m, d, c, a, -0.10 + w[0] * 0.2, L(0.098, 0.066, v), L(0.066, 0.044, v), "hoja_hortensia", tt * np.array((0.94, 1, 0.76)), "ovada", 0.75, 0.22, onda=0.01)

    fin = _arbusto(m, d, r, ys, 10, 0.30, 0.62, 1.48, 0.45, 8, fh, 0.0046, (1, 0.84, 0.66), 0.06)
    for i, (p, az, e) in enumerate(fin):
        if i % 5 == 0:
            flor(m, d, p + vec(0, 0.012, 0), unit(rumbo(az, 0.9)), 5, 0.028, 0.021, "petalo", (1.0, 0.80, 0.90), 1.15, "ovada", 0.25, (0.0055, (0.86, 0.42, 0.62)))
            continue
        for k in range(5 if d == 1 else 4):
            a = az + (k - 2) * 1.25
            c = p + rumbo(a, 0.55 + 0.2 * (k % 2)) * L(0.020, 0.036, (k * 3 % 5) / 4)
            T = unit(c - p + vec(0, 0.010, 0))
            col = np.array((0.78, 0.07, 0.07)) * r.uniform(0.75, 1.1)
            if d == 1:
                tubo(m, [p, c], 0.0010, 3, R_["tallo"], (0.80, 0.34, 0.26))
            forma = lambda x: np.interp(x, [0, 0.1, 0.4, 0.75, 1], [0.3, 0.78, 1, 0.62, 0.05])
            bulto(m, c + T * 0.014, T, 0.032, 0.0115, R_["aji_piel"], col, 7 if d == 1 else 5, 5 if d == 1 else 3, r, 0.03, forma)
            _, A, B = marco(T)
            N = 34 if d == 1 else 8
            for q in range(N):
                f = (q + 0.5) / N
                E = np.cos(q * AUREO) * A + np.sin(q * AUREO) * B
                o = c + T * (0.030 * f - 0.001) + E * 0.0112 * forma(f)
                N_ = unit(E + T * 0.35)
                S_ = np.cross(N_, T) * (0.0009 if d == 1 else 0.0022)
                u = np.array([R_["aji_piel"][0], R_["aji_piel"][1]]) + 0.004
                m.agrega(np.array([o - S_, o + S_, o + N_ * (0.0085 if d == 1 else 0.011)]), np.tile(u, (3, 1)), np.clip(col * 1.25, 0, 1), [[0, 1, 2], [0, 2, 1]])
    return m, (0.100, 0.155)


def heliconia(d, s):
    """Heliconia: hojas de platanillo y la inflorescencia que cuelga, roja con punta amarilla."""
    m = Malla()
    r = azar(s + 1070)
    ys = maceta(m, d, "barro", 0.108, 0.080, 0.170)
    for i in range(9):
        f = i / 8
        az = i * AUREO + r.normal(0, 0.1)
        b = vec(np.cos(az) * 0.036, ys, np.sin(az) * 0.036)
        fin, e, _ = tallo(m, max(d, 1), b, az, L(1.18, 1.50, f), L(0.17, 0.32, f), 0.10, 0.0062, 0.0036, tinte=(0.72, 0.88, 0.48))
        lamina(m, d, fin, az, e, L(0.27, 0.34, f), 0.092, "cuna", tono(r, 0.16, 0.05) * np.array((1.25, 1.25, 0.95)), "eliptica", L(1.15, 0.85, f), 0.24, nl=7, na=1, onda=0.012, crece=1.05)
    for g in range(3):
        az = g * 2.094 + 0.7
        Q, e = arco(vec(np.cos(az) * 0.02, ys, np.sin(az) * 0.02), az, 1.42, 0.52 - 0.05 * g, 0.55, 8 if d == 1 else 4)
        tubo(m, Q, np.linspace(0.0050, 0.0034, len(Q)), 5 if d == 1 else 3, R_["tallo"], (0.66, 0.84, 0.40))
        p = Q[-1]
        X, _ = arco(p, az, e, 0.055, 1.9, 4)
        tubo(m, X, 0.0034, 5 if d == 1 else 3, R_["ceramica"], (0.86, 0.12, 0.06))
        o, n = X[-1], 7
        eje = [o + vec(0.0035 * (-1) ** k * -np.sin(az), -0.0235 * k, 0.0035 * (-1) ** k * np.cos(az)) for k in range(n + 1)]
        tubo(m, eje, np.linspace(0.0040, 0.0018, n + 1), 5 if d == 1 else 3, R_["ceramica"], (0.88, 0.14, 0.06))
        lad = vec(-np.sin(az), 0, np.cos(az))
        for k in range(n):
            es, D = L(1.0, 0.45, k / (n - 1)), lad * (-1) ** k
            T = unit(D + vec(0, 0.30, 0))
            c = eje[k]
            # una barca: dos caras plegadas; roja, con la punta amarilla y el filo verde
            la, al = 0.074 * es, 0.0230 * es
            W = np.cross(T, ARRIBA)
            t = np.linspace(0, 1, 7 if d == 1 else 4)
            h = np.interp(t, [0, 0.15, 0.5, 0.85, 1], [0.55, 0.95, 0.90, 0.40, 0.03])
            base = c + T * (t * la)[:, None] + vec(0, 1, 0) * (0.10 * la * t**2)[:, None]
            filas = np.stack([base + ARRIBA * (al * h)[:, None] + W * (al * 0.62 * h)[:, None], base, base + ARRIBA * (al * h)[:, None] - W * (al * 0.62 * h)[:, None]], 1)
            rojo, ama = np.array((0.88, 0.06, 0.04)), np.array((1.0, 0.76, 0.06))
            C = (rojo + (ama - rojo) * np.clip((t - 0.62) / 0.22, 0, 1)[:, None])[:, None] * np.ones((1, 3, 1))
            u0, v0, u1, v1 = R_["ceramica"]
            m.rejilla(filas, np.stack(np.broadcast_arrays(u0 + (u1 - u0) * np.array([0.3, 0.5, 0.7])[None], v0 + (v1 - v0) * (0.2 + 0.5 * t)[:, None]), -1), C.reshape(-1, 3))
    return m, (0.108, 0.170)


def bromelia(d, s):
    """Bromelia (Guzmania): roseta de hojas brillantes que junta agua, y su estrella roja en el centro."""
    m = Malla()
    r = azar(s + 1080)
    ys = maceta(m, d, "ceramica", 0.080, 0.062, 0.115, (0.30, 0.34, 0.30))
    N = 26 if d == 1 else 18
    for i in range(N):
        f = i / (N - 1)
        lamina(m, d, vec(0, ys + 0.004 + 0.02 * f, 0), i * AUREO, L(0.50, 1.28, f) + r.normal(0, 0.05), L(0.25, 0.17, f), 0.030, "zamio", np.clip(tono(r, 0.14, 0.05) * np.array((1.75, 1.75, 1.30)), 0, 1), "cinta", L(1.45, 0.8, f), 0.38, nl=7, crece=1.05)
    al = 0.155
    tubo(m, [vec(0, ys, 0), vec(0, ys + al, 0)], 0.0065, 6 if d == 1 else 4, R_["tallo"], (0.86, 0.40, 0.26))
    B = 24 if d == 1 else 14
    for i in range(B):
        f = i / (B - 1)
        col = np.array((0.88, 0.05, 0.09)) + np.array((0.12, 0.34, 0.0)) * np.clip((f - 0.75) / 0.25, 0, 1)
        lamina(m, d, vec(0, ys + al * L(0.52, 1.02, f), 0), i * AUREO, L(0.35, 1.40, f), L(0.088, 0.036, f), L(0.023, 0.013, f), "petalo_geranio", col * r.uniform(0.86, 1.0), "lanceolada", L(0.75, 0.2, f), 0.34, nl=5, crece=1.08)
    if d == 1:
        for k in range(7):
            flor(m, 2, vec(np.cos(k * AUREO) * 0.005, ys + al + 0.012, np.sin(k * AUREO) * 0.005), rumbo(k * AUREO, 1.25), 3, 0.020, 0.0065, "ceramica", (1.0, 0.93, 0.62), 0.12)
    return m, (0.080, 0.115)


PERU = {f.__name__: f for f in (lucumo, molle, maracuya, paico, heliotropo, mastuerzo, nolana, aguaymanto, sauco, muna, huacatay, zapatito, tarwi, cacao, camu_camu, una_gato, achiote, heliconia, bromelia)}


if __name__ == "__main__":
    import bpy, json
    from bl import limpiar, material_liso, objeto
    from malla import escribir_glb

    sal, *nom = sys.argv[1:]
    os.makedirs(sal, exist_ok=True)
    s = limpiar()
    obs = []
    for n in nom or PERU:
        for v in (1, 2):
            for d in (1, 2):
                m, inf = PERU[n](d, v)
                D = m.datos()
                k = len(obs)
                C = np.ones((len(D[0]), 4))
                C[:, :3] = D[3]
                o = objeto(f"{n}_{v}_{d}", (D[0], D[1], D[2], C, D[4]), None, ((k % 10) * 3, 0, (k // 10) * 3))
                a = o.data.color_attributes.new("ao", "BYTE_COLOR", "POINT")
                o.data.color_attributes.active_color = a
                o.data.color_attributes.render_color_index = 1
                o.data.materials.append(material_liso(o.name, (0.8, 0.8, 0.8)))
                obs.append((n, v, d, o, D, C, inf))
    s.world.light_settings.distance = 0.25
    s.cycles.samples = 32
    s.render.bake.target = "VERTEX_COLORS"
    s.cycles.use_denoising = False
    for q in obs:
        q[3].select_set(True)
    bpy.context.view_layer.objects.active = obs[0][3]
    bpy.ops.object.bake(type="AO")
    fic, ms = {}, {}
    for n, v, d, o, D, C, inf in obs:
        q = np.empty(len(D[0]) * 4, "f4")
        o.data.color_attributes["ao"].data.foreach_get("color", q)
        C[:, 3] = np.clip(0.10 + 0.92 * np.clip(q.reshape(-1, 4)[:, 0], 0, 1) ** 0.75, 0, 1)
        ms.setdefault((n, d), {})[f"{n}_{v}"] = (D[0], D[1], D[2], C, D[4])
        if d == 1 and v == 1:
            P = D[0]
            fic[n] = dict(radio=round(float(inf[0]), 3), maceta=round(float(inf[1]), 3), alto=round(float(P[:, 1].max()), 3), bajo=0, copa=round(float(np.percentile(np.hypot(P[:, 0], P[:, 2]), 97)), 3))
        print(n, v, d, "tri", len(D[4]), "alto", round(float(D[0][:, 1].max()), 2), "copa", round(float(np.percentile(np.hypot(D[0][:, 0], D[0][:, 2]), 97)), 2), "nan" if np.isnan(D[0]).any() else "")
    for (n, d), g in ms.items():
        escribir_glb(f"{sal}/{n}_{d}.glb", g)
    json.dump(fic, open(f"{sal}/medidas_{(nom or ['peru'])[0]}.json", "w"), indent=0)
