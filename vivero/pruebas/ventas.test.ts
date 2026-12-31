import { afterEach, describe, expect, it, vi } from "vitest";
import { cuantos } from "@motor/dinero";
import { hay } from "@motor/ventas/libro";
import { PRODUCTOS, producto } from "../src/datos/productos";

vi.stubGlobal("document", { documentElement: { dataset: {} }, hidden: false });
const { cabe, cambiar, cosecharYo, echar, llevarUno, TOPE, useTienda } = await import("../src/tienda"),
  { cabeEnCaja, CONSEJOS, turno } = await import("../src/turno"),
  { ARTICULOS, libro } = await import("../src/ventas");

const ids = PRODUCTOS.map((p) => p.id),
  deja = async (id: string, n: number): Promise<void> => {
    const d = n - hay(libro.ver(), id);
    if (!d) return;
    const r = await libro.hacer({ t: "mover", id, n: d, motivo: d < 0 ? "merma" : "compra" });
    if (!r.bien) throw new Error(r.falta);
  };
afterEach(async () => {
  vi.restoreAllMocks();
  useTienda.setState({ ...useTienda.getInitialState(), fase: "plana", carro: [] });
  await libro.empezar("ejemplo");
});

describe("las ventas de Raíz Cuadrada", () => {
  it("todo producto del vivero tiene su artículo al mismo precio", () => {
    expect(ARTICULOS.map((a) => a.id)).toEqual(expect.arrayContaining(ids));
    for (const p of PRODUCTOS) expect(ARTICULOS.find((a) => a.id === p.id)!.precio).toBe(p.precio);
  });
  it("llevarUno, echar y cambiar respetan las existencias reales", async () => {
    await deja("romero", 2);
    expect(cabe("romero")).toBe(2);
    expect(cabe("monstera")).toBeLessThanOrEqual(TOPE);
    llevarUno("romero");
    llevarUno("romero");
    llevarUno("romero");
    expect(cuantos(useTienda.getState().carro, "romero")).toBe(2);
    expect(useTienda.getState().aviso!.texto).toMatch(/quedan/);
    echar("romero", 5);
    expect(cuantos(useTienda.getState().carro, "romero")).toBe(2);
    cambiar("romero", 9);
    expect(cuantos(useTienda.getState().carro, "romero")).toBe(2);
  });
  it("llevarUno avisa si un producto está agotado", async () => {
    await deja("romero", 0);
    llevarUno("romero");
    expect(cuantos(useTienda.getState().carro, "romero")).toBe(0);
    expect(useTienda.getState().aviso!.texto).toMatch(/agotado/);
  });
  it("sin escena 3D cosecharYo no abre ningún pedido de zona", () => {
    useTienda.setState({ carro: [{ id: "monstera", n: 2 }], fase: "plana" });
    cosecharYo("papa");
    expect(useTienda.getState().pedido).toBeNull();
  });
});

describe("los clientes de la caja del vivero", () => {
  it("cada consejo tiene plantas válidas y rechaza lo que no es planta", () => {
    const noPlanta = PRODUCTOS.find((p) => !p.luz)!.id;
    for (const c of CONSEJOS) {
      const sirven = ids.filter((id) => !c.peros(id));
      expect(sirven.length, c.pide).toBeGreaterThan(0);
      expect(sirven.some(cabeEnCaja), c.pide).toBe(true);
      expect(c.peros(noPlanta)).toMatch(/planta/);
    }
  });
  it("lo que trae un cliente en mostrador cabe en la caja y existe", () => {
    for (let k = 0; k < 200; k++) {
      const v = turno.arma("cliente");
      if (v.a !== "trae") continue;
      expect(v.trae.length).toBeGreaterThan(0);
      for (const l of v.trae) {
        expect(cabeEnCaja(l.id)).toBe(true);
        expect(producto(l.id).precio).toBeGreaterThan(0);
      }
    }
  });
});
