"""Formas orgánicas por funciones de distancia: se suman volúmenes que se funden entre sí y se sacan como malla lisa con sus normales exactas."""

import numpy as np


def esfera(P, c, r):
    return np.linalg.norm(P - np.asarray(c, float), axis=-1) - r


def elipsoide(P, c, r):
    q = P - np.asarray(c, float)
    r = np.asarray(r, float)
    k0 = np.linalg.norm(q / r, axis=-1)
    k1 = np.linalg.norm(q / (r * r), axis=-1)
    return k0 * (k0 - 1) / np.maximum(k1, 1e-9)


def capsula(P, a, b, ra, rb=None):
    """Hueso de a a b; el radio pasa de ra a rb."""
    a, b = np.asarray(a, float), np.asarray(b, float)
    rb = ra if rb is None else rb
    d = b - a
    t = np.clip(((P - a) @ d) / (d @ d), 0, 1)
    return np.linalg.norm(P - a - t[..., None] * d, axis=-1) - (ra + (rb - ra) * t)


def cadena(P, puntos, radios, k=0.0):
    """Varias cápsulas seguidas."""
    D = capsula(P, puntos[0], puntos[1], radios[0], radios[1])
    for i in range(1, len(puntos) - 1):
        D = une(D, capsula(P, puntos[i], puntos[i + 1], radios[i], radios[i + 1]), k)
    return D


def caja(P, c, m, r=0.0):
    """Caja de medias medidas m con aristas de radio r."""
    q = np.abs(P - np.asarray(c, float)) - (np.asarray(m, float) - r)
    return np.linalg.norm(np.maximum(q, 0), axis=-1) + np.minimum(q.max(-1), 0) - r


def une(a, b, k=0.0):
    if k <= 0:
        return np.minimum(a, b)
    h = np.maximum(k - np.abs(a - b), 0) / k
    return np.minimum(a, b) - h * h * h * k / 6


def resta(a, b, k=0.0):
    return -une(-a, b, k)


def mallar(f, lo, hi, paso):
    """Superficie f = 0 dentro de la caja lo..hi. Devuelve P, N, I (redes de superficie, con los vértices llevados justo a la forma)."""
    lo, hi = np.asarray(lo, float), np.asarray(hi, float)
    n = np.ceil((hi - lo) / paso).astype(int) + 1
    ejes = [lo[k] + np.arange(n[k]) * paso for k in range(3)]
    G = np.stack(np.meshgrid(*ejes, indexing="ij"), -1)
    V = np.concatenate([f(g.reshape(-1, 3)) for g in np.array_split(G, max(1, n[0] // 24))]).reshape(n)
    S = V < 0
    c = np.zeros(n - 1, int)
    esq = [(i, j, k) for i in (0, 1) for j in (0, 1) for k in (0, 1)]
    cor = lambda A, e: A[e[0] : n[0] - 1 + e[0], e[1] : n[1] - 1 + e[1], e[2] : n[2] - 1 + e[2]]
    for e in esq:
        c = c + cor(S, e)
    act = (c > 0) & (c < 8)
    num = np.full(n - 1, -1)
    num[act] = np.arange(act.sum())
    cel = np.argwhere(act)
    sum_ = np.zeros((len(cel), 3))
    cnt = np.zeros(len(cel))
    for a in esq:
        for eje in range(3):
            if a[eje]:
                continue
            b = list(a)
            b[eje] = 1
            va, vb = cor(V, a)[act], cor(V, tuple(b))[act]
            m = (va < 0) != (vb < 0)
            t = va / np.where(m, va - vb, 1)
            p = np.tile(np.array(a, float), (len(cel), 1))
            p[:, eje] = t
            sum_ += p * m[:, None]
            cnt += m
    P = lo + (cel + sum_ / np.maximum(cnt, 1)[:, None]) * paso
    I = []
    for eje in range(3):
        u, v = (eje + 1) % 3, (eje + 2) % 3
        A = [slice(None)] * 3
        B = [slice(None)] * 3
        A[eje] = slice(0, n[eje] - 1)
        B[eje] = slice(1, n[eje])
        s0, s1 = S[tuple(A)], S[tuple(B)]
        q = np.argwhere(s0 != s1)
        q = q[(q[:, u] > 0) & (q[:, v] > 0) & (q[:, u] < n[u] - 1) & (q[:, v] < n[v] - 1)]
        d = s0[tuple(q.T)]

        def en(du, dv):
            r = q.copy()
            r[:, u] -= du
            r[:, v] -= dv
            return num[tuple(r.T)]

        a, b, c_, e = en(1, 1), en(0, 1), en(0, 0), en(1, 0)
        T1 = np.where(d[:, None], np.stack([a, b, c_], 1), np.stack([a, c_, b], 1))
        T2 = np.where(d[:, None], np.stack([a, c_, e], 1), np.stack([a, e, c_], 1))
        I += [T1, T2]
    I = np.concatenate(I)
    I = I[(I >= 0).all(1)]
    h = paso * 0.25
    g = lambda X: np.stack([f(X + np.eye(3)[k] * h) - f(X - np.eye(3)[k] * h) for k in range(3)], -1) / (2 * h)
    for _ in range(3):
        D = g(P)
        P = P - np.clip(f(P), -paso, paso)[:, None] * D / np.maximum((D * D).sum(-1, keepdims=True), 0.2)
    N = g(P)
    return P, N / (np.linalg.norm(N, axis=-1, keepdims=True) + 1e-9), I
