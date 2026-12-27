import { describe, expect, it } from "vitest";
import { Quaternion, Vector3 } from "three";
import { soles } from "@motor/dinero";
import { paraArmar } from "../src/datos/compat";
import { EQUIPOS, piezasDe } from "../src/datos/equipos";
import {
  ARMADO,
  cuenta,
  enlaceWhatsApp,
  ENVIO,
  GRATIS_DESDE,
  limpiar,
  mensaje,
  numeroPedido,
  SIN_DATOS,
  validar,
} from "../src/datos/pedido";
import { cajas } from "../src/datos/plano";
import { CATEGORIAS, esDe, PRODUCTOS, producto } from "../src/datos/productos";
import { Alturas } from "../src/escena/carrito";
const azar = (s: number) => () => (s = (s * 16807) % 2147483647) / 2147483647;

describe("pedido", () => {
  const L = [
      { id: "kuntur-5", n: 1 },
      { id: "yachay-d5-32", n: 2 },
    ],
    sub = producto("kuntur-5").precio + 2 * producto("yachay-d5-32").precio;
  it("suma envío y armado solo cuando toca", () => {
    expect(cuenta(L, "recojo")).toEqual({ sub, envio: 0, armado: 0, total: sub });
    const caro = [{ id: "inti-90", n: 1 }];
    expect(cuenta(caro, "envio").envio).toBe(0);
    const barato = [{ id: "puma-3", n: 1 }];
    expect(producto("puma-3").precio).toBeLessThan(GRATIS_DESDE);
    expect(cuenta(barato, "envio", true)).toMatchObject({
      envio: ENVIO,
      armado: ARMADO,
      total: producto("puma-3").precio + ENVIO + ARMADO,
    });
    expect(cuenta([], "envio", true).total).toBe(0);
  });
  it("pide solo lo necesario", () => {
    expect(Object.keys(validar(SIN_DATOS))).toEqual(["nombre", "pago"]);
    const lista = { ...SIN_DATOS, pago: "recibir" as const };
    expect(Object.keys(validar({ ...lista, nombre: "Ana", entrega: "envio" })).sort()).toEqual([
      "direccion",
      "distrito",
    ]);
    expect(validar({ ...SIN_DATOS, nombre: "   " }).nombre).toBeTruthy();
    expect(validar({ ...lista, nombre: "  Ana " })).toEqual({});
    expect(limpiar({ ...SIN_DATOS, nombre: " Ana   Paz " }).nombre).toBe("Ana Paz");
  });
  it("el mensaje lleva todo y cabe en un enlace", () => {
    const t = mensaje("Z2612-ABC", L, {
        ...SIN_DATOS,
        nombre: "Ana & Luis",
        entrega: "envio",
        armada: true,
        distrito: "Cajamarca",
        direccion: "Jr. del Comercio 123",
        referencia: "puerta azul",
        pago: "tarjeta",
        cuotas: 6,
        nota: "Con cuidado #1",
      }),
      c = cuenta(L, "envio", true);
    for (const x of [
      "Z2612-ABC",
      "Ana & Luis",
      `1 × ${producto("kuntur-5").nombre}: ${soles(producto("kuntur-5").precio)}`,
      `2 × ${producto("yachay-d5-32").nombre}: ${soles(2 * producto("yachay-d5-32").precio)}`,
      `Subtotal: ${soles(sub)}`,
      `Armado y prueba: ${soles(ARMADO)}`,
      `Total: ${soles(c.total)}`,
      "Jr. del Comercio 123, Cajamarca (puerta azul)",
      "Tarjeta de crédito, en 6 cuotas (de práctica, sin cobro)",
      "Con cuidado #1",
    ])
      expect(t).toContain(x);
    const e = enlaceWhatsApp(t);
    expect(e.startsWith("https://wa.me/?text=")).toBe(true);
    expect(decodeURIComponent(e.split("text=")[1]!)).toBe(t);
    expect(
      enlaceWhatsApp(
        mensaje(
          "Z",
          PRODUCTOS.map((p) => ({ id: p.id, n: 20 })),
          { ...SIN_DATOS, nombre: "Ana" },
        ),
      ).length,
    ).toBeLessThan(4000);
  });
  it("número de pedido legible", () => {
    expect(numeroPedido(new Date(2026, 11, 5), () => 0)).toBe("Z0512-AAA");
    expect(numeroPedido(new Date(2026, 0, 31), () => 0.9999)).toMatch(/^Z3101-[A-Z]{3}$/);
  });
});
describe("lo que pasa del carrito a la mesa", () => {
  it("cada equipo de la isla llega entero", () => {
    for (const e of EQUIPOS)
      expect(
        paraArmar(e.piezas.map((id) => ({ id, n: 1 })))
          .map((p) => p.id)
          .sort(),
      ).toEqual(
        piezasDe(e.id)
          .map((p) => p.id)
          .sort(),
      );
  });
  it("de lo que va de a uno pasa lo último, y nunca más de lo que cabe", () => {
    const E = paraArmar([
        { id: "puma-3", n: 3 },
        { id: "kuntur-9", n: 1 },
        { id: "yachay-d5-32", n: 9 },
        { id: "yachay-sata", n: 9 },
      ]),
      de = (c: string): string[] => E.filter((p) => p.categoria === c).map((p) => p.id);
    expect(de("cpu")).toEqual(["kuntur-9"]);
    expect(de("ram")).toHaveLength(CATEGORIAS.ram.tope);
    expect(de("disco")).toHaveLength(CATEGORIAS.disco.tope);
    expect(paraArmar([])).toEqual([]);
  });
});
describe("acomodar cajas en el carrito", () => {
  const m = { fondo: 0.6375, borde: 0.712, cz: -0.285, ax: 0.2495, az: 0.3325, bx: 0.2525, bz: 0.3355 },
    ARRIBA = new Vector3(0, 1, 0),
    ACOSTAR = new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), -Math.PI / 2);
  /** Igual que el carrito: la caja va acostada, con el fondo hacia arriba. */
  const llenar = (ids: string[]): { x: number; z: number; y: number; w: number; d: number; h: number }[] => {
    const A = new Alturas(m),
      L = [];
    for (const id of ids) {
      const [an, al, fo] = cajas[id]!,
        l = A.lugar(cajas[id]!);
      if (!l) break;
      const q = new Quaternion().setFromAxisAngle(ARRIBA, l.giro).multiply(ACOSTAR),
        p = new Vector3(l.x, l.y + fo / 2, l.z).sub(new Vector3(0, al / 2, 0).applyQuaternion(q));
      A.suma(p, q, cajas[id]!);
      L.push({ x: l.x, z: l.z, y: l.y, w: l.giro ? al : an, d: l.giro ? an : al, h: fo });
    }
    return L;
  };
  it("cabe una computadora completa, sin una caja dentro de otra", () => {
    for (const e of EQUIPOS) {
      const ids = e.piezas.filter((id) => !esDe(producto(id), "gabinete")),
        L = llenar(ids);
      expect(L, e.id).toHaveLength(ids.length);
      for (const [i, a] of L.entries()) {
        expect(Math.abs(a.x) + a.w / 2, e.id).toBeLessThan(m.ax + 0.012);
        expect(Math.abs(a.z - m.cz) + a.d / 2, e.id).toBeLessThan(m.az + 0.012);
        for (const b of L.slice(i + 1))
          expect(
            Math.min(
              (a.w + b.w) / 2 - Math.abs(a.x - b.x),
              (a.d + b.d) / 2 - Math.abs(a.z - b.z),
              Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y),
            ),
            e.id,
          ).toBeLessThan(0.011);
      }
    }
  });
  it("con cajas al azar se llena, deja de aceptar y nada queda en el aire", () => {
    const r = azar(41),
      I = PRODUCTOS.filter((p) => p.categoria !== "gabinete").map((p) => p.id);
    for (let k = 0; k < 12; k++) {
      const L = llenar(Array.from({ length: 60 }, () => I[Math.floor(r() * I.length)]!));
      expect(L.length).toBeGreaterThan(5);
      expect(L.length).toBeLessThan(60);
      for (const a of L) {
        expect(a.y + a.h).toBeLessThan(m.borde + 0.401);
        expect(
          a.y < m.fondo + 1e-4 ||
            L.some(
              (b) =>
                b !== a &&
                Math.abs(b.y + b.h - a.y) < 0.008 &&
                (a.w + b.w) / 2 > Math.abs(a.x - b.x) &&
                (a.d + b.d) / 2 > Math.abs(a.z - b.z),
            ),
        ).toBe(true);
      }
    }
  });
});
