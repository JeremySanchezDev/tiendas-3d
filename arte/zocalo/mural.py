"""Mural del fondo: una computadora abierta, dibujada como un plano, con lo que hace cada pieza. Dibujo propio, en milímetros.
python mural.py salida.png [ancho_px]"""

import os, sys

AQ = os.path.dirname(os.path.abspath(__file__))
sys.path[:0] = [AQ, os.path.join(AQ, "..", "comun")]
import numpy as np
from PIL import Image, ImageDraw
from lienzo import fuente
from ruido import espectral

W, H = 8400, 3150  # lo que mide en la pared
FONDO, HONDO, PAPEL, ORO, CORAL, MENTA, GRIS, TENUE = (
    "#22303C",
    "#1A252F",
    "#F6F4EE",
    "#FFC531",
    "#F2795A",
    "#74C7B0",
    "#8FA1B0",
    "#314352",
)
c3 = lambda c: tuple(int(c[i : i + 2], 16) for i in (1, 3, 5))


class Pared:
    def __init__(s, an):
        s.k = an / W * 2
        s.im = Image.new("RGB", (an * 2, round(H * s.k)), c3(FONDO))
        s.d = ImageDraw.Draw(s.im)

    def linea(s, P, w, c, puntas=True):
        s.d.line([(x * s.k, y * s.k) for x, y in P], c3(c), max(1, round(w * s.k)), "curve")
        if puntas:
            [s.disco(x, y, w / 2, c) for x, y in (P[0], P[-1])]
        return s

    def disco(s, x, y, r, c, borde=0, cb=None):
        if borde:
            s.disco(x, y, r, cb)
            r -= borde
        s.d.ellipse([v * s.k for v in (x - r, y - r, x + r, y + r)], c3(c))
        return s

    def rect(s, x0, y0, x1, y1, c, r=0, borde=0, cb=None):
        if borde:
            s.rect(x0, y0, x1, y1, cb, r)
            x0, y0, x1, y1, r = x0 + borde, y0 + borde, x1 - borde, y1 - borde, max(0, r - borde)
        s.d.rounded_rectangle([v * s.k for v in (x0, y0, x1, y1)], r * s.k, c3(c))
        return s

    def poli(s, P, c):
        s.d.polygon([(x * s.k, y * s.k) for x, y in P], c3(c))
        return s

    def texto(s, x, y, t, alto, c, peso=600, ancla="ls", an=100):
        s.d.text((x * s.k, y * s.k), t, c3(c), fuente(alto / 0.7 * s.k, peso, an), ancla)
        return s

    def ventilador(s, x, y, r, c=PAPEL, fondo=HONDO):
        s.disco(x, y, r, fondo, 14, c)
        for i in range(7):
            a = i * 2 * np.pi / 7
            t = np.linspace(0, 1, 9)
            q = r * (0.26 + 0.58 * t)
            f, g = a + 0.75 * t, a + 0.42 + 0.62 * t
            s.poli(
                [
                    *zip(x + q * np.cos(f), y + q * np.sin(f)),
                    *zip((x + q * np.cos(g))[::-1], (y + q * np.sin(g))[::-1]),
                ],
                c,
            )
        s.disco(x, y, r * 0.24, fondo, 10, c)
        return s


def chaflan(P, r):
    """Pista con las esquinas cortadas a 45 grados."""
    P = [np.array(p, float) for p in P]
    S = [P[0]]
    for a, b, c in zip(P[:-2], P[1:-1], P[2:]):
        u, v = (a - b) / np.linalg.norm(a - b), (c - b) / np.linalg.norm(c - b)
        q = min(r, np.linalg.norm(a - b) / 2, np.linalg.norm(c - b) / 2)
        S += [b + u * q, b + v * q]
    return S + [P[-1]]


# número, título, qué hace, de qué lado va y la pista hasta su pieza
PIEZAS = [
    (
        "1",
        "Procesador",
        ("Piensa: hace las cuentas", "de todos los programas."),
        "d",
        [(1980, 540), (3700, 540), (3700, 800)],
    ),
    (
        "3",
        "Memoria",
        ("Guarda lo que usas ahora.", "Se borra al apagar."),
        "i",
        [(6420, 400), (4720, 400), (4720, 640)],
    ),
    ("4", "Refrigeración", ("Saca el calor para que el", "procesador no se frene."), "d", [(1980, 1110), (3610, 1110)]),
    ("5", "Tarjeta gráfica", ("Dibuja lo que ves", "en la pantalla."), "d", [(1980, 1680), (3060, 1680)]),
    (
        "2",
        "Placa madre",
        ("Une todas las piezas", "y reparte los datos."),
        "i",
        [(6420, 970), (5260, 970), (5260, 1290), (4800, 1290)],
    ),
    ("6", "Almacenamiento", ("Conserva tus archivos,", "aunque apagues."), "i", [(6420, 1540), (4660, 1540)]),
    ("7", "Fuente de poder", ("Convierte la corriente", "y alimenta todo."), "d", [(1980, 2250), (3130, 2250)]),
    ("8", "Gabinete", ("Protege las piezas y", "deja pasar el aire."), "i", [(6420, 2110), (5660, 2110)]),
]


def equipo(m):
    """La computadora vista de costado, sin su tapa: 2,8 m de ancho por 2,5 de alto en la pared."""
    x0, y0, x1, y1 = 2880, 230, 5640, 2700
    m.rect(x0 - 60, y0 - 60, x1 + 60, y1 + 60, HONDO, 60)
    m.rect(x0, y0, x1, y1, "#283846", 40, 26, PAPEL)
    [m.rect(a, y1 + 4, a + 260, y1 + 74, PAPEL, 20) for a in (x0 + 180, x1 - 440)]
    m.rect(x1 - 330, y0 + 60, x1 - 60, y1 - 60, HONDO, 30, 10, GRIS)
    [m.ventilador(x1 - 195, y, 118, GRIS) for y in (560, 960, 1360)]
    # placa
    a, b, c, d = 3020, 420, 4920, 1950
    m.rect(a, b, c, d, "#2C5F62", 26, 14, MENTA)
    for i in range(9):
        y = 1180 + i * 26
        m.linea(chaflan([(3900 + i * 26, 1000), (3900 + i * 26, y), (4860, y)], 60), 7, "#4E908A", False)
    for i in range(7):
        m.linea(
            chaflan([(3360 + i * 30, 1100), (3360 + i * 30, 1330 + i * 22), (3060, 1330 + i * 22)], 50),
            7,
            "#4E908A",
            False,
        )
    [m.disco(x, y, 30, PAPEL, 12, GRIS) for x in (a + 70, c - 70) for y in (b + 70, d - 70)]
    m.rect(a + 20, 520, a + 130, 1080, GRIS, 12)
    m.rect(3300, 480, 3420, 1120, "#3E5563", 16, 8, GRIS)
    # disipador de torre con su ventilador, con el procesador asomando
    m.rect(3560, 700, 4060, 1130, HONDO, 24, 10, PAPEL)
    [m.linea([(3590, y), (4030, y)], 9, GRIS, False) for y in np.arange(735, 1110, 34)]
    m.ventilador(3810, 915, 178)
    # memoria: dos módulos puestos y dos ranuras libres
    for i in range(4):
        x = 4330 + i * 105
        m.rect(x, 500, x + 58, 1120, ORO if i % 2 else HONDO, 12, 0 if i % 2 else 7, GRIS)
        [m.rect(x + 14, 560 + j * 130, x + 44, 650 + j * 130, "#B5820F", 5) for j in range(4)] if i % 2 else None
    # disco M.2
    m.rect(3990, 1475, 4640, 1600, CORAL, 14)
    [m.rect(4050 + j * 180, 1500, 4180 + j * 180, 1575, "#8E3B25", 8) for j in range(3)]
    m.disco(4690, 1538, 30, PAPEL, 12, GRIS)
    # tarjeta gráfica
    m.rect(3040, 1640, 5190, 1880, HONDO, 34, 14, PAPEL)
    [m.ventilador(x, 1760, 98) for x in (3420, 4110, 4800)]
    # fuente y cables
    m.linea(chaflan([(4000, 2280), (5060, 2280), (5060, 980), (4900, 980)], 90), 60, "#141C23")
    m.linea(chaflan([(4000, 2360), (4960, 2360), (4960, 2010), (4700, 2010), (4700, 1880)], 90), 44, "#141C23")
    m.rect(3020, 2050, 4060, 2620, HONDO, 30, 16, PAPEL)
    m.ventilador(3440, 2335, 220, ORO)
    m.poli([(3900, 2160), (3780, 2370), (3860, 2370), (3810, 2530), (3970, 2300), (3885, 2300)], ORO)
    m.rect(4880, 860, 4960, 1130, PAPEL, 12)


def pintar(an=4096):
    m = Pared(an)
    # papel de plano: cuadrícula de diez centímetros
    [m.linea([(x, 0), (x, H)], 5 if x % 500 else 9, "#293947", False) for x in range(100, W, 100)]
    [m.linea([(0, y), (W, y)], 5 if y % 500 else 9, "#293947", False) for y in range(50, H, 100)]
    equipo(m)
    for n, t, L, lado, P in PIEZAS:
        m.linea(chaflan(P, 110), 16, ORO)
        m.disco(*P[-1], 40, HONDO, 16, ORO)
        m.disco(P[0][0], P[0][1], 78, ORO).texto(P[0][0], P[0][1] + 2, n, 82, HONDO, 800, "mm")
        q, an_ = (P[0][0] - 130, "rs") if lado == "d" else (P[0][0] + 130, "ls")
        m.texto(q, P[0][1] + 38, t, 104, PAPEL, 750, an_)
        [m.texto(q, P[0][1] + 158 + i * 100, l, 58, "#C9D3DB", 500, an_) for i, l in enumerate(L)]
    a = np.asarray(m.im.resize((an, round(H * an / W)), Image.BOX), "f4") / 255
    return np.clip(a * (1 + espectral(*a.shape[:2], 1.3, 5) * 0.010)[..., None], 0, 1)


if __name__ == "__main__":
    a = pintar(int(sys.argv[2]) if len(sys.argv) > 2 else 2048)
    Image.fromarray((a * 255 + 0.5).astype("u1")).save(sys.argv[1])
