"""Hornea la oclusión ambiental en el color de vértice y escribe un GLB por pieza y detalle.
python hornear_plantas.py salida [piezas...]     (sin nombres: todo)"""

import sys, os, json

sys.path[:0] = [
    os.path.dirname(os.path.abspath(__file__)),
    os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "comun"),
]
import numpy as np, bpy
from bl import *
from malla import escribir_glb
from plantas import PLANTAS
import cultivos as Cu
import chacra as Ch
from adornos import PIEZAS
from regiones import PLANTAS_R, PIEZAS_R


def _mide(f):
    """Matas y cosecha suelta: no traen medidas propias, se toman de la malla."""

    def g(d, v):
        m = f(d, v)
        P = m.datos()[0]
        return m, (float(np.percentile(np.hypot(P[:, 0], P[:, 2]), 97)), 0.0)

    return g


TODO = {
    **PLANTAS,
    **PLANTAS_R,
    **PIEZAS_R,
    **{k: _mide(f) for k, f in Cu.MATAS.items()},
    **Cu.CANASTAS,
    "canasta_vacia": Cu.canasta_vacia,
    **PIEZAS,
    **{k: _mide(f) for k, (f, _) in Cu.SUELTAS.items()},
}
# la chacra va aparte: `hornear_plantas.py salida chacra` hornea solo lo suyo
CHACRA = {
    **{k: _mide(f) for k, f in Ch.MATAS.items()},
    **Ch.CANASTAS,
    **Ch.PIEZAS,
    **{k: _mide(f) for k, (f, _) in Ch.SUELTAS.items()},
    **{k: _mide(f) for k, (f, _) in Ch.CAMPO.items()},
}
VIVO = {**Cu.VIVO, **Ch.VIVO}
VARIANTES = {
    **{k: n for k, (_, n) in Cu.SUELTAS.items()},
    **{k: 1 for k in PIEZAS_R},
    "maceta_chulucanas": 1,
    "chaquitaclla": 1,
    "palita": 1,
    "canasta_vacia": 1,
    **{k: n for k, (_, n) in {**Ch.SUELTAS, **Ch.CAMPO}.items()},
    **{k: 1 for k in {**Ch.MATAS, **Ch.CANASTAS, **Ch.PIEZAS}},
}

if __name__ == "__main__":
    sal, *nom = sys.argv[1:]
    nom = list(CHACRA) if nom == ["chacra"] else nom or list(TODO)
    TODO.update(CHACRA)
    os.makedirs(sal, exist_ok=True)
    s = limpiar()
    obs = []
    k = 0
    for n in nom:
        for v in range(1, VARIANTES.get(n, 2) + 1):
            for d in (0, 1, 2) + ((VIVO[n],) if n in VIVO and v == 1 else ()):
                m, inf = TODO[n](d, v)
                D = m.datos()
                C = np.ones((len(D[0]), 4))
                C[:, :3] = D[3]
                o = objeto(f"{n}_{v}_{d}", (D[0], D[1], D[2], C, D[4]), None, ((k % 12) * 4, 0, (k // 12) * 4))
                a = o.data.color_attributes.new("ao", "BYTE_COLOR", "POINT")
                o.data.color_attributes.active_color = a
                o.data.color_attributes.render_color_index = 1
                o.data.materials.append(material_liso(o.name, (0.8, 0.8, 0.8)))
                obs.append((n, v, d, o, D, C, inf, m.vida() if d not in (0, 1, 2) else None))
                k += 1
    s.world.light_settings.distance = 0.30
    s.cycles.samples = 48
    s.render.bake.target = "VERTEX_COLORS"
    s.cycles.use_denoising = False
    for q in obs:
        q[3].select_set(True)
    bpy.context.view_layer.objects.active = obs[0][3]
    bpy.ops.object.bake(type="AO")
    fic = {}
    ms = {}
    for n, v, d, o, D, C, inf, vida in obs:
        q = np.empty(len(D[0]) * 4, "f4")
        o.data.color_attributes["ao"].data.foreach_get("color", q)
        C[:, 3] = np.clip(0.10 + 0.92 * np.clip(q.reshape(-1, 4)[:, 0], 0, 1) ** 0.75, 0, 1)
        if vida is not None:
            ms.setdefault((n, "vivo"), {})[n] = (D[0], D[1], D[2], C, D[4], None, vida)
            continue
        ms.setdefault((n, d), {})[f"{n}_{v}"] = (D[0], D[1], D[2], C, D[4])
        if d == 0 and v == 1:
            P = D[0]
            fic[n] = dict(
                radio=round(float(inf[0]), 3),
                maceta=round(float(inf[1]), 3),
                alto=round(float(P[:, 1].max()), 3),
                bajo=round(float(P[:, 1].min()), 3),
                copa=round(float(np.percentile(np.linalg.norm(P[:, [0, 2]], axis=1), 97)), 3),
            )
    for (n, d), g in ms.items():
        escribir_glb(f"{sal}/{n}_{d}.glb", g)
    json.dump(fic, open(f"{sal}/medidas_{nom[0]}.json", "w"), indent=0)
    print("listo", len(obs), "mallas")
