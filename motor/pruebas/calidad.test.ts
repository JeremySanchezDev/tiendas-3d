import { describe, expect, it } from "vitest";
import { esTele, Regulador } from "../src/calidad";

/** Un equipo de mentira: su pantalla o su navegador marcan un paso y la gráfica cuesta según los píxeles. */
function equipo(op: { paso: number; carga: number; sinMedir?: boolean }) {
  const m = { ...op, cambios: 0, medidas: 0 },
    cuesta = (): number => m.carga * r.escala ** 2,
    r: Regulador = new Regulador(
      () => m.cambios++,
      op.sinMedir
        ? undefined
        : (_, di) => {
            m.medidas++;
            di(cuesta());
          },
    );
  return {
    m,
    r,
    cuesta,
    corre(segundos: number): void {
      for (let t = 0; t < segundos * 1000;) {
        const ms = Math.max(1, Math.ceil(cuesta() / m.paso)) * m.paso;
        r.cuadro(ms + Math.sin(t) * 0.4);
        t += ms;
      }
    },
  };
}
const A60 = 1000 / 60,
  A30 = 1000 / 30;

describe("la nitidez se ajusta sola", () => {
  it("no la toca si todo va a 60", () => {
    const e = equipo({ paso: A60, carga: 9 });
    e.corre(60);
    expect(e.r.escala).toBe(1);
    expect(e.m.cambios).toBe(0);
  });
  it("tampoco si es el navegador quien dibuja a 30 para ahorrar batería", () => {
    const e = equipo({ paso: A30, carga: 9 });
    e.corre(60);
    expect(e.r.escala).toBe(1);
    expect(e.m.cambios).toBe(0);
    expect(e.r.impuesto).toBeCloseTo(A30, 0);
  });
  it("la baja hasta llegar a 60 cuando la gráfica no puede", () => {
    const e = equipo({ paso: A60, carga: 28 });
    e.corre(20);
    expect(e.cuesta()).toBeLessThan(A60);
    expect(e.r.escala).toBeGreaterThan(0.6);
    expect(e.r.impuesto).toBe(0);
  });
  it("con el navegador a 30 y la gráfica lenta, usa todo el tiempo que hay entre cuadros", () => {
    const justo = equipo({ paso: A30, carga: 18 });
    justo.corre(20);
    expect(justo.r.escala).toBe(1);
    const lento = equipo({ paso: A30, carga: 45 });
    lento.corre(40);
    expect(lento.cuesta()).toBeLessThan(A30 * 0.8);
    expect(lento.cuesta()).toBeGreaterThan(A30 * 0.6);
    const c = lento.m.cambios;
    lento.corre(100);
    expect(lento.m.cambios).toBe(c);
  });
  it("al enchufar el equipo olvida ese tope", () => {
    const e = equipo({ paso: A30, carga: 9 });
    e.corre(15);
    e.m.paso = A60;
    e.corre(5);
    expect(e.r.impuesto).toBe(0);
    e.m.carga = 28;
    e.corre(20);
    expect(e.r.escala).toBeLessThan(0.85);
  });
  it("la recupera cuando vuelve a sobrar margen", () => {
    const e = equipo({ paso: A60, carga: 28 });
    e.corre(10);
    const baja = e.r.escala;
    e.m.carga = 8;
    e.corre(240);
    expect(baja).toBeLessThan(0.85);
    expect(e.r.escala).toBeGreaterThan(0.95);
  });
  it("en un equipo que no llega ni con lo mínimo, casi deja de medir: medir también cuesta", () => {
    const e = equipo({ paso: A60, carga: 400 });
    e.corre(30);
    expect(e.r.escala).toBe(0.5);
    const antes = e.m.medidas,
      cuadros = 600_000 / 100;
    e.corre(600);
    expect(e.m.medidas - antes).toBeLessThan(cuadros * 0.03);
  });
  it("no confunde volver a la pestaña con ir lento", () => {
    const e = equipo({ paso: A60, carga: 9 });
    for (let i = 0; i < 20; i++) {
      e.corre(5);
      e.r.cuadro(4000);
    }
    expect(e.m.cambios).toBe(0);
  });
  it("si no hay cómo medir, prefiere la fluidez", () => {
    const e = equipo({ paso: A30, carga: 9, sinMedir: true });
    e.corre(20);
    expect(e.r.escala).toBeLessThan(0.7);
  });
});

describe("televisores", () => {
  it.each([
    ["Mozilla/5.0 (SMART-TV; LINUX; Tizen 7.0) AppleWebKit/537.36 Version/7.0 TV Safari/537.36", true],
    ["Mozilla/5.0 (Web0S; Linux/SmartTV) AppleWebKit/537.36 Chrome/108 Safari/537.36 WebAppManager", true],
    ["Mozilla/5.0 (Linux; Android 11; AFTKA) AppleWebKit/537.36 Silk/120 Safari/537.36", true],
    ["Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/142.0 Safari/537.36", false],
    ["Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 Chrome/142 Mobile Safari/537.36", false],
    ["Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Safari/604.1", false],
  ])("%s", (a, si) => expect(esTele(a)).toBe(si));
});
