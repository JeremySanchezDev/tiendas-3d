import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { bajar, Corte, insistir, Rechazo, sinRed } from "../src/red";

/** Un servidor de mentira: cada pedido se lleva la siguiente respuesta de la lista. */
const servidor = (...R: (() => Response | Promise<Response>)[]) => {
  const f = vi.fn(async (_url: string) => R[Math.min(f.mock.calls.length, R.length) - 1]!());
  vi.stubGlobal("fetch", f);
  return f;
};
const cortada = (): never => {
  throw new TypeError("Failed to fetch");
};
/** Entrega `antes` bytes y se corta. */
const aMedias = (antes: number) => () =>
  new Response(
    new ReadableStream({
      start(c) {
        c.enqueue(new Uint8Array(antes).fill(9));
      },
      pull(c) {
        c.error(new TypeError("network error"));
      },
    }),
  );
const entera = () => new Response(Uint8Array.from([1, 2, 3, 4, 5]));

beforeEach(() => vi.useFakeTimers());
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  delete globalThis.adelanto;
});

describe("bajar con una conexión que se corta", () => {
  it("vuelve a pedir y entrega el archivo entero", async () => {
    const f = servidor(cortada, aMedias(3), entera),
      b = bajar("./recursos/a.bin");
    await vi.runAllTimersAsync();
    expect([...new Uint8Array(await b)]).toEqual([1, 2, 3, 4, 5]);
    expect(f).toHaveBeenCalledTimes(3);
  });
  it("no cuenta dos veces los bytes que se repiten", async () => {
    servidor(aMedias(3), entera);
    let n = 0;
    const b = bajar("./recursos/a.bin", (m) => (n += m));
    await vi.runAllTimersAsync();
    await b;
    expect(n).toBe(5);
  });
  it("insiste si el servidor está ocupado, pero no si el archivo no existe", async () => {
    const f = servidor(() => new Response(null, { status: 503 }), entera),
      b = bajar("./recursos/a.bin");
    await vi.runAllTimersAsync();
    expect((await b).byteLength).toBe(5);
    expect(f).toHaveBeenCalledTimes(2);
    const g = servidor(() => new Response(null, { status: 404 }));
    await expect(bajar("./recursos/b.bin")).rejects.toBeInstanceOf(Rechazo);
    expect(g).toHaveBeenCalledTimes(1);
  });
  it("si nunca llega, dice que fue la conexión", async () => {
    const f = servidor(cortada),
      b = expect(bajar("./recursos/a.bin")).rejects.toBeInstanceOf(Corte);
    await vi.runAllTimersAsync();
    await b;
    expect(f).toHaveBeenCalledTimes(4);
  });
  it("lo que el documento pidió por adelantado se usa una sola vez", async () => {
    const f = servidor(entera);
    globalThis.adelanto = { "a.bin": Promise.resolve(entera()), "b.bin": Promise.resolve(null) };
    expect((await bajar("./recursos/a.bin")).byteLength).toBe(5);
    expect(f).not.toHaveBeenCalled();
    await bajar("./recursos/a.bin");
    await bajar("./recursos/b.bin"); // el adelanto falló: se pide como siempre
    expect(f).toHaveBeenCalledTimes(2);
    expect(globalThis.adelanto).toEqual({});
  });
  it("un error que no es de la conexión sale enseguida", async () => {
    const pide = vi.fn(async () => {
      throw new RangeError("otra cosa");
    });
    await expect(insistir(pide)).rejects.toBeInstanceOf(RangeError);
    expect(pide).toHaveBeenCalledTimes(1);
  });
  it("si la conexión se queda muda, la suelta y vuelve a pedir", async () => {
    const f = servidor(
      () => new Promise<Response>(() => {}),
      () => new Response(new ReadableStream({ start: (c) => c.enqueue(new Uint8Array(2)) })),
      entera,
    );
    let n = 0;
    const b = bajar("./recursos/a.bin", (m) => (n += m));
    await vi.advanceTimersByTimeAsync(60_000);
    expect([...new Uint8Array(await b)]).toEqual([1, 2, 3, 4, 5]);
    expect(f).toHaveBeenCalledTimes(3);
    expect(n).toBe(5);
    expect(vi.getTimerCount()).toBe(0);
  });
  it("con una red lenta, lo que aguarda su turno no se corta mientras llegue algo de otro archivo", async () => {
    const gota = (): Response => {
      let i = 0;
      return new Response(
        new ReadableStream({
          pull: (c) =>
            new Promise<void>((si) =>
              setTimeout(() => {
                if (++i > 6) c.close();
                else c.enqueue(new Uint8Array(1));
                si();
              }, 12_000),
            ),
        }),
      );
    };
    const f = servidor(gota, () => new Promise((si) => setTimeout(() => si(entera()), 80_000))),
      b = Promise.all([bajar("./recursos/a.bin"), bajar("./recursos/b.bin")]);
    await vi.advanceTimersByTimeAsync(100_000);
    expect((await b).map((x) => x.byteLength)).toEqual([6, 5]);
    expect(f).toHaveBeenCalledTimes(2);
  });
  it("sin red espera a que vuelva, y lo dice", async () => {
    const red = new EventTarget(),
      cambios: boolean[] = [],
      deja = sinRed.oir(() => cambios.push(sinRed.hay()));
    vi.stubGlobal("navigator", { onLine: false });
    vi.stubGlobal("addEventListener", red.addEventListener.bind(red));
    vi.stubGlobal("removeEventListener", red.removeEventListener.bind(red));
    const f = servidor(cortada, entera),
      b = bajar("./recursos/a.bin");
    await vi.advanceTimersByTimeAsync(10_000);
    expect(f).toHaveBeenCalledTimes(1);
    expect(sinRed.hay()).toBe(true);
    red.dispatchEvent(new Event("online"));
    expect((await b).byteLength).toBe(5);
    expect(cambios).toEqual([true, false]);
    deja();
  });
});
