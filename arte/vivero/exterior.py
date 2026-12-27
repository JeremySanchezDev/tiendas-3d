"""Paisaje detrás del vidrio empañado: valle con cerros, sembríos en andenes y nevados al fondo. 2048x256, se repite en horizontal. python exterior.py salida.png"""

import sys, os

sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "comun"))
from ruido import *
from scipy.ndimage import gaussian_filter

H, W = 256, 2048
v = 1 - (np.mgrid[0:H, 0:W][0] + 0.5) / H
u = (np.arange(W) + 0.5) / W  # v: 0 abajo, 1 arriba


def perfil(s, beta, amp, base):
    p = espectral(4, W, beta, s)[0]
    return base + p / (np.abs(p).max()) * amp


def picos(s, n, base, alto, ancho):
    """Cordillera: picos afilados con aristas rotas."""
    r = azar(s)
    h = np.full(W, base)
    lado = np.zeros(W)
    for i in range(n):
        c = (i + r.uniform(-0.25, 0.25)) / n
        d = (u - c + 0.5) % 1 - 0.5
        a = r.uniform(0.45, 1) * alto
        k = base + a - np.abs(d) * a / (ancho * r.uniform(0.8, 1.3))
        lado = np.where(k > h, np.sign(d), lado)
        h = np.maximum(h, k)
    return h + espectral(4, W, 1.5, s + 1)[0] * 0.012, lado


img = mezcla(rgb(232, 240, 245), rgb(160, 198, 230), suave(0.30, 1, v))
nu = espectral(H, W, 2.4, 77, estirar=(1, 0.25))
img = mezcla(img, rgb(250, 251, 252), suave(0.6, 2.0, nu) * suave(0.35, 0.6, v) * 0.75)
h, lado = picos(5, 9, 0.50, 0.27, 0.10)
g = espectral(H, W, 1.5, 9, estirar=(0.4, 1))
x = (
    np.arange(W)[None]
    + espectral(H, W, 2.3, 10, estirar=(1, 0.5)) * 15
    + (h[None] - v) * 90 * np.sin(np.arange(W) / W * 2 * np.pi * 23)[None]
)
lado = gaussian_filter(lado, 3, mode="wrap")[np.round(x).astype(int) % W]
m = gaussian_filter(suave(-0.008, 0.008, h[None] - v), (1.2, 1.2), mode=("nearest", "wrap"))
roca = mezcla(rgb(150, 166, 188), rgb(116, 134, 162), suave(-1.1, 1.3, lado + g * 0.8))
nieve = mezcla(rgb(250, 252, 254), rgb(196, 212, 232), suave(-1.0, 1.4, lado + g * 0.8))
img = mezcla(img, mezcla(roca, nieve, suave(-0.02, 0.03, v - 0.585 + g * 0.030)), m * 0.96)
for s, b, a, y, c, bl in (
    (1, 2.4, 0.10, 0.47, (128, 150, 156), 2),
    (2, 2.1, 0.11, 0.38, (112, 142, 112), 2.5),
    (3, 1.7, 0.12, 0.29, (100, 140, 74), 3),
    (4, 1.4, 0.11, 0.19, (74, 114, 52), 3),
    (5, 1.2, 0.07, 0.08, (108, 146, 66), 3),
):
    n = espectral(H, W, 1.8, s + 20) * 0.13 + espectral(H, W, 0.9, s + 40) * 0.04
    p = perfil(s, b, a, y)[None]
    m = gaussian_filter(suave(-0.012, 0.012, p - v), (bl, bl), mode=("nearest", "wrap"))
    col = rgb(*c) * (1 + n)[..., None]
    if s in (2, 3):
        f = ((p - v) * (46 if s == 2 else 30)) % 1
        zona = suave(0.1, 0.9, espectral(H, W, 2.6, s + 60))
        col = (
            col * (1 - 0.20 * (suave(0.72, 0.82, f) * suave(1, 0.9, f) * zona))[..., None]
            + rgb(150, 150, 70)[None, None] * (0.10 * zona * suave(0.3, 0.5, f))[..., None]
        )  # andenes lejanos
    img = mezcla(img, col, m)
img = gaussian_filter(img, (2.2, 2.2, 0), mode=("nearest", "wrap", "nearest"))
guardar(sys.argv[1], img[..., 0], img[..., 1], img[..., 2])
