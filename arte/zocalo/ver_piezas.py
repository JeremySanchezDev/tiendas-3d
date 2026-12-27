"""Fotos de prueba de las piezas: python ver_piezas.py carpeta_tex salida.png pieza[:giro[:alto[:dist]]] ...   (variables D = detalle, VISTA, MU, ANCHO)"""

import os, sys, time

AQ = os.path.dirname(os.path.abspath(__file__))
sys.path[:0] = [AQ, os.path.join(AQ, "..", "comun")]
import numpy as np
import bl
from kit import Malla, rot


def une(partes, giros=()):
    """Todas las partes en su sitio, como se ven montadas."""
    m = Malla()
    m.une(partes["cuerpo"].m)
    for t in partes.get("tapas", []):
        m.une(t.m)
    if "radiador" in partes and partes["radiador"] is not None and not isinstance(partes["radiador"], list):
        m.une(partes["radiador"].m, 0, (0, 0, 0))
    for t in ("cubierta",):
        m.une(partes[t].m) if t in partes else None
    for q in partes.get("pcis", []):
        m.une(partes["pci"].m, 0, q)
    for c, *_ in partes.get("giros", []):
        m.une(partes["rotor"].m, 0, c)
        m.une(partes["vent"].m, 0, c) if "vent" in partes else None
    return m


def construye(pid, d=0):
    import piezas as P

    f = {
        "kuntur": P.cpu,
        "puma": P.cpu,
        "pacha": P.madre,
        "inti": P.gpu,
        "qori": P.fuente,
        "wayra": P.frio,
        "rumi": getattr(P, "gabinete", None),
    }.get(pid.split("-")[0]) or (P.ram if "-d" in pid else P.disco)
    return f(pid, d)


def main():
    tex, salida, *L = sys.argv[1:]
    d = int(os.environ.get("D", 0))
    W = int(os.environ.get("ANCHO", 900))
    H = int(os.environ.get("ALTO", W * 0.68))
    s = bl.limpiar()
    mat = bl.material_metal("piezas", tex + "/piezas_albedo.png", tex + "/piezas_nra.png")
    bl.cielo((0.80, 0.86, 0.95), 0.55)
    piso = bl.material_liso("piso", (0.42, 0.41, 0.39), 0.55)
    import bpy

    vid = bpy.data.materials.new("vidrio")
    vid.use_nodes = True
    b = vid.node_tree.nodes["Principled BSDF"]
    b.inputs["Base Color"].default_value = (0.55, 0.58, 0.60, 1)
    b.inputs["Roughness"].default_value = 0.02
    b.inputs["Transmission Weight"].default_value = 1
    b.inputs["IOR"].default_value = 1.02
    fotos = []
    for q in L:
        pid, *r = q.split(":")
        pie = pid.endswith("^")
        abierto = pid.endswith("_")
        pid = pid.rstrip("^_")
        r = [float(x) for x in r]
        giro, alto, zoom, dx, dy = (r + [35, 30, 1, 0, 0][len(r) :])[:5]
        t = time.time()
        m = None
        if "+" in pid:
            from encaje import armar

            S, Z = armar(pid.split("+"), d)
            m = Malla()
            pz = next((v for k, v in Z.items() if k.startswith("rumi")), {})
            for i, parte, kit, R, t_ in S:
                if abierto and parte == "cubierta":
                    continue
                A = kit.m.datos()
                m.agrega(A[0] @ R.T + t_, A[2], A[3], A[4], A[1] @ R.T)
        else:
            pz = construye(pid, d)
            m = une({k: v for k, v in pz.items() if not (abierto and k == "cubierta")})
        P, N, T, C, I = m.datos()
        P = P / 1000
        G = np.array([[1, 0, 0], [0, 0, -1], [0, 1, 0]], float) if pie else np.eye(3)
        P, N = P @ G.T, N @ G.T
        lo, hi = P.min(0), P.max(0)
        print(pid, "tri", len(I), "mm", np.round((hi - lo) * 1000, 1), f"{time.time() - t:.1f}s", flush=True)
        for o in list(bpy.context.scene.collection.objects):
            bpy.data.objects.remove(o)
        bl.objeto(pid, (P, N, T, C, I), mat)
        if "vidrio" in pz and not abierto:
            A = pz["vidrio"].m.datos()
            bl.objeto("vidrio", (A[0] / 1000 @ G.T, A[1] @ G.T, *A[2:]), vid)
        c = (lo + hi) / 2
        R = np.linalg.norm(hi - lo) / 2
        me = np.array(
            [[-9, lo[1] - 0.001, -9], [9, lo[1] - 0.001, -9], [9, lo[1] - 0.001, 9], [-9, lo[1] - 0.001, 9]], float
        )
        bl.objeto(
            "piso", (me, np.tile([0.0, 1, 0], (4, 1)), np.zeros((4, 2)), None, np.array([[0, 2, 1], [0, 3, 2]])), piso
        )
        a, b = np.radians(giro), np.radians(alto)
        v = np.array([np.sin(a) * np.cos(b), np.sin(b), np.cos(a) * np.cos(b)])
        c = c + np.array([np.cos(a), 0, -np.sin(a)]) * dx * R + np.array([0, 1, 0]) * dy * R
        bl.camara(c + v * R * 3.9 / zoom, c, 30)
        bl.area(c + np.array([-2.2, 3.4, 1.2]) * R, c, (2.2 * R, 2.2 * R), 130 * R * R)
        bl.area(c + np.array([3.2, 1.6, 2.4]) * R, c, (1.2 * R, 2.6 * R), 34 * R * R, (1, 0.93, 0.84))
        f = salida.replace(".png", f"_{len(fotos)}.png")
        bl.render(f, W, H, int(os.environ.get("MU", 40)), expo=0.2)
        fotos.append(f)
    from PIL import Image

    n = int(os.environ.get("COL", 2 if len(fotos) > 1 else 1))
    im = [Image.open(f).convert("RGB") for f in fotos]
    h = Image.new("RGB", (W * n, H * -(-len(im) // n)))
    for i, x in enumerate(im):
        h.paste(x, (i % n * W, i // n * H))
        os.remove(fotos[i])
    h.save(salida)


if __name__ == "__main__":
    main()
