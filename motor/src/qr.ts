import { encode } from "uqr";
export interface Qr {
  /** módulos por lado, con su margen */ n: number;
  lleno(x: number, y: number): boolean;
  /** un solo trazo de SVG */ trazo: string;
}
/** Código QR de verdad: se puede leer con cualquier celular. */
export function qr(texto: string, margen = 2): Qr {
  const q = encode(texto, { ecc: "M", border: margen });
  let d = "";
  q.data.forEach((f, y) => {
    for (let x = 0; x < f.length; x++) {
      if (!f[x]) continue;
      let k = x;
      while (f[k + 1]) k++;
      d += `M${x} ${y}h${k - x + 1}v1H${x}z`;
      x = k;
    }
  });
  return { n: q.size, lleno: (x, y) => q.data[y]?.[x] === true, trazo: d };
}
