"""Invernadero: geometría del edificio a partir de plano.json. Devuelve {material: MallaLuz} y las superficies sin mapa de luz."""

import sys, os, json

AQ = os.path.dirname(os.path.abspath(__file__))
sys.path[:0] = [AQ, os.path.join(AQ, "..", "comun")]
import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter, map_coordinates
from malla import *
from luz import *
from ruido import Ruido3, azar, espectral, suave

PLANO = json.load(open(os.path.join(AQ, "..", "..", "vivero", "src", "datos", "plano.json"), encoding="utf8"))
ESC = dict(
    ladrillo=1.2, grava=0.9, madera=1.0, cemento=1.6, metal=1.0, huerto=0.9, pirca=1.6, tela=0.81, bancal=0.9, roca=1.1
)
PESO = dict(
    metal=0.45,
    madera=1.0,
    grava=0.8,
    ladrillo=1.15,
    cemento=1.0,
    huerto=0.7,
    pirca=0.85,
    tela=0.9,
    bancal=1.6,
    roca=2.2,
)
TEX = {
    "metal": "chapa",
    "huerto": "suelo_huerto",
    "bancal": "suelo_huerto",
    "pirca": "suelo_pirca",
}  # imagen de cada material
BLANCO = (0.93, 0.95, 0.94)
GRIS = (0.50, 0.53, 0.53)
NEGRO = (0.10, 0.11, 0.11)
OSC = (0.62, 0.47, 0.36)


def siembra():
    """Matas de los andenes: (planta, variante, x, y, z, giro, escala). La web repite esta misma cuenta en plano.ts."""
    s = 97
    L = []

    def azar_():
        nonlocal s
        s = s * 16807 % 2147483647
        return s / 2147483647

    for c in PLANO["cultivos"]:
        n = round((c["z1"] - c["z0"]) / c["paso"]) + 1
        y = PLANO["andenes"]["gradas"][c["grada"]]["alto"] - 0.05
        for i in range(n):
            L.append(
                (
                    c["planta"],
                    1 + int(azar_() * 2),
                    c["x"] + (azar_() - 0.5) * 0.07,
                    y,
                    c["z0"] + i * (c["z1"] - c["z0"]) / (n - 1) + (azar_() - 0.5) * 0.08,
                    azar_() * 6.2832,
                    c["escala"] * (0.88 + 0.24 * azar_()),
                )
            )
    A = PLANO["andenes"]  # junto a los escalones no se siembra: por ahí se sube
    return [q for q in L if min(abs(q[4] - e) for e in A["escalones"]) > A["libre"]]


def ristra():
    """Mazorcas y ajíes secándose del riel del muro."""
    q = PLANO["ristra"]
    n = round((q["x1"] - q["x0"]) / q["paso"]) + 1
    return [
        (
            "aji_cosecha" if i % 4 in (1, 2) else "mazorca",
            1 + i % 2,
            q["x0"] + i * q["paso"],
            q["y"] - (0.20 if i % 4 in (1, 2) else 0.23) - 0.02 * (i * 7 % 3),
            q["z"],
            i * 2.4,
            1.25 if i % 4 in (1, 2) else 1.0,
        )
        for i in range(n)
    ]


def recodo(x0, x1, z, R, paso=0.05):
    """Camino en U (x1 -> x0 -> x1) alrededor de una grada, con esquinas redondas. Devuelve puntos (x, z) y normales hacia afuera."""
    P, N = [], []
    k = max(2, int((x1 - x0 - R) / paso))
    g = max(5, int(R * 1.57 / paso))
    n = int((2 * z - 2 * R) / paso)
    for i in range(k):
        P.append((x1 - (x1 - x0 - R) * i / k, -z))
        N.append((0, -1))
    for i in range(g):
        a = np.pi / 2 * i / g
        P.append((x0 + R - R * np.sin(a), -z + R - R * np.cos(a)))
        N.append((-np.sin(a), -np.cos(a)))
    for i in range(n):
        P.append((x0, -z + R + (2 * z - 2 * R) * i / n))
        N.append((-1, 0))
    for i in range(g):
        a = np.pi / 2 * i / g
        P.append((x0 + R - R * np.cos(a), z - R + R * np.sin(a)))
        N.append((-np.cos(a), np.sin(a)))
    for i in range(k + 1):
        P.append((x0 + R + (x1 - x0 - R) * i / k, z))
        N.append((0, 1))
    return np.array(P, float), np.array(N, float)


def muro(m, cam, nor, base, alto, relieve, corona=0.20, talud=0.05, fuerza=0.75, v0=0.0):
    """Muro de piedra con corona: el perfil corre por el camino y el relieve de la textura mueve las piedras de verdad."""
    b = np.broadcast_to(base, len(cam))
    t = np.linspace(0, 1, 9)
    a = np.linspace(0, np.pi / 2, 5)[1:]
    r = 0.05
    q = [np.stack([-(b + (alto - r - b) * k) * talud, b + (alto - r - b) * k], -1) for k in t]
    e = -(alto - r) * talud
    q += [
        np.stack([np.full(len(cam), e - r + r * np.cos(w)), np.full(len(cam), alto - r + r * np.sin(w))], -1) for w in a
    ] + [
        np.stack([np.full(len(cam), e - r - d), np.full(len(cam), alto - h)], -1)
        for d, h in ((0.05, 0), (0.10, 0), (corona - r, 0.004), (corona - r + 0.015, 0.03), (corona - r + 0.02, 0.09))
    ]
    q = np.stack(q)
    P = np.stack(
        [cam[None, :, 0] + q[..., 0] * nor[None, :, 0], q[..., 1], cam[None, :, 1] + q[..., 0] * nor[None, :, 1]], -1
    )
    s = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(cam, axis=0), axis=1))])
    l = np.concatenate([np.zeros((1, len(cam))), np.cumsum(np.linalg.norm(np.diff(q, axis=0), axis=-1), 0)]) + b
    UV = np.stack([np.broadcast_to(s / 1.6, l.shape), v0 - l / 1.6], -1)
    m.rejilla(P, UV, (1, 1, 1))
    d = np.gradient(q, axis=0)
    n2 = np.stack([d[..., 1], -d[..., 0]], -1)
    n2 /= np.linalg.norm(n2, axis=-1, keepdims=True) + 1e-9
    h = (
        np.clip(
            map_coordinates(
                relieve, [(UV[..., 1] % 1) * len(relieve), (UV[..., 0] % 1) * len(relieve)], order=1, mode="wrap"
            ),
            -0.055,
            0.03,
        )
        * fuerza
    )
    m.p[-1] = m.p[-1] + (
        np.stack([n2[..., 0] * nor[None, :, 0], n2[..., 1], n2[..., 0] * nor[None, :, 1]], -1) * h[..., None]
    ).reshape(-1, 3)


def piedra(m, c, medio, giro, sem, tinte=(1, 1, 1), canto=(0.5, 0.62)):
    """Laja suelta: elipsoide aplanado y tosco. medio: medias medidas; canto: 1 redondo como de río, .5 casi un bloque."""
    r = azar(sem)
    th, ph = np.linspace(0, 2 * np.pi, 13), np.linspace(np.pi / 2, -np.pi / 2, 7)
    T, F = np.meshgrid(th, ph)
    q = lambda x, e: np.sign(x) * np.abs(x) ** e
    D = np.stack(
        [
            q(np.cos(F), canto[0]) * q(np.cos(T), canto[1]),
            q(np.sin(F), canto[0] + 0.05),
            q(np.cos(F), canto[0]) * q(np.sin(T), canto[1]),
        ],
        -1,
    )
    h = sum(np.sin((D @ k) * 2.4 + f) for k, f in zip(r.normal(size=(5, 3)), r.uniform(0, 6, 5))) * 0.035
    P = D * (1 + h[..., None]) * np.asarray(medio)
    P[:, -1] = P[:, 0]
    co, si = np.cos(giro), np.sin(giro)
    P = np.stack([P[..., 0] * co + P[..., 2] * si, P[..., 1], -P[..., 0] * si + P[..., 2] * co], -1) + np.asarray(c)
    u, v = r.random(2)
    m.rejilla(
        P, np.stack([u + T / 6.2832 * medio[0] * 4 / m.escala, v - F * medio[0] / m.escala], -1), tinte, cerrada=True
    )


def surcos(m, x0, x1, z0, z1, y, sem, paso=0.36, alto=0.03):
    """Tierra de una grada, con camellones a lo largo."""
    nx, nz = max(3, int((x1 - x0) / 0.055)), max(3, int((z1 - z0) / 0.085))
    X, Z = np.meshgrid(np.linspace(x0, x1, nx + 1), np.linspace(z1, z0, nz + 1))
    Y = (
        y
        + alto * np.cos((X - (x0 + x1) / 2 - paso / 2) / paso * 2 * np.pi) * 0.5
        + espectral(nz + 1, nx + 1, 2.0, sem) * 0.007
    )
    m.rejilla(np.stack([X, Y, Z], -1), np.stack([X, Z], -1) / ESC["huerto"], (1, 1, 1))


def canal(m):
    """Canal tallado en una sola roca, con quiebres en ángulo recto como el de Cumbemayo, un caño y una poza. El trazo sale de plano.json; el agua la pone la web."""
    import sdf as S
    from persona_armar import solido

    q = PLANO["canal"]
    r3, r4 = Ruido3(21), Ruido3(5)
    lo, hi = vec(q["x0"], -0.10, q["z0"]), vec(q["x1"] + 0.08, q["alto"], q["z1"])
    c, h = (lo + hi) / 2, (hi - lo) / 2
    an = q["ancho"] / 2
    cam = np.array(q["camino"], float)
    px, pz, pr = q["poza"]
    cx, cy, cz = q["cano"]
    sue = q["suelo"]

    def hueco(P):
        d = S.caja(P, (px, sue - 0.055 + 0.5, pz), (pr, 0.5, pr), 0.022)
        for a, b in zip(cam[:-1], cam[1:]):
            e0, e1 = np.minimum(a, b) - an, np.maximum(a, b) + an
            d = np.minimum(
                d,
                S.caja(
                    P,
                    ((e0[0] + e1[0]) / 2, sue + 0.5, (e0[1] + e1[1]) / 2),
                    ((e1[0] - e0[0]) / 2, 0.5, (e1[1] - e0[1]) / 2),
                    0.012,
                ),
            )
        return d

    def forma(P):
        t1, t2 = r3(P, 0.26, 3), r4(P, 0.060, 3)
        d = S.caja(P, c, h, 0.040) + 0.024 * t1 + 0.0075 * t2
        d = S.resta(d, hueco(P) + 0.004 * t2 + 0.004 * t1, 0.022)
        e = S.caja(P, (cx + 0.14, cy - 0.034, cz), (0.14, 0.046, 0.078), 0.016) + 0.006 * t1 + 0.003 * t2
        e = S.resta(e, S.caja(P, (cx + 0.10, cy + 0.030, cz), (0.40, 0.042, 0.030), 0.010), 0.008)
        return S.une(d, e, 0.012)

    P, N, I = solido(forma, lo - 0.05, (hi[0] + 0.06, cy + 0.06, hi[2] + 0.05), 0.0165, 6400)
    g = P[I]
    I = I[~((g[..., 1] < -0.012).all(1) | (g[..., 0] > q["x1"] + 0.055).all(1))]
    us, I = np.unique(I, return_inverse=True)
    I = I.reshape(-1, 3)
    P, N = P[us], N[us]
    n1, n2 = r3(P + 3.1, 0.34, 3), r4(P + 1.7, 0.085, 3)
    den = suave(0.012, -0.004, hueco(P))
    agua = q["agua"]
    T = np.array([0.86, 0.88, 0.94])[None] * (1 + 0.15 * n1 + 0.10 * n2)[:, None]
    T = T + (np.array([0.84, 0.66, 0.50]) - T) * (np.clip(0.35 * n1 + 0.5 * n2 - 0.10, 0, 0.6))[:, None]
    musgo = np.clip(
        suave(0.10, 0.0, np.abs(P[:, 1] - agua - 0.035)) * den * 1.1
        + suave(0.10, 0.015, np.abs(hueco(P))) * suave(0.2, 0.7, N[:, 1]) * 0.8
        + suave(0.10, 0.0, P[:, 1]) * 0.55,
        0,
        1,
    ) * np.clip(0.30 + 1.2 * n2 + 0.5 * n1, 0, 1)
    T = T + (np.array([0.40, 0.54, 0.24]) - T) * (0.80 * musgo)[:, None]
    moj = den * suave(agua + 0.030, agua + 0.004, P[:, 1])
    T = T * (1 - 0.52 * moj)[:, None]
    ca = suave(0.05, 0.0, np.abs(P[:, 2] - cz)) * (P[:, 0] < cx + 0.06) * (P[:, 1] > sue + 0.05) * (P[:, 0] > cx - 0.03)
    T = T * (1 - 0.40 * ca)[:, None]
    return int(m.suelta(P, N, I, np.clip(T, 0.02, 1))), len(I)


def jardinera():
    """La tierra de la jardinera, con sus bultos: X, Y y Z por filas."""
    j = PLANO["jardin"]
    X, Z = np.meshgrid(np.linspace(j["x0"] + 0.1, j["x1"] - 0.1, 27), np.linspace(j["z1"], j["z0"] + 0.1, 9))
    return X, j["alto"] - 0.07 + espectral(9, 27, 2.4, 3) * 0.018, Z


def plantados(medida):
    """A qué altura va el pie de cada adorno. Una maceta enterrada queda con el borde justo debajo de la tierra que la
    rodea, también donde esta baja. medida(planta) -> (radio, alto de la maceta)."""
    X, Y, Z = jardinera()
    t = np.linspace(0, 2 * np.pi, 48, endpoint=False)
    sal = []
    for a in PLANO["decoracion"]:
        y = a.get("y")
        if y is None:
            r, alto = medida(a["planta"])
            r *= a["escala"] * 1.05
            m = next((q for q in PLANO["macetones"] if np.hypot(q["x"] - a["x"], q["z"] - a["z"]) < 0.01), None)
            if m:
                suelo = m["radio"] * 1.5 - 0.06 + 0.02 * (1 - min(1, r / m["radio"]))
            else:
                q = np.array([[r], [r * 0.9]])
                f = (Z[0, 0] - a["z"] - q * np.sin(t)) / (Z[0, 0] - Z[-1, 0]) * (len(Y) - 1)
                c = (a["x"] + q * np.cos(t) - X[0, 0]) / (X[0, -1] - X[0, 0]) * (Y.shape[1] - 1)
                suelo = map_coordinates(Y, [f, c], order=1, mode="nearest").min()
            y = suelo - alto * a["escala"] - 0.007
        sal.append(round(float(y), 4))
    return sal


def construir():
    ca = Cartas()
    G = {k: MallaLuz(ca, e, PESO[k]) for k, e in ESC.items()}
    r = azar(5)
    S = PLANO["sala"]
    x0, x1, z0, z1 = S["x0"], S["x1"], S["z0"], S["z1"]
    zo, al, cu, tr, pu = S["zocalo"], S["alero"], S["cumbrera"], S["tramo"], S["puerta"]
    la, gr, ma, ce, me, ti, pi, te = (
        G[k] for k in ("ladrillo", "grava", "madera", "cemento", "metal", "huerto", "pirca", "tela")
    )
    vid = Malla()
    rot = Malla()
    nota = {}
    # piso
    la.plano((x0, 0, z1), (x1 - x0, 0, 0), (0, 0, z0 - z1), 28, 13)

    def cama(cx, cz, w, f):
        gr.plano((cx - w / 2, 0.035, cz + f / 2), (w, 0, 0), (0, 0, -f), 2, 1, desf=r.random(2))
        for c, t in (
            ((cx, 0.03, cz - f / 2), (w + 0.08, 0.07, 0.08)),
            ((cx, 0.03, cz + f / 2), (w + 0.08, 0.07, 0.08)),
            ((cx - w / 2, 0.03, cz), (0.08, 0.07, f - 0.08)),
            ((cx + w / 2, 0.03, cz), (0.08, 0.07, f - 0.08)),
        ):
            ce.caja(c, t, 0.008, caras="xXYzZ")

    def tarima(cx, cz, w, f, y, an=0.088, hu=0.017, gros=0.024, prof=0.0, tono=(1, 1, 1)):
        n = int((f + hu) / (an + hu))
        paso = (f - an) / max(1, n - 1)
        for i in range(n):
            k = r.uniform(0.86, 1.06)
            ma.caja(
                (
                    cx + r.uniform(-0.004, 0.004),
                    y - gros / 2 + r.uniform(-0.0012, 0.0012),
                    cz - f / 2 + an / 2 + i * paso,
                ),
                (w, gros, an),
                0.0035,
                np.array(tono) * k * np.array([1, r.uniform(0.97, 1.01), r.uniform(0.94, 1.02)]),
                0,
                pesos={"y": 0.45},
            )

    def banco(m):
        cx, cz, w, f, h = m["x"], m["z"], m["ancho"], m["fondo"], m["alto"]
        cama(cx, cz, w + 0.06, f + 0.02)
        tarima(cx, cz, w, f, h)
        q = 0.04
        y = h - 0.024 - q / 2
        np_ = max(2, round(w / 1.5) + 1)
        xs = np.linspace(cx - w / 2 + 0.10, cx + w / 2 - 0.10, np_)
        for s in (-1, 1):
            me.caja((cx, y, cz + s * (f / 2 - 0.06)), (w - 0.12, q, q), 0.004, GRIS)
            me.caja((cx, 0.235, cz + s * (f / 2 - 0.14)), (w - 0.2, 0.03, 0.03), 0.004, GRIS)
        for x in xs:
            me.caja((x, y - 0.001, cz), (q, q, f - 0.16), 0.004, GRIS)
            me.caja((x, 0.235, cz), (0.03, 0.03, f - 0.30), 0.004, GRIS)
            for s in (-1, 1):
                me.caja((x, (y - q / 2) / 2 + 0.02, cz + s * (f / 2 - 0.06)), (q, y - q / 2 - 0.04, q), 0.004, GRIS)
                ce.caja((x, 0.038, cz + s * (f / 2 - 0.06)), (0.10, 0.02, 0.10), 0.004)
        tarima(cx, cz, w - 0.24, f - 0.34, 0.272, 0.088, 0.045, 0.020, tono=(0.92, 0.90, 0.88))

    for m in PLANO["mesas"]:
        banco(m)
    # muros bajos con remate
    e = 0.16
    for z, s in ((z0, 1), (z1, -1)):
        ce.caja(
            ((x0 + x1) / 2, zo / 2, z - s * e / 2 + s * 0.08), (x1 - x0 + 0.2, zo, e), 0.006, (1, 1, 1), caras="yYzZ"
        )
        ce.caja(((x0 + x1) / 2, zo + 0.02, z + s * 0.02), (x1 - x0 + 0.2, 0.05, 0.24), 0.010, (0.93, 0.93, 0.92))
    for x, s in ((x0, 1), (x1, -1)):
        for a, b in ((z0, -pu - 0.08), (pu + 0.08, z1)) if x < 0 else ((z0, z1),):
            ce.caja((x, zo / 2, (a + b) / 2), (e, zo, b - a), 0.006, caras="xXYzZ")
            ce.caja((x + s * 0.02, zo + 0.02, (a + b) / 2), (0.24, 0.05, b - a), 0.010, (0.93, 0.93, 0.92))
    # armazón
    yp = lambda z: cu - (cu - al) * abs(z) / z1
    xs = np.arange(x0, x1 + 0.01, tr)
    zc = z1 - 0.06
    for i, x in enumerate(xs):
        for s in (-1, 1):
            me.caja((x, (zo + al) / 2, s * zc), (0.07, al - zo, 0.07), 0.006, BLANCO)
            me.viga((x, al - 0.02, s * (z1 - 0.03)), (x, cu - 0.04, 0), 0.05, 0.10, BLANCO, 0.006)
            if i % 2 == 0:
                me.viga((x, al, s * 2.4), (x, yp(3.9) - 0.08, s * 3.9), 0.035, 0.035, BLANCO)
                me.viga((x, al, s * 2.4), (x, yp(1.1) - 0.08, s * 1.1), 0.035, 0.035, BLANCO)
        if i % 2 == 0:
            me.viga((x, al, -zc), (x, al, zc), 0.045, 0.07, BLANCO, 0.005)
            me.caja((x, (al + cu) / 2, 0), (0.045, cu - al - 0.1, 0.045), 0.004, BLANCO)
    for s in (-1, 1):
        for t in (0.25, 0.5, 0.75):
            z = s * z1 * (1 - t)
            me.caja(((x0 + x1) / 2, yp(z) - 0.01, z), (x1 - x0, 0.045, 0.05), 0.004, BLANCO)
        me.caja(((x0 + x1) / 2, al - 0.02, s * zc), (x1 - x0, 0.09, 0.09), 0.006, BLANCO)
        me.caja(((x0 + x1) / 2, 1.92, s * (z1 - 0.05)), (x1 - x0, 0.04, 0.05), 0.004, BLANCO)
        for x in xs[:-1] + tr / 2:
            me.caja((x, (zo + al) / 2, s * (z1 - 0.04)), (0.035, al - zo, 0.04), 0.003, BLANCO, caras="xXzZ")
            me.viga((x, al, s * (z1 - 0.02)), (x, cu - 0.02, 0), 0.03, 0.04, BLANCO, 0.003)
    me.caja(((x0 + x1) / 2, cu - 0.03, 0), (x1 - x0, 0.12, 0.08), 0.008, BLANCO)
    for x, s in ((x0, 1), (x1, -1)):
        for z in np.arange(-5.2, 5.21, 1.3):
            if x < 0 and abs(z) < pu + 0.05:
                me.caja((x + s * 0.04, (2.36 + yp(z)) / 2, z), (0.04, yp(z) - 2.36, 0.035), 0.003, BLANCO, caras="xXzZ")
                continue
            me.caja((x + s * 0.04, (zo + yp(z)) / 2, z), (0.045, yp(z) - zo, 0.04), 0.003, BLANCO, caras="xXzZ")
        me.caja((x + s * 0.04, al, 0), (0.06, 0.07, z1 * 2 - 0.1), 0.004, BLANCO)
        for a, b in ((-zc, -pu - 0.1), (pu + 0.1, zc)) if x < 0 else ((-zc, zc),):
            me.caja((x + s * 0.04, 1.92, (a + b) / 2), (0.05, 0.04, b - a), 0.004, BLANCO)
    # puerta doble
    for s in (-1, 1):
        me.caja((x0 + 0.03, 1.18, s * (pu + 0.05)), (0.12, 2.36, 0.10), 0.006, NEGRO)
        a = s * pu / 2
        for z in (s * 0.035, s * (pu - 0.04)):
            me.caja((x0 + 0.03, 1.14, z), (0.05, 2.24, 0.07), 0.005, NEGRO)
        for y, h in ((0.12, 0.22), (1.05, 0.07), (2.22, 0.09)):
            me.caja((x0 + 0.03, y, a), (0.05, h, pu - 0.1), 0.005, NEGRO)
        tubo(me, [(x0 + 0.12, 0.92, s * 0.10), (x0 + 0.12, 1.28, s * 0.10)], 0.013, 10, (0, 0, 0.1, 0.3), GRIS, True)
        for y in (0.95, 1.25):
            tubo(me, [(x0 + 0.05, y, s * 0.10), (x0 + 0.12, y, s * 0.10)], 0.008, 8, (0, 0, 0.1, 0.1), GRIS)
    me.caja((x0 + 0.03, 2.31, 0), (0.12, 0.10, pu * 2 + 0.2), 0.006, NEGRO)

    # vidrio: uv0 = suciedad en metros/2.4
    def vidrio(P):
        P = np.asarray(P, float)
        vid.rejilla(P, np.stack([(P[..., 0] + P[..., 2]) / 2.4, P[..., 1] / 2.4], -1), (1, 1, 1))

    X = np.linspace(x0, x1, 15)
    Y = np.linspace(zo, al, 4)
    vidrio(np.stack(np.broadcast_arrays(X[None], Y[:, None], z0), -1))
    vidrio(np.stack(np.broadcast_arrays(X[::-1][None], Y[:, None], z1), -1))
    for s in (-1, 1):
        t = np.linspace(0, 1, 6)[:, None]
        P = np.stack(np.broadcast_arrays((X if s < 0 else X[::-1])[None], al + (cu - al) * t, s * z1 * (1 - t)), -1)
        vid.rejilla(P, np.stack([P[..., 0] / 2.4, (t * 6.8 / 2.4) + 0 * P[..., 0]], -1), (1, 1, 1))
    Z = np.linspace(z0, z1, 11)
    for x, s in ((x0, 1), (x1, -1)):
        zz = Z if s < 0 else Z[::-1]
        top = np.array([yp(q) for q in zz])
        t = np.linspace(0, 1, 5)[:, None]
        base = 0.02 if x < 0 else zo
        vidrio(np.stack(np.broadcast_arrays(x - s * 0.0, base + (top[None] - base) * t, zz[None]), -1))
    # riego y ganchos
    for z in (-5.65, -2.2, 2.2, 5.65):
        tubo(me, [(x0 + 0.1, 2.78, z), (x1 - 3.2, 2.78, z)], 0.013, 8, (0, 0, 20, 0.1), NEGRO, True)
        for x in np.arange(x0 + 1.1, x1 - 3.4, 2.2):
            tubo(me, [(x, 2.78, z), (x, al - 0.02 if abs(z) < 6 else 3.0, z)], 0.003, 4, (0, 0, 0.3, 0.05), GRIS)
            torno(me, [[(0.004, 2.72), (0.016, 2.735), (0.010, 2.77)]], 8, (0, 0, 0.1, 0.1), NEGRO, (x + 1.1, 0, z))
    for c in PLANO["colgantes"]:
        y = c["y"] + (0.15 if "potus" in c["planta"] else 0.16)
        for k in range(3):
            a = k * 2.0944 + 0.4
            tubo(
                me,
                [(c["x"] + 0.112 * np.cos(a), y - 0.01, c["z"] + 0.112 * np.sin(a)), (c["x"], y + 0.34, c["z"])],
                0.0016,
                3,
                (0, 0, 0.4, 0.02),
                GRIS,
            )
        tubo(me, [(c["x"], y + 0.33, c["z"]), (c["x"], 2.785, c["z"])], 0.0024, 4, (0, 0, 0.3, 0.02), GRIS)
    # caja (mostrador)
    c = PLANO["caja"]
    cx, cz, w, f, h = c["x"], c["z"], c["ancho"], c["fondo"], c["alto"]
    n = 17
    for i in range(n):
        ma.caja(
            (cx - w / 2 + 0.05 + i * (w - 0.1) / (n - 1), h / 2 - 0.02, cz - f / 2 + 0.012),
            (0.132, h - 0.10, 0.022),
            0.003,
            np.array(OSC) * r.uniform(0.88, 1.1),
            1,
            "xXyYz",
        )
    for s in (-1, 1):
        for i in range(5):
            ma.caja(
                (cx + s * (w / 2 - 0.012), h / 2 - 0.02, cz - f / 2 + 0.10 + i * 0.137),
                (0.022, h - 0.10, 0.132),
                0.003,
                np.array(OSC) * r.uniform(0.88, 1.1),
                1,
                "xXyYzZ",
            )
    me.caja((cx, 0.05, cz), (w - 0.08, 0.10, f - 0.10), 0.003, NEGRO)
    ce.caja((cx, h - 0.025, cz), (w + 0.10, 0.05, f + 0.10), 0.010, (0.96, 0.96, 0.94))
    me.caja((cx + 0.55, h + 0.008, cz + 0.02), (0.20, 0.016, 0.16), 0.004, NEGRO)
    me.viga((cx + 0.55, h + 0.01, cz + 0.05), (cx + 0.55, h + 0.16, cz + 0.10), 0.03, 0.012, GRIS)
    M = (
        np.array([[1, 0, 0], [0, np.cos(0.45), -np.sin(0.45)], [0, np.sin(0.45), np.cos(0.45)]]) @ np.diag([1.0, 1, 1]),
        vec(cx + 0.55, h + 0.215, cz + 0.08),
    )
    me.caja((0, 0, 0), (0.30, 0.20, 0.014), 0.005, NEGRO, M=M)
    ma.caja((cx - 0.72, h + 0.05, cz + 0.08), (0.34, 0.10, 0.24), 0.003, (1, 0.96, 0.9), 0)
    # mesa de trasplante con panel de herramientas
    t = PLANO["trasplante"]
    cx, cz, w, f, h = t["x"], t["z"], t["ancho"], t["fondo"], t["alto"]
    tarima(cx, cz, w, f, h, 0.128, 0.004, 0.034)
    for sx in (-1, 1):
        for sz in (-1, 1):
            ma.caja(
                (cx + sx * (w / 2 - 0.07), (h - 0.034) / 2, cz + sz * (f / 2 - 0.07)),
                (0.08, h - 0.034, 0.08),
                0.005,
                OSC,
                1,
            )
        ma.caja((cx + sx * (w / 2 - 0.07), h + 0.43, cz - f / 2 + 0.04), (0.06, 0.86, 0.05), 0.004, OSC, 1)
    for i in range(6):
        ma.caja(
            (cx, h + 0.10 + i * 0.135, cz - f / 2 + 0.075),
            (w - 0.06, 0.128, 0.018),
            0.003,
            np.array((0.92, 0.86, 0.78)) * r.uniform(0.9, 1.06),
            0,
        )
    ma.caja((cx, h - 0.13, cz + f / 2 - 0.05), (w - 0.22, 0.12, 0.03), 0.004, OSC, 0)
    ma.caja((cx, h + 0.90, cz - f / 2 + 0.13), (w, 0.03, 0.20), 0.004, OSC, 0)
    for i, (dx, tipo) in enumerate(
        ((-0.95, "pala"), (-0.68, "rastrillo"), (-0.42, "pala"), (0.35, "tijera"), (0.62, "pala"))
    ):
        X_ = cx + dx
        y = h + 0.70
        z = cz - f / 2 + 0.10
        tubo(ma, [(X_, y, z), (X_, y - 0.13, z)], [0.013, 0.011], 8, (0, 0, 0.1, 0.2), (0.75, 0.52, 0.34), True)
        tubo(me, [(X_, y - 0.13, z), (X_, y - 0.22, z)], 0.005, 6, (0, 0, 0.1, 0.1), GRIS)
        if tipo == "pala":
            hoja(
                me,
                vec(X_, y - 0.20, z),
                np.pi / 2,
                -1.45,
                0.17,
                0.075,
                (0, 0, 0.2, 0.2),
                GRIS,
                "ovada",
                -0.1,
                -0.4,
                0,
                1,
                6,
                2,
            )
        else:
            for k in (-1, 0, 1):
                tubo(
                    me,
                    [(X_, y - 0.20, z), (X_ + k * 0.022, y - 0.235, z), (X_ + k * 0.024, y - 0.32, z + 0.012)],
                    [0.004, 0.0036, 0.0015],
                    5,
                    (0, 0, 0.1, 0.1),
                    GRIS,
                )
    # jardinera junto al muro del sol
    j = PLANO["jardin"]
    a, b, c0, c1, h = j["x0"], j["x1"], j["z0"], j["z1"], j["alto"]
    de = (0.31, 0.12)  # el mismo dibujo en los tres muros, sin corte donde se tocan
    la.caja(((a + b) / 2, h / 2, c0 + 0.06), (b - a, h, 0.12), 0.006, caras="xXzZ", desf=de)
    for x, s in ((a, 1), (b, -1)):
        la.caja((x + s * 0.06, h / 2, (c0 + c1) / 2 + 0.06), (0.12, h, c1 - c0 - 0.12), 0.006, caras="xX", desf=de)
        # la arista biselada del otro muro dejaría ver por dentro: una tira la cubre, con la luz de la cara de al lado
        z, y = np.array([[c0 + 0.114, c0 + 0.12, c0 + 0.12, c0 + 0.114], [0, 0, h, h]])
        la.agrega(
            np.stack([np.full(4, x), y, z], 1),
            np.stack([z, y], 1) / ESC["ladrillo"] + de,
            (1, 1, 1),
            [[0, 1, 2], [0, 2, 3]] if s > 0 else [[0, 2, 1], [0, 3, 2]],
            np.tile((-s, 0, 0), (4, 1)),
            (len(ca.m) - (2 if s > 0 else 1), np.array([[0, 0], [0, 0], [0, 1], [0, 1]])),
        )
        ce.caja((x + s * 0.06, h + 0.02, (c0 + c1) / 2 + 0.075), (0.18, 0.045, c1 - c0 - 0.15), 0.010)
    ce.caja(((a + b) / 2, h + 0.02, c0 + 0.06), (b - a + 0.06, 0.045, 0.18), 0.010)
    X, Y, Z = jardinera()
    ti.rejilla(np.stack([X, Y, Z], -1), np.stack([X, Z], -1) / ESC["huerto"], (1, 1, 1))
    # andenes: tres muros de piedra que retienen la tierra
    A = PLANO["andenes"]
    gr_, zz, mu, fo, ba = A["gradas"], A["z"], A["muro"], A["fondo"], A["bancal"]
    tx = os.environ.get("TEX", os.path.join(AQ, "..", "..", "trabajo", "tex"))
    im = (
        np.asarray(Image.open(f"{tx}/suelo_pirca_albedo.png"))[..., 3].astype(float)
        / 255
        * json.load(open(f"{tx}/suelo_pirca.json"))["relieve"]
    )
    im = im[::4, ::4]
    im = gaussian_filter(im, 7, mode="wrap")
    im = im - np.percentile(im, 62)
    for i, g in enumerate(gr_):
        cam, nor = recodo(g["x"], gr_[i + 1]["x"] + 0.12 if i < 2 else fo, zz, 0.24)
        sig = gr_[i - 1]["alto"] - 0.09 if i else 0
        base = np.where((nor[:, 0] < -0.999) & (np.abs(cam[:, 1]) < zz - 0.3), sig, 0.0)
        muro(pi, cam, nor, base, g["alto"], im, mu, v0=0.37 * i)
        xa, xb, y = g["x"] + mu - 0.02, (gr_[i + 1]["x"] + 0.05 if i < 2 else fo - 0.16), g["alto"] - 0.05
        for z0_, z1_ in (
            ((-zz + mu - 0.02, -ba["z"]), (ba["z"], zz - mu + 0.02)) if i == 0 else ((-zz + mu - 0.02, zz - mu + 0.02),)
        ):
            surcos(ti, xa, xb, z0_, z1_, y, 30 + i + int(z0_ > 0))
    cam, nor = recodo(fo - 0.2, fo, zz, 0.08)
    muro(pi, cam, nor, gr_[2]["alto"] - 0.1, gr_[2]["alto"] + 0.16, im, 0.17, 0, 0.5, 0.8)  # pretil del fondo
    for z in (-ba["z"], ba["z"]):  # hilera de piedras que separa el bancal
        w = (ba["x1"] - ba["x0"]) / 5.6
        x = ba["x0"] + 0.01
        i = 0
        while x < ba["x1"] - 0.05:
            s = w * r.uniform(0.8, 1.25)
            piedra(
                ce,
                (x + s / 2, ba["y"] + r.uniform(0.006, 0.022), z + r.normal(0, 0.010)),
                (s * 0.55, s * r.uniform(0.30, 0.40), s * r.uniform(0.38, 0.50)),
                r.normal(0, 0.30),
                60 + i + int(z > 0) * 9,
                np.array(
                    [(0.62, 0.56, 0.48), (0.50, 0.47, 0.44), (0.70, 0.60, 0.50), (0.44, 0.42, 0.41)][r.integers(4)]
                )
                * r.uniform(0.88, 1.1),
                (0.86, 0.92),
            )
            x += s
            i += 1
    cn = PLANO["canal"]
    nota["canal"] = canal(G["roca"])
    for z in A["escalones"]:  # sarunas: lajas salientes para subir de un andén a otro
        for i, g in enumerate(gr_):
            if i == 0 and cn["z0"] - 0.2 < z < cn["z1"]:
                continue  # ahí se sube por la roca del canal
            y0 = gr_[i - 1]["alto"] if i else 0
            k = 2
            for q in range(k):
                piedra(
                    ce,
                    (
                        g["x"] - 0.07,
                        y0 + (g["alto"] - y0) * (q + 0.62) / (k + 0.3),
                        z + (q - 0.5) * 0.30 * (1 if z < 0 else -1),
                    ),
                    (0.17, 0.042, 0.15),
                    r.normal(0, 0.08),
                    90 + i * 5 + q,
                    (0.60, 0.56, 0.50),
                )
    X, Z = np.meshgrid(np.linspace(ba["x0"], ba["x1"], 9), np.linspace(ba["z"], -ba["z"], 27))
    G["bancal"].rejilla(np.stack([X, 0 * X + ba["y"], Z], -1), np.stack([X, Z], -1) / ESC["bancal"], (1, 1, 1))
    # chakana de losas en el piso
    k = PLANO["chakana"]
    p = k["paso"]
    for i in range(-3, 4):
        for q in range(-3, 4):
            if max(abs(i), abs(q)) == 3 and min(abs(i), abs(q)) > 1 or (abs(i), abs(q)) in ((2, 3), (3, 2)):
                continue
            n = max(abs(i), abs(q))
            t = np.array(
                [(0.40, 0.37, 0.36), (0.92, 0.84, 0.70), (0.74, 0.40, 0.30), (0.92, 0.84, 0.70)][n]
            ) * r.uniform(0.90, 1.06)
            ce.caja((k["x"] + i * p, 0.002, k["z"] + q * p), (p - 0.010, 0.014, p - 0.010), 0.003, t, caras="xXYzZ")
    # manta del puesto y cuerdas de la ristra
    for m in PLANO["mesas"]:
        if "manta" not in m:
            continue
        P = np.load(os.path.join(tx, "..", "entorno", "manta.npy")).astype(float)
        f_, c_ = P.shape[:2]
        P = P + vec(m["x"], 0, m["z"])
        U, V = np.meshgrid(np.arange(c_) * 0.045 / 0.81, np.arange(f_) * 0.045 / 0.84)
        UV = np.stack([U, V], -1)
        te.rejilla(P, UV, (1, 1, 1), invertir=True)
        N = unit(np.cross(np.gradient(P, axis=0), np.gradient(P, axis=1)))
        R = P - N * np.sign(N[f_ // 3, c_ // 2, 1]) * 0.0018
        for f, c in np.s_[:, :9], np.s_[:, -9:], np.s_[23:, 8:-8]:  # el revés, donde la tela cuelga y la punta se dobla
            te.rejilla(R[f, c], UV[f, c], (0.84, 0.84, 0.84))
        for f, c, f1, c1 in (
            (slice(None), 0, slice(None), 1),
            (slice(None), -1, slice(None), -2),
            (-1, slice(None), -2, slice(None)),
        ):
            A, B = P[f, c], R[f, c]  # dobladillo
            fuera = np.cross(A[1] - A[0], B[0] - A[0]) @ (A[0] - P[f1, c1][0])
            te.rejilla(np.stack([A, B]), np.stack([UV[f, c]] * 2), (0.92, 0.92, 0.92), invertir=fuera < 0)
    for n, _v, x, y, z, *_r in ristra():
        tubo(
            me,
            [(x, y + (0.05 if n[0] == "a" else 0.13), z), (x, 1.93, z)],
            0.0022,
            4,
            (0, 0, 0.1, 0.02),
            (0.62, 0.50, 0.34),
        )
    for q in PLANO["macetones"]:
        R, H = q["radio"], q["radio"] * 1.5
        torno(
            ce,
            [
                [(R * 0.72, 0), (R * 0.78, 0.02), (R * 0.97, H - 0.06)],
                [
                    (R * 0.97, H - 0.06),
                    (R * 1.02, H - 0.05),
                    (R * 1.03, H - 0.01),
                    (R * 1.0, H),
                    (R * 0.90, H),
                    (R * 0.88, H - 0.02),
                    (R * 0.86, H - 0.07),
                ],
            ],
            32,
            (0, 0, 2 * np.pi * R / 1.6, 1.0),
            (0.80, 0.82, 0.80),
            (q["x"], 0, q["z"]),
            alrededor="u",
        )
        th = np.linspace(0, 2 * np.pi, 25)
        rr = np.linspace(0, R * 0.87, 4)[:, None]
        P = np.stack(
            np.broadcast_arrays(q["x"] + rr * np.cos(th), H - 0.06 + 0.02 * (1 - rr / R), q["z"] + rr * np.sin(th)), -1
        )
        ti.rejilla(P, P[..., [0, 2]] / ESC["huerto"], (1, 1, 1))
    # carteles colgados y etiquetas de precio (uv = celda del rótulo)
    celdas = {"productos": [p["producto"] for p in PLANO["puestos"]], "zonas": [k["zona"] for k in PLANO["carteles"]]}
    ZY = -(-len(celdas["productos"]) // 4) * 128
    CAN = (1024, ZY + -(-len(celdas["zonas"]) // 2) * 128)

    def rotulo(o, u, v, n, rect_):
        P = np.array([o, np.add(o, u), np.add(np.add(o, u), v), np.add(o, v)])
        x, y, w_, h_ = rect_
        T = np.array([[x, y + h_], [x + w_, y + h_], [x + w_, y], [x, y]], float) / CAN
        rot.agrega(P, T, (1, 1, 1), [[0, 1, 2], [0, 2, 3]], np.tile(n, (4, 1)))

    for k in PLANO["carteles"]:
        AN_ = k.get("ancho", 1.16)
        AL_ = AN_ / 4
        i = celdas["zonas"].index(k["zona"])
        cel = (i % 2 * 512, ZY + i // 2 * 128, 512, 128)
        D = dict(o=((0, 0, 1), (-1, 0, 0)), n=((-1, 0, 0), (0, 0, -1)), s=((1, 0, 0), (0, 0, 1)))[k["mira"]]
        u, n = np.array(D[0], float), np.array(D[1], float)
        c = vec(k["x"], k["y"], k["z"])
        gr2 = 0.026 if AN_ > 1 else 0.016
        ma.caja(
            c, np.abs(u) * AN_ + np.abs(n) * gr2 + vec(0, AL_, 0), 0.004, (0.42, 0.34, 0.27), int(np.argmax(np.abs(u)))
        )
        rotulo(
            c - u * AN_ / 2 * 0.985 - vec(0, AL_ / 2 * 0.96, 0) + n * (gr2 / 2 + 0.0015),
            u * AN_ * 0.985,
            vec(0, AL_ * 0.96, 0),
            n,
            cel,
        )
        if k.get("fijo"):
            continue
        if k["mira"] == "o":
            rotulo(
                c + u * AN_ / 2 * 0.985 - vec(0, AL_ / 2 * 0.96, 0) - n * 0.0145,
                -u * AN_ * 0.985,
                vec(0, AL_ * 0.96, 0),
                -n,
                cel,
            )
            for s in (-1, 1):
                p = c + u * s * 0.46
                tubo(me, [p + vec(0, AL_ / 2, 0), (p[0], al - 0.03, p[2])], 0.003, 4, (0, 0, 0.4, 0.02), GRIS)
        else:
            for s in (-1, 1):
                p = c + u * s * 0.46 - n * 0.02
                me.viga(p + vec(0, 0.10, 0), p + vec(0, 0.10, 0) - n * 0.16, 0.03, 0.02, NEGRO)
    for p in PLANO["puestos"]:
        m = next(q for q in PLANO["mesas"] if q["id"] == p["mesa"])
        i = celdas["productos"].index(p["producto"])
        cel = (i % 4 * 256, i // 4 * 128, 256, 128)
        for fr in m["frentes"]:
            s = 1 if fr == "s" else -1
            u = vec(s, 0, 0)
            inc = 0.42
            n = vec(0, np.sin(inc), s * np.cos(inc))
            v = vec(0, np.cos(inc), -s * np.sin(inc))
            c = vec(
                m["x"] + p["dx"],
                m["alto"] + 0.045 + m.get("manta", 0),
                m["z"] + s * (m["fondo"] / 2 + 0.012 + m.get("manta", 0) * 2),
            )
            M = (np.stack([u, v, n], 1), c)
            me.caja((0, 0, 0), (0.245, 0.125, 0.006), 0.002, (0.12, 0.13, 0.12), M=M)
            rotulo(c - u * 0.1185 - v * 0.0585 + n * 0.0036, u * 0.237, v * 0.117, n, cel)
            me.caja((c[0], m["alto"] - 0.012, c[2] - s * 0.008), (0.03, 0.06, 0.012), 0.002, GRIS)
    nota["rotulos"] = celdas
    d = ca.empaquetar(2048)
    nota["densidad"] = round(d, 1)
    nota["cartas"] = len(ca.m)
    return {k: v.final() for k, v in G.items()}, vid.datos(), rot.datos(), nota


if __name__ == "__main__":
    G, vid, rot, nota = construir()
    for k, v in G.items():
        print(f"{k:10} tri {len(v[4]):6} vert {len(v[0]):6}")
    print("siembra", len(siembra()), "ristra", len(ristra()))
    print(
        "vidrio",
        len(vid[4]),
        "rotulos",
        len(rot[4]),
        "densidad px/m",
        nota["densidad"],
        "cartas",
        nota["cartas"],
        nota["rotulos"]["zonas"],
    )
