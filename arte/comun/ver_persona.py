"""Fotos de la persona para revisarla. python ver_persona.py persona.glb albedo.png nra.png salida.png "x,y,z,mx,my,mz,fov;otra…" [ancho]"""

import os, sys

sys.path[:0] = [os.path.dirname(os.path.abspath(__file__))]
import numpy as np
from bl import *
from malla import leer_glb
from PIL import Image

glb, alb, nra, sal, cams = sys.argv[1:6]
W = int(sys.argv[6]) if len(sys.argv) > 6 else 520
limpiar()
D = next(iter(leer_glb(glb).values()))
objeto("persona", D[:5], material_atlas("persona", alb, nra, trans=False))
import bpy

bpy.ops.mesh.primitive_plane_add(size=20)
bpy.context.object.data.materials.append(material_liso("suelo", (0.42, 0.42, 0.41), 0.8))
cielo((0.85, 0.92, 1.0), 0.7)
sol((0.42, -0.80, -0.30), 3.6)
F = []
for i, c in enumerate(cams.split(";")):
    q = list(map(float, c.split(",")))
    camara(q[:3], q[3:6], q[6])
    f = sal.replace(".png", f"_{i}.png")
    render(f, W, round(W * 1.5), 20, vista="Standard")
    F.append(Image.open(f).convert("RGB"))
    os.remove(f)
A = Image.new("RGB", (sum(f.width for f in F), F[0].height))
x = 0
for f in F:
    A.paste(f, (x, 0))
    x += f.width
A.save(sal)
