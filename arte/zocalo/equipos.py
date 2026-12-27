"""Las computadoras armadas de la isla: python equipos.py salida  ->  equipo-<id>_1.glb y _2.glb (malla unida en pose de exhibición)"""

import json, os, sys

AQ = os.path.dirname(os.path.abspath(__file__))
sys.path[:0] = [AQ, os.path.join(AQ, "..", "comun")]
import numpy as np
from ao import hornea
from estantes import PLANO
from exhibir import equipo
from hornear_piezas import fin
from malla import escribir_glb

sal = sys.argv[1]
X = {}
for e in PLANO["equipos"]:
    n = f"equipo-{e['id']}"
    for d in (1, 2):
        G, med = equipo(e["piezas"], d)
        B = hornea({"todo": G["todo"][:5]}, 0.16, 48)
        escribir_glb(
            f"{sal}/{n}_{d}.glb",
            {
                n: fin(G["todo"], B["todo"][3], G["todo"][5]),
                f"{n}.vidrio": fin(G["vidrio"], np.c_[G["vidrio"][3], np.ones(len(G["vidrio"][0]))], G["vidrio"][5]),
            },
        )
        print(n, d, "tri", len(G["todo"][4]), flush=True)
    X[e["id"]] = [round(float(v) / 1000, 4) for v in med]
json.dump(X, open(f"{sal}/equipos.json", "w"))
