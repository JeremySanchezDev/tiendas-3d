import { useSyncExternalStore } from "react";
import { deEjemplo } from "./ejemplo";
import { type Articulo, cumplir, type Datos, leer, type Orden, type Respuesta, VACIO } from "./libro";

/** La única puerta a los datos de una tienda. Hoy responde el navegador; un servidor solo tendría que responder lo mismo. */
export interface Libro {
  readonly catalogo: ReadonlyMap<string, Articulo>;
  ver(): Datos;
  oir(f: () => void): () => void;
  hacer(o: Orden): Promise<Respuesta>;
  /** Vuelve a las ventas de ejemplo, o deja el libro en blanco con el mismo stock. */
  empezar(como: "ejemplo" | "blanco"): Promise<void>;
}

/** Guarda en este navegador. La tienda y el sistema, abiertos en dos pestañas, ven lo mismo al instante y no se pisan. */
export class LibroLocal implements Libro {
  readonly catalogo: ReadonlyMap<string, Articulo>;
  private d: Datos | null = null;
  private readonly oyen = new Set<() => void>();
  constructor(
    private readonly llave: string,
    articulos: readonly Articulo[],
    private readonly reloj: () => number = Date.now,
  ) {
    this.catalogo = new Map(articulos.map((a) => [a.id, a]));
    globalThis.addEventListener?.("storage", (e) => {
      if (e.key !== this.llave && e.key !== null) return;
      this.d = null;
      this.avisa();
    });
  }
  private avisa(): void {
    for (const f of this.oyen) f();
  }
  private lee(): Datos | null {
    try {
      return leer(localStorage.getItem(this.llave), this.catalogo);
    } catch {
      return null;
    }
  }
  private guarda(d: Datos): void {
    this.d = d;
    try {
      localStorage.setItem(this.llave, JSON.stringify(d));
    } catch {
      /* navegación privada o sin espacio: vale mientras la página siga abierta */
    }
    this.avisa();
  }
  ver = (): Datos => {
    if (!this.d) {
      this.d = this.lee();
      if (!this.d) {
        this.d = deEjemplo([...this.catalogo.values()], this.reloj());
        try {
          localStorage.setItem(this.llave, JSON.stringify(this.d));
        } catch {
          /* se arma otra vez la próxima */
        }
      }
    }
    return this.d;
  };
  oir = (f: () => void): (() => void) => {
    this.oyen.add(f);
    return () => void this.oyen.delete(f);
  };
  /** De una en una, también entre pestañas: dos cajas no venden la última unidad a la vez. */
  private solo<X>(f: () => X): Promise<X> {
    const L = globalThis.navigator?.locks;
    return L ? (L.request(this.llave, async () => f()) as Promise<X>) : Promise.resolve(f());
  }
  hacer(o: Orden): Promise<Respuesta> {
    return this.solo(() => {
      const antes = this.lee() ?? this.ver(),
        { d, r } = cumplir(antes, o, this.catalogo, this.reloj());
      if (d && d !== antes) this.guarda(d);
      return r;
    });
  }
  empezar(como: "ejemplo" | "blanco"): Promise<void> {
    return this.solo(() =>
      this.guarda(
        como === "ejemplo"
          ? deEjemplo([...this.catalogo.values()], this.reloj())
          : { ...VACIO, stock: { ...this.ver().stock } },
      ),
    );
  }
}
export const useLibro = (l: Libro): Datos => useSyncExternalStore(l.oir, l.ver);
