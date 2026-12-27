"""Las 29 piezas de la tienda, en milímetros y a medida real. Cada función devuelve sus partes: "cuerpo" y, si algo gira o se mueve aparte, "rotor", "tapas" o "vidrio".
Ejes comunes: x del panel trasero hacia el frente, z del borde superior hacia abajo, y sale de la placa. Los puntos de encaje viven en ANCLAS."""

import numpy as np
from kit import *
from placas import PLACAS, SLOT1, plano

VERDE = (0.055, 0.13, 0.085)
LATON = (0.86, 0.68, 0.40)
ACERO = (0.92, 0.92, 0.92)
COBRE = (0.80, 0.47, 0.24)


# ───────── procesadores: origen en el centro de la cara de contactos
def _marca(k, x, z, lado, y):
    """El triángulo dorado que va con el del zócalo: marca la esquina del primer contacto."""
    if k.d < 2:
        k.placa([(x, z), (x, z - lado), (x + lado, z)], y - 0.3, y + 0.04, "niquel", ORO, 0, caras="Y")


def cpu(pid, d=0):
    k = Kit(d, 3)
    am5 = pid.startswith("kuntur")
    if am5:
        k.placa(rrect(-20, -20, 20, 20, 0.6, 1), 0, 1.5, "pintura", VERDE, 0.15, deco={"y": ("pads_am5",)})
        a, m, h = 18.6, 13.2, 14.6  # tapa con ocho patas
        P = [(-a, -a), (-m, -a), (-m, -h), (-5, -h), (-5, -a), (5, -a), (5, -h), (m, -h), (m, -a), (a, -a)]
        q = P[:-1]
        todo = []
        for g in range(4):
            c, s = np.cos(g * np.pi / 2), np.sin(g * np.pi / 2)
            todo += [(x * c - z * s, x * s + z * c) for x, z in q]
        k.placa(todo, 1.5, 4.6, "niquel", (1, 1, 1), 0.5, caras="Y", deco={"Y": (f"cpu_{pid}",)})
        _marca(k, -17.6, 17.6, 4.2, 4.6)
        if d == 0:
            [
                k.caja(
                    (c * x - s * z, 1.95, s * x + c * z),
                    (1.0, 0.9, 1.9) if g % 2 else (1.9, 0.9, 1.0),
                    "plastico",
                    (0.42, 0.30, 0.20),
                )
                for g in range(4)
                for c, s in ((np.cos(g * np.pi / 2), np.sin(g * np.pi / 2)),)
                for x in (-10.8, -7.6, 7.6, 10.8)
                for z in (-17.2,)
            ]
    else:
        k.placa(
            rrect(-22.5, -18.75, 22.5, 18.75, 0.5, 1), 0, 1.3, "pintura", VERDE, 0.15, [], deco={"y": ("pads_lga",)}
        )
        k.placa(
            [
                (-19, -15.6),
                (-9, -15.6),
                (-9, -17),
                (9, -17),
                (9, -15.6),
                (19, -15.6),
                (19, 15.6),
                (9, 15.6),
                (9, 17),
                (-9, 17),
                (-9, 15.6),
                (-19, 15.6),
            ],
            1.3,
            2.6,
            "niquel",
            (0.92, 0.92, 0.92),
            0.3,
            caras="Y",
        )
        k.placa(
            rrect(-16.6, -14.6, 16.6, 14.6, 1.0, 2),
            2.6,
            4.6,
            "niquel",
            (1, 1, 1),
            0.5,
            caras="Y",
            deco={"Y": (f"cpu_{pid}", (0, 0.05, 1, 0.95))},
        )
        _marca(k, -21.9, 18.2, 2.7, 1.3)
        if d == 0:
            [
                k.caja((x, 1.7, z), (1.6, 0.8, 0.8), "plastico", (0.42, 0.30, 0.20))
                for x in (-21, 21)
                for z in (-9, -6, 6, 9)
            ]
    return {"cuerpo": k}


# ───────── placas madre: origen en la esquina superior izquierda, y = 0 en la cara del circuito
def _tiras(k, c, largo, ancho, y, eje, tin, trozo=35.0):
    """Ranura larga: repite el dibujo de contactos cada tantos milímetros."""
    n = max(1, round(largo / trozo))
    q = largo / n
    for i in range(n):
        a = -largo / 2 + i * q
        r = (0, 0, min(1, q / 40), 1)
        if eje == "x":
            k.cuad((c[0] + a, y, c[1] - ancho / 2), (q, 0, 0), (0, 0, ancho), None, tin, ("ranura", r))
        else:
            k.cuad((c[0] + ancho / 2, y, c[1] + a), (0, 0, q), (-ancho, 0, 0), None, tin, ("ranura", r))


# tomas del panel trasero: ancho del bloque, [celda del dibujo, ancho, alto, altura] de cada una y color
PUERTOS = {
    "ps2usb": (17, [((4, 1), 13, 13, 17), ((1, 0), 14, 7, 7.5), ((1, 0), 14, 7, 0)], PLATA),
    "usb2x4": (16, [((1, 0), 14, 7, 16), ((1, 0), 14, 7, 8), ((1, 0), 14, 7, 0)], PLATA),
    "usb3x2": (16, [((0, 0), 14, 7, 16), ((0, 0), 14, 7, 8), ((0, 0), 14, 7, 0)], PLATA),
    "rj45usb": (17, [((6, 0), 15, 13, 16), ((2, 0), 14, 7, 7.5), ((2, 0), 14, 7, 0)], PLATA),
    "typec": (12, [((3, 0), 9.5, 4, 9), ((3, 0), 9.5, 4, 1)], PLATA),
    "hdmidp": (17, [((4, 0), 15, 6, 12), ((5, 0), 16, 6, 2)], PLATA),
    "hdmivga": (31, [((4, 0), 15, 6, 14), ((7, 0), 28, 11, 0)], PLATA),
    "wifi": (12, [((5, 1), 7, 7, 17), ((5, 1), 7, 7, 5)], LATON),
    "audio": (15, [((3, 1), 11, 11, 24), ((1, 1), 11, 11, 12.4), ((0, 1), 11, 11, 0.8)], NEGRO),
}


def _puertos(k, q, d, blanco=False):
    """Panel trasero: bloques metálicos con sus tomas, uno tras otro por el borde izquierdo, detrás de su chapa."""
    k.caja((-1.5, 20.3, 80.5), (0.8, 44.4, 153), "acero", (0.55, 0.56, 0.57) if not blanco else (0.92, 0.92, 0.92), 0.2)
    z = 9.0
    for n in q["io"]:
        w, L, tin = PUERTOS[n]
        alto = max(y + h for _, _, h, y in L) + 1
        hondo = 20 if n != "wifi" else 9
        cz = z + w / 2
        if n == "wifi":
            [k.cil((9, y + h / 2, cz), 3.4, 14, "acero", tin, 12, 0.4, None, "-x") for _, _, h, y in L]
            k.caja((8, 12, cz), (10, 24, 9), "plastico", NEGRO, 0.4)
        else:
            k.caja(
                (hondo / 2 - 2, alto / 2, cz),
                (hondo, alto, w - 0.6),
                "acero" if tin is PLATA else "plastico",
                (0.95, 0.95, 0.95) if tin is PLATA else tin,
                0.4,
                "xXYzZ",
            )
        for (i, j), a, h, y in L:
            k.cuad(
                (-2.15 if n != "wifi" else -5.1, y + h, cz - a / 2),
                (0, 0, a),
                (0, -h, 0),
                None,
                (1, 1, 1),
                (
                    "puertos",
                    (
                        (i * 8 + 0.2) / 64,
                        (j * 8 + 0.2) / 32,
                        (i * 8 + 7.8) / 64,
                        (j * 8 + (7.8 if h > 5 else 5.2)) / 32,
                    ),
                ),
            )
        z += w + 0.4


def _disip(k, p, tin, escal):
    """Disipador ranurado: aletas a lo largo de un eje, con el borde en escalera en la placa grande."""
    x0, x1, z0, z1, h = p["x0"], p["x1"], p["z0"], p["z1"], p["h"]
    cx, cz = (x0 + x1) / 2, (z0 + z1) / 2
    w, f = x1 - x0, z1 - z0
    if k.d == 2:
        k.caja((cx, h / 2 + 1.5, cz), (w, h - 3, f), "metal", tin)
        return
    k.caja((cx, 1.5 + h * 0.16, cz), (w, h * 0.32, f), "metal", tin, 0.6)
    eje = p["aletas"]
    L = f if eje == "x" else w
    n = max(3, round(L / (7.2 if escal else 4.4))) if k.d == 0 else max(3, round(L / 12))
    paso = L / n
    for i in range(n):
        s = min(i, n - 1 - i)
        baja = max(0, 2 - s) * 4.2 if escal else 0
        a = -L / 2 + (i + 0.5) * paso
        t = paso * (0.62 if escal else 0.42)
        H = h * 0.68 - baja
        c = (cx, 1.5 + h * 0.32 + H / 2, cz + a) if eje == "x" else (cx + a, 1.5 + h * 0.32 + H / 2, cz)
        k.caja(c, (w - 0.8, H, t) if eje == "x" else (t, H, f - 0.8), "metal", tin, 0.5, "xXYzZ")


def madre(pid, d=0):
    q = plano(pid)
    k = Kit(d, 5)
    W, H = q["ancho"], q["alto"]
    tapas = []
    cano = q["cano"]
    blanco = pid == "pacha-b76i"
    tin_pcb = (0.55, 0.56, 0.55) if blanco else (0.13, 0.14, 0.15) if pid != "pacha-b76m" else (0.05, 0.14, 0.10)
    k.placa(
        rrect(0, 0, W, H, 1.5, 2),
        -1.6,
        0,
        "pcb",
        (1, 1, 1),
        0,
        deco={"Y": ("pcb_" + pid[6:],)},
        mat_lado="plastico",
        tin_lado=tin_pcb,
    )
    _puertos(k, q, d, blanco)
    for p in q["piezas"]:
        t = p["t"]
        x, z = p.get("x"), p.get("z")
        if t == "zocalo":
            am5 = p["tipo"] == "AM5"
            w, f = (56, 60) if am5 else (60, 66)
            k.placa(rrect(x - w / 2, z - f / 2, x + w / 2, z + f / 2, 2, 2), 0, 3.4, "plastico", NEGRO, 0.3)
            a = (41, 41) if am5 else (46, 38.5)
            k.cuad(
                (x - a[0] / 2, 3.5, z - a[1] / 2),
                (a[0], 0, 0),
                (0, 0, a[1]),
                None,
                (1, 1, 1),
                ("zocalo_am5" if am5 else "zocalo_lga",),
            )
            hx, hz = (20.4, 20.4) if am5 else (22.9, 19.2)
            k.placa(
                rrect(x - w / 2 + 1, z - f / 2 + 1, x + w / 2 - 1, z + f / 2 - 1, 2, 2),
                3.4,
                5.4,
                "acero",
                ACERO,
                0.3,
                [rrect(x - hx, z - hz, x + hx, z + hz, 1, 1)],
                caras="Y",
            )  # marco de acero
            k.tubo(
                [
                    (x + w / 2 + 1.8, 4.2, z - f / 2 + 4),
                    (x + w / 2 + 1.8, 4.2, z + f / 2 - 3),
                    (x + w / 2 + 5, 5.0, z + f / 2 + 2),
                ],
                1.0,
                "niquel",
                (1, 1, 1),
                8,
                True,
            )
            [k.tornillo((x + sx * (w / 2 - 4.5), 5.4, z + sz * (f / 2 - 4.5)), 2.6) for sx in (-1, 1) for sz in (-1, 1)]
            for s in (-1, 1):
                k.caja((x, 3.2, z + s * (f / 2 + 9)), (w + 12, 6.4, 7), "plastico", NEGRO, 0.6)
                [
                    k.cil((x + e * (w / 2 + 1), 6.4, z + s * (f / 2 + 9)), 3, 2.2, "acero", ACERO, 12, 0.4)
                    for e in (-1, 1)
                ]
        elif t == "ram":
            f = p["z1"] - p["z0"]
            cz = (p["z0"] + p["z1"]) / 2
            tin = (
                (0.70, 0.71, 0.70)
                if blanco and p["tono"]
                else NEGRO
                if p["tono"]
                else (0.045, 0.047, 0.052)
                if not blanco
                else (0.82, 0.83, 0.82)
            )
            k.caja((x, 4.2, cz), (6.6, 8.4, f), "plastico", tin, 0.4, "xXzZ")
            _tiras(k, (x, cz), f, 6.6, 8.4, "z", tin)
            for s in (-1, 1):
                k.caja(
                    (x, 7.5, cz + s * (f / 2 + 1.5)),
                    (6.2, 15 if s < 0 else 9, 5),
                    "plastico",
                    GRIS if not blanco else (0.6, 0.61, 0.6),
                    0.6,
                )
        elif t == "pcie":
            L = {"x16": 89, "x1": 25}[p["tipo"]]
            cx = 52 + L / 2
            tin = NEGRO if not blanco else (0.82, 0.83, 0.82)
            k.caja((cx, 5.5, z), (L, 11, 7.2), "plastico", tin, 0.4, "xXzZ")
            _tiras(k, (cx, z), L, 7.2, 11, "x", tin)
            if p["acero"]:
                [k.caja((cx, 5.6, z + s * 3.9), (L + 1.2, 11.4, 0.8), "acero", ACERO, 0.2) for s in (-1, 1)]
            if L > 30:
                k.caja((52 + L + 5, 6, z), (9, 9, 5), "plastico", GRIS if not blanco else (0.6, 0.61, 0.6), 0.8)
        elif t == "atx24":
            k.caja((x, 6.4, z), (9.6, 12.8, 51.6), "plastico", NEGRO if not blanco else (0.82, 0.83, 0.82), 0.5, "xXzZ")
            for i in range(3):
                k.cuad(
                    (x + 4.8, 12.8, z - 25.8 + i * 17.2),
                    (0, 0, 17.2),
                    (-9.6, 0, 0),
                    None,
                    NEGRO if not blanco else (0.82, 0.83, 0.82),
                    ("conector", (0, 0, 1, 0.5)),
                )
            k.caja((x - 5.6, 8, z), (2, 6, 7), "plastico", NEGRO, 0.4)
        elif t == "eps":
            k.caja((x, 6.4, z), (18.4, 12.8, 9.6), "plastico", NEGRO if not blanco else (0.82, 0.83, 0.82), 0.5, "xXzZ")
            k.cuad(
                (x - 9.2, 12.8, z - 4.8),
                (18.4, 0, 0),
                (0, 0, 9.6),
                None,
                NEGRO if not blanco else (0.82, 0.83, 0.82),
                ("conector", (0, 0, 1, 0.5)),
            )
        elif t == "bobina":
            k.caja((x, 3.2, z), (7.6, 5.6, 7.6), "plastico", (0.16, 0.162, 0.168), 0.7, "xXYzZ", {"Y": ("bobina",)})
        elif t == "mosfet":
            k.caja((x, 0.8, z), (5, 1.4, 6), "plastico", NEGRO, 0.1, "xXYzZ")
        elif t == "cap":
            oro = p.get("oro")
            k.cil(
                (x, 0.8, z),
                3.3,
                p["h"],
                "metal",
                LATON if oro else (0.86, 0.87, 0.88),
                14,
                0.5,
                "tapa_cap",
                tin_tapa=LATON if oro else (1, 1, 1),
            )
            if d == 0:
                k.caja((x, 0.5, z), (7, 1, 7), "plastico", NEGRO, 0.1, "xXYzZ")
        elif t == "chip":
            k.caja(
                (x, 1.6 if p.get("lata") else 0.65, z),
                (p["w"], 3.2 if p.get("lata") else 1.3, p["h"]),
                "acero" if p.get("lata") else "plastico",
                ACERO if p.get("lata") else (0.045, 0.046, 0.05),
                0.2,
                "xXYzZ",
                None if p.get("lata") else {"Y": ("chip",)},
            )
        elif t == "pila":
            if p.get("pie"):
                k.caja((x, 11, z), (5.5, 21, 21), "goma", (0.03, 0.03, 0.032), 1.5)
            else:
                k.cil((x, 0, z), 11.6, 2.2, "plastico", NEGRO, 20, 0.3)
                k.cil((x, 2.2, z), 10, 2.6, "acero", ACERO, 24, 0.5, "pila")
                k.caja((x, 3.6, z - 10.8), (6, 5.4, 2), "acero", ACERO, 0.3)
        elif t == "pines" and d < 2:
            nx, nz = p["nx"], p["nz"]
            k.caja((x, 1.25, z), (nx * 2.54, 2.5, nz * 2.54), "plastico", NEGRO, 0.2, "xXYzZ")
            if d == 0:
                [
                    k.caja(
                        (x + (i - (nx - 1) / 2) * 2.54, 5.4, z + (j - (nz - 1) / 2) * 2.54),
                        (0.64, 6, 0.64),
                        "niquel",
                        ORO,
                        0,
                        "xXYzZ",
                    )
                    for i in range(nx)
                    for j in range(nz)
                    if not (i == nx - 1 and j)
                ]
        elif t == "fan" and d < 2:
            k.caja((x, 1.5, z), (10.2, 3, 4.4), "plastico", NEGRO if not blanco else (0.82, 0.83, 0.82), 0.2, "xXYzZ")
            k.caja((x - 1.3, 5.6, z - 2.4), (7.4, 8.6, 1), "plastico", NEGRO if not blanco else (0.82, 0.83, 0.82), 0.2)
            if d == 0:
                [k.caja((x + (i - 1.5) * 2.54, 5.8, z), (0.64, 6, 0.64), "niquel", ORO, 0, "xXYzZ") for i in range(4)]
        elif t == "usb3":
            k.placa(
                rrect(x - 5.5, z - 10.5, x + 5.5, z + 10.5, 0.6, 1),
                0,
                9,
                "plastico",
                (0.03, 0.07, 0.20) if not blanco else (0.82, 0.83, 0.82),
                0.3,
                [rrect(x - 3.6, z - 8.8, x + 3.6, z + 8.8)],
                caras="Y",
            )
            k.cuad(
                (x - 3.6, 1, z - 8.8),
                (7.2, 0, 0),
                (0, 0, 17.6),
                None,
                (1, 1, 1),
                ("puertos", (2 * 8 / 64 + 0.01, 2 * 8 / 32 + 0.02, 3 * 8 / 64 - 0.01, 3 * 8 / 32 - 0.02)),
            )
        elif t == "sata":
            for s in (0, 7) if p.get("doble") else (0,):
                k.caja(
                    (x, 3.6 + s, z),
                    (15, 6, 9),
                    "plastico",
                    (0.04, 0.042, 0.046) if not blanco else (0.82, 0.83, 0.82),
                    0.4,
                )
                k.cuad(
                    (x + 7.6, 5.8 + s, z + 3.7),
                    (0, 0, -7.4),
                    (0, -4.4, 0),
                    None,
                    (1, 1, 1),
                    ("puertos", ((6 * 8 + 0.2) / 64, 2 * 8 / 32 + 0.01, (7 * 8 - 0.2) / 64, 3 * 8 / 32 - 0.01)),
                )
        elif t == "m2":
            k.caja((x0 := p["x0"], 2.6, z), (6, 4.6, 22.4), "plastico", NEGRO, 0.3)
            k.cuad(
                (x0 + 3.05, 3.9, z + 10), (0, 0, -20), (0, -1.6, 0), None, (1, 1, 1), ("contactos", (0, 0.2, 0.4, 0.9))
            )
            k.cil((x0 + 80, 0, z), 2.9, 2.2, "niquel", LATON, 6)
            if "tapa" in p:
                a, b, c, e, h = p["tapa"]
                w = Kit(d, 8)
                r = (
                    [(a, c), (b - 10, c), (b - 10, c + 5), (b, c + 5), (b, e), (a + 10, e), (a + 10, e - 5), (a, e - 5)]
                    if pid == "pacha-x67"
                    else rrect(a, c, b, e, 1.5, 2)
                )
                w.placa(r, 5.4, 5.4 + h, "metal", q["disip"], 0.8, veta="u")
                if d < 2:
                    [
                        w.caja(
                            ((a + b) / 2 + i * 9 + 4, 5.4 + h, (c + e) / 2),
                            (1.6, 0.5, e - c - 9),
                            "metal",
                            tuple(np.array(q["disip"]) * 0.35),
                        )
                        for i in range(-4, 4)
                    ]
                    w.tornillo((a + 4.5, 5.4 + h, c + 5), 2.4)
                    w.tornillo((b - 5, 5.4 + h, e - 5), 2.4)
                tapas.append(w)
        elif t == "disip":
            _disip(k, p, q["disip"], pid == "pacha-x67")
        elif t == "tapa_io":
            a, b, c, e, h = p["x0"], p["x1"], p["z0"], p["z1"], p["h"]
            if blanco:
                k.placa(rrect(a, c, b, e, 3, 3), 26, h, "pintura", cano, 1.5, deco={"Y": ("pacha_b",)})
                k.caja((b - 1, 13, (c + e) / 2), (2, 26, e - c - 6), "pintura", cano, 0.5)
            else:
                k.placa(
                    [
                        (a, c),
                        (b, c),
                        (b, e - 24),
                        (b - 8, e - 24),
                        (b - 8, e - 12),
                        (b - 16, e - 12),
                        (b - 16, e),
                        (a, e),
                    ],
                    28,
                    h,
                    "metal",
                    q["disip"],
                    1.2,
                    deco={"Y": ("pacha_io",)},
                )
                k.caja((b - 1, 14.5, (c + e - 24) / 2), (2, 28, e - c - 24), "metal", q["disip"], 0.4)
        elif t == "chipset":
            a, b, c, e, h = p["x0"], p["x1"], p["z0"], p["z1"], p["h"]
            if pid == "pacha-x67":
                k.placa(
                    [
                        (a, c + 16),
                        (a + 8, c + 16),
                        (a + 8, c + 8),
                        (a + 16, c + 8),
                        (a + 16, c),
                        (b, c),
                        (b, e),
                        (a, e),
                    ],
                    1.2,
                    h,
                    "metal",
                    q["disip"],
                    0.8,
                    deco={"Y": ("pacha_chip",)},
                )
                k.tornillo((b - 5, h, e - 5), 2.4)
                k.tornillo((a + 5, h, e - 5), 2.4)
            else:
                k.caja(((a + b) / 2, 2.4, (c + e) / 2), (b - a, 3, e - c), "metal", q["disip"], 0.4)
                n = 7 if d == 0 else 4
                [
                    k.caja(
                        (a + (i + 0.5) * (b - a) / n, h * 0.5 + 2, (c + e) / 2),
                        ((b - a) / n * 0.5, h - 4, e - c - 1),
                        "metal",
                        q["disip"],
                        0.3,
                        "xXYzZ",
                    )
                    for i in range(n)
                ]
        elif t == "tubo_calor":
            k.tubo([(a, 12, b) for a, b in p["P"]], 3, "niquel", (1, 1, 1), 10, suave=4)
    s = {"cuerpo": k}
    if tapas:
        s["tapas"] = tapas
    return s


# ───────── memoria: un módulo. Origen en el centro del borde de contactos; x a lo largo, z el grosor
def ram(pid, d=0):
    k = Kit(d, 7)
    id_ = pid.replace("yachay-", "").replace("-", "_")
    d5 = "d5" in pid
    L = 133.35
    m = -2.4 if not d5 else 1.2  # la muesca de DDR4 y la de DDR5 no coinciden
    B = [(-L / 2, 0), (m - 1.4, 0), (m - 1.4, 4), (m + 1.4, 4), (m + 1.4, 0), (L / 2, 0), (L / 2, 31.2), (-L / 2, 31.2)]
    M = np.array(
        [[1, 0, 0], [0, 0, -1], [0, 1, 0]], float
    )  # (x, y, z) de la plancha -> (x, -z, y): se dibuja con z negativa
    with k.en((0, 0, 0), M):
        k.placa([(x, -y) for x, y in B], -0.65, 0.65, "pcb", (0.7, 0.7, 0.72), 0)
    for s in (-1, 1):
        for a, b in ((-L / 2 + 2, m - 2), (m + 2, L / 2 - 2)):
            n = 2
            q = (b - a) / n
            [
                k.cuad(
                    (s * (a + i * q) if s > 0 else -(a + i * q), 3.7, s * 0.72),
                    (s * q, 0, 0),
                    (0, -3.5, 0),
                    None,
                    (1, 1, 1),
                    ("contactos", (0, 0, q / 64, 1)),
                )
                for i in range(n)
            ]
    tin = {
        "d4_16": (0.055, 0.057, 0.062),
        "d4_32": (0.34, 0.35, 0.365),
        "d5_32": (0.80, 0.81, 0.80),
        "d5_64": (0.05, 0.05, 0.055),
    }[id_]
    mat = "metal" if id_ != "d5_32" else "pintura"
    a, h0 = L / 2, 5.0
    O = {
        "d4_16": [(-a, h0), (a, h0), (a, 29), (a - 3, 32), (-a + 3, 32), (-a, 29)],
        "d4_32": [
            (-a, h0),
            (a, h0),
            (a, 29),
            (a - 10, 29),
            (a - 10, 32),
            (a - 40, 32),
            (a - 40, 30),
            (-a + 40, 30),
            (-a + 40, 32),
            (-a + 10, 32),
            (-a + 10, 29),
            (-a, 29),
        ],
        "d5_32": [(-a, h0), (a, h0), (a, 28), (a - 14, 28), (a - 14, 31), (-a + 14, 31), (-a + 14, 28), (-a, 28)],
        "d5_64": [
            (-a, h0),
            (a, h0),
            (a, 27),
            (a - 12, 27),
            (a - 12, 29.5),
            (a - 24, 29.5),
            (a - 24, 32.5),
            (-a + 24, 32.5),
            (-a + 24, 29.5),
            (-a + 12, 29.5),
            (-a + 12, 27),
            (-a, 27),
        ],
    }[id_]
    for s in (1, -1):
        with k.en(
            (0, 0, s * 1.35),
            np.array([[1, 0, 0], [0, 0, -1], [0, 1, 0]], float)
            if s > 0
            else np.array([[-1, 0, 0], [0, 0, -1], [0, -1, 0]], float),
        ):
            arriba = max(y for _, y in O)
            k.placa(
                [(x, -y) for x, y in O],
                0,
                1.9,
                mat,
                tin,
                0.45,
                deco={"Y": (f"ram_{id_}", (0, (34 - arriba) / 34, 1, (34 - h0) / 34))},
            )
    k.caja((0, 18, 0), (L - 4, 22, 2.8), "plastico", (0.05, 0.05, 0.055), 0, "Yy")
    if id_ == "d5_32":
        k.caja((0, 32.4, 0), (L - 30, 3.2, 4.6), "luz", (1, 1, 1), 0.8, "xXYzZ", {c: ("luz",) for c in "xXYzZ"})
    if id_ == "d5_64" and d < 2:
        [k.caja((x, 33.4, 0), (4.5, 2.2, 5.6), "metal", COBRE, 0.5) for x in np.arange(-38, 39, 9.5)]
    return {"cuerpo": k}


# ───────── refrigeración: origen en el centro de la cara que toca el procesador
def _aletas(k, borde, y0, y1, paso, tin, mat="metal"):
    n = int((y1 - y0) / paso)
    for i in range(n + 1):
        y = y0 + (y1 - y0) * i / n
        k.placa(borde, y - 0.22, y + 0.22, mat, tin, 0, veta="v")


def frio(pid, d=0):
    k, r = Kit(d, 11), Kit(d, 12)
    P = []
    if pid == "wayra-baja":
        k.caja((0, 2.5, 0), (38, 5, 38), "cobre", (1, 1, 1), 0.5)
        al = PLATA
        for s in (-1, 1):
            k.viga((-46, 6, s * 22), (46, 6, s * 22), 9, 2, "acero", ACERO, 0.3)
            [k.cil((e * 42, 1, s * 22), 3, 9, "acero", ACERO, 10, 0.4) for e in (-1, 1)]
        [
            k.tubo(
                [
                    (x, 4, -14),
                    (x, 5, 14),
                    (x * 1.5, 7, 34),
                    (x * 1.95, 11, 50),
                    (x * 2.15, 18, 54),
                    (x * 2.2, 23, 46),
                    (x * 2.2, 24, 34),
                    (x * 2.2, 24, -40),
                ],
                3,
                "cobre",
                (1, 1, 1),
                10,
                True,
                5,
            )
            for x in (-15, -5, 5, 15)
        ]
        if d == 0:
            n = 41
            [k.caja((-45 + 90 * i / (n - 1), 20, 0), (0.5, 20, 88), "metal", al) for i in range(n)]
        else:
            k.caja((0, 20, 0), (90, 20, 88), "metal", al, 0, "xXyYzZ", {c: ("aletas", (0, 0, 1, 1)) for c in "zZ"})
        marco_vent(k, (0, 38.7, 0), 92, 15, NEGRO, "y")
        r.rotor((0, 0, 0), 42.4, 12, 11, GRAF)
        P = [((0, 39.2, 0), "y")]
    elif pid == "wayra-torre":
        k.placa(rrect(-20, -20, 20, 20, 1.5, 2), 0, 3, "cobre", (1, 1, 1), 0.4)
        k.placa(rrect(-21, -23, 21, 23, 1.5, 2), 3, 16, "metal", PLATA, 0.8)
        [k.viga((x, 9, -46), (x, 9, 46), 10, 2.4, "acero", ACERO, 0.3) for x in (0,)]
        [k.cil((0, 3, s * 42), 3.2, 12, "acero", ACERO, 10, 0.5) for s in (-1, 1)]
        [
            k.tubo(
                [
                    (x, 151, -26 - z),
                    (x, 40, -26 - z),
                    (x, 20, -25 - z * 0.8),
                    (x, 8.5, -13),
                    (x, 8, 0),
                    (x, 8.5, 13),
                    (x, 20, 25 + z * 0.8),
                    (x, 40, 26 + z),
                    (x, 151, 26 + z),
                ],
                3,
                "niquel",
                (1, 1, 1),
                10,
                True,
                4,
            )
            for x, z in ((-15, 0), (-5.4, 14), (4.4, 0), (14, 14))
        ]
        o = [
            (-24, -60),
            (-12, -60),
            (-9, -57),
            (9, -57),
            (12, -60),
            (24, -60),
            (24, 60),
            (12, 60),
            (9, 57),
            (-9, 57),
            (-12, 60),
            (-24, 60),
        ]
        if d == 0:
            _aletas(k, o, 42, 148, 2.45, PLATA)
        elif d == 1:
            _aletas(k, o, 42, 148, 7, PLATA)
        else:
            k.caja((0, 95, 0), (48, 106, 120), "metal", PLATA)
        k.placa(o, 149.5, 153.5, "metal", GRAF, 0.8)
        if d < 2:
            k.placa(
                [(q[0] * 0.5, q[1] * 0.28) for q in rrect(-24, -60, 24, 60, 8, 2)],
                153.5,
                154,
                "metal",
                GRAF,
                0.2,
                deco={"Y": ("aspa_wayra", (0.0, 0.0, 1, 1))},
            )
        with k.en((38, 95, 0), rot("x", 0)):
            marco_vent(k, (0, 0, 0), 120, 25, (0.045, 0.047, 0.052), "x")
        r.rotor((0, 0, 0), 56, 21, 9, (0.62, 0.63, 0.64), "x", aro=True, tin_hub=GRAF)
        P = [((38.5, 95, 0), "x")]
    else:
        k.placa(circ(0, 0, 30, k.seg(36, 12)), 0, 6, "cobre", (1, 1, 1), 0.5)
        k.placa(circ(0, 0, 34, k.seg(40, 12)), 6, 44, "plastico", NEGRO, 1.5)
        anillo(k, 34.6, 30, 44, 50, "metal", GRAF, 40, 1.0)
        k.luz = 0.7
        k.cil((0, 44, 0), 30.4, 5, "plastico", NEGRO, 40, 0.6, "aspa_wayra", tin_tapa=(1, 1, 1))
        k.luz = 0
        [k.viga((0, 9, 0), (e * 44, 9, s * 30), 9, 3, "acero", ACERO, 0.4) for e in (-1, 1) for s in (-1, 1)]
        [k.cil((e * 42, 4, s * 28.5), 3.2, 12, "acero", ACERO, 10, 0.5) for e in (-1, 1) for s in (-1, 1)]
        [k.cil((31, 25, z), 7.6, 13, "plastico", NEGRO, 14, 0.8, None, "x") for z in (-10, 10)]
        # radiador aparte: centro en el origen, largo en x, ancho en y, aire en z
        q = Kit(d, 13)
        LR = 277
        q.caja(
            (0, 0, 0),
            (242, 104, 20),
            "aletas",
            (0.20, 0.205, 0.215),
            0,
            "zZ",
            {c: ("aletas", (0, 0, 1, 1)) for c in ""},
        )
        if d == 0:
            [q.caja((0, y, 0), (240, 1.6, 21), "metal", (0.05, 0.052, 0.056)) for y in np.linspace(-48, 48, 13)]
        for s in (-1, 1):
            q.caja((s * 130, 0, 0), (18, 120, 27), "pintura", GRAF, 2)
            q.caja((0, s * 57, 0), (LR - 30, 6, 27), "pintura", GRAF, 0.8)
        [q.cil((130, y, -13), 7.4, 12, "plastico", NEGRO, 14, 0.8, None, "-z") for y in (-28, 28)]
        for x in (-60, 60):
            marco_vent(q, (x, 0, 26.2), 120, 25, (0.045, 0.047, 0.052), "z")
        r.rotor((0, 0, 0), 56, 21, 9, (0.62, 0.63, 0.64), "z", aro=True, tin_hub=GRAF)
        return {"cuerpo": k, "radiador": q, "rotor": r, "giros": [((-60, 0, 26.6), "z"), ((60, 0, 26.6), "z")]}
    return {"cuerpo": k, "rotor": r, "giros": P}


# ───────── tarjetas gráficas: x = 0 en la placa metálica del fondo, y = 0 en los contactos, z hacia los ventiladores
GPU = {
    "inti-50": dict(L=170, H=112, T=38, F=[(92, 44)], n="50"),
    "inti-60": dict(L=245, H=118, T=40, F=[(66, 46), (178, 46)], n="60"),
    "inti-70": dict(L=305, H=128, T=50, F=[(54, 44), (152, 44), (250, 44)], n="70"),
    "inti-90": dict(L=340, H=140, T=64, F=[(60, 50), (170, 50), (280, 50)], n="90"),
}
# La placa metálica mide lo mismo en todas: su pestaña cae a la altura de las tapitas del gabinete, y las salidas de video se reparten desde ahí.
PESTANA = 114.4
SALIDAS = [PESTANA - 16 - i * 22 for i in range(4)]
_XY = np.array(
    [[1, 0, 0], [0, 0, -1], [0, 1, 0]], float
)  # plancha (x, z) -> cara vertical (x, -z), con el grosor hacia +z


def gpu(pid, d=0):
    g = GPU[pid]
    L, H, T, F, n = g["L"], g["H"], g["T"], g["F"], g["n"]
    k, r = Kit(d, 21), Kit(d, 22)
    gr = n in ("70", "90")
    y0, cy = 9, (H + 9) / 2
    base = (0.050, 0.052, 0.057)
    claro = {
        "50": (0.050, 0.052, 0.057),
        "60": (0.30, 0.31, 0.32),
        "70": (0.42, 0.43, 0.445),
        "90": (0.80, 0.52, 0.20),
    }[n]
    V = lambda P: [(x, -y) for x, y in P]
    Lp = L if n in ("50", "60") else L * 0.66
    with k.en((0, 0, 0), _XY):
        k.placa(
            V(
                [
                    (4, y0),
                    (57, y0),
                    (57, 0),
                    (67, 0),
                    (67, 8),
                    (69, 8),
                    (69, 0),
                    (146, 0),
                    (146, y0),
                    (Lp - 3, y0),
                    (Lp - 3, H - 5),
                    (4, H - 5),
                ]
            ),
            0,
            1.6,
            "pcb",
            (0.8, 0.8, 0.84),
            0,
        )  # circuito, con su peine de contactos
        if n != "50":  # placa trasera
            hu = (
                [
                    V(rrect(L * 0.72 + i * 9.5, 24, L * 0.72 + i * 9.5 + 5, H - 20, 2.4, 2))
                    for i in range(int(L * 0.22 / 9.5))
                ]
                if gr and d < 2
                else []
            )
            k.placa(
                V(
                    [
                        (3, y0 + 2),
                        (L - 12, y0 + 2),
                        (L - 12, y0 + 12),
                        (L, y0 + 12),
                        (L, H - 14),
                        (L - 10, H - 14),
                        (L - 10, H),
                        (3, H),
                    ]
                ),
                -3.6,
                -2.0,
                "metal",
                (0.075, 0.077, 0.083),
                0.5,
                hu,
                deco={"y": ("dorso", (0, 0, L / 340, 1))},
            )
    for s, z in ((1, 1.68), (-1, -0.08)):
        k.cuad(
            (58 if s > 0 else 146, 7.6, z),
            (88 * s, 0, 0),
            (0, -7.4, 0),
            None,
            (1, 1, 1),
            ("contactos", (0, 0, 1, 0.95)),
        )
    z0, z1 = 5, T - 12
    if d == 0:
        for x in np.arange(9, L - 6, 2.6):
            k.caja((x, cy + 1, (z0 + z1) / 2), (0.45, H - y0 - 10, z1 - z0), "metal", PLATA, 0, "xXyYzZ")
    else:
        k.caja(
            (L / 2, cy + 1, (z0 + z1) / 2), (L - 14, H - y0 - 10, z1 - z0), "metal", (0.35, 0.355, 0.36), 0, "xXyYzZ"
        )
    for i, x in enumerate(np.linspace(30, L - 30, 5 if gr else 3)):
        k.tubo(
            [(max(12, x - 34), H - 8 - (i % 2) * 9, z0 + 6), (min(L - 12, x + 34), H - 8 - (i % 2) * 9, z0 + 6)],
            3,
            "cobre",
            (1, 1, 1),
            8,
            True,
        )
    hs = [V(circ(x, cy, rr + 1.8, k.seg(44, 14))) for x, rr in F]
    with k.en((0, 0, 0), _XY):
        O = [
            (2, y0 + 10),
            (12, y0 + 10),
            (12, y0),
            (L - 16, y0),
            (L - 16, y0 + 9),
            (L - 7, y0 + 9),
            (L - 7, y0 + 18),
            (L, y0 + 18),
            (L, H - 16),
            (L - 8, H - 16),
            (L - 8, H - 7),
            (L - 17, H - 7),
            (L - 17, H + 1),
            (2, H + 1),
        ]
        k.placa(V(O), T - 12, T - 3, "plastico", base, 1.2, hs)  # carcasa
        cen = [(F[i][0] + F[i + 1][0]) / 2 for i in range(len(F) - 1)] or [L - 22]
        if n == "50":
            k.placa(
                V([(L - 26, y0 + 12), (L - 9, y0 + 12), (L - 9, H - 12), (L - 26, H - 12)]),
                T - 3,
                T - 1.4,
                "metal",
                GRAF,
                0.5,
            )
        for c in cen if n != "50" else []:  # escalera de metal entre los ventiladores
            for s in (1, -1):
                q = [
                    (-11, 0),
                    (11, 0),
                    (11, 8),
                    (17, 8),
                    (17, 16),
                    (23, 16),
                    (23, 25),
                    (-23, 25),
                    (-23, 16),
                    (-17, 16),
                    (-17, 8),
                    (-11, 8),
                ]
                w = [(c + a, cy + s * (H / 2 - 32 + b)) for a, b in q]
                k.placa(V(w), T - 3.2, T - 0.6, "metal", claro, 0.7)
    for x, rr in F:
        anillo_z(k, (x, cy, T - 3), rr + 4.8, rr + 1.8, 2.6, claro if n in ("70", "90") else base)
        [
            k.viga(
                (x + rr * 0.25 * np.cos(a), cy + rr * 0.25 * np.sin(a), z1 + 1),
                (x + (rr + 3) * np.cos(a + 0.3), cy + (rr + 3) * np.sin(a + 0.3), z1 + 1),
                4,
                2,
                "plastico",
                base,
                0,
                (0, 0, 1),
            )
            for a in (0.4, 2.5, 4.6)
        ]
    for s, y in ((1, H + 0.2), (-1, y0 + 0.6)):  # costados
        k.caja((L / 2 - 6, y - s * 1, T - 17), (L - 24, 2, 11), "plastico", base, 0.5)
    w = min(118, L * 0.48)
    k.caja((L * 0.5, H + 0.6, T - 20.5), (w + 6, 2.4, 18 if T > 45 else 14), "plastico", base, 0.6, "xXYzZ")
    h_ = 15 if T > 45 else 11
    k.cuad((L * 0.5 - w / 2, H + 1.9, T - 20.5 - h_ / 2), (w, 0, 0), (0, 0, h_), None, (1, 1, 1), (f"gpu_{n}",))
    if n in ("60", "70"):
        [
            k.caja((L * 0.84 - i * 22, H - 1, 8), (19, 9, 9.6), "plastico", NEGRO, 0.5, "xXyzZ")
            or k.cuad(
                (L * 0.84 - i * 22 - 9.5, H + 3.5, 3.2),
                (19, 0, 0),
                (0, 0, 9.6),
                None,
                NEGRO,
                ("conector", (0, 0, 1, 0.5)),
            )
            for i in range(1 if n == "60" else 2)
        ]
    if n == "90":
        k.caja((L * 0.80, H - 1, 9), (22, 9, 10), "plastico", NEGRO, 0.5, "xXyzZ")
        k.cuad((L * 0.80 - 11, H + 3.5, 4), (22, 0, 0), (0, 0, 10), None, NEGRO, ("conector", (0, 0, 1, 0.45)))
    # placa metálica del fondo, con salidas de video
    ran = 2 if T <= 42 else 3
    zb = -4
    an = ran * 20.32 - 2
    zc = zb + an / 2
    k.caja((-0.6, PESTANA / 2, zb + an / 2), (1.2, PESTANA, an), "acero", ACERO, 0.3)
    k.caja((-6, PESTANA, zb + an / 2), (11, 1.2, an), "acero", ACERO, 0.2)
    P = [(4, 0)] + [(5, 0)] * 3
    for y, (a, b) in zip(SALIDAS, P):
        k.caja((-1.6, y, 5.4), (1.4, 17, 7.4), "acero", (0.7, 0.7, 0.7), 0.2)
        k.cuad(
            (-2.45, y + 8, 8.4),
            (0, -16, 0),
            (0, 0, -6),
            None,
            (1, 1, 1),
            ("puertos", ((a * 8 + 0.3) / 64, (b * 8 + 1.6) / 32, (a * 8 + 7.7) / 64, (b * 8 + 5) / 32)),
            N=(-1, 0, 0),
        )
    if ran > 1:
        k.cuad(
            (-1.3, PESTANA - 9, zb + 22),
            (0, 0, an - 26),
            (0, -(PESTANA - 23), 0),
            "hex",
            ACERO,
            ("hex", (0, 0, min(1, (an - 26) / 84), 1)),
        )
    r.rotor((0, 0, 0), F[0][1], 13, 11 if F[0][1] < 50 else 9, (0.07, 0.072, 0.078), "z", "aspa_inti", gr, sentido=1)
    return {"cuerpo": k, "rotor": r, "giros": [((x, cy, T - 10), "z") for x, _ in F]}


def anillo_z(k, c, re, ri, alto, tin):
    with k.en(c, _XY):
        anillo(k, re, ri, 0, alto, "metal", tin, 44, 0.7)


# ───────── discos: x a lo largo, con el conector en x = 0
def disco(pid, d=0):
    k = Kit(d, 31)
    if pid == "yachay-sata":
        k.caja((50, 3.5, 0), (100, 7, 69.8), "metal", (0.080, 0.082, 0.088), 0.8, "xXyYzZ", {"Y": ("sata_et",)})
        k.caja((-0.2, 3.4, 8), (1, 4.6, 42), "plastico", NEGRO, 0.2)
        k.cuad(
            (-0.8, 5, -12), (0, 0, 42), (0, -2.4, 0), None, (1, 1, 1), ("contactos", (0, 0.1, 0.62, 0.9)), N=(-1, 0, 0)
        )
        [k.tornillo((x, 7, z), 1.8, alto=0.3) for x in (6, 94) for z in (-31, 31)]
    else:
        k.placa(
            [
                (0, -11),
                (0, 4.6),
                (4, 4.6),
                (4, 6.4),
                (0, 6.4),
                (0, 11),
                (78.2, 11),
                (78.2, 1.8),
                (80, 1.8),
                (80, -1.8),
                (78.2, -1.8),
                (78.2, -11),
            ],
            0,
            0.8,
            "pcb",
            (0.8, 0.8, 0.84),
            0,
        )
        k.cuad((0.2, 0.85, 10.6), (0, 0, -21), (3.6, 0, 0), None, (1, 1, 1), ("contactos", (0, 0.1, 0.33, 0.95)))
        k.cuad((0.2, -0.05, -10.4), (0, 0, 21), (3.6, 0, 0), None, (1, 1, 1), ("contactos", (0, 0.1, 0.33, 0.95)))
        for x, w in ((14, 12), (32, 16), (54, 18), (70, 12)):
            k.caja((x, 1.35, 0), (w, 1.2, 15), "plastico", (0.045, 0.046, 0.05), 0.1, "xXzZY")
        k.caja(
            (41, 2.1, 0),
            (74, 0.35, 21),
            "plastico",
            (0.05, 0.05, 0.055),
            0,
            "xXyYzZ",
            {"Y": ("m2_2" if pid.endswith("2") else "m2_1",)},
        )
    return {"cuerpo": k}


# ───────── fuentes: x = 0 en la cara trasera, y hacia arriba (ventilador), z el ancho
def fuente(pid, d=0):
    sfx = pid == "qori-600s"
    X, Y, Z, rf = (
        (100, 63.5, 125, 44) if sfx else ({"qori-450": 140, "qori-650": 140, "qori-850": 160}[pid], 86, 150, 62)
    )
    k, r = Kit(d, 41), Kit(d, 42)
    tin = (0.040, 0.041, 0.045) if pid != "qori-450" else (0.075, 0.077, 0.083)
    cx, cz = X * 0.52, Z / 2
    n = pid[5:]
    et = {"Z": (f"fuente_{n}", (0, 0, 1, 1))}
    bo = 0.9 if d < 2 else 0  # la tapa y la cara trasera van aparte: el bisel que las une sale de esta caja
    k.caja((X / 2, Y / 2, Z / 2), (X, Y, Z), "pintura", tin, bo, "XyzZ", et, cantos="xY")
    k.placa(rrect(bo, bo, X - bo, Z - bo), Y - 1.2, Y, "pintura", tin, 0.2, [circ(cx, cz, rf, k.seg(48, 14))])
    k.placa(
        circ(cx, cz, rf + 0.4, k.seg(40, 12)),
        Y - 24,
        Y - 23,
        "plastico",
        (0.012, 0.012, 0.013),
        0,
        caras="Y",
        lados=False,
    )
    t = np.linspace(0, T2, k.seg(40, 12) + 1)
    [
        k._mete(
            np.concatenate(
                [np.stack([cx + rf * np.cos(t), np.full(len(t), y), cz + rf * np.sin(t)], 1) for y in (Y - 1, Y - 24)]
            ),
            np.tile(k.uv("plastico", 1, 1, np.array([0.5, 0.5])), (2 * len(t), 1)),
            (0.02, 0.02, 0.022),
            np.concatenate(
                [
                    np.stack([j := np.arange(len(t) - 1), j + len(t), j + 1], 1),
                    np.stack([j + 1, j + len(t), j + len(t) + 1], 1),
                ]
            ),
            np.tile(np.stack([-np.cos(t), 0 * t, -np.sin(t)], 1), (2, 1)),
        )
        for _ in (0,)
    ]
    if d < 2:  # rejilla de alambre
        for q in np.linspace(0.26, 1.0, 7) if d == 0 else (0.45, 0.8):
            a = np.linspace(0, T2, k.seg(44, 14) + 1)
            k.tubo(
                np.stack([cx + rf * q * np.cos(a), np.full(len(a), Y + 0.6), cz + rf * q * np.sin(a)], 1),
                0.85,
                "niquel",
                (0.30, 0.30, 0.31),
                5,
            )
        [
            k.tubo(
                [
                    (cx + rf * 0.1 * np.cos(a), Y + 0.2, cz + rf * 0.1 * np.sin(a)),
                    (cx + (rf + 5) * np.cos(a), Y + 0.2, cz + (rf + 5) * np.sin(a)),
                ],
                1.0,
                "niquel",
                (0.30, 0.30, 0.31),
                5,
            )
            for a in np.arange(4) * T2 / 4 + 0.785
        ]
        [
            k.tornillo((cx + (rf + 4) * np.cos(a), Y, cz + (rf + 4) * np.sin(a)), 3)
            for a in np.arange(4) * T2 / 4 + 0.785
        ]
    # cara trasera: panal, toma de corriente e interruptor
    s = 1 if not sfx else 0.8
    hx = 46 * s
    k.caja((0.4, Y / 2, Z / 2), (0.8, Y - 2 * bo, Z - 2 * bo), "pintura", tin, 0, "x")
    a, b, zq = 6, Y - 6, Z - 6
    for u in np.arange(hx + 8, zq - 1, 84):
        w = min(84, zq - u)
        k.cuad((-0.05, b, u), (0, 0, w), (0, -(b - a), 0), "hex", tin, ("hex", (0, 0, w / 84, (b - a) / 84)))
    k.caja((-1, Y * 0.56, 7 + 15 * s), (3, 24 * s, 30 * s), "plastico", NEGRO, 0.6)
    k.cuad(
        (-2.6, Y * 0.56 + 11 * s, 7 + 1.5 * s),
        (0, 0, 27 * s),
        (0, -22 * s, 0),
        None,
        (1, 1, 1),
        ("puertos", (6 * 8 / 64 + 0.003, 8 / 32 + 0.01, 7 * 8 / 64 - 0.003, 16 / 32 - 0.03)),
    )
    k.caja(
        (-1, Y * 0.16, 7 + 15 * s),
        (2.4, 11 * s, 20 * s),
        "plastico",
        NEGRO,
        0.5,
        "xyYzZ",
        {"x": ("puertos", (7 * 8 / 64 + 0.008, 8 / 32 + 0.05, 1 - 0.008, 14 / 32 - 0.01))},
    )
    if pid == "qori-450":  # mazo de cables fijo
        k.cil((X, Y * 0.5, Z * 0.30), 13, 5, "goma", NEGRO, 18, 1, None, "x")
        rr = azar(4)
        for i in range(9 if d == 0 else 4):
            u = rr.normal(0, 4.5, 2)
            k.tubo(
                [
                    (X + 2, Y * 0.5 + u[0], Z * 0.30 + u[1]),
                    (X + 26, Y * 0.42 + u[0], Z * 0.32 + u[1]),
                    (X + 44, 16 + u[0], Z * 0.5 + u[1] * 2),
                    (X + 30, 9 + abs(u[0]), Z * 0.78 + u[1] * 2),
                    (X + 12, 8 + abs(u[0]), Z * 0.98 + i * 3),
                ],
                2.6,
                "cable",
                (0.05, 0.05, 0.055),
                7,
                True,
                5,
            )
    else:  # tomas para los cables que se quitan
        F = [((0, 2), 19), ((0, 2), 19), ((2, 2), 26), ((1, 2), 15), ((1, 2), 15), ((3, 2), 21), ((3, 2), 21)]
        F = F if not sfx else F[:5]
        z = 10 if not sfx else 8
        fila = 0
        for (i, j), w in F:
            if z + w > Z - 6:
                z = 10
                fila += 1
            y = Y * (0.70 if fila == 0 else 0.32)
            k.caja((X + 1, y, z + w / 2), (2.6, 12, w), "plastico", NEGRO, 0.5)
            k.cuad(
                (X + 2.4, y + 5.4, z + w - 0.8),
                (0, 0, -(w - 1.6)),
                (0, -10.8, 0),
                None,
                (1, 1, 1),
                ("puertos", ((i * 8 + 0.4) / 64, (j * 8 + 0.4) / 32, (i * 8 + 7.6) / 64, (j * 8 + 7.6) / 32)),
            )
            z += w + 3
    r.rotor((0, 0, 0), rf - 3, 18, 7, (0.05, 0.052, 0.056))
    return {"cuerpo": k, "rotor": r, "giros": [((cx, Y - 12, cz), "y")]}


# ───────── gabinetes acostados: x de atrás hacia el frente, z de arriba hacia abajo, y hacia el vidrio. De pie: girar 90 grados sobre x
# W ancho, H alto, D fondo (con patas); zp y yp: dónde queda el borde superior de la placa y su cara; piso: alto útil sin patas; sep: tabique de la fuente
GAB = {
    "rumi-m": dict(
        W=210,
        H=410,
        D=400,
        zp=30,
        yp=25,
        xp=8,
        sep=300,
        ran=4,
        vf=[95, 219],
        fuera=(0.052, 0.054, 0.060),
        dentro=(0.105, 0.108, 0.116),
        mat="pintura",
        patas=12,
        bah=[(270, 78), (270, 156)],
        yv=112,
    ),
    "rumi-xl": dict(
        W=230,
        H=500,
        D=480,
        zp=38,
        yp=26,
        xp=8,
        sep=388,
        ran=7,
        vf=[84, 208, 332],
        fuera=(0.60, 0.59, 0.56),
        dentro=(0.40, 0.395, 0.38),
        mat="pintura",
        patas=14,
        bah=[(272, 82), (272, 158), (272, 234), (272, 310)],
        yv=120,
    ),
    "rumi-mini": dict(
        W=170,
        H=230,
        D=335,
        zp=9,
        yp=22,
        xp=8,
        sep=0,
        ran=2,
        vf=[],
        fuera=(0.80, 0.79, 0.755),
        dentro=(0.62, 0.61, 0.585),
        mat="pintura",
        patas=10,
        bah=[(318, 176)],
        yv=0,
    ),
}
# marcos para dibujar chapas de pie: el contorno se da en (y, z), (y, -z), (x, y) o (x, -y) y el grosor crece hacia afuera
ATRAS, FRENTE = np.array([[0, -1, 0], [1, 0, 0], [0, 0, 1]], float), np.array([[0, 1, 0], [1, 0, 0], [0, 0, -1]], float)
TECHO, SUELO = np.array([[1, 0, 0], [0, 0, 1], [0, -1, 0]], float), np.array([[1, 0, 0], [0, 0, -1], [0, 1, 0]], float)


def _silleria(ancho, alto, n, sem, junta=2.6):
    """Bloques poligonales que encajan sin repetirse, como un muro inca: Voronoi relajado, con las filas un poco más grandes abajo."""
    from scipy.spatial import Voronoi

    r = azar(sem)
    P = r.uniform([0, 0], [ancho, alto], (n, 2))
    for _ in range(14):
        E = np.concatenate([P, P * [-1, 1], P * [1, -1], [2 * ancho, 0] + P * [-1, 1], [0, 2 * alto] + P * [1, -1]])
        V = Voronoi(E)
        Q = []
        for i in range(n):
            c = V.vertices[V.regions[V.point_region[i]]]
            Q.append(c)
        C = np.array([q.mean(0) for q in Q])
        P = P + (C - P) * 0.7
    S = []
    for c in Q:
        c = c[np.argsort(np.arctan2(*(c - c.mean(0)).T[::-1]))]
        c = np.clip(c, [0, 0], [ancho, alto])
        d = np.linalg.norm(np.roll(c, -1, 0) - c, axis=1)
        c = c[d > 5]
        e = unit(np.roll(c, -1, 0) - c)
        no = np.stack([e[:, 1], -e[:, 0]], 1)
        na = np.roll(no, 1, 0)
        c = c - (no + na) / np.maximum(1 + (no * na).sum(1, keepdims=True), 0.5) * junta / 2  # deja la junta
        q = []
        for i in range(len(c)):
            a, b, f = c[i - 1], c[i], c[(i + 1) % len(c)]
            u, v = min(7, np.linalg.norm(a - b) * 0.3), min(7, np.linalg.norm(f - b) * 0.3)
            p0, p1 = b + unit(a - b) * u, b + unit(f - b) * v
            q += [p0 * (1 - t) ** 2 + b * 2 * t * (1 - t) + p1 * t * t for t in (0, 0.5, 1)]
        S.append(np.array(q))
    return S


def _bloque(k, P, h0, alto, mat, tin):
    """Piedra almohadillada: el canto se redondea en tres pasos y la cara queda apenas abombada."""
    c = P.mean(0)
    pasos = (
        [(0, 0), (0.0, 0.45), (0.045, 0.78), (0.12, 0.95), (0.26, 1.0)]
        if k.d == 0
        else [(0, 0), (0, 0.6), (0.12, 1.0)]
        if k.d == 1
        else [(0, 0), (0.06, 1)]
    )
    n = len(P)
    A = [
        np.stack([(c + (P - c) * (1 - m))[:, 0], np.full(n, h0 + alto * y), (c + (P - c) * (1 - m))[:, 1]], 1)
        for m, y in pasos
    ] + [np.array([[c[0], h0 + alto * 1.02, c[1]]])]
    V = np.concatenate(A)
    I = []
    m = len(pasos)
    j = np.arange(n)
    s = (j + 1) % n
    for q in range(m - 1):
        I += [
            np.stack([j + q * n, j + (q + 1) * n, s + (q + 1) * n], 1),
            np.stack([j + q * n, s + (q + 1) * n, s + q * n], 1),
        ]
    I.append(np.stack([j + (m - 1) * n, np.full(n, m * n), s + (m - 1) * n], 1))
    I = np.concatenate(I)
    f = np.cross(V[I[:, 1]] - V[I[:, 0]], V[I[:, 2]] - V[I[:, 0]])
    if f[-1, 1] < 0:
        I = I[:, ::-1]
    N = np.zeros_like(V)
    f = np.cross(V[I[:, 1]] - V[I[:, 0]], V[I[:, 2]] - V[I[:, 0]])
    [np.add.at(N, I[:, q], f) for q in range(3)]
    w = np.ptp(P, axis=0)
    o = P.min(0)
    S = np.clip((V[:, [0, 2]] - o) / w.max(), 0, 1)
    k._mete(V, k.uv(mat, w.max(), w.max(), S), tin, I, unit(N))


def gabinete(pid, d=0):
    g = GAB[pid]
    W, H, D, zp, yp, xp = (g[c] for c in ("W", "H", "D", "zp", "yp", "xp"))
    Hb = H - g["patas"]
    m, fu, de = g["mat"], g["fuera"], g["dentro"]
    xl, mini = pid == "rumi-xl", pid == "rumi-mini"
    yb = yp - 5.8
    Df = D - 14
    k, v, c, ve, r, pc = (Kit(d, 51 + i) for i in range(6))
    itx = mini
    # ── costado de atrás y bandeja de la placa
    k.placa(rrect(1.5, 1.5, D - 1.5, Hb - 1.5, 4, 2), 0, 1.4, m, fu, 0.4, paso=80, veta="u")
    hu = (
        [rrect(xp + 62, zp + 34, xp + 158, zp + 128, 6, 3)]
        if not itx
        else [rrect(xp + 38, zp + 26, xp + 122, zp + 112, 6, 3)]
    )
    gom = (
        []
        if mini
        else [
            (xp + 247, zp + 24 + i * 78, xp + 260, zp + 82 + i * 78)
            for i in range(3 if not xl else 4)
            if zp + 82 + i * 78 < g["sep"] - 6
        ]
    )
    hu += [rrect(*q, 6, 3) for q in gom]
    zb = (g["sep"] or Hb) - 1.5
    xb = Df - 14 if not mini else 214
    k.placa(rrect(3.4, 1.5, xb, zb, 0), yb - 1.2, yb, m, de, 0, hu, paso=34)
    for a, b, a1, b1 in gom:
        k.placa(
            rrect(a - 2, b - 2, a1 + 2, b1 + 2, 7, 3),
            yb,
            yb + 1.6,
            "goma",
            (0.045, 0.046, 0.05),
            0.5,
            [rrect(a + 2, b + 2, a1 - 2, b1 - 2, 4, 3)],
            caras="Y",
        )
        k.cuad((a, yb - 0.4, b), (a1 - a, 0, 0), (0, 0, b1 - b), "goma", (0.02, 0.02, 0.022))
    if d == 0:  # postes donde se atornilla la placa
        from placas import AGUJEROS

        dz = 0
        F = AGUJEROS["ATX" if xl else "Micro-ATX" if not mini else "Mini-ITX"]
        [k.cil((xp + x, yb, zp + z + dz), 3, yp - 1.6 - yb, "niquel", LATON, 6) for x, z in F]
    if not mini:
        k.caja((xb, yb / 2 + 0.7, (1.5 + zb) / 2), (1.2, yb - 1.4, zb - 1.5), m, de, 0, "xX")
    # ── techo y suelo
    T0, T1 = (3, W - 5)
    with k.en((0, 1.6, 0), TECHO):
        vt = rrect(D * 0.16, 32, D * 0.80, W - 34, 6, 3)
        k.placa(rrect(0, 0, D, W - 4.5, 3, 2), 0, 1.6, m, fu, 0.5, [vt] if not mini else [], paso=90)
        if not mini:
            k.panel(D * 0.16 - 1, 31, D * 0.80 + 1, W - 33, 0.5, "malla", tuple(np.array(fu) * 0.9))
            k.panel(D * 0.16 - 1, 31, D * 0.80 + 1, W - 33, 0.2, "malla", de, True)
    with k.en((0, 0, Hb - 1.6), SUELO):
        rj = (24, -(W - 58), 150, -46)
        k.placa(rrect(0, -(W - 4.5), D, 0, 3, 2), 0, 1.6, m, fu, 0.5, [] if mini else [rrect(*rj, 6, 3)], paso=90)
        if not mini:  # por aquí respira la fuente: rejilla con su filtro, que se saca tirando de la lengüeta
            a, b, a1, b1 = rj
            k.panel(a - 1, b - 1, a1 + 1, b1 + 1, 0.5, "malla", (0.10, 0.10, 0.11))
            k.panel(a - 1, b - 1, a1 + 1, b1 + 1, 0.2, "malla", de, True)
            k.placa(
                rrect(a - 7, b - 7, a1 + 7, b1 + 7, 9, 3),
                1.6,
                3.4,
                "plastico",
                (0.10, 0.102, 0.108),
                0.5,
                [rrect(a + 1, b + 1, a1 - 1, b1 - 1, 6, 3)],
            )
            k.placa(
                rrect(a - 16, (b + b1) / 2 - 13, a - 6, (b + b1) / 2 + 13, 4, 3),
                1.6,
                4.4,
                "plastico",
                (0.10, 0.102, 0.108),
                0.7,
            )
    for x in (34, D - 34):
        for y in (26, W - 30):
            k.cil(
                (x, y, Hb),
                13,
                g["patas"] - 2,
                "acero" if xl else "plastico",
                (0.8, 0.8, 0.8) if xl else NEGRO,
                20,
                1.0,
                None,
                "z",
                11,
            )
            k.cil((x, y, H - 2), 10, 2, "goma", (0.03, 0.03, 0.032), 18, 0.4, None, "z")
    # ── chapa trasera: ventana de puertos, ranuras, ventilador y fuente
    zr = zp + (161 if mini else SLOT1)
    ab = [rrect(yp - 2, zp + 3, yp + 43, zp + (161.5 if not mini else 157.6), 2, 2)]
    ab += [rrect(yp + 3, zr - 2.4 + i * 20.32, yp + 118.4, zr + 10.6 + i * 20.32, 1, 1) for i in range(g["ran"])]
    zc = zp + 76
    vr = not mini
    if vr:
        yf = min(yp + 46 + 61, W - 8 - 61)
        ab.append(circ(yf, zc, 56, k.seg(40, 12)))
    zf0 = Hb - 6 - 86
    if not mini:
        ab.append(rrect(26, zf0 + 4, 168, zf0 + 82, 3, 2))
    else:
        ab.append(rrect(yp + 56, zp + 6, W - 18, zp + 140, 4, 2))
    with k.en((3.4, 0, 0), ATRAS):
        k.placa(rrect(1.4, 1.6, W - 4.6, Hb - 1.6), 0, 1.2, m, de if xl else fu, 0.1, ab, paso=70)
    if vr:  # rejilla del ventilador trasero
        with k.en((2.9, 0, 0), ATRAS):
            k.panel(yf - 57, zc - 57, yf + 57, zc + 57, 0, "hex", de if xl else fu)
            k.panel(yf - 57, zc - 57, yf + 57, zc + 57, -0.3, "hex", de, True)
    if mini:
        with k.en((2.9, 0, 0), ATRAS):
            k.panel(yp + 55, zp + 5, W - 17, zp + 141, 0, "hex", fu)
            k.panel(yp + 55, zp + 5, W - 17, zp + 141, -0.3, "hex", de, True)
    pc.caja((1.7, yp + 58, zr + 5.2), (1.1, 118, 18.4), "acero", ACERO, 0.3)
    pc.caja((-3.4, yp + 117.4, zr + 5.2), (11, 1.1, 18.4), "acero", ACERO, 0.2)
    if d == 0:
        [
            pc.cuad((1.1, yp + 100, zr - 1 + i * 4.6), (0, 0, 2.6), (0, -84, 0), "goma", (0.02, 0.02, 0.022))
            for i in range(3)
        ]
    pcis = [(0, 0, i * 20.32) for i in range(g["ran"])]
    # ── frente
    P = []
    if not mini:
        with k.en((Df, 0, 0), FRENTE):
            k.placa(
                rrect(2, -(Hb - 2), W - 5, -2),
                -1.2,
                0,
                m,
                de,
                0,
                [circ(g["yv"] - 6, -z, 57, k.seg(40, 12)) for z in g["vf"]]
                + ([rrect(24, -(g["sep"] + 78), W - 34, -(g["sep"] + 14), 4, 2)]),
                paso=70,
            )
            k.panel(20, -(Hb - 16), W - 22, -14, 3.0, "malla", (0.05, 0.05, 0.054))
            k.panel(20, -(Hb - 16), W - 22, -14, 2.7, "malla", (0.05, 0.05, 0.054), True)
        if xl:  # muro de piedra labrada: el aire entra por las juntas
            with k.en((Df, 0, 0), FRENTE):
                k.placa(
                    rrect(0.5, -(Hb - 0.5), W - 4.5, -0.5, 3, 2),
                    0,
                    3,
                    m,
                    fu,
                    0.5,
                    [rrect(8, -(Hb - 8), W - 12, -8, 3, 2)],
                )
                r0 = azar(5)
                for B in _silleria(W - 6, Hb - 2, 24, 27, 3.0):
                    _bloque(
                        k,
                        B + [1, -(Hb - 1)],
                        3.0,
                        11 + r0.uniform(-0.8, 0.8),
                        "piedra",
                        tuple(np.array([0.93, 0.915, 0.88]) * r0.uniform(0.86, 1.06)),
                    )
        else:
            with k.en((Df, 0, 0), FRENTE):
                k.placa(
                    rrect(0.5, -(Hb - 0.5), W - 4.5, -0.5, 5, 3),
                    0,
                    12.5,
                    m,
                    fu,
                    1.2,
                    [rrect(13, -(Hb - 46), W - 17, -13, 5, 3)],
                )
                k.panel(12, -(Hb - 45), W - 16, -12, 9.5, "malla", tuple(np.array(fu) * 1.1))
            k.cuad((Df + 12.65, W / 2 + 29, Hb - 32), (0, -62, 0), (0, 0, 18), None, (1, 1, 1), ("rumi",), N=(1, 0, 0))
    else:  # listones de madera y asa tejida
        with k.en((Df, 0, 0), FRENTE):
            k.placa(rrect(1, -(Hb - 1), W - 5, -1, 3, 2), 0, 3, m, fu, 0.4, paso=60)
        n = 9
        w = (W - 6) / n
        [
            k.caja((Df + 8.4, 1 + (i + 0.5) * w, Hb / 2), (11, w - 5.2, Hb - 3), "madera", (0.74, 0.52, 0.34), 1.6)
            for i in range(n)
        ]
        L = D * 0.60
        A = [
            (D * 0.5 - L / 2, -2.9),
            (D * 0.5 - L / 2 + 14, -4.5),
            (D * 0.5 - L * 0.30, -15),
            (D * 0.5, -19),
            (D * 0.5 + L * 0.30, -15),
            (D * 0.5 + L / 2 - 14, -4.5),
            (D * 0.5 + L / 2, -2.9),
        ]
        an = 30
        yo = W / 2 - 2
        Q = np.array(A, float)
        t = np.linspace(0, len(Q) - 1, k.seg(28, 6))
        C = np.stack([np.interp(t, range(len(Q)), Q[:, 0]), np.interp(t, range(len(Q)), Q[:, 1])], 1)
        ker = np.array([1, 2, 3, 2, 1]) / 9
        C[2:-2] = np.stack([np.convolve(C[:, j], ker, "valid") for j in (0, 1)], 1)
        lar = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(C, axis=0), axis=1))])
        T = lar / lar[-1]
        for s, o in ((1, -1.1), (-1, 1.1)):
            G = np.stack([np.stack([C[:, 0], np.full(len(C), yo + e * an / 2), C[:, 1] + o], 1) for e in (-1, 1)], 1)
            tg = unit(np.gradient(np.stack([C[:, 0], 0 * T, C[:, 1]], 1), axis=0))
            no = np.cross(tg, [0, 1, 0]) * (1 if s > 0 else -1)
            no = np.where((no[:, 2:3] * -s) < 0, -no, no)
            S = np.stack([np.repeat(T, 2), np.tile([0.0, 1], len(T))], 1)
            j = np.arange(len(C) - 1) * 2
            I = np.concatenate([np.stack([j, j + 1, j + 2], 1), np.stack([j + 1, j + 3, j + 2], 1)])
            V = G.reshape(-1, 3)
            f = np.cross(V[I[0, 1]] - V[I[0, 0]], V[I[0, 2]] - V[I[0, 0]])
            I = I if f @ no[0] > 0 else I[:, ::-1]
            k._mete(V, k.deco("faja", S), (1, 1, 1), I, np.repeat(no, 2, 0))
        for e in (-1, 1):  # cantos de la faja
            V = np.stack(
                [np.stack([C[:, 0], np.full(len(C), yo + e * an / 2), C[:, 1] + o], 1) for o in (-1.1, 1.1)], 1
            )
            S = np.stack([np.repeat(T, 2), np.tile([0.49 + e * 0.49, 0.50 + e * 0.49], len(T))], 1)
            j = np.arange(len(C) - 1) * 2
            I = np.concatenate([np.stack([j, j + 1, j + 2], 1), np.stack([j + 1, j + 3, j + 2], 1)])
            k._mete(
                V.reshape(-1, 3),
                k.deco("faja", S),
                (1, 1, 1),
                I if e > 0 else I[:, ::-1],
                np.tile([0, e, 0], (2 * len(C), 1)),
            )
        for x in (D * 0.5 - L / 2, D * 0.5 + L / 2):
            k.caja((x, yo, -3.1), (13, an + 6, 3.0), "acero", ACERO, 0.8)
            [k.cil((x, yo + e * 11, -4.6), 2.8, 1.2, "niquel", ACERO, 12, 0.4, "tornillo", "-z") for e in (-1, 1)]
    # botón, luz y puertos del canto superior
    xb_ = D - 34
    k.cil(
        (xb_, W - 34, -1.5),
        8.5,
        2.0,
        "metal",
        (0.75, 0.76, 0.78) if xl or mini else (0.30, 0.31, 0.33),
        24,
        0.7,
        None,
        "-z",
    )
    k.cil((xb_, W - 34, -3.4), 3.2, 0.5, "luz", (1, 1, 1), 14, 0.2, "luz", "-z", tin_tapa=(1, 1, 1))
    for i, (a, b, w_, h_) in enumerate(((2, 0, 13, 6), (2, 0, 13, 6), (3, 0, 9, 4), (3, 1, 7, 7))):
        y = W - 60 - i * 22
        k.cuad(
            (xb_ - h_ / 2, y + w_ / 2, -1.68),
            (0, -w_, 0),
            (h_, 0, 0),
            None,
            (1, 1, 1),
            (
                "puertos",
                (
                    (a * 8 + 0.3) / 64,
                    (b * 8 + (1.6 if h_ < 7 else 0.3)) / 32,
                    (a * 8 + 7.7) / 64,
                    (b * 8 + (5.2 if h_ < 7 else 7.7)) / 32,
                ),
            ),
            N=(0, 0, -1),
        )
    # ── tabique de la fuente
    if not mini:
        s = g["sep"]
        with k.en((0, 0, s + 1.2), TECHO):
            k.placa(
                rrect(3.4, 1.4, Df - 1.2, W - 8),
                0,
                1.2,
                m,
                de,
                0,
                [rrect(xp + 250, yb + 8, xp + 292, yb + 34, 4, 3), rrect(60, 70, 190, 160, 5, 3)],
                paso=44,
            )
            k.panel(59, 69, 191, 161, 0.6, "malla", de)
            k.panel(59, 69, 191, 161, 0.3, "malla", de, True)
        c.placa(rrect(3.6, s + 0.2, Df - 1.4, Hb - 1.8, 0), W - 9.2, W - 8, m, de, 0.2, paso=60)
        x0 = Df - 150
        z0 = (s + Hb) / 2 - 16
        c.placa(rrect(x0, z0, x0 + 110, z0 + 32, 2, 2), W - 8, W - 6.8, "pintura", de, 0.3, deco={"Y": ("rumi",)})
    # ── ventiladores que trae
    if vr:
        P.append(((3.4 + 13, yf, zc), "x", "atras"))
    for z in g["vf"]:
        P.append(((Df - 14.4, g["yv"] - 6, z), "x", "frente"))
    if P:
        marco_vent(ve, (0, 0, 0), 120, 25, (0.040, 0.042, 0.046), "x")
        r.rotor((0, 0, 0), 56, 21, 9, (0.50, 0.51, 0.52) if not xl else (0.80, 0.80, 0.78), "x", aro=True, tin_hub=GRAF)
    # ── soportes de los discos de 2,5 pulgadas
    dis = []
    for a, b in g["bah"]:
        if mini:
            dis.append(((a, yp + 104, b), "canto"))
            [k.caja((a + 4.4, yp + 53, b + e * 37.5), (12, 104, 3), "plastico", NEGRO, 0.5) for e in (-1, 1)]
        else:
            dis.append(((a, yb + 1.6, b), "plano"))
            [
                k.caja((a + x, yb + 0.8, b + e * 34), (10, 1.6, 6), "goma", (0.045, 0.046, 0.05), 0.3)
                for x in (12, 88)
                for e in (-1, 1)
            ]
    # ── costado de vidrio con sus tornillos
    v.caja((D / 2 - 3, W - 2, Hb / 2), (D - 10, 4, Hb - 4), "plastico", (0.10, 0.11, 0.12), 0.6)
    [
        c.cil(
            (x, W, z),
            6.5,
            4,
            "acero",
            ACERO if xl else (0.35, 0.35, 0.36),
            18,
            0.7,
            "tornillo",
            tin_tapa=(1, 1, 1) if xl else (0.4, 0.4, 0.41),
            abajo=True,
        )
        for x in (17, D - 24)
        for z in (18, Hb - 18)
    ]
    fte = dict(pos=[3.4, 172, Hb - 6], modo="abajo") if not mini else dict(pos=[322, yp, zp + 129], modo="delante")
    sal = {
        "cuerpo": k,
        "vidrio": v,
        "cubierta": c,
        "pci": pc,
        "pcis": pcis,
        "giros": P,
        "discos": dis,
        "placa": [xp, yp, zp],
        "fuente": fte,
        "radiador": None if mini else [Df - 38.9, g["yv"] - 6, (g["sep"] + 20) / 2 if not xl else 168],
        "led": [xb_, W - 34, -4.2],
    }
    if P:
        sal["vent"] = ve
        sal["rotor"] = r
    return sal
