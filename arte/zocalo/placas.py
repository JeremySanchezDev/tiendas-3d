"""Planos de las cuatro placas madre, en milímetros. x: del panel trasero hacia la derecha; z: del borde superior hacia abajo.
De aquí salen a la vez el dibujo del circuito, la malla y los puntos donde encaja cada pieza."""

SLOT1, PASO = 170.0, 20.32
AGUJEROS = {
    "ATX": [(10, 7), (165, 7), (237, 7), (10, 164), (165, 164), (237, 164), (10, 288), (165, 288), (237, 288)],
    "Micro-ATX": [(10, 7), (165, 7), (237, 7), (10, 164), (165, 164), (237, 164), (10, 236), (165, 236), (237, 236)],
    "Mini-ITX": [(8, 7), (162, 7), (8, 155), (162, 155)],
}
MEDIDA = {"ATX": (244, 305), "Micro-ATX": (244, 244), "Mini-ITX": (170, 170)}


def _comun(q, zoc, cx, cz, ram_x, nram, pcie, atx, eps, x0io=0):
    P = q["piezas"]
    A = q["anclas"]
    P.append(dict(t="zocalo", tipo=zoc, x=cx, z=cz))
    A["cpu"] = (cx, cz)
    for i in range(nram):
        P.append(dict(t="ram", x=ram_x + 9.6 * i, z0=9, z1=151, tono=i % 2, n=i))
    A["ram"] = [(ram_x + 9.6 * i, 80) for i in range(nram)]
    for i, (z, tipo) in enumerate(pcie):
        P.append(dict(t="pcie", z=z, tipo=tipo, acero=i == 0 and q["gama"] > 1, n=i + 1))
    A["gpu"] = (52, pcie[0][0])
    P.append(dict(t="atx24", x=atx[0], z=atx[1]))
    for x in eps:
        P.append(dict(t="eps", x=x, z=7))


def plano(pid):
    if pid == "placa-x670":
        q = dict(
            formato="ATX",
            nombre="PRIME X670-P",
            gama=3,
            pcb="#17181b",
            pista="#2f323a",
            serig="#c9ccd2",
            disip=(0.050, 0.052, 0.058),
            acento=(0.80, 0.47, 0.20),
            cano=(0.05, 0.052, 0.056),
            piezas=[],
            anclas={},
        )
        P = q["piezas"]
        _comun(
            q,
            "AM5",
            111,
            82,
            160,
            4,
            [(SLOT1, "x16"), (SLOT1 + 3 * PASO, "x16"), (SLOT1 + 5 * PASO, "x16")],
            (235, 116),
            [50, 71],
        )
        P += [
            dict(t="tapa_io", x0=-1, x1=38, z0=5, z1=160, h=39),
            dict(t="disip", x0=39, x1=62, z0=17, z1=132, h=33, aletas="x"),
            dict(t="disip", x0=84, x1=146, z0=5, z1=26, h=31, aletas="z"),
            dict(t="tubo_calor", P=[(50, 24), (56, 15.5), (84, 15.5)]),
        ]
        P += (
            [dict(t="bobina", x=69.5, z=36 + 10.4 * i) for i in range(9)]
            + [dict(t="bobina", x=90 + 10.4 * i, z=33) for i in range(5)]
            + [dict(t="cap", x=77.5, z=38 + 10.4 * i, h=6.5) for i in range(8)]
            + [dict(t="cap", x=92 + 10.4 * i, z=41, h=6.5) for i in range(5)]
        )
        P += [
            dict(t="m2", x0=70, z=146, n=1, tapa=(66, 154, 134, 158, 8.5)),
            dict(t="m2", x0=62, z=201, n=2, tapa=(58, 152, 184, 220, 8.5)),
            dict(t="m2", x0=62, z=251, n=3, tapa=(58, 152, 239, 264, 8.5)),
            dict(t="chipset", x0=158, x1=226, z0=184, z1=264, h=9.5),
        ]
        P += [dict(t="sata", x=237, z=196 + 14.5 * i, doble=True) for i in range(2)] + [
            dict(t="usb3", x=236, z=160),
            dict(t="pila", x=148, z=288),
            dict(t="chip", x=26, z=196, w=11, h=11, lata=True),
            dict(t="chip", x=205, z=284, w=9, h=9),
            dict(t="chip", x=182, z=290, w=6, h=5),
            dict(t="chip", x=214, z=30, w=6, h=6),
            dict(t="chip", x=48, z=286, w=7, h=7),
        ]
        P += (
            [dict(t="cap", x=12 + 9.5 * (i % 3), z=214 + 11 * (i // 3), h=9, oro=True) for i in range(6)]
            + [dict(t="pines", x=30 + i * 30, z=299, nx=5, nz=2) for i in range(4)]
            + [dict(t="pines", x=218, z=299, nx=5, nz=2, panel=True)]
            + [dict(t="fan", x=x, z=z) for x, z in ((150, 7), (232, 14), (232, 26), (188, 299), (232, 274))]
            + [
                dict(t="cap", x=x, z=z, h=8)
                for x, z in ((224, 78), (224, 88), (224, 146), (46, 176), (156, 176), (44, 232), (44, 262), (156, 272))
            ]
        )
        q["io"] = ["ps2usb", "usb2x4", "usb3x2", "usb3x2", "rj45usb", "typec", "hdmidp", "wifi", "audio"]
    elif pid == "placa-b650m":
        q = dict(
            formato="Micro-ATX",
            nombre="B650M DS3H",
            gama=2,
            pcb="#1b1c20",
            pista="#343740",
            serig="#d6d8dc",
            disip=(0.62, 0.64, 0.66),
            acento=(0.62, 0.64, 0.66),
            cano=(0.05, 0.052, 0.056),
            piezas=[],
            anclas={},
        )
        P = q["piezas"]
        _comun(
            q,
            "AM5",
            107,
            82,
            160,
            4,
            [(SLOT1, "x16"), (SLOT1 + PASO, "x1"), (SLOT1 + 3 * PASO, "x16")],
            (235, 116),
            [52],
        )
        P += (
            [dict(t="disip", x0=40, x1=58, z0=26, z1=126, h=28, aletas="x")]
            + [dict(t="bobina", x=65, z=36 + 10.6 * i) for i in range(8)]
            + [dict(t="bobina", x=80 + 10.6 * i, z=33) for i in range(4)]
            + [dict(t="mosfet", x=80 + 10.6 * i, z=22) for i in range(4)]
            + [dict(t="cap", x=73, z=40 + 10.6 * i, h=6.5) for i in range(7)]
            + [dict(t="cap", x=80 + 10.6 * i, z=13, h=8) for i in range(6)]
        )
        P += [
            dict(t="m2", x0=70, z=146, n=1),
            dict(t="m2", x0=62, z=211, n=2),
            dict(t="chipset", x0=172, x1=212, z0=182, z1=222, h=8),
        ]
        P += [dict(t="sata", x=237, z=186 + 14.5 * i, doble=True) for i in range(2)] + [
            dict(t="usb3", x=236, z=160),
            dict(t="pila", x=156, z=218),
            dict(t="chip", x=24, z=188, w=9, h=9),
            dict(t="chip", x=202, z=170, w=9, h=9),
            dict(t="chip", x=214, z=30, w=6, h=6),
            dict(t="chip", x=48, z=214, w=6, h=6),
            dict(t="chip", x=148, z=196, w=5, h=6),
        ]
        P += (
            [dict(t="cap", x=12 + 9.5 * (i % 3), z=202 + 11 * (i // 3), h=9) for i in range(6)]
            + [dict(t="pines", x=34 + i * 32, z=238.5, nx=5, nz=2) for i in range(4)]
            + [dict(t="pines", x=216, z=238.5, nx=5, nz=2, panel=True)]
            + [dict(t="fan", x=x, z=z) for x, z in ((150, 7), (232, 14), (176, 238))]
            + [
                dict(t="cap", x=x, z=z, h=8)
                for x, z in ((224, 78), (224, 88), (224, 146), (46, 178), (152, 180), (46, 238))
            ]
        )
        q["io"] = ["ps2usb", "usb2x4", "hdmidp", "usb3x2", "rj45usb", "typec", "audio"]
    elif pid == "placa-b760m":
        q = dict(
            formato="Micro-ATX",
            nombre="PRO B760M-A DDR4",
            gama=1,
            pcb="#12382b",
            pista="#22604a",
            serig="#dfe6df",
            disip=(0.55, 0.57, 0.58),
            acento=(0.55, 0.57, 0.58),
            cano=(0.05, 0.052, 0.056),
            piezas=[],
            anclas={},
        )
        P = q["piezas"]
        _comun(
            q,
            "LGA1700",
            104,
            82,
            160,
            4,
            [(SLOT1, "x16"), (SLOT1 + PASO, "x1"), (SLOT1 + 2 * PASO, "x1")],
            (235, 116),
            [52],
        )
        P += (
            [dict(t="disip", x0=42, x1=58, z0=40, z1=112, h=22, aletas="x")]
            + [dict(t="bobina", x=65, z=40 + 11 * i) for i in range(7)]
            + [dict(t="bobina", x=82 + 11 * i, z=34) for i in range(3)]
            + [dict(t="mosfet", x=82 + 11 * i, z=23) for i in range(3)]
            + [dict(t="cap", x=73, z=30 + 11 * i, h=9) for i in range(2)]
            + [dict(t="cap", x=80 + 10.5 * i, z=12, h=10) for i in range(6)]
            + [dict(t="cap", x=66 + 9.5 * i, z=130, h=9) for i in range(5)]
        )
        P += [
            dict(t="m2", x0=70, z=146, n=1),
            dict(t="m2", x0=70, z=231, n=2),
            dict(t="chipset", x0=176, x1=210, z0=184, z1=218, h=8),
        ]
        P += [dict(t="sata", x=237, z=184 + 11 * i) for i in range(4)] + [
            dict(t="usb3", x=236, z=160),
            dict(t="pila", x=163, z=199),
            dict(t="chip", x=24, z=186, w=7, h=7),
            dict(t="chip", x=200, z=172, w=9, h=9),
            dict(t="chip", x=214, z=30, w=5, h=5),
            dict(t="chip", x=40, z=226, w=6, h=6),
            dict(t="chip", x=180, z=228, w=5, h=6),
        ]
        P += (
            [dict(t="cap", x=12 + 9 * (i % 3), z=200 + 10.5 * (i // 3), h=7) for i in range(5)]
            + [dict(t="pines", x=x, z=238.5, nx=5, nz=2) for x in (60, 178, 197)]
            + [dict(t="pines", x=216, z=238.5, nx=5, nz=2, panel=True)]
            + [dict(t="fan", x=x, z=z) for x, z in ((150, 7), (232, 30))]
            + [
                dict(t="cap", x=x, z=z, h=9)
                for x, z in ((224, 74), (224, 84), (224, 146), (46, 178), (157, 220), (25, 238))
            ]
        )
        q["io"] = ["ps2usb", "usb2x4", "hdmivga", "usb3x2", "rj45usb", "audio"]
    else:
        q = dict(
            formato="Mini-ITX",
            nombre="MPG B760I EDGE",
            gama=2,
            pcb="#dadcda",
            pista="#c8cbca",
            serig="#4a4e55",
            disip=(0.66, 0.68, 0.69),
            acento=(0.70, 0.72, 0.73),
            cano=(0.80, 0.81, 0.80),
            piezas=[],
            anclas={},
        )
        P = q["piezas"]
        _comun(q, "LGA1700", 80, 70, 139, 2, [(161, "x16")], (164, 58), [42])
        P += (
            [
                dict(t="tapa_io", x0=-1, x1=29, z0=5, z1=122, h=38),
                dict(t="disip", x0=30, x1=43, z0=22, z1=118, h=30, aletas="x"),
            ]
            + [dict(t="bobina", x=62 + 10.4 * i, z=21) for i in range(6)]
            + [dict(t="cap", x=58 + 10.4 * i, z=11, h=6) for i in range(6)]
            + [dict(t="cap", x=130, z=28 + 10 * i, h=6) for i in range(3)]
        )
        P += [
            dict(t="m2", x0=40, z=134, n=1, tapa=(36, 124, 121, 146, 9)),
            dict(t="sata", x=163, z=104, doble=True),
            dict(t="sata", x=163, z=118.5, doble=True),
            dict(t="usb3", x=164, z=134),
            dict(t="pila", x=18, z=138, pie=True),
            dict(t="chip", x=130, z=114, w=6, h=6),
            dict(t="chip", x=128, z=134, w=5, h=5),
            dict(t="fan", x=122, z=7),
            dict(t="fan", x=164, z=22),
            dict(t="pines", x=162.6, z=165, nx=5, nz=2, panel=True),
            dict(t="pines", x=34, z=165, nx=5, nz=2),
        ]
        q["io"] = ["usb2x4", "hdmidp", "usb3x2", "typec", "rj45usb", "wifi", "audio"]
    q["ancho"], q["alto"] = MEDIDA[q["formato"]]
    q["agujeros"] = AGUJEROS[q["formato"]]
    q["anclas"]["m2"] = [(p["x0"], p["z"]) for p in P if p["t"] == "m2"]
    q["anclas"]["sata"] = [(p["x"], p["z"]) for p in P if p["t"] == "sata"]
    q["anclas"]["atx24"] = next((p["x"], p["z"]) for p in P if p["t"] == "atx24")
    q["anclas"]["eps"] = next((p["x"], p["z"]) for p in P if p["t"] == "eps")
    return q


PLACAS = ["placa-b760m", "placa-b650m", "placa-b760i", "placa-x670"]


def huella(p):
    """Rectángulo que ocupa una pieza en la placa (x0, z0, x1, z1), para dibujar su contorno y no poner nada debajo."""
    t = p["t"]
    c = lambda w, h: (p["x"] - w / 2, p["z"] - h / 2, p["x"] + w / 2, p["z"] + h / 2)
    if t == "zocalo":
        return c(*((66, 70) if p["tipo"] == "AM5" else (68, 78)))
    if t in ("tapa_io", "disip", "chipset"):
        return (p["x0"], p["z0"], p["x1"], p["z1"])
    if t == "ram":
        return (p["x"] - 3.6, p["z0"], p["x"] + 3.6, p["z1"])
    if t == "pcie":
        return (50, p["z"] - 3.8, {"x16": 141, "x1": 77}[p["tipo"]], p["z"] + 3.8)
    if t == "m2":
        return (p["x0"] - 5, p["z"] - 11.5, p["x0"] + 81, p["z"] + 11.5)
    if t == "tubo_calor":
        return (0, 0, 0, 0)
    return c(
        *{
            "atx24": (9.5, 52),
            "eps": (18.5, 9.5),
            "bobina": (8, 8),
            "cap": (7, 7),
            "mosfet": (6, 7),
            "sata": (16, 14 if p.get("doble") else 9),
            "usb3": (11, 21),
            "pila": (21, 21) if not p.get("pie") else (6, 21),
            "chip": (p.get("w", 5), p.get("h", 5)),
            "pines": (p.get("nx", 1) * 2.54, p.get("nz", 1) * 2.54),
            "fan": (10.5, 5),
        }[t]
    )
