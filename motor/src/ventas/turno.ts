import { create, type StoreApi, type UseBoundStore } from "zustand";
import { cuantos, type Linea, soles, total, unidades } from "../dinero";
import type { Pago } from "../pagos";
import { enlacePedido } from "../codigo";
import { type Caja, conQue, importe } from "./caja";
import { COMO, formaDePago, medio } from "./compra";
import { aDomicilio, hay, numeroLibre, type Venta } from "./libro";
import { TRAE } from "./recojo";
import { porAtender } from "./resumen";

/** Lo que alguien pregunta sin saber qué llevar. Quien atiende responde eligiendo un producto. */
export interface Consejo {
  pide: string;
  /** por qué ese producto no le sirve, dicho por el cliente; null: sí le sirve */ peros(id: string): string | null;
}
export interface Visita<Q extends string = string> {
  quien: Q;
  nombre: string;
  /** trae: lo deja en el mostrador · consejo: pregunta qué llevar · recoge: ya lo pidió por la web · app: lo escaneó y pagó con la app, y muestra su código */ a:
    "trae" | "consejo" | "recoge" | "app";
  trae: Linea[];
  pago: Pago;
  /** lo que da en efectivo */ da: number;
  consejo?: Consejo;
  pedido?: string;
}
export type FaseTurno = "nadie" | "viene" | "atiende" | "seva";
export interface EstadoTurno<Q extends string = string> {
  activo: boolean;
  fase: FaseTurno;
  visita: Visita<Q> | null;
  /** lo último que dijo */ dice: string;
  atendidos: number;
  vendido: number;
}
/** Lo que la tienda 3D hace con cada cliente. */
export interface Escenario<Q extends string> {
  /** quiénes pueden venir ahora mismo */ clientes(): Q[];
  llamar(q: Q, llego: () => void): void;
  despedir(q: Q): void;
  /** lo que deja sobre el mostrador; null: lo recoge y se lo lleva */ mostrar(L: readonly Linea[] | null): void;
  pasados(L: readonly Linea[]): void;
  /** enseña su celular, o lo guarda */ muestra?(q: Q, si: boolean): void;
  decir(q: Q, texto: string): void;
  suena(que: "pasa" | "no" | "cobra"): void;
}
interface Opciones<Q extends string> {
  nombres: Record<Q, string>;
  consejos: readonly Consejo[];
  /** lo que un cliente puede traer hasta el mostrador */ trae(id: string): boolean;
  /** si tiene sentido que alguien lleve todo eso a la vez */ juntos?(L: readonly Linea[]): boolean;
  azar?: () => number;
  /** para las pruebas */ espera?: (f: () => void, ms: number) => unknown;
}
const MEDIO: Record<Pago, string> = {
  yape: "con Yape",
  plin: "con Plin",
  tarjeta: "con tarjeta",
  banco: "por transferencia",
  recibir: "en efectivo",
};

/** El turno en la caja: llegan clientes de uno en uno, y cada quien paga lo que trae, pide consejo o recoge lo que pidió por la web. */
export class Turno<Q extends string = string> {
  readonly use: UseBoundStore<StoreApi<EstadoTurno<Q>>> = create<EstadoTurno<Q>>()(() => ({
    activo: false,
    fase: "nadie",
    visita: null,
    dice: "",
    atendidos: 0,
    vendido: 0,
  }));
  private e: Escenario<Q> | null = null;
  /** cambia al empezar y al parar: lo programado antes ya no vale */ private vez = 0;
  private sueltas: (() => void)[] = [];
  private ultimo: Q | null = null;
  private van = 0;
  private listo = false;
  private readonly vistos = new Set<string>();
  constructor(
    readonly caja: Caja,
    private readonly op: Opciones<Q>,
  ) {}
  private azar(): number {
    return (this.op.azar ?? Math.random)();
  }
  private uno<X>(L: readonly X[]): X | undefined {
    return L[Math.min(L.length - 1, Math.floor(this.azar() * L.length))];
  }
  private luego(s: number, f: () => void): void {
    const v = this.vez;
    (this.op.espera ?? setTimeout)(() => v === this.vez && f(), s * 1000);
  }
  private precio = (id: string): number => this.caja.libro.catalogo.get(id)?.precio ?? 0;
  private nombre = (id: string): string => this.caja.libro.catalogo.get(id)?.nombre ?? id;

  empezar(e: Escenario<Q>): void {
    this.parar();
    this.e = e;
    this.van = 0;
    this.use.setState({ activo: true, fase: "nadie", visita: null, dice: "", atendidos: 0, vendido: 0 });
    this.caja.limpiar();
    Object.assign(this.caja.reglas, {
      admite: (id: string) => this.admite(id),
      revisa: () => this.revisa(),
      alCobrar: (v: Venta) => this.cobrado(v),
    });
    let antes = this.caja.use.getState().lineas;
    this.sueltas = [
      this.caja.use.subscribe((s) => {
        if (s.lineas === antes) return;
        const mas = unidades(s.lineas) > unidades(antes);
        antes = s.lineas;
        this.alPasar(mas);
      }),
      this.caja.use.subscribe((s, a) => {
        if (s.revisa !== a.revisa) this.alComprobar(!!s.revisa && unidades(s.revisa.vistos) > unidades(a.revisa?.vistos ?? []));
      }),
      this.caja.libro.oir(() => this.alLibro()),
    ];
    this.luego(1.1, () => this.siguiente());
  }
  parar(): void {
    this.vez++;
    for (const f of this.sueltas) f();
    this.sueltas = [];
    this.caja.reglas = {};
    const { visita, fase } = this.use.getState();
    if (visita) this.e?.despedir(visita.quien);
    // el pedido de alguien inventado no se queda esperando para siempre
    if (visita?.a === "app" && visita.pedido && fase !== "seva") void this.caja.libro.hacer({ t: "anular", numero: visita.pedido });
    if (this.e) this.caja.limpiar();
    this.e = null;
    this.use.setState({ activo: false, fase: "nadie", visita: null, dice: "" });
  }
  private di(texto: string): void {
    const { visita } = this.use.getState();
    this.use.setState({ dice: texto });
    if (visita) this.e?.decir(visita.quien, texto);
  }
  /** Que lo repita, por si no se alcanzó a leer. */
  repetir(): void {
    const { dice, fase } = this.use.getState();
    if (dice && fase === "atiende") this.di(dice);
  }

  /** Lee con el lector el código que le muestra su cliente. */
  leer(): void {
    const { visita: v, fase } = this.use.getState();
    if (v?.a !== "app" || !v.pedido || fase !== "atiende" || this.caja.use.getState().revisa) return;
    this.caja.escanear(enlacePedido(this.caja.tienda, v.pedido));
    this.e?.suena("pasa");
    this.e?.muestra?.(v.quien, false);
  }
  /** Si toca leer el código de quien está delante. */
  get porLeer(): boolean {
    const { visita: v, fase } = this.use.getState();
    return fase === "atiende" && v?.a === "app" && !this.caja.use.getState().revisa;
  }
  /** Qué le toca hacer ahora a quien atiende. */
  toca(): string {
    const { visita: v, fase, atendidos } = this.use.getState(),
      { lineas, pago, recibido, revisa } = this.caja.use.getState();
    if (fase === "seva") return v?.a === "recoge" || v?.a === "app" ? "Pedido entregado." : "Venta cobrada.";
    if (!v) return atendidos ? "Enseguida viene alguien más." : "Enseguida viene alguien.";
    if (fase === "viene") return `${v.nombre} viene a la caja.`;
    if (v.a === "recoge") return `Abre «Pedidos», busca el ${v.pedido} y entrégalo.`;
    if (v.a === "app")
      return !revisa
        ? "Ya pagó con la app. Lee el código de su celular."
        : v.trae.some((l) => cuantos(revisa.vistos, l.id) < l.n)
          ? "Toca cada producto que trae para comprobarlo."
          : "Coincide con su pedido. Ya puedes entregarlo.";
    if (!v.trae.length) return "Elige en la lista qué recomendarle.";
    if (v.trae.some((l) => cuantos(lineas, l.id) < l.n)) return "Toca lo que trae para pasarlo por la caja.";
    if (!pago) return "Marca cómo paga.";
    if (pago === "recibir" && importe(recibido) === null) return "Anota con cuánto te paga.";
    return "Ya puedes cobrar.";
  }
  /** Quién viene ahora y a qué. */
  private siguiente(): void {
    const { e } = this;
    if (!e) return;
    const L = e.clientes(),
      M = L.filter((q) => q !== this.ultimo),
      quien = this.uno(M.length ? M : L);
    if (!quien) {
      this.luego(1.2, () => this.siguiente());
      return;
    }
    const visita = this.arma(quien);
    this.ultimo = quien;
    this.van++;
    this.listo = false;
    this.use.setState({ visita, fase: "viene", dice: "" });
    const v = this.vez;
    e.llamar(quien, () => v === this.vez && this.llego());
  }
  arma(quien: Q): Visita<Q> {
    const { libro } = this.caja,
      d = libro.ver(),
      nombre = this.op.nombres[quien],
      base = { quien, nombre, trae: [] as Linea[], pago: "yape" as Pago, da: 0 },
      porRecoger = porAtender(d).filter((v) => v.canal === "web" && v.nota !== TRAE && !aDomicilio(v) && !this.vistos.has(v.numero)),
      suyo = porRecoger.find((v) => !v.ejemplo) ?? (this.van % 4 === 3 ? porRecoger[0] : undefined);
    if (suyo) {
      this.vistos.add(suyo.numero);
      return { ...base, a: "recoge", pedido: suyo.numero };
    }
    const vale = [...libro.catalogo.keys()].filter((id) => this.op.trae(id) && hay(d, id) > 0),
      paga = (t: number): Pick<Visita, "pago" | "da"> => formaDePago(t, () => this.azar());
    if (this.van % 3 === 2) {
      const L = this.op.consejos.filter((c) => vale.some((id) => !c.peros(id))),
        consejo = this.uno(L);
      if (consejo) return { ...base, a: "consejo", consejo, ...paga(0) };
    }
    const trae: Linea[] = [],
      van = (id: string, n: number): boolean => this.op.juntos?.([...trae, { id, n }]) ?? true;
    for (let k = 1 + Math.floor(this.azar() * 3); k > 0; k--) {
      const id = this.uno(vale.filter((x) => !cuantos(trae, x) && van(x, 1)));
      if (!id) break;
      trae.push({ id, n: !trae.length && this.azar() < 0.4 && hay(d, id) > 1 && van(id, 2) ? 2 : 1 });
    }
    const t = total(trae, this.precio),
      p = paga(t);
    // de cada cinco, uno llega con todo escaneado y pagado desde su celular
    if (this.van % 5 === 1 && trae.length) return { ...base, a: "app", trae, pago: p.pago === "recibir" ? medio("yape", t) : p.pago };
    return { ...base, a: "trae", trae, ...p };
  }
  private llego(): void {
    const { visita: v } = this.use.getState();
    if (!v || !this.e) return;
    this.use.setState({ fase: "atiende" });
    if (this.caja.use.getState().hecha) this.caja.limpiar();
    this.caja.pon({ cliente: v.nombre });
    if (v.a === "app") {
      void this.conLaApp(v);
      return;
    }
    if (v.a === "recoge") {
      const p = this.caja.libro.ver().ventas.find((x) => x.numero === v.pedido);
      this.di(
        // de un pedido hecho en otro equipo no se sabe el nombre
        p?.cliente === "Pedido web"
          ? `Buenas, vengo por el pedido ${v.pedido}. Lo hice desde el celular.`
          : `Buenas, vengo por el pedido ${v.pedido}, a nombre de ${p?.cliente ?? v.nombre}.`,
      );
      return;
    }
    this.caja.ir("cobrar");
    if (v.a === "consejo") {
      this.caja.ver("productos");
      this.di(v.consejo!.pide);
      return;
    }
    this.caja.ver("cuenta");
    this.e.mostrar(v.trae);
    this.di(unidades(v.trae) > 1 ? "Buenas. Me llevo todo esto." : "Buenas. Me llevo esto.");
  }

  /** Su pedido entra al sistema como el de cualquier celular: por la web, ya pagado. */
  private async conLaApp(v: Visita<Q>): Promise<void> {
    const { libro } = this.caja,
      numero = numeroLibre(libro.ver(), "web", Date.now()),
      vez = this.vez,
      r = await libro.hacer({ t: "vender", pedido: { numero, canal: "web", cliente: v.nombre, renglones: v.trae, pago: v.pago, nota: TRAE } });
    if (r.bien) await libro.hacer({ t: "avanzar", numero, de: "por-preparar" });
    if (vez !== this.vez) {
      if (r.bien) void libro.hacer({ t: "anular", numero });
      return;
    }
    if (!r.bien) {
      this.termina("Uy, no me alcanzó a pasar el pedido. Vuelvo luego.");
      return;
    }
    this.use.setState({ visita: { ...v, pedido: numero } });
    this.e?.mostrar(v.trae);
    this.e?.muestra?.(v.quien, true);
    this.di("Buenas. Lo escaneé y lo pagué con la app: este es mi código.");
  }
  private alComprobar(mas: boolean): void {
    const { visita: v, fase } = this.use.getState(),
      { revisa } = this.caja.use.getState();
    if (v?.a !== "app" || fase !== "atiende") return;
    this.e?.pasados(revisa?.vistos ?? []);
    if (mas) this.e?.suena("pasa");
  }
  /** ¿Va ese producto en la cuenta de quien está delante? */
  private admite(id: string): string {
    const { visita: v, fase } = this.use.getState();
    if (!v || fase !== "atiende") return "Espera a que llegue el siguiente cliente.";
    if (v.a === "recoge") return `${v.nombre} viene a recoger un pedido. Entrégalo en «Pedidos».`;
    if (v.a === "consejo" && !v.trae.length) {
      const pero = v.consejo!.peros(id);
      if (pero) {
        this.e?.suena("no");
        this.di(pero);
        return pero;
      }
      const trae = [{ id, n: 1 }],
        t = total(trae, this.precio);
      this.use.setState({
        visita: { ...v, trae, pago: medio(v.pago, t), da: conQue(t).at(1) ?? t },
      });
      this.e?.mostrar(trae);
      return "";
    }
    const { lineas, revisa } = this.caja.use.getState();
    if (v.a === "app" && (!revisa || revisa.numero !== v.pedido))
      return `${v.nombre} ya pagó con la app. Lee primero su código.`;
    if (cuantos(v.a === "app" ? revisa!.vistos : lineas, id) >= cuantos(v.trae, id)) {
      this.e?.suena("no");
      return cuantos(v.trae, id)
        ? `Ya pasaste todo lo que trae de ${this.nombre(id)}.`
        : `${v.nombre} no lleva ${this.nombre(id)}.`;
    }
    return "";
  }
  private alPasar(mas: boolean): void {
    const { visita: v, fase } = this.use.getState(),
      { lineas } = this.caja.use.getState();
    if (!v || fase !== "atiende") return;
    this.e?.pasados(lineas);
    if (mas) this.e?.suena("pasa");
    const listo = v.trae.length > 0 && v.trae.every((l) => cuantos(lineas, l.id) === l.n);
    if (listo && !this.listo) {
      this.caja.tocaCobrar();
      this.di(
        (v.a === "consejo" ? "Perfecto, eso me llevo. " : "") +
          (v.pago === "recibir" ? `Pago en efectivo. Toma ${soles(v.da)}.` : COMO[v.pago]),
      );
    }
    this.listo = listo;
  }
  /** Lo que falta para poder cobrarle bien. */
  private revisa(): string {
    const { visita: v, fase } = this.use.getState(),
      { lineas, pago, recibido } = this.caja.use.getState();
    if (!v || fase !== "atiende") return "Espera a que llegue el siguiente cliente.";
    const falta = v.trae.find((l) => cuantos(lineas, l.id) < l.n);
    if (v.a === "app") return `${v.nombre} ya pagó con la app. Entrégalo en «Pedidos».`;
    if (falta) return `Te falta pasar ${this.nombre(falta.id)}.`;
    if (pago && pago !== v.pago) return `${v.nombre} quiere pagar ${MEDIO[v.pago]}.`;
    if (pago === "recibir" && importe(recibido) !== v.da) return `${v.nombre} te dio ${soles(v.da)}.`;
    return "";
  }
  private cobrado(venta: Venta): void {
    const s = this.use.getState();
    this.use.setState({
      atendidos: s.atendidos + 1,
      vendido: Math.round((s.vendido + venta.total) * 100) / 100,
    });
    this.e?.suena("cobra");
    this.termina(this.uno(["¡Gracias! Que te vaya bien.", "Gracias, hasta luego.", "¡Muchas gracias!"])!);
  }
  /** Un pedido de la web que se entrega, aquí o en otra pestaña. */
  private alLibro(): void {
    const { visita: v, fase } = this.use.getState();
    if ((v?.a !== "recoge" && v?.a !== "app") || !v.pedido || fase !== "atiende") return;
    const p = this.caja.libro.ver().ventas.find((x) => x.numero === v.pedido);
    if (p?.estado === "entregada") {
      if (v.a === "recoge") this.e?.mostrar(p.renglones.map(({ id, n }) => ({ id, n: Math.min(n, 2) })).slice(0, 3));
      this.cobrado(p);
    } else if (!p || p.estado === "anulada") this.termina("Bueno, será otro día. Gracias.");
  }
  private termina(adios: string): void {
    const { visita: v } = this.use.getState();
    if (!v) return;
    this.use.setState({ fase: "seva" });
    if (v.a === "app") {
      this.e?.muestra?.(v.quien, false);
      this.caja.use.setState({ revisa: null });
    }
    this.di(adios);
    this.luego(v.a === "recoge" ? 1.5 : 0.7, () => this.e?.mostrar(null));
    this.luego(2, () => {
      this.e?.despedir(v.quien);
      this.use.setState({ fase: "nadie", visita: null, dice: "" });
    });
    this.luego(3.4, () => this.siguiente());
  }
}
