import {
  BoxGeometry,
  CanvasTexture,
  Float32BufferAttribute,
  Mesh,
  MeshBasicMaterial,
  SRGBColorSpace,
  Vector3,
} from "three";
import type { Mano, Persona } from "./persona";
import { lim } from "./suave";

/** Medidas de un celular de verdad, en metros. */
const ANCHO = 0.074,
  ALTO = 0.156,
  GRUESO = 0.009;
/** Dedos por detrás y pulgar a un lado. */
const SOSTIENE = [0.34, 0.42, 0.2] as const;

let geo: BoxGeometry | null = null,
  material: MeshBasicMaterial | null = null;
/** Media lámina es la carcasa y la otra media, la pantalla: la app con su visor. */
function pinta(): MeshBasicMaterial {
  const c = document.createElement("canvas");
  c.width = 128;
  c.height = 128;
  const g = c.getContext("2d", { alpha: false })!;
  g.fillStyle = "#15191a";
  g.fillRect(0, 0, 128, 128);
  g.fillStyle = "#2a3032";
  g.fillRect(6, 8, 18, 34);
  g.fillStyle = "#0c0e0f";
  for (const y of [18, 32]) {
    g.beginPath();
    g.arc(15, y, 5, 0, 7);
    g.fill();
  }
  g.translate(64, 0);
  g.fillStyle = "#fbfcf8";
  g.fillRect(3, 4, 58, 120);
  g.fillStyle = "#1f5a38";
  g.fillRect(3, 4, 58, 16);
  g.fillStyle = "#33443a";
  g.fillRect(3, 20, 58, 62);
  g.strokeStyle = "#d6efb0";
  g.lineWidth = 3;
  g.strokeRect(18, 36, 28, 28);
  g.fillStyle = "#1f5a38";
  g.fillRect(9, 104, 46, 13);
  g.fillStyle = "#c3d2c8";
  g.fillRect(9, 89, 34, 5);
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace;
  return new MeshBasicMaterial({ map: t, color: 0xc9c9c9 });
}
/** El celular que alguien tiene en la mano. Todos comparten figura y pintura. */
export function crearCelular(): Mesh {
  if (!geo) {
    geo = new BoxGeometry(ANCHO, ALTO, GRUESO);
    const uv = geo.getAttribute("uv"),
      n = geo.getAttribute("normal"),
      L: number[] = [];
    // la pantalla mira a +z; atrás, la carcasa con sus cámaras; los cantos, un punto oscuro
    for (let i = 0; i < uv.count; i++)
      L.push(
        ...(n.getZ(i) > 0.5
          ? [0.5 + uv.getX(i) * 0.5, uv.getY(i)]
          : n.getZ(i) < -0.5
            ? [uv.getX(i) * 0.5, uv.getY(i)]
            : [0.45, 0.1]),
      );
    geo.setAttribute("uv", new Float32BufferAttribute(L, 2));
  }
  const m = new Mesh(geo, (material ??= pinta()));
  m.name = "celular";
  m.matrixAutoUpdate = false;
  m.visible = false;
  return m;
}

const _n = new Vector3(),
  _x = new Vector3(),
  _y = new Vector3(),
  _p = new Vector3(),
  _s = new Vector3();
/** La mano derecha que sostiene el celular en `p` con la pantalla hacia `ojos`. Todo en el mismo sistema: el del cuerpo o el del mundo. `alza`: cuánto apuntan los dedos hacia arriba. */
export function sostener(o: Mano, p: Vector3, ojos: Vector3, alza = 0.62): void {
  _n.subVectors(ojos, p).normalize();
  // la derecha de quien mira la pantalla
  _x.set(_n.z, 0, -_n.x).normalize();
  _y.crossVectors(_n, _x);
  o.d.copy(_x).multiplyScalar(-Math.sqrt(1 - alza * alza)).addScaledVector(_y, alza).normalize();
  o.u.crossVectors(o.d, _n);
  o.p.copy(p).addScaledVector(o.d, -0.098).addScaledVector(_n, -0.022);
  o.c = SOSTIENE;
}
/** Pone el celular en la mano, donde de verdad llegó. `k`: cuánto lo ha sacado, de 0 a 1. */
export function enMano(m: Mesh, p: Persona, o: Mano, k: number): void {
  m.visible = k > 0.35;
  if (!m.visible) return;
  _n.crossVectors(o.u, o.d).normalize();
  _x.set(_n.z, 0, -_n.x).normalize();
  _y.crossVectors(_n, _x);
  p.articulacion("manoD", _p).addScaledVector(o.d, 0.098).addScaledVector(_n, 0.022);
  m.matrix
    .makeBasis(_x, _y, _n)
    .setPosition(_p)
    .scale(_s.setScalar(lim((k - 0.35) / 0.35, 0.02, 1)));
  m.matrixWorldNeedsUpdate = true;
}
/** Dónde lleva el celular quien lo usa de pie, en el sistema de su cuerpo: a un palmo del pecho, algo a la derecha. */
export const ANTE_EL_PECHO = (hombro: number, sal: Vector3): Vector3 => sal.set(0.055, hombro - 0.13, -0.36);
