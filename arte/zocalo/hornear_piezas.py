"""Hornea la sombra de contacto de cada pieza y escribe sus mallas.
python hornear_piezas.py salida [piezas...]  ->  pieza_0.glb (partes sueltas para la mesa), pieza_1.glb y pieza_2.glb (todo unido, en pose de estante) y exhibe.json (se ponen al día solo las piezas pedidas)"""

import json, os, sys

AQ = os.path.dirname(os.path.abspath(__file__))
sys.path[:0] = [AQ, os.path.join(AQ, "..", "comun")]
import numpy as np
from ao import hornea
from encaje import cuat
from exhibir import composicion, tipo
from malla import escribir_glb
from ver_piezas import construye

IDS = [
    "puma-3",
    "kuntur-5",
    "puma-7",
    "kuntur-9",
    "pacha-b76m",
    "pacha-b65m",
    "pacha-b76i",
    "pacha-x67",
    "yachay-d4-16",
    "yachay-d4-32",
    "yachay-d5-32",
    "yachay-d5-64",
    "wayra-baja",
    "wayra-torre",
    "wayra-agua",
    "inti-50",
    "inti-60",
    "inti-70",
    "inti-90",
    "yachay-sata",
    "yachay-m2-1",
    "yachay-m2-2",
    "qori-450",
    "qori-650",
    "qori-600s",
    "qori-850",
    "rumi-m",
    "rumi-xl",
    "rumi-mini",
]


def une(L):
    """Junta mallas (P, N, T, C, I, luz) en una."""
    k = 0
    S = [[] for _ in range(6)]
    for D in L:
        [S[i].append(D[i] + (k if i == 4 else 0)) for i in range(6)]
        k += len(D[0])
    return tuple(np.concatenate(s) for s in S)


def fin(D, C, luz):
    """La luz viaja en el tinte vivo del GLB como cuarto dato de VIDA (los tres primeros no se usan)."""
    V = np.zeros((len(luz), 4))
    V[:, 3] = luz
    return (D[0], D[1], D[2], C, D[4], None, V)


if __name__ == "__main__":
    sal, *nom = sys.argv[1:]
    nom = nom or IDS
    os.makedirs(sal, exist_ok=True)
    X = {}
    for pid in nom:
        dist = 0.16 if tipo(pid) == "gabinete" else 0.06
        tri = []
        for d in (1, 2):
            L, med = composicion(pid, d)
            G = {}
            for n, k, R, o in L:
                G.setdefault("vidrio" if n == "vidrio" else "todo", []).append(k.datos(R, o))
            G = {n: une(g) for n, g in G.items()}
            B = hornea({n: g[:5] for n, g in G.items() if n != "vidrio"}, dist, 48)
            S = {
                (pid if n == "todo" else f"{pid}.{n}"): fin(
                    g, B[n][3] if n in B else np.c_[g[3], np.ones(len(g[0]))], g[5]
                )
                for n, g in G.items()
            }
            escribir_glb(f"{sal}/{pid}_{d}.glb", S)
            tri.append(len(G["todo"][4]))
        L, med = composicion(pid, 0)
        X[pid] = dict(
            medida=[round(float(v) / 1000, 4) for v in med],
            partes=[dict(n=n, p=[round(float(v) / 1000, 5) for v in o], q=cuat(R)) for n, k, R, o in L],
        )
        Q = construye(pid, 0)
        M = {}  # en su propio marco: así llegan a la mesa
        for n in ("cuerpo", "radiador", "cubierta", "pci", "vent", "rotor", "vidrio"):
            if n in Q and hasattr(Q[n], "m"):
                M[n] = Q[n]
        for i, k in enumerate(Q.get("tapas", [])):
            M[f"tapa{i or ''}"] = k
        if pid == "wayra-agua":
            M["mangueras"] = next(k for n, k, *_ in L if n == "mangueras")
        D = {n: k.datos() for n, k in M.items()}
        H = {n: g for n, g in D.items() if n != "vidrio"}
        g0 = Q["giros"][0][0] if Q.get("giros") else None
        mov = {"rotor", "vent"} if g0 is not None else set()
        J = {
            n: (
                (
                    g[0] + np.array(g0) / 1000
                    if n in mov
                    else g[0] + np.array([0.6, 0, 0]) * (n in ("radiador", "mangueras")),
                    *g[1:5],
                )
            )
            for n, g in H.items()
        }
        if pid == "wayra-agua":
            J["rotor"] = (J["rotor"][0] + [0.6, 0, 0], *J["rotor"][1:])
        B = hornea(J, dist, 96)
        escribir_glb(
            f"{sal}/{pid}_0.glb",
            {n: fin(D[n], B[n][3] if n in B else np.c_[D[n][3], np.ones(len(D[n][0]))], D[n][5]) for n in D},
        )
        print(pid, "tri", sum(len(g[4]) for g in D.values()), *tri, "mm", np.round(med, 0), flush=True)
    ruta = f"{sal}/exhibe.json"
    antes = json.load(open(ruta)) if os.path.exists(ruta) else {}
    json.dump({**antes, **X}, open(ruta, "w"), separators=(",", ":"))
