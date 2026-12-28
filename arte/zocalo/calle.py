"""Lo que se ve por la vitrina: una calle comercial de ciudad: edificios de ladrillo y concreto, locales con toldo, árboles y torres al fondo. Se fotografía de frente (48 x 12 m) y el piso desde arriba (18 x 9 m).
python calle.py tex  ->  calle_albedo.png (3072x768), vereda_albedo.png (1024x512)"""

import os, sys

AQ = os.path.dirname(os.path.abspath(__file__))
sys.path[:0] = [AQ, os.path.join(AQ, "..", "comun")]
import numpy as np
from PIL import Image, ImageDraw
from lienzo import fuente
from bl import *
from luz import Cartas, MallaLuz
from ruido import azar, espectral, mezcla, suave
from scipy.ndimage import gaussian_filter

tex = sys.argv[1]
X = -16.0
r = azar(21)
lin = lambda h: ((np.array([int(h[i : i + 2], 16) for i in (1, 3, 5)]) / 255 + 0.055) / 1.055) ** 2.4
ca = Cartas()
M = {
    k: MallaLuz(ca, e, 1)
    for k, e in dict(muro=2.2, ladrillo=1.0, madera=1.0, roca=1.4, tierra=0.6, liso=1.0, metal=1.0).items()
}
mu, la, ma, ro, te, li, me = M.values()
# u corre hacia la derecha de quien mira desde la tienda (-z); f sale hacia la tienda (+x)
Q = lambda u, y, f=0.0: np.array((X + f, y, -u), float)
caja = lambda m, u, y, f, a, h, g, t=(1, 1, 1), b=0.006: m.caja(Q(u, y, f), (g, h, a), b, t)
METAL, OSC, VIDRIO, ACERA = lin("#3A3D40"), lin("#1C1F23"), lin("#6F8896"), lin("#C9C7C0")


def edificio(u0, u1, pisos, muro, col, vanos, marco, piso=3.0, bajo=3.7, balcones=(), corni=METAL, fondo=0.0):
    """Edificio de ciudad: los paños entre ventanas son de verdad, así el sol les hace sombra. vanos: cuántas ventanas por piso."""
    w = u1 - u0
    alto = bajo + pisos * piso
    paso = w / vanos
    for k in range(pisos):
        y = bajo + k * piso
        caja(muro, (u0 + u1) / 2, y + 0.45, fondo - 0.2, w, 0.90, 0.4, col, 0)
        caja(muro, (u0 + u1) / 2, y + piso - 0.20, fondo - 0.2, w, 0.40, 0.4, col, 0)
        for i in range(vanos + 1):
            a = paso * (0.24 if 0 < i < vanos else 0.12)
            u = u0 + i * paso + (a / 2 if i == 0 else -a / 2 if i == vanos else 0)
            caja(muro, u, y + piso / 2, fondo - 0.18, a, piso, 0.4, col, 0)
        for i in range(vanos):
            c, av = u0 + (i + 0.5) * paso, paso * 0.76
            y0, h = y + 0.90, piso - 1.30
            tono = r.uniform(0.55, 1.25)
            caja(li, c, y0 + h / 2, fondo - 0.30, av, h, 0.02, VIDRIO * tono)
            if r.random() < 0.45:  # cortina a medio cerrar
                s = r.choice((-1, 1))
                caja(
                    li,
                    c + s * av * 0.29,
                    y0 + h / 2,
                    fondo - 0.27,
                    av * 0.36,
                    h,
                    0.02,
                    lin("#E8E2D6") * r.uniform(0.7, 1),
                )
            for s in (-1, 0, 1):
                caja(me, c + s * av * 0.485, y0 + h / 2, fondo - 0.22, 0.05, h, 0.06, marco)
            [caja(me, c, y0 + e, fondo - 0.22, av, 0.05, 0.06, marco) for e in (0.02, h - 0.02)]
            caja(me, c, y0 - 0.03, fondo + 0.05, av + 0.10, 0.05, 0.16, marco)
            if (k, i) in balcones:
                caja(mu, c, y + 0.05, fondo + 0.45, paso * 0.92, 0.14, 0.95, ACERA)
                [caja(me, c, y + e, fondo + 0.88, paso * 0.90, 0.045, 0.045, marco) for e in (0.95, 0.20)]
                [
                    caja(me, x, y + 0.57, fondo + 0.88, 0.022, 0.75, 0.022, marco)
                    for x in np.arange(c - paso * 0.44, c + paso * 0.45, 0.12)
                ]
                [caja(me, c + s * paso * 0.45, y + 0.95, fondo + 0.45, 0.045, 0.045, 0.88, marco) for s in (-1, 1)]
                if r.random() < 0.7:
                    planta(c + r.uniform(-0.6, 0.6) * paso * 0.5, y + 0.16, fondo + 0.65, 0.75)
    caja(li, (u0 + u1) / 2, alto / 2, fondo - 1.6, w, alto - 0.2, 0.5, OSC, 0)
    caja(mu, (u0 + u1) / 2, alto + 0.12, fondo - 0.05, w + 0.10, 0.28, 0.75, corni)
    return alto


def planta(u, y, f, g=1.0):
    caja(te, u, y + 0.16 * g, f, 0.34 * g, 0.32 * g, 0.34 * g, lin("#B7AFA3"), 0.02)
    for _ in range(46):
        a, b, c = r.normal(0, 0.14, 3) * g
        caja(
            li,
            u + a,
            y + 0.56 * g + b * 1.3,
            f + c,
            0.10 * g,
            0.07 * g,
            0.08 * g,
            lin("#4C7F3C") * r.uniform(0.55, 1.35),
            0,
        )


LETREROS = []  # se escriben al final sobre la imagen, para que las letras salgan nítidas


def local(u0, u1, marco, toldo=None, cartel=None, puerta=0.5, alto=3.7, fondo=0.0, dentro="#E9DFC9"):
    """Frente de una tienda: vitrina con luz adentro, puerta, letrero y toldo a rayas."""
    w, c = u1 - u0, (u0 + u1) / 2
    y1 = alto - 0.85
    [caja(me, u, alto / 2, fondo - 0.02, 0.24, alto, 0.5, marco) for u in (u0 + 0.12, u1 - 0.12)]
    caja(me, c, alto - 0.40, fondo + 0.04, w, 0.80, 0.42, marco)
    caja(me, c, 0.22, fondo - 0.02, w, 0.44, 0.40, marco * 0.8)
    caja(li, c, y1 / 2 + 0.2, fondo - 0.80, w, y1, 0.04, lin(dentro))
    for i in range(int(w / 0.55)):  # lo que hay en la vitrina: repisas con cosas de colores
        for j in range(3):
            u = u0 + 0.45 + i * 0.55
            q = lin(["#C75B3F", "#3F7F96", "#E2B64B", "#5E8B5A", "#8A5E86", "#D9D3C6"][r.integers(6)])
            caja(
                li,
                u,
                0.72 + j * 0.68 + 0.17,
                fondo - 0.55,
                0.36 * r.uniform(0.6, 1),
                0.34 * r.uniform(0.6, 1.2),
                0.2,
                q * r.uniform(0.7, 1.1),
            )
    [caja(ma, c, 0.68 + j * 0.68, fondo - 0.55, w - 0.4, 0.05, 0.32, lin("#8A6A48")) for j in range(3)]
    pu = u0 + w * puerta
    for u in np.unique([u0 + 0.24, pu - 0.55, pu + 0.55, u1 - 0.24]):
        caja(me, u, y1 / 2, fondo - 0.06, 0.08, y1, 0.10, marco * 0.7)
    caja(me, pu, y1 / 2, fondo - 0.08, 1.06, y1, 0.04, lin("#2A2E33"))
    caja(li, pu, y1 / 2 + 0.1, fondo - 0.05, 0.80, y1 - 0.55, 0.03, VIDRIO * 0.9)
    caja(me, pu + 0.32, 1.05, fondo + 0.02, 0.03, 0.45, 0.04, lin("#C9CDD0"))
    if cartel:
        LETREROS.append((c, alto - 0.40, *cartel))
    if toldo:
        n = int(w / 0.34)
        a, b = lin(toldo), lin("#F4EFE4")
        for i in range(n):
            x0, x1 = u0 + i * w / n, u0 + (i + 1) * w / n
            P = np.array(
                [
                    [Q(x0, alto - 0.95, fondo + 0.22), Q(x1, alto - 0.95, fondo + 0.22)],
                    [Q(x0, alto - 1.42, fondo + 1.35), Q(x1, alto - 1.42, fondo + 1.35)],
                ]
            )
            k = a if i % 2 else b
            li.rejilla(P[::-1], np.zeros((2, 2, 2)) + P[..., [2, 1]], k)
            caja(li, (x0 + x1) / 2, alto - 1.54, fondo + 1.35, w / n, 0.24, 0.02, k * 0.94)


LADRILLO, CREMA, GRISC, AZULG = lin("#A8604A"), lin("#E9E1D0"), lin("#B9BDBE"), lin("#7E94A0")
BLANCO, NEGRO, NOGAL = lin("#F2F0EA"), lin("#23262A"), lin("#6B4A33")
edificio(-25.5, -16.4, 3, la, LADRILLO, 4, NEGRO, balcones={(0, 1), (1, 1), (2, 1), (0, 2), (1, 2), (2, 2)})
local(-25.4, -21.0, NEGRO, "#2F6F62", ("#F4EFE4", "Panadería"), 0.72)
local(-21.0, -16.5, lin("#7A2F34"), None, ("#F2C15A", "Flores"), 0.3)
edificio(-16.4, -8.9, 2, mu, CREMA, 3, NOGAL, piso=3.1, balcones={(0, 0), (0, 2), (1, 1)}, corni=lin("#CFC4AE"))
local(-16.3, -9.0, lin("#1F4E5F"), "#C8553D", ("#F4EFE4", "Librería"), 0.5)
edificio(-8.9, 1.8, 4, mu, GRISC, 5, lin("#4A5158"), piso=2.9, corni=lin("#8E9497"))
local(-8.8, -3.6, lin("#2B2E33"), None, ("#FFFFFF", "Café"), 0.6, dentro="#F4EAD2")
local(-3.6, 1.7, lin("#D9A441"), None, ("#23262A", "Óptica"), 0.35)
edificio(1.8, 9.4, 3, la, lin("#C98B6B"), 3, BLANCO, balcones={(0, 0), (1, 0), (2, 0)}, corni=lin("#E8E0D2"))
local(1.9, 9.3, lin("#35513F"), "#35513F", ("#F4EFE4", "Bicicletas"), 0.5)
edificio(9.4, 17.6, 2, mu, AZULG, 4, BLANCO, piso=3.1, balcones={(1, 1), (1, 2)}, corni=BLANCO)
local(9.5, 13.4, BLANCO, None, ("#C8553D", "Música"), 0.7)
local(13.4, 17.5, lin("#40324E"), "#E0A33A", ("#F4EFE4", "Té"), 0.4)
edificio(
    17.6, 25.8, 4, la, lin("#8F5444"), 4, NEGRO, piso=2.9, balcones={(1, 0), (2, 0), (3, 0), (1, 3), (2, 3), (3, 3)}
)
local(17.7, 25.7, NEGRO, None, ("#F2C15A", "Ferretería"), 0.5)
# torres más lejos, por encima de los techos
for i, (u, a, h, d) in enumerate(
    ((-19, 6, 21, 26), (-11.5, 5, 17, 34), (-4, 7, 20, 40), (6.5, 6, 24, 30), (13, 5, 18, 38), (21, 6, 20, 34))
):
    t = mezcla(np.array(lin("#A9B4BC")), np.array(lin("#C7D2DA")), d / 44)
    h *= 0.72
    caja(li, u, h / 2, -d, a, h, 6, t, 0)
    for y in np.arange(9, h - 0.6, 1.1):
        [
            caja(li, x, y, -d + 3.02, 0.62, 0.62, 0.03, t * 0.72, 0)
            for x in np.arange(u - a / 2 + 0.7, u + a / 2 - 0.4, 1.05)
        ]
# veredas, pista de asfalto con sus líneas y sardinel
caja(ro, 0, 0.07, 1.25, 60, 0.16, 2.5, ACERA, 0.01)
caja(ro, 0, 0.05, 8.2, 60, 0.12, 1.7, ACERA, 0.01)
caja(ro, 0, 0.08, 2.56, 60, 0.18, 0.16, ACERA * 0.8, 0.02)
caja(ro, 0, 0.07, 7.30, 60, 0.16, 0.16, lin("#E3B83C"), 0.02)
[caja(li, u, 0.008, 4.95, 1.9, 0.012, 0.13, BLANCO * 0.9, 0) for u in np.arange(-28, 29, 3.6)]
for u in (-21.0, -8.9, 1.8, 17.6):  # árboles de vereda en su alcorque
    caja(te, u, 0.155, 1.75, 1.05, 0.02, 1.05, lin("#4A3526"))
    for i in range(9):
        caja(
            ma,
            u + 0.03 * np.sin(i),
            0.15 + i * 0.31,
            1.75 + 0.02 * np.cos(i * 2),
            0.17 - i * 0.008,
            0.34,
            0.17 - i * 0.008,
            lin("#6A5140"),
            0.02,
        )
    for i in range(1500):
        a = r.normal(0, 1, 3)
        a *= r.uniform(0.55, 1) ** 0.4 / np.linalg.norm(a)
        l = lin(["#5C8A3E", "#48752F", "#74A04C"][r.integers(3)]) * r.uniform(0.55, 1.2) * (0.75 + 0.35 * a[1])
        caja(li, u + a[0] * 1.35, 3.75 + a[1] * 1.15, 1.75 + a[2] * 1.1, 0.17, 0.09, 0.15, l, 0)
for u in (-16.4, -3.6, 9.4):  # postes de luz
    [caja(me, u, 0.15 + h / 2, 2.2, a, h, a, METAL, 0.01) for a, h in ((0.20, 0.5), (0.10, 5.2))]
    caja(me, u, 5.3, 2.75, 0.07, 0.07, 1.2, METAL)
    caja(li, u, 5.24, 3.25, 0.16, 0.07, 0.55, lin("#F3EEDF"), 0.01)
for u in (-11.0, 11.4):  # bancas
    [caja(ma, u, 0.58, 1.95 + k * 0.14, 1.7, 0.045, 0.11, lin("#9A6E48"), 0.008) for k in range(3)]
    [caja(ma, u, 0.80 + k * 0.15, 1.80, 1.7, 0.11, 0.04, lin("#9A6E48"), 0.008) for k in range(2)]
    [caja(me, u + s * 0.68, 0.36, 2.05, 0.06, 0.42, 0.42, METAL) for s in (-1, 1)]
for u in (-15.0, -14.2, 3.4):  # bicicletas apoyadas
    for s in (-0.52, 0.52):
        P = [Q(u + s + 0.33 * np.cos(a), 0.49 + 0.33 * np.sin(a), 2.15) for a in np.linspace(0, 2 * np.pi, 21)]
        [
            caja(me, *((lambda m: (-m[2], m[1], m[0] - X))((p + q) / 2)), 0.105, 0.105, 0.03, NEGRO)
            for p, q in zip(P[:-1], P[1:])
        ]
    c_ = lin(["#C8553D", "#3F7F96", "#E2B64B"][r.integers(3)])
    for (a, b), (c, d) in (
        ((-0.52, 0.49), (-0.15, 0.95)),
        ((-0.15, 0.95), (0.38, 0.98)),
        ((0.38, 0.98), (0.0, 0.50)),
        ((0.0, 0.50), (-0.15, 0.95)),
        ((0.38, 1.12), (0.52, 0.49)),
        ((-0.52, 0.49), (0.0, 0.50)),
    ):
        for e in np.linspace(0, 1, 11):
            caja(me, u + a + (c - a) * e, b + (d - b) * e, 2.15, 0.055, 0.055, 0.04, c_)
    caja(me, u - 0.17, 1.05, 2.15, 0.26, 0.06, 0.12, NEGRO)
    caja(me, u + 0.38, 1.16, 2.15, 0.05, 0.05, 0.46, NEGRO)

# ladrillo: hiladas trabadas de 24 x 7 cm con su junta clara. El color lo pone cada edificio
yy, xx = np.mgrid[0:1024, 0:1024] / 1024.0
fi = np.floor(yy / (1 / 14)).astype(int)
fx = xx * 4 + (fi % 2) * 0.5
co = np.floor(fx).astype(int) % 4
jx, jy = np.minimum(fx % 1, 1 - fx % 1) / 4, np.minimum(yy * 14 % 1, 1 - yy * 14 % 1) / 14
jun = suave(0.0035, 0.0065, np.minimum(jx, jy))
to = np.random.default_rng(4).uniform(0.74, 1.08, (14, 4))[fi, co]
b = (to * (1 + espectral(1024, 1024, 1.0, 6) * 0.05)) * jun + 1.15 * (1 - jun)
Image.fromarray((np.clip(np.dstack([b * 0.80] * 3 + [np.ones_like(b)]), 0, 1) * 255).astype("u1"), "RGBA").save(
    f"{tex}/_ladrillo.png"
)
s = limpiar()
T = lambda n: (f"{tex}/{n}_albedo.png", f"{tex}/{n}_nra.png")
MT = {
    "muro": material_atlas("muro", *T("muro"), trans=False),
    "madera": material_atlas("madera", *T("madera"), trans=False),
    "roca": material_atlas("roca", *T("roca"), trans=False),
    "tierra": material_atlas("tierra", *T("goma"), trans=False),
    "liso": material_atlas("liso", *T("goma"), trans=False),
    "metal": material_atlas("metal", *T("goma"), trans=False),
    "ladrillo": material_atlas("ladrillo", f"{tex}/_ladrillo.png", T("muro")[1], trans=False),
}
for k in ("liso", "metal", "tierra"):  # color puro del vértice, sin textura
    q = MT[k].node_tree
    vc = next(n for n in q.nodes if n.type == "VERTEX_COLOR")
    q.links.new(vc.outputs[0], q.nodes["Principled BSDF"].inputs["Base Color"])
for k, m in M.items():
    objeto(k, m.datos(), MT[k])
# asfalto: gris con grano fino, parches y huella de las llantas
g = espectral(512, 1024, 0.4, 3) * 0.10 + espectral(512, 1024, 2.4, 4) * 0.07
pie = np.repeat((0.105 * (1 + g))[..., None], 3, -1) * [1.0, 1.0, 1.03]
Image.fromarray((np.clip(pie, 0, 1) ** (1 / 2.2) * 255).astype("u1")).save(f"{tex}/_asfalto.png")
mp = bpy.data.materials.new("asfalto")
mp.use_nodes = True
nt = mp.node_tree
im = nt.nodes.new("ShaderNodeTexImage")
im.image = imagen(f"{tex}/_asfalto.png")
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
mues = int(os.environ.get("MU", 20))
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
f = np.where(v[..., None] > 0.93, np.array([0.30, 0.30, 0.30]), f)
o = a[..., :3] * a[..., 3:] + f * (1 - a[..., 3:])
o = gaussian_filter(o, (0.7 / e, 0.7 / e, 0))
im = Image.fromarray((np.clip(o, 0, 1) * 255 + 0.5).astype("u1"))
d = ImageDraw.Draw(im)
for u, y, col, txt in LETREROS:
    q = tuple(int(int(col[k : k + 2], 16) * 0.92) for k in (1, 3, 5))
    d.text(((u + 24) * W / 48, (11.85 - y) * H / 12), txt, font=fuente(0.52 * H / 12, 700), fill=q, anchor="mm")
o = np.asarray(im).astype("f4") / 255
Image.fromarray((np.clip(o, 0, 1) * 255 + 0.5).astype("u1")).save(f"{tex}/calle_albedo.png")
a = np.asarray(Image.open(f"{tex}/_vereda.png").convert("RGB")).astype("f4") / 255
Image.fromarray((np.clip(gaussian_filter(a, (0.6, 0.6, 0)), 0, 1) * 255 + 0.5).astype("u1")).save(
    f"{tex}/vereda_albedo.png"
)
print("calle lista", o.mean((0, 1)).round(3))
