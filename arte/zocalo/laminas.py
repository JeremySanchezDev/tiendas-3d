"""Superficies de las piezas: metales, plásticos, mallas, contactos, etiquetas y circuitos. componer(nombre, W, H) -> (albedo+metal, normal+rugosidad+oclusión)."""

import os, sys

sys.path[:0] = [
    os.path.dirname(os.path.abspath(__file__)),
    os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "comun"),
]
import numpy as np
from circuito import base, dibujar, generico
from lienzo import GLIFO, Lienzo, lin
from ruido import azar, celular, espectral, mezcla, suave

# muestras lisas: tamaño real en milímetros. Con esto la malla sabe cuánta superficie cubre cada celda
MM = {
    "plastico": (60, 60),
    "pintura": (140, 140),
    "metal": (160, 80),
    "acero": (160, 160),
    "niquel": (60, 60),
    "cobre": (30, 60),
    "goma": (40, 40),
    "cable": (9, 18),
    "aletas": (64, 64),
    "malla": (96, 96),
    "hex": (84, 84),
    "contactos": (64, 8),
    "conector": (16.8, 16.8),
    "ranura": (40, 8),
    "pcb": (120, 60),
    "carton": (200, 200),
    "madera": (240, 120),
    "tela": (30, 30),
    "piedra": (120, 120),
    "faja": (160, 30),
}
PERIODICAS = {"malla", "hex", "aletas", "contactos", "conector", "ranura", "cable", "tela"}


def _ruido(W, H, k, mm, color, rug, metal, f):
    L = Lienzo(*mm, W / mm[0], color, rug, metal)
    f(L)
    return L


def plastico(L):
    g, f = espectral(L.H, L.W, 1.0, 1), espectral(L.H, L.W, 0.2, 2)
    L.C *= (1 + g * 0.010)[..., None]
    L.Z += g * 0.010 + f * 0.006
    L.R += f * 0.015 + g * 0.02


def pintura(L):
    g, f = espectral(L.H, L.W, 1.2, 3), espectral(L.H, L.W, 0.3, 4)
    L.C *= (1 + g * 0.008)[..., None]
    L.Z += f * 0.010 + g * 0.008
    L.R += g * 0.02 + f * 0.012


def metal(L):
    a, b, c = (
        espectral(L.H, L.W, 1.0, 5, estirar=(1, 60)),
        espectral(L.H, L.W, 0.5, 6, estirar=(1, 90)),
        espectral(L.H, L.W, 2.4, 7),
    )
    L.C *= (1 + a * 0.030 + b * 0.022 + c * 0.015)[..., None]
    L.R += a * 0.035 + b * 0.03 + c * 0.015
    L.Z += b * 0.0035


def acero(L):
    d1, d2, i = celular(L.H, L.W, 260, 8)
    q = azar(8).random((260, 2))
    g = espectral(L.H, L.W, 1.4, 9)
    L.C *= (0.93 + 0.12 * q[i, 0] + g * 0.012)[..., None]
    L.R += (q[i, 1] - 0.5) * 0.16 + g * 0.015
    L.Z += espectral(L.H, L.W, 0.8, 10) * 0.002


def niquel(L):
    g, a = espectral(L.H, L.W, 2.2, 11), espectral(L.H, L.W, 0.7, 12, estirar=(1, 40))
    L.C *= (1 + g * 0.012 + a * 0.012)[..., None]
    L.R += g * 0.018 + a * 0.03
    r = azar(12)
    L.capa()
    for _ in range(26):
        x, y, t = r.uniform(0, 60), r.uniform(0, 60), r.uniform(0, 3.14)
        n = r.uniform(2, 14)
        L.linea([(x, y), (x + n * np.cos(t), y + n * np.sin(t))], 0.05)
    L.pinta(rug=0.42, a=0.35)


def cobre(L):
    g, a = espectral(L.H, L.W, 2.0, 13), espectral(L.H, L.W, 0.7, 14, estirar=(30, 1))
    L.C = mezcla(L.C, np.array([0.72, 0.42, 0.30]), np.clip(0.25 + g * 0.16, 0, 0.6)) * (1 + a * 0.02)[..., None]
    L.R += g * 0.03 + a * 0.03


def goma(L):
    g, f = espectral(L.H, L.W, 1.0, 15), espectral(L.H, L.W, 0.1, 16)
    L.C *= (1 + g * 0.02)[..., None]
    L.Z += f * 0.012 + g * 0.012


def cable(L):
    """Malla trenzada que forra los cables."""
    y, x = np.mgrid[0 : L.H, 0 : L.W]
    u, v = x / L.W * 6, y / L.H * 12
    i = np.floor(u + v) % 2 == np.floor(u - v) % 2
    a = np.where(i, (u + v) % 1, (u - v) % 1)
    b = np.where(i, (u - v) % 1, (u + v) % 1)
    h = np.sin(np.pi * a) ** 0.5 * (0.55 + 0.45 * np.sin(np.pi * b))
    f = np.sin(a * np.pi * 8) * 0.10
    L.C *= (0.62 + 0.38 * h + f * 0.5)[..., None]
    L.Z += h * 0.22 + f * 0.06
    L.O = 0.45 + 0.55 * h


def aletas(L):
    """Canto de un paquete de aletas de aluminio, una cada 2 mm (corren a lo largo de x)."""
    y = (np.arange(L.H) + 0.5) / L.k
    t = np.abs((y % 2) - 1)
    a = suave(0.38, 0.22, t)[:, None]
    g = espectral(L.H, L.W, 1.0, 17, estirar=(1, 20))
    L.C = L.C * (0.035 + 0.965 * a)[..., None] * (1 + g * 0.03)[..., None]
    L.M = np.broadcast_to(a, L.M.shape).copy()
    L.O = np.broadcast_to(0.12 + 0.88 * a, L.O.shape).copy()
    L.Z += -(1 - a) * 0.5
    L.R += (1 - a) * 0.4 + g * 0.03


def _panal(L, paso, r, hondo):
    """Agujeros al tresbolillo que se repiten exactos en la celda."""
    nx, ny = round(L.mw / paso), round(L.mh / (paso * 0.866))
    ny += ny % 2
    px, py = L.mw / nx, L.mh / ny
    L.capa()
    for j in range(-1, ny + 1):
        for i in range(-1, nx + 1):
            L.disco((i + 0.5 * (j % 2) + 0.25) * px, (j + 0.5) * py, r)
    m = L.mascara()
    L.pinta((0.012, 0.012, 0.013), 0, 0.95, None, 0.15)
    L.Z -= m * hondo


def malla(L):
    pintura(L)
    _panal(L, 3.0, 1.02, 0.5)


def hexa(L):
    pintura(L)
    nx, ny = 12, 14
    px, py = L.mw / nx, L.mh / ny
    L.capa()
    for j in range(-1, ny + 1):
        for i in range(-1, nx + 1):
            c = ((i + 0.5 * (j % 2) + 0.25) * px, (j + 0.5) * py)
            L.poli([(c[0] + 3.05 * np.sin(t), c[1] + 3.05 * np.cos(t)) for t in np.arange(6) * np.pi / 3])
    m = L.mascara()
    L.pinta((0.012, 0.012, 0.013), 0, 0.95, None, 0.15)
    L.Z -= m * 0.6


def contactos(L):
    L.capa()
    [L.caja(i * 1.0 + 0.16, 0.3, i * 1.0 + 0.84, L.mh, 0.1) for i in range(64)]
    L.pinta((0.93, 0.71, 0.36), 1, 0.24, 0.06)
    L.R += L.M * espectral(L.H, L.W, 1.5, 18) * 0.03


def conector(L):
    plastico(L)
    L.capa()
    [L.caja(i * 4.2 + 0.45, j * 4.2 + 0.45, i * 4.2 + 3.75, j * 4.2 + 3.75, 0.35) for i in range(4) for j in range(4)]
    L.pinta((0.010, 0.010, 0.011), 0, 0.8, -1.4, 0.3)
    L.capa()
    [L.caja(i * 4.2 + 1.5, j * 4.2 + 1.5, i * 4.2 + 2.7, j * 4.2 + 2.7, 0.2) for i in range(4) for j in range(4)]
    L.pinta((0.72, 0.66, 0.52), 1, 0.3, 0.8, 0.75)


def ranura(L):
    plastico(L)
    L.capa()
    L.caja(-1, 2.9, 41, 5.1)
    L.pinta((0.008, 0.008, 0.009), 0, 0.8, -1.6, 0.2)
    L.capa()
    [L.caja(i * 1.0 + 0.22, y0, i * 1.0 + 0.78, y0 + 0.75) for i in range(40) for y0 in (2.55, 4.70)]
    L.pinta((0.90, 0.68, 0.34), 1, 0.28, -0.3, 0.6)


def carton(L):
    g, f, a = espectral(L.H, L.W, 1.6, 20), espectral(L.H, L.W, 0.4, 21), espectral(L.H, L.W, 1.0, 22, estirar=(1, 9))
    L.C *= (1 + g * 0.03 + f * 0.03 + a * 0.03)[..., None]
    L.Z += f * 0.02 + a * 0.02
    L.R += f * 0.02


def madera(L):
    a, b, c = (
        espectral(L.H, L.W, 1.8, 23, estirar=(1, 26)),
        espectral(L.H, L.W, 0.8, 24, estirar=(1, 40)),
        espectral(L.H, L.W, 2.6, 25, estirar=(1, 5)),
    )
    L.C *= (1 + a * 0.07 + b * 0.05 + c * 0.05)[..., None]
    L.Z += b * 0.015 + a * 0.02
    L.R += b * 0.03


def tela(L):
    y, x = np.mgrid[0 : L.H, 0 : L.W]
    u, v = x / L.W * 30, y / L.H * 30
    i = (np.floor(u) + np.floor(v)) % 2 == 0
    h = np.where(
        i,
        np.sin(np.pi * (u % 1)) ** 0.6 * (0.6 + 0.4 * np.sin(np.pi * (v % 1))),
        np.sin(np.pi * (v % 1)) ** 0.6 * (0.6 + 0.4 * np.sin(np.pi * (u % 1))),
    )
    L.C *= (0.66 + 0.34 * h)[..., None]
    L.Z += h * 0.2
    L.O = 0.55 + 0.45 * h


def piedra(L):
    """Andesita labrada: grano fino, motas claras y oscuras y el picado del cincel."""
    a, b, f = espectral(L.H, L.W, 1.6, 40), espectral(L.H, L.W, 2.4, 41), espectral(L.H, L.W, 0.5, 42)
    c, o = espectral(L.H, L.W, 0.35, 43, corte=0.5), espectral(L.H, L.W, 0.35, 44, corte=0.5)
    claro, oscuro = suave(1.7, 2.6, c), suave(1.6, 2.5, o)
    L.C *= (1 + a * 0.045 + b * 0.05 + f * 0.035)[..., None] * np.array([1.0, 0.985, 0.955])
    L.C *= (1 + claro * 0.22 - oscuro * 0.34)[..., None]
    L.Z += a * 0.10 + f * 0.05 - oscuro * 0.05
    L.R += f * 0.03
    L.O *= 1 - np.clip(-a - 1.2, 0, 1) * 0.25


LISAS = {
    "plastico": (plastico, 0.92, 0.52, 0),
    "pintura": (pintura, 0.92, 0.46, 0),
    "metal": (metal, 0.91, 0.34, 1),
    "acero": (acero, 0.74, 0.40, 1),
    "niquel": (niquel, (0.83, 0.80, 0.76), 0.20, 1),
    "cobre": (cobre, (0.93, 0.62, 0.47), 0.27, 1),
    "goma": (goma, 0.90, 0.84, 0),
    "cable": (cable, 0.90, 0.72, 0),
    "aletas": (aletas, 0.90, 0.32, 1),
    "malla": (malla, 0.92, 0.48, 0),
    "hex": (hexa, 0.92, 0.48, 0),
    "contactos": (contactos, (0.05, 0.052, 0.056), 0.45, 0),
    "conector": (conector, 0.92, 0.5, 0),
    "ranura": (ranura, 0.92, 0.5, 0),
    "carton": (carton, 0.9, 0.86, 0),
    "madera": (madera, 0.86, 0.55, 0),
    "tela": (tela, 0.9, 0.9, 0),
    "piedra": (piedra, 0.62, 0.80, 0),
}


# ───────── piezas pequeñas dibujadas de frente
def chip(L, t="PCH 76", s="2612 TWN"):
    plastico(L)
    L.capa().disco(1.6, 1.6, 0.45)
    L.pinta((0.12, 0.12, 0.125), rug=0.7, z=-0.05)
    L.capa().texto(L.mw / 2, L.mh * 0.40, t, L.mh * 0.13, 600, "mm").texto(
        L.mw / 2, L.mh * 0.62, s, L.mh * 0.09, 500, "mm"
    )
    L.pinta((0.52, 0.53, 0.54), rug=0.62)


def dibujo(n, W, H):
    k = lambda mw: W / mw
    if n == "chip":
        L = Lienzo(12, 12, k(12), (0.045, 0.046, 0.05), 0.46)
        chip(L)
        return L
    if n == "chip_mem":
        L = Lienzo(12, 9, k(12), (0.045, 0.046, 0.05), 0.44)
        chip(L, "YCH-D4K8", "16Gb  A26")
        return L
    if n == "bobina":
        L = Lienzo(8, 8, k(8), (0.20, 0.20, 0.205), 0.44, 0.55)
        plastico(L)
        L.capa().texto(4, 4.1, "R22", 2.2, 600, "mm")
        L.pinta((0.62, 0.62, 0.62), 0, 0.6)
        return L
    if n == "tapa_cap":
        L = Lienzo(8, 8, k(8), (0.80, 0.81, 0.82), 0.30, 1)
        metal(L)
        L.capa().aro(4, 4, 3.95, 0.5)
        L.pinta((0.30, 0.30, 0.31), 1, 0.4, -0.2)
        L.capa().poli([(4 + 4 * np.cos(u), 4 + 4 * np.sin(u)) for u in np.linspace(0.35, 2.79, 14)])
        L.pinta((0.10, 0.10, 0.11), 0, 0.5, a=0.94)
        L.capa().texto(4, 2.6, "270", 1.35, 600, "mm").texto(4, 4.45, "16V", 1.1, 500, "mm")
        L.pinta((0.18, 0.18, 0.19), 0, 0.5)
        return L
    if n == "pila":
        L = Lienzo(20, 20, k(20), (0.82, 0.82, 0.81), 0.26, 1)
        niquel_ = espectral(L.H, L.W, 1.6, 30)
        L.R += niquel_ * 0.03
        L.capa().aro(10, 10, 9.9, 0.5).aro(10, 10, 7.6, 0.16)
        L.pinta((0.62, 0.62, 0.61), 1, 0.36, -0.1)
        L.capa().texto(10, 7, "CR2032", 2.0, 600, "mm").texto(10, 10.6, "3V", 2.2, 600, "mm").texto(
            10, 14, "+", 3, 600, "mm"
        )
        L.pinta((0.46, 0.46, 0.45), 1, 0.45, -0.05)
        return L
    if n == "tornillo":
        L = Lienzo(8, 8, k(8), (0.70, 0.70, 0.69), 0.30, 1)
        L.capa().disco(4, 4, 3.9)
        m = L.mascara()
        L.C *= m[..., None] * 0.75 + 0.25
        L.capa().aro(4, 4, 3.9, 0.5)
        L.pinta((0.5, 0.5, 0.5), 1, 0.4, -0.35)
        L.capa().caja(3.45, 1.7, 4.55, 6.3, 0.3).caja(1.7, 3.45, 6.3, 4.55, 0.3)
        L.pinta((0.06, 0.06, 0.06), 1, 0.6, -0.6, 0.4)
        return L
    if n in ("puertos", "puertos_b"):
        return puertos(k(64))
    if n.startswith("pcb_"):
        return dibujar("pacha-" + n[4:], W / {"x67": 244, "b65m": 244, "b76m": 244, "b76i": 170}[n[4:]])
    if n == "pcb":
        return generico(k(120))
    if n.startswith("cpu_"):
        return cpu(n[4:], k(38))
    if n in ("pads_am5", "pads_lga"):
        return pads(n, k(40 if n == "pads_am5" else 45))
    if n.startswith("ram_"):
        return ram(n, k(133.4))
    if n.startswith("m2_"):
        return m2(n, k(76))
    if n == "sata_et":
        return sata_et(k(100))
    if n.startswith("fuente_"):
        return fuente_et(n, k(140))
    if n.startswith("gpu_"):
        return gpu_et(n, k(150))
    if n == "faja":  # cinta tejida del asa: la misma técnica de la manta del vivero, con otra trama
        from tejido import tejer

        L = Lienzo(160, 30, k(160), (1, 1, 1), 0.88)
        c, z, o = tejer(L.W, L.H, 150, 34, 12, banda=11)
        g = tejer(L.H, L.W, 34, 150, 12, banda=10)
        L.C[:] = np.transpose(g[0], (1, 0, 2))
        L.Z += g[1].T * 0.22
        L.O *= g[2].T
        return L
    if n == "dorso":
        return dorso(k(300))
    if n in ("pacha_io", "pacha_b", "pacha_chip"):
        return pacha(n, k(70 if n == "pacha_chip" else 40))
    if n in ("rumi", "rumi_osc"):
        c = (0.80, 0.81, 0.82) if n == "rumi" else (0.12, 0.125, 0.13)
        L = Lienzo(48, 14, k(48), (0.055, 0.057, 0.062) if n == "rumi" else (0.84, 0.845, 0.84), 0.46)
        pintura(L)
        L.capa().glifo(1, 1, 12, GLIFO["Rumi"]).texto(16, 7, "RUMI", 6.2, 700, "lm", aire=0.14)
        L.pinta(c, 0.7, 0.3, 0.08)
        return L
    if n in ("aspa_wayra", "aspa_inti"):
        return centro(n, k(40))
    if n == "zocalo_am5":
        return zocalo(k(42), True)
    if n == "zocalo_lga":
        return zocalo(k(42), False)
    raise KeyError(n)


def puertos(k):
    """8 x 4 tomas de 8 x 8 mm: caras que van al fondo de cada puerto."""
    L = Lienzo(64, 32, k, (0.02, 0.02, 0.022), 0.6)
    plastico(L)

    def en(i, j):
        return i * 8 + 0.4, j * 8 + 0.4, 7.2

    def tira(x, y, w, n, col=(0.93, 0.71, 0.36)):
        L.capa()
        p = w / n
        [L.caja(x + p * (q + 0.22), y, x + p * (q + 0.78), y + 1.1) for q in range(n)]
        L.pinta(col, 1, 0.28)

    for i, col in enumerate(
        (lin("#1a62c4"), (0.07, 0.07, 0.075), lin("#c33a2c"))
    ):  # USB-A: lengüeta de color con cuatro contactos
        x, y, s = en(i, 0)
        L.capa().caja(x + 0.3, y + 1.0, x + s - 0.3, y + 3.7, 0.15)
        L.pinta(col, 0, 0.45, 0.4)
        tira(x + 0.9, y + 2.4, s - 1.8, 4)
    x, y, s = en(3, 0)
    L.capa().caja(x + 0.8, y + 2.8, x + s - 0.8, y + 4.2, 0.6)
    L.pinta((0.10, 0.10, 0.105), 0, 0.45, 0.4)
    tira(x + 1.3, y + 3.0, s - 2.6, 8)  # USB-C
    x, y, s = en(4, 0)
    L.capa().caja(x + 0.8, y + 2.6, x + s - 0.8, y + 3.9, 0.2)
    L.pinta((0.09, 0.09, 0.095), 0, 0.45, 0.4)
    tira(x + 1.1, y + 2.8, s - 2.2, 10)  # HDMI
    x, y, s = en(5, 0)
    L.capa().caja(x + 0.7, y + 2.5, x + s - 0.7, y + 3.7, 0.2)
    L.pinta((0.09, 0.09, 0.095), 0, 0.45, 0.4)
    tira(x + 1.0, y + 2.7, s - 2.0, 10)  # DisplayPort
    x, y, s = en(6, 0)
    L.capa().caja(x + 0.6, y + 0.8, x + s - 0.6, y + 4.6)
    L.pinta((0.006, 0.006, 0.007), 0, 0.8, -0.8)
    tira(x + 1.0, y + 0.9, s - 2.0, 8)  # red
    x, y, s = en(7, 0)
    L.capa().caja(x, y, x + s, y + s, 0.3)
    L.pinta(lin("#1f4fa8"), 0, 0.5, 0.1)
    L.capa()
    [L.disco(x + 1.6 + (q % 5) * 1.05, y + 1.9 + (q // 5) * 1.6, 0.3) for q in range(15)]
    L.pinta((0.01, 0.01, 0.01), 0, 0.8, -0.5)  # VGA
    for i, col in enumerate(((0.55, 0.84, 0.45), (0.42, 0.62, 0.86), (0.90, 0.52, 0.62), (0.02, 0.02, 0.022))):
        x, y, s = en(i, 1)
        L.capa().disco(x + s / 2, y + s / 2, 3.5)
        L.pinta(col, 0, 0.45, 0.4)
        L.capa().disco(x + s / 2, y + s / 2, 1.85)
        L.pinta((0.004, 0.004, 0.005), 0, 0.8, -1)
        L.capa().aro(x + s / 2, y + s / 2, 2.15, 0.32)
        L.pinta((0.80, 0.78, 0.72), 1, 0.3, 0.1)  # audio
    x, y, s = en(4, 1)
    L.capa().disco(x + s / 2, y + s / 2, 3.5)
    L.pinta(lin("#4a3f8f"), 0, 0.5, 0.3)
    L.capa()
    [L.disco(x + s / 2 + 2.1 * np.cos(q), y + s / 2 + 2.1 * np.sin(q), 0.36) for q in np.arange(6) * 1.047]
    L.pinta((0.01, 0.01, 0.01), 0, 0.8, -0.5)  # PS/2
    x, y, s = en(5, 1)
    L.capa().aro(x + s / 2, y + s / 2, 3.1, 0.9)
    L.pinta((0.86, 0.70, 0.40), 1, 0.28, 0.5)
    L.capa().disco(x + s / 2, y + s / 2, 0.55)
    L.pinta((0.86, 0.70, 0.40), 1, 0.28, 0.5)  # antena
    x, y, s = en(6, 1)
    L.capa().caja(x + 0.5, y + 0.9, x + s - 0.5, y + 6.3, 0.8)
    L.pinta((0.008, 0.008, 0.009), 0, 0.7, -1)
    L.capa().caja(x + 1.5, y + 1.8, x + 2.3, y + 4.2).caja(x + s - 2.3, y + 1.8, x + s - 1.5, y + 4.2).caja(
        x + s / 2 - 0.4, y + 3.4, x + s / 2 + 0.4, y + 5.8
    )
    L.pinta((0.72, 0.70, 0.66), 1, 0.3, 0.8)  # corriente
    x, y, s = en(7, 1)
    L.capa().caja(x + 0.4, y + 1.4, x + s - 0.4, y + 5.8, 0.5)
    L.pinta((0.05, 0.05, 0.055), 0, 0.4, 0.5)
    L.capa().linea([(x + 2.1, y + 2.6), (x + 2.1, y + 4.6)], 0.4).aro(x + 5.0, y + 3.6, 1.0, 0.4)
    L.pinta((0.9, 0.9, 0.9), 0, 0.5)  # interruptor
    for i in range(4):  # tomas de los cables de la fuente: 2 x 4, 2 x 3, 2 x 5 y SATA
        x, y, s = en(i, 2)
        nx, ny = ((4, 2), (3, 2), (5, 2), (6, 1))[i]
        c = min(s / nx, 3.4)
        L.capa()
        [
            L.caja(
                x + (q + 0.10) * s / nx,
                y + s / 2 + (f - ny / 2 + 0.06) * c,
                x + (q + 0.90) * s / nx,
                y + s / 2 + (f - ny / 2 + 0.94) * c,
                0.25,
            )
            for q in range(nx)
            for f in range(ny)
        ]
        L.pinta((0.005, 0.005, 0.006), 0, 0.8, -1, 0.4)
        L.capa()
        [
            L.disco(x + (q + 0.5) * s / nx, y + s / 2 + (f - ny / 2 + 0.5) * c, 0.32)
            for q in range(nx)
            for f in range(ny)
        ]
        L.pinta((0.78, 0.70, 0.52), 1, 0.3, 0.7)
    x, y, s = en(4, 2)
    L.capa()
    [L.caja(x + 0.2 + q * 0.5, y + 1.2, x + 0.45 + q * 0.5, y + s - 1.2) for q in range(14)]
    L.pinta((0.93, 0.71, 0.36), 1, 0.26, 0.1)
    x, y, s = en(5, 2)
    L.capa().caja(x, y, x + s, y + s, 0.4)
    L.pinta((0.9, 0.9, 0.9), 0, 0.3, 0.1)
    x, y, s = en(6, 2)
    L.capa().caja(x, y, x + s, y + s)
    L.pinta((0.004, 0.004, 0.005), 0, 0.9, -0.4)  # luz y hueco
    return L


def zocalo(k, am5):
    """Interior del zócalo: el lecho de contactos."""
    L = Lienzo(42, 42, k, (0.07, 0.072, 0.078), 0.55)
    plastico(L)
    n = 34
    L.capa()
    for j in range(n):
        for i in range(n):
            if 11 < i < 22 and 12 < j < 21:
                continue
            L.caja(3 + i * 1.07, 3 + j * 1.07, 3.62 + i * 1.07, 3.62 + j * 1.07)
    L.pinta((0.90, 0.70, 0.38), 1, 0.28, 0.35, 0.8)
    L.capa().caja(3 + 12.2 * 1.07, 3 + 13 * 1.07, 3 + 21.6 * 1.07, 3 + 20.6 * 1.07, 0.6)
    L.pinta((0.012, 0.012, 0.013), 0, 0.8, -0.6, 0.5)
    L.capa().poli([(1, 41), (1, 37.5), (4.5, 41)])
    L.pinta((0.85, 0.70, 0.4), 0, 0.5)
    return L


def cpu(pid, k):
    """Tapa del procesador: níquel grabado con láser."""
    L = Lienzo(38, 38, k, (0.80, 0.775, 0.74), 0.25, 1)
    a, g = espectral(L.H, L.W, 0.8, 40, estirar=(1, 30)), espectral(L.H, L.W, 2.2, 41)
    L.C *= (1 + a * 0.012 + g * 0.01)[..., None]
    L.R += a * 0.02 + g * 0.015
    m, mod, l3 = {
        "puma-3": ("Puma", "3  131F", "4 NÚCLEOS  4.5 GHz"),
        "kuntur-5": ("Kuntur", "5  860", "6 NÚCLEOS  5.0 GHz"),
        "puma-7": ("Puma", "7  147K", "16 NÚCLEOS  5.5 GHz"),
        "kuntur-9": ("Kuntur", "9  990X", "12 NÚCLEOS  5.6 GHz"),
    }[pid]
    kt = m == "Kuntur"
    L.capa().glifo(5, 6.2, 7.6 if kt else 8.4, GLIFO[m]).texto(
        14.2 if kt else 15.4, 10.1, m.upper(), 3.25 if kt else 4.0, 700, "lm", 92
    ).texto(5, 19.4, mod, 3.7, 600, "lm").texto(5, 25.2, l3, 1.55, 500, "lm").texto(
        5, 28.4, "DISEÑADO EN LOS ANDES", 1.12, 400, "lm"
    ).texto(5, 31.2, "Z26-" + pid.replace("-", "").upper() + "-0417", 1.25, 400, "lm")
    r = azar(len(pid) * 7 + ord(pid[0]))
    q = r.random((12, 12)) > 0.5
    q[0] = q[:, 0] = True
    q[-1, ::2] = q[::2, -1] = True
    [
        L.caja(27.4 + i * 0.48, 25.8 + j * 0.48, 27.9 + i * 0.48, 26.3 + j * 0.48)
        for i in range(12)
        for j in range(12)
        if q[j, i]
    ]
    L.pinta((0.25, 0.245, 0.24), 0.5, 0.55, -0.01)
    return L


def pads(n, k):
    if n == "pads_am5":
        L = Lienzo(40, 40, k, lin("#1d3a2c"), 0.4)
        nx = ny = 36
        hx, hy, p = (11, 25), (12, 24), 1.05
        x0 = y0 = 1.1
    else:
        L = Lienzo(45, 37.5, k, lin("#1d3a2c"), 0.4)
        nx, ny = 40, 33
        hx, hy, p = (13, 27), (11, 22), 1.08
        x0, y0 = 1.2, 1.1
    L.capa()
    [
        L.caja(x0 + i * p, y0 + j * p, x0 + i * p + 0.72, y0 + j * p + 0.72, 0.08)
        for i in range(nx)
        for j in range(ny)
        if not (hx[0] < i < hx[1] and hy[0] < j < hy[1])
    ]
    L.pinta((0.92, 0.72, 0.40), 1, 0.24, 0.05)
    r = azar(3)
    C = []
    for i in range(6):
        for j in range(5):
            C.append((x0 + (hx[0] + 2 + i * 2.05) * p, y0 + (hy[0] + 2 + j * 1.9) * p, "c", False))
    from circuito import smd

    smd(L, r, C)
    return L


def ram(n, k):
    """Cara del disipador de cada memoria: 133 x 34 mm."""
    base_, borde, tinta, txt, rug = {
        "ram_d4_16": ((0.052, 0.054, 0.058), (0.10, 0.10, 0.11), (0.80, 0.81, 0.83), "DDR4  3200", 0.42),
        "ram_d4_32": ((0.36, 0.37, 0.39), (0.22, 0.225, 0.235), (0.96, 0.96, 0.97), "DDR4  3600", 0.34),
        "ram_d5_32": ((0.86, 0.865, 0.86), (0.70, 0.705, 0.70), (0.12, 0.125, 0.13), "DDR5  6000", 0.38),
        "ram_d5_64": ((0.045, 0.045, 0.05), (0.62, 0.44, 0.22), (0.86, 0.66, 0.36), "DDR5  5600", 0.36),
    }[n]
    L = Lienzo(133.4, 34, k, base_, rug, 0.75 if n != "ram_d5_32" else 0)
    a = espectral(L.H, L.W, 0.8, 50, estirar=(1, 40))
    L.C *= (1 + a * 0.04)[..., None]
    L.R += a * 0.03
    e, dy = {"ram_d4_32": (6, 2.4), "ram_d5_64": (9, 4.4)}.get(n, (0, 0))
    E = [
        (0, 27),
        (26 + e, 27),
        (26 + e, 22),
        (34 + e, 22),
        (34 + e, 17),
        (42 + e, 17),
        (42 + e, 12),
        (92 - e, 12),
        (92 - e, 17),
        (100 - e, 17),
        (100 - e, 22),
        (108 - e, 22),
        (108 - e, 27),
        (133.4, 27),
    ]  # escalera andina
    L.capa().poli(E + [(133.4, 40), (0, 40)])
    L.pinta(borde, 0.8 if n != "ram_d5_32" else 0, rug + 0.06, -0.35)
    L.capa().linea(E, 0.5)
    L.pinta(tinta, 0.6, 0.3, 0.06, a=0.8)
    L.capa().glifo(5, 5 + dy, 11.5, GLIFO["Yachay"]).texto(20.5, 7.6 + dy, "YACHAY", 4.3, 700, "lm", 100, aire=0.12)
    L.pinta(tinta, 0.5 if n == "ram_d5_64" else 0, 0.4, 0.03)
    L.capa().texto(127.5, 7.6 + dy, txt, 3.4, 600, "rm").texto(
        127.5,
        13.2 + dy,
        "8 GB  1.35 V" if n == "ram_d4_16" else "16 GB  1.35 V" if "d4" in n else "16 GB  1.25 V",
        1.9,
        400,
        "rm",
    )
    L.pinta(tinta, 0, 0.5, a=0.9)
    return L


def _codigo(L, x, y, w, h, sem):
    r = azar(sem)
    q = x
    L.capa()
    while q < x + w:
        b = r.uniform(0.14, 0.55)
        L.caja(q, y, min(q + b, x + w), y + h)
        q += b + r.uniform(0.14, 0.5)
    L.pinta((0.05, 0.05, 0.055), 0, 0.5)


def m2(n, k):
    """Etiqueta del disco M.2: 76 x 21 mm."""
    dos = n == "m2_2"
    L = Lienzo(76, 21, k, (0.055, 0.056, 0.06) if not dos else (0.045, 0.045, 0.05), 0.40)
    t = (0.94, 0.94, 0.95) if not dos else (0.90, 0.72, 0.42)
    L.capa().poli([(50, 0), (76, 0), (76, 21), (38, 21), (38, 17), (42, 17), (42, 11), (46, 11), (46, 5), (50, 5)])
    L.pinta(lin("#ffc531") if not dos else (0.62, 0.46, 0.24), 0.0 if not dos else 0.8, 0.36)
    L.capa().glifo(3, 4, 7.2, GLIFO["Yachay"]).texto(12.6, 7.6, "YACHAY", 3.1, 700, "lm", aire=0.1)
    L.pinta(t, 0, 0.4)
    L.capa().texto(3, 14.2, "SSD  NVMe  M.2 2280", 1.45, 500, "lm").texto(
        3, 17.4, "LECTURA " + ("7 000" if dos else "5 000") + " MB/s", 1.3, 400, "lm"
    )
    L.pinta(t, 0, 0.4, a=0.85)
    L.capa().texto(63 if not dos else 63, 8.2, "2 TB" if dos else "1 TB", 4.6, 700, "mm")
    L.pinta((0.07, 0.07, 0.075), 0, 0.4)
    _codigo(L, 55, 14.2, 17, 3.6, 5 + dos)
    return L


def sata_et(k):
    L = Lienzo(100, 70, k, (0.075, 0.077, 0.083), 0.36, 0.6)
    a = espectral(L.H, L.W, 0.8, 52, estirar=(1, 40))
    L.C *= (1 + a * 0.04)[..., None]
    L.R += a * 0.03
    L.capa().poli([(0, 48), (22, 48), (22, 42), (32, 42), (32, 36), (42, 36), (42, 30), (100, 30), (100, 70), (0, 70)])
    L.pinta(lin("#ffc531"), 0, 0.42, 0.02)
    L.capa().glifo(7, 7, 15, GLIFO["Yachay"]).texto(27, 14.6, "YACHAY", 7.4, 700, "lm", aire=0.1)
    L.pinta((0.93, 0.93, 0.94), 0, 0.4)
    L.capa().texto(93, 42, "1 TB", 11, 700, "rm").texto(93, 56, "SSD SATA 6 Gb/s", 3.2, 500, "rm").texto(
        93, 62.4, "LECTURA 550 MB/s", 2.6, 400, "rm"
    )
    L.pinta((0.08, 0.08, 0.085), 0, 0.45)
    _codigo(L, 7, 55, 30, 8, 9)
    return L


def fuente_et(n, k):
    """Etiqueta lateral de la fuente, con su tabla de potencias."""
    w = {"fuente_450": 450, "fuente_650": 650, "fuente_600s": 600, "fuente_850": 850}[n]
    oro = w in (850, 600)
    L = Lienzo(140, 80, k, (0.06, 0.061, 0.066), 0.42)
    t = (0.90, 0.72, 0.42) if oro else (0.93, 0.93, 0.94)
    L.capa().poli([(0, 0), (140, 0), (140, 30), (100, 30), (100, 36), (92, 36), (92, 42), (84, 42), (84, 48), (0, 48)])
    L.pinta((0.085, 0.086, 0.092), 0, 0.36, 0.02)
    L.capa().glifo(8, 9, 22, GLIFO["Qori"]).texto(37, 15.4, "QORI", 10.5, 700, "lm", aire=0.12).texto(
        37,
        30.5,
        {450: "CABLES FIJOS", 650: "MODULAR", 600: "SFX MODULAR", 850: "MODULAR"}[w],
        3.2,
        500,
        "lm",
        aire=0.18,
    )
    L.pinta(t, 0.7 if oro else 0, 0.34, 0.02)
    L.capa().texto(132, 17, str(w), 17, 700, "rm", 88).texto(132, 41, "VATIOS", 3.6, 500, "rm", aire=0.2)
    L.pinta(lin("#ffc531") if not oro else t, 0, 0.4)
    x0, y0, a, h = 8, 54, 124, 20
    L.capa()
    [L.linea([(x0, y0 + i * h / 3), (x0 + a, y0 + i * h / 3)], 0.25) for i in range(4)]
    C = [0, 30, 48, 66, 86, 106, 124]
    [L.linea([(x0 + c, y0), (x0 + c, y0 + h)], 0.25) for c in C]
    a12 = w / 12
    F = [
        ["CORRIENTE CONTINUA", "+3.3 V", "+5 V", "+12 V", "-12 V", "+5 VSB"],
        ["CARGA MÁXIMA", "20 A", "20 A", f"{a12:.1f} A", "0.3 A", "3 A"],
        ["POTENCIA MÁXIMA", "110 W", "110 W", f"{int(w * 0.98)} W", "3.6 W", "15 W"],
    ]
    for j, f in enumerate(F):
        [
            L.texto(x0 + (C[i] + C[i + 1]) / 2, y0 + (j + 0.5) * h / 3, s, 1.55 if i else 1.35, 500, "mm")
            for i, s in enumerate(f)
        ]
    L.pinta((0.78, 0.78, 0.79), 0, 0.5)
    return L


def gpu_et(n, k):
    """Letrero lateral de la tarjeta: 150 x 26 mm. Las letras alumbran."""
    m = {"gpu_50": "50", "gpu_60": "60", "gpu_70": "70", "gpu_90": "90"}[n]
    L = Lienzo(150, 26, k, (0.050, 0.051, 0.055), 0.44)
    plastico(L)
    c = (0.96, 0.82, 0.52)
    L.capa().glifo(4, 3.4, 19.2, GLIFO["Inti"]).texto(30, 13.2, "INTI", 11.6, 700, "lm", aire=0.14).texto(
        88, 13.2, m, 11.6, 300, "lm", aire=0.06
    )
    L.pinta(c, 0, 0.4, 0.1)
    L.capa().texto(145, 9, {"50": "6 GB", "60": "8 GB", "70": "12 GB", "90": "16 GB"}[m], 4.2, 600, "rm").texto(
        145, 17, "GDDR7", 2.8, 400, "rm"
    )
    L.pinta((0.62, 0.62, 0.63), 0, 0.5)
    return L


def dorso(k):
    """Placa trasera de aluminio con un sol escalonado."""
    L = Lienzo(300, 112, k, (0.075, 0.077, 0.083), 0.36, 0.85)
    a, g = espectral(L.H, L.W, 0.8, 60, estirar=(1, 50)), espectral(L.H, L.W, 2.2, 61)
    L.C *= (1 + a * 0.06 + g * 0.02)[..., None]
    L.R += a * 0.04
    L.capa()
    for i in range(9):
        p = []
        q = 16 + i * 11.5
        for s in range(5):
            p += [
                (300 - q - s * 7.5 + 7.5, 112 - s * 14),
                (300 - q - s * 7.5 + 7.5, 112 - s * 14 - 14),
                (300 - q - s * 7.5, 112 - s * 14 - 14),
            ]
        L.linea(p[1:], 0.9 if i % 3 else 2.2)
    L.pinta((0.42, 0.32, 0.19), 0.9, 0.30, -0.12)
    L.capa().glifo(14, 14, 40, GLIFO["Inti"])
    L.pinta((0.72, 0.55, 0.32), 0.9, 0.28, -0.05)
    L.capa().texto(14, 92, "INTI", 13, 700, "lm", aire=0.16)
    L.pinta((0.72, 0.55, 0.32), 0.9, 0.28, -0.05)
    return L


def pacha(n, k):
    """Tapas de aluminio de la placa grande: escalera de cobre y la chakana de la marca."""
    io = n != "pacha_chip"
    cl = n == "pacha_b"
    w, h = (40, 160) if io else (70, 82)
    L = Lienzo(w, h, k, (0.80, 0.81, 0.80) if cl else (0.105, 0.108, 0.116), 0.40 if cl else 0.36, 0 if cl else 0.85)
    a = espectral(L.H, L.W, 0.8, 70, estirar=(50, 1))
    L.C *= (1 + a * 0.05)[..., None]
    L.R += a * 0.035
    cob = (0.42, 0.44, 0.47) if cl else (0.80, 0.49, 0.26)
    met, tin = (0 if cl else 0.9), ((0.16, 0.17, 0.19) if cl else (0.78, 0.79, 0.81))
    L.capa()
    if io:
        for i in range(6):
            L.linea(
                [
                    (40, 26 + i * 5),
                    (30, 26 + i * 5),
                    (30, 36 + i * 5),
                    (20, 36 + i * 5),
                    (20, 46 + i * 5),
                    (10, 46 + i * 5),
                    (10, 56 + i * 5),
                    (0, 56 + i * 5),
                ],
                0.5 if i % 3 else 1.5,
            )
        L.pinta(cob, met, 0.30, -0.08)
        L.capa().glifo(12, 6, 16, GLIFO["Pacha"]).texto(20, 122, "PACHA", 9.5, 700, "mm", giro=90, aire=0.16)
        L.pinta(tin, met * 0.66, 0.34, 0.03)
    else:
        for i in range(7):
            L.linea(
                [
                    (0, 52 + i * 4),
                    (12, 52 + i * 4),
                    (12, 44 + i * 4),
                    (24, 44 + i * 4),
                    (24, 36 + i * 4),
                    (36, 36 + i * 4),
                    (36, 28 + i * 4),
                    (48, 28 + i * 4),
                    (48, 20 + i * 4),
                    (70, 20 + i * 4),
                ],
                0.5 if i % 3 else 1.6,
            )
        L.pinta(cob, 0.9, 0.30, -0.08)
        L.capa().glifo(7, 7, 21, GLIFO["Pacha"])
        L.pinta((0.78, 0.79, 0.81), 0.6, 0.34, 0.03)
    return L


def centro(n, k):
    """Etiqueta redonda del centro de cada ventilador."""
    inti = n == "aspa_inti"
    L = Lienzo(40, 40, k, (0.055, 0.056, 0.06), 0.42)
    plastico(L)
    c = (0.90, 0.72, 0.42) if inti else (0.88, 0.89, 0.90)
    L.capa().aro(20, 20, 18.6, 0.7)
    L.pinta(c, 0.8, 0.3, 0.05)
    L.capa().glifo(10.5, 10.5, 19, GLIFO["Inti" if inti else "Wayra"])
    L.pinta(c, 0.8 if inti else 0, 0.34, 0.05)
    return L


def componer(n, W, H):
    if n in LISAS:
        f, c, rug, met = LISAS[n]
        mm = MM[n]
        L = Lienzo(*mm, W / mm[0], c, rug, met)
        f(L)
        return L.final(W, H, 1.0, n in PERIODICAS or n in MM)
    return dibujo(n, W, H).final(W, H)


if __name__ == "__main__":
    # python laminas.py salida.png W nombre:H ...   (muestra: color iluminado de lado para ver el relieve)
    from PIL import Image

    sal, *L = sys.argv[1:]
    T = []
    for q in L:
        n, w, h = q.split(":")
        w, h = int(w), int(h)
        A, N = componer(n, w, h)
        nx, ny = N[..., 0] * 2 - 1, N[..., 1] * 2 - 1
        nz = np.sqrt(np.clip(1 - nx**2 - ny**2, 0, 1))
        l = np.clip(-0.45 * nx - 0.5 * ny + 0.74 * nz, 0, 1)
        s = np.clip(l, 0, 1) ** (6 + 60 * (1 - N[..., 2])) * (0.15 + 0.6 * A[..., 3]) * (1 - N[..., 2])
        T.append(
            (
                np.clip(
                    A[..., :3] * (0.42 + 0.78 * l)[..., None] * (0.4 + 0.6 * N[..., 3])[..., None] + s[..., None], 0, 1
                )
                * 255
            ).astype("u1")
        )
    W = max(t.shape[1] for t in T)
    im = Image.new("RGB", (W, sum(t.shape[0] + 6 for t in T)), (90, 0, 90))
    y = 0
    for t in T:
        im.paste(Image.fromarray(t), (0, y))
        y += t.shape[0] + 6
    im.save(sal)
