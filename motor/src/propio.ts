import type { PerspectiveCamera } from "three";
import type { Jugador } from "./jugador";
import { hacia, mezcla, suave } from "./suave";

/** De los hombros a los ojos: hacia delante y, al agachar la cabeza, hacia abajo. */
const FRENTE = 0.11,
  BAJA = 0.05;

/**
 * El cuerpo de quien visita, visto con sus propios ojos: siempre queda justo debajo de la cámara. Con el carro por delante se mira desde más
 * atrás, para verlo entero; al bajar la vista, cámara y cuerpo se acercan a las manijas, hasta donde las manos las sujetan de verdad.
 */
export class Propio {
  /** cuánto se acercó al carro */ private k = 0;
  /** cuánto se ve el cuerpo: 0..1 */ ve = 0;
  /** dónde pisa el cuerpo */ x = 0;
  z = 0;
  /** `x, z`: dónde se para quien empuja. `libre`: mira por su cuenta, sin un encuadre que respetar. `ve`: no hay otra cosa ocupando la vista. */
  paso(c: PerspectiveCamera, j: Jugador, x: number, z: number, dt: number, libre: boolean, ve: boolean): void {
    const s = Math.sin(j.cuerpo),
      o = Math.cos(j.cuerpo),
      a = j.op.atras,
      p = c.position;
    this.k = mezcla(this.k, libre ? suave(0.2, 0.95, -j.mira) : 0, hacia(libre ? 0.04 : 0.1, dt));
    this.ve = mezcla(this.ve, ve ? 1 : 0, hacia(0.05, dt));
    this.x = mezcla(j.p.x + s * (a + FRENTE), x, this.k);
    this.z = mezcla(j.p.z + o * (a + FRENTE), z, this.k);
    p.x += this.x - s * FRENTE - (j.p.x + s * a);
    p.z += this.z - o * FRENTE - (j.p.z + o * a);
    p.y -= BAJA * this.k;
  }
}
