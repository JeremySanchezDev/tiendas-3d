import { describe, expect, it, vi } from "vitest";
import { hay } from "@motor/ventas/libro";
import { acciones, TECLAS } from "../src/acciones";
import type { Estado } from "../src/tienda";

vi.stubGlobal("document", { documentElement: { dataset: {} }, hidden: false });
const { atajo, cancelarPedido, devolver, devolverTodo, miVenta, pedirConLaApp, reponer, seguirAviso, useTienda } = await import(
    "../src/tienda"
  ),
  { libro } = await import("../src/ventas");

const S: Estado = { ...useTienda.getInitialState(), fase: "lista", raton: "preso", pista: false, carro: [] },
  hace = (x: Partial<Estado>, listo: Parameters<typeof acciones>[1] = null) => {
    const { clic, usa } = acciones({ ...S, ...x }, listo);
    return [clic?.orden.que ?? null, usa?.orden.que ?? null];
  },
  LLENO = [{ id: "romero", n: 2 }],
  LISTO = { numero: "A-12", cobrada: true, total: 30 };

describe("qué hace el clic y qué hace la E", () => {
  it("sin nada delante no se ofrece nada", () => expect(hace({})).toEqual([null, null]));
  it("las plantas se miran con clic, y se lee su precio", () => {
    expect(hace({ senalada: "romero" })).toEqual(["ver", null]);
    expect(acciones({ ...S, senalada: "romero" }).clic).toMatchObject({ texto: "Ver Romero", importe: expect.any(Number) });
  });
  it("lo demás se usa con la E", () => {
    expect(hace({ senalada: "persona:asesora" })).toEqual([null, "hablar"]);
    expect(hace({ senalada: "nota:kene" })).toEqual([null, "nota"]);
    expect(hace({ senalada: "carro" })).toEqual([null, "carro"]);
    expect(hace({ puerta: "sierra" })).toEqual([null, "elegir"]);
    expect(hace({ junto: "asesora" })).toEqual([null, "hablar"]);
  });
  it("lo que se señala manda sobre lo que está cerca, y una planta deja la E para lo cercano", () => {
    expect(hace({ senalada: "nota:kene", junto: "asesora" })).toEqual([null, "nota"]);
    expect(hace({ senalada: "romero", junto: "asesora" })).toEqual(["ver", "hablar"]);
  });
  it("lo que ya se lleva se devuelve con clic; si la carretilla está suelta, la E la toma", () => {
    expect(hace({ senalada: "llevada:romero", lleva: true })).toEqual(["devolver", null]);
    expect(hace({ senalada: "llevada:romero", lleva: false })).toEqual(["devolver", "carro"]);
    expect(acciones({ ...S, senalada: "llevada:romero" }).clic!.texto).toBe("Devolver Romero a su mesa");
  });
  it("en la caja: recoger, pagar o atender, aunque se mire a quien cobra", () => {
    expect(hace({ enCaja: true, carro: LLENO })).toEqual([null, "pagar"]);
    expect(hace({ enCaja: true, carro: LLENO, senalada: "persona:cajero", junto: "cajero" })).toEqual([null, "pagar"]);
    expect(hace({ enCaja: true }, LISTO)).toEqual([null, "recoger"]);
    expect(hace({ enCaja: true })).toEqual([null, "atender"]);
    expect(hace({ enCaja: true, senalada: "persona:cajero" })).toEqual([null, "hablar"]);
    expect(hace({ senalada: "caja", carro: LLENO })).toEqual([null, "pagar"]);
    expect(hace({ senalada: "caja" })).toEqual([null, "ir-a-caja"]);
  });
  it("con el cursor suelto lo señalado se toca con el cursor: la E es para lo cercano", () =>
    expect(hace({ raton: "libre", senalada: "nota:kene", junto: "asesora" })).toEqual([null, "hablar"]));
  it("con algo abierto no se ofrece nada detrás", () => {
    for (const x of [{ panel: "caja" }, { ficha: "romero" }, { nota: "kene" }, { mostrador: true }] as const)
      expect(hace({ ...x, junto: "asesora", senalada: "romero" })).toEqual([null, null]);
  });
});
describe("devolver a la mesa", () => {
  const carro = (): unknown => useTienda.getState().carro;
  it("quita uno, avisa y se puede deshacer", () => {
    useTienda.setState({ ...S, carro: LLENO });
    devolver("romero");
    expect(carro()).toEqual([{ id: "romero", n: 1 }]);
    expect(useTienda.getState().aviso).toMatchObject({ texto: "Devolviste: Romero", detalle: "Todavía llevas 1.", accion: "deshacer" });
    seguirAviso();
    expect(carro()).toEqual(LLENO);
    expect(useTienda.getState().aviso).toBeNull();
  });
  it("no devuelve más de lo que se lleva, y puede vaciarse de una vez", () => {
    useTienda.setState({ ...S, carro: [...LLENO, { id: "lavanda", n: 1 }] });
    const antes = useTienda.getState().carro;
    devolver("lavanda", 9);
    expect(carro()).toEqual(LLENO);
    devolverTodo();
    expect(carro()).toEqual([]);
    reponer(antes);
    expect(carro()).toEqual(antes);
  });
});
describe("el pedido hecho con el celular", () => {
  it("en la caja se muestra el código en vez de pagar, y dice si falta pagarlo", () => {
    const mio = { enCaja: true, miPedido: "A-12" };
    expect(hace(mio, LISTO)).toEqual([null, "codigo"]);
    expect(acciones({ ...S, ...mio }, LISTO).usa).not.toHaveProperty("importe");
    expect(acciones({ ...S, ...mio }, { ...LISTO, cobrada: false }).usa).toMatchObject({ importe: 30 });
    expect(hace({ enCaja: true, miPedido: "A-99" }, LISTO)).toEqual([null, "recoger"]);
  });
  it("con el celular en la mano no se ofrece nada más, y lo ya pedido no se devuelve suelto", () => {
    expect(hace({ celular: "camara", senalada: "romero", enCaja: true, carro: LLENO })).toEqual([null, null]);
    expect(hace({ senalada: "llevada:romero", lleva: true, miPedido: "A-12" })).toEqual([null, null]);
    expect(hace({ senalada: "llevada:romero", lleva: true, miPedido: "A-12", carro: LLENO })).toEqual(["devolver", null]);
  });
  it("la carretilla pasa a ser un pedido pagado del sistema, y al cancelarlo vuelve", async () => {
    useTienda.setState({ ...S, carro: LLENO, miPedido: null });
    const antes = hay(libro.ver(), "romero");
    expect(await pedirConLaApp("yape")).toBeNull();
    const s = useTienda.getState();
    expect(s).toMatchObject({ carro: [], celular: "codigo" });
    expect(miVenta()).toMatchObject({ numero: s.miPedido, canal: "web", cobrada: true, estado: "lista", pago: "yape" });
    expect(hay(libro.ver(), "romero")).toBe(antes - 2);
    expect(await pedirConLaApp("yape")).toMatch(/vacía/);
    await cancelarPedido();
    expect(useTienda.getState()).toMatchObject({ carro: LLENO, miPedido: null });
    expect(hay(libro.ver(), "romero")).toBe(antes);
  });
  it("si la caja lo entrega desde el sistema, deja de estar pendiente", async () => {
    useTienda.setState({ ...S, carro: LLENO, miPedido: null });
    await pedirConLaApp("recibir");
    const { numero, cobrada } = miVenta()!;
    expect(cobrada).toBe(false);
    await libro.hacer({ t: "avanzar", numero, pago: "plin" });
    expect(useTienda.getState()).toMatchObject({ miPedido: null, aviso: { texto: `La caja entregó tu pedido ${numero}` } });
  });
});
describe("las teclas", () => {
  it("ninguna se repite ni pisa las de caminar y usar", () => {
    const L = Object.values(TECLAS);
    expect(new Set(L).size).toBe(L.length);
    for (const k of "WASDER") expect(L).not.toContain(k);
  });
  it("la X cierra de a una cosa, empezando por la más próxima", () => {
    useTienda.setState({ ...S, nota: "kene", busca: "romero" });
    atajo("KeyX")!();
    expect(useTienda.getState()).toMatchObject({ nota: null, busca: "romero" });
    atajo("KeyX")!();
    expect(useTienda.getState().busca).toBeNull();
    expect(atajo("KeyX")).toBeNull();
  });
  it("no hacen nada con una ventana abierta o vendiendo", () => {
    useTienda.setState({ ...S, panel: "catalogo" });
    expect(atajo("KeyT")).toBeNull();
    useTienda.setState({ ...S, mostrador: true });
    expect(atajo("KeyT")).toBeNull();
  });
});
