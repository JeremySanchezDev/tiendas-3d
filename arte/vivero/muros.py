"""Los muros de las tres zonas: relieve modelado y su oclusión calculada en Blender. python muros.py salida [adobe|inca|cana…]
Cada imagen mide un muro entero de alto (3.1 m) y se repite a lo largo. La primera fila es el pie del muro.
Deja muro_X_albedo.png (el alfa es la altura) y muro_X_nra.png (normal xy, rugosidad, oclusión)."""

import sys, os, json

sys.path[:0] = [os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "comun")]
import numpy as np
from scipy.ndimage import gaussian_filter
from scipy.spatial import cKDTree
from PIL import Image, ImageDraw
from ruido import azar, espectral, a8, suave, mezcla, rgb

H = 3.1
N = int(os.environ.get("LADO", 2048))
PX = H / N
Y, X = np.mgrid[0:N, 0:N].astype("f4") * PX


def ruido(beta, s, estirar=(1.0, 1.0)):
    return espectral(N, N, beta, s, estirar=estirar).astype("f4")


def celdas(P, x, y, ky=1.0, k=7):
    """Voronoi que se repite en x: distancia al borde de la celda, cuál es y su centro."""
    Q = np.vstack([P + (o, 0) for o in (-H, 0, H)]) * (1, ky)
    q = np.stack([x, y * ky], -1).reshape(-1, 2)
    d, i = cKDTree(Q).query(q, k=k, workers=int(os.environ.get("HILOS", 4)))
    borde = np.full(len(q), 1e9)
    for j in range(1, k):
        borde = np.minimum(borde, (d[:, j] ** 2 - d[:, 0] ** 2) / (2 * np.linalg.norm(Q[i[:, j]] - Q[i[:, 0]], axis=1) + 1e-9))
    c = Q[i[:, 0]] / (1, ky)
    f = lambda v: v.reshape(N, N).astype("f4")
    return f(borde), (i[:, 0] % len(P)).reshape(N, N), f(c[:, 0]), f(c[:, 1])


def relajar(P, ky, n=5):
    """Reparte los centros para que ninguna piedra quede diminuta."""
    r = azar(5)
    for _ in range(n):
        q = r.random((60000, 2)) * H
        T = np.vstack([P + (o, 0) for o in (-H, 0, H)])
        _, i = cKDTree(T * (1, ky)).query(q * (1, ky))
        s, c = np.zeros((len(P), 2)), np.zeros(len(P))
        np.add.at(s, i % len(P), q - np.stack([(i // len(P) - 1) * H, 0 * i], -1))
        np.add.at(c, i % len(P), 1)
        P = np.where(c[:, None] > 0, s / np.maximum(c, 1)[:, None], P)
    return P


def hebras(n, largo, ancho, s, inclina=3.2):
    """Pajitas sueltas: dónde hay una."""
    r = azar(s)
    im = Image.new("L", (N, N), 0)
    d = ImageDraw.Draw(im)
    for x, y, a, l, v in zip(r.random(n) * N, r.random(n) * N, r.normal(0, inclina, n), r.uniform(0.4, 1.3, n), r.integers(110, 255, n)):
        dx, dy = np.cos(a) * largo * l / PX / 2, np.sin(a) * largo * l / PX / 2
        for o in (-N, 0, N):
            d.line([x - dx + o, y - dy, x + dx + o, y + dy], fill=int(v), width=max(1, round(ancho / PX)))
    return gaussian_filter(np.asarray(im, "f4") / 255, 0.6)


def adobe():
    """Adobes con paja sobre un cimiento de canto rodado; quedan paños del tarrajeo de barro."""
    r = azar(3)
    g1, g2, g3, g4 = ruido(3.0, 1), ruido(2.2, 2), ruido(1.6, 3), ruido(0.7, 4)
    BASE, ALTO, LARGO, n = 0.42, 0.134, H / 8, 20
    y = Y - BASE + g1 * 0.005 + g2 * 0.0016
    x = X + g2 * 0.0022
    fila = np.clip(np.floor(y / ALTO), 0, n - 1).astype(int)
    corre = (np.arange(n) % 2) * LARGO / 2 + r.normal(0, 0.03, n)
    u = (x - corre[fila]) / LARGO
    jx = r.normal(0, 0.045, (n, 8))
    k = np.floor(u).astype(int)
    k = np.where(u - k < jx[fila, k % 8], k - 1, k)
    k = np.where(u - k - 1 >= jx[fila, (k + 1) % 8], k + 1, k)
    izq, der = (u - k - jx[fila, k % 8]) * LARGO, (k + 1 + jx[fila, (k + 1) % 8] - u) * LARGO
    aba, arr = y - fila * ALTO, (fila + 1) * ALTO - y
    ident = fila * 8 + k % 8
    q = r.random((n * 8, 6))
    J = 0.010 + 0.004 * q[ident, 0]
    gasta = 0.010 + 0.016 * q[ident, 1]
    a, b = np.minimum(izq, der) - J, np.minimum(aba, arr) - J * 0.9
    borde = np.minimum(np.minimum(a, b), (a + b) * 0.62) + g2 * 0.0022 + g3 * 0.0008
    cara = suave(0, 1, borde / gasta)
    bulto = np.sqrt(np.clip(cara, 0, 1))
    paja = hebras(15000, 0.030, 0.0016, 7)
    hueco = suave(1.9, 2.9, g3 + g4 * 0.5)
    alt = 0.006 + g2 * 0.0011 + g4 * 0.0004
    ado = 0.021 + (q[ident, 2] - 0.5) * 0.013 + ((izq - der) / LARGO) * (q[ident, 3] - 0.5) * 0.010 + g2 * 0.0016 + g3 * 0.0006 + g4 * 0.0003 - hueco * 0.005
    alt = mezcla(alt[..., None], ado[..., None], bulto[..., None])[..., 0]
    pal = np.array([rgb(176, 130, 90), rgb(164, 118, 80), rgb(188, 144, 102), rgb(154, 112, 78), rgb(182, 134, 88)])
    col = pal[(q[ident, 4] * 5).astype(int)] * (0.90 + 0.20 * q[ident, 5])[..., None]
    col = mezcla((rgb(150, 112, 78) * (1 + 0.07 * g2)[..., None]), col, suave(0.1, 0.7, cara))
    col = col * (1 + 0.045 * g2 + 0.035 * g3 + 0.03 * g4)[..., None]
    # cimiento
    m = 62
    P = np.stack([(np.arange(m) * 0.381966 % 1) * H + r.normal(0, 0.02, m), (np.arange(m) % 4 + r.uniform(0.2, 0.8, m)) * BASE / 4], -1)
    P = np.vstack([P, np.stack([np.linspace(0, H, 30, False), np.full(30, BASE + 0.16)], -1)])
    bo, ip, cx, cy = celdas(P, X + g2 * 0.004, Y + ruido(2.4, 37) * 0.004, 1.35)
    v = r.random((len(P), 4))
    pie = suave(0.004, 0.050, bo + g2 * 0.002)
    piedra = 0.004 + pie**0.6 * (0.034 + 0.016 * v[ip, 0]) + g2 * 0.0009 + g3 * 0.0004 + g4 * 0.0002
    pp = np.array([rgb(150, 140, 126), rgb(126, 118, 108), rgb(166, 150, 128), rgb(112, 108, 104), rgb(146, 126, 108)])
    cp = pp[(v[ip, 1] * 5).astype(int)] * (0.85 + 0.3 * v[ip, 2] + 0.05 * g3 + 0.05 * g4)[..., None]
    cp = mezcla(rgb(132, 102, 74) * (1 + 0.06 * g2)[..., None], cp, suave(0.25, 0.8, pie))
    es = (Y < BASE + g1 * 0.012 + g2 * 0.006) & (ip < m)
    alt, col = np.where(es, piedra, alt), np.where(es[..., None], cp, col)
    # tarrajeo: lo que no se ha caído
    # casi todo sigue en pie: lo gastado queda cerca del suelo, donde salpica la lluvia. Pocas manchas, para que no se note que se repite
    sello = g1 * 0.32 + ruido(2.4, 31) * 0.38 + 1.3 + suave(0.9, 2.0, Y) * 0.4 - 1.9 * suave(BASE + 0.42, BASE - 0.02, Y)
    t = suave(0.0, 0.035, sello - 0.34 + g2 * 0.05 + g3 * 0.006)
    gr = azar(17).random((90, 2)) * H
    gb = celdas(gr, X + ruido(2.7, 36) * 0.014, Y + ruido(2.7, 33) * 0.014)[0]
    grieta = suave(0.0030, 0.0006, gb) * suave(0.1, 1.1, ruido(3.0, 34))
    capa = 0.038 + g1 * 0.0030 + g2 * 0.0010 + g3 * 0.00035 - grieta * 0.006
    cap = rgb(208, 172, 128) * (1 + 0.05 * g1 + 0.035 * g2 + 0.02 * g4)[..., None]
    cap = mezcla(cap, rgb(120, 88, 60), grieta * 0.6)
    alt = mezcla(alt[..., None], np.maximum(capa, alt + 0.004)[..., None], t[..., None])[..., 0]
    col = mezcla(col, cap, t)
    alt = alt + paja * 0.0009
    col = mezcla(col, rgb(222, 194, 136), paja * np.where(es, 0.0, 0.55))
    # salpicadura al pie y chorreras desde arriba
    chorro = np.clip(ruido(2.0, 35, (1.0, 0.12)) * 0.5 + 0.2, 0, 1) * suave(1.7, 3.1, Y)
    col = mezcla(col, rgb(112, 82, 58), np.clip(0.40 * suave(0.55, 0.0, Y + g1 * 0.05) + 0.28 * chorro, 0, 1))
    return col, alt, 0.94 - 0.05 * t + 0.02 * g3, 0.10


def inca():
    """Piedras labradas que encajan sin mezcla, con la cara abombada y las juntas hundidas."""
    r = azar(21)
    g1, g2, g3, g4 = ruido(3.0, 41), ruido(2.2, 42), ruido(1.5, 43), ruido(0.6, 44)
    P, y0 = [], 0.0
    for alto in (0.46, 0.42, 0.40, 0.36, 0.34, 0.32, 0.30, 0.28, 0.28):
        n = round(H / (alto * r.uniform(1.15, 1.45)))
        c = (np.arange(n) + r.uniform(0, 1)) * H / n + r.normal(0, 0.06, n)
        P += list(zip(c % H, y0 + alto / 2 + r.normal(0, alto * 0.13, n)))
        y0 += alto
    P = relajar(np.array(P), 1.18, 2)
    bo, i, cx, cy = celdas(P, X + g1 * 0.010 + g2 * 0.0035, Y + ruido(3.0, 45) * 0.009 + ruido(2.2, 46) * 0.003, 1.18)
    q = r.random((len(P), 8))
    chip = suave(0.9, 2.2, ruido(2.6, 47)) * 0.012
    b = np.clip(bo - 0.0022 - chip * suave(0.03, 0.0, bo), 0, None)
    abomba = 0.030 + 0.022 * q[i, 0]
    cara = 1 - np.exp(-b / abomba)
    alt = 0.052 * cara + (q[i, 1] - 0.5) * 0.010 * cara + ((X - cx) * (q[i, 2] - 0.5) + (Y - cy) * (q[i, 3] - 0.5)) * 0.05 * cara
    pico = suave(1.7, 2.8, ruido(1.7, 52))
    alt += cara * (g2 * 0.0022 + g3 * 0.00045 + g4 * 0.0002 - pico * 0.0030)
    # los tacos con que se movían, en unas cuantas
    for j in np.flatnonzero((q[:, 4] > 0.80) & (P[:, 1] > 0.3) & (P[:, 1] < 2.8)):
        for o in (-0.055, 0.055) if q[j, 5] > 0.4 else (0,):
            dx = (X - P[j, 0] - o + H / 2) % H - H / 2
            e = (dx / 0.026) ** 2 + ((Y - P[j, 1] + 0.085) / 0.021) ** 2
            alt = np.where(i == j, alt + 0.017 * np.exp(-(e**1.6)), alt)
    pal = np.array([rgb(150, 147, 141), rgb(134, 132, 130), rgb(164, 157, 145), rgb(142, 134, 126), rgb(122, 123, 124), rgb(158, 146, 132)])
    col = pal[(q[i, 6] * 6).astype(int)] * (0.88 + 0.22 * q[i, 7] + 0.045 * g2 + 0.05 * g3 + 0.045 * g4)[..., None]
    mica = suave(2.2, 3.2, g4)
    col = mezcla(col, rgb(206, 204, 198), mica * 0.4)
    col = mezcla(col, rgb(84, 80, 76), pico * 0.35)
    # líquenes: costras claras y ocres; musgo en las juntas de abajo
    li = suave(1.15, 1.6, ruido(1.9, 48) + 0.45 * g1) * suave(0.02, 0.05, bo)
    lo = suave(1.55, 1.95, ruido(1.9, 49) + 0.45 * ruido(3.0, 50))
    col = mezcla(col, rgb(196, 198, 184) * (1 + 0.06 * g4)[..., None], li * 0.62)
    col = mezcla(col, rgb(186, 150, 72) * (1 + 0.08 * g4)[..., None], lo * 0.55)
    mus = suave(0.016, 0.002, bo + g2 * 0.002) * suave(0.0, 1.2, ruido(2.3, 51) + 0.9 - Y * 0.6)
    col = mezcla(col, rgb(82, 78, 72), suave(0.012, 0.0, bo) * 0.72)
    col = mezcla(col, rgb(88, 104, 48) * (1 + 0.12 * g4)[..., None], mus * 0.85)
    alt = alt + mus * 0.006
    col = mezcla(col, rgb(92, 84, 72), 0.38 * suave(0.5, 0.0, Y + g1 * 0.06))
    return col, alt, 0.80 + 0.03 * g3 + 0.12 * mus + 0.06 * li, 0.12


def cana():
    """Cañas paradas, atadas con soga vegetal a tres travesaños de caña partida."""
    r = azar(61)
    g1, g2, g3, g4 = ruido(3.0, 61), ruido(2.2, 62), ruido(1.5, 63), ruido(0.6, 64)
    fibra = ruido(1.1, 65, (1.0, 0.03))
    w = r.uniform(0.044, 0.070, 54)
    w = w * H / w.sum()
    n, cor = len(w), np.concatenate([[0], np.cumsum(w)])
    tuerce = np.sin(Y * 2 * np.pi / H + 1.3) * 0.004
    xx = (X + tuerce) % H
    i = np.clip(np.searchsorted(cor, xx, "right") - 1, 0, n - 1)
    q = r.random((n, 8))
    rad = w[i] / 2 * (0.955 + 0.03 * q[i, 0]) * (1 - 0.055 * (Y / H - 0.5) * np.where(q[i, 1] > 0.5, 1, -1))
    t = (xx - (cor[i] + w[i] / 2)) / rad
    paso = 0.27 + 0.13 * q[i, 2]
    f = (Y + q[i, 3] * paso) / paso
    nudo = (f - np.round(f)) * paso + t * t * 0.002
    anillo = np.exp(-((nudo / 0.0055) ** 2))
    entra = np.exp(-(((nudo - 0.013) / 0.006) ** 2))
    R = rad * (1 + 0.075 * anillo - 0.03 * entra)
    alt = np.where(np.abs(t) < 1.05, np.sqrt(np.clip(R * R - (t * rad) ** 2, 0, None)), 0) + (q[i, 4] - 0.5) * 0.012
    alt = np.where(np.abs(t) > 1.0, -0.018, alt) + fibra * 0.00035
    raja = (q[i, 5] > 0.72) * suave(0.055, 0.0, np.abs(t - (q[i, 6] - 0.5) + g2 * 0.02)) * suave(-0.1, 0.5, np.sin(Y * 3.1 + q[i, 7] * 9))
    alt = alt - raja * 0.006
    pal = np.array([rgb(196, 168, 98), rgb(176, 150, 84), rgb(206, 184, 122), rgb(164, 150, 88), rgb(164, 134, 82), rgb(186, 172, 118)])
    cl = pal[(q[i, 6] * 6).astype(int)]
    col = cl * (0.90 + 0.18 * q[i, 7] + 0.06 * fibra + 0.04 * g2 + 0.02 * g4)[..., None]
    col = mezcla(col, rgb(232, 220, 178), np.exp(-(((nudo + 0.014) / 0.009) ** 2)) * 0.42)
    col = mezcla(col, rgb(92, 68, 38), np.clip(anillo * 0.55 + entra * 0.35, 0, 1))
    man = suave(0.7, 1.9, ruido(2.0, 66, (1.0, 0.3)) + 0.3 * g3)
    col = mezcla(col, rgb(108, 92, 62), man * 0.45)
    col = mezcla(col, rgb(48, 34, 20), raja * 0.8)
    col = mezcla(col, rgb(36, 27, 17), suave(0.90, 1.02, np.abs(t)))
    ru = 0.52 + 0.22 * man + 0.04 * g3
    # travesaños de media caña
    for m, yc in enumerate((0.34, 1.56, 2.78)):
        e = (Y - yc - g1 * 0.003 - np.sin(X * 2 * np.pi / H * (1 + m) + m) * 0.006) / (0.031 - 0.002 * np.sin(X * 4 * np.pi / H))
        s = (X + 0.17 * m) / (H / 9)
        nu = (s - np.round(s)) * H / 9
        an = np.exp(-((nu / 0.007) ** 2))
        z = 0.030 + np.sqrt(np.clip(1 - e * e, 0, None)) * 0.030 * (1 + 0.09 * an) + ruido(1.1, 70 + m, (0.03, 1.0)) * 0.0004
        c = rgb(178, 146, 82) * (1 + 0.07 * ruido(1.1, 70 + m, (0.03, 1.0)) + 0.04 * g2)[..., None]
        c = mezcla(c, rgb(84, 60, 34), np.clip(an * 0.6 + 0.35 * suave(0.55, 1.0, np.abs(e)), 0, 1))
        va = np.abs(e) < 1
        alt, col, ru = np.where(va, z, alt), np.where(va[..., None], c, col), np.where(va, 0.56, ru)
        # amarres en aspa, con varias vueltas
        for j in range(6):
            xc = (j + 0.5 + 0.28 * ((m % 2) - 0.5) + r.normal(0, 0.05)) * H / 6
            dx = (X - xc + H / 2) % H - H / 2
            dy = Y - yc
            zona = (np.abs(dx) < 0.062) & (np.abs(dy) < 0.060)
            for sg in (-1, 1):
                l = (dx * 0.72 + sg * dy * 0.70) / 0.0062
                v = np.round(np.clip(l / 2.05, -2, 2)) * 2.05
                d = l - v
                largo = np.abs(dx * 0.70 - sg * dy * 0.72)
                so = np.sqrt(np.clip(1 - d * d, 0, None)) * 0.0062
                tor = np.sin((dx * 0.70 - sg * dy * 0.72) / 0.0028 + d * 1.5 + v)
                caida = 0.064 - np.clip(largo - 0.022, 0, None) * 0.75
                va = zona & (np.abs(d) < 1) & (largo < 0.058)
                z = caida + so + tor * 0.0007 + (0.004 if sg > 0 else 0)
                va &= z > alt
                c = rgb(150, 118, 74) * (0.95 + 0.13 * tor + 0.10 * (so / 0.0062) + 0.05 * g4)[..., None]
                alt, col, ru = np.where(va, z, alt), np.where(va[..., None], c, col), np.where(va, 0.92, ru)
    col = mezcla(col, rgb(70, 66, 40), 0.42 * suave(0.42, 0.0, Y + g1 * 0.06))
    return col, alt, ru, 0.10


def oclusion(z, radio):
    """Cuánta luz del cielo llega a cada punto del relieve, con la malla de verdad."""
    import bpy
    from bl import limpiar

    s = limpiar()
    s.render.threads = int(os.environ.get("HILOS", 4))
    M = min(1024, N)
    k = N // M
    zz = gaussian_filter(z, k * 0.45)[k // 2 :: k, k // 2 :: k]
    mar = M // 10
    zz = np.concatenate([zz[:, -mar:], zz, zz[:, :mar]], 1)
    h, w = zz.shape
    yy, xx = np.mgrid[0:h, 0:w]
    P = np.stack([(xx - mar + 0.5) * H / M, (yy + 0.5) * H / M, zz], -1).reshape(-1, 3).astype("f4")
    a = (yy[:-1, :-1] * w + xx[:-1, :-1]).ravel()
    Q = np.stack([a, a + 1, a + w + 1, a + w], -1).astype("i4")
    me = bpy.data.meshes.new("muro")
    me.vertices.add(len(P))
    me.vertices.foreach_set("co", P.ravel())
    me.loops.add(Q.size)
    me.loops.foreach_set("vertex_index", Q.ravel())
    me.polygons.add(len(Q))
    me.polygons.foreach_set("loop_start", np.arange(0, Q.size, 4, dtype="i4"))
    me.update()
    o = bpy.data.objects.new("muro", me)
    s.collection.objects.link(o)
    m = bpy.data.materials.new("ao")
    m.use_nodes = True
    t = m.node_tree
    t.nodes.clear()
    e, sal, ao = (t.nodes.new(n) for n in ("ShaderNodeEmission", "ShaderNodeOutputMaterial", "ShaderNodeAmbientOcclusion"))
    ao.samples = 6
    ao.inputs["Distance"].default_value = radio
    t.links.new(ao.outputs["AO"], e.inputs[0])
    t.links.new(e.outputs[0], sal.inputs[0])
    me.materials.append(m)
    cam = bpy.data.cameras.new("c")
    cam.type, cam.ortho_scale, cam.clip_end = "ORTHO", H, 4
    c = bpy.data.objects.new("c", cam)
    c.location = (H / 2, H / 2, 2)
    s.collection.objects.link(c)
    s.camera = c
    s.render.resolution_x = s.render.resolution_y = M
    s.render.image_settings.file_format = "OPEN_EXR"
    s.render.image_settings.color_mode = "RGB"
    s.view_settings.view_transform = "Raw"
    s.cycles.samples = 14
    s.cycles.use_denoising = False
    ruta = os.path.abspath(os.path.join(sys.argv[1], f"_ao_{os.getpid()}.exr"))
    s.render.filepath = ruta
    bpy.ops.render.render(write_still=True)
    im = bpy.data.images.load(ruta)
    A = np.empty(M * M * 4, "f4")
    im.pixels.foreach_get(A)
    os.remove(ruta)
    A = gaussian_filter(A.reshape(M, M, 4)[..., 0], 0.6)
    return np.asarray(Image.fromarray(A).resize((N, N), Image.BICUBIC))


def hacer(sal, nombre):
    col, z, ru, radio = globals()[nombre]()
    z = z.astype("f4")
    ao = np.clip(oclusion(z, radio), 0, 1)
    du = (np.roll(z, -1, 1) - np.roll(z, 1, 1)) / (2 * PX)
    dv = np.gradient(z, PX, axis=0)
    n = np.stack([-du, -dv, np.ones_like(z)], -1)
    n /= np.linalg.norm(n, axis=-1, keepdims=True)
    b, a = np.percentile(z, [0.3, 99.7])
    h = np.clip((z - b) / (a - b), 0, 1)
    col = np.clip(col, 0, 1) * (0.66 + 0.34 * ao)[..., None]
    Image.fromarray(a8(np.dstack([col, h])), "RGBA").save(f"{sal}/muro_{nombre}_albedo.png")
    Image.fromarray(a8(np.dstack([n[..., 0] * 0.5 + 0.5, n[..., 1] * 0.5 + 0.5, np.clip(ru, 0, 1), ao])), "RGBA").save(f"{sal}/muro_{nombre}_nra.png")
    # para mirarlo: con sol de lado y de pie
    L = np.array([-0.55, 0.62, 0.56])
    luz = np.clip(n @ (L / np.linalg.norm(L)), 0, 1)
    v = np.clip(np.clip(col, 0, 1) ** 2.2 * (luz * 1.55 + 0.55 * ao)[..., None], 0, 1) ** (1 / 2.2)
    Image.fromarray(a8(v)[::-1]).resize((900, 900), Image.LANCZOS).save(f"{sal}/_ver_{nombre}.jpg", quality=90)
    print(nombre, "relieve", round(float(a - b) * 1000, 1), "mm")


if __name__ == "__main__":
    os.makedirs(sys.argv[1], exist_ok=True)
    for nom in sys.argv[2:] or ("adobe", "inca", "cana"):
        hacer(sys.argv[1], nom)
