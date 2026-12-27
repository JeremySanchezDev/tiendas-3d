"""Las plantas del vivero, hechas con números. Cada función recibe (d, s): detalle 0 (cerca), 1 (media), 2 (lejos) y semilla.
Los sorteos se hacen siempre en el mismo orden para que los tres detalles tengan la misma silueta."""

import os, sys

sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "comun"))
import numpy as np
from malla import *
from atlas_plantas import CELDAS, rect
from scipy.ndimage import gaussian_filter
from ruido import azar

AUREO = 2.399963
R_ = {n: rect(n) for n in CELDAS}


def L(a, b, t):
    return a + (b - a) * t


def tono(r, claro=0.10, amarillo=0.0):
    k = 1 - claro + r.random() * claro
    return np.clip(np.array([k * (1 + amarillo * 0.5), k, k * (1 - amarillo)]), 0, 1)


def maceta(m, d, tipo, rt, rb, h, color=(1, 1, 1), tierra=0.86):
    """Devuelve la altura de la tierra. Tipos: barro (con reborde), ceramica (lisa), plastico (fina con aro), cemento (gruesa)."""
    lad = (72, 20, 13)[d]
    ys = h * tierra
    ri = lambda y, g: rb + (rt - rb) * y / h - g
    if tipo == "barro":
        rr, hr, g = rt * 1.09, h * 0.20, rt * 0.085
        ext = [
            [(rb * 0.90, 0), (rb, h * 0.015), (ri(h - hr, 0) * 0.995, h - hr)],
            [
                (ri(h - hr, 0) * 0.995, h - hr),
                (rr * 0.985, h - hr + 0.002),
                (rr, h - hr + 0.006),
                (rr, h - 0.006),
                (rr - 0.004, h - 0.001),
                (rr - g, h - 0.001),
                (rr - g - 0.003, h - 0.006),
                (ri(ys, g), ys),
            ],
        ]
        if d == 2:
            ext = [[(rb, 0), (rt, h - hr)], [(rr, h - hr), (rr, h), (rr - g, h), (rt - g, ys)]]
        torno(m, ext, lad, R_["barro"], color)
        rs = ri(ys, g) + 0.001
    elif tipo == "plastico":
        g = 0.003
        hr = h * 0.10
        ext = [
            [(rb * 0.94, 0), (rb, 0.004), (rt, h - hr)],
            [
                (rt, h - hr),
                (rt * 1.045, h - hr + 0.001),
                (rt * 1.05, h - 0.002),
                (rt * 1.045, h),
                (rt - g, h),
                (ri(ys, g), ys),
            ],
        ]
        if d == 2:
            ext = [[(rb, 0), (rt, h), (rt - g, ys)]]
        torno(m, ext, lad, R_["plastico"], color)
        rs = ri(ys, g) + 0.001
    else:
        g = rt * (0.13 if tipo == "cemento" else 0.075)
        b = 0.006
        ext = [
            [
                (rb * 0.93, 0),
                (rb * 0.985, 0.003),
                (rb, 0.009),
                (rt, h - b),
                (rt - b * 0.3, h - b * 0.3),
                (rt - b, h),
                (rt - g + b, h),
                (rt - g + b * 0.3, h - b * 0.3),
                (rt - g, h - b),
                (ri(ys, g), ys),
            ]
        ]
        if d == 2:
            ext = [[(rb, 0), (rt, h)], [(rt, h), (rt - g, h), (rt - g, ys)]]
        torno(m, ext, lad, R_["ceramica"], color, alrededor="v")
        rs = ri(ys, g) + 0.001
    # tierra
    an = (10, 2, 1)[d]
    th = np.linspace(0, 2 * np.pi, lad + 1)
    r = np.linspace(0, 1, an + 1)
    z = 0.012 * (1 - r**2) * (rs / 0.1)
    if d == 0:
        q = gaussian_filter(azar(int(rt * 1e5)).random((an + 1, lad + 1)), (0.6, 1.1), mode=("nearest", "wrap"))
        q[:, -1] = q[:, 0]
        q[0] = q[0].mean()
        bul = (q - 0.5) * 0.016 * (r[:, None] < 0.99)
    else:
        bul = 0
    P = np.stack(
        np.broadcast_arrays(
            r[:, None] * rs * np.cos(th)[None], ys + z[:, None] + bul, r[:, None] * rs * np.sin(th)[None]
        ),
        -1,
    )
    u0, v0, u1, v1 = R_["tierra"]
    e = min(1.0, rs / 0.12)
    UV = np.stack(
        [u0 + (u1 - u0) * (0.5 + 0.5 * e * P[..., 0] / rs), v0 + (v1 - v0) * (0.5 + 0.25 * e * P[..., 2] / rs)], -1
    )
    m.rejilla(P, UV, (1, 1, 1), invertir=True)
    return ys


def tallo(m, d, base, az, el, largo, curva, r0, r1, rectn="tallo", tinte=(1, 1, 1), n=(14, 5, 2), lad=(10, 5, 3)):
    P, e = arco(base, az, el, largo, curva, n[d] + 1)
    tubo(m, P, np.linspace(r0, r1, n[d] + 1), lad[d], R_[rectn], tinte)
    return P[-1], e, P


# ---------------------------------------------------------------- Interior
def _hoja_monstera(m, d, base, az, el, tam, curva, tinte, giro):
    W = tam
    Lm = tam * 0.80
    rec = R_["monstera"]
    ang = lambda v: L(2.42, 0.30, v**0.92)
    lar = lambda v: W * (0.40 + 0.24 * np.sin(np.pi * np.clip(v * 1.05 + 0.06, 0, 1)) - 0.13 * v**3)
    lob = [5, 5, 0][d]
    if lob:
        cortes = np.array([0, 0.19, 0.37, 0.55, 0.745, 1.0])
        rr = (
            np.array([0, 0.10, 0.20, 0.27, 0.33, 0.42, 0.52, 0.62, 0.72, 0.80, 0.86, 0.91, 0.95, 0.98, 1.0])
            if d == 0
            else np.array([0, 0.30, 0.62, 0.86, 1.0])
        )
        k = (
            np.interp(
                rr,
                [0, 0.20, 0.27, 0.33, 0.42, 0.52, 0.62, 0.72, 0.80, 0.86, 0.91, 0.95, 0.98, 1.0],
                [1, 1, 0.90, 0.79, 0.725, 0.70, 0.70, 0.72, 0.73, 0.70, 0.62, 0.50, 0.35, 0.12],
            )
            if d == 0
            else np.array([1, 0.84, 0.70, 0.68, 0.26])
        )
        for lado in (-1, 1):
            for i in range(lob):
                a, b = cortes[i], cortes[i + 1]
                c, h = (a + b) / 2, (b - a) / 2
                t = np.linspace(-1, 1, 7) if d == 0 else np.array([-1, 0, 1.0])
                ult = i == lob - 1
                V = c + h * t[None] * k[:, None]
                if ult:
                    V = np.where(t[None] > 0, c + h * t[None], V)  # la punta no se recorta
                R = np.broadcast_to(rr[:, None], V.shape).copy()
                R = R * (1 - 0.035 * np.abs(t[None]) ** 2 * (R > 0.8))
                a_, l_ = ang(V), lar(V)
                X = V * Lm + R * l_ * np.cos(a_)
                Y = lado * R * l_ * np.sin(a_)
                Z = (
                    R * l_ * 0.26
                    - (R**2.2) * l_ * 0.42
                    - 0.010 * np.sin(V * 40) * R
                    + (0.010 * (1 - t[None] ** 2) * np.clip(R * 3, 0, 1) * (1 - R * 0.4) if d == 0 else 0)
                )
                P = curvar(X, Y, Z, base, az, el, Lm * 1.25, curva, giro=giro)
                UV = np.stack([rec[0] + (rec[2] - rec[0]) * (0.5 + lado * R * 0.5), rec[1] + (rec[3] - rec[1]) * V], -1)
                m.rejilla(P, UV, tinte, invertir=lado < 0)
    else:
        v = np.linspace(0, 1, 5)[:, None]
        u = np.array([-1, 0, 1.0])[None]
        V = np.broadcast_to(v, (5, 3))
        R = np.abs(np.broadcast_to(u, (5, 3)))
        a_, l_ = ang(V), lar(V) * 0.86
        P = curvar(
            V * Lm + R * l_ * np.cos(a_),
            np.sign(u) * R * l_ * np.sin(a_),
            -R * l_ * 0.14,
            base,
            az,
            el,
            Lm * 1.25,
            curva,
            giro=giro,
        )
        m.rejilla(
            P,
            np.stack(
                [rec[0] + (rec[2] - rec[0]) * np.broadcast_to((u + 1) / 2, (5, 3)), rec[1] + (rec[3] - rec[1]) * V], -1
            ),
            tinte,
        )


def monstera(d, s):
    m = Malla()
    r = azar(s)
    ys = maceta(m, d, "cemento", 0.125, 0.100, 0.20, (0.50, 0.51, 0.50))
    n = 9
    for i in range(n):
        f = i / (n - 1)
        az = i * AUREO + r.normal(0, 0.12)
        el = L(0.80, 1.36, f) + r.normal(0, 0.05)
        lp = L(0.27, 0.36, np.sin(f * 2.6)) * r.uniform(0.92, 1.06)
        b = vec(np.cos(az) * 0.02, ys, np.sin(az) * 0.02)
        fin, e, _ = tallo(m, d, b, az, el, lp, 0.45, 0.0062, 0.0040, tinte=(0.72, 0.86, 0.60))
        t = tono(r, 0.16) * L(1.0, 1.0, f) * (np.array([1.0, 1.0, 0.9]) if f < 0.8 else np.array([1, 1, 0.72]))
        _hoja_monstera(
            m,
            d,
            fin,
            az + r.normal(0, 0.14),
            L(-0.30, 0.12, f) + r.normal(0, 0.08),
            L(0.225, 0.150, f) * r.uniform(0.95, 1.08),
            L(0.55, 0.35, f),
            t,
            r.normal(0, 0.14),
        )
    return m, (0.125, 0.20)


def calathea(d, s):
    m = Malla()
    r = azar(s)
    ys = maceta(m, d, "ceramica", 0.105, 0.082, 0.16, (0.94, 0.93, 0.90))
    n = 13
    for i in range(n):
        f = i / (n - 1)
        az = i * AUREO + r.normal(0, 0.12)
        el = L(0.72, 1.40, f) + r.normal(0, 0.05)
        lp = L(0.13, 0.235, f) * r.uniform(0.92, 1.08)
        b = vec(np.cos(az) * 0.022, ys, np.sin(az) * 0.022)
        fin, e, _ = tallo(m, d, b, az, el, lp, 0.25, 0.0036, 0.0026, tinte=(0.80, 0.84, 0.62))
        hoja(
            m,
            fin,
            az + r.normal(0, 0.12),
            L(0.02, 0.62, f) + r.normal(0, 0.07),
            L(0.175, 0.135, f),
            L(0.160, 0.120, f),
            R_["calathea"],
            tono(r, 0.12),
            "redonda",
            L(0.75, 0.5, f),
            0.10,
            0.020,
            2.5,
            (24, 7, 2)[d],
            (5, 2, 1)[d],
            giro=r.normal(0, 0.12),
        )
    return m, (0.105, 0.16)


def cuna(d, s):
    m = Malla()
    r = azar(s)
    ys = maceta(m, d, "barro", 0.100, 0.074, 0.155)
    n = 26
    for i in range(n):
        f = i / (n - 1)
        az = i * AUREO + r.normal(0, 0.12)
        el = L(0.62, 1.42, f) + r.normal(0, 0.06)
        lp = L(0.10, 0.17, f) * r.uniform(0.9, 1.1)
        g = r.normal(0, 0.15)
        a2 = r.normal(0, 0.1)
        tt = tono(r, 0.16)
        if d == 2 and i % 2:
            continue
        b = vec(np.cos(az) * 0.026, ys, np.sin(az) * 0.026)
        fin, e, _ = tallo(
            m, d, b, az, el, lp, 0.12, 0.0024, 0.0018, tinte=(0.70, 0.84, 0.55), n=(8, 3, 1), lad=(8, 3, 3)
        )
        hoja(
            m,
            fin,
            az + a2,
            e - 0.02,
            L(0.215, 0.165, f),
            0.074 * (1.4 if d == 2 else 1),
            R_["cuna"],
            tt,
            "lanceolada",
            L(1.35, 0.95, f),
            0.24,
            0.018,
            3,
            (18, 6, 2)[d],
            (3, 1, 1)[d],
            giro=g,
        )
    for i in range(5):
        az = i * AUREO + 1.0 + r.normal(0, 0.2)
        el = 1.36 + r.normal(0, 0.06)
        al = r.uniform(0.30, 0.40)
        fin, e, _ = tallo(
            m, d, vec(0, ys, 0), az, el, al, 0.16, 0.0028, 0.0022, tinte=(0.80, 0.92, 0.62), n=(12, 4, 2), lad=(9, 4, 3)
        )
        hoja(
            m,
            fin,
            az,
            1.05,
            0.098,
            0.062,
            R_["espata"],
            (1, 1, 1),
            "ovada",
            0.35,
            0.42,
            0.01,
            2,
            (18, 5, 2)[d],
            (5, 1, 1)[d],
        )
        p, e2 = arco(fin + vec(0, 0.004, 0), az, 1.32, 0.046, 0.1, 4)
        tubo(m, p, [0.0050, 0.0056, 0.0050, 0.0020], (14, 6, 3)[d], R_["ceramica"], (0.94, 0.87, 0.58))
    return m, (0.100, 0.155)


def helecho(d, s):
    m = Malla()
    r = azar(s)
    ys = maceta(m, d, "barro", 0.105, 0.078, 0.16)
    n = 34
    rec = R_["helecho"]
    for i in range(n):
        f = i / (n - 1)
        az = i * AUREO + r.normal(0, 0.12)
        el = L(0.70, 1.42, f) + r.normal(0, 0.06)
        la = L(0.36, 0.30, f) * r.uniform(0.88, 1.1)
        cu = L(1.75, 1.25, f) * r.uniform(0.9, 1.1)
        tt = tono(r, 0.20, 0.10)
        if d == 2 and i % 2:
            continue
        b = vec(np.cos(az) * 0.024, ys, np.sin(az) * 0.024)
        npar = (25, 14, 0)[d]
        if d < 2:
            tubo(
                m,
                arco(b, az, el, la, cu, (20, 5, 2)[d])[0],
                np.linspace(0.0016, 0.0006, (20, 5, 2)[d]),
                (7, 3, 3)[d],
                R_["tallo"],
                (0.78, 0.74, 0.45),
            )
        if npar == 0:
            hoja(m, b, az, el, la, 0.070, rec, tt, "eliptica", cu, 0.12, 0, 1, 4, 1)
            continue
        v = (np.arange(npar) + 0.6) / npar
        v = 0.10 + 0.90 * v
        anc = (np.sin(np.pi * np.clip(v, 0, 1) ** 0.62) ** 0.75) * 0.040 + 0.004
        gro = la / npar * (0.92 if d == 0 else 1.05)
        if d == 0:  # de cerca, cada folíolo es una hojita curva con su oreja en la base
            t = np.array([0, 0.12, 0.42, 0.76, 1.0])
            w_ = np.array([-1, 0, 1.0])
            an_ = np.array([0.38, 0.50, 0.44, 0.28, 0.03])
            nt, nw = len(t), len(w_)
            az2 = azar(s * 100 + i).normal(0, 1, (2, npar, 2))
            for k, lado in enumerate((-1, 1)):
                T3, W3 = t[None, :, None], w_[None, None, :]
                o = np.ones((npar, nt, nw))
                g3, a3, x3 = gro, (anc * (1 + az2[k, :, 0] * 0.05))[:, None, None], (v * la)[:, None, None]
                oreja = 0.30 * np.exp(-(((T3 - 0.10) / 0.10) ** 2)) * (W3 > 0) * W3
                X = x3 + g3 * (
                    (an_[None, :, None] * W3) * 1.02
                    + oreja * 0.5
                    + 0.16 * T3**2
                    + az2[k, :, 1][:, None, None] * 0.04 * T3
                )
                Y = lado * a3 * T3 * o
                Z = (
                    -a3 * (0.10 * T3 + 0.20 * T3**2)
                    + g3 * (0.10 * np.abs(W3) - 0.02)
                    + 0.0016 * np.where(np.arange(npar) % 2, 1, -1)[:, None, None]
                )
                Pq = curvar((X * o).ravel(), Y.ravel(), (Z * o).ravel(), b, az, el, la, cu)
                U3 = rec[0] + (rec[2] - rec[0]) * (0.5 + 0.47 * W3 * o)
                V3 = rec[1] + (rec[3] - rec[1]) * (0.03 + 0.94 * T3 * o)
                base_i = np.arange((nt - 1) * nw).reshape(nt - 1, nw)[:, :-1].ravel()
                I1 = np.concatenate(
                    [
                        np.stack([base_i, base_i + 1, base_i + nw], 1),
                        np.stack([base_i + 1, base_i + nw + 1, base_i + nw], 1),
                    ]
                )
                I1 = I1 if lado < 0 else I1[:, ::-1]
                m.agrega(
                    Pq,
                    np.stack([U3.ravel(), V3.ravel()], -1),
                    np.clip(tt[None] * (1 + 0.22 * np.repeat(v, nt * nw)[:, None] * np.array([1, 0.9, 0.2])), 0, 1),
                    (I1[None] + (np.arange(npar) * nt * nw)[:, None, None]).reshape(-1, 3),
                )
            continue
        # a media distancia, un cuadrado por folíolo
        for lado in (-1, 1):
            x0 = v * la
            y1 = lado * anc
            q = np.stack([x0 - gro * 0.42, x0 + gro * 0.42, x0 + gro * 0.62, x0 + gro * 0.02], 1)
            yy = np.stack([0 * y1, 0 * y1, y1 * 0.82, y1 * 1.0], 1)
            zz = (
                np.stack([0 * y1, 0 * y1, -np.abs(y1) * 0.16, -np.abs(y1) * 0.24], 1)
                + (0.0016 * np.where(np.arange(npar) % 2, 1, -1))[:, None]
            )
            P = curvar(q, yy, zz, b, az, el, la, cu)
            u = np.array([0, 1, 1, 0])
            w = np.array([0.12, 0.12, 0.82, 0.98])
            UV = np.stack(
                [
                    np.tile(rec[0] + (rec[2] - rec[0]) * (0.06 + 0.88 * u), (npar, 1)),
                    np.tile(rec[1] + (rec[3] - rec[1]) * w, (npar, 1)),
                ],
                -1,
            )
            k = np.arange(npar)[:, None] * 4
            I = np.concatenate([k + [0, 1, 2], k + [0, 2, 3]])
            I = I if lado > 0 else I[:, ::-1]
            c = tt[None] * (1 + 0.22 * np.repeat(v, 4)[:, None] * np.array([1, 0.9, 0.2]))
            m.agrega(P, UV, np.clip(c, 0, 1), I)
    return m, (0.105, 0.16)


def zamio(d, s):
    m = Malla()
    r = azar(s)
    ys = maceta(m, d, "ceramica", 0.105, 0.092, 0.17, (0.10, 0.105, 0.11))
    n = 9
    for i in range(n):
        f = i / (n - 1)
        az = i * AUREO + r.normal(0, 0.15)
        el = L(1.02, 1.46, f) + r.normal(0, 0.04)
        la = L(0.34, 0.43, np.sin(f * 2.4)) * r.uniform(0.92, 1.06)
        cu = L(0.75, 0.30, f)
        b = vec(np.cos(az) * 0.030, ys - 0.004, np.sin(az) * 0.030)
        k = (18, 6, 3)[d]
        P, _ = arco(b, az, el, la, cu, k)
        tubo(m, P, np.linspace(0.0105, 0.0028, k), (14, 6, 3)[d], R_["tallo"], (0.42, 0.62, 0.30))
        np_ = 10
        for j in range(np_):
            v = 0.22 + 0.76 * j / (np_ - 1)
            tt = tono(r, 0.18) * (np.array([1, 1, 1]) if v < 0.85 else np.array([1, 1, 0.8]))
            q = r.normal(0, 0.06, 2)
            if d == 2 and j % 2:
                continue
            X = np.array([v * la])
            p = curvar(X, 0 * X, 0 * X, b, az, el, la, cu)[0]
            e = el - cu * v
            for lado in (-1, 1):
                lar = L(0.068, 0.050, v) * (1.35 if d == 2 else 1)
                dirt = vec(np.cos(e) * np.cos(az), np.sin(e), np.cos(e) * np.sin(az))
                lat = vec(-np.sin(az), 0, np.cos(az)) * lado
                D = unit(dirt * 0.62 + lat * 0.80 + vec(0, 0.10, 0))
                a2 = np.arctan2(D[2], D[0])
                e2 = np.arcsin(np.clip(D[1], -1, 1))
                nor = vec(-np.sin(e) * np.cos(az), np.cos(e), -np.sin(e) * np.sin(az))
                up = vec(-np.sin(e2) * np.cos(a2), np.cos(e2), -np.sin(e2) * np.sin(a2))
                sd = vec(-np.sin(a2), 0, np.cos(a2))
                g = np.arctan2(-np.dot(nor, sd), np.dot(nor, up))
                hoja(
                    m,
                    p,
                    a2,
                    e2,
                    lar,
                    0.030 * (1.3 if d == 2 else 1),
                    R_["zamio"],
                    tt,
                    "ovada",
                    0.55,
                    0.34,
                    0,
                    1,
                    (12, 3, 2)[d],
                    (2, 1, 1)[d],
                    giro=g + q[0],
                )
    return m, (0.105, 0.17)


def sansevieria(d, s):
    m = Malla()
    r = azar(s)
    ys = maceta(m, d, "ceramica", 0.100, 0.090, 0.15, (0.90, 0.87, 0.80))
    n = 13
    for i in range(n):
        f = i / (n - 1)
        az = i * AUREO + r.normal(0, 0.2)
        rad = 0.050 * np.sqrt(1 - f * 0.92)
        la = L(0.27, 0.50, np.clip(f * 1.15, 0, 1)) * r.uniform(0.88, 1.08)
        el = L(1.28, 1.52, f) + r.normal(0, 0.02)
        hoja(
            m,
            vec(np.cos(az) * rad, ys - 0.004, np.sin(az) * rad),
            az,
            el,
            la,
            L(0.050, 0.062, f),
            R_["sansevieria"],
            tono(r, 0.10),
            "espada",
            r.normal(-0.06, 0.06),
            0.42,
            0.004,
            1.5,
            (26, 7, 2)[d],
            (4, 1, 1)[d],
            torsion=r.normal(0, 0.55),
            giro=r.normal(0, 0.3),
        )
    return m, (0.100, 0.15)


def _potus(d, s, colgante):
    m = Malla()
    r = azar(s)
    Rm, h = (0.105, 0.15)
    ys = maceta(
        m, d, "barro" if not colgante else "plastico", Rm, 0.08, h, (1, 1, 1) if not colgante else (0.93, 0.92, 0.88)
    )
    nv = 9 if colgante else 7
    for i in range(nv):
        az = i * 2 * np.pi / nv + r.normal(0, 0.2)
        cae = r.uniform(0.30, 0.75) if colgante else 0.0
        c, z = np.cos(az), np.sin(az)
        if colgante:
            ruta = [
                (0.01, ys),
                (0.06, ys + 0.05),
                (Rm * 1.05, ys + 0.055),
                (Rm * 1.32, ys - 0.02),
                (Rm * 1.38, 0.02),
                (Rm * 1.42, -0.10),
                (Rm * 1.36, -0.10 - cae * 0.5),
                (Rm * 1.30, -0.10 - cae),
            ]
        else:
            ruta = [
                (0.01, ys),
                (0.05, ys + 0.06),
                (Rm * 1.02, ys + 0.070),
                (Rm * 1.36, ys + 0.010),
                (Rm * 1.44, 0.060),
                (Rm * 1.52, 0.022),
                (Rm * 1.72, 0.016),
            ]
        ruta = np.array(ruta, float)
        q = np.linspace(0, len(ruta) - 1, (49, 11, 6)[d])
        rad = np.interp(q, np.arange(len(ruta)), ruta[:, 0])
        alt = np.interp(q, np.arange(len(ruta)), ruta[:, 1])
        fa, fb = r.uniform(0, 6), r.uniform(0.03, 0.08)
        da = np.sin(q * 1.3 + fa) * fb
        P = np.stack([rad * np.cos(az + da), alt, rad * np.sin(az + da)], 1)
        tubo(m, P, 0.0021, (9, 4, 3)[d], R_["tallo"], (0.86, 0.92, 0.62))
        nh = 11 if colgante else 6
        for j in range(nh):
            t = (j + 1) / nh * (len(P) - 1)
            p = np.array([np.interp(t, np.arange(len(P)), P[:, k]) for k in range(3)])
            tt = tono(r, 0.16)
            lado = 1 if j % 2 else -1
            w = r.normal(0, 0.25, 3)
            esc = r.uniform(0.85, 1.12)
            if d == 2 and j % 2 and nh > 7:
                continue
            a2 = az + lado * 0.85 + w[0]
            bajo = p[1] < ys * 0.7
            fin, e, _ = tallo(
                m,
                d,
                p,
                a2,
                0.55 if not bajo else 0.25,
                0.040,
                0.35,
                0.0016,
                0.0012,
                tinte=(0.8, 0.9, 0.6),
                n=(8, 2, 1),
                lad=(8, 3, 3),
            )
            fin[1] = max(fin[1], 0.022) if not colgante else fin[1]
            hoja(
                m,
                fin,
                a2 - lado * 0.25 + w[1],
                (-0.30 if not bajo else (-0.05 if not colgante else -0.85)) + w[2] * 0.3,
                0.088 * esc,
                0.074 * esc,
                R_["potus"],
                tt,
                "ovada",
                0.55 if (not bajo or colgante) else 0.12,
                0.20,
                0.02,
                2,
                (16, 5, 2)[d],
                (4, 1, 1)[d],
                abanico=(2.25, 0.75),
            )
    for i in range(9):  # corona central
        az = i * AUREO
        w = r.normal(0, 0.1, 3)
        tt = tono(r, 0.14)
        fin, e, _ = tallo(
            m,
            d,
            vec(0, ys, 0),
            az,
            L(0.9, 1.4, i / 8) + w[0],
            L(0.07, 0.11, i / 8),
            0.3,
            0.0020,
            0.0014,
            tinte=(0.8, 0.9, 0.6),
            n=(8, 2, 1),
            lad=(8, 3, 3),
        )
        hoja(
            m,
            fin,
            az + w[1],
            0.05 + w[2],
            0.095,
            0.080,
            R_["potus"],
            tt,
            "ovada",
            0.6,
            0.2,
            0.02,
            2,
            (16, 5, 2)[d],
            (4, 1, 1)[d],
            abanico=(2.25, 0.75),
        )
    return m, (Rm, h)


def potus(d, s):
    return _potus(d, s, False)


def potus_colgante(d, s):
    return _potus(d, s, True)


def _flor_orquidea(m, d, c, az, el, tam, tinte):
    """Flor mirando hacia (az, el)."""
    F = vec(np.cos(el) * np.cos(az), np.sin(el), np.cos(el) * np.sin(az))
    S = vec(-np.sin(az), 0, np.cos(az))
    U = np.cross(S, F) * 1.0
    U = U if U[1] > 0 else -U

    def pet(ang, la, an, celda, tt, perfil, atras, nl, na, curva):
        D = unit(U * np.cos(ang) + S * np.sin(ang) + F * atras)
        a2, e2 = np.arctan2(D[2], D[0]), np.arcsin(np.clip(D[1], -1, 1))
        up = vec(-np.sin(e2) * np.cos(a2), np.cos(e2), -np.sin(e2) * np.sin(a2))
        sd = vec(-np.sin(a2), 0, np.cos(a2))
        g = np.arctan2(-np.dot(F, sd), np.dot(F, up))
        hoja(
            m,
            c,
            a2,
            e2,
            la,
            an,
            R_[celda],
            tt,
            perfil,
            curva,
            0.10,
            0.012 if d == 0 else 0,
            1.4,
            nl,
            na,
            giro=g,
            copa=0.10 if d == 0 else 0,
        )

    q, g, n = ((12, 14, 4), (4, 5, 1), (2, 2, 0))[d]
    for a in (0, 2.18, -2.18):
        pet(a, tam * 0.54, tam * 0.36, "petalo", tinte * 0.97, "eliptica", -0.10, q, n, 0.25)
    for a in (1.36, -1.36):
        pet(a, tam * 0.56, tam * 0.64, "petalo", tinte, "redonda", 0.06, g, n, 0.30)
    if d < 2:
        pet(np.pi, tam * 0.27, tam * 0.22, "labelo", vec(1, 1, 1), "ovada", 0.85, (12, 3)[d], (4, 1)[d], -0.9)
    if d == 0:  # lóbulos laterales del labelo y columna central
        for a in (2.45, -2.45):
            pet(a, tam * 0.15, tam * 0.13, "labelo", vec(0.98, 0.92, 0.96), "ovada", 1.15, 9, 3, -1.2)
        tubo(
            m,
            [
                c,
                c + F * tam * 0.05 + U * tam * 0.004,
                c + F * tam * 0.10 - U * tam * 0.006,
                c + F * tam * 0.118 - U * tam * 0.014,
            ],
            [tam * 0.030, tam * 0.034, tam * 0.038, tam * 0.012],
            12,
            R_["petalo"],
            np.clip(tinte * 1.02, 0, 1),
        )


def orquidea(d, s):
    m = Malla()
    r = azar(s)
    ys = maceta(m, d, "ceramica", 0.070, 0.056, 0.115, (0.95, 0.95, 0.93))
    rosa = s % 2
    for i in range(6):
        f = i / 5
        az = i * np.pi + r.normal(0, 0.35) + (i // 2) * 0.5
        hoja(
            m,
            vec(np.cos(az) * 0.008, ys + 0.004 * i, np.sin(az) * 0.008),
            az,
            L(0.35, 0.85, f),
            L(0.19, 0.13, f),
            L(0.066, 0.052, f),
            R_["orquidea"],
            tono(r, 0.10),
            "eliptica",
            L(1.0, 0.7, f),
            0.22,
            0,
            1,
            (22, 6, 2)[d],
            (4, 1, 1)[d],
        )
    base_c = np.array([1.0, 0.99, 0.99]) if not rosa else np.array([0.93, 0.52, 0.74])
    for k in range(2):
        az = 0.5 + k * 2.6 + r.normal(0, 0.2)
        la = r.uniform(0.50, 0.57)
        b = vec(np.cos(az) * 0.01, ys, np.sin(az) * 0.01)
        n = (34, 9, 4)[d]
        fino = np.linspace(0, 1, 60)
        ee = 1.50 - 1.95 * fino**2.6
        hh = np.concatenate([[0], np.cumsum(np.cos(ee[:-1]))]) * la / 59
        vv = np.concatenate([[0], np.cumsum(np.sin(ee[:-1]))]) * la / 59
        punto = lambda t: (
            b + vec(np.interp(t, fino, hh) * np.cos(az), np.interp(t, fino, vv), np.interp(t, fino, hh) * np.sin(az))
        )
        P = np.array([punto(t) for t in np.linspace(0, 1, n)])
        tubo(m, P, np.linspace(0.0030, 0.0012, n), (10, 5, 3)[d], R_["tallo"], (0.66, 0.72, 0.42))
        for j in range(8):
            v = 0.55 + 0.44 * j / 7
            p = punto(v)
            lado = 1 if j % 2 else -1
            w = r.normal(0, 0.12, 3)
            a2 = az + lado * 0.80 + w[0]
            fin, e, _ = tallo(
                m, d, p, a2, 0.25, 0.030, 0.7, 0.0010, 0.0009, tinte=(0.8, 0.8, 0.55), n=(6, 1, 1), lad=(8, 3, 3)
            )
            _flor_orquidea(
                m,
                d,
                fin,
                a2 + w[1] - lado * 0.30,
                -0.02 + w[2],
                0.094 * (1 - 0.42 * (v - 0.5)),
                np.clip(base_c * r.uniform(0.95, 1.03), 0, 1),
            )
        if d < 2:
            for j in range(3):
                p = P[-1] + vec(np.cos(az) * 0.008 * j, -0.010 * j - 0.004, np.sin(az) * 0.008 * j)
                torno(
                    m,
                    [[(0, -0.008), (0.0042, -0.003), (0.0045, 0.002), (0.0026, 0.0062), (0, 0.008)]],
                    (14, 5, 3)[d],
                    R_["petalo"],
                    base_c * np.array([0.86, 0.9, 0.8]),
                    p,
                )
    return m, (0.070, 0.115)


# ---------------------------------------------------------------- Sol y flores
def _disco(m, d, c, az, el, rad, rec, tt, giro, nl, na):
    """Hoja redonda de geranio: u = giro alrededor del pecíolo, v = radio."""
    u = np.linspace(-1, 1, na + 1)
    v = np.linspace(0, 1, nl + 1)
    Vv, Uu = np.meshgrid(v, u, indexing="ij")
    th = Uu * 2.86
    rr = rad * Vv * (1 + 0.075 * np.cos(th * 7) * Vv - 0.10 * (np.abs(Uu) > 0.98))
    Z = rad * (0.30 * Vv**2 + 0.07 * np.sin(th * 7 + 1) * Vv**2)
    P = curvar(rr * np.cos(th), rr * np.sin(th), Z, c, az, el, rad * 2, 0.2, giro=giro)
    m.rejilla(P, np.stack([rec[0] + (rec[2] - rec[0]) * (Uu + 1) / 2, rec[1] + (rec[3] - rec[1]) * Vv], -1), tt)


def geranio(d, s):
    m = Malla()
    r = azar(s)
    ys = maceta(m, d, "barro", 0.090, 0.066, 0.145)
    col = [(0.86, 0.10, 0.13), (0.93, 0.34, 0.50), (0.96, 0.93, 0.92), (0.94, 0.36, 0.18)][s % 4]
    for i in range(52):
        f = i / 51
        az = i * AUREO
        tr = r.normal(0, 0.12, 4)
        el = L(0.18, 1.35, f) + tr[0]
        la = L(0.085, 0.175, f) * r.uniform(0.88, 1.1)
        tt = tono(r, 0.18, 0.06)
        if d == 2 and i % 2:
            continue
        b = vec(np.cos(az) * 0.02 * (1 - f), ys + 0.05 * f, np.sin(az) * 0.02 * (1 - f))
        fin, e, _ = tallo(
            m, d, b, az, el, la, -0.15, 0.0022, 0.0015, tinte=(0.86, 0.92, 0.62), n=(8, 2, 1), lad=(8, 3, 3)
        )
        _disco(
            m,
            d,
            fin,
            az + tr[1],
            L(-0.12, 0.22, f) + tr[2],
            L(0.034, 0.024, f) * (1.35 if d == 2 else 1),
            R_["geranio"],
            tt,
            tr[3],
            (7, 2, 1)[d],
            (42, 10, 5)[d],
        )
    for i in range(7):
        az = i * AUREO + 0.6 + r.normal(0, 0.2)
        el = L(1.10, 1.5, i / 6)
        al = r.uniform(0.235, 0.295)
        fin, e, _ = tallo(
            m,
            d,
            vec(0, ys + 0.03, 0),
            az,
            el,
            al,
            0.10,
            0.0022,
            0.0018,
            tinte=(0.82, 0.92, 0.60),
            n=(9, 3, 1),
            lad=(8, 4, 3),
        )
        nf = 20
        for j in range(nf):
            y = 1 - (j + 0.5) / nf * 1.12
            rr = np.sqrt(max(0, 1 - y * y))
            a = j * AUREO
            D = unit(vec(rr * np.cos(a), y, rr * np.sin(a)) + r.normal(0, 0.16, 3))
            c = fin + D * vec(0.025, 0.019, 0.025) * r.uniform(0.80, 1.12) + vec(0, 0.004, 0)
            tt = np.clip(np.array(col) * r.uniform(0.86, 1.08), 0, 1)
            q = r.uniform(0, 6)
            if d == 2:
                continue
            T1 = unit(np.cross(D, vec(0.3, 1, 0.2)))
            T2 = np.cross(D, T1)
            rec = R_["petalo_geranio"]
            np_ = 5 if d == 0 else 1
            if d == 0:
                for k in range(5):
                    aa = q + k * 2 * np.pi / 5
                    E = np.cos(aa) * T1 + np.sin(aa) * T2
                    F_ = np.cross(D, E)
                    lp = 0.0145
                    v = np.array([0.04, 0.30, 0.58, 0.80, 0.94, 1.0])
                    an_ = np.array([0.10, 0.24, 0.40, 0.41, 0.27, 0.06])
                    w_ = np.array([-1, 0, 1.0])
                    P = (
                        c
                        + (v[:, None] * lp)[..., None] * E
                        + ((an_[:, None] * w_[None]) * lp)[..., None] * F_
                        + (
                            (v[:, None] ** 1.5 * 0.30 - 0.10 * w_[None] ** 2 * v[:, None] + 0.03 * np.sin(k * 2 + j))
                            * lp
                        )[..., None]
                        * D
                    )
                    m.rejilla(
                        P,
                        np.stack(
                            np.broadcast_arrays(
                                rec[0] + (rec[2] - rec[0]) * (w_[None] + 1) / 2, rec[1] + (rec[3] - rec[1]) * v[:, None]
                            ),
                            -1,
                        ),
                        tt,
                    )
            else:
                lp = 0.0115
                P = np.array([c + T1 * lp, c + T2 * lp, c - T1 * lp, c - T2 * lp])
                m.agrega(
                    P,
                    [
                        [rec[0], L(rec[1], rec[3], 0.5)],
                        [rec[2], L(rec[1], rec[3], 0.5)],
                        [rec[2], rec[3]],
                        [rec[0], rec[3]],
                    ],
                    tt,
                    [[0, 2, 1], [0, 3, 2]],
                )
        if d == 2:  # de lejos, el ramo es una cúpula baja con los bordes irregulares: doce flores grandes
            for j in range(12):
                y = 1 - (j + 0.5) / 12 * 1.05
                rr = np.sqrt(max(0, 1 - y * y))
                a = j * AUREO + i
                D = vec(rr * np.cos(a), y, rr * np.sin(a))
                c = fin + D * vec(0.026, 0.019, 0.026) + vec(0, 0.004, 0)
                T1 = unit(np.cross(D, vec(0.3, 1, 0.2)))
                T2 = np.cross(D, T1)
                lp = 0.0165
                rec = R_["petalo_geranio"]
                m.agrega(
                    np.array([c + T1 * lp, c + T2 * lp, c - T1 * lp, c - T2 * lp]),
                    [
                        [rec[0], L(rec[1], rec[3], 0.5)],
                        [rec[2], L(rec[1], rec[3], 0.5)],
                        [rec[2], rec[3]],
                        [rec[0], rec[3]],
                    ],
                    np.clip(np.array(col) * (0.86 + 0.22 * ((j * 7) % 5) / 4), 0, 1),
                    [[0, 2, 1], [0, 3, 2]],
                )
    return m, (0.090, 0.145)


def _espiga_lavanda(m, p, D, tt, r):
    """Espiga de cerca: anillos de cálices estriados, cada uno con su boca, y alguna flor ya abierta. En muchas, el primer anillo va suelto, más abajo."""
    A = unit(np.cross(D, vec(0.3, 0.2, 1)))
    B = np.cross(D, A)
    suelta = r.random() < 0.55
    g = r.uniform(0, 6.28)
    alt, ang, sube, tam = [], [], [], []
    for j in range(8 + suelta):
        q = j - suelta
        f = max(q, 0) / 7
        n = 5 if q < 0 or q > 6 else 7
        h = 0.0015 if q < 0 else (0.0125 if suelta else 0.0015) + 0.0054 * q
        for k in range(n):
            alt.append(h + r.normal(0, 0.0005))
            ang.append(g + j * 0.48 + k * 2 * np.pi / n + r.normal(0, 0.10))
            sube.append(L(0.85, 2.1, f**1.6) * r.uniform(0.85, 1.2))
            tam.append(L(1.0, 0.74, f**2) * r.uniform(0.90, 1.10))
    alt, ang, sube, tam = map(np.array, (alt, ang, sube, tam))
    E = np.cos(ang)[:, None] * A + np.sin(ang)[:, None] * B
    X = unit(D * sube[:, None] + E)
    b = p + D * alt[:, None] + E * 0.0009
    U = unit(np.cross(X, D + E * 0.01))
    V = np.cross(X, U)
    N = len(b)
    tubo(
        m,
        [p, p + D * alt.max() * 0.5, p + D * (alt.max() + 0.003)],
        [0.0009, 0.0008, 0.0004],
        3,
        R_["tallo"],
        (0.62, 0.62, 0.60),
    )
    th = np.linspace(0, 2 * np.pi, 5)
    S, R = np.array([0, 0.46, 1.0]), np.array([0.00066, 0.00116, 0.00094])
    ro = np.cos(th)[None, :, None] * U[:, None] + np.sin(th)[None, :, None] * V[:, None]
    P = (
        b[:, None, None]
        + X[:, None, None] * (0.0062 * tam[:, None] * S)[..., None, None]
        + ro[:, None] * (tam[:, None] * R)[..., None, None]
    )
    e0 = R_["espiga"]
    cu, cv = (r.integers(0, 7, N) + 0.5) / 7, (2 * r.integers(0, 5, N) + 0.42) / 11
    UV = np.stack(
        np.broadcast_arrays(
            L(e0[0], e0[2], cu[:, None, None] + (th / 6.2832 - 0.5)[None, None] * 0.56 / 7),
            L(e0[1], e0[3], cv[:, None, None] + (0.30 - 0.56 * S)[None, :, None] / 11),
        ),
        -1,
    )
    C = (
        np.clip(np.asarray(tt) * np.array([[0.86, 0.98, 0.80], [1.0, 1.0, 1.0], [1.12, 1.06, 1.12]]), 0, 1)[
            None, :, None
        ]
        .repeat(N, 0)
        .repeat(5, 2)
    )
    k = np.arange(N)[:, None, None] * 15
    f = np.array([[a * 5 + c, a * 5 + c + 1, a * 5 + c + 6, a * 5 + c + 5] for a in range(2) for c in range(4)])
    I = np.concatenate([(k + f[None][..., [0, 1, 2]]).reshape(-1, 3), (k + f[None][..., [0, 2, 3]]).reshape(-1, 3)])
    m.agrega(P, UV, C.reshape(-1, 3), I, ro[:, None].repeat(3, 1).reshape(-1, 3))
    ab = np.flatnonzero(r.random(N) < 0.17 * np.clip(1.6 - alt / alt.max(), 0, 1) + 0.05)
    M = len(ab)
    t2 = (np.arange(5)[:, None] * 72 + [-17, 17, 36]).ravel() * np.pi / 180
    ra = (np.array([0.0034, 0.0034, 0.0027, 0.0027, 0.0034])[:, None] * [1, 1, 0.60]).ravel()
    K = len(ra)
    pe = R_["petalo"]  # corola de cinco lóbulos romos, tres mayores
    bo = b[ab] + X[ab] * (0.0062 * tam[ab])[:, None]
    rim = (
        bo[:, None]
        + X[ab][:, None] * 0.0019
        + (np.cos(t2) * ra)[None, :, None] * V[ab][:, None]
        + (np.sin(t2) * ra)[None, :, None] * U[ab][:, None]
    )
    Q = np.concatenate([bo[:, None] + X[ab][:, None] * 0.0002, rim], 1)
    uv = np.concatenate([[[0.5, 0.10]], np.stack([0.5 + 0.34 * np.sin(t2) * ra / 0.0036, np.full(K, 0.80)], -1)])
    uv = np.stack([L(pe[0], pe[2], uv[:, 0]), L(pe[1], pe[3], uv[:, 1])], -1)
    NN = np.concatenate([X[ab][:, None], unit(X[ab][:, None] - (rim - bo[:, None]) * 90)], 1)
    m.agrega(
        Q,
        np.tile(uv, (M, 1)),
        np.tile(np.concatenate([[(0.46, 0.32, 0.74)], np.tile((0.66, 0.55, 0.94), (K, 1))]), (M, 1)),
        (
            np.arange(M)[:, None, None] * (K + 1) + np.array([[0, 1 + (i + 1) % K, 1 + i] for i in range(K)])[None]
        ).reshape(-1, 3),
        NN.reshape(-1, 3),
    )


def lavanda(d, s):
    m = Malla()
    r = azar(s)
    ys = maceta(m, d, "barro", 0.080, 0.060, 0.130)
    rec = R_["lavanda"]
    for i in range(46):
        f = i / 45
        az = i * AUREO
        el = L(0.70, 1.48, f) + r.normal(0, 0.07)
        la = L(0.10, 0.155, f) * r.uniform(0.85, 1.1)
        b = vec(np.cos(az) * 0.030 * (1 - f), ys, np.sin(az) * 0.030 * (1 - f))
        tt = tono(r, 0.20)
        w = r.uniform(0, 6)
        if d == 2 and i % 2:
            continue
        P, e = arco(b, az, el, la, -0.10, (4, 3, 2)[d])
        if d == 0:
            tubo(m, P, 0.0010, 3, R_["tallo"], (0.80, 0.80, 0.66))
        nh = (9, 5, 3)[d]
        for j in range(nh):
            v = (j + 0.5) / nh
            p = np.array([np.interp(v * (len(P) - 1), np.arange(len(P)), P[:, k]) for k in range(3)])
            for lado in (0, np.pi):
                hoja(
                    m,
                    p,
                    w + j * 1.57 + lado,
                    0.75,
                    0.036 * (1.3 if d else 1),
                    0.0042 * (1, 1.8, 3.6)[d],
                    rec,
                    tt,
                    "eliptica",
                    0.5,
                    0.3 if d == 0 else 0,
                    0,
                    1,
                    (5, 2, 2)[d],
                    (1, 0, 0)[d],
                )
    for i in range(38):
        f = i / 37
        az = i * AUREO + 0.9
        el = L(0.92, 1.50, f) + r.normal(0, 0.05)
        la = r.uniform(0.225, 0.295)
        b = vec(np.cos(az) * 0.024 * (1 - f), ys + 0.02, np.sin(az) * 0.024 * (1 - f))
        tt = tono(r, 0.22)
        if d == 2 and i % 3 == 1:
            continue
        P, e = arco(b, az, el, la, -0.12, (6, 3, 2)[d])
        tubo(m, P, 0.0010 if d == 0 else 0.0009, (4, 3, 3)[d], R_["tallo"], (0.78, 0.84, 0.66))
        D = unit(P[-1] - P[-2])
        if d == 0:
            _espiga_lavanda(m, P[-1], D, tt, np.random.default_rng(1000 * s + i))
            continue
        q = (0, 5, 3)[d]
        t = np.linspace(0, 1, q)
        rad = np.array([0.003, 0.0060, 0.0058, 0.0048, 0.0006]) if d == 1 else np.array([0.0032, 0.0064, 0.0010])
        tubo(m, P[-1] + D * (t * 0.050)[:, None], rad, (0, 5, 3)[d], R_["espiga"], tt)
    return m, (0.080, 0.130)


def hortensia(d, s):
    """Hortensia: hojas opuestas en sierra y pomos redondos de florecillas de cuatro sépalos. Azul violeta (1) o rosada (2)."""
    m = Malla()
    r = azar(s + 700)
    ys = maceta(m, d, "barro", 0.108, 0.080, 0.165)
    azul = s % 2 == 1
    cols = np.array(
        [(0.17, 0.24, 0.74), (0.33, 0.25, 0.72), (0.36, 0.46, 0.88)]
        if azul
        else [(0.80, 0.17, 0.36), (0.88, 0.36, 0.56), (0.72, 0.22, 0.52)]
    )
    re, rs = R_["hoja_hortensia"], R_["sepalo"]
    n = 7
    for i in range(n):
        f = i / (n - 1)
        az = i * AUREO + r.normal(0, 0.12)
        el = L(0.86, 1.50, f) + r.normal(0, 0.04)
        la = L(0.235, 0.285, f) * r.uniform(0.94, 1.06)
        b = vec(np.cos(az) * 0.022 * (1 - f), ys - 0.002, np.sin(az) * 0.022 * (1 - f))
        cu = L(-0.25, 0.0, f)
        k = (10, 4, 2)[d]
        P, e = arco(b, az, el, la, cu, k + 1)
        tubo(m, P, np.linspace(0.0044, 0.0030, k + 1), (9, 4, 3)[d], R_["tallo"], (0.80, 0.72, 0.50))
        fin = P[-1]
        T_ = unit(P[-1] - P[-2])
        for j in range(4):  # pares de hojas opuestas, cada par girado un cuarto de vuelta
            v = L(0.30, 0.96, j / 3)
            p = curvar(np.array([v * la]), np.zeros(1), np.zeros(1), b, az, el, la, cu)[0]
            for q in (0, 1):
                w = r.normal(0, 1, 5)
                tt = tono(r, 0.20, 0.05)
                esc = L(1.12, 0.82, j / 3) * r.uniform(0.90, 1.08)
                if d == 2 and (j + q) % 2:
                    continue
                a2 = az + j * np.pi / 2 + q * np.pi + w[0] * 0.16
                e2 = L(-0.02, 0.42, j / 3) + w[1] * 0.14
                pe, e3 = arco(p, a2, e2 + 0.2, 0.020, 0.3, 3)
                if d < 2:
                    tubo(m, pe, [0.0020, 0.0018, 0.0016], (6, 3)[d], R_["tallo"], (0.84, 0.90, 0.56))
                hoja(
                    m,
                    pe[-1],
                    a2,
                    e2,
                    0.122 * esc * (1, 1, 1.25)[d],
                    0.084 * esc * (1, 1, 1.25)[d],
                    re,
                    tt,
                    "ovada",
                    0.85,
                    0.30,
                    0.012,
                    2.5,
                    (26, 5, 2)[d],
                    (4, 1, 1)[d],
                    giro=w[2] * 0.22,
                    sierra=0.055 if d == 0 else 0,
                )
        R = r.uniform(0.066, 0.080) * L(0.94, 1.05, f)
        c = fin + T_ * R * 0.52
        base = cols[int(r.integers(3))]
        ph = r.uniform(0, 6)
        q = np.array([R * 0.86, R * 0.70, R * 0.86])
        th, ph_ = np.linspace(0, 2 * np.pi, (13, 9, 7)[d]), np.linspace(1.35, -1.2, (8, 5, 4)[d])
        G = np.stack(
            [
                np.cos(ph_)[:, None] * np.cos(th)[None],
                np.sin(ph_)[:, None] * np.ones_like(th)[None],
                np.cos(ph_)[:, None] * np.sin(th)[None],
            ],
            -1,
        )
        m.rejilla(
            c + G * q,
            np.stack(
                np.broadcast_arrays(
                    L(rs[0], rs[2], 0.5 + 0.3 * np.sin(th))[None], L(rs[1], rs[3], 0.5 + 0.3 * np.sin(ph_))[:, None]
                ),
                -1,
            ),
            np.clip(base * (0.42, 0.42, 0.62)[d] + vec(0.02, 0.05, 0.0), 0, 1),
            cerrada=True,
        )  # fondo del pomo
        nf = 54
        for j in range(nf):
            y = 1 - (j + 0.5) / nf * 1.62
            rr = np.sqrt(max(0, 1 - y * y))
            a = j * AUREO + ph
            z = r.normal(0, 1, 6)
            D = unit(vec(rr * np.cos(a), y, rr * np.sin(a)) + z[:3] * 0.09)
            p = c + D * vec(R, R * 0.82, R) * (1 + 0.055 * z[3])
            mez_ = r.random()
            lp = 0.0172 * r.uniform(0.88, 1.12)
            gi = r.uniform(0, 1.57)
            if d == 2 and j % 3:
                continue
            col = np.clip(L(base, cols[j % 3], 0.5 * mez_) * r.uniform(0.84, 1.12), 0, 1)
            claro = L(col, np.array([0.94, 0.95, 0.84]), 0.42)
            T1 = unit(np.cross(D, vec(0.3, 1, 0.2)))
            T2 = np.cross(D, T1)
            vs, an_, w_ = (
                np.array([0.03, 0.26, 0.55, 0.82, 1.0]),
                np.array([0.10, 0.36, 0.56, 0.44, 0.07]),
                np.array([-1, 0, 1.0]),
            )
            if d < 2:
                for k in range(4):
                    aa = gi + k * np.pi / 2
                    E = np.cos(aa) * T1 + np.sin(aa) * T2
                    F_ = np.cross(D, E)
                    al = lp * (1 + 0.10 * np.sin(k * 2.3 + j))
                    lev = 0.0012 * (k % 2)
                    if d == 1:  # de media distancia cada sépalo es una cometa de dos triángulos
                        m.agrega(
                            np.array(
                                [
                                    p + D * lev,
                                    p + E * al * 0.56 - F_ * al * 0.60 + D * (lev + 0.08 * al),
                                    p + E * al * 1.04 + D * (lev - 0.16 * al),
                                    p + E * al * 0.56 + F_ * al * 0.60 + D * (lev + 0.08 * al),
                                ]
                            ),
                            [
                                [L(rs[0], rs[2], 0.5), rs[1]],
                                [rs[0], L(rs[1], rs[3], 0.55)],
                                [L(rs[0], rs[2], 0.5), rs[3]],
                                [rs[2], L(rs[1], rs[3], 0.55)],
                            ],
                            np.array([claro, col, col, col]),
                            [[0, 2, 1], [0, 3, 2]],
                        )
                        continue
                    Q = (
                        p
                        + (vs[:, None] * al)[..., None] * E
                        + ((an_[:, None] * w_[None]) * al)[..., None] * F_
                        + (
                            (
                                0.10 * vs[:, None]
                                - 0.26 * vs[:, None] ** 2.2
                                + 0.16 * w_[None] ** 2 * vs[:, None] * (1 - vs[:, None] * 0.7)
                            )
                            * al
                            + lev
                        )[..., None]
                        * D
                    )
                    m.rejilla(
                        Q,
                        np.stack(
                            np.broadcast_arrays(
                                rs[0] + (rs[2] - rs[0]) * (w_[None] + 1) / 2, rs[1] + (rs[3] - rs[1]) * vs[:, None]
                            ),
                            -1,
                        ),
                        np.stack([np.broadcast_to(L(claro, col, min(1, v * 1.5)), (3, 3)) for v in vs]).reshape(-1, 3),
                    )
                if d == 0:
                    o = p + D * 0.0022
                    ce = 0.0021
                    V = np.array([o + D * ce, o + T1 * ce, o + T2 * ce, o - T1 * ce, o - T2 * ce])
                    u = R_["ceramica"]
                    m.agrega(
                        V,
                        np.tile([L(u[0], u[2], 0.5), L(u[1], u[3], 0.5)], (5, 1)),
                        np.clip(L(col, np.array([0.9, 0.92, 0.72]), 0.55), 0, 1),
                        [[0, 2, 1], [0, 3, 2], [0, 4, 3], [0, 1, 4]],
                    )
            else:
                lp *= 1.75
                m.agrega(
                    np.array(
                        [
                            p + (np.cos(gi) * T1 + np.sin(gi) * T2) * lp,
                            p + (-np.sin(gi) * T1 + np.cos(gi) * T2) * lp,
                            p - (np.cos(gi) * T1 + np.sin(gi) * T2) * lp,
                            p + (np.sin(gi) * T1 - np.cos(gi) * T2) * lp,
                        ]
                    )
                    + D * 0.003,
                    [[rs[0], L(rs[1], rs[3], 0.5)], [rs[2], L(rs[1], rs[3], 0.5)], [rs[2], rs[3]], [rs[0], rs[3]]],
                    np.clip(L(col, claro, 0.3), 0, 1),
                    [[0, 2, 1], [0, 3, 2]],
                )
    return m, (0.108, 0.165)


def _arbusto(m, d, r, ys, ramas, largo, el0, el1, curva, hojas, fhoja, r0=0.0045, tinte=(1, 1, 1), tronco=0.04):
    """Ramas leñosas con hojas alternas; devuelve los extremos."""
    if tronco:
        tubo(
            m,
            [[0, ys - 0.004, 0], [0.003, ys + tronco * 0.6, 0.002], [0, ys + tronco, 0]],
            [0.0085, 0.0075, 0.0065],
            (7, 5, 3)[d],
            R_["corteza"],
        )
    fines = []
    for i in range(ramas):
        f = i / max(1, ramas - 1)
        az = i * AUREO + r.normal(0, 0.15)
        el = L(el0, el1, f) + r.normal(0, 0.07)
        la = largo * r.uniform(0.80, 1.12) * L(0.86, 1.05, f)
        cu = curva * r.uniform(0.6, 1.3)
        b = vec(0, ys + tronco * L(0.55, 1.0, f), 0)
        n = (14, 5, 3)[d]
        P, e = arco(b, az, el, la, cu, n)
        tubo(m, P, np.linspace(r0, r0 * 0.32, n), (9, 5, 3)[d], R_["corteza"], tinte)
        for j in range(hojas):
            v = 0.20 + 0.80 * (j + 0.5) / hojas
            w = r.normal(0, 1, 4)
            tt = tono(r, 0.20, 0.05)
            if d == 2 and j % 2:
                continue
            p = curvar(np.array([v * la]), np.zeros(1), np.zeros(1), b, az, el, la, cu)[0]
            fhoja(p, az + j * AUREO, w, v, tt)
        fines.append((P[-1], az, e))
    return fines


def cantuta(d, s):
    m = Malla()
    r = azar(s)
    ys = maceta(m, d, "barro", 0.100, 0.074, 0.160)

    def fh(p, a, w, v, tt):
        hoja(
            m,
            p,
            a,
            0.35 + w[0] * 0.25,
            0.032 * (1.35 if d == 2 else 1),
            0.0125 * (1.5 if d == 2 else 1),
            R_["cantuta"],
            tt,
            "eliptica",
            0.4 + w[1] * 0.2,
            0.2,
            0,
            1,
            (9, 2, 2)[d],
            (2, 0, 0)[d],
        )

    fin = _arbusto(m, d, r, ys, 15, 0.30, 0.62, 1.50, 0.55, 17, fh, 0.0042, tronco=0.05)
    rec = R_["tubo_cantuta"]
    for i, (p, az, e) in enumerate(fin):
        for k in range(3 if i % 3 else 2):
            a = az + (k - 1) * 0.8 + r.normal(0, 0.2)
            la = r.uniform(0.052, 0.064)
            el = -0.95 + r.normal(0, 0.14)
            pq, e2 = arco(p, a, 0.2, 0.016, 1.1, 3)
            if d < 2:
                tubo(m, pq, 0.0011, 3, R_["tallo"], (0.8, 0.8, 0.5))
            n = (12, 4, 2)[d]
            P, e3 = arco(pq[-1], a, el, la, 0.30, n)
            tubo(
                m,
                P,
                np.interp(np.linspace(0, 1, n), [0, 0.15, 0.8, 1], [0.0034, 0.0046, 0.0060, 0.0074]),
                (16, 6, 4)[d],
                rec,
            )
            if d < 2:
                for q in range(5):
                    aa = q * 2 * np.pi / 5
                    T = unit(P[-1] - P[-2])
                    A = unit(np.cross(T, vec(0.2, 1, 0.1)))
                    B = np.cross(T, A)
                    E = np.cos(aa) * A + np.sin(aa) * B
                    F_ = np.cross(T, E)
                    c = P[-1] + E * 0.0066
                    u0, v0, u1, v1 = rec
                    vv = L(v0, v1, 0.92)
                    q0 = np.array([0, 0.35, 0.7, 1.0]) if d == 0 else np.array([0, 1.0])
                    an_ = np.array([1, 1.02, 0.74, 0.12]) if d == 0 else np.array([1, 0.1])
                    w_ = np.array([-1, 0, 1.0])
                    P2 = (
                        c
                        + ((q0 * 0.0092)[:, None] * np.ones(3))[..., None] * E
                        + ((q0**1.6 * 0.0022)[:, None] * np.ones(3))[..., None] * T
                        + ((an_ * 0.0037)[:, None] * w_[None])[..., None] * F_
                    )
                    m.rejilla(
                        P2,
                        np.stack(
                            np.broadcast_arrays(L(u0, u1, 0.5 + 0.18 * w_[None]), L(vv, L(v0, v1, 0.99), q0[:, None])),
                            -1,
                        ),
                        (1, 0.92, 0.92),
                    )
                if d == 0:
                    for q in range(3):
                        c = P[-1]
                        T = unit(P[-1] - P[-2])
                        tubo(
                            m,
                            [c - T * 0.005, c + T * (0.012 + q * 0.002) + vec(0.001 * (q - 1), 0, 0.001 * (q - 1))],
                            0.0005,
                            3,
                            R_["ceramica"],
                            (0.95, 0.80, 0.35),
                        )
    return m, (0.100, 0.160)


def _flor_buganvilla(m, b, T, la, abierta):
    """La flor de verdad: un tubito crema del grosor de un alfiler que se abre en estrella. Sin abrir, un capullo verdoso."""
    T = unit(T)
    A = unit(np.cross(T, vec(0.2, 0.3, 1)))
    B = np.cross(T, A)
    b = np.asarray(b, float)
    u0, v0, u1, v1 = R_["ceramica"]
    if not abierta:
        tubo(
            m,
            [b, b + T * la * 0.55, b + T * la * 0.9, b + T * la],
            [0.0009, 0.0010, 0.0013, 0.0004],
            5,
            R_["ceramica"],
            (0.80, 0.86, 0.52),
        )
        return
    tubo(m, [b, b + T * la * 0.5, b + T * la], [0.0010, 0.0009, 0.0014], 5, R_["ceramica"], (0.93, 0.92, 0.68))
    th = np.linspace(0, 2 * np.pi, 11)
    ra = np.stack([np.full(11, 0.0012), np.where(np.arange(11) % 2, 0.0030, 0.0043)])
    alza = np.array([[0.0], [0.0007]])
    P = (
        b
        + T * la
        + (ra * np.cos(th))[..., None] * A
        + (ra * np.sin(th))[..., None] * B
        + (np.ones((2, 11)) * alza)[..., None] * T
    )
    m.rejilla(
        P,
        np.stack(
            [
                u0 + (u1 - u0) * np.broadcast_to(th / 6.2832, (2, 11)),
                v0 + (v1 - v0) * np.array([[0.2], [0.8]]) * np.ones((2, 11)),
            ],
            -1,
        ),
        (1.0, 0.98, 0.90),
        cerrada=True,
    )
    c = b + T * (la - 0.0007)
    m.agrega(
        np.concatenate([P[0, :-1], [c]]),
        np.tile([(u0 + u1) / 2, (v0 + v1) / 2], (11, 1)),
        (0.86, 0.84, 0.50),
        [[i, (i + 1) % 10, 10] for i in range(10)],
    )


def buganvilla(d, s):
    m = Malla()
    r = azar(s)
    ys = maceta(m, d, "barro", 0.100, 0.074, 0.160)
    col = [(0.92, 0.36, 0.12), (0.80, 0.09, 0.44), (0.66, 0.10, 0.60)][s % 3]

    def fh(p, a, w, v, tt):
        if v < 0.78:
            hoja(
                m,
                p,
                a,
                0.30 + w[0] * 0.25,
                0.042 * (1.25 if d == 2 else 1),
                0.027 * (1.2 if d == 2 else 1),
                R_["buganvilla"],
                tt,
                "ovada",
                0.5,
                0.2,
                0.02 if d == 0 else 0,
                1,
                (10, 3, 2)[d],
                (2, 1, 0)[d],
            )
        if v > 0.42:
            q = p + vec(0, 0.006, 0)
            T = unit(vec(np.cos(a) * 0.7 + w[1] * 0.3, 0.75, np.sin(a) * 0.7 + w[2] * 0.3))
            A = unit(np.cross(T, vec(0.3, 0.2, 1)))
            B = np.cross(T, A)
            tc = np.clip(np.array(col) * (1 + w[3] * 0.05), 0, 1)
            for k in range(3):
                aa = k * 2.0944 + w[0]
                D = unit(np.cos(aa) * A + np.sin(aa) * B + T * 0.75)
                a2, e2 = np.arctan2(D[2], D[0]), np.arcsin(np.clip(D[1], -1, 1))
                hoja(
                    m,
                    q,
                    a2,
                    e2,
                    0.031 * (1.25 if d == 2 else 1),
                    0.025 * (1.2 if d == 2 else 1),
                    R_["bractea"],
                    tc,
                    "ovada",
                    0.25,
                    0.22,
                    0.03 if d == 0 else 0,
                    1.5,
                    (10, 3, 2)[d],
                    (3, 1, 0)[d],
                )
                if d == 0 and k < 2:
                    x = np.abs(w[2 + k]) * 97 % 1
                    _flor_buganvilla(
                        m, q + D * 0.0015, T * 0.9 + D * 0.42, 0.0125 + 0.0035 * x, k == 0 or x > 0.7
                    )  # cada una nace al pie de una bráctea

    _arbusto(m, d, r, ys, 13, 0.31, 0.52, 1.46, 0.95, 13, fh, 0.0044, tronco=0.06)
    return m, (0.100, 0.160)


# ---------------------------------------------------------------- Suculentas y cactus
def echeveria(d, s):
    m = Malla()
    r = azar(s)
    ys = maceta(m, d, "barro", 0.062, 0.046, 0.078, tierra=0.90)
    n = (46, 40, 22)[d]
    tt0 = [(1, 1, 1), (0.98, 0.90, 0.93), (0.90, 0.98, 0.95)][s % 3]
    for i in range(46):
        f = i / 45
        az = i * AUREO
        w = r.normal(0, 1, 2)
        if d == 2 and i % 2:
            continue
        la = L(0.064, 0.014, f**0.9)
        el = L(0.16, 1.42, f**0.85) + w[0] * 0.03
        b = vec(np.cos(az) * 0.006, ys + 0.010 + 0.012 * f, np.sin(az) * 0.006)
        if d < 2:
            hoja_gorda(
                m,
                b,
                az,
                el,
                la,
                la * 0.58,
                la * 0.115,
                R_["echeveria"],
                np.clip(np.array(tt0) * (1 + w[1] * 0.03), 0, 1),
                "espatula",
                -0.55,
                (16, 4, 2)[d],
                (18, 7, 4)[d],
                0.24,
            )
        else:
            hoja(m, b, az, el, la, la * 0.80, R_["echeveria"], tt0, "espatula", -0.5, 0.15, 0, 1, 3, 0)
    return m, (0.062, 0.078)


def sabila(d, s):
    m = Malla()
    r = azar(s)
    ys = maceta(m, d, "barro", 0.092, 0.068, 0.148)
    n = 17
    for i in range(n):
        f = i / (n - 1)
        az = i * AUREO + r.normal(0, 0.1)
        la = L(0.23, 0.30, np.sin(f * 2.7)) * r.uniform(0.90, 1.07)
        el = L(0.62, 1.44, f) + r.normal(0, 0.05)
        cu = L(-0.62, -0.10, f)
        an = L(0.046, 0.034, f)
        tt = tono(r, 0.12)
        b = vec(np.cos(az) * 0.016 * (1 - f), ys - 0.003 + 0.014 * f, np.sin(az) * 0.016 * (1 - f))
        hoja_gorda(
            m, b, az, el, la, an, 0.0085, R_["sabila"], tt, "sabila", cu, (22, 7, 3)[d], (16, 7, 4)[d], 0.34, 0.25
        )
        if d == 0:
            for lado in (-1, 1):
                v = np.linspace(0.06, 0.90, 11)
                w = PERFILES["sabila"](v) * an / 2
                X = np.stack([v * la - 0.0022, v * la + 0.0022, v * la + 0.0014], 1)
                Y = lado * np.stack([w, w, w + 0.0034], 1)
                Z = np.stack([w * 0.34] * 3, 1)
                P = curvar(X, Y, Z, b, az, el, la, cu)
                k = np.arange(11)[:, None] * 3
                rec = R_["ceramica"]
                m.agrega(P, np.tile([rec[0] + 0.02, rec[1] + 0.02], (33, 1)), (0.93, 0.90, 0.66), k + [0, 1, 2])
    return m, (0.092, 0.148)


def _espinas(m, r, c, N, T, cuantas, largo, color, ancho=0.0007, cono=False):
    """Abanico de espinas en una areola."""
    B = np.cross(N, T)
    rec = R_["ceramica"]
    P, I = [], []
    for k in range(cuantas):
        a = k * 2 * np.pi / max(1, cuantas - 1) + r.uniform(-0.2, 0.2)
        D = unit(N * (0.55 if k else 1.6) + (np.cos(a) * T + np.sin(a) * B) * (1.0 if k else 0.1))
        l = largo * r.uniform(0.7, 1.1) * (1.25 if k == 0 else 1)
        W = unit(np.cross(D, N + 0.01)) * ancho
        j = len(P)
        if cono:  # espina con volumen y un poco curva
            W2 = np.cross(D, unit(W)) * ancho
            m1 = c + D * l * 0.55 + N * l * 0.03
            for q, e in ((c, 1.0), (m1, 0.55)):
                P += [q + W * e, q + (-0.5 * W + 0.866 * W2) * e, q + (-0.5 * W - 0.866 * W2) * e]
            P.append(c + D * l)
            I += (
                [[j + a, j + (a + 1) % 3, j + 3 + a] for a in range(3)]
                + [[j + (a + 1) % 3, j + 3 + (a + 1) % 3, j + 3 + a] for a in range(3)]
                + [[j + 3 + a, j + 3 + (a + 1) % 3, j + 6] for a in range(3)]
            )
        else:
            P += [c - W, c + W, c + D * l]
            I.append([j, j + 1, j + 2])
    m.agrega(P, np.tile([rec[0] + 0.02, rec[1] + 0.02], (len(P), 1)), color, I)


def barril(d, s):
    m = Malla()
    r = azar(s)
    ys = maceta(m, d, "cemento", 0.092, 0.080, 0.105, (0.72, 0.70, 0.66))
    nc = (22, 22, 11)[d]
    an = (34, 10, 4)[d]
    Rb, He = 0.083, 0.150
    rec = R_["barril"]
    ph = np.linspace(0.0, 1, an + 1)
    y = ys - 0.012 + He * ph
    pr = Rb * np.sqrt(np.clip(1 - ((ph - 0.47) / 0.56) ** 2, 0, 1))
    pr = np.where(ph > 0.93, pr * L(1, 0.55, (ph - 0.93) / 0.07), pr)
    y = y - 0.012 * (ph > 0.97)
    for i in range(nc):
        c = i * 2 * np.pi / nc
        q = np.linspace(-1, 1, 9) if d == 0 else np.array([-1, 0, 1.0])
        th = c + q * np.pi / nc
        k = np.interp(np.abs(q), [0, 0.25, 0.5, 0.75, 1], [1, 0.993, 0.965, 0.915, 0.845])
        P = np.stack(
            np.broadcast_arrays(
                pr[:, None] * k[None] * np.cos(th)[None], y[:, None], pr[:, None] * k[None] * np.sin(th)[None]
            ),
            -1,
        )
        m.rejilla(
            P,
            np.stack(
                np.broadcast_arrays(
                    rec[0] + (rec[2] - rec[0]) * (q[None] + 1) / 2, rec[1] + (rec[3] - rec[1]) * (1 - ph[:, None])
                ),
                -1,
            ),
            (1, 1, 1),
            invertir=True,
        )
        na = (9, 6, 3)[d]
        for j in range(na):
            f = 0.26 + 0.70 * j / (na - 1)
            rr = np.interp(f, ph, pr)
            yy = np.interp(f, ph, y)
            N = unit(vec(np.cos(c) * rr / Rb, (f - 0.47) * 1.7, np.sin(c) * rr / Rb))
            T = unit(np.cross(N, vec(-np.sin(c), 0, np.cos(c))))
            _espinas(
                m,
                r,
                vec(rr * np.cos(c), yy, rr * np.sin(c)),
                N,
                T,
                (7, 4, 3)[d],
                (0.020, 0.020, 0.022)[d] * (1 if j else 0.6),
                np.array([0.95, 0.80, 0.38]) * r.uniform(0.88, 1.05),
                (0.00065, 0.0011, 0.0020)[d],
                d == 0,
            )
    torno(
        m,
        [
            [
                (0.0300, ys + 0.1290),
                (0.0278, ys + 0.1335),
                (0.0212, ys + 0.1364),
                (0.0120, ys + 0.1380),
                (0, ys + 0.1385),
            ]
        ],
        (28, 10, 6)[d],
        R_["fibra"],
        (0.93, 0.85, 0.60),
    )  # la corona de lana, casi a ras
    return m, (0.092, 0.105)


def cereus(d, s):
    m = Malla()
    r = azar(s)
    ys = maceta(m, d, "barro", 0.088, 0.064, 0.140)
    rec = R_["cereus"]
    for col, (x, z, al, rad) in enumerate(
        [(0, 0.004, 0.40, 0.031), (0.042, -0.018, 0.27, 0.026), (-0.036, -0.026, 0.19, 0.024)]
    ):
        al *= r.uniform(0.94, 1.06)
        nc = 7
        an = (40, 9, 3)[d]
        ph = np.linspace(0, 1, an + 1)
        ap = np.where(ph > 0.90, np.sqrt(np.clip(1 - ((ph - 0.90) / 0.10) ** 2, 0, 1)), 1.0) * (
            1 - 0.05 * np.sin(ph * 9 + col)
        )
        ap = ap * np.interp(ph, [0, 0.12, 1], [0.86, 1, 1])
        giro = r.uniform(0, 1)
        c0 = vec(x, ys - 0.004, z)
        inc = vec(x * 0.35, 0, z * 0.35)
        for i in range(nc):
            c = giro + i * 2 * np.pi / nc
            q = (
                np.linspace(-1, 1, 11)
                if d == 0
                else np.array([-1, -0.45, 0, 0.45, 1.0])
                if d == 1
                else np.array([-1, 0, 1.0])
            )
            th = c + q * np.pi / nc
            k = np.interp(np.abs(q), [0, 0.2, 0.4, 0.6, 0.8, 1], [1.05, 1.01, 0.885, 0.77, 0.675, 0.62])
            P = (
                np.stack(
                    np.broadcast_arrays(
                        rad * ap[:, None] * k[None] * np.cos(th)[None],
                        (ph * al)[:, None],
                        rad * ap[:, None] * k[None] * np.sin(th)[None],
                    ),
                    -1,
                )
                + c0
                + ph[:, None, None] * inc
            )
            m.rejilla(
                P,
                np.stack(
                    np.broadcast_arrays(
                        rec[0] + (rec[2] - rec[0]) * (q[None] + 1) / 2, rec[1] + (rec[3] - rec[1]) * ph[:, None]
                    ),
                    -1,
                ),
                (1, 1, 1),
                invertir=True,
            )
            na = max(3, int(al / (0.026, 0.050, 0.11)[d]))
            for j in range(na):
                f = 0.06 + 0.92 * j / (na - 1)
                rr = rad * 1.05 * np.interp(f, ph, ap)
                N = unit(vec(np.cos(c), 0.15 + (f > 0.92) * 1.2, np.sin(c)))
                T = unit(np.cross(N, vec(-np.sin(c), 0, np.cos(c))))
                _espinas(
                    m,
                    r,
                    vec(rr * np.cos(c), f * al, rr * np.sin(c)) + c0 + f * inc,
                    N,
                    T,
                    (6, 3, 2)[d],
                    (0.011, 0.012, 0.014)[d],
                    np.array([0.80, 0.68, 0.48]) * r.uniform(0.8, 1.1),
                    (0.00042, 0.0009, 0.0016)[d],
                    d == 0,
                )
    return m, (0.088, 0.140)


# ---------------------------------------------------------------- Aromáticas
def _agujas(m, C, D, T, la, an, tt, joven, rec):
    """Agujas de romero vistas de cerca: rectas y romas, de lomo redondo; verde oscuro por encima y, por debajo, una felpa blanquecina."""
    N = len(C)
    W = unit(np.cross(D, T))
    G = unit(np.cross(W, D))
    est, anc, baja = np.array([0, 0.28, 0.78, 1.0]), np.array([0.52, 1, 0.92, 0.34]), np.array([0, 0.035, 0.02, -0.055])
    eje = C[:, None] + D[:, None] * (la[:, None] * est)[..., None] + G[:, None] * (la[:, None] * baja)[..., None]
    lado = (an * 0.5 * anc)[None, :, None] * W[:, None]
    hondo = G[:, None] * (an * 0.16 * anc)[None, :, None]
    u = L(rec[0], rec[2], np.array([0.13, 0.34, 0.13]))
    v = L(rec[1], rec[3], 0.04 + 0.92 * est)
    A = np.stack([eje - lado - hondo, eje + hondo * 0.4, eje + lado - hondo], 2)
    NA = np.stack([unit(G - W * 0.9), G, unit(G + W * 0.9)], 1)[:, None].repeat(4, 1)
    k = np.arange(N)[:, None, None] * 12
    f = np.array([[r * 3 + c, r * 3 + c + 1, r * 3 + c + 4, r * 3 + c + 3] for r in range(3) for c in range(2)])
    I = np.concatenate([(k + f[None][..., [0, 1, 2]]).reshape(-1, 3), (k + f[None][..., [0, 2, 3]]).reshape(-1, 3)])
    B = np.stack([eje + lado * 0.80 - hondo * 1.5, eje - lado * 0.80 - hondo * 1.5], 2)
    k2 = N * 12 + np.arange(N)[:, None, None] * 8
    g = np.array([[r * 2, r * 2 + 1, r * 2 + 3, r * 2 + 2] for r in range(3)])
    I2 = np.concatenate([(k2 + g[None][..., [0, 1, 2]]).reshape(-1, 3), (k2 + g[None][..., [0, 2, 3]]).reshape(-1, 3)])
    c0 = R_["ceramica"]
    UA = np.stack(np.broadcast_arrays(u[None, None], v[None, :, None]), -1)
    UB = np.stack(
        np.broadcast_arrays(
            L(c0[0], c0[2], np.array([0.4, 0.6]))[None, None], L(c0[1], c0[3], 0.3 + 0.4 * est)[None, :, None]
        ),
        -1,
    )
    CA = np.clip(np.asarray(tt) * (0.92 + 0.34 * joven[:, None] * np.array([1, 1, 0.35])), 0, 1)[:, None].repeat(12, 1)
    CB = np.clip(np.array([0.60, 0.66, 0.54]) * (0.94 + 0.10 * joven[:, None]), 0, 1)[:, None].repeat(8, 1)
    m.agrega(
        np.concatenate([A.reshape(-1, 3), B.reshape(-1, 3)]),
        np.concatenate(
            [np.broadcast_to(UA, (N, 4, 3, 2)).reshape(-1, 2), np.broadcast_to(UB, (N, 4, 2, 2)).reshape(-1, 2)]
        ),
        np.concatenate([CA.reshape(-1, 3), CB.reshape(-1, 3)]),
        np.concatenate([I, I2]),
        np.concatenate([NA.reshape(-1, 3), (-G)[:, None].repeat(8, 1).reshape(-1, 3)]),
    )
    m.caras = (N, 12, 8)


def romero(d, s):
    m = Malla()
    r = azar(s)
    ys = maceta(m, d, "plastico", 0.072, 0.056, 0.120, (0.13, 0.14, 0.13))
    rec = R_["romero"]
    for i in range(22):
        f = i / 21
        az = i * AUREO + r.normal(0, 0.1)
        el = L(0.86, 1.52, f) + r.normal(0, 0.05)
        la = L(0.17, 0.27, f) * r.uniform(0.85, 1.08)
        cu = -0.12 + r.normal(0, 0.1)
        b = vec(np.cos(az) * 0.024 * (1 - f), ys, np.sin(az) * 0.024 * (1 - f))
        n, lad = (8, 3, 2)[d], (6, 3, 3)[d]
        verde = np.interp(np.linspace(0, 1, n), [0.25, 0.85], [0, 1])[:, None]
        P, e = arco(b, az, el, la, cu, n)
        tubo(
            m,
            P,
            np.linspace(0.0022, 0.0010, n),
            lad,
            R_["corteza"],
            np.repeat(np.array([1, 0.95, 0.85]) * (1 - verde) + np.array([0.80, 0.98, 0.52]) * verde, lad + 1, 0),
        )
        N = (112, 34, 15)[d]
        tt = tono(r, 0.20)  # la rama vieja es leña; la nueva, verde
        v = 0.10 + 0.90 * (np.arange(N) + 0.5) / N
        a = np.arange(N) * AUREO
        la2 = np.interp(v, [0, 0.8, 1], [0.027, 0.026, 0.015]) * (1, 1.15, 1.5)[d]
        an = (0.0028, 0.0054, 0.0105)[d]
        C = curvar(v * la, 0 * v, 0 * v, b, az, el, la, cu)
        T = unit(P[-1] - P[0])
        A = unit(np.cross(T, vec(0.3, 0.1, 1)))
        B = np.cross(T, A)
        D = unit(
            np.cos(a)[:, None] * A + np.sin(a)[:, None] * B + T * np.interp(v, [0, 0.8, 1], [0.55, 0.8, 2.2])[:, None]
        )
        W = unit(np.cross(D, T)) * an
        if d == 0:
            _agujas(
                m,
                C,
                D,
                T,
                la2 * (0.92 + 0.16 * (np.abs(np.sin(a * 7.3)))),
                an,
                tt,
                np.interp(v, [0.70, 0.95], [0, 1]),
                rec,
            )
            continue
        p = np.stack([C - W * 0.5, C + W * 0.5, C + D * la2[:, None] + W * 0.32, C + D * la2[:, None] - W * 0.32], 1)
        k = np.arange(N)[:, None] * 4
        uv = np.array([[rec[0], rec[1]], [rec[2], rec[1]], [rec[2], rec[3]], [rec[0], rec[3]]])
        up = unit(T * 1.0 - D * 0.3)[:, None].repeat(4, 1) if d < 9 else None
        m.agrega(
            p,
            np.tile(uv, (N, 1)),
            np.clip(tt * (1 + 0.25 * np.repeat(v > 0.86, 4)[:, None] * np.array([1, 1, 0.3])), 0, 1),
            np.concatenate([k + [0, 1, 2], k + [0, 2, 3]]),
            up.reshape(-1, 3),
        )
    return m, (0.072, 0.120)


def _hierba(d, s, celda, tallos, alto, larg, anc, el0, pares, color, onda, copa, sierra=0.0):
    m = Malla()
    r = azar(s)
    ys = maceta(m, d, "plastico", 0.072, 0.056, 0.120, color)
    for i in range(tallos):
        f = i / (tallos - 1)
        az = i * AUREO + r.normal(0, 0.1)
        el = L(el0, 1.52, f) + r.normal(0, 0.05)
        la = alto * L(0.72, 1.05, f) * r.uniform(0.88, 1.08)
        b = vec(np.cos(az) * 0.030 * (1 - f), ys, np.sin(az) * 0.030 * (1 - f))
        n = (4, 3, 2)[d]
        P, e = arco(b, az, el, la, 0.10, n)
        tubo(m, P, np.linspace(0.0022, 0.0014, n), (9, 4, 3)[d], R_["tallo"], (0.86, 0.96, 0.62))
        for j in range(pares):
            v = 0.22 + 0.78 * (j + 0.5) / pares
            p = curvar(np.array([v * la]), np.zeros(1), np.zeros(1), b, az, el, la, 0.10)[0]
            esc = np.interp(v, [0, 0.55, 0.85, 1], [0.75, 1.0, 0.85, 0.5])
            for lado in (0, np.pi):
                w = r.normal(0, 1, 3)
                tt = tono(r, 0.18, 0.04) * (1, 1, 0.85 if v > 0.85 else 1)
                if d == 2 and lado and j % 2:
                    continue
                hoja(
                    m,
                    p,
                    j * np.pi / 2 + lado + i * 1.1 + w[0] * 0.15,
                    np.interp(v, [0, 0.8, 1], [0.10, 0.35, 0.95]) + w[1] * 0.12,
                    larg * esc * (1.2 if d == 2 else 1),
                    anc * esc * (1.15 if d == 2 else 1),
                    R_[celda],
                    tt,
                    "ovada",
                    0.75,
                    0.22,
                    onda,
                    2,
                    ((16 if not sierra else 26), 4, 2)[d],
                    (4 if not sierra else 3, 1, 0)[d],
                    copa=copa,
                    sierra=sierra if d == 0 else 0,
                )
    return m, (0.072, 0.120)


def albahaca(d, s):
    return _hierba(d, s, "albahaca", 11, 0.150, 0.058, 0.038, 0.95, 4, (0.62, 0.30, 0.16), 0.02, -0.35)


def hierbabuena(d, s):
    return _hierba(d, s, "hierbabuena", 17, 0.155, 0.040, 0.025, 0.80, 5, (0.13, 0.14, 0.13), 0.012, 0.0, 0.16)


# ---------------------------------------------------------------- Accesorios
def maceta_barro(d, s):
    """Maceta de 16 cm vacía con plato."""
    m = Malla()
    rt, rb, h = 0.080, 0.056, 0.145
    lad = (80, 24, 15)[d]
    z = 0.012
    hr, rr, g = h * 0.20, rt * 1.09, 0.008
    w = lambda y: rb + (rt - rb) * y / h
    torno(
        m,
        [
            [(0, 0), (0.060, 0)],
            [(0.060, 0), (0.082, 0.020), (0.084, 0.022), (0.080, 0.022)],
            [(0.080, 0.022), (0.060, 0.006), (0, 0.006)],
        ],
        lad,
        R_["barro"],
        (0.96, 0.94, 0.93),
    )
    torno(
        m,
        [
            [(rb * 0.9, z), (rb, z + 0.003), (w(h - hr), z + h - hr)],
            [
                (w(h - hr), z + h - hr),
                (rr * 0.985, z + h - hr + 0.002),
                (rr, z + h - hr + 0.006),
                (rr, z + h - 0.005),
                (rr - 0.003, z + h - 0.001),
                (rr - g, z + h - 0.001),
                (rr - g - 0.002, z + h - 0.005),
                (w(h * 0.3) - g, z + h * 0.3),
                (rb - g, z + 0.012),
                (0, z + 0.012),
            ],
        ],
        lad,
        R_["barro"],
    )
    return m, (0.088, 0.157)


def sustrato(d, s):
    """Bolsa de 20 litros de pie, con etiqueta. La etiqueta sigue exactamente los pliegues de la bolsa para que nunca la atraviese."""
    m = Malla()
    A, H, F = 0.30, 0.40, 0.13
    nx, ny = (16, 8, 8)[d], (18, 9, 9)[d]
    col = (0.075, 0.235, 0.105)
    for lado in (1, -1):
        u, v = np.meshgrid(np.linspace(-1, 1, nx + 1), np.linspace(0, 1, ny + 1))
        per = np.clip(1 - np.abs(u) ** 5, 0, 1) ** 0.6
        alt = np.interp(v, [0, 0.04, 0.30, 0.75, 0.93, 1], [0.70, 0.92, 1.0, 0.72, 0.06, 0.04])
        arr = 0.0035 * np.sin(u * 9 + v * 14 + lado) * np.sin(v * np.pi) + 0.003 * np.sin(u * 17 - v * 8)
        Z = lado * (F / 2 * per * alt + 0.001) + arr * per
        X = u * A / 2 * np.interp(v, [0, 0.1, 0.8, 1], [0.96, 1, 0.99, 0.97])
        P = np.stack([X, v * H, Z], -1)
        rec = R_["plastico"]
        m.rejilla(
            P,
            np.stack([rec[0] + (rec[2] - rec[0]) * (u + 1) / 2, rec[1] + (rec[3] - rec[1]) * v], -1),
            col,
            invertir=lado > 0,
        )

        def superficie(a, b):
            x, y = (a + 1) / 2 * nx, b * ny
            i, j = np.clip(np.floor(x).astype(int), 0, nx - 1), np.clip(np.floor(y).astype(int), 0, ny - 1)
            fx, fy = x - i, y - j
            return np.where(
                fx + fy <= 1,
                Z[j, i] + fx * (Z[j, i + 1] - Z[j, i]) + fy * (Z[j + 1, i] - Z[j, i]),
                Z[j + 1, i + 1]
                + (1 - fx) * (Z[j + 1, i] - Z[j + 1, i + 1])
                + (1 - fy) * (Z[j, i + 1] - Z[j + 1, i + 1]),
            )

        def cara(x0, x1, y0, y1, celda, tt, sep):
            g = lambda q, a, b: np.concatenate([[a], q[(q > a + 0.01) & (q < b - 0.01)], [b]])
            a, b = np.meshgrid(g(u[0], x0, x1), g(v[:, 0], y0, y1))
            rec = R_[celda]
            q = np.stack([a * A / 2, b * H, superficie(a, b) + lado * sep], -1)
            m.rejilla(
                q,
                np.stack(
                    [
                        rec[0] + (rec[2] - rec[0]) * (a - x0) / (x1 - x0),
                        rec[1] + (rec[3] - rec[1]) * (b - y0) / (y1 - y0),
                    ],
                    -1,
                ),
                tt,
                invertir=lado > 0,
            )

        cara(-0.66, 0.66, 0.34, 0.74, "ceramica", (0.95, 0.95, 0.90), 0.0022)
        cara(-0.66, 0.66, 0.12, 0.30, "tierra", (1, 1, 1), 0.0022)
        cara(-0.66, 0.66, 0.745, 0.775, "ceramica", (0.86, 0.55, 0.06), 0.0024)
        zc = superficie(np.array(0.0), np.array(0.43)) + lado * 0.0070
        for k in (-1, 0, 1):
            hoja(
                m,
                vec(0, H * 0.42, zc),
                0 if k >= 0 else np.pi,
                np.pi / 2 if k == 0 else 0.75,
                0.085 if k == 0 else 0.062,
                0.034,
                R_["cuna"],
                (1, 1, 1),
                "ovada",
                0,
                0.10 * lado,
                0,
                1,
                (6, 3, 3)[d],
                1,
                giro=np.pi / 2 if lado > 0 else -np.pi / 2,
            )
    return m, (0.15, 0.40)


def regadera(d, s):
    m = Malla()
    lad = (64, 40, 9)[d]
    col = np.array((0.045, 0.200, 0.155))
    R, H = 0.072, 0.135
    k = (18, 12, 4)[d]
    torno(
        m,
        [
            [
                (R * 0.96, 0),
                (R, 0.004),
                (R, 0.010),
                (R * 0.985, 0.014),
                (R * 0.93, H - 0.014),
                (R * 0.95, H - 0.010),
                (R * 0.95, H - 0.002),
                (R * 0.90, H),
            ],
            [(R * 0.90, H), (R * 0.30, H + 0.012)],
            [(R * 0.88, H - 0.004), (R * 0.86, 0.012), (0, 0.010)],
        ],
        lad,
        R_["plastico"],
        col,
        alrededor="u",
    )
    q = np.linspace(0, 1, k)
    ca = np.stack([R * 0.8 + q * 0.175, 0.032 + q * 0.150 + 0.018 * np.sin(q * np.pi), 0 * q], 1)
    tubo(m, ca, np.linspace(0.015, 0.0095, k), (24, 16, 4)[d], R_["plastico"], col)
    D = unit(ca[-1] - ca[-2])
    tubo(
        m,
        [ca[-1] - D * 0.004, ca[-1] + D * 0.026, ca[-1] + D * 0.032],
        [0.0098, 0.026, 0.027],
        (32, 22, 5)[d],
        R_["plastico"],
        col * 0.92,
        True,
    )
    from scipy.interpolate import make_interp_spline

    q0 = np.array(
        [
            (-R * 0.90, 0.030),
            (-0.118, 0.040),
            (-0.138, 0.095),
            (-0.105, 0.165),
            (-0.030, 0.200),
            (0.030, 0.178),
            (0.046, H + 0.004),
        ]
    )
    as2 = make_interp_spline(np.linspace(0, 1, 7), q0, 3)(np.linspace(0, 1, (40, 26, 6)[d]))
    as_ = np.stack([as2[:, 0], as2[:, 1], 0 * as2[:, 0]], 1)
    tubo(m, as_, 0.0062, (14, 10, 4)[d], R_["plastico"], col)
    return m, (0.074, 0.147)


def maceta_vivero(d, s):
    """Maceta de plástico suelta: la que se tumba al chocar."""
    m = Malla()
    rt, rb, h, g = 0.085, 0.062, 0.150, 0.003
    lad = (40, 22, 15)[d]
    torno(
        m,
        [
            [(0, 0), (rb * 0.93, 0)],
            [(rb * 0.93, 0), (rb, 0.004), (rt, h * 0.9)],
            [
                (rt, h * 0.9),
                (rt * 1.045, h * 0.9 + 0.001),
                (rt * 1.05, h - 0.002),
                (rt * 1.045, h),
                (rt - g, h),
                (rb - g, 0.006),
            ],
            [(rb - g, 0.006), (0, 0.006)],
        ],
        lad,
        R_["plastico"],
        ((0.62, 0.30, 0.16), (0.13, 0.14, 0.13))[s % 2],
    )
    return m, (0.089, 0.150)


# ---------------------------------------------------------------- Jardín del fondo (solo decoración)
def palmera(d, s):
    """Areca: varias cañas y frondas arqueadas. y=0 es la tierra."""
    m = Malla()
    r = azar(s)
    rec = R_["helecho"]
    for c in range(5):
        a = c * AUREO
        px, pz = 0.10 * np.sqrt(c) * np.cos(a), 0.10 * np.sqrt(c) * np.sin(a)
        alto = r.uniform(0.55, 1.15)
        inc = vec(px * 0.8, 0, pz * 0.8)
        k = (8, 5, 3)[d]
        q = np.linspace(0, 1, k)
        P = np.stack([px + inc[0] * q**2, alto * q, pz + inc[2] * q**2], 1)
        tubo(m, P, L(0.026, 0.016, q), (9, 6, 4)[d], R_["tallo"], (0.80, 0.82, 0.50))
        for i in range(6):
            az = i * AUREO + c
            el = L(0.55, 1.38, i / 5) + r.normal(0, 0.06)
            la = r.uniform(0.85, 1.25)
            cu = L(1.35, 0.85, i / 5)
            b = P[-1] - vec(0, 0.10 * (1 - i / 5), 0)
            n = (30, 20, 0)[d]
            tt = tono(r, 0.22, 0.12) * np.array([0.86, 0.90, 0.80])
            w = r.normal(0, 0.3)
            if d < 2:
                tubo(
                    m,
                    arco(b, az, el, la, cu, (9, 5, 3)[d])[0],
                    np.linspace(0.0075, 0.0018, (9, 5, 3)[d]),
                    (5, 4, 3)[d],
                    R_["tallo"],
                    (0.90, 0.84, 0.42),
                )
            if d == 2:
                hoja(m, b, az, el, la, 0.34, rec, tt, "eliptica", cu, 0.35, 0, 1, 5, 1)
                continue
            v = 0.16 + 0.84 * (np.arange(n) + 0.5) / n
            anc = np.sin(np.pi * v**0.8) ** 0.6 * 0.245 + 0.02
            gro = 0.016 * (1 if d == 0 else 1.45)
            for lado in (-1, 1):
                x0 = v * la
                y1 = lado * anc
                X = np.stack(
                    [x0 - gro, x0 + gro, x0 + anc * 0.52 + gro * 0.9, x0 + anc * 0.95, x0 + anc * 0.52 - gro * 0.9], 1
                )
                Y = np.stack([0 * y1, 0 * y1, y1 * 0.58, y1, y1 * 0.58], 1)
                Z = (
                    np.stack([0 * y1, 0 * y1, anc * 0.16, -anc * 0.22, anc * 0.16], 1)
                    + (0.010 * np.sin(np.arange(n) * 2.1))[:, None]
                )
                P2 = curvar(X, Y, Z, b, az, el, la, cu, giro=w * 0.3)
                UV = np.tile(
                    np.array([[0.35, 0.05], [0.65, 0.05], [0.95, 0.5], [0.5, 0.97], [0.05, 0.5]])
                    * [rec[2] - rec[0], rec[3] - rec[1]]
                    + [rec[0], rec[1]],
                    (n, 1),
                )
                j = np.arange(n)[:, None] * 5
                I = np.concatenate([j + [0, 1, 2], j + [0, 2, 4], j + [4, 2, 3]])
                m.agrega(P2, UV, tt, I if lado > 0 else I[:, ::-1])
    return m, (0.10, 0.0)


def platano(d, s):
    m = Malla()
    r = azar(s)
    alto = 0.85
    q = np.linspace(0, 1, (6, 4, 2)[d])
    tubo(
        m,
        np.stack([0.05 * q**2, alto * q, 0 * q], 1),
        L(0.062, 0.036, q),
        (10, 7, 5)[d],
        R_["tallo"],
        (0.88, 0.84, 0.60),
    )
    for i in range(8):
        f = i / 7
        az = i * AUREO + r.normal(0, 0.15)
        el = L(0.72, 1.45, f)
        la = L(1.15, 0.85, f) * r.uniform(0.92, 1.06)
        b = vec(0.05, alto - 0.12 * (1 - f), 0)
        fin, e, _ = tallo(m, d, b, az, el, 0.22, 0.1, 0.020, 0.011, tinte=(0.86, 0.92, 0.55))
        hoja(
            m,
            fin,
            az,
            e,
            la,
            0.34,
            R_["cuna"],
            tono(r, 0.14, 0.05) * np.array([1, 1, 0.82]),
            "eliptica",
            L(1.7, 0.9, f),
            0.28,
            0.035,
            5.5,
            (14, 7, 4)[d],
            (3, 2, 1)[d],
            giro=r.normal(0, 0.2),
        )
    return m, (0.07, 0.0)


PLANTAS = {
    f.__name__: f
    for f in (
        monstera,
        calathea,
        cuna,
        helecho,
        zamio,
        sansevieria,
        potus,
        orquidea,
        hortensia,
        geranio,
        lavanda,
        cantuta,
        buganvilla,
        echeveria,
        sabila,
        barril,
        cereus,
        romero,
        albahaca,
        hierbabuena,
        potus_colgante,
        maceta_barro,
        sustrato,
        regadera,
        maceta_vivero,
        palmera,
        platano,
    )
}

if __name__ == "__main__":
    for n, f in PLANTAS.items():
        t = [f(d, 1)[0].tris for d in (0, 1, 2)]
        m, inf = f(0, 1)
        P = m.datos()[0]
        print(
            f"{n:15} tri {t}  alto {P[:, 1].max():.2f}  bajo {P[:, 1].min():.2f}  radio {np.linalg.norm(P[:, [0, 2]], axis=1).max():.2f}  nan {np.isnan(P).any()}"
        )
