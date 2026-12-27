/** Cuenta lo que va llegando de varios archivos como una sola parte, de 0 a 1, según lo que pesa cada uno. */
export class Descarga {
  private total = 0;
  private lleva = 0;
  constructor(
    private readonly pesos: Readonly<Record<string, number>>,
    private readonly avance: (parte: number) => void,
  ) {}
  /** Apunta un archivo y devuelve quién cuenta sus bytes. Se apuntan todos antes de empezar a bajar: así la barra nunca retrocede. */
  de(archivo: string): (bytes: number) => void {
    const peso = this.pesos[archivo] ?? 150_000;
    let n = 0;
    this.total += peso;
    return (b) => {
      const m = Math.min(peso, n + b);
      this.lleva += m - n;
      n = m;
      this.avance(this.lleva / this.total);
    };
  }
}
