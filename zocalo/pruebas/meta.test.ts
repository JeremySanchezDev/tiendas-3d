import { describe, expect, it } from "vitest";
import { LAS_OCHO, revivirLogros, SIN_LOGROS, tramos } from "../src/datos/meta";

describe("la meta", () => {
  it("empieza vacía y se completa", () => {
    expect(tramos(SIN_LOGROS).every((t) => t.va === 0)).toBe(true);
    expect(LAS_OCHO).toHaveLength(8);
    expect(tramos({ vistas: LAS_OCHO, clase: true, propia: true }).every((t) => t.va === t.de)).toBe(true);
  });
  it("lo guardado que no se entiende se deja fuera", () => {
    expect(revivirLogros(null)).toEqual(SIN_LOGROS);
    expect(revivirLogros({ vistas: ["cpu", "cpu", "otra", 3], clase: "si", propia: true })).toEqual({
      vistas: ["cpu"],
      clase: false,
      propia: true,
    });
  });
});
