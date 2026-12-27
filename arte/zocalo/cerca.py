"""Texturas para ver cada pieza de cerca: reúne solo sus láminas, a toda su resolución, y calcula una segunda UV para su malla.
python cerca.py carpeta_piezas carpeta_tex salida [producto...]   ->  salida/<producto>_{albedo,nra}.png y <producto>.uv (float32, en el orden de las mallas del .glb)"""

import os, sys

AQ = os.path.dirname(os.path.abspath(__file__))
sys.path[:0] = [AQ, os.path.join(AQ, "..", "comun"), os.path.join(AQ, "..", "vivero")]
import numpy as np
from PIL import Image
from atlas_piezas import ALTO, ANCHO, CELDAS, SITIO, leer, rect
from atlas_plantas import reducir, repartir
from malla import leer_glb

HOJAS = [(1024, 1024), (2048, 1024), (2048, 2048)]
G = 8  # tamaños de hoja y margen contra el sangrado
GRANOS = {
    "plastico",
    "pintura",
    "metal",
    "acero",
    "niquel",
    "cobre",
    "goma",
    "cable",
    "aletas",
    "malla",
    "hex",
    "pcb",
    "carton",
    "madera",
    "tela",
    "tornillo",
    "bobina",
    "luz",
}  # se repiten por toda la pieza: si falta sitio, ceden primero
ROTULOS = (
    "pcb_",
    "cpu_",
    "ram_",
    "m2_",
    "sata",
    "fuente_",
    "gpu_",
    "aspa_",
    "zocalo_",
)  # lo que de verdad se mira: cede al final


def celda_de(uv):
    x, y = uv[:, 0] * ANCHO, uv[:, 1] * ALTO
    sal = np.full(len(uv), -1)
    for i, (a, b, w, h) in enumerate(SITIO.values()):
        sal[(x >= a) & (x < a + w) & (y >= b) & (y < b + h)] = i
    return sal


def acomodar(usa):
    """La hoja más chica donde caben enteros los rótulos: los granos pueden bajar hasta el tamaño que tienen en la tienda. En la última hoja ceden también, por turno, los adornos y los rótulos."""
    turno = lambda n: 0 if n in GRANOS else 2 if n.startswith(ROTULOS) else 1
    for W, H in HOJAS:
        tam = {n: CELDAS[n][1] for n in usa}
        while not (s := repartir(tam, W, H)):
            op = [n for n in tam if tam[n][0] >= CELDAS[n][0][0] * 1.5 and (turno(n) == 0 or (W, H) == HOJAS[-1])]
            if not op:
                break
            t = min(map(turno, op))
            n = max((n for n in op if turno(n) == t), key=lambda k: tam[k][0] * tam[k][1])
            tam[n] = (tam[n][0] // 2, tam[n][1] // 2)
        if s:
            return W, H, tam, s
    raise ValueError("no cabe")


def hacer(prod, piezas, tex, sal):
    from laminas import PERIODICAS

    ms = leer_glb(f"{piezas}/{prod}_0.glb")
    nombres = list(SITIO)
    ids = {}
    usa = set()
    for k, m in ms.items():
        if k.startswith("vidrio"):
            continue
        ids[k] = celda_de(m[2])
        assert ids[k].min() >= 0, (prod, k)
        usa |= {nombres[i] for i in np.unique(ids[k])}
    W, H, tam, sitio = acomodar(usa)
    A = np.zeros((H, W, 4), "f4")
    N = np.zeros((H, W, 4), "f4")
    A[..., :3] = 0.3
    N[...] = (0.5, 0.5, 0.5, 1)
    nuevo = {}
    for n, (x, y, w, h) in sitio.items():
        g = min(G, w // 16, h // 16)
        q = (w - 2 * g, h - 2 * g)
        nuevo[n] = ((x + g) / W, (y + g) / H, (x + w - g) / W, (y + h - g) / H)
        for D, a in zip((A, N), leer(n, tex)):
            D[y : y + h, x : x + w] = np.pad(
                reducir(a, *q), ((g, g), (g, g), (0, 0)), "wrap" if n in PERIODICAS else "edge"
            )
    todo = []
    for k, m in ms.items():
        uv = np.array(m[2], "f8")
        if k in ids:
            for i in np.unique(ids[k]):
                s = ids[k] == i
                a, b = np.array(rect(nombres[i])), np.array(nuevo[nombres[i]])
                uv[s] = b[:2] + (uv[s] - a[:2]) / (a[2:] - a[:2]) * (b[2:] - b[:2])
        todo.append(uv.astype("<f4"))
    os.makedirs(sal, exist_ok=True)
    np.concatenate(todo).tofile(f"{sal}/{prod}.uv")
    for x, k in ((A, "albedo"), (N, "nra")):
        Image.fromarray((np.clip(x, 0, 1) * 255 + 0.5).astype("u1"), "RGBA").save(
            f"{sal}/{prod}_{k}.png", compress_level=2
        )
    return f"{prod}: {W}x{H}, {len(sitio)} láminas" + "".join(
        f", {n} a {tam[n]}" for n in tam if tam[n] != CELDAS[n][1]
    )


if __name__ == "__main__":
    from functools import partial
    from multiprocessing import Pool

    pz, tex, sal, *nom = sys.argv[1:]
    nom = nom or [f[:-6] for f in sorted(os.listdir(pz)) if f.endswith("_0.glb")]
    with Pool(int(os.environ.get("HILOS", 3))) as p:
        for r in p.imap_unordered(partial(hacer, piezas=pz, tex=tex, sal=sal), nom):
            print(r, flush=True)
