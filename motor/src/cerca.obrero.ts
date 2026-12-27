// Obrero (Worker): descodifica las texturas de cerca sin ocupar el hilo que dibuja.
import { franjas } from "./franjas";
export interface Pedido {
  id: number;
  archivo: Blob;
}
onmessage = (e: MessageEvent<Pedido>): void => {
  const { id, archivo } = e.data;
  franjas(
    archivo,
    (w, h) => new OffscreenCanvas(w, h).getContext("2d", { willReadFrequently: true }),
    (franja) => {
      postMessage({ id, franja }, { transfer: [franja.datos.buffer] });
    },
  ).then(
    () => postMessage({ id, fin: true }),
    (x: unknown) => postMessage({ id, error: String(x) }),
  );
};
