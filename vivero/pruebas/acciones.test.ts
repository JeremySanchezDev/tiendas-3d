import { describe, expect, it, vi } from "vitest";
import { acciones, TECLAS } from "../src/acciones";
import type { Estado } from "../src/tienda";

vi.stubGlobal("document", { documentElement: { dataset: {} }, hidden: false });
const { atajo, devolver, devolverTodo, reponer, seguirAviso, useTienda } = await import("../src/tienda");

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
describe("las teclas", () => {
  it("ninguna se repite ni pisa las de caminar y usar", () => {
    const L = Object.values(TECLAS);
    expect(new Set(L).size).toBe(L.length);
    for (const k of "WASDERQ") expect(L).not.toContain(k);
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
