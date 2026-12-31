/** Qué puede dar de sí cada equipo y cómo mantener los 60 fotogramas: primero se elige un perfil, después la resolución se regula sola. */
export type Nivel = "auto" | "alta" | "media" | "baja";
export interface Perfil {
  tactil: boolean;
  ligera: boolean;
  sombra: number;
  pixeles: number;
  densidad: number;
  lod: [number, number];
  aniso: number;
  antialias: boolean;
  nombre: Exclude<Nivel, "auto">;
}

/** Brillos, bruma, reflejos y contraluz: se ven si la persona los quiere y el equipo no va en calidad baja. */
export const efectos = { value: 1 };
const fx = { quiere: true, equipo: true };
export function ponerEfectos(x: Partial<typeof fx>): void {
  Object.assign(fx, x);
  efectos.value = fx.quiere && fx.equipo ? 1 : 0;
}

/** Cuántos cuadros por segundo se dibujan como mucho: 60 de serie; 30 ahorra batería y calor. */
export const ritmo = { tope: 60 };
/** Gráficas de celular de hace años, que con la calidad media se arrastran. */
export const graficaCorta = (nombre: string): boolean =>
  /mali-(4|t[0-9])|adreno \(tm\) [345]\d\d|powervr (sgx|rogue g[e6])|videocore/i.test(nombre);

/** ¿Puede este navegador con la tienda en 3D? */
export function hay3D(): boolean {
  if (!("DecompressionStream" in globalThis) || typeof WebAssembly !== "object") return false;
  try {
    const c = document.createElement("canvas").getContext("webgl2");
    if (!c) return false;
    c.getExtension("WEBGL_lose_context")?.loseContext();
    return true;
  } catch {
    return false;
  }
}
/** El nombre de la tarjeta gráfica. Firefox lo da sin más, y avisa en la consola si se usa la extensión; los demás responden «WebKit WebGL». */
export function nombreTarjeta(g: WebGLRenderingContext | WebGL2RenderingContext): string {
  const n = String(g.getParameter(g.RENDERER) ?? ""),
    x = /^(webkit|mozilla)?( webgl)?$/i.test(n) && g.getExtension("WEBGL_debug_renderer_info");
  return x ? String(g.getParameter(x.UNMASKED_RENDERER_WEBGL) ?? n) : n;
}
export function esTactil(): boolean {
  return matchMedia("(pointer: coarse)").matches && !matchMedia("(any-pointer: fine)").matches;
}

export function elegirPerfil(nivel: Nivel, sinTarjeta = false, corta = false): Perfil {
  const nav = navigator as Navigator & { deviceMemory?: number },
    // Brave responde una cifra al azar para que no se reconozca el equipo: no sirve para elegir
    mem = "brave" in nav ? 8 : (nav.deviceMemory ?? 8),
    tactil = esTactil(),
    nucleos = nav.hardwareConcurrency || 8,
    n: Perfil["nombre"] =
      nivel !== "auto"
        ? nivel
        : sinTarjeta || mem <= 2 || nucleos <= 2 || (tactil && corta)
          ? "baja"
          : tactil || corta || mem <= 4 || nucleos <= 4
            ? "media"
            : "alta";
  const base = { tactil, nombre: n, ligera: n !== "alta" || tactil };
  if (n === "alta")
    return {
      ...base,
      sombra: tactil ? 2048 : 4096,
      pixeles: tactil ? 1.5e6 : 2.4e6,
      densidad: 2,
      lod: tactil ? [2.6, 5.5] : [3.8, 7.5],
      aniso: 8,
      antialias: true,
    };
  if (n === "media")
    return { ...base, sombra: 2048, pixeles: 1.15e6, densidad: 1.75, lod: [2.2, 4.6], aniso: 4, antialias: true };
  return {
    ...base,
    sombra: 2048,
    pixeles: sinTarjeta ? 0.35e6 : 0.7e6,
    densidad: 1.25,
    lod: [1.8, 3.6],
    aniso: 2,
    antialias: !sinTarjeta,
  };
}

/** Mide el cuadro que se acaba de mandar a dibujar: lo que pasa, en ms, desde que empezó hasta que la gráfica lo termina. */
export type Cronometro = (desde: number, di: (ms: number) => void) => void;
/** Un cuadro que está listo antes de esto podría salir 60 veces por segundo. */
const A_TIEMPO = 16.5;
/**
 * Baja la resolución si se pierden fotogramas y la sube con prudencia cuando sobra margen.
 * Con el ahorro de batería, los navegadores dibujan 30 veces por segundo aunque la gráfica pueda con 60, y bajar la nitidez no cambiaría nada:
 * si todos los cuadros llegan igual de tarde, primero comprueba cuánto cuestan de verdad.
 */
export class Regulador {
  escala = 1;
  activo = true;
  /** Cada cuántos ms dibuja el navegador cuando es él quien frena; 0 si no frena. */
  impuesto = 0;
  private techo = 1.05;
  private bien = 0;
  private espera = 2.5;
  private olvido = 0;
  private atascos = 0;
  // la tanda de cuadros que se está mirando
  private n = 0;
  private malos = 0;
  private suma = 0;
  private menor = Infinity;
  private midiendo = false;
  /** Tandas que faltan para volver a medir cuando ya no queda nada que bajar: medir también cuesta. */
  private descanso = 0;
  private reales: number[] = [];
  constructor(
    private readonly cambia: (escala: number) => void,
    private readonly cronometro?: Cronometro,
    readonly minimo = 0.5,
  ) {}
  pausa(s: number): void {
    this.espera = Math.max(this.espera, s);
    this.tanda();
  }
  private tanda(): void {
    this.n = this.malos = this.suma = 0;
    this.menor = Infinity;
    this.reales = [];
  }
  /** `ms` desde el cuadro anterior; `desde`, el momento en que empezó este. */
  cuadro(ms: number, desde = 0): void {
    if (!this.activo) return;
    // uno suelto es un cambio de pestaña; varios seguidos, que el equipo no puede
    if (ms > 250) {
      if (++this.atascos < 4) this.pausa(0.6);
      else this.baja(0.6);
      return;
    }
    this.atascos = 0;
    if (this.espera > 0) {
      this.espera -= ms / 1000;
      return;
    }
    this.n++;
    this.suma += ms;
    this.menor = Math.min(this.menor, ms);
    if (ms > Math.max(21, this.impuesto * 1.26)) this.malos += ms > Math.max(45, this.impuesto * 1.9) ? 2 : 1;
    if (this.midiendo) {
      const reales = this.reales;
      this.cronometro!(desde, (v) => void reales.push(v));
    }
    if (this.n < (this.midiendo ? 16 : 40)) return;
    const f = this.malos / this.n,
      medio = this.suma / this.n,
      parejos = this.menor > medio * 0.8,
      R = this.reales.sort((a, b) => a - b),
      real = R.length > 5 ? R[R.length >> 1]! : Infinity,
      medido = this.midiendo;
    this.tanda();
    this.midiendo = false;
    if (medio < this.impuesto * 0.75) this.impuesto = 0;
    if (f > 0.2) {
      this.bien = 0;
      const queda = this.escala > this.minimo;
      if (parejos && this.cronometro && !medido && (queda || this.descanso-- <= 0)) {
        this.midiendo = true;
        return;
      }
      this.impuesto = parejos && real < A_TIEMPO ? medio : 0;
      if (this.impuesto) {
        // a ese paso hay más tiempo por cuadro: se aprovecha en nitidez
        const e = Math.min(1, this.escala * Math.sqrt((medio * 0.75) / real));
        this.techo = e / 0.93;
        this.pon(e);
        return;
      }
      if (!queda) {
        if (medido) this.descanso = 20;
        return;
      }
      this.baja(f > 0.7 ? 0.78 : 0.88);
    } else if (f < 0.04) {
      this.bien++;
      this.olvido++;
      if (this.olvido > 110) {
        this.techo = 1.05;
        this.olvido = 0;
      }
      if (this.bien >= 7 && this.escala < Math.min(1, this.techo * 0.93)) {
        this.bien = 0;
        this.pon(Math.min(1, this.techo * 0.93, this.escala * 1.08));
      }
    } else this.bien = 0;
  }
  private baja(k: number): void {
    this.techo = this.escala;
    this.olvido = this.atascos = 0;
    this.pon(this.escala * k);
  }
  private pon(e: number): void {
    const n = Math.max(this.minimo, Math.min(1, e));
    if (Math.abs(n - this.escala) < 0.004) return;
    this.escala = n;
    this.espera = 0.7;
    this.descanso = 0;
    this.cambia(n);
  }
}
/** El navegador de un televisor: se mira desde el sillón y pide letra más grande, aunque diga medir como un monitor. */
export const esTele = (agente: string): boolean =>
  /smart-?tv|tizen.*tv|web0s|webos.*tv|bravia|googletv|android tv|appletv|\baft[a-z]|hbbtv|crkey|viera|netcast/i.test(
    agente,
  );
