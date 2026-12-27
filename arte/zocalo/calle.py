"""Lo que se ve por la vitrina: una calle de casonas con portada de piedra, balcones y tejas, y el cerro detrás. Se fotografía de frente (48 x 12 m) y el piso desde arriba (18 x 9 m).
python calle.py tex  ->  calle_albedo.png (3072x768), vereda_albedo.png (1024x512)"""

import os, sys

AQ = os.path.dirname(os.path.abspath(__file__))
sys.path[:0] = [AQ, os.path.join(AQ, "..", "comun")]
import numpy as np
from PIL import Image
from bl import *
from luz import Cartas, MallaLuz
from ruido import azar, espectral, mezcla, suave
from scipy.ndimage import gaussian_filter

tex = sys.argv[1]
X = -16.0
r = azar(21)
lin = lambda h: ((np.array([int(h[i : i + 2], 16) for i in (1, 3, 5)]) / 255 + 0.055) / 1.055) ** 2.4
ca = Cartas()
M = {k: MallaLuz(ca, e, 1) for k, e in dict(muro=2.2, madera=1.0, roca=1.4, teja=0.6, liso=1.0, cerro=30.0).items()}
mu, ma, ro, te, li, ce = M.values()
# u corre hacia la derecha de quien mira desde la tienda (-z); f sale hacia la tienda (+x)
Q = lambda u, y, f=0.0: np.array((X + f, y, -u), float)
caja = lambda m, u, y, f, a, h, g, t=(1, 1, 1), b=0.006: m.caja(Q(u, y, f), (g, h, a), b, t)
MAD, VERDE, ANIL, HIERRO, PIEDRA, OSC = (
    lin("#8A5A34"),
    lin("#3F7A5C"),
    lin("#3A6C9A"),
    lin("#3A3D40"),
    lin("#DDD3BE"),
    lin("#1C1F23"),
)


def hueco(u0, u1, y0, y1, muro, col, puerta=False, marco=PIEDRA, an=0.16):
    """Vano con marco, hojas de madera y su profundidad."""
    c, w, h = (u0 + u1) / 2, u1 - u0, y1 - y0
    [
        caja(
            ro,
            c + s * (w / 2 + an / 2),
            y0 + h / 2 + (an / 2 if not puerta else 0),
            0.03,
            an,
            h + (an if not puerta else 0),
            0.16,
            marco,
        )
        for s in (-1, 1)
    ]
    caja(ro, c, y1 + an / 2, 0.04, w + an * 2, an, 0.20, marco)
    if not puerta:
        caja(ro, c, y0 - 0.05, 0.06, w + an * 2.4, 0.10, 0.26, marco)
    caja(li, c, y0 + h / 2, -0.30, w, h, 0.02, OSC)
    for s in (-1, 1):  # dos hojas con tableros; las ventanas dejan ver el vidrio arriba
        q = c + s * w / 4
        hj = w / 2 - 0.02
        [caja(ma, q + k * (hj / 2 - 0.05), y0 + h / 2, -0.14, 0.10, h, 0.06, col) for k in (-1, 1)]
        n = 4 if puerta else 3
        for i in range(n + 1):
            caja(ma, q, y0 + 0.05 + i * (h - 0.1) / n, -0.14, hj, 0.10, 0.06, col)
        for i in range(n):
            if puerta or i == 0:
                caja(ma, q, y0 + (i + 0.5) * h / n, -0.165, hj - 0.1, h / n - 0.08, 0.03, col * 0.86)
            else:
                caja(li, q, y0 + (i + 0.5) * h / n, -0.17, hj - 0.1, h / n - 0.08, 0.01, lin("#5F7480"))
                caja(ma, q, y0 + (i + 0.5) * h / n, -0.155, 0.03, h / n, 0.03, col)


def balcon(u0, u1, y, col, vol=0.85, techo=False):
    w, c = u1 - u0, (u0 + u1) / 2
    caja(ma, c, y - 0.07, vol / 2, w, 0.14, vol, col)
    n = int(w / 1.1)
    for i in range(n + 1):
        k = u0 + 0.12 + i * (w - 0.24) / n
        caja(ma, k, y - 0.28, vol * 0.36, 0.12, 0.28, vol * 0.72, col * 0.9)
        caja(ma, k, y + 0.5, vol - 0.06, 0.10, 1.0, 0.10, col)
    caja(ma, c, y + 1.02, vol - 0.06, w, 0.08, 0.13, col)
    caja(ma, c, y + 0.12, vol - 0.06, w, 0.07, 0.09, col)
    for k in np.arange(u0 + 0.2, u1 - 0.1, 0.125):
        caja(ma, k, y + 0.56, vol - 0.06, 0.045, 0.86, 0.045, col * 1.06, 0.004)
    for s in (u0 + 0.05, u1 - 0.05):
        caja(ma, s, y + 1.02, vol / 2, 0.08, 0.08, vol, col)
        [caja(ma, s, y + 0.56, k, 0.04, 0.9, 0.04, col) for k in np.arange(0.12, vol - 0.1, 0.14)]
    if techo:
        [caja(ma, k, y + 1.75, vol - 0.06, 0.10, 1.45, 0.10, col) for k in np.linspace(u0 + 0.06, u1 - 0.06, n + 1)]
        tejado(u0 - 0.15, u1 + 0.15, y + 2.42, 1.25, 0.42, vol + 0.25)


def tejado(u0, u1, y, fondo, alto, vuelo=0.65):
    """Faldón de teja: cada teja es media caña que monta sobre la de abajo."""
    L = np.hypot(fondo, alto)
    d = np.array((-fondo / L, alto / L))
    nf = max(2, round(L / 0.36))
    nc = round((u1 - u0) / 0.215)
    a = np.linspace(0, np.pi, 6)
    caja(ma, (u0 + u1) / 2, y - 0.07, vuelo - 0.30, u1 - u0, 0.10, 0.60, MAD * 0.8)
    for i in range(nc):
        u = u0 + (i + 0.5) * (u1 - u0) / nc
        for j in range(nf):
            s0, s1 = j * L / nf - 0.04, (j + 1) * L / nf + 0.03
            t = lin(["#A9583A", "#9A5238", "#B56C49", "#7F4631", "#A8714F"][r.integers(5)]) * r.uniform(0.70, 1.12)
            P = []
            for s, k, e in ((s0, 0.108, 0.030), (s1, 0.092, 0)):
                f, h = vuelo + d[0] * s, y + d[1] * s + e
                P.append(
                    np.stack(
                        [
                            Q(u - k * np.cos(q), h + k * 0.72 * np.sin(q) * d[0] * -1, f + k * 0.72 * np.sin(q) * d[1])
                            for q in a
                        ]
                    )
                )
            te.rejilla(
                np.stack([P[1], P[0]])[:, ::-1],
                np.stack(np.meshgrid(np.linspace(0, 0.4, 6), (0, 0.6)), -1) + r.random(2),
                t,
            )
    P = np.array(
        [
            [Q(u0, y - 0.03, vuelo), Q(u1, y - 0.03, vuelo)],
            [Q(u0, y + alto - 0.03, vuelo - fondo), Q(u1, y + alto - 0.03, vuelo - fondo)],
        ]
    )
    te.rejilla(P, P[..., [2, 1]], lin("#5B2A1A"))
    [caja(ma, k, y - 0.14, vuelo - 0.36, 0.10, 0.12, 0.72, MAD * 0.7) for k in np.arange(u0 + 0.3, u1, 0.62)]


def casa(u0, u1, alto, cal, huecos, zoc=0.75, tzoc=PIEDRA):
    """huecos: (u0, u1, y0, y1, color, puerta). El muro se arma en tiras para que los vanos sean de verdad."""
    ys = sorted({0, alto, *[h[2] for h in huecos], *[h[3] for h in huecos]})
    for a, b in zip(ys[:-1], ys[1:]):
        x = u0
        vanos = sorted((h[0], h[1]) for h in huecos if h[2] < b - 1e-6 and h[3] > a + 1e-6)
        for p, q in [*vanos, (u1, u1)]:
            if p - x > 0.01:
                caja(mu, (x + p) / 2, (a + b) / 2, -0.2, p - x, b - a, 0.4, cal, 0)
            x = q
    for h in huecos:
        hueco(*h[:4], cal, h[4], h[5])
    x = u0
    for p, q in [*sorted((h[0] - 0.16, h[1] + 0.16) for h in huecos if h[5] and h[2] == 0), (u1, u1)]:
        caja(ro, (x + p) / 2, zoc / 2, 0.02, p - x, zoc, 0.10, tzoc * 0.92)
        x = q


b1, b2, b3 = lin("#F3EFE6"), lin("#EADCC0"), lin("#F0E9DA")
casa(
    -25,
    -15.6,
    6.0,
    b1,
    [
        (-23.6, -22.4, 0, 2.5, ANIL, True),
        (-20.6, -19.5, 1.0, 2.5, ANIL, False),
        (-17.8, -16.7, 0, 2.5, ANIL, True),
        (-23.5, -22.5, 3.5, 5.3, ANIL, True),
        (-20.6, -19.6, 3.5, 5.3, ANIL, True),
        (-17.7, -16.8, 3.5, 5.3, ANIL, True),
    ],
    tzoc=lin("#5E7F9E"),
)
balcon(-21.6, -18.6, 3.45, ANIL)
tejado(-25.2, -15.4, 6.05, 4.2, 2.2)
casa(
    -15.6,
    -8.2,
    5.2,
    b2,
    [
        (-14.6, -13.3, 0, 2.6, VERDE, True),
        (-11.6, -10.2, 0.9, 2.4, VERDE, False),
        (-14.4, -13.5, 3.2, 4.6, VERDE, False),
        (-11.4, -10.4, 3.2, 4.6, VERDE, False),
    ],
)
tejado(-15.7, -8.1, 5.25, 4.0, 1.9)
casa(
    -8.2,
    4.4,
    6.9,
    b1,
    [
        (-3.5, -0.7, 0, 3.4, MAD, True),
        (-7.2, -6.0, 1.0, 2.9, MAD, False),
        (1.6, 2.8, 1.0, 2.9, MAD, False),
        (-7.1, -6.1, 4.2, 6.2, MAD, True),
        (-2.6, -1.6, 4.2, 6.2, MAD, True),
        (1.7, 2.7, 4.2, 6.2, MAD, True),
    ],
    0.9,
)
for s in (-1, 1):
    caja(ro, -2.1 + s * 1.86, 1.9, 0.16, 0.46, 3.8, 0.34, PIEDRA * 1.06, 0.02)
    caja(ro, -2.1 + s * 1.86, 0.35, 0.20, 0.58, 0.70, 0.42, PIEDRA, 0.02)
    caja(ro, -2.1 + s * 1.86, 3.42, 0.20, 0.58, 0.16, 0.42, PIEDRA, 0.02)
    [
        caja(ro, -2.1 + s * 1.86, y, 0.345, 0.22, 0.22, 0.04, PIEDRA * 0.8, 0.01) for y in np.arange(1.0, 3.2, 0.42)
    ]  # portada labrada
caja(ro, -2.1, 3.72, 0.20, 4.4, 0.30, 0.44, PIEDRA * 1.05, 0.02)
caja(ro, -2.1, 3.94, 0.28, 4.7, 0.14, 0.60, PIEDRA * 1.08, 0.02)
caja(ro, -2.1, 3.42, 0.24, 0.42, 0.56, 0.36, PIEDRA * 0.95, 0.03)
balcon(-8.0, -5.2, 4.12, MAD)
balcon(0.8, 3.6, 4.12, MAD)
tejado(-8.4, 4.6, 6.95, 4.6, 2.4, 0.8)
casa(
    4.4,
    12.4,
    5.6,
    b3,
    [
        (5.6, 7.0, 0, 2.6, MAD, True),
        (8.3, 9.7, 0, 2.6, VERDE, True),
        (10.8, 11.8, 1.0, 2.5, MAD, False),
        (5.8, 6.8, 3.4, 5.0, MAD, True),
        (8.5, 9.5, 3.4, 5.0, MAD, True),
        (10.8, 11.7, 3.5, 4.9, MAD, False),
    ],
)
balcon(5.0, 10.3, 3.35, MAD, 0.95, True)
tejado(4.2, 12.6, 5.95, 4.2, 2.1)
casa(
    12.4,
    25,
    6.3,
    b1,
    [
        (13.8, 15.2, 0, 2.7, lin("#7A3A22"), True),
        (17.0, 18.2, 1.0, 2.6, lin("#7A3A22"), False),
        (20.0, 21.4, 0, 2.7, lin("#7A3A22"), True),
        (22.8, 23.8, 1.0, 2.6, lin("#7A3A22"), False),
        (14.0, 15.0, 3.7, 5.6, MAD, True),
        (17.1, 18.1, 3.7, 5.6, MAD, True),
        (20.2, 21.2, 3.7, 5.6, MAD, True),
    ],
)
balcon(13.3, 15.7, 3.62, HIERRO, 0.7)
balcon(16.4, 18.8, 3.62, HIERRO, 0.7)
balcon(19.5, 21.9, 3.62, HIERRO, 0.7)
tejado(12.2, 25.2, 6.35, 4.4, 2.3)
for u in (-9.4, 5.0, 16.0):  # faroles de pared
    caja(li, u, 3.05, 0.30, 0.04, 0.04, 0.60, HIERRO)
    caja(li, u, 2.72, 0.58, 0.20, 0.34, 0.20, lin("#F4E3B0"), 0.01)
    [caja(li, u + a * 0.10, 2.72, 0.58 + b_ * 0.10, 0.025, 0.38, 0.025, HIERRO) for a in (-1, 1) for b_ in (-1, 1)]
    caja(li, u, 2.94, 0.58, 0.27, 0.05, 0.27, HIERRO, 0.01)
for u, g in ((-15.0, 1.0), (4.0, 1.1), (12.8, 0.9)):  # macetas con geranios junto a las puertas
    caja(te, u, 0.22 * g, 0.55, 0.42 * g, 0.44 * g, 0.42 * g, lin("#A8512F"), 0.03)
    for i in range(130):
        a, b_, c_ = r.normal(0, 0.17, 3) * g
        caja(
            li,
            u + a,
            0.74 * g + b_,
            0.55 + c_,
            0.07,
            0.05,
            0.07,
            lin("#C8283C") if r.random() < 0.30 else lin("#3F7A38") * r.uniform(0.6, 1.3),
            0,
        )
# vereda alta, calle empedrada y vereda de la tienda; el cerro con sus casitas detrás de los techos
caja(ro, 0, 0.07, 1.0, 60, 0.16, 2.0, PIEDRA * 0.95, 0.01)
caja(ro, 0, 0.05, 8.2, 60, 0.12, 1.7, PIEDRA * 0.95, 0.01)
gu, gy = np.meshgrid(np.linspace(-60, 60, 120), np.linspace(0, 1, 40))
al = (
    6.2
    + 4.2 * np.exp(-(((gu + 11) / 10) ** 2))
    + 2.2 * np.exp(-(((gu - 20) / 13) ** 2))
    + espectral(40, 120, 2.6, 5) * 0.35
)
P = np.stack([X - 12 - gy * 40, gy * al, -gu], -1)
ce.rejilla(P, np.stack([gu, gy * 40], -1), (1, 1, 1))
en = lambda u, g: (al[int(g * 39), np.argmin(abs(gu[0] - u))] * g, -12 - g * 40)
for i in range(60):
    u, g = r.uniform(-25, 25), r.uniform(0.60, 0.97)
    y, f = en(u, g)
    w = r.uniform(0.42, 0.85) * (1.35 - 0.5 * g)
    caja(mu, u, y + w * 0.26, f, w, w * 0.62, 0.6, b1 * r.uniform(0.78, 0.98), 0)
    caja(te, u, y + w * 0.62, f, w * 1.14, w * 0.15, 0.8, lin("#96563C") * r.uniform(0.8, 1.1), 0)
for i in range(420):  # arboles: copas de unas bolas verdes
    u, g = r.uniform(-25, 25), r.uniform(0.55, 1.0)
    y, f = en(u, g)
    k = r.uniform(0.12, 0.30)
    q = Q(u, y + k * 0.8, f + 0.5)
    a, b_ = np.meshgrid(np.linspace(0, 2 * np.pi, 9), np.linspace(0, np.pi, 6))
    s_ = 1 + r.normal(0, 0.10, a.shape)
    s_[:, -1] = s_[:, 0]
    li.rejilla(
        (q + np.stack([np.sin(b_) * np.cos(a), np.cos(b_) * 1.35, np.sin(b_) * np.sin(a)], -1) * (k * s_)[..., None])[
            :, ::-1
        ],
        np.stack([a, b_], -1) * 0.1,
        lin(["#3E5E2C", "#4F7034", "#2F4E2A"][r.integers(3)]) * r.uniform(0.7, 1.1),
    )

s = limpiar()
T = lambda n: (f"{tex}/{n}_albedo.png", f"{tex}/{n}_nra.png")
MT = {
    "muro": material_atlas("muro", *T("muro"), trans=False),
    "madera": material_atlas("madera", *T("madera"), trans=False),
    "roca": material_atlas("roca", *T("roca"), trans=False),
    "teja": material_atlas("teja", *T("muro"), trans=False),
    "liso": material_atlas("liso", *T("goma"), trans=False),
    "cerro": material_liso("cerro", (0.085, 0.150, 0.045), 1),
}
q = MT["liso"].node_tree
pb = q.nodes["Principled BSDF"]
vc = next(n for n in q.nodes if n.type == "VERTEX_COLOR")
q.links.new(vc.outputs[0], pb.inputs["Base Color"])
nt = MT["cerro"].node_tree
nz = nt.nodes.new("ShaderNodeTexNoise")
nz.inputs["Scale"].default_value = 0.55
nz.inputs["Detail"].default_value = 9
rp = nt.nodes.new("ShaderNodeValToRGB")
rp.color_ramp.elements[0].position, rp.color_ramp.elements[1].position = 0.36, 0.66
rp.color_ramp.elements[0].color, rp.color_ramp.elements[1].color = (0.030, 0.070, 0.020, 1), (0.190, 0.230, 0.075, 1)
co = nt.nodes.new("ShaderNodeTexCoord")
nt.links.new(co.outputs["Object"], nz.inputs["Vector"])
nt.links.new(nz.outputs[0], rp.inputs[0])
nt.links.new(rp.outputs[0], nt.nodes["Principled BSDF"].inputs["Base Color"])
for k, m in M.items():
    objeto(k, m.datos(), MT[k])
# empedrado: canto rodado hecho con relieve de textura
yy, xx = np.mgrid[0:512, 0:1024] / 512 * 9.0
pts = np.array(
    [
        (i * 0.24 + r.normal(0, 0.035) + (j % 2) * 0.12, j * 0.205 + r.normal(0, 0.03))
        for j in range(-1, 46)
        for i in range(-1, 77)
    ]
)
from scipy.spatial import cKDTree

dd, ii = cKDTree(pts).query(np.stack([xx, yy], -1), k=2)
borde = np.clip((dd[..., 1] - dd[..., 0]) / 0.05, 0, 1)
tono = r.uniform(0.62, 1.10, len(pts))[ii[..., 0]]
pie = (
    np.stack([0.33 * tono, 0.315 * tono, 0.295 * tono], -1)
    * (0.35 + 0.65 * borde)[..., None]
    * (1 + espectral(512, 1024, 1.2, 3) * 0.08)[..., None]
)
Image.fromarray((np.clip(pie, 0, 1) ** (1 / 2.2) * 255).astype("u1")).save(f"{tex}/_empedrado.png")
mp = bpy.data.materials.new("empedrado")
mp.use_nodes = True
nt = mp.node_tree
im = nt.nodes.new("ShaderNodeTexImage")
im.image = imagen(f"{tex}/_empedrado.png")
nt.links.new(im.outputs[0], nt.nodes["Principled BSDF"].inputs["Base Color"])
nt.nodes["Principled BSDF"].inputs["Roughness"].default_value = 0.75
P = np.array([Q(-60, 0, -2), Q(60, 0, -2), Q(60, 0, 40), Q(-60, 0, 40)])
objeto("calle", (P, None, np.stack([-P[:, 2] / 18, P[:, 0] / 9], -1), None, np.array([[0, 2, 1], [0, 3, 2]])), mp)
P = np.array([Q(-60, 0, 9.1), Q(60, 0, 9.1), Q(60, 5, 9.1), Q(-60, 5, 9.1)])
objeto(
    "tienda",
    (P, None, P[:, [0, 1]], None, np.array([[0, 2, 1], [0, 3, 2]])),
    material_liso("tienda", (0.6, 0.58, 0.54), 0.9),
)  # el rebote de la fachada propia
import json

plano = json.load(open(os.path.join(AQ, "..", "..", "zocalo", "src", "datos", "plano.json"), encoding="utf8"))
cielo((0.62, 0.80, 1.0), 1.25)
sol(plano["sol"], 4.6)
mues = int(os.environ.get("MU", 64))
e = int(os.environ.get("DIV", 1))
bpy.data.objects["tienda"].visible_camera = False
c_ = camara((X + 8.9, 5.85, 0), (X, 5.85, 0), 40, 48.0)
solo = "SOLO" in os.environ
solo or render(f"{tex}/_calle.png", 3072 // e, 768 // e, mues, "Standard", 0, 5, True)
c_ = camara((X + 4.5, 3.0, 0), (X + 4.5, 0, 0), 40, 18.0)
c_.rotation_euler = (0, 0, np.pi / 2)
solo or render(f"{tex}/_vereda.png", 1024 // e, 512 // e, mues, "Standard", 0, 5)
a = np.asarray(Image.open(f"{tex}/_calle.png").convert("RGBA")).astype("f4") / 255
H, W = a.shape[:2]
v = np.linspace(0, 1, H)[:, None]
n = espectral(H, W, 3.1, 8, estirar=(1, 0.35)) + 0.16 * espectral(H, W, 2.2, 9, estirar=(1, 0.5))
nube = suave(-0.2, 2.1, n) * suave(0.95, 0.35, v) * 0.92
az = mezcla(np.array([0.42, 0.62, 0.85]), np.array([0.76, 0.86, 0.94]), suave(0, 0.45, v)[..., None])
f = mezcla(az, np.array([0.97, 0.975, 0.98]), nube[..., None])
f = np.where(v[..., None] > 0.93, np.array([0.42, 0.39, 0.34]), f)
o = a[..., :3] * a[..., 3:] + f * (1 - a[..., 3:])
o = gaussian_filter(o, (0.7 / e, 0.7 / e, 0))
Image.fromarray((np.clip(o, 0, 1) * 255 + 0.5).astype("u1")).save(f"{tex}/calle_albedo.png")
a = np.asarray(Image.open(f"{tex}/_vereda.png").convert("RGB")).astype("f4") / 255
Image.fromarray((np.clip(gaussian_filter(a, (0.6, 0.6, 0)), 0, 1) * 255 + 0.5).astype("u1")).save(
    f"{tex}/vereda_albedo.png"
)
print("calle lista", o.mean((0, 1)).round(3))
