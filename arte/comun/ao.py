"""Oclusión ambiental por vértice para objetos sueltos. hornea({nombre: datos}, distancia) -> {nombre: (P, N, UV, C con alfa = ao, I)}"""

import numpy as np, bpy
from bl import limpiar, objeto, material_liso


def hornea(mallas, distancia=0.35, muestras=96, juntas=True, suelo=None):
    s = limpiar()
    obs = {}
    for k, (n, D) in enumerate(mallas.items()):
        C = np.ones((len(D[0]), 4))
        C[:, :3] = D[3][:, :3]
        o = objeto(n, (D[0], D[1], D[2], C, D[4]), None, (0, 0, 0) if juntas else ((k % 10) * 4, 0, (k // 10) * 4))
        a = o.data.color_attributes.new("ao", "BYTE_COLOR", "POINT")
        o.data.color_attributes.active_color = a
        o.data.color_attributes.render_color_index = 1
        o.data.materials.append(material_liso(n, (0.8, 0.8, 0.8)))
        obs[n] = (o, D, C)
    if suelo is not None:
        bpy.ops.mesh.primitive_plane_add(size=20, location=(0, 0, suelo))
    s.world.light_settings.distance = distancia
    s.cycles.samples = muestras
    s.render.bake.target = "VERTEX_COLORS"
    s.cycles.use_denoising = False
    bpy.ops.object.select_all(action="DESELECT")
    for o, *_ in obs.values():
        o.select_set(True)
    bpy.context.view_layer.objects.active = next(iter(obs.values()))[0]
    bpy.ops.object.bake(type="AO")
    sal = {}
    for n, (o, D, C) in obs.items():
        q = np.empty(len(D[0]) * 4, "f4")
        o.data.color_attributes["ao"].data.foreach_get("color", q)
        C[:, 3] = np.clip(0.10 + 0.92 * np.clip(q.reshape(-1, 4)[:, 0], 0, 1) ** 0.75, 0, 1)
        sal[n] = (D[0], D[1], D[2], C, D[4])
    return sal
