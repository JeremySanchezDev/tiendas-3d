"""Hojas, pétalos y cortezas con detalle botánico: nervio central, laterales curvos, nervadura terciaria, red fina, relieve, brillo y luz que traspasa.
Cada celda se dibuja en milímetros reales y a la resolución que se pida; de ahí salen el atlas de la tienda y las texturas de cerca.
En cada celda: u de -1 a 1 (nervio central en 0) y v de 0 (base) a 1 (punta) por filas."""

import os, sys

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "comun"))
import numpy as np
from functools import lru_cache
from scipy.ndimage import gaussian_filter, map_coordinates, zoom
from PIL import Image
from malla import PERFILES
from ruido import azar, celular, espectral, suave
from tejido import tejer

f4 = np.float32

# ------------------------------------------------------------------ color: se mezcla en OKLab para que los verdes no se ensucien
_M1 = np.array(
    [
        [0.4122214708, 0.5363325363, 0.0514459929],
        [0.2119034982, 0.6806995451, 0.1073969566],
        [0.0883024619, 0.2817188376, 0.6299787005],
    ]
)
_M2 = np.array(
    [
        [0.2104542553, 0.7936177850, -0.0040720468],
        [1.9779984951, -2.4285922050, 0.4505937099],
        [0.0259040371, 0.7827717662, -0.8086757660],
    ]
)
_I1, _I2 = np.linalg.inv(_M1).astype(f4), np.linalg.inv(_M2).astype(f4)


def lab(r, g, b):
    c = np.array([r, g, b], float) / 255
    c = np.where(c < 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)
    return (_M2 @ np.cbrt(_M1 @ c)).astype(f4)


def a_srgb(x):
    c = np.clip((x @ _I2.T) ** 3 @ _I1.T, 0, 1)
    return np.where(c < 0.0031308, c * 12.92, 1.055 * np.maximum(c, 1e-8) ** (1 / 2.4) - 0.055)


def hacia(a, color, t):
    """Mezcla el lienzo hacia un color (o hacia otro lienzo) según una máscara 0..1."""
    return a + (color - a) * np.clip(t, 0, 1)[..., None]


# ------------------------------------------------------------------ teselas de ruido, muestreadas en milímetros
@lru_cache(None)
def tesela(n):
    N = 1024
    if n == "fino":
        return espectral(N, N, 0.8, 1).astype(f4)
    if n == "medio":
        return espectral(N, N, 1.7, 2).astype(f4)
    if n == "suave":
        return espectral(N, N, 2.9, 3, corte=2).astype(f4)
    if n == "fibra":
        return espectral(N, N, 1.2, 4, estirar=(1, 0.05)).astype(f4)  # vetas largas en y
    if n == "bandas":
        return espectral(N, N, 2.3, 5, corte=0.62, estirar=(0.10, 1)).astype(f4)  # vetas largas en x
    d1, d2, i = celular(N, N, dict(red=420, malla=1500, poro=1500, mota=300)[n], 6 + len(n))
    if n in ("red", "malla"):
        return np.exp(-(((d2 - d1) / (0.085 if n == "red" else 0.11)) ** 2)).astype(f4)
    r = azar(9).random(i.max() + 1)[i]
    return np.where(r > (0.55 if n == "mota" else 0.35), d1, 9).astype(f4)


def ver(n, x, y, mm, dx=0.0, dy=0.0, giro=0.0):
    """Valor de una tesela que mide `mm` milímetros, en los puntos (x, y)."""
    if giro:
        c, s = np.cos(giro), np.sin(giro)
        x, y = x * c - y * s, x * s + y * c
    k = 1024 / mm
    return map_coordinates(
        tesela(n),
        [(y * k + dy * 1024).astype(f4), (x * k + dx * 1024).astype(f4)],
        order=1,
        mode="grid-wrap",
        output=f4,
    )


class Lienzo:
    """Una celda: coordenadas de textura (U, V) y su sitio real en la hoja (x, y) en mm."""

    def __init__(s, W, H, largo, ancho, perfil="ovada", mapa=None, semilla=0):
        s.W, s.H, s.L, s.A, s.sem = W, H, largo, ancho, semilla
        v, u = np.mgrid[0:H, 0:W].astype(f4)
        s.U = (u + 0.5) / W * 2 - 1
        s.V = (v + 0.5) / H
        s.R = np.abs(s.U)
        s.lado = np.sign(s.U).astype(f4)
        w = np.maximum(PERFILES[perfil](s.V[:, 0].astype(float)), 0.06).astype(f4)[:, None] if perfil else 1.0
        s.w = w
        s.x, s.y = mapa(s.U, s.V) if mapa else (s.U * w * ancho / 2, s.V * largo)
        s.o = azar(semilla).random(40)
        s.k = 0

    def r(s, n, mm, giro=0.0, x=None, y=None):
        """Ruido con un desplazamiento distinto en cada llamada."""
        s.k += 2
        return ver(n, s.x if x is None else x, s.y if y is None else y, mm, s.o[s.k % 40], s.o[(s.k + 1) % 40], giro)

    def laterales(s, n, ang, curva=0.35, azaroso=0.16, base=None, f=None):
        """Nervios laterales: dist (mm al más cercano), fr (0..1 entre dos), i (tramo), sep (mm entre nervios). ang: grados con el nervio central en la base y en la punta."""
        a = np.radians(ang[0] + (ang[1] - ang[0]) * s.V)
        h = s.R * s.w * s.A / 2
        rel = h / (s.A / 2)
        f = s.V * s.L - h / np.tan(a) * (1 + curva * rel**1.6) if f is None else f
        r = azar(s.sem + 77)
        dist = np.empty_like(s.U)
        fr = np.empty_like(s.U)
        i = np.empty_like(s.U)
        sep = np.empty_like(s.U)
        for lado in (-1, 1):
            b = (
                np.array(base, float) * s.L
                if base is not None
                else (np.linspace(-0.42, 1.02, int(n * 1.44)) + r.normal(0, azaroso / n, int(n * 1.44))) * s.L
            )
            b = np.sort(b)
            m = s.lado == lado
            t = np.interp(f[m], b, np.arange(len(b)))
            k = np.floor(t).clip(0, len(b) - 2)
            e = np.diff(b)[k.astype(int)]
            q = t - k
            fr[m] = q
            i[m] = k + (lado > 0) * 100
            sep[m] = e
            dist[m] = np.minimum(q, 1 - q) * e * np.sin(a[m])
        return dist, fr, i, sep


def piel(c, x, inclina):
    """Escala una capa de microrrelieve para que su inclinación media sea la pedida (0.05 = piel lisa, 0.3 = corteza)."""
    dv, du = np.gradient(x)
    return x * (inclina / (np.sqrt(np.mean((du / (c.A * 0.82 / c.W)) ** 2 + (dv / (c.L / c.H)) ** 2)) + 1e-9))


def gota(d, w):
    return np.exp(-((d / np.maximum(w, 1e-4)) ** 2))


def inclinar(x, mx, my, m):
    """Como `piel`, para celdas sin lienzo: mx y my son los milímetros por píxel."""
    dv, du = np.gradient(x)
    return x * (m / (np.sqrt(np.mean((du / mx) ** 2 + (dv / my) ** 2)) + 1e-9))


def torneado(H, W, mm, sem, corto=2.4, largo=11.0):
    """Surcos suaves que deja la mano en el torno: aros a lo ancho de u que ondulan apenas al dar la vuelta."""
    r = azar(sem)
    u = (np.arange(W) / W * mm)[None]
    v = (np.arange(H) / H * 2 * np.pi)[:, None]
    y = np.zeros((H, W), f4)
    for p in np.geomspace(corto, largo, 8):
        y += (
            p**0.9
            * np.sin(
                2 * np.pi * u / (p * r.uniform(0.9, 1.1))
                + r.uniform(0, 6.3)
                + 0.8 * np.sin(v * r.integers(1, 3) + r.uniform(0, 6.3))
            )
        ).astype(f4)
    return y / y.std()


def generica(
    c,
    colores,
    n=10,
    ang=(58, 40),
    curva=0.35,
    w2=0.28,
    wm=1.0,
    terc=4.0,
    malla=0.0,
    bulto=0.5,
    bulto3=0.10,
    rug=0.40,
    trans=1.0,
    vena=0.55,
    margen=0.35,
    manchas=1.0,
    hundido=1.0,
    base=None,
    f=None,
    azaroso=0.16,
    micro=0.045,
):
    """Hoja pinnada completa. colores = (oscuro, claro, nervio). Devuelve lienzo OKLab, relieve en mm, rugosidad, oclusión y paso de luz, más las piezas por si hay que seguir."""
    osc, cla, ner = (lab(*k) for k in colores)
    dist, fr, i, sep = c.laterales(n, ang, curva, azaroso, base, f)
    h = c.R * c.w * c.A / 2
    esc = max(c.L, c.A)
    s1, s2, me, fi = (
        c.r("suave", esc * 1.5),
        c.r("suave", esc * 0.55),
        c.r("medio", esc * 0.35),
        c.r("fino", esc * 0.22),
    )
    lam = (
        np.broadcast_to(osc, (*c.U.shape, 3))
        + (cla - osc) * np.clip(0.48 + 0.20 * s1 + 0.13 * s2 + 0.07 * me, 0, 1)[..., None]
    )
    # entre nervios la lámina es más clara o más amarilla según el tramo
    tramo = azar(c.sem + 5).normal(0, 1, 400)[i.astype(int)]
    lam = lam + np.stack([0.006 * tramo + 0.005 * fi, 0 * fi, 0.003 * tramo + 0.0018 * s2], -1) * manchas
    w = w2 * (1 - 0.72 * c.R) * np.clip(sep / (c.L / n), 0.5, 1.3)
    lat = gota(dist, w) * suave(1.0, 0.82, c.R)
    halo = gota(dist, w * 4.5) * suave(1.0, 0.7, c.R)
    wc = wm * (1 - 0.80 * c.V)
    med = gota(np.maximum(np.abs(c.x) - wc * 0.45, 0), wc * 0.32)
    hm = gota(c.x, wc * 3.2)
    # terciarios: puentes casi perpendiculares entre laterales, cada tramo con su ritmo
    ter = np.zeros_like(c.U)
    bt = ter
    if terc:
        q = (h + 0.5 * sep * (fr - 0.5)) / terc + i * 0.37 + 0.22 * c.r("medio", esc * 0.30) + 0.10 * me
        d3 = np.abs(q - np.round(q))
        ter = gota(d3 * terc, w2 * 0.42) * suave(0, 0.10, c.R) * suave(1.0, 0.9, c.R)
        bt = np.sqrt(np.clip(4 * d3 * (1 - d3) - 0.0, 0, 1))
    red = c.r("red", malla * 21) if malla else ter * 0
    reb = c.r("malla", malla * 16) if malla else red
    lam = hacia(lam, ner, halo * 0.13 * vena + lat * vena + ter * vena * 0.42 + red * vena * 0.26 + reb * vena * 0.10)
    lam = hacia(lam, ner + np.array([0.05, -0.004, 0.006], f4), med * 0.92 + hm * 0.10)
    bo = suave(0.94, 0.995, c.R) * margen
    lam = hacia(lam, ner, bo)
    # señales de vida: puntitos secos y rastro de gotas
    pu = c.r("mota", esc * 0.75)
    sec = suave(0.075, 0.03, pu) * (c.r("suave", esc * 0.8) > 0.75)
    lam = hacia(lam, lab(112, 92, 52), sec * 0.55 * manchas)
    go = c.r("poro", esc * 0.9)
    polvo = suave(0.30, 0.24, go) * suave(0.17, 0.22, go) * suave(0.3, 1.4, s2)
    com = np.clip(4 * fr * (1 - fr), 0, 1) ** 0.9 * suave(0, 0.16, c.R) * suave(1.02, 0.82, c.R)
    alt = (
        bulto * com
        + bulto3 * bt * com
        - hundido * (lat * w2 * 0.55 + ter * w2 * 0.20 + med * wm * 0.42)
        - red * bulto3 * 0.55
        - reb * bulto3 * 0.22
        + piel(c, c.r("medio", esc * 0.16), micro)
        + piel(c, s2, 0.03)
    )
    ru = np.clip(rug + 0.05 * lat + 0.10 * med + 0.025 * fi + 0.03 * s2 + 0.09 * polvo + 0.08 * sec, 0.06, 1)
    ao = 1 - 0.30 * lat - 0.35 * gota(np.abs(c.x) - wc, wc * 0.5) * (1 - med) - 0.12 * ter - 0.10 * red
    tr = trans * np.clip(1 - 0.50 * lat - 0.75 * med - 0.20 * ter - 0.14 * red + 0.05 * s1, 0.04, 1)
    return (
        lam,
        alt,
        ru,
        ao,
        tr,
        dict(dist=dist, fr=fr, i=i, sep=sep, lat=lat, med=med, s1=s1, s2=s2, me=me, fi=fi, h=h, esc=esc),
    )


def nerv_ramas(c, centros, ang, r, abre, w, niveles=2):
    """Nervios en abanico que se bifurcan: distancia (en ángulo) a la rama más cercana. abre: separación de cada bifurcación."""
    m = np.zeros_like(c.U)
    for a0 in centros:
        for k in range(2**niveles):
            a = a0 + sum(
                (1 if k >> j & 1 else -1) * abre / 2.1**j * suave(0.28 + 0.26 * j, 0.72 + 0.20 * j, r)
                for j in range(niveles)
            )
            m = np.maximum(m, gota((ang - a) * r, w * (1 - 0.55 * r)))
    return m


def celda(nombre, W, H, sem, suelo=None):
    """(color sRGB, relieve mm, rugosidad, oclusión, paso de luz, mm por píxel en x e y)."""
    uno = np.ones((H, W), f4)
    C = lambda L, A, p="ovada", mapa=None: Lienzo(W, H, L, A, p, mapa, sem)
    fin = lambda c, lam, alt, ru, ao, tr, k=1.0: (a_srgb(lam), alt * k, ru, ao, tr, c.A * 0.82 / W, c.L / H)
    if nombre == "monstera":
        L, A = 180, 250
        ang = lambda v: 2.42 + (0.30 - 2.42) * v**0.92
        lar = lambda v: 225 * (0.40 + 0.24 * np.sin(np.pi * np.clip(v * 1.05 + 0.06, 0, 1)) - 0.13 * v**3)
        mapa = lambda u, v: (
            np.sign(u) * np.abs(u) * lar(v) * np.sin(ang(v)),
            v * L + np.abs(u) * lar(v) * np.cos(ang(v)),
        )
        c = Lienzo(W, H, L, A, None, mapa, sem)
        c.w = 1.0
        ce = [-0.02, 0.095, 0.19, 0.28, 0.37, 0.46, 0.55, 0.6475, 0.745, 0.8725, 1.02]
        f = (c.V - 0.028 * c.R**2 * suave(0.02, 0.2, c.V)) * L
        lam, alt, ru, ao, tr, p = generica(
            c,
            ((36, 73, 28), (57, 100, 36), (134, 160, 86)),
            base=ce,
            f=f,
            w2=0.80,
            wm=2.6,
            terc=11,
            malla=2.9,
            bulto=1.15,
            bulto3=0.10,
            rug=0.27,
            trans=0.9,
            vena=0.62,
            margen=0.5,
        )
        fuerte = np.round(p["i"] % 100 + p["fr"]) % 2 == 1
        lam = hacia(lam, lam - np.array([0.012, 0, 0], f4), p["lat"] * ~fuerte * 0.8)
        lam = hacia(lam, lab(94, 128, 52), gota(c.x, 16) * 0.22 + suave(0.25, 0, c.V) * 0.10)
        return fin(c, lam, alt, ru, ao, tr, 0.8)
    if nombre == "calathea":
        c = C(175, 160, "redonda")
        lam, alt, ru, ao, tr, p = generica(
            c,
            ((44, 84, 48), (62, 106, 60), (168, 190, 134)),
            n=11,
            ang=(64, 46),
            curva=0.42,
            w2=0.40,
            wm=2.1,
            terc=0,
            bulto=0.75,
            rug=0.40,
            vena=0.30,
            margen=0.15,
        )
        fibra = c.r("fibra", 26, 0, x=p["dist"] * 6 + p["i"] * 7, y=p["h"] * 0.9)
        fr = np.minimum(p["fr"], 1 - p["fr"]) + 0.012 * fibra + 0.010 * p["me"]
        pl = (
            suave(0.190, 0.255, fr)
            * suave(0.985, 0.90, c.R + 0.012 * fibra)
            * suave(0.010, 0.055, p["h"] / 80 + 0.006 * fibra)
        )
        pl2 = pl * np.clip(0.90 + 0.05 * p["s2"] + 0.035 * p["fi"] + 0.03 * fibra, 0, 1)
        lam = hacia(lam, lab(160, 186, 146), pl2 * 0.90)
        lam = hacia(lam, lab(104, 144, 96), gota(fr - 0.200, 0.045) * 0.5 * suave(0.98, 0.9, c.R))
        lam = hacia(lam, lab(190, 206, 152), p["med"] * 0.85)
        q = p["h"] * 0 + p["fr"] * p["sep"] / 1.15 + 0.06 * fibra
        es = np.abs(q - np.round(q)) * 2
        lam = lam + np.array([-0.012, 0, 0], f4) * ((1 - es) ** 3)[..., None]
        return fin(
            c, lam, alt + 0.045 * es - 0.2 * p["lat"], ru + 0.05 * pl - 0.03 * es, ao, tr * (0.75 + 0.25 * pl), 0.9
        )
    if nombre == "cuna":
        c = C(215, 74, "lanceolada")
        lam, alt, ru, ao, tr, p = generica(
            c,
            ((29, 68, 28), (47, 95, 38), (104, 138, 76)),
            n=19,
            ang=(52, 30),
            curva=0.8,
            w2=0.34,
            wm=1.7,
            terc=0,
            bulto=0.62,
            rug=0.25,
            vena=0.42,
            margen=0.12,
        )
        q = p["fr"] * 5 + 0.10 * p["me"]
        es = gota(np.abs(q - np.round(q)), 0.13) * suave(1, 0.8, c.R)
        lam = hacia(lam, lab(84, 126, 62), es * 0.20)
        return fin(c, lam, alt - 0.05 * es, ru, ao, tr * (1 - 0.10 * es), 1.0)
    if nombre == "helecho":
        c = C(40, 13, "eliptica")
        lam, alt, ru, ao, tr, p = generica(
            c,
            ((72, 124, 36), (110, 160, 56), (158, 188, 98)),
            n=13,
            ang=(58, 40),
            curva=0.2,
            w2=0.11,
            wm=0.42,
            terc=0,
            bulto=0.10,
            rug=0.55,
            vena=0.5,
        )
        q = np.abs(np.abs(p["fr"] - 0.5) - 0.25 * suave(0.25, 0.7, c.R))
        hor = gota(q * p["sep"], 0.10) * suave(0.2, 0.4, c.R)
        lam = hacia(lam, lab(146, 180, 88), hor * 0.32)
        return fin(c, lam, alt - 0.03 * hor, ru, ao, tr, 1.0)
    if nombre == "zamio":
        c = C(68, 30, "ovada")
        lam, alt, ru, ao, tr, p = generica(
            c,
            ((26, 62, 23), (45, 92, 33), (110, 146, 74)),
            n=7,
            ang=(34, 24),
            curva=0.5,
            w2=0.16,
            wm=0.62,
            terc=0,
            bulto=0.20,
            rug=0.17,
            vena=0.16,
            margen=0.30,
            hundido=0.6,
        )
        lam = hacia(lam, lab(92, 134, 50), suave(0.22, 0, c.V) * 0.45)
        return fin(c, lam, alt + 0.05 * p["s2"], ru, ao, tr * 0.75, 1.0)
    if nombre == "sansevieria":
        c = C(500, 60, "espada")
        fi, me, su = c.r("fino", 60), c.r("medio", 90), c.r("suave", 240)
        pelo = c.r("fibra", 42, x=c.U * 30, y=c.y)
        lam = (
            np.broadcast_to(lab(92, 120, 84), (H, W, 3))
            + (lab(128, 150, 108) - lab(92, 120, 84)) * np.clip(0.5 + 0.22 * su + 0.08 * me, 0, 1)[..., None]
        )
        zig = c.y + 2.6 * me + 1.8 * np.abs(((c.U * 30 / 7.5) % 1) - 0.5) * 4 + 1.4 * pelo
        b = ver("bandas", c.U * 30, zig, 170, 0.3, 0.7)
        b2 = ver("bandas", c.U * 30 + 9, zig * 1.03, 74, 0.1, 0.2)
        ba = suave(-0.10, 0.42, b + 0.35 * b2 + 0.07 * pelo)
        lam = hacia(lam, lab(38, 64, 42), ba * 0.84)
        lam = hacia(lam, lab(160, 178, 138), suave(0.5, 1.6, -b) * 0.22)
        mg = suave(0.735, 0.765, c.R + 0.010 * pelo + 0.006 * me)
        lam = hacia(lam, lab(207, 195, 108), mg)
        lam = hacia(lam, lab(150, 160, 82), mg * suave(0.6, 1.8, c.r("fibra", 18, x=c.U * 30, y=c.y * 0.5)) * 0.5)
        lam = lam + np.stack([0.007 * fi, 0 * fi, 0 * fi], -1)
        return fin(
            c,
            lam,
            piel(c, pelo, 0.05) + piel(c, me, 0.03) - 0.06 * mg,
            np.clip(0.36 + 0.05 * ba + 0.04 * su + 0.02 * fi, 0.1, 1),
            uno,
            uno * (0.30 + 0.35 * mg),
            1.0,
        )
    if nombre == "potus":
        mapa = lambda u, v: (
            np.sign(u) * np.abs(u) * 37 * PERFILES["ovada"](np.clip(v, 0, 1)) * np.sin(2.25 - 1.5 * v) * 1.12,
            v * 70 + np.abs(u) * 37 * PERFILES["ovada"](np.clip(v, 0, 1)) * np.cos(2.25 - 1.5 * v) * 1.15,
        )
        c = Lienzo(W, H, 88, 74, None, mapa, sem)
        c.w = 1.0
        f = (c.V - 0.05 * c.R**2) * 88
        lam, alt, ru, ao, tr, p = generica(
            c,
            ((44, 100, 32), (76, 134, 44), (146, 180, 84)),
            n=9,
            f=f,
            w2=0.22,
            wm=1.0,
            terc=0,
            malla=0,
            bulto=0.55,
            rug=0.24,
            vena=0.34,
            margen=0.25,
        )
        a, b = p["h"], c.V * 88 - p["h"] * 0.55
        v1 = (
            ver("suave", a * 0.42, b * 1.15, 150, 0.13, 0.58)
            + 0.55 * ver("suave", a * 0.5, b * 2.6, 110, 0.4, 0.1)
            + 0.16 * ver("medio", a * 0.35, b * 2.2, 60, 0.7, 0.3)
        )
        lado = np.where(c.U > 0, 0.28, -0.16)
        v1 = v1 + lado
        am = suave(0.62, 1.02, v1)
        cr = suave(1.02, 1.55, v1)
        lam = hacia(lam, lab(150, 178, 62), am * 0.72)
        lam = hacia(lam, lab(226, 224, 158), cr * 0.92)
        mo = suave(0.16, 0.07, c.r("mota", 34)) * suave(-0.5, 0.3, v1)
        lam = hacia(lam, lab(206, 210, 118), mo * 0.7)
        lam = hacia(lam, lab(176, 196, 112), p["med"] * 0.6)
        return fin(c, lam, alt, ru + 0.03 * cr, ao, tr * (0.85 + 0.15 * cr), 1.0)
    if nombre == "orquidea":
        c = C(190, 66, "eliptica")
        lam, alt, ru, ao, tr, p = generica(
            c,
            ((44, 86, 36), (69, 114, 48), (96, 134, 66)),
            n=5,
            ang=(14, 10),
            curva=0.2,
            w2=0.5,
            wm=1.2,
            terc=0,
            bulto=0.18,
            rug=0.30,
            trans=0.42,
            vena=0.10,
            margen=0.35,
            hundido=0.4,
        )
        fib = c.r("fibra", 60)
        lam = lam + np.stack([0.007 * fib, 0 * fib, 0.002 * fib], -1)
        return fin(c, lam, alt - 1.6 * gota(c.x, 3.4) + piel(c, fib, 0.02), ru, ao - 0.18 * gota(c.x, 2), tr, 1.0)
    if nombre == "geranio":
        mapa = lambda u, v: (v * 34 * np.sin(u * 2.86), v * 34 * np.cos(u * 2.86))
        c = Lienzo(W, H, 34, 107, None, mapa, sem)
        th = c.U * 2.86
        cen = np.linspace(-2.45, 2.45, 7)
        v1 = nerv_ramas(c, cen, th, c.V, 0.20, 0.018, 3)
        s1, s2, me, fi = c.r("suave", 60), c.r("suave", 22), c.r("medio", 14), c.r("fino", 9)
        red = c.r("red", 26)
        mal = c.r("malla", 14)
        lam = (
            np.broadcast_to(lab(78, 124, 48), (H, W, 3))
            + (lab(118, 162, 74) - lab(78, 124, 48)) * np.clip(0.5 + 0.2 * s1 + 0.12 * s2 + 0.05 * me, 0, 1)[..., None]
        )
        zo = gota(c.V - 0.60 - 0.045 * np.cos(th * 7) - 0.02 * s2, 0.105) * np.clip(0.8 + 0.12 * s2 + 0.1 * me, 0, 1)
        lam = hacia(lam, lab(66, 62, 38), zo * 0.60)
        lam = hacia(lam, lab(166, 192, 116), v1 * 0.62 + red * 0.16 + mal * 0.06)
        cer = np.abs(((th - cen[0]) / (cen[1] - cen[0]) + 0.5) % 1 - 0.5) * 2
        alt = (
            0.9 * (1 - cer) ** 0.0 * np.sqrt(np.clip(cer, 0, 1)) * suave(0, 0.3, c.V)
            - 0.14 * v1
            - 0.045 * red
            - 0.015 * mal
            + piel(c, s2, 0.05)
            + piel(c, me, 0.05)
        )
        pe = c.r("fino", 5)
        return (
            a_srgb(lam + np.stack([0.010 * fi, 0 * fi, 0 * fi], -1)),
            alt + piel(c, pe, 0.07),
            np.clip(0.70 + 0.05 * fi, 0, 1),
            1 - 0.3 * v1 - 0.12 * red,
            np.clip(1 - 0.45 * v1 - 0.12 * red - 0.25 * zo, 0.1, 1),
            107 * 0.55 / W,
            34 / H,
        )
    if nombre == "lavanda":
        c = C(36, 4.2, "eliptica")
        lam, alt, ru, ao, tr, p = generica(
            c,
            ((112, 134, 100), (154, 170, 138), (188, 198, 172)),
            n=4,
            ang=(22, 16),
            w2=0.06,
            wm=0.24,
            terc=0,
            bulto=0.03,
            rug=0.85,
            trans=0.6,
            vena=0.15,
            manchas=0.4,
        )
        pe = c.r("fibra", 5, 0.5) + c.r("fibra", 4, -0.6)
        lam = lam + np.stack([0.022 * pe, 0 * pe, 0 * pe], -1)
        lam = hacia(lam, lab(194, 202, 182), suave(0.72, 1, c.R) * 0.5)
        return fin(c, lam, alt + piel(c, pe, 0.10) - 0.06 * p["med"], ru, ao, tr, 1.0)
    if nombre in ("cantuta", "buganvilla", "albahaca", "hierbabuena"):
        op = dict(
            cantuta=(
                32,
                12.5,
                "eliptica",
                dict(
                    colores=((56, 94, 36), (90, 130, 54), (148, 174, 98)),
                    n=6,
                    ang=(46, 34),
                    w2=0.13,
                    wm=0.42,
                    terc=2.2,
                    malla=0.85,
                    bulto=0.22,
                    bulto3=0.05,
                    rug=0.44,
                ),
            ),
            buganvilla=(
                42,
                27,
                "ovada",
                dict(
                    colores=((50, 98, 34), (86, 136, 52), (148, 180, 96)),
                    n=6,
                    ang=(52, 36),
                    curva=0.5,
                    w2=0.17,
                    wm=0.55,
                    terc=3.0,
                    malla=1.2,
                    bulto=0.34,
                    bulto3=0.07,
                    rug=0.42,
                ),
            ),
            albahaca=(
                58,
                38,
                "ovada",
                dict(
                    colores=((74, 134, 32), (114, 172, 52), (164, 202, 98)),
                    n=6,
                    ang=(54, 36),
                    curva=0.6,
                    w2=0.24,
                    wm=0.80,
                    terc=4.2,
                    malla=1.9,
                    bulto=1.9,
                    bulto3=0.30,
                    rug=0.33,
                    vena=0.42,
                ),
            ),
            hierbabuena=(
                40,
                25,
                "ovada",
                dict(
                    colores=((50, 112, 40), (90, 152, 62), (150, 190, 110)),
                    n=8,
                    ang=(50, 38),
                    curva=0.4,
                    w2=0.20,
                    wm=0.60,
                    terc=2.4,
                    malla=1.25,
                    bulto=0.95,
                    bulto3=0.34,
                    rug=0.56,
                    vena=0.46,
                ),
            ),
        )[nombre]
        c = C(*op[:3])
        lam, alt, ru, ao, tr, p = generica(c, **op[3])
        if nombre == "hierbabuena":
            pe = c.r("fibra", 7, 0.7)
            lam = lam + np.stack([0.009 * pe, 0 * pe, 0 * pe], -1)
            alt = alt + piel(c, pe, 0.09)
        return fin(c, lam, alt, ru, ao, tr, 1.0)
    if nombre == "echeveria":
        c = C(64, 37, "espatula")
        s1, s2, me, fi = c.r("suave", 90), c.r("suave", 30), c.r("medio", 22), c.r("fino", 14)
        lam = (
            np.broadcast_to(lab(146, 178, 162), (H, W, 3))
            + (lab(182, 206, 190) - lab(146, 178, 162))
            * np.clip(0.5 + 0.2 * s1 + 0.16 * s2 + 0.06 * me, 0, 1)[..., None]
        )
        roz = suave(0.5, 1.3, c.r("medio", 40) + 0.5 * s2)
        lam = hacia(lam, lab(112, 148, 122), roz * 0.42)
        lam = hacia(lam, lab(124, 158, 128), suave(0.42, 0, c.V) * 0.55)
        pun = np.clip(
            suave(0.86, 0.985, c.V + 0.012 * s2) + suave(0.86, 0.995, c.R + 0.015 * s2) * suave(0.35, 0.9, c.V) * 0.75,
            0,
            1,
        )
        lam = hacia(lam, lab(208, 116, 126), pun * 0.80)
        lam = hacia(lam, lab(178, 62, 84), suave(0.955, 0.995, c.V) * 0.7)
        pol = c.r("fino", 6)
        lam = lam + np.stack([0.010 * pol + 0.006 * fi, 0 * fi, 0 * fi], -1)
        mo = suave(0.10, 0.05, c.r("mota", 60))
        lam = hacia(lam, lab(120, 128, 96), mo * 0.3)
        return fin(
            c,
            lam,
            piel(c, me, 0.04) + piel(c, pol, 0.05) + piel(c, s2, 0.05),
            np.clip(0.66 + 0.05 * fi - 0.22 * roz, 0.2, 1),
            uno,
            uno * 0.32,
            1.0,
        )
    if nombre == "sabila":
        c = C(300, 46, "sabila")
        s1, s2, me, fi = c.r("suave", 260), c.r("suave", 70), c.r("medio", 60), c.r("fino", 40)
        lam = (
            np.broadcast_to(lab(84, 124, 74), (H, W, 3))
            + (lab(124, 158, 104) - lab(84, 124, 74))
            * np.clip(0.48 + 0.2 * s1 + 0.12 * s2 + 0.06 * me, 0, 1)[..., None]
        )
        d = ver("mota", c.x, c.y * 0.42, 66, 0.2, 0.6)
        fil = suave(-0.3, 0.5, np.sin(c.y / 4.6 + 0.9 * s2))
        mo = suave(0.30, 0.20, d + 0.03 * fi) * fil * suave(1.0, 0.25, c.V)
        lam = hacia(lam, lab(206, 220, 188), mo * 0.78)
        lam = hacia(lam, lab(150, 176, 128), suave(0.6, 1, c.R) * 0.4)
        lam = hacia(lam, lab(152, 116, 82), suave(0.93, 1, c.V) * 0.6)
        fb = c.r("fibra", 50)
        return fin(
            c,
            lam + np.stack([0.006 * fb + 0.004 * fi, 0 * fb, 0 * fb], -1),
            piel(c, me, 0.05) + piel(c, fb, 0.04) + 0.05 * mo,
            np.clip(0.36 + 0.08 * mo + 0.05 * s2, 0.1, 1),
            uno,
            uno * 0.32,
            1.0,
        )
    if nombre in ("barril", "cereus"):
        ba = nombre == "barril"
        c = C(150 if ba else 400, 24 if ba else 28, None)
        s1, s2, me, fi = c.r("suave", 90), c.r("suave", 26), c.r("medio", 22), c.r("fino", 12)
        a, b = (lab(64, 104, 48), lab(102, 142, 74)) if ba else (lab(62, 110, 86), lab(108, 152, 122))
        lam = a + (b - a) * np.clip(0.45 + 0.2 * s1 + 0.13 * s2 + 0.07 * me, 0, 1)[..., None]
        lam = hacia(lam, lab(150, 172, 112), suave(0.20, 0, c.R) * 0.45)
        lam = hacia(lam, lab(34, 62, 34), suave(0.50, 1.0, c.R) * 0.55)
        lam = lam + np.stack([0.010 * fi, 0 * fi, 0 * fi], -1)
        po = suave(0.22, 0.12, c.r("poro", 12))
        lam = hacia(lam, lab(164, 184, 140), po * 0.22)
        alt = piel(c, me, 0.07) + piel(c, s2, 0.04)
        fel = 0 * c.U
        for j in range(9 if ba else 15):
            v0 = 1 - (0.22 + 0.74 * j / 8) if ba else 0.06 + 0.92 * j / 14
            dx, dy = c.x / (2.3 if ba else 1.9), (c.V - v0) * c.L / (3.6 if ba else 2.2)
            fel = np.maximum(fel, suave(1.12, 0.72, np.sqrt(dx * dx + dy * dy) + 0.10 * me))
        lam = hacia(lam, lab(204, 188, 146) + np.stack([0.05 * fi, 0 * fi, 0 * fi], -1), fel * 0.92)
        return fin(
            c,
            lam,
            alt + fel * 0.40 + piel(c, fi * fel, 0.10),
            np.clip(0.50 + 0.04 * fi + 0.4 * fel, 0.1, 1),
            1 - 0.38 * suave(0.55, 1, c.R),
            uno * 0.12,
            1.0,
        )
    if nombre == "romero":
        c = C(27, 3, "eliptica")
        lam, alt, ru, ao, tr, p = generica(
            c,
            ((46, 78, 38), (80, 112, 62), (128, 150, 104)),
            n=2,
            ang=(12, 8),
            w2=0.05,
            wm=0.22,
            terc=0,
            bulto=0.02,
            rug=0.46,
            trans=0.45,
            vena=0.05,
            manchas=0.5,
        )
        lam = hacia(lam, lab(190, 200, 178), suave(0.70, 0.98, c.R) * 0.72)
        return fin(c, lam, alt - 0.12 * p["med"], ru + 0.2 * suave(0.7, 1, c.R), ao - 0.2 * p["med"], tr, 1.6)
    if nombre == "espata":
        c = C(98, 62, "ovada")
        lam, alt, ru, ao, tr, p = generica(
            c,
            ((232, 234, 222), (245, 245, 238), (206, 218, 184)),
            n=15,
            ang=(26, 16),
            curva=0.9,
            w2=0.22,
            wm=1.1,
            terc=0,
            bulto=0.16,
            rug=0.42,
            trans=0.92,
            vena=0.42,
            margen=0.1,
            manchas=0.35,
        )
        lam = hacia(
            lam, lab(176, 204, 134), suave(0.26, 0, c.V) * 0.85 + suave(0.93, 1, c.V) * 0.7 + gota(c.x, 3.2) * 0.35
        )
        return fin(c, lam, alt, ru, ao, tr, 1.0)
    if nombre in ("petalo", "petalo_geranio"):
        orq = nombre == "petalo"
        c = C(50 if orq else 15, 44 if orq else 11, "redonda" if orq else "ovada")
        r = np.sqrt((c.x / c.A * 1.6) ** 2 + (c.y / c.L) ** 2 + 1e-6)
        an = np.arctan2(c.x, c.y + c.L * 0.06)
        v = (
            nerv_ramas(
                c,
                np.linspace(-1.15, 1.15, 9 if orq else 5),
                an,
                np.clip(r, 0, 1.2),
                0.16 if orq else 0.22,
                0.0085 if orq else 0.013,
                3,
            )
            * suave(1.0, 0.80, c.R)
            * suave(1.0, 0.84, c.V)
        )
        red = c.r("red", 34 if orq else 9) * suave(0.25, 0.6, r) * suave(1, 0.8, c.R)
        s1, s2, me, fi = c.r("suave", 60), c.r("suave", 22), c.r("medio", 15), c.r("fino", 9)
        lam = np.broadcast_to(lab(246, 243, 245), (H, W, 3)) + np.stack([0.010 * s2 + 0.006 * me, 0 * fi, 0 * fi], -1)
        lam = hacia(
            lam,
            lab(232, 176, 206) if orq else lab(228, 190, 196),
            v * (0.72 if orq else 0.55) + red * (0.20 if orq else 0.10),
        )
        lam = hacia(
            lam, lab(236, 196, 216) if orq else lab(206, 186, 186), suave(0.40, 0, c.V) * (0.62 if orq else 0.5)
        )
        lam = hacia(lam, lab(252, 250, 250), suave(0.86, 1, c.R) * 0.5)
        k = c.L / 50
        return fin(
            c,
            lam,
            k * (-0.07 * v - 0.02 * red) + piel(c, s2, 0.10) + piel(c, me, 0.05) + piel(c, fi, 0.035),
            np.clip(0.46 + 0.05 * fi, 0.1, 1),
            1 - 0.10 * v,
            uno * (0.96 - 0.16 * v),
            1.0,
        )
    if nombre == "labelo":
        c = C(24, 19, "ovada")
        s2, me, fi = c.r("suave", 12), c.r("medio", 8), c.r("fino", 5)
        lam = np.broadcast_to(lab(158, 24, 98), (H, W, 3)) + np.stack([0.014 * s2 + 0.010 * me, 0.004 * s2, 0 * s2], -1)
        am = suave(0.46, 0.18, c.V + 0.03 * s2)
        lam = hacia(lam, lab(238, 188, 58), am)
        an = np.arctan2(c.x, c.y + 3)
        ra = gota(np.abs((an * 7) % 1 - 0.5), 0.16) * suave(0.72, 0.25, c.V)
        lam = hacia(lam, lab(118, 14, 52), ra * 0.72)
        lam = hacia(lam, lab(222, 120, 176), suave(0.80, 1, c.R) * 0.6)
        return fin(
            c,
            lam,
            piel(c, s2, 0.12) + piel(c, me, 0.05) - 0.05 * ra,
            np.clip(0.34 + 0.04 * fi, 0.1, 1),
            1 - 0.1 * ra,
            uno * 0.55,
            1.0,
        )
    if nombre == "espiga":
        c = C(50, 38, None)
        fil, col = c.V * 11, (c.U * 0.5 + 0.5) * 7
        f0 = np.floor(fil)
        c2 = col + 0.5 * (f0 % 2)
        dx, dy = c2 % 1 - 0.5, fil % 1 - 0.42
        r = azar(sem).random((12, 9))[f0.astype(int) % 12, np.floor(c2).astype(int) % 9]
        fi, me = c.r("fino", 9), c.r("medio", 7)
        es = suave(0.62, 0.30, np.sqrt((dx * 1.2) ** 2 + (dy * 0.92) ** 2) + 0.02 * me)
        cos = np.abs(np.sin(dx * 24))
        lam = np.broadcast_to(lab(58, 52, 92), (H, W, 3))
        lam = hacia(
            lam,
            lab(128, 100, 184) + np.stack([0.05 * (r - 0.5) + 0.015 * fi, 0.01 * (r - 0.5), 0 * r], -1),
            es * (0.72 + 0.28 * cos),
        )
        bo = suave(0.17, 0.06, np.sqrt((dx * 1.1) ** 2 + ((dy + 0.16) * 0.9) ** 2) + 0.02 * me) * (r > 0.30)
        lam = hacia(lam, lab(178, 152, 226), bo)
        lam = hacia(lam, lab(104, 118, 118), suave(0.10, 0.42, dy) * es * 0.35)
        return fin(
            c,
            lam,
            es * 1.5 + bo * 0.8 + 0.10 * cos * es,
            np.clip(0.80 + 0.04 * fi, 0, 1),
            0.42 + 0.58 * es,
            uno * 0.4,
            1.0,
        )
    if nombre == "tubo_cantuta":
        c = C(60, 34, None)
        s2, me, fi = c.r("suave", 20), c.r("medio", 13), c.r("fino", 8)
        fb = c.r("fibra", 16)
        lam = np.broadcast_to(lab(196, 22, 46), (H, W, 3)) + np.stack(
            [0.012 * s2 + 0.012 * fb, 0.006 * s2, 0.004 * fb], -1
        )
        lam = hacia(lam, lab(240, 176, 46), suave(0.50, 0.10, c.V + 0.035 * s2 + 0.02 * fb))
        lam = hacia(lam, lab(222, 62, 78), suave(0.86, 1, c.V) * 0.5)
        q = (c.U * 5) % 1 - 0.5
        li = gota(q, 0.07)
        lam = hacia(lam, lab(150, 12, 34), li * 0.35 * suave(0.1, 0.5, c.V))
        return fin(
            c,
            lam,
            0.22 * np.abs(q) * 2 - 0.10 * li + piel(c, fb, 0.06),
            np.clip(0.36 + 0.03 * fi, 0.1, 1),
            1 - 0.15 * li,
            uno * 0.75,
            1.0,
        )
    if nombre == "bractea":
        c = C(31, 25, "ovada")
        lam, alt, ru, ao, tr, p = generica(
            c,
            ((236, 232, 234), (250, 248, 249), (206, 186, 196)),
            n=7,
            ang=(40, 28),
            curva=0.5,
            w2=0.13,
            wm=0.34,
            terc=2.6,
            malla=1.05,
            bulto=0.30,
            bulto3=0.10,
            rug=0.60,
            trans=1.0,
            vena=0.62,
            margen=0.2,
            manchas=0.4,
        )
        lam = hacia(lam, lab(214, 224, 188), suave(0.16, 0, c.V) * 0.5)
        return fin(c, lam, alt + piel(c, c.r("medio", 11), 0.12), ru, ao, tr, 1.0)
    if nombre == "tallo":
        c = C(220, 24, None)
        fb, fb2, s1, fi = c.r("fibra", 26), c.r("fibra", 11), c.r("suave", 120), c.r("fino", 14)
        lam = (
            lab(86, 118, 50)
            + (lab(138, 162, 86) - lab(86, 118, 50)) * np.clip(0.5 + 0.16 * fb + 0.16 * s1 + 0.05 * fi, 0, 1)[..., None]
        )
        le = suave(0.12, 0.06, ver("mota", c.x, c.y * 0.5, 40, 0.3, 0.1))
        lam = hacia(lam, lab(172, 168, 116), le * 0.45)
        return fin(
            c,
            lam,
            piel(c, fb, 0.10) + piel(c, fb2, 0.05) + 0.10 * le,
            np.clip(0.46 + 0.03 * fi, 0.1, 1),
            1 - 0.12 * suave(0.5, 1.6, -fb),
            uno * 0.28,
            1.0,
        )
    if nombre == "corteza":
        c = C(120, 40, None)
        fb, me, s1, fi = c.r("fibra", 46), c.r("medio", 40), c.r("suave", 70), c.r("fino", 16)
        d = fb + 0.55 * me
        gr = suave(-0.35, -1.2, d)
        lam = (
            lab(104, 84, 62)
            + (lab(150, 128, 102) - lab(104, 84, 62)) * np.clip(0.5 + 0.22 * d + 0.14 * s1 + 0.06 * fi, 0, 1)[..., None]
        )
        lam = hacia(lam, lab(50, 38, 27), gr * 0.85)
        lam = hacia(lam, lab(132, 140, 104), suave(0.8, 1.7, s1 + 0.5 * me) * 0.35)
        return fin(
            c,
            lam,
            piel(c, np.clip(d, -1.6, 1.6), 0.42) + piel(c, fi, 0.10),
            np.clip(0.88 + 0.03 * fi, 0, 1),
            1 - 0.5 * gr,
            uno * 0,
            1.0,
        )
    if nombre == "barro":  # v da la vuelta a la maceta (se repite), u es la altura
        G = espectral
        mx, my = 150 / W, 560 / H
        esc = (560 / 150) ** 0.5
        ma, me, gr = (
            G(H, W, 2.8, sem + 2, estirar=(1 / esc, 1)),
            G(H, W, 1.8, sem + 3, estirar=(1 / esc, 1)),
            G(H, W, 0.4, sem + 1),
        )
        to = torneado(H, W, 150, sem + 9)
        U = np.linspace(-1, 1, W)[None]
        lam = (
            lab(166, 90, 58)
            + (lab(204, 128, 90) - lab(166, 90, 58))
            * np.clip(0.5 + 0.20 * ma + 0.10 * me + 0.035 * gr + 0.03 * to, 0, 1)[..., None]
        )
        sal = suave(0.5, 1.7, ma * 0.6 + me * 0.5 + G(H, W, 1.1, sem + 5) * 0.22 - 0.5 * U)
        lam = hacia(lam, lab(222, 200, 184), sal * 0.50)
        hu = suave(0.6, 1.7, G(H, W, 2.6, sem + 7, estirar=(1 / esc, 1)) - 0.7 * U - 0.2)
        lam = hacia(lam, lab(124, 70, 48), hu * 0.32)
        d1, _, i = celular(H, W, 2600, sem + 8, my / mx)
        q = azar(3).random(2600)[i]
        po = suave(0.05 + 0.10 * q, 0.02 + 0.05 * q, d1) * (q > 0.66)
        lam = hacia(lam, lab(104, 56, 38), po * 0.55)
        arena = suave(1.5, 2.6, gr)
        lam = hacia(lam, lab(226, 176, 140), arena * 0.35)
        return (
            a_srgb(lam),
            inclinar(to, mx, my, 0.030)
            + inclinar(gaussian_filter(gr, 0.7), mx, my, 0.055)
            + inclinar(me, mx, my, 0.05)
            - 0.16 * po
            + 0.05 * sal,
            np.clip(0.86 + 0.05 * sal + 0.02 * gr, 0, 1),
            1 - 0.35 * po,
            uno * 0,
            mx,
            my,
        )
        sal = suave(0.45, 1.5, ma * 0.55 + me * 0.55 + G(H, W, 1.2, sem + 5) * 0.35 - 0.45 * U)
        lam = hacia(lam, lab(224, 204, 186), sal * 0.52)
        hu = suave(0.6, 1.7, G(H, W, 2.4, sem + 7) - 0.7 * U - 0.2)
        lam = hacia(lam, lab(118, 66, 44), hu * 0.35)
        d1, _, i = celular(H, W, 900, sem + 8)
        po = suave(0.10, 0.05, d1) * (azar(3).random(900)[i] > 0.55)
        lam = hacia(lam, lab(96, 50, 32), po * 0.7)
        return (
            a_srgb(lam),
            0.16 * to + 0.035 * gr - 0.30 * po + 0.05 * me,
            np.clip(0.86 + 0.05 * sal + 0.02 * gr, 0, 1),
            1 - 0.35 * po,
            uno * 0,
            150 / W,
            560 / H,
        )
    if nombre == "ceramica":
        G = espectral
        mx, my = 160 / W, 620 / H
        esc = (620 / 160) ** 0.5
        ma, me, gr = (
            G(H, W, 2.8, sem + 2, estirar=(1 / esc, 1)),
            G(H, W, 1.8, sem + 3, estirar=(1 / esc, 1)),
            G(H, W, 0.6, sem),
        )
        d1, _, i = celular(H, W, 3400, sem + 4, my / mx)
        q = azar(4).random(3400)[i]
        mo = suave(0.05 + 0.16 * q, 0.02 + 0.08 * q, d1 + 0.02 * me) * (q > 0.60)
        lam = lab(238, 235, 229) + np.stack([0.010 * ma + 0.004 * me, 0 * ma, 0.003 * ma], -1)
        lam = hacia(lam, lab(118, 102, 86), mo * (0.22 + 0.6 * (q > 0.86)))
        lam = hacia(lam, lab(222, 212, 196), suave(0.6, 2, ma + 0.3 * me) * 0.4)
        return (
            a_srgb(lam),
            inclinar(torneado(H, W, 160, sem + 6, 3.2, 16), mx, my, 0.016) + inclinar(me, mx, my, 0.018) - 0.04 * mo,
            np.clip(0.32 + 0.025 * ma + 0.20 * mo, 0.1, 1),
            uno,
            uno * 0,
            mx,
            my,
        )
    if nombre == "plastico":
        G = espectral
        gr, me = G(H, W, 0.5, sem), G(H, W, 1.8, sem + 1)
        U = np.linspace(-1, 1, W)[None]
        ra = G(H, W, 0.9, sem + 2, estirar=(1, 0.02))
        an = np.cos((U * 0.5 + 0.5) * np.pi * 2 * 26) * np.ones((H, 1))
        lam = lab(236, 236, 236) + np.stack([0.008 * me + 0.004 * gr, 0 * me, 0 * me], -1)
        pol = suave(0.6, 1.6, me)
        lam = hacia(lam, lab(214, 204, 188), pol * 0.25)
        return (
            a_srgb(lam),
            0.05 * an + 0.016 * gr,
            np.clip(0.44 + 0.02 * gr + 0.10 * pol + 0.05 * suave(1.2, 2, ra), 0.1, 1),
            uno,
            uno * 0,
            130 / W,
            420 / H,
        )
    # ------------------------------------------------------------ huerto andino
    if nombre == "hoja_papa":
        c = C(62, 40, "ovada")
        lam, alt, ru, ao, tr, p = generica(
            c,
            ((42, 84, 34), (74, 118, 50), (140, 166, 98)),
            n=6,
            ang=(56, 40),
            curva=0.5,
            w2=0.22,
            wm=0.95,
            terc=4.4,
            malla=1.9,
            bulto=1.0,
            bulto3=0.24,
            rug=0.52,
            vena=0.46,
        )
        pe = c.r("fibra", 9, 0.5)
        return fin(c, lam + np.stack([0.008 * pe, 0 * pe, 0 * pe], -1), alt + piel(c, pe, 0.07), ru, ao, tr, 1.0)
    if nombre == "papa_piel":  # clara: el color de cada variedad lo pone el vértice
        c = C(95, 120, None)
        s1, s2, me, fi = c.r("suave", 160), c.r("suave", 60), c.r("medio", 40), c.r("fino", 22)
        lam = np.broadcast_to(lab(222, 216, 208), (H, W, 3)) + np.stack(
            [0.030 * s2 + 0.020 * me + 0.010 * fi, 0.006 * s1, 0.010 * s2], -1
        )
        le = suave(0.10, 0.04, c.r("mota", 44))
        lam = hacia(lam, lab(150, 126, 98), le * 0.55)
        tie = suave(0.7, 1.7, c.r("medio", 70) + 0.6 * s1)
        lam = hacia(lam, lab(150, 122, 92), tie * 0.60)
        alt = piel(c, me, 0.07) + piel(c, fi, 0.05) + 0.25 * le
        oj = 0 * c.U
        r = azar(sem)
        for k in range(9):
            u0, v0 = (k * 0.618 * 2) % 2 - 1, 0.12 + 0.76 * ((k * 0.7549) % 1)
            dx = ((c.U - u0 + 1) % 2 - 1) * c.A / 2
            dy = (c.V - v0) * c.L
            cej = gota(dy - 1.6 + dx * dx * 0.035, 0.75) * suave(9, 5, np.abs(dx))
            hoy = gota(np.sqrt(dx**2 * 0.35 + (dy + 0.6) ** 2), 2.4)
            lam = hacia(lam, lab(128, 96, 80), hoy * 0.55 + cej * 0.35)
            alt = alt + 0.9 * cej - 1.1 * hoy
            oj = np.maximum(oj, hoy)
        return fin(c, lam, alt, np.clip(0.66 + 0.06 * fi * 0.5 + 0.16 * tie, 0.1, 1), 1 - 0.4 * oj, uno * 0.04, 1.0)
    if nombre == "hoja_maiz":
        c = C(640, 74, None)
        s1, s2, me, fi = c.r("suave", 420), c.r("suave", 130), c.r("medio", 90), c.r("fino", 40)
        fb = c.r("fibra", 60)
        q = c.x / 3.1 + 0.02 * me
        ner = gota(np.abs(q - np.round(q)) * 3.1, 0.30)
        q2 = c.x / 0.78
        fino = gota(np.abs(q2 - np.round(q2)) * 0.78, 0.16)
        lam = (
            lab(48, 94, 34)
            + (lab(86, 138, 50) - lab(48, 94, 34)) * np.clip(0.5 + 0.18 * s1 + 0.12 * s2 + 0.08 * fb, 0, 1)[..., None]
        )
        lam = hacia(lam, lab(128, 164, 82), ner * 0.34 + fino * 0.13)
        mw = 4.6 * (1 - 0.75 * c.V) + 0.7
        med = suave(mw, mw * 0.55, np.abs(c.x))
        lam = hacia(lam, lab(196, 212, 162), med * 0.86)
        lam = hacia(lam, lab(120, 74, 92), suave(0.93, 1, c.R) * 0.35)
        lam = hacia(lam, lab(196, 172, 104), suave(0.90, 1, c.V + 0.02 * s2) * 0.75)
        return fin(
            c,
            lam + np.stack([0.006 * fi, 0 * fi, 0 * fi], -1),
            -0.14 * ner - 0.04 * fino - 0.9 * med + piel(c, me, 0.03),
            np.clip(0.46 + 0.03 * fi, 0.1, 1),
            1 - 0.15 * ner - 0.1 * med,
            np.clip(0.95 - 0.3 * ner - 0.55 * med, 0.05, 1),
            1.0,
        )
    if nombre == "panca":
        c = C(210, 90, None)
        s1, me, fi = c.r("suave", 160), c.r("medio", 60), c.r("fino", 30)
        fb, fb2 = c.r("fibra", 60), c.r("fibra", 22)
        q = c.x / 4.2 + 0.05 * me
        ner = gota(np.abs(q - np.round(q)) * 4.2, 0.55)
        lam = (
            lab(152, 172, 92)
            + (lab(204, 206, 146) - lab(152, 172, 92)) * np.clip(0.5 + 0.2 * s1 + 0.14 * fb, 0, 1)[..., None]
        )
        mo = suave(0.1, 1.3, fb + 0.6 * s1 + 1.2 * (c.V - 0.55))
        lam = hacia(lam, lab(112, 46, 84), mo * 0.62)
        lam = hacia(lam, lab(196, 176, 128), suave(0.84, 1, c.V + 0.02 * me) * 0.85)
        return fin(
            c,
            lam + np.stack([0.010 * fi, 0 * fi, 0 * fi], -1),
            0.30 * ner + piel(c, fb2, 0.08),
            np.clip(0.62 + 0.04 * fi, 0.1, 1),
            1 - 0.2 * (1 - ner) * 0.5,
            uno * 0.55,
            1.0,
        )
    if nombre == "mazorca":  # u da la vuelta (12 hileras), v a lo largo (30 granos)
        c = C(165, 150, None)
        fx, fy = (c.U * 0.5 + 0.5) * 12, c.V * 30
        i = np.floor(fx)
        fy = fy + 0.5 * (i % 2)
        j = np.floor(fy)
        r = azar(sem).random((31, 12, 3))[j.astype(int) % 31, i.astype(int) % 12]
        u, v = fx % 1 - 0.5, fy % 1 - 0.5
        d = (np.abs(u * 2.02) ** 3.2 + np.abs(v * 2.04) ** 3.0) ** (1 / 3.1)
        g = suave(1.02, 0.86, d)
        s2, fi = c.r("suave", 50), c.r("fino", 20)
        lam = np.broadcast_to(lab(66, 32, 40), (H, W, 3))
        gr = (
            lab(50, 16, 52) + (lab(94, 38, 86) - lab(50, 16, 52)) * np.clip(r[..., 0] * 0.8 + 0.1 * s2, 0, 1)[..., None]
        )
        gr = hacia(gr, lab(24, 10, 34), (r[..., 1] > 0.72) * 0.7)
        gr = hacia(gr, lab(168, 96, 128), suave(0.42, 0.10, np.sqrt((u * 1.6) ** 2 + (v * 2.2 + 0.55) ** 2)) * 0.35)
        lam = hacia(lam, gr + np.stack([0.004 * fi, 0 * fi, 0 * fi], -1), g)
        lam = hacia(lam, lab(200, 176, 150), suave(0.10, 0, c.V) * 0.5)
        return fin(
            c,
            lam,
            np.sqrt(np.clip(1 - np.clip(d, 0, 1) ** 2.4, 0, 1)) * 2.1 + 0.1 * r[..., 2],
            np.clip(0.24 + 0.1 * r[..., 2] + 0.5 * (1 - g), 0.1, 1),
            0.35 + 0.65 * suave(1.05, 0.5, d),
            uno * 0.08,
            1.0,
        )
    if nombre == "hoja_quinua":
        c = C(56, 44, "ovada")
        lam, alt, ru, ao, tr, p = generica(
            c,
            ((70, 114, 54), (112, 152, 78), (182, 202, 146)),
            n=5,
            ang=(44, 34),
            curva=0.3,
            w2=0.20,
            wm=0.8,
            terc=4.6,
            malla=1.8,
            bulto=0.45,
            bulto3=0.09,
            rug=0.60,
            vena=0.5,
        )
        po = suave(0.2, 1.5, c.r("fino", 14)) * suave(0.75, 0.1, c.V)
        lam = hacia(lam, lab(216, 206, 206), po * 0.42)
        lam = hacia(lam, lab(176, 86, 110), suave(0.80, 1, c.R) * suave(0.5, 1.4, p["s1"] + 0.6) * 0.55)
        return fin(c, lam, alt, ru + 0.1 * po, ao, tr, 1.0)
    if nombre == "quinua_grano":  # claro: rojo, rosado o dorado lo pone el vértice
        c = C(34, 34, None)
        d1, d2, i = celular(H, W, 760, sem)
        r = azar(sem).random((760, 3))[i]
        g = suave(0.62, 0.38, d1)
        fi = c.r("fino", 9)
        lam = np.broadcast_to(lab(166, 146, 138), (H, W, 3))
        gr = lab(214, 202, 194) + (lab(248, 240, 232) - lab(214, 202, 194)) * r[..., 0][..., None]
        gr = gr + np.stack([0 * d1, 0.018 * (r[..., 1] - 0.5), 0.03 * (r[..., 2] - 0.5)], -1)
        gr = hacia(gr, lab(236, 226, 190), (r[..., 1] > 0.82) * 0.6)
        lam = hacia(lam, gr, g)
        return fin(
            c,
            lam,
            0.75 * np.sqrt(np.clip(1 - (d1 / 0.62) ** 2, 0, 1)) + piel(c, fi, 0.05),
            np.clip(0.62 + 0.04 * fi, 0.1, 1),
            0.55 + 0.45 * g,
            uno * 0.25,
            1.0,
        )
    if nombre == "hoja_aji":
        c = C(96, 46, "ovada")
        lam, alt, ru, ao, tr, p = generica(
            c,
            ((40, 92, 32), (70, 128, 44), (150, 184, 96)),
            n=6,
            ang=(50, 36),
            curva=0.55,
            w2=0.24,
            wm=1.0,
            terc=5.4,
            malla=2.3,
            bulto=0.55,
            bulto3=0.09,
            rug=0.32,
            vena=0.42,
        )
        return fin(c, lam, alt, ru, ao, tr, 1.0)
    if nombre == "aji_piel":  # clara: verde, amarillo o naranja lo pone el vértice
        c = C(115, 62, None)
        s1, s2, fi, fb = c.r("suave", 120), c.r("suave", 40), c.r("fino", 24), c.r("fibra", 60)
        lam = np.broadcast_to(lab(244, 238, 230), (H, W, 3)) + np.stack([0.014 * s1 + 0.010 * fb, 0 * s1, 0 * s1], -1)
        le = suave(0.05, 0.02, c.r("mota", 46))
        lam = hacia(lam, lab(206, 186, 150), le * 0.5)
        return fin(
            c,
            lam,
            piel(c, s2, 0.05) + piel(c, fb, 0.03),
            np.clip(0.17 + 0.02 * s2 + 0.015 * fi, 0.06, 1),
            uno,
            uno * 0.22,
            1.0,
        )
    if nombre == "mimbre":
        c = C(430, 785, None)
        nx, ny, rw, rs = 30, 94, 2.35, 2.5
        fx, fy = (c.U * 0.5 + 0.5) * nx, c.V * ny
        j = np.floor(fy).astype(int) % ny
        r = azar(sem).random((ny, 4))
        yr = fy % 1 * 2 - 1
        dx = (fx % 1 - 0.5) * 785 / nx  # u da la vuelta a la canasta; v sube por la pared
        fa = np.cos(np.pi * (fx - 0.5) + np.pi * j)
        fa = np.sign(fa) * np.abs(fa) ** 0.8
        zt = rw * (0.86 + 0.2 * r[j, 0]) * np.sqrt(np.clip(1 - yr**2, 0, 1)) + 2.3 * fa
        ip = np.floor(fx).astype(int) % nx
        zp = np.where(np.abs(dx) < rs, np.sqrt(np.clip(rs**2 - dx**2, 0, None)) - 0.1, -9)
        pal = zp > zt
        z = np.maximum(np.maximum(zt, zp), -1.6)
        fb, fv, me, fi = c.r("bandas", 60), c.r("fibra", 40), c.r("medio", 90), c.r("fino", 24)
        lam = (
            lab(158, 112, 62)
            + (lab(214, 172, 112) - lab(158, 112, 62))
            * np.clip(0.5 + 0.75 * (r[j, 1] - 0.5) + 0.16 * fb + 0.10 * me, 0, 1)[..., None]
        )
        lam = hacia(lam, lab(118, 78, 44), (r[j, 2] > 0.86) * 0.55)
        lp = (
            lab(140, 98, 56)
            + (lab(188, 144, 92) - lab(140, 98, 56))
            * np.clip(0.5 + 0.18 * fv + 0.5 * (azar(sem + 1).random(nx)[ip] - 0.5), 0, 1)[..., None]
        )
        lam = np.where(pal[..., None], lp, lam)
        ao = np.clip(0.22 + 0.80 * (z + 1.4) / 4.6, 0.18, 1)
        lam = hacia(lam, lab(66, 42, 24), (1 - ao) * 0.62)
        return fin(
            c,
            lam,
            z * 0.55 + piel(c, np.where(pal, fv, fb), 0.05),
            np.clip(0.56 + 0.03 * fi + 0.06 * (1 - ao), 0.1, 1),
            ao,
            uno * 0,
            1.0,
        )
    if (
        nombre == "chulucanas"
    ):  # u sube por la maceta, v da la vuelta: barro negro bruñido con peces, triángulos y grecas en crema
        c = C(616, 172, None)
        G = espectral
        mx, my = 172 / W, 616 / H
        s2, me, fi = G(H, W, 2.8, sem, estirar=(0.5, 1)), G(H, W, 1.8, sem + 1, estirar=(0.5, 1)), G(H, W, 0.6, sem + 2)
        h = (c.U * 0.5 + 0.5) * 172 + 0.45 * G(H, W, 3.4, sem + 4, estirar=(0.5, 1))
        vu = c.V * 616 + 0.7 * G(H, W, 3.4, sem + 3)
        aa = lambda d: np.clip(0.5 - d / 0.55, 0, 1)
        crema = np.zeros((H, W), f4)
        ocre = np.zeros((H, W), f4)
        for y0, gr in ((27, 1.3), (61, 1.0), (118, 1.0), (149, 1.3)):
            crema = np.maximum(crema, aa(np.abs(h - y0) - gr))
        n = 28
        t = np.abs((vu / 616 * n) % 1 * 2 - 1)
        y = (h - 31) / 26
        ocre = np.maximum(ocre, aa(np.maximum(y - (1 - t), -y) * 14))
        ocre = ocre * (1 - aa(np.maximum(y - (0.55 - t), 0.10 - y) * 14))
        n = 7
        q = vu / 616 * n
        fx = (q % 1 - 0.5) * 616 / n
        fy = h - 89.5
        cu = np.hypot((fx + 5) / 25, fy / (12.5 + 0.06 * fx))
        pez = aa((cu - 1) * 12)
        cola = aa(np.maximum(np.abs(fy) - (fx - 14) * 0.82, fx - 35)) * (fx > 14)
        ale = aa(
            np.maximum(np.abs(fx + 4 - (np.abs(fy) - 12) * 0.5) - 7 + (np.abs(fy) - 12) * 0.9, np.abs(fy) - 20)
        ) * (np.abs(fy) > 11.5)
        cue = np.maximum(np.maximum(pez, cola), ale)
        neg = np.maximum(aa(np.abs(np.hypot(fx + 20, fy - 2) - 4.2) - 0.8), aa(np.hypot(fx + 20, fy - 2) - 1.5))
        neg = np.maximum(neg, aa(np.abs(fx + 11.5 + 0.035 * fy**2) - 0.8) * pez)
        for k in range(4):
            neg = np.maximum(
                neg, aa(np.abs(np.abs(fy) + (fx - (k * 7 - 4)) * 0.9 - 6) - 0.75) * (np.abs(fy) < 6.4) * (fx > -9) * pez
            )
        neg = np.maximum(neg, aa(np.abs(np.abs(fy) - (fx - 14) * 0.42) - 0.7) * (fx > 19) * cola)
        crema = np.maximum(crema, cue * (1 - neg))
        pu = np.hypot((q + 0.5) % 1 * 616 / n - 616 / n / 2, np.abs(fy) - 10.5)
        ocre = np.maximum(ocre, aa(pu - 2.6))
        n = 20
        g = np.array(
            [
                list(map(int, f))
                for f in (
                    "00000000000",
                    "11111111110",
                    "10000000010",
                    "10111111010",
                    "10100001010",
                    "10100001010",
                    "10111001010",
                    "10000001010",
                    "11111111010",
                )
            ]
        )
        gx, gy = np.floor(vu / 616 * n * 11).astype(int) % 11, np.clip(((h - 122) / 24 * 9), 0, 8.99).astype(int)
        crema = np.maximum(crema, gaussian_filter((g[gy, gx] * ((h > 122) & (h < 146))).astype(f4), 0.7))
        lam = lab(40, 29, 25) + np.stack([0.030 * s2 + 0.012 * me, 0.006 * s2, 0.008 * s2], -1)
        lam = hacia(lam, lab(92, 48, 30), suave(0.5, 1.8, s2) * 0.35)
        lam = hacia(lam, lab(176, 96, 52) + np.stack([0.018 * me, 0 * me, 0 * me], -1), ocre * 0.95)
        lam = hacia(lam, lab(226, 202, 164) + np.stack([0.016 * s2 + 0.010 * me, 0 * me, 0.006 * s2], -1), crema * 0.96)
        pin = np.maximum(crema, ocre)
        return (
            a_srgb(lam),
            inclinar(torneado(H, W, 172, sem + 5, 3, 14), mx, my, 0.014)
            + inclinar(me, mx, my, 0.016)
            + 0.05 * gaussian_filter(pin, 0.8),
            np.clip(0.30 + 0.16 * pin + 0.02 * fi, 0.1, 1),
            uno,
            uno * 0,
            mx,
            my,
        )
    if nombre.startswith(
        "torito"
    ):  # vista de costado del torito: x a lo largo (u), alto (v); las dos caras usan la misma pintura
        X0, X1, Y0, Y1 = -0.100, 0.142, -0.012, 0.200
        v, u = np.mgrid[0:H, 0:W].astype(f4)
        G = espectral
        me, fi, s2 = G(H, W, 2.0, sem), G(H, W, 0.5, sem + 1), G(H, W, 2.8, sem + 2)
        x = X0 + (u + 0.5) / W * (X1 - X0) + 0.0006 * G(H, W, 3.4, sem + 4)
        y = Y0 + (v + 0.5) / H * (Y1 - Y0) + 0.0006 * G(H, W, 3.4, sem + 3)
        g = (X1 - X0) / W * 1.3
        base, linea, extra, punto = [
            ((236, 222, 190), (112, 42, 24), (46, 94, 56), (206, 112, 34)),
            ((164, 36, 28), (242, 230, 198), (232, 168, 48), (34, 74, 84)),
        ][nombre.endswith("2")]
        L = [np.broadcast_to(lab(*base), (H, W, 3)) + np.stack([0.012 * s2 + 0.008 * me, 0.003 * s2, 0.006 * s2], -1)]
        tapa = np.zeros((H, W), f4)

        def pinta(m, c):
            nonlocal tapa
            m = np.clip(m, 0, 1)
            L[0] = hacia(L[0], lab(*c), m * (0.94 + 0.04 * np.clip(me, -1, 1)))
            tapa = np.maximum(tapa, m)

        tr = lambda d, w: np.clip(0.5 - (d - w) / g, 0, 1)
        rr = lambda a, b, t: np.clip((t - a) / (b - a), 0, 1)

        def espiral(cx, cy, R, s=1, w=0.0015):
            dx, dy = (x - cx) * s, y - cy
            r = np.hypot(dx, dy)
            p = R / 2.3
            f = r - p * (np.arctan2(dy, dx) / (2 * np.pi))
            pinta(tr(np.abs(f - np.round(f / p) * p), w) * tr(r, R), linea)

        espiral(-0.037, 0.083, 0.023)
        espiral(0.012, 0.077, 0.020, -1)
        espiral(0.047, 0.094, 0.0145)
        for cx in np.arange(-0.066, 0.040, 0.0118):
            pinta(tr(np.hypot(x - cx, y - (0.0575 + 0.003 * np.sin(cx * 80))), 0.0024), punto)
        for xs, w, c in (
            (-0.0215, 0.0016, extra),
            (-0.0165, 0.0007, linea),
            (0.0005, 0.0016, extra),
            (-0.0045, 0.0007, linea),
        ):
            pinta(tr(np.abs(x - xs - 1.6 * (y - 0.1) ** 2), w) * rr(0.088, 0.0885, y) * (x < 0.03), c)
        for k in range(4):
            pinta(tr(np.abs(x + 0.0105) + np.abs(y - 0.098 - k * 0.0068) * 1.1, 0.0024) * (y < 0.122), punto)
        d = np.abs(np.hypot(x - 0.060, y - 0.112) - 0.0235)
        pinta(tr(d, 0.0014) * (y < 0.130), extra)
        pinta(tr(np.abs(np.hypot(x - 0.060, y - 0.112) - 0.0275), 0.0006) * (y < 0.130), linea)
        for k in range(6):
            a = k * 1.0472
            pinta(tr(np.hypot((x - 0.070 - 0.0060 * np.cos(a)), (y - 0.101 - 0.0060 * np.sin(a))), 0.0026), extra)
        pinta(tr(np.hypot(x - 0.070, y - 0.101), 0.0024), punto)
        pinta(tr(y, 0.0135), linea)
        pinta(tr(np.abs(y - 0.0185), 0.0009), extra)
        pinta(rr(0.168, 0.1695, y) * (x > 0.07), (44, 28, 22))
        pinta(tr(np.abs(y - 0.1575), 0.0007) * (x > 0.078) * (x < 0.095), extra)
        pinta(tr(np.hypot(x - 0.100, y - 0.147), 0.0066), (248, 243, 230))
        pinta(tr(np.abs(np.hypot(x - 0.100, y - 0.147) - 0.0070), 0.0007), (40, 26, 22))
        pinta(tr(np.hypot(x - 0.1010, y - 0.1472), 0.0034), (16, 13, 14))
        pinta(tr(np.hypot(x - 0.1022, y - 0.1486), 0.0009), (250, 250, 248))
        pinta(rr(0.1195, 0.1200, x) * (y < 0.131), (188, 40, 32))
        pinta(tr(np.hypot(x - 0.1215, y - 0.1345), 0.0014), (60, 34, 26))
        pinta(rr(0.129, 0.1295, y) * (x > -0.060) * (x < -0.030), (52, 28, 20))
        lam = L[0]
        ba = suave(0.9, 2.0, s2 + 0.4 * me)
        lam = hacia(lam, lab(150, 92, 62), ba * 0.22)
        mx, my = 242 / W, 212 / H
        return (
            a_srgb(lam),
            0.06 * gaussian_filter(tapa, 0.8)
            + inclinar(me, mx, my, 0.03)
            + inclinar(gaussian_filter(fi, 0.8), mx, my, 0.02),
            np.clip(0.36 - 0.08 * tapa + 0.03 * fi + 0.2 * ba, 0.1, 1),
            uno,
            uno * 0,
            mx,
            my,
        )
    if nombre == "aguayo":
        col, h, ao = tejer(W, H, 86, 96, 3)
        return col, h * 0.9, uno * 0.92, ao, uno * 0, 230 / W, 256 / H
    if nombre == "tierra":
        A = np.asarray(Image.open(suelo + "_albedo.png"), f4) / 255
        N = np.asarray(Image.open(suelo + "_nra.png"), f4) / 255
        n = A.shape[0]
        lado = 240.0
        alto = 240.0
        ix = (np.arange(W) / W * n * 0.5).astype(int) % n
        iy = (np.arange(H) / H * n).astype(int) % n
        return A[iy][:, ix, :3], None, N[iy][:, ix, 2], N[iy][:, ix, 3], uno * 0, N[iy][:, ix, :2] * 2 - 1, 0
    if nombre == "hoja_hortensia":  # ovada, gruesa y con el borde en sierra
        c = C(132, 88, "ovada")
        lam, alt, ru, ao, tr, p = generica(
            c,
            ((40, 84, 34), (72, 122, 50), (150, 180, 108)),
            n=8,
            ang=(58, 38),
            curva=0.55,
            w2=0.25,
            wm=1.25,
            terc=4.8,
            malla=2.2,
            bulto=1.05,
            bulto3=0.24,
            rug=0.36,
            vena=0.50,
            margen=0.18,
        )
        di = np.abs(((c.V * 27 + 0.35 * c.R) % 1) - 0.5) * 2
        bo = suave(0.90, 0.985, c.R + 0.05 * di)
        lam = hacia(lam, lab(126, 156, 78), bo * 0.55)
        lam = hacia(lam, lab(96, 60, 52), suave(0.985, 1.0, c.R) * suave(0.7, 1, di) * 0.35)
        return fin(c, lam, alt - 0.10 * bo, ru, ao, tr * 0.92, 1.0)
    if nombre == "sepalo":  # flor de hortensia: casi blanca, el azul o el rosa lo pone el vértice
        c = C(19, 19, "redonda")
        lam, alt, ru, ao, tr, p = generica(
            c,
            ((232, 231, 236), (250, 249, 252), (188, 184, 202)),
            n=5,
            ang=(40, 24),
            curva=0.6,
            w2=0.10,
            wm=0.26,
            terc=2.0,
            malla=0.72,
            bulto=0.24,
            bulto3=0.07,
            rug=0.58,
            trans=1.0,
            vena=0.46,
            margen=0.10,
            manchas=0.08,
        )
        lam = hacia(lam, lab(252, 252, 250), suave(0.55, 0.05, c.V) * 0.45)
        return fin(c, lam, alt + piel(c, c.r("medio", 8), 0.08), ru, ao, tr, 1.0)
    if nombre == "cana":  # un entrenudo de carrizo: arriba el nudo, abajo la cera clara
        c = C(280, 94, None)
        fb, fb2, s1, me, fi = (
            c.r("fibra", 34, y=c.y * 0.22),
            c.r("fibra", 13, y=c.y * 0.3),
            c.r("suave", 170),
            c.r("medio", 60),
            c.r("fino", 24),
        )
        y = c.y + 0.8 * me
        lam = (
            lab(178, 136, 76)
            + (lab(226, 194, 130) - lab(178, 136, 76))
            * np.clip(0.55 + 0.22 * fb + 0.10 * fb2 + 0.12 * s1 + 0.04 * me, 0, 1)[..., None]
        )
        nudo = gota(y - 5, 2.6)
        ra = suave(7, 10, y) * suave(34, 14, y)
        ba = suave(244, 279, y)
        lam = hacia(lam, lab(112, 78, 44), nudo * 0.75)
        lam = hacia(lam, lab(236, 222, 188), ra * 0.42)
        lam = hacia(lam, lab(136, 96, 54), ba * 0.55)
        le = suave(0.10, 0.04, c.r("mota", 64))
        lam = hacia(lam, lab(104, 72, 42), le * 0.55)
        return fin(
            c,
            lam + np.stack([0.008 * fb2 + 0.005 * fi, 0 * fi, 0 * fi], -1),
            1.1 * gota(y - 6, 3.4) - 0.6 * gota(y - 1.6, 1.3) + piel(c, fb, 0.05) + piel(c, fb2, 0.035),
            np.clip(0.36 + 0.04 * fb2 + 0.22 * nudo + 0.10 * ra + 0.02 * fi, 0.1, 1),
            1 - 0.35 * gota(y - 1.8, 1.8),
            uno * 0,
            1.0,
        )
    if nombre == "mate":  # calabaza seca y pulida por el uso; clara sirve también de cuero
        G = espectral
        mx, my = 230 / W, 230 / H
        ma, me, fi, ve = (
            G(H, W, 2.7, sem),
            G(H, W, 1.8, sem + 1),
            G(H, W, 0.8, sem + 2),
            G(H, W, 1.5, sem + 3, estirar=(1, 0.16)),
        )
        d1, _, i = celular(H, W, 900, sem + 4, my / mx)
        q = azar(4).random(900)[i]
        mo = suave(0.10 + 0.10 * q, 0.03, d1 + 0.012 * fi) * (q > 0.74)
        lam = (
            lab(170, 112, 56)
            + (lab(216, 164, 96) - lab(170, 112, 56))
            * np.clip(0.52 + 0.20 * ma + 0.10 * me + 0.07 * ve, 0, 1)[..., None]
        )
        lam = hacia(lam, lab(112, 68, 34), suave(0.7, 2.0, me - 0.4 * ma) * 0.45 + mo * 0.5)
        lam = lam + np.stack([0.006 * fi, 0 * fi, 0 * fi], -1)
        return (
            a_srgb(lam),
            inclinar(me, mx, my, 0.035) + inclinar(fi, mx, my, 0.02) - 0.05 * mo,
            np.clip(0.30 + 0.03 * me + 0.16 * mo + 0.02 * fi, 0.1, 1),
            1 - 0.12 * mo,
            uno * 0,
            mx,
            my,
        )
    if nombre == "farol":  # cáliz de papel del aguaymanto: diez costillas y su red de nervios
        c = C(46, 92, None)
        s1, me, fi = c.r("suave", 60), c.r("medio", 20), c.r("fino", 9)
        q = (c.U + 1) * 5
        k = np.round(q)
        d = np.abs(q - k) * 9.2
        cos = gota(d, 0.62 - 0.22 * c.V) * (0.72 + 0.28 * (k % 2 < 1))
        t = (c.y - d * 0.9) / 5.4 + 0.37 * k + 0.10 * me
        lat = gota(np.abs(t - np.round(t)) * 5.4, 0.20) * suave(0.2, 1.2, d)
        r1, r2 = ver("red", c.x, c.y, 46, 0.3, 0.6), ver("malla", c.x, c.y, 26, 0.1, 0.8)
        lam = (
            lab(198, 160, 98)
            + (lab(238, 214, 162) - lab(198, 160, 98))
            * np.clip(0.55 + 0.18 * s1 + 0.10 * me + 0.05 * fi, 0, 1)[..., None]
        )
        lam = hacia(lam, lab(160, 170, 92), suave(0.30, 0, c.V) * 0.45)
        lam = hacia(lam, lab(128, 86, 48), np.clip(cos * 0.78 + lat * 0.46 + r1 * 0.34 + r2 * 0.12, 0, 0.9))
        return fin(
            c,
            lam,
            0.42 * cos + 0.17 * lat + 0.08 * r1 + piel(c, me, 0.14),
            np.clip(0.64 + 0.04 * me, 0.1, 1),
            1 - 0.20 * cos - 0.10 * r1,
            np.clip(0.95 - 0.5 * cos - 0.3 * lat - 0.2 * r1, 0.1, 1),
            1.0,
        )
    raise KeyError(nombre)


def normal(alt, mx, my, fuerza=1.35):
    """Normal tangente desde el relieve en mm (los bordes se extienden)."""
    dv, du = np.gradient(gaussian_filter(np.broadcast_to(alt, alt.shape).astype(f4), 0.55))
    n = np.stack([-du / mx * fuerza, -dv / my * fuerza, np.ones_like(du)], -1)
    return (n / np.linalg.norm(n, axis=-1, keepdims=True)).astype(f4)


def componer(nombre, W, H, sem, suelo):
    """Albedo + paso de luz (RGBA) y normal xy + rugosidad + oclusión (RGBA), en 0..1."""
    col, alt, ru, ao, tr, mx, my = celda(nombre, W, H, sem, suelo)
    nxy = mx if alt is None else normal(alt, mx, my)[..., :2]
    f = lambda x: np.clip(np.broadcast_to(x, (H, W)), 0, 1)
    return np.dstack([np.clip(col, 0, 1), f(tr)]).astype(f4), np.dstack(
        [nxy[..., 0] * 0.5 + 0.5, nxy[..., 1] * 0.5 + 0.5, f(ru), f(ao)]
    ).astype(f4)


if __name__ == "__main__":
    # python hojas.py carpeta_tex W H celda...   guarda hojas/<celda>_albedo.png y _nra.png
    sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
    from atlas_plantas import CELDAS

    CELDAS = list(CELDAS)
    import time

    tex, W, H, *nom = sys.argv[1:]
    W, H = int(W), int(H)
    os.makedirs(tex + "/hojas", exist_ok=True)
    for n in nom or CELDAS:
        t = time.time()
        A, N = componer(n, W, H, 100 + CELDAS.index(n) * 17, tex + "/suelo_maceta")
        for x, k in ((A, "albedo"), (N, "nra")):
            Image.fromarray((np.clip(x, 0, 1) * 255 + 0.5).astype("u1"), "RGBA").save(
                f"{tex}/hojas/{n}_{k}.png", compress_level=3
            )
        print(n, round(time.time() - t, 1), "s", flush=True)
