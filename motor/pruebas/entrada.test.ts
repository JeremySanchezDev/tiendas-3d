import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Entrada, type Manos } from "../src/entrada";

/** Lo mínimo de una página: un lienzo que se puede capturar, y el segundo largo en que el navegador se niega después de Esc. */
class Doble extends EventTarget {
  pointerLockElement: unknown = null;
  hidden = false;
  activeElement = null;
  querySelector = (): null => null;
  exitPointerLock(): void {
    this.pointerLockElement = null;
    this.dispatchEvent(new Event("pointerlockchange"));
  }
}
let doc: Doble, el: EventTarget & { requestPointerLock(): Promise<void> }, negado: string | null, toques: number, giros: [number, number][], avisos: unknown[], E: Entrada;
const raton = (t: string, x = 50, y = 50): void => {
  el.dispatchEvent(Object.assign(new Event(t), { pointerType: "mouse", button: 0, pointerId: 1, clientX: x, clientY: y, movementX: 7, movementY: 0 }));
};
const pasan = (ms: number): Promise<unknown> => vi.advanceTimersByTimeAsync(ms);
beforeEach(() => {
  vi.useFakeTimers();
  doc = new Doble();
  negado = null;
  toques = 0;
  giros = [];
  avisos = [];
  el = Object.assign(new EventTarget(), {
    clientWidth: 100,
    clientHeight: 100,
    getBoundingClientRect: () => ({ left: 0, top: 0, width: 100, height: 100 }),
    setPointerCapture: () => undefined,
    requestPointerLock: async () => {
      if (negado) throw Object.assign(new Error(), { name: negado });
      doc.pointerLockElement = el;
      doc.dispatchEvent(new Event("pointerlockchange"));
    },
  });
  vi.stubGlobal("document", doc);
  vi.stubGlobal("window", new EventTarget());
  const nada = (): void => undefined;
  E = new Entrada(el as unknown as HTMLElement, { tocar: () => void toques++, arrastrar: (x, y) => void giros.push([x, y]), raton: (...q) => void avisos.push(q), soltar: nada, agarrar: nada, pasar: nada, salir: nada, rueda: nada, pellizcar: nada, palanca: nada, moverse: nada, escapar: nada } as Manos);
  E.presa = true;
});
afterEach(() => {
  E.destruir();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});
describe("mirar con el ratón", () => {
  it("un clic lo toma, aunque sea largo y la mano se mueva, y no toca nada de la escena", async () => {
    raton("pointerdown");
    await pasan(0);
    raton("pointermove", 80, 70);
    await pasan(900);
    raton("pointerup", 80, 70);
    expect(E.raton).toBe("preso");
    expect(toques).toBe(0);
  });
  it("tras Esc, un clic vuelve al punto en el acto aunque el navegador se niegue al principio, y ese cambio no se nota", async () => {
    raton("pointerdown");
    await pasan(0);
    doc.exitPointerLock();
    expect(E.raton).toBe("libre");
    negado = "SecurityError";
    avisos = [];
    raton("pointerdown", 90, 20);
    expect(E.raton).toBe("preso");
    await pasan(0);
    raton("pointerup", 90, 20);
    /* mientras tanto ya se mira moviéndolo, con la misma sensibilidad que después */
    giros = [];
    raton("pointermove", 80, 20);
    expect(giros).toEqual([[15, -0]]);
    window.dispatchEvent(Object.assign(new Event("keydown"), { code: "KeyW" }));
    await pasan(1000);
    negado = null;
    await pasan(300);
    expect(doc.pointerLockElement).toBe(el);
    /* sigue caminando, y el salto con que estrena la captura no mueve la vista */
    expect(E.ejes()[0]).toBe(1);
    giros = [];
    raton("pointermove");
    expect(giros).toEqual([]);
    raton("pointermove");
    expect(giros).toEqual([[-10.5, -0]]);
    /* un solo aviso, con el sitio del clic: de ahí sale el punto hacia el centro */
    expect(avisos).toEqual([["preso", [90, 20]]]);
  });
  it("Esc suelta el ratón también mientras se insistía", async () => {
    negado = "SecurityError";
    raton("pointerdown");
    await pasan(0);
    window.dispatchEvent(Object.assign(new Event("keydown"), { code: "Escape" }));
    expect(E.raton).toBe("libre");
    negado = null;
    await pasan(4000);
    expect(E.raton).toBe("libre");
  });
  it("si se suelta mientras insistía, se queda suelto", async () => {
    negado = "SecurityError";
    raton("pointerdown");
    await pasan(300);
    E.liberar();
    negado = null;
    await pasan(4000);
    expect(E.raton).toBe("libre");
  });
  it("donde nunca se puede capturar mira igual, sin insistir, y el siguiente clic ya toca", async () => {
    negado = "WrongDocumentError";
    raton("pointerdown");
    await pasan(0);
    raton("pointerup");
    expect(E.raton).toBe("preso");
    raton("pointerdown");
    raton("pointerup");
    expect(toques).toBe(1);
    /* en la orilla solo sigue girando si se empuja hacia afuera */
    raton("pointermove", 97, 50);
    expect(E.ejes()[2]).toBeLessThan(0);
    raton("pointermove", 95, 50);
    expect(E.ejes()[2]).toBeCloseTo(0);
    expect(vi.getTimerCount()).toBe(0);
  });
  it("un panel lo pide prestado y al cerrarse vuelve solo", async () => {
    raton("pointerdown");
    await pasan(0);
    E.prestar(true);
    expect(E.raton).toBe("libre");
    E.prestar(false);
    await pasan(0);
    expect(E.raton).toBe("preso");
  });
});
