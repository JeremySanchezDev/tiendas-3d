"""Toda la gráfica de la sala en una lámina de 4096x2048: mural, guía de compatibilidad, comparador de placas, franja del mostrador y teclado. Aparte, el tapete de la mesa.
python grafica.py salida  ->  grafica_albedo.png, tapete_albedo.png"""

import os, sys

AQ = os.path.dirname(os.path.abspath(__file__))
sys.path[:0] = [AQ, os.path.join(AQ, "..", "comun")]
import numpy as np
from PIL import Image, ImageDraw
from lienzo import fuente
from mural import pintar
from ruido import azar, espectral

ANCHO, ALTO = 4096, 2048
# celda: x, y, ancho, alto
CELDAS = {
    "mural": (0, 0, 4096, 1536),
    "guia": (0, 1540, 1724, 508),
    "placas": (1728, 1540, 1560, 432),
    "franja": (3292, 1540, 804, 64),
    "teclas": (3292, 1608, 804, 274),
    "liso": (3292, 1886, 64, 64),
}
c3 = lambda c: tuple(int(c[i : i + 2], 16) for i in (1, 3, 5))


def rect(n, m=2):
    """Esquinas de la celda en uv: (u0, v0, u1, v1), con v hacia abajo."""
    x, y, w, h = CELDAS[n]
    return (x + m) / ANCHO, (y + m) / ALTO, (x + w - m) / ANCHO, (y + h - m) / ALTO


def guia(w, h):
    """Lo que hay que mirar antes de comprar, en cuatro dibujos. En milímetros: 1960 x 577."""
    k = w / 1960 * 3
    im = Image.new("RGB", (w * 3, h * 3), c3("#FFC531"))
    d = ImageDraw.Draw(im)
    N, B = "#1D1F23", "#FFC531"
    T = lambda x, y, t, a, c=N, p=600, n="ls": d.text((x * k, y * k), t, c3(c), fuente(a / 0.7 * k, p), n)
    R = lambda x0, y0, x1, y1, c=N, r=0, b=0: d.rounded_rectangle(
        [v * k for v in (x0, y0, x1, y1)], r * k, c3(c) if c else None, c3(N) if b else None, round(max(1, b * k))
    )
    L = lambda P, g, c=N: d.line([v * k for q in P for v in q], c3(c), round(g * k), "curve")
    O = lambda x, y, r, c=N, b=0: d.ellipse(
        [v * k for v in (x - r, y - r, x + r, y + r)], c3(c) if c else None, c3(N) if b else None, round(max(1, b * k))
    )
    T(64, 118, "Cuatro cosas que deben coincidir", 47, p=700)
    A = 458
    for i, (n, t) in enumerate(
        (
            ("Zócalo", ("Procesador y placa usan", "el mismo: AM5 o LGA1700.")),
            ("Memoria", ("DDR4 y DDR5 no se", "intercambian. Manda la placa.")),
            ("Medidas", ("Placa, tarjeta y disipador", "tienen que caber en el gabinete.")),
            ("Energía", ("La fuente da un cuarto más", "de lo que pide el equipo.")),
        )
    ):
        x = 64 + i * A
        T(x, 424, n, 32, p=700)
        [T(x, 476 + j * 35, q, 16.5, p=500) for j, q in enumerate(t)]
    x, y = 64, 172
    R(x, y, x + 190, y + 190, r=8)
    [
        R(x + 18 + a * 16, y + 18 + b * 16, x + 27 + a * 16, y + 27 + b * 16, B, 2)
        for a in range(10)
        for b in range(10)
        if not (3 <= a <= 6 and 3 <= b <= 6) and not (a == 0 and b == 9)
    ]
    d.polygon([v * k for v in (x + 14, y + 176, x + 14, y + 156, x + 34, y + 176)], c3(B))
    [
        R(x + 216 + a * 16, y + 18 + b * 16, x + 225 + a * 16, y + 27 + b * 16, N, 2)
        for a in range(10)
        for b in range(10)
        if not (3 <= a <= 6 and 3 <= b <= 6) and not (a == 0 and b == 9)
    ]
    x += A
    for j, (m, q) in enumerate(((0.42, "DDR4"), (0.56, "DDR5"))):
        yy = y + 4 + j * 100
        R(x, yy, x + 330, yy + 64, r=5)
        [R(x + 14 + a * 39, yy + 12, x + 42 + a * 39, yy + 40, B, 2) for a in range(8) if a not in (3, 4)]
        T(x + 165, yy + 34, q, 15, B, 700, "ms")
        [R(x + 6 + a * 8, yy + 64, x + 11 + a * 8, yy + 76) for a in range(40)]
        R(x + 330 * m, yy + 52, x + 330 * m + 12, yy + 78, B)
    x += A
    R(x, y, x + 190, y + 190, None, 8, 9)
    R(x + 26, y + 26, x + 116, y + 128, r=3)
    R(x + 50, y + 42, x + 82, y + 74, B, 2)
    [R(x + 94 + a * 8, y + 38, x + 98 + a * 8, y + 98, B) for a in range(2)]
    R(x + 26, y + 96, x + 158, y + 118)
    O(x + 60, y + 107, 7, B)
    O(x + 120, y + 107, 7, B)
    R(x + 26, y + 142, x + 110, y + 168, r=2)
    xx = x + 222
    [L([(xx, a), (xx + 26, a)], 5) for a in (y + 3, y + 187)]
    L([(xx + 13, y + 6), (xx + 13, y + 184)], 5)
    [
        L([(xx + 13 + s * 11, a + q * 15), (xx + 13, a), (xx + 13 + s * -11, a + q * 15)], 5)
        for a, q in ((y + 8, 1), (y + 182, -1))
        for s in (1,)
    ]
    x += A
    R(x, y + 24, x + 210, y + 166, r=8)
    O(x + 72, y + 95, 54, B)
    [O(x + 72, y + 95, r, None, 5) for r in (40, 26)]
    O(x + 72, y + 95, 11)
    d.polygon(
        [
            v * k
            for v in (
                x + 178,
                y + 40,
                x + 146,
                y + 100,
                x + 168,
                y + 100,
                x + 156,
                y + 150,
                x + 192,
                y + 84,
                x + 170,
                y + 84,
            )
        ],
        c3(B),
    )
    L([(x + 210, y + 95), (x + 250, y + 95), (x + 270, y + 75), (x + 330, y + 75)], 9)
    O(x + 338, y + 75, 13, None, 8)
    return np.asarray(im.resize((w, h), Image.LANCZOS), "f4") / 255


def placas(w, h):
    """Los tres tamaños de placa, dibujados a tamaño real, con los gabinetes que los reciben."""
    mm = 2240
    k = w / mm * 3
    im = Image.new("RGB", (w * 3, h * 3), c3("#F4F1E8"))
    d = ImageDraw.Draw(im)
    T = lambda x, y, t, a, c="#1D1F23", p=600, n="ls": d.text((x * k, y * k), t, c3(c), fuente(a / 0.7 * k, p), n)
    R = lambda x0, y0, x1, y1, c, b=None, g=0, r=0: d.rounded_rectangle(
        [v * k for v in (x0, y0, x1, y1)],
        r * k,
        None if c is None else c3(c),
        None if b is None else c3(b),
        max(1, round(g * k)),
    )
    T(60, 112, "Tres tamaños de placa, a escala real", 40, p=700)
    base = 520
    x = 60
    verde = "#0D363D"
    for n, an, al, cab, col in (
        ("Mini-ITX", 170, 170, "Terra, Pop Mini Air y LANCOOL 216", "#D9482B"),
        ("Micro-ATX", 244, 244, "Pop Mini Air y LANCOOL 216", "#2B7A73"),
        ("ATX", 244, 305, "LANCOOL 216", "#0D363D"),
    ):
        y = base - al
        R(x, y, x + an, base, col, r=5)
        [
            d.ellipse([v * k for v in (x + a - 5, y + b - 5, x + a + 5, y + b + 5)], c3("#F4F1E8"))
            for a, b in ((8, 8), (an - 10, 8), (8, al - 10), (an - 10, al - 10))
        ]
        R(x + an * 0.34, y + 34, x + an * 0.34 + 52, y + 86, "#F4F1E8", r=3)
        [
            R(x + an * 0.34 + 72 + i * 9, y + 24, x + an * 0.34 + 77 + i * 9, y + 24 + min(120, al * 0.62), "#FFC531")
            for i in range(2 if al < 200 else 4)
        ]
        [
            R(x + 14, y + z, x + 108, y + z + 8, "#FFC531")
            for z in ((al - 20,) if al < 200 else (130, 170, 210) if al < 300 else (130, 170, 210, 250))
        ]
        R(x + 4, y + 22, x + 24, y + 112, "#C9CDCB")
        T(x + an + 30, base - 134, n, 32, p=700)
        T(x + an + 30, base - 88, f"{al} × {an} mm", 20, "#4A4F55", 500)
        T(x + an + 30, base - 34, "Entra en", 16, "#4A4F55", 500)
        T(x + an + 30, base, cab, 20, col, 700)
        x += an + (440 if n != "ATX" else 0)
    d.rectangle([0, (h - 8) * 3, w * 3, h * 3], c3("#FFC531"))
    return np.asarray(im.resize((w, h), Image.LANCZOS), "f4") / 255


def franja(w, h):
    """Una regla de taller: marcas cada centímetro, más largas cada cinco."""
    im = Image.new("RGB", (w * 3, h * 3), c3("#FFC531"))
    d = ImageDraw.Draw(im)
    for i in range(1, 181):
        x = i * w * 3 / 181
        d.rectangle(
            [x - 1.4, 0, x + 1.4, h * 3 * (0.62 if i % 10 == 0 else 0.45 if i % 5 == 0 else 0.26)], c3("#1D1F23")
        )
        d.text((x + 7, h * 2.72), str(i), c3("#1D1F23"), fuente(h * 0.92, 700), "ls") if i % 10 == 0 else None
    return np.asarray(im.resize((w, h), Image.LANCZOS), "f4") / 255


def teclas(w, h):
    """Teclado visto de arriba, 440 x 150 mm."""
    k = w / 440 * 3
    im = Image.new("RGB", (w * 3, h * 3), c3("#26292D"))
    d = ImageDraw.Draw(im)
    u = 19.05
    F = [
        [
            ("Esc", 1),
            (None, 1),
            *[(f"F{i}", 1) for i in range(1, 5)],
            (None, 0.5),
            *[(f"F{i}", 1) for i in range(5, 9)],
            (None, 0.5),
            *[(f"F{i}", 1) for i in range(9, 13)],
        ],
        [("|", 1), *[(q, 1) for q in "1234567890'¿"], ("", 2)],
        [("", 1.5), *[(q, 1) for q in "QWERTYUIOP´+"], ("", 1.5)],
        [("", 1.75), *[(q, 1) for q in "ASDFGHJKLÑ{"], ("Intro", 2.25)],
        [("", 2.25), *[(q, 1) for q in "ZXCVBNM,.-"], ("", 2.75)],
        [("Ctrl", 1.25), ("", 1.25), ("Alt", 1.25), ("", 6.25), ("Alt", 1.25), ("", 1.25), ("", 1.25), ("Ctrl", 1.25)],
    ]

    def tecla(x, y, an, t, c="#3A3E44"):
        q = [v * k for v in (x + 0.6, y + 0.6, x + an - 0.6, y + u - 0.6)]
        d.rounded_rectangle(q, 2.2 * k, c3("#17191C"))
        q = [v * k for v in (x + 2.4, y + 1.6, x + an - 2.4, y + u - 4.6)]
        d.rounded_rectangle(q, 2 * k, c3(c))
        d.text(
            ((x + 4.6) * k, (y + 9.4) * k),
            t,
            c3("#E9E7E0" if c != "#FFC531" else "#1D1F23"),
            fuente((4.2 if len(t) == 1 else 2.8) / 0.7 * k, 500),
            "ls",
        ) if t else None

    for j, f in enumerate(F):
        x = 10
        for t, a in f:
            if t is not None:
                tecla(
                    x,
                    14 + j * u + (4 if j else 0),
                    a * u,
                    t,
                    "#FFC531"
                    if t in ("Esc", "Intro")
                    else "#2F3338"
                    if a > 1 and a < 6 or t[:1] == "F" and len(t) > 1
                    else "#3A3E44",
                )
            x += a * u
    x0 = 10 + 15 * u + 6
    for j in range(2):
        [tecla(x0 + i * u, 14 + (j + 1) * u + 4, u, "", "#2F3338") for i in range(3)]
    [tecla(x0 + i * u, 14 + 5 * u + 4, u, q, "#2F3338") for i, q in enumerate("   ")]
    tecla(x0 + u, 14 + 4 * u + 4, u, "", "#2F3338")
    [
        d.polygon([((x0 + a * u + 9.5 + px * 3) * k, (14 + b * u + 12 + py * 3) * k) for px, py in q], c3("#E9E7E0"))
        for a, b, q in (
            (0, 5, ((-1, 0), (1, -1), (1, 1))),
            (1, 5, ((-1, -1), (1, -1), (0, 1))),
            (2, 5, ((-1, -1), (1, 0), (-1, 1))),
            (1, 4, ((-1, 1), (1, 1), (0, -1))),
        )
    ]
    [
        tecla(x0 + 3 * u + 6 + i * u, 14 + (j + 1) * u + 4, u, str(q) if q else "")
        for j, f in enumerate(((7, 8, 9), (4, 5, 6), (1, 2, 3), (0, 0, 0)))
        for i, q in enumerate(f)
    ] if x0 + 6 * u + 6 < 434 else None
    return np.asarray(im.resize((w, h), Image.LANCZOS), "f4") / 255


def tapete(w=2048, h=966):
    """Tapete antiestático, 1400 x 660 mm: cuadrícula de un centímetro, reglas y sitio para cada tornillo."""
    k = w / 1400 * 2
    W, H = w * 2, h * 2
    im = Image.new("RGB", (W, H), c3("#17474A"))
    d = ImageDraw.Draw(im, "RGBA")
    L = lambda x0, y0, x1, y1, g, a, c="#8CCBAE": d.line(
        [v * k for v in (x0, y0, x1, y1)], (*c3(c), a), max(1, round(g * k))
    )
    T = lambda x, y, t, a, c="#CFE6DA", p=500, n="ls": d.text((x * k, y * k), t, c3(c), fuente(a / 0.7 * k, p), n)
    for i in range(3, 138):
        L(i * 10, 30, i * 10, 630, 0.5 if i % 5 else 0.9, 38 if i % 5 else 92)
    for j in range(3, 64):
        L(30, j * 10, 1370, j * 10, 0.5 if j % 5 else 0.9, 38 if j % 5 else 92)
    d.rounded_rectangle([v * k for v in (30, 30, 1370, 630)], 6 * k, None, (*c3("#FFC531"), 255), round(1.6 * k))
    for i in range(0, 135):
        L(30 + i * 10, 630, 30 + i * 10, 630 + (9 if i % 10 == 0 else 6 if i % 5 == 0 else 4), 0.7, 230, "#FFC531")
        T(30 + i * 10, 649, str(i), 5.2, "#FFC531", 500, "ms") if i % 10 == 0 and i else None
    for i, (t, r) in enumerate((("M3 × 5", 13), ("6-32", 15), ("M2 × 3", 10), ("Separador", 17))):
        x, y = 1306, 92 + i * 62
        d.ellipse([v * k for v in (x - r, y - r, x + r, y + r)], outline=c3("#CFE6DA"), width=round(1.1 * k))
        T(x - 26, y + 3, t, 6.4, n="rs")
    x, y, r = 96, 582, 32
    d.ellipse([v * k for v in (x - r, y - r, x + r, y + r)], c3("#FFC531"))
    for b in np.radians((20, 110)):
        u, v = np.array([np.cos(b), np.sin(b)]), np.array([-np.sin(b), np.cos(b)])
        d.polygon(
            [
                tuple((np.array([x, y]) + u * p * r * 0.66 + v * q * r * 0.145) * k)
                for p, q in ((-1, -1), (1, -1), (1, 1), (-1, 1))
            ],
            c3("#17474A"),
        )
    T(146, 594, "Tornillo Suelto", 30, "#F4F1E8", 700)
    T(148, 609, "Mesa de armado", 9, "#8CCBAE", 500)
    A = np.asarray(im.resize((w, h), Image.BOX), "f4") / 255
    n = espectral(h, w, 1.1, 77)
    return np.clip(A * (1 + n * 0.020)[..., None], 0, 1)


if __name__ == "__main__":
    sal = sys.argv[1]
    A = np.full((ALTO, ANCHO, 3), 0.5, "f4")
    pon = lambda n, im: A.__setitem__(
        (slice(CELDAS[n][1], CELDAS[n][1] + CELDAS[n][3]), slice(CELDAS[n][0], CELDAS[n][0] + CELDAS[n][2])), im
    )
    pon("mural", pintar(4096))
    pon("guia", guia(*CELDAS["guia"][2:]))
    pon("placas", placas(*CELDAS["placas"][2:]))
    pon("franja", franja(*CELDAS["franja"][2:]))
    pon("teclas", teclas(*CELDAS["teclas"][2:]))
    pon("liso", np.full((64, 64, 3), 0.93, "f4"))
    Image.fromarray((np.clip(A, 0, 1) * 255 + 0.5).astype("u1")).save(f"{sal}/grafica_albedo.png", compress_level=3)
    Image.fromarray((tapete() * 255 + 0.5).astype("u1")).save(f"{sal}/tapete_albedo.png", compress_level=3)
    print("gráfica lista")
