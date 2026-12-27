"""El esqueleto de cada planta: qué cuelga de qué. Con él la tienda la deja caer de sed, la estira hacia la luz o la recupera, sin otra malla.
python esqueleto.py carpeta_plantas salida [planta...]   ->  salida/<planta>.bin y esqueleto.json

Vuelve a construir la malla de cerca (los sorteos son los mismos, así que salen los mismos vértices en el mismo orden) y anota, pieza por pieza, de dónde nace.
Por vértice: viva = bisagra (xyz) y, en un solo número, edad (0 la hoja más vieja, 1 la más nueva) y rumbo de la hoja (en un tallo, 1 si solo lleva flores); t = lo lejos que está de su bisagra (0..1); clase; rumbo del tallo que la lleva.
Además busca, en cada variante, un punto a la vista de cada parte que la tienda explica (PARTES): dónde está y desde dónde se ve mejor."""

import json, os, sys

sys.path[:0] = [
    os.path.dirname(os.path.abspath(__file__)),
    os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "comun"),
]
import numpy as np
import malla, plantas, regiones
from atlas_plantas import ALTO, ANCHO, SITIO, rect
from malla import Malla, leer_glb

MACETA, TALLO, HOJA, FLOR, TIERRA, CUERPO, HOJA_RAIZ, FLOR_CAMPO = range(
    8
)  # 0 = no se mueve: también lo que llega sin esqueleto
RABITO = -1  # el tubito de una sola hoja o una sola flor: es de lo que sostiene
RUMBOS = 32
FLORES = {
    "petalo",
    "labelo",
    "espata",
    "petalo_geranio",
    "sepalo",
    "tubo_cantuta",
    "bractea",
    "espiga",
    "fibra",
    "ceramica",
    "panca",
    "aji_piel",
}
HOJAS_DE_RAIZ = {"sansevieria", "echeveria", "sabila", "orquidea"}
CACTUS = {"barril", "cereus"}


# parte: (celdas donde buscarla, tramo a lo largo de la hoja, tramo a lo ancho, altura dentro de la planta, inclinaciones de la cámara)
def P_(celdas, v=(0, 1), u=(0, 1), alto=(0, 1), mira=(0.16, 0.35, 0.55), grande=1.0, cara=None):
    return dict(celdas=celdas.split(), v=v, u=u, alto=alto, mira=mira, grande=grande, cara=cara)


RAIZ = lambda *c: P_(" ".join(c) or "tierra", alto=(0, 0.25), mira=(0.55, 0.8, 1.0), grande=0)
PARTES = {
    "monstera": dict(
        ventanas=P_("monstera", (0.35, 0.7), (0.2, 0.8)),
        trepa=P_("tallo", alto=(0.25, 0.75), mira=(0.05, 0.16, 0.35), grande=0),
    ),
    "calathea": dict(
        noche=P_("calathea", (0.4, 0.7), (0.3, 0.7)), codo=P_("calathea", (0, 0.06), (0.3, 0.7), (0.3, 1), grande=0)
    ),
    "cuna": dict(
        espata=P_("espata", (0.45, 0.8), (0.15, 0.85), mira=(0.35, 0.55, 0.75), cara="dentro"),
        espadice=P_("ceramica", (0.3, 0.8), alto=(0.6, 1), mira=(0.35, 0.55, 0.75), grande=0, cara="dentro"),
    ),
    "helecho": dict(
        esporas=P_("helecho", (0.3, 0.8), (0.2, 0.8), (0.4, 1)),
        nuevas=P_("helecho tallo", alto=(0.15, 0.5), mira=(0.55, 0.8, 1.0), grande=0),
    ),
    "zamio": dict(
        papa=RAIZ("tierra", "tallo"),
        foliolo=P_("zamio", (0.3, 0.7), (0.2, 0.8), (0.4, 0.85)),
        noche=P_("zamio", (0.3, 0.7), (0.2, 0.8), (0.65, 1)),
    ),
    "sansevieria": dict(nombre=P_("sansevieria", (0.5, 0.8), (0.25, 0.75)), rizoma=RAIZ("tierra", "sansevieria")),
    "potus": dict(
        florece=P_("potus", (0.35, 0.65), (0.3, 0.7), (0.5, 1)),
        nudo=P_("potus", (0, 0.1), (0.2, 0.8), (0, 0.7), (0.05, 0.16, 0.35), 0),
    ),
    "hortensia": dict(color=P_("sepalo", alto=(0.7, 1), grande=0), sepalos=P_("sepalo", alto=(0.5, 0.85), grande=0)),
    "orquidea": dict(raices=RAIZ("tierra", "orquidea"), labelo=P_("labelo", mira=(0, 0.1, 0.2), grande=0)),
    "fitonia": dict(
        suelo=P_("fitonia", (0.3, 0.7), (0.2, 0.8), (0.3, 0.8)), desmayo=P_("fitonia", (0.4, 0.8), (0.3, 0.7), (0.6, 1))
    ),
    "geranio": dict(petalos=P_("petalo_geranio", (0.4, 0.9), grande=0), franja=P_("geranio", (0.45, 0.65), (0.1, 0.9))),
    "lavanda": dict(
        aceite=P_("espiga petalo", alto=(0.75, 1), grande=0), abejas=P_("petalo espiga", alto=(0.6, 1), grande=0)
    ),
    "cantuta": dict(
        flor=P_("tubo_cantuta", (0.4, 0.9), mira=(0, 0.1, 0.25)), sagrada=P_("cantuta", (0.3, 0.8), alto=(0.5, 1))
    ),
    "buganvilla": dict(
        bractea=P_("bractea", (0.35, 0.7), (0.3, 0.7)),
        flor=P_("ceramica", (0.19, 0.85), alto=(0.3, 1), mira=(0.35, 0.55, 0.8), grande=0.5, cara="eje"),
    ),
    "echeveria": dict(
        polvillo=P_("echeveria", (0.5, 0.8), (0.1, 0.9), mira=(0.35, 0.55, 0.8)),
        roseta=P_("echeveria", (0.5, 0.95), alto=(0.6, 1), mira=(0.8, 1.0, 1.1), grande=0),
    ),
    "sabila": dict(
        gel=P_("sabila", (0.25, 0.55), (0.1, 0.9), (0.2, 0.8)),
        latex=P_("sabila", (0.05, 0.3), (0.1, 0.9), (0.05, 0.5), grande=0),
    ),
    "barril": dict(
        costillas=P_("barril", (0.3, 0.7), alto=(0.3, 0.75), mira=(0.16, 0.35)),
        espinas=P_("ceramica", alto=(0.5, 0.9), grande=0),
    ),
    "cereus": dict(
        costillas=P_("cereus", alto=(0.4, 0.75), mira=(0.05, 0.16)), noche=P_("cereus", alto=(0.85, 1), grande=0)
    ),
    "algodon": dict(fibra=P_("fibra", grande=0), color=P_("fibra", grande=0)),
    "romero": dict(
        hoja=P_("romero", (0.3, 0.9), alto=(0.45, 0.8), grande=0),
        nombre=P_("romero", (0.3, 0.9), alto=(0.85, 1), grande=0),
    ),
    "albahaca": dict(
        tallo=P_("tallo", alto=(0.1, 0.7), mira=(0.05, 0.16, 0.35), grande=0),
        cortar=P_("albahaca", (0, 0.25), (0.3, 0.7), (0.6, 0.95), grande=0),
    ),
    "hierbabuena": dict(
        tallo=P_("tallo", alto=(0.1, 0.8), mira=(0.05, 0.16, 0.35), grande=0),
        olor=P_("hierbabuena", (0.3, 0.7), (0.25, 0.75), (0.6, 1)),
    ),
}
PLANTAS = "monstera calathea cuna helecho zamio sansevieria potus hortensia orquidea fitonia geranio lavanda cantuta buganvilla echeveria sabila barril cereus algodon romero albahaca hierbabuena".split()


def celda(uv):
    x, y = uv[0] * ANCHO, uv[1] * ALTO
    return next(n for n, (a, b, w, h) in SITIO.items() if a <= x < a + w and b <= y < b + h)


class Libreta:
    """Anota cada pieza al construirla: qué función la hizo, qué vértices ocupa y de qué punto nace."""

    def __init__(self):
        self.L, self.pila = [], []

    def vigila(self, mod, nombre, de_que, base):
        real = getattr(mod, nombre)

        def f(m, *a, **k):
            if self.pila:
                return real(m, *a, **k)  # va dentro de otra pieza que ya se está anotando
            i0 = m.k
            self.pila.append(nombre)
            try:
                r = real(m, *a, **k)
            finally:
                self.pila.pop()
            if m.k > i0:
                self.L.append(dict(que=de_que, i0=i0, i1=m.k, **base(a, r)))
            return r

        setattr(mod, nombre, f)


def sueltos(m, L):
    """Lo que se agregó a mano, sin pasar por una pieza conocida: un tramo por llamada."""
    hechos = np.zeros(m.k, bool)
    for p in L:
        hechos[p["i0"] : p["i1"]] = True
    k = 0
    for P in m.p:
        if not hechos[k : k + len(P)].any():
            L.append(dict(que="suelto", i0=k, i1=k + len(P), caras=getattr(m, "caras", None)))
        k += len(P)
    L.sort(key=lambda p: p["i0"])


def islas(I, n):
    """Número de isla de cada vértice, por triángulos compartidos."""
    from scipy.sparse import coo_matrix
    from scipy.sparse.csgraph import connected_components

    e = np.concatenate([I[:, [0, 1]], I[:, [1, 2]]])
    return connected_components(coo_matrix((np.ones(len(e)), (e[:, 0], e[:, 1])), shape=(n, n)), directed=False)[1]


def sale_de(b, eje):
    """Distancia de un punto a una línea quebrada, y a cuánto del arranque de la línea está el sitio más cercano."""
    a, c = eje[:-1], eje[1:]
    d = c - a
    L = np.linalg.norm(d, axis=1)
    t = np.clip(((b - a) * d).sum(1) / np.maximum(L * L, 1e-12), 0, 1)
    r = np.linalg.norm((a + d * t[:, None]) - b, axis=1)
    i = int(r.argmin())
    return float(r[i]), float(L[:i].sum() + t[i] * L[i])


def al_eje(b, eje):
    """Distancia de un punto a una línea quebrada."""
    a, c = eje[:-1], eje[1:]
    d = c - a
    t = np.clip(((b - a) * d).sum(1) / np.maximum((d * d).sum(1), 1e-12), 0, 1)
    return float(np.sqrt((((a + d * t[:, None]) - b) ** 2).sum(1)).min())


def preparar():
    lib = Libreta()
    eje = lambda a, r: dict(eje=np.asarray(a[0], float))
    base = lambda i: lambda a, r: dict(base=np.asarray(a[i], float))
    for mod in (plantas, regiones):
        for nombre, que, f in (
            ("maceta", "maceta", lambda a, r: {}),
            ("tubo", "tubo", eje),
            ("hoja", "hoja", base(0)),
            ("hoja_gorda", "hoja", base(0)),
            ("_hoja_monstera", "hoja", base(1)),
            ("_disco", "hoja", base(1)),
            ("_palma", "hoja", base(1)),
            ("_flor_orquidea", "flor", base(1)),
            ("_capullo", "flor", base(1)),
            ("_flor_buganvilla", "flor", base(0)),
            ("_espiga_lavanda", "flor", base(0)),
            ("_espinas", "espina", lambda a, r: dict(base=np.asarray(a[1], float))),
            ("torno", "torno", lambda a, r: dict(base=np.asarray(a[4] if len(a) > 4 else (0, 0, 0), float))),
        ):
            if hasattr(mod, nombre):
                lib.vigila(mod, nombre, que, f)
    return lib


def esqueleto(pl, s, lib):
    lib.L = []
    m, (Rm, hm) = (getattr(plantas, pl, None) or getattr(regiones, pl))(0, s)
    P, _, UV, _, I = m.datos()
    n = len(P)
    L = lib.L
    sueltos(m, L)
    isla = islas(I, n)
    viva, t, clase, az, suyo = np.zeros((n, 4), "f4"), np.zeros(n, "f4"), np.full(n, TALLO), np.zeros(n), np.zeros(n)
    suelo = P[[i for p in L if p["que"] == "maceta" for i in range(p["i0"], p["i1"]) if celda(UV[i]) == "tierra"]]
    ys = float(suelo[:, 1].min())
    C = np.array([0, ys, 0])
    m.suelo = ys
    unidades, cuerpos = [], []  # (vértices, clase, bisagra, rumbo, unidad, número de su tallo)

    def rumbo(d, otro=0.0):
        return float(np.arctan2(d[2], d[0])) if np.hypot(d[0], d[2]) > 0.004 else otro

    tallos = []  # {número, eje, raiz, bisagra, rumbo}

    def madre(b, tol, lejos=-1.0):
        """El tallo más cercano a un punto. Con `lejos`, solo si sale de más allá de su arranque: los que nacen juntos en la tierra son hermanos."""
        L = [(r, i) for i, q in enumerate(tallos) for r, x in [sale_de(b, q["eje"])] if r < tol and x > lejos]
        return tallos[min(L, key=lambda o: (round(o[0], 4), -o[1]))[1]] if L else None

    def raiz_de(q):
        return next(r for r in reversed(tallos) if r["raiz"])

    ultima = None
    for p in L:
        q = np.arange(p["i0"], p["i1"])
        c = (
            celda(UV[q[isla[q] == isla[q[0]]] if p["que"] == "suelto" else q].mean(0))
            if p["que"] != "maceta"
            else "maceta"
        )
        Q = P[q]
        if p["que"] == "maceta":
            cs = np.array([celda(x) for x in UV[q]])
            clase[q] = np.where(cs == "tierra", TIERRA, MACETA)
            continue
        if pl in CACTUS:
            cuerpos.append((q, p["que"], c))
            continue
        if p["que"] == "tubo":
            e = p["eje"]
            es_flor = c in FLORES
            mad = madre(e[0], 0.010, -1.0 if es_flor else 0.02)
            lena = c == "corteza"
            largo = lambda x: np.linalg.norm(np.diff(x, axis=0), axis=1).sum()
            es_raiz = mad is None or lena or (not es_flor and largo(e) > 0.7 * largo(mad["eje"]))
            d = (
                e[-1] - C
            )  # un rabito es corto: lo demás es otro tallo, salvo el tubo de una flor. La rama cae hacia donde cae su tronco: con otro rumbo se despegaría
            if es_raiz:
                g = mad["az"] if mad else rumbo(d, rumbo(e[-1] - e[0]))
                tallos.append(dict(n=len(tallos), eje=e, raiz=True, bis=None, az=g, q=q, flor=False, u=None))
                clase[q] = TALLO
                az[q] = g
                viva[q, :3] = e[0]
                t[q] = np.linalg.norm(Q - e[0], axis=1) / max(1e-6, np.linalg.norm(Q - e[0], axis=1).max())
                continue
            bis = mad["bis"] if mad["bis"] is not None else e[0]
            u = mad["u"] or len(tallos)
            tallos.append(dict(n=mad["n"], eje=e, raiz=False, bis=bis, az=mad["az"], u=u))
            unidades.append((q, FLOR if c in FLORES else RABITO, bis, mad["az"], u, mad["n"]))
            continue
        p["celda"] = c
        if (
            p["que"] == "hoja"
            and pl in HOJAS_DE_RAIZ
            and c not in FLORES
            and np.hypot(*p["base"][[0, 2]]) < 0.06
            and p["base"][1] < ys + 0.04
        ):
            b = p["base"]
            g = rumbo(Q[np.linalg.norm(Q - b, axis=1).argmax()] - b)
            clase[q] = HOJA_RAIZ
            az[q] = g
            viva[q, :3] = b
            dd = np.linalg.norm(Q - b, axis=1)
            t[q] = dd / dd.max()
            ultima = (b, g, dd.max())
            unidades.append((q, None, b, g, None, -1))
            continue
        if pl == "sabila" and p["que"] == "suelto":  # los dientes van con su hoja
            b, g, lar = ultima
            clase[q] = HOJA_RAIZ
            az[q] = g
            viva[q, :3] = b
            t[q] = np.clip(np.linalg.norm(Q - b, axis=1) / lar, 0, 1)
            viva[q, 3] = -1
            continue
        # florecillas de un ramo: se mueven con la punta de su tallo, como un solo bulto
        if pl in ("geranio", "hortensia") and c in FLORES:
            r = raiz_de(p)
            r["flor"] = True
            clase[q] = FLOR_CAMPO
            az[q] = r["az"]
            viva[q, :3] = r["eje"][-1]
            t[q] = ((p["i0"] * 7919) % 997) / 997
            continue
        if p["que"] == "suelto":  # muchas hojitas en una llamada: cada isla nace donde su dibujo empieza
            r = raiz_de(p)
            grupo = isla[q]
            if pl == "romero":
                k = p["caras"]
                grupo = np.concatenate(
                    [np.repeat(np.arange(k[0]), k[1]), np.repeat(np.arange(k[0]), k[2])]
                )  # las dos caras de cada aguja, juntas
            for k in np.unique(grupo):
                w = q[grupo == k]
                v = UV[w, 1]
                b = P[w[v <= v.min() + 1e-6]].mean(0)
                if c in FLORES:
                    mad = madre(b, 0.02)
                    unidades.append(
                        (
                            w,
                            FLOR,
                            mad["bis"] if mad and mad["bis"] is not None else b,
                            (mad or r)["az"],
                            None,
                            (mad or r)["n"],
                        )
                    )
                else:
                    unidades.append((w, HOJA, b, r["az"], None, r["n"]))
            continue
        b = p["base"]
        mad = madre(b, 0.045 if p["que"] == "torno" else 0.012)
        assert mad, (pl, s, p["que"], c, b)
        unidades.append(
            (
                q,
                FLOR if p["que"] == "flor" or c in FLORES else HOJA,
                mad["bis"] if mad["bis"] is not None else b,
                mad["az"],
                mad["u"],
                mad["n"],
            )
        )
    if cuerpos:  # cactus: cada columna, su eje; las espinas la siguen
        if pl == "barril":
            ejes = [(np.zeros(2), 0.150)]
        else:
            r = plantas.azar(s)
            ejes = []
            dibuja = [(0, 0.004, 0.40), (0.042, -0.018, 0.27), (-0.036, -0.026, 0.19)]
            for q, que, c in cuerpos:  # las costillas de una columna van seguidas: siete cada vez
                pass
            alt = []
            costillas = [q for q, que, c in cuerpos if c == "cereus"]
            assert len(costillas) == 21
            for k, (x, z, _) in enumerate(dibuja):
                ejes.append(
                    (
                        np.array([x, z]),
                        float(np.concatenate([P[q] for q in costillas[k * 7 : k * 7 + 7]])[:, 1].max() - ys + 0.004),
                    )
                )
        for q, que, c in cuerpos:
            Q = P[q]
            cen = Q.mean(0)
            k = int(
                np.argmin(
                    [
                        np.hypot(
                            cen[0] - e[0] * (1 + 0.35 * np.clip((cen[1] - ys) / al, 0, 1)),
                            cen[2] - e[1] * (1 + 0.35 * np.clip((cen[1] - ys) / al, 0, 1)),
                        )
                        + (0 if cen[1] < ys + al + 0.03 else 1)
                        for e, al in ejes
                    ]
                )
            )
            (ex, ez), al = ejes[k]
            clase[q] = CUERPO
            viva[q, 0], viva[q, 1], viva[q, 2] = ex, al, ez
            viva[q, 3] = k / 3
            t[q] = 1.0 if que != "suelto" else np.clip((Q[:, 1] - ys) / al, 0, 1) * 0.9
            az[q] = np.arctan2(cen[2] - ez, cen[0] - ex)
    # una hoja y su rabito, o una flor y el suyo, son una unidad: comparten bisagra
    juntas, nudos = {}, []
    flores = {u for _, k, _, _, u, _ in unidades if k == FLOR and u}  # rabitos que sostienen una flor
    for i, (q, k, b, g, u, de) in enumerate(unidades):
        if k == RABITO:
            k = FLOR if u in flores else HOJA
        if k == FLOR:  # lo que nace del mismo sitio (espata y espiga, brácteas y flor) comparte bisagra
            o = next((o for o in nudos if o[1] == g and np.linalg.norm(o[0] - b) < 0.006), None)
            if o is None:
                nudos.append(o := (b, g))
            clave = ("f", id(o))
        else:
            clave = ("h", u) if k == HOJA and u else (k, i)  # las hojas de un mismo nudo miran cada una a su lado
        juntas.setdefault(clave, [[], k, b if k != FLOR else o[0], g, de])[0].append(q)
    claves = []
    for U in juntas.values():
        q = np.concatenate(U[0])
        Q = P[q]
        if U[1] is not None:
            clase[q] = U[1]
            viva[q, :3] = U[2]
            az[q] = U[3]
            dd = np.linalg.norm(Q - U[2], axis=1)
            t[q] = dd / max(dd.max(), 1e-6)
        else:
            dd = np.linalg.norm(Q - U[2], axis=1)
        lejos = Q[dd > dd.max() * 0.55].mean(0) - U[2]
        suyo[q] = rumbo(lejos, U[3])
        U[0] = q
        claves.append(
            Q[:, 1].mean() - 0.45 * np.hypot(Q[:, 0], Q[:, 2]).mean() if U[1] != FLOR else 9 + (q[0] * 7919 % 997)
        )
    hojas = [i for i, U in enumerate(juntas.values()) if U[1] != FLOR]
    orden = np.argsort(np.argsort([claves[i] for i in hojas])) / max(1, len(hojas) - 1)
    lista = list(juntas.values())
    edad = dict(zip(hojas, orden))
    for i, r in edad.items():
        viva[lista[i][0], 3] = r
    for i, U in enumerate(lista):
        if U[1] == FLOR:
            viva[U[0], 3] = (claves[i] - 9) / 997
    if pl == "sabila":
        for i in np.flatnonzero(viva[:, 3] < 0):
            viva[i, 3], suyo[i] = viva[i - 1, 3], suyo[i - 1]
    solas = np.isin(clase, (HOJA, FLOR, HOJA_RAIZ))
    suyo = np.where(solas, suyo, az)
    info = dict(
        suelo=round(ys, 4),
        boca=round(float(np.hypot(*P[clase == MACETA][:, [0, 2]].T).max()), 4),
        borde=round(float(P[clase == MACETA][:, 1].max()), 4),
        alto=round(float(P[:, 1].max()), 4),
    )
    viva[:, 3] = (
        np.round(np.clip(viva[:, 3], 0, 1) * 255) * 256 + np.round(suyo / (2 * np.pi) * 256).astype(int) % 256
    ) / 65535  # edad en el octeto alto, rumbo de la hoja en el bajo
    for r in (
        tallos
    ):  # un tallo envejece con sus hojas; si solo lleva flores se queda sin nada que sostener cuando no florece
        if not r["raiz"]:
            continue
        suyas = [i for i, U in enumerate(lista) if U[4] == r["n"]]
        hoj = [edad[i] for i in suyas if lista[i][1] != FLOR]
        flor = not hoj and (r["flor"] or bool(suyas))
        viva[r["q"], 3] = (round(255 * (min(1, np.mean(hoj) + 0.12) if hoj else 0.8)) * 256 + flor) / 65535
    solo_flor = np.isin(clase, (FLOR, FLOR_CAMPO))
    info["verde"] = round(
        float(
            P[
                ~solo_flor
                & ~np.isin(
                    np.arange(n),
                    np.concatenate(
                        [r["q"] for r in tallos if r["raiz"] and viva[r["q"][0], 3] * 65535 % 256 > 0.5]
                        or [np.zeros(0, int)]
                    ),
                )
            ][:, 1].max()
        ),
        4,
    )
    return P, viva, t, clase, (np.round(az / (2 * np.pi) * RUMBOS).astype(int) % RUMBOS), info, partes(pl, m, L)


def tapado(o, d, A, E1, E2, tope):
    """¿Algo se cruza entre el punto y la cámara? Rayo contra todos los triángulos."""
    h = np.cross(d, E2)
    a = (E1 * h).sum(1)
    ok = np.abs(a) > 1e-14
    f = np.where(ok, 1 / np.where(ok, a, 1), 0)
    s = o - A
    u = f * (s * h).sum(1)
    q = np.cross(s, E1)
    v = f * (q @ d)
    w = f * (E2 * q).sum(1)
    return bool((ok & (u >= 0) & (v >= 0) & (u + v <= 1) & (w > 0.003) & (w < tope)).any())


def lado_bueno(cual, L, de, cel, cen, area, nor):
    """Hacia dónde mira cada pieza que tiene cara. `dentro`: el lado de la espata que guarda la espiga, para las dos. `eje`: la boca de una flor en tubo, hacia donde apunta."""
    centro = lambda k: (cen[de == k] * area[de == k, None]).sum(0) / area[de == k].sum()
    K = [k for k in np.unique(de) if L[k]["que"] != "maceta"]
    if cual == "eje":
        return {k: (lambda v: v / np.linalg.norm(v))(centro(k) - L[k]["base"]) for k in K if L[k]["que"] == "flor"}
    es = lambda c: [k for k in K if (cel[de == k] == c).mean() > 0.5]
    espigas = {k: centro(k) for k in es("ceramica")}
    F = {}
    for k in es("espata"):
        C, n = centro(k), (nor[de == k] * area[de == k, None]).sum(0)
        j = min(espigas, key=lambda q: np.linalg.norm(espigas[q] - C))
        n = n / np.linalg.norm(n)
        F[k] = F[j] = n if (espigas[j] - C) @ n > 0 else -n
    return F


def partes(pl, m, L):
    """Para cada parte, el punto más grande, más de frente y sin nada delante: [x, y, z, rumbo de la mirada, inclinación]."""
    P, N, UV, _, I = m.datos()
    A, E1, E2 = P[I[:, 0]], P[I[:, 1]] - P[I[:, 0]], P[I[:, 2]] - P[I[:, 0]]
    cen = A + (E1 + E2) / 3
    x = np.cross(E1, E2)
    area = np.linalg.norm(x, axis=1) / 2
    nor = x / np.maximum(2 * area, 1e-12)[:, None]
    uv = UV[I].mean(1)
    pieza = np.full(len(P), -1)
    for k, p in enumerate(L):
        pieza[p["i0"] : p["i1"]] = k
    de = pieza[I[:, 0]]
    y0, y1 = P[:, 1].min(), P[:, 1].max()
    maceta = np.array([L[k]["que"] == "maceta" for k in de])
    base = P[pieza >= 0][:, 1]
    ys = m.suelo
    alto = (cen[:, 1] - ys) / (y1 - ys)
    cel = np.empty(len(I), object)
    X, Y = uv[:, 0] * ANCHO, uv[:, 1] * ALTO
    for n, (a, b, w, h) in SITIO.items():
        cel[(X >= a) & (X < a + w) & (Y >= b) & (Y < b + h)] = n
    tam = np.zeros(len(L))
    np.add.at(tam, de, area)
    sal = {}
    usados = []
    for nombre, R in PARTES[pl].items():
        mejor = None
        F = lado_bueno(R["cara"], L, de, cel, cen, area, nor) if R["cara"] else None
        for celda_ in R["celdas"]:
            r = rect(celda_)
            u, v = (uv[:, 0] - r[0]) / (r[2] - r[0]), (uv[:, 1] - r[1]) / (r[3] - r[1])
            ok = (
                (cel == celda_)
                & (~maceta | (celda_ == "tierra"))
                & (alto > R["alto"][0] - 0.02)
                & (alto < R["alto"][1] + 0.02)
            )
            if celda_ != "tierra":
                ok &= (v >= R["v"][0]) & (v <= R["v"][1]) & (u >= R["u"][0]) & (u <= R["u"][1])
            q = np.flatnonzero(ok)
            if not len(q):
                continue
            g = np.random.default_rng(5)
            q = g.choice(q, min(len(q), 260), replace=False)
            prox = np.array([min([np.linalg.norm(cen[i] - o) for o in usados], default=1) for i in q])
            for i, cerca in zip(q, prox):
                if cerca < 0.035:
                    continue
                c = cen[i]
                frente = F.get(de[i]) if F else None
                a0 = np.arctan2(c[2], c[0]) if frente is None else np.arctan2(frente[2], frente[0])
                if F and frente is None:
                    continue
                for da in (0, 0.45, -0.45, 0.9, -0.9, 1.5, -1.5, 3.1):
                    for pi in R["mira"]:
                        d = np.array([np.cos(a0 + da) * np.cos(pi), np.sin(pi), np.sin(a0 + da) * np.cos(pi)])
                        de_frente = (
                            abs(nor[i] @ d)
                            if frente is None
                            else (nor[i] @ d if R["cara"] == "eje" or cel[i] != "espata" else 0) * 0.5
                            + 1.3 * (frente @ d)
                        )
                        nota = (
                            de_frente
                            + R["grande"] * 0.8 * tam[de[i]] / tam[np.unique(de[q])].max()
                            - 0.18 * abs(da)
                            - 0.25 * abs(pi - R["mira"][0])
                            + 0.25 * alto[i] * (celda_ != "tierra")
                            + min(cerca, 0.12)
                        )
                        if (mejor is None or nota > mejor[0]) and not tapado(c, d, A, E1, E2, 0.9):
                            mejor = (nota, c, a0 + da, pi, celda_)
            if mejor:
                break
        assert mejor, (pl, nombre)
        _, c, a, pi, celda_ = mejor
        usados.append(c)
        sal[nombre] = [*(round(float(x), 4) for x in c), round(float(np.arctan2(np.sin(a), np.cos(a))), 3), pi]
    return sal


if __name__ == "__main__":
    pl_, sal, *nom = sys.argv[1:]
    nom = nom or PLANTAS
    os.makedirs(sal, exist_ok=True)
    lib = preparar()
    for pl in nom:
        g = leer_glb(f"{pl_}/{pl}_0.glb")
        trozos, sitios, vistas, k = [], {}, [], 0
        for s in (1, 2):
            P, viva, t, clase, rum, info, vis = esqueleto(pl, s, lib)
            vistas.append((info, vis))
            Q = g[f"{pl}_{s}"][0]
            assert P.shape == Q.shape and np.abs(P - Q).max() < 1e-4, (pl, s, P.shape, Q.shape)
            F = np.stack([np.clip(np.round(t * 255), 0, 255), clase * 32 + rum], 1).astype("u1")
            trozos += [viva.astype("<f4").tobytes(), F.tobytes(), b"\0" * (-F.size % 4)]
            sitios[f"{pl}_{s}"] = [k, len(P)]
            k += len(P) * 16 + F.size + (-F.size % 4)
            print(
                pl,
                s,
                len(P),
                {
                    n: int((clase == i).sum())
                    for i, n in enumerate("maceta tallo hoja flor tierra cuerpo hoja_raiz flor_campo".split())
                    if (clase == i).any()
                },
                vis,
                flush=True,
            )
        open(f"{sal}/{pl}.bin", "wb").write(b"".join(trozos))
        open(f"{sal}/{pl}.json", "w").write(
            json.dumps(
                dict(
                    forma=[[i[k] for k in ("suelo", "boca", "borde", "alto", "verde")] for i, _ in vistas],
                    partes={n: [v[n] for _, v in vistas] for n in PARTES[pl]},
                    mallas=sitios,
                )
            )
        )
