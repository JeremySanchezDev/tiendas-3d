"""La tienda: geometría del local a partir de plano.json, con mapa de luz. Devuelve {material: datos}, el vidrio, las luminarias, los rótulos y notas para la web."""

import json, os, sys

AQ = os.path.dirname(os.path.abspath(__file__))
sys.path[:0] = [AQ, os.path.join(AQ, "..", "comun")]
import numpy as np
import estantes as E
import grafica
from luz import Cartas, MallaLuz
from malla import Malla, tubo, torno, unit, vec
from ruido import azar

PLANO = E.PLANO
ESC = dict(hormigon=2.4, tablero=1.15, canto=1.0, perforado=0.4, muro=2.0, metal=1.0, grafica=1.0, tapete=1.0, goma=0.5)
PESO = dict(
    hormigon=0.80, tablero=1.15, canto=0.55, perforado=1.0, muro=0.42, metal=0.5, grafica=0.62, tapete=1.5, goma=0.7
)
TEX = {"tablero": "contrachapado", "metal": "chapa"}


def lin(h):
    c = np.array([int(h[i : i + 2], 16) for i in (1, 3, 5)]) / 255
    return np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)


GRAF, BLANCO, ORO, ACERO, CAL, NEGRO = (
    lin("#33373C") * 1.15,
    lin("#F2F1EC"),
    lin("#FFC531") * 1.08,
    lin("#B9BEC2"),
    lin("#F6F3EC"),
    lin("#1B1D20"),
)
CANVAS = (1024, 2048)  # rótulos que pinta la web: etiquetas, letreros y precios
ETIQUETAS = [p for L in E.SURTIDO.values() for p in L]
ROT = (
    {f"p:{p}": (i % 4 * 256, i // 4 * 96, 256, 96) for i, p in enumerate(ETIQUETAS)}
    | {f"c:{c}": (0, 768 + i * 96, 1024, 96) for i, c in enumerate(E.SURTIDO)}
    | {"logo": (0, 1536, 1024, 224), "caja": (0, 1760, 512, 128), "mesa": (512, 1760, 512, 128)}
    | {f"e:{q['id']}": (i * 341, 1888, 340, 128) for i, q in enumerate(PLANO["equipos"])}
)


def chaflan(P, r):
    P = [np.array(p, float) for p in P]
    S = [P[0]]
    for a, b, c in zip(P[:-2], P[1:-1], P[2:]):
        u, v = unit(a - b), unit(c - b)
        q = min(r, np.linalg.norm(a - b) * 0.5, np.linalg.norm(c - b) * 0.5)
        S += [b + u * q, b + v * q]
    return np.array(S + [P[-1]])


def construir():
    ca = Cartas()
    G = {k: MallaLuz(ca, e, PESO[k]) for k, e in ESC.items()}
    ho, ta, can, pe, mu, me, gr, tp, go = (G[k] for k in ESC)
    vid, luz, rot = Malla(), Malla(), Malla()
    nota = dict(rotulos=ROT, lienzo=CANVAS)
    r = azar(3)
    S = PLANO["sala"]
    x0, x1, z0, z1, al = S["x0"], S["x1"], S["z0"], S["z1"], S["alto"]
    W, D = x1 - x0, z1 - z0

    # ---------- piezas de obra ----------
    def tabla(c, t, eje, veta, tinte=(1, 1, 1), caras=2, cantos="todos"):
        """Tablero de contrachapado: dos caras de chapa y el canto con sus capas. eje: el del grosor. cantos: ejes con signo que se ven, p. ej. 'zX'."""
        c, t = np.asarray(c, float), np.asarray(t, float)
        n = "xyz"[eje]
        q = np.array(tinte) * r.uniform(0.94, 1.05)
        ta.caja(c, t, 0, q, veta, {2: n + n.upper(), 1: n.upper(), -1: n}[caras])
        h = t / 2
        for a in range(3):
            if a == eje:
                continue
            b = 3 - a - eje
            for s in (-1, 1):
                if cantos != "todos" and ("xyz"[a] if s < 0 else "XYZ"[a]) not in cantos:
                    continue
                e = np.eye(3)
                o = c + e[a] * s * h[a]
                u, v = e[b] * t[b], e[eje] * t[eje]
                u = u if np.cross(u, v) @ e[a] * s > 0 else -u
                o = o - u / 2 - v / 2
                L = t[b]
                P = np.array([[o, o + u], [o + v, o + v + u]])
                d = r.random()
                can.rejilla(P, np.array([[[d, 0], [d + L / 0.25, 0]], [[d, 1], [d + L / 0.25, 1]]]), np.array(q) * 0.96)

    def lamina(m, o, u, v, rc, nu=1, nv=1):
        """Impreso sobre un rectángulo: o es la esquina inferior izquierda vista de frente."""
        o, u, v = map(lambda q: np.asarray(q, float), (o, u, v))
        s, t = np.meshgrid(np.linspace(0, 1, nu + 1), np.linspace(0, 1, nv + 1))
        a0, b0, a1, b1 = rc
        m.rejilla(
            o + s[..., None] * u + t[..., None] * v, np.stack([a0 + (a1 - a0) * s, b1 + (b0 - b1) * t], -1), (1, 1, 1)
        )

    def rotulo(o, u, v, id_):
        o, u, v = map(lambda q: np.asarray(q, float), (o, u, v))
        x, y, w, h = ROT[id_]
        q = 1.0
        P = np.array([o, o + u, o + u + v, o + v])
        T = np.array([[x + q, y + h - q], [x + w - q, y + h - q], [x + w - q, y + q], [x + q, y + q]]) / np.array(
            CANVAS
        )
        rot.agrega(P, T, (1, 1, 1), [[0, 1, 2], [0, 2, 3]], np.tile(unit(np.cross(u, v)), (4, 1)))

    def tira(P, w, tinte, y=0.0016):
        """Pintura en el piso: cinta con las esquinas en inglete."""
        P = np.asarray(P, float)
        d = np.diff(P, axis=0)
        d /= np.linalg.norm(d, axis=1)[:, None]
        n = np.stack([-d[:, 1], d[:, 0]], 1)
        N = np.concatenate([n[:1], (n[:-1] + n[1:]) / (1 + (n[:-1] * n[1:]).sum(1))[:, None], n[-1:]])
        A, B = P + N * w / 2, P - N * w / 2
        s = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))])
        q = np.stack([np.c_[A[:, 0], np.full(len(P), y), A[:, 1]], np.c_[B[:, 0], np.full(len(P), y), B[:, 1]]])
        mu.rejilla(q, np.stack([np.stack([s, 0 * s], -1), np.stack([s, 0 * s + w], -1)]) / 2.0, tinte)

    def aro(x, z, r0, r1, tinte, y=0.0020, n=40):
        a = np.linspace(0, 2 * np.pi, n + 1)
        P = np.stack([np.c_[x + q * np.cos(a), np.full(n + 1, y), z + q * np.sin(a)] for q in (r0, r1)])
        mu.rejilla(P, P[..., [0, 2]] / 2.0, tinte, cerrada=False)

    def tubo_(m, P, r_, tinte, n=8, tapa=True):
        tubo(m, P, r_, n, (0, 0, 0.4, 0.1), tinte, tapa)

    # ---------- piso ----------
    ho.plano((x0, 0, z1), (W, 0, 0), (0, 0, -D), 14, 8)
    for x in np.arange(x0 + 2.8, x1 - 0.5, 2.8):
        me.plano((x - 0.003, 0.0007, z1), (0.006, 0, 0), (0, 0, -D), 1, 1, NEGRO * 0.8)
    for z in (-1.4, 1.4):
        me.plano((x0, 0.0007, z + 0.003), (W, 0, 0), (0, 0, -0.006), 1, 1, NEGRO * 0.8)
    tm = PLANO["mesa"]
    xt = tm["x"] - tm["fondo"] / 2
    vz = 2.62  # pistas: de la puerta a cada estante y de cada estante a la mesa
    tira([(x0 + 0.02, 0), (PLANO["inicio"]["x"] - 0.30, 0)], 0.16, ORO)
    aro(PLANO["inicio"]["x"], 0, 0.17, 0.30, ORO)
    for s in (-1, 1):
        tira(
            chaflan(
                [
                    (PLANO["inicio"]["x"] + 0.295, 0.0 + s * 0.03),
                    (-4.28, s * 0.03),
                    (-4.28, s * vz),
                    (-3.45 - 0.235, s * vz),
                ],
                0.34,
            ),
            0.055,
            ORO,
        )
        orden = ["cpu", "placa", "ram", "frio"] if s < 0 else ["gabinete", "fuente", "disco", "gpu"]
        for i, c in enumerate(orden):
            xm = next(m["x"] for m in PLANO["modulos"] if m["id"] == c)
            ln, fx, fz = 1.26 + i * 0.125, 3.86 + i * 0.125, 0.09 + i * 0.125
            aro(xm, s * vz, 0.125, 0.235, ORO)
            tira(
                chaflan([(xm, s * (vz - 0.23)), (xm, s * ln), (fx, s * ln), (fx, s * fz), (xt + 0.05, s * fz)], 0.10),
                0.055,
                ORO,
            )

    # ---------- muros, techo y tragaluces ----------
    mu.plano((x0, 0, z0), (W, 0, 0), (0, al, 0), 12, 3, CAL)
    mu.plano((x1, 0, z1), (-W, 0, 0), (0, al, 0), 12, 3, CAL)
    mu.plano((x1, 0, z0), (0, 0, D), (0, al, 0), 8, 3, CAL)
    lamina(gr, (x1 - 0.004, 0.12, z0 + 0.004), (0, 0, D - 0.008), (0, 3.15, 0), grafica.rect("mural"), nu=10, nv=4)
    for o, t, k in (
        ((0, 0.05, z0 + 0.008), (W, 0.10, 0.016), "Y Z"),
        ((0, 0.05, z1 - 0.008), (W, 0.10, 0.016), "Y z"),
        ((x1 - 0.008, 0.05, 0), (0.016, 0.10, D), "Y x"),
    ):
        me.caja(o, t, 0.002, GRAF, caras=k.replace(" ", ""))
    TL = PLANO["tragaluces"]
    hz = 3.98
    zs = [z0]
    for q in TL:
        zs += [q["z"] - q["ancho"] / 2, q["z"] + q["ancho"] / 2]
    zs.append(z1)
    a, b = TL[0]["x0"], TL[0]["x1"]
    for i in range(0, len(zs), 2):
        mu.plano((x0, al, zs[i]), (W, 0, 0), (0, 0, zs[i + 1] - zs[i]), 14, 2, CAL)
    for q in TL:
        c0, c1 = q["z"] - q["ancho"] / 2, q["z"] + q["ancho"] / 2
        [mu.plano((p, al, c0), (w, 0, 0), (0, 0, c1 - c0), 1, 1, CAL) for p, w in ((x0, a - x0), (b, x1 - b))]
        for o, u in (
            ((b, al, c0), (a - b, 0, 0)),
            ((a, al, c1), (b - a, 0, 0)),
            ((a, al, c0), (0, 0, c1 - c0)),
            ((b, al, c1), (0, 0, c0 - c1)),
        ):
            mu.plano(o, (0, hz - al, 0), u, 1, 8, CAL)
        P = np.array([[(a, hz, c0), (b, hz, c0)], [(a, hz, c1), (b, hz, c1)]], float)
        vid.rejilla(P, P[..., [0, 2]] / 2.4, (1, 1, 1))
        [
            me.caja((x, hz - 0.03, q["z"]), (0.05, 0.06, q["ancho"]), 0.004, BLANCO, caras="xXy")
            for x in np.arange(a + 1, b, 2)
        ]
    for x in PLANO["vigas"]:  # vigas laminadas: siete láminas encoladas
        for i in range(7):
            k = r.uniform(0.88, 1.06)
            ta.caja(
                (x, al - 0.30 + (i + 0.5) * 0.0445, 0),
                (0.12, 0.0445, D),
                0,
                np.array((1, 0.93, 0.82)) * k,
                2,
                "xXy" if i == 0 else "xX",
            )  # sin bisel: entre lámina y lámina se colaría la luz

    # luminarias: una tira por estante y otra sobre el centro
    def tira_led(c, L, eje=0, y=2.74, w=0.055):
        t = (L, 0.045, w) if eje == 0 else (w, 0.045, L)
        me.caja((c[0], y + 0.024, c[1]), t, 0.004, BLANCO)
        q = np.array((L - 0.03, 0, 0) if eje == 0 else (0, 0, L - 0.03))
        v = np.array((0, 0, w - 0.014) if eje == 0 else (-(w - 0.014), 0, 0))
        o = np.array((c[0], y, c[1])) - q / 2 - v / 2
        P = np.array([[o, o + q], [o + v, o + q + v]])
        luz.rejilla(P, np.zeros((2, 2, 2)), (1, 1, 1))
        for k in (-1, 1):
            p = np.array((c[0], 0, c[1])) + q / np.linalg.norm(q) * k * (L / 2 - 0.22)
            tubo_(me, [(p[0], y + 0.046, p[2]), (p[0], al - 0.001, p[2])], 0.0022, GRAF, 5, False)

    for m in PLANO["modulos"]:
        tira_led((m["x"], (z0 + 1.10) if m["lado"] == "n" else (z1 - 1.10)), 2.2)
    tira_led((tm["x"] - 0.16, 0), 1.9, 2, 2.52)
    cj = PLANO["caja"]
    tira_led((cj["x"], cj["z"] - 0.05), 1.7, 0, 2.60)

    # ---------- fachada de vidrio ----------
    y0_, y1_, pu = 0.42, 2.78, 1.0
    for a_, b_ in ((z0, -pu - 0.06), (pu + 0.06, z1)):
        mu.caja((x0 - 0.06, y0_ / 2, (a_ + b_) / 2), (0.16, y0_, b_ - a_), 0, CAL, caras="XYZz")
        tabla(
            (x0 + 0.02, y0_ + 0.012, (a_ + b_) / 2), (0.30, 0.024, b_ - a_), 1, 2, cantos="X" + ("Z" if b_ < 0 else "z")
        )
    mu.caja((x0 - 0.06, (y1_ + al) / 2, 0), (0.16, al - y1_, D), 0, CAL, caras="Xy")
    for z in (z0 + 0.03, -2.62, -pu - 0.03, pu + 0.03, 2.62, z1 - 0.03):
        me.caja(
            (x0 - 0.03, (y1_ + (0 if abs(z) < 1.1 else y0_)) / 2, z),
            (0.07, y1_ - (0 if abs(z) < 1.1 else y0_), 0.06),
            0.005,
            GRAF,
        )
    me.caja((x0 - 0.03, 2.36, 0), (0.06, 0.06, pu * 2), 0.004, GRAF)
    [me.caja((x0 - 0.03, y1_ - 0.03, 0), (0.07, 0.06, D), 0.004, GRAF, caras="XyY")]
    for s in (-1, 1):  # puerta de dos hojas
        a_, b_ = s * 0.012, s * (pu - 0.01)
        c_ = (a_ + b_) / 2
        L = abs(b_ - a_)
        [me.caja((x0 - 0.03, 1.17, z), (0.045, 2.30, 0.06), 0.005, GRAF) for z in (a_ + s * 0.03, b_ - s * 0.03)]
        [me.caja((x0 - 0.03, y, c_), (0.045, h, L - 0.12), 0.005, GRAF) for y, h in ((0.09, 0.14), (2.29, 0.06))]
        tubo_(me, [(x0 + 0.055, 0.82, a_ + s * 0.075), (x0 + 0.055, 1.42, a_ + s * 0.075)], 0.013, ACERO, 12)
        [
            tubo_(me, [(x0 - 0.01, y, a_ + s * 0.075), (x0 + 0.055, y, a_ + s * 0.075)], 0.008, ACERO, 8)
            for y in (0.90, 1.34)
        ]
    Z = np.linspace(z0, z1, 9)[::-1]
    Y = np.linspace(0.0, y1_, 4)
    P = np.stack(np.broadcast_arrays(x0 - 0.035, Y[:, None], Z[None]), -1)
    vid.rejilla(P, np.stack([P[..., 2], P[..., 1]], -1) / 2.4, (1, 1, 1))

    # ---------- estantes ----------
    an, fo, hm = PLANO["modulo"]["ancho"], PLANO["modulo"]["fondo"], PLANO["modulo"]["alto"]
    aux = E.reparto()[1]
    for m in PLANO["modulos"]:
        c, xm, n = m["id"], m["x"], m["lado"] == "n"
        s = 1 if n else -1
        M = E.MUEBLE[c]
        Pw = lambda u, y, d: np.array((xm + s * u, y, (z0 + d) if n else (z1 - d)))
        FR, AT = ("Z", "z") if n else ("z", "Z")
        IZ, DE = ("x", "X") if n else ("X", "x")
        b, md, a_ = M["base"], M["medio"], M.get("alta")
        g = 0.018
        for k in (-1, 1):
            tabla(
                Pw(k * (an / 2 - g / 2), (hm - 0.02) / 2, fo / 2), (g, hm - 0.02, fo), 0, 1, cantos=FR + "Y"
            )  # costados
        me.caja(Pw(0, (b - 0.024) / 2, fo - 0.06), (an - g * 2, b - 0.024, 0.012), 0.001, GRAF, caras=FR)
        tabla(Pw(0, b - 0.012, fo / 2), (an - g * 2, 0.024, fo), 1, 0, caras=1, cantos=FR)
        tabla(Pw(0, md - 0.012, 0.24), (an - g * 2, 0.024, 0.48), 1, 0, cantos=FR)
        hp = 2.02 - b
        q = Pw(-(an / 2 - g), b, 0.008)
        pe.plano(
            q, (s * (an - g * 2), 0, 0), (0, hp, 0), 1, 1, BLANCO * 1.02, desf=(0.5 / 16, 0.5 / 16)
        )  # panel perforado
        if a_:
            h_ = M["hondo"]
            tabla(Pw(0, a_ - 0.009, h_ / 2), (an - g * 2, 0.018, h_), 1, 0, cantos=FR)
            [me.caja(Pw(k * 0.72, a_ - 0.018 - 0.045, 0.055), (0.018, 0.09, 0.10), 0.002, GRAF) for k in (-1, 1)]
        if c == "placa":
            me.caja(
                Pw(0, a_ + 0.006, M["hondo"] - 0.004), (an - g * 2, 0.012, 0.008), 0.001, GRAF, caras=FR + AT + "Y"
            )  # labio que sostiene las placas
        # cenefa con el nombre y tiras de luz para la mercadería
        me.caja(Pw(0, 2.15, fo - 0.06), (an - g * 2, 0.25, 0.11), 0.003, GRAF, caras=FR + AT + "y")
        tabla(Pw(0, hm - 0.012, fo / 2), (an + 0.02, 0.024, fo + 0.02), 1, 0, cantos=FR + IZ + DE)
        o = Pw(-(an / 2 - g - 0.012), 2.045, fo - 0.0045 + 0.0014)
        rotulo(o, (s * (an - g * 2 - 0.024), 0, 0), (0, 0.215, 0), f"c:{c}")

        def led(y, d, w=0.016):
            o = Pw(-(an / 2 - 0.06), y, d)
            u, v = np.array((s * (an - 0.12), 0, 0)), np.array((0, 0, s * w))
            P = np.array([[o, o + u], [o + v, o + u + v]])
            luz.rejilla(P, np.zeros((2, 2, 2)), (1, 1, 1))

        led(2.0245, fo - 0.10)
        led(md - 0.0245, 0.44)
        led(a_ - 0.0185, M["hondo"] - 0.03) if a_ else None
        for h_ in M.get("ganchos", []):  # ganchos cromados
            for i, p in enumerate(E.SURTIDO[c]):
                for k in (-1, 1) if c == "ram" else (-1.5, -0.5, 0.5, 1.5):
                    u = E.centro(c, i) + k * (0.148 if c == "ram" else 0.185)
                    tubo_(me, [Pw(u, h_, 0.008), Pw(u, h_, 0.165), Pw(u, h_ + 0.012, 0.178)], 0.0024, ACERO, 6)
        for i, p in enumerate(E.SURTIDO[c]):  # etiqueta de precio inclinada, sobre un riel
            inc = 0.36
            nn = np.array((0, np.sin(inc), s * np.cos(inc)))
            v = np.array((0, np.cos(inc), -s * np.sin(inc)))
            u = np.array((s, 0, 0))
            o = Pw(E.centro(c, i), md - (0.038 if c == "gabinete" else 0.030), 0.497)
            rotulo(o - u * 0.118 - v * 0.044 + nn * 0.0032, u * 0.236, v * 0.0885, f"p:{p}")
            me.caja((0, 0, 0), (0.244, 0.096, 0.005), 0.001, NEGRO, M=(np.stack([u, v, np.cross(u, v)], 1), o))
        if c == "gabinete":
            o = Pw(-(an / 2 - 0.06), 1.30, 0.016)
            lamina(gr, o, (s * (an - 0.12), 0, 0), (0, (an - 0.12) * 432 / 1560, 0), grafica.rect("placas"))
    vistos = 0
    for c in E.SURTIDO:  # gradas y pedestales de cada puesto
        m = next(q for q in PLANO["modulos"] if q["id"] == c)
        n = m["lado"] == "n"
        s = 1 if n else -1
        n_aux = {"cpu": 2, "ram": 2, "disco": 2, "gpu": 2}.get(c, 0) * len(E.SURTIDO[c]) + (c == "frio")
        for q in aux[vistos : vistos + n_aux]:
            p = np.array((m["x"] + s * q["u"], q["y"], (z0 + q["d"]) if n else (z1 - q["d"])))
            if q["m"] == "tablero":
                tabla(
                    p + [0, q["h"] - 0.006, 0],
                    (q["w"], 0.012, q["f"]),
                    1,
                    0,
                    caras=1,
                    cantos=("Z" if n else "z") + "xX",
                )
                ta.caja(
                    p + [0, (q["h"] - 0.012) / 2, 0],
                    (q["w"], q["h"] - 0.012, q["f"]),
                    0,
                    (0.97, 0.96, 0.94),
                    0,
                    ("Z" if n else "z") + "xX",
                )
            else:
                me.caja(p + [0, q["h"] / 2, 0], (q["w"], q["h"], q["f"]), 0.003, NEGRO, caras="xXYzZ")
        vistos += n_aux
    assert vistos == len(aux), (vistos, len(aux))

    # ---------- mesa de armado ----------
    x, z, aw, af, ah = tm["x"], tm["z"], tm["ancho"], tm["fondo"], tm["alto"]
    tabla((x, ah - 0.011, z), (af, 0.022, aw), 1, 2, caras=1)
    tabla((x, ah - 0.033, z), (af, 0.022, aw), 1, 2, caras=-1)
    q = 0.05
    for sx in (-1, 1):
        for sz in (-1, 1):
            me.caja(
                (x + sx * (af / 2 - 0.07), (ah - 0.044) / 2, z + sz * (aw / 2 - 0.09)), (q, ah - 0.044, q), 0.004, GRAF
            )
        me.caja((x + sx * (af / 2 - 0.07), ah - 0.044 - q / 2, z), (q, q, aw - 0.23), 0.004, GRAF)
        me.caja((x, 0.19, z + sx * (aw / 2 - 0.09)), (af - 0.19, 0.04, 0.04), 0.004, GRAF)
        me.caja((x, ah - 0.044 - q / 2, z + sx * (aw / 2 - 0.09)), (af - 0.19, q, q), 0.004, GRAF)
    tabla((x + 0.02, 0.22, z), (af - 0.16, 0.018, aw - 0.16), 1, 2)
    for i in range(3):  # cajoneras de repuestos
        cz = z - 0.60 + i * 0.60
        go.caja(
            (x + 0.02, 0.229 + 0.11, cz),
            (0.52, 0.22, 0.46),
            0.012,
            [lin("#FFC531") * 0.95, lin("#2B7A73"), lin("#E4572E")][i],
            caras="xXYzZ",
        )
        me.caja((x - 0.245, 0.229 + 0.13, cz), (0.006, 0.05, 0.16), 0.002, BLANCO)
    tx, tz, tw, tf = x - af / 2 + 0.035 + 0.33, z, 1.40, 0.66
    go.caja((tx, ah + 0.0015, tz), (tf, 0.003, tw), 0.001, lin("#17474A"), caras="xXzZ")
    o = np.array((tx - tf / 2, ah + 0.0032, tz - tw / 2))
    P = np.array([[o, o + [0, 0, tw]], [o + [tf, 0, 0], o + [tf, 0, tw]]])
    tp.rejilla(P, np.array([[[0, 1], [1, 1]], [[0, 0], [1, 0]]], float), (1, 1, 1))
    nota["tapete"] = [round(float(v), 4) for v in (tx, ah + 0.0032, tz, tf, tw)]  # se lee desde la entrada
    # monitor en su brazo
    mx, my, mz = x + af / 2 - 0.10, ah + 0.40, z
    me.caja((mx + 0.02, ah + 0.012, mz), (0.12, 0.024, 0.20), 0.006, GRAF)
    tubo_(me, [(mx + 0.03, ah + 0.02, mz), (mx + 0.03, my - 0.02, mz)], 0.016, GRAF, 14)
    me.caja((mx + 0.012, my, mz), (0.05, 0.10, 0.10), 0.006, GRAF)
    inc = -0.12
    X_ = np.array((np.cos(inc), np.sin(inc), 0))
    Y_ = np.array((-np.sin(inc), np.cos(inc), 0))
    M_ = (np.stack([X_, Y_, (0, 0, 1)], 1), np.array((mx - 0.035, my, mz)))
    me.caja((0, 0, 0), (0.022, 0.335, 0.560), 0.005, NEGRO, M=M_)
    c_ = np.array((mx - 0.035, my, mz)) - X_ * 0.0114
    nota["pantalla"] = dict(c=[round(float(v), 4) for v in c_], n=[round(float(-v), 4) for v in X_], an=0.531, al=0.299)
    # destornilladores, bandeja imantada y lámpara
    bx, bz = x + 0.10, z - 0.90
    ta.caja((bx, ah + 0.03, bz), (0.20, 0.06, 0.075), 0.003, (0.96, 0.88, 0.78), 0)
    for i, (t, L) in enumerate(
        (("#E4572E", 0.13), ("#FFC531", 0.11), ("#1F9D55", 0.12), ("#1B6CA8", 0.10), ("#1D1F23", 0.125))
    ):
        px = bx - 0.076 + i * 0.038
        tubo_(me, [(px, ah + 0.055, bz), (px, ah + 0.095, bz)], 0.0032, ACERO, 8)
        torno(
            me,
            [
                [
                    (0.0045, 0),
                    (0.0095, 0.006),
                    (0.0105, 0.03),
                    (0.0085, L * 0.55),
                    (0.0105, L * 0.80),
                    (0.0075, L * 0.97),
                    (0.001, L),
                ]
            ],
            14,
            (0, 0, 0.1, 0.1),
            lin(t),
            (px, ah + 0.092, bz),
        )
    torno(
        me,
        [
            [  # platillo imantado: de la base al borde por fuera, y del borde al centro por dentro
                (0.043, 0.0006),
                (0.049, 0.010),
                (0.0535, 0.024),
                (0.052, 0.024),
                (0.047, 0.012),
                (0.040, 0.004),
                (0.001, 0.004),
            ]
        ],
        28,
        (0, 0, 0.3, 0.1),
        ACERO,
        (x - 0.16, ah + 0.0005, z + 0.86),
    )
    rr = azar(9)
    for i in range(16):
        a_, q_ = rr.uniform(0, 6.28), 0.033 * np.sqrt(rr.random())
        p = np.array((x - 0.16 + q_ * np.cos(a_), ah + 0.0065, z + 0.86 + q_ * np.sin(a_)))
        d_ = unit(np.array((rr.normal(), 0.35 * rr.random(), rr.normal())))
        tubo_(me, [p, p + d_ * 0.007], 0.0016, (0.62, 0.60, 0.55), 6)
        tubo_(me, [p - d_ * 0.0018, p], 0.0032, (0.62, 0.60, 0.55), 8)
    # ---------- isla de equipos ----------
    I_ = PLANO["isla"]
    x, z, aw, af, ah = I_["x"], I_["z"], I_["ancho"], I_["fondo"], I_["alto"]
    tabla((x, ah - 0.012, z), (af, 0.024, aw), 1, 2, cantos="todos")
    [
        tabla((x, (ah - 0.024) / 2 + 0.03, z + k * (aw / 2 - 0.12)), (af - 0.12, ah - 0.084, 0.024), 2, 1)
        for k in (-1, 0, 1)
    ]
    tabla((x + 0.10, (ah - 0.024) / 2 + 0.03, z), (0.018, ah - 0.084, aw - 0.27), 0, 2, cantos="")
    me.caja((x, 0.03, z), (af - 0.16, 0.06, aw - 0.2), 0.003, GRAF, caras="xXYzZ")
    tabla((x, 0.30, z), (af - 0.14, 0.018, aw - 0.27), 1, 2, cantos="xX")
    for e in PLANO["equipos"]:
        inc = 0.42
        nn = np.array((-np.cos(inc), np.sin(inc), 0))
        u = np.array((0, 0, 1.0))
        v = np.cross(nn, u)
        c_ = np.array((x - af / 2 + 0.045, ah + 0.052, z + e["dz"]))
        rotulo(c_ - u * 0.15 - v * 0.056 + nn * 0.0035, u * 0.30, v * 0.112, f"e:{e['id']}")
        me.caja((0, 0, 0), (0.31, 0.12, 0.006), 0.002, NEGRO, M=(np.stack([u, v, nn], 1), c_))
    # ---------- tarima de las cajas sueltas ----------
    q = PLANO["tarima"]
    L, h = q["lado"], q["alto"]
    for i in range(7):
        ta.caja(
            (q["x"] - L / 2 + 0.06 + i * (L - 0.12) / 6, h - 0.010, q["z"]),
            (0.10, 0.020, L),
            0.002,
            np.array((0.88, 0.80, 0.68)) * r.uniform(0.86, 1.08),
            2,
        )
    for k in (-1, 0, 1):
        ta.caja((q["x"], h - 0.031, q["z"] + k * (L / 2 - 0.05)), (L, 0.022, 0.095), 0.002, (0.84, 0.76, 0.64), 0)
        [
            ta.caja(
                (q["x"] + j * (L / 2 - 0.06), 0.052, q["z"] + k * (L / 2 - 0.05)),
                (0.11, 0.064, 0.095),
                0.002,
                (0.80, 0.71, 0.58),
                0,
            )
            for j in (-1, 0, 1)
        ]
        ta.caja((q["x"], 0.010, q["z"] + k * (L / 2 - 0.05)), (L, 0.020, 0.095), 0.002, (0.82, 0.74, 0.62), 0)
    # ---------- mostrador ----------
    x, z, aw, af, ah = cj["x"], cj["z"], cj["ancho"], cj["fondo"], cj["alto"]
    tabla((x, ah - 0.015, z), (aw + 0.06, 0.030, af + 0.06), 1, 0)
    me.caja((x, 0.05, z + 0.01), (aw - 0.08, 0.10, af - 0.08), 0.003, GRAF, caras="xXz")
    [tabla((x + k * (aw / 2 - 0.012), (ah - 0.03) / 2 + 0.05, z), (0.024, ah - 0.13, af), 0, 1) for k in (-1, 1)]
    tabla((x, (ah - 0.03) / 2 + 0.05, z - af / 2 + 0.012), (aw - 0.048, ah - 0.13, 0.024), 2, 0, cantos="")
    w_ = aw - 0.10
    lamina(
        gr, (x + w_ / 2, ah - 0.235, z - af / 2 - 0.0012), (-w_, 0, 0), (0, w_ * 64 / 804, 0), grafica.rect("tocapu", 1)
    )
    tabla((x, 0.55, z + 0.05), (aw - 0.06, 0.018, af - 0.16), 1, 0, cantos="Z")
    u, v, nn = np.array((-1.0, 0, 0)), np.array((0, 1.0, 0)), np.array((0, 0, -1.0))
    rotulo(np.array((x + 0.24, 0.36, z - af / 2 - 0.0014)), u * 0.48, v * 0.12, "caja")
    me.caja((x + 0.42, ah + 0.010, z + 0.06), (0.20, 0.020, 0.16), 0.005, GRAF)
    me.viga((x + 0.42, ah + 0.015, z + 0.07), (x + 0.42, ah + 0.17, z + 0.10), 0.035, 0.014, GRAF)
    inc = 0.28
    M_ = (
        np.stack([(1, 0, 0), (0, np.cos(inc), -np.sin(inc)), (0, np.sin(inc), np.cos(inc))], 1),
        np.array((x + 0.42, ah + 0.25, z + 0.085)),
    )
    me.caja((0, 0, 0), (0.36, 0.23, 0.016), 0.005, NEGRO, M=M_)
    gx = x + 0.42
    go.caja((gx, ah + 0.007, z + 0.245), (0.38, 0.014, 0.13), 0.004, NEGRO * 1.4)
    lamina(gr, (gx + 0.186, ah + 0.0146, z + 0.184), (-0.372, 0, 0), (0, 0, 0.1268), grafica.rect("teclas", 1))
    me.caja((x - 0.50, ah + 0.012, z - 0.10), (0.085, 0.024, 0.16), 0.006, NEGRO)
    me.caja((x - 0.50, ah + 0.026, z - 0.055), (0.066, 0.004, 0.050), 0.001, lin("#9FD7C9"))  # lector de tarjetas
    rotulo((x + 0.84, 2.12, z1 - 0.0345), (-1.68, 0, 0), (0, 0.3675, 0), "logo")
    me.caja((x, 2.304, z1 - 0.018), (1.72, 0.40, 0.028), 0.004, GRAF, caras="xXyYz")
    # ---------- rincón: guía y banca ----------
    q = PLANO["guia"]
    w_, h_ = q["ancho"], q["alto"]
    lamina(gr, (q["x"] - w_ / 2, q["y"] - h_ / 2, z0 + 0.020), (w_, 0, 0), (0, h_, 0), grafica.rect("guia"))
    for k in (-1, 1):
        ta.caja(
            (q["x"] + k * (w_ / 2 + 0.010), q["y"], z0 + 0.015),
            (0.022, h_ + 0.042, 0.030),
            0.002,
            (0.92, 0.82, 0.68),
            1,
            "xXyYZ",
        )
        ta.caja(
            (q["x"], q["y"] + k * (h_ / 2 + 0.010), z0 + 0.015), (w_, 0.022, 0.030), 0.002, (0.92, 0.82, 0.68), 0, "yYZ"
        )
    x, z, w_ = q["x"], z0 + 0.24, 1.70
    tabla((x, 0.425, z), (w_, 0.030, 0.36), 1, 0)
    [tabla((x + k * (w_ / 2 - 0.10), 0.205, z), (0.024, 0.41, 0.31), 0, 1) for k in (-1, 1)]
    ta.caja((x, 0.34, z), (w_ - 0.22, 0.09, 0.020), 0.002, (1, 1, 1), 0)
    # ---------- extintor junto a la puerta ----------
    ex, ez = x0 + 0.18, -1.62
    torno(
        me,
        [
            [
                (0.001, 0),
                (0.062, 0),
                (0.066, 0.008),
                (0.066, 0.33),
                (0.058, 0.375),
                (0.030, 0.405),
                (0.022, 0.42),
                (0.022, 0.445),
                (0.001, 0.45),
            ]
        ],
        24,
        (0, 0, 0.5, 0.5),
        lin("#C8201C"),
        (ex, 0.02, ez),
    )
    me.caja((ex, 0.485, ez), (0.022, 0.04, 0.085), 0.004, NEGRO)
    tubo_(me, [(ex, 0.47, ez + 0.02), (ex + 0.02, 0.44, ez + 0.085), (ex + 0.03, 0.24, ez + 0.080)], 0.008, NEGRO, 8)

    d = ca.empaquetar(int(os.environ.get("LADO", 2048)))
    nota["densidad"], nota["cartas"] = round(d, 1), len(ca.m)
    F = {k: v.final() for k, v in G.items()}
    T = F["tablero"][2]
    T[:, 0] /= 1.75  # la veta se estira a lo largo
    return F, vid.datos(), luz.datos(), rot.datos(), nota


if __name__ == "__main__":
    G, vid, luz, rot, nota = construir()
    [print(f"{k:10} tri {len(v[4]):6} vert {len(v[0]):6}") for k, v in G.items()]
    print(
        "vidrio",
        len(vid[4]),
        "luz",
        len(luz[4]),
        "rótulos",
        len(rot[4]),
        "densidad px/m",
        nota["densidad"],
        "cartas",
        nota["cartas"],
        "total",
        sum(len(v[4]) for v in G.values()),
    )
