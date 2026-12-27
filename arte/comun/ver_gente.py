"""Fotos de una persona ya armada, para revisarla. python ver_gente.py nombre carpeta tex salida.png [vistas] [ancho]"""

import os, sys

AQ = os.path.dirname(os.path.abspath(__file__))
sys.path[:0] = [AQ]
import numpy as np, bpy
from PIL import Image
from bl import *

n, car, tex, sal = sys.argv[1:5]
vistas = sys.argv[5].split(",") if len(sys.argv) > 5 else ["frente", "lado", "atras", "busto"]
w = int(sys.argv[6]) if len(sys.argv) > 6 else 400
q = np.load(f"{car}/{n}_armada.npz")
g = [a.split(":") for a in os.environ.get("GESTO", "").split(",") if a]
P = q["P"] + sum(q[f"g_{k}"] * float(v) for k, v in g) if g else q["P"]
alto = P[:, 1].max()
s = limpiar()
m = material_atlas("p", f"{tex}/gente_{n}_albedo.png", f"{tex}/gente_{n}_nra.png", False, False)
b = m.node_tree.nodes["Principled BSDF"]
b.inputs["Subsurface Weight"].default_value = 0.06
b.inputs["Subsurface Radius"].default_value = (0.010, 0.004, 0.002)
im = next(x for x in m.node_tree.nodes if x.type == "TEX_IMAGE" and x.image.colorspace_settings.name != "Non-Color")
m.node_tree.links.new(im.outputs["Alpha"], b.inputs["Alpha"])
s.cycles.transparent_max_bounces = 40
C = np.ones((len(P), 4))
C[:, 3] = q["C"][:, 3]
objeto("p", (P, q["N"], q["UV"], C, q["I"]), m)
bpy.ops.mesh.primitive_plane_add(size=20)
bpy.context.object.data.materials.append(material_liso("suelo", (0.42, 0.42, 0.41), 0.8))
cielo((0.9, 0.94, 1), 0.7)
area((-1.3, 2.6, -2.2), (0, 1.0, 0), (1.2, 1.2), 75)
area((1.8, 1.7, -1.2), (0, 1.0, 0), (1, 1), 24, (0.85, 0.92, 1))
area((0.4, 2.2, 2.2), (0, 1.1, 0), (1, 1), 40)
y = alto
V = dict(
    frente=((0, y * 0.62, -3.3), (0, y * 0.5, 0), 31),
    lado=((-2.5, y * 0.7, -2.1), (0, y * 0.5, 0), 31),
    atras=((0.5, y * 0.7, 3.3), (0, y * 0.5, 0), 31),
    busto=((-0.30, y - 0.12, -1.05), (0, y - 0.20, 0), 30),
    cara=((-0.12, y - 0.13, -0.72), (0, y - 0.135, 0), 22),
    mano=((-0.62, y * 0.62, -0.95), (-0.26, y * 0.55, -0.05), 24),
    pies=((-0.75, 0.42, -0.95), (0, 0.16, -0.03), 32),
    pecho=((0.10, y - 0.26, -0.95), (0, y - 0.33, 0), 30),
    espalda=((-0.35, y - 0.10, 1.15), (0, y - 0.24, 0), 32),
)
fs = []
for i, k in enumerate(vistas):
    p, a, f = V[k]
    camara(p, a, f)
    r = f"{sal[:-4]}_{i}.png"
    render(
        r,
        w,
        int(w * 1.75) if k in ("frente", "lado", "atras") else int(w * 1.75),
        int(os.environ.get("M", 14)),
        vista="Standard",
        expo=-0.1,
    )
    fs.append(Image.open(r).convert("RGB"))
    os.remove(r)
A = Image.new("RGB", (w * len(fs), fs[0].height))
for i, f in enumerate(fs):
    A.paste(f, (w * i, 0))
A.save(sal)
