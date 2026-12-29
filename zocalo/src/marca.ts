/** La marca de Al Cubo: un cubo de tres caras y su exponente. La comparten la interfaz, los letreros y la pantalla de la mesa. */
export const CARAS = {
  arriba: "M27 13.500 46.500 24.750 27 36 7.500 24.750z",
  izquierda: "M5.300 28.500 25 39.800V62L5.300 50.700z",
  derecha: "M29 39.800 48.700 28.500V50.700L29 62z",
} as const;
export const TRES =
  "M52 2 60 2 63 5 63 9 60.900 11.250 63 13.500 63 17.500 60 20.500 52 20.500 52 16.800 58.400 16.800 59.300 15.900 59.300 14 58.400 13.100 54 13.100 54 9.400 58.400 9.400 59.300 8.500 59.300 6.600 58.400 5.700 52 5.700z";
/** Amarillo de la casa visto con luz de arriba: cada cara, un tono. */
export const TONOS = { arriba: "#ffd968", izquierda: "#ffb81c", derecha: "#d98c00" } as const;

/** La dibuja en un lienzo, dentro de un cuadrado de ese lado. */
export function pintarCubo(g: CanvasRenderingContext2D, x: number, y: number, lado: number, tres?: string): void {
  g.save();
  g.translate(x, y);
  g.scale(lado / 64, lado / 64);
  for (const k of Object.keys(CARAS) as (keyof typeof CARAS)[]) {
    g.fillStyle = TONOS[k];
    g.fill(new Path2D(CARAS[k]));
  }
  if (tres) {
    g.fillStyle = tres;
    g.fill(new Path2D(TRES));
  }
  g.restore();
}
