import { useSyncExternalStore } from "react";
import { deEjemplo } from "./ejemplo";
import type { Nube } from "./nube";
import { type Articulo, cumplir, type Datos, leer, type Orden, type Respuesta, VACIO } from "./libro";

/** La única puerta a los datos de una tienda: la pantalla no sabe dónde se guardan. */
export interface Libro {
  readonly catalogo: ReadonlyMap<string, Articulo>;
  ver(): Datos;
  oir(f: () => void): () => void;
  hacer(o: Orden): Promise<Respuesta>;
  /** Vuelve a las ventas de ejemplo, o deja el libro en blanco con el mismo stock. */
  empezar(como: "ejemplo" | "blanco"): Promise<void>;
  /** Si además vive en la base de datos de la tienda. */
  readonly nube?: Nube;
}

/** Guarda en este navegador. La tienda y el sistema, abiertos en dos pestañas, ven lo mismo al instante y no se pisan. */
export class LibroLocal implements Libro {
  readonly catalogo: ReadonlyMap<string, Articulo>;
  private d: Datos | null = null;
  private readonly oyen = new Set<() => void>();
  /** Se llama en el mismo instante en que algo queda guardado: la orden cumplida, o null si cambió todo el libro. */
  alGuardar: ((o: Orden | null) => void) | null = null;
  private readonly alCambio: (e: StorageEvent) => void;
  constructor(
    readonly llave: string,
    articulos: readonly Articulo[],
    private readonly reloj: () => number = Date.now,
  ) {
    this.catalogo = new Map(articulos.map((a) => [a.id, a]));
    this.alCambio = (e) => {
      if (e.key !== this.llave && e.key !== null) return;
      this.d = null;
      this.avisa();
    };
    globalThis.addEventListener?.("storage", this.alCambio);
  }
  destruir(): void {
    globalThis.removeEventListener?.("storage", this.alCambio);
    this.oyen.clear();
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
  /** Lo que llega de fuera pasa por el mismo filtro que lo guardado. */
  protected entiende(d: Datos): Datos {
    return leer(JSON.stringify(d), this.catalogo) ?? this.ver();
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
      if (d && d !== antes) {
        this.guarda(d);
        this.alGuardar?.(o);
      }
      return r;
    });
  }
  empezar(como: "ejemplo" | "blanco"): Promise<void> {
    return this.solo(() => {
      this.guarda(
        como === "ejemplo"
          ? deEjemplo([...this.catalogo.values()], this.reloj())
          : { ...VACIO, stock: { ...this.ver().stock } },
      );
      this.alGuardar?.(null);
    });
  }
  /** Pone lo que devuelve f en lugar de todo el libro, sin avisar a alGuardar. null: lo deja como está. */
  cambiar(f: (d: Datos) => Datos | null): Promise<boolean> {
    return this.solo(() => {
      const d = f(this.lee() ?? this.ver());
      if (d) this.guarda(d);
      return d !== null;
    });
  }
}
export const useLibro = (l: Libro): Datos => useSyncExternalStore(l.oir, l.ver);
