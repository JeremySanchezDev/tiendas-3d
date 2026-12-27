"""Retratos de cada producto sobre fondo transparente, para el catálogo. retratos.py carpeta_plantas carpeta_tex salida [producto...]"""

import os, sys

AQ = os.path.dirname(os.path.abspath(__file__))
sys.path[:0] = [AQ, os.path.join(AQ, "..", "comun")]
import json, time
import numpy as np
import bpy
from bl import *
from malla import leer_glb

plantas, tex, sal = sys.argv[1:4]
PLANO = json.load(open(os.path.join(AQ, "../../vivero/src/datos/plano.json"), encoding="utf8"))
lista = sys.argv[4:] or [p["producto"] for p in PLANO["puestos"]]
os.makedirs(sal, exist_ok=True)
GIRO = {"sustrato": 0.35, "regadera": -0.75, "monstera": 0.6, "orquidea": 0.5}
AN, AL = 384, 432
for p in lista:
    t = time.time()
    s = limpiar()
    m = material_atlas("p", tex + "/plantas_albedo.png", tex + "/plantas_nra.png")
    D = leer_glb(f"{plantas}/{p}_0.glb")[f"{p}_1"]
    objeto(p, D, m, giro=GIRO.get(p, 0.4))
    P = D[0]
    lo, hi = P.min(0), P.max(0)
    r = float(np.percentile(np.hypot(P[:, 0], P[:, 2]), 99.5))
    alto = hi[1] - max(lo[1], -0.35)
    med = np.array([0, max(lo[1], -0.35) + alto / 2, 0])
    fov = 26
    k = np.tan(np.radians(fov / 2))
    d = max(alto / 2 * 1.16 / k, r * 1.04 / k * AL / AN) + r * 0.5
    bpy.ops.mesh.primitive_plane_add(size=6)
    su = bpy.context.object
    su.is_shadow_catcher = True
    cielo((0.88, 0.94, 1), 1.05)
    sol((-0.55, -0.80, -0.42), 3.3, angulo=11)
    inc = 0.20
    camara(
        tuple(med + d * np.array([0, np.sin(inc), np.cos(inc)])),
        tuple(med - np.array([0, alto * 0.01, 0])),
        fov * (1 if AL >= AN else AN / AL),
    )
    render(f"{sal}/{p}.png", AN, AL, 40, expo=0.15, transparente=True)
    print(p, round(time.time() - t, 1), "s", flush=True)
