"""Lo que se pinta sobre la ropa de la gente: polo de punto, felpa, lana tejida, pantalones, zapatillas, credencial. Las medidas van en metros sobre el cuerpo posado."""

import os, sys

sys.path[:0] = [os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "zocalo")]
import numpy as np
from PIL import Image, ImageDraw
from ruido import azar, espectral, suave
from cara import C_, mez, linea, bola
from persona_tienda import emblema
from tejido import motivo

vec = lambda *a: np.array(a, float)
unit = lambda v: v / (np.linalg.norm(v, axis=-1, keepdims=True) + 1e-12)
GRAFITO, AMARILLO = C_(47, 50, 57), C_(255, 197, 49)
punt = lambda s, p=0.0044, corte=-0.25: np.sin(s * 2 * np.pi / p) > corte  # puntadas


def letras(texto, alto_px, peso=700, ancho=100):
    """Máscara 0..1 de un texto."""
    from lienzo import fuente

    f = fuente(alto_px, peso, ancho)
    x0, y0, x1, y1 = f.getbbox(texto)
    im = Image.new("L", (x1 - x0 + 4, y1 - y0 + 4))
    ImageDraw.Draw(im).text((2 - x0, 2 - y0), texto, font=f, fill=255)
    return np.asarray(im, float) / 255


def estampa(im, u, v):
    """Lee una imagen en u, v de 0 a 1; fuera vale 0."""
    from scipy.ndimage import map_coordinates

    h, w = im.shape[:2]
    q = [v * h - 0.5, u * w - 0.5]
    return (
        map_coordinates(im, q, order=1, cval=0)
        if im.ndim == 2
        else np.stack([map_coordinates(im[..., k], q, order=1, cval=0) for k in range(im.shape[2])], -1)
    )


def brote(u, v):
    """El brote del vivero: un tallo y dos hojas; u, v de -1 a 1."""
    hoja = lambda x, y, a, l, w: (
        lambda p, q: (
            suave(0.0, 0.10, np.minimum(p, 1 - p))
            * suave(1.0, 0.80, np.abs(q) / (w * 4 * np.clip(p * (1 - p), 1e-3, 1)))
        )
    )((x * np.cos(a) + y * np.sin(a)) / l, (y * np.cos(a) - x * np.sin(a)) / l)
    y = v * -1
    tallo = suave(0.13, 0.08, np.abs(u)) * (y > -0.95) * (y < 0.10)
    return np.maximum(tallo, np.maximum(hoja(u, y + 0.15, 2.45, 1.15, 0.30), hoja(u, y - 0.02, 0.75, 1.20, 0.30)))


CASAS = {
    "tienda": dict(
        tela=GRAFITO,
        vivo=AMARILLO,
        emblema=emblema,
        nombre="Tornillo Suelto",
        franja=(29, 31, 35),
        letra=(255, 197, 49),
    ),
    "vivero": dict(
        tela=C_(44, 92, 62),
        vivo=C_(222, 236, 190),
        emblema=brote,
        nombre="Tierra Suelta",
        franja=(31, 90, 56),
        letra=(236, 246, 214),
    ),
}


class Taller:
    def __init__(self, at, M, r3, cfg, corte, bajo):
        self.at, self.M, self.r3, self.cfg, self.corte = at, M, r3, cfg, corte
        n = at.n
        self.bajo = bajo
        self.casa = CASAS[cfg.get("casa", "tienda")]
        self.fi = espectral(n, n, 0.7, 3)
        self.ve = espectral(n, n, 0.9, 5, estirar=(1, 0.10))
        self.ho = espectral(n, n, 0.9, 6, estirar=(0.10, 1))
        self.ub, self.ua = unit(M.codo - M.hombro), unit(M.mano - M.codo)
        self.lb = np.linalg.norm(M.codo - M.hombro)

    def lee(self, *c):
        m = self.at.en(*c)
        P, N, B, U, _, _ = self.at.lee(m)
        return m, P, N, B, U

    def brazo(self, P):
        S = P * 1.0
        S[:, 0] = np.abs(S[:, 0])
        return S, (S - self.M.hombro) @ self.ub, (S - self.M.codo) @ self.ua

    def sisa(self, S):
        """Distancia a la costura de la manga: positiva hacia el brazo. No depende de cómo se cortó la textura."""
        h = self.M.hombro
        return S[:, 0] - h[0] + 0.010 - 0.32 * (S[:, 1] - h[1])

    def costuras(self, P, N, S, tb, mg, manga=True):
        """Hombro, sisa y costados: surco y pespunte."""
        h = self.M.hombro
        sis = self.sisa(S)
        ho = (
            linea(P[:, 2] - h[2] - 0.012 - 0.10 * (S[:, 0] - 0.07), 0.0017)
            * (N[:, 1] > 0.35)
            * (P[:, 1] > h[1] - 0.02)
            * (sis < 0)
        )
        si = linea(sis, 0.0019) * suave(h[1] - 0.125, h[1] - 0.105, S[:, 1]) * manga
        la = linea(P[:, 2] - h[2] - 0.006, 0.0015) * (np.abs(N[:, 0]) > 0.8) * ~mg * (P[:, 1] < h[1] - 0.10)
        return np.maximum(np.maximum(ho, si), la)

    # ───── prendas de arriba
    def polo(self):
        at, M, T = self.at, self.M, self.casa
        h = M.hombro
        m, P, N, _, U = self.lee("torso", "manga", "mangaI")
        mg = at.en("manga", "mangaI")[m]
        S, tb, ta = self.brazo(P)
        n = self.r3(P, 0.055, 2)
        fi = self.fi[m]
        piq = np.sin(U[:, 0] * 2 * np.pi / 0.0040) * np.sin(U[:, 1] * 2 * np.pi / 0.0040)
        col = T["tela"] * (1 + 0.045 * n + 0.05 * fi + 0.05 * piq)[:, None]
        al = 0.45 * piq + 0.25 * fi
        cos = self.costuras(P, N, S, tb, mg)
        fin = self.lb * self.corte["manga"]
        t = fin - tb
        pu = suave(0.0265, 0.0250, t) * mg
        can = np.sin(U[:, 0] * 2 * np.pi / 0.0043)
        col = mez(col, T["tela"] * (0.93 + 0.10 * can)[:, None], pu)
        al = al * (1 - pu) + 0.8 * can * pu
        col = mez(col, T["vivo"] * (0.94 + 0.05 * can)[:, None], pu * linea(t - 0.0175, 0.0021))
        cos = np.maximum(cos, linea(t - 0.0262, 0.0014) * mg)
        do = P[:, 1] - self.bajo
        pes = linea(do - 0.021, 0.0008) * punt(U[:, 0]) * ~mg
        al = al - 0.6 * linea(do - 0.021, 0.0022) * ~mg
        # tapeta con tres botones
        ce = M.cuello[1] - 0.060
        ta_ = (P[:, 2] < -0.02) & ~mg & (P[:, 1] > ce - 0.125)
        bx = np.abs(P[:, 0])
        bo = np.maximum(bx - 0.0165, ce - 0.122 - P[:, 1])
        tap = suave(0.0006, -0.0006, bo) * ta_
        bor = linea(bo, 0.0016) * ta_
        pes = np.maximum(pes, linea(bo + 0.0028, 0.0007) * punt(P[:, 1] + P[:, 0]) * ta_)
        col = mez(col, T["tela"] * (0.95 + 0.05 * can)[:, None], tap * 0.6)
        cos = np.maximum(cos, bor)
        bot = np.zeros(len(P))
        aro = np.zeros(len(P))
        hoy = np.zeros(len(P))
        for y in (ce - 0.018, ce - 0.058, ce - 0.098):
            d = np.hypot(P[:, 0], P[:, 1] - y)
            bot = np.maximum(bot, suave(0.0058, 0.0050, d) * ta_)
            aro = np.maximum(aro, suave(0.0090, 0.0060, d) * ta_)
            hoy = np.maximum(hoy, suave(0.0013, 0.0007, np.hypot(bx - 0.0014, np.abs(P[:, 1] - y) - 0.0014)) * ta_)
        col = col * (1 - 0.34 * cos - 0.22 * aro * (1 - bot))[:, None]
        col = mez(col, T["tela"] * 1.55, pes * 0.8)
        col = mez(col, C_(26, 27, 31), bot)
        col = mez(col, C_(150, 152, 158), hoy * bot * 0.7)
        al = al - 1.1 * cos + 0.5 * pes + 1.8 * bot - 1.2 * hoy
        ru = 0.90 - 0.50 * bot
        # emblema bordado en el pecho y la marca en la espalda
        e = T["emblema"]((P[:, 0] + 0.072) / 0.0205, -(P[:, 1] - h[1] + 0.082) / 0.0205) * (P[:, 2] < h[2]) * ~mg
        hil = np.sin((P[:, 0] + P[:, 1]) * 2 * np.pi / 0.0036)
        col = mez(col, T["vivo"] * (0.93 + 0.07 * hil)[:, None], e)
        al = al * (1 - e) + e * (1.8 + 0.4 * hil)
        ru = ru - 0.30 * e
        tx = letras(T["nombre"], 90, 700, 100)
        w = 0.250
        a = w * tx.shape[0] / tx.shape[1]
        q = estampa(tx, (P[:, 0]) / w + 0.5, (h[1] - 0.070 - P[:, 1]) / a) * (P[:, 2] > h[2]) * ~mg
        col = mez(col, T["vivo"] * 0.97, q)
        ru = ru - 0.18 * q
        al = al * (1 - 0.5 * q) + 0.5 * q
        at.pon(m, col, al, ru, 1 - 0.25 * cos)
        # cuello de canalé con dos rayas
        m, P, N, _, U = self.lee("cuello")
        v = U[:, 1]
        vb = self.borde_cuello
        can = np.sin(U[:, 0] * 2 * np.pi / 0.0036)
        col = T["tela"] * (0.98 + 0.09 * can + 0.04 * self.fi[m])[:, None]
        ra = np.maximum(linea(v - vb + 0.0065, 0.0016), linea(v - vb + 0.0118, 0.0016))
        col = mez(col, T["vivo"] * (0.95 + 0.04 * can)[:, None], ra)
        at.pon(m, col, 0.8 * can, 0.90)

    def polera(self):
        """Polera de felpa en dos tonos, con bolsillo canguro y puños de canalé."""
        at, M = self.at, self.M
        h = M.hombro
        osc, cla = self.cfg.get("polera", (C_(104, 40, 44), C_(208, 198, 180)))
        m, P, N, _, U = self.lee("torso", "manga", "mangaI")
        mg = at.en("manga", "mangaI")[m]
        S, tb, ta = self.brazo(P)
        n = self.r3(P, 0.05, 2)
        fi = self.fi[m]
        pel = self.r3(P, 0.0042, 2)
        den = suave(0.0008, -0.0008, self.sisa(S))
        alt = P[:, 1] - h[1] + 0.118 + 0.06 * np.clip(S[:, 0] - 0.12, 0, 0.1)
        ya = suave(-0.0012, 0.0012, alt) * den
        bi = linea(alt + 0.006, 0.0042) * den
        col = mez(osc, cla, ya) * (1 + (0.05 * n + 0.040 * fi + 0.040 * pel) * (1 - 0.55 * ya))[:, None]
        col = mez(col, C_(52, 24, 30), bi)
        al = 0.35 * pel + 0.25 * fi
        cos = self.costuras(P, N, S, tb, mg)
        lt = np.linalg.norm(M.mano - M.codo)
        fin = lt * (self.corte["manga"] - 1) - ta
        can = np.sin(U[:, 0] * 2 * np.pi / 0.0058)
        pu = suave(0.055, 0.053, fin) * mg * (ta > 0)
        do = P[:, 1] - self.bajo
        pu = np.maximum(pu, suave(0.058, 0.056, do) * ~mg)
        col = mez(col, osc * (0.86 + 0.13 * can)[:, None], pu)
        al = al * (1 - pu) + 1.1 * can * pu
        cos = np.maximum(cos, np.maximum(linea(fin - 0.055, 0.0020) * mg * (ta > 0), linea(do - 0.058, 0.0020) * ~mg))
        x, y = S[:, 0], P[:, 1] - self.bajo - 0.064
        an = np.interp(y, [0, 0.055, 0.135], [0.142, 0.142, 0.095])
        bo = np.maximum(x - an, np.maximum(-y, y - 0.150))
        fr = (P[:, 2] < h[2] - 0.02) & ~mg
        bol = suave(0.001, -0.001, bo) * fr
        bor = linea(bo, 0.0022) * fr
        pes = np.maximum(linea(bo + 0.0055, 0.0008), linea(bo + 0.0115, 0.0008)) * fr * punt(P[:, 0] + P[:, 1])
        boca = fr * suave(0.010, 0.0, bo) * suave(0, 0.004, bo) * (y > 0.055) * (y < 0.140)
        cos = np.maximum(cos, bor)
        col = col * (1 - 0.32 * cos - 0.30 * boca)[:, None]
        col = mez(col, osc * 1.35, pes * 0.7)
        al = al - 1.2 * cos + 0.6 * pes + 0.5 * bol
        at.pon(m, col, al, 0.95, 1 - 0.25 * cos - 0.2 * boca)
        m, P, N, _, U = self.lee("capucha")
        n = self.r3(P, 0.05, 2)
        pel = self.r3(P, 0.0042, 2)
        c = self.capucha
        d = np.hypot(P[:, 0], P[:, 2] - c[2])
        den = np.zeros(len(P))
        col = mez(osc, cla * 0.96, den) * (1 + (0.05 * n + 0.040 * self.fi[m] + 0.040 * pel) * (1 - 0.5 * den))[:, None]
        cen = linea(P[:, 0], 0.0018) * (P[:, 2] > c[2])
        at.pon(m, col * (1 - 0.30 * cen)[:, None], 0.35 * pel - 1.1 * cen, 0.95)
        m, P, N, _, U = self.lee("forro")
        pel = self.r3(P, 0.0036, 3)
        som = suave(1.02, 0.80, np.linalg.norm((P - c - vec(0, 0.050, 0.010)) / vec(0.066, 0.060, 0.064), axis=1))
        self.at.pon(
            m, cla * 0.97 * (1 + 0.05 * pel + 0.04 * self.r3(P, 0.03, 2))[:, None], 2.2 * pel, 0.95, 1 - 0.25 * som
        )
        m, P, N, _, U = self.lee("cordon")
        tr = np.sin((U[:, 0] * 1.0 + U[:, 1] * 0.8) * 2 * np.pi / 0.0042)
        fin = suave(0.012, 0.010, np.minimum(np.abs(U[:, 0] - self.largo_cordon), 9))
        at.pon(
            m, mez(cla * (0.90 + 0.08 * tr)[:, None], C_(150, 150, 155), fin), 0.8 * tr * (1 - fin), 0.85 - 0.5 * fin
        )

    def punto(self, U, ancho, alto, vueltas):
        """Punto jersey: fila y columna de cada malla, y su relieve en V."""
        fx = U[:, 0] / ancho
        i = np.floor(fx)
        x = fx - i
        d = np.abs(x - 0.5) * 2
        fy = U[:, 1] / alto + 0.62 * d
        j = np.floor(fy)
        y = fy - j
        h = np.sqrt(np.clip(1 - (d * 2 - 1.02) ** 2 * 0.92, 0, 1)) * (0.72 + 0.28 * np.sin(np.pi * y))
        return i.astype(int) % vueltas, j.astype(int), h, y, d

    def chompa(self):
        """Chompa de lana: con rayas en la tienda; en el vivero, con una banda tejida de rombos y chakanas de dibujo propio."""
        at, M = self.at, self.M
        h = M.hombro
        tejida = self.cfg.get("casa") == "vivero"
        if tejida:
            pal = np.stack([C_(150, 104, 70), C_(226, 212, 184), C_(126, 38, 44), C_(46, 40, 52), C_(206, 150, 62)])
        else:
            pal = np.stack([C_(58, 88, 108), C_(228, 222, 208), C_(34, 50, 64)])
        base = pal[0]
        al_, m, P, N, _, U = 0.0066, *self.lee("torso", "manga", "mangaI")
        mg = at.en("manga", "mangaI")[m]
        S, tb, ta = self.brazo(P)
        an = np.where(mg, 0.38956 / 57, 1.03673 / 152)
        vu = np.where(mg, 57, 152)
        fx = U[:, 0] / an
        i = np.floor(fx)
        x = fx - i
        i = i.astype(int) % vu
        d = np.abs(x - 0.5) * 2
        fy = U[:, 1] / al_ + 0.60 * d
        j = np.floor(fy).astype(int)
        y = fy - j
        hi = np.sqrt(np.clip(1 - (d * 2 - 1.0) ** 2 * 0.95, 0, 1)) * (0.70 + 0.30 * np.sin(np.pi * y))
        # la banda empieza a la misma altura en el pecho y en las mangas
        j0 = np.where(mg, int((h[1] - (h[1] - 0.095)) / al_ + 1), int((self.alto - (h[1] - 0.070)) / al_))
        f = j - j0
        c = np.zeros(len(P), int)
        if tejida:
            K = np.full(len(P), 0)
            r = f - 7
            di = np.stack([motivo(0, 19), motivo(1, 19)])
            q = (r >= 0) & (r < 19)
            K[q] = di[(i[q] // 19) % 2, r[q], i[q] % 19]
            c[q] = np.array([3, 1, 4])[K[q]]
            for a, b, k in (
                (0, 1, 2),
                (2, 3, 1),
                (3, 5, 2),
                (5, 6, 1),
                (27, 28, 1),
                (28, 30, 2),
                (30, 31, 1),
                (32, 33, 2),
            ):
                c[(f >= a) & (f < b)] = k
            z = (f == 4) & (i % 2 == 0)
            c[z] = 4
        else:
            for a, b, k in ((0, 5, 1), (8, 10, 1), (13, 18, 2), (21, 23, 1), (26, 31, 1)):
                c[(f >= a) & (f < b)] = k
        lt = np.linalg.norm(M.mano - M.codo)
        fin = lt * (self.corte["manga"] - 1) - ta
        do = P[:, 1] - self.bajo
        pu = np.maximum(suave(0.058, 0.056, fin) * mg * (ta > 0), suave(0.056, 0.054, do) * ~mg)
        g = azar(3).random((400, 160))[j % 400, i]
        n = self.r3(P, 0.05, 2)
        hb = self.r3(np.stack([U[:, 0], U[:, 1] + d * 0.004, U[:, 0] * 0], -1), 0.0012, 2)
        can = np.cos(U[:, 0] / an * np.pi)
        hr = np.clip(0.5 + 0.62 * can, 0, 1)
        hh = hi * (1 - pu) + hr * pu * (0.8 + 0.2 * hi)
        col = pal[c] * (1 + 0.10 * (g - 0.5) + 0.05 * n + 0.05 * hb)[:, None]
        col = mez(col, base * 0.92, pu)
        col = col * (0.62 + 0.38 * hh**0.8)[:, None]
        at.pon(m, col, 2.6 * hh + 0.3 * hb, 0.96, 0.62 + 0.38 * hh)
        m, P, N, _, U = self.lee("cuello")
        can = np.cos(U[:, 0] * 2 * np.pi / 0.0072)
        hr = np.clip(0.5 + 0.6 * can, 0, 1)
        y = (U[:, 1] / 0.0060) % 1
        at.pon(
            m,
            base * 0.92 * (0.64 + 0.36 * hr * (0.85 + 0.15 * np.sin(np.pi * y)))[:, None],
            2.4 * hr,
            0.96,
            0.68 + 0.32 * hr,
        )

    # ───── de abajo
    def pantalon(self, tono, gasto=0.0, vaquero=True, pesp=C_(196, 138, 66)):
        """vaquero: cinco bolsillos y desgaste; si no, dril liso con raya marcada."""
        M = self.M
        m, P, N, _, U = self.lee("pierna", "piernaI")
        S = P * 1.0
        S[:, 0] = np.abs(S[:, 0])
        Q = M.pierna[::-1]
        cx, cz = np.interp(P[:, 1], Q[:, 0], Q[:, 1]), np.interp(P[:, 1], Q[:, 0], Q[:, 2])
        a = np.arctan2(S[:, 0] - cx, -(P[:, 2] - cz))
        ro, ca = M.rodilla[1], M.cadera[1]
        n = self.r3(P, 0.06, 2)
        fi, ve = self.fi[m], self.ve[m]
        tw = np.sin((U[:, 0] + U[:, 1]) * 2 * np.pi / 0.0046)
        osc, cla = tono
        arr = np.clip(self.r3(P * vec(1, 3.0, 1), 0.045, 2), -1, 1)
        luz = 0.12 + gasto * (
            0.62
            * np.exp(-(((a - 0.10) / 0.60) ** 2))
            * suave(ro - 0.16, ro + 0.02, P[:, 1])
            * suave(ca + 0.04, ca - 0.16, P[:, 1])
            + 0.45 * np.exp(-(((P[:, 1] - ro) / 0.070) ** 2)) * np.exp(-(((a - 0.05) / 0.7) ** 2))
            + 0.35 * np.exp(-(((np.abs(a) - 2.9) / 0.6) ** 2)) * suave(ro + 0.06, ca - 0.10, P[:, 1])
        )
        luz = np.clip(luz + (0.15 * arr * (luz > 0.14) + 0.05 * n) * (0.3 + 0.7 * gasto), 0, 1)
        hilo = 0.5 * fi + 0.5 * ve
        col = mez(osc, cla, luz) * (1 + 0.055 * hilo + 0.035 * tw)[:, None]
        ent = np.abs(S[:, 0])
        cos = np.maximum(linea(a - 1.60, 0.012), linea(ent - 0.001, 0.0028) * (P[:, 1] > ca - 0.10))
        cos = np.maximum(cos, linea(a + 1.45, 0.014) * (P[:, 1] < ca - 0.08))
        do = P[:, 1] - np.interp(P[:, 2], [M.tobillo[2] - 0.062, M.tobillo[2] + 0.012], [0.088, 0.030])
        dob = linea(do - 0.021, 0.0011) * punt(U[:, 0], 0.0046)
        if vaquero:
            pes = np.maximum(
                linea(np.abs(a - 1.60) - 0.07, 0.010),
                linea(ent - 0.0068, 0.0010) * (P[:, 1] > ca - 0.08) * (P[:, 2] < 0),
            )
            bx, by = S[:, 0] - 0.082, P[:, 1] - (ca - 0.008)
            bor = np.maximum(
                np.abs(bx) - 0.060 + 0.10 * np.clip(-by, 0, 1), np.maximum(by - 0.070, -by - 0.080 + np.abs(bx) * 0.34)
            )
            bols = P[:, 2] > cz
            pes = np.maximum(pes, np.maximum(linea(bor + 0.0035, 0.0010), linea(bor + 0.0100, 0.0010)) * bols)
            cos = np.maximum(cos, linea(bor, 0.0022) * bols)
            pun = punt(U[:, 0] + U[:, 1], 0.0046, -0.35)
            pes = np.maximum(pes * pun, dob)
            col = mez(col, col * 0.62, cos)
            col = mez(col, pesp, pes * 0.85)
            al = 0.30 * hilo + 0.25 * tw - 1.1 * cos + 0.6 * pes + 0.2 * luz
        else:
            ray = linea(a, 0.010) * (P[:, 1] < ca - 0.12)
            bo = (
                linea(P[:, 2] - cz - 0.15 * (P[:, 1] - ca - 0.02) + 0.005, 0.0016)
                * (np.abs(N[:, 0]) > 0.5)
                * (P[:, 1] > ca - 0.11)
            )
            cos = np.maximum(cos * 0.8, bo)
            col = mez(col, col * 0.66, cos)
            col = mez(col, col * 1.18, ray * 0.5)
            col = mez(col, col * 1.25, dob * 0.5)
            al = 0.22 * hilo + 0.22 * tw - 1.0 * cos + 1.0 * ray
        self.at.pon(m, col, al, 0.90 - 0.04 * luz, 1 - 0.28 * cos)

    def zapatillas(self, tela, puntera, suela, cordon, acento):
        """Se pinta en el sistema de la zapatilla: x hacia fuera, y arriba, -z la punta, con el tobillo en el origen."""
        m, _, N, P, U = self.lee("bota", "empeine")
        x, y, z = P.T
        fi = self.fi[m]
        bs = 0.0265 + 0.012 * suave(-0.085, -0.150, z) + 0.003 * suave(0.02, 0.06, z)
        su = suave(bs + 0.0008, bs - 0.0008, y)
        taco = suave(0.0085, 0.0070, y - 0.010 * suave(-0.095, -0.150, z))
        raya = linea(y - bs + 0.0060, 0.0010)
        mal = np.sin(U[:, 0] * 2 * np.pi / 0.0042) * np.sin(U[:, 1] * 2 * np.pi / 0.0042)
        lomo = np.interp(z, [-0.075, -0.02, 0.02], [0.0195, 0.0170, 0.021])
        ax = np.abs(x - 0.002)
        pun = suave(-0.108, -0.112, z + 9 * x * x) * (y < 0.062)
        ojal = (
            suave(0.0145, 0.0135, np.abs(ax - lomo - 0.0035) + 0.0095)
            * suave(-0.088, -0.084, z)
            * suave(0.004, -0.002, z)
            * suave(0.2, 0.4, N[:, 1] + 0.25)
        )
        len_ = (
            suave(lomo + 0.001, lomo - 0.001, ax) * suave(-0.090, -0.086, z) * suave(0.030, 0.022, z) * (N[:, 1] > 0.05)
        )
        tal = suave(0.040, 0.044, z + 0.10 * (y - 0.06)) * (y > bs)
        cuel = suave(0.0062, 0.0052, self.tope_zapato - y - 0.55 * np.clip(-z, 0, 0.05)) * 0
        d1 = (z + 0.012) - 0.62 * (y - 0.052)
        bar = (
            np.maximum(suave(0.0052, 0.0044, np.abs(d1 - 0.013)), suave(0.0052, 0.0044, np.abs(d1 + 0.004)))
            * suave(0.030, 0.034, ax + 0.5 * np.clip(0.05 - y, 0, 0.02))
            * suave(0.082, 0.078, y)
            * (y > bs)
        )
        col = tela * (1 + 0.055 * mal + 0.04 * fi)[:, None]
        col = mez(col, puntera * (1 + 0.03 * fi)[:, None], np.maximum(pun, ojal))
        col = mez(col, tela * 0.90, len_)
        col = mez(col, acento, np.maximum(tal, bar) * 0.97)
        gr = lambda k: 4 * k * (1 - k)
        cos = np.maximum.reduce([gr(np.clip(k, 0, 1)) for k in (pun * (y > bs), ojal, tal, bar)])
        hue = np.zeros(len(P))
        cord = np.zeros(len(P))
        som = np.zeros(len(P))
        for k in range(6):
            zk = -0.012 - 0.0138 * k
            hue = np.maximum(hue, suave(0.0022, 0.0014, np.hypot(z - zk, ax - lomo - 0.0035)) * ojal)
            d = z - zk - 0.16 * (ax - 0.010) + 0.0035 * np.sign(x - 0.002) * suave(0, 0.012, ax)
            ok = suave(lomo + 0.0045, lomo + 0.0030, ax) * (N[:, 1] > 0.1)
            cord = np.maximum(cord, np.clip(1.6 * linea(d, 0.0036), 0, 1) * ok)
            som = np.maximum(som, linea(d, 0.0078) * ok)
        tr = np.sin((x * 1.0 + z * 0.6) * 2 * np.pi / 0.0034)
        col = mez(col, C_(28, 28, 30), hue)
        col = col * (1 - 0.30 * som * (1 - cord))[:, None]
        col = mez(col, cordon * (0.95 + 0.05 * tr)[:, None], cord)
        col = mez(col, col * 0.74, cos * 0.55)
        col = mez(col, suela * (1 + 0.015 * fi)[:, None], su)
        col = mez(col, suela * 0.74, raya * su)
        col = mez(col, suela * 0.60, taco * su)
        al = (
            (0.35 * mal * (1 - np.maximum(pun, ojal)) + 0.7 * np.maximum(ojal, bar) - 1.0 * cos - 1.2 * hue)
            * (1 - cord)
            * (1 - su)
            + (1.6 * cord + 0.3 * tr * cord) * (1 - su)
            - 0.9 * raya * su
        )
        self.at.pon(
            m,
            col,
            al,
            0.82 - 0.22 * su - 0.20 * np.maximum(pun, ojal) * (1 - su) - 0.12 * cord,
            1 - 0.30 * som * (1 - cord) - 0.25 * raya * su,
        )

    def credencial(self, foto, nombre, cargo):
        T = self.casa
        m, P, N, _, U = self.lee("cinta")
        hi = np.sin((U[:, 0] + U[:, 1]) * 2 * np.pi / 0.0030)
        per = 0.034
        u = (U[:, 0] % per) / per
        e = T["emblema"]((u - 0.5) * per / 0.0042, (U[:, 1] - 0.00625) / 0.0042 * -1)
        col = mez(T["vivo"] * (0.95 + 0.04 * hi)[:, None], C_(40, 38, 34), e * 0.95)
        bor = suave(0.0011, 0.0004, np.minimum(U[:, 1], 0.0125 - U[:, 1]))
        self.at.pon(m, col * (1 - 0.15 * bor)[:, None], 0.5 * hi, 0.74)
        from lienzo import fuente

        k = 20
        w, h = 58 * k, 86 * k
        im = Image.new("RGB", (w * 2 + 2 * k, 92 * k), (128, 130, 135))
        d = ImageDraw.Draw(im)
        for x in (0, 59 * k):
            d.rounded_rectangle([x + k // 2, 3 * k, x + w + k // 2, 3 * k + h], 3 * k, fill=(246, 246, 244))
            d.rounded_rectangle([x + k // 2, 3 * k, x + w + k // 2, 3 * k + 17 * k], 3 * k, fill=T["franja"])
            d.rectangle([x + k // 2, 3 * k + 12 * k, x + w + k // 2, 3 * k + 17 * k], fill=T["franja"])
            d.rounded_rectangle(
                [x + k // 2 + 22 * k, 3 * k + 2 * k, x + k // 2 + 36 * k, 3 * k + int(4.6 * k)], k, fill=(150, 152, 158)
            )
            d.text(
                (x + k // 2 + 29 * k, 3 * k + int(11.6 * k)),
                T["nombre"],
                font=fuente(int(6.4 * k), 700),
                fill=T["letra"],
                anchor="mm",
            )
            y0 = 3 * k
            f = (
                Image.open(foto).convert("RGB")
                if os.path.exists(foto)
                else Image.new("RGB", (400, 460), (200, 205, 210))
            )
            a, b = f.size
            c = f.crop((int(a * 0.14), int(b * 0.10), int(a * 0.86), int(b * 0.10) + int(a * 0.72 * 1.12))).resize(
                (32 * k, int(35.8 * k)), Image.LANCZOS
            )
            im.paste(c, (x + k // 2 + 13 * k, y0 + 20 * k))
            d.text(
                (x + k // 2 + 29 * k, y0 + 64 * k), nombre, font=fuente(10.5 * k, 700), fill=T["franja"], anchor="mm"
            )
            d.text((x + k // 2 + 29 * k, y0 + 74 * k), cargo, font=fuente(6.6 * k, 500), fill=(84, 90, 99), anchor="mm")
            d.rectangle([x + k // 2, y0 + 80 * k, x + k // 2 + w, y0 + 83 * k], fill=T["letra"])
        q = np.asarray(im.resize((im.width // 8, im.height // 8), Image.LANCZOS), float) / 255
        m, P, N, _, U = self.lee("credencial")
        self.at.pon(m, estampa(q, U[:, 0] / 0.118, U[:, 1] / 0.092), 0, 0.26)

    # ───── piel de brazos y manos, boca
    def brazos(self, V, tono_vello=0.0, mascara=None):
        at, M, r3 = self.at, self.M, self.r3
        cs = [n for n in at.nom if n.startswith("brazo")]
        m = at.en(*cs)
        P, N, B, U, U0, _ = at.lee(m)
        S = P * 1.0
        S[:, 0] = np.abs(S[:, 0])
        c = self.cfg["cara"]
        tono, rubor, sombra = (C_(*c[k]) for k in ("piel", "rubor", "sombra"))
        n1, n2, n3 = r3(P, 0.031), r3(P + 3, 0.0085, 3), r3(P + 7, 0.0022, 2)
        E = M.E
        j = lambda n: E[f"{n}.R"][1]
        f1 = unit(M.mano - M.codo)
        tra = unit(j("finger2-1") - j("finger5-1"))
        pal = np.cross(tra, unit(j("finger3-2") - j("finger3-1")))
        pal *= np.sign(pal @ (E["finger1-3.R"][2] - j("finger2-1")))
        pal = unit(pal)
        Nn = N * 1.0
        Nn[:, 0] *= np.sign(P[:, 0])
        haz = Nn @ pal
        ta = (S - M.mano) @ f1
        mano = suave(-0.012, 0.010, ta)
        palma = suave(0.10, 0.55, haz) * mano
        dorso = suave(0.10, -0.35, haz) * mano
        col = tono * 0.985 * (1 + 0.034 * n1 + 0.028 * n2 + 0.016 * n3)[:, None]
        al = 0.16 * n3 + 0.12 * n2
        ru = np.zeros(len(P))
        pli = np.zeros(len(P))
        dedos = [(q, k) for q in (2, 3, 4, 5) for k in (1, 2, 3)] + [(1, 2), (1, 3)]
        for q, k in dedos:
            p = j(f"finger{q}-{k}")
            dd = S - p
            r = np.linalg.norm(dd, axis=1)
            ax = unit(E[f"finger{q}-{k}.R"][2] - p)
            s = dd @ ax
            ra = 0.0100 if k == 1 else 0.0075
            ru += (0.50 if k == 1 else 0.42) * np.exp(-((r / ra) ** 2)) * dorso
            ce = np.exp(-((r / (0.0085 if k > 1 else 0.011)) ** 4))
            pli = np.maximum(
                pli,
                ce
                * dorso
                * (k > 1)
                * np.maximum(
                    linea(s + 0.0004, 0.0007), 0.7 * np.maximum(linea(s - 0.0021, 0.0006), linea(s + 0.0026, 0.0006))
                ),
            )
            pli = np.maximum(pli, ce * palma * (k > 1) * linea(s, 0.0008))
        for q in range(1, 6):
            p = E[f"finger{q}-3.R"][2]
            ru += 0.38 * np.exp(-((np.linalg.norm(S - p, axis=1) / 0.0085) ** 2))
        a, b = j("finger2-1"), j("finger5-1")
        u, w = (S - b) @ tra / np.linalg.norm(a - b), (S - (a + b) / 2) @ f1  # líneas de la palma
        for q in (
            linea(w + 0.010 - 0.012 * (u - 0.5), 0.0011) * suave(-0.05, 0.1, u) * suave(1.02, 0.8, u),
            linea(w + 0.024 + 0.014 * (u - 0.3), 0.0011) * suave(0.1, 0.3, u),
            linea(w + 0.030 - 0.030 * np.clip(1 - u, 0, 1) ** 0.5 * 1 + 0.02 * u, 0.0010) * suave(0.2, 0.5, u),
        ):
            pli = np.maximum(pli, q * palma * 0.8)
        ven = (
            np.clip(1 - np.abs(r3(P * vec(1, 1, 1) + unit(f1) * 0, 0.021, 2)) / 0.10, 0, 1)
            * dorso
            * suave(0.055, 0.02, ta)
        )
        col = mez(col, rubor, ru * c.get("sonroja", 1) * (1 + 0.4 * n2))
        col = mez(col, mez(tono * 1.10, rubor, np.full(len(P), 0.22)), palma * 0.75)
        col = mez(col, col * (0.90, 0.95, 1.0), ven * 0.35)
        col = mez(col, sombra, pli * 0.45)
        al = al - 1.6 * pli + 0.8 * ven
        uni = mascara("fingernails", U0)
        co = suave(0.35, 0.65, uni)
        cut = np.clip(1 - np.abs(uni - 0.5) / 0.35, 0, 1)
        col = mez(col, mez(tono * 1.12, C_(226, 160, 148), np.full(len(P), 0.55)), co)
        col = mez(col, sombra, cut * 0.35)
        al = al * (1 - co) - 0.8 * cut + 1.0 * co
        r_ = 0.52 + 0.05 * n2 + 0.05 * n3 - 0.24 * co
        if tono_vello:
            gi = r3(P * 1.0 + unit(f1) * 0, 0.0013, 1)
            t_ = r3((P - np.outer(P @ f1, f1)) * 1.0 + np.outer(P @ f1, f1) * 0.14, 0.0011, 1)
            ve = suave(0.46, 0.66, t_ + 0.12 * gi) * suave(0.02, -0.05, ta) * suave(0.5, -0.2, haz) * tono_vello
            col = mez(col, C_(*c["pelo"][0]), ve * 0.40)
        at.pon(m, col, al, r_)

    def boca(self):
        if "dientes" in self.at.nom:
            m, P, N, B, U = self.lee("dientes")
            e = self.r3(P, 0.004, 2)
            ga = suave(self.encia[0], self.encia[1], np.abs(B[:, 1] - 6.60))
            self.at.pon(m, mez(C_(226, 217, 200) * (1 + 0.02 * e)[:, None], C_(150, 74, 72), ga), 0, 0.22 + 0.1 * ga)
        if "lengua" in self.at.nom:
            m, P, N, B, U = self.lee("lengua")
            self.at.pon(
                m, C_(150, 74, 70) * (1 + 0.06 * self.r3(P, 0.003, 2))[:, None], 0.4 * self.r3(P, 0.0015, 1), 0.38
            )


ROPA = {
    "asesora": dict(
        arriba="polo",
        pantalon=dict(tono=(C_(27, 36, 60), C_(74, 94, 130)), gasto=0.45),
        zapatillas=dict(
            tela=C_(226, 224, 218),
            puntera=C_(236, 234, 229),
            suela=C_(232, 230, 224),
            cordon=C_(244, 243, 239),
            acento=C_(255, 197, 49) * 0.97,
        ),
    ),
    "cajero": dict(
        arriba="polo",
        pantalon=dict(tono=(C_(38, 39, 44), C_(66, 68, 74)), vaquero=False),
        zapatillas=dict(
            tela=C_(38, 40, 45),
            puntera=C_(30, 31, 35),
            suela=C_(226, 224, 218),
            cordon=C_(214, 214, 212),
            acento=C_(74, 78, 86),
        ),
    ),
    "cliente": dict(
        arriba="polera",
        pantalon=dict(tono=(C_(40, 58, 94), C_(140, 164, 194)), gasto=0.66),
        zapatillas=dict(
            tela=C_(206, 206, 202),
            puntera=C_(128, 130, 134),
            suela=C_(236, 235, 230),
            cordon=C_(240, 240, 238),
            acento=C_(150, 48, 50),
        ),
    ),
    "clienta": dict(
        arriba="chompa",
        pantalon=dict(tono=(C_(42, 38, 46), C_(74, 68, 76)), vaquero=False),
        zapatillas=dict(
            tela=C_(86, 56, 40),
            puntera=C_(74, 46, 33),
            suela=C_(58, 48, 42),
            cordon=C_(56, 38, 30),
            acento=C_(98, 66, 48),
        ),
    ),
    "viverista": dict(
        arriba="polo",
        pantalon=dict(tono=(C_(98, 84, 62), C_(134, 118, 90)), vaquero=False),
        zapatillas=dict(
            tela=C_(92, 66, 44),
            puntera=C_(74, 52, 36),
            suela=C_(52, 44, 38),
            cordon=C_(168, 140, 96),
            acento=C_(116, 84, 56),
        ),
    ),
    "cobrador": dict(
        arriba="polo",
        pantalon=dict(tono=(C_(34, 46, 72), C_(92, 114, 146)), gasto=0.5),
        zapatillas=dict(
            tela=C_(70, 74, 70),
            puntera=C_(54, 58, 55),
            suela=C_(214, 210, 200),
            cordon=C_(222, 220, 212),
            acento=C_(96, 124, 92),
        ),
    ),
    "vecino": dict(
        arriba="polera",
        pantalon=dict(tono=(C_(52, 50, 48), C_(104, 100, 96)), gasto=0.5),
        zapatillas=dict(
            tela=C_(186, 116, 60),
            puntera=C_(222, 214, 200),
            suela=C_(232, 228, 218),
            cordon=C_(238, 236, 230),
            acento=C_(52, 72, 92),
        ),
    ),
    "vecina": dict(
        arriba="chompa",
        pantalon=dict(tono=(C_(38, 50, 76), C_(108, 130, 160)), gasto=0.4),
        zapatillas=dict(
            tela=C_(196, 190, 178),
            puntera=C_(228, 224, 214),
            suela=C_(236, 232, 224),
            cordon=C_(240, 238, 232),
            acento=C_(156, 62, 58),
        ),
    ),
}
