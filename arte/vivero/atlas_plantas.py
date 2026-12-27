"""Atlas de hojas, flores, frutos, tallos, tierra, macetas y tejidos: 4096x2048, con más sitio para lo que más se ve.
python atlas_plantas.py carpeta_tex          crea plantas_albedo.png y plantas_nra.png
rect(nombre) da el rectángulo de cada celda en coordenadas de textura (las mallas se construyen con él)."""

import os, sys

sys.path[:0] = [
    os.path.dirname(os.path.abspath(__file__)),
    os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "comun"),
]
import numpy as np
from PIL import Image

ANCHO, ALTO, MARGEN = 4096, 2048, 8
# celda: (ancho, alto) en el atlas de la tienda, (ancho, alto) en la textura de cerca
CELDAS = {
    "monstera": ((512, 1024), (1024, 2048)),
    "calathea": ((512, 1024), (1024, 2048)),
    "cuna": ((256, 1024), (512, 2048)),
    "sansevieria": ((256, 1024), (512, 2048)),
    "barro": ((512, 1024), (1024, 1024)),
    "sabila": ((256, 1024), (512, 2048)),
    "cereus": ((256, 1024), (512, 2048)),
    "hoja_maiz": ((256, 1024), (512, 2048)),
    "potus": ((512, 512), (1024, 1024)),
    "geranio": ((512, 512), (1024, 1024)),
    "ceramica": ((512, 512), (1024, 1024)),
    "tierra": ((512, 512), (512, 1024)),
    "mimbre": ((512, 512), (1024, 1024)),
    "aguayo": ((512, 512), (1024, 1024)),
    "orquidea": ((256, 512), (512, 1024)),
    "barril": ((256, 512), (512, 1024)),
    "echeveria": ((256, 512), (1024, 1024)),
    "zamio": ((256, 512), (512, 1024)),
    "albahaca": ((256, 512), (1024, 1024)),
    "hierbabuena": ((256, 512), (1024, 1024)),
    "espata": ((256, 512), (512, 1024)),
    "hoja_papa": ((256, 512), (1024, 1024)),
    "papa_piel": ((256, 512), (1024, 1024)),
    "panca": ((256, 512), (512, 1024)),
    "mazorca": ((256, 512), (1024, 1024)),
    "quinua_grano": ((256, 512), (1024, 1024)),
    "hoja_aji": ((256, 512), (512, 1024)),
    "petalo": ((256, 256), (1024, 1024)),
    "buganvilla": ((256, 256), (512, 1024)),
    "plastico": ((256, 256), (512, 512)),
    "hoja_quinua": ((256, 256), (512, 1024)),
    "aji_piel": ((128, 512), (512, 1024)),
    "tallo": ((128, 512), (256, 512)),
    "corteza": ((128, 512), (256, 512)),
    "helecho": ((128, 256), (256, 512)),
    "lavanda": ((128, 256), (256, 512)),
    "cantuta": ((128, 256), (512, 1024)),
    "romero": ((128, 256), (256, 512)),
    "labelo": ((128, 256), (512, 512)),
    "petalo_geranio": ((128, 256), (512, 512)),
    "espiga": ((128, 256), (512, 512)),
    "tubo_cantuta": ((128, 256), (512, 512)),
    "bractea": ((128, 256), (512, 1024)),
}
# celdas añadidas en el hueco libre: así las demás no cambian de sitio
APARTE = {
    "chulucanas": ((3072, 1536), (512, 512), (1024, 1024)),
    "torito_1": ((3584, 1536), (512, 512), (1024, 1024)),
    "torito_2": ((2560, 1536), (512, 512), (1024, 1024)),
    "hoja_hortensia": ((2304, 1536), (256, 512), (1024, 1024)),
    "sepalo": ((128, 1792), (128, 256), (512, 512)),
    "cana": ((256, 1792), (128, 256), (512, 512)),
    "mate": ((384, 1792), (256, 256), (512, 512)),
    "farol": ((640, 1792), (256, 256), (1024, 1024)),
    # costa y selva: se pintan en hojas_regiones.py
    "fitonia": ((896, 1792), (256, 256), (1024, 1024)),
    "hoja_algodon": ((1152, 1792), (256, 256), (1024, 1024)),
    "fibra": ((1408, 1792), (128, 256), (512, 512)),
    "totora": ((1536, 1792), (256, 256), (1024, 1024)),
    "kene": ((1792, 1792), (512, 256), (2048, 1024)),
}


def repartir(tam, W, H):
    """Reparte rectángulos en un lienzo W x H: los altos primero, cada uno en el hueco que menos sobra. Devuelve {nombre: (x, y, w, h)} o None."""
    libres = [(0, 0, W, H)]
    sal = {}
    for n, (w, h) in sorted(tam.items(), key=lambda t: (-t[1][1], -t[1][0], t[0])):
        op = [(l[2] * l[3] - w * h, l[1], l[0], l) for l in libres if l[2] >= w and l[3] >= h]
        if not op:
            return None
        x, y, lw, lh = min(op)[3]
        libres.remove((x, y, lw, lh))
        sal[n] = (x, y, w, h)
        libres += [r for r in ((x + w, y, lw - w, h), (x, y + h, lw, lh - h)) if r[2] and r[3]]
    return sal


SITIO = repartir({n: t[0] for n, t in CELDAS.items()}, ANCHO, ALTO)
assert SITIO, "el atlas no cabe"
for n, ((x, y), t, c) in APARTE.items():
    assert all(x >= a + w or a >= x + t[0] or y >= b + h or b >= y + t[1] for a, b, w, h in SITIO.values()), n
    SITIO[n] = (x, y, *t)
    CELDAS[n] = (t, c)


def rect(nombre, margen=MARGEN):
    """(u0, v0, u1, v1) de la celda, con margen contra el sangrado de los mipmaps."""
    x, y, w, h = SITIO[nombre]
    m = min(margen, w // 32, h // 32)
    return ((x + m) / ANCHO, (y + m) / ALTO, (x + w - m) / ANCHO, (y + h - m) / ALTO)


def reducir(x, w, h):
    """Promedia una imagen de canales sueltos a w x h."""
    return np.dstack(
        [
            np.asarray(
                Image.fromarray(x[..., k].astype("f4"), "F").resize(
                    (w, h), Image.BOX if x.shape[1] % w == 0 and x.shape[0] % h == 0 else Image.LANCZOS
                )
            )
            for k in range(x.shape[2])
        ]
    )


def fina(nombre, tex):
    """Celda a la resolución de cerca, guardada para no repetirla."""
    import hojas, hojas_regiones

    reg = nombre in hojas_regiones.NUEVAS
    r = f"{tex}/hojas/{nombre}"
    W, H = CELDAS[nombre][1]
    W, H = max(W, 512), max(H, 1024)
    aqui = os.path.dirname(os.path.abspath(__file__))
    fuente = max(
        os.path.getmtime(p)
        for p in ((aqui + "/hojas_regiones.py",) if reg else (aqui + "/hojas.py", aqui + "/../comun/tejido.py"))
    )
    if not (
        os.path.exists(r + "_nra.npy")
        and os.path.getmtime(r + "_nra.npy") > fuente
        and np.load(r + "_nra.npy", mmap_mode="r").shape[:2] == (H, W)
    ):
        os.makedirs(tex + "/hojas", exist_ok=True)
        sem = 100 + list(CELDAS).index(nombre) * 17
        A, N = (
            hojas_regiones.componer(nombre, W, H, sem)
            if reg
            else hojas.componer(nombre, W, H, sem, tex + "/suelo_maceta")
        )
        np.save(r + "_albedo.npy", (np.clip(A, 0, 1) * 65535).astype("u2"))
        np.save(r + "_nra.npy", (np.clip(N, 0, 1) * 65535).astype("u2"))
    return nombre


def leer(nombre, tex):
    return tuple(np.load(f"{tex}/hojas/{nombre}_{k}.npy").astype("f4") / 65535 for k in ("albedo", "nra"))


def crear(tex):
    from multiprocessing import Pool
    from functools import partial

    with Pool(int(os.environ.get("HILOS", 5))) as p:
        for n in p.imap_unordered(partial(fina, tex=tex), CELDAS):
            print(n, end=" ", flush=True)
    A = np.zeros((ALTO, ANCHO, 4), "f4")
    N = np.zeros((ALTO, ANCHO, 4), "f4")
    A[..., :3] = 0.3
    N[...] = (0.5, 0.5, 0.8, 1)
    for n, (x, y, w, h) in SITIO.items():
        a, b = leer(n, tex)
        A[y : y + h, x : x + w] = reducir(a, w, h)
        N[y : y + h, x : x + w] = reducir(b, w, h)
    for x, k in ((A, "albedo"), (N, "nra")):
        Image.fromarray((np.clip(x, 0, 1) * 255 + 0.5).astype("u1"), "RGBA").save(
            f"{tex}/plantas_{k}.png", compress_level=4
        )
    Image.fromarray((A[..., :3] * 255).astype("u1")).resize((2048, 1024), Image.LANCZOS).save(f"{tex}/_ver_plantas.png")
    print("\natlas listo")


if __name__ == "__main__":
    crear(sys.argv[1])
