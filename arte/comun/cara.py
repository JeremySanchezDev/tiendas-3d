"""Pinta una cara: piel, labios, cejas, barba y el nacimiento del pelo. Todo se decide en las coordenadas de la malla base (decímetros, x a los lados, y arriba, z hacia delante),
donde los rasgos de cualquier persona caen en el mismo sitio, así que una sola receta sirve para todas las caras."""

import numpy as np
from scipy.spatial import cKDTree
from ruido import suave, azar

C_ = lambda *c: np.array(c, float) / 255
mez = lambda a, b, t: a + (b - a) * np.clip(t, 0, 1)[..., None]
linea = lambda d, w: np.clip(1 - np.abs(d) / w, 0, 1)
bola = lambda P, c, r: np.exp(-(((P - np.array(c, float)) / np.array(r, float)) ** 2).sum(-1))
unit = lambda v: v / (np.linalg.norm(v, axis=-1, keepdims=True) + 1e-12)

# ───────── nacimiento del pelo
CEN = np.array([0, 7.35, 0.45])
CORONA = unit(np.array([0, 1, -0.35]))
FRENTE = unit(np.array([0, 0, 1.0]) - CORONA * CORONA[2])


def plano(P, cen=CEN, eje=CORONA, frente=FRENTE):
    """Abre la cabeza como un mapa con la coronilla en el centro."""
    d = unit(P - cen)
    t = np.arccos(np.clip(d @ eje, -1, 1))
    lado = np.cross(eje, frente)
    a, b = d @ lado, d @ frente
    r = np.hypot(a, b) + 1e-9
    return np.stack([t * a / r, t * b / r], -1)


class Nacimiento:
    """Línea del pelo: puntos del lado derecho, de la frente a la nuca. Al llamarla da la distancia en decímetros, positiva donde hay pelo."""

    def __init__(self, puntos, nuca=6.62):
        self.nuca = nuca
        from scipy.interpolate import PchipInterpolator

        P = np.array(puntos, float)
        P = np.concatenate([P, P[-2:0:-1] * (-1, 1, 1), P[:1]])
        Q = plano(P)
        s = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(Q, axis=0), axis=1))])
        t = np.linspace(0, s[-1], 420)
        self.q = np.stack([PchipInterpolator(s, Q[:, k])(t) for k in (0, 1)], -1)[:-1]
        self.a = cKDTree(self.q)

    def __call__(self, P):
        x = plano(P)
        d, _ = self.a.query(x)
        q = self.q
        r = np.roll(q, -1, 0)
        dentro = np.zeros(len(x), bool)
        for a, b in zip(q, r):
            c = (a[1] > x[:, 1]) != (b[1] > x[:, 1])
            if c.any():
                dentro ^= c & (x[:, 0] < (b[0] - a[0]) * (x[:, 1] - a[1]) / (b[1] - a[1] + 1e-12) + a[0])
        return np.where(dentro, d, -d) * 0.95 - 1.4 * np.clip(self.nuca - P[:, 1], 0, 1)


LINEAS = dict(
    mujer=[
        (0, 7.985, 1.36),
        (0.16, 8.01, 1.33),
        (0.34, 7.985, 1.24),
        (0.49, 7.88, 1.12),
        (0.58, 7.72, 1.04),
        (0.63, 7.53, 0.98),
        (0.66, 7.36, 0.90),
        (0.685, 7.20, 0.84),
        (0.70, 7.12, 0.77),
        (0.71, 7.25, 0.70),
        (0.715, 7.40, 0.58),
        (0.70, 7.38, 0.36),
        (0.66, 7.16, 0.24),
        (0.58, 6.98, 0.14),
        (0.42, 6.80, 0.0),
        (0.22, 6.72, -0.10),
        (0.09, 6.66, -0.13),
        (0, 6.64, -0.14),
    ],
    hombre=[
        (0, 7.99, 1.36),
        (0.15, 8.02, 1.33),
        (0.30, 8.05, 1.25),
        (0.43, 8.04, 1.12),
        (0.515, 7.90, 1.08),
        (0.565, 7.73, 1.06),
        (0.61, 7.55, 1.02),
        (0.655, 7.44, 0.96),
        (0.68, 7.24, 0.92),
        (0.695, 7.02, 0.86),
        (0.70, 7.00, 0.72),
        (0.71, 7.22, 0.69),
        (0.715, 7.40, 0.58),
        (0.70, 7.38, 0.36),
        (0.66, 7.16, 0.24),
        (0.60, 6.92, 0.15),
        (0.47, 6.72, 0.03),
        (0.26, 6.62, -0.06),
        (0, 6.60, -0.09),
    ],
)


def flujo(B, hacia, esc=0.09):
    """Coordenadas que siguen al pelo: dos dan la vuelta alrededor del punto hacia donde se peina y la tercera corre a lo largo de la hebra. En metros."""
    e = unit(np.array(hacia, float) - CEN)
    f = unit(np.array([1.0, 0, 0]) - e * e[0])
    g = np.cross(e, f)
    d = unit(B - CEN)
    t = np.arccos(np.clip(d @ e, -1, 1))
    a, b = d @ f, d @ g
    r = np.hypot(a, b) + 1e-9
    return np.stack([a / r * esc, b / r * esc, t * 0.095], -1)


# ───────── cejas y pestañas a trazos
def trazos(X, curvas, radio, aa):
    """Cuánto tapan unas líneas finas que se afilan. X: puntos 2D; curvas: (n, k, 2)."""
    n, k, _ = curvas.shape
    m = 10
    t = np.linspace(0, k - 1, m)
    i = np.minimum(t.astype(int), k - 2)
    f = (t - i)[None, :, None]
    Q = (curvas[:, i] * (1 - f) + curvas[:, i + 1] * f).reshape(-1, 2)
    s = np.tile(np.linspace(0, 1, m), n)
    r = np.repeat(np.broadcast_to(radio, n), m) * np.clip(1.15 - s**1.6, 0.12, 1)
    d, j = cKDTree(Q).query(X, k=3, distance_upper_bound=float(np.max(radio)) + aa * 3)
    c = np.zeros(len(X))
    for q in range(3):
        v = np.isfinite(d[:, q])
        c[v] = np.maximum(c[v], suave(r[j[v, q]] + aa, r[j[v, q]] - aa * 0.6, d[v, q]))
    return c


def ceja(sem, grosor=1.0, arco=1.0, densa=1.0):
    """Trazos de una ceja en (|x|, y): los de dentro suben, los del medio salen de lado y los de la cola bajan."""
    r = azar(sem)
    n = int(330 * densa)
    u = r.random(n) ** 0.92
    x = 0.125 + 0.415 * u
    eje = (
        7.478
        + 0.044 * arco * np.sin(np.clip(u / 0.66, 0, 1) * np.pi / 2)
        - 0.085 * np.clip((u - 0.62) / 0.38, 0, 1) ** 1.5
    )
    an = grosor * np.interp(u, [0, 0.12, 0.5, 0.8, 1], [0.017, 0.024, 0.022, 0.014, 0.005])
    v = r.uniform(-1, 1, n)
    ang = np.radians(
        np.interp(u, [0, 0.10, 0.30, 0.7, 1], [70, 46, 22, 0, -24])
        - v * np.interp(u, [0, 0.3, 1], [6, 24, 12])
        + r.normal(0, 7, n)
    )
    lar = np.interp(u, [0, 0.2, 0.7, 1], [0.040, 0.060, 0.068, 0.042]) * r.uniform(0.75, 1.2, n)
    p0 = np.stack([x, eje + v * an], -1) - np.stack([np.cos(ang), np.sin(ang)], -1) * lar[:, None] * 0.4
    dob = np.radians(-14 - 10 * r.random(n))
    p1 = p0 + np.stack([np.cos(ang), np.sin(ang)], -1) * lar[:, None] * 0.55
    p2 = p1 + np.stack([np.cos(ang + dob), np.sin(ang + dob)], -1) * lar[:, None] * 0.55
    return np.stack([p0, p1, p2], 1), r.uniform(0.0022, 0.0036, n), (eje, an, u)


def piel(B, N, U0, r3, cfg, mascara, parpados):
    """Color, relieve y rugosidad de cabeza y cuello. mascara(nombre, U0): máscaras libres de la malla base; parpados: bordes de los ojos (|x|, y)."""
    S = B * (1, 1, 1)
    S[:, 0] = np.abs(S[:, 0])
    x, y, z = S.T
    M = B * 0.1
    tono, rubor, sombra = (C_(*cfg[k]) for k in ("piel", "rubor", "sombra"))
    del_ = suave(0.75, 1.05, z)
    fr = suave(1.05, 1.25, z)
    n1, n2, n3 = r3(M, 0.031), r3(M + 3, 0.0085, 3), r3(M + 7, 0.0022, 2)
    labio, oreja = mascara("lips", U0), mascara("ears", U0)
    ru_ = (
        0.36 * bola(S, (0.42, 7.00, 1.25), (0.20, 0.17, 0.4))
        + 0.26 * bola(S, (0, 6.96, 1.72), (0.13, 0.10, 0.3))
        + 0.22 * bola(S, (0.13, 6.90, 1.5), (0.07, 0.08, 0.2))
        + 0.34 * oreja
        + 0.14 * bola(S, (0, 6.30, 1.5), (0.16, 0.10, 0.3))
        + 0.16 * suave(7.45, 7.36, y) * suave(7.12, 7.2, y) * bola(S, (0.31, 7.29, 1.4), (0.24, 0.3, 0.4))
    )
    ru_ = ru_ * (1 + 0.55 * n2 + 0.35 * n1) * cfg.get("sonroja", 1)
    col = tono * (1 + 0.030 * n1 + 0.026 * n2 + 0.016 * n3)[:, None]
    col = mez(col, rubor, ru_)
    ama = 0.16 * bola(S, (0, 7.80, 1.5), (0.45, 0.22, 0.5))
    col = mez(col, col * (1.03, 0.985, 0.90), ama * 2)
    oj = bola(S, (0.285, 7.135, 1.45), (0.155, 0.045, 0.3))
    surco = bola(S, (0.20, 7.16, 1.45), (0.075, 0.05, 0.3))
    col = mez(col, sombra, cfg.get("ojera", 0.22) * (oj + 0.55 * surco) * (1 + 0.3 * n2))
    pli = linea(y - 7.405 + 0.55 * (x - 0.30) ** 2, 0.016) * bola(S, (0.31, 7.40, 1.5), (0.15, 0.1, 0.3))
    col = mez(col, sombra, 0.30 * pli)
    cue = suave(6.28, 6.02, y)
    col = mez(col, col * (0.95, 0.92, 0.90), cue * 0.8)
    h = 0.16 * n3 + 0.10 * n2
    # poros, sobre todo en nariz, mejillas y frente
    zona = np.clip(
        bola(S, (0, 6.98, 1.65), (0.22, 0.20, 0.4))
        + 0.75 * bola(S, (0.36, 6.98, 1.35), (0.20, 0.20, 0.3))
        + 0.45 * bola(S, (0, 7.75, 1.5), (0.5, 0.25, 0.5))
        + 0.35 * bola(S, (0, 6.32, 1.5), (0.25, 0.12, 0.3)),
        0,
        1,
    )
    por = np.clip(r3(M * 1.0 + 11, 0.00115, 1) - 0.28, 0, 1)
    por = por * (1 - cfg.get("tersa", 0))
    h = h - 1.5 * por * zona
    col = col * (1 - 0.10 * por * zona)[:, None]
    ru = (
        0.50
        + 0.05 * n2
        + 0.05 * n3
        - 0.10 * bola(S, (0, 7.0, 1.7), (0.14, 0.30, 0.4))
        - 0.07 * bola(S, (0, 7.78, 1.5), (0.42, 0.20, 0.4))
        + 0.06 * cue
    )
    # lunares y pecas
    r = azar(cfg["sem"])
    for _ in range(cfg.get("lunares", 5)):
        c = np.array([r.uniform(-0.6, 0.6), r.uniform(6.25, 7.9)])
        q = r.uniform(0.006, 0.012)
        m = suave(q, q * 0.5, np.hypot(B[:, 0] - c[0], y - c[1])) * fr
        col = mez(col, C_(96, 58, 42), m * r.uniform(0.4, 0.8))
    if cfg.get("pecas"):
        pe = suave(0.46, 0.60, r3(M + 21, 0.0032, 1)) * np.clip(
            bola(S, (0.30, 7.03, 1.4), (0.26, 0.11, 0.4)) * 1.3, 0, 1
        )
        col = mez(col, sombra * 0.92, pe * cfg["pecas"])
    # arrugas
    v = cfg.get("vejez", 0)
    if v > 0:
        ar = np.zeros(len(B))
        for k, yk in enumerate((7.665, 7.755, 7.850)):
            ar += (
                linea(y - yk - 0.035 * np.cos(x * 4.6) - 0.010 * n1 - 0.012 * np.sin(x * 21 + k * 2), 0.009)
                * suave(0.44, 0.28, x)
                * fr
                * (0.6 + 0.4 * n1)
            )
        for a in (-26, -4, 18):
            d = np.radians(a)
            u_, w_ = (x - 0.47) * np.cos(d) + (y - 7.285) * np.sin(d), -(x - 0.47) * np.sin(d) + (y - 7.285) * np.cos(d)
            ar += 0.8 * linea(w_ - 0.06 * u_ * u_, 0.007) * suave(0, 0.03, u_) * suave(0.17, 0.07, u_)
        h = h - 3.2 * ar * v
        col = mez(col, sombra, 0.45 * ar * v)
    # barba
    if cfg.get("barba"):
        lin = np.interp(
            x, [0, 0.10, 0.24, 0.30, 0.42, 0.56, 0.66, 0.70], [6.86, 6.84, 6.80, 6.70, 6.70, 6.86, 7.06, 7.12]
        )
        lin2 = 6.09 - 0.12 * np.clip(0.4 - x, 0, 1)
        zb = (
            suave(lin + 0.035, lin - 0.055, y + 0.022 * n1)
            * suave(lin2 - 0.12, lin2 + 0.14, y + 0.03 * n1)
            * suave(0.50, 0.72, z + 0.03 * n2)
            * (1 - oreja)
        )
        lib = suave(1.02, 1.30, np.hypot(x / 0.27, (y - 6.605) / 0.10))
        mosca = 1 - 0.55 * bola(S, (0.17, 6.44, 1.4), (0.07, 0.07, 0.3))
        fil = 1 - 0.5 * suave(0.035, 0.015, x) * suave(6.68, 6.72, y) * suave(6.86, 6.82, y)
        zb *= lib * mosca * fil * (1 - labio)
        gr = 0.6 * r3(M * (1, 0.7, 1) + 31, 0.00062, 1) + 0.4 * r3(M + 33, 0.0021, 2)
        den = cfg["barba"]
        zb = zb * np.interp(y, [5.9, 6.25], [0.45, 1]) * (1 + 0.25 * n2)
        col = mez(col, col * (0.74, 0.74, 0.79), zb * min(1, den * 1.5))
        col = mez(
            col,
            C_(*cfg.get("vello", (38, 29, 26))),
            # una sombra pareja debajo y los pelos encima: solo con puntos parece tierra
            zb
            * (0.38 * den + 0.62 * suave(0.45 - 0.45 * den, 1.0 - 0.25 * den, gr * 0.5 + 0.5))
            * min(0.8, 0.22 + den * 0.7),
        )
        ru = ru + 0.14 * zb
        h = h + zb * gr * 0.9
    # labios: surcos finos de arriba abajo y el borde fundido con la piel
    lab = C_(*cfg["labios"])
    arco = np.cos(np.clip(x / 0.25, 0, 1) * np.pi / 2)
    su = r3(np.stack([B[:, 0] * 0.1, (y - 6.6) * 0.012, z * 0.02], -1) + 41, 0.0016, 2)
    col = mez(col, lab * (1 + 0.07 * su + 0.05 * n2)[:, None], labio**0.8 * 0.88)
    col = mez(col, lab * 0.80, labio * 0.30 * suave(6.60, 6.66, y))
    h = h * (1 - labio) + 1.6 * su * labio
    ru = ru * (1 - labio) + (cfg.get("brillo", 0.40) + 0.05 * su) * labio
    raya = suave(0.012, 0.003, np.abs(y - 6.605 + 0.10 * np.clip(x - 0.19, 0, 1))) * suave(0.262, 0.225, x) * fr
    col = mez(col, C_(70, 32, 30), raya * 0.55)
    # bordes de los ojos: agua rosada junto al globo y línea de pestañas
    for k, (borde, an, f) in enumerate(((parpados[0], 0.013, cfg.get("delineado", 0.75)), (parpados[1], 0.007, 0.20))):
        d, j = cKDTree(borde).query(S[:, :2])
        q = borde[j]
        fuera = (S[:, 1] - q[:, 1]) * (1 if k == 0 else -1)
        cer = fr * suave(0.47, 0.44, x)
        col = mez(col, C_(176, 112, 100), suave(0.020, 0.004, d) * cer * 0.5)
        col = mez(
            col,
            C_(30, 20, 18),
            suave(an, an * 0.25, np.abs(fuera - (0.010 if k == 0 else 0.012)))
            * suave(0.05, 0.02, np.abs(S[:, 0] - q[:, 0]))
            * cer
            * f,
        )
    # cejas
    cur, an, (eje, gr, u) = ceja(cfg["sem"], cfg.get("ceja", 1), cfg.get("arco", 1), cfg.get("densa", 1))
    zona = fr * (y > 7.36) * (y < 7.70) * (x < 0.62)
    m = np.where(zona > 0)[0]
    X = S[m, :2] + 0.004 * np.stack([n1[m], n2[m]], -1) * np.sign(B[m, :1])
    t = trazos(X, cur, an, 0.0022)
    o = np.argsort(u)
    som = (
        suave(
            1.15,
            0.35,
            np.abs(X[:, 1] - np.interp(X[:, 0], 0.125 + 0.415 * u[o], eje[o]))
            / (np.interp(X[:, 0], 0.125 + 0.415 * u[o], gr[o]) + 0.006),
        )
        * suave(0.10, 0.15, X[:, 0])
        * suave(0.56, 0.50, X[:, 0])
    )
    pc = C_(*cfg.get("tono_ceja", cfg["pelo"][0]))
    col[m] = mez(col[m], pc * 0.45 + col[m] * 0.55, som * 0.30)
    col[m] = mez(col[m], pc * 1.25 + 0.02, t * cfg.get("cejas", 0.62))
    h[m] += 1.3 * t
    ru[m] = ru[m] * (1 - 0.2 * t)
    # nariz por dentro
    nar = bola(S, (0.095, 6.862, 1.50), (0.040, 0.030, 0.16))
    col = mez(col, C_(52, 24, 20), suave(0.35, 0.85, nar) * 0.85)
    return col, h, ru


def cabello(B, dn, col, h, ru, r3, cfg, estilo):
    """Pinta el pelo sobre lo que ya hay: ralo y a hebras en el borde, tupido dentro. dn: distancia al nacimiento. Devuelve también cuánto pelo hay."""
    F = flujo(B, estilo["hacia"])
    Q = F * (1, 1, 0.16)
    lac = r3(Q, 0.0105, 3)
    mech = r3(Q * (1, 1, 0.7) + 5, 0.030, 2)
    fino = r3(F * (1, 1, 0.05) + 9, 0.0026, 2)
    ond = r3(B * 0.1 + 2, 0.028, 2)
    osc, cla = (C_(*c) for c in cfg["pelo"])
    heb = np.clip(0.44 + 0.30 * lac + 0.20 * mech + 0.26 * fino, 0, 1)
    corto_ = r3(F * (1, 1, 0.22) + 17, 0.0019, 2)
    borde = estilo.get("borde", 0.06)
    tupe = suave(-0.55, 1.05, dn / borde + 0.55 * corto_ + 0.30 * fino + 0.45 * ond)
    suelta = suave(0.40, 0.80, corto_) * suave(-1.6, 0.1, dn / borde + 0.5 * ond) * 0.42
    tapa = np.maximum(tupe, suelta)
    if "rapado" in estilo:  # costados muy cortos: se ve la piel entre los puntos
        bajo, alto = estilo["rapado"]
        t = suave(bajo, alto, B[:, 1] + 0.05 * ond + 0.28 * np.clip(B[:, 2] - 0.75, 0, 1))
        pun = (0.6 * r3(B * 0.1 * (1, 0.6, 1) + 13, 0.00062, 1) + 0.4 * r3(B * 0.1 + 15, 0.0022, 2)) * 0.5 + 0.5
        ral = suave(0.40 - 0.40 * t, 0.86 - 0.50 * t, pun) * (0.72 + 0.28 * t)
        tapa = tapa * np.maximum(ral, suave(0.55, 1, t))
        col = mez(col, col * (0.50, 0.50, 0.55), suave(-0.4, 0.6, dn / borde) * (0.72 + 0.28 * t))
    pelo = mez(osc, cla, heb**1.7 * 0.9)
    col = mez(col, pelo, tapa)
    return (
        col,
        h * (1 - tapa) + tapa * (2.2 * heb + 0.8 * fino),
        ru * (1 - tapa) + tapa * (0.44 + 0.20 * (1 - heb)),
        tapa,
    )
