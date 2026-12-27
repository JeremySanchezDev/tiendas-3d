"""Puente con Blender (bpy): pasar mallas, materiales con atlas, luz, hornear y renderizar."""

import math, os
import bpy
import numpy as np

A_BL = np.array([[1, 0, 0], [0, 0, -1], [0, 1, 0]], float)  # (x, y, z) three -> (x, -z, y) Blender


def con_calma():
    """Baja la prioridad del proceso: los horneados largos ceden el paso a lo que esté usando la persona."""
    if os.name == "nt":
        import ctypes

        k = ctypes.windll.kernel32
        k.GetCurrentProcess.restype = ctypes.c_void_p
        k.SetPriorityClass(ctypes.c_void_p(k.GetCurrentProcess()), 0x4000 if os.environ.get("PRISA") else 0x40)


def limpiar():
    con_calma()
    bpy.ops.wm.read_factory_settings(use_empty=True)
    s = bpy.context.scene
    s.render.engine = "CYCLES"
    s.cycles.device = "CPU"
    s.render.threads_mode = "FIXED"
    s.render.threads = int(os.environ.get("HILOS", 12))
    s.world = bpy.data.worlds.new("mundo")
    return s


def objeto(nombre, datos, material=None, mover=(0, 0, 0), giro=0.0):
    """datos = (P, N, UV, C, I[, UV2]) en coordenadas de three."""
    P, N, T, C, I = datos[:5]
    me = bpy.data.meshes.new(nombre)
    n, k = len(P), len(I)
    me.vertices.add(n)
    me.vertices.foreach_set("co", (P @ A_BL.T).astype("f4").ravel())
    me.loops.add(k * 3)
    me.loops.foreach_set("vertex_index", I.astype("i4").ravel())
    me.polygons.add(k)
    me.polygons.foreach_set("loop_start", np.arange(0, k * 3, 3, dtype="i4"))
    me.polygons.foreach_set("use_smooth", np.ones(k, bool))
    me.update(calc_edges=True)
    li = I.ravel()
    for q, uv in enumerate([T] + ([datos[5]] if len(datos) > 5 and datos[5] is not None else [])):
        l = me.uv_layers.new(name=f"UV{q}")
        u = uv[li].copy()
        u[:, 1] = 1 - u[:, 1]
        l.data.foreach_set("uv", u.astype("f4").ravel())
    if C is not None:
        a = me.color_attributes.new("tinte", "FLOAT_COLOR", "POINT")
        c = np.ones((n, 4), "f4")
        c[:, : C.shape[1]] = C
        a.data.foreach_set("color", c.ravel())
    if N is not None:
        me.normals_split_custom_set_from_vertices((N @ A_BL.T).tolist())
    ob = bpy.data.objects.new(nombre, me)
    bpy.context.scene.collection.objects.link(ob)
    ob.location = (mover[0], -mover[2], mover[1])
    ob.rotation_euler = (0, 0, giro)
    if material:
        me.materials.append(material)
    return ob


def imagen(ruta, datos=False):
    im = bpy.data.images.load(os.path.abspath(ruta), check_existing=True)
    im.alpha_mode = "CHANNEL_PACKED"
    if datos:
        im.colorspace_settings.name = "Non-Color"
    return im


def material_atlas(
    nombre, albedo, nra, tinte=True, trans=True, escala=None, uv="UV0", color=(1, 1, 1), metal=0.0, rug_mul=1.0
):
    m = bpy.data.materials.new(nombre)
    m.use_nodes = True
    nt = m.node_tree
    N, E = nt.nodes, nt.links
    b = N["Principled BSDF"]
    ma = N.new("ShaderNodeTexImage")
    ma.image = imagen(albedo)
    mn = N.new("ShaderNodeTexImage")
    mn.image = imagen(nra, True)
    u = N.new("ShaderNodeUVMap")
    u.uv_map = uv
    E.new(u.outputs[0], ma.inputs[0])
    E.new(u.outputs[0], mn.inputs[0])
    se = N.new("ShaderNodeSeparateColor")
    E.new(mn.outputs["Color"], se.inputs[0])
    co = N.new("ShaderNodeCombineColor")
    inv = N.new("ShaderNodeMath")
    inv.operation = "SUBTRACT"
    inv.inputs[0].default_value = 1
    E.new(se.outputs[1], inv.inputs[1])
    E.new(se.outputs[0], co.inputs[0])
    E.new(inv.outputs[0], co.inputs[1])
    co.inputs[2].default_value = 1
    nm = N.new("ShaderNodeNormalMap")
    nm.uv_map = uv
    E.new(co.outputs[0], nm.inputs["Color"])
    E.new(nm.outputs[0], b.inputs["Normal"])
    mu = N.new("ShaderNodeMix")
    mu.data_type = "RGBA"
    mu.blend_type = "MULTIPLY"
    mu.inputs[0].default_value = 1
    E.new(ma.outputs["Color"], mu.inputs[6])
    mu.inputs[7].default_value = (*color, 1)
    if tinte:
        vc = N.new("ShaderNodeVertexColor")
        vc.layer_name = "tinte"
        E.new(vc.outputs[0], mu.inputs[7])
    E.new(mu.outputs[2], b.inputs["Base Color"])
    r = N.new("ShaderNodeMath")
    r.operation = "MULTIPLY"
    r.inputs[1].default_value = rug_mul
    E.new(se.outputs[2], r.inputs[0])
    E.new(r.outputs[0], b.inputs["Roughness"])
    b.inputs["Metallic"].default_value = metal
    if trans:
        t = N.new("ShaderNodeBsdfTranslucent")
        E.new(mu.outputs[2], t.inputs[0])
        E.new(nm.outputs[0], t.inputs["Normal"])
        s = N.new("ShaderNodeMixShader")
        f = N.new("ShaderNodeMath")
        f.operation = "MULTIPLY"
        f.inputs[1].default_value = 0.42
        E.new(ma.outputs["Alpha"], f.inputs[0])
        E.new(f.outputs[0], s.inputs[0])
        E.new(b.outputs[0], s.inputs[1])
        E.new(t.outputs[0], s.inputs[2])
        E.new(s.outputs[0], N["Material Output"].inputs[0])
    return m


def material_liso(nombre, color, rug=0.6, metal=0.0, emision=0.0):
    m = bpy.data.materials.new(nombre)
    m.use_nodes = True
    b = m.node_tree.nodes["Principled BSDF"]
    b.inputs["Base Color"].default_value = (*color, 1)
    b.inputs["Roughness"].default_value = rug
    b.inputs["Metallic"].default_value = metal
    if emision:
        b.inputs["Emission Color"].default_value = (*color, 1)
        b.inputs["Emission Strength"].default_value = emision
    return m


def cielo(color=(0.55, 0.72, 1.0), fuerza=1.0):
    w = bpy.context.scene.world
    w.use_nodes = True
    b = w.node_tree.nodes.get("Background") or w.node_tree.nodes.new("ShaderNodeBackground")
    b.inputs[0].default_value = (*color, 1)
    b.inputs[1].default_value = fuerza
    o = w.node_tree.nodes.get("World Output") or w.node_tree.nodes.new("ShaderNodeOutputWorld")
    w.node_tree.links.new(b.outputs[0], o.inputs[0])


def sol(direccion, fuerza=4.0, color=(1, 0.95, 0.86), angulo=0.6):
    """direccion: hacia dónde viaja la luz, en coordenadas de three."""
    from mathutils import Vector

    l = bpy.data.lights.new("sol", "SUN")
    l.energy = fuerza
    l.color = color
    l.angle = math.radians(angulo)
    o = bpy.data.objects.new("sol", l)
    d = A_BL @ np.array(direccion, float)
    o.rotation_euler = Vector(d).to_track_quat("-Z", "Y").to_euler()
    bpy.context.scene.collection.objects.link(o)
    return o


def camara(pos, mira, fov=40, orto=None):
    from mathutils import Vector

    c = bpy.data.cameras.new("cam")
    o = bpy.data.objects.new("cam", c)
    p, q = A_BL @ np.array(pos, float), A_BL @ np.array(mira, float)
    o.location = p
    o.rotation_euler = Vector(q - p).to_track_quat("-Z", "Y").to_euler()
    c.angle = math.radians(fov)
    c.clip_start = 0.01
    if orto:
        c.type = "ORTHO"
        c.ortho_scale = orto
    bpy.context.scene.collection.objects.link(o)
    bpy.context.scene.camera = o
    return o


def render(ruta, w, h, muestras=32, vista="AgX", expo=0.0, rebotes=4, transparente=False):
    s = bpy.context.scene
    s.render.resolution_x, s.render.resolution_y = w, h
    s.render.resolution_percentage = 100
    s.cycles.samples = muestras
    s.cycles.use_denoising = True
    s.cycles.denoiser = "OPENIMAGEDENOISE"
    s.cycles.max_bounces = rebotes
    s.view_settings.view_transform = vista
    s.view_settings.exposure = expo
    s.render.film_transparent = transparente
    s.render.image_settings.file_format = "PNG"
    s.render.image_settings.color_mode = "RGBA" if transparente else "RGB"
    s.render.filepath = os.path.abspath(ruta)
    bpy.ops.render.render(write_still=True)


def material_metal(nombre, albedo, nra, tinte=True, uv="UV0", emision=0.0, celdas=()):
    """Como material_atlas, pero el alfa del albedo es el metal. celdas: rectángulos (u0, v0, u1, v1) que alumbran."""
    m = material_atlas(nombre, albedo, nra, tinte, False, uv=uv)
    nt = m.node_tree
    N, E = nt.nodes, nt.links
    b = N["Principled BSDF"]
    ma = next(n for n in N if n.type == "TEX_IMAGE" and n.image.colorspace_settings.name != "Non-Color")
    E.new(ma.outputs["Alpha"], b.inputs["Metallic"])
    if emision:
        E.new(ma.outputs["Color"], b.inputs["Emission Color"])
        b.inputs["Emission Strength"].default_value = emision
    return m


def area(pos, mira, tam, fuerza, color=(1, 1, 1)):
    """Luz de estudio rectangular."""
    from mathutils import Vector

    l = bpy.data.lights.new("area", "AREA")
    l.shape = "RECTANGLE"
    l.size, l.size_y = tam
    l.energy = fuerza
    l.color = color
    o = bpy.data.objects.new("area", l)
    p, q = A_BL @ np.array(pos, float), A_BL @ np.array(mira, float)
    o.location = p
    o.rotation_euler = Vector(q - p).to_track_quat("-Z", "Y").to_euler()
    bpy.context.scene.collection.objects.link(o)
    return o
