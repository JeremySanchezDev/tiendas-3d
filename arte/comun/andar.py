"""Cómo camina y trota la gente. Poses clave en un esqueleto de Blender, curvas Bézier y ciclo sin costura; de ahí salen las curvas que
reproduce la web. python andar.py motor/src/andar.json [andar.blend]

Se anima en el sitio: quien camina avanza por código, y los pies que pisan se quedan clavados en el suelo. Por eso el avance del pie solo se
guarda mientras va por el aire. El pie gira sobre el talón al llegar y sobre la bola al despegar.

Las poses siguen lo que se mide en laboratorios de marcha: apoyo del 62 % del ciclo, rodilla que cede unos 15° al recibir el peso y dobla unos
60° en el aire, talón que se levanta antes de que pise el otro pie, y brazos que llegan un poco después que las piernas."""

import json, math, sys
import bpy

N = 64  # muestras por ciclo
CUADROS = {"paseo": 32, "trote": 20}  # a 30 cuadros por segundo
MUSLO, PIERNA, TOBILLO, BOLA, PUNTA, TALON, CADERA = 0.41, 0.42, 0.09, 0.03, 0.14, 0.055, 0.09

# fase del ciclo de cada pierna: 0 = apoya el talón. (fase, valor); ángulos en radianes, medidas en metros
POSES = {
    "paseo": dict(
        apoyo=0.62,
        zancada=1.14,
        delante=0.262,
        #      contacto      baja                     paso        alta                     despega
        talon=[(0, 0.33), (0.04, 0.17), (0.085, 0), (0.5, 0), (0.85, 0), (0.91, 0.16), (0.965, 0.32)],
        bola=[
            (0, 0),
            (0.28, 0),
            (0.40, -0.06),
            (0.50, -0.235),
            (0.57, -0.60),
            (0.62, -0.98),
            (0.67, -1.08),
            (0.75, -0.72),
            (0.82, -0.24),
            (0.88, 0),
        ],
        alza=[(0, 0), (0.62, 0), (0.68, 0.034), (0.75, 0.042), (0.82, 0.036), (0.90, 0.042), (0.96, 0.022)],
        avance=[(0.62, 0), (0.70, 0.17), (0.78, 0.47), (0.86, 0.78), (0.93, 0.955), (1, 1)],
        # tronco, con la fase de la pierna derecha
        sube=[
            (0, -0.021),
            (0.06, -0.027),
            (0.18, -0.017),
            (0.32, -0.009),
            (0.42, -0.012),
            (0.5, -0.021),
            (0.56, -0.027),
            (0.68, -0.017),
            (0.82, -0.009),
            (0.92, -0.012),
        ],
        lado=[(0.06, 0), (0.32, 0.019), (0.56, 0), (0.82, -0.019)],
        gira=[(0, 0.10), (0.25, 0.0), (0.5, -0.10), (0.75, 0.0)],
        # positivo: baja el lado de la pierna que va por el aire
        ladea=[(0, 0.0), (0.15, 0.068), (0.36, 0.022), (0.5, 0.0), (0.65, -0.068), (0.86, -0.022)],
        inclina=[(0.05, 0.034), (0.30, 0.020), (0.55, 0.034), (0.80, 0.020)],
        pecho=[(0.04, -0.105), (0.29, 0.0), (0.54, 0.105), (0.79, 0.0)],
        # brazo del mismo lado que la pierna: atrás cuando ella va delante
        brazo=[
            (0.03, -0.35),
            (0.16, -0.27),
            (0.30, -0.06),
            (0.44, 0.10),
            (0.54, 0.14),
            (0.66, 0.08),
            (0.80, -0.11),
            (0.93, -0.31),
        ],
        codo=[(0.07, 0.17), (0.34, 0.29), (0.57, 0.43), (0.80, 0.30)],
    ),
    "trote": dict(
        apoyo=0.36,
        zancada=2.2,
        delante=0.27,
        talon=[(0, 0.14), (0.05, 0), (0.5, 0), (0.88, 0), (0.95, 0.12)],
        bola=[
            (0, 0),
            (0.14, 0),
            (0.24, -0.34),
            (0.31, -0.78),
            (0.36, -1.12),
            (0.46, -1.75),
            (0.58, -1.62),
            (0.72, -0.8),
            (0.84, -0.18),
            (0.90, 0),
        ],
        alza=[(0, 0), (0.36, 0), (0.46, 0.14), (0.58, 0.20), (0.72, 0.18), (0.86, 0.12), (0.95, 0.045)],
        avance=[(0.36, 0), (0.50, 0.14), (0.64, 0.42), (0.80, 0.77), (0.91, 0.945), (1, 1)],
        sube=[
            (0, -0.036),
            (0.13, -0.066),
            (0.27, -0.030),
            (0.42, 0.0),
            (0.5, -0.036),
            (0.63, -0.066),
            (0.77, -0.030),
            (0.92, 0.0),
        ],
        lado=[(0.0, 0.004), (0.18, 0.010), (0.5, -0.004), (0.68, -0.010)],
        gira=[(0, 0.10), (0.25, 0.0), (0.5, -0.10), (0.75, 0.0)],
        ladea=[(0, 0.01), (0.14, 0.075), (0.36, 0.01), (0.5, -0.01), (0.64, -0.075), (0.86, -0.01)],
        inclina=[(0.12, 0.12), (0.38, 0.095), (0.62, 0.12), (0.88, 0.095)],
        pecho=[(0.03, -0.17), (0.28, 0.0), (0.53, 0.17), (0.78, 0.0)],
        brazo=[(0.02, -0.62), (0.27, -0.10), (0.52, 0.42), (0.77, -0.10)],
        codo=[(0.04, 1.35), (0.30, 1.45), (0.54, 1.72), (0.80, 1.48)],
    ),
}
# para comprobar: (fase, cadera, rodilla) en grados que da la marcha normal a paso tranquilo, y cuánto se admite
NORMAL = [
    (0, 22, 5),
    (0.12, 18, 17),
    (0.30, 3, 11),
    (0.50, -10, 9),
    (0.62, -2, 38),
    (0.72, 14, 60),
    (0.85, 25, 28),
    (0.95, 24, 6),
]


def esqueleto():
    a = bpy.data.armatures.new("ARM_Persona")
    o = bpy.data.objects.new("ARM_Persona", a)
    bpy.context.scene.collection.objects.link(o)
    bpy.context.view_layer.objects.active = o
    bpy.ops.object.mode_set(mode="EDIT")

    def hueso(n, p, c=None, padre=None):
        b = a.edit_bones.new(n)
        b.head = p
        b.tail = c or (p[0], p[1] + 0.06, p[2])  # apuntando al frente, sus ejes son los del mundo
        b.roll = 0
        if padre:
            b.parent = a.edit_bones[padre]

    y = TOBILLO + MUSLO + PIERNA
    hueso("raiz", (0, 0, 0))
    hueso("cadera", (0, 0, y), padre="raiz")
    hueso("pecho", (0, 0, y + 0.25), padre="cadera")
    for l, s in (("D", 1), ("I", -1)):
        x = s * CADERA
        rod = (x, 0.012, TOBILLO + PIERNA)
        hueso("brazo" + l, (s * 0.18, 0, y + 0.45), padre="pecho")
        hueso("ante" + l, (s * 0.2, 0, y + 0.18), padre="brazo" + l)
        hueso("pisa" + l, (x, 0, 0), padre="raiz")
        hueso("talon" + l, (x, -TALON, 0), padre="pisa" + l)
        hueso("bola" + l, (x, PUNTA, BOLA), padre="talon" + l)
        hueso("tobillo" + l, (x, 0, TOBILLO), padre="bola" + l)
        hueso("rodilla" + l, (x, 1.2, 0.55), padre="raiz")
        hueso("muslo" + l, (x, 0, y), rod, "cadera")
        hueso("pierna" + l, rod, (x, 0, TOBILLO), "muslo" + l)
    a.edit_bones["pecho"].use_inherit_rotation = False
    bpy.ops.object.mode_set(mode="POSE")
    for b in o.pose.bones:
        b.rotation_mode = "XYZ"
    for l in "DI":
        k = o.pose.bones["pierna" + l].constraints.new("IK")
        k.target, k.subtarget, k.chain_count = o, "tobillo" + l, 2
        k.pole_target, k.pole_subtarget, k.pole_angle = o, "rodilla" + l, math.pi / 2
    return o


def animar(o, n, q):
    """Una acción por ciclo: poses clave repetidas antes y después para que la curva entre y salga igual."""
    F = CUADROS[n]
    A = bpy.data.actions.new(f"AN_Persona_{'Walk' if n == 'paseo' else 'Run'}")
    o.animation_data_create().action = A
    B = o.pose.bones

    def clave(h, via, eje, L, fase=0.0, k=1.0, lineal=False):
        for v in (-1, 0, 1):
            for f, x in L:
                getattr(B[h], via)[eje] = x * k
                B[h].keyframe_insert(via, index=eje, frame=(f + v + fase) * F)
        c = curvas(o)[(f'pose.bones["{h}"].{via}', eje)]
        for p in c.keyframe_points:
            p.interpolation = "LINEAR" if lineal else "BEZIER"
            p.handle_left_type = p.handle_right_type = "AUTO_CLAMPED"
        c.update()

    clave("cadera", "location", 2, q["sube"])
    clave("cadera", "location", 0, q["lado"])
    clave("cadera", "rotation_euler", 2, q["gira"])
    clave("cadera", "rotation_euler", 1, q["ladea"], k=-1)
    clave("cadera", "rotation_euler", 0, q["inclina"], k=-1)
    clave("pecho", "rotation_euler", 2, q["pecho"])
    for l, f in (("D", 0.0), ("I", 0.5)):
        clave("talon" + l, "rotation_euler", 0, q["talon"], f)
        clave("bola" + l, "rotation_euler", 0, q["bola"], f)
        clave("pisa" + l, "location", 2, q["alza"], f)
        clave("brazo" + l, "rotation_euler", 0, q["brazo"], f)
        clave("ante" + l, "rotation_euler", 0, q["codo"], f)
        # en el sitio: mientras pisa retrocede a velocidad constante (es el suelo el que pasa), y en el aire adelanta al cuerpo
        fin, cae = q["delante"], q["delante"] - q["apoyo"] * q["zancada"]
        clave("pisa" + l, "location", 1, [(0, fin), (q["apoyo"], cae)] + [(t, cae + x) for t, x in aire(q)], f)
        c = curvas(o)[(f'pose.bones["pisa{l}"].location', 1)]
        for p in c.keyframe_points:
            if abs(((p.co.x / F - f) % 1) % 1) < 1e-3 or abs(((p.co.x / F - f) % 1) - 1) < 1e-3:
                p.interpolation = "LINEAR"
    t = o.animation_data.nla_tracks.new()
    t.name = A.name
    s = t.strips.new(A.name, 0, A)
    s.action_frame_start, s.action_frame_end, s.repeat = 0, F, 4
    t.mute = True
    return A, F


def aire(q):
    """Recorrido del pie en el aire, visto desde el cuerpo: lo que avanza sobre el suelo menos lo que avanza la persona."""
    z, a = q["zancada"], q["apoyo"]
    return [(f, z * u - (f - a) * z) for f, u in q["avance"][1:-1]]


def curvas(o):
    A = o.animation_data.action
    L = getattr(A, "fcurves", None)
    if L is None:
        L = [c for k in A.layers for s in k.strips for b in s.channelbags for c in b.fcurves]
    return {(c.data_path, c.array_index): c for c in L}


def medir(o, F, q, n):
    """Ángulos de cadera y rodilla que resultan, y lo que la planta se mete en el suelo."""
    e = bpy.context.scene
    r = []
    for f in [x[0] for x in NORMAL] if n == "paseo" else [0, 0.13, 0.25, 0.36, 0.45, 0.55, 0.75, 0.9]:
        x = f * F
        e.frame_set(int(x), subframe=x - int(x))
        B = o.evaluated_get(bpy.context.evaluated_depsgraph_get()).pose.bones
        a, b, c = B["musloD"].head, B["piernaD"].head, B["piernaD"].tail
        ang = lambda p, q_: math.degrees(math.atan2(q_.y - p.y, p.z - q_.z))
        falta = (B["tobilloD"].head - c).length
        r.append((f, ang(a, b), ang(a, b) - ang(b, c), falta * 1000))
    return r


def muestras(o, F, q):
    C = curvas(o)
    v = lambda h, via, eje, f: C[(f'pose.bones["{h}"].{via}', eje)].evaluate((f % 1) * F)
    red = lambda L: [round(x, 4) for x in L]
    ap = q["apoyo"]
    planta = lambda f: v("talonD", "rotation_euler", 0, f) + v("bolaD", "rotation_euler", 0, f)
    M = N // 2
    S = [ap * i / M for i in range(M + 1)]
    A = [ap + (1 - ap) * i / M for i in range(M + 1)]
    A[-1] = 1 - 1e-6
    z = q["zancada"]
    T = [i / N for i in range(N)]
    cuerpo = lambda via, eje, k=1: red([k * v("cadera", via, eje, f) for f in T])
    return dict(
        apoyo=ap,
        zancada=z,
        pisa=red(planta(f) for f in S),
        aire=red(planta(f) for f in A),
        alza=red(max(0, v("pisaD", "location", 2, f)) for f in A),
        avance=red((v("pisaD", "location", 1, f) - q["delante"] + ap * z + (f - ap) * z) / z for f in A),
        sube=cuerpo("location", 2),
        lado=cuerpo("location", 0),
        gira=cuerpo("rotation_euler", 2),
        ladea=cuerpo("rotation_euler", 1, -1),
        inclina=cuerpo("rotation_euler", 0, -1),
        pecho=red(v("pecho", "rotation_euler", 2, f) for f in T),
        brazo=red(v("brazoD", "rotation_euler", 0, f) for f in T),
        codo=red(v("anteD", "rotation_euler", 0, f) for f in T),
    )


if __name__ == "__main__":
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.context.scene.render.fps = 30
    o = esqueleto()
    sal = {}
    for n, q in POSES.items():
        A, F = animar(o, n, q)
        sal[n] = muestras(o, F, q)
        print(n)
        for i, (f, h, k, falta) in enumerate(medir(o, F, q, n)):
            ref = f"   normal {NORMAL[i][1]:4d} {NORMAL[i][2]:4d}" if n == "paseo" else ""
            print(f"  {f:4.2f}  cadera {h:6.1f}  rodilla {k:6.1f}  no llega {falta:4.1f} mm{ref}")
        for k in ("sube", "gira", "brazo", "codo", "pecho"):
            L = sal[n][k]
            paso = max(abs(L[i] - L[i - 1]) for i in range(1, len(L)))
            assert abs(L[0] - L[-1]) <= paso * 1.3 + 1e-3, f"{n}: {k} no cierra el ciclo"
    json.dump(sal, open(sys.argv[1], "w", encoding="utf8", newline="\n"), separators=(",", ":"))
    if len(sys.argv) > 2:
        bpy.ops.wm.save_as_mainfile(filepath=sys.argv[2])
