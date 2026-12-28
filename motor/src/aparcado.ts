import { circ, type Obstaculo, type Punto } from "./choques";
import type { Rejilla } from "./ruta";

/** Medio ancho y medio largo de lo que ocupa el carro. */
export interface Huella {
  mx: number;
  mz: number;
}
const FUERA = 1e4;

/**
 * El carro cuando nadie lo lleva: se queda donde lo dejaron, girado como estaba, y todos lo rodean.
 * Si justo ahí cerrara el paso, estorba menos: nadie se queda encerrado por haberlo soltado.
 */
export class Aparcado {
  readonly obs: readonly Extract<Obstaculo, { t: "c" }>[];
  readonly p: Punto;
  giro: number;
  /** desde dónde se toma: detrás, donde están las manijas */ readonly asidero: Punto;
  esta = false;
  /** caminos que pasan por aquí: se rehacen al dejarlo y al llevárselo */ private readonly redes: Rejilla[] = [];
  /** alguien iba caminando: que vuelva a mirar por dónde */ alMover: (() => void) | null = null;
  constructor(
    readonly m: Huella,
    nido: Punto & { giro: number },
    atras: number,
  ) {
    this.obs = [0, 1, 2].map(() => circ(FUERA, FUERA, m.mx) as Extract<Obstaculo, { t: "c" }>);
    this.p = { x: nido.x, z: nido.z };
    this.giro = nido.giro;
    this.asidero = { x: nido.x + Math.sin(nido.giro) * atras, z: nido.z + Math.cos(nido.giro) * atras };
    this.poner(nido, nido.giro);
  }
  /** Se queda aquí. `red` y `desde`: por dónde caminará quien lo suelta, para no dejarle el paso cerrado. */
  poner(p: Punto, giro: number, red?: Rejilla, desde?: Punto): void {
    this.p.x = p.x;
    this.p.z = p.z;
    this.giro = giro;
    this.esta = true;
    const abiertas = red?.abiertas ?? 0,
      antes = red && desde ? red.alcanza(desde) : 0;
    for (const k of [1, 0.72, 0.45, 0]) {
      this.ocupa(k);
      if (!red || !desde || !k) break;
      red.rehacer(this.p, this.alcance);
      // lo que ya no se alcanza tiene que ser solo lo que tapa el carro
      if (red.alcanza(desde) >= antes - (abiertas - red.abiertas) - 4) break;
    }
    this.rehace(this.p.x, this.p.z);
  }
  quitar(): void {
    if (!this.esta) return;
    this.esta = false;
    for (const o of this.obs) o.x = o.z = FUERA;
    this.rehace(this.p.x, this.p.z);
  }
  siguen(...R: Rejilla[]): void {
    this.redes.push(...R);
  }
  private get alcance(): number {
    return Math.hypot(this.m.mx, this.m.mz) + 0.7;
  }
  /** Tres círculos en fila a lo largo del carro. Detrás dejan sitio para quien lo toma. */
  private ocupa(k: number): void {
    const { mx, mz } = this.m,
      s = Math.sin(this.giro),
      c = Math.cos(this.giro),
      r = mx * k;
    this.obs.forEach((o, i) => {
      if (!k) {
        o.x = o.z = FUERA;
        return;
      }
      const d = -mz + mx + ((mz - mx) * i) / 2;
      o.x = this.p.x + s * d;
      o.z = this.p.z + c * d;
      o.r = r;
    });
  }
  private rehace(x: number, z: number): void {
    for (const R of this.redes) R.rehacer({ x, z }, this.alcance);
    this.alMover?.();
  }
}
