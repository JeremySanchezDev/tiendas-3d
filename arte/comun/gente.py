"""Las personas que atienden y visitan la tienda. El cuerpo sale de la malla anatómica libre (humano.py), la ropa es tela simulada y la piel, el pelo y los ojos se pintan (cara.py).
HUMANOS=carpeta python gente.py ...   (ver el final del archivo; CARAS=4 saca la cabeza desde cuatro lados)"""

import os, sys

AQ = os.path.dirname(os.path.abspath(__file__))
sys.path[:0] = [AQ]
import numpy as np
from scipy.spatial import cKDTree
import humano as H, cara as K
from ruido import Ruido3, azar, espectral, normal_de, suave, a8
from PIL import Image

vec = lambda *a: np.array(a, float)
unit = lambda v: v / (np.linalg.norm(v, axis=-1, keepdims=True) + 1e-12)
C_, mez, linea = K.C_, K.mez, K.linea


def sonrie(k, ojos=0.5):
    return (
        ("faceunits/jawOpen", -0.05),
        ("faceunits/mouthSmileLeft", k),
        ("faceunits/mouthSmileRight", k),
        ("faceunits/cheekSquintLeft", k * ojos),
        ("faceunits/cheekSquintRight", k * ojos),
    )


# un polo a la medida: sigue la cintura en vez de caer recto
ENTALLADO = dict(ancho=0.008, cae=0.10, ancho_manga=0.012, vuelo=0.35)
CENIDO = dict(ancho=0.005, ancho_pierna=0.002, boca=0.050, vuelo=0.30)
PERSONAS = {
    # quien asesora: abre la conversación sobre qué comprar y enseña a armar
    "asesora": dict(
        cuerpo=dict(
            hombre=0,
            vejez=0.0,
            musculo=0.52,
            peso=0.42,
            alto=1.67,
            ideal=0.85,
            etnia=(0.0, 0.90, 0.10),
            detalles={
                "nose/nose-scale-horiz-decr": 0.35,
                "nose/nose-scale-vert-decr": 0.30,
                "nose/nose-point-width-decr": 0.30,
                "nose/nose-nostrils-width-decr": 0.40,
                "nose/nose-point-up": 0.35,
                "head/head-oval": 0.40,
                "head/head-fat-decr": 0.45,
                "forehead/forehead-scale-vert-decr": 0.35,
                "cheek/*-cheek-bones-incr": 0.45,
                "head/head-scale-horiz-decr": 0.20,
                "chin/chin-width-decr": 0.75,
                "chin/chin-bones-decr": 0.80,
                "chin/chin-triangle": 0.35,
                "chin/chin-height-decr": 0.40,
                "eyes/*-eye-scale-incr": 1.20,
                "eyes/*-eye-height2-incr": 0.15,
                "eyes/*-eye-corner2-up": 0.40,
                "mouth/mouth-upperlip-volume-incr": 0.35,
                "mouth/mouth-lowerlip-volume-incr": 0.50,
                "mouth/mouth-cupidsbow-incr": 0.25,
                "mouth/mouth-scale-horiz-decr": 0.45,
                "torso/measure-waist-circ-decr": 0.42,
                "torso/measure-hips-circ-incr": 0.25,
                "torso/measure-bust-circ-incr": 0.25,
                "buttocks/buttocks-volume-incr": 0.30,
                "breast/female-young-averagemuscle-averageweight-maxcup-maxfirmness": 0.30,
            },
        ),
        cara=dict(
            sem=3,
            piel=(222, 170, 143),
            rubor=(216, 118, 102),
            sombra=(150, 98, 80),
            labios=(190, 92, 88),
            pelo=((42, 28, 21), (150, 104, 68)),
            tono_ceja=(36, 23, 18),
            raiz=(0.62, 0.20),
            ceja=0.62,
            arco=0.95,
            cejas=0.78,
            brillo=0.28,
            lunares=1,
            ojera=0.05,
            sonroja=0.70,
            delineado=1.0,
            tersa=0.7,
            iris=((56, 50, 32), (128, 118, 76)),
        ),
        linea="mujer",
        gesto=sonrie(0.30, 0.10),
        cuello=0.079,
        solapa=0.70,
        corte=ENTALLADO,
        corte_abajo=CENIDO,
        estilo=dict(hacia=(0, 7.72, -0.62), borde=0.06, alza=0.0150, cola=True, cerquillo=0.165, aretes=0.0040),
    ),
    # quien cobra
    "cajero": dict(
        cuerpo=dict(
            hombre=1,
            vejez=0.08,
            musculo=0.60,
            peso=0.52,
            alto=1.78,
            etnia=(0.0, 0.12, 0.88),
            detalles={
                "head/head-oval": 0.35,
                "chin/chin-jaw-drop-incr": 0.20,
                "cheek/*-cheek-bones-incr": 0.35,
                "eyes/*-eye-scale-incr": 0.30,
            },
        ),
        cara=dict(
            sem=11,
            piel=(104, 66, 48),
            rubor=(118, 58, 46),
            sombra=(66, 40, 31),
            labios=(112, 64, 58),
            pelo=((12, 10, 10), (40, 32, 28)),
            ceja=1.15,
            arco=0.6,
            densa=1.3,
            cejas=0.74,
            brillo=0.50,
            lunares=2,
            ojera=0.14,
            barba=0.45,
            sonroja=0.4,
            tersa=0.3,
        ),
        linea="hombre",
        gesto=sonrie(0.30),
        estilo=dict(hacia=(0.0, 8.30, -0.10), borde=0.05, alza=0.0055, rapado=(6.95, 7.62)),
        lentes=True,
    ),
    # un cliente que mira tarjetas gráficas
    "cliente": dict(
        cuerpo=dict(
            hombre=1,
            vejez=0,
            musculo=0.54,
            peso=0.44,
            alto=1.80,
            etnia=(0.0, 1.0, 0.0),
            detalles={
                "eyes/*-eye-scale-incr": 0.35,
                "nose/nose-hump-incr": 0.25,
                "head/head-oval": 0.30,
                "chin/chin-jaw-drop-incr": 0.25,
                "chin/chin-width-incr": 0.15,
            },
        ),
        cara=dict(
            sem=21,
            piel=(222, 176, 152),
            rubor=(220, 124, 108),
            sombra=(164, 112, 92),
            labios=(184, 108, 100),
            pelo=((66, 42, 26), (164, 116, 74)),
            ceja=1.05,
            arco=0.65,
            densa=1.1,
            cejas=0.68,
            brillo=0.34,
            lunares=3,
            ojera=0.12,
            barba=0.32,
            vello=(98, 66, 44),
            pecas=0.20,
            iris=((44, 62, 74), (120, 150, 164)),
        ),
        linea="hombre",
        gesto=sonrie(0.14),
        estilo=dict(hacia=(0.10, 8.30, -0.10), borde=0.05, alza=0.005, copete="lado", rapado=(6.85, 7.45)),
    ),
    # una clienta que compra para su familia
    "clienta": dict(
        cuerpo=dict(
            hombre=0,
            vejez=0.26,
            musculo=0.50,
            peso=0.56,
            alto=1.63,
            ideal=0.75,
            etnia=(0.0, 0.70, 0.30),
            detalles={
                "nose/nose-scale-horiz-decr": 0.20,
                "nose/nose-point-width-decr": 0.20,
                "head/head-oval": 0.40,
                "head/head-fat-decr": 0.20,
                "chin/chin-width-decr": 0.45,
                "chin/chin-triangle": 0.15,
                "eyes/*-eye-scale-incr": 0.60,
                "cheek/*-cheek-bones-incr": 0.40,
                "mouth/mouth-upperlip-volume-incr": 0.35,
                "mouth/mouth-lowerlip-volume-incr": 0.35,
            },
        ),
        cara=dict(
            sem=31,
            piel=(186, 132, 102),
            rubor=(186, 98, 82),
            sombra=(126, 82, 64),
            labios=(164, 84, 80),
            pelo=((38, 24, 18), (112, 72, 48)),
            ceja=0.80,
            arco=0.95,
            cejas=0.72,
            brillo=0.34,
            lunares=2,
            ojera=0.12,
            vejez=0.25,
            tersa=0.4,
            delineado=0.5,
        ),
        linea="mujer",
        gesto=sonrie(0.30),
        estilo=dict(hacia=(0, 6.95, -0.42), borde=0.06, alza=0.0110, melena=0.17, onda=0.75, aretes=0.0055),
    ),
    # ── la gente del vivero
    # quien cuida las plantas y asesora
    "viverista": dict(
        casa="vivero",
        cuerpo=dict(
            hombre=0,
            vejez=0.0,
            musculo=0.52,
            peso=0.40,
            alto=1.69,
            ideal=0.85,
            etnia=(0.0, 1.0, 0.0),
            detalles={
                "nose/nose-scale-horiz-decr": 0.45,
                "nose/nose-point-width-decr": 0.40,
                "nose/nose-point-up": 0.30,
                "nose/nose-hump-decr": 0.15,
                "head/head-oval": 0.55,
                "head/head-fat-decr": 0.50,
                "head/head-scale-horiz-decr": 0.15,
                "forehead/forehead-scale-vert-decr": 0.25,
                "cheek/*-cheek-bones-incr": 0.70,
                "chin/chin-width-decr": 0.55,
                "chin/chin-bones-decr": 0.45,
                "chin/chin-triangle": 0.30,
                "eyes/*-eye-scale-incr": 0.80,
                "eyes/*-eye-corner2-up": 0.45,
                "mouth/mouth-upperlip-volume-incr": 0.65,
                "mouth/mouth-lowerlip-volume-incr": 0.60,
                "mouth/mouth-cupidsbow-incr": 0.25,
                "mouth/mouth-scale-horiz-decr": 0.18,
                "eyebrows/eyebrows-trans-down": 0.30,
                "torso/measure-waist-circ-decr": 0.34,
                "torso/measure-hips-circ-incr": 0.18,
                "torso/measure-bust-circ-incr": 0.15,
                "buttocks/buttocks-volume-incr": 0.25,
                "breast/female-young-averagemuscle-averageweight-maxcup-maxfirmness": 0.20,
            },
        ),
        cara=dict(
            sem=43,
            piel=(226, 180, 156),
            rubor=(222, 128, 116),
            sombra=(166, 112, 92),
            labios=(204, 104, 104),
            pelo=((120, 82, 48), (240, 196, 132)),
            tono_ceja=(66, 45, 32),
            raiz=(0.62, 0.115),
            ceja=1.0,
            arco=0.85,
            cejas=0.85,
            brillo=0.30,
            lunares=0,
            ojera=0.05,
            sonroja=0.75,
            delineado=0.80,
            tersa=0.7,
            iris=((52, 66, 58), (134, 150, 128)),
        ),
        linea="mujer",
        gesto=sonrie(0.38, 0.12),
        cuello=0.079,
        solapa=0.70,
        corte=ENTALLADO,
        corte_abajo=CENIDO,
        estilo=dict(hacia=(0, 6.95, -0.42), borde=0.06, alza=0.0105, melena=0.31, onda=0.38, aretes=0.0030),
    ),
    # quien cobra en el vivero
    "cobrador": dict(
        casa="vivero",
        cuerpo=dict(
            hombre=1,
            vejez=0.40,
            musculo=0.54,
            peso=0.56,
            alto=1.74,
            etnia=(0.0, 1.0, 0.0),
            detalles={
                "nose/nose-hump-incr": 0.35,
                "head/head-oval": 0.25,
                "chin/chin-width-incr": 0.25,
                "chin/chin-jaw-drop-incr": 0.15,
            },
        ),
        cara=dict(
            sem=57,
            piel=(206, 156, 130),
            rubor=(206, 114, 98),
            sombra=(148, 100, 82),
            labios=(168, 100, 92),
            pelo=((96, 92, 90), (206, 202, 198)),
            ceja=1.0,
            arco=0.5,
            densa=1.0,
            cejas=0.62,
            brillo=0.36,
            lunares=4,
            ojera=0.22,
            vejez=0.60,
            barba=0.62,
            vello=(98, 92, 88),
            sonroja=0.8,
            iris=((52, 66, 58), (134, 150, 128)),
        ),
        linea="hombre",
        gesto=sonrie(0.34),
        estilo=dict(hacia=(-0.10, 8.30, -0.10), borde=0.05, alza=0.005, copete="lado", rapado=(6.95, 7.62)),
    ),
    # un vecino que siembra en su azotea
    "vecino": dict(
        casa="vivero",
        polera=(C_(62, 84, 96), C_(222, 206, 172)),
        cuerpo=dict(
            hombre=1,
            vejez=0.05,
            musculo=0.56,
            peso=0.48,
            alto=1.77,
            etnia=(0.0, 0.80, 0.20),
            detalles={
                "nose/nose-hump-incr": 0.55,
                "nose/nose-scale-vert-incr": 0.15,
                "head/head-oval": 0.35,
                "chin/chin-jaw-drop-incr": 0.2,
                "eyes/*-eye-scale-incr": 0.30,
                "mouth/mouth-lowerlip-volume-incr": 0.25,
            },
        ),
        cara=dict(
            sem=66,
            piel=(168, 116, 86),
            rubor=(168, 90, 72),
            sombra=(112, 72, 55),
            labios=(144, 84, 76),
            pelo=((18, 14, 12), (66, 48, 38)),
            ceja=1.45,
            arco=0.6,
            densa=1.4,
            cejas=0.80,
            brillo=0.42,
            lunares=3,
            ojera=0.20,
            barba=0.80,
        ),
        linea="hombre",
        gesto=sonrie(0.22),
        estilo=dict(hacia=(0.06, 8.30, -0.14), borde=0.05, alza=0.006, copete="lado", rapado=(6.75, 7.35)),
        lentes=True,
    ),
    # una vecina que cocina con lo que siembra
    "vecina": dict(
        casa="vivero",
        cuerpo=dict(
            hombre=0,
            vejez=0.02,
            musculo=0.54,
            peso=0.44,
            alto=1.70,
            ideal=0.8,
            etnia=(0.0, 0.15, 0.85),
            detalles={
                "head/head-oval": 0.45,
                "head/head-fat-decr": 0.30,
                "chin/chin-width-decr": 0.40,
                "chin/chin-triangle": 0.15,
                "nose/nose-scale-horiz-decr": 0.20,
                "eyes/*-eye-scale-incr": 0.60,
                "eyes/*-eye-corner2-up": 0.20,
                "cheek/*-cheek-bones-incr": 0.50,
            },
        ),
        cara=dict(
            sem=72,
            piel=(122, 78, 56),
            rubor=(142, 70, 56),
            sombra=(78, 48, 37),
            labios=(136, 70, 66),
            pelo=((14, 11, 10), (54, 38, 30)),
            ceja=0.90,
            arco=0.95,
            cejas=0.78,
            brillo=0.44,
            lunares=1,
            ojera=0.06,
            sonroja=0.5,
            tersa=0.6,
            delineado=0.7,
        ),
        linea="mujer",
        gesto=sonrie(0.34, 0.12),
        estilo=dict(hacia=(0, 7.72, -0.62), borde=0.06, alza=0.0150, cola=True, sueltos=0.5, aretes=0.0085),
    ),
}


# ───────── malla
def normales(P, I):
    f = np.cross(P[I[:, 1]] - P[I[:, 0]], P[I[:, 2]] - P[I[:, 0]])
    N = np.zeros_like(P)
    for j in range(3):
        np.add.at(N, I[:, j], f)
    return unit(N)


def refina(D, I, largo, donde=None):
    """Parte los lados más largos que `largo` y lleva el punto nuevo a la superficie curva que describen las normales. D: dict con P, N y lo que haga falta por vértice."""
    P, N = D["P"], D["N"]
    E = np.sort(np.concatenate([I[:, [0, 1]], I[:, [1, 2]], I[:, [2, 0]]]), 1)
    u, inv = np.unique(E, axis=0, return_inverse=True)
    inv = inv.ravel()
    L = np.linalg.norm(P[u[:, 0]] - P[u[:, 1]], axis=1)
    parte = L > largo
    if donde is not None:
        parte &= donde[u].all(1)
    num = np.full(len(u), -1)
    num[parte] = len(P) + np.arange(parte.sum())
    a, b = u[parte].T
    sal = {}
    for k, v in D.items():
        sal[k] = np.concatenate([v, (v[a] + v[b]) / 2])
    m = (P[a] + P[b]) / 2
    q = (
        m - ((m - P[a]) * N[a]).sum(1, keepdims=True) * N[a] + m - ((m - P[b]) * N[b]).sum(1, keepdims=True) * N[b]
    ) / 2
    sal["P"] = np.concatenate([P, m + (q - m) * 0.75])
    sal["N"] = np.concatenate([N, unit(N[a] + N[b])])
    n = len(I)
    e = num[inv].reshape(3, n).T
    T = []
    for t, (x, y, z) in zip(I, e):
        a, b, c = t
        k = (x >= 0) + 2 * (y >= 0) + 4 * (z >= 0)
        T += [
            [(a, b, c)],
            [(a, x, c), (x, b, c)],
            [(a, b, y), (a, y, c)],
            [(x, b, y), (a, x, y), (a, y, c)],
            [(a, b, z), (z, b, c)],
            [(a, x, z), (x, b, c), (x, c, z)],
            [(z, y, c), (a, b, y), (a, y, z)],
            [(a, x, z), (x, b, y), (z, y, c), (x, y, z)],
        ][k]
    return sal, np.array(T)


# ───────── atlas
CAPAS = 15  # posición 3, normal 3, base 3, uv en metros 2, uv de origen 2, y dos libres


class Atlas:
    """Reúne piezas, reparte la textura y la pinta. Cada pieza trae su uv en metros y cuántos píxeles por metro quiere."""

    def __init__(self, lado):
        self.n = lado
        self.L = []
        self.tam = {}
        self.sitio = {}

    def carta(self, n, ancho, alto, k):
        self.tam[n] = (ancho, alto, k)

    def mete(self, carta, P, N, I, uv, B=None, U0=None, X=None, **mas):
        n = len(P)
        g = np.cross(P[I[:, 1]] - P[I[:, 0]], P[I[:, 2]] - P[I[:, 0]])
        al = (g * N[I].sum(1)).sum(1) < 0
        I = np.where(al[:, None], I[:, ::-1], I) if mas.get("doble") else I
        self.L.append(
            dict(
                carta=carta,
                P=P,
                N=N,
                I=I,
                uv=np.asarray(uv, float),
                B=P if B is None else B,
                U0=np.zeros((n, 2)) if U0 is None else U0,
                X=np.zeros((n, 2)) if X is None else X,
                **mas,
            )
        )
        return self.L[-1]

    def reparte(self):
        """Coloca las cartas. Si a alguien ancho no le caben, todas pierden un poco de detalle por igual."""
        tam = dict(self.tam)
        for e in (1, 0.97, 0.94, 0.91, 0.88):
            self.tam = {n: (a, b, k * e) for n, (a, b, k) in tam.items()}
            self.sitio.clear()
            falta = self.intenta()
            if not falta:
                return
        raise SystemExit(falta)

    def intenta(self):
        libres = [(0, 0, self.n, self.n)]
        for n in sorted(self.tam, key=lambda n: -max(self.tam[n][0], self.tam[n][1]) * self.tam[n][2]):
            an, al, k = self.tam[n]
            w, h = int(np.ceil(an * k)) + 10, int(np.ceil(al * k)) + 10
            op = [(q[1] + h, q[0], q[1]) for q in libres if q[2] >= w and q[3] >= h]
            if not op:
                return f"no cabe {n} {w}x{h}; libres {libres}"
            _, x, y = min(op)
            self.sitio[n] = (x + 5, y + 5, k)
            F = []
            for X, Y, W, H_ in libres:
                if x >= X + W or x + w <= X or y >= Y + H_ or y + h <= Y:
                    F.append((X, Y, W, H_))
                    continue
                F += [
                    q
                    for q in (
                        (X, Y, x - X, H_),
                        (x + w, Y, X + W - x - w, H_),
                        (X, Y, W, y - Y),
                        (X, y + h, W, Y + H_ - y - h),
                    )
                    if q[2] > 16 and q[3] > 16
                ]
            F = list(dict.fromkeys(F))
            libres = [
                a
                for a in F
                if not any(
                    a != b
                    and a[0] >= b[0]
                    and a[1] >= b[1]
                    and a[0] + a[2] <= b[0] + b[2]
                    and a[1] + a[3] <= b[1] + b[3]
                    for b in F
                )
            ]
        for q in self.L:
            x, y, k = self.sitio[q["carta"]]
            q["UV"] = (q["uv"] * k + [x, y]) / self.n

    def rasteriza(self):
        n = self.n
        D = np.zeros((n, n, CAPAS), "f4")
        Q = np.full((n, n), -1, "i2")
        self.nom = list(self.tam)
        ya = set()
        for q in self.L:
            if q.get("copia") and q["carta"] in ya:
                continue
            ya.add(q["carta"])
            T = q["UV"] * n - 0.5
            A = np.concatenate([q["P"], q["N"], q["B"], q["uv"], q["U0"], q["X"]], 1).astype("f4")
            c = self.nom.index(q["carta"])
            for t in q["I"]:
                p = T[t]
                x0, y0 = np.floor(p.min(0)).astype(int)
                x1, y1 = np.ceil(p.max(0)).astype(int) + 1
                x0, y0 = max(x0, 0), max(y0, 0)
                x1, y1 = min(x1, n), min(y1, n)
                d = (p[1, 0] - p[0, 0]) * (p[2, 1] - p[0, 1]) - (p[2, 0] - p[0, 0]) * (p[1, 1] - p[0, 1])
                if abs(d) < 1e-7 or x1 <= x0 or y1 <= y0:
                    continue
                Y, X = np.mgrid[y0:y1, x0:x1]
                b = ((X - p[0, 0]) * (p[2, 1] - p[0, 1]) - (p[2, 0] - p[0, 0]) * (Y - p[0, 1])) / d
                g = ((p[1, 0] - p[0, 0]) * (Y - p[0, 1]) - (X - p[0, 0]) * (p[1, 1] - p[0, 1])) / d
                e = -0.02
                m = (b >= e) & (g >= e) & (b + g <= 1 - e)
                if m.any():
                    w = np.stack([1 - b - g, b, g], -1)[m]
                    D[Y[m], X[m]] = w @ A[t]
                    Q[Y[m], X[m]] = c
        for n_ in ("mechon",):
            if n_ in self.sitio:
                x, y, k = self.sitio[n_]
                w, h = int(self.tam[n_][0] * k), int(self.tam[n_][1] * k)
                Y, X = np.mgrid[y : y + h, x : x + w]
                D[y : y + h, x : x + w] = 0
                D[y : y + h, x : x + w, 9] = (X + 0.5 - x) / k
                D[y : y + h, x : x + w, 10] = (Y + 0.5 - y) / k
                Q[y : y + h, x : x + w] = self.nom.index(n_)
        self.D, self.Q = D, Q
        self.A = np.zeros((n, n, 3))
        self.H = np.zeros((n, n))
        self.R = np.full((n, n), 0.8)
        self.O = np.ones((n, n))
        self.V = np.ones((n, n))

    def en(self, *c):
        return np.isin(self.Q, [self.nom.index(x) for x in c if x in self.nom])

    def lee(self, m):
        d = self.D[m].astype(float)
        return d[:, :3], unit(d[:, 3:6]), d[:, 6:9], d[:, 9:11], d[:, 11:13], d[:, 13:15]

    def pon(self, m, col, h, r, o=1.0, v=1.0):
        self.A[m] = np.clip(col, 0, 1)
        self.H[m] = h
        self.R[m] = np.clip(r, 0.04, 1)
        self.O[m] = o
        self.V[m] = v

    def guarda(self, ruta, lado_nra):
        """Alarga los colores más allá de cada carta, para que no asome el fondo al reducir, y escribe las dos texturas."""
        from scipy.ndimage import distance_transform_edt

        d, (j, i) = distance_transform_edt(self.Q < 0, return_indices=True)
        A, H_, R, O = self.A[j, i], self.H[j, i], self.R[j, i], self.O[j, i]
        V = np.where(d > 0, self.V[j, i], self.V)
        Image.fromarray(np.dstack([a8(A), a8(V)]), "RGBA").save(f"{ruta}_albedo.png")
        N = normal_de(H_, 0.55, False)
        z = self.n // lado_nra
        red = lambda x: x.reshape(lado_nra, z, lado_nra, z, -1).mean((1, 3))
        X = red(np.dstack([N[..., 0] * 0.5 + 0.5, N[..., 1] * 0.5 + 0.5, R, O]))
        Image.fromarray(a8(X), "RGBA").save(f"{ruta}_nra.png")


_masc = {}


def mascara(n, U0):
    if n not in _masc:
        _masc[n] = np.asarray(Image.open(f"{H.RAIZ}/textures/mpfb_{n}.jpg").convert("L"), float) / 255
    from scipy.ndimage import map_coordinates

    a = _masc[n]
    h, w = a.shape
    return map_coordinates(a, [(1 - U0[:, 1]) * h - 0.5, U0[:, 0] * w - 0.5], order=1, mode="nearest")


# ───────── cuerpo visible
def separa(V, N, quads, uvq):
    """Vértices repetidos en las costuras de la textura. Devuelve índices de origen, uv y triángulos."""
    k = np.stack([quads.ravel(), uvq.ravel()], 1)
    u, inv = np.unique(k, axis=0, return_inverse=True)
    return u[:, 0], H.base()[2][u[:, 1]], H.triangulos(inv.reshape(-1, 4))


def islas(I, n):
    """Número de isla de cada vértice."""
    from scipy.sparse import coo_matrix
    from scipy.sparse.csgraph import connected_components

    a, b = np.concatenate([I[:, 0], I[:, 1]]), np.concatenate([I[:, 1], I[:, 2]])
    return connected_components(coo_matrix((np.ones(len(a)), (a, b)), (n, n)), directed=False)[1]


def parpados():
    """Los dos bordes del ojo derecho en (|x|, y), sacados de la raíz de las pestañas de la malla base."""
    V, G, *_ = H.base()
    sal = []
    for g in ("helper-l-eyelashes-2", "helper-l-eyelashes-1"):
        F = G[g]
        u = np.unique(F)
        P = V[u]
        cu = np.unique(G["body"])
        d, _ = cKDTree(V[cu]).query(P)
        r = P[d < 0.012]
        r = r[np.argsort(r[:, 0])]
        t = np.linspace(r[0, 0], r[-1, 0], 200)
        sal.append(np.stack([t, np.interp(t, r[:, 0], r[:, 1])], -1))
    return sal


def cabeza(at, V, cfg):
    """Cabeza, cuello y escote, con el pelo peinado sobre el cráneo como un volumen que nace en la piel."""
    V0, G, U, UF = H.base()
    F, FU = G["body"], UF["body"]
    N = normales(V, H.triangulos(F))
    c = V0[F].mean(1)
    k = (c[:, 1] > 5.35) & (np.abs(c[:, 0]) < 0.95 + 1.2 * np.clip(6.1 - c[:, 1], 0, 1) * 0 + 0.35 * (c[:, 1] < 6.05))
    o, uv, I = separa(V, N, F[k], FU[k])
    D = dict(P=V[o], N=N[o], B=V0[o], U0=uv, O=np.eye(1)[np.zeros(len(o), int)] * 0)
    est = cfg["estilo"]
    nac = K.Nacimiento(K.LINEAS[cfg["linea"]] if isinstance(cfg["linea"], str) else cfg["linea"])
    dn = nac(D["B"])
    oreja = mascara("ears", uv)
    arr = (D["B"][:, 1] > 6.3) & (oreja < 0.3)
    D["i"] = o.astype(float)[:, None]
    D["origen"] = np.zeros((len(o), 1))
    D2, I2 = refina(D, I, 0.0145, (dn > -0.5) & arr)
    return D2, I2, nac


def probar_cabeza(nombre, carpeta, W=900):
    """Solo cabeza y cuello, con su textura, para ver la cara de cerca."""
    import bpy
    from bl import limpiar, objeto, material_atlas, camara, render, area, cielo

    cfg = PERSONAS[nombre]
    V = H.esculpir(**cfg["cuerpo"])
    V = V + H.gesto(*cfg.get("gesto", ()))
    r3 = Ruido3(4)
    at = Atlas(1536)
    D, I, nac = cabeza(at, V, cfg)
    isl = islas(I, len(D["P"]))
    dn = nac(D["B"]) * (mascara("ears", D["U0"]) < 0.35)
    P, N = D["P"], D["N"]
    a3 = np.linalg.norm(np.cross(P[I[:, 1]] - P[I[:, 0]], P[I[:, 2]] - P[I[:, 0]]), axis=1)
    UV = D["U0"] * (1, -1)
    e2 = lambda U_: np.abs(
        (U_[I[:, 1], 0] - U_[I[:, 0], 0]) * (U_[I[:, 2], 1] - U_[I[:, 0], 1])
        - (U_[I[:, 2], 0] - U_[I[:, 0], 0]) * (U_[I[:, 1], 1] - U_[I[:, 0], 1])
    )
    au = e2(UV)
    alza = cfg["estilo"].get("alza", 0.0065) * (0.35 * suave(0.0, 0.12, dn) + 0.65 * suave(0.05, 0.62, dn))
    P = P + N * alza[:, None]
    N = normales_unidas(P, I)
    for j in np.unique(isl):
        v = isl == j
        t = v[I[:, 0]]
        m = np.sqrt(a3[t].sum() / au[t].sum())
        q = UV[v]
        lo = q.min(0)
        tam = (q.max(0) - lo) * m
        if a3[t].sum() < 1e-5:
            continue
        n = f"piel{j}"
        print(n, v.sum(), t.sum(), tam.round(3), D["B"][v].mean(0).round(2))
        at.carta(n, *tam, 2600 if t.sum() > 2000 else 700)
        num = np.full(len(P), -1)
        num[v] = np.arange(v.sum())
        at.mete(n, P[v], N[v], num[I[t]], (q - lo) * m, D["B"][v], D["U0"][v])
    ojo(at, V, cfg)
    pestanas(at, V)
    peinado(at, V, cfg, P, N, D["B"], I, nac)
    lentes(at, V, cfg) if cfg.get("lentes") else None
    at.reparte()
    at.rasteriza()
    pinta_piel(at, cfg, r3, nac)
    pinta_ojos(at, cfg, r3)
    pinta_pestanas(at, cfg)
    pinta_mechones(at, cfg, r3)
    at.guarda(f"{carpeta}/{nombre}", at.n)
    s = limpiar()
    m = material_atlas("p", f"{carpeta}/{nombre}_albedo.png", f"{carpeta}/{nombre}_nra.png", False, False)
    b = m.node_tree.nodes["Principled BSDF"]
    b.inputs["Subsurface Weight"].default_value = 0.12
    b.inputs["Subsurface Radius"].default_value = (0.010, 0.004, 0.002)
    im = next(n for n in m.node_tree.nodes if n.type == "TEX_IMAGE" and n.image.colorspace_settings.name != "Non-Color")
    m.node_tree.links.new(im.outputs["Alpha"], b.inputs["Alpha"])
    for i, q in enumerate(at.L):
        objeto(f"q{i}", (q["P"], q["N"], q["UV"], None, q["I"]), m)
    e = H.articulacion(V, "l-eye")
    y = e[1]
    cielo((0.9, 0.94, 1), 0.55)
    area((-0.7, y + 0.8, -1.3), (0, y, 0), (0.8, 0.8), 16)
    area((1.4, y + 0.3, -0.8), (0, y, 0), (0.8, 0.8), 7, (0.85, 0.92, 1))
    area((0.3, y + 0.7, 1.2), (0, y, 0), (0.7, 0.7), 12)
    fs = []
    for i, (p, q, f) in enumerate(
        (
            ((0, y - 0.02, -0.80), (0, y - 0.03, 0), 23),
            ((-0.60, y + 0.02, -0.58), (0, y - 0.03, 0.0), 23),
            ((0.85, y + 0.03, 0.02), (0, y - 0.03, 0.02), 23),
            ((-0.45, y + 0.25, 0.70), (0, y - 0.02, 0.0), 23),
        )[: int(os.environ.get("CARAS", 1))]
    ):
        camara(p, q, f)
        r = f"{carpeta}/{nombre}_v{i}.png"
        render(r, W, int(W * 1.15), 24, vista="Standard", expo=-0.1)
        fs.append(Image.open(r).convert("RGB"))
    A = Image.new("RGB", (W * len(fs), fs[0].height))
    for i, f in enumerate(fs):
        A.paste(f, (i * W, 0))
    A.save(f"{carpeta}/{nombre}_cabeza.png")


def rejilla(G, uv, cerrada=False):
    """Malla de una rejilla de puntos (m, n, 3), con las normales suaves."""
    m, n = G.shape[:2]
    j = np.arange((m - 1) * n).reshape(m - 1, n)[:, :-1].ravel()
    I = np.concatenate([np.stack([j, j + 1, j + n], 1), np.stack([j + 1, j + n + 1, j + n], 1)])
    P = G.reshape(-1, 3)
    I = I[np.linalg.norm(np.cross(P[I[:, 1]] - P[I[:, 0]], P[I[:, 2]] - P[I[:, 0]]), axis=1) > 1e-13]
    return P, normales_unidas(P, I) if cerrada else normales(P, I), I, np.asarray(uv, float).reshape(-1, 2)


def pestanas(at, V):
    """Una tira curva que nace en el borde del párpado de arriba."""
    at.carta("pestana", 0.034, 0.0085, 6000)
    V0, G, *_ = H.base()
    cu = np.unique(G["body"])
    a = cKDTree(V0[cu])
    for lado in "lr":
        u = np.unique(G[f"helper-{lado}-eyelashes-2"])
        d, k = a.query(V0[u])
        r = cu[k[d < 0.012]]
        r = np.unique(r)
        r = r[np.argsort(np.abs(V0[r, 0]))]
        R = V[r]
        s = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(R, axis=0), axis=1))])
        s /= s[-1]
        t = np.linspace(0, 1, 13)
        ori = np.tile(r[np.abs(s[None] - t[:, None]).argmin(1)], 4)
        R = np.stack([np.interp(t, s, R[:, q]) for q in range(3)], -1)
        sg = np.sign(R[:, 0].mean())
        L = 0.0062 * np.interp(t, [0, 0.25, 0.75, 1], [0.45, 0.8, 1.05, 0.95])
        ab = np.interp(t, [0, 0.5, 1], [-0.25, 0.1, 0.75]) * sg
        dirs = [
            unit(np.stack([ab, np.full(13, y), np.full(13, z)], -1)) for y, z in ((-0.25, -1), (0.15, -1), (0.75, -0.8))
        ]
        G_ = [R + vec(0, 0, 0.0006)]
        for q, w in zip(dirs, (0.35, 0.35, 0.36)):
            G_.append(G_[-1] + q * (L * w)[:, None])
        uv = np.stack(np.broadcast_arrays(t[None] * 0.034, np.array([0, 0.0028, 0.0056, 0.0085])[:, None]), -1)
        P, N, I, uv = rejilla(np.array(G_), uv)
        at.mete(
            "pestana",
            P,
            unit(N * np.sign(N[:, 1:2].mean()) + vec(0, 0, -0.6)),
            I,
            uv,
            copia=lado == "r",
            doble=True,
            orig=ori,
        )


def pinta_pestanas(at, cfg):
    m = at.en("pestana")
    *_, uv, _, _ = at.lee(m)
    r = azar(4)
    n = 74
    x = np.linspace(0.0008, 0.0332, n) + r.normal(0, 0.00022, n)
    la = r.uniform(0.0055, 0.0083, n)
    ab = np.interp(x, [0, 0.034], [-0.0010, 0.0024]) + r.normal(0, 0.0005, n)
    cur = np.stack(
        [np.stack([x, np.zeros(n)], -1), np.stack([x + ab * 0.35, la * 0.55], -1), np.stack([x + ab, la], -1)], 1
    )
    c = K.trazos(uv, cur, 0.00022, 0.00012)
    base = suave(0.0011, 0.0003, uv[:, 1])
    at.pon(m, np.broadcast_to(C_(20, 14, 13), (m.sum(), 3)), 0, 0.55, 1, np.maximum(c, base))


def tubo_plano(C, ancho, alto, frente, lados=12):
    """Mechón de sección ovalada que sigue una curva. frente: hacia dónde mira su cara ancha."""
    T_ = unit(np.gradient(C, axis=0))
    F = unit(frente - T_ * (frente * T_).sum(1, keepdims=True))
    L = np.cross(T_, F)
    f = np.linspace(0, 2 * np.pi, lados + 1)
    return (
        C[:, None]
        + L[:, None] * (np.sin(f)[None, :, None] * ancho[:, None, None])
        + F[:, None] * (np.cos(f)[None, :, None] * alto[:, None, None])
    )


def coleta(at, V, cfg, P, N, B):
    """Cola de caballo: un cuerpo macizo que se afina, mechones sueltos alrededor y la liga amarilla de la tienda."""
    from scipy.interpolate import CubicSpline

    e = unit(np.array(cfg["estilo"]["hacia"], float) - K.CEN)
    k = np.argmax((unit(B - K.CEN) @ e) + (B[:, 1] < 6.5) * -9)
    q0, n0 = P[k].copy(), N[k].copy()
    q0[0] = 0
    n0 = unit(n0 * (0, 1, 1))
    at.carta("mechon", 0.11, 0.30, 1150)
    at.carta("liga", 0.06, 0.018, 1500)
    n0 = unit(n0 + vec(0, 0.15, 0))
    cl = np.array(
        [
            q0 - n0 * 0.012,
            q0 + n0 * 0.010,
            q0 + n0 * 0.034 + vec(0, -0.004, 0),
            q0 + n0 * 0.050 + vec(0, -0.040, 0.0),
            q0 + n0 * 0.050 + vec(0.002, -0.095, -0.002),
            q0 + n0 * 0.044 + vec(0.004, -0.160, -0.003),
            q0 + n0 * 0.040 + vec(0.006, -0.225, -0.002),
            q0 + n0 * 0.040 + vec(0.007, -0.270, 0.002),
        ]
    )
    s = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(cl, axis=0), axis=1))])
    cs = CubicSpline(s, cl)
    t = np.linspace(0, s[-1], 17)
    C = cs(t)
    u = t / s[-1]
    an = np.interp(u, [0, 0.06, 0.12, 0.25, 0.5, 0.8, 1], [0.011, 0.0105, 0.015, 0.021, 0.021, 0.015, 0.004])
    al = an * np.interp(u, [0, 0.1, 0.3, 1], [1, 1, 0.82, 0.6])
    Gt = tubo_plano(C, an, al, np.broadcast_to(vec(0, 0.3, 1), C.shape))
    f = np.linspace(0, 1, 13)
    uv = np.stack(np.broadcast_arrays(0.004 + f[None] * 0.102, 0.004 + (t * 0.80)[:, None]), -1)
    at.mete("mechon", *rejilla(Gt, uv, True), alarga=True, hueso="cola")
    r = azar(8)
    for i in range(15):
        a = r.uniform(0, 2 * np.pi)
        w = r.uniform(0.006, 0.010)
        t0 = r.uniform(0.16, 0.5) * s[-1]
        tt = np.linspace(t0, min(s[-1] * 1.04, t0 + r.uniform(0.14, 0.22)), 7)
        Q = cs(np.minimum(tt, s[-1])) + np.maximum(tt - s[-1], 0)[:, None] * vec(0, -1, 0)
        uu = tt / s[-1]
        ra = np.interp(uu, [0, 0.12, 0.25, 0.5, 0.8, 1.05], [0.010, 0.015, 0.021, 0.021, 0.016, 0.007])
        T_ = unit(np.gradient(Q, axis=0))
        F = unit(vec(0, 0.3, 1) - T_ * (T_ @ vec(0, 0.3, 1))[:, None])
        L_ = np.cross(T_, F)
        rad = L_ * np.sin(a) + F * np.cos(a) * 0.8
        tan = np.cross(T_, unit(rad))
        sep = 1.0 + 0.10 * np.linspace(0, 1, 7) ** 2 * r.uniform(-0.4, 1.6)
        c = Q + rad * (ra * sep)[:, None]
        an_ = w * np.interp(np.linspace(0, 1, 7), [0, 0.2, 0.8, 1], [0.5, 1, 0.9, 0.5])
        x0 = r.uniform(0.006, 0.085)
        uv = np.stack(
            np.broadcast_arrays(np.array([x0, x0 + 0.008, x0 + 0.016])[None], 0.296 - (tt[-1] - tt)[:, None] * 1.0), -1
        )
        Gc = np.stack([c - tan * an_[:, None], c + unit(rad) * 0.0012, c + tan * an_[:, None]], 1)
        Pc, Nc, Ic, uvc = rejilla(Gc, uv)
        at.mete(
            "mechon",
            Pc,
            unit(np.repeat(unit(rad), 3, 0) + np.tile([[-1], [0], [1]], (7, 1)) * np.repeat(tan, 3, 0) * 0.5),
            Ic,
            uvc,
            doble=True,
            hueso="cola",
            copia=True,
        )
    f = np.linspace(0, 2 * np.pi, 15)
    g = np.linspace(0, 2 * np.pi, 8)
    c = q0 + n0 * 0.0085
    L_ = vec(1, 0, 0)
    F = np.cross(n0, L_)
    R_ = 0.0118 + 0.0042 * np.cos(g)[None]
    Gl = (
        c
        + (L_ * np.sin(f)[:, None, None] + F * np.cos(f)[:, None, None]) * R_[..., None]
        + n0 * (0.0060 * np.sin(g))[None, :, None]
    )
    at.mete(
        "liga",
        *rejilla(
            Gl,
            np.stack(
                np.broadcast_arrays(f[:, None] / (2 * np.pi) * 0.058 + 0.001, g[None] / (2 * np.pi) * 0.016 + 0.001), -1
            ),
            True,
        ),
        hueso="cabeza",
    )
    for q in at.L[-17:]:
        if (q["N"] * (q["P"] - q["P"].mean(0))).sum() < 0 and not q.get("doble"):
            q["N"] = -q["N"]
            q["I"] = q["I"][:, ::-1]


def peinado(at, V, cfg, P, N, B, I, nac):
    e = cfg["estilo"]
    if e.get("cola"):
        coleta(at, V, cfg, P, N, B)
    if e.get("trenza"):
        trenza(at, V, cfg, P, N, B)
    if e.get("melena"):
        melena(at, V, cfg, P, B)
    if e.get("cerquillo"):
        cerquillo(at, V, cfg, P, B)
    if e.get("copete"):
        copete(at, cfg, P, N, B, I, nac)
    if e.get("sueltos"):
        sueltos(at, V, cfg, P, N, B, nac)
    if e.get("aretes"):
        aretes(at, V, e["aretes"])


def teje(at, piezas, r, sigue, anchos=(0.0125, 0.0100), grueso=0.0046, hebra=(0.0016, 0.0034)):
    """Convierte líneas en mechones: las capas 0 y 1 son cuerpos macizos y la 2, hebras sueltas. sigue: pesos de cada punto."""
    primera = not any(q["carta"] == "mechon" for q in at.L)
    for capa, C, u, ra in piezas:
        T_ = unit(np.gradient(C, axis=0))
        ra = unit(ra - T_ * (ra * T_).sum(1, keepdims=True))
        if capa < 2:
            an = anchos[capa] * np.interp(u, [0, 0.10, 0.45, 0.8, 1], [0.35, 0.85, 1.05, 0.80, 0.22])
            al = grueso * np.interp(u, [0, 0.12, 0.5, 0.85, 1], [0.35, 0.8, 1.25, 1.0, 0.4])
            Gt = tubo_plano(C, an, al, ra, 8)
            f = np.linspace(0, 1, 9)
            uv = np.stack(np.broadcast_arrays(0.004 + f[None] * 0.102, 0.004 + (u * 0.293)[:, None]), -1)
            p = rejilla(Gt, uv, True)
            mal = (p[1] * (p[0] - np.repeat(C, 9, 0))).sum() < 0
            at.mete(
                "mechon",
                p[0],
                -p[1] if mal else p[1],
                p[2][:, ::-1] if mal else p[2],
                p[3],
                alarga=True,
                hueso="cabeza",
                W=sigue(p[0]),
                copia=not primera,
            )
            primera = False
        else:
            tan = np.cross(T_, ra)
            an = r.uniform(*hebra) * np.interp(u, [0, 0.2, 0.7, 1], [0.6, 1, 0.9, 0.5])
            x0 = r.uniform(0.006, 0.090)
            uv = np.stack(
                np.broadcast_arrays(np.array([x0, x0 + 0.005, x0 + 0.010])[None], 0.006 + (u * 0.292)[:, None]), -1
            )
            Gc = np.stack([C - tan * an[:, None], C + ra * 0.0010, C + tan * an[:, None]], 1)
            Pc, Nc, Ic, uvc = rejilla(Gc, uv)
            N3 = unit(np.repeat(ra, 3, 0) + np.tile([[-1.0], [0], [1]], (len(C), 1)) * np.repeat(tan, 3, 0) * 0.4)
            at.mete("mechon", Pc, N3, Ic, uvc, doble=True, hueso="cabeza", W=sigue(Pc), copia=True)


def rayos(campo, c):
    """Una función que, por cada dirección desde c, da el punto que queda a `lev` del cráneo viniendo de afuera."""
    lados = np.linspace(0.050, 0.170, 70)

    def fuera(d, lev):
        X = c + d[:, None] * lados[None, :, None]
        dentro = campo(X) < lev[:, None]
        k = np.where(dentro.any(1), len(lados) - 1 - np.argmax(dentro[:, ::-1], 1), 0)
        return c + d * lados[np.minimum(k + 1, len(lados) - 1)][:, None]

    return fuera


def cerquillo(at, V, cfg, P, B):
    """Cerquillo que cae de la coronilla a las cejas, abierto un poco al medio y más largo a los lados, y mechones ondulados que bajan sueltos desde las sienes."""
    from ropa import Campo

    campo = Campo(V, 0.006)
    alza = cfg["estilo"]["alza"]
    at.carta("mechon", 0.11, 0.30, 1150)
    r = azar(cfg["cara"]["sem"] + 21)
    c = K_CENTRO(P)
    fuera = rayos(campo, c)
    busca = lambda b: unit(P[np.argmin(np.linalg.norm(B - b, axis=1))] - c)
    arco = lambda a, b, t: (lambda w: (np.sin((1 - t) * w)[:, None] * a + np.sin(t * w)[:, None] * b) / np.sin(w))(
        np.arccos(np.clip(a @ b, -1, 1))
    )
    piezas = []
    raiz = [busca(vec(x, y, z)) for x, y, z in ((-0.46, 8.18, 0.74), (0.0, 8.36, 0.80), (0.46, 8.18, 0.74))]
    for capa, cuantos in ((0, 17), (1, 22), (2, 46)):
        for i in range(cuantos):
            x = ((i + r.uniform(0.2, 0.8)) / cuantos * 2 - 1) if capa < 2 else r.uniform(-1, 1)
            k = abs(x)
            abre = np.sign(x) * 0.02 * (1 - k)  # se abre al medio
            baja = 7.52 + 0.05 * (1 - k) - 0.42 * k**2.6 + r.uniform(-0.06, 0.05)
            fin = busca(vec(x * 0.66 + abre, baja, 1.6 - 0.75 * k**2))
            q = np.clip(x * 0.9 + r.uniform(-0.1, 0.1), -1, 1)
            d0 = unit(raiz[1] * (1 - abs(q)) + raiz[2 if q > 0 else 0] * abs(q))
            t = np.linspace(0, 1, 16)
            lev = (
                (alza + 0.001) * suave(1.0, 0.45, t)
                + 0.0060 * (1 - 0.65 * k**2) * np.sin(np.pi * np.clip(t * 1.02, 0, 1)) ** 0.9
                + 0.0032
                + (0.0, 0.0022, 0.0036)[capa]
            ) * suave(-0.12, 0.12, t)
            C = fuera(unit(arco(d0, fin, t)), lev)
            for _ in range(3):
                C[1:-1] = C[1:-1] * 0.5 + (C[:-2] + C[2:]) * 0.25
            C[:, 0] -= np.sign(x + 1e-6) * (0.0008 * np.sin(np.pi * t) + 0.0022 * t**3) + r.uniform(-0.0015, 0.0015) * t
            S = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(C, axis=0), axis=1))])
            piezas.append((capa, C, S / S[-1], unit(C - c)))
    cabeza_ = lambda P: duro(len(P), "cabeza")
    teje(at, piezas, r, cabeza_, (0.0070, 0.0046), 0.0015, (0.0010, 0.0024))
    # los que se escapan del recogido
    piezas = []
    largo = cfg["estilo"]["cerquillo"]
    for s in (-1, 1):
        for i, (capa, z, y, l) in enumerate(
            ((0, 0.98, 7.86, 1.0), (1, 0.90, 7.80, 0.82), (1, 0.80, 7.70, 1.1))
            + tuple((2, r.uniform(0.62, 1.02), r.uniform(7.6, 7.9), r.uniform(0.6, 1.2)) for _ in range(14))
        ):
            d0 = busca(vec(-s * 0.70, y - 0.02, z - 0.10))  # la malla base tiene la x al revés
            az = np.radians(np.interp(z, [0.6, 1.02], [84, 60]))
            d1 = unit(vec(s * np.sin(az), -0.02, -np.cos(az)))
            t = np.linspace(0, 1, 9)
            A = fuera(unit(arco(d0, d1, t)), (alza * suave(1.0, 0.3, t) + 0.004 + 0.007 * t) * suave(-0.15, 0.2, t))
            u = np.linspace(0, 1, 17)[1:]
            lar = largo * l * r.uniform(0.92, 1.06)
            D = A[-1] + np.outer(u * lar, vec(0, -1, 0)) + np.outer(0.010 * np.sin(np.pi * u) - 0.010 * u, vec(s, 0, 0))
            C = np.concatenate([A, D])
            for _ in range(3):
                C[1:-1] = C[1:-1] * 0.5 + (C[:-2] + C[2:]) * 0.25
            S = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(C, axis=0), axis=1))])
            f = i * 0.35 + s
            m = suave(0.03, 0.12, S) * 0.0036
            C = C + np.stack([m * np.sin(S * 44 + f), 0 * m, m * np.cos(S * 44 + f)], -1)
            piezas.append((capa, C, S / S[-1], unit((C - vec(0, 0, c[2])) * (1, 0, 1))))
    teje(at, piezas, r, cabeza_, (0.0042, 0.0032), 0.0014, (0.0010, 0.0024))


def melena(at, V, cfg, P, B):
    """Pelo suelto y ondulado: mechones que salen de una raya al costado, rodean el cráneo y caen hasta los hombros. `melena`: cuánto cuelgan bajo la oreja, en metros."""
    from ropa import Campo

    campo = Campo(V, 0.007)
    cae, onda = cfg["estilo"]["melena"], cfg["estilo"].get("onda", 1.0)
    alza = cfg["estilo"]["alza"]
    at.carta("mechon", 0.11, 0.30, 1150)
    r = azar(cfg["cara"]["sem"] + 11)
    c = K_CENTRO(P)
    busca = lambda b: unit(P[np.argmin(np.linalg.norm(B - b, axis=1))] - c)
    # la raya: de la frente a la coronilla
    raya = [busca(vec(*b)) for b in ((0.20, 8.02, 1.28), (0.18, 8.32, 0.85), (0.10, 8.42, 0.35), (0.0, 8.32, -0.05))]
    fuera = rayos(campo, c)
    nuca = H.articulacion(V, "neck")[1]
    piezas = []
    for capa, cuantos in ((0, 17), (1, 15), (2, 9)):
        for s in (-1, 1):
            for i in range(cuantos):
                a = (i + r.uniform(0.25, 0.75)) / cuantos if capa < 2 else r.random() ** 1.6 * 0.9
                az = np.radians(np.interp(a, [0, 0.12, 0.5, 1], [66, 78, 118, 184]) + r.uniform(-3, 3))
                q = np.interp(a, [0, 0.35, 1], [0, 1.4, 3]) + r.uniform(-0.12, 0.12)
                d0 = unit(np.array([np.interp(q, range(4), [w[k] for w in raya]) for k in range(3)]))
                d1 = vec(s * np.sin(az) * 0.985, -0.17, -np.cos(az) * 0.985)
                n1 = 15
                t = np.linspace(0.02, 1, n1)
                w = np.arccos(np.clip(d0 @ d1, -1, 1))
                d = (np.sin((1 - t) * w)[:, None] * d0 + np.sin(t * w)[:, None] * d1) / np.sin(w)
                frente = suave(0.35, 0.0, a)
                lev = (
                    alza
                    + (0.0005, 0.0050, 0.0080)[capa]
                    + 0.012 * frente * np.sin(np.pi * np.clip(t * 1.25, 0, 1)) ** 0.8
                    + 0.004 * np.sin(np.pi * t)
                )
                lev = lev * suave(-0.03, 0.10, t) + 0.002
                A = fuera(unit(d), lev)
                for _ in range(3):
                    A[1:-1] = A[1:-1] * 0.5 + (A[:-2] + A[2:]) * 0.25
                lar = (
                    cae
                    * r.uniform(0.86, 1.08)
                    * np.interp(a, [0, 0.2, 1], [0.86, 0.95, 1.0])
                    * (0.8 if capa == 2 else 1)
                )
                n2 = 17
                u = np.linspace(0, 1, n2 + 1)[1:]
                sale = unit((A[-1] - A[-3]) * (1, 1, 1))
                D = A[-1] + np.outer(u * lar, vec(0, -1, 0))
                D += np.outer(np.sin(np.clip(u * 3, 0, 1) * np.pi / 2) * 0.012, sale * (1, 0, 1))
                hacia = (D - vec(0, 0, c[2] + 0.004)) * (1, 0, 1)
                D -= hacia * (0.20 * suave(0.05, 0.75, u) * suave(66, 110, np.degrees(az)))[:, None]
                C = np.concatenate([A, D])
                S = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(C, axis=0), axis=1))])
                T_ = unit(np.gradient(C, axis=0))
                ra = unit((C - vec(0, 0, c[2])) * (1, 0, 1) + vec(0, 1e-5, 0))
                L_ = unit(np.cross(T_, ra))
                fase = a * 5.0 + s * 0.7 + capa * 1.9 + r.uniform(-0.45, 0.45)
                amp = suave(0.05, 0.24, S) * (0.0085 + 0.002 * capa) * onda
                C = C + L_ * (amp * np.sin(S * 2 * np.pi / 0.105 + fase))[:, None]
                C = C + ra * (amp * 0.75 * np.cos(S * 2 * np.pi / 0.105 + fase))[:, None]
                g = np.arange(len(C)) >= n1 - 2
                for _ in range(4):  # ni en el cuello ni en los hombros
                    h = campo(C)
                    atras = suave(-0.02, 0.05, C[:, 2] - c[2])
                    tela = (0.024 + 0.020 * atras) * suave(
                        nuca + 0.030, nuca - 0.015, C[:, 1]
                    )  # sobre el cuello y los hombros del polo
                    falta = np.clip(0.011 + 0.003 * capa + tela - h, 0, 0.030) * g
                    e_ = 0.004
                    G_ = np.stack([campo(C + e_ * vec(*x)) - campo(C - e_ * vec(*x)) for x in np.eye(3)], -1)
                    C = C + unit(G_) * falta[:, None]
                for _ in range(2):
                    C[n1:-1] = C[n1:-1] * 0.5 + (C[n1 - 1 : -2] + C[n1 + 1 :]) * 0.25
                S = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(C, axis=0), axis=1))])
                piezas.append((capa, C, S / S[-1], ra))

    def sigue(P):
        """Arriba el pelo va con la cabeza; lo que ya cae sobre los hombros se queda con el pecho, y no los atraviesa al girar."""
        W = duro(len(P), "cabeza")
        b = 0.85 * suave(nuca + 0.030, nuca - 0.110, P[:, 1])
        W[:, NUM["cabeza"]] = 1 - b
        W[:, NUM["pecho"]] = b
        return W

    teje(at, piezas, r, sigue)


def trenza(at, V, cfg, P, N, B):
    """Trenza de tres cabos por la espalda."""
    from scipy.interpolate import CubicSpline

    e = unit(np.array(cfg["estilo"]["hacia"], float) - K.CEN)
    k = np.argmax(unit(B - K.CEN) @ e)
    q0, n0 = P[k].copy(), N[k].copy()
    q0[0] = 0
    n0 = unit(n0 * (0, 1, 1))
    at.carta("mechon", 0.11, 0.30, 1150)
    at.carta("liga", 0.06, 0.018, 1500)
    nuca = H.articulacion(V, "neck")
    cl = np.array(
        [
            q0 - n0 * 0.010,
            q0 + n0 * 0.012 + vec(0, -0.006, 0),
            q0 + n0 * 0.022 + vec(0, -0.045, 0.004),
            vec(0, nuca[1] - 0.02, q0[2] + 0.052),
            vec(0, nuca[1] - 0.10, q0[2] + 0.070),
            vec(0, nuca[1] - 0.19, q0[2] + 0.070),
            vec(0, nuca[1] - 0.25, q0[2] + 0.064),
        ]
    )
    s = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(cl, axis=0), axis=1))])
    cs = CubicSpline(s, cl)
    t = np.linspace(0, s[-1], 58)
    C = cs(t)
    u = t / s[-1]
    g = np.interp(u, [0, 0.06, 0.35, 0.85, 1], [0.7, 1, 1, 0.72, 0.5])
    T_ = unit(np.gradient(C, axis=0))
    F = unit(vec(0, 0.2, 1) - T_ * (T_ @ vec(0, 0.2, 1))[:, None])
    L = np.cross(T_, F)
    f = t / 0.052 * 2 * np.pi
    for j in range(3):
        a = f + j * 2 * np.pi / 3
        Cj = C + L * (np.sin(a) * 0.0125 * g)[:, None] + F * (np.sin(2 * a) * 0.0062 * g)[:, None]
        an = np.full(58, 0.0092) * g
        Gt = tubo_plano(Cj, an, an * 0.78, F, 8)
        x0 = 0.004 + j * 0.034
        q = np.linspace(0, 1, 9)
        uv = np.stack(np.broadcast_arrays(x0 + q[None] * 0.032, 0.004 + (t * 0.52)[:, None]), -1)
        p = rejilla(Gt, uv, True)
        fu = unit(p[0] - np.repeat(Cj, 9, 0))
        mal = (p[1] * fu).sum() < 0
        at.mete("mechon", p[0], -p[1] if mal else p[1], p[2][:, ::-1] if mal else p[2], p[3], hueso="cola", copia=j > 0)
    c = C[-3]
    f = np.linspace(0, 2 * np.pi, 13)
    g_ = np.linspace(0, 2 * np.pi, 7)
    R_ = 0.0085 + 0.0035 * np.cos(g_)[None]
    Gl = (
        c
        + (L[-3] * np.sin(f)[:, None, None] + F[-3] * np.cos(f)[:, None, None]) * R_[..., None]
        + T_[-3] * (0.0055 * np.sin(g_))[None, :, None]
    )
    p = rejilla(
        Gl,
        np.stack(
            np.broadcast_arrays(f[:, None] / (2 * np.pi) * 0.058 + 0.001, g_[None] / (2 * np.pi) * 0.016 + 0.001), -1
        ),
        True,
    )
    mal = (p[1] * (p[0] - c)).sum() < 0
    at.mete("liga", p[0], -p[1] if mal else p[1], p[2][:, ::-1] if mal else p[2], p[3], hueso="cola")
    r = azar(5)
    ta = C[-3:].copy()  # punta suelta
    for i in range(9):
        a = r.uniform(0, 2 * np.pi)
        dir_ = L[-1] * np.sin(a) + F[-1] * np.cos(a)
        q = np.linspace(0, 1, 5)
        c = C[-3] + vec(0, -1, 0) * (q * r.uniform(0.045, 0.065))[:, None] + dir_ * (0.004 + 0.010 * q**1.4)[:, None]
        tan = np.cross(vec(0, -1, 0), dir_)
        w = 0.0065 * np.interp(q, [0, 0.4, 1], [0.7, 1, 0.6])
        x0 = r.uniform(0.006, 0.085)
        L_ = 0.055
        uv = np.stack(
            np.broadcast_arrays(np.array([x0, x0 + 0.008, x0 + 0.016])[None], (0.297 - L_ * (1 - q))[:, None]), -1
        )
        Gc = np.stack([c - tan * w[:, None], c + dir_ * 0.001, c + tan * w[:, None]], 1)
        Pc, Nc, Ic, uvc = rejilla(Gc, uv)
        at.mete("mechon", Pc, np.repeat(dir_[None], len(Pc), 0), Ic, uvc, doble=True, hueso="cola", copia=True)


def sueltos(at, V, cfg, P, N, B, nac):
    """Mechones finos que caen junto a la cara, por delante de las orejas."""
    r = azar(cfg["cara"]["sem"] + 2)
    dn = nac(B)
    k0 = cKDTree(P)
    largo = cfg["estilo"]["sueltos"]
    for s in (-1, 1):
        ok = np.where(
            (dn > 0.02) & (dn < 0.22) & (B[:, 0] * s > 0.5) & (B[:, 1] > 7.15) & (B[:, 1] < 7.62) & (B[:, 2] > 0.55)
        )[0]
        for q in range(12):
            i = ok[
                np.argmin(
                    np.linalg.norm(B[ok] - vec(s * 0.62, 7.56 - 0.030 * q, 0.98 - 0.018 * q), axis=1)
                    + r.random(len(ok)) * 0.03
                )
            ]
            p0, n0 = P[i], N[i]
            L = r.uniform(0.085, 0.130) * largo * (1 - 0.035 * q)
            u = np.linspace(0, 1, 11)
            C = (
                p0
                - n0 * 0.0015
                + np.outer(u * L, vec(0, -1, 0))
                + np.outer(
                    -0.0085 * np.sin(np.pi * u * 0.95) + 0.004 * u + 0.0022 * np.sin(u * 7 + q * 0.35), vec(0, 0, 1)
                )
                + np.outer(0.0016 * np.sin(u * 6 + q * 0.3), vec(s, 0, 0))
            )
            for v in range(3):  # se apoya en la mejilla sin hundirse ni separarse
                d, j = k0.query(C, k=4)
                h = ((C[:, None] - P[j]) * N[j]).sum(2).mean(1)
                quiere = 0.0010 + (0.0022 + 0.0004 * (q % 4)) * np.sin(np.pi * np.clip(u * 1.4, 0, 0.5))
                m = unit(N[j].sum(1))
                C = (
                    C
                    + m
                    * (
                        (quiere - h)
                        * np.where(d[:, 0] < 0.030, 1, 0)
                        * np.interp(u, [0, 0.1, 0.75, 1], [0.6, 1, 1, 0.5])
                    )[:, None]
                )
                C[1:-1] = C[1:-1] * 0.5 + (C[:-2] + C[2:]) * 0.25
            T_ = unit(np.gradient(C, axis=0))
            d, j = k0.query(C)
            h = unit(N[j] + n0)
            h = unit(h - T_ * (h * T_).sum(1, keepdims=True))
            tan = np.cross(T_, h)
            w = r.uniform(0.0016, 0.0028) * np.interp(u, [0, 0.15, 0.7, 1], [0.8, 1, 0.8, 0.5])
            x0 = r.uniform(0.006, 0.092)
            uv = np.stack(
                np.broadcast_arrays(
                    np.array([x0, x0 + 0.0045, x0 + 0.009])[None], (0.299 - L * 0.95 * (1 - u))[:, None]
                ),
                -1,
            )
            G_ = np.stack([C - tan * w[:, None], C + h * 0.0006, C + tan * w[:, None]], 1)
            Pc, Nc, Ic, uvc = rejilla(G_, uv)
            at.mete(
                "mechon",
                Pc,
                unit(np.repeat(h, 3, 0) + np.tile([[-1.0], [0], [1]], (11, 1)) * np.repeat(tan, 3, 0) * 0.35),
                Ic,
                uvc,
                doble=True,
                hueso="cabeza",
                copia=True,
            )


def aretes(at, V, radio):
    """Argollas pequeñas de plata."""
    at.carta("arete", 0.010, 0.010, 1500)
    V0, G, *_ = H.base()
    cu = np.unique(G["body"])
    a = cKDTree(V0[cu])
    for s in (-1, 1):
        lob = cu[
            np.where(
                (np.abs(V0[cu, 0]) > 0.70)
                & (V0[cu, 0] * -s > 0)
                & (V0[cu, 1] < 6.92)
                & (V0[cu, 1] > 6.76)
                & (V0[cu, 2] > 0.35)
                & (V0[cu, 2] < 0.75)
            )[0]
        ]
        p = V[lob][np.argmin(V[lob][:, 1])]
        f, g = np.linspace(0, 2 * np.pi, 17), np.linspace(0, 2 * np.pi, 6)
        c = p + vec(np.sign(p[0]) * 0.0006, 0.0022 - radio, 0)
        R = radio + 0.0008 * np.cos(g)[None]
        Gt = c + np.stack(
            [0.0008 * np.sin(g)[None] * np.ones((17, 1)), np.cos(f)[:, None] * R, np.sin(f)[:, None] * R], -1
        )
        q = rejilla(
            Gt,
            np.stack(np.broadcast_arrays(0.001 + f[:, None] / 6.2832 * 0.008, 0.001 + g[None] / 6.2832 * 0.008), -1),
            True,
        )
        mal = (
            q[1] * (q[0] - np.repeat(c + np.stack([f * 0, np.cos(f) * radio, np.sin(f) * radio], -1), 6, 0))
        ).sum() < 0
        at.mete(
            "arete", q[0], -q[1] if mal else q[1], q[2][:, ::-1] if mal else q[2], q[3], hueso="cabeza", copia=s > 0
        )


def copete(at, cfg, P, N, B, I, nac):
    """Pelo corto con cuerpo: mechones que salen del cráneo y se peinan siguiendo la cabeza, siempre por encima de la piel. lado: raya al costado; flequillo: todo hacia la frente."""
    e = cfg["estilo"]
    lado = e["copete"] == "lado"
    at.carta("mechon", 0.11, 0.30, 1150)
    r = azar(cfg["cara"]["sem"])
    T = P[I]
    ar = np.linalg.norm(np.cross(T[:, 1] - T[:, 0], T[:, 2] - T[:, 0]), axis=1)
    cb = B[I].mean(1)
    dn = nac(cb)
    dv = nac(B)
    c = K_CENTRO(P)
    a0 = cKDTree(P)
    arriba = (
        suave(7.72, 7.95, cb[:, 1] + 0.10 * suave(0.6, 0.0, cb[:, 2]))
        if lado
        else suave(7.62, 7.92, cb[:, 1] + 0.06 * suave(0.6, 0.0, cb[:, 2]))
    )
    borde = suave(0.42, 0.10, dn) * suave(0.8, 1.1, cb[:, 2])
    pe = ar * arriba * (dn > 0.03) * (1 + 1.6 * borde)
    n = 330
    t = r.choice(len(I), n, p=pe / pe.sum())
    w = r.dirichlet((1, 1, 1), n)
    q = (T[t] * w[..., None]).sum(1)
    nn = unit((N[I[t]] * w[..., None]).sum(1))
    b = (B[I[t]] * w[..., None]).sum(1)
    L = 6
    s = np.linspace(0, 1, L)
    M = []
    o = np.argsort(-b[:, 2]) if lado else np.argsort(b[:, 2])
    for k in o:
        x, y, z = b[k]
        fr = suave(0.85, 1.25, z)
        onda = np.sin(x * 11 + z * 7) * 0.10
        if lado:
            ra = suave(0.20, 0.34, x)
            W = vec((1 - ra) - ra * 0.55, -0.10 - 0.8 * ra, 0.10 + 0.30 * fr * (1 - ra) - 0.5 * ra)
            lar = r.uniform(0.034, 0.048) * (1 - 0.30 * ra)
            alza = (0.0020 + 0.0110 * fr * suave(-0.62, -0.15, -abs(x + 0.05)) * (1 - ra)) * r.uniform(0.85, 1.15)
        else:
            g = suave(-0.55, 0.10, z)
            W = vec(-x * 0.30 + 0.10 * np.sin(x * 9), -0.25, -1.0) * g + vec(x * 0.5, -1.0, 0.25) * (1 - g)
            lar = r.uniform(0.030, 0.040) * (1 - 0.15 * fr)
            alza = (0.0016 + 0.0046 * fr) * r.uniform(
                0.8, 1.25
            )  # delante del remolino hacia la frente; detrás, hacia abajo
        W = W + vec(onda, 0, onda) + r.normal(0, 0.06, 3)
        nk = nn[k]
        d = unit(W - nk * (W @ nk))
        p = q[k] + d * (s * lar)[:, None]
        dd, j = a0.query(p, k=3)
        m = unit(N[j].sum(1))
        h = ((p[:, None] - P[j]) * N[j]).sum(2).mean(1)
        lev = alza * np.sin(np.pi * np.clip(s * 0.90 + 0.07, 0, 1)) ** 0.8 + 0.0007 + 0.0008 * r.random()
        p = p + m * (lev - h)[:, None]
        for _ in range(2):
            dd, j = a0.query(p, k=4)
            m = unit(N[j].sum(1))
            h = ((p[:, None] - P[j]) * N[j]).sum(2).mean(1)
            p = p + m * (lev - h)[:, None]  # el cráneo es curvo: hay que insistir
        sale = nac(B[j[:, 0]]) < (
            -0.02 if lado else -0.03 - fr * r.uniform(0, 0.26)
        )  # no baja por la frente ni por las patillas
        if sale.any():
            u = max(np.argmax(sale) - 1, 1) / (L - 1)
            if u * lar < 0.012:
                continue
            p = np.stack([np.interp(s * u, s, p[:, z_]) for z_ in range(3)], -1)
            lar = lar * u
        if np.linalg.norm(p - q[k], axis=1).max() > lar * 1.3 or p[:, 1].min() < P[:, 1].max() - 0.098:
            continue  # se escurrió a la nuca o a las patillas
        tan = unit(np.cross(np.gradient(p, axis=0), m))
        an = r.uniform(0.0046, 0.0068) * np.interp(s, [0, 0.25, 0.7, 1], [0.8, 1, 0.80, 0.30])
        x0 = r.uniform(0.006, 0.086)
        uv = np.stack(
            np.broadcast_arrays(
                np.array([x0, x0 + 0.008, x0 + 0.016])[None], (0.299 - np.maximum(lar * 1.05, 0.034) * (1 - s))[:, None]
            ),
            -1,
        )
        Gc = np.stack([p - tan * an[:, None] - m * 0.0009, p + m * 0.0008, p + tan * an[:, None] - m * 0.0009], 1)
        Pc, Nc, Ic, uvc = rejilla(Gc, uv)
        M.append(
            (Pc, unit(np.repeat(m, 3, 0) + np.tile([[-1.0], [0], [1]], (L, 1)) * np.repeat(tan, 3, 0) * 0.30), Ic, uvc)
        )
    of = np.cumsum([0] + [len(m[0]) for m in M])
    at.mete(
        "mechon",
        np.concatenate([m[0] for m in M]),
        np.concatenate([m[1] for m in M]),
        np.concatenate([m[2] + a for m, a in zip(M, of)]),
        np.concatenate([m[3] for m in M]),
        doble=True,
        hueso="cabeza",
    )


def K_CENTRO(P):
    return np.array([0, P[:, 1].max() - 0.095, P[:, 2][P[:, 1] > P[:, 1].max() - 0.10].mean()])


def lentes(at, V, cfg):
    """Montura de pasta: dos aros, puente y varillas hasta las orejas."""
    G = H.base()[1]
    at.carta("lentes", 0.16, 0.012, 900)
    es = []
    F = []
    o = {l: H.articulacion(V, f"{l}-eye") for l in "lr"}
    r = np.ptp(V[np.unique(G["helper-l-eye"]), 2]) / 2
    z = o["l"][2] - r - 0.0165
    dx = abs(o["l"][0]) + 0.0010
    y = o["l"][1] - 0.0035
    a, b, n = 0.0255, 0.0205, 30
    f = np.linspace(0, 2 * np.pi, n + 1)
    ex = 2 / 3.0

    def tubo(C, ra, rb, k=7, cerrado=False, arr=vec(0, 1, 0)):
        T_ = np.gradient(C, axis=0)
        T_ = (
            unit(np.stack([(np.roll(C[:-1], -1, 0) - np.roll(C[:-1], 1, 0))[np.r_[0 : len(C) - 1, 0]]])[0])
            if cerrado
            else unit(T_)
        )
        A = unit(arr - T_ * (T_ @ arr)[:, None]) if arr.ndim == 1 else arr
        L = np.cross(T_, A)
        g = np.linspace(0, 2 * np.pi, k + 1)
        Gt = C[:, None] + L[:, None] * (np.sin(g) * ra)[None, :, None] + A[:, None] * (np.cos(g) * rb)[None, :, None]
        s = np.linspace(0, 1, len(C))
        p = rejilla(Gt, np.stack(np.broadcast_arrays(0.002 + s[:, None] * 0.15, 0.002 + g[None] / 7 * 0.008), -1), True)
        mal = (p[1] * (p[0] - np.repeat(C, k + 1, 0))).sum() < 0
        at.mete(
            "lentes",
            p[0],
            -p[1] if mal else p[1],
            p[2][:, ::-1] if mal else p[2],
            p[3],
            hueso="cabeza",
            copia=len(es) > 0,
        )
        es.append(1)

    for sg in (-1, 1):
        cx = np.sign(np.cos(f)) * np.abs(np.cos(f)) ** ex * a
        cy = np.sign(np.sin(f)) * np.abs(np.sin(f)) ** ex * b
        cy = cy - 0.0012 * (cx / a)
        C = np.stack(
            [sg * (dx + cx), y + cy + 0.0012 * (cx / a) * 0, z + 0.0075 * ((cx + a * 0.6) / (1.6 * a)) ** 2], -1
        )
        tubo(C, 0.0014, 0.0020, cerrado=True, arr=np.broadcast_to(vec(0, 0, 1), C.shape))
        oreja = V[np.unique(G["body"])]
        or_ = oreja[(oreja[:, 0] * sg > 0.055) & (np.abs(oreja[:, 1] - (o["l"][1] + 0.004)) < 0.012)]
        xo = np.abs(or_[:, 0]).max()
        zo = or_[np.abs(or_[:, 0]) > xo - 0.012, 2].mean()
        p0 = vec(sg * (dx + a), y + 0.0085, z + 0.0085)
        p1 = vec(sg * (xo - 0.0065), y + 0.0105, zo - 0.012)
        C = np.array(
            [
                p0,
                p0 * 0.97 + p1 * 0.03 + vec(sg * 0.0025, 0, 0.002),
                p0 * 0.5 + p1 * 0.5 + vec(sg * 0.003, 0, 0),
                p1,
                p1 + vec(-sg * 0.002, -0.006, 0.014),
                p1 + vec(-sg * 0.004, -0.020, 0.024),
            ]
        )
        tubo(C, 0.0022, 0.0014)
    x = np.linspace(-1, 1, 9)
    tubo(
        np.stack([x * (dx - a + 0.0006), y + 0.0048 + 0.0022 * (1 - x**2), z - 0.0012 * (1 - x**2) + 0.001 * x**2], -1),
        0.0013,
        0.0018,
    )


def pinta_mechones(at, cfg, r3):
    if "arete" in at.nom:
        m = at.en("arete")
        at.pon(m, np.broadcast_to(C_(214, 212, 206), (m.sum(), 3)), 0, 0.16)
    if "lentes" in at.nom:
        m = at.en("lentes")
        at.pon(m, np.broadcast_to(C_(26, 25, 28), (m.sum(), 3)), 0, 0.22)
    if "mechon" not in at.nom:
        return
    osc, cla = (C_(*c) for c in cfg["cara"]["pelo"])
    m = at.en("mechon")
    *_, uv, _, _ = at.lee(m)
    Q = np.stack([uv[:, 0], uv[:, 1] * 0.05, uv[:, 0] * 0], -1)
    lac, fino, gr = r3(Q, 0.0075, 3), r3(Q + 5, 0.0016, 2), r3(Q + 9, 0.024, 2)
    heb = np.clip(0.44 + 0.32 * lac + 0.24 * fino + 0.16 * gr, 0, 1)
    fin = suave(0.30 - 0.075, 0.30, uv[:, 1] + 0.030 * lac + 0.022 * fino)
    al = suave(0.62, 0.38, fin + 0.22 * (1 - heb) * suave(0.18, 0.30, uv[:, 1]))
    tono = mez(osc, cla, heb**1.7 * 0.9)
    if "raiz" in cfg["cara"]:  # más oscuro donde nace
        k, hasta = cfg["cara"]["raiz"]
        tono = tono * (1 - (1 - k) * suave(hasta, 0.0, uv[:, 1]))[:, None]
    at.pon(m, tono, 2.2 * heb + 0.8 * fino, 0.44 + 0.20 * (1 - heb), 0.60 + 0.40 * heb, al)
    if "liga" not in at.nom:
        return
    m = at.en("liga")
    *_, uv, _, _ = at.lee(m)
    p = np.sin(uv[:, 0] * 2 * np.pi / 0.0021)
    at.pon(m, C_(236, 178, 40) * (0.86 + 0.12 * p)[:, None], 0.8 * p, 0.85)


def normales_unidas(P, I):
    """Normales que ignoran las costuras de la textura."""
    _, inv = np.unique(np.round(P * 2e5).astype(np.int64), axis=0, return_inverse=True)
    inv = inv.ravel()
    n = inv.max() + 1
    Q = np.zeros((n, 3))
    Q[inv] = P
    return normales(Q, inv[I])[inv]


def ojo(at, V, cfg):
    """Globos con la córnea un poco salida. La textura mira al iris de frente y los dos ojos la comparten."""
    G = H.base()[1]
    at.carta("ojo", 0.034, 0.034, 5200)
    for lado in "lr":
        p = V[np.unique(G[f"helper-{lado}-eye"])]
        c = (p.min(0) + p.max(0)) / 2
        r = (p.max(0) - p.min(0)).mean() / 2
        m, n = 9, 18
        t = np.array([0, 0.10, 0.20, 0.30, 0.40, 0.52, 0.70, 0.95, 1.30, 1.75])
        f = np.linspace(0, 2 * np.pi, n + 1)
        st, ct = np.sin(t), np.cos(t)
        cor = 1 + 0.055 * np.clip(1 - (t / 0.54) ** 2, 0, 1)
        G_ = np.stack(
            [
                st[:, None] * np.cos(f) * cor[:, None],
                st[:, None] * np.sin(f) * cor[:, None],
                -(ct * cor)[:, None] * np.ones_like(f),
            ],
            -1,
        ).reshape(-1, 3)
        k = n + 1
        j = np.arange(m * k).reshape(m, k)[:, :-1].ravel()
        I = np.concatenate([np.stack([j, j + k, j + 1], 1), np.stack([j + 1, j + k, j + k + 1], 1)])
        P = c + G_ * r * 0.992
        I = I[np.linalg.norm(np.cross(P[I[:, 1]] - P[I[:, 0]], P[I[:, 2]] - P[I[:, 0]]), axis=1) > 1e-12]
        N = unit(G_)
        I = I if (np.cross(P[I[:, 1]] - P[I[:, 0]], P[I[:, 2]] - P[I[:, 0]]) * N[I[:, 0]]).sum() > 0 else I[:, ::-1]
        ra = np.minimum(t / 1.75, 1)
        uv = 0.017 + np.stack([ra[:, None] * np.cos(f), ra[:, None] * np.sin(f)], -1).reshape(-1, 2) * 0.0165
        at.mete("ojo", P, N, I, uv, hueso="ojoI" if lado == "l" else "ojoD", copia=lado == "r", centro=c)


def pinta_ojos(at, cfg, r3):
    m = at.en("ojo")
    *_, uv, _, _ = at.lee(m)
    q = (uv - 0.017) / 0.0165
    r = np.hypot(*q.T) * 1.75
    a = np.arctan2(q[:, 1], q[:, 0])
    E = np.stack([np.cos(a), np.sin(a), r], -1)
    fib = r3(E * (1, 1, 0.22), 0.07, 3)
    osc, cla = (C_(*c) for c in cfg["cara"].get("iris", ((40, 22, 12), (104, 62, 32))))
    ven = np.clip(r3(E * (0.6, 0.6, 0.5) + 4, 0.10, 3) - 0.35, 0, 1) * suave(0.7, 1.1, r)
    col = mez(C_(224, 215, 206), C_(196, 120, 104), 0.5 * ven + 0.16 * suave(0.6, 1.2, r))
    iris = mez(osc, cla, np.clip(0.42 + 0.55 * fib, 0, 1) * suave(0.20, 0.34, r) * suave(0.50, 0.40, r) + 0.10)
    iris = mez(iris, osc * 0.45, suave(0.415, 0.475, r))
    iris = mez(iris, C_(6, 5, 5), suave(0.215, 0.185, r))
    col = mez(col, iris, suave(0.495, 0.455, r))
    at.pon(m, col, 0, 0.07)


def pinta_piel(at, cfg, r3, nac):
    m = at.en(*[n for n in at.nom if n.startswith("piel")])
    P, N, B, uv, U0, X = at.lee(m)
    col, h, ru = K.piel(B, N, U0, r3, cfg["cara"] | {"pelo": cfg["cara"]["pelo"]}, mascara, parpados())
    dn = np.where(mascara("ears", U0) > 0.35, -1, nac(B))
    col, h, ru, pelo = K.cabello(B, dn, col, h, ru, r3, cfg["cara"], cfg["estilo"])
    dentro = mascara("inside-mouth", U0)
    col = mez(col, C_(96, 40, 38), dentro)
    at.pon(m, col, h, ru)


# ───────── esqueleto de la tienda
HUESOS = [
    ("cadera", None),
    ("columna", "cadera"),
    ("pecho", "columna"),
    ("cuello", "pecho"),
    ("cabeza", "cuello"),
    ("brazoD", "pecho"),
    ("anteD", "brazoD"),
    ("manoD", "anteD"),
    ("brazoI", "pecho"),
    ("anteI", "brazoI"),
    ("manoI", "anteI"),
    ("musloD", "cadera"),
    ("piernaD", "musloD"),
    ("pieD", "piernaD"),
    ("puntaD", "pieD"),
    ("musloI", "cadera"),
    ("piernaI", "musloI"),
    ("pieI", "piernaI"),
    ("puntaI", "pieI"),
    ("ojoD", "cabeza"),
    ("ojoI", "cabeza"),
    ("cola", "cabeza"),
    # los cuatro dedos largos van juntos: nudillos y puntas; el pulgar, aparte
    ("dedosD", "manoD"),
    ("puntasD", "dedosD"),
    ("pulgarD", "manoD"),
    ("dedosI", "manoI"),
    ("puntasI", "dedosI"),
    ("pulgarI", "manoI"),
    # gira la mitad que el antebrazo: así el codo dobla redondo y la manga no se parte
    ("codoD", "brazoD"),
    ("codoI", "brazoI"),
]
BRAZO = ("brazo", "codo", "ante", "mano", "dedos", "puntas", "pulgar")
NUM = {n: i for i, (n, _) in enumerate(HUESOS)}


def reparto(h):
    """A qué huesos de la tienda va cada hueso del esqueleto completo."""
    l = {"L": "I", "R": "D"}.get(h[-1], "")
    b = h.split(".")[0]
    for pre, sal in (
        ("spine05", {"cadera": 1}),
        ("root", {"cadera": 1}),
        ("pelvis", {"cadera": 1}),
        ("spine04", {"columna": 0.8, "cadera": 0.2}),
        ("spine03", {"columna": 0.55, "pecho": 0.45}),
        ("spine", {"pecho": 1}),
        ("clavicle", {"pecho": 1}),
        ("breast", {"pecho": 1}),
        ("shoulder01", {"pecho": 0.5, "brazo" + l: 0.5}),
        ("upperarm", {"brazo" + l: 1}),
        ("lowerarm01", {"ante" + l: 1}),
        ("lowerarm02", {"ante" + l: 0.8, "mano" + l: 0.2}),
        ("wrist", {"mano" + l: 1}),
        ("metacarpal", {"mano" + l: 1}),
        ("finger1-1", {"mano" + l: 0.5, "pulgar" + l: 0.5}),
        ("finger1", {"pulgar" + l: 1}),
        ("finger", {("dedos" if b.endswith("-1") else "puntas") + l: 1}),
        ("neck01", {"cuello": 0.7, "pecho": 0.3}),
        ("neck02", {"cuello": 1}),
        ("neck03", {"cuello": 0.6, "cabeza": 0.4}),
        ("upperleg", {"muslo" + l: 1}),
        ("lowerleg", {"pierna" + l: 1}),
        ("foot", {"pie" + l: 1}),
        ("toe", {"punta" + l: 1}),
    ):
        if b.startswith(pre):
            return sal
    return {"cabeza": 1}


def pesos_cuerpo(n):
    W = np.zeros((n, len(HUESOS)))
    for h, (i, w) in H.pesos().items():
        for q, k in reparto(h).items():
            W[i, NUM[q]] += w * k
    for l in "DI":
        a, b = W[:, NUM["brazo" + l]], W[:, NUM["ante" + l]]
        m = np.minimum(a, b)
        W[:, NUM["codo" + l]] = 2 * m
        W[:, NUM["brazo" + l]], W[:, NUM["ante" + l]] = a - m, b - m
    return W / np.maximum(W.sum(1, keepdims=True), 1e-9)


def articulaciones(M):
    E = M.E
    j = lambda n: E[n][1]
    S = {
        "cadera": vec(0, M.cadera[1] + 0.035, M.cadera[2] * 0.5 + M.pelvis[2] * 0.5),
        "columna": j("spine04"),
        "pecho": j("spine02"),
        "cuello": j("neck01"),
        "cabeza": j("head"),
    }
    for l, q in (("D", "R"), ("I", "L")):
        S |= {
            "brazo" + l: j("upperarm01." + q),
            "ante" + l: j("lowerarm01." + q),
            "mano" + l: j("wrist." + q),
            "dedos" + l: np.mean([j(f"finger{n}-1.{q}") for n in (2, 3, 4, 5)], 0),
            "puntas" + l: np.mean([j(f"finger{n}-2.{q}") for n in (2, 3, 4, 5)], 0),
            "pulgar" + l: j("finger1-1." + q),
            "codo" + l: j("lowerarm01." + q),
            "muslo" + l: j("upperleg01." + q),
            "pierna" + l: j("lowerleg01." + q),
            "pie" + l: j("foot." + q),
            "punta" + l: j("foot." + q) + vec(0, -0.055, -0.120),
            "ojo" + l: j("eye." + q),
        }
    return S


def duro(n, hueso):
    W = np.zeros((n, len(HUESOS)))
    W[:, NUM[hueso]] = 1
    return W


def ablandar(W, I, vueltas):
    from persona import vecinos

    M = vecinos(len(W), I)
    for _ in range(vueltas):
        W = 0.4 * W + 0.6 * (M @ W)
    return W / W.sum(1, keepdims=True)


# ───────── piezas del cuerpo vestido
def piel_visible(at, V, cfg, M, corte, W):
    """Cabeza y cuello, y de los brazos lo que la manga deja ver. Los dos brazos comparten textura."""
    V0, G, U, UF = H.base()
    F, FU = G["body"], UF["body"]
    N = normales(V, H.triangulos(F))
    D, I, nac = cabeza(at, V, cfg)
    P = D["P"]
    ax, c0 = unit(vec(0, 1, -0.45)), vec(0, M.cuello[1] - 0.010, M.cuello[2] + 0.002)
    v = P - c0
    al = v @ ax
    ra = np.linalg.norm(v - al[:, None] * ax, axis=1)
    ve = (al > -0.095) & (ra < 0.125) | (D["B"][:, 1] > 6.0)
    I = I[ve[I].all(1)]
    dn = nac(D["B"]) * (mascara("ears", D["U0"]) < 0.35)
    alza = cfg["estilo"].get("alza", 0.0065) * (0.35 * suave(0.0, 0.12, dn) + 0.65 * suave(0.05, 0.62, dn))
    P = P + D["N"] * alza[:, None]
    us = np.unique(I)
    num = np.full(len(P), -1)
    num[us] = np.arange(len(us))
    I = num[I]
    P, B, U0, o = P[us], D["B"][us], D["U0"][us], D["i"][us, 0]
    Nc = normales_unidas(P, I)
    Wc = cKDTree(V0[np.unique(F)]).query(B)[1]
    Wc = W[np.unique(F)[Wc]]
    cartas_piel(at, "piel", P, Nc, I, U0, B, 2600, 800, Wc)
    # brazos: el derecho manda en la textura y el izquierdo la copia en espejo
    br = np.zeros(len(V))
    E = M.E
    for h, (i, w) in H.pesos().items():
        if h.startswith(("upperarm", "lowerarm", "wrist", "finger", "metacarpal")):
            br[i] += w
    hom, cod, man = M.hombro, M.codo, M.mano
    S = V * 1.0
    S[:, 0] = np.abs(S[:, 0])
    s = np.where(
        (S - cod) @ unit(man - cod) > 0,
        1 + (S - cod) @ unit(man - cod) / np.linalg.norm(man - cod),
        np.clip((S - hom) @ unit(cod - hom) / np.linalg.norm(cod - hom), 0, 1),
    )
    desde = corte["manga"] - (0.30 if corte["manga"] <= 1 else 0.20)
    vis = (br > 0.95) & (s > desde)
    K_ = vis[F].all(1)
    De = K_ & (V[F, 0].min(1) > 0)
    cu = np.unique(F)
    a = cKDTree(V0[cu])
    esp = np.full(len(V), -1)
    esp[cu] = cu[a.query(V0[cu] * (-1, 1, 1))[1]]
    o, uv, I = separa(V, N, F[De], FU[De])
    cartas_piel(at, "brazo", V[o], N[o], I, uv, V0[o], 1500, 700, W[o])
    for l in [
        x for x in at.L if x["carta"].startswith("brazo")
    ]:  # también los retazos                                             # el espejo usa la misma uv
        k = esp[l["orig"]]
        at.mete(l["carta"], V[k], N[k], l["I"][:, ::-1], l["uv"], V0[k], l["U0"], W=W[k], orig=k, copia=True)
    return P, Nc, B, I, nac


def cartas_piel(at, nombre, P, N, I, U0, B, fina, gruesa, W):
    """Cada isla de la textura original se vuelve una carta en metros."""
    isl = islas(I, len(P))
    UV = U0 * (1, -1)
    a3 = np.linalg.norm(np.cross(P[I[:, 1]] - P[I[:, 0]], P[I[:, 2]] - P[I[:, 0]]), axis=1)
    d1, d2 = UV[I[:, 1]] - UV[I[:, 0]], UV[I[:, 2]] - UV[I[:, 0]]
    au = np.abs(d1[:, 0] * d2[:, 1] - d1[:, 1] * d2[:, 0])
    V = H._mem["posado"]
    a = cKDTree(V)
    chicas = []
    puestas = []
    for j in np.unique(isl[I[:, 0]]):
        v = isl == j
        t = v[I[:, 0]]
        if 0 < a3[t].sum() < 1.2e-4:
            chicas.append((v, t))
            continue  # retazos de un par de cuadros: no llegan a un píxel propio
        if a3[t].sum() < 1e-9 or au[t].sum() < 1e-12:
            continue
        m = np.sqrt(a3[t].sum() / au[t].sum())
        q = UV[v]
        lo = q.min(0)
        tam = (q.max(0) - lo) * m
        n = f"{nombre}{j}"
        k = fina if nombre != "piel" or t.sum() > 2000 else gruesa
        if mascara("inside-mouth", U0[v]).mean() > 0.5:
            k = 300
        at.carta(n, *tam, k)
        num = np.full(len(P), -1)
        num[v] = np.arange(v.sum())
        at.mete(n, P[v], N[v], num[I[t]], (q - lo) * m, B[v], U0[v], W=W[v], orig=a.query(P[v])[1])
        puestas.append(at.L[-1])
    for v, t in chicas:  # toman el color de la piel que tienen al lado
        d = [cKDTree(q["P"]).query(P[v]) for q in puestas]
        k = int(np.argmin([x[0].max() for x in d]))
        q = puestas[k]
        num = np.full(len(P), -1)
        num[v] = np.arange(v.sum())
        at.mete(
            q["carta"],
            P[v],
            N[v],
            num[I[t]],
            q["uv"][d[k][1]],
            B[v],
            q["U0"][d[k][1]],
            W=W[v],
            orig=a.query(P[v])[1],
            copia=True,
        )


def tela_lista(carpeta, persona, pieza, caras):
    """La prenda simulada, alisada y con menos triángulos. También la versión entera, para apoyar cosas encima."""
    from persona_armar import prenda

    return prenda(carpeta, f"{persona}_{pieza}", caras)


def reparte_pesos(P, I, V, W, vueltas=16, sin=(), mangas=()):
    def cerca(cu):
        d, k = cKDTree(V[cu]).query(P, k=6)
        w = 1 / (d + 0.004)
        X = (W[cu[k]] * w[..., None]).sum(1)
        return X / X.sum(1, keepdims=True)

    cu = np.unique(H.base()[1]["body"])
    brazo = lambda s: W[cu][:, [NUM[n + s] for n in BRAZO]].sum(1)
    X = cerca(cu[brazo("D") + brazo("I") < 0.5])  # el ruedo y las caderas quedan junto a las manos: no deben seguirlas
    for s, k in mangas:
        X += (cerca(cu[brazo(s) - W[cu][:, [NUM[n + s] for n in BRAZO[3:]]].sum(1) > 0.5]) - X) * k[:, None]
    for n in sin:
        X[:, NUM[n]] *= 0.02
    X /= X.sum(1, keepdims=True)
    _, inv = np.unique(np.round(P * 1e5).astype(np.int64), axis=0, return_inverse=True)
    inv = inv.ravel()
    A = np.zeros((inv.max() + 1, X.shape[1]))
    np.add.at(A, inv, X)
    A /= A.sum(1, keepdims=True)
    return ablandar(A, inv[I], vueltas)[inv]


def cose(P, N, I, menor=0.16):
    """Tapa los huecos chicos que deja la simulación en la tela."""
    from persona import bordes

    for l in bordes(I):
        if np.linalg.norm(P[l] - P[np.roll(l, -1)], axis=1).sum() < menor:
            c = len(P)
            P = np.vstack([P, P[l].mean(0)])
            N = np.vstack([N, unit(N[l].sum(0))])
            I = np.vstack([I, np.stack([np.roll(l, -1), l, np.full(len(l), c)], 1)])
    return P, N, I


def desde_puno(P, I):
    """Cuánto hay que andar por la tela desde cada puño, y cuánto hasta la axila. Así se sabe qué es manga aunque el brazo cuelgue pegado al cuerpo."""
    from persona import bordes
    from scipy.sparse import coo_matrix
    from scipy.sparse.csgraph import connected_components, dijkstra

    _, uno, inv = np.unique(np.round(P * 1e5).astype(np.int64), axis=0, return_index=True, return_inverse=True)
    inv = inv.ravel()
    J = inv[I]
    Q = P[uno]
    E = np.unique(np.sort(np.concatenate([J[:, [0, 1]], J[:, [1, 2]], J[:, [2, 0]]]), 1), axis=0)
    E = E[E[:, 0] != E[:, 1]]
    g = coo_matrix((np.linalg.norm(Q[E[:, 0]] - Q[E[:, 1]], axis=1), (E[:, 0], E[:, 1])), (len(Q), len(Q))).tocsr()
    L = [(l, Q[l].mean(0)) for l in bordes(J) if len(l) > 8]
    ruedo = min(L, key=lambda x: x[1][1] + abs(x[1][0]) * 9)[0]
    sal = {}
    for s in (1, -1):
        puno = max(L, key=lambda x: x[1][0] * s)[0]
        d, antes, _ = dijkstra(g, directed=False, indices=puno, return_predecessors=True, min_only=True)
        k = ruedo[np.argmin(d[ruedo])]
        a = k
        while antes[k] >= 0:
            k = antes[k]
            a = k if Q[k, 1] > Q[a, 1] else a
        # por debajo de la axila, manga y tronco son trozos sueltos: es manga el que tiene el puño. Se baja hasta que de verdad se separan
        ya = Q[a, 1]
        suya = np.zeros(len(Q), bool)
        for h in np.arange(ya - 0.002, Q[puno, 1].min(), -0.002):
            baja = Q[:, 1] < h
            k = baja[E].all(1)
            trozo = connected_components(coo_matrix((np.ones(k.sum()), E[k].T), (len(Q), len(Q))), directed=False)[1]
            suya = baja & np.isin(trozo, trozo[puno[baja[puno]]])
            if not suya[ruedo].any():
                break
        else:
            suya[:] = False
        sal[s] = d[inv], d[a], ya, suya[inv]
    return sal


def prenda_arriba(at, cfg, M, V, W, carpeta, persona, pieza, corte, pantalon):
    from persona import bordes
    from persona_armar import dobladillo, angulo, envolver

    P, N, I, ropa = tela_lista(carpeta, persona, pieza, 6400)
    P, N, I = cose(P, N, I)
    up = vec(0, 1, 0)
    hom, cod, man = M.hombro, M.codo, M.mano
    ub, ua = unit(cod - hom), unit(man - cod)
    d, k = cKDTree(pantalon[0]).query(P)
    toca = (d < 0.03) & (P[:, 1] < pantalon[0][:, 1].max() + 0.01)
    h = ((P - pantalon[0][k]) * pantalon[1][k]).sum(1)
    P = P + pantalon[1][k] * (np.clip(0.0045 - h, 0, 0.03) * toca)[:, None]
    cue = None
    for l in bordes(I):
        c = P[l].mean(0)
        if c[1] > hom[1]:
            cue = P[l].copy()
            P, N, I = dobladillo(P, N, I, l, None, -up, (0.004, 0.02))
        elif abs(c[0]) > 0.12:
            sg = np.sign(c[0])
            P, N, I = dobladillo(P, N, I, l, None, -(ub if corte["manga"] <= 1 else ua) * vec(sg, 1, 1), (0.004, 0.03))
        else:
            P, N, I = dobladillo(P, N, I, l, None, up, (0.003, 0.03))
    g = P[I].mean(1)
    G_ = g * (1, 1, 1)
    G_[:, 0] = np.abs(G_[:, 0])
    tb = (G_ - hom) @ ub
    lej = np.linalg.norm(G_ - hom - tb[:, None] * ub, axis=1)
    geo = desde_puno(P, I)
    mg = (
        (tb > 0.012)
        & (
            (lej < 0.115)
            | (((G_ - cod) @ ua) > 0.02) & (np.linalg.norm(G_ - cod - ((G_ - cod) @ ua)[:, None] * ua, axis=1) < 0.11)
        )
        & (G_[:, 0] > hom[0] - 0.012 + 0.10 * np.clip(0.05 - tb, 0, 0.05))
    )
    for s, (d_, La, ya, suya) in geo.items():
        dc = d_[I].mean(1)
        # bajo la axila manda el camino por la tela
        mg = np.where((g[:, 0] * s > 0) & (g[:, 1] < ya + 0.008), (dc < La + 0.004) | suya[I].all(1), mg)
        mg &= ~((g[:, 0] * s > 0) & (g[:, 1] < ya - 0.012) & ~suya[I].any(1))
    alto = P[:, 1].max() + 0.004
    largo_ = np.linalg.norm(cod - hom)

    def sigue(s):
        d_, La, ya, suya = geo[s]
        k = np.zeros(len(P))
        k[np.unique(I[mg & (g[:, 0] * s > 0)])] = 1
        v = P * vec(s, 1, 1) - hom
        largo = suave(0.015, 0.06, v @ ub)
        # la cara de fuera es toda del brazo; solo por dentro, junto a la axila, se reparte con el tronco
        fuera = suave(-0.015, 0.015, v @ unit(vec(-ub[1], ub[0], 0)))
        dentro = np.maximum(suave(La + 0.005, La - min(0.05, La * 0.35), d_), suya * suave(ya, ya - 0.03, P[:, 1]))
        return k * np.where(P[:, 1] < ya, np.maximum(dentro, largo * fuera), largo)

    W_ = reparte_pesos(P, I, V, W, 14, ("cabeza", "manoD", "manoI"), [("D", sigue(1)), ("I", sigue(-1))])
    a = angulo(P, vec(0, 0, -0.015), up, vec(0, 0, -1))
    p, n, i, uv = envolver(P, N, I[~mg], a, alto - P[:, 1], 0.165)
    q = cKDTree(P).query(p)[1]
    at.carta("torso", max(1.045, float(uv[np.unique(i), 0].max()) + 0.004), float(uv[:, 1].max()) + 0.006, 760)
    at.mete("torso", p, n, i, uv, W=W_[q])
    for s, carta in ((1, "manga"), (-1, "mangaI")):
        zo = mg & (g[:, 0] * s > 0)
        q = P * vec(s, 1, 1)
        sig = (q - cod) @ unit(ub + ua) > 0
        ej = np.where(sig[:, None], cod + np.outer((q - cod) @ ua, ua), hom + np.outer((q - hom) @ ub, ub))
        X = unit(vec(-1, 0.1, 0.2) + ub * (ub @ vec(1, -0.1, -0.2)))
        Y = np.cross(ub, X)
        d = q - ej
        a = np.arctan2(d @ Y, -(d @ X))
        v = np.where(sig, largo_ + (q - cod) @ ua, (q - hom) @ ub) + 0.02
        p, n, i, uv = envolver(P, N, I[zo], a, v, 0.062)
        uv = np.maximum(uv, 0)
        k = cKDTree(P).query(p)[1]
        at.carta(carta, max(0.392, float(uv[np.unique(i), 0].max()) + 0.004), float(uv[:, 1].max()) + 0.006, 760)
        at.mete(carta, p, n, i, uv, W=W_[k])
    return P, N, I, W_, ropa, cue, alto


def basta(P, M, zapato, corte, y1=0.36):
    """De media pantorrilla para abajo el pantalón cae recto, hace una arruga sobre el empeine y nunca se mete en la zapatilla."""
    P = P.copy()
    an, de, tr, fin = corte["basta"]
    q_ = M.pierna[::-1]
    tz = M.tobillo[2]
    tx = M.tobillo[0]
    A = np.linspace(-np.pi, np.pi, 33)
    zp = zapato[0]
    for s in (1, -1):
        ps = np.where((P[:, 0] * s > 0) & (P[:, 1] < y1 + 0.10))[0]
        q = P[ps] * (s, 1, 1)
        y = q[:, 1]
        f = suave(0.16, y1, y)
        cx = tx + (np.interp(y, q_[:, 0], q_[:, 1]) - tx) * f
        cz = tz + (np.interp(y, q_[:, 0], q_[:, 2]) - tz) * f
        dx, dz = q[:, 0] - cx, q[:, 2] - cz
        r = np.hypot(dx, dz)
        an_ = np.arctan2(dz, dx)
        an2 = np.where(np.sin(A) < 0, de, tr)
        rh = 1 / np.sqrt((np.cos(A) / an) ** 2 + (np.sin(A) / an2) ** 2)  # la boca: un óvalo más largo adelante
        ar = (y > y1 - 0.05) & (y < y1 + 0.06)
        D = np.abs((an_[ar][None] - A[:, None] + np.pi) % (2 * np.pi) - np.pi)
        w = np.exp(-((D / 0.22) ** 2))
        rr = (w * r[ar]).sum(1) / w.sum(1)
        t = suave(y1, 0.13, y)
        rn = np.interp(an_, A, rr) * (1 - t) + np.interp(an_, A, rh) * t
        z = zp[zp[:, 0] * s > 0] * (s, 1, 1)
        zx, zz = z[:, 0] - tx, z[:, 2] - tz
        za, zr = np.arctan2(zz, zx), np.hypot(zx, zz)
        Y = np.linspace(0.01, 0.13, 13)
        Z = np.zeros((13, 33))
        for i, yy in enumerate(Y):
            k = np.abs(z[:, 1] - yy) < 0.0085
            if k.any():
                D = np.abs((za[k][None] - A[:, None] + np.pi) % (2 * np.pi) - np.pi)
                Z[i] = np.where(D < 0.16, zr[k][None], 0).max(1)
        H_ = np.zeros(33)
        hx, hz = np.cos(A) * rh, np.sin(A) * rh
        for i in range(33):  # qué hay de zapatilla debajo del borde, en cada dirección
            k = np.hypot(zx - hx[i], zz - hz[i]) < 0.011
            H_[i] = z[k, 1].max() if k.any() else 0
        H_ = np.maximum.reduce([H_, np.roll(H_, 1), np.roll(H_, -1)])
        H_[0] = H_[-1] = max(H_[0], H_[-1])
        se = np.sin(A)
        F_ = np.maximum(fin + 0.020 * suave(0.85, 0.0, se) + 0.022 * suave(0.1, -0.9, se), H_ + 0.0045)
        for _ in range(9):
            F_[1:-1] = np.maximum(F_[1:-1] * 0.5 + (F_[:-2] + F_[2:]) * 0.25, H_[1:-1] + 0.004)
        Z = np.where(Z > rh[None] + 0.010, 0, Z)
        fondo = np.interp(an_, A, F_)
        yl = y.min()
        yn = np.where(y < 0.30, 0.30 - (0.30 - y) / (0.30 - yl) * (0.30 - fondo), y)
        from scipy.ndimage import map_coordinates

        c = np.stack([(yn - 0.01) / 0.01, (an_ + np.pi) / (2 * np.pi) * 32])
        tope = np.maximum.reduce(
            [
                map_coordinates(Z, c + np.array([[d], [e]]), order=1, mode="nearest")
                for d in (-0.6, 0, 0.6)
                for e in (-0.7, 0, 0.7)
            ]
        )
        arr = 0.0055 * np.sin(np.clip((yn - 0.075) / 0.075, 0, 1) * np.pi * 2) * suave(
            -0.4, 0.9, -np.sin(an_)
        ) + 0.0028 * np.sin(np.clip((yn - 0.11) / 0.09, 0, 1) * np.pi * 2 + an_ * 1.0) * suave(0.6, -0.6, -np.sin(an_))
        rn = np.maximum(rn + arr, np.where(yn < 0.115, tope + 0.0050, 0))
        m = suave(y1 + 0.05, y1 - 0.06, y)
        r2 = r * (1 - m) + rn * m
        P[ps] = np.stack([(cx + np.cos(an_) * r2) * s, yn, cz + np.sin(an_) * r2], -1)
    return P


def prenda_abajo(at, cfg, M, V, W, carpeta, persona, pieza, tapa, zapato):
    """Pantalón. tapa: altura por encima de la cual lo cubre la prenda de arriba, y ahí se quita."""
    from persona import bordes
    from persona_armar import dobladillo, envolver
    from ropa import CORTES

    P, N, I, ropa = tela_lista(carpeta, persona, pieza, 5600)
    I = I[P[I][..., 1].min(1) < tapa + 0.045]
    P = P - N * (0.012 * suave(P[:, 1].max() - 0.080, P[:, 1].max() - 0.01, P[:, 1]))[:, None]
    P = basta(P, M, zapato, CORTES[pieza])
    N = normales(P, I)
    for l in bordes(I):
        c = P[l].mean(0)
        if c[1] < 0.2:
            P, N, I = dobladillo(P, N, I, l, None, vec(0, 1, 0), (0.003, 0.02))
    W_ = reparte_pesos(P, I, V, W, 14)
    g = P[I].mean(1)
    top = P[np.unique(I), 1].max() + 0.004
    Q = M.pierna
    for s, carta in ((1, "pierna"), (-1, "piernaI")):
        zo = g[:, 0] * s > 0
        q = P * vec(s, 1, 1)
        cx = np.interp(P[:, 1], Q[::-1, 0], Q[::-1, 1])
        cz = np.interp(P[:, 1], Q[::-1, 0], Q[::-1, 2])
        a = np.arctan2(q[:, 2] - cz, q[:, 0] - cx)
        p, n, i, uv = envolver(P, N, I[zo], a, top - P[:, 1], 0.083)
        uv = np.maximum(uv, 0)
        k = cKDTree(P).query(p)[1]
        at.carta(carta, max(0.525, float(uv[np.unique(i), 0].max()) + 0.004), float(uv[:, 1].max()) + 0.006, 720)
        at.mete(carta, p, n, i, uv, W=W_[k])
    return P, N, I, ropa


def zapatilla(P):
    """Zapatilla derecha: suela con punta levantada, capellada y boca. x hacia fuera, -z la punta, tobillo en el origen y planta en y = 0."""
    from sdf import une, cadena, elipsoide, resta, caja

    x, y, z = P[..., 0], P[..., 1], P[..., 2]
    sube = 0.012 * suave(-0.080, -0.155, z)
    y0 = y - sube
    pie = lambda a: np.minimum.reduce(
        [
            np.hypot(x - cx, z - cz) - r - a
            for cx, cz, r in (
                (0.000, 0.040, 0.0335),
                (0.000, 0.030, 0.0325),
                (0.001, 0.010, 0.0318),
                (0.002, -0.010, 0.0325),
                (0.004, -0.032, 0.0360),
                (0.006, -0.054, 0.0410),
                (0.007, -0.074, 0.0445),
                (0.006, -0.092, 0.0445),
                (0.003, -0.108, 0.0400),
                (0.000, -0.120, 0.0335),
            )
        ]
    )

    def plancha(a, y1, y2, r):
        d = pie(a - r)
        h = np.maximum(y1 + r - y0, y0 - y2 + r)
        return np.minimum(np.maximum(d, h), 0) + np.hypot(np.maximum(d, 0), np.maximum(h, 0)) - r

    sue = plancha(0.0035, 0, 0.0270 + 0.003 * suave(0.02, 0.06, z), 0.0055)
    alto = np.interp(
        z,
        [-0.155, -0.125, -0.095, -0.060, -0.020, 0.012, 0.040, 0.075],
        [0.046, 0.058, 0.064, 0.073, 0.092, 0.100, 0.096, 0.094],
    )
    cie = np.interp(y0, [0.02, 0.045, 0.070, 0.100], [0, 0.0035, 0.0125, 0.0225])
    cap = np.maximum(pie(-0.0010) + cie, y0 - alto)
    cap = une(
        cap,
        cadena(
            P,
            [
                (0.002, 0.034, -0.112),
                (0.004, 0.040, -0.070),
                (0.002, 0.054, -0.020),
                (0, 0.070, 0.012),
                (0, 0.060, 0.036),
            ],
            [0.0270, 0.0325, 0.0330, 0.0315, 0.0300],
            0.02,
        ),
        0.018,
    )
    boca = elipsoide(P, (0, 0.118, 0.016), (0.0275, 0.046, 0.036))
    cap = resta(cap, boca, 0.006)
    len_ = cadena(P, [(0.001, 0.083, -0.026), (0.001, 0.106, -0.016)], [0.0135, 0.0115], 0.004)
    len_ = np.maximum(len_, np.abs((y - 0.094) * 0.42 - (z + 0.021)) - 0.0032)
    return np.maximum(une(une(cap, sue, 0.003), len_, 0.004), -y)


def zapatos(at, M, largo, giro=8):
    """El par. La parte de arriba lleva su propia carta, vista desde arriba: envuelta con el resto, los cordones saldrían estirados."""
    from persona_armar import solido, angulo, envolver

    P, N, I = solido(zapatilla, (-0.065, -0.008, -0.170), (0.068, 0.125, 0.088), 0.0036, 2300)
    esc = largo / np.ptp(P[:, 2])
    f = unit(np.cross(P[I[:, 1]] - P[I[:, 0]], P[I[:, 2]] - P[I[:, 0]]))
    sube = (f[:, 1] > 0.42) & (P[I][..., 1].mean(1) > 0.034)
    v = np.zeros(len(P))
    n_ = np.bincount(I.ravel(), minlength=len(P))
    for _ in range(4):
        v = np.bincount(I.ravel(), np.repeat(sube, 3).astype(float), len(P)) / n_
        sube = v[I].mean(1) > 0.5  # sin islas sueltas en el borde
    a = angulo(P, vec(0.002, 0, -0.030), vec(0, 1, 0), vec(0, 0, 1))
    d = np.hypot(P[:, 0] - 0.002, (P[:, 2] + 0.035) * 0.6)
    lados = envolver(P, N, I[~sube], a, 0.125 - P[:, 1] + 0.55 * np.clip(0.045 - d, 0, 1), 0.0660)
    us = np.unique(I[sube])
    num = np.full(len(P), -1)
    num[us] = np.arange(len(us))
    arriba = (P[us], N[us], num[I[sube]], P[us][:, [0, 2]])
    g = np.radians(giro)
    sal = [None, None]
    gira = lambda q: np.stack(
        [q[:, 0] * np.cos(g) - q[:, 2] * np.sin(g), q[:, 1], q[:, 0] * np.sin(g) + q[:, 2] * np.cos(g)], -1
    )
    for carta, k, (p, n, i, uv) in (("bota", 1000, lados), ("empeine", 1350, arriba)):
        us = np.unique(i)
        uv = uv - uv[us].min(0) + 0.002
        at.carta(carta, float(uv[us, 0].max()) + 0.002, float(uv[us, 1].max()) + 0.002, k)
        b = suave(0.070, 0.105, p[:, 1])
        u = suave(-0.055, -0.090, p[:, 2]) * (1 - b)
        q, m = gira(p * esc) + vec(M.tobillo[0], 0, M.tobillo[2]), gira(n)
        for s, L in ((1, "D"), (-1, "I")):
            w = np.zeros((len(p), len(HUESOS)))
            w[:, NUM["pierna" + L]] = b * 0.6
            w[:, NUM["punta" + L]] = u
            w[:, NUM["pie" + L]] = 1 - b * 0.6 - u
            e = vec(s, 1, 1)
            at.mete(carta, q * e, m * e, i if s > 0 else i[:, ::-1], uv, p, W=w, copia=s < 0)
            sal = [y * e if x is None else np.concatenate([x, y * e]) for x, y in zip(sal, (q, m))]
    return sal


def apoya(Q, ropa, alto, k=8):
    """Acerca unos puntos a la tela y los deja a cierta altura. Devuelve puntos y normales."""
    L, H_ = ropa
    d, j = cKDTree(L).query(Q, k=k)
    w = (1 / (d + 0.003))[..., None]
    h = unit((H_[j] * w).sum(1))
    b = (L[j] * w).sum(1) / w.sum(1)
    return Q + h * (alto - ((Q - b) * h).sum(1))[:, None], h


def cuello_polo(at, cue, ropa, M, k=1.0):
    """Cuello camisero: pie que sube por el cuello y pala que cae, más larga adelante."""
    c = cue.mean(0)
    a = np.arctan2(cue[:, 0] - c[0], cue[:, 2] - c[2])
    o = np.argsort(a)
    a, L = a[o], cue[o]
    n = 41
    t = np.linspace(-np.pi + 0.16, np.pi - 0.16, n)
    B = np.stack([np.interp(t, np.r_[a - 2 * np.pi, a, a + 2 * np.pi], np.tile(L[:, k], 3)) for k in range(3)], -1)
    for _ in range(4):
        B[1:-1] = B[1:-1] * 0.5 + (B[:-2] + B[2:]) * 0.25
    f = suave(1.6, 3.0, np.abs(t))
    up = unit(vec(0, 1, -0.38))
    fu = B - c
    fu -= np.outer(fu @ up, up)
    fu = unit(fu)
    h = (0.024 - 0.009 * f) * k
    ce = (0.012 - 0.003 * f)[:, None] * k
    filas = [
        B - up * 0.008,
        B + up * (h * 0.55)[:, None] - fu * ce * 0.55,
        B + up * h[:, None] - fu * ce,
        B + up * (h + 0.0032)[:, None] - fu * (ce - 0.0030),
        B + up * (h + 0.0012)[:, None] - fu * (ce - 0.0072),
        B + up * (h * 0.4)[:, None] + fu * 0.0060,
    ]
    pala = B + fu * (0.018 + 0.010 * f)[:, None] - up * (0.006 + 0.014 * f)[:, None]
    p1, _ = apoya(pala, ropa, 0.0108)
    pala2 = B + fu * (0.027 + 0.017 * f)[:, None] - up * (0.014 + 0.026 * f)[:, None]
    p2, h2 = apoya(pala2, ropa, 0.0100)
    filas += [filas[-1] * 0.4 + p1 * 0.6 + fu * 0.003, p1, p2, p2 - h2 * 0.0035]
    G_ = np.array(filas)
    v = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(G_, axis=0), axis=2).mean(1))])
    s = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(B, axis=0), axis=1))])
    uv = np.stack(np.broadcast_arrays(0.003 + s[None], 0.003 + v[:, None]), -1)
    at.carta("cuello", float(s[-1]) + 0.008, float(v[-1]) + 0.008, 1100)
    P, N, I, uv = rejilla(G_, uv)
    m = G_.shape[1]
    med = 4 * m + m // 2
    if N[med] @ fu[m // 2] < 0:
        N, I = -N, I[:, ::-1]
    W = duro(len(P), "pecho")
    W[:, NUM["cuello"]] = np.repeat([0.25, 0.55, 0.6, 0.6, 0.55, 0.4, 0.2, 0.1, 0, 0], m)
    W[:, NUM["pecho"]] = 1 - W[:, NUM["cuello"]]
    at.mete("cuello", P, N, I, uv, W=W)
    return 0.003 + v[8]


def cinta(at, carta, C, ropa, ancho, alto, u0=0.0, hueso="pecho", ptos=40):
    """Tira plana que se apoya en la ropa siguiendo una línea."""
    from scipy.interpolate import CubicSpline

    t = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(C, axis=0), axis=1))])
    s = np.linspace(0, t[-1], ptos)
    Q = CubicSpline(t, C)(s)
    for v in range(4):
        Q, h = apoya(Q, ropa, alto)
        if v < 3:
            Q[1:-1] = Q[1:-1] * 0.4 + (Q[:-2] + Q[2:]) * 0.3
    T_ = unit(np.gradient(Q, axis=0))
    h = unit(h - T_ * (h * T_).sum(1, keepdims=True))
    B = np.cross(T_, h)
    G_ = np.stack(
        [
            Q + B * (x * ancho / 2) + h * z
            for x, z in ((-1, -0.0005), (-0.92, 0.0009), (0, 0.0013), (0.92, 0.0009), (1, -0.0005))
        ],
        1,
    )
    uv = np.stack(np.broadcast_arrays(u0 + s[:, None], 0.001 + np.array([0, 0.05, 0.5, 0.95, 1])[None] * ancho), -1)
    P, N, I, uv = rejilla(G_, uv)
    if (N * np.repeat(h, 5, 0)).sum() < 0:
        N, I = -N, I[:, ::-1]
    at.mete(carta, P, N, I, uv, W=duro(len(P), hueso), copia=u0 > 0)
    return Q, h


def fotocheck(at, cue, ropa, M, bajo=False):
    """La credencial del equipo, colgada del cuello con una cinta amarilla."""
    c = cue.mean(0)
    y0, z0 = c[1], c[2]
    at.carta("cinta", 0.42, 0.014, 1100)
    at.carta("credencial", 0.118, 0.092, 1500)
    pecho = M.hombro[1] - 0.165
    L = []
    for s in (-1, 1):
        C = np.array(
            [
                (s * 0.058, y0 + 0.030, z0 + 0.052),
                (s * 0.070, y0 + 0.022, z0 + 0.010),
                (s * 0.070, y0 - 0.002, z0 - 0.045),
                (s * 0.058, y0 - 0.050, z0 - 0.085),
                (s * 0.036, y0 - 0.110, z0 - 0.11),
                (s * 0.010, pecho + 0.012, z0 - 0.12),
                (s * 0.001, pecho, z0 - 0.12),
            ]
        )[2 if bajo else 0 :]
        if bajo:  # nace bien metida bajo la solapa, para que no asome por encima
            C[0] += (-s * 0.002, -0.014, -0.012)
        L.append(cinta(at, "cinta", C, ropa, 0.0125, 0.0050 + 0.0014 * (s > 0), 0 if s < 0 else 1e-6))
    q, h = L[0][0][-1], L[0][1][-1]
    h = unit(h + vec(0, 0.10, -0.6))
    x = unit(np.cross(vec(0, 1, 0), h))
    y = np.cross(h, x)
    w, a, g = 0.0290, 0.0430, 0.0016
    ce = q + h * 0.010 - y * (a + 0.012)
    quad = [(-w, -a), (w, -a), (w, a), (-w, a)]
    for cara, u0 in ((1, 0.0), (-1, 0.059)):
        P = np.array([ce + x * i * cara + y * j + h * g * cara for i, j in quad])
        at.mete(
            "credencial",
            P,
            np.repeat((h * cara)[None], 4, 0),
            np.array([[0, 1, 2], [0, 2, 3]]) if cara > 0 else np.array([[0, 1, 2], [0, 2, 3]]),
            np.array([(u0 + 0.0295 + i, 0.046 - j) for i, j in quad]),
            W=duro(4, "pecho"),
        )
    bor = [ce + x * i + y * j for i, j in quad]
    R = np.array([[p + h * g * k for p in bor + bor[:1]] for k in (1, -1)])
    P, N, I, uv = rejilla(R, np.full((2, 5, 2), 0.0008))
    N = N if (N * (P - ce)).sum() > 0 else -N
    I = I if (np.cross(P[I[:, 1]] - P[I[:, 0]], P[I[:, 2]] - P[I[:, 0]]) * N[I[:, 0]]).sum() > 0 else I[:, ::-1]
    at.mete("credencial", P, N, I, uv, W=duro(len(P), "pecho"))
    g_ = np.array([q + h * 0.0035 + x * i * 0.0045 + y * j for j in (0.004, -0.016) for i in (-1, 1)]).reshape(2, 2, 3)
    P, N, I, uv = rejilla(g_, np.full((2, 2, 2), 0.0565))
    at.mete("credencial", P, np.repeat(h[None], 4, 0), I, uv, W=duro(4, "pecho"), doble=True)


def capucha(at, cue, ropa, M):
    """La capucha echada hacia atrás, y sus cordones."""
    from sdf import une, cadena, elipsoide, resta
    from persona_armar import solido, angulo, envolver

    c = cue.mean(0)
    y, z = c[1], c[2]
    e = lambda P: np.concatenate([np.abs(P[..., :1]), P[..., 1:]], -1)

    def f(P):
        Q = e(P)
        d = cadena(
            Q,
            [
                (0, y + 0.030, z + 0.078),
                (0.052, y + 0.030, z + 0.064),
                (0.086, y + 0.018, z + 0.012),
                (0.074, y - 0.016, z - 0.050),
                (0.030, y - 0.052, z - 0.086),
            ],
            [0.021, 0.021, 0.019, 0.015, 0.009],
            0.012,
        )
        d = une(d, elipsoide(Q, (0, y - 0.030, z + 0.098), (0.098, 0.072, 0.036)), 0.035)
        return resta(d, elipsoide(Q, (0, y + 0.050, z + 0.010), (0.066, 0.060, 0.064)), 0.012)

    P, N, I = solido(f, (-0.15, y - 0.14, z - 0.13), (0.15, y + 0.09, z + 0.18), 0.0056, 2600)
    a = angulo(P, vec(0, 0, z), vec(0, 1, 0), vec(0, 0, 1))
    v_ = P[:, 1].max() - P[:, 1] + np.clip(0.10 - np.hypot(P[:, 0], P[:, 2] - z), 0, 0.1) * 0.5 + 0.002
    den = np.linalg.norm((P[I].mean(1) - (0, y + 0.050, z + 0.010)) / (0.066, 0.060, 0.064), axis=1) < 1.09
    for ct, zo in (("capucha", ~den), ("forro", den)):
        p, n, i, uv = envolver(P, N, I[zo], a, v_, 0.105 if ct == "capucha" else 0.070)
        us = np.unique(i)
        uv = np.maximum(uv, 0)
        lo = uv[us, 1].min()
        at.carta(
            ct,
            0.664 if ct == "capucha" else 0.444,
            float(uv[us, 1].max() - lo) + 0.006,
            640 if ct == "capucha" else 420,
        )
        w = duro(len(p), "pecho")
        k = 0.35 * suave(y - 0.02, y + 0.03, p[:, 1])
        w[:, NUM["cuello"]] = k
        w[:, NUM["pecho"]] = 1 - k
        at.mete(ct, p, n, i, uv - (0, lo) + (0, 0.001), W=w)
    at.carta("cordon", 0.20, 0.012, 900)
    for s in (-1, 1):
        C = np.array(
            [
                (s * 0.030, y - 0.056, z - 0.100),
                (s * 0.034, y - 0.090, z - 0.115),
                (s * 0.036, y - 0.140, z - 0.120),
                (s * 0.037, y - 0.185, z - 0.120),
            ]
        )
        la = np.linalg.norm(np.diff(C, axis=0), axis=1).sum()
        cinta(at, "cordon", C, ropa, 0.0062, 0.0045, 0 if s < 0 else 1e-6, ptos=16)
    return c, la


def cuello_redondo(at, cue):
    """Cuello tejido: un rollo suave en el borde."""
    c = cue.mean(0)
    a = np.arctan2(cue[:, 0] - c[0], cue[:, 2] - c[2])
    o = np.argsort(a)
    a, L = a[o], cue[o]
    n = 44
    t = np.linspace(-np.pi, np.pi, n + 1)
    B = np.stack([np.interp(t, np.r_[a - 2 * np.pi, a, a + 2 * np.pi], np.tile(L[:, k], 3)) for k in range(3)], -1)
    B = B[:-1]
    for _ in range(5):
        B = B * 0.5 + (np.roll(B, 1, 0) + np.roll(B, -1, 0)) * 0.25
    B = np.concatenate([B, B[:1]])
    up = unit(vec(0, 1, -0.38))
    fu = B - c
    fu -= np.outer(fu @ up, up)
    fu = unit(fu)
    filas = [
        B - up * 0.010 + fu * 0.004,
        B - up * 0.001 + fu * 0.0065,
        B + up * 0.010 + fu * 0.0045,
        B + up * 0.018 - fu * 0.0005,
        B + up * 0.019 - fu * 0.0045,
        B + up * 0.010 - fu * 0.0070,
        B - up * 0.006 - fu * 0.0070,
    ]
    G_ = np.array(filas)
    s = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(B, axis=0), axis=1))])
    v = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(G_, axis=0), axis=2).mean(1))])
    at.carta("cuello", float(s[-1]) + 0.008, float(v[-1]) + 0.008, 1000)
    P, N, I, uv = rejilla(G_, np.stack(np.broadcast_arrays(0.003 + s[None], 0.003 + v[:, None]), -1), True)
    if N[n + 1 + n // 2] @ fu[n // 2] < 0:
        N, I = -N, I[:, ::-1]
    W = duro(len(P), "pecho")
    W[:, NUM["cuello"]] = np.repeat([0.1, 0.2, 0.3, 0.35, 0.35, 0.3, 0.2], n + 1)
    W[:, NUM["pecho"]] = 1 - W[:, NUM["cuello"]]
    at.mete("cuello", P, N, I, uv, W=W)


def dentadura(at, V):
    """Dientes y lengua de la malla base: solo asoman al hablar."""
    V0, G, *_ = H.base()
    for carta, gs, eje_ in (
        ("dientes", ("helper-upper-teeth", "helper-lower-teeth"), 1),
        ("lengua", ("helper-tongue",), 2),
    ):
        F = np.concatenate([G[g] for g in gs])
        u, inv = np.unique(F, return_inverse=True)
        I = H.triangulos(inv.reshape(-1, 4))
        P = V[u]
        N = normales(P, I)
        uv = np.stack([P[:, 0], P[:, eje_]], -1)
        lo = uv.min(0)
        at.carta(carta, *(np.ptp(uv, axis=0) + 0.001), 1100 if carta == "dientes" else 500)
        at.mete(carta, P, N, I, uv - lo, V0[u], hueso="cabeza", orig=u)


# ───────── la persona entera
GESTOS = {
    "parpadeo": (("faceunits/eyeBlinkLeft", 1.0), ("faceunits/eyeBlinkRight", 1.0)),
    "habla": (("faceunits/jawOpen", 0.55), ("faceunits/mouthFunnel", 0.22)),
    "sonrisa": sonrie(0.55, 0.55),
}
CREDENCIAL = {
    "asesora": ("Maribel", "Asesora"),
    "cajero": ("Wilmer", "Caja"),
    "viverista": ("Nelly", "Viverista"),
    "cobrador": ("Saúl", "Caja"),
}


def armar(n, carpeta, tex, lado=2048):
    """Junta piel, pelo, ojos y ropa; pinta, hornea la oclusión y ata todo al esqueleto. Deja <carpeta>/gente_<n>.glb y <tex>/gente_<n>_{albedo,nra}.png"""
    import time
    from ropa import de_pie, Medidas, CORTES, VISTE
    from telas import Taller, ROPA
    from ao import hornea
    from malla import escribir_glb

    t0 = time.time()
    aviso = lambda *a: print(n, *a, f"{time.time() - t0:.0f} s", flush=True)
    cfg = PERSONAS[n]
    V = de_pie(H.esculpir(**cfg["cuerpo"]) + H.gesto(*cfg.get("gesto", ())))
    H._mem["posado"] = V
    M = Medidas(V)
    W = pesos_cuerpo(len(V))
    at = Atlas(lado)
    r3 = Ruido3(4)
    pz, pa = VISTE[n]
    corte = CORTES[pz] | cfg.get("corte", {})
    bajo = corte["bajo"] + M.cadera[1] - 0.015
    os.makedirs(tex, exist_ok=True)
    P, N, B, I, nac = piel_visible(at, V, cfg, M, corte, W)
    ojo(at, V, cfg)
    pestanas(at, V)
    dentadura(at, V)
    peinado(at, V, cfg, P, N, B, I, nac)
    lentes(at, V, cfg) if cfg.get("lentes") else None
    aviso("piel y pelo")
    pie = V[np.unique(H.base()[1]["body"])]
    pie = pie[(pie[:, 1] < 0.10) & (pie[:, 0] > 0)]
    zap = zapatos(at, M, np.ptp(pie[:, 2]) + 0.020)
    Pp, Np, *_ = prenda_abajo(at, cfg, M, V, W, carpeta, n, pa, bajo, zap)
    *_, ropa, cue, alto = prenda_arriba(at, cfg, M, V, W, carpeta, n, pz, corte, (Pp, Np))
    t = Taller(at, M, r3, cfg, corte, bajo)
    t.alto = alto
    t.tope_zapato = 0.1
    if pz == "polo":
        t.borde_cuello = cuello_polo(at, cue, ropa, M, cfg.get("solapa", 1.0))
        fotocheck(at, cue, ropa, M, "solapa" in cfg)
    elif pz == "polera":
        t.capucha, t.largo_cordon = capucha(at, cue, ropa, M)
    else:
        cuello_redondo(at, cue)
    aviso("ropa")
    at.reparte()
    at.rasteriza()
    pinta_piel(at, cfg, r3, nac)
    pinta_ojos(at, cfg, r3)
    pinta_pestanas(at, cfg)
    pinta_mechones(at, cfg, r3)
    R = ROPA[n]
    getattr(t, R["arriba"])()
    t.pantalon(**R["pantalon"])
    t.zapatillas(**R["zapatillas"])
    b0 = H.base()[0]
    d = b0[np.unique(H.base()[1]["helper-upper-teeth"])]
    t.encia = (d[:, 1].max() - 6.60 - 0.035, d[:, 1].max() - 6.60 - 0.010)
    t.brazos(V, 0.6 if cfg["cuerpo"]["hombre"] else 0, mascara)
    t.boca()
    if pz == "polo":
        t.credencial(f"{carpeta}/{n}_v0.png", *CREDENCIAL[n])
    at.guarda(f"{tex}/gente_{n}", lado // 2)
    aviso("pintura")
    junta(at, V, M, n, carpeta, aviso, hornea, escribir_glb, cfg, nac)


def hebras(at, cfg, nac):
    """Por vértice: hacia dónde corre el pelo (en el cuero cabelludo y en cada mechón) y si la pieza es una tira suelta. También cuánto cuero cabelludo hay."""
    e = unit(np.array(cfg["estilo"]["hacia"], float) - K.CEN)
    S, C = [], []
    for q in at.L:
        n = len(q["P"])
        v = np.zeros((n, 4))
        k = np.zeros(n)
        if q["carta"].startswith("piel"):
            B = q["B"]
            d = unit(B - K.CEN)
            v[:, :3] = unit(e - d * (d @ e)[:, None]) * (-1, 1, -1)
            k = suave(-0.02, 0.03, nac(B)) * (mascara("ears", q["U0"]) < 0.35)
            v[:, :3] *= (k > 0)[:, None]
        elif q["carta"] == "mechon":
            P, I, uv = q["P"], q["I"], q["uv"]
            a, b = P[I[:, 1]] - P[I[:, 0]], P[I[:, 2]] - P[I[:, 0]]
            x, y = uv[I[:, 1]] - uv[I[:, 0]], uv[I[:, 2]] - uv[I[:, 0]]
            det = x[:, 0] * y[:, 1] - x[:, 1] * y[:, 0]
            t = (b * x[:, :1] - a * y[:, :1]) * np.sign(det)[:, None]
            g = np.zeros((n, 3))
            for j in range(3):
                np.add.at(g, I[:, j], t)
            v[:, :3] = unit(g)
        v[:, 3] = bool(q.get("doble")) and q["carta"] == "mechon"
        S.append(v)
        C.append(k)
    return np.concatenate(S), np.concatenate(C)


def junta(at, V, M, n, carpeta, aviso, hornea, escribir_glb, cfg, nac):
    L = at.L
    P, N, UV = (np.concatenate([q[k] for q in L]) for k in ("P", "N", "UV"))
    of = np.cumsum([0] + [len(q["P"]) for q in L])
    I = np.concatenate([q["I"] + a for q, a in zip(L, of)])
    W = np.concatenate([q["W"] if q.get("W") is not None else duro(len(q["P"]), q.get("hueso", "cabeza")) for q in L])
    D = {g: H.gesto(*f) for g, f in GESTOS.items()}
    Gs = {
        g: np.concatenate([d[q["orig"]] if q.get("orig") is not None else np.zeros((len(q["P"]), 3)) for q in L])
        for g, d in D.items()
    }
    clase = lambda c: (
        (1, 0, 0)
        if c.startswith(("piel", "brazo"))
        else (0, 0, 1)
        if c in ("mechon", "pestana")
        else (0, 1, 0)
        if c in ("torso", "manga", "mangaI", "cuello", "capucha", "forro", "pierna", "piernaI")
        else (0, 0, 0)
    )
    C = np.ones((len(P), 4))
    C[:, :3] = np.concatenate([np.broadcast_to(np.array(clase(q["carta"]), float), (len(q["P"]), 3)) for q in L])
    VI, cuero = hebras(at, cfg, nac)
    C[:, 0] *= 1 - cuero
    C[:, 2] = np.maximum(C[:, 2], cuero)
    w = np.linalg.norm(np.cross(P[I[:, 1]] - P[I[:, 0]], P[I[:, 2]] - P[I[:, 0]]), axis=1) > 1e-12
    I = I[w]
    aviso(
        len(P),
        "vértices",
        len(I),
        "triángulos",
        {
            k: sum(len(q["I"]) for q in L if q["carta"].startswith(k))
            for k in (
                "piel",
                "brazo",
                "mechon",
                "ojo",
                "torso",
                "manga",
                "pierna",
                "bota",
                "cuello",
                "capucha",
                "lentes",
                "cinta",
                "dientes",
                "lengua",
            )
        },
    )
    # los brazos se mueven: su sombra de contacto apenas se pinta en el cuerpo, y la del cuerpo apenas en ellos
    b = W[:, [NUM[h + s] for h in BRAZO for s in "DI"]].sum(1)
    suyo = b[I].mean(1) > 0.5
    oc = lambda J: hornea({n: (P, unit(N), UV, C, J)}, 0.30, 96, suelo=0)[n][3][:, 3]
    junto_, solo, sin_ = oc(I), oc(I[suyo]), oc(I[~suyo])
    C4 = C.copy()
    es = np.zeros(len(P), bool)
    es[I[suyo]] = True
    C4[:, 3] = 0.2 * junto_ + 0.8 * np.where(es, solo, sin_)
    pes = np.concatenate([np.full(len(q["P"]), q["carta"] == "pestana") for q in L])
    C4[pes, 3] = 1
    mech = np.concatenate([np.full(len(q["P"]), q["carta"] == "mechon") for q in L])
    C4[mech, 3] = 0.45 + 0.55 * C4[mech, 3]
    o = np.argsort(-W, 1)[:, :4]
    v = np.take_along_axis(W, o, 1)
    v[v < 0.02] = 0
    v /= v.sum(1, keepdims=True)
    b = np.round(v * 255).astype(int)
    b[:, 0] += 255 - b.sum(1)
    o[b == 0] = 0
    J = articulaciones(M)
    J["cola"] = P[mech].mean(0) * (0, 0, 1) + vec(0, P[mech][:, 1].max() - 0.03, 0) if mech.any() else J["cabeza"]
    extra = {
        "huesos": [[a, NUM[p] if p else -1, [round(float(x), 5) for x in J[a]]] for a, p in HUESOS],
        "gestos": list(Gs),
        "alto": round(float(P[:, 1].max()), 4),
    }
    np.savez_compressed(
        f"{carpeta}/{n}_armada.npz", P=P, N=N, UV=UV, C=C4, I=I, W=W, **{f"g_{k}": g for k, g in Gs.items()}
    )
    escribir_glb(
        f"{carpeta}/gente_{n}.glb",
        {n: (P, N, UV, C4, I, None, VI, o.astype("u1"), b.astype("u1"), list(Gs.values()))},
        {n: extra},
    )
    aviso("listo")


if __name__ == "__main__":
    if sys.argv[1] == "cabeza":
        probar_cabeza(sys.argv[2], sys.argv[3], int(sys.argv[4]) if len(sys.argv) > 4 else 900)
    if sys.argv[1] == "armar":
        armar(sys.argv[2], sys.argv[3], sys.argv[4])
