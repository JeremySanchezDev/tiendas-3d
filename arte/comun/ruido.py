"""Ruido periódico y utilidades de textura (numpy). Todo lo que sale de aquí se repite sin costuras."""

import numpy as np
from PIL import Image


def azar(semilla):
    return np.random.default_rng(semilla)


def espectral(h, w, beta=2.0, semilla=0, corte=1.0, estirar=(1.0, 1.0)):
    """Ruido 1/f^beta periódico, normalizado a media 0 y desviación 1. estirar=(ey, ex) alarga las vetas."""
    r = azar(semilla)
    fy = np.fft.fftfreq(h)[:, None] * h * estirar[0]
    fx = np.fft.rfftfreq(w)[None, :] * w * estirar[1]
    f = np.sqrt(fx * fx + fy * fy)
    f[0, 0] = 1.0
    amp = np.where(f < corte, 0.0, f ** (-beta / 2))
    amp[0, 0] = 0
    esp = amp * np.exp(2j * np.pi * r.random(f.shape))
    n = np.fft.irfft2(esp, s=(h, w))
    return (n - n.mean()) / (n.std() + 1e-9)


def celular(h, w, n, semilla=0, aspecto=1.0):
    """Distancias a los dos puntos más cercanos (Worley periódico) y el índice de celda."""
    from scipy.spatial import cKDTree

    r = azar(semilla)
    pts = r.random((n, 2)) * [h, w]
    escala = np.array([1.0, aspecto])
    todos = np.concatenate([pts + [dy * h, dx * w] for dy in (-1, 0, 1) for dx in (-1, 0, 1)])
    arbol = cKDTree(todos * escala)
    yy, xx = np.mgrid[0:h, 0:w]
    d, i = arbol.query(np.stack([yy.ravel(), xx.ravel()], 1) * escala, k=2, workers=-1)
    esc = np.sqrt(h * w / n)
    return (d[:, 0] / esc).reshape(h, w), (d[:, 1] / esc).reshape(h, w), (i[:, 0] % n).reshape(h, w)


def suave(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def mezcla(a, b, t):
    a, b = np.asarray(a, float), np.asarray(b, float)
    t = np.asarray(t)[..., None] if np.ndim(t) == 2 else t
    return a * (1 - t) + b * t


def rgb(r, g, b):
    return np.array([r, g, b], float) / 255


def normal_de(altura, fuerza=1.0, periodica=True):
    """Normal en espacio tangente. altura en píxeles. Convención: +u = columnas, +v = filas."""
    if periodica:
        du = (np.roll(altura, -1, 1) - np.roll(altura, 1, 1)) * 0.5
        dv = (np.roll(altura, -1, 0) - np.roll(altura, 1, 0)) * 0.5
    else:
        dv, du = np.gradient(altura)
    n = np.stack([-du * fuerza, -dv * fuerza, np.ones_like(altura)], -1)
    return n / np.linalg.norm(n, axis=-1, keepdims=True)


def a8(x):
    return (np.clip(x, 0, 1) * 255 + 0.5).astype(np.uint8)


def guardar(ruta, *canales):
    img = np.dstack([a8(c) for c in canales])
    Image.fromarray(img, "RGBA" if img.shape[2] == 4 else "RGB").save(ruta)


def guardar_nra(ruta, altura, rug, ao, fuerza=1.0, periodica=True):
    """Normal xy + rugosidad + oclusión en una sola textura RGBA."""
    n = normal_de(altura, fuerza, periodica)
    guardar(ruta, n[..., 0] * 0.5 + 0.5, n[..., 1] * 0.5 + 0.5, rug, ao)


class Ruido3:
    """Ruido continuo en el espacio: así ninguna costura de la textura se nota."""

    def __init__(self, semilla=1):
        self.g = azar(semilla).random((48, 48, 48)).astype("f4") * 2 - 1

    def __call__(self, P, esc, oct=4, k=0.5):
        from scipy.ndimage import map_coordinates

        s, a, t = 0, 1, 0
        for o in range(oct):
            q = P / esc * 2**o + o * 7.3
            s = s + a * map_coordinates(self.g, [q[..., j] % 48 for j in range(3)], order=1, mode="grid-wrap")
            t += a
            a *= k
        return s / t * 1.6
