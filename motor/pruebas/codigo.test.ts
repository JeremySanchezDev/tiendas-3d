import jsQR from "jsqr";
import { BufferGeometry, Float32BufferAttribute } from "three";
import { describe, expect, it } from "vitest";
import { enlaceDe, enlaceLista, enlacePedido, escaneado, type IdTienda, leerCodigo, leerLista, leerPedido } from "@motor/codigo";
import { esquinas } from "@motor/etiquetas";
import { qr } from "@motor/qr";
import { crearCaja } from "@motor/ventas/caja";
import { LibroLocal } from "@motor/ventas/guardado";
import * as vivero from "../../vivero/src/datos/productos";
import * as zocalo from "../../zocalo/src/datos/productos";

const TODO: [IdTienda, { id: string; nombre: string; precio: number }[]][] = [
  ["raiz-cuadrada", vivero.PRODUCTOS],
  ["al-cubo", zocalo.PRODUCTOS],
];
/** Lo que vería una cámara: el código dibujado a `px` píxeles por punto. */
function lee(texto: string, px = 3): string | undefined {
  const q = qr(texto, 3),
    L = q.n * px,
    d = new Uint8ClampedArray(L * L * 4).fill(255);
  for (let y = 0; y < L; y++)
    for (let x = 0; x < L; x++)
      if (q.lleno(Math.floor(x / px), Math.floor(y / px))) d.fill(0, (y * L + x) * 4, (y * L + x) * 4 + 3);
  return jsQR(d, L, L)?.data;
}
/** Un lector configurado en inglés que escribe en un equipo en español. */
const enEspanol = (t: string): string =>
  [...t].map((c) => ({ ":": "Ñ", "/": "-", "?": "_", "=": "¿", "-": "'", _: "?" })[c] ?? c).join("");

describe("el código de cada producto", () => {
  it.each(TODO)("en %s, todos se leen y llevan a su producto", (tienda, P) => {
    const ids = P.map((p) => p.id);
    for (const id of ids) {
      const texto = enlaceDe(tienda, id);
      expect(lee(texto), id).toBe(texto);
      expect(leerCodigo(texto, tienda, ids), id).toEqual({ id });
      expect(leerCodigo(enEspanol(texto), tienda, ids), id).toEqual({ id });
      expect(leerCodigo(texto.toUpperCase(), tienda, ids), id).toEqual({ id });
      expect(escaneado(new URL(texto).search, (x) => ids.includes(x))).toBe(id);
      expect(qr(texto, 0).n, "cabe en la placa").toBeLessThanOrEqual(39);
    }
  });
  it.each(TODO)("en %s, una carretilla entera cabe en un código y vuelve igual", (tienda, P) => {
    const L = P.slice(0, 14).map((p, i) => ({ id: p.id, n: 1 + (i % 20) })),
      existe = (id: string): boolean => P.some((p) => p.id === id),
      texto = enlaceLista(tienda, L);
    expect(lee(texto)).toBe(texto);
    expect(leerLista(texto, tienda, existe)).toEqual(L);
    expect(leerLista(texto.replaceAll("~", "%7E"), tienda, existe)).toEqual(L);
    expect(leerLista(texto, tienda === "al-cubo" ? "raiz-cuadrada" : "al-cubo", existe)).toBeNull();
    expect(leerLista(enlaceDe(tienda, P[0]!.id), tienda, existe)).toBeNull();
    expect(leerLista(`${enlaceLista(tienda, [{ id: P[0]!.id, n: 500 }])}~nada.2~${P[1]!.id}.0~<b>.1`, tienda, existe)).toEqual([
      { id: P[0]!.id, n: 20 },
    ]);
  });
  it("el código de un pedido se lee con cámara o con lector, y solo en su tienda", () => {
    const l = enlacePedido("raiz-cuadrada", "R3012-CDL");
    expect(leerPedido(l, "raiz-cuadrada")).toBe("R3012-CDL");
    expect(leerPedido(enEspanol(l), "raiz-cuadrada")).toBe("R3012-CDL");
    expect(leerPedido(l, "al-cubo")).toBeNull();
    expect(leerPedido(enlaceDe("raiz-cuadrada", "romero"), "raiz-cuadrada")).toBeNull();
  });
  it("las etiquetas impresas con el nombre anterior siguen sirviendo", () => {
    const l = "https://jeremysanchezdev.github.io/tiendas-3d/tierra-suelta/?p=romero";
    expect(leerCodigo(l, "raiz-cuadrada", ["romero"])).toEqual({ id: "romero" });
    expect(leerCodigo(l, "al-cubo", ["romero"])).toEqual({ falta: "Ese código es de Raíz Cuadrada, no de Al Cubo." });
  });
  it("dice por qué no sirve un código de la otra tienda, de otro producto o de otra web", () => {
    const ids = ["romero"],
      l = (t: string) => leerCodigo(t, "raiz-cuadrada", ids);
    expect(l(enlaceDe("al-cubo", "gpu-60"))).toEqual({
      falta: "Ese código es de Al Cubo, no de Raíz Cuadrada.",
    });
    expect(l(enlaceDe("raiz-cuadrada", "no_existe"))).toHaveProperty("falta");
    expect(l("https://ejemplo.pe/?p=romero")).toHaveProperty("falta");
    for (const t of ["", "romero", "rtx 5060", "ht"]) expect(l(t)).toBeNull();
    expect(escaneado("", () => true)).toBeNull();
    expect(escaneado("?p=nada", () => false)).toBe("");
  });
});
describe("escanear en la caja", () => {
  it("pasa el producto, suma si se repite y avisa si no es de aquí", () => {
    const A = zocalo.PRODUCTOS.map((p) => ({ id: p.id, nombre: p.nombre, precio: p.precio, grupo: "x" })),
      caja = crearCaja(new LibroLocal("codigo", A), "al-cubo");
    expect(caja.escanear(enlaceDe("al-cubo", "ram-d4-16"))).toBe(true);
    caja.escanear(enEspanol(enlaceDe("al-cubo", "ram-d4-16")));
    expect(caja.use.getState().lineas).toEqual([{ id: "ram-d4-16", n: 2 }]);
    expect(caja.escanear(enlaceDe("raiz-cuadrada", "romero"))).toBe(true);
    expect(caja.use.getState().falta).toContain("Raíz Cuadrada");
    expect(caja.use.getState().lineas).toHaveLength(1);
    expect(caja.escanear("ram")).toBe(false);
  });
});
describe("la placa junto a cada etiqueta", () => {
  it("encuentra las esquinas aunque los triángulos vengan en cualquier orden, y varias del mismo producto", () => {
    const P: number[] = [],
      T: number[] = [],
      quad = (x: number, giro: number): void => {
        const E = [
            [x, 0, 0, 0, 0.5],
            [x + 2, 0, 0, 0.5, 0.5],
            [x + 2, 1, 0, 0.5, 0],
            [x, 1, 0, 0, 0],
          ],
          O = giro ? [2, 3, 0, 1, 2, 0] : [0, 1, 2, 0, 2, 3];
        for (const i of O) {
          P.push(...E[i]!.slice(0, 3));
          T.push(...E[i]!.slice(3));
        }
      };
    quad(0, 0);
    quad(5, 1);
    const g = new BufferGeometry()
        .setAttribute("position", new Float32BufferAttribute(P, 3))
        .setAttribute("uv", new Float32BufferAttribute(T, 2)),
      r = esquinas(g, [{ id: "a", x: 0, y: 0, ancho: 0.5, alto: 0.5 }]);
    expect(r.map((q) => q.P.map((p) => [p.x, p.y]))).toEqual([
      [
        [0, 0],
        [2, 0],
        [2, 1],
        [0, 1],
      ],
      [
        [5, 0],
        [7, 0],
        [7, 1],
        [5, 1],
      ],
    ]);
  });
});
