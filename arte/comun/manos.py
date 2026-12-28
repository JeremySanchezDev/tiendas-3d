"""Las manos y antebrazos propios, los que se ven en primera persona. Salen de la malla anatómica libre (humano.py), con un hueso por falange, y quedan en el sitio donde los tiene el visitante (persona.py) para que sigan a su esqueleto.
HUMANOS=carpeta python manos.py carpeta_salida carpeta_tex   -> <salida>/manos.glb y <tex>/manos_{albedo,nra}.png (≈1 min)"""

import os, sys

AQ = os.path.dirname(os.path.abspath(__file__))
sys.path[:0] = [AQ]
import numpy as np
import humano as H
from gente import Atlas, cartas_piel, mascara, normales, refina, separa, unit, vec
from persona import A2, CODO, MUNECA
from ropa import Medidas, de_pie
from ruido import Ruido3
from telas import Taller

CUERPO = dict(hombre=1, vejez=0.06, musculo=0.60, peso=0.42, alto=1.74, etnia=(0.0, 0.6, 0.4))
# el mismo tono que la piel del visitante
CARA = dict(
    piel=(162, 108, 78), rubor=(172, 88, 66), sombra=(102, 60, 42), pelo=((22, 16, 13), (50, 38, 30)), sonroja=0.8
)
DEDOS = [(d, k) for d in (1, 2, 3, 4, 5) for k in (1, 2, 3)]
DESDE = 0.30  # del antebrazo, lo que tapa la manga remangada
ESP = vec(-1, 1, 1)


def huesos(M):
    """[(nombre, padre)] de un lado: antebrazo, mano y las quince falanges (1 es el pulgar)."""
    L = [("ante", None), ("mano", "ante")]
    return L + [(f"d{d}{k}", f"d{d}{k - 1}" if k > 1 else "mano") for d, k in DEDOS]


def main(salida, tex, lado=1024):
    from ao import hornea
    from malla import escribir_glb

    V = de_pie(H.esculpir(**CUERPO))
    H._mem["posado"] = V
    M = Medidas(V)
    E = M.E
    j = lambda n: E[f"{n}.R"][1]
    punta = lambda n: E[f"{n}.R"][2]
    L = huesos(M)
    num = {n: i for i, (n, _) in enumerate(L)}
    W = np.zeros((len(V), len(L)))
    for h, (i, w) in H.pesos().items():
        if not h.endswith(".R"):
            continue
        b = h[:-2]
        if b == "lowerarm01":
            W[i, num["ante"]] += w
        elif b == "lowerarm02":
            W[i, num["ante"]] += w * 0.75
            W[i, num["mano"]] += w * 0.25
        elif b == "wrist" or b.startswith("metacarpal"):
            W[i, num["mano"]] += w
        elif b.startswith("finger"):
            W[i, num[f"d{b[6]}{b[8]}"]] += w
    f1 = unit(M.mano - M.codo)
    largo = np.linalg.norm(M.mano - M.codo)
    _, G, _, UF = H.base()
    F, FU = G["body"], UF["body"]
    N = normales(V, H.triangulos(F))
    ve = (W.sum(1) > 0.9) & ((V - M.codo) @ f1 > largo * DESDE)
    K = ve[F].all(1)
    o, uv, I = separa(V, N, F[K], FU[K])
    w = W[o] / W[o].sum(1, keepdims=True)
    D = dict(P=V[o], N=N[o], U0=uv, B=H.base()[0][o], W=w)
    D, I = refina(D, I, 0.0042)
    D["W"] /= D["W"].sum(1, keepdims=True)
    at = Atlas(lado)
    cartas_piel(at, "brazo", D["P"], D["N"], I, D["U0"], D["B"], 1980, 1100, D["W"])
    at.reparte()
    at.rasteriza()
    print({n: tuple(round(x, 2) for x in t) for n, t in at.tam.items()}, flush=True)
    t = Taller(at, M, Ruido3(4), dict(cara=CARA), {}, 0)
    t.brazos(V, 0.35, mascara)
    os.makedirs(tex, exist_ok=True)
    at.guarda(f"{tex}/manos", lado // 2)

    # del cuerpo de la gente al del visitante: el antebrazo cae sobre el suyo, con el índice hacia delante
    marco = lambda x, z: np.stack([x, (q := unit(z - x * (z @ x))), np.cross(x, q)], 1)
    tra = unit(j("finger2-1") - j("finger5-1"))
    R = marco(A2, vec(0, 0, -1)) @ marco(f1, tra).T
    k = np.linalg.norm(MUNECA - CODO) / largo
    lleva = lambda p: (p - M.mano) @ R.T * k + MUNECA
    P, Nn, UV = (np.concatenate([q[x] for q in at.L]) for x in ("P", "N", "UV"))
    of = np.cumsum([0] + [len(q["P"]) for q in at.L])
    I = np.concatenate([q["I"] + a for q, a in zip(at.L, of)])
    W = np.concatenate([q["W"] for q in at.L])
    P, Nn = lleva(P), unit(Nn @ R.T)
    J = {"ante": CODO, "mano": MUNECA} | {f"d{d}{q}": lleva(j(f"finger{d}-{q}")) for d, q in DEDOS}
    # ejes en los que se cierra cada falange: positivo, hacia la palma
    tra = R @ tra
    dedo = unit(R @ (j("finger3-2") - j("finger3-1")))
    palma = np.cross(tra, dedo)
    palma = unit(palma * np.sign(palma @ (R @ (punta("finger1-3") - j("finger2-1")))))
    ejes = {}
    for d, q in DEDOS:
        x = unit(R @ (punta(f"finger{d}-{q}") - j(f"finger{d}-{q}")))
        # los largos se doblan hacia la palma; el pulgar, hacia la base del meñique
        hacia = palma if d > 1 else unit(lleva(j("finger5-1")) + palma * 0.02 - J[f"d1{q}"])
        ejes[f"d{d}{q}"] = unit(np.cross(x, hacia))
    n = len(P)
    P = np.concatenate([P, P * ESP])
    Nn = np.concatenate([Nn, Nn * ESP])
    UV = np.concatenate([UV, UV])
    I = np.concatenate([I, I[:, ::-1] + n])
    m = len(L)
    W = np.concatenate([np.hstack([W, W * 0]), np.hstack([W * 0, W])])
    C = np.zeros((len(P), 4))
    C[:, (0, 3)] = 1
    C4 = hornea({"manos": (P, Nn, UV, C, I)}, 0.06, 64)["manos"][3]
    C4[:, 3] = 0.35 + 0.65 * C4[:, 3]
    oo = np.argsort(-W, 1)[:, :4]
    v = np.take_along_axis(W, oo, 1)
    v[v < 0.02] = 0
    v /= v.sum(1, keepdims=True)
    b = np.round(v * 255).astype(int)
    b[:, 0] += 255 - b.sum(1)
    oo[b == 0] = 0
    r5 = lambda p: [round(float(x), 5) for x in p]
    extra = {
        "huesos": [
            [a + s, (num[p] + z * m) if p else -1, r5(J[a] * e), r5(ejes[a] * e * f) if a in ejes else None]
            for z, (s, e, f) in enumerate((("D", vec(1, 1, 1), 1), ("I", ESP, -1)))
            for a, p in L
        ]
    }
    VI = np.zeros((len(P), 4))
    os.makedirs(salida, exist_ok=True)
    escribir_glb(
        f"{salida}/manos.glb",
        {"manos": (P, Nn, UV, C4, I, None, VI, oo.astype("u1"), b.astype("u1"))},
        {"manos": extra},
    )
    print(len(P), "vértices", len(I), "triángulos")


if __name__ == "__main__":
    main(*sys.argv[1:3])
