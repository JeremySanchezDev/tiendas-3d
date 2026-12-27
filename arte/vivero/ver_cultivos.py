"""Foto de los cultivos del huerto: python ver_cultivos.py salida.png tex detalle [nombre:semilla ...]"""

import sys, os

sys.path[:0] = [
    os.path.dirname(os.path.abspath(__file__)),
    os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "comun"),
]
import numpy as np, bpy
from bl import *
import cultivos as C
from adornos import PIEZAS

sal, tex, d, *nom = sys.argv[1:]
d = int(d)
nom = nom or [f"{n}:1" for n in C.MATAS]
s = limpiar()
mat = material_atlas("plantas", f"{tex}/plantas_albedo.png", f"{tex}/plantas_nra.png")
cosas = []
for t in nom:
    n, k = (t.split(":") + ["1"])[:2]
    f = C.MATAS.get(n) or C.CANASTAS.get(n) or PIEZAS.get(n) or C.SUELTAS[n][0]
    m = f(d, int(k))
    m = m[0] if isinstance(m, tuple) else m
    D = m.datos()
    D = (D[0], D[1], D[2], D[3][:, :3], D[4])
    cosas.append((t, D, np.ptp(D[0][:, 0]), D[0][:, 1].max(), D[0][:, 1].min()))
an = max(c[2] for c in cosas) * 1.08
al = max(c[3] - min(0, c[4]) for c in cosas)
W = an * len(cosas)
for i, (t, D, *_r) in enumerate(cosas):
    objeto(t, D, mat, ((i - (len(cosas) - 1) / 2) * an, -min(0, _r[2]), 0), 0.4)
bpy.ops.mesh.primitive_plane_add(size=30)
bpy.context.object.data.materials.append(material_liso("piso", (0.30, 0.24, 0.19), 0.9))
cielo((0.75, 0.86, 1), 0.8)
sol((-0.45, -0.8, -0.5), 4.2)
camara((0, al * 0.5 + W * 0.55, W * 1.5), (0, al * 0.44, 0), 40, orto=W * 1.02)
render(sal, 1500, int(1500 * min(1.1, (al * 1.02 + W * 0.16) / W)), 48)
