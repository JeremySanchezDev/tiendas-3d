"""Busca lo que se atraviesa en la tienda: una pieza dentro de una caja, de una repisa o de la vecina.
python cruces.py carpeta_piezas cajas.glb entorno.glb [mínimo]   ->  una línea por cruce, del peor al más leve"""

import os, sys

AQ = os.path.dirname(os.path.abspath(__file__))
sys.path[:0] = [AQ, os.path.join(AQ, "..", "comun")]
import numpy as np
import bpy
from mathutils.bvhtree import BVHTree
from estantes import PLANO, puestos
from malla import leer_glb

arbol = lambda P, I: BVHTree.FromPolygons(P.tolist(), I.tolist())
# las cajas que cuelgan llevan una lengüeta arriba: apiladas, queda dentro de la de encima y no se ve
COLGADA = lambda n: n.startswith(("caja_ram", "caja_disco"))


def pon(P, x, y, z, g):
    """En su sitio y un 0,6 % más pequeño: lo que solo se apoya o se roza no cuenta."""
    m = (P.min(0) + P.max(0)) / 2
    P = m + (P - m) * 0.994
    c, s = np.cos(g), np.sin(g)
    return np.stack([P[:, 0] * c + P[:, 2] * s, P[:, 1], -P[:, 0] * s + P[:, 2] * c], 1) + (x, y, z)


if __name__ == "__main__":
    pie, cajas, sala = sys.argv[1:4]
    minimo = int(sys.argv[4]) if len(sys.argv) > 4 else 1
    M = {k: (np.asarray(v[0], float), np.asarray(v[4])) for k, v in leer_glb(cajas).items()}
    I_ = PLANO["isla"]
    Q = [(f"caja_{p}" if t == "caja" else p, x, y, z, g) for p, t, x, y, z, g in puestos()]
    Q += [(f"equipo-{e['id']}", I_["x"] + 0.05, I_["alto"], I_["z"] + e["dz"], -np.pi / 2) for e in PLANO["equipos"]]
    for n in {q[0] for q in Q} - M.keys():
        v = leer_glb(f"{pie}/{n}_1.glb")[n]
        M[n] = np.asarray(v[0], float), np.asarray(v[4])
    G = {k: arbol(np.asarray(v[0], float), np.asarray(v[4])) for k, v in leer_glb(sala).items() if k != "rotulos"}
    L = []
    for q in Q:
        P = pon(M[q[0]][0], *q[1:])
        L.append((q, P, P.min(0), P.max(0), arbol(P, M[q[0]][1])))
    sal = {}  # (qué, con qué) -> [veces, triángulos, dónde]
    for i, (q, P, a, b, A) in enumerate(L):
        cosas = [(k, B) for k, B in G.items()]
        cosas += [(r[0], B) for r, _, c, d, B in L[i + 1 :] if (a < d).all() and (c < b).all()]
        for k, B in cosas:
            if k == q[0] and COLGADA(k):
                continue
            t = sorted({j for j, _ in A.overlap(B)})
            if len(t) >= minimo:
                v = sal.setdefault((q[0], k), [0, 0, None])
                v[0] += 1
                if len(t) > v[1]:
                    v[1:] = len(t), P[M[q[0]][1][t]].mean((0, 1))
    for (q, k), (veces, n, c) in sorted(sal.items(), key=lambda s: -s[1][1]):
        print(f"{n:5}  {q:20} cruza {k:20} {veces:3} veces, la peor cerca de ({c[0]:.2f} {c[1]:.2f} {c[2]:.2f})")
    print(len(L), "cosas,", len(sal), "clases de cruce")
