"""Atlas de las piezas de computadora: 4096x2048. python atlas_piezas.py carpeta_tex  ->  piezas_albedo.png (alfa = metal) y piezas_nra.png
rect(nombre) da el rectángulo de cada celda en coordenadas de textura."""

import os, sys

AQ = os.path.dirname(os.path.abspath(__file__))
sys.path[:0] = [AQ, os.path.join(AQ, "..", "comun"), os.path.join(AQ, "..", "vivero")]
import numpy as np
from PIL import Image
from atlas_plantas import reducir, repartir

ANCHO, ALTO, MARGEN = 4096, 2048, 8
_c = lambda w, h, k=2: ((w, h), (w * k, h * k))
CELDAS = {
    "pcb_x67": ((832, 1024), (1248, 1536)),
    "pcb_b65m": ((832, 832), (1408, 1408)),
    "pcb_b76m": ((832, 832), (1408, 1408)),
    "pcb_b76i": ((576, 576), (1408, 1408)),
    "plastico": _c(256, 256),
    "pintura": _c(256, 256),
    "metal": _c(512, 256),
    "acero": _c(256, 256),
    "niquel": _c(256, 256),
    "cobre": _c(128, 256),
    "goma": _c(128, 128),
    "cable": _c(128, 256),
    "aletas": _c(256, 256),
    "malla": _c(512, 512),
    "hex": _c(256, 256),
    "contactos": _c(512, 64),
    "conector": _c(128, 128),
    "ranura": _c(320, 64),
    "pcb": _c(512, 256),
    "carton": _c(256, 256),
    "madera": _c(512, 256),
    "tela": _c(128, 128),
    "chip": _c(128, 128, 4),
    "chip_mem": _c(128, 96, 4),
    "bobina": _c(64, 64),
    "tapa_cap": _c(64, 64, 4),
    "pila": _c(128, 128),
    "tornillo": _c(64, 64),
    "puertos": _c(512, 256),
    "zocalo_am5": _c(256, 256),
    "zocalo_lga": _c(256, 256),
    "luz": _c(32, 32),
    **{f"cpu_{p}": _c(256, 256, 4) for p in ("puma-3", "kuntur-5", "puma-7", "kuntur-9")},
    "pads_am5": _c(256, 256, 3),
    "pads_lga": _c(256, 212, 3),
    **{f"ram_{p}": _c(512, 128, 4) for p in ("d4_16", "d4_32", "d5_32", "d5_64")},
    "m2_1": _c(512, 144, 4),
    "m2_2": _c(512, 144, 4),
    "sata_et": _c(384, 268, 4),
    **{f"fuente_{p}": _c(448, 256, 3) for p in ("450", "650", "600s", "850")},
    **{f"gpu_{p}": _c(512, 88, 3) for p in ("50", "60", "70", "90")},
    "dorso": _c(960, 360),
    "aspa_wayra": _c(128, 128, 4),
    "aspa_inti": _c(128, 128, 4),
}
# añadidas en el hueco de abajo: así las demás no cambian de sitio
APARTE = {
    "pacha_io": ((0, 1640), _c(128, 400, 3)),
    "pacha_b": ((352, 1640), _c(128, 400, 3)),
    "pacha_chip": ((128, 1640), _c(224, 256, 4)),
    "piedra": ((480, 1640), _c(256, 256)),
    "faja": ((736, 1640), _c(512, 96, 4)),
    "rumi": ((128, 1896), _c(224, 64, 3)),
    "rumi_osc": ((128, 1960), _c(224, 64, 3)),
}
SITIO = repartir({n: t[0] for n, t in CELDAS.items()}, ANCHO, ALTO)
assert SITIO, "el atlas no cabe"
for n, ((x, y), t) in APARTE.items():
    w, h = t[0]
    assert (
        x + w <= ANCHO
        and y + h <= ALTO
        and all(x >= a + c or a >= x + w or y >= b + d or b >= y + h for a, b, c, d in SITIO.values())
    ), n
    SITIO[n] = (x, y, w, h)
    CELDAS[n] = t
LUCES = ["luz", "gpu_50", "gpu_60", "gpu_70", "gpu_90"]  # celdas que alumbran cuando la computadora está encendida


def rect(nombre, margen=MARGEN):
    """(u0, v0, u1, v1) de la celda, con margen contra el sangrado de los mipmaps."""
    x, y, w, h = SITIO[nombre]
    m = min(margen, w // 32, h // 32)
    return ((x + m) / ANCHO, (y + m) / ALTO, (x + w - m) / ANCHO, (y + h - m) / ALTO)


def _borde(x, w, h, periodica):
    """La celda visible empieza dentro del margen: el margen repite el borde (o el otro lado, si la textura se repite)."""
    m = min(MARGEN, w // 32, h // 32)
    c = reducir(x, w - 2 * m, h - 2 * m)
    return np.pad(c, ((m, m), (m, m), (0, 0)), "wrap" if periodica else "edge")


def fina(nombre, tex):
    """Celda a la resolución de cerca, guardada para no repetirla."""
    r = f"{tex}/laminas/{nombre}"
    W, H = CELDAS[nombre][1]
    fuente = max(
        os.path.getmtime(f"{AQ}/{p}.py")
        for p in ("laminas", "lienzo", *(("circuito", "placas") if nombre.startswith("pcb") else ()))
    )
    if not (
        os.path.exists(r + "_nra.npy")
        and os.path.getmtime(r + "_nra.npy") > fuente
        and np.load(r + "_nra.npy", mmap_mode="r").shape[:2] == (H, W)
    ):
        os.makedirs(tex + "/laminas", exist_ok=True)
        if nombre == "luz":
            A = np.ones((H, W, 4), "f4")
            A[..., 3] = 0
            N = np.ones((H, W, 4), "f4") * np.array([0.5, 0.5, 0.35, 1], "f4")
        else:
            from laminas import componer

            A, N = componer(nombre, W, H)
        np.save(r + "_albedo.npy", (np.clip(A, 0, 1) * 65535).astype("u2"))
        np.save(r + "_nra.npy", (np.clip(N, 0, 1) * 65535).astype("u2"))
    return nombre


def leer(nombre, tex):
    return tuple(np.load(f"{tex}/laminas/{nombre}_{k}.npy").astype("f4") / 65535 for k in ("albedo", "nra"))


def crear(tex):
    from functools import partial
    from multiprocessing import Pool
    from laminas import PERIODICAS

    with Pool(int(os.environ.get("HILOS", 5))) as p:
        for n in p.imap_unordered(partial(fina, tex=tex), CELDAS):
            print(n, end=" ", flush=True)
    A = np.zeros((ALTO, ANCHO, 4), "f4")
    N = np.zeros((ALTO, ANCHO, 4), "f4")
    A[..., :3] = 0.3
    N[...] = (0.5, 0.5, 0.5, 1)
    for n, (x, y, w, h) in SITIO.items():
        a, b = leer(n, tex)
        A[y : y + h, x : x + w] = _borde(a, w, h, n in PERIODICAS)
        N[y : y + h, x : x + w] = _borde(b, w, h, n in PERIODICAS)
    for x, k in ((A, "albedo"), (N, "nra")):
        Image.fromarray((np.clip(x, 0, 1) * 255 + 0.5).astype("u1"), "RGBA").save(
            f"{tex}/piezas_{k}.png", compress_level=4
        )
    Image.fromarray((np.clip(A[..., :3], 0, 1) * 255).astype("u1")).resize((2048, 1024), Image.LANCZOS).save(
        f"{tex}/_ver_piezas.png"
    )
    print("\natlas listo")


def grande(tex, k=2):
    """El mismo atlas a k veces su tamaño, solo para las fotos del catálogo y de las cajas."""
    from laminas import PERIODICAS
    from atlas_plantas import reducir as r

    for q, n in enumerate(("albedo", "nra")):
        A = np.full((ALTO * k, ANCHO * k, 4), 128, "u1")
        for c, (x, y, w, h) in SITIO.items():
            a = leer(c, tex)[q]
            m = min(MARGEN, w // 32, h // 32) * k
            W, H = w * k - 2 * m, h * k - 2 * m
            b = (
                r(a, W, H)
                if a.shape[0] >= H
                else np.stack(
                    [np.asarray(Image.fromarray(a[..., i]).resize((W, H), Image.BICUBIC)) for i in range(4)], -1
                )
            )
            A[y * k : (y + h) * k, x * k : (x + w) * k] = (
                np.clip(np.pad(b, ((m, m), (m, m), (0, 0)), "wrap" if c in PERIODICAS else "edge"), 0, 1) * 255 + 0.5
            ).astype("u1")
        Image.fromarray(A, "RGBA").save(f"{tex}/piezas{k}x_{n}.png", compress_level=2)


if __name__ == "__main__":
    grande(sys.argv[1]) if sys.argv[2:] == ["grande"] else crear(sys.argv[1])
