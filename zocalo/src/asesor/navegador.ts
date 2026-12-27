import { nombreTarjeta } from "@motor/calidad";
import { grafica } from "./graficas";
import type { Sistema } from "./informe";
import { type Pantalla, type Pc, SIN_PC } from "./pc";
/** Lo que un navegador deja saber del equipo. No dice el modelo del procesador, la placa ni los discos: para eso está el informe. */
export interface Vista {
  sistema: Sistema | null;
  celular: boolean;
  /** lo que calcula el navegador, redondeado: sirve de pista, no de dato */ ram: number;
  hilos: number;
  pc: Pc;
}
interface Extra {
  deviceMemory?: number;
  userAgentData?: { platform?: string; mobile?: boolean };
  getBattery?(): Promise<{ level: number; charging: boolean }>;
}

/** Se le pregunta a la escena. Sin ella, a un lienzo de un píxel que se suelta al terminar. */
function nombreGrafica(de?: WebGLRenderingContext | WebGL2RenderingContext): string {
  try {
    if (de && !de.isContextLost()) return nombreTarjeta(de);
    const c = document.createElement("canvas");
    c.width = c.height = 1;
    const g = c.getContext("webgl", { powerPreference: "high-performance" });
    if (!g) return "";
    const n = nombreTarjeta(g);
    g.getExtension("WEBGL_lose_context")?.loseContext();
    return n;
  } catch {
    return "";
  }
}
const COMUNES: [number, number][] = [
  [1280, 720],
  [1280, 800],
  [1366, 768],
  [1440, 900],
  [1600, 900],
  [1680, 1050],
  [1920, 1080],
  [1920, 1200],
  [2160, 1440],
  [2240, 1400],
  [2560, 1080],
  [2560, 1440],
  [2560, 1600],
  [2880, 1800],
  [3000, 2000],
  [3440, 1440],
  [3840, 1600],
  [3840, 2160],
  [5120, 1440],
  [5120, 2880],
];
/** Los píxeles de verdad: la página solo ve los que quedan tras la escala del sistema y su propio zoom. */
export function pixeles(ancho: number, alto: number, densidad: number): [number, number] {
  const cerca = (d: number): [number, number] | undefined =>
    COMUNES.find(([w, h]) => Math.abs(ancho * d - w) < 6 && Math.abs(alto * d - h) < 6);
  for (const d of [densidad, 1, 1.25, 1.5, 1.75, 2, 2.25, 2.5, 3]) {
    const r = cerca(d);
    if (r) return r;
  }
  return [Math.round(ancho * densidad), Math.round(alto * densidad)];
}
const HZ = [50, 60, 75, 90, 100, 120, 144, 165, 180, 200, 240, 280, 300, 360];
/** Cuántas veces por segundo se dibuja la pantalla: la mitad de los cuadros sin tropiezos manda. */
function hercios(): Promise<number> {
  return new Promise((listo) => {
    const D: number[] = [];
    let u = 0;
    const t = setTimeout(() => listo(0), 1500),
      f = (a: number): void => {
        if (u) D.push(a - u);
        u = a;
        if (D.length < 40) requestAnimationFrame(f);
        else {
          clearTimeout(t);
          D.sort((x, y) => x - y);
          const hz = 1000 / D[20]!;
          listo(HZ.reduce((m, x) => (Math.abs(x - hz) < Math.abs(m - hz) ? x : m), 60));
        }
      };
    requestAnimationFrame(f);
  });
}
export function sistema(ua: string, plataforma = ""): Sistema | null {
  const t = `${plataforma} ${ua}`;
  return /android|iphone|ipad/i.test(t)
    ? null
    : /windows/i.test(t)
      ? "Windows"
      : /mac/i.test(t)
        ? "macOS"
        : /linux|x11/i.test(t)
          ? "Linux"
          : null;
}
export async function mirarNavegador(de?: WebGLRenderingContext | WebGL2RenderingContext): Promise<Vista> {
  const n = navigator as Navigator & Extra,
    s = sistema(n.userAgent, n.userAgentData?.platform),
    celular =
      n.userAgentData?.mobile === true ||
      (s === null && /android|iphone|ipad|mobile/i.test(n.userAgent)) ||
      (s === "macOS" && n.maxTouchPoints > 1) ||
      /* con «versión para ordenador» se presenta como una PC, pero su pantalla lo delata */ (n.maxTouchPoints > 1 &&
        Math.min(screen.width, screen.height) < 500),
    nombre = celular ? "" : nombreGrafica(de),
    g = grafica(nombre),
    [ancho, alto] = pixeles(screen.width, screen.height, devicePixelRatio);
  const [hz, bat] = await Promise.all([hercios(), n.getBattery?.().catch(() => null) ?? null]),
    pantalla: Pantalla = { ancho, alto, hz };
  /* con batería a medias o desenchufada es portátil; llena y enchufada puede ser cualquiera de las dos */ const portatil =
    (bat && (bat.level < 1 || !bat.charging)) || (g && !g.integrada && g.portatil) || g?.marca === "Apple"
      ? true
      : null;
  return {
    sistema: s,
    celular,
    ram: n.deviceMemory ?? 0,
    hilos: n.hardwareConcurrency || 0,
    pc: celular
      ? SIN_PC
      : {
          ...SIN_PC,
          origen: "navegador",
          portatil,
          cpu: g?.marca === "Apple" && !g.dudosa ? g.nombre : "",
          /* Safari no dice cuál es, pero con saber que es de Apple ya se sabe que no se cambia */ gpu:
            g && (!g.dudosa || g.marca === "Apple") ? g.nombre : "",
          vram: g && !g.integrada && !g.dudosa && !g.otra ? g.gb : 0,
          pantalla,
        },
  };
}
