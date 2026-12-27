"""Mural del fondo: el canal tallado de Cumbemayo dobla en ángulo recto, igual que la pista de una placa, y termina en un zócalo que es un sol. Dibujo propio, en milímetros.
python mural.py salida.png [ancho_px]"""

import os, sys

AQ = os.path.dirname(os.path.abspath(__file__))
sys.path[:0] = [AQ, os.path.join(AQ, "..", "comun")]
import numpy as np
from PIL import Image, ImageDraw
from scipy.ndimage import distance_transform_cdt, gaussian_filter1d
from lienzo import fuente
from ruido import azar, espectral, suave

W, H = 8400, 3150  # lo que mide en la pared
NOCHE, BAJO, BRASA, ORO, ORO2, SOMBRA_ORO, BLANCO, ROJO = (
    "#0D363D",
    "#2B7A73",
    "#EDB377",
    "#FFC531",
    "#FFE08A",
    "#8C5F0C",
    "#F4F1E8",
    "#D9482B",
)
PIEDRA = ["#E3D9C8", "#C3B7A4", "#978B7D", "#645E59", "#3F4346"]
c3 = lambda c: tuple(int(c[i : i + 2], 16) for i in (1, 3, 5))
f3 = lambda c: np.array(c3(c), "f4") / 255


class Pared:
    def __init__(s, an):
        s.k = an / W * 2
        s.im = Image.new("RGB", (an * 2, round(H * s.k)))
        s.d = ImageDraw.Draw(s.im, "RGBA")

    def q(s, P):
        return [(x * s.k, y * s.k) for x, y in P]

    def poli(s, P, c, a=255):
        s.d.polygon(s.q(P), (*c3(c), a))
        return s

    def linea(s, P, w, c, a=255):
        s.d.line(s.q(P), (*c3(c), a), max(1, round(w * s.k)), "curve")
        r = w / 2
        for x, y in (P[0], P[-1]):
            s.d.ellipse([v * s.k for v in (x - r, y - r, x + r, y + r)], (*c3(c), a))
        return s

    def recta(s, P, w, c, a=255):
        """Trazo de esquinas vivas, para tramos horizontales y verticales."""
        for (x0, y0), (x1, y1) in zip(P[:-1], P[1:]):
            s.rect(min(x0, x1) - w / 2, min(y0, y1) - w / 2, max(x0, x1) + w / 2, max(y0, y1) + w / 2, c, a)
        return s

    def aro(s, x, y, r, w, c, a=255, dentro=None):
        s.d.ellipse([v * s.k for v in (x - r, y - r, x + r, y + r)], (*c3(c), a))
        s.d.ellipse([v * s.k for v in (x - r + w, y - r + w, x + r - w, y + r - w)], c3(dentro)) if dentro else None
        return s

    def rect(s, x0, y0, x1, y1, c, a=255, r=0):
        s.d.rounded_rectangle([v * s.k for v in (x0, y0, x1, y1)], r * s.k, (*c3(c), a))
        return s

    def texto(s, x, y, t, alto, c, peso=600, ancla="ls", an=100):
        s.d.text((x * s.k, y * s.k), t, c3(c), fuente(alto / 0.7 * s.k, peso, an), ancla)
        return s

    def recorta(s, P, base, capas):
        """Rellena el contorno P y pinta dentro, sin salirse, cada (tipo, puntos, color, ancho)."""
        P = np.asarray(P, float)
        lo, hi = P.min(0) - 4, P.max(0) + 4
        t = (max(1, int((hi[0] - lo[0]) * s.k)), max(1, int((hi[1] - lo[1]) * s.k)))
        im = Image.new("RGB", t, c3(base))
        d = ImageDraw.Draw(im, "RGBA")
        m = Image.new("L", t)
        ImageDraw.Draw(m).polygon([tuple((p - lo) * s.k) for p in P], 255)
        for tipo, Q, c, w, *a in capas:
            q = [tuple((np.array(p) - lo) * s.k) for p in Q]
            f = (*c3(c), a[0] if a else 255)
            d.polygon(q, f) if tipo == "p" else d.line(q, f, max(1, round(w * s.k)), "curve")
        s.im.paste(im, (round(lo[0] * s.k), round(lo[1] * s.k)), m)
        s.d = ImageDraw.Draw(s.im, "RGBA")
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


def fraile(m, x, base, alto, w, sem, tono=0):
    """Pilar de roca con cabeza redonda. La luz viene de la derecha, del zócalo."""
    r = azar(sem)
    n = 78
    t = 1 - np.linspace(1, 0, n) ** 1.25
    cue = 1 - 0.22 * np.exp(-(((t - 0.74) / 0.07) ** 2)) - 0.10 * np.exp(-(((t - 0.42) / 0.05) ** 2))
    per = np.where(t < 0.80, 1.12 - 0.20 * t, np.sqrt(np.clip(1 - ((t - 0.80) / 0.20) ** 2, 0, 1)) * 0.96)
    on = lambda k: (
        gaussian_filter1d(np.interp(t, np.linspace(0, 1, 9), r.normal(0, 1, 9)), n / 26)
        * w
        * 0.055
        * np.where(t > 0.95, 0.2, 1)
    )
    iz, de = x - w / 2 * per * cue + on(0), x + w / 2 * per * cue + on(1)
    y = base - t * alto
    P = [*zip(iz, y), *zip(de[::-1], y[::-1])]
    an = de - iz
    b, s1, s2, lz, g = (
        PIEDRA[1 + tono],
        PIEDRA[2 + tono],
        PIEDRA[min(4, 3 + tono)],
        PIEDRA[tono],
        PIEDRA[min(4, 3 + tono)],
    )
    q = gaussian_filter1d(np.repeat(r.uniform(0.72, 1.22, n // 6), 6), 1.6)
    C = [
        ("p", [*zip(iz - 20, y), *zip((iz + an * 0.44 * q)[::-1], y[::-1])], s1, 0),
        ("p", [*zip(iz - 20, y), *zip((iz + an * 0.17 * q)[::-1], y[::-1])], s2, 0),
        ("p", [*zip(de + 20, y), *zip((de - an * 0.17 * q)[::-1], y[::-1])], lz, 0),
    ]
    for k in range(int(alto / 95)):  # estratos: rajas horizontales que se curvan con el volumen
        h = r.uniform(0.05, 0.96)
        yy = base - h * alto
        i = min(n - 1, int(np.searchsorted(t, h)))
        a, z = iz[i], de[i]
        x0 = a + (z - a) * r.uniform(-0.05, 0.45)
        x1 = x0 + (z - a) * r.uniform(0.25, 0.7)
        u = np.linspace(0, 1, 9)
        C.append(
            (
                "l",
                [*zip(x0 + (x1 - x0) * u, yy + np.sin(u * np.pi) * w * 0.035 + r.normal(0, 2, 9))],
                g,
                r.uniform(4, 9),
                190,
            )
        )
    m.recorta(P, b, C)


def escalera(cx, base, cima, medio, n, asim=0.0):
    """Cerro en andenes: contorno escalonado."""
    h = (base - cima) / n
    I, D = [], []
    for i in range(n):
        w = medio * (1 - i / n) + 70
        I += [(cx - w * (1 + asim), base - i * h), (cx - w * (1 + asim), base - (i + 1) * h)]
        D += [(cx + w * (1 - asim), base - i * h), (cx + w * (1 - asim), base - (i + 1) * h)]
    return I + D[::-1]


def pintar(an=4096):
    m = Pared(an)
    Hp, Wp = m.im.height, m.im.width
    r = azar(8)
    # cielo: noche arriba, brasa hacia el horizonte por el lado de los cerros
    y = np.linspace(0, H, Hp // 4)[:, None]
    x = np.linspace(0, W, Wp // 4)[None]
    t = suave(200, 2050, y) ** 1.15
    cie = f3(NOCHE) * (1 - t[..., None]) + f3(BAJO) * t[..., None]
    b = suave(1050, 1900, y) * (suave(4300, 1500, x) * 0.9 + 0.10)
    cie = cie + (f3(BRASA) - cie) * (np.floor(b * 7) / 7 * 0.82)[..., None]
    m.im = Image.fromarray((np.clip(cie, 0, 1) * 255).astype("u1")).resize((Wp, Hp), Image.BICUBIC)
    m.d = ImageDraw.Draw(m.im, "RGBA")
    # estrellas = vías, unidas como constelaciones con quiebres de pista
    P = [
        (4950, 250),
        (5320, 430),
        (5320, 170),
        (5760, 300),
        (6180, 140),
        (6420, 430),
        (6900, 220),
        (7250, 480),
        (7640, 200),
        (8050, 420),
        (7990, 130),
        (3380, 300),
        (2920, 160),
        (2530, 360),
        (2150, 150),
        (1750, 260),
        (3560, 130),
    ]
    for a, b_, v in (
        (0, 1, 1),
        (1, 3, 0),
        (3, 4, 1),
        (4, 6, 0),
        (6, 7, 1),
        (7, 9, 0),
        (8, 10, 1),
        (11, 12, 0),
        (12, 13, 1),
        (13, 14, 0),
        (14, 15, 1),
        (11, 16, 1),
    ):
        (xa, ya), (xb, yb) = P[a], P[b_]
        d = min(abs(xb - xa), abs(yb - ya))
        q = (
            (xa + np.sign(xb - xa) * d, ya + np.sign(yb - ya) * d)
            if v
            else (xb - np.sign(xb - xa) * d, yb - np.sign(yb - ya) * d)
        )
        m.linea([(xa, ya), q, (xb, yb)], 7, "#5FA79C", 150)
    for i, (a, b_) in enumerate(P):
        m.aro(a, b_, 26 if i % 3 else 34, 11 if i % 3 else 14, ORO, 255, NOCHE)
    for _ in range(90):
        a, b_ = r.uniform(0, W), r.uniform(30, 1100) ** 1
        m.aro(a, b_, r.uniform(3, 7), 0, "#CFE6DA", int(r.uniform(90, 220)))
    # cerros lejanos: lisos a la izquierda, cada vez más en escalones a la derecha
    X = np.arange(0, W + 1, 12.0)
    for k, (al, am, c, paso, sem) in enumerate(
        ((1500, 210, "#4F8F86", 60, 3), (1680, 190, "#33716C", 75, 9), (1860, 150, "#1F5554", 90, 14))
    ):
        z = espectral(8, 1024, 2.7, sem)[3]
        z = np.interp(X / W, np.linspace(0, 1, 1024), z)
        Y = al - z * am * 0.62 - 90 * np.sin(X / W * 5 + k)
        xq = np.floor(X / (paso * 1.6)) * paso * 1.6
        Yq = np.round(np.interp(xq, X, Y) / paso) * paso
        e = suave(2600, 4300, X)
        Y = np.where(e > 0.5, Yq, Y)
        m.poli([(0, H), *zip(X, Y), (W, H)], c)
    m.poli([(0, H), (0, 2140), (W, 2140), (W, H)], "#123F43")
    # andenes: cada cerro es un haz de pistas paralelas
    e = 4.0
    gw, gh = int(W / e), int(H / e)
    capa = np.zeros((gh, gw, 4), "f4")
    verdes = [f3(c) for c in ("#1E5B52", "#2A7362", "#378A6C", "#1A4F4D", "#2F7F68", "#48A07A")]
    for cx, base, cima, medio, n, asim, sem in (
        (7500, 3150, 1230, 1500, 9, 0.12, 1),
        (5650, 3150, 1890, 1050, 7, -0.1, 4),
    ):
        im = Image.new("L", (gw, gh))
        ImageDraw.Draw(im).polygon([(a / e, b_ / e) for a, b_ in escalera(cx, base, cima, medio, n, asim)], 255)
        q = np.pad(np.asarray(im) > 0, ((0, 400), (300, 300)), "edge")
        d = distance_transform_cdt(q, "chessboard")[:gh, 300:-300].astype("f4") * e
        dentro = d > 0
        i = np.floor(d / 74).astype(int)
        f = d % 74
        col = np.stack(verdes)[(i * 5 + sem) % 6]
        raya = f < 13
        col = np.where(raya[..., None], np.where((i % 4 == 0)[..., None], f3(ORO), f3("#8CCBAE")), col)
        capa[dentro, :3] = col[dentro]
        capa[dentro, 3] = 1
    q = Image.fromarray((capa * 255).astype("u1"), "RGBA")
    q = Image.merge(
        "RGBA",
        [c.resize((Wp, Hp), Image.BICUBIC) for c in q.split()[:3]]
        + [q.getchannel("A").resize((Wp, Hp), Image.BICUBIC).point(lambda v: 255 if v > 127 else 0)],
    )
    m.im.paste(q, (0, 0), q)
    m.d = ImageDraw.Draw(m.im, "RGBA")
    for a, b_, w, h_ in (
        (6890, 1905, 150, 74),
        (7780, 1478, 130, 66),
        (7240, 1690, 130, 66),
        (8080, 2118, 160, 78),
        (6420, 2545, 150, 74),
        (5080, 2438, 140, 70),
    ):
        m.rect(a, b_ - h_, a + w, b_, "#C9CDCB", r=6).rect(
            a + w * 0.22, b_ - h_ - 4, a + w * 0.78, b_, "#3A2C24", r=4
        )  # casitas: componentes de dos puntas
    # rocas del fondo y frailones
    G = [
        (120, 2250, 1290, 330, 1, 1),
        (520, 2260, 1010, 270, 2, 1),
        (980, 2250, 1230, 300, 3, 1),
        (1500, 2260, 860, 250, 4, 1),
        (1960, 2250, 700, 230, 5, 1),
        (2370, 2260, 520, 200, 6, 1),
        (-60, 2330, 1010, 320, 11, 0),
        (330, 2350, 1540, 360, 12, 0),
        (760, 2350, 860, 300, 13, 0),
        (1230, 2340, 1120, 330, 14, 0),
        (1700, 2350, 640, 260, 15, 0),
        (2140, 2350, 820, 270, 16, 0),
        (2560, 2360, 440, 210, 17, 0),
        (2830, 2370, 250, 160, 18, 0),
    ]
    for a, b_, h_, w, s, t_ in G:
        fraile(m, a, b_, h_, w, s, t_)
    # laja del canal
    L = [
        (0, 2210),
        (420, 2170),
        (900, 2215),
        (1500, 2180),
        (2080, 2230),
        (2560, 2205),
        (2860, 2300),
        (3010, 2560),
        (2960, 2830),
        (3060, H),
        (0, H),
    ]
    rr = azar(31)
    gr = [
        ("l", [(a, b_), (a + rr.uniform(120, 420), b_ + rr.uniform(-22, 22))], PIEDRA[2], rr.uniform(4, 9), 170)
        for a, b_ in zip(rr.uniform(0, 2800, 46), rr.uniform(2260, 3130, 46))
    ]
    m.recorta(
        L,
        PIEDRA[1],
        [
            (
                "p",
                [
                    (0, 2210),
                    (420, 2170),
                    (900, 2215),
                    (1500, 2180),
                    (2080, 2230),
                    (2560, 2205),
                    (2860, 2300),
                    (2820, 2330),
                    (2540, 2246),
                    (2070, 2272),
                    (1500, 2224),
                    (900, 2258),
                    (420, 2212),
                    (0, 2252),
                ],
                PIEDRA[0],
                0,
            ),
            (
                "p",
                [
                    (2860, 2300),
                    (3010, 2560),
                    (2960, 2830),
                    (3060, H),
                    (2880, H),
                    (2800, 2840),
                    (2850, 2570),
                    (2740, 2320),
                ],
                PIEDRA[3],
                0,
            ),
            *gr,
        ],
    )
    # canal: hondo mientras es piedra, plano cuando es pista
    can = [
        (-60, 2700),
        (520, 2700),
        (520, 2440),
        (1010, 2440),
        (1010, 2800),
        (1560, 2800),
        (1560, 2480),
        (2130, 2480),
        (2130, 2730),
        (2700, 2730),
    ]
    m.recta([(a, b_ - 16) for a, b_ in can], 128, PIEDRA[4]).recta(
        [(a + 10, b_ + 14) for a, b_ in can], 118, PIEDRA[0]
    ).recta(can, 104, SOMBRA_ORO).recta([(a + 6, b_ + 12) for a, b_ in can], 82, ORO)
    m.recta([(a + 12, b_ + 32) for a, b_ in can], 11, ORO2)
    pista = chaflan([(2640, 2742), (3330, 2742), (3330, 1040), (3800, 1040)], 190)
    m.linea(pista, 84, ORO)
    for d in (1, 2, 3):
        m.linea(
            chaflan(
                [
                    (3010 + d * 26, 2742 + d * 122),
                    (3330 + d * 122, 2742 + d * 122),
                    (3330 + d * 122, 1040 + d * 122),
                    (3900, 1040 + d * 122),
                ],
                190,
            ),
            34,
            "#5FB59A",
        )
    # sol: chakana de pistas alrededor del zócalo
    cx, cy = 4200, 1040
    g = 3.0
    n = int(1700 / g)
    yy, xx = np.mgrid[-n : n + 1, -n : n + 1] * g
    u = 640
    cruz = np.zeros(xx.shape, bool)
    for a, b_ in ((1, 1 / 3), (2 / 3, 2 / 3), (1 / 3, 1)):
        cruz |= (np.abs(xx) < u * a) & (np.abs(yy) < u * b_)
    d = distance_transform_cdt(~cruz, "chessboard") * g
    al = np.where(cruz, 1, 0).astype("f4")
    col = np.zeros((*xx.shape, 3), "f4") + f3("#0B2C31")
    for i, (w, op) in enumerate(((34, 1), (22, 0.95), (16, 0.8), (12, 0.62), (9, 0.45))):
        a0 = 26 + i * 62
        k = (d > a0) & (d < a0 + w)
        col[k] = f3(ORO)
        al[k] = op
    k = cruz & (distance_transform_cdt(cruz, "chessboard") * g < 26)
    col[k] = f3(ORO)
    q = Image.fromarray((np.dstack([col, al]) * 255).astype("u1"), "RGBA").resize(
        (round(xx.shape[1] * g * m.k), round(xx.shape[0] * g * m.k)), Image.BICUBIC
    )
    m.im.paste(q, (round((cx - n * g) * m.k), round((cy - n * g) * m.k)), q)
    m.d = ImageDraw.Draw(m.im, "RGBA")
    m.rect(cx - 372, cy - 372, cx + 372, cy + 372, "#C7CCCB", r=26).rect(
        cx - 340, cy - 340, cx + 340, cy + 340, "#14191C", r=12
    ).poli([(cx - 334, cy + 334), (cx - 334, cy + 270), (cx - 270, cy + 334)], ORO)
    p = 31.5
    for i in range(-10, 11):
        for j in range(-10, 11):
            if max(abs(i), abs(j)) <= 3 or (i == -10 and j == 10):
                continue
            m.rect(
                cx + i * p - 9.5,
                cy + j * p - 9.5,
                cx + i * p + 9.5,
                cy + j * p + 9.5,
                ORO if (i + j) % 2 else "#F0B21F",
                r=3,
            )
    for a in range(-1, 2):
        for b_ in range(-1, 2):
            m.rect(cx + a * 62 - 20, cy + b_ * 62 - 26, cx + a * 62 + 20, cy + b_ * 62 + 26, "#8A6B4C", r=3)
    # haz que baja a la mesa y salidas a la derecha
    for i in range(8):
        a = cx - 245 + i * 70
        m.linea([(a, cy + 700 if abs(i - 3.5) < 2.9 else cy + 520), (a, H + 40)], 26, ORO if i % 2 else "#5FB59A")
    for i in range(4):
        q = 5060 + (3 - i) * 62
        m.linea(
            chaflan(
                [
                    (cx + 640, cy - 120 + i * 80),
                    (q, cy - 120 + i * 80),
                    (q, 1480 + i * 92),
                    (5330 - i * 30, 1480 + i * 92),
                ],
                110,
            ),
            22,
            ORO if i == 1 else "#5FB59A",
        ).aro(5330 - i * 30, 1480 + i * 92, 32, 13, ORO if i == 1 else "#5FB59A", 255, NOCHE)
    # clarinero: sombrero, poncho y un clarín más largo que la casa
    bx, by = 5650, 1890
    m.poli([(bx - 62, by), (bx - 50, by - 190), (bx - 6, by - 190), (bx - 14, by)], "#22282B").poli(
        [(bx + 20, by), (bx + 8, by - 190), (bx + 56, by - 190), (bx + 66, by)], "#2E3639"
    ).rect(bx - 78, by - 16, bx - 8, by, "#6B4A30", r=6).rect(bx + 16, by - 16, bx + 86, by, "#6B4A30", r=6)
    pon = [
        (bx - 40, by - 400),
        (bx + 46, by - 400),
        (bx + 120, by - 180),
        (bx + 96, by - 130),
        (bx - 96, by - 130),
        (bx - 120, by - 180),
    ]
    m.recorta(
        pon,
        ROJO,
        [
            ("p", [(bx - 40, by - 400), (bx - 6, by - 400), (bx - 50, by - 130), (bx - 130, by - 130)], "#A93220", 0),
            ("l", [(bx - 116, by - 200), (bx + 116, by - 200)], ORO, 13),
            ("l", [(bx - 106, by - 168), (bx + 106, by - 168)], BLANCO, 8),
        ],
    )
    m.linea([(bx + 40, by - 330), (bx + 128, by - 372), (bx + 190, by - 452)], 40, ROJO).aro(
        bx + 196, by - 458, 22, 0, "#8E5D3D"
    )
    m.rect(bx - 40, by - 505, bx + 46, by - 395, "#8E5D3D", r=34)
    m.linea([(bx + 40, by - 440), (bx + 1190, by - 905)], 25, "#E6C27C").linea(
        [(bx + 44, by - 436), (bx + 1190, by - 899)], 8, "#A87B38"
    )
    m.poli(
        [(bx + 1165, by - 915), (bx + 1300, by - 1010), (bx + 1325, by - 925), (bx + 1200, by - 880)], "#D8963C"
    ).poli([(bx + 1300, by - 1010), (bx + 1325, by - 925), (bx + 1345, by - 930), (bx + 1318, by - 1016)], "#7A4C1C")
    m.d.ellipse([v * m.k for v in (bx - 138, by - 530, bx + 146, by - 468)], c3("#EADFC4"))
    m.d.ellipse([v * m.k for v in (bx - 138, by - 516, bx + 146, by - 462)], c3("#CDBE9C"))
    m.d.ellipse([v * m.k for v in (bx - 136, by - 532, bx + 144, by - 474)], c3("#F1E8D0"))
    m.rect(bx - 62, by - 615, bx + 70, by - 500, "#F1E8D0", r=36).rect(
        bx - 62, by - 536, bx + 70, by - 512, "#1E2427"
    ).poli([(bx - 62, by - 590), (bx - 30, by - 614), (bx - 34, by - 538), (bx - 62, by - 538)], "#D5C8A8")
    # ichu y chip con el emblema de la casa
    for i in range(60):
        a = r.uniform(20, 3000)
        b_ = np.interp(
            a, [0, 420, 900, 1500, 2080, 2560, 2860, 3010], [2210, 2170, 2215, 2180, 2230, 2205, 2300, 2560]
        ) + r.uniform(0, 26)
        q = r.uniform(0.7, 1.4)
        for j in range(9):
            g_ = r.normal(0, 0.42)
            m.linea(
                [
                    (a, b_),
                    (a + np.sin(g_) * 46 * q, b_ - 62 * q),
                    (a + np.sin(g_) * 110 * q, b_ - 112 * q * np.cos(g_)),
                ],
                6,
                ["#D9B65A", "#B7943F", "#8D8238", "#E8CD80"][r.integers(4)],
            )
    a, b_ = 6230, 2700
    m.rect(a, b_, a + 620, b_ + 330, "#171B1E", r=20)
    [
        m.rect(a + 40 + i * 58, b_ - 34, a + 66 + i * 58, b_ + 4, "#C7CCCB").rect(
            a + 40 + i * 58, b_ + 326, a + 66 + i * 58, b_ + 364, "#C7CCCB"
        )
        for i in range(10)
    ]
    m.aro(a + 46, b_ + 284, 15, 0, "#3A4145")
    m.texto(a + 310, b_ + 158, "Zócalo", 88, BLANCO, 700, "ms").texto(
        a + 310, b_ + 244, "tienda de computadoras", 27, ORO, 500, "ms"
    )
    # medidas, como en un plano
    m.linea([(545, 2560), (640, 2560)], 6, BLANCO).linea([(545, 2560), (545, 2470)], 6, BLANCO)
    m.texto(652, 2632, "90°", 62, "#22282B", 700)
    m.texto(1620, 2990, "Cumbemayo", 118, "#22282B", 700, an=88)
    A = np.asarray(m.im.resize((an, Hp // 2), Image.BOX), "f4") / 255
    h, w = A.shape[:2]
    n1, n2 = espectral(512, 1024, 1.4, 5), espectral(512, 1024, 2.4, 6, estirar=(0.4, 1))
    z = lambda q: np.asarray(Image.fromarray(q.astype("f4"), "F").resize((w, h), Image.BICUBIC))
    return np.clip(A * (1 + z(n1) * 0.010 + z(n2) * 0.014 + azar(2).normal(0, 0.006, (h, w)))[..., None], 0, 1)


if __name__ == "__main__":
    A = pintar(int(sys.argv[2]) if len(sys.argv) > 2 else 4096)
    Image.fromarray((A * 255 + 0.5).astype("u1")).save(sys.argv[1])
    print(A.shape)
