"""«Escanea» tierra modelada: esparce miles de terrones, cortezas y piedritas sobre un cuadrado que se repite y saca color, relieve, normal y oclusión.
python escanear_tierra.py salida nombre [N]    nombre: maceta (sustrato fino, 24 cm) | huerto (tierra de chacra, 90 cm)"""

import sys, os, json

sys.path[:0] = [os.path.dirname(os.path.abspath(__file__))]
import numpy as np, bpy
from bl import limpiar
from ruido import espectral, a8, suave
from PIL import Image

TIPOS = {
    # lado en m, tamaños (radio en m, cuántos), colores en lineal, fracción de perlita/piedra clara, fibras
    "maceta": dict(
        lado=0.24,
        tallas=[(0.0085, 260), (0.0055, 1100), (0.0034, 3400), (0.0021, 6200)],
        colores=[(0.020, 0.0125, 0.0080), (0.036, 0.023, 0.015), (0.055, 0.036, 0.023), (0.028, 0.018, 0.012)],
        clara=0.012,
        clara_col=(0.62, 0.60, 0.56),
        fibras=420,
        fibra_l=0.012,
        plano=0.62,
    ),
    "huerto": dict(
        lado=0.90,
        tallas=[(0.034, 70), (0.021, 420), (0.012, 1900), (0.0065, 5600), (0.0040, 5200)],
        colores=[(0.070, 0.040, 0.022), (0.098, 0.057, 0.032), (0.125, 0.076, 0.044), (0.056, 0.033, 0.019)],
        clara=0.010,
        clara_col=(0.33, 0.29, 0.25),
        fibras=260,
        fibra_l=0.040,
        plano=0.74,
    ),
    # muro de andén: piedras de campo encajadas en hiladas irregulares, con piedra menuda y algo de tierra en las juntas
    "pirca": dict(
        lado=1.6,
        tallas=[(0.030, 520), (0.018, 1500), (0.009, 3200)],
        colores=[(0.20, 0.175, 0.145), (0.27, 0.235, 0.19), (0.155, 0.14, 0.125), (0.31, 0.26, 0.20)],
        clara=0.004,
        clara_col=(0.45, 0.43, 0.38),
        fibras=0,
        fibra_l=0.05,
        plano=0.8,
        hiladas=(0.150, 0.20, 0.36),
    ),
}


def terron(semilla, tosco):
    """Terrón irregular: esfera deformada con ondas al azar y caras aplastadas."""
    r = np.random.default_rng(semilla)
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=4, radius=1)
    o = bpy.context.object
    me = o.data
    n = len(me.vertices)
    P = np.empty(n * 3)
    me.vertices.foreach_get("co", P)
    P = P.reshape(-1, 3)
    d = np.zeros(n)
    for f, a in ((1.3, 0.22), (2.7, 0.15), (5.5, 0.085), (11, 0.045), (23, 0.022)):
        for _ in range(4):
            k = r.normal(size=3)
            k /= np.linalg.norm(k)
            d += a * tosco * np.sin(P @ k * f * r.uniform(0.8, 1.2) * 2 + r.uniform(0, 6.3)) * 0.6
    for _ in range(7):
        k = r.normal(size=3)
        k /= np.linalg.norm(k)
        h = P @ k
        d -= np.clip(h - r.uniform(0.55, 0.85), 0, 1) * 0.75
    P *= (1 + d)[:, None]
    P *= r.uniform(0.72, 1.15, 3)
    me.vertices.foreach_set("co", P.ravel())
    me.polygons.foreach_set("use_smooth", np.ones(len(me.polygons), bool))
    bpy.context.collection.objects.unlink(o)
    return me


def material(nombre, arma):
    m = bpy.data.materials.new(nombre)
    m.use_nodes = True
    t = m.node_tree
    t.nodes.clear()
    e = t.nodes.new("ShaderNodeEmission")
    s = t.nodes.new("ShaderNodeOutputMaterial")
    t.links.new(e.outputs[0], s.inputs[0])
    arma(t, e)
    return m


def main(sal, nombre, N):
    c = TIPOS[nombre]
    L = c["lado"]
    r = np.random.default_rng(11)
    s = limpiar()
    s.view_settings.view_transform = "Raw"
    s.render.engine = "CYCLES"
    s.render.resolution_x = s.render.resolution_y = N
    s.render.image_settings.file_format = "OPEN_EXR"
    s.render.image_settings.color_depth = "32"
    s.render.image_settings.color_mode = "RGB"
    s.cycles.use_denoising = False
    s.render.threads_mode = "FIXED"
    s.render.threads = int(os.environ.get("HILOS", 5))
    s.render.filter_size = 1.2
    base = [terron(50 + i, 1.0) for i in range(12)]
    claras = [terron(90 + i, 0.7) for i in range(4)]
    # mapa de alturas aproximado para apilar: lo grande abajo, lo menudo encima y en los huecos
    G = 512
    alto = espectral(G, G, 3.0, 4) * L * 0.008
    M = []
    yy, xx = np.mgrid[0:G, 0:G]

    def pon(me, x, y, rad, col, aplasta=1.0, sube=0.35):
        i, j = int(x / L * G) % G, int(y / L * G) % G
        k = max(1, int(rad / L * G))
        q = np.arange(-k, k + 1)
        a, b = np.meshgrid((j + q) % G, (i + q) % G, indexing="ij")
        dd = (q[:, None] ** 2 + q[None] ** 2) / (k * k + 1e-6)
        z = np.percentile(alto[a, b], 30) - rad * aplasta * 0.30
        tapa = np.where(dd < 1, z + rad * aplasta * (sube + 0.75 * np.sqrt(np.clip(1 - dd, 0, 1))), -1e9)
        alto[a, b] = np.maximum(alto[a, b], tapa)
        rot = r.uniform(0, 6.28, 3)
        M.append((me, x, y, z + rad * aplasta * sube, rot, (rad, rad, rad * aplasta), col))

    if "hiladas" in c:  # hiladas: cada piedra llena su hueco y entra o sale un poco del muro
        ah, w0, w1 = c["hiladas"]
        nh = round(L / ah)
        ah = L / nh
        sillares = [terron(200 + i, 0.55) for i in range(16)]
        tonos = [
            (0.235, 0.215, 0.185),
            (0.30, 0.265, 0.215),
            (0.19, 0.178, 0.165),
            (0.34, 0.285, 0.225),
            (0.27, 0.212, 0.165),
            (0.222, 0.215, 0.195),
        ]
        for j in range(nh):
            x = r.uniform(0, 0.3)
            fin = x + L
            cortes = [x]
            while fin - cortes[-1] > w1 * 1.25:
                cortes.append(cortes[-1] + r.uniform(w0, w1))
            cortes = np.array(cortes + [fin])
            cortes = x + (cortes - x) * (L / (cortes[-1] - x))
            for a, b in zip(cortes[:-1], cortes[1:]):
                w = b - a
                h = ah * r.uniform(0.94, 1.12)
                M.append(
                    (
                        sillares[r.integers(16)],
                        ((a + b) / 2) % L,
                        ((j + 0.5) * ah + r.normal(0, 0.008)) % L,
                        r.uniform(-0.018, 0.016),
                        (
                            r.normal(0, 0.10) + (np.pi if r.random() < 0.5 else 0),
                            r.normal(0, 0.10),
                            r.normal(0, 0.06) + (np.pi if r.random() < 0.5 else 0),
                        ),
                        (w * 0.60, h * 0.60, 0.085),
                        np.array(tonos[r.integers(6)]) * r.uniform(0.72, 1.18),
                    )
                )
                k = max(1, int(h * 0.5 / L * G))
                i0, j0 = int(((j + 0.5) * ah) / L * G), int((a + b) / 2 / L * G)
                kx = int(w * 0.5 / L * G)
                q1, q2 = np.arange(-k, k + 1), np.arange(-kx, kx + 1)
                A_, B_ = np.meshgrid((i0 + q1) % G, (j0 + q2) % G, indexing="ij")
                dd = (np.abs(q1[:, None]) / k) ** 3 + (np.abs(q2[None]) / kx) ** 3
                alto[A_, B_] = np.maximum(alto[A_, B_], np.where(dd < 1, 0.055, -0.05))
        alto = np.where(alto > 0.03, 0.30, alto - 0.01)  # el relleno solo entra en las juntas
    for rad, n in c["tallas"]:
        for _ in range(n):
            if "hiladas" in c:
                for _ in range(30):
                    x_, y_ = r.uniform(0, L), r.uniform(0, L)
                    if alto[int(y_ / L * G) % G, int(x_ / L * G) % G] < 0.2:
                        break
                else:
                    continue
                M.append(
                    (
                        base[r.integers(12)],
                        x_,
                        y_,
                        r.uniform(-0.045, -0.005),
                        r.uniform(0, 6.28, 3),
                        (rad, rad, rad),
                        np.array(c["colores"][r.integers(4)]) * r.uniform(0.6, 1.05),
                    )
                )
                continue
            clara = r.random() < c["clara"] and rad < c["tallas"][1][0]
            q = rad * np.exp(r.normal(0, 0.28))
            col = np.array(c["clara_col"] if clara else c["colores"][r.integers(len(c["colores"]))]) * r.uniform(
                0.75, 1.25
            )
            pon(
                (claras if clara else base)[r.integers(4 if clara else 12)],
                r.uniform(0, L),
                r.uniform(0, L),
                q * (0.8 if clara else 1),
                col,
                c["plano"],
            )
    # fibras: raicillas y pajitas
    cu = bpy.data.curves.new("fibras", "CURVE")
    cu.dimensions = "3D"
    cu.bevel_depth = 1
    cu.bevel_resolution = 2
    cu.resolution_u = 3
    for _ in range(c["fibras"]):
        x, y = r.uniform(0, L, 2)
        a = r.uniform(0, 6.28)
        l = c["fibra_l"] * r.uniform(0.4, 1.6)
        g = l * r.uniform(0.010, 0.032)
        giro = r.normal(0, 0.9)
        for ox in (0, -L if x > L * 0.8 else L if x < L * 0.2 else None):
            for oy in (0, -L if y > L * 0.8 else L if y < L * 0.2 else None):
                if ox is None or oy is None:
                    continue
                sp = cu.splines.new("POLY")
                sp.points.add(7)
                px, py, aa = x, y, a
                for k in range(8):
                    z = alto[int(py / L * G) % G, int(px / L * G) % G] + g * 0.6
                    sp.points[k].co = (px + ox, py + oy, z, 1)
                    sp.points[k].radius = g * (1 - 0.5 * k / 7)
                    px += np.cos(aa) * l / 7
                    py += np.sin(aa) * l / 7
                    aa += giro / 7
    if c["fibras"]:
        of = bpy.data.objects.new("fibras", cu)
        of.color = (*np.array(c["colores"][2]) * 2.6, 1)
        s.collection.objects.link(of)
    for me, x, y, z, rot, e, col in M:
        m = max(e) * 1.5
        for ox in (0, L if x < m else None, -L if x > L - m else None):
            for oy in (0, L if y < m else None, -L if y > L - m else None):
                if ox is None or oy is None:
                    continue
                o = bpy.data.objects.new("t", me)
                o.location = (x + ox, y + oy, z)
                o.rotation_euler = rot
                o.scale = (e[0], e[1], e[2])
                o.color = (*col, 1)
                s.collection.objects.link(o)
    bpy.ops.mesh.primitive_plane_add(size=L * 1.6, location=(L / 2, L / 2, alto.min() - 0.002))
    bpy.context.object.color = (*np.array(c["colores"][0]) * 0.5, 1)
    cam = bpy.data.cameras.new("c")
    cam.type = "ORTHO"
    cam.ortho_scale = L
    oc = bpy.data.objects.new("c", cam)
    oc.location = (L / 2, L / 2, 1)
    cam.clip_end = 3
    s.collection.objects.link(oc)
    s.camera = oc

    def color(t, e):
        i = t.nodes.new("ShaderNodeObjectInfo")
        g = t.nodes.new("ShaderNodeTexNoise")
        g.inputs["Scale"].default_value = 90 / L
        g.inputs["Detail"].default_value = 6
        p = t.nodes.new("ShaderNodeNewGeometry")
        t.links.new(p.outputs["Position"], g.inputs["Vector"])
        k = t.nodes.new("ShaderNodeMapRange")
        k.inputs[1].default_value, k.inputs[2].default_value, k.inputs[3].default_value, k.inputs[4].default_value = (
            0.3,
            0.7,
            0.62,
            1.35,
        )
        t.links.new(g.outputs[0], k.inputs[0])
        m = t.nodes.new("ShaderNodeVectorMath")
        m.operation = "SCALE"
        t.links.new(i.outputs["Color"], m.inputs[0])
        t.links.new(k.outputs[0], m.inputs["Scale"])
        t.links.new(m.outputs[0], e.inputs[0])

    def posicion(t, e):
        p = t.nodes.new("ShaderNodeNewGeometry")
        t.links.new(p.outputs["Position"], e.inputs[0])

    def oclusion(t, e):
        a = t.nodes.new("ShaderNodeAmbientOcclusion")
        a.samples = 8
        a.inputs["Distance"].default_value = c["tallas"][0][0] * 2.2
        t.links.new(a.outputs["AO"], e.inputs[0])

    res = {}
    vl = s.view_layers[0]
    for n, f, mu in (("color", color, 12), ("alto", posicion, 12), ("ao", oclusion, 12)):
        vl.material_override = material(n, f)
        s.cycles.samples = mu
        ruta = f"{sal}/_{nombre}_{n}.exr"
        s.render.filepath = ruta
        bpy.ops.render.render(write_still=True)
        im = bpy.data.images.load(ruta, check_existing=False)
        a = np.empty(N * N * 4, "f4")
        im.pixels.foreach_get(a)
        res[n] = a.reshape(N, N, 4)[::-1, :, :3].copy()
        bpy.data.images.remove(im)
        os.remove(ruta)
    z = res["alto"][..., 2]
    px = L / N
    du = (np.roll(z, -1, 1) - np.roll(z, 1, 1)) / (2 * px)
    dv = (np.roll(z, -1, 0) - np.roll(z, 1, 0)) / (2 * px)
    n = np.stack([-du, -dv, np.ones_like(z)], -1)
    n /= np.linalg.norm(n, axis=-1, keepdims=True)
    n[..., :2] *= 0.88
    srgb = lambda x: np.where(x < 0.0031308, x * 12.92, 1.055 * np.clip(x, 1e-9, None) ** (1 / 2.4) - 0.055)
    ao = np.clip(res["ao"][..., 0], 0, 1)
    alb = srgb(np.clip(res["color"] * (0.62 + 0.38 * ao[..., None]), 0, 1))
    h = (z - np.percentile(z, 0.2)) / (np.percentile(z, 99.8) - np.percentile(z, 0.2))
    os.makedirs(sal, exist_ok=True)
    json.dump(
        dict(lado=L, relieve=float(np.percentile(z, 99.8) - np.percentile(z, 0.2))),
        open(f"{sal}/suelo_{nombre}.json", "w"),
    )
    Image.fromarray(a8(np.dstack([alb, np.clip(h, 0, 1)])), "RGBA").save(f"{sal}/suelo_{nombre}_albedo.png")
    Image.fromarray(
        a8(
            np.dstack(
                [
                    n[..., 0] * 0.5 + 0.5,
                    n[..., 1] * 0.5 + 0.5,
                    np.clip(0.93 - 0.10 * suave(0.02, 0.2, res["color"][..., 0]), 0, 1),
                    ao,
                ]
            )
        ),
        "RGBA",
    ).save(f"{sal}/suelo_{nombre}_nra.png")
    print("listo", nombre, "relieve mm", round(float(np.percentile(z, 99.8) - np.percentile(z, 0.2)) * 1000, 1))


if __name__ == "__main__":
    main(sys.argv[1], sys.argv[2], int(sys.argv[3]) if len(sys.argv) > 3 else 2048)
