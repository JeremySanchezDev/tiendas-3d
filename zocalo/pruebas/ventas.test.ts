import { afterEach, describe, expect, it, vi } from "vitest";
import { cuantos } from "@motor/dinero";
import { hay, POCO } from "@motor/ventas/libro";
import { revisar } from "../src/datos/compat";
import { ARMADO, cuenta } from "../src/datos/pedido";
import { cajas, plano } from "../src/datos/plano";
import { PRODUCTOS, producto } from "../src/datos/productos";
import { ANCHO, TABLERO } from "../src/datos/tablero";

vi.stubGlobal("document", { documentElement: { dataset: {} }, hidden: false });
const { cabe, cambiar, echar, llevarTodo, reemplazar, TOPE, useTienda } = await import("../src/tienda"),
  { cabeEnCaja, CONSEJOS, juntos, turno } = await import("../src/turno"),
  { ARTICULOS, libro, SERVICIO } = await import("../src/ventas");

const ids = PRODUCTOS.map((p) => p.id),
  sirven = (i: number): string[] => ids.filter((id) => !CONSEJOS[i]!.peros(id)),
  deja = async (id: string, n: number): Promise<void> => {
    const r = await libro.hacer({ t: "mover", id, n: n - hay(libro.ver(), id), motivo: "merma" });
    if (!r.bien) throw new Error(r.falta);
  };
afterEach(async () => {
  vi.restoreAllMocks();
  useTienda.setState(useTienda.getInitialState());
  useTienda.setState({ fase: "plana", carro: [], armadas: [] });
  await libro.empezar("ejemplo");
});

describe("las ventas de Tornillo Suelto", () => {
  it("se vende todo lo de los estantes, al mismo precio, y además el armado", () => {
    expect(ARTICULOS.filter((a) => !a.servicio).map((a) => a.id)).toEqual(expect.arrayContaining(ids));
    expect(ARTICULOS).toHaveLength(ids.length + 1);
    for (const p of PRODUCTOS) expect(ARTICULOS.find((a) => a.id === p.id)!.precio).toBe(p.precio);
  });
  it("un pedido con armado y envío suma igual en la caja que en el sistema, y el armado no gasta stock", async () => {
    const L = [
        { id: "intel-3", n: 1 },
        { id: "frio-baja", n: 2 },
      ],
      c = cuenta(L, "envio", true),
      antes = hay(libro.ver(), SERVICIO),
      r = await libro.hacer({
        t: "vender",
        pedido: {
          numero: "R2812-AAA",
          canal: "web",
          cliente: "Ana",
          renglones: [...L, { id: SERVICIO, n: 1 }],
          envio: c.envio,
          pago: "recibir",
          destino: { distrito: "Surco", direccion: "Av. Uno 123", referencia: "" },
        },
      });
    expect(r.bien).toBe(true);
    const v = libro.ver().ventas.find((x) => x.numero === "R2812-AAA")!;
    expect(v.total).toBe(c.total);
    expect(v.renglones.find((x) => x.id === SERVICIO)!.precio).toBe(ARMADO);
    expect(hay(libro.ver(), SERVICIO)).toBe(antes);
  });
});
describe("lo que se lleva no pasa de lo que hay", () => {
  it("desde la ficha y desde el catálogo", async () => {
    await deja("gpu-60", 2);
    expect(cabe("gpu-60")).toBe(2);
    expect(cabe("ram-d5-32")).toBeLessThanOrEqual(TOPE);
    echar("gpu-60", 5);
    expect(cuantos(useTienda.getState().carro, "gpu-60")).toBe(2);
    cambiar("gpu-60", 9);
    expect(cuantos(useTienda.getState().carro, "gpu-60")).toBe(2);
  });
  it("cambiar por una agotada no quita la que ya llevaba", async () => {
    await deja("gpu-90", 0);
    useTienda.setState({ carro: [{ id: "gpu-60", n: 1 }] });
    reemplazar("gpu-90");
    echar("gpu-90", 1, true);
    expect(useTienda.getState().carro).toEqual([{ id: "gpu-60", n: 1 }]);
    expect(useTienda.getState().aviso!.texto).toMatch(/agotado/);
  });
  it("un equipo completo llega sin lo agotado, y se dice qué falta", async () => {
    await deja("ryzen-5", 0);
    llevarTodo(["ryzen-5", "placa-b650m", "ram-d5-32"], false);
    expect(useTienda.getState().carro.map((l) => l.id)).toEqual(["placa-b650m", "ram-d5-32"]);
    expect(useTienda.getState().aviso).toMatchObject({ texto: "2 de 3 piezas, en tu carrito" });
    expect(useTienda.getState().aviso!.detalle).toContain(producto("ryzen-5").nombre);
  });
});
describe("los clientes de la caja", () => {
  it("cada consejo tiene respuesta, y también piezas de su tipo que no sirven o varias que sí", () => {
    CONSEJOS.forEach((c, i) => {
      const S = sirven(i);
      expect(S.length, c.pide).toBeGreaterThan(0);
      expect(new Set(S.map((id) => producto(id).categoria)).size, c.pide).toBe(1);
      expect(S.some(cabeEnCaja), c.pide).toBe(true);
      expect(c.peros(SERVICIO)).toBeTruthy();
    });
    expect(sirven(0).sort()).toEqual(["ram-d4-16", "ram-d4-32"]);
    expect(sirven(1).sort()).toEqual(["ryzen-5", "ryzen-9"]);
    expect(sirven(2)).toEqual(["frio-baja"]);
    expect(sirven(3)).toEqual(["fuente-600s"]);
    expect(sirven(4)).toEqual(["fuente-850"]);
    expect(sirven(6).sort()).toEqual(["disco-m2-1", "disco-m2-2"]);
  });
  it("el motivo es el mismo que da la mesa de armado", () => {
    expect(CONSEJOS[0]!.peros("ram-d5-32")).toContain("solo recibe DDR4");
    expect(CONSEJOS[2]!.peros("frio-torre")).toContain("77");
    expect(CONSEJOS[1]!.peros("gpu-60")).toBe("Eso es una tarjeta gráfica. Yo busco un procesador.");
  });
  it("el tablero queda dentro del mostrador, y los gabinetes no se dejan encima", () => {
    const C = plano.caja;
    expect(TABLERO.x0).toBeGreaterThan(C.x - C.ancho / 2);
    expect(TABLERO.x1).toBeLessThan(C.x + C.ancho / 2);
    for (const id of ids.filter(cabeEnCaja)) {
      expect(TABLERO.cliente - cajas[id]![2] / 2, id).toBeGreaterThan(C.z - C.fondo / 2 - 0.03);
      expect(TABLERO.pasado + cajas[id]![2] / 2, id).toBeLessThan(C.z + C.fondo / 2 + 0.03);
    }
    expect(ids.filter((id) => !cabeEnCaja(id)).every((id) => producto(id).categoria === "gabinete")).toBe(true);
  });
  it("lo que trae un cliente entra en el mostrador, encaja entre sí y lo puede pagar", () => {
    for (let k = 0; k < 400; k++) {
      const v = turno.arma("cliente");
      if (v.a !== "trae") continue;
      expect(v.trae.length).toBeGreaterThan(0);
      expect(juntos(v.trae)).toBe(true);
      const P = v.trae.flatMap((l) => Array.from({ length: l.n }, () => producto(l.id))),
        total = P.reduce((s, p) => s + p.precio, 0);
      expect(P.reduce((s, p) => s + cajas[p.id]![0], 0)).toBeLessThan(ANCHO);
      expect(revisar(P).filter((c) => c.nivel === "error")).toEqual([]);
      if (total > 2000) expect(["tarjeta", "banco"]).toContain(v.pago);
    }
    expect(POCO).toBeGreaterThan(0);
  });
});
