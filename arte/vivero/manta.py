"""Manta andina que cae sobre una mesa: simulación de tela en Blender. Guarda la rejilla (filas, columnas, 3) en coordenadas de la mesa (x a lo largo, z hacia el frente).
python manta.py salida.npy ancho fondo alto [frente] [lados]"""

import sys, os

sys.path[:0] = [os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "comun")]
import numpy as np, bpy
from bl import limpiar

sal, an, fo, al = sys.argv[1], *map(float, sys.argv[2:5])
fr = float(sys.argv[5]) if len(sys.argv) > 5 else 0.30
la = float(sys.argv[6]) if len(sys.argv) > 6 else 0.26
h = 0.0225
s = limpiar()
s.gravity = (0, 0, -9.81)
W, D = an + 2 * la, fo + fr
nx, ny = int(round(W / h / 2)) * 2 + 1, int(round(D / h / 2)) * 2 + 1
r = np.random.default_rng(4)
X, Y = np.meshgrid(np.linspace(-W / 2, W / 2, nx), np.linspace(fo / 2, -fo / 2 - fr, ny))
Z = np.full(X.shape, al + 0.03) + 0.004 * np.sin(X * 7) * np.cos(Y * 9) + r.normal(0, 0.0006, X.shape)
Z[:3] = al + 0.010
me = bpy.data.meshes.new("tela")
I = np.arange(nx * ny).reshape(ny, nx)  # y de Blender = -z de three: el frente queda en -y
me.from_pydata(
    np.stack([X, Y, Z], -1).reshape(-1, 3).tolist(),
    [],
    np.stack([I[:-1, :-1], I[1:, :-1], I[1:, 1:], I[:-1, 1:]], -1).reshape(-1, 4).tolist(),
)
o = bpy.data.objects.new("tela", me)
s.collection.objects.link(o)
g = o.vertex_groups.new(name="fijo")
g.add([int(k) for k in I[:3].ravel()], 1.0, "REPLACE")
bpy.ops.mesh.primitive_cube_add(size=1, location=(0, 0, al / 2))
c = bpy.context.object
c.scale = (an, fo, al)
bpy.ops.object.transform_apply(scale=True)
b = c.modifiers.new("b", "BEVEL")
b.width = 0.012
b.segments = 3
c.modifiers.new("col", "COLLISION")
c.collision.thickness_outer = 0.004
c.collision.cloth_friction = 22
bpy.ops.mesh.primitive_plane_add(size=12)
p = bpy.context.object
p.modifiers.new("col", "COLLISION")
p.collision.thickness_outer = 0.004
m = o.modifiers.new("tela", "CLOTH")
q = m.settings
q.quality = 9
q.mass = 0.32
q.tension_stiffness = q.compression_stiffness = 26
q.shear_stiffness = 12
q.bending_stiffness = 1.1
q.tension_damping = q.compression_damping = 12
q.shear_damping = 8
q.bending_damping = 0.9
q.air_damping = 2.0
q.vertex_group_mass = "fijo"
k = m.collision_settings
k.collision_quality = 4
k.distance_min = 0.004
k.use_self_collision = False
m.point_cache.frame_end = 130
s.frame_end = 130
for f in range(1, 131):
    s.frame_set(f)
e = o.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh()
P = np.empty(nx * ny * 3, "f4")
e.vertices.foreach_get("co", P)
P = P.reshape(ny, nx, 3)
P = np.stack([P[..., 0], P[..., 2], -P[..., 1]], -1)
for _ in range(2):
    Q = P.copy()
    Q[1:-1, 1:-1] = P[1:-1, 1:-1] * 0.5 + (P[:-2, 1:-1] + P[2:, 1:-1] + P[1:-1, :-2] + P[1:-1, 2:]) * 0.125
    P = Q
P = P[::2, ::2]
np.save(sal, P)
print(
    "listo",
    P.shape,
    "y",
    P[..., 1].min().round(3),
    P[..., 1].max().round(3),
    "frente",
    P[..., 2].max().round(3),
    "rebasa la mesa",
    (P[..., 1] - al).max().round(4),
)
