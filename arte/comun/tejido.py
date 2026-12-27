"""Tejido andino propio, hilo por hilo: franjas de color, rombos, chakanas y una banda de cuadros tipo tocapu. Diseño original, no copia una pieza real."""

import numpy as np
from ruido import azar, espectral, suave

HILOS = dict(
    rojo=(158, 28, 44),
    vino=(96, 18, 40),
    fucsia=(196, 40, 104),
    naranja=(218, 104, 32),
    oro=(232, 176, 58),
    verde=(46, 108, 74),
    turquesa=(38, 128, 132),
    marino=(30, 40, 78),
    crudo=(232, 222, 200),
    negro=(34, 26, 30),
    morado=(88, 42, 104),
)


def motivo(k, n):
    """Cuadrado n×n de 0/1/2 (fondo, figura, detalle) con simetría."""
    j, i = np.mgrid[0:n, 0:n]
    a, b = np.abs(i - (n - 1) / 2), np.abs(j - (n - 1) / 2)
    h = n / 2
    k %= 8
    if k == 0:
        return np.where((a + b < h * 0.85), 1, 0) + np.where(a + b < h * 0.4, 1, 0)  # rombo
    if k == 1:
        p = np.maximum(a, b) < h * 0.28
        return np.where(
            p,
            2,
            np.where(
                ((a < h * 0.28) & (b < h * 0.84))
                | ((b < h * 0.28) & (a < h * 0.84))
                | ((a < h * 0.56) & (b < h * 0.56)),
                1,
                0,
            ),
        )  # chakana
    if k == 2:
        return np.where((i + j) % max(4, n // 3) < 2, 1, 0)  # diagonal
    if k == 3:
        return np.where(np.maximum(a, b) > h * 0.72, 1, np.where(np.maximum(a, b) < h * 0.34, 2, 0))  # marco
    if k == 4:
        return np.where((np.floor(i / (n / 4)) + np.floor(j / (n / 4))) % 2 == 0, 1, 0)  # damero
    if k == 5:
        return np.where((b - a * 0.9) > h * 0.05, 1, 0) + np.where((a - b * 0.9) > h * 0.45, 1, 0)  # reloj
    if k == 6:
        return np.where(np.abs(a - b) < h * 0.16, 1, 0) + np.where(np.maximum(a, b) < h * 0.22, 1, 0)  # aspa
    return np.where(j % max(4, n // 3) < 2, 1, 0) + np.where((a < h * 0.2), 1, 0) * (j % max(4, n // 3) < 2)  # peldaños


def dibujo(nx, ny, semilla=1, banda=14, tocapu=True):
    """Plano de colores del tejido: ny pasadas por nx hilos. Las franjas corren en y (urdimbre)."""
    r = azar(semilla)
    C = np.zeros((ny, nx, 3))
    paleta = [np.array(HILOS[k]) / 255 for k in HILOS]
    col = lambda n: np.array(HILOS[n]) / 255
    x = 0
    plan = [
        ("rojo", 5),
        ("vino", 2),
        ("oro", 1),
        ("verde", 3),
        ("crudo", 1),
        ("fucsia", 6),
        ("negro", 1),
        ("rombos", banda),
        ("negro", 1),
        ("naranja", 4),
        ("oro", 1),
        ("marino", 3),
        ("turquesa", 2),
        ("crudo", 1),
        ("tocapu" if tocapu else "rombos", banda + 4),
        ("crudo", 1),
        ("morado", 5),
        ("fucsia", 2),
        ("oro", 1),
        ("vino", 6),
        ("rojo", 3),
    ]
    f = 0
    while x < nx:
        n, w = plan[f % len(plan)]
        f += 1
        w = min(w, nx - x)
        if n in HILOS:
            C[:, x : x + w] = col(n)
        else:
            for k, y in enumerate(range(0, ny, w)):
                h = min(w, ny - y)
                if n == "rombos":
                    a, b, d = col("marino"), col("crudo"), col("rojo")
                    q = motivo(0 if k % 2 else 1, w)
                else:
                    e = [
                        ("rojo", "oro", "negro"),
                        ("crudo", "rojo", "marino"),
                        ("marino", "naranja", "crudo"),
                        ("oro", "verde", "vino"),
                        ("morado", "crudo", "fucsia"),
                        ("turquesa", "negro", "oro"),
                    ][(k * 5 + f) % 6]
                    a, b, d = map(col, e)
                    q = motivo(k * 3 + 1 + r.integers(3), w)
                C[y : y + h, x : x + w] = np.stack([a, b, d])[q[:h, :w]]
        x += w
    return C


def tejer(W, H, nx, ny, semilla=1, **k):
    """Imagen (H, W): color sRGB, relieve (en hilos), oclusión. Cada punto es un tramo de lana torcida."""
    C = dibujo(nx, ny, semilla, **k)
    y, x = np.mgrid[0:H, 0:W]
    fx, fy = (x + 0.5) / W * nx, (y + 0.5) / H * ny
    fy = fy + 0.5 * (np.floor(fx) % 2)
    i, j = np.floor(fx).astype(int) % nx, np.floor(fy).astype(int) % ny
    u, v = fx % 1 - 0.5, fy % 1 - 0.5
    r = azar(semilla + 9).random((ny, nx, 2))
    col = C[j, i] * (1 + (r[j, i, 0] - 0.5) * 0.20)[..., None]
    b = np.sqrt(np.clip(1 - (u * 1.85) ** 2, 0, 1)) * np.sqrt(np.clip(1 - (v * 1.75) ** 4, 0, 1))
    tor = np.sin((u * 1.6 + v * 1.1) * 14 + r[j, i, 1] * 6)
    fi = espectral(H, W, 0.9, semilla + 3)
    ao = 0.42 + 0.58 * suave(0, 0.75, b)
    return (
        np.clip(col * (0.80 + 0.20 * b + 0.05 * tor * b + 0.035 * fi)[..., None], 0, 1),
        b + 0.10 * tor * b + 0.05 * fi,
        ao,
    )
