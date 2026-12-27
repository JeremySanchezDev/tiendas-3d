"""Celdas de la costa y la selva: hoja de fitonia, fibra de algodón nativo, cañas de totora seca y un dibujo propio inspirado en el kené shipibo-konibo.
Mismas reglas que hojas.py. python hojas_regiones.py salida.png   para verlas."""

import os, sys

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "comun"))
import numpy as np
from scipy.ndimage import gaussian_filter
from hojas import Lienzo, a_srgb, f4, generica, gota, hacia, inclinar, lab, nerv_ramas, normal, piel
from ruido import azar, espectral, suave

NUEVAS = ("fitonia", "kene", "totora", "fibra", "hoja_algodon")
# un cuarto del dibujo (0..12): se repite en espejo a los cuatro lados y forma cruces y laberintos
TELA = [
    [(0, 5.2), (1.5, 5.2), (1.5, 3.6), (3.6, 1.5), (5.2, 1.5), (5.2, 0)],
    [(12, 2.4), (8.3, 2.4), (8.3, 4.7), (4.7, 8.3), (2.4, 8.3), (2.4, 12)],
    [(12, 7.0), (10.4, 7.0), (10.4, 8.4), (8.4, 10.4), (7.0, 10.4), (7.0, 12)],
    [(0, 0), (2.0, 2.0)],
    [(12, 12), (10.1, 10.1)],
    [(5.4, 5.4), (3.7, 3.7)],
    [(6.9, 6.9), (8.3, 8.3)],
    [(8.3, 2.4), (6.6, 2.4)],
    [(2.4, 8.3), (2.4, 6.6)],
]
VASIJA = [
    [(0, 3.0), (3.2, 3.0), (3.2, 6.6), (6.0, 6.6), (6.0, 3.0), (9.0, 3.0), (9.0, 6.6), (12, 6.6)],
    [(0, 9.4), (1.8, 9.4), (1.8, 6.4), (0, 6.4)],
    [(4.6, 0), (4.6, 3.9)],
    [(12, 0), (12, 3.6)],
    [(12, 3.6), (10.6, 3.6)],
    [(3.4, 9.6), (6.2, 9.6), (6.2, 12)],
    [(7.6, 9.4), (12, 9.4)],
    [(7.6, 9.4), (7.6, 5.0)],
    [(3.4, 12), (3.4, 9.6)],
]


def trazo(L, X, Y, recto):
    """Distancia al trazo más cercano; con esquinas vivas si es recto."""
    D = np.full(X.shape, 99.0, f4)
    for P in L:
        for (x0, y0), (x1, y1) in zip(P[:-1], P[1:]):
            dx, dy = x1 - x0, y1 - y0
            t = np.clip(((X - x0) * dx + (Y - y0) * dy) / (dx * dx + dy * dy), 0, 1)
            a, b = np.abs(X - x0 - t * dx), np.abs(Y - y0 - t * dy)
            D = np.minimum(D, np.maximum(a, b) if recto else np.hypot(a, b))
    return D


def kene(L, n, sem, recto):
    """(línea gruesa, líneas finas, relleno) de un cuarto de dibujo, a mano alzada."""
    y, x = (np.mgrid[0:n, 0:n].astype(f4) + 0.5) / n * 12
    w = lambda k: (
        espectral(n, n, 3.2, sem + k)
        * 0.055
        * np.clip(np.minimum(np.minimum(x, 12 - x), np.minimum(y, 12 - y)) / 1.2, 0, 1)
    )
    d = trazo(L, x + w(0), y + w(1), recto)
    e = 12 / n * 1.1
    m = lambda c, h: np.clip(0.5 + (h - np.abs(d - c)) / e, 0, 1)
    fino = np.maximum(m(0.74, 0.065), m(1.10, 0.050))
    lib = np.clip((d - 1.34) / e, 0, 1)
    q = lambda t: np.abs(t - np.floor(t) - 0.5)
    g = np.maximum(
        np.clip(0.5 + (0.10 - q((x + y) * 0.72 + 0.5) / 0.72 * 0.7) / e, 0, 1),
        np.clip(0.5 + (0.10 - q((x - y) * 0.72 + 0.5) / 0.72 * 0.7) / e, 0, 1),
    )
    return m(0, 0.33), fino, np.maximum(g * lib, m(1.40, 0.045))


def celda(nombre, W, H, sem):
    uno = np.ones((H, W), f4)
    C = lambda L, A, p="ovada": Lienzo(W, H, L, A, p, None, sem)
    fin = lambda c, lam, alt, ru, ao, tr: (a_srgb(lam), alt, ru, ao, tr, c.A * 0.82 / W, c.L / H)
    if nombre == "fitonia":
        c = C(82, 60)
        lam, alt, ru, ao, tr, p = generica(
            c,
            ((22, 60, 32), (40, 88, 42), (240, 242, 226)),
            n=7,
            ang=(60, 40),
            curva=0.75,
            w2=0.60,
            wm=1.5,
            terc=5.4,
            malla=3.9,
            bulto=0.70,
            bulto3=0.20,
            rug=0.40,
            trans=0.8,
            vena=1.35,
            margen=0.10,
        )
        r2 = c.r("red", 3.9 * 21)
        lam = hacia(
            lam,
            lab(238, 241, 224),
            np.clip(
                p["lat"] * 0.95 + p["med"] * 0.95 + gaussian_filter(r2, W / 900) * 0.72 * suave(0.99, 0.92, c.R), 0, 1
            ),
        )
        return fin(c, lam, alt - 0.08 * r2, ru, ao, tr)
    if nombre == "fibra":  # copo de algodón: hebras que giran, casi blancas; el color natural lo pone el vértice
        c = C(64, 32, None)
        a = [c.r("fibra", 16, g) for g in (0, 0.7, -0.6, 1.5)]
        q = [c.r("suave", 26) for _ in a]
        q = np.exp(np.stack(q) * 1.8)
        fb = (np.stack(a) * q).sum(0) / q.sum(0)
        s2, fi = c.r("suave", 22), c.r("fino", 7)
        hon = suave(0.2, 2.0, -s2 + 0.25 * fb)
        lam = (
            lab(236, 226, 208)
            + (lab(253, 250, 243) - lab(236, 226, 208)) * np.clip(0.55 + 0.30 * fb + 0.16 * fi, 0, 1)[..., None]
        )
        lam = hacia(lam, lab(196, 180, 156), hon * 0.30)
        return fin(
            c,
            lam,
            0.35 * s2 + piel(c, fb, 0.13) + piel(c, fi, 0.05),
            np.clip(0.93 + 0.03 * fi, 0.1, 1),
            1 - 0.40 * hon,
            uno * 0.35,
        )
    if nombre == "totora":  # atado de cañas secas: v a lo largo, doce tallos a lo ancho
        c = C(250, 124 / 0.82, None)
        n = 13
        r = azar(sem)
        on = 0.16 * c.r("suave", 420, y=c.y * 0.10)
        f = (c.U * 0.5 + 0.5) * n + on
        k = np.floor(f).astype(int)
        t = f - k
        ca = r.random((60, 5))
        q = ca[k % 60]
        x = np.abs(t * 2 - 1)
        z = np.sqrt(np.clip(1 - x**2, 0, 1))
        fb, fb2, me, s1 = (
            c.r("fibra", 46, y=c.y * 0.16),
            c.r("fibra", 15, y=c.y * 0.22),
            c.r("medio", 90),
            c.r("suave", 260),
        )
        lam = (
            lab(176, 148, 88)
            + (lab(222, 198, 136) - lab(176, 148, 88))
            * np.clip(q[..., 0] * 0.9 + 0.18 * fb + 0.12 * fb2 + 0.06 * me, 0, 1)[..., None]
        )
        lam = hacia(lam, lab(140, 136, 78), (q[..., 1] > 0.70) * (0.35 + 0.20 * s1))
        lam = hacia(lam, lab(128, 92, 54), (q[..., 2] > 0.84) * 0.45 + suave(1.1, 2.2, s1 + 0.3 * fb) * 0.4)
        ra = suave(0.05, 0.02, np.abs(t - 0.5 - 0.2 * (q[..., 3] - 0.5) - 0.015 * fb)) * (q[..., 4] > 0.72)
        lam = hacia(lam, lab(84, 62, 36), ra * 0.7 + (1 - z) ** 2 * 0.75)
        return fin(
            c,
            lam,
            3.6 * z * (0.75 + 0.5 * q[..., 0]) - 0.8 * ra + piel(c, fb, 0.07) + piel(c, fb2, 0.04),
            np.clip(0.58 + 0.05 * fb2 + 0.10 * (1 - z), 0.1, 1),
            np.clip(0.30 + 0.78 * z**0.8, 0, 1),
            uno * 0.05,
        )
    if nombre == "kene":  # a la izquierda, tela pintada; a la derecha, loza engobada y barnizada
        n = H
        G = espectral
        mx = my = 320 / n
        me, fi, s2 = G(n, W, 1.8, sem), G(n, W, 0.5, sem + 1), G(n, W, 2.8, sem + 2)
        gr, fn, re = kene(TELA, n, sem + 5, False)
        y, x = np.mgrid[0:n, 0:n].astype(f4) / n
        hx, hy = np.abs(np.sin(np.pi * x * 190)), np.abs(np.sin(np.pi * y * 170))
        tj = np.where((np.floor(x * 190) + np.floor(y * 170)) % 2 < 1, hx, hy)
        tela = lab(222, 206, 172) + np.stack(
            [0.020 * s2[:, :n] + 0.014 * me[:, :n] + 0.030 * (tj - 0.6), 0 * tj, 0.006 * s2[:, :n]], -1
        )
        seco = np.clip(0.93 + 0.06 * me[:, :n] + 0.05 * fi[:, :n], 0, 1)
        tela = hacia(tela, lab(44, 28, 22), gr * seco)
        tela = hacia(tela, lab(66, 38, 27), np.maximum(fn, re) * 0.90 * seco)
        g2, f2, r2 = kene(VASIJA, n, sem + 9, True)
        loza = lab(232, 216, 184) + np.stack(
            [0.022 * s2[:, n:] + 0.010 * me[:, n:], 0.004 * s2[:, n:], 0.008 * s2[:, n:]], -1
        )
        loza = hacia(loza, lab(122, 46, 28) + np.stack([0.02 * me[:, n:], 0 * x, 0 * x], -1), g2 * 0.96)
        loza = hacia(loza, lab(46, 26, 21), np.maximum(f2, r2) * 0.92)
        lam = np.concatenate([tela, loza], 1)
        alt = np.concatenate(
            [
                0.10 * tj,
                0.05 * gaussian_filter(np.maximum(g2, f2), 0.8)
                + inclinar(me[:, n:], mx, my, 0.02)
                + inclinar(s2[:, n:], mx, my, 0.02),
            ],
            1,
        )
        ru = np.concatenate([0.90 + 0.04 * fi[:, :n], 0.34 + 0.04 * me[:, n:] - 0.05 * g2], 1)
        tr = np.concatenate([0.45 * (1 - 0.6 * np.maximum(gr, fn)), 0 * x], 1)
        return a_srgb(lam), alt, np.clip(ru, 0.1, 1), np.concatenate([0.86 + 0.14 * tj, 1 + 0 * x], 1), tr, mx, my
    if (
        nombre == "hoja_algodon"
    ):  # palmeada: u gira alrededor del pecíolo y v es el radio; cinco nervios con ramas laterales
        ab, RA = 2.72, 62.0
        mapa = lambda u, v: (v * RA * np.sin(u * ab), v * RA * np.cos(u * ab))
        c = Lienzo(W, H, RA, RA * 3.1, None, mapa, sem)
        th = c.U * ab
        cen = np.array([-1.90, -0.98, 0, 0.98, 1.90])
        k = np.abs(th[..., None] - cen).argmin(-1)
        a = th - cen[k]
        lar, per = c.V * RA * np.cos(a), np.abs(c.V * RA * np.sin(a))
        lado = np.sign(a) + k * 3
        s1, s2, me, fi = c.r("suave", 90), c.r("suave", 30), c.r("medio", 20), c.r("fino", 11)
        t = (lar - per * 1.05) / 8.6 + 0.33 * lado + 0.09 * s1
        d = np.abs(t - np.round(t)) * 8.6 * 0.72
        med = gota(per, 0.85 * (1 - 0.72 * c.V))
        lat = gota(d, 0.34) * suave(0.4, 2.5, per) * suave(1.0, 0.84, c.V)
        red, mal = c.r("red", 44), c.r("malla", 22)
        lam = (
            np.broadcast_to(lab(52, 92, 36), (H, W, 3))
            + (lab(92, 134, 54) - lab(52, 92, 36)) * np.clip(0.5 + 0.2 * s1 + 0.13 * s2 + 0.06 * me, 0, 1)[..., None]
        )
        lam = hacia(lam, lab(158, 178, 104), med * 0.86 + lat * 0.52 + red * 0.17 + mal * 0.06)
        lam = hacia(lam, lab(128, 58, 44), suave(0.16, 0.02, c.V) * 0.55)
        sec = suave(0.07, 0.03, c.r("mota", 90)) * (c.r("suave", 80) > 0.8)
        lam = hacia(lam, lab(120, 92, 50), sec * 0.6)
        cer = np.clip(np.abs(t - np.round(t)) * 2, 0, 1)
        alt = (
            1.0 * np.sqrt(cer) * suave(0.3, 3, per)
            - 0.16 * lat
            - 0.30 * med
            - 0.05 * red
            + piel(c, s2, 0.05)
            + piel(c, me, 0.06)
        )
        return (
            a_srgb(lam + np.stack([0.010 * fi, 0 * fi, 0 * fi], -1)),
            alt,
            np.clip(0.52 + 0.05 * fi, 0, 1),
            1 - 0.3 * lat - 0.35 * med - 0.1 * red,
            np.clip(1 - 0.5 * lat - 0.7 * med - 0.14 * red, 0.1, 1),
            RA * 3.1 * 0.55 / W,
            RA / H,
        )
    raise KeyError(nombre)


def componer(nombre, W, H, sem):
    col, alt, ru, ao, tr, mx, my = celda(nombre, W, H, sem)
    nxy = normal(alt, mx, my)[..., :2]
    f = lambda x: np.clip(np.broadcast_to(x, (H, W)), 0, 1)
    return np.dstack([np.clip(col, 0, 1), f(tr)]).astype(f4), np.dstack(
        [nxy[..., 0] * 0.5 + 0.5, nxy[..., 1] * 0.5 + 0.5, f(ru), f(ao)]
    ).astype(f4)


if __name__ == "__main__":
    from PIL import Image

    O = Image.new("RGB", (2048 + 1024 + 24, 1024 + 1024 + 12), (90, 90, 90))
    x = 0
    for n, (w, h), p in (
        ("kene", (2048, 1024), (0, 0)),
        ("fitonia", (1024, 1024), (2060, 0)),
        ("totora", (1024, 1024), (0, 1036)),
        ("fibra", (512, 1024), (1036, 1036)),
        ("hoja_algodon", (1024, 1024), (2060, 1036)),
    ):
        A, N = componer(n, w, h, 7)
        O.paste(Image.fromarray((A[..., :3] * 255).astype("u1")), p)
    O.save(sys.argv[1])
