import { describe, expect, it } from "vitest";
import { Aparcado } from "@motor/aparcado";
import { Suelo } from "@motor/choques";
import type { Jugador } from "@motor/jugador";
import type { VistaLejos } from "@motor/lejos";
import { Llevar } from "@motor/llevar";
import { largo, Rejilla } from "@motor/ruta";
import { CUERPO, limites, NIDO, obstaculos, PARQUEO, plano, RADIO } from "../src/datos/plano";

const ATRAS = 0.72,
  azar = (s: number) => () => (s = (s * 16807) % 2147483647) / 2147483647;
function escena() {
  const sitio = new Aparcado(PARQUEO, NIDO, ATRAS),
    solo = new Suelo(limites, [...obstaculos(), ...sitio.obs], CUERPO),
    con = new Suelo(limites, obstaculos(), RADIO),
    j = {
      p: { x: plano.inicio.x, z: plano.inicio.z },
      v: { x: 0, z: 0 },
      cuerpo: 0,
      rapidez: 0,
      w: 0,
      quieto: true,
      op: { atras: ATRAS },
      retraso: 0,
      parar() {},
    } as unknown as Jugador,
    lleva = new Llevar(
      j,
      {} as VistaLejos,
      { suelo: solo, rejilla: new Rejilla(solo) },
      { suelo: con, rejilla: new Rejilla(con) },
      sitio,
      { persona: 0.44, atras: ATRAS },
    );
  return { j, lleva, sitio, con };
}

describe("el carro se queda donde lo dejan", () => {
  it("al entrar está junto a la puerta y se puede tomar", () => {
    const { j, lleva, sitio } = escena();
    expect(lleva.lo.p).toEqual({ x: NIDO.x, z: NIDO.z });
    expect(j.suelo.holgura(sitio.asidero.x, sitio.asidero.z)).toBeGreaterThan(0);
  });
  it("en cualquier sitio: no se mueve, no encierra a nadie y se vuelve a tomar ahí mismo", () => {
    const { j, lleva, sitio, con } = escena(),
      r = azar(29),
      carro = { giro: 0, sucia: false };
    for (let i = 0; i < 90; i++) {
      const p = {
        x: limites.x0 + r() * (limites.x1 - limites.x0),
        z: limites.z0 + r() * (limites.z1 - limites.z0),
      };
      if (con.holgura(p.x, p.z) < 0.004) continue;
      if (!lleva.si) lleva.tomar();
      expect(lleva.empuja).toBe(true);
      expect(sitio.esta).toBe(false);
      Object.assign(j.p, p);
      j.cuerpo = carro.giro = r() * 6.28;
      lleva.dejar(carro);
      expect(lleva.lo.p).toMatchObject(p);
      expect(lleva.lo.cuerpo).toBe(carro.giro);
      expect(j.suelo.holgura(j.p.x, j.p.z)).toBeGreaterThanOrEqual(0);
      // de aquí a la puerta y de vuelta a las manijas, siempre hay camino
      const ida = j.rejilla.ruta(j.p, plano.inicio),
        fin = ida.at(-1)!;
      expect(Math.hypot(fin.x - plano.inicio.x, fin.z - plano.inicio.z)).toBeLessThan(1.2);
      expect(largo(j.p, ida)).toBeLessThan(45);
      Object.assign(j.p, fin);
      const vuelta = j.rejilla.ruta(j.p, sitio.asidero).at(-1) ?? j.p;
      expect(Math.hypot(vuelta.x - sitio.asidero.x, vuelta.z - sitio.asidero.z)).toBeLessThan(0.03);
      Object.assign(j.p, vuelta);
      lleva.tomar();
      expect({ x: j.p.x, z: j.p.z }).toEqual({ x: p.x, z: p.z }); // el carro no se movió: quien visita volvió a él
    }
  });
});
