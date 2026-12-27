"""Exporta la tienda y hornea su mapa de luz (cielo, luminarias y todos los rebotes; el sol directo es dinámico en la web) y cuánta luz recibe cada puesto.
python hornear_entorno.py salida tex piezas [N] [muestras]   |   VISTA=ruta.png [CAM=x,y,z,hx,hy,hz,fov;otra…] [ANCHO=1440] [MU=48] para fotos de prueba"""

import json, os, sys, time

AQ = os.path.dirname(os.path.abspath(__file__))
sys.path[:0] = [AQ, os.path.join(AQ, "..", "comun")]
import bpy, numpy as np
from bl import *
from malla import escribir_glb, leer_glb
from PIL import Image

sal, tex, pie = sys.argv[1:4]
N = int(sys.argv[4]) if len(sys.argv) > 4 else 2048
mu = int(sys.argv[5]) if len(sys.argv) > 5 else 128
os.makedirs(sal, exist_ok=True)
t0 = time.time()
VER = "VISTA" in os.environ
from entorno import PLANO, TEX, construir
from estantes import caja as medida, puestos

SOL, CIELO, LED = 5.6, (0.80, 0.90, 1.0), 17.0
TIBIO = (1.0, 0.94, 0.86)
LISOS = {"grafica": 0.62, "tapete": 0.80}
G, vid, luz, rot, nota = construir()
s = limpiar()
uno = lambda D: (*D[:3], np.ones((len(D[0]), 4)), D[4])
escribir_glb(
    f"{sal}/entorno.glb", {**G, "vidrio": uno(vid), "luz": uno(luz), "rotulos": uno(rot)}, {"rotulos": nota["rotulos"]}
)
json.dump(nota, open(f"{sal}/entorno.json", "w"))
for n, g in LISOS.items():
    Image.fromarray(np.full((8, 8, 4), [128, 128, round(g * 255), 255], "u1")).save(f"{tex}/{n}_nra.png")
mats = {
    k: material_atlas(
        k,
        f"{tex}/{TEX.get(k, k)}_albedo.png",
        f"{tex}/{TEX.get(k, k)}_nra.png",
        trans=False,
        metal=0.55 if k == "metal" else 0,
    )
    for k in G
}
edif = [objeto(k, v, mats[k]) for k, v in G.items()]
objeto("luz", uno(luz), material_liso("led", TIBIO, 1, emision=LED))
mr = material_liso("rotulos", (0.80, 0.80, 0.78), 0.6)
objeto("rotulos", uno(rot), mr)
# lo que hay encima de los muebles, para que su sombra quede en ellos
ima = lambda n: f"{tex}/{n}_albedo.png"


def simple(nombre, ruta, rug=0.55, alfa=None):
    m = bpy.data.materials.new(nombre)
    m.use_nodes = True
    nt = m.node_tree
    b = nt.nodes["Principled BSDF"]
    q = nt.nodes.new("ShaderNodeTexImage")
    q.image = imagen(ruta)
    nt.links.new(q.outputs[0], b.inputs["Base Color"])
    b.inputs["Roughness"].default_value = rug
    if alfa:
        nt.links.new(q.outputs["Alpha"], b.inputs[alfa])
    return m


mc = simple("cajas", ima("cajas"), alfa="Roughness")
g2 = "2x" if VER and os.path.exists(f"{tex}/piezas2x_albedo.png") else ""
mp = material_metal("piezas", f"{tex}/piezas{g2}_albedo.png", f"{tex}/piezas{g2}_nra.png")
hechas = {}
CJ = leer_glb(f"{tex}/cajas.glb")


def pieza(n):
    if n not in hechas:
        D = CJ[n] if n.startswith("caja_") else leer_glb(f"{pie}/{n}.glb")[n.split("_")[0]]
        hechas[n] = objeto(n, D, mc if n.startswith("caja_") else mp, (0, -50, 0))
    return hechas[n].data


def pon(n, x, y, z, g):
    o = bpy.data.objects.new(n, pieza(n))
    o.location = (x, -z, y)
    o.rotation_euler = (0, 0, g)
    s.collection.objects.link(o)


PU = puestos()
[pon(f"caja_{p}" if q == "caja" else f"{p}_{1 if VER else 2}", x, y, z, g) for p, q, x, y, z, g in PU]
I_ = PLANO["isla"]
for e in PLANO["equipos"]:
    pon(f"equipo-{e['id']}_{1 if VER else 2}", I_["x"] + 0.05, I_["alto"], I_["z"] + e["dz"], -np.pi / 2)
bpy.ops.mesh.primitive_plane_add(size=160, location=(0, 0, -0.30))
bpy.context.object.data.materials.append(material_liso("calle", (0.36, 0.34, 0.31), 0.9))
cielo(CIELO, 1.0)
so = sol(PLANO["sol"], SOL)
if VER:
    w, mu = int(os.environ.get("ANCHO", 1440)), int(os.environ.get("MU", 48))
    base, ext = os.path.splitext(os.environ["VISTA"])
    L = os.environ.get("CAM", "-6.6,1.62,.3,0,1.05,-.1,66").split(";")
    for i, q in enumerate(L):
        c = list(map(float, q.split(",")))
        camara(c[:3], c[3:6], c[6])
        render(
            f"{base}{i if len(L) > 1 else ''}{ext}",
            w,
            round(w * 0.597),
            mu,
            expo=float(os.environ.get("EXPO", 0)),
            rebotes=7,
        )
    sys.exit()
# sondas: un cuadradito por puesto, delante del producto, y seis en el centro de la sala (lo que ve el mapa de reflejos)
P, U = [], []
L = [
    (np.array((x, y + 0.06, z)) + np.array((np.sin(g), 0, np.cos(g))) * f, np.array((np.sin(g), 0.35, np.cos(g))))
    for (p, q, x, y, z, g), f in zip(
        PU, [0.24 if q == "muestra" else max(0.14, medida(p)[2] / 2 + 0.05) for p, q, *_ in PU]
    )
]
CEN = PLANO.get("sonda", [0, 1.5, 0])
L += [(np.array(CEN, float), v) for v in np.concatenate([np.eye(3), -np.eye(3)])]
nl = int(np.ceil(np.sqrt(len(L))))
NS = nl * 6
for i, (c, n) in enumerate(L):
    n = n / np.linalg.norm(n)
    a = np.cross(n, (0, 1, 0) if abs(n[1]) < 0.9 else (1, 0, 0))
    a /= np.linalg.norm(a)
    b_ = np.cross(n, a)
    P += [c - a * 0.02 - b_ * 0.02, c + a * 0.02 - b_ * 0.02, c + a * 0.02 + b_ * 0.02, c - a * 0.02 + b_ * 0.02]
    cx, cy = i % nl, i // nl
    U += [((cx + u) / nl, (cy + v) / nl) for u, v in ((0, 0), (1, 0), (1, 1), (0, 1))]
P, U = np.array(P), np.array(U)
I = np.concatenate([[[4 * i, 4 * i + 1, 4 * i + 2], [4 * i, 4 * i + 2, 4 * i + 3]] for i in range(len(L))])
ms = material_liso("sonda", (0.5, 0.5, 0.5), 1)
son = objeto("sondas", (P, None, U, None, I), ms)
son.visible_camera = son.visible_diffuse = son.visible_glossy = son.visible_shadow = son.visible_transmission = False


def lienzo(n, lado, ms):
    im = bpy.data.images.new(n, lado, lado, alpha=False, float_buffer=True)
    im.colorspace_settings.name = "Non-Color"
    for m in ms:
        q = m.node_tree.nodes.new("ShaderNodeTexImage")
        q.image = im
        q.select = True
        m.node_tree.nodes.active = q
    return im


im, imS = lienzo("luz", N, mats.values()), lienzo("sondas", NS, [ms])
s.cycles.max_bounces = 7
s.cycles.use_adaptive_sampling = False
b = s.render.bake
b.margin = 4
b.margin_type = "EXTEND"
b.use_clear = True


def hornea(paso, objs, im, uv, muestras):
    for o in bpy.data.objects:
        o.select_set(o in objs)
    bpy.context.view_layer.objects.active = objs[0]
    s.cycles.samples = muestras
    for o in objs:
        o.data.uv_layers.active = o.data.uv_layers[uv]
    b.use_pass_direct, b.use_pass_indirect, b.use_pass_color = paso == "DIRECT", paso == "INDIRECT", False
    bpy.ops.object.bake(type="DIFFUSE", uv_layer=uv)
    n = im.size[0]
    a = np.empty(n * n * 4, "f4")
    im.pixels.foreach_get(a)
    return a.reshape(n, n, 4)[::-1, :, :3].copy()


def entera(*a):
    so.hide_render = True
    c = hornea("DIRECT", *a)
    so.hide_render = False
    return c + hornea("INDIRECT", *a)


S = entera([son], imS, "UV0", 384).reshape(nl, 6, nl, 6, 3)[:, 1:5, :, 1:5].mean((1, 3)).reshape(-1, 3)[: len(L)]
json.dump(
    dict(
        puestos=[[round(float(v), 3) for v in c] for c in S[: len(PU)]],
        centro=[[round(float(v), 3) for v in c] for c in S[len(PU) :]],
    ),
    open(f"{sal}/sondas.json", "w"),
)
print(
    "sondas",
    round(time.time() - t0),
    "s",
    S[: len(PU)].mean(0).round(3),
    "centro",
    S[len(PU) :].round(2).tolist(),
    flush=True,
)
if "SONDAS" in os.environ:
    sys.exit()
L = entera(edif, im, "UV1", mu)
np.save(f"{sal}/luz.npy", L.astype("f4"))
print(
    "horneado",
    N,
    mu,
    round(time.time() - t0),
    "s  media",
    L.mean((0, 1)).round(3),
    "p99",
    np.percentile(L, 99).round(3),
    "max",
    L.max().round(2),
)
