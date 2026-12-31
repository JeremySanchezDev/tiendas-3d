// Obrero (Worker): descodifica las texturas de cerca sin ocupar el hilo que dibuja.
import { franjas } from "./franjas";
export type Pedido = { id: number; archivo: Blob } | { cancelar: number };
const cancelados = new Set<number>(),
  cede = (): Promise<void> => new Promise((r) => setTimeout(r, 0));

onmessage = (e: MessageEvent<Pedido>): void => {
  if ("cancelar" in e.data) {
    cancelados.add(e.data.cancelar);
    return;
  }
  const { id, archivo } = e.data;
  franjas(
    archivo,
    (w, h) => new OffscreenCanvas(w, h).getContext("2d", { willReadFrequently: true }),
    async (franja) => {
      if (cancelados.has(id)) return;
      postMessage({ id, franja }, { transfer: [franja.datos.buffer] });
      await cede();
    },
    () => !cancelados.has(id),
  ).then(
    () => {
      const cancelado = cancelados.delete(id);
      if (!cancelado) postMessage({ id, fin: true });
    },
    (x: unknown) => {
      cancelados.delete(id);
      postMessage({ id, error: String(x) });
    },
  );
};
