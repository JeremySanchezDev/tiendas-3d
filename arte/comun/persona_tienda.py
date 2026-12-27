"""Lo que cambia en la persona de la tienda de computadoras: gorra de visera, mochila lisa, zapatillas y pantalón hasta el tobillo."""

import numpy as np
from persona import *
from ruido import suave

CEN, EJES, TOPE = vec(0, 1.600, 0.013), (0.0965, 0.1150), 1.7165
C_ = lambda *c: np.array(c, float) / 255
mez = lambda a, b, t: a + (b - a) * np.clip(t, 0, 1)[..., None]
linea = lambda d, w: np.clip(1 - np.abs(d) / w, 0, 1)
GRAFITO, AMARILLO = C_(52, 55, 62), C_(255, 197, 49)
borde = lambda co_frente: 1.595 + 0.012 * co_frente  # alto del borde: más bajo en la nuca


def gorra(faja):
    """[(P, N, I, uv en metros)] sobre una carta de .66 x .30: corona, visera por arriba y por abajo, y el botón."""
    n = 60
    th = np.linspace(0, 2 * np.pi, n + 1)
    sal = []

    # corona: del dobladillo interior al botón
    def aro(e, h):  # e: tamaño del aro, h: 0 en el borde, 1 arriba
        x, z = np.sin(th), np.cos(th)
        y0 = borde(-z)
        return np.stack([EJES[0] * e * x, y0 + (TOPE - y0) * h, EJES[1] * e * z], -1) + CEN * vec(1, 0, 1)

    a = np.linspace(0, 1, 13) * np.pi / 2
    perf = [(0.945, 0.105), (0.955, 0.010), (0.985, -0.004)] + [
        (max(np.cos(t) ** 0.74, 0.004), np.sin(t) ** 1.02) for t in a
    ]
    G = np.array([aro(*q) for q in perf])
    v = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(G, axis=0), axis=2).mean(1))])
    v = 0.002 + v * (0.183 / v[-1])
    fuera = lambda P: unit(
        (P - CEN - vec(0, 0.03, 0))
        * np.where((np.hypot(P[:, 0] / EJES[0], (P[:, 2] - 0.013) / EJES[1]) < 0.96) & (P[:, 1] < 1.612), -1, 1)[
            :, None
        ]
    )
    sal.append(
        faja(G, np.stack(np.broadcast_arrays((th * 0.100 + 0.012)[None], v[:, None]), -1), lambda P: unit(P - CEN))
    )
    # visera: nace del borde de delante, sale y se arquea hacia los lados
    s = np.linspace(-1, 1, 25)
    r = np.array([0, 0.25, 0.5, 0.75, 0.93, 1.0])
    w = 1.02
    x0, z0 = EJES[0] * np.sin(s * w), 0.013 - EJES[1] * np.cos(s * w)
    x1, z1 = 0.0835 * np.sin(s * np.pi / 2), -0.047 - 0.121 * np.cos(s * np.pi / 2)
    X, Z = x0 + (x1 - x0) * r[:, None], z0 + (z1 - z0) * r[:, None]
    Y = (
        (borde(np.cos(s * w)) + 0.002) * (1 - r[:, None])
        + r[:, None] * (1.591 - 0.026 * (X / 0.083) ** 2)
        - 0.004 * np.sin(np.pi * r[:, None]) * 0
    )
    for cara in (1, -1):
        g = np.stack([X, Y + cara * 0.0013 * np.where(r > 0.99, 0.25, 1)[:, None], Z], -1)
        P = g.reshape(-1, 3)
        m, k = X.shape
        j = np.arange((m - 1) * k).reshape(m - 1, k)[:, :-1].ravel()
        I = np.concatenate([np.stack([j, j + 1, j + k], 1), np.stack([j + 1, j + k + 1, j + k], 1)])
        N = normales(P, I)
        if N[:, 1].mean() * cara < 0:
            N, I = -N, I[:, ::-1]
        I = I[np.linalg.norm(np.cross(P[I[:, 1]] - P[I[:, 0]], P[I[:, 2]] - P[I[:, 0]]), axis=1) > 1e-9]
        sal.append(
            (P, N, I, np.stack([(0.095 if cara > 0 else 0.290) + P[:, 0], 0.193 + (P[:, 2] + 0.168) * 0.85], -1))
        )
    # botón
    q = np.linspace(0, 2 * np.pi, 13)
    G = np.array(
        [
            np.stack([e * np.sin(q), np.full(13, TOPE + h), e * np.cos(q)], -1) + CEN * vec(1, 0, 1)
            for e, h in ((0.0085, -0.002), (0.0080, 0.0016), (0.0045, 0.0034), (0.0003, 0.0038))
        ]
    )
    sal.append(
        faja(
            G,
            np.stack([0.47 + (G[..., 0]) * 0.9, 0.215 + (G[..., 2] - 0.013) * 0.9], -1),
            lambda P: unit(P - (CEN * vec(1, 0, 1) + vec(0, TOPE - 0.01, 0))),
        )
    )
    return sal


def alargar(P):
    """El pantalón del vivero termina en la caña de la bota; aquí llega al zapato, más alto por delante para dejar salir el empeine."""
    y = P[:, 1]
    t = np.clip((0.42 - y) / 0.16, 0, 1.3)
    bajo = 0.036 + 0.066 * suave(0.030, -0.050, P[:, 2])
    Q = P.copy()
    Q[:, 1] = np.where(y < 0.42, 0.42 - t * (0.42 - bajo), y)
    return Q


def emblema(u, v):
    """El marco de pines de la tienda; u, v de -1 a 1."""
    a, b = (u + 1) * 3.5, (v + 1) * 3.5
    i, j = np.floor(a), np.floor(b)
    d = (i >= 0) & (i < 7) & (j >= 0) & (j < 7)
    marco = (i < 2) | (i > 4) | (j < 2) | (j > 4)
    f = np.maximum(np.abs(a - i - 0.5), np.abs(b - j - 0.5))
    return d * marco * suave(0.45, 0.36, f)


def pintar(en, pon, q, fi, ve, r3):
    """Las cartas propias de esta tienda."""
    # zapatillas
    m = en("bota")
    P, N, U = q(m)
    S = espejo(P)
    y = P[:, 1]
    suela = suave(0.0275, 0.0250, y)
    raya = linea(y - 0.0185, 0.0016)
    talon = suave(0.052, 0.062, P[:, 2]) * suave(0.088, 0.080, y) * suave(0.036, 0.042, y)
    punt = suave(-0.128, -0.140, P[:, 2]) * (y < 0.06)
    mal = np.sin(U[:, 0] * 2 * np.pi / 0.0046) * np.sin(U[:, 1] * 2 * np.pi / 0.0046)
    col = GRAFITO * 1.10 * (1 + 0.10 * mal + 0.05 * fi[m])[:, None]
    col = mez(col, C_(34, 36, 41), punt)
    col = mez(col, AMARILLO * 0.95, talon)
    cord = np.zeros(len(P))
    for k in range(5):
        z = -0.030 - 0.016 * k
        cord = np.maximum(
            cord,
            linea(P[:, 2] - z - np.abs(S[:, 0] - 0.104) * 0.25, 0.0030)
            * (np.abs(S[:, 0] - 0.104) < 0.021)
            * (N[:, 1] > 0.25),
        )
    col = mez(col, C_(224, 226, 228), cord)
    col = mez(col, C_(222, 224, 226) * (1 + 0.02 * fi[m])[:, None], suela)
    col = mez(col, C_(150, 153, 158), raya * suela)
    pon(m, col, 0.5 * mal * (1 - suela) + 1.2 * cord - 0.8 * raya, 0.82 - 0.22 * suela - 0.2 * talon)
    # gorra: sarga con seis gajos, hueco y correa atrás, y el emblema bordado delante
    m = en("gorra")
    P, N, U = q(m)
    vis = U[:, 1] > 0.1885
    ang = np.arctan2(P[:, 0], -(P[:, 2] - 0.013))
    ra = np.hypot(P[:, 0], P[:, 2] - 0.013)
    yb = borde(np.cos(ang))
    h_ = P[:, 1] - yb
    tw = np.sin((U[:, 0] + U[:, 1]) * 2 * np.pi / 0.0030)
    n = r3(P, 0.03)
    base = (1 + 0.13 * tw + 0.05 * fi[m] + 0.04 * n)[:, None]
    k = np.round(ang / (np.pi / 3))
    d = np.abs(ang - k * np.pi / 3) * ra
    cos = linea(d, 0.0013) * (ra > 0.012)
    pun = np.sin(np.where(cos >= 0, P[:, 1], 0) * 2 * np.pi / 0.0042) > -0.3
    pes = linea(d - 0.0045, 0.0008) * pun * (ra > 0.02)
    pes = np.maximum(pes, linea(h_ - 0.0085, 0.0008) * (np.sin(ang * ra * 2 * np.pi / 0.0042) > -0.3))
    gaj = (np.floor(ang / (np.pi / 3)) + 0.5) * np.pi / 3
    oj = np.hypot((ang - gaj) * ra, P[:, 1] - 1.676)
    oja = linea(oj - 0.0032, 0.0014)
    hoyo = suave(0.0020, 0.0012, oj)
    col = GRAFITO * base
    col = mez(col, GRAFITO * 1.45, pes * 0.8)
    col = mez(col, GRAFITO * 1.3, oja)
    col = mez(col, C_(14, 15, 17), hoyo)
    h = 0.35 * tw - 1.4 * cos + 0.6 * pes + 0.8 * oja - hoyo
    ru = np.full(len(P), 0.90)
    xb = (np.pi - np.abs(ang)) * ra
    R = np.hypot(xb, h_ - 0.010)
    hueco = suave(0.0345, 0.0335, R) * suave(0.0165, 0.0175, h_) * (np.abs(ang) > 2)
    ribete = linea(R - 0.0365, 0.0026) * (h_ > 0.012) * (np.abs(ang) > 2)
    cor = suave(0.0172, 0.0160, h_) * suave(0.046, 0.044, xb) * (np.abs(ang) > 2) * (h_ > 0.001)
    hebra = np.clip(0.40 + 0.5 * r3(P * vec(1, 0.16, 1), 0.011, 3) + 0.15 * ve[m], 0, 1)
    col = mez(col, mez(C_(17, 12, 11), C_(74, 54, 43), hebra**1.8 * 0.8), hueco)
    col = mez(col, C_(34, 36, 41), ribete)
    hoy = suave(0.0022, 0.0014, np.hypot((xb / 0.0085 - np.floor(xb / 0.0085) - 0.5) * 0.0085, h_ - 0.0085))
    col = mez(col, AMARILLO * (0.94 + 0.04 * tw)[:, None], cor)
    col = mez(col, C_(120, 84, 14), hoy * cor)
    h = h * (1 - hueco) * (1 - cor) + 2.0 * hebra * hueco + 1.2 * ribete + 1.0 * cor - 1.5 * hoy * cor
    ru = ru - 0.40 * hueco * hebra - 0.25 * cor
    e = emblema(ang * ra / 0.0185, (h_ - 0.044) / 0.0185) * (np.abs(ang) < 0.5)
    hilo = np.sin((U[:, 0] - U[:, 1]) * 2 * np.pi / 0.0024)
    col = mez(col, AMARILLO * (0.92 + 0.08 * hilo)[:, None], e)
    h = h * (1 - e) + e * (1.8 + 0.4 * hilo)
    ru = ru - 0.35 * e
    den = U[:, 1] < 0.012
    col = np.where(den[:, None], C_(36, 38, 43) * (1 + 0.05 * fi[m])[:, None], col)
    rr = np.hypot(P[:, 0] / 0.0835, (P[:, 2] + 0.047) / 0.121)
    filas = np.zeros(len(P))
    for c in (0.955, 0.875, 0.795, 0.715):
        filas = np.maximum(filas, linea((rr - c) * 0.10, 0.0009))
    arr = U[:, 0] < 0.1925
    cv = np.where(arr[:, None], AMARILLO * 0.96, C_(36, 38, 43)) * (1 + 0.07 * tw + 0.03 * fi[m])[:, None]
    cv = mez(cv, np.where(arr[:, None], C_(196, 140, 22), C_(52, 55, 62)), filas * 0.75)
    bot = U[:, 0] > 0.43
    cv = np.where(bot[:, None], GRAFITO * 1.15 * base, cv)
    hv = np.where(bot, 0.3 * tw, 0.3 * tw - 1.0 * filas)
    pon(m, np.where(vis[:, None], cv, col), np.where(vis, hv, h), np.where(vis, 0.86, ru))
    # mochila de tela técnica, con cierre y el emblema en el bolsillo
    m = en("mochila")
    P, N, U = q(m)
    S = espejo(P)
    bt = P[:, 1] - 1.165 - S[:, 0] ** 2 * 2.4
    atras = P[:, 2] > 0.150
    tapa = (bt > 0) & atras
    db = np.maximum(np.abs(P[:, 0]) - 0.080, np.abs(P[:, 1] - 1.048) - 0.052)
    bol = caja(P, (0, 1.048, 0.254), (0.080, 0.052, 0.015), 0.015) < 0.006
    g = lambda u: linea(((u / 0.0056) % 1 - 0.5) * 0.0056, 0.0007)
    rip = np.maximum(g(U[:, 0]), g(U[:, 1]))
    tra = np.sin(U[:, 0] * 2 * np.pi / 0.0022) * np.sin(U[:, 1] * 2 * np.pi / 0.0022)
    lat = suave(
        0.0,
        0.010,
        np.maximum(np.abs(P[:, 0]) - 0.112 - 0.010 * tapa, np.maximum(P[:, 1] - 1.291, 1.000 - P[:, 1]))
        + 0.030 * suave(0.225, 0.185, P[:, 2]),
    ) * suave(0.55, 0.75, np.abs(N[:, 2]) * -1 + 1.30)
    col = (
        np.where((tapa | bol)[:, None], C_(58, 62, 70), C_(84, 90, 101))
        * (1 + 0.05 * tra + 0.04 * fi[m] + 0.05 * r3(P, 0.05))[:, None]
    )
    col = mez(col, col * 1.22, rip * 0.8)
    col = mez(col, C_(44, 47, 53) * (1 + 0.06 * tra)[:, None], lat)
    cin = np.maximum(suave(0.0135, 0.0115, bt) * (bt > 0) * atras, suave(0.0052, 0.0025, np.abs(db + 0.0052)) * bol)
    cin = np.maximum(cin, np.maximum(suave(1.306, 1.311, P[:, 1]), suave(0.997, 0.990, P[:, 1])))
    can = np.sin((U[:, 0] + U[:, 1]) * 2 * np.pi / 0.0036)
    col = mez(col, C_(33, 35, 40) * (1 + 0.12 * can)[:, None], cin)
    vivo = linea(bt - 0.0145, 0.0016) * atras
    vivo = np.maximum(vivo, linea(db + 0.0100, 0.0012) * bol * (P[:, 1] > 1.085))
    col = mez(col, AMARILLO * 0.95, vivo)
    em = emblema(P[:, 0] / 0.0235, (P[:, 1] - 1.046) / 0.0235) * bol * (N[:, 2] > 0.5)
    col = mez(col, AMARILLO * (0.95 + 0.04 * tra)[:, None], em)
    bo = suave(0.0165, 0.0140, np.linalg.norm(P - vec(0, 1.158, 0.272), axis=1))
    col = mez(col, AMARILLO * 0.92, bo)
    som = suave(0.012, 0.0, -bt) * (bt < 0) * atras
    pon(
        m,
        col * (1 - 0.35 * som)[:, None],
        0.30 * tra * (1 - cin) + 0.5 * rip + 0.5 * can * cin + 0.8 * vivo + 0.7 * em,
        0.84 - 0.14 * cin - 0.30 * bo - 0.12 * em,
        1 - 0.35 * som,
    )
    m = en("panel")
    P, N, U = q(m)
    a = np.sin(U[:, 0] * 2 * np.pi / 0.010) * np.sin(U[:, 1] * 2 * np.pi / 0.010)
    pon(m, C_(38, 40, 46) * (1 + 0.20 * a + 0.05 * fi[m])[:, None], 0.8 * a, 0.94)
    m = en("correa")
    P, N, U = q(m)
    f = np.abs(U[:, 1] / 0.022 - 1.3)
    can = np.sin(U[:, 0] * 2 * np.pi / 0.0040)
    col = C_(50, 54, 61) * (1 + 0.12 * can + 0.04 * fi[m])[:, None]
    col = mez(col, C_(33, 35, 40), suave(0.78, 0.84, f))
    col = mez(col, AMARILLO * 0.92, linea(f - 0.60, 0.055) * (np.sin(U[:, 0] * 2 * np.pi / 0.0060) > -0.35))
    pon(m, col, 0.7 * can, 0.88)
