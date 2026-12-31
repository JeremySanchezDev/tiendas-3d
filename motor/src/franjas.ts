/** Un trozo horizontal de una imagen ya descodificada, en RGBA. */
export interface Franja {
  /** medidas de la imagen entera */ ancho: number;
  alto: number;
  /** primera fila de este trozo */ y: number;
  filas: number;
  datos: Uint8Array<ArrayBuffer>;
}
type Pincel = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;
const FILAS = 256;

/**
 * Descodifica una imagen de cerca y la entrega por franjas. Cada archivo AVIF trae el color arriba y, debajo, en gris, el cuarto dato (paso de luz u oclusión):
 * así ningún navegador puede multiplicarlo por el color al descodificar. Aquí se juntan. Sirve igual dentro de un obrero (Worker) que fuera.
 */
export async function franjas(
  archivo: Blob,
  lienzo: (ancho: number, alto: number) => Pincel | null,
  dar: (f: Franja) => void | Promise<void>,
  sigue: () => boolean = () => true,
): Promise<void> {
  const b = await createImageBitmap(archivo, { colorSpaceConversion: "none", premultiplyAlpha: "none" });
  try {
    if (!sigue()) return;
    const ancho = b.width,
      alto = b.height / 2,
      c = lienzo(ancho, Math.min(FILAS, alto));
    if (!c) throw new Error("Este navegador no puede leer la imagen aquí.");
    c.imageSmoothingEnabled = false;
    const leer = (y: number, filas: number): Uint8ClampedArray => {
      c.drawImage(b, 0, y, ancho, filas, 0, 0, ancho, filas);
      return c.getImageData(0, 0, ancho, filas).data;
    };
    for (let y = 0; y < alto; y += FILAS) {
      if (!sigue()) return;
      const filas = Math.min(FILAS, alto - y),
        color = leer(y, filas),
        gris = leer(alto + y, filas);
      for (let i = 0, n = ancho * filas * 4; i < n; i += 4) color[i + 3] = gris[i]!;
      await dar({
        ancho,
        alto,
        y,
        filas,
        datos: new Uint8Array(color.buffer as ArrayBuffer, color.byteOffset, color.byteLength),
      });
    }
  } finally {
    b.close();
  }
}
