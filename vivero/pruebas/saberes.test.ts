import { describe, expect, it } from "vitest";
import { SABERES } from "../src/datos/saberes";
import { PRODUCTOS } from "../src/datos/productos";
const di = (q: string): string => SABERES.buscar(q)[0]?.dato.texto.replaceAll("\u00a0", " ") ?? "";
describe("lo que saben en el vivero", () => {
  it.each([
    ["¿Cada cuánto riego la monstera?", /Monstera.*semana/],
    ["¿Cuánto cuesta la lavanda?", /Lavanda está a S\/ 4\.90/],
    ["mi potus tiene hojas amarillas", /Mucha agua en Potus/],
    ["¿la sábila es tóxica para mi gato?", /Sábila.*muerden|Sábila.*mal/],
    ["¿Dónde pongo la hortensia, le da el sol?", /Hortensia/],
    ["¿cómo trasplanto?", /maceta apenas más ancha/],
    ["¿qué planta recomiendas para empezar?", /olvidos perdonan/],
    ["se le caen las hojas y están amarillas", /agua de más/],
    ["¿qué plantas son seguras para perros?", /Seguras para perros/],
    ["¿Qué es el caballito de totora?", /Huanchaco/],
    ["cuéntame del kené", /shipibo/],
    ["¿de dónde viene la cantuta?", /Cantuta/],
    ["tiene bichos, ¿es una plaga?", /Aparta la planta/],
    ["¿Cuál es la planta más barata?", /menor precio/],
  ])("%s", (q, r) => expect(di(q)).toMatch(r));
  it("si la pregunta no nombra la planta, sigue con la última", () => {
    const a = SABERES.buscar("háblame de la zamioculca")[0]!.dato;
    expect(SABERES.buscar("¿y cada cuánto se riega?", 1, a)[0]!.dato.texto).toMatch(/Zamioculca/);
  });
  it.each(["¿Quién ganó el mundial?", "escribe un programa en python", "¿Qué hora es?"])(
    "no responde lo que no es del tema: %s",
    (q) => expect(SABERES.buscar(q)).toEqual([]),
  );
  it("cada producto tiene precio", () => {
    for (const p of PRODUCTOS) expect(p.precio, p.id).toBeGreaterThan(0);
  });
});
