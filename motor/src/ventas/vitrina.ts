import { create, type StoreApi, type UseBoundStore } from "zustand";
import type { Libro } from "./guardado";
import { type Datos, type Estado as EstadoVenta, numeroLibre, type Pedido, type Respuesta, type Venta } from "./libro";
import { FORMA, suelto } from "./nube";

/**
 * La tienda vista por quien compra desde su celular: lo que queda, y sus propios pedidos. Sin código de ninguna tienda, compra en la caja que
 * este mismo equipo lleva; con el código, en la de otro equipo, por el servicio. Su nombre, dirección y nota no salen de aquí.
 */
export interface Compra extends Venta {
  /** la clave de la tienda donde la hizo. "": la de este mismo equipo */ de: string;
}
export type EstadoVitrina = "aqui" | "al-dia" | "sin-red" | "no-hay";
export interface EnVitrina {
  clave: string;
  stock: Record<string, number>;
  compras: Compra[];
  estado: EstadoVitrina;
}
interface Guardado {
  clave: string;
  version: number;
  stock: Record<string, number>;
  compras: Compra[];
  /** el pedido que se mandó y no se sabe si llegó: al reintentar va con el mismo número */ intento: Intento | null;
}
interface Intento {
  id: string;
  numero: string;
  lleva: string;
}
/** Lo que el servicio cuenta de un pedido. */
export type Paso = Pick<Venta, "numero" | "estado" | "cobrada" | "pago" | "detalle">;
const COMPRAS = 40,
  CADA = 15_000,
  VACIA: Guardado = { clave: "", version: 0, stock: {}, compras: [], intento: null };
export const abierta = (e: EstadoVenta): boolean => e === "por-preparar" || e === "lista";

export class Vitrina {
  readonly use: UseBoundStore<StoreApi<EnVitrina>>;
  private g: Guardado;
  constructor(
    private readonly url: string,
    private readonly llave: string,
    private readonly libro: Libro,
    private readonly pide: typeof fetch = (...x) => fetch(...x),
    private readonly reloj: () => number = Date.now,
  ) {
    this.g = this.lee();
    const { clave, stock, compras } = this.g;
    this.use = create(() => ({ clave, stock, compras, estado: (clave ? "al-dia" : "aqui") as EstadoVitrina }));
    libro.oir(() => this.alLibro());
    this.alLibro();
  }
  private lee(): Guardado {
    try {
      const x = JSON.parse(localStorage.getItem(this.llave) ?? "null") as Guardado | null;
      if (x && (x.clave === "" || FORMA.test(x.clave)) && Array.isArray(x.compras) && Number.isInteger(x.version))
        return {
          ...VACIA,
          ...x,
          stock: x.stock ?? {},
          compras: x.compras.filter((c) => c.renglones.every((r) => this.libro.catalogo.has(r.id))),
        };
    } catch {
      /* dañado o sin permiso para guardar: se empieza de nuevo */
    }
    return { ...VACIA };
  }
  private pon(x: Partial<Guardado>, estado?: EstadoVitrina): void {
    this.g = { ...this.g, ...x };
    try {
      localStorage.setItem(this.llave, JSON.stringify(this.g));
    } catch {
      /* vale mientras siga abierta */
    }
    const { clave, stock, compras } = this.g;
    this.use.setState({ clave, stock, compras, ...(estado ? { estado } : {}) });
  }
  /** Pone al día los pedidos de una tienda con lo que se sabe de cada uno. */
  private avanzan(de: string, busca: (numero: string) => Paso | undefined): Compra[] {
    let cambia = false;
    const L = this.g.compras.map((c) => {
      const p = c.de === de ? busca(c.numero) : undefined;
      if (!p || (p.estado === c.estado && p.cobrada === c.cobrada && p.pago === c.pago)) return c;
      cambia = true;
      return { ...c, estado: p.estado, cobrada: p.cobrada, pago: p.pago, detalle: p.detalle };
    });
    return cambia ? L : this.g.compras;
  }
  private alLibro(): void {
    if (!this.g.compras.some((c) => !c.de)) return;
    const V = new Map(this.libro.ver().ventas.map((v) => [v.numero, v])),
      compras = this.avanzan("", (n) => V.get(n));
    if (compras !== this.g.compras) this.pon({ compras });
  }
  /** Lo que queda de cada producto en la tienda donde está comprando. */
  quedan(): Record<string, number> {
    return this.g.clave ? this.g.stock : this.libro.ver().stock;
  }
  private manda(clave: string, ruta: string, cuerpo?: unknown): Promise<Response> {
    return this.pide(`${this.url}${ruta}`, {
      method: cuerpo === undefined ? "GET" : "POST",
      headers: {
        authorization: `Bearer ${clave}`,
        ...(cuerpo === undefined ? {} : { "content-type": "application/json" }),
      },
      ...(cuerpo === undefined ? {} : { body: JSON.stringify(cuerpo) }),
      signal: AbortSignal.timeout(12_000),
    });
  }
  /** Pasa a comprar en la tienda de ese código. */
  async entrar(clave: string): Promise<"bien" | "no-hay" | "sin-red"> {
    if (!FORMA.test(clave)) return "no-hay";
    if (!this.url) return "sin-red";
    try {
      const r = await this.manda(clave, "/vitrina");
      if (r.status === 404) return "no-hay";
      if (!r.ok) return "sin-red";
      const { version, stock } = (await r.json()) as { version: number; stock: Record<string, number> };
      this.pon({ clave, version, stock, intento: null }, "al-dia");
      return "bien";
    } catch {
      return "sin-red";
    }
  }
  /** Vuelve a la tienda de este mismo equipo. Los pedidos hechos en la otra se conservan. */
  salir(): void {
    this.pon({ clave: "", version: 0, stock: {}, intento: null }, "aqui");
  }
  /** Pregunta qué queda y cómo van sus pedidos. */
  async mirar(): Promise<void> {
    const { clave, version, compras } = this.g;
    if (!clave) return;
    const mias = compras.filter((c) => c.de === clave && abierta(c.estado)).map((c) => c.numero);
    try {
      const r = await this.manda(
        clave,
        `/vitrina?desde=${version}${mias.length ? `&pedidos=${mias.slice(0, 30).join(",")}` : ""}`,
      );
      if (this.g.clave !== clave) return;
      if (r.status === 404) return this.use.setState({ estado: "no-hay" });
      if (!r.ok) throw new Error(String(r.status));
      const x = (await r.json()) as { version: number; stock?: Record<string, number>; pedidos?: Paso[] };
      if (this.g.clave !== clave) return;
      if (x.stock) {
        const P = new Map(x.pedidos?.map((p) => [p.numero, p]));
        this.pon({ version: x.version, stock: x.stock, compras: this.avanzan(clave, (n) => P.get(n)) });
      }
      this.use.setState({ estado: "al-dia" });
    } catch {
      if (this.g.clave === clave) this.use.setState({ estado: "sin-red" });
    }
  }
  /** Mira cada tanto. Devuelve cómo dejar de mirar. */
  seguir(): () => void {
    void this.mirar();
    const t = setInterval(() => void this.mirar(), CADA);
    return () => clearInterval(t);
  }
  /** Hace el pedido. En la tienda de otro equipo hace falta conexión: nadie queda esperando algo que no llegó. */
  async pedir(p: Omit<Pedido, "numero" | "canal">): Promise<Respuesta> {
    const { clave } = this.g;
    if (!clave) {
      const r = await this.libro.hacer({
        t: "vender",
        pedido: { ...p, numero: this.numero(this.libro.ver()), canal: "web" },
      });
      if (r.bien && r.venta) this.anota({ ...r.venta, de: "" });
      return r;
    }
    const lleva = JSON.stringify([p.renglones, p.pago, !!p.destino]);
    if (this.g.intento?.lleva !== lleva) this.pon({ intento: { id: suelto(12), numero: this.numero(null), lleva } });
    for (let k = 0; ; k++) {
      const { id, numero } = this.g.intento!;
      let r: Response;
      try {
        r = await this.manda(clave, "/vitrina", {
          id,
          pedido: { numero, renglones: p.renglones, pago: p.pago, domicilio: !!p.destino },
        });
      } catch {
        this.use.setState({ estado: "sin-red" });
        return { bien: false, falta: "No hay conexión con la tienda. Tu pedido sigue aquí: vuelve a intentarlo." };
      }
      if (r.status === 404) {
        this.pon({ intento: null }, "no-hay");
        return { bien: false, falta: "Esa tienda ya no está. Escanea su código otra vez." };
      }
      if (!r.ok) return { bien: false, falta: "La tienda no pudo recibirlo. Espera un momento y vuelve a intentarlo." };
      const x = (await r.json()) as { venta: Venta } | { falta: string; repetido?: true };
      if ("falta" in x) {
        if (x.repetido && k < 4) {
          this.pon({ intento: { id: suelto(12), numero: this.numero(null), lleva } }); // justo ese número ya era de otro
          continue;
        }
        this.pon({ intento: null });
        void this.mirar(); // lo que queda cambió
        return { bien: false, falta: x.falta };
      }
      const venta: Venta = {
        ...x.venta,
        cliente: p.cliente,
        detalle: p.detalle ?? x.venta.detalle,
        ...(p.destino ? { destino: p.destino } : {}),
        ...(p.nota ? { nota: p.nota } : {}),
      };
      this.pon({ intento: null });
      this.anota({ ...venta, de: clave });
      void this.mirar();
      return { bien: true, venta };
    }
  }
  private numero(d: Datos | null): string {
    return numeroLibre(d ?? { v: 1, stock: {}, ventas: this.g.compras, movimientos: [] }, "web", this.reloj());
  }
  private anota(c: Compra): void {
    this.pon({
      compras: [c, ...this.g.compras.filter((x) => x.numero !== c.numero || x.de !== c.de)].slice(0, COMPRAS),
    });
  }
}
