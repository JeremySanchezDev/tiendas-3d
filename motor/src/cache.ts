import { abrirPaquete, type Malla } from "./paquete";

/** Caché LRU de paquetes `.bin` de detalle: conserva los últimos usados y libera las geometrías al expulsarlos o destruir. */
export class CachePaquetes {
  private readonly mapas = new Map<string, Promise<Map<string, Malla>>>();
  constructor(
    private readonly base: string,
    private readonly tope: number,
  ) {}
  cargar(id: string, protegido: (k: string) => boolean = () => false): Promise<Map<string, Malla>> {
    const ya = this.mapas.get(id);
    if (ya) {
      // refresca su orden LRU
      this.mapas.delete(id);
      this.mapas.set(id, ya);
      return ya;
    }
    const p = abrirPaquete(`${this.base}${id}.bin`);
    this.mapas.set(id, p);
    p.catch(() => {
      if (this.mapas.get(id) === p) this.mapas.delete(id);
    });
    if (this.mapas.size > this.tope)
      for (const [k, v] of this.mapas) {
        if (this.mapas.size <= this.tope) break;
        if (k === id || protegido(k)) continue;
        this.mapas.delete(k);
        this.liberar(v);
      }
    return p;
  }
  destruir(): void {
    for (const v of this.mapas.values()) this.liberar(v);
    this.mapas.clear();
  }
  private liberar(v: Promise<Map<string, Malla>>): void {
    void v.then(
      (m) => {
        for (const x of m.values()) x.geo.dispose();
      },
      () => undefined,
    );
  }
}
