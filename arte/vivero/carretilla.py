"""Carretilla de jardín. Origen: centro del visitante en el suelo; avanza hacia -z. Todo cabe en un círculo de 0,72 m."""

import sys, os

AQ = os.path.dirname(os.path.abspath(__file__))
sys.path[:0] = [AQ, os.path.join(AQ, "..", "comun")]
import numpy as np
from malla import *

VERDE = (0.055, 0.185, 0.085)
HIERRO = (0.13, 0.14, 0.14)
GOMA = (0.035, 0.036, 0.038)
MAD = (1, 0.93, 0.84)
EJE = vec(0, 0.171, -0.50)
FONDO, CZ = 0.497, -0.205


def rrect(a, b, r, n=7):
    """Perímetro de un rectángulo redondeado (x, z), cerrado y repartido igual para cualquier tamaño."""
    P = []
    for cx, cz, t0 in ((a - r, b - r, 0), (-(a - r), b - r, 0.5), (-(a - r), -(b - r), 1), (a - r, -(b - r), 1.5)):
        t = (t0 + np.linspace(0, 0.5, n)) * np.pi
        P.append(np.stack([cx + r * np.cos(t), cz + r * np.sin(t)], 1))
    P = np.concatenate(P)
    sal = []
    for i in range(len(P)):
        p, q = P[i], P[(i + 1) % len(P)]
        sal.append(p)
        d = np.linalg.norm(q - p)
        k = int(d / 0.11)
        sal += [p + (q - p) * j / (k + 1) for j in range(1, k + 1)]
    return np.array(sal + [sal[0]])


def loft(m, S, tinte, invertir=False):
    """S: [(y, a, b, r, dz)]"""
    base = rrect(0.3, 0.4, 0.06)
    u = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(base, axis=0), axis=1))])
    F = []
    # mismo reparto de puntos en todas las secciones: se escala la caja interior y se conserva el radio
    for y, a, b, r, dz in S:
        c = np.array([0.3 - 0.06, 0.4 - 0.06])
        q = np.clip(base, -c, c)
        d = base - q
        F.append(
            np.stack(
                [
                    q[:, 0] / c[0] * (a - r) + d[:, 0] / 0.06 * r,
                    np.full(len(base), y),
                    q[:, 1] / c[1] * (b - r) + d[:, 1] / 0.06 * r + CZ + dz,
                ],
                1,
            )
        )
    F = np.array(F)
    v = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(F, axis=0), axis=2).mean(1))])
    U, Vv = np.meshgrid(u, v)
    m.rejilla(F, np.stack([U, Vv], -1), tinte, True, invertir)


def modelo():
    ch, ma, ru = Malla(), Malla(), Malla()
    g = 0.004
    lad = [(FONDO + 0.02 * k**2, 0.262 + 0.012 * k, 0.338 + 0.012 * k, 0.05 + 0.006 * k, 0) for k in (0, 0.5, 1)] + [
        (FONDO + 0.02 + (0.655 - FONDO - 0.02) * t, 0.274 + 0.048 * t, 0.350 + 0.056 * t, 0.056 + 0.02 * t, -0.012 * t)
        for t in (0.25, 0.5, 0.75, 1)
    ]
    # por fuera y por debajo. Los dos cascos acaban metidos en el borde: si no, queda una rendija y se ve el suelo
    loft(ch, [(FONDO, 0.262 * e, 0.338 * e, 0.05 * e, 0) for e in (0, 0.5, 0.8, 1)], VERDE, True)
    loft(ch, [*lad, (0.657, 0.327, 0.411, 0.077, -0.012)], VERDE, True)
    # por dentro
    dentro = [(y + g, a - g, b - g, r - g * 0.5, z) for y, a, b, r, z in lad]
    loft(ch, [*dentro, (0.661, 0.3245, 0.4085, 0.077, -0.012)], VERDE)
    loft(
        ch,
        [(FONDO + g, (0.262 - g) * e, (0.338 - g) * e, (0.05 - g * 0.5) * e, 0) for e in (0, 0.35, 0.65, 0.85, 1)],
        VERDE,
    )
    t = np.linspace(-0.4, 1.6, 12) * np.pi
    loft(
        ch,
        [
            (0.657 + 0.008 * np.sin(q), 0.330 - 0.008 * np.cos(q), 0.414 - 0.008 * np.cos(q), 0.078, -0.012)
            for q in t[::-1]
        ],
        np.array(VERDE) * 1.15,
        True,
    )

    def barra(a, b, an, al, m_, tinte, uvr=1.0):  # viga con cantos redondeados
        a, b = vec(*a), vec(*b)
        X = unit(b - a)
        Z = unit(np.cross(X, vec(0, 1, 0)))
        Y = np.cross(Z, X)
        r = min(an, al) * 0.28
        n = 4
        c = []
        for sx, sy, t0 in ((1, 1, 0), (-1, 1, 0.5), (-1, -1, 1), (1, -1, 1.5)):
            q = (t0 + np.linspace(0, 0.5, n)) * np.pi
            c.append(np.stack([sx * (an / 2 - r) + r * np.cos(q), sy * (al / 2 - r) + r * np.sin(q)], 1))
        c = np.concatenate(c)
        c = np.concatenate([c, c[:1]])
        L = np.linalg.norm(b - a)
        s = np.array([0, 0.004, *np.linspace(0.05, L - 0.05, 9), L - 0.004, L])
        es = np.array([0.9, 1, *([1] * 9), 1, 0.9])
        P = np.array([a + X * q + (Z[None] * c[:, :1] + Y[None] * c[:, 1:]) * e for q, e in zip(s, es)])
        per = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(c, axis=0), axis=1))])
        m_.rejilla(
            P,
            np.stack([np.broadcast_to(s[:, None], P.shape[:2]), np.broadcast_to(per, P.shape[:2]) + 0.37], -1),
            tinte,
            True,
            True,
        )
        for k, o in ((0, 1), (-1, 0)):
            m_.rejilla(
                np.stack([np.broadcast_to(P[k].mean(0), P[k].shape), P[k]]),
                np.stack([np.zeros((2, len(c))), np.stack([0 * per, per])], -1),
                tinte,
                True,
                bool(o),
            )

    for s in (-1, 1):
        a, b = vec(s * 0.078, EJE[1] + 0.006, EJE[2] - 0.035), vec(s * 0.285, 0.605, 0.40)
        barra(a, b, 0.034, 0.042, ma, MAD)
        d = unit(b - a)
        tubo(
            ch,
            [b - d * 0.125, b - d * 0.12, b - d * 0.01, b + d * 0.012, b + d * 0.016],
            [0.0225, 0.0245, 0.0245, 0.022, 0.012],
            14,
            (0, 0, 0.3, 0.15),
            GOMA,
            True,
        )
        p = a + (b - a) * 0.60
        tubo(
            ch,
            [
                p + vec(0, 0.01, 0),
                p + vec(s * 0.012, -0.05, 0.012),
                vec(s * 0.245, 0.012, 0.118),
                vec(s * 0.245, 0.010, 0.16),
            ],
            0.0105,
            10,
            (0, 0, 0.5, 0.07),
            HIERRO,
            True,
        )
        tubo(ch, [vec(s * 0.245, 0.20, 0.098), vec(s * 0.150, 0.485, -0.10)], 0.007, 8, (0, 0, 0.3, 0.05), HIERRO)
        tubo(
            ch,
            [vec(s * 0.070, EJE[1] + 0.02, EJE[2]), vec(s * 0.10, 0.36, -0.505), vec(s * 0.15, 0.488, -0.49)],
            0.0085,
            10,
            (0, 0, 0.4, 0.06),
            HIERRO,
        )
        q = a + (b - a) * 0.30
        barra(q + vec(0, 0.012, 0), (q[0], FONDO + 0.002, q[2]), 0.030, 0.03, ma, MAD)
    tubo(ch, [vec(-0.245, 0.10, 0.108), vec(0.245, 0.10, 0.108)], 0.008, 10, (0, 0, 0.5, 0.05), HIERRO)
    tubo(ch, [EJE + vec(-0.098, 0, 0), EJE + vec(0.098, 0, 0)], 0.0075, 10, (0, 0, 0.2, 0.05), (0.42, 0.44, 0.44), True)

    # rueda con origen en su eje (gira sobre x)
    def aro(perfil, tinte, n=40):
        a = np.linspace(0, 2 * np.pi, n + 1)
        q = np.array(perfil, float)
        P = np.stack(
            [np.broadcast_to(q[:, 0, None], (len(q), n + 1)), q[:, 1, None] * np.cos(a), q[:, 1, None] * np.sin(a)], -1
        )
        L = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(q, axis=0), axis=1))])
        U, Vv = np.meshgrid(a * 0.17, L)
        ru.rejilla(P, np.stack([U, Vv], -1), tinte, True)

    t = np.linspace(-0.62, 1.62, 17) * np.pi
    aro([(0.036 * np.cos(q + np.pi), 0.135 + 0.036 * np.sin(q + np.pi) * -1) for q in t], GOMA)
    aro(
        [
            (-0.0285, 0.1145),  # la pestaña del aro entra en la llanta
            (-0.028, 0.106),
            (-0.024, 0.098),
            (-0.006, 0.092),
            (0.006, 0.092),
            (0.024, 0.098),
            (0.028, 0.106),
            (0.0285, 0.1145),
        ][::-1],
        (0.60, 0.61, 0.58),
    )
    for k in range(0, 12):
        an = k * np.pi / 6
        aro_ = np.array([0, np.cos(an), np.sin(an)])
        s = 1 if k % 2 else -1
        tubo(ru, [vec(s * 0.020, 0, 0) + aro_ * 0.020, aro_ * 0.096], 0.0032, 6, (0, 0, 0.1, 0.02), (0.62, 0.63, 0.60))
    aro(
        [(-0.034, 0.001), (-0.034, 0.014), (-0.026, 0.022), (0.026, 0.022), (0.034, 0.014), (0.034, 0.001)],
        HIERRO,
        20,
    )
    return {"carretilla_chapa": ch.datos(), "carretilla_madera": ma.datos(), "carretilla_rueda": ru.datos()}


if __name__ == "__main__":
    from ao import hornea
    import json

    sal, tex = sys.argv[1:3]
    M = modelo()
    R = max(np.linalg.norm(D[0][:, [0, 2]] + (EJE[[0, 2]] if "rueda" in n else 0), axis=1).max() for n, D in M.items())
    print("radio máximo", round(R, 3), {n: len(D[4]) for n, D in M.items()})
    assert R < 0.73
    rueda = M["carretilla_rueda"]
    W = dict(M)
    W["carretilla_rueda"] = (rueda[0] + EJE, *rueda[1:])
    H = hornea(W, 0.30, 128, suelo=0)
    q = H["carretilla_rueda"]
    H["carretilla_rueda"] = (rueda[0], *q[1:])
    escribir_glb(
        sal,
        H,
        {
            "carretilla_rueda": {"eje": EJE.tolist()},
            "carretilla_chapa": {
                "fondo": FONDO + 0.004,
                "cz": CZ,
                "ax": 0.258,
                "bz": 0.334,
                "bx": 0.318,
                "bbz": 0.402,
                "alto": 0.655,
            },
        },
    )
    if len(sys.argv) > 3:
        from bl import *

        limpiar()
        mc = material_atlas("c", tex + "/chapa_albedo.png", tex + "/chapa_nra.png", trans=False, rug_mul=0.7)
        mm = material_atlas("m", tex + "/madera_albedo.png", tex + "/madera_nra.png", trans=False)
        for n, D in H.items():
            objeto(n, D, mm if "madera" in n else mc, tuple(EJE) if "rueda" in n else (0, 0, 0))
        import bpy

        bpy.ops.mesh.primitive_plane_add(size=20)
        bpy.context.object.data.materials.append(material_liso("s", (0.5, 0.5, 0.48)))
        cielo((0.8, 0.9, 1), 0.8)
        sol((-0.42, -0.82, -0.4), 3.5)
        camara((1.25, 1.25, 0.95), (0, 0.36, -0.1), 40)
        render(sys.argv[3], 900, 640, 40)
