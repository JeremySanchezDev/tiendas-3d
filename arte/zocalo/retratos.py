"""Retratos de cada producto sobre fondo transparente, para el catálogo y las cajas. python retratos.py carpeta_tex salida [producto...]"""

import os, sys, time

AQ = os.path.dirname(os.path.abspath(__file__))
sys.path[:0] = [AQ, os.path.join(AQ, "..", "comun")]
import numpy as np
import bpy
import bl
from exhibir import composicion, tipo
from hornear_piezas import IDS, une

AN, AL = 720, 540
ELEVA = {"cpu": 30, "placa": 12, "ram": 14, "frio": 20, "gpu": 14, "disco": 28, "fuente": 24, "gabinete": 13}
GIRA = {"cpu": 24, "placa": 24, "gpu": -20, "disco": 20}

if __name__ == "__main__":
    tex, sal, *L = sys.argv[1:]
    os.makedirs(sal, exist_ok=True)
    for pid in L or IDS:
        t = time.time()
        s = bl.limpiar()
        m = bl.material_metal("piezas", tex + "/piezas2x_albedo.png", tex + "/piezas2x_nra.png")
        C, med = composicion(pid, 0)
        a = np.radians(GIRA.get(tipo(pid), 0))
        G = np.array([[np.cos(a), 0, np.sin(a)], [0, 1, 0], [-np.sin(a), 0, np.cos(a)]])
        D = une([k.datos(G @ R, G @ o) for n, k, R, o in C if n != "vidrio"])
        bl.objeto(pid, D[:5], m)
        P = D[0]
        lo, hi = P.min(0), P.max(0)
        c = (lo + hi) / 2
        e = np.radians(ELEVA[tipo(pid)])
        fov = 24
        k = np.tan(np.radians(fov / 2))
        for n, q, R, o in C:
            if n == "vidrio":
                v = bpy.data.materials.new("vidrio")
                v.use_nodes = True
                b = v.node_tree.nodes["Principled BSDF"]
                b.inputs["Base Color"].default_value = (0.82, 0.85, 0.86, 1)
                b.inputs["Roughness"].default_value = 0.03
                b.inputs["Transmission Weight"].default_value = 1
                b.inputs["IOR"].default_value = 1.08
                bl.objeto("vidrio", q.datos(G @ R, G @ o)[:5], v)
        # encuadre justo: proyecta los vértices y acerca la cámara hasta que llenen la foto
        d_ = np.array([0, np.sin(e), np.cos(e)])
        r, u = np.array([1.0, 0, 0]), np.array([0, np.cos(e), -np.sin(e)])
        dist = np.linalg.norm(hi - lo) * 3
        for _ in range(12):
            Q = P - c
            z = dist - Q @ d_
            x, y = Q @ r / z / k, Q @ u / z / k * AN / AL
            dist *= max(np.ptp(x) / 1.80, np.ptp(y) / 1.72)
            c = c + r * (x.max() + x.min()) / 2 * dist * k + u * (y.max() + y.min()) / 2 * dist * k * AL / AN
        R_ = np.linalg.norm(hi - lo)
        bpy.ops.mesh.primitive_plane_add(size=R_ * 30, location=(0, 0, lo[1] - R_ * 0.001))
        bpy.context.object.is_shadow_catcher = True
        bl.cielo((0.86, 0.92, 1), 0.85)
        bl.area(c + np.array([-1.5, 2.2, 0.7]) * R_, c, (1.7 * R_, 1.7 * R_), 62 * R_ * R_)
        bl.area(c + np.array([2.0, 0.8, 1.6]) * R_, c, (0.7 * R_, 2 * R_), 20 * R_ * R_, (1, 0.95, 0.88))
        bl.area(c + np.array([0.2, 1.4, -2.0]) * R_, c, (2.2 * R_, 0.7 * R_), 26 * R_ * R_)
        cam = bl.camara(c + d_ * dist, c, fov)
        cam.data.clip_start = R_ * 0.01
        bl.render(f"{sal}/{pid}.png", AN, AL, int(os.environ.get("MU", 48)), expo=0.35, transparente=True)
        print(pid, round(time.time() - t, 1), "s", flush=True)
