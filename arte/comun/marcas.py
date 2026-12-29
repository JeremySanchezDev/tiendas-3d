"""Las marcas de las dos tiendas como dibujo de un solo hilo, para bordarlas: mascara(u, v) con u, v de -1 a 1 (v crece hacia arriba)."""

import numpy as np
from PIL import Image, ImageDraw

LADO = 512
CUBO = (
    ((27, 13.5), (46.5, 24.75), (27, 36), (7.5, 24.75)),
    ((5.3, 28.5), (25, 39.8), (25, 62), (5.3, 50.7)),
    ((29, 39.8), (48.7, 28.5), (48.7, 50.7), (29, 62)),
    ((52, 2), (60, 2), (63, 5), (63, 9), (60.9, 11.25), (63, 13.5), (63, 17.5), (60, 20.5), (52, 20.5), (52, 16.8), (58.4, 16.8), (59.3, 15.9), (59.3, 14), (58.4, 13.1), (54, 13.1), (54, 9.4), (58.4, 9.4), (59.3, 8.5), (59.3, 6.6), (58.4, 5.7), (52, 5.7)),
)
bez = lambda *q: [
    tuple(sum(c * np.array(p, float) for c, p in zip(((1 - t) ** 3, 3 * t * (1 - t) ** 2, 3 * t * t * (1 - t), t**3), q)))
    for t in np.linspace(0, 1, 16)
]
HOJAS = (
    bez((23, 31), (22, 17), (13, 9), (0, 9)) + bez((0, 9), (0, 23), (8, 31), (23, 31)),
    bez((23, 26), (23, 11), (31, 2), (46, 1)) + bez((46, 1), (46, 16), (38, 26), (23, 26)),
)
TRAZO = ((8, 40), (16, 35.5), (25.5, 55), (34.5, 32), (59, 32))
# de un solo hilo las hojas se confundirían con la raya: van aparte y sin tallo
BORDADA = ((3, 38), (11.5, 33), (21, 57), (31, 29), (62, 29))


def pinta(d, que, x, y, lado, color):
    """La dibuja con PIL en un cuadrado de ese lado. color: uno para todo o uno por pieza (tres caras y el 3; trazo y dos hojas)."""
    k = lado / 64
    c = color if isinstance(color, (list, tuple)) and isinstance(color[0], (list, tuple, str)) else [color] * 4
    p = lambda P, e=1.0, dx=0.0, dy=0.0: [(x + (a * e + dx) * k, y + (b * e + dy) * k) for a, b in P]
    if que == "cubo":
        for P, q in zip(CUBO, c):
            d.polygon(p(P), fill=q)
        return
    if que == "bordada":
        d.line(p(BORDADA), fill=c[0], width=max(1, round(6 * k)), joint="curve")
        for P in HOJAS:
            d.polygon(p(P, 0.62, 31, 2.5), fill=c[0])
        return
    d.line(p(TRAZO), fill=c[0], width=max(1, round(6.5 * k)), joint="curve")
    d.line(p(((45, 32), (45, 22))), fill=c[0], width=max(1, round(4 * k)))
    for P, q in zip(HOJAS, c[1:]):
        d.polygon(p(P, 0.76, 27.5, 6), fill=q)


def bordado(que):
    im = Image.new("L", (LADO * 2, LADO * 2))
    pinta(ImageDraw.Draw(im), que, 0, 0, LADO * 2, 255)
    A = np.asarray(im.resize((LADO, LADO), Image.LANCZOS), "f4") / 255

    def mascara(u, v):
        x, y = (np.asarray(u) + 1) / 2 * LADO - 0.5, (1 - np.asarray(v)) / 2 * LADO - 0.5
        dentro = (x > 0) & (y > 0) & (x < LADO - 1) & (y < LADO - 1)
        x, y = np.clip(x, 0, LADO - 1.001), np.clip(y, 0, LADO - 1.001)
        i, j = x.astype(int), y.astype(int)
        a, b = x - i, y - j
        r = (A[j, i] * (1 - a) + A[j, i + 1] * a) * (1 - b) + (A[j + 1, i] * (1 - a) + A[j + 1, i + 1] * a) * b
        return r * dentro

    return mascara


cubo, raiz = bordado("cubo"), bordado("bordada")
