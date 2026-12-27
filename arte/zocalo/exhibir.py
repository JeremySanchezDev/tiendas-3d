"""Cómo se ve cada producto en el estante: qué partes lleva y en qué pose. Marco: apoyado en y = 0, centrado, de cara a +z (el visitante)."""

import os, sys

AQ = os.path.dirname(os.path.abspath(__file__))
sys.path[:0] = [AQ, os.path.join(AQ, "..", "comun")]
import numpy as np
from kit import Kit, NEGRO, rot
from ver_piezas import construye

Rx, Ry, I3 = lambda a: rot("x", np.radians(a)), lambda a: rot("y", np.radians(a)), np.eye(3)


def equipo(ids, d=1, giro=-30):
    """Una computadora armada, de pie, con el vidrio hacia el visitante: ({"todo": datos, "vidrio": datos}, medidas en mm)."""
    from encaje import armar
    from hornear_piezas import une

    S, Q = armar(ids, d)
    g = next(i for i in ids if i.startswith("rumi"))
    S = S + [(g, "vidrio", Q[g]["vidrio"], I3, (0, 0, 0))]
    G = Ry(giro) @ Rx(90)
    L = [(n, k, G @ np.asarray(R, float), G @ np.asarray(t, float)) for pid, n, k, R, t in S]
    P = np.concatenate([k.m.datos()[0] @ R.T + o for n, k, R, o in L])
    lo, hi = P.min(0), P.max(0)
    m = np.array([(lo[0] + hi[0]) / 2, lo[1], (lo[2] + hi[2]) / 2])
    return {
        q: une([k.datos(R, o - m) for n, k, R, o in L if (n == "vidrio") == (q == "vidrio")])
        for q in ("todo", "vidrio")
    }, hi - lo


# grados que se levanta de atrás la cara que mira arriba, y giro sobre el pie
POSE = {
    "cpu": (38, 0),
    "placa": (74, 0),
    "ram": (0, -24),
    "disco": (52, 0),
    "gpu": (0, 0),
    "fuente": (0, -28),
    "gabinete": (90, -38),
    "wayra-baja": (0, 28),
    "wayra-torre": (0, -52),
    "wayra-agua": (0, 0),
}


def tipo(pid):
    c = pid.split("-")[0]
    return {
        "kuntur": "cpu",
        "puma": "cpu",
        "pacha": "placa",
        "inti": "gpu",
        "qori": "fuente",
        "wayra": "frio",
        "rumi": "gabinete",
    }.get(c) or ("ram" if "-d" in pid else "disco")


def composicion(pid, d=0):
    """[(parte, Kit, giro, traslado en mm)] en el marco del estante. 'vidrio' va aparte."""
    Q = construye(pid, d)
    t = tipo(pid)
    L = []
    pon = lambda n, k, R=I3, o=(0, 0, 0): L.append((n, k, np.asarray(R, float), np.asarray(o, float)))
    if pid == "wayra-agua":  # radiador de pie atrás, bloque adelante, unidos por sus mangueras
        q = np.array([0, 61, -38.0])
        b = np.array([-72, 0, 66.0])
        pon("radiador", Q["radiador"], I3, q)
        [pon("rotor", Q["rotor"], I3, q + np.array(c)) for c, _ in Q["giros"]]
        pon("cuerpo", Q["cuerpo"], I3, b)
        m = Kit(d, 61)
        for s in (-1, 1):
            a = q + [130, 28 * s, -25]
            e = b + [45, 25, 10 * s]
            m.tubo(
                [
                    a,
                    a + [2, 0, -16],
                    a + [26, -4, -34],
                    a + [50 + 6 * s, -14 - 6 * s, -4],
                    a + [52 + 6 * s, -28 - 12 * s, 48],
                    [112 + 6 * s, 30 + 6 * s, 92 + 6 * s],
                    e + [62, 3, 9 + 3 * s],
                    e + [24, 0, 0],
                    e,
                ],
                5.6,
                "tela",
                (0.075, 0.078, 0.085),
                12,
                suave=7,
            )
        pon("mangueras", m)
    elif t == "ram":
        n = 4 if pid.endswith("64") else 2
        [pon("cuerpo", Q["cuerpo"], I3, ((i - (n - 1) / 2) * 9, 0, (i - (n - 1) / 2) * -15)) for i in range(n)]
    else:
        pon("cuerpo", Q["cuerpo"])
        [pon("tapa", k) for k in Q.get("tapas", [])]
        if t == "gabinete":
            pon("cubierta", Q["cubierta"])
            [pon("pci", Q["pci"], I3, c) for c in Q["pcis"]]
            pon("vidrio", Q["vidrio"])
        for c, *_ in Q.get("giros", []):
            pon("rotor", Q["rotor"], I3, c)
            pon("vent", Q["vent"], I3, c) if "vent" in Q else None
    sube, gira = POSE.get(pid) or POSE[t]
    G = Ry(gira) @ Rx(sube)
    L = [(n, k, G @ R, G @ o) for n, k, R, o in L]
    P = np.concatenate([k.m.datos()[0] @ R.T + o for n, k, R, o in L])
    lo, hi = P.min(0), P.max(0)
    m = np.array([(lo[0] + hi[0]) / 2, lo[1], (lo[2] + hi[2]) / 2])
    return [(n, k, R, o - m) for n, k, R, o in L], hi - lo
