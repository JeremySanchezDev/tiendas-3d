import {
  BoxGeometry,
  type BufferGeometry,
  CanvasTexture,
  Mesh,
  MeshStandardMaterial,
  RepeatWrapping,
  type Scene,
  SRGBColorSpace,
  type Texture,
} from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { PANO } from "./muros";
import { mesaNueva, plano, PORTADA as P } from "../datos/plano";

/**
 * La sala de la Costa: poyos de adobe en U con frisos en relieve, como los muros de barro de Chan Chan (un homenaje, no copia de uno),
 * con tablero de madera para las macetas, y en la pared del fondo la red de pescar.
 */
export type Trazo = (c: CanvasRenderingContext2D, alto: string, medio: string, hondo: string) => void;
const LADO = 256;
/** Dibuja el friso dos veces: con sus colores y como alturas, para que la luz lo levante. */
export function friso(traza: Trazo, [claro, base, sombra] = ["#dcb888", "#b98a57", "#8a5f38"] as readonly [string, string, string]): { map: Texture; bumpMap: Texture } {
  const pinta = (alto: string, medio: string, hondo: string, grano: number): CanvasTexture => {
      const l = document.createElement("canvas");
      l.width = LADO * 2;
      l.height = LADO;
      const c = l.getContext("2d")!;
      c.fillStyle = medio;
      c.fillRect(0, 0, l.width, l.height);
      traza(c, alto, medio, hondo);
      let s = 23;
      const azar = (): number => (s = (s * 16807) % 2147483647) / 2147483647;
      for (let i = 0; i < 9000; i++) {
        c.fillStyle = azar() < 0.5 ? `rgba(60,30,10,${grano})` : `rgba(255,240,210,${grano})`;
        c.fillRect(azar() * l.width, azar() * l.height, 1 + azar() * 2, 1 + azar() * 2);
      }
      const t = new CanvasTexture(l);
      t.wrapS = t.wrapT = RepeatWrapping;
      t.anisotropy = 8;
      return t;
    },
    map = pinta(claro, base, sombra, 0.09);
  map.colorSpace = SRGBColorSpace;
  return { map, bumpMap: pinta("#f2f2f2", "#7a7a7a", "#1c1c1c", 0.05) };
}
/** Olas escalonadas arriba y abajo, y peces que nadan entre ellas. */
export const peces: Trazo = (c, alto, _, hondo) => {
  const poli = (color: string, L: readonly (readonly [number, number])[]): void => {
    c.fillStyle = color;
    c.beginPath();
    L.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
    c.fill();
  };
  c.fillStyle = hondo;
  c.fillRect(0, 44, 512, 168);
  for (let x = 0; x < 512; x += 64)
    for (const s of [0, 1]) {
      const Y = (y: number): number => (s ? 256 - y : y);
      /* cada ola: tres gradas y su cresta que se enrosca */
      poli(alto, [[x + 4, Y(6)], [x + 60, Y(6)], [x + 60, Y(16)], [x + 48, Y(16)], [x + 48, Y(26)], [x + 34, Y(26)], [x + 34, Y(36)], [x + 4, Y(36)]]);
      poli(hondo, [[x + 12, Y(16)], [x + 24, Y(16)], [x + 24, Y(28)], [x + 12, Y(28)]]);
    }
  for (const [x, d] of [[128, 1], [384, 1]] as const) {
    const q = (a: number, b: number): [number, number] => [x + a * d, 128 + b];
    poli(alto, [q(88, 0), q(56, -34), q(12, -46), q(-34, -34), q(-62, -10), q(-96, -40), q(-96, 40), q(-62, 10), q(-34, 34), q(12, 46), q(56, 34)]);
    poli(hondo, [q(-6, -30), q(2, -30), q(14, 0), q(2, 30), q(-6, 30), q(6, 0)]);
    poli(hondo, [q(-30, -24), q(-22, -24), q(-12, 0), q(-22, 24), q(-30, 24), q(-20, 0)]);
    poli(hondo, [q(44, -18), q(56, -18), q(56, -6), q(44, -6)]);
    poli(hondo, [q(88, 4), q(62, 10), q(62, 4)]);
    poli(alto, [q(4, -46), q(24, -62), q(34, -42)]);
    poli(alto, [q(4, 46), q(24, 62), q(34, 42)]);
  }
};
/** La red de pescar: rombos con un nudo en cada cruce. */
const red: Trazo = (c, alto, _, hondo) => {
  c.fillStyle = hondo;
  c.fillRect(0, 0, 512, 256);
  c.strokeStyle = alto;
  c.lineWidth = 17;
  for (let k = -4; k < 12; k++) {
    c.beginPath();
    c.moveTo(k * 64, 0);
    c.lineTo(k * 64 + 256, 256);
    c.moveTo(k * 64, 256);
    c.lineTo(k * 64 + 256, 0);
    c.stroke();
  }
  c.fillStyle = alto;
  for (let x = 0; x <= 512; x += 64)
    for (let y = 0; y <= 256; y += 64) c.fillRect(x + ((y / 64) % 2) * 0 - 8, y + 32 - 8, 16, 16);
};

export function crearPortada(escena: Scene, adobe: MeshStandardMaterial, tex: Record<string, Texture>): void {
  const M = {
    adobe,
    remate: new MeshStandardMaterial({ color: "#c9772f", roughness: 0.75 }),
    peces: new MeshStandardMaterial({ ...friso(peces), bumpScale: 5, roughness: 0.95 }),
    red: new MeshStandardMaterial({ ...friso(red), bumpScale: 5, roughness: 0.95 }),
    madera: new MeshStandardMaterial({ map: tex.madera_albedo!, normalMap: tex.madera_nra!, roughness: 0.8, color: "#d9c3a4" }),
  };
  type Que = keyof typeof M;
  const L = Object.fromEntries(Object.keys(M).map((k) => [k, []])) as unknown as Record<Que, BufferGeometry[]>,
    /** cuánto mide una tesela, en metros */ TESELA: Partial<Record<Que, readonly [number, number]>> = { adobe: [PANO, PANO], peces: [1.04, 0.52], red: [1.1, 0.55], madera: [0.9, 0.9] },
    caja = (que: Que, x0: number, x1: number, y0: number, y1: number, z0: number, z1: number): void => {
      const [w, h, d] = [x1 - x0, y1 - y0, Math.abs(z1 - z0)],
        g = new BoxGeometry(w, h, d).translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2),
        uv = g.attributes.uv!,
        p = g.attributes.position!,
        n = g.attributes.normal!,
        [tu, tv] = TESELA[que] ?? [1, 1];
      /* el dibujo sigue al mundo: así continúa de un bloque a otro */
      for (let i = 0; i < uv.count; i++) {
        const [a, b, c] = [Math.abs(n.getX(i)), Math.abs(n.getY(i)), p.getZ(i)];
        if (que === "madera") uv.setXY(i, (a > 0.5 ? p.getY(i) : p.getX(i)) / tu, c / tv);
        else if (b > 0.5) uv.setXY(i, p.getX(i) / tu, c / tv);
        else uv.setXY(i, (a > 0.5 ? c : p.getX(i)) / tu, (que === "adobe" ? p.getY(i) + 1.15 : p.getY(i) - y0) / tv);
      }
      L[que].push(g);
    };
  /** un poyo: zócalo, cuerpo de adobe un poco metido y tablero que asoma. `caras`: por dónde se ve su friso */
  const poyo = (x0: number, x1: number, z0: number, z1: number, alto: number, caras: string): void => {
    const s = 0.045,
      [a0, a1] = [x0 + (caras.includes("o") ? s : 0), x1],
      [b0, b1] = [z0 + (caras.includes("n") ? s : 0), z1 - (caras.includes("s") ? s : 0)],
      [y0, y1] = [0.14, 0.66];
    caja("adobe", a0, a1, 0, alto - 0.05, b0, b1);
    caja("madera", x0, x1, alto - 0.05, alto, z0, z1);
    if (caras.includes("o")) caja("peces", a0 - 0.025, a0, y0, y1, b0, b1);
    if (caras.includes("n")) caja("peces", a0, a1, y0, y1, b0 - 0.025, b0);
    if (caras.includes("s")) caja("peces", a0, a1, y0, y1, b1, b1 + 0.025);
  };
  for (const m of plano.mesas.filter((m) => mesaNueva(m.id)))
    poyo(m.x - m.ancho / 2, m.x + m.ancho / 2, m.z - m.fondo / 2, m.z + m.fondo / 2, m.alto, m.frentes.length > 1 ? "nso" : m.frentes.join(""));
  for (const e of P.esquinas) poyo(e.x0, e.x1, e.z0, e.z1, 0.78, e.caras);
  /* la red en la pared, dentro de un marco de barro */
  const X = plano.sala.x1 - 0.035;
  for (const [z0, z1] of [[-5.3, -2.25], [2.25, 5.3]] as const) {
    caja("remate", X - 0.03, X, 1.34, 3.0, z0 - 0.07, z1 + 0.07);
    caja("red", X - 0.05, X - 0.03, 1.41, 2.93, z0, z1);
  }
  for (const [k, g] of Object.entries(L)) {
    const m = new Mesh(mergeGeometries(g), M[k as Que]);
    m.name = `portada ${k}`;
    m.matrixAutoUpdate = false;
    m.castShadow = m.receiveShadow = true;
    escena.add(m);
  }
}
