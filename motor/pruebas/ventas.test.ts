import { describe, expect, it } from "vitest";
import { deEjemplo, inicioDelDia } from "@motor/ventas/ejemplo";
import {
  type Articulo,
  cumplir,
  type Datos,
  hay,
  leer,
  numeroLibre,
  type Orden,
  type Pedido,
  vuelto,
} from "@motor/ventas/libro";
import { LibroLocal } from "@motor/ventas/guardado";
import { buscar, porAtender, porReponer, resumir } from "@motor/ventas/resumen";

const A: Articulo[] = [
    { id: "romero", nombre: "Romero", precio: 5.9, grupo: "Aromáticas" },
    { id: "sabila", nombre: "Sábila", precio: 15, grupo: "Suculentas", busca: "aloe vera" },
    { id: "monstera", nombre: "Monstera", precio: 65, grupo: "Interior" },
  ],
  C = new Map(A.map((a) => [a.id, a])),
  HOY = new Date(2026, 11, 28, 15).getTime(),
  base = (): Datos => ({ v: 1, stock: { romero: 10, sabila: 2, monstera: 5 }, ventas: [], movimientos: [] }),
  pedido = (p: Partial<Pedido> = {}): Pedido => ({
    numero: "M2812-AAA",
    canal: "mostrador",
    cliente: "Julia",
    renglones: [{ id: "romero", n: 3 }],
    pago: "yape",
    ...p,
  }),
  hace = (d: Datos, o: Orden, t = HOY) => cumplir(d, o, C, t),
  bien = (d: Datos, o: Orden, t = HOY): Datos => {
    const { d: n, r } = hace(d, o, t);
    expect(r).toMatchObject({ bien: true });
    return n!;
  };

describe("el libro de ventas", () => {
  it("un servicio se cobra, pero no tiene stock que mover", () => {
    const S = new Map([
        ...C,
        ["armado", { id: "armado", nombre: "Armado", precio: 90, grupo: "Servicios", servicio: true }],
      ]),
      d = deEjemplo([...S.values()], HOY),
      antes = hay(d, "armado"),
      v = cumplir(d, { t: "vender", pedido: pedido({ renglones: [{ id: "armado", n: 2 }] }) }, S, HOY);
    expect(v.r).toMatchObject({ bien: true });
    expect(v.d!.ventas.find((x) => x.numero === "M2812-AAA")!.total).toBe(180);
    expect(hay(v.d!, "armado")).toBe(antes);
    expect(v.d!.movimientos.some((m) => m.id === "armado")).toBe(false);
    const a = cumplir(v.d!, { t: "anular", numero: "M2812-AAA" }, S, HOY);
    expect(hay(a.d!, "armado")).toBe(antes);
    expect(cumplir(d, { t: "mover", id: "armado", n: 5, motivo: "compra" }, S, HOY).r.bien).toBe(false);
    expect(hay(leer(JSON.stringify(v.d), S)!, "armado")).toBe(antes);
    expect(porReponer(v.d!, S).some((x) => x.id === "armado")).toBe(false);
  });
  it("al vender baja el stock, anota el movimiento y suma sin decimales sueltos", () => {
    const antes = base(),
      d = bien(antes, { t: "vender", pedido: pedido() });
    expect(hay(d, "romero")).toBe(7);
    expect(d.ventas[0]).toMatchObject({ total: 17.7, estado: "entregada", cobrada: true, detalle: "Yape" });
    expect(d.movimientos[0]).toMatchObject({ id: "romero", n: -3, motivo: "venta", venta: "M2812-AAA" });
    expect(antes).toEqual(base());
  });
  it("no vende lo que no hay, ni a medias", () => {
    const d = base(),
      r = hace(d, {
        t: "vender",
        pedido: pedido({
          renglones: [
            { id: "romero", n: 1 },
            { id: "sabila", n: 3 },
          ],
        }),
      });
    expect(r).toEqual({ d: null, r: { bien: false, falta: "De Sábila solo quedan 2." } });
  });
  it("rechaza cantidades raras, productos ajenos y repetidos", () => {
    for (const renglones of [
      [],
      [{ id: "romero", n: 0 }],
      [{ id: "romero", n: 1.5 }],
      [{ id: "romero", n: -2 }],
      [{ id: "nada", n: 1 }],
      [
        { id: "romero", n: 1 },
        { id: "romero", n: 1 },
      ],
    ])
      expect(hace(base(), { t: "vender", pedido: pedido({ renglones }) }).r.bien).toBe(false);
  });
  it("mandar dos veces el mismo pedido vende una sola vez", () => {
    const d = bien(base(), { t: "vender", pedido: pedido() }),
      e = hace(d, { t: "vender", pedido: pedido() });
    expect(e.r.bien).toBe(true);
    expect(e.d).toBe(d);
    const otro = hace(d, { t: "vender", pedido: pedido({ renglones: [{ id: "sabila", n: 1 }] }) });
    expect(otro.r.bien).toBe(false);
  });
  it("cada venta recibe un número que nadie usa", () => {
    const d = bien(base(), { t: "vender", pedido: pedido() }),
      azar = [0, 0, 0, 0.99, 0, 0];
    expect(numeroLibre(d, "mostrador", HOY, () => azar.shift()!)).toBe("M2812-YAA");
    expect(numeroLibre(d, "web", HOY, () => 0)).toBe("R2812-AAA");
  });
  it("en efectivo calcula el vuelto y no acepta de menos", () => {
    expect(vuelto(20, 17.7)).toBe(2.3);
    expect(vuelto(10, 17.7)).toBe(0);
    expect(hace(base(), { t: "vender", pedido: pedido({ pago: "recibir", recibido: 17.6 }) }).r.bien).toBe(false);
    const d = bien(base(), { t: "vender", pedido: pedido({ pago: "recibir", recibido: 17.7 }) });
    expect(d.ventas[0]).toMatchObject({ detalle: "Efectivo", recibido: 17.7 });
  });
  it("un pedido de la web pasa por preparar, listo y entregado, y se cobra al entregarlo", () => {
    let d = bien(base(), { t: "vender", pedido: pedido({ canal: "web", pago: "recibir", envio: 12 }) });
    expect(d.ventas[0]).toMatchObject({ estado: "por-preparar", cobrada: false, total: 29.7 });
    expect(porAtender(d)).toHaveLength(1);
    expect(resumir(d, 7, HOY).total).toBe(0);
    d = bien(d, { t: "avanzar", numero: "M2812-AAA" });
    expect(d.ventas[0]!.estado).toBe("lista");
    // otro equipo lo marca listo a la vez: no se da por entregado
    expect(hace(d, { t: "avanzar", numero: "M2812-AAA", de: "por-preparar" }).r.bien).toBe(false);
    d = bien(d, { t: "avanzar", numero: "M2812-AAA", de: "lista", pago: "plin" });
    expect(d.ventas[0]).toMatchObject({ estado: "entregada", cobrada: true, detalle: "Plin" });
    expect(hace(d, { t: "avanzar", numero: "M2812-AAA" }).r.bien).toBe(false);
    expect(resumir(d, 7, HOY)).toMatchObject({ total: 29.7, web: 1 });
  });
  it("anular devuelve lo vendido, una sola vez", () => {
    let d = bien(base(), { t: "vender", pedido: pedido() });
    d = bien(d, { t: "anular", numero: "M2812-AAA" });
    expect(hay(d, "romero")).toBe(10);
    expect(resumir(d, 7, HOY).n).toBe(0);
    expect(hace(d, { t: "anular", numero: "M2812-AAA" }).r.bien).toBe(false);
  });
  it("el stock sube con una compra o una cosecha y nunca baja de cero", () => {
    const d = bien(base(), { t: "mover", id: "sabila", n: 6, motivo: "compra" });
    expect(hay(d, "sabila")).toBe(8);
    expect(hace(d, { t: "mover", id: "sabila", n: -9, motivo: "merma" }).r.bien).toBe(false);
    expect(porReponer(base(), C).map((a) => a.id)).toEqual(["sabila"]);
  });
  it("lo guardado y dañado no rompe nada", () => {
    const d = bien(base(), { t: "vender", pedido: pedido() });
    expect(leer(JSON.stringify(d), C)).toEqual(d);
    for (const t of [null, "", "{", "[]", '{"v":2}', '{"v":1,"stock":{}}']) expect(leer(t, C)).toBeNull();
    const conNuevo = new Map([...C, ["areca", { id: "areca", nombre: "Areca", precio: 45, grupo: "x", nuevo: 12 }]]);
    expect(leer(JSON.stringify(d), conNuevo)!.stock.areca).toBe(12);
    expect(leer(JSON.stringify({ ...d, stock: { ...d.stock, areca: 0 } }), conNuevo)!.stock.areca).toBe(0);
    const roto = { ...d, stock: { romero: "x", ajeno: 3 }, ventas: [...d.ventas, { numero: 1 }, null] };
    expect(leer(JSON.stringify(roto), C)).toMatchObject({ stock: { romero: 0, sabila: 0 }, ventas: d.ventas });
  });
});

describe("las ventas de ejemplo", () => {
  const d = deEjemplo(A, HOY);
  it("son siempre las mismas, están marcadas y ninguna es del futuro", () => {
    expect(deEjemplo(A, HOY)).toEqual(d);
    expect(d.ventas.length).toBeGreaterThan(30);
    expect(d.ventas.every((v) => v.ejemplo && v.cuando <= HOY)).toBe(true);
    expect(new Set(d.ventas.map((v) => v.numero)).size).toBe(d.ventas.length);
  });
  it("dejan pedidos por atender y cubren catorce días", () => {
    expect(porAtender(d)).toHaveLength(2);
    expect(resumir(d, 14, HOY).dias.filter((x) => x.n).length).toBeGreaterThan(11);
  });
  it("el resumen cuadra por día, por producto y por forma de pago", () => {
    const r = resumir(d, 14, HOY),
      s = (L: { total: number }[]): number => Math.round(L.reduce((a, x) => a + x.total * 100, 0)) / 100;
    expect(s(r.dias)).toBe(r.total);
    expect(s(r.productos)).toBe(r.total);
    expect(s(r.pagos)).toBe(r.total);
    expect(r.dias.at(-1)!.desde).toBe(inicioDelDia(HOY));
  });
});

it("busca sin tildes y por otros nombres", () => {
  expect(buscar(A, "sabila").map((a) => a.id)).toEqual(["sabila"]);
  expect(buscar(A, "ALOE").map((a) => a.id)).toEqual(["sabila"]);
  expect(buscar(A, "")).toHaveLength(3);
});
it("la última unidad se vende una vez aunque la pidan dos cajas a la vez", async () => {
  const l = new LibroLocal("prueba", A, () => HOY);
  await l.hacer({ t: "mover", id: "monstera", n: 1 - hay(l.ver(), "monstera") || 1, motivo: "merma" });
  const n = hay(l.ver(), "monstera"),
    vende = (numero: string) =>
      l.hacer({ t: "vender", pedido: pedido({ numero, renglones: [{ id: "monstera", n }] }) });
  const R = await Promise.all([vende("M1-AAA"), vende("M1-BBB")]);
  expect(R.filter((r) => r.bien)).toHaveLength(1);
  expect(hay(l.ver(), "monstera")).toBe(0);
});
it("anular con el stock al tope no supera 999 ni crea movimientos en cero", () => {
  let d = bien(base(), { t: "vender", pedido: pedido({ numero: "M1-MAX", renglones: [{ id: "romero", n: 5 }] }) });
  d = bien(d, { t: "mover", id: "romero", n: 999 - hay(d, "romero"), motivo: "compra" });
  expect(hay(d, "romero")).toBe(999);
  d = bien(d, { t: "anular", numero: "M1-MAX" });
  expect(hay(d, "romero")).toBe(999);
  expect(d.movimientos.every((m) => m.n !== 0)).toBe(true);
  expect(d.ventas.find((v) => v.numero === "M1-MAX")!.estado).toBe("anulada");
});
it("rechaza envío o efectivo no finito", () => {
  expect(cumplir(base(), { t: "vender", pedido: pedido({ envio: Number.NaN }) }, C, HOY).r.bien).toBe(false);
  expect(cumplir(base(), { t: "vender", pedido: pedido({ recibido: Number.NaN }) }, C, HOY).r.bien).toBe(false);
});
