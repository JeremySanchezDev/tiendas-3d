"""Grano de piedra que se repite sin costuras: cristales, poros y motas. De cerca se suma a la piedra, el ladrillo y el cemento para que nunca se vean borrosos.
python grano.py salida.png [lado]      rojo: claro u oscuro (0,5 = igual) · verde y azul: inclinación"""

import sys, os

sys.path[:0] = [os.path.dirname(os.path.abspath(__file__))]
import numpy as np
from scipy.ndimage import gaussian_filter as borra
from ruido import a8, azar, celular, espectral, normal_de, suave
from PIL import Image

sal = sys.argv[1]
N = int(sys.argv[2]) if len(sys.argv) > 2 else 512
r = azar(8)
k = N / 512
b = lambda x, s: borra(x, s * k, mode="wrap")


def cristales(paso, semilla, sigma, oscuros=0.0, claros=0.0):
    """Cada cristal tiene su brillo y su altura; algunos son mica oscura o cuarzo claro."""
    n = int(N * N / (paso * k) ** 2)
    f1, f2, i = celular(N, N, n, semilla)
    v = r.normal(0, sigma, n)
    h = r.normal(0, 1, n)
    q = r.random(n)
    v[q < oscuros] = -0.62
    v[q > 1 - claros] = 0.52
    borde = suave(0, 0.30, f2 - f1)
    return v[i], h[i] * 0.5 + borde * 0.7


v1, h1 = cristales(3.1, 1, 0.16, 0.055, 0.045)
v2, h2 = cristales(7.5, 2, 0.09, 0.02, 0.02)
fino = espectral(N, N, 0.5, 3)
medio = espectral(N, N, 1.7, 4, corte=9)
f1, _, i = celular(N, N, int(620), 5)
poro = suave(0.34, 0.10, f1 / (0.55 + 0.75 * r.random(620)[i]))  # poros: huecos de 1 a 3 mm
v = b(v1, 0.5) * 0.9 + b(v2, 0.8) + fino * 0.055 + medio * 0.07 - poro * 0.42
h = b(h1, 0.6) * 0.55 + b(h2, 1.1) * 0.8 + fino * 0.12 + medio * 0.45 - b(poro, 0.7) * 2.6
v -= b(v, 22)
h -= b(h, 22)
n = normal_de(h, 0.55 / k)
Image.fromarray(np.dstack([a8(0.5 + v * 0.5), a8(n[..., 0] * 0.5 + 0.5), a8(n[..., 1] * 0.5 + 0.5)]), "RGB").save(sal)
print("grano", N, "brillo", v.std().round(3), "inclinación", np.degrees(np.arccos(n[..., 2])).mean().round(1))
