import { describe, expect, it } from "vitest";
import { cerebroDeCasa, ordenar, sinCuota } from "../casa";

describe("el cerebro de casa", () => {
  it("prefiere los modelos conocidos, sin inventar los que no están", () => {
    expect(ordenar(["otro", "big-pickle", "mimo-v2.6-flash-free"])).toEqual([
      "mimo-v2.6-flash-free",
      "big-pickle",
      "otro",
    ]);
    expect(ordenar([])).toEqual([]);
  });
  it("distingue el límite gratis agotado de un tropiezo cualquiera", () => {
    expect(sinCuota("Free usage exceeded, retry later")).toBe(true);
    expect(sinCuota("quota reached")).toBe(true);
    expect(sinCuota("fetch failed")).toBe(false);
  });
  it("no existe al construir lo que se publica", () => {
    const vale = cerebroDeCasa().apply as (c: object, e: { command: string; isPreview?: boolean }) => boolean;
    expect(vale({}, { command: "build" })).toBe(false);
    expect(vale({}, { command: "serve", isPreview: true })).toBe(false);
  });
});
