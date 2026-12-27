"""Dibujo de los circuitos impresos: pistas en haces con quiebres a 45 grados, vías, serigrafía y componentes de montaje superficial."""

import numpy as np
from lienzo import GLIFO, Lienzo, lin
from placas import huella, plano
from ruido import azar, espectral, suave


def haz(L, P, n, paso, g, vias=None):
    """n pistas paralelas que siguen la línea P."""
    P = np.array(P, float)
    d = np.diff(P, axis=0)
    d /= np.linalg.norm(d, axis=1, keepdims=True) + 1e-9
    N = np.stack([-d[:, 1], d[:, 0]], 1)
    M = np.concatenate([N[:1], (N[:-1] + N[1:]) / np.maximum(1 + (N[:-1] * N[1:]).sum(1, keepdims=True), 0.3), N[-1:]])
    for i in range(n):
        o = (i - (n - 1) / 2) * paso
        q = P + M * o
        L.linea(q, g)
        if vias is not None:
            vias += [tuple(q[0]), tuple(q[-1])]


def quebrada(a, b, r):
    """Camino de a hacia b con un tramo a 45 grados."""
    dx, dy = b[0] - a[0], b[1] - a[1]
    m = min(abs(dx), abs(dy))
    sx, sy = np.sign(dx), np.sign(dy)
    t = r.uniform(0.15, 0.85)
    if abs(dx) > abs(dy):
        k = (abs(dx) - m) * t
        return [a, (a[0] + sx * k, a[1]), (a[0] + sx * (k + m), b[1]), b]
    k = (abs(dy) - m) * t
    return [a, (a[0], a[1] + sy * k), (b[0], a[1] + sy * (k + m)), b]


def smd(L, r, C, blanco=False):
    """C: [(x, y, tipo, giro)] resistencias, condensadores, diodos y chips pequeños, con sus terminales de estaño."""
    M = {
        "r": (1.7, 0.85, (0.06, 0.06, 0.065), 0.45),
        "c": (1.7, 0.9, (0.62, 0.46, 0.33), 0.25),
        "C": (3.2, 1.7, (0.56, 0.41, 0.29), 0.55),
        "d": (2.7, 1.5, (0.05, 0.05, 0.055), 0.7),
        "q": (3, 2.8, (0.055, 0.055, 0.06), 0.8),
        "i": (5, 4, (0.05, 0.05, 0.055), 0.8),
    }
    L.capa()
    for x, y, t, g in C:
        w, h = M[t][:2]
        w, h = (h, w) if g else (w, h)
        L.caja(x - w / 2 - 0.28, y - h / 2 - 0.1, x + w / 2 + 0.28, y + h / 2 + 0.1)
    L.pinta((0.80, 0.81, 0.82), 1, 0.32, 0.12, 0.8)
    for k, (w0, h0, col, z) in M.items():
        L.capa()
        hay = False
        for x, y, t, g in C:
            if t != k:
                continue
            hay = True
            w, h = w0 * (0.56 if t in "rcC" else 1), h0
            if t in "qi":
                w, h = w0 * 0.84, h0 * 0.84
            w, h = (h, w) if g else (w, h)
            L.caja(x - w / 2, y - h / 2, x + w / 2, y + h / 2, 0.1)
        if hay:
            L.pinta(col, 0, 0.5, z, None)


def base(mw, mh, k, pcb, pista, sem, brillo=0.38):
    L = Lienzo(mw, mh, k, lin(pcb), brillo)
    g = espectral(L.H, L.W, 1.0, sem)
    L.C *= (1 + g * 0.012)[..., None]
    L.R += g * 0.012
    return L


def dibujar(pid, k):
    """Placa madre completa a k píxeles por milímetro."""
    q = plano(pid)
    W, H = q["ancho"], q["alto"]
    r = azar(sum(map(ord, pid)))
    L = base(W, H, k, q["pcb"], q["pista"], 5)
    cx, cz = q["anclas"]["cpu"]
    rx = q["anclas"]["ram"][0][0]
    pis = lin(q["pista"])
    cl = q["pcb"] == "#dadcda"
    vias = []
    # planos de cobre: zonas lisas apenas más claras
    L.capa()
    [
        L.caja(x, y, x + r.uniform(14, 46), y + r.uniform(10, 40), 1.2)
        for x, y in r.uniform([0, 0], [W - 20, H - 20], (16, 2))
    ]
    L.pinta(pis, a=0.35, z=0.012)
    L.capa()  # pistas
    for i in range(7):
        y0 = 26 + i * 16 if H > 200 else 18 + i * 14
        haz(
            L,
            [
                (cx + 30, cz - 34 + i * 11),
                (cx + 36 + i * 0.6, cz - 34 + i * 11),
                (rx - 12 + (i % 2) * 2, y0),
                (rx - 3, y0),
            ],
            11,
            0.52,
            0.2,
            vias,
        )
    z1 = q["anclas"]["gpu"][1]
    for i in range(6):
        x = 60 + i * 13
        haz(L, [(cx - 18 + i * 7, cz + 36), (cx - 18 + i * 7, cz + 42), (x, z1 - 16), (x, z1 - 4)], 9, 0.56, 0.21, vias)
    for i in range(5):
        haz(
            L, quebrada((cx + 20 + i * 4, cz + 36), (min(W - 22, 178) + i * 5, min(H - 60, 190)), r), 6, 0.6, 0.22, vias
        )
    for _ in range(46 if H > 200 else 24):
        a = r.uniform([4, 4], [W - 4, H - 4])
        b = a + r.normal(0, 34, 2)
        b = np.clip(b, 4, [W - 4, H - 4])
        haz(L, quebrada(tuple(a), tuple(b), r), int(r.integers(2, 9)), 0.62, 0.22, vias)
    for i in range(5):
        y = z1 + 10 + i * 13
        haz(
            L,
            quebrada((24 + i * 2, min(H - 8, y)), (min(W - 40, 170), min(H - 12, y + r.uniform(-6, 20))), r),
            7,
            0.6,
            0.22,
            vias,
        )
    L.pinta(pis, z=0.03, rug=0.34)
    L.capa()
    [L.disco(x, y, 0.38) for x, y in vias]
    L.pinta(pis * 1.25 if not cl else pis * 0.92, rug=0.3, z=0.03)
    L.capa()
    [L.disco(x, y, 0.15) for x, y in vias]
    L.pinta((0.06, 0.06, 0.06) if not cl else (0.45, 0.45, 0.44), z=-0.05)
    # ocupación: donde va una pieza grande no se ponen componentes sueltos
    oc = np.zeros((int(H) + 1, int(W) + 1), bool)
    for p in q["piezas"]:
        a, b, c, d = huella(p)
        oc[max(0, int(b) - 1) : int(d) + 2, max(0, int(a) - 1) : int(c) + 2] = True
    for x, z in q["agujeros"]:
        oc[max(0, int(z) - 5) : int(z) + 6, max(0, int(x) - 5) : int(x) + 6] = True
    # contornos y nombres en serigrafía
    ser = lin(q["serig"])
    L.capa()
    cu = {}
    for p in q["piezas"]:
        t = p["t"]
        a, b, c, d = huella(p)
        if t in ("bobina", "chip", "mosfet", "pines", "fan", "usb3"):
            L.marco(a - 0.7, b - 0.7, c + 0.7, d + 0.7, 0.18)
        elif t == "cap":
            L.aro(p["x"], p["z"], 4.2, 0.18)
            L.poli([(p["x"] + 3.9 * np.cos(u), p["z"] + 3.9 * np.sin(u)) for u in np.linspace(0.3, 2.2, 9)])
        pre = {"bobina": "L", "cap": "EC", "chip": "U", "mosfet": "Q", "pines": "J", "fan": "SYS_FAN"}.get(t)
        if pre:
            cu[t] = cu.get(t, 0) + 1
            L.texto((a + c) / 2, d + 2.1, f"{pre}{cu[t]}", 1.15, 500, "mm")
        if t == "ram":
            L.texto(p["x"], p["z1"] + 3.4, f"{'A' if p['n'] < 2 else 'B'}{p['n'] % 2 + 1}", 1.6, 600, "mm")
        if t == "pcie":
            L.texto(144, p["z"], f"PCIEX{p['tipo'][1:]}_{p['n']}", 1.5, 600)
        if t == "m2":
            L.marco(p["x0"] + 1, p["z"] - 11, p["x0"] + 80, p["z"] + 11, 0.2)
            L.texto(p["x0"] + 78, p["z"] + 8.6, f"M2_{p['n']}", 1.7, 700, "rm")
            L.texto(p["x0"] + 78, p["z"] - 9, "2280", 1.2, 500, "rm")
        if t == "sata":
            L.texto(a - 1.2, p["z"], "SATA6G", 1.1, 500, "rm")
        if t == "atx24":
            L.texto(a - 2, p["z"], "ATX_PWR", 1.4, 600, "mm", giro=90)
        if t == "eps":
            L.texto(p["x"], d + 2, "ATX_12V", 1.2, 600, "mm")
        if t == "pines" and p.get("panel") and H > 200:
            L.texto(p["x"], b - 2.4, "F_PANEL", 1.2, 600, "mm")
    big = {"pacha-b76i": 3.4, "pacha-b76m": 4.5}.get(pid, 5.6)
    nx, nz = {"pacha-x67": (62, 226), "pacha-b65m": (92, 184), "pacha-b76m": (87, 200)}.get(pid, (60, 153.6))
    oc[int(nz - big * 0.8) : int(nz + big * 0.9) + 1, int(nx - big * 2) : int(nx + big * 13.2)] = True
    rz = H - 11 if H > 200 else 92
    oc[int(rz) - 2 : int(rz) + 3, int(W) - 16 : int(W) - 3] = True
    L.texto(nx, nz, q["nombre"], big, 700, "lm", 100, aire=0.10)
    if pid != "pacha-b76i":
        L.glifo(nx - big * 1.7, nz - big * 0.62, big * 1.24, GLIFO["Pacha"])
    if H > 200:
        L.linea([(42, 178), (42, H - 26), (34, H - 18), (34, H - 3)], 0.5)  # la zona de audio va aislada
        for i in range(5):
            L.linea([(4 + i * 7, H - 9), (7 + i * 7, H - 6)], 0.3)
    L.texto(W - 5, rz, "REV 1.0", 1.3, 500, "rm")
    L.pinta(ser, rug=0.6, z=0.02)
    # componentes sueltos en grupos ordenados
    C = []
    for _ in range(900 if H > 200 else 420):
        x, y = r.uniform([3, 3], [W - 3, H - 3])
        g = r.random() < 0.5
        n = int(r.integers(1, 6))
        t = r.choice(list("rrccCdqi"), p=[0.2, 0.15, 0.2, 0.2, 0.1, 0.05, 0.07, 0.03])
        s = {"r": 1.6, "c": 1.7, "C": 2.6, "d": 2.6, "q": 4.2, "i": 6.5}[t]
        n = 1 if t in "qi" else n
        L_ = [(x + (0 if not g else i * s), y + (i * s if not g else 0), t, g) for i in range(n)]
        if all(
            3 < a < W - 3 and 3 < b < H - 3 and not oc[int(b) - 1 : int(b) + 2, int(a) - 1 : int(a) + 2].any()
            for a, b, *_ in L_
        ):
            C += L_
            for a, b, *_ in L_:
                m = 3 if t in "qi" else 1
                oc[int(b) - m : int(b) + m + 1, int(a) - m : int(a) + m + 1] = True
    if q["piezas"][0]["tipo"] == "LGA1700":
        C += [(cx + i * 2.1 - 8.4, cz + j * 2.2 - 4.4, "c", False) for i in range(9) for j in range(5)]
    smd(L, r, C)
    # agujeros con su aro de estaño
    L.capa()
    [L.disco(x, z, 4.3) for x, z in q["agujeros"]]
    L.pinta((0.78, 0.78, 0.77), 1, 0.34, 0.04)
    L.capa()
    [
        L.disco(x + 3.35 * np.cos(u), z + 3.35 * np.sin(u), 0.32)
        for x, z in q["agujeros"]
        for u in np.arange(8) * np.pi / 4
    ]
    L.pinta((0.35, 0.35, 0.34), 1, 0.5, -0.05)
    L.capa()
    [L.disco(x, z, 1.9) for x, z in q["agujeros"]]
    L.pinta((0.015, 0.015, 0.015), 0, 0.9, -1.0, 0.25)
    L.capa()
    [L.disco(*r.uniform([5, 5], [W - 5, H - 5]), 0.55) for _ in range(70)]
    L.pinta((0.86, 0.68, 0.38), 1, 0.3, 0.02)
    return L


def generico(k, mw=120, mh=60, sem=3):
    """Trozo de placa sin dueño: reverso de tarjetas, memorias y discos."""
    r = azar(sem)
    L = base(mw, mh, k, "#141518", "#22242a", sem)
    vias = []
    L.capa()
    for _ in range(34):
        a = r.uniform([2, 2], [mw - 2, mh - 2])
        b = np.clip(a + r.normal(0, 26, 2), 2, [mw - 2, mh - 2])
        haz(L, quebrada(tuple(a), tuple(b), r), int(r.integers(2, 8)), 0.62, 0.22, vias)
    L.pinta(lin("#24262c"), z=0.03, rug=0.34)
    L.capa()
    [L.disco(x, y, 0.3) for x, y in vias]
    L.pinta(lin("#30333a"), z=0.03)
    C = []
    oc = np.zeros((mh + 1, mw + 1), bool)
    for _ in range(260):
        x, y = r.uniform([4, 4], [mw - 4, mh - 4])
        t = r.choice(list("rcCdq"))
        g = r.random() < 0.5
        if not oc[int(y) - 1 : int(y) + 2, int(x) - 1 : int(x) + 2].any():
            C.append((x, y, t, g))
            m = 3 if t == "q" else 2
            oc[max(0, int(y) - m) : int(y) + m + 1, max(0, int(x) - m) : int(x) + m + 1] = True
    smd(L, r, C)
    return L
