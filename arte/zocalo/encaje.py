"""Dónde encaja cada pieza, en milímetros. Lo usan las fotos de prueba y la mesa de armado (se exporta a zocalo/src/datos/encaje.json)."""

import json, os, sys

AQ = os.path.dirname(os.path.abspath(__file__))
sys.path[:0] = [AQ, os.path.join(AQ, "..", "comun")]
import numpy as np
from kit import rot
from placas import PLACAS, plano

Rx, Ry, I3 = lambda a: rot("x", np.radians(a)), lambda a: rot("y", np.radians(a)), np.eye(3)
CANTO = np.array([[0, -1, 0], [-1, 0, 0], [0, 0, -1]], float)  # disco de pie, con el conector arriba


def cuat(R):
    """Matriz de giro -> cuaternión (x, y, z, w)."""
    from scipy.spatial.transform import Rotation

    q = Rotation.from_matrix(np.asarray(R, float)).as_quat()
    return [round(float(v), 6) + 0.0 for v in (q if q[3] >= 0 else -q)]


def en_placa(pid):
    """Puntos de encaje sobre la placa: lista de (posición, giro) por tipo."""
    A = plano(pid)["anclas"]
    cx, cz = A["cpu"]
    gx, gz = A["gpu"]
    ram = A["ram"]
    orden = [1, 3, 0, 2] if len(ram) == 4 else [0, 1]  # de a pares: A2 y B2 primero, como piden los manuales
    return {
        "cpu": [((cx, 3.5, cz), I3)],
        "frio": [((cx, 8.1, cz), I3)],
        "ram": [((ram[i][0], 4.4, ram[i][1]), Ry(-90)) for i in orden],
        "gpu": [((gx - 56.5, 3.0, gz - 0.8), I3)],
        "m2": [((x - 0.6, 2.2, z), I3) for x, z in A["m2"]],
        "tapas": [((0, 0, 0), I3) for p in plano(pid)["piezas"] if p["t"] == "m2" and "tapa" in p],
        "sata": [[x + 7.6, 4 + 0, z] for x, z in A["sata"]],
        "atx24": [A["atx24"][0], 13, A["atx24"][1]],
        "eps": [A["eps"][0], 13, A["eps"][1]],
    }


def en_gabinete(g, alto=86):
    """g: lo que devuelve piezas.gabinete(). alto: el de la fuente, que se apoya en el piso con su ventilador hacia la rejilla."""
    f = g["fuente"]
    x, y, z = f["pos"]
    return {
        "placa": (g["placa"], I3),
        "fuente": ([x, y, z - alto], Rx(90)) if f["modo"] == "abajo" else (f["pos"], Ry(180)),
        "discos": [(p, I3 if m == "plano" else CANTO) for p, m in g["discos"]],
        "radiador": (g["radiador"], Ry(90)) if g["radiador"] else None,
    }


def armar(ids, d=0):
    """Equipo completo: [(pieza, parte, Kit, giro, posición)] en el marco del gabinete."""
    from ver_piezas import construye

    P = {i: construye(i, d) for i in ids}
    gid = next((i for i in ids if i.startswith("rumi")), None)
    pid = next(i for i in ids if i.startswith("pacha"))
    S = []
    G = en_gabinete(P[gid]) if gid else None
    B = en_placa(pid)
    o = np.array(G["placa"][0] if G else (0, 0, 0), float)
    usados = {}

    def pon(i, parte, kit, R, t):
        S.append((i, parte, kit, np.asarray(R), np.asarray(t, float)))

    def giros(i, p, R, t, partes=("vent", "rotor")):
        [
            pon(i, q, p[q], R, np.asarray(t) + np.asarray(R) @ np.asarray(c, float))
            for c, *_ in p.get("giros", [])
            for q in partes
            if q in p
        ]

    for i, p in P.items():
        if i == gid:
            [pon(i, q, p[q], I3, (0, 0, 0)) for q in ("cuerpo", "cubierta")]
            ran = 0
            gp = next((x for x in ids if x.startswith("inti")), None)
            ran = {None: 0, "inti-50": 2, "inti-60": 2, "inti-70": 3, "inti-90": 3}[gp]
            [pon(i, "pci", p["pci"], I3, c) for c in p["pcis"][ran:]]
            agua = "wayra-agua" in ids
            [
                pon(i, q, p[q], I3, c)
                for c, _, grupo in p["giros"]
                for q in ("vent", "rotor")
                if not (agua and grupo == "frente" and c[2] < 320)
            ]
            continue
        if i == pid:
            pon(i, "cuerpo", p["cuerpo"], I3, o)
            [pon(i, "tapa", t, I3, o) for t in p.get("tapas", [])]
            continue
        c = i.split("-")[0]
        t = (
            "cpu"
            if c in ("kuntur", "puma")
            else "frio"
            if c == "wayra"
            else "gpu"
            if c == "inti"
            else "fuente"
            if c == "qori"
            else "ram"
            if "-d" in i
            else "sata"
            if "sata" in i
            else "m2"
        )
        if t == "fuente":
            q, R = en_gabinete(P[gid], 63.5 if i == "qori-600s" else 86)["fuente"]
            pon(i, "cuerpo", p["cuerpo"], R, q)
            giros(i, p, R, np.asarray(q, float))
            continue
        if t == "sata":
            q, R = G["discos"][usados.get(t, 0)]
            usados[t] = usados.get(t, 0) + 1
            pon(i, "cuerpo", p["cuerpo"], R, q)
            continue
        for _ in range({"yachay-d5-64": 4}.get(i, 2) if t == "ram" else 1):
            q, R = B[t][usados.get(t, 0)]
            usados[t] = usados.get(t, 0) + 1
            q = o + np.array(q)
            pon(i, "cuerpo", p["cuerpo"], R, q)
            if i == "wayra-agua":
                if G:
                    q, R = np.array(G["radiador"][0], float), G["radiador"][1]
                    pon(i, "radiador", p["radiador"], R, q)
                    giros(i, p, R, q)
            else:
                giros(i, p, R, q)
    return S, P


def video(pid):
    """Centro de la salida de video, en el marco de la pieza: la primera de la tarjeta gráfica o el HDMI de la placa."""
    import piezas as Z

    if pid in Z.GPU:
        return [-2.5, Z.SALIDAS[0], 5.4]
    z = 9.0
    for n in plano(pid)["io"]:
        if n.startswith("hdmi"):
            _, _, h, y = Z.PUERTOS[n][1][0]
            return [-2.2, y + h / 2, z + Z.PUERTOS[n][0] / 2]
        z += Z.PUERTOS[n][0] + 0.4


def exportar(ruta):
    import piezas as Z

    j = lambda e: {"p": [round(float(v) / 1000, 5) for v in e[0]], "q": cuat(e[1])}
    S = {"placas": {}, "gabinetes": {}, "giros": {}}
    for p in PLACAS:
        B = en_placa(p)
        S["placas"][p] = (
            {k: [j(e) for e in B[k]] for k in ("cpu", "frio", "ram", "gpu", "m2", "tapas")}
            | {k: [round(v / 1000, 5) for v in B[k]] for k in ("atx24", "eps")}
            | {"sata": [[round(v / 1000, 5) for v in e] for e in B["sata"]]}
        )
    for g in Z.GAB:
        G = Z.gabinete(g, 2)
        E = en_gabinete(G)
        q = Z.GAB[g]
        S["gabinetes"][g] = {
            "ancho": q["W"] / 1000,
            "alto": q["H"] / 1000,
            "fondo": q["D"] / 1000,
            "placa": j(E["placa"]),
            "fuente": j(E["fuente"]),
            "discos": [j(e) for e in E["discos"]],
            "radiador": j(E["radiador"]) if E["radiador"] else None,
            "pci": [[round(v / 1000, 5) for v in c] for c in G["pcis"]],
            "vent": [{"p": [round(v / 1000, 5) for v in c], "frente": h == "frente"} for c, _, h in G["giros"]],
            "led": [round(v / 1000, 5) for v in G["led"]],
        }
    for i in (
        "wayra-baja",
        "wayra-torre",
        "wayra-agua",
        "inti-50",
        "inti-60",
        "inti-70",
        "inti-90",
        "qori-450",
        "qori-650",
        "qori-600s",
        "qori-850",
    ):
        from ver_piezas import construye

        S["giros"][i] = [{"p": [round(float(v) / 1000, 5) for v in c], "eje": e} for c, e in construye(i, 2)["giros"]]
    S["video"] = {p: [round(v / 1000, 5) for v in video(p)] for p in [*PLACAS, *Z.GPU]}
    json.dump(S, open(ruta, "w", encoding="utf8"), ensure_ascii=False, separators=(",", ":"))
    print("encaje:", os.path.getsize(ruta), "bytes")


if __name__ == "__main__":
    import bpy  # noqa: F401  trae mathutils, que usa kit.placa

    exportar(sys.argv[1])
