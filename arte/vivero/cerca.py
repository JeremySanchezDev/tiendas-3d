"""Texturas para ver cada producto de cerca: reúne solo sus celdas, a mucha más resolución, y recoloca las coordenadas de su malla.
python cerca.py carpeta_plantas carpeta_tex salida [producto...]   ->  salida/<producto>.glb, _albedo.png y _nra.png (2048x2048)"""

import os, sys

sys.path[:0] = [
    os.path.dirname(os.path.abspath(__file__)),
    os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "comun"),
]
import numpy as np
from PIL import Image
from atlas_plantas import ALTO, ANCHO, CELDAS, SITIO, fina, leer, rect, reducir, repartir
from malla import escribir_glb, leer_glb

LADO = 2048
# lo que de verdad se mira en cada producto se queda con toda su resolución
PRINCIPAL = dict(
    orquidea=["petalo"],
    geranio=["geranio"],
    lavanda=["espiga"],
    cantuta=["cantuta", "tubo_cantuta"],
    buganvilla=["bractea"],
    cuna=["cuna"],
    potus=["potus"],
    hortensia=["sepalo", "hoja_hortensia"],
    canasta_aguaymanto=["farol", "aji_piel"],
)


def celda_de(uv):
    """Índice de celda de cada vértice."""
    x, y = uv[:, 0] * ANCHO, uv[:, 1] * ALTO
    sal = np.full(len(uv), -1)
    for i, (a, b, w, h) in enumerate(SITIO.values()):
        sal[(x >= a) & (x < a + w) & (y >= b) & (y < b + h)] = i
    return sal


def hacer(prod, plantas, tex, sal):
    ms = leer_glb(f"{plantas}/{prod}_0.glb")
    nombres = list(SITIO)
    usa = {}
    ids = {}
    for k, m in ms.items():
        ids[k] = celda_de(m[2])
        assert ids[k].min() >= 0, (prod, k)
        for i in np.unique(ids[k]):
            usa[nombres[i]] = usa.get(nombres[i], 0) + 1
    tam = {n: CELDAS[n][1] for n in usa}
    pri = PRINCIPAL.get(prod, [prod])
    while not (sitio := repartir(tam, LADO, LADO)):  # si no cabe, cede la celda secundaria más grande
        op = sorted(((w * h * (0.2 if n in pri else 1), n) for n, (w, h) in tam.items()), reverse=True)
        n = op[0][1]
        w, h = tam[n]
        tam[n] = (w // 2, h) if w >= h else (w, h // 2)
    A = np.zeros((LADO, LADO, 4), "f4")
    N = np.zeros((LADO, LADO, 4), "f4")
    A[..., :3] = 0.3
    N[...] = (0.5, 0.5, 0.8, 1)
    nuevo = {}
    for n, (x, y, w, h) in sitio.items():
        fina(n, tex)
        a, b = leer(n, tex)
        A[y : y + h, x : x + w] = reducir(a, w, h) if a.shape[:2] != (h, w) else a
        N[y : y + h, x : x + w] = reducir(b, w, h) if b.shape[:2] != (h, w) else b
        g = 10
        nuevo[n] = ((x + g) / LADO, (y + g) / LADO, (x + w - g) / LADO, (y + h - g) / LADO)
    out = {}
    for k, m in ms.items():
        uv = m[2].copy()
        for i in np.unique(ids[k]):
            q = ids[k] == i
            a, b = np.array(rect(nombres[i])), np.array(nuevo[nombres[i]])
            uv[q] = b[:2] + (uv[q] - a[:2]) / (a[2:] - a[:2]) * (b[2:] - b[:2])
        out[k] = (m[0], m[1], uv, m[3], m[4])
    os.makedirs(sal, exist_ok=True)
    escribir_glb(f"{sal}/{prod}.glb", out)
    for x, k in ((A, "albedo"), (N, "nra")):
        Image.fromarray((np.clip(x, 0, 1) * 255 + 0.5).astype("u1"), "RGBA").save(
            f"{sal}/{prod}_{k}.png", compress_level=3
        )
    return (
        prod
        + ": "
        + ", ".join(f"{n} {w}x{h}" for n, (_, _, w, h) in sorted(sitio.items(), key=lambda t: -t[1][2] * t[1][3]))
    )


if __name__ == "__main__":
    from functools import partial
    from multiprocessing import Pool

    pl, tex, sal, *nom = sys.argv[1:]
    nom = nom or [
        p
        for p in (f[:-6] for f in sorted(os.listdir(pl)) if f.endswith("_0.glb"))
        if p
        not in (
            "palmera",
            "platano",
            "potus_colgante",
            "maceta_vivero",
            "clarin",
            "torito",
            "maceta_chulucanas",
            "chaquitaclla",
            "palita",
            "papa_cosecha",
            "mazorca",
            "aji_cosecha",
            "panoja",
            "canasta_vacia",
            "papa",
            "maiz",
            "quinua",
            "aji",
        )
    ]
    with Pool(int(os.environ.get("HILOS", 3))) as p:
        for r in p.imap_unordered(partial(hacer, plantas=pl, tex=tex, sal=sal), nom):
            print(r, flush=True)
