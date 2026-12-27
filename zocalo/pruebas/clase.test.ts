import { describe, expect, it } from "vitest";
import { consumo, revisar, una } from "../src/datos/compat";
import { producto } from "../src/datos/productos";
import { completo, impide, poner, traer, VACIO } from "../src/mesa/armado";
import {
  aciertos,
  type Avance,
  dice,
  empezada,
  EMPIEZA,
  escenaDe,
  fin,
  FUENTES,
  hecho,
  NO_ENCIENDE,
  pasoDe,
  PASOS,
  PRACTICA,
  puso,
  responder,
  revivir,
  seguir,
  tareaDe,
  volver,
} from "../src/mesa/clase";
import { ENCUADRES, PUNTOS } from "../src/escena/leccion";

/** Responde bien todo lo que falta de la tarea en curso. */
function acierta(a: Avance): Avance {
  const t = tareaDe(a)!;
  if (t.t === "pon") return puso(a, t.cat);
  return (t.t === "toca" ? t.puntos : t.opciones).filter((o) => !o.no).reduce((b, o) => responder(b, o.id), a);
}
function hasta(paso: number, tarea = 0): Avance {
  let a = EMPIEZA;
  while (a.paso < paso || a.tarea < tarea) a = hecho(a) ? seguir(a) : acierta(a);
  return a;
}

describe("el guion", () => {
  it("arma un equipo que de verdad funciona, en un orden que la mesa permite", () => {
    expect(revisar(PRACTICA.map(producto))).toEqual([]);
    let m = traer(VACIO, PRACTICA).a;
    for (const c of escenaDe(hasta(PASOS.length)).puestas) {
      const p = m.piezas.find((x) => producto(x.id).categoria === c)!;
      expect(impide(m, p.clave), c).toBeNull();
      m = poner(m, p.clave);
    }
    expect(completo(m)).toBe(true);
  });
  it("todo punto que se toca y todo encuadre tienen su lugar en la escena, y ninguno sobra", () => {
    const P = new Set<string>(),
      V = new Set<string>(PASOS.map((p) => p.fin));
    for (const p of PASOS)
      for (const t of p.tareas) {
        V.add(t.vista);
        if (t.t === "toca") for (const o of t.puntos) P.add(o.id);
      }
    expect(Object.keys(PUNTOS).sort()).toEqual([...P].sort());
    expect(Object.keys(ENCUADRES).sort()).toEqual([...V].sort());
  });
  it("cada pregunta tiene respuesta y explica por qué lo demás no va", () => {
    for (const p of PASOS)
      for (const t of p.tareas)
        if (t.t !== "pon") {
          const O = t.t === "toca" ? t.puntos : t.opciones,
            buenas = O.filter((o) => !o.no);
          expect(buenas.length).toBeGreaterThan(0);
          expect(new Set(O.map((o) => o.id)).size).toBe(O.length);
          expect(new Set(O.map((o) => o.nombre)).size).toBe(O.length);
          if (buenas.length > 1) expect(t.t === "toca" && t.falta).toBeTruthy();
        }
  });
  it("los textos caben en la tarjeta y no hablan de números que cambien", () => {
    for (const p of PASOS) {
      expect(p.titulo.length).toBeLessThanOrEqual(24);
      expect(p.que.length).toBeLessThanOrEqual(190);
      expect(p.ojo.length).toBeLessThanOrEqual(130);
      expect(p.guia.length).toBeGreaterThanOrEqual(4);
      for (const t of p.tareas) {
        expect(t.pide.length).toBeLessThanOrEqual(70);
        expect(t.si.length).toBeLessThanOrEqual(135);
        if (t.t !== "pon")
          for (const o of t.t === "toca" ? t.puntos : t.opciones)
            if (o.no) expect(o.no.length).toBeLessThanOrEqual(125);
      }
    }
    const L = PRACTICA.map(producto),
      F = PASOS.find((p) => p.id === "fuente")!;
    expect(F.que).toContain(`${una(L, "fuente")!.vatios} W`);
    expect(F.que).toContain(String(consumo(L)));
    expect(una(L, "fuente")!.vatios).toBeGreaterThan(consumo(L) * 1.3);
    expect(NO_ENCIENDE.length).toBeGreaterThan(2);
    for (const [, u] of FUENTES) expect(u).toMatch(/^https:\/\//);
  });
});

describe("la clase", () => {
  it("se completa de principio a fin y puntúa lo acertado a la primera", () => {
    const a = hasta(PASOS.length);
    expect(fin(a)).toBe(true);
    expect(aciertos(a)).toEqual([10, 10]);
    expect(pasoDe(a)).toBeNull();
    expect(dice(a).pide).toBeNull();
  });
  it("fallar no detiene: explica, deja seguir probando y solo cuenta la primera respuesta", () => {
    let a = responder(hasta(1), "zoc-ad");
    expect(dice(a).no).toMatch(/triángulo/);
    expect(a.mal).toEqual(["zoc-ad"]);
    expect(a.tarea).toBe(0);
    a = responder(responder(a, "zoc-ad"), "zoc-ai");
    expect(a.mal).toEqual(["zoc-ad", "zoc-ai"]);
    a = responder(a, "zoc-bi");
    expect(a.tarea).toBe(1);
    expect(dice(a)).toMatchObject({ bien: true, no: null, pide: "Lleva el procesador al zócalo." });
    expect(aciertos(a)[0]).toBe(0);
    // repetir el paso no mejora la nota
    a = acierta(volver(a));
    expect(aciertos(a)[0]).toBe(0);
  });
  it("la memoria pide dos ranuras, en cualquier orden", () => {
    let a = responder(hasta(2), "ram-4");
    expect(a.tarea).toBe(0);
    expect(dice(a).texto).toBe("Esa sí. Falta la otra.");
    expect(responder(a, "ram-4")).toBe(a);
    a = responder(a, "ram-1");
    expect(dice(a)).toMatchObject({ texto: "Esa sí. Falta la otra." });
    expect(dice(a).no).toBeTruthy();
    a = responder(a, "ram-2");
    expect(a.tarea).toBe(1);
    expect(aciertos(a)[0]).toBe(1);
  });
  it("solo avanza con la pieza que toca, y solo sigue cuando el paso está hecho", () => {
    const a = hasta(1, 1);
    expect(puso(a, "ram")).toBe(a);
    expect(seguir(a)).toBe(a);
    expect(responder(a, "zoc-bi")).toBe(a);
    const b = puso(a, "cpu");
    expect(hecho(b)).toBe(true);
    expect(seguir(b)).toMatchObject({ paso: 2, tarea: 0 });
  });
  it("volver repite el paso empezado y, si no se empezó, va al anterior", () => {
    expect(volver(hasta(3, 1))).toMatchObject({ paso: 3, tarea: 0 });
    expect(volver(hasta(3))).toMatchObject({ paso: 2, tarea: 0 });
    expect(volver(EMPIEZA)).toBe(EMPIEZA);
    expect(volver(hasta(PASOS.length))).toMatchObject({ paso: PASOS.length - 1, tarea: 0 });
  });
});

describe("cómo queda la mesa", () => {
  it("las piezas y los cables aparecen en su momento", () => {
    expect(escenaDe(EMPIEZA)).toMatchObject({
      puestas: [],
      cables: [],
      pasta: 0,
      cerrada: false,
      prendida: false,
      puntos: ["metal"],
      pon: null,
      vista: "inicio",
    });
    expect(escenaDe(hasta(1, 1))).toMatchObject({ pon: "cpu", puestas: [], puntos: [] });
    expect(escenaDe(hasta(4)).puestas).toEqual(["cpu", "ram", "disco"]);
    expect(escenaDe(hasta(8)).cables).toEqual(["atx", "eps"]);
    expect(escenaDe(hasta(9))).toMatchObject({
      cerrada: true,
      prendida: false,
      vista: "atras",
      puestas: ["cpu", "ram", "disco", "frio", "placa", "fuente", "gpu"],
    });
    expect(escenaDe(hasta(9, 1))).toMatchObject({
      cables: ["atx", "eps", "monitor"],
      puntos: ["boton"],
      prendida: false,
    });
    expect(escenaDe(hasta(9, 2))).toMatchObject({ prendida: true, vista: "prendida" });
    expect(escenaDe(hasta(10))).toMatchObject({ prendida: true, vista: "prendida", paso: 9 });
  });
  it("la pasta se ve sobre el procesador según lo que se elija", () => {
    const a = hasta(4);
    expect(escenaDe(a).pasta).toBe(0);
    expect(escenaDe(responder(a, "mucha")).pasta).toBe(2);
    expect(escenaDe(responder(responder(a, "mucha"), "nada")).pasta).toBe(0);
    expect(escenaDe(responder(a, "punto")).pasta).toBe(1);
  });
});

describe("lo guardado", () => {
  it("se retoma al comienzo del paso, con las respuestas de antes", () => {
    const a = responder(hasta(3), "x16"),
      b = revivir(JSON.parse(JSON.stringify(a)))!;
    expect(b).toMatchObject({ paso: 3, tarea: 0, mal: [], notas: a.notas });
    expect(empezada(b)).toBe(true);
    expect(empezada(EMPIEZA)).toBe(false);
    expect(empezada(hasta(PASOS.length))).toBe(false);
  });
  it.each([null, 3, "x", {}, { paso: -1 }, { paso: 99 }, { paso: 1.5 }, []])("lo dañado se ignora: %j", (j) => {
    expect(revivir(j)).toBeNull();
  });
  it("no acepta notas inventadas", () => {
    expect(
      revivir({ paso: 2, notas: { "0.0": true, "1.0": true, "1.1": true, "9.9": true, "2.0": "si" } })!.notas,
    ).toEqual({ "1.0": true });
  });
});
