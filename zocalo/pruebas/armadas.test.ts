import { describe, expect, it } from "vitest";
import { cuantos, poner } from "@motor/dinero";
import { type Armada, dentroDe, gabineteDe, leerArmadas, sueltas, vigentes } from "../src/datos/armadas";
import { EQUIPOS, piezasDe } from "../src/datos/equipos";
import { cuenta, mensaje, precioDe, SIN_DATOS } from "../src/datos/pedido";
import { producto } from "../src/datos/productos";

const ids = piezasDe(EQUIPOS[0]!.id).map((p) => p.id),
  pc: Armada = { k: 1, ids },
  L = ids.map((id) => ({ id, n: 1 }));

describe("la computadora que ya va armada", () => {
  it("no cuenta como cajas sueltas, y lo demás sí", () => {
    expect(sueltas(L, [pc])).toEqual([]);
    const mas = L.map((l, i) => (i ? l : { ...l, n: 3 }));
    expect(sueltas(mas, [pc])).toEqual([{ id: ids[0], n: 2 }]);
    expect(dentroDe([pc, { k: 2, ids }], ids[0]!)).toBe(2);
    expect(producto(gabineteDe(pc)!).categoria).toBe("gabinete");
  });
  it("deja de estarlo si se quita una de sus piezas", () => {
    expect(vigentes(L, [pc])).toEqual([pc]);
    expect(vigentes(L.slice(1), [pc])).toEqual([]);
    // con piezas para una sola, la segunda no se sostiene
    expect(vigentes(L, [pc, { k: 2, ids }])).toEqual([pc]);
  });
  it("lo guardado que no se entiende se descarta", () => {
    expect(leerArmadas(JSON.stringify([pc]), L)).toEqual([pc]);
    for (const t of [null, "", "{", "7", "[null]", '[{"ids":[]}]', '[{"ids":["no-existe"]}]', '[{"ids":[3]}]'])
      expect(leerArmadas(t, L)).toEqual([]);
    expect(leerArmadas(JSON.stringify([pc]), [])).toEqual([]);
  });
  it("se paga igual que sus piezas y el pedido la nombra", () => {
    expect(precioDe(pc)).toBe(cuenta(L, "recojo").sub);
    const t = mensaje("Z1", poner(L, "ram-d5-32", cuantos(L, "ram-d5-32") + 1), { ...SIN_DATOS, nombre: "Ana" }, [pc]);
    expect(t).toContain("PC ya armada");
    for (const id of ids) expect(t.split(producto(id).nombre).length - 1).toBeGreaterThanOrEqual(1);
    expect(t).toContain(`1 × ${producto("ram-d5-32").nombre}`);
    expect(t).not.toContain(`1 × ${producto(ids[0]!).nombre}`);
  });
});
