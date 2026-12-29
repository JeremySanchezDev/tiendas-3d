import { Vector3 } from "three";
import { CUERPO } from "@motor/andante";
import { type Obstaculo, type Punto, Suelo } from "@motor/choques";
import { lim } from "@motor/suave";
import type { Alcance } from "@motor/clientela";
import type { Local, Puesto } from "@motor/vecinos";
import type { Lugar } from "../datos/personas";
import { cajas, limites, medidas, obstaculos, plano, poseEquipo, RADIO, type Unidad } from "../datos/plano";
import { cabeEnCaja } from "../turno";

const S = plano.sala,
  I = plano.isla,
  C = plano.caja,
  G = plano.guia,
  DE_PIE = 3.2;
/** Junto al estante, a la distancia de quien alarga la mano. */
export function puestos(U: readonly Unidad[], suelo: Suelo): Puesto[] {
  const L: Puesto[] = [],
    pon = (lugar: Lugar, x: number, z: number, hacia: number, mira: Vector3[], toca: Vector3[] = []): void => {
      if (suelo.holgura(x, z) > 0.03) L.push({ p: { x, z }, giro: hacia, lugar, mira, toca });
    };
  for (const m of plano.modulos) {
    const n = m.lado === "n" ? -1 : 1,
      suyas = U.filter((u) => Math.abs(u.x - m.x) < 1.2 && u.z * n > 3);
    for (const dx of [-0.74, 0, 0.74]) {
      const x = m.x + dx,
        cerca = suyas.filter((u) => Math.abs(u.x - x) < 0.62 && u.y > 0.5 && u.y < 1.7),
        medio = (u: Unidad): Vector3 => {
          const [, al, fo] = u.muestra ? medidas.piezas[u.producto]!.medida : cajas[u.producto]!;
          return new Vector3(u.x, u.y + al / 2, u.z - (n * (Math.abs(Math.cos(u.giro)) * fo)) / 2);
        };
      pon(
        m.id,
        x,
        n * DE_PIE,
        n < 0 ? 0 : Math.PI,
        cerca.map(medio),
        cerca
          .filter((u) => u.muestra)
          .map(medio)
          .filter((q) => Math.abs(q.x - x) < 0.34 && q.y > 0.82 && q.y < 1.45),
      );
    }
  }
  for (const e of plano.equipos) {
    const c = poseEquipo(e).p,
      alto = medidas.equipos[e.id][1],
      ve = [0.25, 0.55, 0.85].map((k) => new Vector3(c.x, c.y + alto * k, c.z));
    for (const l of [-1, 1])
      pon("isla", I.x + l * (I.fondo / 2 + CUERPO + 0.16), I.z + e.dz, l < 0 ? -Math.PI / 2 : Math.PI / 2, ve, [
        new Vector3(c.x + l * 0.2, c.y + alto * 0.92, c.z),
      ]);
  }
  for (const z of [-2.05, 2.05])
    pon(
      "mural",
      4.75,
      z,
      -Math.PI / 2,
      [-1.6, -0.4, 0.6, 1.7].map((d) => new Vector3(S.x1, 1.2 + Math.abs(d) * 0.4, lim(z + d, -3.6, 3.6))),
    );
  for (const dx of [-0.42, 0.42])
    pon(
      "guia",
      G.x + dx,
      -3.2,
      0,
      [-0.7, -0.25, 0.25, 0.7].map((d) => new Vector3(G.x + d, G.y + d * 0.1, S.z0)),
    );
  return L;
}
/** Las cajas que alguien de pie ante el estante alcanza y puede llevarse en las manos. */
export function alcances(U: readonly Unidad[], sitios: readonly Puesto[]): (Alcance & { unidad: Unidad })[] {
  return U.filter((u) => !u.muestra && cabeEnCaja(u.producto)).flatMap((u) => {
    const [ancho, alto, hondo] = cajas[u.producto]!,
      puesto = sitios.find(
        (q) =>
          Math.abs(q.p.x - u.x) < 0.42 && Math.abs(q.p.z - u.z) < 0.95 && q.p.z * u.z > 0 && u.y > 0.5 && u.y < 1.5,
      );
    return puesto
      ? [
          {
            unidad: u,
            id: u.producto,
            puesto,
            p: new Vector3(u.x, u.y, u.z),
            giro: u.giro,
            ancho,
            hondo,
            agarre: alto * 0.5,
          },
        ]
      : [];
  });
}
/** Donde espera la asesora: a la vista de quien entra, sin estorbar. */
const ESPERA: Puesto[] = [
  [-3.05, -1.72, 0.66],
  [0.25, 1.72, 0.4],
  [3.55, -1.95, 0.6],
].map(([x, z, g]) => ({ p: { x: x!, z: z! }, giro: Math.PI * g!, lugar: null, mira: [], toca: [] }));
/** La puerta de la calle. */
const PUERTA: Punto = { x: S.x0 + 0.45, z: 0 };
/** La tienda, como la ve su gente. El cajero va de la registradora al centro del mostrador. */
export function local(U: readonly Unidad[], carro: readonly Obstaculo[] = []): Local {
  const suelo = new Suelo(limites, [...obstaculos(), ...carro], CUERPO);
  return {
    suelo,
    sitios: puestos(U, suelo),
    espera: ESPERA,
    puerta: PUERTA,
    llega: -Math.PI / 2,
    foco: 2,
    entradas: [PUERTA, { x: -6.35, z: 1.85 }, { x: -6.1, z: -2.6 }, { x: 6.2, z: -2.9 }, { x: 6.2, z: 2.9 }],
    poco: ["mural", "guia"],
    aparte: ["isla", "mural"],
    radio: RADIO,
    caja: {
      centro: C,
      suelo: new Suelo({ x0: C.x - 0.85, x1: C.x + 0.85, z0: 3.47, z1: S.z1 - 0.02 }, [], CUERPO),
      trabajo: { x: C.x + 0.4, z: 3.8 },
      atencion: { x: C.x - 0.02, z: 3.8 },
      cliente: { x: C.x, z: C.z - C.fondo / 2 - 0.06 - CUERPO - 0.09 },
      mira: new Vector3(C.x + 0.42, C.alto + 0.25, C.z + 0.09),
      teclas: new Vector3(C.x + 0.42, C.alto + 0.078, C.z + 0.38),
      toca: [],
    },
  };
}
