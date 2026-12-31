import { type ReactNode, useEffect, useRef, useState } from "react";
import { enlaceLista, enlacePedido } from "@motor/codigo";
import { cuantos, soles, total, unidades } from "@motor/dinero";
import { impide, type Pago, PAGOS } from "@motor/pagos";
import { DibujoQr } from "@motor/ui/Codigo";
import { hay } from "@motor/ventas/libro";
import { useLibro } from "@motor/ventas/guardado";
import { producto } from "../datos/productos";
import {
  agregarVisto,
  cabe,
  cambiar,
  cancelarPedido,
  elMundo,
  entregarMio,
  guardarCelular,
  llevarCodigo,
  mostrarCodigo,
  type Pantalla,
  pedirConLaApp,
  useTienda,
  verEnCelular,
} from "../tienda";
import { APP, caja, libro } from "../ventas";
import { Raton, Tecla } from "./Accion";
import { Bien, Cerrar } from "./iconos";
import { Cantidad, Quedan, Retrato } from "./piezas";

const precio = (id: string): number => producto(id).precio;

/** La cámara: por el hueco se ve la tienda de verdad, y la escena mueve el recuadro hasta el código que encuentra. */
function Camara() {
  const hueco = useRef<HTMLDivElement>(null),
    visor = useTienda((s) => s.visor),
    id = useTienda((s) => s.visto),
    carro = useTienda((s) => s.carro),
    preso = useTienda((s) => s.raton === "preso"),
    datos = useLibro(libro),
    n = unidades(carro),
    p = id ? producto(id) : null,
    llevas = id ? cuantos(carro, id) : 0,
    lleno = !!id && llevas >= Math.min(hay(datos, id), cabe(id));
  useEffect(() => {
    const m = elMundo();
    if (!m) return;
    m.visor = hueco.current;
    return () => {
      m.visor = null;
    };
  }, []);
  return (
    <>
      <div ref={hueco} className="celular-visor">
        <i className="celular-marca" data-visor={visor} aria-hidden="true" />
        {visor !== "ve" && (
          <p>{visor === "lejos" ? "Acércate un poco más" : p ? "Busca otro código QR" : "Apunta al código QR de una planta"}</p>
        )}
      </div>
      <div className="celular-hoja">
        {p ? (
          <div key={p.id} className="celular-leido" role="status">
            <Retrato id={p.id} ancho={84} />
            <div>
              <h3>{p.nombre}</h3>
              <p>
                <b>{soles(p.precio)}</b> <Quedan id={p.id} />
              </p>
              {llevas > 0 && (
                <p key={llevas} className="celular-llevas">
                  <Bien /> Llevas {llevas}
                </p>
              )}
            </div>
            <button type="button" className="principal" disabled={lleno} onClick={agregarVisto}>
              {preso && !lleno && <Raton />}
              {lleno ? (llevas ? "Llevas todos" : "Agotado") : llevas ? "Agregar otro" : "Agregar"}
            </button>
          </div>
        ) : (
          <p className="celular-ayuda">Cada planta tiene su código junto al precio. Al leerlo verás aquí cuánto cuesta.</p>
        )}
        <button type="button" className="celular-pedido" onClick={() => verEnCelular("pedido")}>
          <span>
            Mi pedido
            <small>{n ? `${n === 1 ? "1 producto" : `${n} productos`}` : "Vacío"}</small>
          </span>
          {n > 0 && <b>{soles(total(carro, precio))}</b>}
          <Tecla k="E" />
        </button>
      </div>
    </>
  );
}
function Pedido() {
  const carro = useTienda((s) => s.carro),
    dentro = useTienda((s) => !!s.chacra),
    mio = useTienda((s) => s.miPedido);
  return (
    <div className="celular-hoja entera">
      <h2>Mi pedido</h2>
      {carro.length ? (
        <>
          <ul className="celular-lista">
            {carro.map(({ id, n }) => (
              <li key={id}>
                <Retrato id={id} ancho={48} />
                <span>
                  {producto(id).nombre}
                  <b>{soles(precio(id) * n)}</b>
                </span>
                <Cantidad n={n} minimo={0} maximo={cabe(id)} cambia={(x) => cambiar(id, x)} de={producto(id).nombre} />
              </li>
            ))}
          </ul>
          <div className="celular-fin">
            <button type="button" className="principal" onClick={() => verEnCelular("pago")}>
              Pagar <span className="importe">{soles(total(carro, precio))}</span>
              <Tecla k="E" />
            </button>
            {!dentro && (
              <button type="button" className="secundario" onClick={() => verEnCelular("camara")}>
                Escanear más
              </button>
            )}
            <button type="button" className="enlace" onClick={() => verEnCelular("real")}>
              Pasarlo a mi celular
            </button>
          </div>
        </>
      ) : (
        <>
          <p className="celular-ayuda">
            {dentro ? "Todavía no llevas nada." : "Todavía no llevas nada. Escanea el código de una planta para empezar."}
          </p>
          <div className="celular-fin">
            {!dentro && (
              <button type="button" className="principal" onClick={() => verEnCelular("camara")}>
                Escanear productos <Tecla k="E" />
              </button>
            )}
            {mio && (
              <button type="button" className="secundario" onClick={() => verEnCelular("codigo")}>
                Ver mi código
              </button>
            )}
            <button type="button" className="enlace" onClick={() => verEnCelular("real")}>
              Usar la app de verdad
            </button>
          </div>
        </>
      )}
    </div>
  );
}
const CON_APP: readonly Pago[] = ["yape", "plin", "tarjeta"];
function PagarConLaApp() {
  const carro = useTienda((s) => s.carro),
    t = total(carro, precio),
    [va, setVa] = useState<Pago | null>(null),
    [falta, setFalta] = useState("");
  const paga = async (p: Pago): Promise<void> => {
    if (va) return;
    setVa(p);
    setFalta("");
    if (p !== "recibir") await new Promise((r) => setTimeout(r, 1100));
    if (useTienda.getState().celular !== "pago") return; // lo guardó antes de confirmar: no se pidió nada
    const no = await pedirConLaApp(p);
    if (no) {
      setVa(null);
      setFalta(no);
    }
  };
  return (
    <div className="celular-hoja entera">
      <h2>¿Cómo pagas?</h2>
      <p className="celular-total">{soles(t)}</p>
      <div className="celular-pagos" aria-busy={!!va}>
        {CON_APP.map((p) => {
          const no = impide(p, t);
          return (
            <button key={p} type="button" disabled={!!no || (!!va && va !== p)} onClick={() => void paga(p)}>
              <b>{PAGOS[p].nombre}</b>
              <small>{va === p ? "Confirmando…" : (no ?? "Pagas ahora")}</small>
            </button>
          );
        })}
        <button type="button" disabled={!!va} onClick={() => void paga("recibir")}>
          <b>En la caja</b>
          <small>Pagas al mostrar tu código</small>
        </button>
      </div>
      {falta && (
        <p className="celular-falta" role="alert">
          {falta}
        </p>
      )}
      <div className="celular-fin">
        <button type="button" className="enlace" disabled={!!va} onClick={() => verEnCelular("pedido")}>
          Volver al pedido
        </button>
        <p className="menor">Pago de práctica: no se cobra nada.</p>
      </div>
    </div>
  );
}
function CodigoDePedido() {
  const numero = useTienda((s) => s.miPedido),
    enCaja = useTienda((s) => s.enCaja),
    lee = useTienda((s) => !!s.revisa),
    v = useLibro(libro).ventas.find((x) => x.numero === numero);
  if (!v) return null;
  return (
    <div className="celular-hoja entera codigo-pedido">
      <h2>Muéstralo en la caja</h2>
      <div className="celular-qr" data-lee={lee}>
        <DibujoQr texto={enlacePedido(caja.tienda, v.numero)} nombre={`Código del pedido ${v.numero}`} />
      </div>
      <p className="celular-numero">{v.numero}</p>
      <p className="celular-estado" data-pagado={v.cobrada}>
        {v.cobrada ? (
          <>
            <Bien /> Pagado con {PAGOS[v.pago].nombre}
          </>
        ) : (
          "Por pagar en la caja"
        )}
        <b>{soles(v.total)}</b>
      </p>
      {!lee && (
        <div className="celular-fin">
          <button type="button" className="principal" onClick={enCaja ? () => void mostrarCodigo() : llevarCodigo}>
            {enCaja ? "Mostrar al cajero" : "Ir a la caja"} <Tecla k="E" />
          </button>
          <button type="button" className="enlace" onClick={() => void cancelarPedido()}>
            Cancelar el pedido
          </button>
        </div>
      )}
    </div>
  );
}
/** El puente con la vida real: la misma lista, en el celular de verdad. */
function DeVerdad() {
  const carro = useTienda((s) => s.carro);
  return (
    <div className="celular-hoja entera">
      <h2>{carro.length ? "Llévatelo en tu celular" : "Esta app existe"}</h2>
      {carro.length ? (
        <>
          <div className="celular-qr">
            <DibujoQr texto={enlaceLista(caja.tienda, carro)} nombre="Código con tu carretilla" />
          </div>
          <p>Escanéalo con la app o con la cámara de tu celular: se abre con esta misma carretilla.</p>
        </>
      ) : (
        <p>Es la app de Raíz Cuadrada para Android. Hace lo mismo que esta, con tu cámara.</p>
      )}
      <ul className="celular-hace">
        <li>Escanea los códigos de esta pantalla o los impresos.</li>
        <li>Haz tu pedido y recógelo aquí con su código.</li>
        <li>Si atiendes tú, cobra y entrega desde el celular.</li>
      </ul>
      <div className="celular-fin">
        <a className="secundario" href={APP}>
          Descargar la app
        </a>
        <button type="button" className="enlace" onClick={() => verEnCelular("pedido")}>
          Volver al pedido
        </button>
      </div>
    </div>
  );
}
const PANTALLAS: Record<Pantalla, () => ReactNode> = {
  camara: Camara,
  pedido: Pedido,
  pago: PagarConLaApp,
  codigo: CodigoDePedido,
  real: DeVerdad,
};
/** El celular de quien visita, con la app de la tienda abierta. */
export function Celular() {
  const cual = useTienda((s) => s.celular),
    lee = useTienda((s) => !!s.revisa);
  if (!cual) return null;
  const P = PANTALLAS[cual];
  return (
    <section className="celular" data-pantalla={cual} data-lee={lee} data-teclado="camina" aria-label="Tu celular">
      <header>
        <b>Raíz Cuadrada</b>
        {!lee && (
          <button type="button" className="redondo" onClick={guardarCelular} aria-label="Guardar el celular">
            <Cerrar />
            <Tecla k="Q" />
          </button>
        )}
      </header>
      <P />
    </section>
  );
}

const DICE = {
  codigo: "Leyendo tu código…",
  cosas: "Compara tu pedido con lo que traes",
  pago: "Está completo. Falta pagar",
  listo: "Entregado",
} as const;
const EN_CAJA: readonly Pago[] = ["recibir", "yape", "plin", "tarjeta"];
/** Lo que ve el cajero en el sistema mientras comprueba el pedido. */
export function Revision() {
  const r = useTienda((s) => s.revisa);
  if (!r || r.paso === "codigo") return null;
  const { venta: v, paso, van } = r;
  return (
    <section className="revision" data-paso={paso} aria-label="Sistema de ventas">
      <header>
        <span>Sistema de ventas</span>
        <b>{v.numero}</b>
      </header>
      <p className="revision-paso" role="status">
        {paso === "listo" && <Bien />}
        {DICE[paso]}
      </p>
      <ul>
        {v.renglones.map((l, i) => (
          <li key={l.id} data-visto={i < van}>
            <i aria-hidden="true">{i < van && <Bien />}</i>
            <span>
              {l.n} × {producto(l.id).nombre}
            </span>
            <span>{soles(l.precio * l.n)}</span>
          </li>
        ))}
      </ul>
      <p className="revision-total">
        <span>{v.cobrada ? `Pagado: ${v.detalle}` : "Por pagar"}</span>
        <b>{soles(v.total)}</b>
      </p>
      {paso === "pago" && (
        <div className="revision-pagos" role="group" aria-label="Cómo pagas">
          {EN_CAJA.map((p) => (
            <button key={p} type="button" className="secundario" disabled={!!impide(p, v.total)} onClick={() => void entregarMio(p)}>
              {p === "recibir" ? "Efectivo" : PAGOS[p].nombre}
            </button>
          ))}
        </div>
      )}
    </section>
  );
}
