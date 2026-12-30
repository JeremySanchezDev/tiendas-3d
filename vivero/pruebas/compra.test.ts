import { describe, expect, it } from "vitest";
import { cifra, cuantos, leerCarro, poner, soles, total, unidades } from "@motor/dinero";
import { cuenta, enlaceWhatsApp, ENVIO, GRATIS_DESDE, limpiar, mensaje, SIN_DATOS, validar } from "../src/datos/pedido";
import { existe, filtrar, llano, PRODUCTOS, producto, SIN_FILTRO, sugerir, type Luz } from "../src/datos/productos";
import { enVenta, medidas, plano, vasijas, unidades as puestas } from "../src/datos/plano";
/** El precio lleva un espacio que no se parte. */
const junto = (t: string): string => t.replace("S/ ", "S/\u00a0");
describe("dinero", () => {
  it("escribe soles como se escriben", () => {
    expect([65, 12.5, 1249.9, 0, 1000000, 9.999, -3.2].map(soles)).toEqual(
      ["S/ 65", "S/ 12.50", "S/ 1,249.90", "S/ 0", "S/ 1,000,000", "S/ 10", "-S/ 3.20"].map(junto),
    );
    expect(soles(-0.001)).toBe(junto("S/ 0"));
    expect(cifra(1549)).toBe("1,549");
  });
  it("suma sin errores de decimales", () => {
    expect(
      total(
        [
          { id: "a", n: 3 },
          { id: "b", n: 1 },
        ],
        (id) => (id === "a" ? 0.1 : 0.2),
      ),
    ).toBe(0.5);
  });
  it("poner, cambiar, quitar y topes", () => {
    let L = poner([], "monstera", 1);
    L = poner(L, "potus", 2);
    L = poner(L, "monstera", 3);
    expect(L).toEqual([
      { id: "monstera", n: 3 },
      { id: "potus", n: 2 },
    ]);
    expect(unidades(L)).toBe(5);
    expect(poner(L, "potus", 0)).toEqual([{ id: "monstera", n: 3 }]);
    expect(cuantos(poner(L, "potus", 999), "potus")).toBe(20);
    expect(poner(L, "potus", Number.NaN)).toHaveLength(1);
    expect(poner(L, "potus", -4)).toHaveLength(1);
  });
  it("un carrito guardado roto no rompe la tienda", () => {
    for (const t of [null, "", "{", "7", '{"a":1}', '[1,null,{"id":5}]', '[{"id":"nada","n":2}]'])
      expect(leerCarro(t, existe)).toEqual([]);
    expect(leerCarro('[{"id":"potus","n":2},{"id":"potus","n":1},{"id":"romero","n":-1}]', existe)).toEqual([
      { id: "potus", n: 3 },
    ]);
  });
});
describe("catálogo", () => {
  it("toda planta que se ve en el vivero se vende", () => {
    /* piezas del recorrido y adornos: no son mercadería */
    const piezas = new Set(["tinaja", "tela_kene", "clarin", "torito", "maceta_chulucanas", "chaquitaclla", "totora", "caballito", "maceta_vivero"]),
      vistas = [...plano.decoracion, ...vasijas(), ...plano.colgantes].map((q) => q.planta);
    for (const planta of new Set(vistas))
      if (!piezas.has(planta)) expect(existe(enVenta(planta) ?? ""), planta).toBe(true);
  });
  it("cada producto está en una mesa o se cosecha en la chacra, y tiene medidas", () => {
    const en = new Set(plano.puestos.map((p) => p.producto));
    for (const p of PRODUCTOS) {
      const deMesa = p.zona !== "chacra";
      expect(en.has(p.id), p.id).toBe(deMesa);
      expect(medidas.plantas[p.id], p.id).toBeDefined();
      expect(medidas.rotulos.productos.includes(p.id), p.id).toBe(deMesa);
      expect(p.precio).toBeGreaterThan(0);
      if (p.luz) expect(p.riego && p.riegoTexto && p.mascotas && p.atencion && p.cientifico, p.id).toBeTruthy();
    }
    for (const id of en) expect(existe(id), id).toBe(true);
    expect(new Set(PRODUCTOS.map((p) => p.id)).size).toBe(PRODUCTOS.length);
  });
  it("las macetas no se pisan ni se salen de su mesa", () => {
    const U = puestas();
    for (const u of U) {
      const r = medidas.plantas[u.producto]!.radio;
      expect(Math.abs(u.z - u.mesa.z) + r, u.producto).toBeLessThan(u.mesa.fondo / 2 + 0.03);
      expect(Math.abs(u.x - u.mesa.x) + r, u.producto).toBeLessThan(u.mesa.ancho / 2 + 0.02);
      for (const v of U)
        if (v.id > u.id && v.mesa === u.mesa)
          expect(Math.hypot(u.x - v.x, u.z - v.z), `${u.producto} y ${v.producto}`).toBeGreaterThan(
            (r + medidas.plantas[v.producto]!.radio) * 0.98,
          );
    }
  });
  it("busca sin tildes y con varias palabras", () => {
    const b = (t: string): string[] => filtrar({ ...SIN_FILTRO, texto: t }).map((p) => p.id);
    expect(b("sabila")).toEqual(["sabila"]);
    expect(b("SÁBILA")).toEqual(["sabila"]);
    expect(b("costilla adan")).toEqual(["monstera"]);
    expect(b("cactus")).toContain("barril");
    expect(b("xyz")).toEqual([]);
    expect(b("   ")).toHaveLength(PRODUCTOS.length);
    expect(llano("Áéí Ñ")).toBe("aei n");
  });
  it("filtra y ordena", () => {
    const m = filtrar({ ...SIN_FILTRO, mascotas: true, luz: "sol" });
    expect(m.map((p) => p.id).sort()).toEqual(["albahaca", "echeveria", "platano_maceta", "romero"]);
    const b = filtrar({ ...SIN_FILTRO, orden: "barato" }).map((p) => p.precio);
    expect(b).toEqual([...b].sort((x, y) => x - y));
    expect(filtrar(SIN_FILTRO)[0]!.id).toBe("monstera");
  });
  it("siempre hay algo que sugerir y nunca sugiere algo tóxico si hay mascotas", () => {
    for (const luz of ["sol", "media", "sombra"] as Luz[])
      for (const mascotas of [true, false])
        for (const memoria of ["siempre", "semana", "nunca"] as const) {
          const s = sugerir({ luz, mascotas, memoria });
          if (mascotas) for (const x of s) expect(x.p.mascotas).toBe("segura");
          if (!mascotas) expect(s.length, `${luz} ${memoria}`).toBeGreaterThan(0);
          for (const x of s) expect(x.porque).toMatch(/^[A-ZÁÉ].*\.$/);
        }
    expect(sugerir({ luz: "sombra", mascotas: false, memoria: "nunca" })[0]!.p.id).toMatch(/zamio|sansevieria/);
  });
});
describe("pedido", () => {
  const L = [
    { id: "monstera", n: 1 },
    { id: "albahaca", n: 2 },
  ];
  it("cobra el envío solo cuando toca", () => {
    expect(cuenta(L, "recojo")).toEqual({ sub: 81, envio: 0, total: 81 });
    expect(cuenta(L, "envio")).toEqual({ sub: 81, envio: ENVIO, total: 81 + ENVIO });
    expect(cuenta([{ id: "monstera", n: 2 }], "envio").envio).toBe(0);
    expect(130).toBeGreaterThanOrEqual(GRATIS_DESDE);
    expect(cuenta([], "envio").total).toBe(0);
  });
  it("pide solo lo necesario", () => {
    const lista = { ...SIN_DATOS, pago: "recibir" as const };
    expect(Object.keys(validar(SIN_DATOS))).toEqual(["nombre", "pago"]);
    expect(Object.keys(validar({ ...lista, nombre: "Ana", entrega: "envio" })).sort()).toEqual([
      "direccion",
      "distrito",
    ]);
    expect(validar({ ...lista, nombre: "  Ana  " })).toEqual({});
    expect(validar({ ...lista, nombre: "   " }).nombre).toBeTruthy();
    expect(limpiar({ ...lista, nombre: " Ana   Paz " }).nombre).toBe("Ana Paz");
  });
  it("el mensaje lleva todo y se puede poner en un enlace", () => {
    const t = mensaje("R2512-ABC", L, {
      ...SIN_DATOS,
      nombre: "Ana & Luis",
      entrega: "envio",
      distrito: "Barranco",
      direccion: "Jr. Unión 123",
      referencia: "puerta verde",
      nota: "Con cuidado #1",
    });
    for (const x of [
      "R2512-ABC",
      "Ana & Luis",
      junto("1 × Monstera: S/ 65"),
      junto("2 × Albahaca: S/ 16"),
      junto("Subtotal: S/ 81"),
      `Envío: ${soles(ENVIO)}`,
      `Total: ${soles(81 + ENVIO)}`,
      "Jr. Unión 123, Barranco (puerta verde)",
      "Nota: Con cuidado #1",
    ])
      expect(t).toContain(x);
    const u = new URL(enlaceWhatsApp(t));
    expect(u.origin).toBe("https://wa.me");
    expect(u.pathname).toBe("/");
    expect(u.searchParams.get("text")).toBe(t);
  });
  it("los nombres caben en el mensaje aunque haya de todo", () => {
    const t = mensaje(
      "R0101-AAA",
      PRODUCTOS.map((p) => ({ id: p.id, n: 20 })),
      { ...SIN_DATOS, nombre: "Ana" },
    );
    expect(enlaceWhatsApp(t).length).toBeLessThan(4000);
    expect(producto("potus").nombre).toBe("Potus");
  });
});
