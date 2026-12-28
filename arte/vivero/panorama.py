"""Lo que se ve alrededor de cada chacra, en 360 grados: relieve modelado, árboles de verdad y cielo. Va de -8 a 46 grados sobre el horizonte.
python panorama.py salida carpeta_tex costa|sierra|selva [ancho]     u = 0.5 mira a +x y gira hacia +z, como el sombreador de la chacra"""

import os, sys, json

AQ = os.path.dirname(os.path.abspath(__file__))
sys.path[:0] = [AQ, os.path.join(AQ, "..", "comun")]
import numpy as np, bpy
from bl import *
from malla import vec, unit
from ruido import azar, espectral, suave
from scipy.ndimage import map_coordinates
from PIL import Image
import chacra as C

ABAJO, ARRIBA = -8, 46
sal, tex, REG = sys.argv[1:4]
AN = int(sys.argv[4]) if len(sys.argv) > 4 else 4096
SOL = unit(vec(*json.load(open(os.path.join(AQ, "../../vivero/src/datos/plano.json"), encoding="utf8"))["sol"]))
R = dict(
    costa=dict(bruma=(0.66, 0.70, 0.72), lejos=2600, cielo=((0.80, 0.83, 0.84), (0.42, 0.58, 0.74)), sol=3.0, amb=1.05),
    sierra=dict(bruma=(0.56, 0.70, 0.86), lejos=9000, cielo=((0.72, 0.84, 0.95), (0.10, 0.28, 0.66)), sol=4.2, amb=0.85),
    selva=dict(bruma=(0.66, 0.77, 0.82), lejos=2300, cielo=((0.80, 0.88, 0.92), (0.22, 0.46, 0.76)), sol=6.2, amb=1.7),
)[REG]
_r = {k: espectral(1024, 1024, b, s) for k, b, s in (("liso", 5.2, 3), ("medio", 3.9, 8), ("rudo", 3.0, 15))}


def ru(k, x, z, esc, mx=0.0):
    """Ruido continuo: esc es lo que mide el mosaico en metros."""
    return map_coordinates(_r[k], [(z / esc + mx) % 1 * 1024, (x / esc + mx * 1.7) % 1 * 1024], order=1, mode="grid-wrap")


def crestas(x, z, esc, mx=0.0, capas=6):
    """Cerros con filos y quebradas (0 a 1): capas de lomos agudos que se retuercen, y las finas solo asoman donde ya hay cerro."""
    x, z = x + ru("liso", x, z, esc * 1.6, mx + 0.3) * esc * 0.055, z + ru("liso", x, z, esc * 1.6, mx + 0.7) * esc * 0.055
    s, w, am, tot = 0.0, 1.0, 1.0, 0.0
    for k in range(capas):
        c, q = np.cos(k * 1.1), np.sin(k * 1.1)
        l = (1 - np.abs(np.clip(ru("liso", x * c - z * q, x * q + z * c, esc * 2.05 / 2.07**k, mx + k * 0.171) * 0.75, -1, 1))) ** 2
        s = s + l * am * w
        tot += am
        w = np.clip(l * 1.7, 0, 1)
        am *= 0.47
    return s / tot


def alto(x, z):
    d = np.hypot(x, z)
    a = np.arctan2(z, x)
    if REG == "costa":  # valle plano entre cerros pelados; hacia el oeste (-x) se abre al mar
        mar = suave(0.2, 0.95, -np.cos(a + 0.15))
        h = suave(240, 1500, d) * (crestas(x, z, 1500, 0.2, 4) * 330 + 20 + ru("liso", x, z, 1300, 0.1) * 30) * (1 - 0.93 * mar)
        h += suave(1500, 5200, d) * (crestas(x, z, 3600, 0.4, 4) * 1150) * (1 - mar)
        return h + suave(240, 900, d) * ru("rudo", x, z, 420) * 7 * (1 - mar) - 3 * suave(300, 900, d) * mar
    if REG == "sierra":  # laderas con sembríos y, al fondo, la cordillera
        h = suave(90, 900, d) * (120 + ru("liso", x, z, 2400, 0.33) * 88 + ru("medio", x, z, 900) * 20)
        h += suave(1200, 3800, d) * (200 + crestas(x, z, 2600, 0.15, 5) * 620)
        nev = np.clip(np.cos(a - 0.5) * 0.6 + 0.55, 0.12, 1)
        h += suave(5200, 9500, d) * crestas(x, z, 5600, 0.62, 4) * 3300 * nev
        return h + suave(3000, 8000, d) * ru("rudo", x, z, 2400) * 70
    h = suave(120, 700, d) * (34 + ru("liso", x, z, 1400, 0.7) * 34) + suave(300, 1700, d) * (90 + crestas(x, z, 1900, 0.3, 4) * 560)
    return h


NR, NA = 620, 2000
ra = np.concatenate([np.linspace(0.5, 30, 40), np.geomspace(31, 11500, NR - 40)])
an = np.linspace(0, 2 * np.pi, NA + 1)
X, Z = ra[:, None] * np.cos(an)[None], ra[:, None] * np.sin(an)[None]
Y = alto(X, Z)
Y += 0.05 * ru("rudo", X, Z, 30) * suave(20, 60, ra)[:, None]
P = np.stack([X, Y, Z], -1)
gx = (np.roll(Y[:, :-1], -1, 1) - np.roll(Y[:, :-1], 1, 1)) / (2 * np.pi * ra[:, None] / NA * 2)
gr = np.gradient(Y, axis=0) / np.gradient(ra)[:, None]
pend = np.hypot(gr, np.concatenate([gx, gx[:, :1]], 1))
D = np.hypot(X, Z)
lin = lambda *c: (np.array(c) / 255.0) ** 2.2
mz = lambda a, b, t: a + (b - a) * np.asarray(t)[..., None]
n1, n2, n3 = ru("medio", X, Z, 160), ru("rudo", X, Z, 45), ru("medio", X, Z, 1100, 0.5)
# parcelas: cada una con su cultivo y su rumbo de surcos
r = azar(4)
from scipy.spatial import cKDTree

lado = 5200
pts = r.uniform(-lado, lado, (5200, 2)) * np.array([1, 1])
pts *= (np.linalg.norm(pts, axis=1, keepdims=True) / lado) ** 0.55
d2, ip = cKDTree(pts).query(np.stack([X.ravel(), Z.ravel()], 1), k=2)
borde = ((d2[:, 1] - d2[:, 0]) / (0.018 * D.ravel() + 1.5)).reshape(X.shape)
ip = ip[:, 0].reshape(X.shape)
if REG == "costa":
    cul = np.array([lin(96, 122, 52), lin(122, 142, 64), lin(74, 106, 48), lin(150, 128, 84), lin(138, 148, 78), lin(104, 116, 60)])
    campo = cul[r.integers(0, 6, len(pts))[ip]]
    cerro = mz(lin(156, 134, 108), lin(120, 104, 88), suave(0.15, 0.9, pend + n2 * 0.06))
    cerro = mz(cerro, lin(176, 156, 128), suave(0.3, 1.6, n3))
    cerro = mz(cerro, lin(128, 132, 84), suave(120, 260, Y) * suave(0.2, 1.2, n1 + n3) * 0.65)  # lomas verdes
    col = mz(campo, cerro, suave(3, 16, Y + n1 * 2))
    mar = suave(0.2, 0.95, -np.cos(np.arctan2(Z, X) + 0.15)) * suave(1700, 2300, D)
    col = mz(col, lin(118, 146, 158), mar)
elif REG == "sierra":
    cul = np.array([lin(112, 134, 58), lin(150, 142, 72), lin(84, 116, 52), lin(168, 148, 88), lin(126, 92, 64), lin(132, 148, 66), lin(98, 128, 60)])
    campo = cul[r.integers(0, 7, len(pts))[ip]]
    ichu = mz(lin(132, 130, 74), lin(100, 112, 58), suave(-1, 1, n1 + n3))
    col = mz(campo, ichu, np.clip(suave(130, 330, Y) + suave(0.42, 0.75, pend), 0, 1))
    f = ((Y + n1 * 2.0) / 7.0) % 1  # andenes
    zona = suave(0.1, 0.8, ru("liso", X, Z, 1700, 0.9)) * suave(0.10, 0.22, pend) * (1 - suave(500, 700, Y))
    col = col * (1 - 0.42 * (suave(0.70, 0.80, f) * suave(1.0, 0.92, f) * zona * (1 - suave(900, 2600, D)))[..., None])
    roca = mz(lin(118, 112, 108), lin(92, 88, 90), suave(-0.8, 0.8, n3 + n1))
    col = mz(col, roca, suave(0.75, 1.15, pend + n2 * 0.08) * suave(200, 500, Y))
    alt = suave(1250, 1650, Y + n3 * 120 - pend * 260)
    col = mz(col, roca, suave(850, 1250, Y + n3 * 90))
    col = mz(col, np.array([0.90, 0.93, 0.98]), alt)
else:
    monte = mz(lin(62, 96, 44), lin(40, 76, 36), suave(-1, 1, n1))
    monte = mz(monte, lin(98, 124, 56), suave(0.9, 1.9, n2) * 0.6)
    col = mz(lin(92, 116, 56), monte, suave(28, 60, D))
col = col * (1 + 0.10 * n2[..., None] + 0.08 * n1[..., None])
if REG != "selva":
    rumbo = r.uniform(0, np.pi, len(pts))[ip]
    su = np.sin((X * np.cos(rumbo) + Z * np.sin(rumbo)) * 2 * np.pi / 1.5)
    col = col * (1 + 0.16 * su * suave(170, 60, D) * suave(6, 2, Y))[..., None]
    llano = (Y < (14 if REG == "costa" else 330)) & (borde < 1)
    col = np.where(llano[..., None], mz(col, lin(74, 92, 44), 0.55 * (1 - np.clip(borde, 0, 1))), col)
cerca_ = lin(*{"costa": (150, 126, 92), "sierra": (128, 112, 70), "selva": (120, 104, 62)}[REG])
col = mz(col, cerca_ * (1 + 0.12 * n2[..., None]), suave(44, 27, D))
col = np.clip(col, 0.004, 1)

s = limpiar()
i = np.arange((NR - 1) * (NA + 1)).reshape(NR - 1, NA + 1)[:, :-1].ravel()
I = np.concatenate([np.stack([i, i + 1, i + NA + 1], 1), np.stack([i + 1, i + NA + 2, i + NA + 1], 1)])


def brumoso(m):
    """Lo lejano se pierde en el aire."""
    nt = m.node_tree
    N, E = nt.nodes, nt.links
    sa = N["Material Output"]
    antes = sa.inputs[0].links[0].from_socket
    cd = N.new("ShaderNodeCameraData")
    q = N.new("ShaderNodeMath")
    q.operation = "DIVIDE"
    q.inputs[1].default_value = -R["lejos"]
    E.new(cd.outputs["View Distance"], q.inputs[0])
    e = N.new("ShaderNodeMath")
    e.operation = "EXPONENT"
    E.new(q.outputs[0], e.inputs[0])
    em = N.new("ShaderNodeEmission")
    em.inputs[0].default_value = (*R["bruma"], 1)
    em.inputs[1].default_value = 0.92
    mx = N.new("ShaderNodeMixShader")
    E.new(e.outputs[0], mx.inputs[0])
    E.new(em.outputs[0], mx.inputs[1])
    E.new(antes, mx.inputs[2])
    E.new(mx.outputs[0], sa.inputs[0])
    return m


mt = material_liso("monte", (1, 1, 1), 1.0)
nt = mt.node_tree
b = nt.nodes["Principled BSDF"]
vc = nt.nodes.new("ShaderNodeVertexColor")
vc.layer_name = "tinte"
nt.links.new(vc.outputs[0], b.inputs["Base Color"])
b.inputs["Specular IOR Level"].default_value = 0.1
tx = nt.nodes.new("ShaderNodeTexNoise")
tx.inputs["Scale"].default_value = 0.05
tx.inputs["Detail"].default_value = 9
tc = nt.nodes.new("ShaderNodeTexCoord")
nt.links.new(tc.outputs["Object"], tx.inputs["Vector"])
bu = nt.nodes.new("ShaderNodeBump")
bu.inputs["Strength"].default_value = 0.55
bu.inputs["Distance"].default_value = 5.0 if REG != "selva" else 2.0
nt.links.new(tx.outputs[0], bu.inputs["Height"])
nt.links.new(bu.outputs[0], b.inputs["Normal"])
objeto("suelo", (P.reshape(-1, 3), None, np.zeros((P.size // 3, 2)), col.reshape(-1, 3), I), brumoso(mt))

hojas = brumoso(material_atlas("hojas", tex + "/plantas_albedo.png", tex + "/plantas_nra.png"))
A_ = {k: [] for k in (1, 2, 3)}
for k in A_:
    for d in (1, 2):
        D_ = C.arbol(d, k).datos()
        o = objeto(f"arbol{k}{d}", (D_[0], D_[1], D_[2], D_[3][:, :3], D_[4]), hojas)
        o.location = (0, 0, -5000)
        A_[k].append(o.data)
cuantos = 0


def planta(k, x, z, e, det=None):
    global cuantos
    d = np.hypot(x, z)
    o = bpy.data.objects.new("a", A_[k][int(d > (420 if REG == "selva" else 200)) if det is None else det])
    o.location = (x, -z, float(alto(np.array([x]), np.array([z]))[0]) - 0.1)
    o.rotation_euler = (0, 0, r.uniform(0, 6.28))
    o.scale = (e * r.uniform(0.9, 1.15), e * r.uniform(0.9, 1.15), e * r.uniform(0.85, 1.2))
    s.collection.objects.link(o)
    cuantos += 1


def hilera(k, n, d0, d1, e, paso=3.4):
    """Árboles en fila, como los que separan las parcelas."""
    for _ in range(n):
        a, d, g = r.uniform(0, 6.28), d0 * (d1 / d0) ** r.random(), r.uniform(0, 3.14)
        x, z = d * np.cos(a), d * np.sin(a)
        for q in range(int(r.integers(4, 13))):
            u, v = x + np.cos(g) * q * paso + r.normal(0, 0.4), z + np.sin(g) * q * paso + r.normal(0, 0.4)
            if np.hypot(u, v) > d0 * 0.85:
                planta(k, u, v, e * r.uniform(0.8, 1.2))


if REG == "costa":
    hilera(2, 46, 55, 700, 1.25, 4.2)
    hilera(1, 14, 90, 700, 1.1)
elif REG == "sierra":
    hilera(1, 74, 50, 900, 1.5, 3.0)
    hilera(2, 26, 55, 600, 0.9, 4.0)
else:
    for _ in range(5200):
        a = r.uniform(0, 6.28)
        d0 = 92 + 28 * np.sin(a * 2 + 0.6) + 14 * np.sin(a * 5)  # el claro no es redondo: por unos lados el monte está cerca y por otros se ve la loma
        d = d0 * (620 / d0) ** (r.random() ** 0.9)
        planta(3 if r.random() < 0.8 else 2, d * np.cos(a), d * np.sin(a), r.uniform(0.75, 1.5))
if REG != "selva":  # casas
    pared = brumoso(material_liso("pared", lin(196, 168, 128) if REG == "sierra" else lin(206, 196, 176), 0.95))
    techo = brumoso(material_liso("techo", lin(150, 74, 48) if REG == "sierra" else lin(170, 150, 120), 0.95))
    for _ in range(26 if REG == "sierra" else 12):
        a, d = r.uniform(0, 6.28), 90 * 9 ** r.random()
        x, z = d * np.cos(a), d * np.sin(a)
        y = float(alto(np.array([x]), np.array([z]))[0])
        L_, W_, H_ = r.uniform(6, 11), r.uniform(4, 6), r.uniform(2.6, 4.8)
        g = r.uniform(0, 3.14)
        for m_, V, F in (
            (pared, [(-1, 0, -1), (1, 0, -1), (1, 0, 1), (-1, 0, 1), (-1, 1, -1), (1, 1, -1), (1, 1, 1), (-1, 1, 1)], [(0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)]),
            (techo, [(-1.1, 0.96, -1.2), (1.1, 0.96, -1.2), (1.1, 0.96, 1.2), (-1.1, 0.96, 1.2), (-1.1, 1.42 if REG == "sierra" else 1.02, 0), (1.1, 1.42 if REG == "sierra" else 1.02, 0)], [(0, 1, 5, 4), (2, 3, 4, 5), (0, 4, 3), (1, 2, 5)]),
        ):
            V = np.array(V, float) * [L_ / 2, H_, W_ / 2]
            cg, sg = np.cos(g), np.sin(g)
            V = np.stack([V[:, 0] * cg - V[:, 2] * sg + x, V[:, 1] + y - 0.3, V[:, 0] * sg + V[:, 2] * cg + z], 1)
            me = bpy.data.meshes.new("casa")
            me.from_pydata([tuple(p) for p in V @ A_BL.T], [], F)
            me.materials.append(m_)
            s.collection.objects.link(bpy.data.objects.new("casa", me))

cielo(tuple(0.55 * np.array(R["cielo"][0]) + 0.45 * np.array(R["cielo"][1])), R["amb"])
sol(SOL, R["sol"], angulo=1.2)
cam = bpy.data.cameras.new("c")
cam.type = "PANO"
for o_ in (cam, getattr(cam, "cycles", None)):
    for k_, v_ in (("panorama_type", "EQUIRECTANGULAR"), ("latitude_min", np.radians(ABAJO)), ("latitude_max", np.radians(ARRIBA))):
        if o_ is not None and hasattr(o_, k_):
            setattr(o_, k_, v_)
cam.clip_start, cam.clip_end = 0.5, 30000
oc = bpy.data.objects.new("c", cam)
oc.location = (0, 0, 1.6)
from mathutils import Vector

oc.rotation_euler = Vector((1, 0, 0)).to_track_quat("-Z", "Y").to_euler()  # mira a +x
s.collection.objects.link(oc)
s.camera = oc
AL = round(AN * (ARRIBA - ABAJO) / 360)
os.makedirs(sal, exist_ok=True)
ruta = f"{sal}/_{REG}.png"
render(ruta, AN, AL, int(os.environ.get("MUESTRAS", 40)), "Standard", 0.0, 3, True)
im = np.asarray(Image.open(ruta).convert("RGBA")).astype("f4") / 255
# cielo: degradado, resplandor del sol y nubes proyectadas en un techo plano
v = np.radians(ARRIBA - (np.arange(AL) + 0.5) / AL * (ARRIBA - ABAJO))[:, None]
u = ((np.arange(AN) + 0.5) / AN - 0.5)[None] * 2 * np.pi
dx, dy, dz = np.cos(v) * np.cos(u), np.broadcast_to(np.sin(v), (AL, AN)), np.cos(v) * np.sin(u)
c0, c1 = (np.array(c) for c in R["cielo"])
k = suave(0.0, 1.0, np.clip(dy / 0.95, 0, 1) ** 0.62)
ci = mz(c0, c1, k)
g = np.clip(-(dx * SOL[0] + dy * SOL[1] + dz * SOL[2]), 0, 1)
ci = ci + np.array([1.0, 0.93, 0.80]) * (0.10 * g**6 + 0.20 * g**40)[..., None]
q = 1 / np.maximum(dy, 0.035)
cx, cz = dx * q, dz * q
nu = ru("medio", cx, cz, 9.0, 0.21) + 0.45 * ru("rudo", cx, cz, 5.0, 0.4)
cub = {"costa": suave(-0.9, 1.6, nu) * 0.72, "sierra": suave(0.55, 1.7, nu) * 0.92, "selva": suave(0.05, 1.3, nu) * 0.90}[REG]
cub = cub * suave(0.02, 0.12, dy)
lz = ru("medio", cx + 0.25, cz + 0.12, 9.0, 0.21) + 0.45 * ru("rudo", cx + 0.25, cz + 0.12, 5.0, 0.4)
nb = mz(np.array([1.0, 0.99, 0.97]), np.array([0.70, 0.74, 0.80]), suave(-0.6, 1.8, 0.7 * lz + 0.5 * nu))
ci = np.clip(mz(ci, nb, cub), 0, 1)
srgb = np.where(ci < 0.0031308, ci * 12.92, 1.055 * np.clip(ci, 1e-9, None) ** (1 / 2.4) - 0.055)
a = im[..., 3:]
Image.fromarray((np.clip(im[..., :3] * a + srgb * (1 - a), 0, 1) * 255 + 0.5).astype("u1")).save(f"{sal}/pano_{REG}.png")
print("listo", REG, AN, AL, "arboles", cuantos)
