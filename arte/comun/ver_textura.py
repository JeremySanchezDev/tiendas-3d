"""Muestra una textura iluminada de lado para juzgar su relieve. python ver_textura.py base_sin_sufijo salida.png [lado] [repite]"""

import sys
import numpy as np
from PIL import Image


def iluminar(alb, nra, luz=(-0.55, -0.60, 0.62)):
    """alb y nra en 0..1. Luz de costado con brillo suave, para ver poros y nervaduras."""
    n = np.dstack([nra[..., 0] * 2 - 1, nra[..., 1] * 2 - 1, np.zeros(nra.shape[:2])])
    n[..., 2] = np.sqrt(np.clip(1 - n[..., 0] ** 2 - n[..., 1] ** 2, 0, 1))
    l = np.array(luz)
    l = l / np.linalg.norm(l)
    h = l + [0, 0, 1]
    h /= np.linalg.norm(h)
    lin = np.clip(alb[..., :3], 0, 1) ** 2.2
    r = np.clip(nra[..., 2], 0.05, 1)
    ao = nra[..., 3]
    d = np.clip(n @ l, 0, 1) * 2.4
    e = np.clip(n @ h, 0, 1)
    a = r**4
    es = a / (np.pi * ((e * e * (a - 1) + 1) ** 2)) * 0.04 * d
    c = lin * (d + 0.45 * ao)[..., None] + es[..., None]
    return np.clip(c / (1 + c * 0.18), 0, 1) ** (1 / 2.2)


if __name__ == "__main__":
    b, sal = sys.argv[1:3]
    L = int(sys.argv[3]) if len(sys.argv) > 3 else 1200
    k = int(sys.argv[4]) if len(sys.argv) > 4 else 1
    A, N = (np.asarray(Image.open(b + s).convert("RGBA"), float) / 255 for s in ("_albedo.png", "_nra.png"))
    v = iluminar(np.tile(A, (k, k, 1)), np.tile(N, (k, k, 1)))
    Image.fromarray((v * 255).astype("u1")).resize((L, int(L * v.shape[0] / v.shape[1])), Image.LANCZOS).save(sal)
