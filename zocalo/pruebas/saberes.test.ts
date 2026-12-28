import { describe, expect, it } from "vitest";
import { charla, cortesia } from "@motor/saberes";
import { SABERES, VOCES } from "../src/datos/saberes";
import { PRODUCTOS } from "../src/datos/productos";
const di = (q: string, previo = SABERES.datos[0] ?? null): string =>
  SABERES.buscar(q, 1, previo)[0]?.dato.texto.replaceAll("\u00a0", " ") ?? "";
describe("lo que saben en la tienda", () => {
  it.each([
    ["¿Cuánto cuesta la RTX 4080?", /4080.*S\/ 4,999/],
    ["precio del ryzen 9", /9900X.*S\//],
    ["¿Qué diferencia hay entre DDR4 y DDR5?", /muesca/],
    ["para que sirve la pasta termica", /disipador/],
    ["¿Cuánta RAM necesito para jugar?", /16 GB/],
    ["mi pc no prende", /interruptor/],
    ["¿Qué procesador es más barato?", /procesadores hay.*389/],
    ["qué es el zócalo", /apoya el procesador/],
    ["¿En qué orden se arma una computadora?", /orden es/],
    ["¿Los precios son reales?", /referencia/],
    ["¿qué me recomiendas?", /Depende de para qué.*Para jugar/],
    ["¿aceptan yape?", /Yape/],
    ["¿Cuánto cuesta el envío?", /envío por/],
    ["qué tarjeta gráfica para jugar en 1440p", /1440p/],
    ["es mejor ssd nvme o sata", /NVMe/],
    ["¿puedo mejorar mi laptop?", /laptop/],
    ["¿qué fuente necesito, cuántos vatios?", /Suma/],
  ])("%s", (q, r) => expect(di(q)).toMatch(r));
  it("se acuerda de qué se venía hablando", () => {
    const a = SABERES.buscar("háblame del AK400")[0]!.dato;
    expect(a.texto).toMatch(/AK400/);
    expect(SABERES.buscar("¿y cuánto cuesta?", 1, a)[0]!.dato.texto).toMatch(/AK400.*S\//);
  });
  it.each(["¿Quién ganó el mundial?", "dime la capital de Francia", "asdfgh", "¿qué opinas del presidente?"])(
    "no responde lo que no es del tema: %s",
    (q) => expect(SABERES.buscar(q)).toEqual([]),
  );
  it("saluda y dice que es un personaje", () => {
    expect(cortesia("Hola!", VOCES.asesora)).toMatch(/Maribel/);
    expect(charla("¿eres una IA?", VOCES.cliente)).toMatch(/personaje/);
    expect(cortesia("hola, ¿qué es la RAM?", VOCES.asesora)).toBeNull();
  });
  it("conversa: un cumplido o un «¿cómo estás?» no se quedan sin respuesta", () => {
    for (const q of ["Estás linda", "eres muy guapa!", "¿cómo estás?", "cuéntame un chiste", "¿tienes novio?"])
      expect(charla(q, VOCES.asesora), q).not.toBeNull();
    // y no tapa lo que sí es de la tienda
    for (const q of [
      "gracias, ¿y cuánto cuesta la RTX 4080?",
      "¿cómo está de precio la RAM?",
      "quiero una PC bonita para jugar",
    ])
      expect(cortesia(q, VOCES.asesora) ?? charla(q, VOCES.asesora), q).toBeNull();
  });
  it("cada pieza tiene precio y se deja preguntar por él", () => {
    for (const p of PRODUCTOS) {
      expect(p.precio, p.id).toBeGreaterThan(0);
      expect(di(`precio ${p.nombre}`), p.id).toContain(`${p.nombre} está a`);
    }
  });
});
