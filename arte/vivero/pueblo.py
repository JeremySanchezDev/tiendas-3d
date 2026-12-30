"""Luz del pueblo: el cielo y los rebotes del sol en cada punta de cada cara, con Cycles. python arte/vivero/pueblo.py T
Antes: node herramientas/pueblo.mjs sacar T. Después: node herramientas/pueblo.mjs guardar T."""

import json, math, os, sys
import numpy as np

sys.path.append(os.path.join(os.path.dirname(__file__), "..", "comun"))
import bpy
from mathutils import Vector
from mathutils.bvhtree import BVHTree
from scipy.spatial import cKDTree
from bl import A_BL, cielo, limpiar, material_liso, sol

T = sys.argv[1]
TOPE = 1.5  # el mismo de vivero/src/escena/obra.ts
SOL, CIELO = np.array([1.72, 1.56, 1.30]), (0.34, 0.46, 0.64)
MUESTRAS = int(os.environ.get("MUESTRAS", 192))
aqui = os.path.dirname(__file__)
plano = json.load(open(os.path.join(aqui, "../../vivero/src/datos/plano.json"), encoding="utf8"))

puntas = np.fromfile(f"{T}/pueblo_puntas.u8", "u1").astype(int)
# cada cara se abre en abanico; `i` dice de qué punta sale cada vértice
caras = np.repeat(np.arange(len(puntas)), puntas - 2)
paso = np.concatenate([np.arange(1, p - 1) for p in puntas])
base = np.concatenate([[0], np.cumsum(puntas)[:-1]])
i = np.stack([base[caras], base[caras] + paso, base[caras] + paso + 1], 1)
P = np.fromfile(f"{T}/pueblo_pos.f32", "f4").reshape(-1, 3)[i]
C = np.fromfile(f"{T}/pueblo_col.f32", "f4").reshape(-1, 4)[i][..., :3]
n = len(P)
N = np.cross(P[:, 1] - P[:, 0], P[:, 2] - P[:, 0])
N /= np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-9)


def malla(nombre, V, color=None):
    me = bpy.data.meshes.new(nombre)
    k = len(V)
    me.vertices.add(k * 3)
    me.vertices.foreach_set("co", (V.reshape(-1, 3) @ A_BL.T).astype("f4").ravel())
    me.loops.add(k * 3)
    me.loops.foreach_set("vertex_index", np.arange(k * 3, dtype="i4"))
    me.polygons.add(k)
    me.polygons.foreach_set("loop_start", np.arange(0, k * 3, 3, dtype="i4"))
    me.update(calc_edges=True)
    if color is not None:
        a = me.color_attributes.new("tinte", "FLOAT_COLOR", "CORNER")
        a.data.foreach_set("color", np.concatenate([color.reshape(-1, 3), np.ones((k * 3, 1))], 1).astype("f4").ravel())
    o = bpy.data.objects.new(nombre, me)
    bpy.context.scene.collection.objects.link(o)
    return o


s = limpiar()
m = bpy.data.materials.new("pueblo")
m.use_nodes = True
nt = m.node_tree
b = nt.nodes["Principled BSDF"]
b.inputs["Roughness"].default_value = 1
b.inputs["Specular IOR Level"].default_value = 0
v = nt.nodes.new("ShaderNodeVertexColor")
v.layer_name = "tinte"
nt.links.new(v.outputs[0], b.inputs["Base Color"])

casas = malla("casas", P, C)
casas.data.materials.append(m)
# el pasto alrededor también devuelve luz
q = 200.0
pasto = np.array([[[-q, -0.36, q], [q, -0.36, q], [q, -0.36, -q]], [[-q, -0.36, q], [q, -0.36, -q], [-q, -0.36, -q]]])
malla("pasto", pasto, np.broadcast_to([0.11, 0.17, 0.04], (2, 3, 3))).data.materials.append(m)

# donde se mide: los mismos triángulos, encogidos y un dedo por delante, para no medir dentro de la pieza de al lado
medio = P.mean(1, keepdims=True)
largo = np.linalg.norm(P - medio, axis=2, keepdims=True)
Q = P + (medio - P) * np.clip(0.03 / np.maximum(largo, 1e-6), 0.06, 0.4) + N[:, None] * 0.008
mide = malla("mide", Q)
# liso: Cycles no lee un color por punta mientras escribe otro, y aquí solo importa la luz que llega
mide.data.materials.append(material_liso("mide", (0.8, 0.8, 0.8), 1.0))
for k in ("diffuse", "glossy", "transmission", "volume_scatter", "shadow"):
    setattr(mide, f"visible_{k}", False)
a = mide.data.color_attributes.new("luz", "FLOAT_COLOR", "CORNER")
mide.data.color_attributes.active_color = a

s.cycles.samples = MUESTRAS
s.cycles.use_denoising = False
s.cycles.max_bounces = s.cycles.diffuse_bounces = 4
s.render.bake.target = "VERTEX_COLORS"
s.render.bake.use_pass_color = False
bpy.ops.object.select_all(action="DESELECT")
mide.select_set(True)
bpy.context.view_layer.objects.active = mide


def hornea(directa):
    s.render.bake.use_pass_direct, s.render.bake.use_pass_indirect = directa, True
    bpy.ops.object.bake(type="DIFFUSE")
    q = np.empty(n * 12, "f4")
    mide.data.color_attributes["luz"].data.foreach_get("color", q)
    return q.reshape(n, 3, 4)[..., :3].astype(float)


cielo(CIELO, 1.0)
L = hornea(True)
print("cielo", L.mean((0, 1)), flush=True)
cielo((0, 0, 0), 0.0)
sol(plano["sol"], math.pi, tuple(SOL))
R = hornea(False)
print("rebotes", R.mean((0, 1)), flush=True)
L += R

# las puntas que quedan dentro de un marco o de la teja de al lado no reciben luz: toman la de la más cercana del mismo lado que sí se ve
arbol = BVHTree.FromPolygons((P.reshape(-1, 3)).tolist(), np.arange(n * 3).reshape(-1, 3).tolist())
tapada = np.zeros(n * 3, bool)
for k, (o, d) in enumerate(zip(Q.reshape(-1, 3), np.repeat(N, 3, 0))):
    _, nor, cara, dist = arbol.ray_cast(Vector(o), Vector(d), 0.3)
    if cara is not None and nor.dot(Vector(d)) > 0.05:
        tapada[k] = True
F = np.concatenate([Q.reshape(-1, 3), np.repeat(N, 3, 0) * 3], 1)
lejos, cual = cKDTree(F[~tapada]).query(F[tapada], k=4, distance_upper_bound=1.5, workers=6)
Lp = L.reshape(-1, 3)
vale = np.isfinite(lejos)
w = np.where(vale, 1 / (0.05 + np.where(vale, lejos, 1)), 0)
buenas = np.concatenate([Lp[~tapada], [[0, 0, 0]]])
Lp[tapada] = (buenas[np.where(vale, cual, len(buenas) - 1)] * w[..., None]).sum(1) / np.maximum(w.sum(1), 1e-6)[:, None]
print("tapadas", round(float(tapada.mean()), 3), flush=True)

# de triángulos a caras, y un promedio entre las que se tocan en el mismo plano
clave = np.concatenate([np.round(P.reshape(-1, 3) / 0.004), np.repeat(np.round(N * 6), 3, 0)], 1).astype("i4")
_, junto = np.unique(clave, axis=0, return_inverse=True)
junto = junto.ravel()
peso = np.bincount(junto).astype(float)
W = np.stack([np.bincount(junto, Lp[:, k]) / peso for k in range(3)], 1)[junto]
S = np.zeros((puntas.sum(), 3))
S[i.ravel()] = W
print("medio", S.mean(0), "alto", np.percentile(S, 99), flush=True)
np.round(np.sqrt(np.clip(S / TOPE, 0, 1)) * 255).astype("u1").tofile(f"{T}/pueblo_luz.u8")
