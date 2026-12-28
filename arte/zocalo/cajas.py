"""Cajas de venta: impreso de cada una en una sola lámina (color; el canal alfa guarda la rugosidad) y sus mallas.
python cajas.py productos.json carpeta_retratos salida   ->  cajas_albedo.png, cajas.glb"""

import json, os, sys

AQ = os.path.dirname(os.path.abspath(__file__))
sys.path[:0] = [AQ, os.path.join(AQ, "..", "comun")]
import numpy as np
from PIL import Image, ImageChops, ImageDraw, ImageFilter
from estantes import CAJA, SURTIDO, caja, cat
from lienzo import fuente
from malla import escribir_glb
from ruido import azar, espectral

ANCHO, ALTO, S = 4096, 2048, 2
hex_ = lambda c: tuple(int(c.lstrip("#")[i : i + 2], 16) for i in (0, 2, 4))
# fondo, fondo del costado, letras y acento. Son colores propios: no copian los empaques de verdad
MARCA = {
    "Intel": ("#1F5C93", "#184A78", "#FFFFFF", "#BFE0F6"),
    "AMD": ("#33363B", "#26282C", "#FFFFFF", "#F2A074"),
    "MSI": ("#24272B", "#191B1E", "#F6F2EC", "#F08A78"),
    "Gigabyte": ("#E8ECEF", "#D6DDE2", "#1C2A38", "#C25A1E"),
    "ASUS": ("#1D3048", "#142338", "#F2F6FA", "#8CC4EE"),
    "Corsair": ("#1B1C20", "#25262B", "#F8F6F0", "#FFC531"),
    "Kingston": ("#7E2430", "#631B25", "#FFFFFF", "#F6C3B8"),
    "Crucial": ("#EAF1F6", "#D5E3EC", "#123A56", "#1E76AE"),
    "Thermalright": ("#F0EADC", "#E2D9C5", "#2A2620", "#A65E1E"),
    "DeepCool": ("#E2EFEC", "#CDE2DD", "#12302B", "#17806E"),
    "Palit": ("#3A2C5E", "#2C214A", "#FFFFFF", "#FFC531"),
    "Fractal Design": ("#BC9062", "#A97E52", "#2A1F16", "#2A1F16"),
    "Lian Li": ("#C39A6C", "#B0885B", "#2A1F16", "#2A1F16"),
}
DENS = {
    "cpu": 3300,
    "placa": 1500,
    "ram": 2950,
    "frio": 1650,
    "gpu": 1420,
    "disco": 2950,
    "fuente": 1380,
    "gabinete": 640,
}
RUG = {"gabinete": 0.90, "frio": 0.42, "disco": 0.46}


class Cara:
    """Una cara de la caja, en milímetros."""

    def __init__(s, w, h, k, fondo):
        s.k, s.w, s.h = k * S, w, h
        s.im = Image.new("RGB", (max(2, round(w * s.k)), max(2, round(h * s.k))), hex_(fondo))
        s.d = ImageDraw.Draw(s.im, "RGBA")

    def caja(s, x0, y0, x1, y1, c, a=255, r=0):
        q = [v * s.k for v in (x0, y0, x1, y1)]
        s.d.rounded_rectangle(q, r * s.k, (*hex_(c), a)) if r else s.d.rectangle(q, (*hex_(c), a))
        return s

    def poli(s, P, c, a=255):
        s.d.polygon([(x * s.k, y * s.k) for x, y in P], (*hex_(c), a))
        return s

    def linea(s, P, w, c, a=255):
        s.d.line([(x * s.k, y * s.k) for x, y in P], (*hex_(c), a), max(1, round(w * s.k)), "curve")
        return s

    def ancho(s, t, alto, peso=500, an=100):
        return fuente(alto / 0.7 * s.k, peso, an).getlength(t) / s.k

    def texto(s, x, y, t, alto, c, peso=500, ancla="ls", an=100, max_=None):
        """alto: el de una mayúscula, en mm. Con max_ se achica hasta caber."""
        while max_ and s.ancho(t, alto, peso, an) > max_:
            alto *= 0.96
        s.d.text((x * s.k, y * s.k), t, hex_(c), fuente(alto / 0.7 * s.k, peso, an), ancla)
        return alto

    def foto(s, F, cx, cy, w=None, h=None, giro=0, sombra=0.55):
        """F: (objeto recortado, sombra propia). Se centra en cx, cy."""
        im = F
        e = min((w or 1e9) * s.k / im.width, (h or 1e9) * s.k / im.height)
        q = im.resize((max(1, round(im.width * e)), max(1, round(im.height * e))), Image.LANCZOS)
        q = q.rotate(giro, Image.BICUBIC, True) if giro else q
        p = (round(cx * s.k - q.width / 2), round(cy * s.k - q.height / 2))
        a = q.getchannel("A")
        if sombra:
            b = Image.new("L", s.im.size)
            b.paste(a, (p[0] + round(1.2 * s.k), p[1] + round(3.2 * s.k)))
            b = b.filter(ImageFilter.GaussianBlur(3.2 * s.k)).point(lambda v: int(v * sombra))
            s.im.paste((0, 0, 0), (0, 0), b)
        s.im.paste(q, p, q)
        s.d = ImageDraw.Draw(s.im, "RGBA")
        return s

    def degradado(s, c0, c1, giro=0):
        H, W = s.im.height, s.im.width
        y, x = np.mgrid[0:H, 0:W]
        a = np.radians(giro)
        t = x / W * np.sin(a) + y / H * np.cos(a)
        t = (t - t.min()) / np.ptp(t)
        s.im = Image.fromarray(
            (np.array(hex_(c0)) * (1 - t[..., None]) + np.array(hex_(c1)) * t[..., None] + 0.5).astype("u1")
        )
        s.d = ImageDraw.Draw(s.im, "RGBA")
        return s

    def barras(s, x, y, w, h, sem, blanco=True):
        r = azar(sem)
        u = w / 62
        s.caja(x - 2 * u, y - u * 2, x + w + 2 * u, y + h + u * 2, "#FFFFFF") if blanco else None
        i = 0
        while i < 60:
            g = r.integers(1, 4)
            s.caja(x + i * u, y, x + (i + g) * u, y + h, "#111111")
            i += g + r.integers(1, 3)
        return s

    def fin(s):
        return np.asarray(s.im.resize((s.im.width // S, s.im.height // S), Image.BOX), "f4") / 255


def recorte(ruta):
    """Solo el objeto: la sombra del retrato (negro translúcido) se quita y cada caja pone la suya."""
    im = np.asarray(Image.open(ruta).convert("RGBA")).astype("f4") / 255
    a = im[..., 3]
    m = im[..., :3].max(-1)
    obj = np.where(m * a > 0.012, a, 0)
    from scipy.ndimage import binary_fill_holes, binary_opening, label

    s = binary_fill_holes(binary_opening(obj > 0.55, iterations=1))
    l, n = label(s)
    t = np.bincount(l.ravel())
    t[0] = 0
    s = l == t.argmax() if n else s
    from scipy.ndimage import binary_dilation

    A = np.where(s, np.maximum(a, 0.0), 0)
    A = np.where(binary_dilation(s) & ~s & (m > 0.05), a, A)
    im[..., 3] = A
    im[..., :3] = np.clip(im[..., :3] * 1.08, 0, 1)
    y, x = np.nonzero(A > 0.02)
    return Image.fromarray((im * 255 + 0.5).astype("u1")[y.min() : y.max() + 1, x.min() : x.max() + 1])


def frente(p, F, k):
    w, h, f = (v * 1000 for v in caja(p["id"]))
    B, O, T, A = MARCA[p["marca"]]
    q = p["categoria"]
    M, N = p["marca"], p["modelo"]
    c = Cara(w, h, k, B)
    u = min(w, h) / 100
    m = 6 if q in ("cpu", "ram") else 5 * u
    if q == "cpu":
        for i in range(14):  # los contactos del procesador, muy grandes
            [
                c.caja(w * 0.30 + i * 7, h * 0.02 + j * 7, w * 0.30 + i * 7 + 4.4, h * 0.02 + j * 7 + 4.4, O, r=0.8)
                for j in range(12)
            ]
        linea, num = N.rsplit(" ", 1) if M == "AMD" else (N.split("-")[0], N.split("-")[1])
        c.texto(6, 13.5, M, 6.4, T, 600)
        c.texto(6, 24.5, linea, 8.2, A, 700)
        c.foto(F, 57, 62, w=66, sombra=0.45)
        c.linea([(6, 101.5), (94, 101.5)], 0.45, T, 150)
        c.texto(6, 113, num, 8.4, T, 700)
        c.texto(94, 113, p["zocalo"], 4.8, A, 600, "rs")
    elif q == "placa":
        s = 9 * u
        for i in range(5):  # pistas en diagonal
            c.linea(
                [
                    (w * 0.36 + i * s, h * 1.02),
                    (w * 0.36 + i * s, h * 0.72),
                    (w * 0.80 + i * s, h * 0.72 - w * 0.44),
                    (w * 0.80 + i * s, -2),
                ],
                1.5 * u,
                A,
                90,
            )
        if w > h * 1.15:
            c.foto(F, w - h * 0.47, h * 0.505, h=h * 0.90)
            c.texto(m, 14 * u, M, 8.6 * u, T, 600)
            [
                c.texto(m, (30 + i * 14) * u, t, 10.5 * u, A, 700, max_=w - h * 0.86 - m)
                for i, t in enumerate(N.rsplit(" ", 1))
            ]
            [
                c.texto(m, h - m - i * 7.6 * u, t, 4.3 * u, T, 500, max_=w - h * 0.84 - m)
                for i, t in enumerate((f"{p['ranuras']} ranuras", p["ddr"], p["formato"], p["zocalo"]))
            ]
        else:
            c.foto(F, w * 0.635, h * 0.615, h=h * 0.735)
            c.texto(m, 11.4 * u, M, 6.6 * u, T, 600)
            c.texto(m, 21.6 * u, N, 7.4 * u, A, 700, max_=w - 2 * m)
            [
                c.texto(m, h - m - i * 7.4 * u, t, 3.7 * u, T, 500, max_=w * 0.245)
                for i, t in enumerate((f"{p['ranuras']} ranuras", p["ddr"], p["formato"], p["zocalo"]))
            ]
    elif q == "ram":
        [
            c.poli(
                [
                    (w * (0.42 + i * 0.075), h),
                    (w * (0.42 + i * 0.075) + h * 0.7, 0),
                    (w * (0.45 + i * 0.075) + h * 0.7, 0),
                    (w * (0.45 + i * 0.075), h),
                ],
                A,
                40,
            )
            for i in range(8)
        ]
        c.foto(F, w * 0.56, h * 0.55, w=w * 0.80, giro=6)
        c.texto(6, 11.6, M, 5.2, T, 500)
        c.texto(6, 21.4, " ".join(N.split(" GB")[0].split()[:-1]), 6.8, A, 700)
        c.texto(6, h - 7, f"{p['gb']} GB", 14, T, 700)
        c.texto(w - 6, h - 7.4, f"{p['ddr']}  {p['mts']}", 5.6, T, 600, "rs")
        c.texto(w - 6, 11.6, f"{p['modulos']} × {p['gb'] // p['modulos']} GB", 5.0, T, 500, "rs")
    elif q == "disco":
        c.caja(0, h * 0.24, w, h * 0.68, O)
        c.foto(
            F,
            w * 0.52,
            h * 0.46,
            w=w * (0.84 if p["tipo"] == "M.2" else 0.62),
            giro=14 if p["tipo"] == "M.2" else 6,
            sombra=0.35,
        )
        c.texto(7, 14, M, 6, T, 500)
        c.texto(7, 25.5, N.rsplit(" ", 2)[0], 8.4, A, 700)
        c.texto(7, h - 19, f"{p['gb'] // 1000} TB", 14, T, 700)
        c.texto(7, h - 8.5, f"SSD {p['tipo']}", 5.0, A, 600)
        c.texto(w - 7, h - 8.5, f"{p['mbs']} MB/s", 4.4, T, 500, "rs")
    elif q == "gpu":
        for i in range(9):  # aire que atraviesa la tarjeta
            x = w * (0.28 + i * 0.10)
            c.poli([(x, h), (x + h * 0.55, 0), (x + h * 0.55 + w * 0.035, 0), (x + w * 0.035, h)], A, 26 + i * 7)
        L = N.split()
        i = L.index("RTX")
        num = " ".join(L[i + 1 : i + (3 if "SUPER" in L else 2)])
        linea = " ".join(x for x in (L[:i] + L[i + 1 :]) if x not in num.split())
        c.foto(F, w * 0.605, h * 0.50, w=w * 0.72, giro=5, sombra=0.75)
        c.texto(m, m + 8.6 * u, M, 8.6 * u, T, 600)
        c.texto(m, m + 20 * u, linea, 6.6 * u, A, 600)
        c.texto(m, h - m - 27 * u, "GeForce RTX", 5.6 * u, T, 600)
        c.texto(m, h - m - 8.6 * u, num, 15 * u, T, 700, max_=w * 0.62)
        c.texto(m, h - m + 0.6 * u, f"{p['gb']} GB de video", 5 * u, A, 600)
        c.texto(w - m, h - m + 0.6 * u, f"{p['largo']} mm   {p['vatios']} W", 5 * u, T, 500, "rs")
    elif q == "fuente":
        c.poli([(w * 0.52, h), (w * 0.72, 0), (w, 0), (w, h)], A)
        c.foto(F, w * 0.735, h * 0.52, h=h * 0.68, sombra=0.7)
        c.texto(m, m + 8.6 * u, M, 8.6 * u, T, 600)
        c.texto(m, m + 23 * u, N, 10.5 * u, A, 700)
        c.texto(m, h - m - 13.5 * u, f"{p['vatios']}", 25 * u, T, 700)
        c.texto(m, h - m, f"vatios   {p['formato']}", 6.4 * u, T, 500)
    elif q == "frio":
        for i in range(9):  # corrientes de aire
            y = h * (0.10 + i * 0.11)
            t = np.linspace(0, 1, 60)
            c.linea(np.stack([t * w, y + np.sin(t * 6.3 + i * 0.55) * h * 0.045 * (1 + t)], 1), 1.5 * u, A, 60)
        q_ = w > h * 1.5
        c.foto(
            F,
            w * (0.70 if q_ else 0.64 if w > h else 0.54),
            h * (0.52 if w > h else 0.475),
            h=h * (0.80 if q_ else 0.66 if w > h else 0.54),
            sombra=0.35,
        )
        c.texto(m, m + 8 * u, M, 7.6 * u, T, 600)
        c.texto(m, h - m - 9.6 * u, N, (11 if q_ else 12) * u, T, 700, max_=w - 2 * m)
        c.texto(m, h - m, f"Hasta {p['capacidad']} W", 5.6 * u, A, 600)
    else:
        D = A
        c.texto(m, m + 10 * u, M, 9.5 * u, D, 600)
        c.texto(m, m + 27 * u, N, 13 * u, D, 700, max_=w - 2 * m)
        c.texto(m, h - m - 1 * u, f"Placas {p['placas'][0]}", 5.6 * u, D, 500)
        W, H = {"gabinete-m": (400, 410), "gabinete-xl": (480, 500), "gabinete-mini": (350, 236)}[p["id"]]
        y0_ = m + 34 * u  # el dibujo empieza debajo del nombre
        e = min((h - y0_ - m * 1.6) / H, w * 0.47 / W)
        x1, y1 = w - m * 1.6, h - m * 1.6
        x0, y0 = x1 - W * e, y1 - H * e
        L = 1.4 * u
        q_ = lambda a, b: (x0 + (x1 - x0) * a, y0 + (y1 - y0) * b)  # dibujo de línea del gabinete visto de costado
        [
            c.linea([q_(*a) for a in P], L, D, 235)
            for P in (
                [(0, 0), (1, 0), (1, 1), (0, 1), (0, 0)],
                [(0.03, 0.04), (0.90, 0.04), (0.90, 0.76), (0.03, 0.76), (0.03, 0.04)],
                [(0.90, 0), (0.90, 1)],
                [(0.18, 0.12), (0.60, 0.12), (0.60, 0.66), (0.18, 0.66), (0.18, 0.12)],
                [(0.05, 0.52), (0.78, 0.52), (0.78, 0.60), (0.05, 0.60)],
            )
        ]
        for a, b in ((0.955, 0.22), (0.955, 0.50), (0.955, 0.78), (0.10, 0.22)):
            x, y = q_(a, b)
            r = 0.035 * (x1 - x0)
            c.linea([(x + r * np.cos(t), y + r * 2.4 * np.sin(t)) for t in np.linspace(0, 6.3, 28)], L * 0.8, D, 235)
    return c


def costado(p, k):
    w, h, f = (v * 1000 for v in caja(p["id"]))
    B, O, T, A = MARCA[p["marca"]]
    carton = p["categoria"] == "gabinete"
    c = Cara(f, h, k, B if carton else O)
    n = p["nombre"]
    if f < 60:  # lomo angosto: el nombre de abajo hacia arriba
        g = Cara(h, f, k, B)
        g.im = c.im.rotate(-90, expand=True)
        g.d = ImageDraw.Draw(g.im, "RGBA")
        a = f * 0.30
        g.texto(f * 0.35, f * 0.5 + a / 2, n, a, T, 700, max_=h - f * 0.7)
        c.im = g.im.rotate(90, expand=True)
        c.d = ImageDraw.Draw(c.im, "RGBA")
        return c
    m = f * 0.09
    c.texto(m, m + f * 0.075, p["marca"], f * 0.075, A, 600, max_=f - 2 * m)
    y = m + f * 0.20
    c.texto(m, y, p["modelo"], f * 0.085, T, 700, max_=f - 2 * m)
    y += f * 0.13
    for a, b in p["datos"][:5]:
        if y > h - f * 0.30:
            break
        c.texto(m, y, a, f * 0.040, T, 500)
        c.texto(f - m, y, str(b), f * 0.040, T, 700, "rs", max_=f * 0.56)
        c.linea([(m, y + f * 0.024), (f - m, y + f * 0.024)], f * 0.004, T, 80)
        y += f * 0.088
    if h - y > f * 0.10:
        b = min(f * 0.16, h - y - m * 0.6)
        c.barras(f - m - f * 0.36, h - m - b, f * 0.36, b, sum(map(ord, p["id"])))
    if carton and h - y > f * 0.24:
        for i in range(2):
            x = m + i * f * 0.13
            c.linea([(x + f * 0.045, h - m), (x + f * 0.045, h - m - f * 0.15)], f * 0.016, T).poli(
                [(x, h - m - f * 0.13), (x + f * 0.045, h - m - f * 0.20), (x + f * 0.09, h - m - f * 0.13)], T
            )
    return c


def tapa(p, k):
    w, h, f = (v * 1000 for v in caja(p["id"]))
    B, O, T, A = MARCA[p["marca"]]
    c = Cara(w, f, k, B)
    if p["categoria"] == "gabinete":  # solapas que se juntan al centro, con cinta
        c.caja(0, f * 0.5 - 0.7, w, f * 0.5 + 0.7, "#5E4226")
        c.caja(0, f * 0.5 - 26, w, f * 0.5 + 26, "#D9BE93", 120)
        r = azar(4)
        [c.caja(x, f * 0.5 - 26, x + 0.5, f * 0.5 + 26, "#FFFFFF", 30) for x in r.uniform(0, w, 14)]
        c.texto(w * 0.06, f * 0.22, p["nombre"], f * 0.075, T, 700)
        return c
    a = min(f * 0.30, w * 0.085)
    c.texto(w * 0.05, f * 0.5 + a * 0.5, p["nombre"], a, T, 700, max_=w * 0.9)
    return c


def lamina(P, ret):
    K = []
    for p in P:
        k = DENS[p["categoria"]] / 1000
        F = recorte(f"{ret}/{p['id']}.png")
        a, b, c = frente(p, F, k).fin(), costado(p, k).fin(), tapa(p, k).fin()
        n = min(a.shape[0], b.shape[0])
        K.append((p, np.concatenate([a[:n], b[:n]], 1), a.shape[1], c))
    R = [(i, j, x.shape[1], x.shape[0]) for i, q in enumerate(K) for j, x in ((0, q[1]), (1, q[3]))]
    R.sort(key=lambda r: -r[3])
    MG = 6
    cielo = [(0, 0, ANCHO)]
    pos = {}  # línea de horizonte: cada pieza baja lo más que puede
    for i, j, w, h in R:
        w2, h2 = w + MG * 2, h + MG * 2
        mejor = None
        for a in range(len(cielo)):
            x, _, _ = cielo[a]
            y, an, b = 0, 0, a
            while b < len(cielo) and an < w2:
                y = max(y, cielo[b][1])
                an += cielo[b][2]
                b += 1
            if an >= w2 and y + h2 <= ALTO and (mejor is None or (y, x) < mejor[:2]):
                mejor = (y, x, a)
        assert mejor, f"no cabe {i} {j} {w}x{h}"
        y, x, _ = mejor
        pos[(i, j)] = (x + MG, y + MG, w, h)
        N = []
        for a, b, c in cielo:
            if a + c <= x or a >= x + w2:
                N.append((a, b, c))
                continue
            if a < x:
                N.append((a, b, x - a))
            if a + c > x + w2:
                N.append((x + w2, b, a + c - x - w2))
        N.append((x, y + h2, w2))
        N.sort()
        cielo = N
    A = np.full((ALTO, ANCHO, 4), 0.5, "f4")
    r = {}
    for i, (p, cu, wf, ta) in enumerate(K):
        q = p["categoria"]
        rug = RUG.get(q, 0.36)
        for j, im in ((0, cu), (1, ta)):
            x, y, w, h = pos[(i, j)]
            g = np.clip(
                1 + espectral(max(h, 8), max(w, 8), 1.2, i * 2 + j)[:h, :w] * (0.030 if q == "gabinete" else 0.006),
                0.8,
                1.2,
            )[..., None]
            im = im * g
            if q == "gabinete":
                im = im * (1 + espectral(h, w, 0.9, 90 + i, estirar=(1, 26)) * 0.018)[..., None]
            e = np.minimum.reduce(
                np.broadcast_arrays(
                    np.arange(h)[:, None], np.arange(h)[::-1, None], np.arange(w)[None], np.arange(w)[None, ::-1]
                )
            ).astype("f4")
            e2 = np.minimum(np.abs(np.arange(w) - wf + 0.5), 1e9)[None] if j == 0 else e
            e = np.minimum(e, e2)
            gas = np.clip(1 - e / 1.8, 0, 1) * np.clip(0.15 + espectral(h, w, 2.0, 50 + i) * 0.30, 0, 1)
            im = im + (np.minimum(1, im + 0.16) - im) * gas[..., None] * 0.6  # cantos algo gastados
            A[y - MG : y + h + MG, x - MG : x + w + MG, :3] = np.pad(
                np.clip(im, 0, 1), ((MG, MG), (MG, MG), (0, 0)), "edge"
            )
            A[y - MG : y + h + MG, x - MG : x + w + MG, 3] = rug
        x, y, w, h = pos[(i, 0)]
        tx, ty, tw, th = pos[(i, 1)]
        r[p["id"]] = dict(
            frente=(x, y, x + wf, y + h), costado=(x + wf, y, x + w, y + h), tapa=(tx, ty, tx + tw, ty + th)
        )
    Y = max(b for a, b, c in cielo)
    assert Y + 40 < ALTO, Y
    A[-34:, :, :3] = np.array(hex_("#B98D5C")) / 255
    A[-34:, :, 3] = 0.9
    A[-34:, 60:160, :3] = 0.93
    A[-34:, 60:160, 3] = 0.25
    print("lámina ocupada hasta", Y, "de", ALTO)
    return A, r


def malla(w, h, f, R, pestana=False):
    """Caja apoyada en y=0, centrada, con el frente hacia +z y los cantos vivos apenas redondeados."""
    b = 0.0016
    V, N, T, I = [], [], [], []
    hx, hz = w / 2, f / 2
    uv = lambda q, a, c: ((q[0] + 1 + (q[2] - q[0] - 2) * a) / ANCHO, (q[1] + 1 + (q[3] - q[1] - 2) * c) / ALTO)
    kr = (4, ALTO - 26, 40, ALTO - 8)
    caras = [
        ((0, 0, 1), (1, 0, 0), (0, 1, 0), R["frente"]),
        ((0, 0, -1), (-1, 0, 0), (0, 1, 0), R["frente"]),
        ((1, 0, 0), (0, 0, -1), (0, 1, 0), R["costado"]),
        ((-1, 0, 0), (0, 0, 1), (0, 1, 0), R["costado"]),
        ((0, 1, 0), (1, 0, 0), (0, 0, -1), R["tapa"]),
        ((0, -1, 0), (1, 0, 0), (0, 0, 1), kr),
    ]
    H = np.array([hx, h / 2, hz])
    esq = {}
    for n, u, v, q in caras:
        n, u, v = (np.array(x, float) for x in (n, u, v))
        a, c = abs(u @ H), abs(v @ H)
        k = len(V)
        du, dv = b / (2 * a), b / (2 * c)
        for s, t in ((-1, -1), (1, -1), (1, 1), (-1, 1)):
            P = n * abs(n @ H) + u * s * (a - b) + v * t * (c - b)
            esq[tuple(np.sign(np.round(n * 9 + u * s + v * t, 3)).astype(int)), tuple(n.astype(int))] = len(V)
            V.append(P)
            N.append(n)
            T.append(uv(q, du if s < 0 else 1 - du, 1 - dv if t < 0 else dv))
        I += [[k, k + 1, k + 2], [k, k + 2, k + 3]]
    ejes = [np.array(e) for e in ((1, 0, 0), (0, 1, 0), (0, 0, 1))]
    for i in range(3):  # doce cantos y ocho esquinas, con la tinta de una de las dos caras
        for sj in (-1, 1):
            for sk in (-1, 1):
                j, k = (i + 1) % 3, (i + 2) % 3
                nj, nk = tuple(ejes[j] * sj), tuple(ejes[k] * sk)
                q = []
                for e in (-1, 1):
                    s = ejes[i] * e + ejes[j] * sj + ejes[k] * sk
                    q += [esq[tuple(s), nj], esq[tuple(s), nk]]
                f1 = np.cross(np.array(V[q[2]]) - V[q[0]], np.array(V[q[3]]) - V[q[0]]) @ (ejes[j] * sj + ejes[k] * sk)
                t = [[q[0], q[2], q[3]], [q[0], q[3], q[1]]]
                I += t if f1 > 0 else [x[::-1] for x in t]
    for s in np.array(np.meshgrid([-1, 1], [-1, 1], [-1, 1])).T.reshape(-1, 3):
        q = [esq[tuple(s), tuple(ejes[i] * s[i])] for i in range(3)]
        g = np.cross(np.array(V[q[1]]) - V[q[0]], np.array(V[q[2]]) - V[q[0]]) @ s
        I.append(q if g > 0 else q[::-1])
    V = np.array(V) + [0, h / 2, 0]
    ao = np.clip(0.72 + 0.28 * np.clip(V[:, 1] / 0.03, 0, 1), 0, 1)
    if pestana:  # pestaña de colgar
        t = (70, ALTO - 26, 150, ALTO - 8)
        k = len(V)
        q = np.array(
            [
                (-0.020, h - 0.002, 0),
                (0.020, h - 0.002, 0),
                (0.020, h + 0.018, 0),
                (0.014, h + 0.024, 0),
                (-0.014, h + 0.024, 0),
                (-0.020, h + 0.018, 0),
            ]
        )
        o = np.array([(-0.012, h + 0.010, 0), (0.012, h + 0.010, 0), (0.012, h + 0.015, 0), (-0.012, h + 0.015, 0)])
        A = []
        r_ = [
            [0, 1, 7],
            [0, 7, 6],
            [1, 2, 8],
            [1, 8, 7],
            [2, 3, 8],
            [3, 4, 9],
            [3, 9, 8],
            [4, 5, 9],
            [5, 0, 6],
            [5, 6, 9],
        ]
        for z, s in ((0.0006, 1), (-0.0006, -1)):
            V = np.concatenate([V, q + [0, 0, z], o + [0, 0, z]])
            N += [(0, 0, s)] * 10
            T += [((t[0] + t[2]) / 2 / ANCHO, (t[1] + t[3]) / 2 / ALTO)] * 10
            I += [[k + a for a in (x if s > 0 else x[::-1])] for x in r_]
            k += 10
            ao = np.concatenate([ao, np.ones(10)])
        d = np.concatenate([q, o])
        for i, j in [(i, (i + 1) % 6) for i in range(6)] + [(6 + (i + 1) % 4, 6 + i) for i in range(4)]:  # sus cantos
            P = np.array([d[i], d[j], d[j], d[i]]) + np.array([-1, -1, 1, 1])[:, None] * [0, 0, 0.0006]
            V = np.concatenate([V, P])
            n = np.cross(P[1] - P[0], P[2] - P[0])
            N += [tuple(n / np.linalg.norm(n))] * 4
            T += [T[-1]] * 4
            I += [[k, k + 1, k + 2], [k, k + 2, k + 3]]
            k += 4
            ao = np.concatenate([ao, np.ones(4)])
    C = np.ones((len(V), 4))
    C[:, 3] = ao
    return V, np.array(N, float), np.array(T), C, np.array(I)


if __name__ == "__main__":
    P = json.load(open(sys.argv[1], encoding="utf8"))
    A, R = lamina(P, sys.argv[2])
    sal = sys.argv[3]
    Image.fromarray((np.clip(A, 0, 1) * 255 + 0.5).astype("u1"), "RGBA").save(
        f"{sal}/cajas_albedo.png", compress_level=3
    )
    M = {f"caja_{p['id']}": malla(*caja(p["id"]), R[p["id"]], p["categoria"] in ("ram", "disco")) for p in P}
    escribir_glb(f"{sal}/cajas.glb", M)
    print(len(M), "cajas,", sum(len(m[4]) for m in M.values()) // len(M), "triángulos cada una")
