import { afterEach, describe, expect, it, vi } from "vitest";
import type { Linea } from "@motor/dinero";
import { crearCaja } from "@motor/ventas/caja";
import { LibroLocal } from "@motor/ventas/guardado";
import { type Articulo, hay } from "@motor/ventas/libro";
import { porRecoger } from "@motor/ventas/recojo";
import { type Escenario, Turno } from "@motor/ventas/turno";

type Q = "ana" | "beto";
const A: Articulo[] = ["romero", "sabila", "monstera", "potus", "geranio"].map((id, i) => ({
    id,
    nombre: id,
    precio: 5.5 + i * 13,
    grupo: "Plantas",
  })),
  azar = (s: number) => (): number => (s = (s * 16807) % 2147483647) / 2147483647;
/** Una tienda sin 3D: los clientes llegan en cuanto los llaman. */
function armar(semilla = 7, vienen: Q[] = ["ana", "beto"]) {
  vi.useFakeTimers();
  const libro = new LibroLocal(`t${semilla}`, A),
    caja = crearCaja(libro, "raiz-cuadrada"),
    turno = new Turno<Q>(caja, {
      nombres: { ana: "Ana", beto: "Beto" },
      consejos: [{ pide: "¿Algo para cocinar?", peros: (id) => (id === "romero" ? null : "No, para cocinar.") }],
      trae: (id) => id !== "monstera",
      azar: azar(semilla),
    }),
    hizo: string[] = [];
  let mostrador: readonly Linea[] | null = null;
  const e: Escenario<Q> = {
    clientes: () => vienen,
    llamar: (q, llego) => {
      hizo.push(`llama ${q}`);
      setTimeout(llego, 500);
    },
    despedir: (q) => void hizo.push(`despide ${q}`),
    mostrar: (L) => (mostrador = L),
    pasados: () => undefined,
    decir: () => undefined,
    suena: (s) => void hizo.push(s),
  };
  return { libro, caja, turno, hizo, e, tiene: () => mostrador, ve: turno.use.getState };
}
type Todo = ReturnType<typeof armar>;
const llega = (): Promise<unknown> => vi.advanceTimersByTimeAsync(2400);
/** Hace lo que pida quien esté delante. */
async function atiende({ caja, libro, turno, ve }: Todo): Promise<void> {
  const v = ve().visita!;
  if (v.a === "recoge") {
    for (let i = 0; i < 4 && ve().fase === "atiende"; i++) await libro.hacer({ t: "avanzar", numero: v.pedido! });
    return;
  }
  if (v.a === "app") {
    expect(caja.pasar(v.trae[0]!.id)).toBe(false); // primero, su código
    expect(turno.porLeer).toBe(true);
    turno.leer();
    expect(turno.porLeer).toBe(false);
    for (const { id, n } of v.trae) for (let i = 0; i < n; i++) expect(caja.pasar(id)).toBe(true);
    expect(caja.pasar(v.trae[0]!.id)).toBe(false);
    expect(turno.toca()).toMatch(/^Coincide/);
    expect(caja.use.getState().lineas).toEqual([]);
    await libro.hacer({ t: "avanzar", numero: v.pedido! });
    return;
  }
  if (v.a === "consejo") expect(caja.pasar("romero")).toBe(true);
  else for (const { id, n } of v.trae) for (let i = 0; i < n; i++) expect(caja.pasar(id)).toBe(true);
  const { pago, da } = ve().visita!;
  caja.pon({ pago, recibido: pago === "recibir" ? String(da) : "" });
  expect(await caja.cobrar()).toBeTruthy();
}
afterEach(() => vi.useRealTimers());

describe("el turno en la caja", () => {
  it("atiende a muchos clientes seguidos y todo queda en el libro", async () => {
    const x = armar(3),
      antes = x.libro.ver().ventas.length,
      vistos = new Set<string>();
    x.turno.empezar(x.e);
    let cobradas = 0;
    for (let i = 0; i < 24; i++) {
      await vi.advanceTimersByTimeAsync(4200);
      expect(x.ve().fase).toBe("atiende");
      const { a } = x.ve().visita!;
      vistos.add(a);
      if (a !== "recoge") cobradas++;
      await atiende(x);
      expect(x.ve().fase).toBe("seva");
      expect(x.ve().atendidos).toBe(i + 1);
    }
    expect(x.libro.ver().ventas.length).toBe(antes + cobradas);
    expect([...vistos].sort()).toEqual(["app", "consejo", "recoge", "trae"]);
  });
  it("solo pasa lo que trae el cliente, y no deja cobrar a medias", async () => {
    const x = armar(11);
    x.turno.empezar(x.e);
    await llega();
    const v = x.ve().visita!,
      ajeno = A.find((a) => !v.trae.some((l) => l.id === a.id))!;
    expect(v.a).toBe("trae");
    expect(x.tiene()).toEqual(v.trae);
    expect(x.caja.pasar(ajeno.id)).toBe(false);
    expect(x.caja.use.getState().falta).toMatch(/Ana|Beto/);
    x.caja.pasar(v.trae[0]!.id);
    x.caja.pon({ pago: v.pago, recibido: "1" });
    expect(await x.caja.cobrar()).toBeNull();
    expect(x.caja.use.getState().falta).not.toBe("");
  });
  it("no acepta otra forma de pago ni otro billete", async () => {
    for (let s = 1; s < 12; s++) {
      const x = armar(s * 31);
      x.turno.empezar(x.e);
      await llega();
      const v = x.ve().visita!;
      for (const { id, n } of v.trae) for (let i = 0; i < n; i++) x.caja.pasar(id);
      x.caja.pon({ pago: v.pago === "yape" ? "plin" : "yape" });
      expect(await x.caja.cobrar()).toBeNull();
      expect(x.caja.use.getState().falta).toMatch(/quiere pagar/);
      if (v.pago === "recibir") {
        expect(v.da).toBeGreaterThanOrEqual(x.caja.suma());
        x.caja.pon({ pago: "recibir", recibido: String(v.da + 1) });
        expect(await x.caja.cobrar()).toBeNull();
        expect(x.caja.use.getState().falta).toMatch(/te dio/);
      }
      x.turno.parar();
    }
  });
  it("quien pide consejo dice por qué algo no le sirve", async () => {
    const x = armar(5);
    x.turno.empezar(x.e);
    for (let i = 0; i < 12; i++) {
      await vi.advanceTimersByTimeAsync(4200);
      if (x.ve().visita?.a === "consejo") break;
      await atiende(x);
    }
    expect(x.ve().visita!.a).toBe("consejo");
    expect(x.caja.pasar("potus")).toBe(false);
    expect(x.ve().dice).toBe("No, para cocinar.");
    expect(x.caja.pasar("romero")).toBe(true);
    expect(x.ve().dice).toMatch(/^Perfecto/);
    expect(x.tiene()).toEqual([{ id: "romero", n: 1 }]);
  });
  it("si hay un pedido hecho en la web, el primero viene por él", async () => {
    const x = armar(9),
      stock = hay(x.libro.ver(), "potus");
    await x.libro.hacer({
      t: "vender",
      pedido: {
        numero: "R2812-XYZ",
        canal: "web",
        cliente: "Jeremy",
        renglones: [{ id: "potus", n: 2 }],
        pago: "yape",
      },
    });
    expect(hay(x.libro.ver(), "potus")).toBe(stock - 2);
    x.turno.empezar(x.e);
    await llega();
    expect(x.ve().visita).toMatchObject({ a: "recoge", pedido: "R2812-XYZ" });
    expect(x.ve().dice).toContain("Jeremy");
    expect(x.caja.pasar("romero")).toBe(false);
    await atiende(x);
    expect(x.ve().fase).toBe("seva");
    expect(x.libro.ver().ventas.find((v) => v.numero === "R2812-XYZ")!.estado).toBe("entregada");
  });
  it("al dejar la caja nadie se queda esperando ni vuelve después", async () => {
    const x = armar(13);
    x.turno.empezar(x.e);
    await llega();
    const { quien } = x.ve().visita!;
    x.turno.parar();
    expect(x.hizo.at(-1)).toBe(`despide ${quien}`);
    const n = x.hizo.length;
    await vi.advanceTimersByTimeAsync(20000);
    expect(x.hizo.length).toBe(n);
    expect(x.caja.reglas).toEqual({});
    expect(x.caja.pasar("monstera")).toBe(true);
  });
  it("si se deja la caja con un pedido de la app a medias, se anula y el stock vuelve", async () => {
    const x = armar(3);
    x.turno.empezar(x.e);
    for (let i = 0; i < 9 && x.ve().visita?.a !== "app"; i++) {
      if (x.ve().fase === "atiende") await atiende(x);
      await vi.advanceTimersByTimeAsync(4200);
    }
    const { pedido, trae } = x.ve().visita!,
      id = trae[0]!.id,
      van = hay(x.libro.ver(), id);
    expect(pedido).toMatch(/^R/);
    expect(porRecoger(x.libro.ver().ventas)).toBeUndefined(); // no es de quien visita
    x.turno.parar();
    await vi.advanceTimersByTimeAsync(100);
    expect(x.libro.ver().ventas.find((v) => v.numero === pedido)!.estado).toBe("anulada");
    expect(hay(x.libro.ver(), id)).toBe(van + trae[0]!.n);
  });
  it("si todavía no llegó nadie al vivero, espera", async () => {
    const vienen: Q[] = [],
      x = armar(17, vienen);
    x.turno.empezar(x.e);
    await vi.advanceTimersByTimeAsync(6000);
    expect(x.ve().visita).toBeNull();
    vienen.push("beto");
    await vi.advanceTimersByTimeAsync(2500);
    expect(x.ve().visita?.quien).toBe("beto");
  });
});
