"""Texturas repetibles de 1024x1024: albedo + NRA. python tejas.py salida [nombres...]"""

import sys, os

sys.path.insert(0, os.path.dirname(__file__))
import numpy as np
from scipy.ndimage import gaussian_filter
from ruido import *

T = 1024


def ladrillo(s=1):
    """Espina de pez, 12x12 celdas de 10 cm (1.2 m). Ladrillo viejo con arena y musgo en las juntas."""
    n = 12
    c = T / n
    yy, xx = np.mgrid[0:T, 0:T].astype(float)
    dx, dy = espectral(T, T, 2.6, s + 1) * 1.3, espectral(T, T, 2.6, s + 2) * 1.3
    X, Y = ((xx + dx) % T) / c, ((yy + dy) % T) / c
    i, j = np.floor(X).astype(int), np.floor(Y).astype(int)
    m = (i - j) % 4
    h = m < 2
    ox = np.where(h, i - (m == 1), i)
    oy = np.where(h, j, j - (m == 2))
    ident = ((oy % n) * n + (ox % n)).astype(int)
    lx, ly = np.where(h, X - ox, Y - oy), np.where(h, Y - oy, X - ox)  # largo 0..2, ancho 0..1
    r = azar(s)
    q = r.random((n * n, 5))
    borde = (
        np.minimum(np.minimum(lx, 2 - lx), np.minimum(ly, 1 - ly))
        - 0.012
        + espectral(T, T, 1.6, s + 3) * 0.012
        - q[ident, 0] * 0.012
    )
    cara = suave(0.022, 0.075, borde)
    junta = suave(0.045, 0.010, borde)
    g, f, man = espectral(T, T, 1.5, s + 4), espectral(T, T, 0.5, s + 5), espectral(T, T, 2.4, s + 6)
    pal = np.array([rgb(156, 90, 66), rgb(142, 80, 60), rgb(170, 108, 80), rgb(130, 78, 64), rgb(176, 122, 94)])
    col = pal[(q[ident, 1] * 5).astype(int)] * (0.88 + 0.22 * q[ident, 2])[..., None]
    col = col * (1 + g * 0.055 + f * 0.035)[..., None]
    col = mezcla(col, rgb(196, 176, 156), suave(0.9, 2.3, man + g * 0.5) * 0.45)
    col = mezcla(col, rgb(92, 72, 62), suave(0.8, 2.2, -man + g * 0.4) * 0.35)
    arena = mezcla(rgb(128, 116, 100), rgb(96, 86, 74), np.clip(0.5 + g * 0.3 + f * 0.12, 0, 1))
    mus = suave(0.35, 1.3, espectral(T, T, 2.2, s + 7) + 0.3 * f)
    arena = mezcla(arena, rgb(82, 98, 50), mus * 0.75)
    alb = mezcla(col, arena, 1 - cara)
    alt = cara * (9 + q[ident, 3] * 5 + (lx - 1) * (q[ident, 4] - 0.5) * 5) + g * 1.0 + f * 0.45
    poro = suave(2.1, 3.0, f) * cara
    alt -= poro * 2.5
    return (
        alb * (1 - 0.25 * poro)[..., None],
        alt,
        0.80 - 0.08 * cara + mus * (1 - cara) * 0.1 + g * 0.02,
        np.clip(1 - 0.55 * junta - 0.2 * (1 - cara), 0, 1),
        0.8,
    )


def grava(s=20):
    d1, d2, ident = celular(T, T, 2600, s)
    d3, d4, id2 = celular(T, T, 5200, s + 1)
    r = azar(s)
    q = r.random((2600, 4))
    q2 = r.random((5200, 2))
    g = espectral(T, T, 1.2, s + 2)
    alto = np.clip(1 - (d1 / 0.78) ** 2.4, 0, 1) * (0.55 + 0.45 * q[ident, 0])
    bajo = np.clip(1 - (d3 / 0.8) ** 2.2, 0, 1) * 0.42 * (0.5 + 0.5 * q2[id2, 0])
    arriba = alto > bajo
    pal = np.array([rgb(168, 162, 152), rgb(140, 134, 126), rgb(188, 178, 160), rgb(116, 112, 108), rgb(170, 148, 126)])
    col = np.where(
        arriba[..., None],
        pal[(q[ident, 1] * 5).astype(int)] * (0.8 + 0.35 * q[ident, 2])[..., None],
        pal[(q2[id2, 1] * 5).astype(int)] * 0.72,
    )
    h = np.maximum(alto, bajo)
    return (
        col * (1 + g * 0.05)[..., None] * (0.45 + 0.55 * suave(0, 0.35, h))[..., None],
        h * 17 + g * 0.5,
        0.88 + g * 0.02,
        0.35 + 0.65 * suave(0.0, 0.45, h),
        0.62,
    )


def madera(s=40):
    """Veta a lo largo de u. Madera de jardín, algo gris por el sol."""
    yy, xx = np.mgrid[0:T, 0:T] / T
    ond = espectral(T, T, 3.0, s, estirar=(1, 6)) * 0.010
    v = yy + ond
    an = espectral(T, T, 1.7, s + 1, estirar=(1, 34))
    fi = espectral(T, T, 0.9, s + 2, estirar=(1, 48))
    gr = espectral(T, T, 2.3, s + 3, estirar=(1, 5))
    r = azar(s)
    nud = np.zeros((T, T))
    rem = np.zeros((T, T))
    for k in range(9):
        cx, cy, a = r.random(), r.random(), r.uniform(0.006, 0.013)
        dx = (xx - cx + 0.5) % 1 - 0.5
        dy = (yy - cy + 0.5) % 1 - 0.5
        d = np.sqrt((dx / 2.2) ** 2 + dy**2)
        nud = np.maximum(nud, suave(a, a * 0.6, d))
        rem += np.exp(-((d / (a * 2.6)) ** 2)) * np.sin(d / a * 9) * 0.8
    t = np.clip(0.5 + an * 0.20 + fi * 0.10 + rem * 0.25, 0, 1)
    col = mezcla(rgb(150, 122, 92), rgb(192, 164, 130), t)
    col = mezcla(col, rgb(158, 150, 138), np.clip(0.30 + gr * 0.22, 0, 0.75))
    col = mezcla(col, rgb(84, 60, 42), nud * 0.8)
    gri = suave(1.9, 2.9, an * 0.7 + fi * 0.8)
    col = col * (1 - 0.45 * gri)[..., None]
    return col, an * 0.9 + fi * 0.5 - gri * 2.5 - nud * 1.0, 0.74 + fi * 0.02 - nud * 0.1, 1 - 0.4 * gri, 0.7


def cemento(s=60):
    g, f, m, c = (
        espectral(T, T, 1.6, s),
        espectral(T, T, 0.5, s + 1),
        espectral(T, T, 2.6, s + 2),
        espectral(T, T, 2.0, s + 3, estirar=(0.35, 1)),
    )
    d1, _, ident = celular(T, T, 900, s + 4)
    p = suave(0.16, 0.08, d1) * (azar(s).random(900)[ident] > 0.86) * 0.5
    col = mezcla(rgb(176, 174, 168), rgb(206, 204, 198), np.clip(0.5 + m * 0.2 + g * 0.1, 0, 1))
    col = mezcla(col, rgb(142, 138, 128), suave(0.8, 2.2, c) * 0.35)
    return col * (1 + f * 0.015 - p * 0.25)[..., None], g * 0.8 + f * 0.3 - p * 4, 0.82 + g * 0.03, 1 - 0.4 * p, 0.6


def roca(s=70):
    """Roca volcánica clara tallada a mano: cristales sueltos, picaduras, grietas finas, huellas de cincel y costras de liquen."""
    g, f, m, c = (
        espectral(T, T, 1.7, s),
        espectral(T, T, 0.6, s + 1),
        espectral(T, T, 2.7, s + 2),
        espectral(T, T, 2.1, s + 3),
    )
    col = mezcla(rgb(139, 130, 115), rgb(184, 174, 156), np.clip(0.5 + m * 0.22 + g * 0.13, 0, 1))
    col = mezcla(col, rgb(158, 128, 98), suave(0.5, 2.1, c + g * 0.3) * 0.45)
    r = azar(s)
    d1, _, i = celular(T, T, 30000, s + 4)
    q = r.random(30000)[i]
    x = suave(0.50, 0.22, d1)
    osc, cla = x * (q > 0.90), x * (q < 0.10)
    col = mezcla(col, rgb(74, 68, 62), osc * 0.60)
    col = mezcla(col, rgb(222, 214, 198), cla * 0.55)
    d1, _, i = celular(T, T, 1500, s + 5)
    q = r.random(1500)
    p = suave(0.12 + 0.26 * q[i], 0.04 + 0.10 * q[i], d1 + g * 0.03) * (q[i] > 0.86)
    yy, xx = np.mgrid[0:T, 0:T]
    w = lambda z, k: np.round(z * k).astype(int)
    d1, d2, i = celular(T, T, 15, s + 6)
    gr = suave(0.017, 0.003, d2 - d1)
    gr = gr[(yy + w(g, 11)) % T, (xx + w(c, 14)) % T] * suave(0.1, 0.9, espectral(T, T, 2.4, s + 7))
    cin = espectral(T, T, 1.0, s + 8, estirar=(0.16, 1))
    cin = cin[(yy + w(m, 16)) % T, xx] * suave(0.0, 1.2, espectral(T, T, 2.5, s + 9))
    h = g * 1.25 + f * 0.15 + c * 1.2 + cin * 1.3 - p * 5 - gr * 6 + (cla - osc) * 0.3
    for k, (tono, borde, um, z) in enumerate(
        (
            (rgb(168, 172, 146), rgb(196, 198, 176), 1.35, 0.8),
            (rgb(170, 138, 62), rgb(196, 168, 92), 2.05, 0.7),
            (rgb(84, 80, 70), rgb(96, 92, 80), 1.45, 0.55),
        )
    ):  # costras: gris verdosa, mostaza y negra, con el borde más claro
        a = espectral(T, T, 2.3, s + 20 + k, corte=5) + 0.26 * g + 0.06 * f
        l = suave(um, um + 0.16, a)
        an = suave(um, um + 0.16, a) * suave(um + 0.5, um + 0.2, a)
        col = mezcla(
            col, mezcla(np.broadcast_to(tono, col.shape), borde, an * 0.8) * (1 + 0.10 * f + 0.05 * g)[..., None], l * z
        )
        h = h + l * (0.9 + 0.35 * f)
    return (
        np.clip(col * (1 + f * 0.030 - p * 0.26 - gr * 0.45)[..., None], 0, 1),
        h,
        np.clip(0.86 + g * 0.02 + 0.05 * p, 0.5, 1),
        np.clip(1 - 0.5 * p - 0.45 * gr, 0.3, 1),
        0.55,
    )


def chapa(s=80):
    """Pintura sobre metal: casi neutra para teñir, con rayas finas y polvo."""
    r = azar(s)
    ray = np.zeros((T, T))
    yy, xx = np.mgrid[0:T, 0:T].astype(float)
    for k in range(60):
        a, x, y, l, w = r.uniform(0, np.pi), r.uniform(0, T), r.uniform(0, T), r.uniform(20, 150), r.uniform(0.5, 1.0)
        dx = (xx - x + T / 2) % T - T / 2
        dy = (yy - y + T / 2) % T - T / 2
        u, v = dx * np.cos(a) + dy * np.sin(a), -dx * np.sin(a) + dy * np.cos(a)
        ray = np.maximum(ray, np.exp(-((v / w) ** 2)) * suave(l, l * 0.6, np.abs(u)) * r.uniform(0.3, 1))
    g, f, m = espectral(T, T, 1.8, s + 1), espectral(T, T, 0.6, s + 2), espectral(T, T, 2.5, s + 3)
    pol = suave(0.5, 2.0, m + g * 0.4)
    col = np.ones((T, T, 3)) * (0.90 + g * 0.008)[..., None]
    col = mezcla(col, rgb(176, 158, 134), pol * 0.30)
    return (
        mezcla(col, rgb(250, 250, 250), ray * 0.25),
        f * 0.22 + g * 0.5 - ray * 0.8,
        0.42 + pol * 0.28 + ray * 0.15 + g * 0.02,
        np.ones((T, T)),
        0.5,
    )


def vidrio(s=100):
    """Vidrio de invernadero: velo de cal, gotas secas y suciedad. Solo luminancia y rugosidad."""
    g, m, c = espectral(T, T, 1.7, s), espectral(T, T, 2.8, s + 1), espectral(T, T, 1.6, s + 2, estirar=(0.10, 1))
    d1, _, ident = celular(T, T, 1700, s + 3)
    q = azar(s).random(1700)[ident]
    got = suave(0.34, 0.27, d1) * suave(0.10, 0.24, d1) * (q > 0.6)
    l = 0.90 + m * 0.035 + g * 0.018 + suave(0.6, 2.2, c) * 0.05 - got * 0.07
    return np.repeat(np.clip(l, 0, 1)[..., None], 3, 2), g * 0.3, 0.3 + m * 0.02, np.ones((T, T)), 0.4


def tierra(s=120):
    d1, d2, ident = celular(T, T, 5200, s)
    r = azar(s).random(5200)[ident]
    g, m = espectral(T, T, 1.4, s + 1), espectral(T, T, 2.4, s + 2)
    col = mezcla(rgb(54, 40, 30), rgb(92, 70, 52), np.clip(r * 0.7 + g * 0.15 + 0.1, 0, 1))
    col = mezcla(col, rgb(126, 96, 66), (r > 0.93) * suave(0.6, 0.4, d1) * 0.8)
    h = suave(0.22, 0, d2 - d1)
    return (
        col * (1 - 0.5 * h)[..., None] * (1 + m * 0.06)[..., None],
        (0.6 - d1) * 6 * (0.4 + r) + g * 1.4,
        0.94,
        1 - 0.6 * h,
        0.7,
    )


def contrachapado(s=140):
    """Cara de un tablero de abedul: chapa desenrollada, con vetas anchas en llama, poros cortos y algún nudo parchado. Veta a lo largo de u."""
    yy, xx = np.mgrid[0:T, 0:T] / T
    liso = lambda x, a, b: (lambda y: (y - y.mean()) / y.std())(gaussian_filter(x, (a, b), mode="wrap"))
    w1, w2 = (
        liso(espectral(T, T, 3.4, s, estirar=(1, 2.6)), 26, 60),
        liso(espectral(T, T, 2.4, s + 1, estirar=(1, 5)), 5, 26),
    )
    fase = yy * 7 + w1 * 2.3 + w2 * 0.16
    u = fase % 1
    viv = 0.35 + 0.65 * suave(-1.0, 1.0, espectral(T, T, 2.4, s + 2, estirar=(1, 4)))
    an = (suave(0.0, 0.62, u) ** 1.4 * suave(1.0, 0.90, u)) * viv
    raya = (
        suave(0.74, 0.90, u) * suave(1.0, 0.955, u) * viv
    )  # anillos cortados casi a favor de la veta: se oscurecen poco a poco y acaban en una raya fina
    fi, po, m = (
        espectral(T, T, 0.9, s + 3, estirar=(1, 40)),
        espectral(T, T, 0.55, s + 4, estirar=(1, 9)),
        espectral(T, T, 2.9, s + 5),
    )
    fl = espectral(T, T, 1.5, s + 6, estirar=(3, 1))
    t = np.clip(0.16 + m * 0.06 + fi * 0.060 + an * 0.40 + raya * 0.26, 0, 1.15)
    col = mezcla(rgb(229, 204, 164), rgb(202, 163, 115), t)
    col = mezcla(col, rgb(240, 222, 190), np.clip(fl * 0.10, 0, 0.25))
    poro = suave(1.7, 2.8, po)
    col = np.clip(col * (1 - 0.20 * poro + fi * 0.012)[..., None], 0, 1)
    r = azar(s)
    nud = np.zeros((T, T))
    halo = np.zeros((T, T))
    for k in range(1):
        cx, cy, a = r.random(), r.random(), r.uniform(0.006, 0.010)
        dx, dy = (xx - cx + 0.5) % 1 - 0.5, (yy - cy + 0.5) % 1 - 0.5
        d = np.sqrt((dx / 1.8) ** 2 + dy**2) + w2 * 0.0009
        nud = np.maximum(nud, suave(a, a * 0.5, d))
        halo = np.maximum(halo, np.exp(-((d / (a * 2.4)) ** 2)))
    col = mezcla(col, rgb(168, 118, 74), halo * 0.45)
    col = mezcla(col, rgb(112, 70, 42), nud * 0.75)
    return (
        col,
        fi * 0.35 + an * 0.35 - poro * 0.8 - nud * 0.6,
        0.50 + fi * 0.015 + 0.06 * poro - 0.05 * an,
        1 - 0.18 * poro,
        0.35,
    )


def canto(s=160):
    """Canto del tablero: trece chapas que alternan testa y veta. v recorre el grosor completo; u, 25 cm."""
    n = 13
    yy, xx = np.mgrid[0:T, 0:T] / T
    ond = espectral(T, T, 3.0, s, estirar=(1, 9)) * 0.0040
    v = yy * n + ond * n
    i = np.floor(v).astype(int) % n
    f = v % 1
    r = azar(s)
    q = r.random((n, 3))
    testa = i % 2 == 1
    fi, gr = espectral(T, T, 0.8, s + 1, estirar=(1, 30)), espectral(T, T, 0.5, s + 2, estirar=(1.5, 1))
    cola = suave(0.10, 0.02, np.minimum(f, 1 - f))
    col = (
        np.where(testa[..., None], rgb(158, 112, 72), rgb(222, 190, 144))
        * (0.90 + 0.2 * q[i, 0])[..., None]
        * (1 + np.where(testa, gr * 0.055, fi * 0.035))[..., None]
    )
    vac = suave(2.3, 3.0, espectral(T, T, 1.2, s + 3, estirar=(1, 14))) * testa
    col = mezcla(col, rgb(110, 74, 48), cola * 0.40 + vac * 0.30)
    return (
        col,
        np.where(testa, -1.2 + gr * 0.5, fi * 0.25) - cola * 1.4 - vac * 2.5,
        0.62 + 0.10 * testa,
        1 - 0.30 * cola - 0.3 * vac,
        0.4,
    )


def perforado(s=180):
    """Panel perforado pintado: agujeros de 6 mm cada 25 mm, 16 x 16 por baldosa (40 cm). Casi neutro, para teñir."""
    c = T / 16
    yy, xx = np.mgrid[0:T, 0:T].astype(float)
    d = np.hypot((xx % c) - c / 2, (yy % c) - c / 2) / (c * 0.12)
    g, f, m = espectral(T, T, 1.8, s), espectral(T, T, 0.6, s + 1), espectral(T, T, 2.6, s + 2)
    hoyo = suave(1.06, 0.94, d)
    bis = suave(1.35, 1.02, d) * (1 - hoyo)
    luz = np.clip(((yy % c) - c / 2) / (c * 0.12), -1, 1)
    col = np.ones((T, T, 3)) * (0.93 + g * 0.006 + m * 0.008)[..., None]
    dentro = np.clip(0.055 + 0.20 * np.clip(luz, 0, 1) ** 2 * suave(0.4, 1, d), 0, 1)
    col = col * (1 - hoyo)[..., None] + (np.array([0.72, 0.56, 0.40]) * dentro[..., None]) * hoyo[..., None]
    return (
        col,
        g * 0.25 + f * 0.18 - bis * 1.6 - hoyo * 5,
        0.55 + g * 0.015 + 0.3 * hoyo,
        1 - 0.65 * hoyo - 0.16 * suave(1.7, 1.0, d) * (1 - hoyo),
        0.5,
    )


def hormigon(s=200):
    """Piso de hormigón pulido y sellado: nubes suaves, arena fina a la vista, fisuras de pelo y marcas de llana. El brillo cambia con el pulido."""
    g, f, m, c, n = (
        espectral(T, T, 1.7, s),
        espectral(T, T, 0.5, s + 1),
        espectral(T, T, 2.9, s + 2),
        espectral(T, T, 2.2, s + 3),
        espectral(T, T, 2.5, s + 9, estirar=(1, 1.8)),
    )
    r = azar(s)
    col = mezcla(rgb(150, 149, 146), rgb(190, 188, 183), np.clip(0.5 + m * 0.20 + c * 0.13 + g * 0.05, 0, 1))
    col = mezcla(col, rgb(128, 125, 120), suave(0.7, 2.3, n) * 0.38)
    col = mezcla(col, rgb(206, 201, 190), suave(1.0, 2.4, -n + 0.3 * g) * 0.30)
    d1, _, i = celular(T, T, 9000, s + 4)
    q = r.random((9000, 2))
    gr = suave(0.30, 0.16, d1) * (q[i, 0] > 0.74)
    tono = np.where((q[i, 1] > 0.5)[..., None], rgb(108, 104, 98), rgb(214, 208, 196))
    vis = suave(-0.6, 1.2, espectral(T, T, 2.4, s + 5))
    col = mezcla(col, tono, gr * vis * 0.42)
    yy, xx = np.mgrid[0:T, 0:T]
    w = lambda z, k: np.round(z * k).astype(int)
    d1, d2, i = celular(T, T, 7, s + 6)
    fis = suave(0.0065, 0.0012, d2 - d1)
    fis = fis[(yy + w(g, 9)) % T, (xx + w(c, 16)) % T] * suave(0.2, 0.9, espectral(T, T, 2.2, s + 7))
    poro = suave(2.5, 3.2, f + 0.3 * g)
    col = col * (1 - 0.42 * fis - 0.25 * poro + f * 0.010)[..., None]
    lla = espectral(T, T, 1.6, s + 8, estirar=(1, 7))
    return (
        col,
        g * 0.28 + lla * 0.20 + m * 0.5 - fis * 2.2 - poro * 1.5,
        np.clip(0.36 + n * 0.045 + c * 0.025 + lla * 0.015 + 0.25 * fis + 0.2 * poro, 0.2, 0.9),
        1 - 0.30 * fis - 0.3 * poro,
        0.30,
    )


def muro(s=220):
    """Muro enlucido y pintado con rodillo. Casi neutro, para teñir."""
    g, f, m, l = (
        espectral(T, T, 1.5, s),
        espectral(T, T, 0.55, s + 1),
        espectral(T, T, 2.8, s + 2),
        espectral(T, T, 1.9, s + 3, estirar=(1, 4)),
    )
    d1, _, _ = celular(T, T, 14000, s + 4)
    p = suave(0.55, 0.15, d1)
    col = np.ones((T, T, 3)) * (0.945 + m * 0.010 + g * 0.005)[..., None]
    col = mezcla(col, rgb(226, 220, 208), suave(0.9, 2.4, m + 0.4 * l) * 0.22)
    return col, p * 0.55 + g * 0.55 + f * 0.12 + l * 0.5, 0.78 + g * 0.01, np.ones((T, T)), 0.5


def goma(s=240):
    """Tapete antiestático de goma, mate, con grano de cuero muy fino. Neutro, para teñir."""
    d1, d2, _ = celular(T, T, 16000, s)
    g, m = espectral(T, T, 1.2, s + 1), espectral(T, T, 2.6, s + 2)
    r = suave(0.02, 0.20, d2 - d1)
    return (
        np.ones((T, T, 3)) * (0.86 + 0.07 * r + m * 0.012 + g * 0.008)[..., None],
        r * 1.0 + g * 0.15,
        0.74 - 0.06 * r + g * 0.01,
        0.88 + 0.12 * r,
        0.4,
    )


TODAS = dict(
    tierra=tierra,
    ladrillo=ladrillo,
    grava=grava,
    madera=madera,
    cemento=cemento,
    roca=roca,
    chapa=chapa,
    vidrio=vidrio,
    contrachapado=contrachapado,
    canto=canto,
    perforado=perforado,
    hormigon=hormigon,
    muro=muro,
    goma=goma,
)


def escribir(nombre, fn, sal):
    alb, alt, rug, ao, f = fn()
    guardar(f"{sal}/{nombre}_albedo.png", alb[..., 0], alb[..., 1], alb[..., 2])
    guardar_nra(f"{sal}/{nombre}_nra.png", alt, np.broadcast_to(rug, alt.shape), np.broadcast_to(ao, alt.shape), f)


if __name__ == "__main__":
    sal, *n = sys.argv[1:]
    os.makedirs(sal, exist_ok=True)
    for k in n or TODAS:
        escribir(k, TODAS[k], sal)
