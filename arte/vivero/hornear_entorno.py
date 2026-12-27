"""Exporta el edificio y hornea su mapa de luz (cielo directo + todos los rebotes, sin el sol directo, que en la web es dinámico).
python hornear_entorno.py salida tex [N] [muestras]   |   VISTA=ruta.png [CAM=x,y,z,hx,hy,hz,fov;otra…] [ANCHO=1440] [MU=48] para renders de prueba"""

import sys, os, json, time

AQ = os.path.dirname(os.path.abspath(__file__))
sys.path[:0] = [AQ, os.path.join(AQ, "..", "comun")]
import numpy as np, bpy
from bl import *
from malla import escribir_glb

sal, tex = sys.argv[1:3]
os.environ["TEX"] = tex
from entorno import construir, plantados, siembra, ristra, PLANO, TEX
from hornear_plantas import TODO

N = int(sys.argv[3]) if len(sys.argv) > 3 else 2048
mu = int(sys.argv[4]) if len(sys.argv) > 4 else 96
os.makedirs(sal, exist_ok=True)
t0 = time.time()
G, vid, rot, nota = construir()
s = limpiar()
SOL, CIELO = 5.2, (0.80, 0.90, 1.0)
P, Nn, T, C, I = vid
C4 = np.ones((len(P), 4))
tod = {k: v for k, v in G.items()}
tod["vidrio"] = (P, Nn, T, C4, I)
tod["rotulos"] = (*rot[:3], np.ones((len(rot[0]), 4)), rot[4])
escribir_glb(f"{sal}/entorno.glb", tod, {"rotulos": nota["rotulos"]})
SIN = ("palmera", "platano")  # crecen del suelo, sin maceta
nota["plantado"] = plantados(lambda n: (0.1 if n == "palmera" else 0.07, 0) if n in SIN else TODO[n](2, 1)[1])
json.dump(nota, open(f"{sal}/entorno.json", "w"))
mats = {
    k: material_atlas(k, f"{tex}/{TEX.get(k, k)}_albedo.png", f"{tex}/{TEX.get(k, k)}_nra.png", trans=False) for k in G
}
edif = [objeto(k, v, mats[k]) for k, v in G.items()]
mp = material_atlas("plantas", f"{tex}/plantas_albedo.png", f"{tex}/plantas_nra.png")
hechas = {}


def planta(n, v, pos, giro, esc=1.0, vuelco=0.0):
    k = (n, v)
    if k not in hechas:
        D = TODO[n](2 if "VISTA" not in os.environ else 1, v)[0].datos()
        hechas[k] = objeto(f"{n}_{v}", D, mp, (0, -50, 0))
    o = bpy.data.objects.new(n, hechas[k].data)
    o.location = (pos[0], -pos[2], pos[1])
    o.rotation_euler = (0, -vuelco, giro)
    o.scale = (esc,) * 3
    s.collection.objects.link(o)


r = np.random.default_rng(7)
for p in PLANO["puestos"]:
    m = next(q for q in PLANO["mesas"] if q["id"] == p["mesa"])
    for i in range(p["nx"]):
        for j in range(p["nz"]):
            planta(
                p["producto"],
                1 + (i + j) % 2,
                (
                    m["x"] + p["dx"] + (i - (p["nx"] - 1) / 2) * p["sx"],
                    m["alto"] + m.get("manta", 0),
                    m["z"] + (j - (p["nz"] - 1) / 2) * p["sz"],
                ),
                r.uniform(0, 6.28),
            )
for a, y in zip(PLANO["decoracion"], nota["plantado"]):
    planta(a["planta"], a["var"], (a["x"], y, a["z"]), a["giro"], a["escala"], a.get("vuelco", 0))
for n, v, x, y, z, g, e in siembra():
    planta(n, v, (x, y, z), g, e)
for n, v, x, y, z, g, e in ristra():
    planta(n, v, (x, y, z), g, e, -np.pi / 2)
for c in PLANO["colgantes"]:
    planta(c["planta"], 1, (c["x"], c["y"], c["z"]), 0)
bpy.ops.mesh.primitive_plane_add(size=120, location=(0, 0, -0.25))
bpy.context.object.data.materials.append(material_liso("pasto", (0.10, 0.17, 0.05), 0.9))
cielo(CIELO, 1.0)
so = sol(PLANO["sol"], SOL)
if "VISTA" in os.environ:
    w, mu = int(os.environ.get("ANCHO", 1440)), int(os.environ.get("MU", 48))
    base, ext = os.path.splitext(os.environ["VISTA"])
    L = os.environ.get("CAM", "-9.6,1.62,.3,0,1.05,-.2,62").split(";")
    for i, q in enumerate(L):
        c = list(map(float, q.split(",")))
        camara(c[:3], c[3:6], c[6])
        render(f"{base}{i if len(L) > 1 else ''}{ext}", w, round(w * 0.597), mu, expo=-0.35, rebotes=6)
    sys.exit()
im = bpy.data.images.new("luz", N, N, alpha=False, float_buffer=True)
im.colorspace_settings.name = "Non-Color"
for m in mats.values():
    n = m.node_tree.nodes.new("ShaderNodeTexImage")
    n.image = im
    n.select = True
    m.node_tree.nodes.active = n
for o in bpy.data.objects:
    o.select_set(o in edif)
bpy.context.view_layer.objects.active = edif[0]
for o in edif:
    o.data.uv_layers.active = o.data.uv_layers["UV1"]
s.cycles.samples = mu
s.cycles.max_bounces = 6
s.cycles.use_adaptive_sampling = False
b = s.render.bake
b.margin = 4
b.margin_type = "EXTEND"
b.use_clear = True


def hornea(paso):
    b.use_pass_direct, b.use_pass_indirect, b.use_pass_color = paso == "DIRECT", paso == "INDIRECT", False
    bpy.ops.object.bake(type="DIFFUSE", uv_layer="UV1")
    a = np.empty(N * N * 4, "f4")
    im.pixels.foreach_get(a)
    return a.reshape(N, N, 4)[::-1, :, :3].copy()


so.hide_render = True
cie = hornea("DIRECT")
so.hide_render = False
reb = hornea("INDIRECT")
L = cie + reb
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
