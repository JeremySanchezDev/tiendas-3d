"""Carrito de taller: dos bandejas y cuatro ruedas locas. Origen: centro del visitante en el suelo; avanza hacia -z. Todo cabe en un círculo de 0,72 m.
python carrito.py salida.glb carpeta_texturas [foto.png]"""

import sys, os

AQ = os.path.dirname(os.path.abspath(__file__))
sys.path[:0] = [AQ, os.path.join(AQ, "..", "comun")]
import numpy as np
from malla import *

AMARILLO = (0.88, 0.47, 0.022)
GRAFITO = (0.050, 0.055, 0.062)
GOMA = (0.030, 0.031, 0.033)
ZINC = (0.52, 0.54, 0.56)
GRIS = (0.17, 0.175, 0.18)
CZ, AX, BZ = -0.285, 0.262, 0.345  # centro y medias medidas por fuera de las bandejas
ARRIBA, ABAJO, ALA, CANTO = 0.632, 0.176, 0.080, 0.040
GIRO = [vec(s * 0.205, 0.150, CZ + t * 0.270) for t in (-1, 1) for s in (-1, 1)]  # eje vertical de cada rueda
RADIO, COLA = 0.050, 0.030  # radio de la rueda y cuánto queda detrás de su eje


def rrect(a, b, r, n=7):
    """Perímetro (x, z) de un rectángulo de esquinas redondas, cerrado; el mismo número de puntos para cualquier medida."""
    P = []
    for sx, sz, t0 in ((1, 1, 0), (-1, 1, 0.5), (-1, -1, 1), (1, -1, 1.5)):
        t = (t0 + np.linspace(0, 0.5, n)) * np.pi
        P.append(np.stack([sx * (a - r) + r * np.cos(t), sz * (b - r) + r * np.sin(t)], 1))
    sal = []
    for i, c in enumerate(P):
        q = P[(i + 1) % 4][0]
        sal += [*c, *(c[-1] + (q - c[-1]) * k / 6 for k in range(1, 6))]
    return np.array(sal + [sal[0]])


def loft(m, S, tinte, invertir=False):
    """Une secciones (y, a, b, r)."""
    F = np.array([np.insert(rrect(a, b, r) + [0, CZ], 1, y, 1) for y, a, b, r in S])
    u = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(rrect(0.26, 0.34, 0.04), axis=0), axis=1))])
    v = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(F, axis=0), axis=2).mean(1))])
    U, Vv = np.meshgrid(u, v)
    m.rejilla(F, np.stack([U, Vv], -1), tinte, True, invertir)


def fondo(m, y, a, b, r, tinte, arriba):
    """Tapa plana por anillos, para que la sombra ambiental tenga dónde apoyarse."""
    e = np.array([0, 0.3, 0.55, 0.75, 0.9, 1])
    F = np.array([np.insert(rrect(a, b, r) * k + [0, CZ], 1, y, 1) for k in e])
    m.rejilla(F, F[..., [0, 2]] + 0.5, tinte, True, not arriba)


def bandeja(m, y, alto, goma):
    """Chapa plegada con el borde enrollado y una alfombra de goma que agarra las cajas."""
    a, b, r, g = AX, BZ, 0.034, 0.0035
    fondo(m, y - g, a - 0.010, b - 0.010, r - 0.008, GRAFITO, False)
    loft(
        m,
        [
            (y - g, a - 0.010, b - 0.010, r - 0.008),
            (y - g + 0.003, a - 0.003, b - 0.003, r - 0.003),
            (y + 0.008, a, b, r),
            (y + alto * 0.6, a, b, r),
            (y + alto - 0.006, a, b, r),
        ],
        GRAFITO,
        True,
    )
    t = np.linspace(0, 1.0, 7) * np.pi
    loft(
        m,
        [
            (y + alto - 0.006 + 0.0055 * np.sin(q), a - 0.0055 + 0.0055 * np.cos(q), b - 0.0055 + 0.0055 * np.cos(q), r)
            for q in t
        ],
        GRAFITO,
        True,
    )
    loft(
        m,
        [
            (y + alto - 0.006, a - 0.011, b - 0.011, r - 0.008),
            (y + alto * 0.6, a - 0.0085, b - 0.0085, r - 0.007),
            (y + 0.010, a - 0.0085, b - 0.0085, r - 0.007),
            (y + 0.004, a - 0.012, b - 0.012, r - 0.009),
            (y + 0.002, a - 0.018, b - 0.018, r - 0.012),
        ],
        GRAFITO,
        True,
    )
    fondo(m, y + 0.002, a - 0.018, b - 0.018, r - 0.012, GRAFITO, True)
    if goma:
        loft(
            m,
            [
                (y + 0.002, a - 0.020, b - 0.020, 0.020),
                (y + 0.0045, a - 0.0205, b - 0.0205, 0.020),
                (y + 0.0055, a - 0.022, b - 0.022, 0.020),
            ],
            GOMA,
            True,
        )
        fondo(m, y + 0.0055, a - 0.022, b - 0.022, 0.020, GOMA, True)


def codo(P, r, n=7):
    """Polilínea con las esquinas redondeadas."""
    P = [vec(*p) for p in P]
    sal = [P[0]]
    for a, b, c in zip(P, P[1:], P[2:]):
        u, v = unit(a - b), unit(c - b)
        d = min(r, 0.48 * np.linalg.norm(a - b), 0.48 * np.linalg.norm(c - b))
        A, C = b + u * d, b + v * d
        sal += [(1 - t) ** 2 * A + 2 * t * (1 - t) * b + t * t * C for t in np.linspace(0, 1, n)]
    return sal + [P[-1]]


def modelo():
    c, h, ru = Malla(), Malla(), Malla()
    R = (0, 0, 0.5, 0.08)
    x, d = 0.236, CZ - BZ - 0.0135
    t = CZ + BZ + 0.0135
    bandeja(c, ARRIBA, ALA, True)
    bandeja(c, ABAJO, CANTO, True)
    tubo(
        c, codo([(-x, 0.118, d), (-x, 0.800, d), (x, 0.800, d), (x, 0.118, d)], 0.075), 0.0125, 14, R, AMARILLO, True
    )  # arco de delante
    tubo(
        c,
        codo(
            [
                (-x, 0.118, t),
                (-x, 0.800, t),
                (-x, 0.968, t + 0.118),
                (x, 0.968, t + 0.118),
                (x, 0.800, t),
                (x, 0.118, t),
            ],
            0.070,
        ),
        0.0125,
        14,
        R,
        AMARILLO,
        True,
    )  # el de atrás sube hasta el manillar
    q = np.array([-0.172, -0.170, -0.164, -0.158, 0.158, 0.164, 0.170, 0.172])
    tubo(
        c,
        [vec(k, 0.968, t + 0.118) for k in q],
        [0.0128, 0.0168, 0.0185, 0.0182, 0.0182, 0.0185, 0.0168, 0.0128],
        18,
        R,
        GOMA,
        True,
    )
    for z in (d, t):
        for s in (-1, 1):
            tubo(
                c, [vec(s * x, 0.118, z), vec(s * x, 0.108, z)], [0.0142, 0.0132], 14, R, GOMA, True
            )  # tapones de goma
            for y in (ARRIBA + 0.030, ABAJO + 0.020):
                k = 1 if z == t else -1
                tubo(
                    c,
                    [vec(s * x, y, z + k * 0.0115), vec(s * x, y, z + k * 0.0165), vec(s * x, y, z + k * 0.0185)],
                    [0.0085, 0.0085, 0.0060],
                    6,
                    R,
                    ZINC,
                    True,
                )
                tubo(c, [vec(s * x, y, z - k * 0.004), vec(s * x, y, z - k * 0.0145)], 0.0105, 12, R, ZINC, True)
    # horquilla: origen en su eje vertical, a la altura del plato
    tubo(h, [vec(0, 0.0195, 0), vec(0, 0.0160, 0)], 0.036, 24, R, ZINC, True)
    q = np.linspace(0, 2 * np.pi, 25)
    P = np.array([[(k * np.cos(o), 0.0195, k * np.sin(o)) for o in q] for k in (0, 0.036)])
    h.rejilla(P, P[..., [0, 2]] + 0.3, ZINC, True)
    tubo(h, [vec(0, 0.016, 0), vec(0, 0.002, 0), vec(0, -0.001, 0)], [0.021, 0.025, 0.022], 20, R, ZINC, True)
    for s in (-1, 1):
        L = [
            (-0.018, 0.004),
            (-0.016, -0.030),
            (0.006, -0.080),
            (0.018, -0.108),
            (0.036, -0.112),
            (0.046, -0.100),
            (0.042, -0.070),
            (0.026, -0.020),
            (0.022, 0.004),
        ]
        L = np.array(L)
        n = len(L)
        cen = L.mean(0)
        for k, xx in ((1, s * 0.0185), (-1, s * 0.0160)):
            P = np.array([[(xx, cen[1], cen[0])] * (n + 1), [(xx, *(p[::-1])) for p in (*L, L[0])]])
            h.rejilla(P, P[..., [2, 1]] + 0.3, ZINC, True, (k * s) < 0)
        P = np.array([[(s * w, *(p[::-1])) for p in (*L, L[0])] for w in (0.0160, 0.0185)])
        h.rejilla(P, np.stack(np.meshgrid(np.linspace(0, 0.3, n + 1), [0, 0.003]), -1), ZINC, True, s > 0)
        tubo(
            h,
            [
                vec(s * 0.0185, RADIO - 0.150, COLA),
                vec(s * 0.0235, RADIO - 0.150, COLA),
                vec(s * 0.0250, RADIO - 0.150, COLA),
            ],
            [0.0075, 0.0075, 0.0050],
            6,
            R,
            ZINC,
            True,
        )
    # techo de la horquilla
    P = np.array([[(w, 0.0035, z) for w in (-0.0185, 0, 0.0185)] for z in (-0.018, 0.022)])
    h.rejilla(P, P[..., [0, 2]] + 0.4, ZINC, True, False)
    h.rejilla(P - [0, 0.004, 0], P[..., [0, 2]] + 0.4, ZINC, True, True)

    # rueda: origen en su eje, gira sobre x
    def aro(perfil, tinte, n=36):
        a = np.linspace(0, 2 * np.pi, n + 1)
        q = np.array(perfil, float)
        P = np.stack(
            [np.broadcast_to(q[:, 0, None], (len(q), n + 1)), q[:, 1, None] * np.cos(a), q[:, 1, None] * np.sin(a)], -1
        )
        l = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(q, axis=0), axis=1))])
        U, Vv = np.meshgrid(a * 0.06, l)
        ru.rejilla(P, np.stack([U, Vv], -1), tinte, True)

    aro(
        [
            (-0.0115, 0.038),
            (-0.0130, 0.0410),
            (-0.0128, 0.0455),
            (-0.0100, 0.0488),
            (-0.0045, 0.0500),
            (0.0045, 0.0500),
            (0.0100, 0.0488),
            (0.0128, 0.0455),
            (0.0130, 0.0410),
            (0.0115, 0.038),
        ],
        GRIS,
    )
    aro(
        [(-0.0100, 0.008), (-0.0100, 0.0140), (-0.0050, 0.0180), (-0.0050, 0.0330), (-0.0115, 0.0385)],
        (0.62, 0.62, 0.60),
    )
    aro(
        [(0.0115, 0.0385), (0.0050, 0.0330), (0.0050, 0.0180), (0.0100, 0.0140), (0.0100, 0.008)],
        (0.62, 0.62, 0.60),
    )
    aro([(-0.0140, 0.0001), (-0.0140, 0.0080), (0.0140, 0.0080), (0.0140, 0.0001)], ZINC, 16)
    return {"carrito": c.datos(), "carrito_horquilla": h.datos(), "carrito_rueda": ru.datos()}


if __name__ == "__main__":
    from ao import hornea

    sal, tex = sys.argv[1:3]
    M = modelo()
    r = np.linalg.norm(M["carrito"][0][:, [0, 2]], axis=1).max()
    print("radio máximo", round(float(r), 3), {n: len(D[4]) for n, D in M.items()})
    assert r < 0.72
    W = {"carrito": M["carrito"]}
    for i, g in enumerate(GIRO):
        H, Q = M["carrito_horquilla"], M["carrito_rueda"]
        W[f"h{i}"] = (H[0] + g, *H[1:])
        W[f"r{i}"] = (Q[0] + g + vec(0, RADIO - 0.150, COLA), *Q[1:])
    A = hornea(W, 0.28, 128, suelo=0)
    F = {
        "carrito": A["carrito"],
        "carrito_horquilla": (M["carrito_horquilla"][0], *A["h2"][1:]),
        "carrito_rueda": (M["carrito_rueda"][0], *A["r2"][1:]),
    }
    escribir_glb(
        sal,
        F,
        {
            "carrito": dict(
                fondo=ARRIBA + 0.0055,
                borde=ARRIBA + ALA,
                cz=CZ,
                ax=AX - 0.0125,
                az=BZ - 0.0125,
                bx=AX - 0.0095,
                bz=BZ - 0.0095,
                abajo=ABAJO + 0.0055,
                manillar=[0.968, float(CZ + BZ + 0.0135 + 0.118)],
            ),
            "carrito_horquilla": dict(ejes=[g.tolist() for g in GIRO], radio=RADIO, cola=COLA, baja=RADIO - 0.150),
        },
    )
    if len(sys.argv) > 3:
        from bl import *

        limpiar()
        mc = material_atlas("c", tex + "/chapa_albedo.png", tex + "/chapa_nra.png", trans=False, rug_mul=0.75)
        for n, D in A.items():
            objeto(n, D, mc)
        import bpy

        bpy.ops.mesh.primitive_plane_add(size=20)
        bpy.context.object.data.materials.append(material_liso("s", (0.42, 0.42, 0.41)))
        cielo((0.85, 0.92, 1), 0.9)
        sol((-0.42, -0.82, -0.4), 3.2)
        camara((1.15, 1.35, 0.95), (0, 0.42, -0.2), 40)
        render(sys.argv[3], 900, 760, 40)
