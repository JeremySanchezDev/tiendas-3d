import { create, type StoreApi, type UseBoundStore } from "zustand";
import { PAGOS } from "../pagos";
import { type Libro, LibroLocal } from "./guardado";
import type { Articulo, Datos, Orden, Venta } from "./libro";

/**
 * El mismo libro, también en la base de datos de la tienda. Primero se guarda aquí y después viaja: la pantalla nunca espera a la red, y sin conexión
 * todo sigue y se envía al volver. Lo usan igual la web y la app del celular, así que nada de aquí puede dar por hecho que hay una página.
 */

/** aqui: todavía no hay nada que subir. */
export type Estado = "aqui" | "guardando" | "al-dia" | "sin-red";
export interface Nube {
  use: UseBoundStore<StoreApi<{ estado: Estado; compartida: boolean }>>;
  /** Mira cada tanto si otro equipo vendió, mientras la página esté a la vista. Devuelve cómo dejar de mirar. */
  seguir(): () => void;
  /** La clave de esta caja, ya guardada en la base, para abrirla en otro equipo. null: no hay conexión. */
  compartir(): Promise<string | null>;
  /** La clave que se da a los clientes: con ella se ve lo que queda y se pide, pero no se abre la caja. null: no hay conexión. */
  paraClientes(): Promise<string | null>;
  /** Cambia el libro de este navegador por el de esa caja. */
  entrar(clave: string): Promise<"bien" | "no-hay" | "sin-red">;
  /** Termina de enviar lo pendiente y trae lo nuevo. */
  sincronizar(): Promise<void>;
}
interface Envio {
  id: string;
  cuando: number;
  orden: Orden;
}
interface Ficha {
  clave: string;
  /** la última versión que se tiene. 0: la base aún no la conoce */ version: number;
  cola: Envio[];
  /** cambió todo el libro: se sube entero */ entero: boolean;
  /** distingue un reinicio hecho mientras ya se estaba subiendo el libro */ marca?: string;
  /** hay otro equipo con esta caja */ compartida: boolean;
}
export const FORMA = /^[\w-]{32,64}$/;
const TANDA = 20,
  /** después de una orden, por si vienen más */ RESPIRO = 900,
  CADA = 15_000,
  ESPERAS = [4_000, 15_000, 60_000, 300_000];
export const suelto = (bytes: number): string =>
  btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(bytes))))
    .replaceAll("+", "-")
    .replaceAll("/", "_")
    .replaceAll("=", "");

const deQuienVisita = (v: { canal: string; ejemplo?: true }): boolean => v.canal === "web" && !v.ejemplo;
/** Lo que la persona escribió al comprar (su nombre, su dirección, su nota y cómo paga) no sale del navegador. */
export function sinPersona(o: Orden): Orden {
  if (o.t !== "vender" || !deQuienVisita(o.pedido)) return o;
  const { destino, nota: _n, detalle: _p, ...resto } = o.pedido;
  return { t: "vender", pedido: { ...resto, cliente: "Pedido web", ...(destino ? { domicilio: true } : {}) } };
}
export const libroSinPersona = (d: Datos): Datos => ({
  ...d,
  ventas: d.ventas.map((v) => {
    if (!deQuienVisita(v)) return v;
    const { destino, nota: _n, ...resto } = v;
    return {
      ...resto,
      cliente: "Pedido web",
      detalle: PAGOS[v.pago].nombre,
      ...(destino ? { domicilio: true as const } : {}),
    };
  }),
});
/** Lo que llega de la base, con lo que solo este navegador sabe de sus propios pedidos. */
export function conPersona(llega: Datos, aqui: Datos): Datos {
  const mias = new Map(aqui.ventas.filter(deQuienVisita).map((v) => [v.numero, v]));
  return {
    ...llega,
    ventas: llega.ventas.map((v): Venta => {
      const m = mias.get(v.numero);
      if (!m) return v;
      return {
        ...v,
        cliente: m.cliente,
        ...(v.pago === m.pago && v.cobrada === m.cobrada ? { detalle: m.detalle } : {}),
        ...(m.destino ? { destino: m.destino } : {}),
        ...(m.nota ? { nota: m.nota } : {}),
      };
    }),
  };
}

export class LibroEnNube extends LibroLocal implements Libro {
  readonly nube: Nube;
  private reloj_: ReturnType<typeof setTimeout> | undefined;
  private fallos = 0;
  private mirado = 0;
  private readonly ficha_: string;
  private readonly alVolverRed: () => void;
  private readonly alVerPagina: () => void;
  private readonly alCambioFicha: (e: StorageEvent) => void;
  constructor(
    private readonly url: string,
    llave: string,
    articulos: readonly Articulo[],
    private readonly pide: typeof fetch = (...x) => fetch(...x),
    reloj: () => number = Date.now,
  ) {
    super(llave, articulos, reloj);
    this.ficha_ = `${llave}:nube`;
    const f = this.ficha();
    this.nube = {
      use: create(() => ({
        estado: (f.version ? "al-dia" : "aqui") as Estado,
        compartida: f.compartida,
      })),
      seguir: () => this.seguir(),
      compartir: () => this.compartir(),
      paraClientes: () => this.paraClientes(),
      entrar: (c) => this.entrar(c),
      sincronizar: () => this.sincronizar(true),
    };
    this.alGuardar = (o) => {
      const g = this.ficha();
      if (!o) {
        // sin nada en la base no hay nada que cambiar allá
        if (!g.version && !g.cola.length) return;
        this.anota({ ...g, cola: [], entero: true, marca: suelto(6) });
      } else this.anota({ ...g, cola: [...g.cola, { id: suelto(12), cuando: Date.now(), orden: sinPersona(o) }] });
      this.luego(RESPIRO);
    };
    this.alVolverRed = () => {
      this.fallos = 0;
      this.luego(0);
    };
    this.alVerPagina = () => {
      if (this.aLaVista() && this.ficha().version && Date.now() - this.mirado > CADA) void this.sincronizar(true);
    };
    this.alCambioFicha = (e) => {
      if (e.key !== this.ficha_ && e.key !== null) return;
      const actual = this.ficha();
      if (actual.compartida !== this.nube.use.getState().compartida)
        this.nube.use.setState({ compartida: actual.compartida });
    };
    globalThis.addEventListener?.("online", this.alVolverRed);
    globalThis.addEventListener?.("storage", this.alCambioFicha);
    globalThis.document?.addEventListener("visibilitychange", this.alVerPagina);
    if (f.version || f.cola.length) this.luego(2500, true);
  }
  override destruir(): void {
    clearTimeout(this.reloj_);
    globalThis.removeEventListener?.("online", this.alVolverRed);
    globalThis.removeEventListener?.("storage", this.alCambioFicha);
    globalThis.document?.removeEventListener("visibilitychange", this.alVerPagina);
    super.destruir();
  }
  private aLaVista(): boolean {
    return !globalThis.document?.hidden;
  }
  private sinGuardar: Ficha | null = null;
  private ficha(): Ficha {
    try {
      const x = JSON.parse(localStorage.getItem(this.ficha_) ?? "null") as Ficha | null;
      if (x && FORMA.test(x.clave) && Number.isInteger(x.version) && Array.isArray(x.cola))
        return {
          clave: x.clave,
          version: x.version,
          cola: x.cola,
          entero: !!x.entero,
          ...(typeof x.marca === "string" ? { marca: x.marca } : {}),
          compartida: !!x.compartida,
        };
    } catch {
      /* navegación privada: la caja vive mientras la página siga abierta */
    }
    return (this.sinGuardar ??= { clave: suelto(32), version: 0, cola: [], entero: false, compartida: false });
  }
  private anota(f: Ficha): void {
    this.sinGuardar = f;
    try {
      localStorage.setItem(this.ficha_, JSON.stringify(f));
    } catch {
      /* igual */
    }
    if (f.compartida !== this.nube.use.getState().compartida) this.nube.use.setState({ compartida: f.compartida });
  }
  private di(estado: Estado): void {
    if (this.nube.use.getState().estado !== estado) this.nube.use.setState({ estado });
  }
  private luego(ms: number, trae = false): void {
    clearTimeout(this.reloj_);
    this.reloj_ = setTimeout(() => void this.sincronizar(trae), ms);
  }
  private manda(ruta: string, metodo: string, clave: string, cuerpo?: unknown): Promise<Response> {
    return this.pide(`${this.url}${ruta}`, {
      method: metodo,
      headers: {
        authorization: `Bearer ${clave}`,
        ...(cuerpo === undefined ? {} : { "content-type": "application/json" }),
      },
      ...(cuerpo === undefined ? {} : { body: JSON.stringify(cuerpo) }),
      signal: AbortSignal.timeout(12_000),
    });
  }
  /** De a una por vez, también entre pestañas: dos no mandan la misma cola. */
  private turno<X>(f: () => Promise<X>): Promise<X> {
    const L = globalThis.navigator?.locks;
    if (L) return L.request(this.ficha_, f) as Promise<X>;
    const va = this.cadena.then(f);
    this.cadena = va.catch(() => undefined);
    return va;
  }
  private cadena: Promise<unknown> = Promise.resolve();
  /** @param trae pregunta también si hay algo nuevo, aunque no haya nada que enviar */
  async sincronizar(trae = false): Promise<void> {
    clearTimeout(this.reloj_);
    try {
      const termino = await this.turno(() => this.pasa(trae));
      this.fallos = 0;
      if (!termino) this.luego(0, trae);
      else if (this.ficha().version) this.di("al-dia");
    } catch {
      this.di("sin-red");
      this.luego(ESPERAS[Math.min(this.fallos++, ESPERAS.length - 1)]!, trae);
    }
  }
  private async pasa(trae: boolean): Promise<boolean> {
    let ver = trae,
      todo = false;
    for (let vuelta = 0; vuelta < 40; vuelta++) {
      const f = this.ficha();
      if (f.version ? f.entero : f.cola.length) {
        await this.subir();
        ver = false; // lo que hay allá es lo de aquí
        continue;
      }
      if (f.cola.length) {
        this.di("guardando");
        const van = f.cola.slice(0, TANDA),
          r = await this.manda("/ordenes", "POST", f.clave, { ordenes: van });
        if (r.status === 404 || r.status === 400) {
          // la base ya no la tiene, o no entiende lo que se le manda: se sube el libro entero
          this.anota({ ...this.ficha(), version: 0 });
          await this.subir();
          continue;
        }
        if (!r.ok) throw new Error(String(r.status));
        const { version, rechazadas } = (await r.json()) as { version: number; rechazadas: unknown[] },
          idas = new Set(van.map((x) => x.id)),
          g = this.ficha();
        // si alguien más escribió, o algo no se pudo, lo que vale es lo de la base
        if (rechazadas.length) todo = true;
        if (todo || version > f.version + 1) ver = true;
        this.anota({
          ...g,
          version: ver ? Math.min(g.version, f.version) : version,
          cola: g.cola.filter((x) => !idas.has(x.id)),
        });
        continue;
      }
      if (!ver || !f.version) return true;
      const llego = await this.traer(f.clave, todo ? -1 : f.version);
      if (llego === "no-hay") {
        this.anota({ ...this.ficha(), version: 0 });
        await this.subir();
        return true;
      }
      if (llego === "bien") return true; // si entró una orden mientras tanto, otra vuelta la envía primero
    }
    return false;
  }
  /** El libro entero, con todo lo pendiente ya dentro. */
  private async subir(): Promise<void> {
    this.di("guardando");
    let cuerpo: Datos | null = null,
      f = this.ficha();
    // la copia y la cola se leen en el mismo instante: ninguna orden cuenta dos veces ni se pierde
    await this.cambiar((d) => {
      cuerpo = libroSinPersona(d);
      f = this.ficha();
      return null;
    });
    const idas = new Set(f.cola.map((x) => x.id)),
      r = await this.manda("/caja", "PUT", f.clave, cuerpo);
    if (!r.ok) throw new Error(String(r.status));
    const { version } = (await r.json()) as { version: number };
    await this.cambiar(() => {
      const g = this.ficha(),
        cambioEntero = g.entero && g.marca !== f.marca;
      this.anota({
        ...g,
        version,
        entero: cambioEntero,
        cola: g.cola.filter((x) => !idas.has(x.id)),
      });
      return null;
    });
  }
  private async traer(clave: string, desde: number): Promise<"bien" | "no-hay" | "otra-vez"> {
    this.mirado = Date.now();
    const r = await this.manda(`/caja?desde=${desde}`, "GET", clave);
    if (r.status === 404) return "no-hay";
    if (!r.ok) throw new Error(String(r.status));
    const { version, datos } = (await r.json()) as { version: number; datos?: Datos };
    if (!datos) return "bien";
    let vale = true;
    await this.cambiar((d) => {
      const g = this.ficha();
      vale = !g.cola.length && !g.entero;
      if (!vale) return null;
      this.anota({ ...g, version });
      return conPersona(this.entiende(datos), d);
    });
    return vale ? "bien" : "otra-vez";
  }
  private async compartir(): Promise<string | null> {
    try {
      await this.turno(async () => {
        if (!this.ficha().version) await this.subir();
        await this.pasa(true);
      });
      this.anota({ ...this.ficha(), compartida: true });
      this.di("al-dia");
      return this.ficha().clave;
    } catch {
      this.di("sin-red");
      return null;
    }
  }
  private async paraClientes(): Promise<string | null> {
    const clave = await this.compartir(); // desde aquí conviene mirar seguido: los pedidos llegan de otros equipos
    if (!clave) return null;
    try {
      const r = await this.manda("/caja/vitrina", "POST", clave);
      return r.ok ? ((await r.json()) as { vitrina: string }).vitrina : null;
    } catch {
      return null;
    }
  }
  private entrar(clave: string): Promise<"bien" | "no-hay" | "sin-red"> {
    return this.turno(async () => {
      if (!FORMA.test(clave)) return "no-hay";
      try {
        const r = await this.manda("/caja", "GET", clave);
        if (r.status === 404) return "no-hay";
        if (!r.ok) return "sin-red";
        const { version, datos } = (await r.json()) as { version: number; datos: Datos };
        await this.cambiar(() => {
          this.anota({ clave, version, cola: [], entero: false, compartida: true });
          return this.entiende(datos);
        });
        this.di("al-dia");
        return "bien";
      } catch {
        return "sin-red";
      }
    });
  }
  private seguir(): () => void {
    const mira = (): void => {
      const f = this.ficha();
      if (f.version && f.compartida && this.aLaVista()) void this.sincronizar(true);
    };
    mira();
    const t = setInterval(mira, CADA);
    return () => clearInterval(t);
  }
}
