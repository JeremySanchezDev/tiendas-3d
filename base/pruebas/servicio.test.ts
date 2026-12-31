import { beforeEach, describe, expect, it } from "vitest";
import { deEjemplo } from "@motor/ventas/ejemplo";
import { type Datos, hay, type Orden, type Pedido } from "@motor/ventas/libro";
import { ARTICULOS } from "../../vivero/src/articulos";
import raiz from "../raiz-cuadrada";
import { Cajas, type Entorno, type Envio, ordenDe } from "../servicio";
import { baseDePrueba } from "./d1";

const CASA = "https://jeremysanchezdev.github.io",
  C = new Map(ARTICULOS.map((a) => [a.id, a])),
  HOY = new Date(2026, 11, 28, 16).getTime(),
  A = "a".repeat(43),
  B = "b".repeat(43),
  con = (stock: Record<string, number> = {}): string =>
    JSON.stringify({ v: 1, stock: { romero: 10, monstera: 1, ...stock }, ventas: [], movimientos: [] }),
  pedido = (x: Partial<Pedido> = {}): Pedido => ({
    numero: "M2812-AAA",
    canal: "mostrador",
    cliente: "Rosa",
    renglones: [{ id: "romero", n: 2 }],
    pago: "yape",
    ...x,
  });
let k = 0;
const va = (orden: Orden, id = `orden-${String(k++).padStart(6, "0")}`): Envio => ({ id, cuando: HOY, orden }),
  vende = (x: Partial<Pedido> = {}, id?: string): Envio => va({ t: "vender", pedido: pedido(x) }, id);

describe("la base de ventas", () => {
  let b: ReturnType<typeof baseDePrueba>, cajas: Cajas;
  const datos = async (c = A): Promise<Datos> => (await cajas.ver(c))!.datos!;
  beforeEach(async () => {
    b = baseDePrueba();
    cajas = new Cajas(b, C, () => HOY);
    await cajas.poner(A, con());
  });

  it("guarda dos semanas de ventas y las devuelve iguales", async () => {
    const d = deEjemplo(ARTICULOS, HOY);
    expect(await cajas.poner(B, JSON.stringify(d))).toEqual({ version: 1 });
    const v = await datos(B),
      orden = (x: Datos) => [...x.ventas].sort((p, q) => q.cuando - p.cuando || p.numero.localeCompare(q.numero));
    expect(v.stock).toEqual(d.stock);
    expect(v.ventas).toEqual(orden(d));
  });
  it("una venta descuenta, queda escrita y explica el stock", async () => {
    expect(await cajas.cumplir(A, [vende()])).toEqual({ version: 2, rechazadas: [] });
    const d = await datos();
    expect(hay(d, "romero")).toBe(8);
    expect(d.ventas[0]).toMatchObject({ numero: "M2812-AAA", cliente: "Rosa", estado: "entregada", cobrada: true });
    expect(d.ventas[0]!.total).toBe(2 * C.get("romero")!.precio);
    expect(d.movimientos).toEqual([{ cuando: HOY, id: "romero", n: -2, motivo: "venta", venta: "M2812-AAA" }]);
  });
  it("la misma orden dos veces cuenta una", async () => {
    const e = va({ t: "mover", id: "romero", n: 3, motivo: "compra" }, "repetida-1");
    await cajas.cumplir(A, [e, e]);
    expect(await cajas.cumplir(A, [e])).toEqual({ version: 2, rechazadas: [] });
    expect(hay(await datos(), "romero")).toBe(13);
  });
  it("un pedido de la web avanza hasta entregarse, en una tanda o en varias", async () => {
    const numero = "R2812-WEB";
    await cajas.cumplir(A, [vende({ numero, canal: "web", pago: "recibir", envio: 12 }), va({ t: "avanzar", numero })]);
    expect((await datos()).ventas[0]).toMatchObject({ estado: "lista", cobrada: false, envio: 12 });
    await cajas.cumplir(A, [va({ t: "avanzar", numero, pago: "plin" })]);
    expect((await datos()).ventas[0]).toMatchObject({ estado: "entregada", cobrada: true, detalle: "Plin" });
    await cajas.cumplir(A, [va({ t: "anular", numero })]);
    const d = await datos();
    expect(hay(d, "romero")).toBe(10);
    expect(d.movimientos.map((m) => m.motivo)).toEqual(["anulacion", "venta"]);
  });
  it("lo que no se puede se dice, y lo demás de la tanda sigue", async () => {
    const r = await cajas.cumplir(A, [
      vende({ numero: "M2812-AAB", renglones: [{ id: "monstera", n: 5 }] }, "no-alcanza"),
      vende({ numero: "M2812-AAC" }),
    ]);
    expect(r!.rechazadas).toEqual([{ id: "no-alcanza", falta: "De Monstera solo quedan 1." }]);
    expect((await datos()).ventas).toHaveLength(1);
  });
  it("dos equipos no venden la última unidad a la vez", async () => {
    const última = (numero: string) => vende({ numero, renglones: [{ id: "monstera", n: 1 }] }),
      R = await Promise.all(["M2812-AAD", "M2812-AAE", "M2812-AAF"].map((n) => cajas.cumplir(A, [última(n)])));
    expect(R.flatMap((r) => r!.rechazadas).map((x) => x.falta)).toEqual(["Monstera se agotó.", "Monstera se agotó."]);
    const d = await datos();
    expect(d.ventas).toHaveLength(1);
    expect(hay(d, "monstera")).toBe(0);
  });
  it("si algo falla a la mitad no queda nada escrito", async () => {
    const antes = await cajas.ver(A);
    b.db.exec("CREATE TRIGGER rompe BEFORE INSERT ON movimientos BEGIN SELECT RAISE(ABORT, 'disco'); END");
    await expect(cajas.cumplir(A, [vende()])).rejects.toThrow(/disco/);
    expect(await cajas.ver(A)).toEqual(antes);
  });
  it("cada caja ve solo lo suyo, y la clave no está escrita en la base", async () => {
    await cajas.poner(B, con({ romero: 5 }));
    await cajas.cumplir(B, [vende()]);
    expect((await datos()).ventas).toEqual([]);
    expect(await cajas.ver("c".repeat(43))).toBeNull();
    expect(JSON.stringify(b.db.prepare("SELECT * FROM cajas").all())).not.toContain("aaaaaaaa");
  });
  it("si nada cambió, contesta solo la versión", async () => {
    expect(await cajas.ver(A, 1)).toEqual({ version: 1 });
    expect((await cajas.ver(A, 0))!.datos).toBeDefined();
  });
  it("una venta cuesta pocas consultas: el plan gratis da cincuenta por visita", async () => {
    b.cuenta.consultas = 0;
    await cajas.cumplir(
      A,
      Array.from({ length: 5 }, (_, i) => vende({ numero: `M2812-AB${"CDEFG"[i]}` })),
    );
    expect(b.cuenta.consultas).toBeLessThan(13);
  });
  it("borrar se lleva todo, y lo que nadie abre en dos meses se va solo", async () => {
    await cajas.cumplir(A, [vende()]);
    await cajas.poner(B, con());
    await cajas.borrar(A);
    for (const t of ["ventas", "renglones", "movimientos", "cumplidas"])
      expect(b.db.prepare(`SELECT count(*) AS n FROM ${t}`).get()).toEqual({ n: 0 });
    await new Cajas(b, C, () => HOY + 59 * 864e5).olvidar();
    expect(await cajas.ver(B)).not.toBeNull();
    await new Cajas(b, C, () => HOY + 61 * 864e5).olvidar();
    expect(await cajas.ver(B)).toBeNull();
  });
  it("con demasiadas cajas se va la que lleva más sin abrirse", async () => {
    await new Cajas(b, C, () => HOY + 1000).poner(B, con());
    await cajas.olvidar(1);
    expect(await cajas.ver(A)).toBeNull();
    expect(await cajas.ver(B)).not.toBeNull();
  });
  it("lo antiguo se recorta sin tocar lo reciente", async () => {
    for (let i = 0; i < 60; i++) await cajas.cumplir(A, [va({ t: "mover", id: "romero", n: 1, motivo: "compra" })]);
    expect((await datos()).movimientos).toHaveLength(60);
  });
  it("anular con el stock lleno en SQLite no pasa de 999 ni falla con 503", async () => {
    const r = await cajas.cumplir(A, [vende({ numero: "M2812-MAX" })]);
    expect(r!.rechazadas).toEqual([]);
    const falta = 999 - (await datos()).stock.romero!;
    await cajas.cumplir(A, [va({ t: "mover", id: "romero", n: falta, motivo: "compra" })]);
    const a = await cajas.cumplir(A, [va({ t: "anular", numero: "M2812-MAX" })]);
    expect(a!.rechazadas).toEqual([]);
    expect((await datos()).stock.romero).toBe(999);
  });
  it("una caja que solo se consulta no se borra por olvido si pasan los meses", async () => {
    let ahora = HOY;
    const c = new Cajas(b, C, () => ahora);
    await c.poner(B, con());
    ahora += 40 * 864e5;
    expect(await c.ver(B)).not.toBeNull();
    ahora += 30 * 864e5;
    await c.olvidar();
    expect(await c.ver(B)).not.toBeNull();
  });
  it("reutilizar el mismo id de envío con otro número de pedido de cliente devuelve error y no vacío", async () => {
    const { vitrina } = (await cajas.paraClientes(A))!;
    const r1 = await cajas.pedir(vitrina, "envio-igual", pedido({ numero: "R2812-AAA", canal: "web" }));
    expect(r1 && "venta" in r1).toBe(true);
    const r2 = await cajas.pedir(vitrina, "envio-igual", pedido({ numero: "R2812-BBB", canal: "web" }));
    expect(r2 && "falta" in r2).toBe(true);
  });
  it("subir dos veces la misma caja nueva a la vez no choca por clave única", async () => {
    const [a, c] = await Promise.all([cajas.poner(B, con()), cajas.poner(B, con())]);
    expect(a).not.toBeNull();
    expect(c).not.toBeNull();
  });
});

describe("el servicio por HTTP", () => {
  const e = (): Entorno => ({ BASE: baseDePrueba(), ORIGENES: CASA }),
    pide = (ruta: string, metodo = "GET", cuerpo?: string, h: Record<string, string> = {}): Request =>
      new Request(`https://raiz.test${ruta}`, {
        method: metodo,
        headers: { origin: CASA, authorization: `Bearer ${A}`, ...h },
        ...(cuerpo === undefined ? {} : { body: cuerpo }),
      });
  it("sube, vende y lee", async () => {
    const x = e();
    expect((await raiz.fetch(pide("/caja"), x)).status).toBe(404);
    expect((await raiz.fetch(pide("/caja", "PUT", con()), x)).status).toBe(200);
    const r = await raiz.fetch(pide("/ordenes", "POST", JSON.stringify({ ordenes: [vende()] })), x);
    expect(await r.json()).toEqual({ version: 2, rechazadas: [] });
    const v = await raiz.fetch(pide("/caja?desde=1"), x);
    expect(v.headers.get("access-control-allow-origin")).toBe(CASA);
    expect(((await v.json()) as { datos: Datos }).datos.ventas).toHaveLength(1);
    expect((await raiz.fetch(pide("/caja", "DELETE"), x)).status).toBe(200);
    expect((await raiz.fetch(pide("/caja"), x)).status).toBe(404);
  });
  it("atiende a la app, que no manda origen, solo con su clave", async () => {
    const x = e(),
      app = (h: Record<string, string>): Promise<Response> =>
        raiz.fetch(new Request("https://raiz.test/caja", { headers: h }), x);
    expect((await raiz.fetch(pide("/caja", "PUT", con()), x)).status).toBe(200);
    const r = await app({ authorization: `Bearer ${A}` });
    expect(r.status).toBe(200);
    expect(r.headers.get("access-control-allow-origin")).toBeNull();
    expect((await app({})).status).toBe(401);
  });
  it("rechaza lo ajeno, lo que no lleva clave y lo que no entiende", async () => {
    const x = e(),
      estado = async (q: Request, y = x): Promise<number> => (await raiz.fetch(q, y)).status;
    expect(await estado(pide("/caja", "GET", undefined, { origin: "https://otra.web" }))).toBe(403);
    expect(await estado(pide("/caja", "GET", undefined, { authorization: "Bearer corta" }))).toBe(401);
    expect(await estado(pide("/otra"))).toBe(404);
    expect(await estado(pide("/caja", "PUT", "{"))).toBe(400);
    expect(await estado(pide("/caja", "PUT", "x".repeat(400_001)))).toBe(413);
    expect(await estado(pide("/caja", "PUT", con()))).toBe(200);
    for (const c of [
      "",
      "null",
      "{}",
      '{"ordenes":[]}',
      '{"ordenes":[null]}',
      '{"ordenes":[{"id":"x","orden":{"t":"vender"}}]}',
    ])
      expect(await estado(pide("/ordenes", "POST", c))).toBe(400);
    expect(await estado(pide("/caja"), { ...x, FRENO: { limit: async () => ({ success: false }) } })).toBe(429);
  });
  it("aunque alguien los mande, el nombre y la dirección de quien pide no se guardan", async () => {
    const x = e(),
      suya = { nombre: "Persona Real", direccion: "Calle Secreta 123" },
      p = {
        ...pedido({ numero: "R2812-WEB", canal: "web", cliente: suya.nombre, nota: "tocar el timbre" }),
        destino: suya,
      };
    expect(JSON.stringify(ordenDe({ t: "vender", pedido: p }))).not.toMatch(/Real|Secreta|timbre/);
    await raiz.fetch(pide("/caja", "PUT", con()), x);
    await raiz.fetch(
      pide("/ordenes", "POST", JSON.stringify({ ordenes: [{ id: "con-datos", orden: { t: "vender", pedido: p } }] })),
      x,
    );
    const v = JSON.stringify(await (await raiz.fetch(pide("/caja"), x)).json());
    expect(v).toContain("Pedido web");
    expect(v).not.toMatch(/Real|Secreta|timbre/);
  });
});
