"""La persona que se ve en tercera persona. Mira hacia -z, de pie en el origen, con los brazos un poco abiertos.
El cuerpo sale de volúmenes que se funden; la camisa y el pantalón son tela simulada que cae sobre él.
python persona.py tela carpeta camisa|pantalon  -> carpeta/<prenda>.npz  (simula la tela, ~1 min)
python persona.py armar carpeta carpeta_salida carpeta_tex vivero|zocalo  -> malla con esqueleto y sus dos texturas"""

import sys, os

AQ = os.path.dirname(os.path.abspath(__file__))
sys.path[:0] = [AQ]
import numpy as np
from sdf import *
from malla import unit, vec

# ───────── esqueleto: nombre -> (padre, posición en reposo). La izquierda es el espejo de la derecha (+x)
A1, A2 = unit(vec(0.530, -0.835, -0.147)), unit(vec(0.500, -0.803, -0.324))
HOMBRO = vec(0.163, 1.326, 0.022)
CODO = HOMBRO + A1 * 0.275
MUNECA = CODO + A2 * 0.245
AGARRE = MUNECA + A2 * 0.083
CADERA, RODILLA, TOBILLO, PUNTA = (
    vec(0.088, 0.890, 0.008),
    vec(0.093, 0.490, -0.002),
    vec(0.100, 0.085, 0.024),
    vec(0.108, 0.030, -0.105),
)
HUESOS = [
    ("cadera", -1, vec(0, 0.930, 0.010)),
    ("columna", 0, vec(0, 1.050, 0.015)),
    ("pecho", 1, vec(0, 1.200, 0.015)),
    ("cuello", 2, vec(0, 1.385, 0.022)),
    ("cabeza", 3, vec(0, 1.475, 0.008)),
    ("brazoD", 2, HOMBRO),
    ("anteD", 5, CODO),
    ("manoD", 6, MUNECA),
]
ESP = vec(-1, 1, 1)
HUESOS += [
    ("brazoI", 2, HOMBRO * ESP),
    ("anteI", 8, CODO * ESP),
    ("manoI", 9, MUNECA * ESP),
    ("musloD", 0, CADERA),
    ("piernaD", 11, RODILLA),
    ("pieD", 12, TOBILLO),
    ("puntaD", 13, PUNTA),
    ("musloI", 0, CADERA * ESP),
    ("piernaI", 15, RODILLA * ESP),
    ("pieI", 16, TOBILLO * ESP),
    ("puntaI", 17, PUNTA * ESP),
]
NUM = {n: i for i, (n, *_) in enumerate(HUESOS)}


def espejo(P):
    Q = np.array(P, float)
    Q[..., 0] = np.abs(Q[..., 0])
    return Q


def tronco(P, tabla):
    """Secciones elípticas apiladas: tabla de (y, medio ancho, medio fondo, centro z)."""
    t = np.array(tabla, float)
    y = np.clip(P[..., 1], t[0, 0], t[-1, 0])
    from scipy.interpolate import PchipInterpolator

    a, b, c = (PchipInterpolator(t[:, 0], t[:, k])(y) for k in (1, 2, 3))
    d = (np.sqrt((P[..., 0] / a) ** 2 + ((P[..., 2] - c) / b) ** 2) - 1) * np.minimum(a, b)
    return np.maximum(d, np.maximum(t[0, 0] - P[..., 1], P[..., 1] - t[-1, 0]))


# ───────── cuerpo
def mano(Q):
    """Mano derecha cerrada sobre una barra que va hacia delante. Q ya viene con x positiva."""
    X = A2
    Z = unit(vec(0, 0, -1) - X * np.dot(vec(0, 0, -1), X))
    Y = np.cross(Z, X)  # X hacia los dedos, Z a lo largo de la barra (hacia el índice), Y = dorso (+) / palma (-)
    if Y[0] < 0:
        Y = -Y
    pto = lambda x, y, z: MUNECA + X * x + Y * y + Z * z
    L = np.stack([(Q - MUNECA) @ X, (Q - MUNECA) @ Y, (Q - MUNECA) @ Z], -1)
    d = caja(L, (0.043, 0.012, 0.002), (0.045, 0.0125, 0.037), 0.012)
    d = une(d, capsula(Q, CODO + A2 * 0.16, pto(0.012, 0.006, 0), 0.0265, 0.0275), 0.018)
    for k, (z, l) in enumerate(
        ((0.030, 0.92), (0.0105, 1.0), (-0.0095, 0.96), (-0.0285, 0.82))
    ):  # índice, medio, anular, meñique: rodean la barra por fuera y por debajo
        a, b, c, e = (
            pto(0.082, 0.011, z),
            pto(0.106 * (0.6 + 0.4 * l), 0.001, z * 0.98),
            pto(0.108 * (0.62 + 0.38 * l), -0.026, z * 0.97),
            pto(0.080, -0.036, z * 0.96),
        )
        d = une(d, cadena(Q, [a, b, c, e], [0.0098, 0.0092, 0.0086, 0.0074], 0.004), 0.006)
    d = une(
        d,
        cadena(
            Q,
            [
                pto(0.022, -0.004, 0.026),
                pto(0.050, -0.020, 0.040),
                pto(0.074, -0.036, 0.030),
                pto(0.088, -0.042, 0.014),
            ],
            [0.0145, 0.0115, 0.0100, 0.0082],
            0.006,
        ),
        0.012,
    )
    return d


def brazo(Q):
    return cadena(Q, [HOMBRO, CODO, CODO + A2 * 0.09, MUNECA], [0.043, 0.0370, 0.0385, 0.0265], 0.02)


OJO = vec(0.0295, 1.5655, -0.0775)


def cabeza(P):
    """Cabeza y cuello. Los ojos son un abultamiento suave: el iris, los párpados y las pestañas van pintados."""
    Q = espejo(P)
    d = elipsoide(P, (0, 1.592, 0.012), (0.0755, 0.086, 0.094))
    d = une(d, elipsoide(P, (0, 1.530, -0.018), (0.0570, 0.068, 0.068)), 0.035)
    d = une(d, elipsoide(P, (0, 1.473, -0.060), (0.0175, 0.0155, 0.0155)), 0.034)
    d = une(d, capsula(Q, (0.046, 1.506, 0.002), (0.014, 1.470, -0.050), 0.015, 0.013), 0.030)
    d = une(d, elipsoide(Q, (0.034, 1.538, -0.058), (0.021, 0.020, 0.019)), 0.030)
    d = une(d, capsula(Q, (0.012, 1.587, -0.077), (0.044, 1.587, -0.062), 0.0068, 0.0060), 0.022)
    d = resta(d, elipsoide(Q, (0.0300, 1.5660, -0.098), (0.0160, 0.0110, 0.0125)), 0.014)
    d = une(d, esfera(Q, OJO, 0.0131), 0.0045)
    d = une(
        d,
        cadena(P, [(0, 1.578, -0.083), (0, 1.556, -0.0935), (0, 1.5400, -0.1015)], [0.0060, 0.0066, 0.0090], 0.004),
        0.012,
    )
    d = une(d, esfera(Q, (0.0085, 1.5372, -0.0925), 0.0062), 0.007)
    d = une(d, elipsoide(P, (0, 1.4995, -0.078), (0.025, 0.016, 0.0125)), 0.016)
    lab = lambda y, r, z: capsula(Q, (0, y, z), (0.0195, y + 0.0016, z + 0.0105), r, r * 0.45)
    d = une(d, lab(1.5045, 0.0040, -0.0888), 0.004)
    d = une(d, lab(1.4965, 0.0046, -0.0880), 0.004)
    d = resta(d, lab(1.5008, 0.0009, -0.0935), 0.0022)
    ax = Q - vec(0.0770, 1.5560, 0.010)
    c, s = np.cos(0.22), np.sin(0.22)
    ax = np.stack(
        [
            ax[..., 0] * np.cos(0.35) - ax[..., 2] * np.sin(0.35),
            ax[..., 1] * c + ax[..., 2] * s,
            -ax[..., 1] * s + ax[..., 2] * c,
        ],
        -1,
    )
    o = elipsoide(ax, (0, 0, 0), (0.0075, 0.0290, 0.0170))
    o = resta(o, elipsoide(ax, (0.0075, 0.003, -0.002), (0.0060, 0.0190, 0.0095)), 0.005)
    d = une(d, o, 0.007)
    return une(
        d, cadena(P, [(0, 1.335, 0.034), (0, 1.420, 0.022), (0, 1.485, 0.006)], [0.058, 0.0515, 0.0510], 0.02), 0.026
    )


def pelo(P):
    """Casquete corto: deja libre la cara y las orejas."""
    Q = espejo(P)
    d = elipsoide(P, (0, 1.594, 0.013), (0.0830, 0.0935, 0.1020))
    d = une(d, elipsoide(P, (0, 1.520, 0.050), (0.064, 0.060, 0.052)), 0.03)
    cara = elipsoide(Q, (0, 1.520, -0.085), (0.080, 0.088, 0.072))
    d = resta(d, cara, 0.012)
    d = resta(d, elipsoide(Q, (0.084, 1.552, 0.004), (0.024, 0.034, 0.024)), 0.010)
    return np.maximum(d, -(P[..., 1] - 1.478 - np.abs(P[..., 0]) * 0.12))


def maniqui(P):
    """Lo que hay debajo de la ropa: sirve para que la tela choque con algo."""
    Q = espejo(P)
    d = tronco(
        P,
        [
            (0.80, 0.150, 0.105, 0.012),
            (0.90, 0.164, 0.114, 0.016),
            (0.97, 0.150, 0.102, 0.012),
            (1.05, 0.134, 0.094, 0.010),
            (1.14, 0.146, 0.102, 0.008),
            (1.23, 0.158, 0.106, 0.010),
            (1.31, 0.142, 0.090, 0.016),
            (1.37, 0.080, 0.064, 0.022),
            (1.40, 0.058, 0.056, 0.024),
        ],
    )
    d = une(d, capsula(Q, (0.05, 1.332, 0.020), HOMBRO, 0.046, 0.047), 0.05)
    d = une(d, brazo(Q), 0.03)
    d = une(d, elipsoide(Q, (0.070, 0.885, 0.062), (0.080, 0.078, 0.066)), 0.05)
    return une(
        d,
        cadena(
            Q, [CADERA, RODILLA, vec(0.095, 0.34, 0.020), TOBILLO + vec(0, 0.02, 0)], [0.088, 0.058, 0.058, 0.042], 0.03
        ),
        0.035,
    )


def pantalon(P):
    Q = espejo(P)
    d = tronco(
        P,
        [
            (0.82, 0.160, 0.118, 0.014),
            (0.88, 0.172, 0.126, 0.018),
            (0.95, 0.164, 0.115, 0.014),
            (1.02, 0.150, 0.105, 0.012),
        ],
    )
    d = une(d, elipsoide(Q, (0.072, 0.885, 0.064), (0.086, 0.084, 0.070)), 0.05)
    return une(
        d,
        cadena(
            Q, [vec(0.088, 0.86, 0.010), vec(0.093, 0.50, 0.002), vec(0.098, 0.27, 0.020)], [0.099, 0.077, 0.070], 0.03
        ),
        0.045,
    )


PUNO = 0.115  # hasta dónde del antebrazo llega la manga remangada


def camisa(P):
    Q = espejo(P)
    d = tronco(
        P,
        [
            (0.80, 0.196, 0.142, 0.014),
            (0.88, 0.194, 0.140, 0.016),
            (0.97, 0.180, 0.128, 0.012),
            (1.05, 0.168, 0.119, 0.010),
            (1.14, 0.172, 0.122, 0.008),
            (1.23, 0.177, 0.124, 0.010),
            (1.31, 0.158, 0.106, 0.016),
            (1.365, 0.098, 0.080, 0.020),
            (1.39, 0.068, 0.066, 0.023),
            (1.43, 0.062, 0.061, 0.024),
        ],
    )
    d = une(d, capsula(Q, (0.05, 1.334, 0.020), HOMBRO, 0.054, 0.056), 0.05)
    return une(d, cadena(Q, [HOMBRO, CODO, CODO + A2 * (PUNO + 0.04)], [0.058, 0.053, 0.052], 0.03), 0.055)


def bota(P):
    Q = espejo(P) - vec(0.100, 0, 0)
    y = Q[..., 1]
    d = cadena(Q, [(-0.004, 0.330, 0.020), (-0.002, 0.200, 0.024), (0, 0.105, 0.026)], [0.0600, 0.0585, 0.0500], 0.02)
    d = une(d, elipsoide(Q, (0, 0.062, 0.034), (0.0400, 0.060, 0.050)), 0.03)
    d = une(
        d,
        cadena(
            Q, [(0.002, 0.085, -0.010), (0.006, 0.050, -0.078), (0.009, 0.040, -0.132)], [0.046, 0.042, 0.036], 0.02
        ),
        0.035,
    )
    pl = np.maximum(
        np.abs(y - 0.012) - 0.012,
        np.minimum.reduce(
            [
                np.hypot(Q[..., 0] - x, Q[..., 2] - z) - r
                for x, z, r in (
                    (0, 0.038, 0.041),
                    (0.001, 0.010, 0.0385),
                    (0.004, -0.030, 0.041),
                    (0.007, -0.075, 0.0455),
                    (0.009, -0.112, 0.0440),
                    (0.010, -0.138, 0.0385),
                )
            ]
        ),
    )
    d = np.maximum(d, 0.010 - y)
    d = une(d, pl, 0.004)
    return np.maximum(d, np.maximum(y - 0.312, -y))  # la caña queda por dentro del pantalón


# ───────── mallas abiertas (ropa)
def cortar(P, I, n, d, eps):
    """Quita lo que quede en n·p > d y deja el borde recto."""
    P = P.copy()
    s = P @ n - d
    cerca = np.abs(s) < eps
    P[cerca] -= s[cerca, None] * n
    s[cerca] = 0
    fuera = s > 0
    k = fuera[I].sum(1)
    L = [I[k == 0]]
    nuevos, mapa = [], {}

    def cruce(a, b):
        q = (min(a, b), max(a, b))
        if q not in mapa:
            t = s[a] / (s[a] - s[b])
            mapa[q] = len(P) + len(nuevos)
            nuevos.append(P[a] + (P[b] - P[a]) * t)
        return mapa[q]

    ext = []
    for t in I[(k == 1) | (k == 2)]:
        q = []
        for a, b in ((t[0], t[1]), (t[1], t[2]), (t[2], t[0])):
            if s[a] <= 0:
                q.append(a)
            if (s[a] < 0 < s[b]) or (s[b] < 0 < s[a]):
                q.append(cruce(a, b))
        ext += [(q[0], q[j], q[j + 1]) for j in range(1, len(q) - 1)]
    P = np.concatenate([P, np.array(nuevos).reshape(-1, 3)])
    I = np.concatenate([*L, np.array(ext, int).reshape(-1, 3)])
    return compacta(P, I)


def compacta(P, I, *mas):
    us = np.unique(I)
    m = np.full(len(P), -1)
    m[us] = np.arange(len(us))
    I = m[I]
    I = I[(I[:, 0] != I[:, 1]) & (I[:, 1] != I[:, 2]) & (I[:, 0] != I[:, 2])]
    return (P[us], I, *(x[us] for x in mas))


def bordes(I):
    """Lazos abiertos de la malla, cada uno como lista de vértices en orden."""
    E = {}
    for a, b in np.concatenate([I[:, [0, 1]], I[:, [1, 2]], I[:, [2, 0]]]):
        E[(a, b)] = 1
    sig = {a: b for a, b in E if (b, a) not in E}
    L = []
    while sig:
        a = next(iter(sig))
        l = []
        while a in sig:
            l.append(a)
            a = sig.pop(a)
        L.append(np.array(l))
    return L


def normales(P, I):
    f = np.cross(P[I[:, 1]] - P[I[:, 0]], P[I[:, 2]] - P[I[:, 0]])
    N = np.zeros_like(P)
    for j in range(3):
        np.add.at(N, I[:, j], f)
    return unit(N)


def vecinos(n, I):
    from scipy.sparse import coo_matrix

    a = np.concatenate([I[:, 0], I[:, 1], I[:, 2]])
    b = np.concatenate([I[:, 1], I[:, 2], I[:, 0]])
    M = coo_matrix((np.ones(len(a) * 2), (np.concatenate([a, b]), np.concatenate([b, a]))), (n, n)).tocsr()
    M.data[:] = 1
    from scipy.sparse import diags

    return diags(1 / np.maximum(np.asarray(M.sum(1)).ravel(), 1)) @ M


def simular(nombre, P, I, fijo, holgura, debajo, cuadros=100, rigidez=12, dobla=6.0, masa=0.25, sobra=0.10):
    """Deja caer la tela sobre el maniquí. holgura: cuánta tela de más tiene la prenda (de ahí salen los pliegues)."""
    import bpy
    from bl import limpiar, A_BL

    s = limpiar()
    s.gravity = (0, 0, -9.81)
    Pm, _, Im = mallar(debajo, (-0.62, 0.10, -0.30), (0.62, 1.46, 0.30), 0.014)
    A = A_BL.T

    def hacer(n, P, I):
        me = bpy.data.meshes.new(n)
        me.from_pydata((P @ A).tolist(), [], I.tolist())
        o = bpy.data.objects.new(n, me)
        s.collection.objects.link(o)
        return o

    c = hacer("cuerpo", Pm, Im)
    c.modifiers.new("col", "COLLISION")
    c.collision.thickness_outer = 0.003
    c.collision.cloth_friction = 12
    o = hacer(nombre, P, I)
    g = o.vertex_groups.new(name="fijo")
    h = o.vertex_groups.new(name="holgura")
    for i in np.where(fijo > 0.01)[0]:
        g.add([int(i)], float(fijo[i]), "REPLACE")
    for i in range(len(P)):
        h.add([i], float(holgura[i]), "REPLACE")
    m = o.modifiers.new("tela", "CLOTH")
    q = m.settings
    q.quality = 8
    q.mass = masa
    q.tension_stiffness = q.compression_stiffness = rigidez
    q.shear_stiffness = rigidez * 0.5
    q.bending_stiffness = dobla
    q.tension_damping = q.compression_damping = 6
    q.shear_damping = 5
    q.bending_damping = 1.0
    q.air_damping = 1.5
    q.vertex_group_mass = "fijo"
    q.pin_stiffness = 1.0
    q.shrink_min = 0.0
    q.shrink_max = -sobra
    q.vertex_group_shrink = "holgura"
    k = m.collision_settings
    k.collision_quality = 4
    k.distance_min = 0.003
    k.use_self_collision = False
    m.point_cache.frame_end = cuadros
    s.frame_end = cuadros
    for f in range(1, cuadros + 1):
        s.frame_set(f)
    e = o.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh()
    R = np.empty(len(P) * 3, "f4")
    e.vertices.foreach_get("co", R)
    R = R.reshape(-1, 3) @ np.linalg.inv(A)
    print(
        nombre,
        len(P),
        "vértices, se movió",
        np.linalg.norm(R - P, axis=1).mean().round(4),
        "máx",
        np.linalg.norm(R - P, axis=1).max().round(3),
        "dentro del cuerpo",
        (debajo(R) < -0.002).mean().round(4),
        flush=True,
    )
    return R


def tela(carpeta, pieza):
    from ruido import suave

    os.makedirs(carpeta, exist_ok=True)
    paso = 0.0130
    up = vec(0, 1, 0)
    if pieza == "pantalon":
        P, _, I = mallar(pantalon, (-0.30, 0.20, -0.24), (0.30, 1.06, 0.26), paso)
        P, I = cortar(P, I, up, 0.995, paso * 0.3)
        P, I = cortar(P, I, -up, -0.270, paso * 0.3)
        y = P[:, 1]
        hol = 0.45 + 0.55 * np.exp(-(((y - 0.47) / 0.11) ** 2)) + 0.45 * suave(0.42, 0.30, y)
        R = simular(
            pieza,
            P,
            I,
            np.maximum(suave(0.955, 0.985, y), suave(0.300, 0.280, y) * 0.9),
            np.clip(hol, 0, 1),
            maniqui,
            dobla=9,
            masa=0.35,
            sobra=0.085,
        )
    else:
        P, _, I = mallar(camisa, (-0.56, 0.78, -0.26), (0.56, 1.46, 0.26), paso)
        P, I = cortar(P, I, up, 1.412, paso * 0.3)
        P, I = cortar(P, I, -up, -0.835, paso * 0.3)
        for s in (1, -1):
            e = vec(s, 1, 1)
            n = A2 * e
            P, I = cortar_zona(P, I, n, float(n @ ((CODO + A2 * PUNO) * e)), paso * 0.3, P[:, 0] * s > 0.20)
        Q = espejo(P)
        y = P[:, 1]
        t = (Q - CODO) @ A2
        tb = (Q - HOMBRO) @ A1
        manga = (tb > 0.03) & (Q[:, 0] > 0.17)
        puno = np.where(manga, suave(PUNO - 0.045, PUNO - 0.015, t), 0)
        hol = np.where(
            manga,
            0.55 + 0.45 * np.exp(-(((tb - 0.265) / 0.08) ** 2)),
            0.55 + 0.40 * np.exp(-(((y - 1.02) / 0.10) ** 2)),
        )
        deb = lambda X: np.minimum(maniqui(X), pantalon(X) - 0.004)
        R = simular(
            pieza,
            P,
            I,
            np.maximum(suave(1.375, 1.40, y), puno * 0.95),
            np.clip(hol * (1 - puno), 0, 1),
            deb,
            dobla=3.0,
            masa=0.2,
            sobra=0.085,
        )
    np.savez_compressed(f"{carpeta}/{pieza}.npz", P=R, I=I, P0=P)


def cortar_zona(P, I, n, d, eps, zona):
    """Como cortar, pero solo donde `zona` es cierta."""
    k = zona[I].any(1)
    A, IA = compacta(P, I[~k])
    B, IB = compacta(P, I[k])
    B, IB = cortar(B, IB, n, d, eps)
    Q = np.concatenate([A, B])
    J = np.concatenate([IA, IB + len(A)])
    return soldar(Q, J, 1e-7)


def soldar(P, I, e):
    _, prim, inv = np.unique(
        np.round(P / max(e, 1e-9)).astype(np.int64), axis=0, return_index=True, return_inverse=True
    )
    return compacta(P[prim], inv.ravel()[I])


if __name__ == "__main__":
    if sys.argv[1] == "tela":
        tela(*sys.argv[2:4])
    else:
        from persona_armar import armar

        armar(*sys.argv[2:])
