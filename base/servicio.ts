import { total } from "@motor/dinero";
import { PAGOS } from "@motor/pagos";
import {
  aDomicilio,
  type Articulo,
  cumplir,
  type Datos,
  leer,
  type Motivo,
  type Movimiento,
  type Orden,
  type Pedido,
  recienLlegados,
  type Renglon,
  type Venta,
} from "@motor/ventas/libro";
import type { Paso } from "@motor/ventas/vitrina";

/** Lo que se usa de D1. */
export interface Consulta {
  bind(...x: unknown[]): Consulta;
  all<T>(): Promise<{ results: T[] }>;
  first<T>(): Promise<T | null>;
}
export interface Base {
  prepare(sql: string): Consulta;
  /** todas o ninguna, en una sola transacción */ batch(c: Consulta[]): Promise<{ results: unknown[] }[]>;
}
interface Freno {
  limit(o: { key: string }): Promise<{ success: boolean }>;
}
export interface Entorno {
  BASE: Base;
  ORIGENES: string;
  FRENO?: Freno;
}
/** Una orden tal como llega del navegador. */
export interface Envio {
  id: string;
  cuando: number;
  orden: Orden;
}

const ENVIO = /^[\w-]{8,40}$/,
  DE_WEB = /^R\d{4}-[A-Z]{3}$/,
  DIA = 864e5,
  /** una caja que nadie abre en este tiempo se borra sola */ OLVIDO = 60 * DIA,
  /** más cajas que estas no caben en el plan gratis: se van las que llevan más sin abrirse */ CAJAS = 1500,
  VENTAS = 400,
  MOVIMIENTOS = 600,
  TANDA = 20,
  PESO = 400_000,
  /** tope razonable en soles para evitar desbordamientos de entero de 64 bits en SQLite */ MAX_IMPORTE = 1_000_000,
  /** año 2100 en ms */ MAX_CUANDO = 4_102_444_800_000,
  /** por cada versión, sitio para estos movimientos */ HUECO = 1000,
  MOTIVOS: readonly Motivo[] = ["venta", "anulacion", "compra", "cosecha", "merma"];
const cent = (s: number): number => Math.round(s * 100);
const montoValido = (x: unknown): x is number => typeof x === "number" && Number.isFinite(x) && x >= 0 && x <= MAX_IMPORTE;
const fechaValida = (x: unknown): x is number => typeof x === "number" && Number.isFinite(x) && x >= 0 && x <= MAX_CUANDO;
const esConflictoVersion = (x: unknown): boolean => {
  const m = String((x as Error)?.message);
  return /not null/i.test(m) && /version/i.test(m);
};
const texto = (x: unknown, largo: number): string => String(x ?? "").slice(0, largo);
const cosa = (x: unknown): Record<string, unknown> =>
  x && typeof x === "object" ? (x as Record<string, unknown>) : Object.create(null);

export async function huella(clave: string): Promise<string> {
  const h = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(clave));
  return [...new Uint8Array(h)].map((b) => b.toString(16).padStart(2, "0")).join("");
}
/** La clave de los clientes sale de la de la caja, y desde ella no se puede volver. */
async function claveDeClientes(clave: string): Promise<string> {
  const h = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(`vitrina:${clave}`));
  return btoa(String.fromCharCode(...new Uint8Array(h)))
    .replaceAll("+", "-")
    .replaceAll("/", "_")
    .replaceAll("=", "");
}
/** Quien compra por la web escribe su nombre: aquí no entra, aunque alguien lo mande. */
const cliente = (canal: string, ejemplo: boolean, nombre: unknown): string =>
  canal === "web" && !ejemplo ? "Pedido web" : texto(nombre, 40).trim() || "Cliente";

/** Solo pasa lo que tiene forma de orden. */
export function ordenDe(x: unknown): Orden | null {
  const o = cosa(x),
    pago = Object.hasOwn(PAGOS, String(o.pago)) ? (o.pago as Venta["pago"]) : undefined;
  if (o.t === "avanzar")
    return {
      t: "avanzar",
      numero: texto(o.numero, 20),
      ...(pago ? { pago } : {}),
      ...(o.de === "por-preparar" || o.de === "lista" ? { de: o.de } : {}),
    };
  if (o.t === "anular") return { t: "anular", numero: texto(o.numero, 20) };
  if (o.t === "mover") {
    const motivo = (["compra", "cosecha", "merma"] as const).find((m) => m === o.motivo);
    return motivo ? { t: "mover", id: texto(o.id, 40), n: Number(o.n), motivo } : null;
  }
  if (o.t !== "vender") return null;
  const p = cosa(o.pedido),
    canal = p.canal === "web" ? "web" : "mostrador",
    numero = texto(p.numero, 20),
    forma = Object.hasOwn(PAGOS, String(p.pago)) ? (p.pago as Venta["pago"]) : null;
  if (!forma || !/^[MR]\d{4}-[A-Z]{3}$/.test(numero) || !Array.isArray(p.renglones) || p.renglones.length > 60)
    return null;
  return {
    t: "vender",
    pedido: {
      numero,
      canal,
      cliente: cliente(canal, false, p.cliente),
      renglones: p.renglones.map((r) => ({ id: texto(cosa(r).id, 40), n: Number(cosa(r).n) })),
      pago: forma,
      ...(Number(p.envio) > 0 && Number(p.envio) < 1000 ? { envio: Number(p.envio) } : {}),
      ...(p.detalle ? { detalle: texto(p.detalle, 60) } : {}),
      ...(montoValido(p.recibido) ? { recibido: p.recibido } : {}),
      ...(p.domicilio === true || p.destino ? { domicilio: true } : {}),
    },
  };
}
/** Un libro entero, como lo manda quien sube el suyo por primera vez. */
function libroDe(crudo: string, C: ReadonlyMap<string, Articulo>): Datos | null {
  const d = leer(crudo, C);
  if (!d) return null;
  const vistos = new Set<string>();
  return {
    v: 1,
    stock: Object.fromEntries(Object.entries(d.stock).map(([id, n]) => [id, Math.min(999, n)])),
    ventas: d.ventas
      .filter((v) => {
        const vale =
          /^[MR]\d{4}-[A-Z]{3}$/.test(v.numero) &&
          !vistos.has(v.numero) &&
          fechaValida(v.cuando) &&
          v.renglones.length <= 60 &&
          v.renglones.every((r) => montoValido(r.precio)) &&
          montoValido(v.total) &&
          (v.envio === undefined || montoValido(v.envio)) &&
          (v.recibido === undefined || montoValido(v.recibido));
        vistos.add(v.numero);
        return vale;
      })
      .slice(0, VENTAS),
    movimientos: d.movimientos
      .filter((m) => fechaValida(m.cuando) && Number.isInteger(m.n) && m.n !== 0 && Math.abs(m.n) <= 999 && MOTIVOS.includes(m.motivo))
      .slice(0, MOVIMIENTOS),
  };
}

interface FilaVenta {
  numero: string;
  cuando: number;
  canal: Venta["canal"];
  cliente: string;
  envio: number;
  total: number;
  pago: Venta["pago"];
  detalle: string;
  cobrada: number;
  recibido: number | null;
  estado: Venta["estado"];
  ejemplo: number;
  domicilio: number;
}
interface FilaRenglon {
  numero: string;
  producto: string;
  n: number;
  precio: number;
}
const COLUMNAS =
  "numero, cuando, canal, cliente, envio, total, pago, detalle, cobrada, recibido, estado, ejemplo, domicilio";
const saleVenta = (v: Venta): object => ({
  numero: v.numero,
  cuando: Math.floor(v.cuando),
  canal: v.canal === "web" ? "web" : "mostrador",
  cliente: cliente(v.canal, v.ejemplo === true, v.cliente),
  envio: Math.max(0, cent(Number(v.envio) || 0)),
  total: cent(v.total),
  pago: v.pago,
  detalle: texto(v.detalle, 60),
  cobrada: v.cobrada ? 1 : 0,
  recibido: Number.isFinite(v.recibido) ? cent(v.recibido!) : null,
  estado: v.estado,
  ejemplo: v.ejemplo ? 1 : 0,
  domicilio: aDomicilio(v) ? 1 : 0,
});
function ventasDe(V: FilaVenta[], R: FilaRenglon[]): Venta[] {
  const de = new Map<string, Renglon[]>();
  for (const r of R) {
    const L = de.get(r.numero) ?? [];
    L.push({ id: r.producto, n: r.n, precio: r.precio / 100 });
    de.set(r.numero, L);
  }
  return V.map((v) => ({
    numero: v.numero,
    cuando: v.cuando,
    canal: v.canal,
    cliente: v.cliente,
    renglones: de.get(v.numero) ?? [],
    envio: v.envio / 100,
    total: v.total / 100,
    pago: v.pago,
    detalle: v.detalle,
    cobrada: v.cobrada === 1,
    ...(v.recibido === null ? {} : { recibido: v.recibido / 100 }),
    estado: v.estado,
    ...(v.ejemplo ? { ejemplo: true as const } : {}),
    ...(v.domicilio ? { domicilio: true as const } : {}),
  }));
}

/** Las sentencias que escriben. Cada tabla se llena de una vez con json_each: una consulta, no una por fila. */
const escribe = {
  stock: (b: Base, caja: number, L: { id: string; n: number }[]): Consulta =>
    b
      .prepare(
        `INSERT INTO existencias (caja, producto, quedan)
         SELECT ?1, value ->> 'id', value ->> 'n' FROM json_each(?2) WHERE true
         ON CONFLICT (caja, producto) DO UPDATE SET quedan = excluded.quedan`,
      )
      .bind(caja, JSON.stringify(L)),
  ventas: (b: Base, caja: number, L: Venta[]): Consulta =>
    b
      .prepare(
        `INSERT INTO ventas (caja, ${COLUMNAS})
         SELECT ?1, ${COLUMNAS.split(", ")
           .map((c) => `value ->> '${c}'`)
           .join(", ")} FROM json_each(?2) WHERE true
         ON CONFLICT (caja, numero) DO UPDATE
         SET estado = excluded.estado, cobrada = excluded.cobrada, pago = excluded.pago, detalle = excluded.detalle`,
      )
      .bind(caja, JSON.stringify(L.map(saleVenta))),
  renglones: (b: Base, caja: number, L: Venta[]): Consulta =>
    b
      .prepare(
        `INSERT INTO renglones (caja, numero, lugar, producto, n, precio)
         SELECT ?1, value ->> 'numero', value ->> 'lugar', value ->> 'producto', value ->> 'n', value ->> 'precio'
         FROM json_each(?2)`,
      )
      .bind(
        caja,
        JSON.stringify(
          L.flatMap((v) =>
            v.renglones.map((r, lugar) => ({
              numero: v.numero,
              lugar,
              producto: r.id,
              n: r.n,
              precio: cent(r.precio),
            })),
          ),
        ),
      ),
  /** M: del más nuevo al más antiguo */
  movimientos: (b: Base, caja: number, version: number, M: Movimiento[]): Consulta =>
    b
      .prepare(
        `INSERT INTO movimientos (caja, orden, cuando, producto, n, motivo, venta)
         SELECT ?1, value ->> 'orden', value ->> 'cuando', value ->> 'id', value ->> 'n', value ->> 'motivo', value ->> 'venta'
         FROM json_each(?2)`,
      )
      .bind(
        caja,
        JSON.stringify(
          M.map((m, i) => ({
            orden: version * HUECO + M.length - 1 - i,
            cuando: Math.floor(m.cuando),
            id: m.id,
            n: m.n,
            motivo: m.motivo,
            venta: m.venta ? texto(m.venta, 20) : null,
          })),
        ),
      ),
};

interface Tanda {
  version: number;
  rechazadas: { id: string; falta: string }[];
  ventas: Venta[];
}
const REPETIDO = "Ese número ya es de otro pedido.";
/** Las cajas de una tienda. No sabe nada de la red. */
export class Cajas {
  constructor(
    private readonly b: Base,
    private readonly catalogo: ReadonlyMap<string, Articulo>,
    private readonly reloj: () => number = Date.now,
  ) {}
  /** Lo que queda de cada cosa; lo que llegó después de crear la caja entra con su primera remesa. */
  private stock(S: { results: unknown[] }): Record<string, number> {
    return {
      ...recienLlegados(this.catalogo),
      ...Object.fromEntries((S.results as { producto: string; quedan: number }[]).map((x) => [x.producto, x.quedan])),
    };
  }
  private busca(h: string): Promise<{ id: number; version: number; usada: number } | null> {
    return this.b.prepare("SELECT id, version, usada FROM cajas WHERE huella = ?1").bind(h).first();
  }
  /** Crea la caja con ese libro, o cambia por él todo lo que tenía. */
  async poner(clave: string, crudo: string): Promise<{ version: number } | null> {
    const d = libroDe(crudo, this.catalogo);
    if (!d) return null;
    const h = await huella(clave),
      hv = await huella(await claveDeClientes(clave));
    for (let intento = 0; ; intento++) {
      const ahora = this.reloj();
      let ya = await this.busca(h);
      if (!ya) {
        await this.b
          .prepare(
            "INSERT OR IGNORE INTO cajas (huella, version, creada, usada, vitrina) VALUES (?1, 0, ?2, ?2, ?3)",
          )
          .bind(h, ahora, hv)
          .all();
        ya = await this.busca(h);
      }
      if (!ya) throw new Error("No se pudo crear la caja.");
      const caja = ya.id,
        version = ya.version + 1,
        borra = ["existencias", "ventas", "movimientos", "cumplidas"].map((t) =>
          this.b.prepare(`DELETE FROM ${t} WHERE caja = ?1`).bind(caja),
        );
      try {
        await this.b.batch([
          this.sube(caja, ya.version, ahora),
          ...(ya.version ? borra : []),
          escribe.stock(
            this.b,
            caja,
            Object.entries(d.stock).map(([id, n]) => ({ id, n })),
          ),
          escribe.ventas(this.b, caja, d.ventas),
          escribe.renglones(this.b, caja, d.ventas),
          escribe.movimientos(this.b, caja, version, d.movimientos),
        ]);
        return { version };
      } catch (x) {
        if (intento >= 3 || !esConflictoVersion(x)) throw x;
      }
    }
  }
  /** Pasa a la versión siguiente solo si nadie se adelantó: si no, version queda nula, la base la rechaza y no se escribe nada de la tanda. */
  private sube(caja: number, desde: number, ahora: number): Consulta {
    return this.b
      .prepare("UPDATE cajas SET version = CASE WHEN version = ?2 THEN version + 1 END, usada = ?3 WHERE id = ?1")
      .bind(caja, desde, ahora);
  }
  /** Actualiza la última lectura solo si pasó más de un día, para no gastar escrituras en cada consulta ni perder cajas de solo lectura. */
  private async tocar(c: { id: number; usada: number }): Promise<void> {
    const ahora = this.reloj();
    if (ahora - c.usada < DIA) return;
    await this.b.prepare("UPDATE cajas SET usada = ?2 WHERE id = ?1 AND usada < ?2").bind(c.id, ahora).all();
  }
  /** El libro entero, o solo la versión si quien pregunta ya tiene la última. */
  async ver(clave: string, desde = -1): Promise<{ version: number; datos?: Datos } | null> {
    const c = await this.busca(await huella(clave));
    if (!c?.version) return null; // 0: se cortó antes de guardar lo primero
    await this.tocar(c);
    if (c.version === desde) return { version: c.version };
    // la versión se lee en la misma transacción que los datos: siempre corresponden
    const [K, S, V, R, M] = await this.b.batch([
      this.b.prepare("SELECT version FROM cajas WHERE id = ?1").bind(c.id),
      this.b.prepare("SELECT producto, quedan FROM existencias WHERE caja = ?1").bind(c.id),
      this.b
        .prepare(`SELECT ${COLUMNAS} FROM ventas WHERE caja = ?1 ORDER BY cuando DESC, numero LIMIT ${VENTAS}`)
        .bind(c.id),
      this.b.prepare("SELECT numero, producto, n, precio FROM renglones WHERE caja = ?1").bind(c.id),
      this.b
        .prepare(
          `SELECT cuando, producto, n, motivo, venta FROM movimientos WHERE caja = ?1 ORDER BY orden DESC LIMIT ${MOVIMIENTOS}`,
        )
        .bind(c.id),
    ]);
    return {
      version: (K!.results[0] as { version: number }).version,
      datos: {
        v: 1,
        stock: this.stock(S!),
        ventas: ventasDe(V!.results as FilaVenta[], R!.results as FilaRenglon[]),
        movimientos: (
          M!.results as { cuando: number; producto: string; n: number; motivo: Motivo; venta: string | null }[]
        ).map((m) => ({
          cuando: m.cuando,
          id: m.producto,
          n: m.n,
          motivo: m.motivo,
          ...(m.venta ? { venta: m.venta } : {}),
        })),
      },
    };
  }
  /** Cumple las órdenes con las mismas reglas que el navegador. Dice cuáles no se pudieron y por qué. */
  async cumplir(
    clave: string,
    E: readonly Envio[],
  ): Promise<{ version: number; rechazadas: { id: string; falta: string }[] } | null> {
    const h = await huella(clave),
      x = await this.insiste(() => this.busca(h), E);
    return x && { version: x.version, rechazadas: x.rechazadas };
  }
  private async insiste(
    cual: () => Promise<{ id: number; version: number } | null>,
    E: readonly Envio[],
    deCliente = false,
  ): Promise<Tanda | null> {
    for (let intento = 0; ; intento++) {
      const c = await cual();
      if (!c?.version) return null;
      try {
        return await this.tanda(c, E, deCliente);
      } catch (x) {
        // otro equipo escribió en medio: se vuelve a leer y se intenta con lo que quedó
        if (intento >= 3 || !esConflictoVersion(x)) throw x;
      }
    }
  }
  private async tanda(c: { id: number; version: number }, E: readonly Envio[], deCliente: boolean): Promise<Tanda> {
    const ahora = this.reloj(),
      numeros = JSON.stringify(
        E.map(({ orden: o }) => (o.t === "vender" ? o.pedido.numero : o.t === "mover" ? null : o.numero)).filter(
          Boolean,
        ),
      ),
      [S, V, R, Y] = await this.b.batch([
        this.b.prepare("SELECT producto, quedan FROM existencias WHERE caja = ?1").bind(c.id),
        this.b
          .prepare(`SELECT ${COLUMNAS} FROM ventas WHERE caja = ?1 AND numero IN (SELECT value FROM json_each(?2))`)
          .bind(c.id, numeros),
        this.b
          .prepare(
            "SELECT numero, producto, n, precio FROM renglones WHERE caja = ?1 AND numero IN (SELECT value FROM json_each(?2))",
          )
          .bind(c.id, numeros),
        this.b
          .prepare("SELECT id FROM cumplidas WHERE caja = ?1 AND id IN (SELECT value FROM json_each(?2))")
          .bind(c.id, JSON.stringify(E.map((e) => e.id))),
      ]),
      ya = new Set((Y!.results as { id: string }[]).map((x) => x.id)),
      antes: Datos = {
        v: 1,
        stock: this.stock(S!),
        ventas: ventasDe(V!.results as FilaVenta[], R!.results as FilaRenglon[]),
        movimientos: [],
      },
      rechazadas: { id: string; falta: string }[] = [],
      hechas: { id: string; cuando: number }[] = [];
    let d = antes;
    for (const e of E) {
      if (ya.has(e.id)) continue;
      ya.add(e.id);
      const { orden: o } = e;
      // dos clientes que no se ven pueden sacar el mismo número: el segundo tiene que pedir otro
      if (deCliente && o.t === "vender" && d.ventas.some((v) => v.numero === o.pedido.numero)) {
        rechazadas.push({ id: e.id, falta: REPETIDO });
        continue;
      }
      // el reloj de quien vende puede ir mal: nada del futuro ni de hace más de un mes
      const cuando = Math.floor(Math.min(ahora, Math.max(ahora - 30 * DIA, Number(e.cuando) || ahora))),
        x = cumplir(d, e.orden, this.catalogo, cuando);
      if (x.d) {
        d = x.d;
        hechas.push({ id: e.id, cuando });
      } else rechazadas.push({ id: e.id, falta: x.r.bien ? "" : x.r.falta });
    }
    if (!hechas.length) return { version: c.version, rechazadas, ventas: d.ventas };
    const de = new Map(antes.ventas.map((v) => [v.numero, v])),
      cambian = d.ventas.filter((v) => de.get(v.numero) !== v),
      nuevas = cambian.filter((v) => !de.has(v.numero)),
      stock = Object.entries(d.stock).filter(([id, n]) => antes.stock[id] !== n),
      version = c.version + 1;
    await this.b.batch([
      this.sube(c.id, c.version, ahora),
      this.b
        .prepare(
          "INSERT INTO cumplidas (caja, id, cuando) SELECT ?1, value ->> 'id', value ->> 'cuando' FROM json_each(?2)",
        )
        .bind(c.id, JSON.stringify(hechas)),
      ...(stock.length
        ? [
            escribe.stock(
              this.b,
              c.id,
              stock.map(([id, n]) => ({ id, n })),
            ),
          ]
        : []),
      ...(cambian.length ? [escribe.ventas(this.b, c.id, cambian)] : []),
      ...(nuevas.length ? [escribe.renglones(this.b, c.id, nuevas)] : []),
      ...(d.movimientos.length ? [escribe.movimientos(this.b, c.id, version, d.movimientos)] : []),
      ...(version % 50 ? [] : this.recorta(c.id)),
    ]);
    return { version, rechazadas, ventas: d.ventas };
  }
  /** De vez en cuando, lo más antiguo se va: aquí caben las cajas de todos. */
  private recorta(caja: number): Consulta[] {
    return [
      this.b
        .prepare(
          `DELETE FROM ventas WHERE caja = ?1 AND numero NOT IN
           (SELECT numero FROM ventas WHERE caja = ?1 ORDER BY cuando DESC, numero LIMIT ${VENTAS})`,
        )
        .bind(caja),
      this.b
        .prepare(
          `DELETE FROM movimientos WHERE caja = ?1 AND orden NOT IN
           (SELECT orden FROM movimientos WHERE caja = ?1 ORDER BY orden DESC LIMIT ${MOVIMIENTOS})`,
        )
        .bind(caja),
      this.b.prepare("DELETE FROM cumplidas WHERE caja = ?1 AND cuando < ?2").bind(caja, this.reloj() - 31 * DIA),
    ];
  }
  /** La clave para los clientes de esa caja, lista para usarse. */
  async paraClientes(clave: string): Promise<{ vitrina: string } | null> {
    const c = await this.busca(await huella(clave));
    if (!c?.version) return null;
    const vitrina = await claveDeClientes(clave);
    await this.b
      .prepare("UPDATE cajas SET vitrina = ?2 WHERE id = ?1 AND vitrina IS NOT ?2")
      .bind(c.id, await huella(vitrina))
      .all();
    return { vitrina };
  }
  private deVitrina(h: string): Promise<{ id: number; version: number; usada: number } | null> {
    return this.b.prepare("SELECT id, version, usada FROM cajas WHERE vitrina = ?1").bind(h).first();
  }
  /** Lo que ve un cliente: cuánto queda, y cómo van los pedidos cuyo número conoce. Nada de lo que se vendió. */
  async mirar(
    vitrina: string,
    desde: number,
    numeros: readonly string[],
  ): Promise<{ version: number; stock?: Record<string, number>; pedidos?: Paso[] } | null> {
    const c = await this.deVitrina(await huella(vitrina));
    if (!c?.version) return null;
    await this.tocar(c);
    if (c.version === desde) return { version: c.version };
    const [K, S, V] = await this.b.batch([
      this.b.prepare("SELECT version FROM cajas WHERE id = ?1").bind(c.id),
      this.b.prepare("SELECT producto, quedan FROM existencias WHERE caja = ?1").bind(c.id),
      this.b
        .prepare(
          `SELECT numero, estado, cobrada, pago, detalle FROM ventas
           WHERE caja = ?1 AND canal = 'web' AND ejemplo = 0 AND numero IN (SELECT value FROM json_each(?2))`,
        )
        .bind(c.id, JSON.stringify(numeros)),
    ]);
    return {
      version: (K!.results[0] as { version: number }).version,
      stock: this.stock(S!),
      pedidos: (V!.results as (Omit<Paso, "cobrada"> & { cobrada: number })[]).map((v) => ({
        ...v,
        cobrada: v.cobrada === 1,
      })),
    };
  }
  /** Un cliente hace su pedido: solo puede eso. */
  async pedir(
    vitrina: string,
    id: string,
    pedido: Pedido,
  ): Promise<{ venta: Venta } | { falta: string; repetido?: true } | null> {
    const h = await huella(vitrina),
      x = await this.insiste(
        () => this.deVitrina(h),
        [{ id, cuando: this.reloj(), orden: { t: "vender", pedido } }],
        true,
      );
    if (!x) return null;
    const [no] = x.rechazadas;
    if (no) return no.falta === REPETIDO ? { falta: no.falta, repetido: true } : { falta: no.falta };
    const venta = x.ventas.find((v) => v.numero === pedido.numero);
    if (!venta) return { falta: "Ese envío ya se usó con otro pedido." };
    return { venta };
  }
  async borrar(clave: string): Promise<void> {
    await this.b.batch([this.b.prepare("DELETE FROM cajas WHERE huella = ?1").bind(await huella(clave))]);
  }
  async olvidar(tope = CAJAS): Promise<void> {
    await this.b.batch([
      /* de a pocas: borrar una caja también gasta escrituras del día; se van primero las que nunca registraron movimientos */
      this.b
        .prepare(
          "DELETE FROM cajas WHERE id IN (SELECT id FROM cajas ORDER BY (version > 1) DESC, usada DESC, id DESC LIMIT 50 OFFSET ?1)",
        )
        .bind(tope),
      this.b
        .prepare("DELETE FROM cajas WHERE id IN (SELECT id FROM cajas WHERE usada < ?1 LIMIT 300)")
        .bind(this.reloj() - OLVIDO),
    ]);
  }
}

/** El servicio de una tienda, por HTTP. La clave viaja en la cabecera, nunca en la dirección. */
export const servicio = (articulos: readonly Articulo[], envio: (suma: number) => number) => {
  const C = new Map(articulos.map((a) => [a.id, a]));
  return {
    async fetch(q: Request, e: Entorno): Promise<Response> {
      // un navegador dice siempre desde qué web pregunta; la app del celular no, y con la clave de su caja le basta
      const origen = q.headers.get("origin"),
        vale = origen === null || e.ORIGENES.split(",").some((o) => o.trim() === origen),
        cabeza: Record<string, string> = {
          "content-type": "application/json; charset=utf-8",
          "cache-control": "no-store",
          "x-content-type-options": "nosniff",
          vary: "origin",
          ...(vale &&
            origen !== null && {
              "access-control-allow-origin": origen,
              "access-control-allow-methods": "GET, PUT, POST, DELETE",
              "access-control-allow-headers": "authorization, content-type",
              "access-control-max-age": "86400",
            }),
        },
        di = (estado: number, o: object): Response =>
          new Response(JSON.stringify(o), { status: estado, headers: cabeza }),
        u = new URL(q.url);
      if (!vale) return di(403, { error: "origen" });
      if (q.method === "OPTIONS") return new Response(null, { status: 204, headers: cabeza });
      const clave = /^Bearer ([\w-]{32,64})$/.exec(q.headers.get("authorization") ?? "")?.[1];
      if (!clave) return di(401, { error: "clave" });
      if (e.FRENO && !(await e.FRENO.limit({ key: q.headers.get("cf-connecting-ip") ?? "?" })).success)
        return di(429, { error: "despacio" });
      const cajas = new Cajas(e.BASE, C);
      try {
        if (u.pathname === "/caja" && q.method === "GET") {
          const desde = u.searchParams.get("desde"),
            r = await cajas.ver(clave, desde === null ? -1 : Number(desde));
          return r ? di(200, r) : di(404, { error: "no hay" });
        }
        if (u.pathname === "/caja" && q.method === "DELETE") {
          await cajas.borrar(clave);
          return di(200, {});
        }
        if (u.pathname === "/caja/vitrina" && q.method === "POST") {
          const r = await cajas.paraClientes(clave);
          return r ? di(200, r) : di(404, { error: "no hay" });
        }
        if (u.pathname === "/vitrina" && q.method === "GET") {
          const L = (u.searchParams.get("pedidos") ?? "").split(",").filter((n) => DE_WEB.test(n)),
            r = await cajas.mirar(clave, Number(u.searchParams.get("desde") ?? -1), L.slice(0, 30));
          return r ? di(200, r) : di(404, { error: "no hay" });
        }
        const pide = u.pathname === "/vitrina" && q.method === "POST",
          guarda = u.pathname === "/caja" && q.method === "PUT",
          ordena = u.pathname === "/ordenes" && q.method === "POST";
        if (!guarda && !ordena && !pide) return di(404, { error: "dirección" });
        const crudo = await q.text();
        if (crudo.length > PESO) return di(413, { error: "largo" });
        if (guarda) {
          const r = await cajas.poner(clave, crudo);
          return r ? di(200, r) : di(400, { error: "datos" });
        }
        let x: Record<string, unknown>;
        try {
          x = cosa(JSON.parse(crudo));
        } catch {
          return di(400, { error: "formato" });
        }
        if (pide) {
          // el precio, el envío y el canal los pone la tienda, no quien pide
          const p = cosa(x.pedido),
            o = ordenDe({
              t: "vender",
              pedido: { numero: p.numero, renglones: p.renglones, pago: p.pago, canal: "web" },
            });
          if (o?.t !== "vender" || !DE_WEB.test(o.pedido.numero) || typeof x.id !== "string" || !ENVIO.test(x.id))
            return di(400, { error: "datos" });
          const suma = total(o.pedido.renglones, (id) => C.get(id)?.precio ?? 0),
            r = await cajas.pedir(clave, x.id, {
              ...o.pedido,
              ...(p.domicilio === true ? { domicilio: true, envio: envio(suma) } : {}),
            });
          return r ? di(200, r) : di(404, { error: "no hay" });
        }
        const L = x.ordenes;
        if (!Array.isArray(L) || !L.length || L.length > TANDA) return di(400, { error: "datos" });
        const E = L.map((z) => {
          const y = cosa(z),
            orden = ordenDe(y.orden);
          return orden && typeof y.id === "string" && ENVIO.test(y.id)
            ? { id: y.id, cuando: Number(y.cuando), orden }
            : null;
        });
        if (E.includes(null)) return di(400, { error: "datos" });
        const r = await cajas.cumplir(clave, E as Envio[]);
        return r ? di(200, r) : di(404, { error: "no hay" });
      } catch (x) {
        console.error((x as Error)?.message);
        return di(503, { error: "base" });
      }
    },
    /** cada noche */
    scheduled: (_: unknown, e: Entorno): Promise<void> => new Cajas(e.BASE, C).olvidar(),
  };
};
