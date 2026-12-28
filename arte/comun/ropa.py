"""La ropa de la gente: se toma la medida del cuerpo, se corta la prenda como un volumen más holgado y se deja caer como tela.
HUMANOS=… python ropa.py persona prenda carpeta   -> carpeta/<persona>_<prenda>.npz (≈1 min)"""

import os, sys

AQ = os.path.dirname(os.path.abspath(__file__))
sys.path[:0] = [AQ]
import numpy as np
from scipy.spatial import cKDTree
import humano as H
from persona import cortar, cortar_zona, compacta, bordes, vecinos, simular, tronco
from sdf import *
from ruido import suave

vec = lambda *a: np.array(a, float)
unit = lambda v: v / (np.linalg.norm(v, axis=-1, keepdims=True) + 1e-12)
SUELA = 0.022
LADOS = (("L", -1), ("R", 1))  # nombre en la malla base y signo de x


def de_pie(V, abre=26, codo=20):
    """Baja los brazos, junta las piernas y afloja los dedos. Los brazos quedan algo abiertos para que la tela no se enrede con ellos; en la tienda se bajan del todo. Devuelve los vértices ya posados, subidos lo que mide la suela."""
    E = H.esqueleto(V)
    G = {}
    for l, s in LADOS:
        j = lambda n: E[f"{n}.{l}"][1]
        hom, cod, mun = j("upperarm01"), j("lowerarm01"), j("wrist")
        G[f"clavicle.{l}"] = eje(vec(0, 0, 1), s * -3)
        R = G[f"clavicle.{l}"]
        a = np.radians(abre)
        u1 = vec(s * np.sin(a), -np.cos(a), 0.05)
        g = arco(R @ (cod - hom), u1)
        G[f"shoulder01.{l}"] = eje(vec(0, 0, 1), s * -5)
        g = arco(G[f"shoulder01.{l}"] @ R @ (cod - hom), u1)
        G[f"upperarm01.{l}"] = g
        R = g @ G[f"shoulder01.{l}"] @ R
        b = np.radians(codo)
        f1 = unit(vec(-s * 0.05, -np.cos(b), -np.sin(b)))
        g = arco(R @ (mun - cod), f1)
        R = g @ R
        k = unit(R @ (j("finger2-1") - j("finger5-1")))
        k -= f1 * (k @ f1)
        q = vec(-s * 0.35, 0, -1)
        q -= f1 * (q @ f1)
        k, q = unit(k), unit(q)
        t = np.degrees(np.arctan2(np.cross(k, q) @ f1, k @ q))
        G[f"lowerarm01.{l}"] = eje(f1, t * 0.25) @ g
        G[f"lowerarm02.{l}"] = eje(f1, t * 0.40)
        G[f"wrist.{l}"] = eje(f1, t * 0.35)
        R = eje(f1, t) @ R
        dedo = unit(R @ (j("finger3-2") - j("finger3-1")))
        tra = unit(R @ (j("finger2-1") - j("finger5-1")))
        pul = R @ (E[f"finger1-3.{l}"][2] - j("finger2-1"))
        palma = np.cross(tra, dedo)
        palma = unit(palma) * np.sign(palma @ pul)
        sg = np.sign(np.cross(tra, dedo) @ palma)
        # la mano suelta: los dedos se juntan y se recogen, cada uno un poco más que el anterior
        for n, an in ((2, (15, 28, 16)), (3, (19, 33, 19)), (4, (23, 36, 21)), (5, (27, 38, 22))):
            d = unit(R @ (j(f"finger{n}-2") - j(f"finger{n}-1")))
            d = unit(d - palma * (d @ palma))
            m_ = unit(dedo - palma * (dedo @ palma))
            junto = eje(palma, 0.8 * np.degrees(np.arctan2(np.cross(d, m_) @ palma, d @ m_)))
            for q_, x in enumerate(an):
                G[f"finger{n}-{q_ + 1}.{l}"] = eje(tra, sg * x) @ (junto if q_ == 0 else np.eye(3))
        ab = unit(R @ (j("finger1-3") - j("finger1-1")))
        ej = unit(np.cross(ab, palma))
        cierra = np.sign(np.cross(ab, dedo) @ palma)
        G[f"finger1-1.{l}"] = eje(ej, 10) @ eje(palma, cierra * 16)
        G[f"finger1-2.{l}"] = eje(ej, 10) @ eje(palma, cierra * 6)
        G[f"finger1-3.{l}"] = eje(ej, 12)
        cad, tob = j("upperleg01"), j("foot")
        G[f"upperleg01.{l}"] = arco(tob - cad, vec(s * 0.098, tob[1], tob[2]) - cad)
    V = H.posar(V, G)
    V[:, 1] += SUELA - V[np.unique(H.base()[1]["body"]), 1].min()
    return V


eje, arco = H.eje, H.arco


class Campo:
    """Distancia al cuerpo guardada en una rejilla: negativa dentro."""

    def __init__(self, V, paso=0.008):
        F = H.base()[1]["body"]
        T = H.triangulos(F)
        f = np.cross(V[T[:, 1]] - V[T[:, 0]], V[T[:, 2]] - V[T[:, 0]])
        N = np.zeros_like(V)
        for k in range(3):
            np.add.at(N, T[:, k], f)
        N = unit(N)
        S, M = V[T].mean(1), unit(f)
        u = np.unique(F)
        S, M = np.concatenate([S, V[u]]), np.concatenate([M, N[u]])
        lo, hi = S.min(0) - 0.06, S.max(0) + 0.06
        self.lo, self.h = lo, paso
        n = np.ceil((hi - lo) / paso).astype(int) + 1
        X = np.stack(np.meshgrid(*[lo[k] + np.arange(n[k]) * paso for k in range(3)], indexing="ij"), -1)
        d, i = cKDTree(S).query(X.reshape(-1, 3), k=3, workers=6)
        X = X.reshape(-1, 3)
        sg = ((X[:, None] - S[i]) * M[i]).sum(-1)
        w = 1 / (d + 1e-4)
        s = np.sign((sg * w).sum(1))
        pl = np.abs((sg * w).sum(1) / w.sum(1))
        self.g = (s * np.where(d[:, 0] < 0.012, np.minimum(d[:, 0], pl), d[:, 0])).reshape(n)

    def __call__(self, P):
        from scipy.ndimage import map_coordinates

        q = np.moveaxis((np.asarray(P) - self.lo) / self.h, -1, 0)
        fuera = (
            np.sqrt(sum(np.maximum(np.maximum(-q[k], q[k] - self.g.shape[k] + 1), 0) ** 2 for k in range(3))) * self.h
        )
        return map_coordinates(self.g, q, order=1, mode="nearest") + fuera


class Medidas:
    """Lo que un sastre apuntaría: contornos del tronco por alturas, grosores de brazos y piernas, y dónde están las articulaciones."""

    def __init__(self, V):
        E = self.E = H.esqueleto(V)
        W = H.pesos()
        cu = np.unique(H.base()[1]["body"])
        br, pi = np.zeros(len(V)), np.zeros(len(V))
        for h, (i, w) in W.items():
            if h.startswith(("upperarm", "lowerarm", "wrist", "finger", "metacarpal", "shoulder01")):
                br[i] += w
            if h.startswith(("upperleg", "lowerleg", "foot", "toe")):
                pi[i] += w
        self.hombro, self.codo, self.mano = (E[f"{n}.R"][1] for n in ("upperarm01", "lowerarm01", "wrist"))
        self.cadera, self.rodilla, self.tobillo = (E[f"{n}.R"][1] for n in ("upperleg01", "lowerleg01", "foot"))
        self.cuello = E["neck01"][1]
        y = V[cu][np.abs(V[cu, 0]) < 0.004, 1]
        self.tiro = y[y > self.rodilla[1] + 0.1].min() - 0.035  # la costura, algo por debajo de la entrepierna
        self.pelvis = H.articulacion(V, "pelvis")
        T = cu[(br[cu] < 0.30)]
        T = T[(V[T, 1] > self.cadera[1] - 0.06) & (V[T, 1] < self.cuello[1] + 0.05)]
        self.t = []
        for y in np.arange(self.cadera[1] - 0.05, self.cuello[1] - 0.02, 0.035):
            q = V[T][np.abs(V[T, 1] - y) < 0.020]
            if len(q) > 12:
                self.t.append((y, np.abs(q[:, 0]).max(), np.ptp(q[:, 2]) / 2, (q[:, 2].max() + q[:, 2].min()) / 2))
        self.t = np.array(self.t)
        D = cu[(br[cu] > 0.8) & (V[cu, 0] > 0)]
        self.V = V

        def grosor(I, a, b, n=8):
            d = b - a
            s = (V[I] - a) @ d / (d @ d)
            r = np.linalg.norm(V[I] - a - np.clip(s, 0, 1)[:, None] * d, axis=1)
            c = np.linspace(0.05, 0.95, n)
            g = np.array([np.percentile(r[k], 85) if (k := np.abs(s - x) < 0.09).sum() > 5 else np.nan for x in c])
            v = np.isfinite(g)
            return np.interp(c, c[v], g[v])

        self.brazo, self.ante = grosor(D, self.hombro, self.codo), grosor(D, self.codo, self.mano)
        L = cu[(pi[cu] > 0.8) & (V[cu, 0] > 0)]
        self.pierna = []
        for y in np.linspace(self.cadera[1] - 0.09, self.tobillo[1] + 0.035, 9):
            # en piernas largas los anillos de la malla quedan más separados
            q = next(q for h in (0.018, 0.026, 0.038, 0.06) if len(q := V[L][np.abs(V[L, 1] - y) < h]) >= 8)
            a, b = np.percentile(q[:, [0, 2]], 2, axis=0), np.percentile(q[:, [0, 2]], 98, axis=0)
            self.pierna.append((y, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, max(b - a) / 2))
        self.pierna = np.array(self.pierna)

    def tabla(self, holgura, cae=0.0, desde=None):
        """Contorno con holgura(y); cae: cuánto se niega la tela a meterse en la cintura."""
        t = self.t.copy()
        h = np.array([holgura(y) for y in t[:, 0]])
        t[:, 1] += h
        t[:, 2] += h
        m = np.maximum.accumulate(t[::-1, 1:3], 0)[::-1]
        k = t[:, 0] < self.codo[1] + 0.02
        t[k, 1:3] += (m[k] - t[k, 1:3]) * cae
        for _ in range(2):
            t[1:-1, 1:] = t[1:-1, 1:] * 0.5 + (t[:-2, 1:] + t[2:, 1:]) * 0.25
        return t


ESP = vec(-1, 1, 1)
espejo = lambda P: np.concatenate([np.abs(np.asarray(P, float)[..., :1]), np.asarray(P, float)[..., 1:]], -1)


# media separación entre dos telas vecinas: algo más que un paso de la malla, para que nunca se suelden
RENDIJA = 0.0125


def arriba(M, corte):
    """Volumen de una prenda de arriba. corte: holgura en el tronco, caída, manga (0 a 2: 1 llega al codo y 2 a la muñeca) y su holgura."""
    t = M.tabla(lambda y: corte["ancho"], corte["cae"])
    y0 = corte["bajo"]
    b = t[0].copy()
    b[0] = y0 - 0.03
    cu = M.cuello
    tope = [
        (cu[1] - 0.012, 0.085, 0.072, cu[2] + 0.004),
        (cu[1] + 0.020, 0.070, 0.066, cu[2] - 0.002),
        (cu[1] + 0.060, 0.066, 0.064, cu[2] - 0.010),
    ]
    t = np.concatenate([[b], t[t[:, 0] < cu[1] - 0.045], tope])
    ho = corte["ancho_manga"]
    e = corte["manga"]
    hom = M.hombro
    A = [hom + (M.codo - hom) * f for f in (0, 0.5, 1)]
    ra = [np.interp(f, np.linspace(0.05, 0.95, 8), M.brazo) + ho for f in (0.1, 0.5, 1)]
    ra[2] = min(ra[2], 0.88 * np.interp(0.5, np.linspace(0.05, 0.95, 8), M.brazo) + ho)
    if e > 1:
        B = [M.codo + (M.mano - M.codo) * f for f in (0.5, 1.02)]
        A += B
        ra += [np.interp(f, np.linspace(0.05, 0.95, 8), M.ante) + ho * k for f, k in ((0.5, 0.9), (0.98, 0.6))]
    ra[0] = min(ra[0], 0.058 + ho)
    axila = hom[1] - (0.095 if e <= 1 else 0.120)

    def f(P):
        Q = espejo(P)
        d = tronco(P, t)
        d = une(
            d,
            capsula(
                Q,
                vec(0.045, cu[1] - 0.030, cu[2] + 0.010),
                hom + vec(-0.012, 0.004, 0),
                0.050 + ho * 0.4,
                0.046 + ho * 0.7,
            ),
            0.05,
        )
        a = cadena(Q, A, ra, 0.03)
        # bajo la axila, la manga y el tronco son dos telas: sin esta rendija, con el brazo pegado al cuerpo nacerían soldadas
        hueco = np.minimum(RENDIJA - np.abs(a - d) / 2, axila - P[..., 1])
        return np.maximum(une(d, a, 0.026 if e <= 1 else 0.040), hueco)

    f.tronco = lambda P: tronco(P, t)
    # lo que es manga aunque roce el costado: también hay que cortarlo, o queda una lengüeta en el puño
    f.manga = lambda P: (cadena(espejo(P), A, ra, 0.03) < tronco(P, t)) & (P[..., 1] < axila)
    return f


def abajo(M, corte):
    t = M.tabla(lambda y: corte["ancho"], 0.0)
    t = t[t[:, 0] < corte["alto"] + 0.06]
    y, x, z, g = M.pierna.T
    ho = corte["ancho_pierna"]
    r = np.maximum(
        g + ho * np.interp(y, [M.rodilla[1] - 0.10, M.rodilla[1] + 0.1, M.cadera[1]], [1.1, 1, 0.5]),
        np.interp(y, [M.tobillo[1], M.rodilla[1]], [corte["boca"], 0]),
    )
    A = [vec(a, b, c) for a, b, c in zip(x, y, z)] + [vec(x[-1], 0.03, z[-1] - 0.006)]
    ra = list(r) + [corte["boca"]]

    def f(P):
        Q = espejo(P)
        d = tronco(P, t)
        # y cada pierna del pantalón es suya, por anchas que sean las dos
        return np.maximum(une(d, cadena(Q, A, ra, 0.02), 0.045), np.minimum(RENDIJA - Q[..., 0], M.tiro - P[..., 1]))

    return f


def tapar(P, I, menos=9):
    """Se queda con la pieza grande y cierra los agujeros pequeños que deja el corte."""
    from scipy.sparse import coo_matrix
    from scipy.sparse.csgraph import connected_components

    c = connected_components(
        coo_matrix(
            (np.ones(len(I) * 2), (np.concatenate([I[:, 0], I[:, 1]]), np.concatenate([I[:, 1], I[:, 2]]))),
            (len(P), len(P)),
        ),
        directed=False,
    )[1]
    P, I = compacta(P, I[c[I[:, 0]] == np.bincount(c[I[:, 0]]).argmax()])
    for l in bordes(I):
        if 2 < len(l) < menos:
            I = np.concatenate([I, [(l[0], l[j + 1], l[j]) for j in range(1, len(l) - 1)]])
    return P, I


def cortar_campo(P, I, s):
    """Quita lo que tenga s > 0 y deja el borde justo donde s cruza el cero."""
    P = P.copy()
    s = s.copy()
    E = np.sort(np.concatenate([I[:, [0, 1]], I[:, [1, 2]], I[:, [2, 0]]]), 1)
    E = np.unique(E, axis=0)
    for a, b in E[(s[E[:, 0]] > 0) != (s[E[:, 1]] > 0)]:  # un vértice casi en el borde se lleva hasta él
        t = s[a] / (s[a] - s[b]) if s[a] != s[b] else 0
        if s[a] and s[b]:
            if t < 0.28:
                P[a] += (P[b] - P[a]) * t
                s[a] = 0
            elif t > 0.72:
                P[b] += (P[a] - P[b]) * (1 - t)
                s[b] = 0
    fuera = s > 0
    k = fuera[I].sum(1)
    nuevos, mapa, ext = [], {}, []

    def cruce(a, b):
        q = (min(a, b), max(a, b))
        if q not in mapa:
            t = s[a] / (s[a] - s[b])
            mapa[q] = len(P) + len(nuevos)
            nuevos.append(P[a] + (P[b] - P[a]) * t)
        return mapa[q]

    for t in I[(k == 1) | (k == 2)]:
        q = []
        for a, b in ((t[0], t[1]), (t[1], t[2]), (t[2], t[0])):
            if s[a] <= 0:
                q.append(a)
            if (s[a] < 0 < s[b]) or (s[b] < 0 < s[a]):
                q.append(cruce(a, b))
        ext += [(q[0], q[j], q[j + 1]) for j in range(1, len(q) - 1)]
    return compacta(
        np.concatenate([P, np.array(nuevos).reshape(-1, 3)]),
        np.concatenate([I[k == 0], np.array(ext, int).reshape(-1, 3)]),
    )


CORTES = {
    "polo": dict(ancho=0.017, cae=0.75, manga=0.62, ancho_manga=0.017, bajo=-0.035, cuello=0.071),
    # "corte" en la ficha de cada persona cambia estas medidas; vuelo: cuánta tela sobra para los pliegues
    "polera": dict(ancho=0.034, cae=0.8, manga=2, ancho_manga=0.024, bajo=-0.050, cuello=0.076, dobla=5.0, pune=True),
    "chompa": dict(ancho=0.022, cae=0.6, manga=2, ancho_manga=0.016, bajo=-0.045, cuello=0.068, dobla=4.0, pune=True),
    # basta: medio ancho, y cuánto sale adelante y atrás del tobillo; hasta dónde baja
    "vaquero": dict(ancho=0.010, ancho_pierna=0.013, boca=0.070, alto=0.040, basta=(0.058, 0.076, 0.074, 0.026)),
    "recto": dict(ancho=0.012, ancho_pierna=0.020, boca=0.082, alto=0.045, basta=(0.064, 0.082, 0.078, 0.024)),
    "pitillo": dict(ancho=0.007, ancho_pierna=0.007, boca=0.056, alto=0.050, basta=(0.049, 0.060, 0.058, 0.068)),
}
VISTE = {
    "asesora": ("polo", "pitillo"),
    "cajero": ("polo", "recto"),
    "cliente": ("polera", "vaquero"),
    "clienta": ("chompa", "recto"),
    "viverista": ("polo", "pitillo"),
    "cobrador": ("polo", "vaquero"),
    "vecino": ("polera", "pitillo"),
    "vecina": ("chompa", "pitillo"),
}


def coser(M, campo, prenda, paso=0.0125, bajo=None, cuello=None, corte=None, abajo_=None):
    """Corta la prenda y la deja caer. bajo: el pantalón sobre el que cae. Devuelve P e I."""
    c = CORTES[prenda] | (corte or {})
    c["cuello"] = cuello or c.get("cuello")
    up = vec(0, 1, 0)
    pel = M.pelvis[1]
    if "manga" in c:
        c["bajo"] += M.cadera[1] - 0.015
        f = arriba(M, c)
        an = M.hombro[0] + 0.34
        P, _, I = mallar(f, (-an, c["bajo"] - 0.06, -0.30), (an, M.cuello[1] + 0.10, 0.32), paso)
        cu = M.cuello
        ra = c["cuello"]
        ax, c0 = unit(vec(0, 1, -0.45)), vec(0, cu[1] - 0.010, cu[2] + 0.002)

        def cue(P):
            v = P - c0
            al = v @ ax
            return np.minimum(ra - np.linalg.norm(v - al[:, None] * ax, axis=1), al + 0.030)

        P, I = cortar_campo(P, I, cue(P))
        P, I = cortar(P, I, -up, -c["bajo"], paso * 0.3)
        hom, cod, man = M.hombro, M.codo, M.mano
        for s in (1, -1):
            e = vec(s, 1, 1)
            p0, d = (hom, cod - hom) if c["manga"] <= 1 else (cod, man - cod)
            q = p0 + d * (c["manga"] - (c["manga"] > 1))
            m = unit(d)
            P, I = cortar_zona(
                P,
                I,
                m * e,
                float((m * e) @ (q * e)),
                paso * 0.3,
                (np.linalg.norm(P * e - p0 - ((P * e - p0) @ m)[:, None] * m, axis=1) < 0.086)
                & ((f.tronco(P) > 0.012) | f.manga(P)),
            )
        P, I = tapar(P, I)
        Q = espejo(P)
        y = P[:, 1]
        cerca = cue(P)
        tb = (Q - hom) @ unit(cod - hom)
        lb = np.linalg.norm(cod - hom)
        la = np.linalg.norm(man - cod)
        ta = (Q - cod) @ unit(man - cod)
        br = (Q[:, 0] > hom[0] - 0.012) & (tb > 0.04)
        fijo = suave(-0.030, -0.006, cerca)
        if c["manga"] > 1:
            puno = np.where(br, suave(la * (c["manga"] - 1) - 0.055, la * (c["manga"] - 1) - 0.020, ta), 0)
            hol = np.where(
                br,
                0.45 + 0.40 * np.exp(-(((tb - lb) / 0.07) ** 2)) + 0.3 * suave(la * 0.5, la * 0.8, ta),
                0.50 + 0.45 * np.exp(-(((y - pel - 0.06) / 0.10) ** 2)),
            )
            fijo = np.maximum(fijo, puno * 0.9)
        else:
            hol = np.where(br, 0.35, 0.45 + 0.45 * np.exp(-(((y - pel - 0.08) / 0.10) ** 2)))
            puno = 0 * y
        hol = hol * c.get("vuelo", 1)
        if c.get("pune"):
            fijo = np.maximum(fijo, suave(c["bajo"] + 0.055, c["bajo"] + 0.020, y) * 0.85)
        deb = campo
        if bajo:
            q = CORTES[bajo] | (abajo_ or {})
            q["alto"] += pel
            pa = abajo(M, q)
            deb = lambda X: np.minimum(
                campo(X),
                np.maximum(
                    pa(X) - 0.004 + 0.020 * suave(q["alto"] - 0.075, q["alto"], X[..., 1]), X[..., 1] - q["alto"]
                ),
            )  # la pretina no marca escalón
        R = simular(
            prenda, P, I, fijo, np.clip(hol * (1 - puno), 0, 1), deb, dobla=c.get("dobla", 3.0), masa=0.2, sobra=0.075
        )
    else:
        c["alto"] += pel
        f = abajo(M, c)
        P, _, I = mallar(f, (-0.32, 0.02, -0.30), (0.32, c["alto"] + 0.06, 0.30), paso)
        P, I = cortar(P, I, up, c["alto"], paso * 0.3)
        P, I = cortar(P, I, -up, -0.080, paso * 0.3)
        y = P[:, 1]
        ro = M.rodilla[1]
        hol = 0.35 + 0.55 * np.exp(-(((y - ro) / 0.11) ** 2)) + 0.55 * suave(ro - 0.10, ro - 0.24, y)
        R = simular(
            prenda,
            P,
            I,
            np.maximum(suave(c["alto"] - 0.045, c["alto"] - 0.012, y), suave(0.115, 0.090, y) * 0.85),
            np.clip(hol * c.get("vuelo", 1), 0, 1),
            campo,
            dobla=8,
            masa=0.35,
            sobra=0.075,
        )
    return R, I, P


if __name__ == "__main__":
    from gente import PERSONAS

    n, p, car = sys.argv[1:4]
    V = de_pie(H.esculpir(**PERSONAS[n]["cuerpo"]))
    M = Medidas(V)
    P, I, P0 = coser(
        M,
        Campo(V),
        p,
        bajo=VISTE[n][1],
        cuello=PERSONAS[n].get("cuello"),
        corte=PERSONAS[n].get("corte" if p == VISTE[n][0] else "corte_abajo"),
        abajo_=PERSONAS[n].get("corte_abajo"),
    )
    np.savez_compressed(f"{car}/{n}_{p}.npz", P=P, I=I, P0=P0)
    print(n, p, len(P), "vértices", len(bordes(I)), "bordes")
