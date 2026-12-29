import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { enlacePedido, enlaceTienda } from "@motor/codigo";
import { hay, type Pedido } from "@motor/ventas/libro";
import { LibroEnNube } from "@motor/ventas/nube";
import { Vitrina } from "@motor/ventas/vitrina";
import { ARTICULOS } from "../../vivero/src/articulos";
import { ENVIO, GRATIS_DESDE } from "../../vivero/src/datos/pedido";
import raiz from "../raiz-cuadrada";
import type { Entorno } from "../servicio";
import { baseDePrueba } from "./d1";

const URL_ = "https://raiz.test",
  P = new Map(ARTICULOS.map((a) => [a.id, a.precio]));
/** Un celular sin nada que lo identifique, hablando con el servicio de verdad. */
function celular(e: Entorno, llave: string) {
  const red = { va: true, pierde: 0, mandado: [] as string[] },
    pide = (async (u: string, o: RequestInit) => {
      if (!red.va) throw new TypeError("sin red");
      red.mandado.push(`${o.method} ${u} ${String(o.body ?? "")}`);
      const { signal: _s, ...resto } = o,
        r = await raiz.fetch(new Request(u, resto), e);
      if (red.pierde-- > 0) throw new TypeError("se cortó al volver");
      return r;
    }) as typeof fetch,
    l = new LibroEnNube(URL_, `${llave}:libro`, ARTICULOS, pide);
  return { l, red, v: new Vitrina(URL_, `${llave}:compras`, l, pide) };
}
const quiero = (x: Partial<Pedido> = {}): Omit<Pedido, "numero" | "canal"> => ({
  cliente: "Persona Real",
  renglones: [{ id: "romero", n: 2 }],
  pago: "recibir",
  ...x,
});
describe("comprar desde el celular", () => {
  let e: Entorno, tienda: ReturnType<typeof celular>, clave: string;
  beforeEach(async () => {
    const G = new Map<string, string>();
    vi.stubGlobal("localStorage", {
      getItem: (k: string) => G.get(k) ?? null,
      setItem: (k: string, v: string) => void G.set(k, v),
    });
    e = { BASE: baseDePrueba(), ORIGENES: "https://jeremysanchezdev.github.io" };
    tienda = celular(e, "tienda");
    clave = (await tienda.l.nube.paraClientes())!;
  });
  afterEach(() => vi.unstubAllGlobals());

  it("en su propio equipo, el pedido va a la caja de ese equipo", async () => {
    const { l, v } = celular(e, "suelto"),
      antes = hay(l.ver(), "romero"),
      r = await v.pedir(quiero());
    expect(r).toMatchObject({ bien: true, venta: { estado: "por-preparar", cliente: "Persona Real", cobrada: false } });
    expect(v.quedan().romero).toBe(antes - 2);
    const { numero } = v.use.getState().compras[0]!;
    await l.hacer({ t: "avanzar", numero });
    expect(v.use.getState().compras[0]!.estado).toBe("lista");
  });
  it("con el código de la tienda ve lo que queda, pide, y sabe cuándo está listo", async () => {
    const { v } = celular(e, "cliente"),
      quedaban = hay(tienda.l.ver(), "romero");
    expect(await v.entrar(clave)).toBe("bien");
    expect(v.quedan()).toEqual(tienda.l.ver().stock);
    const r = await v.pedir(quiero({ pago: "yape" }));
    if (!r.bien) throw new Error(r.falta);
    const numero = r.venta!.numero;
    expect(r.venta).toMatchObject({ canal: "web", cobrada: true, total: 2 * P.get("romero")! });
    await tienda.l.nube.sincronizar();
    expect(hay(tienda.l.ver(), "romero")).toBe(quedaban - 2);
    expect(tienda.l.ver().ventas.find((x) => x.numero === numero)).toMatchObject({ cliente: "Pedido web" });
    await tienda.l.hacer({ t: "avanzar", numero });
    await tienda.l.nube.sincronizar();
    await v.mirar();
    expect(v.use.getState().compras[0]).toMatchObject({ numero, estado: "lista", cliente: "Persona Real" });
    expect(v.quedan().romero).toBe(quedaban - 2);
    await tienda.l.hacer({ t: "avanzar", numero, de: "lista" });
    await tienda.l.nube.sincronizar();
    await v.mirar();
    expect(v.use.getState().compras[0]).toMatchObject({ numero, estado: "entregada" });
  });
  it("esa clave no abre la caja, y la de la caja no sirve de vitrina", async () => {
    const con = (c: string, ruta: string, metodo = "GET", body?: string): Promise<Response> =>
        raiz.fetch(
          new Request(URL_ + ruta, {
            method: metodo,
            headers: { authorization: `Bearer ${c}` },
            ...(body && { body }),
          }),
          e,
        ),
      caja = (await tienda.l.nube.compartir())!;
    expect((await con(clave, "/caja")).status).toBe(404);
    expect((await con(clave, "/caja/vitrina", "POST")).status).toBe(404);
    const anula = JSON.stringify({ ordenes: [{ id: "anula-1234", orden: { t: "anular", numero: "M2812-AAA" } }] });
    expect((await con(clave, "/ordenes", "POST", anula)).status).toBe(404);
    expect((await con(caja, "/vitrina")).status).toBe(404);
    // tampoco deja borrarla
    await con(clave, "/caja", "DELETE");
    expect((await con(caja, "/caja")).status).toBe(200);
    // ni enseña lo que vende la tienda, solo los pedidos de clientes cuyo número se conoce
    const una = tienda.l.ver().ventas.find((x) => x.ejemplo)!.numero,
      ve = await (await con(clave, `/vitrina?pedidos=${una}`)).json();
    expect(ve).toEqual({ version: expect.any(Number), stock: tienda.l.ver().stock, pedidos: [] });
  });
  it("el precio, el envío y el total los pone la tienda", async () => {
    const pide = async (pedido: object, id: string): Promise<{ status: number; x: Record<string, any> }> => {
        const r = await raiz.fetch(
          new Request(`${URL_}/vitrina`, {
            method: "POST",
            headers: { authorization: `Bearer ${clave}` },
            body: JSON.stringify({ id, pedido }),
          }),
          e,
        );
        return { status: r.status, x: (await r.json()) as Record<string, any> };
      },
      base = { numero: "R2912-AAA", renglones: [{ id: "romero", n: 1, precio: 0 }], pago: "yape" },
      { x } = await pide({ ...base, domicilio: true, envio: 0.01, total: 0, canal: "mostrador" }, "pedido-01");
    expect(P.get("romero")!).toBeLessThan(GRATIS_DESDE);
    expect(x.venta).toMatchObject({
      canal: "web",
      estado: "por-preparar",
      envio: ENVIO,
      total: P.get("romero")! + ENVIO,
      domicilio: true,
    });
    expect((await pide({ ...base, numero: "M2912-AAA" }, "pedido-02")).status).toBe(400);
    expect((await pide({ ...base, pago: "gratis" }, "pedido-03")).status).toBe(400);
    expect(
      (await pide({ ...base, renglones: [{ id: "nada", n: 1 }], numero: "R2912-CCC" }, "pedido-04")).x.falta,
    ).toMatch(/no se reconoce/);
    // el número de otra persona no sirve para colarse en su pedido
    expect((await pide(base, "pedido-05")).x).toMatchObject({ repetido: true });
    // y el mismo envío dos veces es el mismo pedido
    expect((await pide({ ...base, domicilio: true }, "pedido-01")).x.venta.numero).toBe("R2912-AAA");
  });
  it("si se corta la respuesta, al reintentar no queda pedido dos veces", async () => {
    const { v, red } = celular(e, "cliente");
    await v.entrar(clave);
    red.pierde = 1;
    expect(await v.pedir(quiero())).toMatchObject({ bien: false, falta: expect.stringContaining("conexión") });
    expect(await v.pedir(quiero())).toMatchObject({ bien: true });
    await tienda.l.nube.sincronizar();
    expect(tienda.l.ver().ventas.filter((x) => !x.ejemplo)).toHaveLength(1);
  });
  it("si lo último se lo llevó otro, se dice y no se pide", async () => {
    const { v } = celular(e, "cliente"),
      quedan = hay(tienda.l.ver(), "monstera");
    await v.entrar(clave);
    await tienda.l.hacer({ t: "mover", id: "monstera", n: -quedan, motivo: "merma" });
    await tienda.l.nube.sincronizar();
    expect(await v.pedir(quiero({ renglones: [{ id: "monstera", n: 1 }] }))).toMatchObject({
      bien: false,
      falta: expect.stringContaining("se agotó"),
    });
    await v.mirar();
    expect(v.quedan().monstera).toBe(0);
    expect(v.use.getState().compras).toEqual([]);
  });
  it("el nombre, la dirección y la nota no salen del celular; que hay que llevarlo, sí", async () => {
    const { v, red } = celular(e, "cliente");
    await v.entrar(clave);
    const r = await v.pedir(
      quiero({
        destino: { distrito: "Lince", direccion: "Calle Secreta 123", referencia: "portón" },
        nota: "tocar el timbre",
      }),
    );
    expect(red.mandado.join()).not.toMatch(/Real|Lince|Secreta|port|timbre/);
    expect(r).toMatchObject({ bien: true, venta: { destino: { direccion: "Calle Secreta 123" }, envio: ENVIO } });
    await tienda.l.nube.sincronizar();
    expect(tienda.l.ver().ventas[0]).toMatchObject({ cliente: "Pedido web", domicilio: true });
  });
  it("al volver a su tienda conserva lo que pidió en la otra", async () => {
    const { v, l } = celular(e, "cliente");
    await v.entrar(clave);
    await v.pedir(quiero());
    v.salir();
    expect(v.quedan()).toEqual(l.ver().stock);
    expect(v.use.getState()).toMatchObject({ clave: "", estado: "aqui" });
    expect(v.use.getState().compras).toHaveLength(1);
    expect(await v.entrar("x".repeat(43))).toBe("no-hay");
  });
  it("una caja abierta antes de esto también da su clave de clientes", async () => {
    await e.BASE.prepare("UPDATE cajas SET vitrina = NULL").bind().all();
    expect(await tienda.l.nube.paraClientes()).toBe(clave);
    expect(await celular(e, "cliente").v.entrar(clave)).toBe("bien");
  });
  it("los códigos llevan la clave donde ningún servidor la recibe", () => {
    for (const u of [enlaceTienda("raiz-cuadrada", clave), enlacePedido("raiz-cuadrada", "R2912-AAA")]) {
      expect(new URL(u).search).toBe("");
      expect(new URL(u).hash.length).toBeGreaterThan(9);
    }
  });
});
