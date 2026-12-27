"""Mallas con mapa de luz: cada superficie es una carta rectangular medida en metros; todas se empaquetan en un solo atlas."""

import numpy as np
from malla import Malla, unit, vec


class Cartas:
    def __init__(self):
        self.m = []  # (ancho, alto) en metros ya ponderados

    def nueva(self, w, h):
        self.m.append((max(w, 0.01), max(h, 0.01)))
        return len(self.m) - 1

    def empaquetar(self, N=2048, margen=2):
        t = np.array(self.m)
        orden = np.argsort(-t[:, 1])

        def prueba(d):
            w = np.ceil(t[:, 0] * d).astype(int) + 1 + margen * 2
            h = np.ceil(t[:, 1] * d).astype(int) + 1 + margen * 2
            pos = np.zeros((len(t), 2), int)
            x = y = f = 0
            for k in orden:
                if w[k] > N:
                    return None
                if x + w[k] > N:
                    x = 0
                    y += f
                    f = 0
                if f == 0:
                    f = h[k]
                pos[k] = x, y
                x += w[k]
                if y + f > N:
                    return None
            return pos

        a, b = 1.0, 400.0
        for _ in range(30):
            c = (a + b) / 2
            if prueba(c) is not None:
                a = c
            else:
                b = c
        self.d, self.N, self.pos = a, N, prueba(a)
        self.margen = margen
        self.tam = np.ceil(t * a)
        return a

    def uv(self, ident, local):
        """Centro de texel a centro de texel para que el filtrado no traiga luz de la carta vecina."""
        o = self.pos[ident] + self.margen + 0.5
        return (o + local * self.tam[ident]) / self.N


class MallaLuz(Malla):
    def __init__(self, cartas, escala=1.0, peso=1.0):
        super().__init__()
        self.cartas, self.escala, self.peso, self.li, self.lu = cartas, escala, peso, [], []

    def agrega(self, P, T, C, I, N=None, carta=None):
        n = len(np.asarray(P, float).reshape(-1, 3))
        if carta is None:
            carta = (self.cartas.nueva(0.02, 0.02), np.zeros((n, 2)))
        super().agrega(P, T, C, I, N)
        self.li.append(np.broadcast_to(carta[0], n))
        self.lu.append(np.asarray(carta[1], float).reshape(-1, 2))

    def rejilla(self, P, T, C, cerrada=False, invertir=False):
        a, b = P.shape[:2]
        dw = np.linalg.norm(np.diff(P, axis=1), axis=2).mean(0)
        dh = np.linalg.norm(np.diff(P, axis=0), axis=2).mean(1)
        w, h = dw.sum(), dh.sum()
        su = np.concatenate([[0], np.cumsum(dw)]) / max(w, 1e-9)
        sv = np.concatenate([[0], np.cumsum(dh)]) / max(h, 1e-9)
        gira = h > w
        U, V = np.meshgrid(su, sv)
        loc = np.stack([V, U] if gira else [U, V], -1)
        w, h = (h, w) if gira else (w, h)
        self._c = (self.cartas.nueva(w * self.peso, h * self.peso), loc)
        viejo = self.agrega
        try:
            self.agrega = lambda P_, T_, C_, I_, N_=None: MallaLuz.agrega(self, P_, T_, C_, I_, N_, self._c)
            Malla.rejilla(self, P, T, C, cerrada, invertir)
        finally:
            del self.agrega

    def plano(self, o, u, v, nu=1, nv=1, tinte=(1, 1, 1), desf=(0, 0), giro=False):
        """Rectángulo o + s*u + t*v, normal u×v. UV en metros / escala."""
        o, u, v = map(lambda q: np.asarray(q, float), (o, u, v))
        s, t = np.linspace(0, 1, nu + 1), np.linspace(0, 1, nv + 1)
        S, Tt = np.meshgrid(s, t)
        P = o + S[..., None] * u + Tt[..., None] * v
        lu, lv = np.linalg.norm(u), np.linalg.norm(v)
        UV = np.stack([S * lu, Tt * lv], -1)
        UV = (UV[..., ::-1] if giro else UV) / self.escala + np.asarray(desf)
        self.rejilla(P, UV, tinte)

    def caja(self, c, t, bisel=0.003, tinte=(1, 1, 1), veta=None, caras=None, M=None, desf=None, pesos=None):
        """Caja con aristas redondeadas por normales. veta: eje de la fibra (0, 1, 2). caras: subconjunto de 'xXyYzZ' que se
        dibuja; hacia una que falta, las de al lado llegan hasta el borde."""
        c, h = np.asarray(c, float), np.asarray(t, float) / 2
        b = min(bisel, h.min() * 0.8)
        b = b if b > 0.0011 else 0  # un bisel más fino no se ve: aristas vivas
        caras = caras or "xXyYzZ"
        R = np.random.default_rng(int(abs(c @ [7919, 104729, 1299709]) * 1000) % (2**32))
        desf = R.random(2) if desf is None else np.asarray(desf)
        nom = {(0, -1): "x", (0, 1): "X", (1, -1): "y", (1, 1): "Y", (2, -1): "z", (2, 1): "Z"}
        tr = (lambda P: P) if M is None else (lambda P: P @ M[0].T + M[1])
        rn = (lambda N: N) if M is None else (lambda N: N @ M[0].T)
        inf = {}
        lejos = lambda a, s: h[a] - (b if nom[(a, s)] in caras else 0)  # hasta dónde llega una cara hacia ese lado

        def uv0(a, q):
            e1, e2 = [k for k in range(3) if k != a]
            if veta is not None:
                if veta == a:
                    e1, e2 = e1, e2
                elif veta == e2:
                    e1, e2 = e2, e1
            elif a != 1 and e1 == 1:
                e1, e2 = e2, e1
            return np.array([q[e1], q[e2]]) / self.escala + desf

        for a in range(3):
            e1, e2 = (a + 1) % 3, (a + 2) % 3
            for s in (-1, 1):
                q = []
                for s1, s2 in ((-1, -1), (1, -1), (1, 1), (-1, 1)):
                    p = np.zeros(3)
                    p[a] = s * h[a]
                    p[e1] = s1 * lejos(e1, s1)
                    p[e2] = s2 * lejos(e2, s2)
                    q.append(p)
                q = np.array(q)
                w, al = lejos(e1, -1) + lejos(e1, 1), lejos(e2, -1) + lejos(e2, 1)
                gira = al > w
                loc = np.array([[0, 0], [1, 0], [1, 1], [0, 1]], float)
                loc = loc[:, ::-1] if gira else loc
                N = np.zeros(3)
                N[a] = s
                ps = self.peso * (pesos or {}).get(nom[(a, s)], 1)
                if nom[(a, s)] not in caras:
                    inf[(a, s)] = None
                    continue
                k = (
                    self.cartas.nueva(*((al, w) if gira else (w, al)))
                    if ps == 1
                    else self.cartas.nueva(*(np.array((al, w) if gira else (w, al)) * ps))
                )
                inf[(a, s)] = (
                    k,
                    {(s1, s2): (q[i], loc[i]) for i, (s1, s2) in enumerate(((-1, -1), (1, -1), (1, 1), (-1, 1)))},
                    N,
                    q,
                )
                I = [[0, 1, 2], [0, 2, 3]] if s > 0 else [[0, 2, 1], [0, 3, 2]]
                self.agrega(tr(c + q), [uv0(a, c + p) for p in q], tinte, I, rn(np.tile(N, (4, 1))), (k, loc))
        if not b:
            return

        def esquina(a, s, sg):
            """vértice de la cara (a, s) en la esquina con signos sg (dict eje->signo)"""
            e1, e2 = (a + 1) % 3, (a + 2) % 3
            return inf[(a, s)][1][(sg[e1], sg[e2])]

        for a in range(3):
            for a2 in range(a + 1, 3):
                e = 3 - a - a2
                for s in (-1, 1):
                    for s2 in (-1, 1):
                        A, B = inf[(a, s)], inf[(a2, s2)]
                        if A is None or B is None:
                            continue
                        v = []
                        for se in (-1, 1):
                            sg = {a: s, a2: s2, e: se}
                            pa, la = esquina(a, s, sg)
                            pb, _ = esquina(a2, s2, sg)
                            v.append((pa, la, pb))
                        P = np.array([v[0][0], v[1][0], v[1][2], v[0][2]])
                        N = np.array([A[2], A[2], B[2], B[2]])
                        f = np.cross(P[1] - P[0], P[2] - P[0])
                        I = [[0, 1, 2], [0, 2, 3]] if f @ (A[2] + B[2]) > 0 else [[0, 2, 1], [0, 3, 2]]
                        uvs = [uv0(a, c + p) for p in P]
                        self.agrega(tr(c + P), uvs, tinte, I, rn(N), (A[0], [v[0][1], v[1][1], v[1][1], v[0][1]]))
        for s in np.array(np.meshgrid([-1, 1], [-1, 1], [-1, 1])).T.reshape(-1, 3):
            F = [inf[(a, s[a])] for a in range(3)]
            if any(f is None for f in F):
                continue
            sg = {k: s[k] for k in range(3)}
            v = [esquina(a, s[a], sg) for a in range(3)]
            P = np.array([x[0] for x in v])
            N = np.array([f[2] for f in F])
            f = np.cross(P[1] - P[0], P[2] - P[0])
            I = [[0, 1, 2]] if f @ s > 0 else [[0, 2, 1]]
            self.agrega(tr(c + P), [uv0(0, c + p) for p in P], tinte, I, rn(N), (F[0][0], [v[0][1]] * 3))

    def viga(self, p0, p1, an, al, tinte=(1, 1, 1), bisel=0.003, arriba=(0, 1, 0), caras=None, veta=0):
        """Barra de p0 a p1 con sección an x al."""
        p0, p1 = np.asarray(p0, float), np.asarray(p1, float)
        X = unit(p1 - p0)
        ar = np.asarray(arriba, float)
        ar = vec(1, 0, 0) if abs(X @ ar) > 0.98 else ar
        Z = unit(np.cross(X, ar))
        Y = np.cross(Z, X)
        self.caja(
            (0, 0, 0),
            (np.linalg.norm(p1 - p0), al, an),
            bisel,
            tinte,
            veta,
            caras,
            (np.stack([X, Y, Z], 1), (p0 + p1) / 2),
        )

    def suelta(self, P, N, I, tinte, desf=(0, 0)):
        """Forma libre: los triángulos se reparten en cartas según hacia dónde miran, cada una con su proyección plana en metros."""
        from scipy.sparse import coo_matrix
        from scipy.sparse.csgraph import connected_components

        P, N, I = np.asarray(P, float), np.asarray(N, float), np.asarray(I, int)
        n = len(I)
        g = np.cross(P[I[:, 1]] - P[I[:, 0]], P[I[:, 2]] - P[I[:, 0]])
        area = np.linalg.norm(g, axis=1) / 2
        g = unit(g)
        D = np.concatenate([np.eye(3), -np.eye(3)])
        q = g @ D.T
        cara = q.argmax(1)
        tinte = np.broadcast_to(np.asarray(tinte, float), (len(P), 3))
        E = np.sort(np.concatenate([I[:, [0, 1]], I[:, [1, 2]], I[:, [2, 0]]]), 1)
        t = np.tile(np.arange(n), 3)
        o = np.lexsort((E[:, 1], E[:, 0]))
        E, t = E[o], t[o]
        ig = (E[1:] == E[:-1]).all(1)
        A, B = t[:-1][ig], t[1:][ig]
        for vuelta in range(14):  # las esquirlas pasan a la cara vecina que más las rodea, si no quedan de canto
            v = q * 1.5
            np.add.at(v, (A, cara[B]), 1)
            np.add.at(v, (B, cara[A]), 1)
            v[q < 0.22] = -9
            cara = v.argmax(1) if vuelta < 8 else cara
            s = cara[A] == cara[B]
            _, c = connected_components(coo_matrix((np.ones(s.sum()), (A[s], B[s])), (n, n)), False)
            tam = np.bincount(c, area)
            if vuelta >= 8:
                chicas = tam[c] < 25e-4
                w = np.zeros((n, 6))
                m = chicas[A]
                np.add.at(w, (A[m], cara[B[m]]), tam[c[B[m]]])
                m = chicas[B]
                np.add.at(w, (B[m], cara[A[m]]), tam[c[A[m]]])
                w[q < 0.05] = 0
                hay = chicas & (w.max(1) > 0)
                cara[hay] = w[hay].argmax(1)
        s = cara[A] == cara[B]
        _, c = connected_components(coo_matrix((np.ones(s.sum()), (A[s], B[s])), (n, n)), False)
        for k in range(c.max() + 1):
            T_ = I[c == k]
            vs, J = np.unique(T_, return_inverse=True)
            J = J.reshape(-1, 3)
            e = cara[np.flatnonzero(c == k)[0]] % 3
            ejes = [(2, 1), (0, 2), (0, 1)][e]
            X = P[vs][:, ejes]
            lo = X.min(0)
            w = np.maximum(X.max(0) - lo, 1e-3)
            loc = (X - lo) / w
            gira = w[1] > w[0]
            self.agrega(
                P[vs],
                X / self.escala + np.asarray(desf),
                tinte[vs],
                J,
                N[vs],
                (self.cartas.nueva(*(w[::-1] if gira else w) * self.peso), loc[:, ::-1] if gira else loc),
            )
        return c.max() + 1

    def final(self):
        """(P, N, UV, C rgba, I, UV2)"""
        P, N, T, C, I = self.datos()
        L = np.concatenate(self.lu)
        K = np.concatenate(self.li)
        C4 = np.ones((len(P), 4))
        C4[:, :3] = C
        U2 = np.empty((len(P), 2))
        o = self.cartas.pos[K] + self.cartas.margen + 0.5
        U2[:] = (o + L * self.cartas.tam[K]) / self.cartas.N
        return P, N, T, C4, I, U2
