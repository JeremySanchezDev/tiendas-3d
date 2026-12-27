"""Hoja de contacto: python ver_plantas.py salida.png tex detalle nombre1 nombre2 ..."""

import sys, os

sys.path[:0] = [os.path.dirname(__file__), os.path.join(os.path.dirname(__file__), "..", "comun")]
import numpy as np, bpy
from bl import *
from plantas import PLANTAS

sal, tex, d, *nom = sys.argv[1:]
nom = nom or list(PLANTAS)
s = limpiar()
mat = material_atlas("plantas", f"{tex}/plantas_albedo.png", f"{tex}/plantas_nra.png")
col = min(4, len(nom))
fil = -(-len(nom) // col)
for i, n in enumerate(nom):
    m, _ = PLANTAS[n](int(d), i + 1)
    P, N, T, C, I = m.datos()
    objeto(n, (P, N, T, C, I), mat, ((i % col - (col - 1) / 2) * 0.72, 0, (i // col - (fil - 1) / 2) * 0.86), 0.6)
bpy.ops.mesh.primitive_plane_add(size=30)
bpy.context.object.data.materials.append(material_liso("piso", (0.42, 0.40, 0.37), 0.8))
cielo((0.75, 0.86, 1), 0.75)
sol((-0.45, -0.8, -0.5), 4.2)
a = col * 0.74
camara((0, 1.5 + fil * 0.55, 2.0 + fil * 0.55), (0, 0.16, 0), 40, orto=a if col > 1 else 0.8)
render(sal, 1500, int(1500 * (fil * 0.62 + 0.22) / a), 40)
