import { Vector3 } from "three";
import { CUERPO } from "@motor/andante";
import { type Obstaculo, type Punto, Suelo } from "@motor/choques";
import type { Alcance } from "@motor/clientela";
import type { Local, Puesto } from "@motor/vecinos";
import type { Lugar } from "../datos/personas";
import { anteMesa, CABALLITO, limites, medidas, obstaculos, plano, RADIO, type Unidad } from "../datos/plano";
import { cabeEnCaja } from "../turno";

const S = plano.sala,
  C = plano.caja,
  J = plano.jardin;
/** Junto a cada planta, a la distancia de quien alarga la mano, por los lados de la mesa donde se puede estar. */
export function puestos(U: readonly Unidad[], suelo: Suelo): Puesto[] {
  const L: Puesto[] = [],
    pon = (lugar: Lugar, x: number, z: number, hacia: number, mira: Vector3[], toca: Vector3[] = []): void => {
      if (suelo.holgura(x, z) > 0.03) L.push({ p: { x, z }, giro: hacia, lugar, mira, toca });
    };
  for (const q of plano.puestos) {
    const suyas = U.filter((u) => u.puesto === q),
      m = suyas[0]!.mesa,
      d = medidas.plantas[q.producto]!,
      x = m.x + q.dx,
      z = m.z + (q.dz ?? 0);
    for (const f of m.frentes) {
      const ante = anteMesa(m, f, x, z, 0.07 + CUERPO + 0.09, 0),
        /* hacia afuera de la mesa */ [ox, oz] = f === "o" ? [-1, 0] : [0, f === "s" ? 1 : -1],
        /* a lo largo de su borde, y hasta él */ corre = (p: { x: number; z: number }): number => (ox ? p.z - z : p.x - x),
        falta = (p: { x: number; z: number }): number => (ox ? p.x - (m.x - m.ancho / 2) : p.z - (m.z + (oz * m.fondo) / 2)),
        medio = (k: number) => (u: Unidad) => new Vector3(u.x, u.y + d.alto * k, u.z);
      pon(
        q.producto,
        ante.p.x,
        ante.p.z,
        ante.giro,
        suyas.filter((u) => Math.abs(corre(u)) < 0.6).map(medio(0.6)),
        suyas
          .map((u) => medio(0.7)(u).add(new Vector3(ox * d.copa * 0.55, 0, oz * d.copa * 0.55)))
          .filter((p) => Math.abs(corre(p)) < 0.34 && Math.abs(falta(p)) < 0.3 && p.y > 0.82 && p.y < 1.45),
      );
    }
  }
  /* dentro de cada U, ante la red de la pared */
  for (const z of [-4.1, 4.1])
    pon(
      "portada",
      15.9,
      z,
      -Math.PI / 2,
      [-0.4, 0, 0.4].map((d) => new Vector3(S.x1, 1.7, z + d)),
    );
  pon(
    "caballito",
    CABALLITO.x,
    4.1,
    Math.PI,
    [0.7, 1.5, 2.3].map((y) => new Vector3(CABALLITO.x, y, CABALLITO.z)),
  );
  for (const x of [11.3, 12.2])
    pon(
      "kene",
      x,
      J.z0 - 0.03 - CUERPO - 0.14,
      Math.PI,
      [0.7, 1.7, 2].map((y, i) => new Vector3(11.72 + (i - 1) * 0.3, y, i ? S.z1 : J.z0 + 0.3)),
    );
  return L;
}
/** Las plantas que alguien de pie junto a la mesa alcanza y puede llevarse en las manos. */
export function alcances(U: readonly Unidad[], sitios: readonly Puesto[]): (Alcance & { unidad: Unidad })[] {
  return U.filter((u) => cabeEnCaja(u.producto)).flatMap((u) => {
    const d = medidas.plantas[u.producto]!,
      puesto = sitios.find(
        (q) =>
          q.lugar === u.producto &&
          u.y > 0.5 &&
          (u.puesto.dz === undefined
            ? Math.abs(q.p.x - u.x) < 0.42 && Math.abs(q.p.z - u.z) < 0.95
            : Math.abs(q.p.z - u.z) < 0.42 && Math.abs(q.p.x - u.x) < 0.95),
      );
    return puesto
      ? [
          {
            unidad: u,
            id: u.producto,
            puesto,
            p: new Vector3(u.x, u.y, u.z),
            giro: u.giro,
            ancho: d.radio * 2,
            hondo: Math.max(d.radio, d.copa * 0.8) * 2,
            agarre: d.maceta * 0.55,
          },
        ]
      : [];
  });
}
/** Donde espera la viverista: a la vista de quien entra, sin estorbar. */
const ESPERA: Puesto[] = [
  [-6.35, -0.78, 0.58],
  [-2.5, 0.75, 0.42],
  [2.5, -0.75, 0.58],
  [9.3, 0.9, 0.42],
].map(([x, z, g]) => ({ p: { x: x!, z: z! }, giro: Math.PI * g!, lugar: null, mira: [], toca: [] }));
const PUERTA: Punto = { x: S.x0 + 0.5, z: 0 };
/** El vivero, como lo ve su gente. Quien cobra arregla las macetas del mostrador y pasa al centro para atender. */
export function local(U: readonly Unidad[], carro: readonly Obstaculo[] = []): Local {
  const suelo = new Suelo(limites, [...obstaculos(), ...carro], CUERPO),
    tras = C.z + C.fondo / 2 + 0.06,
    en = plano.decoracion.filter((d) => Math.abs(d.x - C.x) < C.ancho / 2 && Math.abs(d.z - C.z) < C.fondo / 2),
    toca = en
      .filter((d) => d.x < C.x)
      .map(
        (d) =>
          new Vector3(
            d.x,
            C.alto + (medidas.plantas[`${d.planta}`]?.alto ?? 0.2) * d.escala * 0.75,
            Math.max(d.z, C.z) + 0.06,
          ),
      )
      .filter((p) => p.y < 1.5);
  return {
    suelo,
    sitios: puestos(U, suelo),
    espera: ESPERA,
    puerta: PUERTA,
    llega: -Math.PI / 2,
    entradas: [PUERTA, { x: -6.9, z: -4.3 }, { x: 7.6, z: 4 }, { x: 7.6, z: -4 }, { x: 12.8, z: -3.9 }],
    poco: ["caballito", "kene", "portada"],
    aparte: ["caballito", "kene", "portada"],
    radio: RADIO,
    caja: {
      centro: C,
      suelo: new Suelo({ x0: C.x - 0.95, x1: C.x + 0.95, z0: tras, z1: S.z1 - 0.02 }, [], CUERPO),
      trabajo: { x: C.x - 0.42, z: tras + CUERPO + 0.03 },
      atencion: { x: C.x + 0.36, z: tras + CUERPO + 0.05 },
      cliente: { x: C.x, z: C.z - C.fondo / 2 - 0.06 - CUERPO - 0.09 },
      mira: new Vector3(C.x - 0.4, C.alto + 0.15, C.z),
      teclas: null,
      toca,
    },
  };
}
