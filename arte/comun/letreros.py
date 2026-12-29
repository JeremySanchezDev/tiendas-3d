"""Los letreros con volumen de cada tienda, modelados en Blender. Metros; el origen es de donde cuelgan.
python letreros.py raiz|cubo salida.glb fuente.ttf [foto.png]
raiz: la marca de Raíz Cuadrada en hierro, con el nombre colgado bajo la raya y el brote de chapa esmaltada encima. Mira hacia -x.
cubo: el de Al Cubo, colgado de una esquina, con seis placas alrededor de una luz. Gira sobre su cable."""

import math, os, sys

sys.path[:0] = [os.path.dirname(os.path.abspath(__file__))]
import bpy, bmesh
import numpy as np
from mathutils import Matrix, Vector
from bl import area, camara, cielo, limpiar, render
from malla import escribir_glb

que, sal, ttf = sys.argv[1:4]
foto = sys.argv[4] if len(sys.argv) > 4 else None
L = lambda h: tuple(
    (c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4) for c in (int(h[i : i + 2], 16) / 255 for i in (1, 3, 5))
)
s = limpiar()
PARTES = {}


def queda(ob, color, parte, bisel=0.0, pasos=2):
    """Aplica el bisel y guarda la malla en la parte que toca, con su color."""
    if bisel:
        m = ob.modifiers.new("canto", "BEVEL")
        m.width, m.segments, m.limit_method, m.angle_limit = bisel, pasos, "ANGLE", math.radians(35)
        m.use_clamp_overlap = True
    bpy.context.view_layer.update()
    me = bpy.data.meshes.new_from_object(ob.evaluated_get(bpy.context.evaluated_depsgraph_get()))
    me.transform(ob.matrix_world)
    bm = bmesh.new()
    bm.from_mesh(me)
    bmesh.ops.triangulate(bm, faces=bm.faces)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(me)
    bm.free()
    PARTES.setdefault(parte, []).append((me, color))
    bpy.data.objects.remove(ob)


def ponle(datos, nombre="pieza"):
    ob = bpy.data.objects.new(nombre, datos)
    s.collection.objects.link(ob)
    return ob


def lamina(P, grueso):
    """Un contorno plano (y, z) con grosor, centrado en x = 0."""
    bm = bmesh.new()
    a = [bm.verts.new((-grueso / 2, y, z)) for y, z in P]
    b = [bm.verts.new((grueso / 2, y, z)) for y, z in P]
    bm.faces.new(a)
    bm.faces.new(b[::-1])
    for i in range(len(P)):
        j = (i + 1) % len(P)
        bm.faces.new((a[j], a[i], b[i], b[j]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = bpy.data.meshes.new("lamina")
    bm.to_mesh(me)
    bm.free()
    return ponle(me)


def barra(P, ancho):
    """El contorno de un trazo quebrado con esquinas en punta."""
    P = [np.array(p, float) for p in P]
    n = lambda d: np.array([-d[1], d[0]]) / np.linalg.norm(d)
    iz, de = [], []
    for i, p in enumerate(P):
        a = n(p - P[i - 1]) if i else n(P[1] - p)
        b = n(P[i + 1] - p) if i < len(P) - 1 else a
        m = (a + b) / (1 + a @ b)
        iz.append(p + m * ancho / 2)
        de.append(p - m * ancho / 2)
    return iz + de[::-1]


def texto(t, alto, fondo):
    c = bpy.data.curves.new("letras", "FONT")
    c.body, c.font, c.size = t, bpy.data.fonts.load(os.path.abspath(ttf)), alto
    c.extrude, c.bevel_depth, c.bevel_resolution, c.resolution_u = fondo / 2, 0.003, 1, 5
    c.space_character = 1.02
    return ponle(c)


def cilindro(a, b, r, lados=8):
    a, b = Vector(a), Vector(b)
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, segments=lados, radius1=r, radius2=r, depth=(b - a).length)
    me = bpy.data.meshes.new("varilla")
    bm.to_mesh(me)
    bm.free()
    ob = ponle(me)
    ob.matrix_world = Matrix.Translation((a + b) / 2) @ (b - a).to_track_quat("Z", "Y").to_matrix().to_4x4()
    return ob


if que == "raiz":
    HIERRO, LETRA = L("#22332a"), L("#1f5a38")
    # Se ve desde -x: a la izquierda de quien mira queda +y de Blender. y(u) pasa de «avance de lectura» a esa coordenada.
    ob = texto("Raíz Cuadrada", 0.40, 0.030)
    bpy.context.view_layer.update()
    x0, x1 = min(v[0] for v in ob.bound_box), max(v[0] for v in ob.bound_box)
    ANCHO = x1 - x0
    GANCHO, TR, ALTO_G = 0.34, 0.050, 0.62
    TOTAL = GANCHO + ANCHO + 0.14
    y = lambda u: TOTAL / 2 - u
    RAYA = -0.42  # la raya cuelga a esta altura del tirante
    ob.matrix_world = (
        Matrix.Translation((0, y(GANCHO + 0.03 - x0), RAYA - 0.44))
        @ Matrix(((0, 0, -1, 0), (-1, 0, 0, 0), (0, 1, 0, 0), (0, 0, 0, 1)))
    )
    queda(ob, LETRA, "letrero")
    g = [(0.00, -0.345), (0.085, -0.300), (0.185, -ALTO_G + 0.03), (0.315, 0.0), (TOTAL, 0.0)]
    queda(lamina(barra([(y(u), RAYA + v) for u, v in g], TR), 0.050), HIERRO, "letrero", 0.006)
    # cada palabra cuelga de la raya con dos varillas que bajan por detrás de sus letras altas; la raya, del tirante
    for u in (GANCHO + 0.16, GANCHO + 0.62, GANCHO + ANCHO * 0.52, GANCHO + ANCHO * 0.9):
        queda(cilindro((0.021, y(u), RAYA), (0.021, y(u), RAYA - 0.33), 0.007, 6), HIERRO, "letrero")
    for u in (0.52, TOTAL - 0.16):
        queda(cilindro((0, y(u), 0), (0, y(u), RAYA), 0.008, 6), HIERRO, "letrero")
    # el brote: tallo y dos hojas de chapa, dobladas por su nervio
    cu = TOTAL - 0.52
    queda(cilindro((0, y(cu), RAYA), (0, y(cu), RAYA + 0.10), 0.013, 10), L("#4d8b12"), "letrero")
    HOJAS = (
        ([(23, 31), (22, 17), (13, 9), (0, 9)], [(0, 9), (0, 23), (8, 31), (23, 31)], "#8fca2c"),
        ([(23, 26), (23, 11), (31, 2), (46, 1)], [(46, 1), (46, 16), (38, 26), (23, 26)], "#5fa017"),
    )
    K = 0.0098
    for A, B, col in HOJAS:
        t = np.linspace(0, 1, 15)[:, None]
        bez = lambda q: sum(
            c * np.array(p, float) for c, p in zip(((1 - t) ** 3, 3 * t * (1 - t) ** 2, 3 * t**2 * (1 - t), t**3), q)
        )
        a, b = bez(A), bez(B)[::-1]
        bm, F = bmesh.new(), []
        for i in range(15):
            fila = []
            for w in np.linspace(0, 1, 9):
                p = a[i] * (1 - w) + b[i] * w
                hondo = 0.050 * (1 - (2 * w - 1) ** 2) * math.sin(math.pi * i / 14) + 0.035 * (i / 14) ** 2
                fila.append(bm.verts.new((-hondo, y(cu + (p[0] - 23) * K), RAYA + 0.085 + (31 - p[1]) * K)))
            F.append(fila)
        for i in range(14):
            for j in range(8):
                bm.faces.new((F[i][j], F[i + 1][j], F[i + 1][j + 1], F[i][j + 1]))
        bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=0.0004)
        me = bpy.data.meshes.new("hoja")
        bm.to_mesh(me)
        bm.free()
        ob = ponle(me)
        m = ob.modifiers.new("chapa", "SOLIDIFY")
        m.thickness, m.offset = 0.008, 0
        queda(ob, L(col), "letrero")
    print("ancho", round(TOTAL, 3))
else:
    ARISTA, PLACA, FUERA = 0.40, 0.366, 0.016
    TRES = [(0, 0), (8, 0), (11, 3), (11, 7), (8.9, 9.25), (11, 11.5), (11, 15.5), (8, 18.5), (0, 18.5), (0, 14.8), (6.4, 14.8), (7.3, 13.9), (7.3, 12), (6.4, 11.1), (2, 11.1), (2, 7.4), (6.4, 7.4), (7.3, 6.5), (7.3, 4.6), (6.4, 3.7), (0, 3.7)]
    de_punta = Vector((1, 1, 1)).rotation_difference(Vector((0, 0, 1))).to_matrix().to_4x4()
    centro = Matrix.Translation((0, 0, -0.34 - ARISTA * math.sqrt(3) / 2)) @ de_punta
    # cada par de caras opuestas lleva un tono: desde cualquier lado se ven los tres
    for eje, tono in enumerate(("#ffd968", "#ffb81c", "#e39a08")):
        for lado in (-1, 1):
            n = Vector([lado if k == eje else 0 for k in range(3)])
            base = centro @ Matrix.Translation(n * (ARISTA / 2 - FUERA / 2)) @ n.to_track_quat("X", "Z").to_matrix().to_4x4()
            h = PLACA / 2
            ob = lamina([(-h, -h), (h, -h), (h, h), (-h, h)], FUERA)
            ob.matrix_world = base
            queda(ob, L(tono), "letrero", 0.006, 3)
            # el 3 va derecho, con su alto por la diagonal de la placa: se lee desde cualquier lado
            v = Vector((1, 1, 1)) - n * n.dot(Vector((1, 1, 1)))
            v.normalize()
            d = v.cross(n)
            k = 0.0140
            ob = lamina([((x - 5.5) * k, (9.25 - z) * k) for x, z in TRES], 0.012)
            ob.matrix_world = (
                centro
                @ Matrix.Translation(n * (ARISTA / 2 + 0.004))
                @ Matrix((n, d, v)).transposed().to_4x4()
            )
            queda(ob, L("#1d1f23"), "letrero", 0.002, 1)
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=ARISTA - 0.045)
    me = bpy.data.meshes.new("luz")
    bm.to_mesh(me)
    bm.free()
    ob = ponle(me)
    ob.matrix_world = centro
    queda(ob, L("#fff1c2"), "luz")
    queda(cilindro((0, 0, 0), (0, 0, -0.36), 0.004, 6), L("#1d1f23"), "letrero")
    queda(cilindro((0, 0, -0.30), (0, 0, -0.375), 0.022, 16), L("#1d1f23"), "letrero", 0.004)

G = {}
for n, lista in PARTES.items():
    P, N, C, I, k = [], [], [], [], 0
    for me, col in lista:
        for p in me.polygons:
            p.use_smooth = True
        me.set_sharp_from_angle(angle=math.radians(38))
        cn = me.corner_normals
        co = np.array([v.co for v in me.vertices])
        li = np.array([l.vertex_index for l in me.loops])
        no = np.array([c.vector for c in cn])
        # una entrada por esquina distinta: misma posición y misma normal comparten vértice
        clave = np.round(np.concatenate([co[li], no], 1), 5)
        u, ix = np.unique(clave, axis=0, return_inverse=True)
        P.append(u[:, :3])
        N.append(u[:, 3:])
        C.append(np.tile(np.array([*col, 1.0]), (len(u), 1)))
        I.append(ix.reshape(-1, 3) + k)
        k += len(u)
    a_three = np.array([[1, 0, 0], [0, 0, 1], [0, -1, 0]], float)
    P, N = np.concatenate(P) @ a_three.T, np.concatenate(N) @ a_three.T
    G[n] = (P, N, np.zeros((len(P), 2)), np.concatenate(C), np.concatenate(I))
    print(n, len(P), "vértices", len(G[n][4]), "triángulos", P.min(0).round(3), P.max(0).round(3))
escribir_glb(sal, G)
if foto:
    for n, lista in PARTES.items():
        for me, col in lista:
            m = bpy.data.materials.new("m")
            m.use_nodes = True
            b = m.node_tree.nodes["Principled BSDF"]
            b.inputs["Base Color"].default_value = (*col, 1)
            b.inputs["Roughness"].default_value = 0.42
            if n == "luz":
                b.inputs["Emission Color"].default_value, b.inputs["Emission Strength"].default_value = (*col, 1), 2.5
            me.materials.append(m)
            ponle(me)
    cielo((0.75, 0.86, 1.0), 0.8)
    if que == "raiz":
        area((-3, 2.6, 2), (0, -0.7, 0), (1.6, 1.6), 140)
        camara((-3.9, 0.15, 0.9), (0, -0.58, 0), 42)
    else:
        area((-2, 2.2, 1.6), (0, -0.7, 0), (1.2, 1.2), 70)
        camara((-1.9, -0.95, 0.9), (0, -0.66, 0), 32)
    render(foto, 960, 540, 40)
