import { Box3, Mesh, PerspectiveCamera, Vector3 } from "three";
import { describe, expect, it } from "vitest";
import type { Etapa } from "../src/etapa";
import { type Aro, type Hueco, Vitrina } from "../src/vitrina";

const PANTALLAS: [string, number, number, Hueco][] = [
  ["computadora", 1280, 800, { x: 20, y: 70, ancho: 820, alto: 640 }],
  ["portátil angosta", 900, 700, { x: 14, y: 76, ancho: 460, alto: 540 }],
  ["celular de pie", 390, 844, { x: 10, y: 70, ancho: 370, alto: 290 }],
  ["celular echado", 844, 390, { x: 10, y: 60, ancho: 410, alto: 270 }],
];
/** Sana y caída: al marchitarse, las puntas se abren mucho más que la maceta. */
const FORMAS: Record<string, { sana: Aro[]; caida: Aro[] }> = {
  lavanda: {
    sana: [
      [0.09, 0],
      [0.12, 0.16],
      [0.24, 0.45],
      [0.02, 0.47],
    ],
    caida: [
      [0.09, 0],
      [0.12, 0.16],
      [0.52, 0.3],
      [0.4, 0.36],
    ],
  },
  "maceta chica": {
    sana: [
      [0.05, 0],
      [0.07, 0.08],
      [0.06, 0.12],
    ],
    caida: [
      [0.05, 0],
      [0.07, 0.08],
      [0.11, 0.1],
    ],
  },
  alta: {
    sana: [
      [0.12, 0],
      [0.14, 0.2],
      [0.1, 1.1],
    ],
    caida: [
      [0.12, 0],
      [0.14, 0.2],
      [0.45, 0.9],
    ],
  },
};
function monta(W: number, H: number, hueco: Hueco, sana: Aro[]) {
  const camara = new PerspectiveCamera(58, W / H, 0.06, 70);
  camara.position.set(1, 1.6, -2);
  camara.lookAt(0.2, 1.1, -4);
  camara.updateMatrixWorld(true);
  camara.updateProjectionMatrix();
  const v = new Vitrina(
    { camara, ancho: W, alto: H, alCambiar: new Set() } as unknown as Etapa,
    new Vector3(0.4, -1, 0.2),
    null,
  );
  const r = Math.max(...sana.map((a) => a[0])),
    y = Math.max(...sana.map((a) => a[1])),
    o = new Mesh(),
    centro = new Vector3(0, y / 2, 0);
  v.quieto = true;
  v.abrir(o, new Box3(new Vector3(-r, 0, -r), new Vector3(r, y, r)), sana, hueco);
  const deja = (): void => {
    for (let i = 0; i < 90; i++) v.paso(1 / 60);
    camara.updateMatrixWorld(true);
  };
  deja();
  const p = { x: 0, y: 0, frente: 0 };
  return {
    v,
    camara,
    o,
    deja,
    donde: (q = centro) => {
      v.proyectar(q, 0, p);
      return { ...p };
    },
    lejos: () => centro.clone().applyQuaternion(o.quaternion).add(o.position).distanceTo(camara.position),
  };
}

describe("ver un objeto de cerca", () => {
  for (const [pantalla, W, H, hueco] of PANTALLAS)
    for (const [nombre, { sana, caida }] of Object.entries(FORMAS)) {
      it(`${nombre}, en ${pantalla}: cabe entera y al acercarla no se va de la pantalla`, () => {
        const m = monta(W, H, hueco, sana),
          dentro = (p: { x: number; y: number }, aire = 0): void => {
            expect(p.x).toBeGreaterThan(hueco.x - aire);
            expect(p.x).toBeLessThan(hueco.x + hueco.ancho + aire);
            expect(p.y).toBeGreaterThan(hueco.y - aire);
            expect(p.y).toBeLessThan(hueco.y + hueco.alto + aire);
          };
        for (const aros of [sana, caida]) {
          m.v.acercar(0.01);
          m.v.acercar(1 / 0.75);
          m.v.remover(aros);
          m.deja();
          for (const [r, y] of aros)
            for (let a = 0; a < 6.28; a += 0.5) dentro(m.donde(new Vector3(r * Math.cos(a), y, r * Math.sin(a))), 2);
          const R = Math.max(...aros.map(([r, y]) => Math.hypot(r, y - Math.max(...sana.map((q) => q[1])) / 2)));
          for (const zoom of [0.75, 1.4, 1.3, 1.6]) {
            m.v.acercar(zoom);
            m.deja();
            dentro(m.donde());
            expect(m.lejos()).toBeGreaterThan(R * 1.1);
          }
        }
      });
    }
});
