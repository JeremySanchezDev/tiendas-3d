"""Lienzo para dibujar superficies técnicas en milímetros: color, metal, rugosidad, relieve y oclusión a la vez."""

import numpy as np
from PIL import Image, ImageDraw, ImageFont
from ruido import azar, espectral, normal_de, suave

SS = 2  # se dibuja al doble y se promedia: bordes limpios
_F = {}


def fuente(px, peso=500, ancho=100, cara="bahnschrift"):
    k = (int(round(px)), peso, ancho, cara)
    if k not in _F:
        f = ImageFont.truetype(f"C:/Windows/Fonts/{cara}.ttf", max(4, k[0]))
        if cara == "bahnschrift":
            f.set_variation_by_axes([peso, ancho])
        _F[k] = f
    return _F[k]


def lin(*c):
    """Color de pantalla 0..255 o '#rrggbb' -> lineal? No: los mapas de color se guardan en sRGB; aquí solo se pasa a 0..1."""
    if isinstance(c[0], str):
        h = c[0].lstrip("#")
        c = [int(h[i : i + 2], 16) for i in (0, 2, 4)]
    return np.array(c, "f4") / 255


class Lienzo:
    def __init__(s, mmw, mmh, k, color=(0.9, 0.9, 0.9), rug=0.5, metal=0.0):
        """mmw x mmh milímetros a k píxeles por milímetro."""
        s.mw, s.mh, s.k = mmw, mmh, k
        s.W, s.H = max(4, round(mmw * k)), max(4, round(mmh * k))
        f = lambda v: np.full((s.H, s.W), v, "f4")
        s.C = np.ones((s.H, s.W, 3), "f4") * np.asarray(color, "f4")
        s.M, s.R, s.Z, s.O = f(metal), f(rug), f(0), f(1)

    def capa(s):
        im = Image.new("L", (s.W * SS, s.H * SS))
        s._d = ImageDraw.Draw(im)
        s._i = im
        return s

    # dibujo sobre la capa abierta (coordenadas en mm)
    def e(s, v):
        return v * s.k * SS

    def caja(s, x0, y0, x1, y1, r=0, v=255):
        q = [s.e(x0), s.e(y0), s.e(x1) - 1, s.e(y1) - 1]
        if q[2] < q[0] or q[3] < q[1]:
            q = [q[0], q[1], max(q[0], q[2]), max(q[1], q[3])]
        (s._d.rounded_rectangle(q, s.e(r), fill=v) if r else s._d.rectangle(q, fill=v))
        return s

    def disco(s, x, y, r, v=255):
        s._d.ellipse([s.e(x - r), s.e(y - r), s.e(x + r), s.e(y + r)], fill=v)
        return s

    def aro(s, x, y, r, g, v=255):
        s._d.ellipse([s.e(x - r), s.e(y - r), s.e(x + r), s.e(y + r)], outline=v, width=max(1, round(s.e(g))))
        return s

    def marco(s, x0, y0, x1, y1, g, r=0, v=255):
        s._d.rounded_rectangle([s.e(x0), s.e(y0), s.e(x1), s.e(y1)], s.e(r), outline=v, width=max(1, round(s.e(g))))
        return s

    def linea(s, P, g, v=255):
        q = [(s.e(a), s.e(b)) for a, b in P]
        w = max(1, round(s.e(g)))
        s._d.line(q, fill=v, width=w, joint="curve")
        return s

    def poli(s, P, v=255):
        s._d.polygon([(s.e(a), s.e(b)) for a, b in P], fill=v)
        return s

    def texto(s, x, y, t, alto, peso=500, ancla="lm", ancho=100, v=255, giro=0, aire=0):
        """alto = altura de mayúscula en mm. aire = separación extra entre letras (en alturas)."""
        f = fuente(s.e(alto) / 0.70, peso, ancho)
        if giro or aire:
            anchos = [f.getlength(c) + aire * s.e(alto) for c in t]
            w = int(sum(anchos)) + 4
            h = int(s.e(alto) * 1.9)
            im = Image.new("L", (max(1, w), h))
            d = ImageDraw.Draw(im)
            q = 0
            if aire:
                for c, a in zip(t, anchos):
                    d.text((q, h / 2), c, fill=v, font=f, anchor="lm")
                    q += a
            else:
                d.text((0, h / 2), t, fill=v, font=f, anchor="lm")
            im = im.rotate(giro, expand=True) if giro else im
            W, H = im.size
            X, Y = s.e(x), s.e(y)
            dx = {"l": 0, "m": -w / 2, "r": -w}[ancla[0]]
            a = np.radians(giro)
            cx, cy = X + (dx + w / 2) * np.cos(a), Y - (dx + w / 2) * np.sin(a)
            s._i.paste(Image.new("L", im.size, 255), (int(cx - W / 2), int(cy - H / 2)), im)
            return s
        s._d.text((s.e(x), s.e(y)), t, fill=v, font=f, anchor=ancla)
        return s

    def ancho_texto(s, t, alto, peso=500, ancho=100):
        return fuente(s.e(alto) / 0.70, peso, ancho).getlength(t) / (s.k * SS)

    def glifo(s, x, y, lado, G, v=255):
        n = len(G)
        c = lado / n
        for j, f in enumerate(G):
            for i, q in enumerate(f):
                if q != ".":
                    s.caja(
                        x + i * c - 0.004 * lado,
                        y + j * c - 0.004 * lado,
                        x + (i + 1) * c + 0.004 * lado,
                        y + (j + 1) * c + 0.004 * lado,
                        0,
                        v,
                    )
        return s

    def mascara(s):
        return np.asarray(s._i.resize((s.W, s.H), Image.BOX), "f4") / 255

    def pinta(s, color=None, metal=None, rug=None, z=None, o=None, a=1.0, m=None, var=0.0, sem=0):
        """Vuelca la capa abierta (o la máscara m): solo cambia lo que se nombra. z suma relieve en mm."""
        m = (s.mascara() if m is None else m) * a
        q = m[..., None]
        if color is not None:
            c = np.asarray(color, "f4")
            c = c if c.ndim == 3 else np.broadcast_to(c, s.C.shape)
            if var:
                c = c * (1 + var * espectral(s.H, s.W, 1.2, sem)[..., None])
            s.C = s.C * (1 - q) + c * q
        if metal is not None:
            s.M = s.M * (1 - m) + metal * m
        if rug is not None:
            s.R = s.R * (1 - m) + rug * m
        if z is not None:
            s.Z = s.Z + z * m
        if o is not None:
            s.O = s.O * (1 - m * (1 - o))
        return s

    def final(s, W, H, fuerza=1.0, periodica=False):
        """-> albedo (rgb + metal) y nra, al tamaño de la celda."""
        n = normal_de(s.Z * s.k, fuerza, periodica)
        A = np.dstack([np.clip(s.C, 0, 1), np.clip(s.M, 0, 1)])
        N = np.dstack([n[..., 0] * 0.5 + 0.5, n[..., 1] * 0.5 + 0.5, np.clip(s.R, 0.04, 1), np.clip(s.O, 0, 1)]).astype(
            "f4"
        )
        if (s.H, s.W) == (H, W):
            return A.astype("f4"), N
        r = lambda x: np.dstack(
            [
                np.asarray(Image.fromarray(x[..., k].astype("f4"), "F").resize((W, H), Image.LANCZOS))
                for k in range(x.shape[2])
            ]
        )
        return np.clip(r(A), 0, 1), np.clip(r(N), 0, 1)


# Emblema de cada marca: motivos escalonados, como los de los tejidos incas, en una cuadrícula de 9 x 9
GLIFO = {
    "Kuntur": [
        "....#....",
        "...###...",
        "#..#.#..#",
        "##.###.##",
        "#########",
        ".#######.",
        "..##.##..",
        "...#.#...",
        "...#.#...",
    ],
    "Puma": [
        "##.....##",
        "###...###",
        "#########",
        "#.##.##.#",
        "#########",
        ".##...##.",
        ".#######.",
        "..#.#.#..",
        "...###...",
    ],
    "Pacha": [
        "...###...",
        "...###...",
        ".#######.",
        "###...###",
        "###.#.###",
        "###...###",
        ".#######.",
        "...###...",
        "...###...",
    ],
    "Yachay": [
        "#########",
        "#.......#",
        "#.#####.#",
        "#.#...#.#",
        "#.#.#.#.#",
        "#.###.#.#",
        "#.....#.#",
        "#######.#",
        "........#",
    ],
    "Inti": [
        "#...#...#",
        ".#.....#.",
        "...###...",
        "..#####..",
        "#.##.##.#",
        "..#####..",
        "...###...",
        ".#.....#.",
        "#...#...#",
    ],
    "Qori": [
        "....#....",
        "...###...",
        "..##.##..",
        ".##.#.##.",
        "##.###.##",
        ".##.#.##.",
        "..##.##..",
        "...###...",
        "....#....",
    ],
    "Rumi": [
        "####.####",
        "####.####",
        "##...####",
        "##.######",
        "...#...##",
        "##.###.##",
        "##.###...",
        "##.######",
        "##.######",
    ],
    "Wayra": [
        "######...",
        "#....#...",
        "#.##.#..#",
        "#..#.#.##",
        "####.#.#.",
        "...#.#.#.",
        ".###.#.#.",
        ".#...###.",
        ".#######.",
    ],
}
