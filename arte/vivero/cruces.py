"""Busca lo que se atraviesa en el vivero: hojas dentro de un muro, de una mesa o de la maceta vecina.
python cruces.py carpeta_plantas entorno.glb entorno.json [mínimo]   ->  una línea por cruce, del peor al más leve"""

import json, os, sys

AQ = os.path.dirname(os.path.abspath(__file__))
sys.path[:0] = [AQ, os.path.join(AQ, "..", "comun")]
import numpy as np
import bpy
from mathutils.bvhtree import BVHTree
from atlas_plantas import SITIO
from entorno import PLANO, ristra, siembra
from malla import leer_glb
from plantas import R_

TRONCO = {"platano": 0.9, "palmera": 0.9}  # hasta qué alto su tallo cuenta como sólido
MACETA = ("barro", "ceramica", "plastico", "chulucanas", "mimbre")
SOLIDO = {"tinaja", "torito", "maceta_chulucanas", "maceta_barro", "sustrato", "regadera", "totora", "caballito"}
SOLIDO |= {"clarin", "tela_kene", "chaquitaclla", "maceta_vivero"}
SUELO = {"huerto", "bancal"}  # lo que se siembra entra en la tierra


def unidades():
    """Las macetas de las mesas: la misma cuenta que plano.ts."""
    s = 41

    def azar():
        nonlocal s
        s = s * 16807 % 2147483647
        return s / 2147483647

    for p in PLANO["puestos"]:
        m = next(q for q in PLANO["mesas"] if q["id"] == p["mesa"])
        recto = p["producto"] == "sustrato"
        for j in range(p["nz"]):
            for i in range(p["nx"]):
                x = m["x"] + p["dx"] + (i - (p["nx"] - 1) / 2) * p["sx"] + (0 if recto else (azar() - 0.5) * 0.016)
                z = m["z"] + (j - (p["nz"] - 1) / 2) * p["sz"] + (0 if recto else (azar() - 0.5) * 0.016)
                if recto:
                    g = (azar() - 0.5) * 0.16 + (np.pi if m["frentes"][0] == "n" else 0)
                elif p["producto"] == "regadera":
                    g = -1.9 + azar() * 0.7
                else:
                    g = azar() * np.pi * 2
                yield p["producto"], 1 + (i + j) % 2, x, m["alto"] + m.get("manta", 0) + 0.002, z, g, 1, 0


class Planta:
    """Una malla y qué parte de ella es maceta."""

    hechas = {}

    def __new__(cls, n, v):
        if (n, v) not in cls.hechas:
            o = super().__new__(cls)
            P, _, T, _, I = leer_glb(f"{PL}/{n}_1.glb")[f"{n}_{v}"]
            o.P, o.I = np.asarray(P, float), np.asarray(I)
            c = np.asarray(T)[o.I].mean(1)
            dura = np.zeros(len(o.I), bool)
            for k in (*MACETA, "tallo") if n in TRONCO else MACETA:
                u0, v0, u1, v1 = R_[k]
                q = (
                    (c[:, 0] > min(u0, u1))
                    & (c[:, 0] < max(u0, u1))
                    & (c[:, 1] > min(v0, v1))
                    & (c[:, 1] < max(v0, v1))
                )
                dura |= q if k in MACETA else q & (o.P[o.I].mean(1)[:, 1] < TRONCO[n])
            o.dura = dura if n not in SOLIDO else np.ones(len(o.I), bool)
            cls.hechas[n, v] = o
        return cls.hechas[n, v]


def pon(o, x, y, z, g, e, w):
    P = o.P
    if w:
        c, s = np.cos(w), np.sin(w)
        P = np.stack([P[:, 0] * c - P[:, 1] * s, P[:, 0] * s + P[:, 1] * c, P[:, 2]], 1)
    c, s = np.cos(g), np.sin(g)
    return np.stack([P[:, 0] * c + P[:, 2] * s, P[:, 1], -P[:, 0] * s + P[:, 2] * c], 1) * e + (x, y, z)


def aprieta(P):
    """Las hojas se aprietan contra los muros: la misma cuenta que el sombreador (materiales.ts, APRETAR)."""
    for e, tope, s in (
        (0, PLANO["sala"]["x1"] - 0.1, 1),
        (2, PLANO["sala"]["z1"] - 0.105, 1),
        (2, PLANO["sala"]["z1"] - 0.105, -1),
    ):
        q = np.maximum(P[:, e] * s - tope + 0.15, 0)
        P[:, e] -= s * (q - 0.15 * (1 - np.exp(-q / 0.15)))
    return P


arbol = lambda P, I: BVHTree.FromPolygons(P.tolist(), I.tolist()) if len(I) else None


def cosas(plantado):
    for q in unidades():
        yield ("mesa", *q)
    for a, y in zip(PLANO["decoracion"], plantado):
        posado = 0.002 if "y" in a else 0
        yield "adorno", a["planta"], a["var"], a["x"], y + posado, a["z"], a["giro"], a["escala"], a.get("vuelco", 0)
    for q in siembra():
        yield ("andén", *q, 0)
    for q in ristra():
        yield ("ristra", *q, -np.pi / 2)
    for c in PLANO["colgantes"]:
        yield "colgante", c["planta"], 1, c["x"], c["y"], c["z"], 0, 1, 0


def cruza(P, I, A, solo=None):
    """Triángulos de la planta que cortan el árbol A y dónde."""
    if solo is not None:
        I = I[solo]
    a = arbol(P, I)
    if a is None or A is None:
        return 0, None
    t = sorted({i for i, _ in a.overlap(A)})
    return len(t), P[I[t]].mean((0, 1)) if t else None


if __name__ == "__main__":
    PL, sala, info = sys.argv[1:4]
    minimo = int(sys.argv[4]) if len(sys.argv) > 4 else 6
    G = {k: arbol(np.asarray(v[0], float), np.asarray(v[4])) for k, v in leer_glb(sala).items() if k not in SUELO}
    G.pop("rotulos", None)
    L = []
    for q in cosas(json.load(open(info))["plantado"]):
        o = Planta(q[1], q[2])
        P = pon(o, *q[3:])
        if not o.dura.all():
            P = aprieta(P)
        L.append((q, o, P, P.min(0), P.max(0), arbol(P, o.I[o.dura])))
    sal = []
    for q, o, P, *_ in L:
        for k, A in G.items():
            n, c = cruza(P, o.I, A)
            if n >= minimo:
                sal.append((n, q, k, c))
    for i, (q, o, P, a, b, _) in enumerate(L):
        for j, (q2, o2, P2, a2, b2, D) in enumerate(L):
            if i != j and D and (a < b2).all() and (a2 < b).all():
                n, c = cruza(P, o.I, D, ~o.dura if not o.dura.all() else None)
                if n >= minimo and not (o.dura.all() and o2.dura.all() and j < i):
                    sal.append((n, q, f"{q2[1]} ({q2[3]:.2f}, {q2[5]:.2f})", c))
    for n, q, k, c in sorted(sal, key=lambda s: -s[0]):
        print(
            f"{n:5}  {q[0]:8} {q[1]:18} ({q[3]:6.2f}, {q[5]:5.2f})  cruza {k:26} cerca de ({c[0]:.2f} {c[1]:.2f} {c[2]:.2f})"
        )
    print(len(L), "cosas,", len(sal), "cruces")
