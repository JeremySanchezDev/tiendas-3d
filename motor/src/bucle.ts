import type { Nivel } from "./calidad";
import { ritmo } from "./calidad";
import type { Etapa } from "./etapa";

export interface Estadisticas {
  fps: number;
  /** el navegador limita los cuadros para ahorrar batería */ tope: boolean;
  ms: number;
  cpu: number;
  llamadas: number;
  triangulos: number;
  ancho: number;
  alto: number;
  perfil: Nivel;
}
/** Resumen de fluidez de los últimos 120 cuadros. */
export function estadisticasDe(b: Bucle, e: Etapa, lienzo: HTMLCanvasElement): Estadisticas {
  const n = Math.min(b.n, 120),
    i = e.r.info.render;
  let s = 0,
    c = 0;
  for (let k = 1; k <= n; k++) {
    s += b.ms[(b.n - k) % 240]!;
    c += b.cpu[(b.n - k) % 240]!;
  }
  return {
    fps: n ? (1000 * n) / s : 0,
    tope: e.regulador.impuesto > 0,
    ms: n ? s / n : 0,
    cpu: n ? c / n : 0,
    llamadas: i.calls,
    triangulos: i.triangles,
    ancho: lienzo.width,
    alto: lienzo.height,
    perfil: e.perfil.nombre,
  };
}

export type Paso = (dt: number, t: number) => void;
/** Bucle de dibujo: se detiene solo con la pestaña oculta y nunca da saltos de tiempo grandes. */
export class Bucle {
  t = 0;
  private id = 0;
  private antes = 0;
  private vivo = false;
  /** últimos intervalos entre fotogramas y coste de CPU, en ms */ readonly ms = new Float32Array(240);
  readonly cpu = new Float32Array(240);
  n = 0;
  constructor(
    private readonly paso: Paso,
    /** ms desde el cuadro anterior y el momento en que empezó este */ private readonly medida?: (
      ms: number,
      desde: number,
    ) => void,
  ) {
    document.addEventListener("visibilitychange", this.visible);
  }
  private visible = (): void => {
    if (document.hidden) this.corta();
    else if (this.vivo) this.sigue();
  };
  empezar(): void {
    this.vivo = true;
    if (!document.hidden) this.sigue();
  }
  parar(): void {
    this.vivo = false;
    this.corta();
  }
  get andando(): boolean {
    return this.id !== 0;
  }
  private sigue(): void {
    if (this.id) return;
    this.antes = 0;
    this.id = requestAnimationFrame(this.cuadro);
  }
  private corta(): void {
    cancelAnimationFrame(this.id);
    this.id = 0;
  }
  private cuadro = (ahora: number): void => {
    this.id = requestAnimationFrame(this.cuadro);
    const ms = this.antes ? ahora - this.antes : 16.7;
    /* a 30 se salta uno de cada dos cuadros */
    if (this.antes && ritmo.tope < 60 && ms < 1000 / ritmo.tope - 5) return;
    this.antes = ahora;
    if (ms <= 0) return;
    const dt = Math.min(ms, 50) / 1000;
    this.t += dt;
    const a = performance.now();
    this.paso(dt, this.t);
    const k = this.n++ % 240;
    this.ms[k] = ms;
    this.cpu[k] = performance.now() - a;
    /* lo que se esperó a propósito no cuenta como lentitud */
    this.medida?.(Math.max(1, ms - (ritmo.tope < 60 ? 1000 / ritmo.tope - 1000 / 60 : 0)), a);
  };
  destruir(): void {
    this.parar();
    document.removeEventListener("visibilitychange", this.visible);
  }
}
