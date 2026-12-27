"""Manta andina repetible (0,81 x 0,84 m) para las mesas. python tela.py carpeta_tex"""

import sys, os

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "comun"))
import numpy as np
from ruido import guardar, guardar_nra
from tejido import tejer

S, N = 2, 1024
C, h, ao = tejer(N * S, N * S, 243, 252, 11)
f = lambda a: a.reshape(N, S, N, S, *a.shape[2:]).mean((1, 3))
C, h, ao = f(C**2.2) ** (1 / 2.2), f(h), f(ao)
guardar(f"{sys.argv[1]}/tela_albedo.png", *(np.clip(C[..., k], 0, 1) for k in range(3)))
guardar_nra(f"{sys.argv[1]}/tela_nra.png", h * 0.9, np.full((N, N), 0.93), ao, 1.0)
