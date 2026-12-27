import { describe, expect, it } from "vitest";
import {
  type Armado,
  completo,
  consejo,
  dentro,
  falla,
  GABINETES,
  impide,
  lugar,
  PLACAS,
  poner,
  productos,
  puestaDe,
  resultado,
  sacar,
  salenCon,
  siguiente,
  sueltas,
  traer,
  VACIO,
} from "../src/mesa/armado";
import plano from "../src/datos/plano.json";
import { revisar } from "../src/datos/compat";
import { PRODUCTOS, producto } from "../src/datos/productos";
const de = (...ids: string[]): Armado => traer(VACIO, ids).a,
  solo = (a: Armado): Armado => {
    for (let i = 0; i < 40; i++) {
      const s = siguiente(a);
      if (!s) break;
      const b = poner(a, s.clave);
      expect(b.puestas.length).toBe(a.puestas.length + 1);
      a = b;
    }
    return a;
  },
  clave = (a: Armado, id: string): string =>
    (a.piezas.find((p) => p.id === id && !puestaDe(a, p.clave)) ?? a.piezas.find((p) => p.id === id)!).clave;

describe("armado", () => {
  it("los tres equipos de la isla se arman solos hasta el final y encienden", () => {
    for (const e of plano.equipos) {
      const a = solo(de(...e.piezas));
      expect(completo(a), e.id).toBe(true);
      expect(sueltas(a)).toHaveLength(0);
      expect(falla(productos(a)), e.id).toBeNull();
      expect(consejo(a).tono).toBe("bien");
      expect(resultado(productos(a)).bien).toBe(true);
    }
  });
  it("cada pieza tiene su hueco, sin compartirlo", () => {
    const a = solo(
      de(
        "kuntur-9",
        "pacha-x67",
        "yachay-d5-64",
        "wayra-agua",
        "inti-90",
        "yachay-m2-1",
        "yachay-m2-2",
        "yachay-m2-1",
        "yachay-sata",
        "qori-850",
        "rumi-xl",
      ),
    );
    expect(completo(a)).toBe(true);
    const v = new Set<string>();
    for (const p of a.puestas)
      for (const i of p.i) {
        const k = `${p.en}/${p.ranura}/${i}`;
        expect(v.has(k), k).toBe(false);
        v.add(k);
      }
    expect(a.puestas.filter((p) => p.ranura === "m2").map((p) => p.i[0])).toEqual([0, 1, 2]);
    expect(a.puestas.find((p) => p.ranura === "ram")!.i).toEqual([0, 1, 2, 3]);
  });
  it("dos juegos de memoria ocupan las cuatro ranuras", () => {
    const a = solo(de("kuntur-5", "pacha-b65m", "yachay-d5-32", "yachay-d5-32"));
    expect(a.puestas.filter((p) => p.ranura === "ram").map((p) => p.i)).toEqual([
      [0, 1],
      [2, 3],
    ]);
  });
  it("explica qué va antes", () => {
    let a = de("kuntur-5", "wayra-torre");
    expect(impide(a, clave(a, "kuntur-5"))).toMatchObject({ tipo: "falta", categoria: "placa" });
    a = traer(a, ["kuntur-5", "wayra-torre", "pacha-b65m"]).a;
    expect(impide(a, clave(a, "wayra-torre"))).toMatchObject({ tipo: "falta", categoria: "cpu" });
    a = poner(a, clave(a, "kuntur-5"));
    expect(impide(a, clave(a, "wayra-torre"))).toBeNull();
    a = traer(a, ["kuntur-5", "wayra-torre", "pacha-b65m", "inti-60"]).a;
    expect(impide(a, clave(a, "inti-60"))).toMatchObject({ tipo: "falta", categoria: "gabinete" });
    a = traer(a, ["kuntur-5", "wayra-torre", "pacha-b65m", "inti-60", "rumi-m"]).a;
    expect(impide(a, clave(a, "inti-60"))).toMatchObject({ tipo: "falta", categoria: "placa" });
    a = poner(a, clave(a, "pacha-b65m"));
    expect(impide(a, clave(a, "inti-60"))).toBeNull();
  });
  it("lo incompatible no entra, y dice por qué", () => {
    const caso = (ids: string[], pon: string[], quiere: string, regla: string): void => {
      let a = de(...ids);
      for (const id of pon) {
        const b = poner(a, clave(a, id));
        expect(b, `${id} debía entrar`).not.toBe(a);
        a = b;
      }
      const m = impide(a, clave(a, quiere));
      expect(m?.tipo, `${quiere}: ${regla}`).toBe("choque");
      if (m?.tipo === "choque") {
        expect(m.choque.regla).toBe(regla);
        expect(m.choque.texto.length).toBeGreaterThan(20);
      }
      expect(poner(a, clave(a, quiere))).toBe(a);
    };
    caso(["puma-3", "pacha-b65m"], [], "puma-3", "zocalo");
    caso(["pacha-b65m", "yachay-d4-16"], [], "yachay-d4-16", "memoria");
    caso(["pacha-b76i", "yachay-d5-64"], [], "yachay-d5-64", "ranuras");
    caso(["pacha-x67", "rumi-m"], [], "pacha-x67", "tamano");
    caso(["pacha-b76i", "yachay-m2-1", "yachay-m2-2"], ["yachay-m2-1"], "yachay-m2-2", "m2");
    caso(["kuntur-5", "pacha-b65m", "wayra-baja"], ["kuntur-5"], "wayra-baja", "anclaje");
    caso(["pacha-b76i", "rumi-mini", "inti-70"], ["pacha-b76i"], "inti-70", "largo");
    caso(["qori-850", "rumi-mini"], [], "qori-850", "fuente");
    caso(["yachay-sata", "yachay-sata", "rumi-mini"], ["yachay-sata"], "yachay-sata", "bahias");
    // el disipador entra en la placa, pero la placa con él ya no cabe en el gabinete chico
    caso(["puma-3", "pacha-b76i", "wayra-torre", "rumi-mini"], ["puma-3", "wayra-torre"], "pacha-b76i", "alto");
    caso(["puma-3", "pacha-b76i", "wayra-agua", "rumi-mini"], ["puma-3", "pacha-b76i"], "wayra-agua", "radiador");
  });
  it("los vatios no impiden armar, pero se notan al encender", () => {
    const a = solo(
      de("kuntur-9", "pacha-x67", "yachay-d5-32", "wayra-torre", "inti-90", "yachay-m2-1", "qori-450", "rumi-xl"),
    );
    expect(completo(a)).toBe(true);
    expect(falla(productos(a))?.regla).toBe("potencia");
    expect(resultado(productos(a)).bien).toBe(false);
    expect(consejo(a)).toMatchObject({ tono: "error", ver: "fuente" });
  });
  it("sacar una pieza saca antes lo que depende de ella", () => {
    const a = solo(de(...plano.equipos.find((e) => e.id === "juego")!.piezas)),
      k = (id: string): string => clave(a, id);
    expect(salenCon(a, k("kuntur-9"))).toEqual([k("wayra-agua"), k("kuntur-9")]);
    expect(new Set(salenCon(a, k("pacha-x67")))).toEqual(new Set([k("inti-90"), k("wayra-agua"), k("pacha-x67")]));
    const b = sacar(a, k("pacha-x67"));
    expect(dentro(b)).toBe(false);
    expect(puestaDe(b, k("kuntur-9"))).toBeTruthy();
    expect(puestaDe(b, k("qori-850"))).toBeTruthy();
    expect(completo(solo(b))).toBe(true);
  });
  it("cambiar una pieza conserva lo demás", () => {
    const a = solo(de("kuntur-5", "pacha-b65m", "yachay-d5-32", "wayra-torre", "yachay-m2-1", "qori-450", "rumi-m")),
      r = traer(a, ["kuntur-9", "pacha-b65m", "yachay-d5-32", "wayra-torre", "yachay-m2-1", "qori-450", "rumi-m"]);
    expect(r.salen).toEqual(["kuntur-5#0"]);
    expect(r.entran.map((p) => p.id)).toEqual(["kuntur-9"]);
    expect(r.a.puestas.map((p) => p.ranura).sort()).toEqual(["fuente", "m2", "placa", "ram"]);
    expect(completo(solo(r.a))).toBe(true);
    const g = traer(a, ["kuntur-5", "pacha-b65m", "yachay-d5-32", "wayra-torre", "yachay-m2-1", "qori-450", "rumi-xl"]);
    expect(g.a.puestas.every((p) => p.en === "placa")).toBe(true);
    expect(g.a.puestas.some((p) => p.ranura === "cpu")).toBe(true);
    const pl = traer(a, ["kuntur-5", "pacha-x67", "yachay-d5-32", "wayra-torre", "yachay-m2-1", "qori-450", "rumi-m"]);
    expect(pl.a.puestas.map((p) => p.ranura)).toEqual(["fuente"]);
  });
  it("dos piezas iguales tienen claves distintas y se quita solo una", () => {
    const a = de("yachay-m2-1", "yachay-m2-1");
    expect(new Set(a.piezas.map((p) => p.clave)).size).toBe(2);
    const r = traer(a, ["yachay-m2-1"]);
    expect(r.salen).toHaveLength(1);
    expect(r.a.piezas).toHaveLength(1);
    expect(traer(r.a, ["yachay-m2-1", "yachay-m2-1"]).a.piezas).toHaveLength(2);
  });
  it("al azar: nunca queda algo flotando ni un choque físico puesto", () => {
    let s = 7;
    const azar = (n: number): number => (s = (s * 48271) % 2147483647) % n,
      por = (c: string): string[] => PRODUCTOS.filter((p) => p.categoria === c).map((p) => p.id);
    for (let v = 0; v < 400; v++) {
      const ids = ["cpu", "placa", "ram", "frio", "gpu", "disco", "disco", "fuente", "gabinete"]
        .filter(() => azar(8) > 0)
        .map((c) => por(c)[azar(por(c).length)]!);
      let a = de(...ids);
      for (let i = 0; i < 24; i++) {
        const p = a.piezas[azar(Math.max(1, a.piezas.length))];
        if (!p) break;
        a = puestaDe(a, p.clave) && azar(3) === 0 ? sacar(a, p.clave) : poner(a, p.clave);
        for (const q of a.puestas) {
          const base = a.piezas.find((x) => producto(x.id).categoria === q.en);
          expect(base).toBeTruthy();
          const max =
            q.en === "placa"
              ? (PLACAS[base!.id]![q.ranura as "ram"]?.length ?? 1)
              : q.ranura === "discos"
                ? GABINETES[base!.id]!.discos.length
                : 1;
          for (const k of q.i) expect(k).toBeLessThan(max);
          if (q.ranura === "frio") expect(a.puestas.some((x) => x.ranura === "cpu")).toBe(true);
          if (q.ranura === "gpu") expect(dentro(a)).toBe(true);
        }
      }
      const t = solo(a);
      if (!revisar(productos(t)).some((c) => c.nivel === "error"))
        expect(sueltas(t).every((p) => impide(t, p.clave)?.tipo === "falta")).toBe(true);
      expect(consejo(t).texto.length).toBeGreaterThan(8);
      for (const p of sueltas(t)) if (!impide(t, p.clave)) expect(lugar(t, p.clave)).toBeTruthy();
    }
  });
});
