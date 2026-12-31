import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { LibroLocal } from "../src/ventas/guardado";
import type { Articulo, Pedido } from "../src/ventas/libro";
import { entregar, porRecoger, PREPARA, prepararPedidos } from "../src/ventas/recojo";

const C: Articulo[] = [{ id: "a", nombre: "A", precio: 10, grupo: "G" }],
  pedido = (numero: string, x: Partial<Pedido> = {}): Pedido => ({
    numero,
    canal: "web",
    cliente: "Pedido web",
    renglones: [{ id: "a", n: 1 }],
    pago: "recibir",
    ...x,
  });
let atiende = false;
const armar = async () => {
  const libro = new LibroLocal("prueba", C),
    dichos: string[] = [];
  await libro.empezar("blanco");
  const ronda = prepararPedidos(libro, {
    atiende: () => atiende,
    llegar: () => void dichos.push("llega"),
    estar: (v) => void dichos.push(`listo ${v.numero}`),
  });
  return { libro, dichos, ronda, pide: (p: Pedido) => libro.hacer({ t: "vender", pedido: p }) };
};
beforeEach(() => {
  atiende = false;
  vi.useFakeTimers();
});
afterEach(() => vi.useRealTimers());

it("lo que pide un celular se prepara solo, avisa una vez y se paga al recogerlo", async () => {
  const { libro, dichos, ronda, pide } = await armar();
  await pide(pedido("R0101-AAA"));
  expect([dichos, porRecoger(libro.ver().ventas)]).toEqual([["llega"], undefined]);
  await vi.advanceTimersByTimeAsync(PREPARA);
  ronda();
  expect(dichos).toEqual(["llega", "listo R0101-AAA"]);
  const v = porRecoger(libro.ver().ventas)!;
  expect(v.cobrada).toBe(false);
  expect((await entregar(libro, v)).bien).toBe(true);
  expect(libro.ver().ventas.find((x) => x.numero === "R0101-AAA")).toMatchObject({
    estado: "entregada",
    cobrada: true,
  });
  expect(porRecoger(libro.ver().ventas)).toBeUndefined();
});
it("si quien visita está en la caja no se le adelanta, y al irse se le dice lo que quedó listo", async () => {
  const { libro, dichos, ronda, pide } = await armar();
  atiende = true;
  await pide(pedido("R0101-AAC"));
  await vi.advanceTimersByTimeAsync(PREPARA * 2);
  expect([dichos, libro.ver().ventas.find((v) => v.numero === "R0101-AAC")?.estado]).toEqual([[], "por-preparar"]);
  await libro.hacer({ t: "avanzar", numero: "R0101-AAC", de: "por-preparar" });
  atiende = false;
  ronda();
  expect(dichos).toEqual(["listo R0101-AAC"]);
});
it("lo pedido en la misma web y los envíos no se anuncian como de un celular", async () => {
  const { dichos, pide } = await armar();
  await pide(pedido("R0101-AAD", { cliente: "Rosa" }));
  await pide(pedido("R0101-AAE", { destino: { distrito: "Breña", direccion: "Calle 1", referencia: "" } }));
  expect(dichos).toEqual([]);
});
it("si llegan pedidos mientras atiende la caja, se preparan al salir; y si llegan varios, se preparan todos", async () => {
  const { libro, dichos, ronda, pide } = await armar();
  atiende = true;
  await pide(pedido("R0101-AAF"));
  await pide(pedido("R0101-AAG"));
  expect(dichos).toEqual([]);
  atiende = false;
  ronda();
  expect(dichos).toEqual(["llega"]);
  await vi.advanceTimersByTimeAsync(PREPARA);
  expect(libro.ver().ventas.find((v) => v.numero === "R0101-AAF")?.estado).toBe("lista");
  expect(libro.ver().ventas.find((v) => v.numero === "R0101-AAG")?.estado).toBe("lista");
  ronda.parar();
});
