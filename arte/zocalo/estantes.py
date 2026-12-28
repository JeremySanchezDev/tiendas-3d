"""Reparto de los productos en los estantes. Lo leen el horneado y la web, así que se calcula una sola vez:
python estantes.py salida.json"""

import json, os, sys

AQ = os.path.dirname(os.path.abspath(__file__))
RAIZ = os.path.join(AQ, "..", "..")
import numpy as np

PLANO = json.load(open(os.path.join(RAIZ, "zocalo/src/datos/plano.json"), encoding="utf8"))
SURTIDO = dict(
    cpu=["intel-3", "ryzen-5", "intel-7", "ryzen-9"],
    placa=["placa-b760m", "placa-b650m", "placa-b760i", "placa-x670"],
    ram=["ram-d4-16", "ram-d4-32", "ram-d5-32", "ram-d5-64"],
    frio=["frio-baja", "frio-torre", "frio-agua"],
    gpu=["gpu-50", "gpu-60", "gpu-70", "gpu-90"],
    disco=["disco-sata", "disco-m2-1", "disco-m2-2"],
    fuente=["fuente-450", "fuente-650", "fuente-600s", "fuente-850"],
    gabinete=["gabinete-m", "gabinete-xl", "gabinete-mini"],
)
# caja de venta: ancho, alto, fondo en metros, de cara a +z
CAJA = {
    "cpu": (0.10, 0.12, 0.07),
    "placa-x670": (0.34, 0.27, 0.07),
    "placa-b760i": (0.21, 0.21, 0.07),
    "placa": (0.27, 0.27, 0.065),
    "ram": (0.15, 0.10, 0.03),
    "frio-baja": (0.13, 0.10, 0.13),
    "frio-torre": (0.13, 0.17, 0.11),
    "frio-agua": (0.34, 0.15, 0.22),
    "gpu-50": (0.26, 0.17, 0.07),
    "gpu-60": (0.33, 0.20, 0.08),
    "gpu-70": (0.40, 0.23, 0.09),
    "gpu-90": (0.45, 0.26, 0.11),
    "disco-sata": (0.12, 0.15, 0.026),
    "disco": (0.10, 0.14, 0.022),
    "fuente-600s": (0.18, 0.11, 0.16),
    "fuente": (0.23, 0.13, 0.20),
    "gabinete-m": (0.47, 0.48, 0.28),
    "gabinete-xl": (0.57, 0.30, 0.50),
    "gabinete-mini": (0.41, 0.30, 0.24),
}
MUEBLE = {
    "cpu": dict(base=0.34, medio=0.98, alta=1.50, hondo=0.26),
    "placa": dict(base=0.34, medio=0.92, alta=1.36, hondo=0.17),
    "ram": dict(base=0.34, medio=0.98, ganchos=[1.50, 1.78]),
    "frio": dict(base=0.34, medio=0.98, alta=1.50, hondo=0.34),
    "gpu": dict(base=0.34, medio=0.98, alta=1.56, hondo=0.30),
    "disco": dict(base=0.34, medio=0.98, ganchos=[1.50, 1.80]),
    "fuente": dict(base=0.34, medio=0.98, alta=1.50, hondo=0.34),
    "gabinete": dict(base=0.12, medio=0.66),
}
G = 0.012  # aire entre cajas
cat = lambda p: next(c for c, L in SURTIDO.items() if p in L)
caja = lambda p: CAJA.get(p) or CAJA[cat(p)]
ancho_puesto = lambda c: (PLANO["modulo"]["ancho"] - 0.08) / len(SURTIDO[c])
centro = lambda c, i: (i - (len(SURTIDO[c]) - 1) / 2) * ancho_puesto(c)


def reparto():
    """({producto, tipo, u, y, d, g}, muebles auxiliares). u: a lo ancho, de izquierda a derecha; d: del fondo hacia el pasillo."""
    L, aux = [], []
    r = np.random.default_rng(12)

    def fila(p, u, y, d, n, alto=1, hondo=1, medidas=None):
        w, h, f = medidas or caja(p)
        for k in range(hondo):
            for j in range(alto):
                for i in range(n):
                    L.append(
                        dict(
                            p=p,
                            t="caja",
                            u=u + (i - (n - 1) / 2) * (w + G) + r.normal(0, 0.0015),
                            y=y + j * h,
                            d=d - k * (f + 0.011) + r.normal(0, 0.002),
                            g=r.normal(0, 0.012),
                        )
                    )

    pon = lambda p, u, y, d, g=0.0: L.append(dict(p=p, t="muestra", u=u, y=y, d=d, g=g))
    bloque = lambda u, y, d, w, h, f, m="tablero": aux.append(dict(m=m, u=u, y=y, d=d, w=w, h=h, f=f))
    for c, P in SURTIDO.items():
        M = MUEBLE[c]
        b, m, a = M["base"], M["medio"], M.get("alta")
        for i, p in enumerate(P):
            u = centro(c, i)
            w, h, f = caja(p)
            if c == "cpu":
                bloque(u, m, 0.13, 0.50, 0.10, 0.20)
                fila(p, u, m + 0.10, 0.19, 4, 1, 2)
                bloque(u, m, 0.345, 0.10, 0.050, 0.085, "negro")
                pon(p, u, m + 0.050, 0.345)
                fila(p, u, a, 0.20, 4, 1, 2)
                fila(p, u, b, 0.44, 4, 2, 2)
            elif c == "placa":
                pon(p, u, a + 0.001, 0.105)
                n = 1 if w > 0.3 else 2
                fila(p, u, m, 0.40, n, 1, 2)
                fila(p, u, b, 0.43, n, 2 if h < 0.25 else 1, 2)
            elif c == "ram":
                bloque(u, m, 0.13, 0.50, 0.10, 0.20)
                fila(p, u, m + 0.10, 0.20, 3, 1, 2)
                bloque(u, m, 0.35, 0.17, 0.030, 0.095, "negro")
                pon(p, u, m + 0.030, 0.35)
                fila(p, u, b, 0.46, 3, 4, 2)
                for y in M["ganchos"]:
                    [fila(p, u + s * 0.148, y - h - 0.012, 0.115, 1, 1, 2) for s in (-1, 1)]
            elif c == "disco":
                bloque(u, m, 0.13, 0.70, 0.10, 0.20)
                n = 5 if w > 0.11 else 6
                fila(p, u, m + 0.10, 0.20, n, 1, 2)
                bloque(u, m, 0.35, 0.12, 0.035, 0.075, "negro")
                pon(p, u, m + 0.035, 0.35)
                fila(p, u, b, 0.46, n, 3, 2)
                for y in M["ganchos"]:
                    [fila(p, u + s * 0.185, y - h - 0.012, 0.10, 1, 1, 2) for s in (-1.5, -0.5, 0.5, 1.5)]
            elif c == "frio":
                if p == "frio-baja":
                    pon(p, u - 0.20, m, 0.32)
                    fila(p, u + 0.15, m, 0.34, 2, 2, 2)
                    fila(p, u, a, 0.25, 5, 2, 2)
                    fila(p, u, b, 0.43, 5, 3, 2)
                elif p == "frio-torre":
                    pon(p, u - 0.20, m, 0.32)
                    fila(p, u + 0.15, m, 0.35, 2, 1, 2)
                    fila(p, u, a, 0.26, 5, 1, 2)
                    fila(p, u, b, 0.44, 5, 2, 2)
                else:
                    bloque(u, m, 0.12, 0.74, 0.13, 0.23)
                    fila(p, u, m + 0.13, 0.123, 2)
                    pon(p, u, m, 0.345)
                    fila(p, u, a, 0.20, 2, 2)
                    fila(p, u, b, 0.38, 2, 2, 1)
            elif c == "gpu":
                n = 2 if w < 0.27 else 1
                bloque(u, m, 0.10, 0.54, 0.13, 0.15)
                fila(p, u, m + 0.13, 0.11, n)
                bloque(u, m, 0.335, 0.10, 0.035, 0.07, "negro")
                pon(p, u, m + 0.035, 0.335)
                fila(p, u, a, 0.20, n, 1, 2)
                fila(p, u, b, 0.43, n, 2, 2)
            elif c == "fuente":
                pon(p, u - 0.15, m, 0.31)
                fila(p, u + 0.15, m, 0.32, 1, 2)
                fila(p, u, a, 0.21, 2, 2 if h < 0.12 else 1)
                fila(p, u, b, 0.37, 2, 3, 1)
            else:
                pon(p, u, m, 0.25 if p == "gabinete-xl" else 0.265)
                fila(p, u, b, 0.50 - f / 2 + (0.02 if p == "gabinete-xl" else 0), 1)
    return L, aux


def mundo(c, u, d):
    """(x, z, giro) del punto (u, d) del módulo de la categoría c."""
    m = next(q for q in PLANO["modulos"] if q["id"] == c)
    s = PLANO["sala"]
    return (m["x"] + u, s["z0"] + d, 0.0) if m["lado"] == "n" else (m["x"] - u, s["z1"] - d, np.pi)


def puestos():
    """Todo lo que se puede tocar, ya en el mundo: [producto, tipo, x, y, z, giro]."""
    S = []
    for q in reparto()[0]:
        x, z, g = mundo(cat(q["p"]), q["u"], q["d"])
        S.append(
            [
                q["p"],
                q["t"],
                round(float(x), 4),
                round(float(q["y"]), 4),
                round(float(z), 4),
                round(float(g + q["g"]), 4),
            ]
        )
    return S


if __name__ == "__main__":
    S = puestos()
    ids = [p for L in SURTIDO.values() for p in L]
    json.dump(dict(cajas={p: caja(p) for p in ids}, puestos=S), open(sys.argv[1], "w"), separators=(",", ":"))
    print(
        len(S),
        "piezas en los estantes:",
        sum(q[1] == "caja" for q in S),
        "cajas y",
        sum(q[1] == "muestra" for q in S),
        "muestras",
    )
    H = json.load(open(sys.argv[2])) if len(sys.argv) > 2 else {}
    for c in SURTIDO:  # nada se sale de su repisa ni pisa a la de arriba
        M = MUEBLE[c]
        q = [k for k in reparto()[0] if cat(k["p"]) == c]
        for k in q:
            w, h, f = caja(k["p"]) if k["t"] == "caja" else H.get(k["p"], {}).get("medida", (0, 0, 0))
            cima = k["y"] + h
            techo = (
                min(
                    [
                        y
                        for y in (M["medio"], M.get("alta") or 9, 2.02)
                        if y > k["y"] + 1e-6 and not (k["y"] >= M["medio"] and y == M["medio"])
                    ]
                    or [2.02]
                )
                - 0.02
            )
            borde = (
                M.get("hondo", 0.5)
                if M.get("alta") and k["y"] >= M["alta"] - 1e-6
                else (0.52 if k["y"] < M["medio"] - 1e-6 else 0.48)
            )
            if (
                cima > techo + 1e-6
                or k["d"] + f / 2 > borde + 0.012
                or k["d"] - f / 2 < -0.002
                or abs(k["u"]) + w / 2 > PLANO["modulo"]["ancho"] / 2 - 0.02
            ):
                print(
                    "  revisar",
                    c,
                    k["p"],
                    k["t"],
                    "cima",
                    round(cima, 3),
                    "techo",
                    round(techo, 3),
                    "fondo",
                    round(k["d"] - f / 2, 3),
                    round(k["d"] + f / 2, 3),
                    "de",
                    borde,
                    "u",
                    round(abs(k["u"]) + w / 2, 3),
                )
