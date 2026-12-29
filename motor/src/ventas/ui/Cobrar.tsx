import { useDeferredValue, useEffect, useMemo, useRef, useState } from "react";
import { cuantos, soles, unidades } from "../../dinero";
import { impide } from "../../pagos";
import { conQue, importe } from "../caja";
import { hay, type Venta, vuelto } from "../libro";
import { buscar } from "../resumen";
import { dia, EN_CAJA, Foto, hora, Icono, Quedan, useDatos, useTiendaDe } from "./comun";

/** Los productos, para tocarlos o buscarlos por nombre. */
function Estante() {
  const { caja } = useTiendaDe(),
    d = useDatos(),
    lineas = caja.use((s) => s.lineas),
    [t, setT] = useState(""),
    [grupo, setGrupo] = useState(""),
    busca = useDeferredValue(t),
    todos = useMemo(() => [...caja.libro.catalogo.values()], [caja]),
    grupos = useMemo(() => [...new Set(todos.map((a) => a.grupo))], [todos]),
    leido = caja.codigo(busca),
    L = leido
      ? todos.filter((a) => "id" in leido && a.id === leido.id)
      : buscar(todos, busca).filter((a) => !grupo || busca || a.grupo === grupo);
  return (
    <section className="v-estante" aria-label="Productos">
      <div className="v-filtros">
        <label className="buscar">
          <span className="oculto">Buscar un producto</span>
          {Icono.buscar}
          <input
            type="search"
            value={t}
            placeholder="Buscar un producto"
            autoComplete="off"
            enterKeyHint="done"
            onChange={(e) => setT(e.target.value)}
            onKeyDown={(e) => {
              if (e.key !== "Enter" || !t.trim()) return;
              // un lector de códigos escribe el enlace y pulsa Enter: queda listo para el siguiente
              if (caja.escanear(t)) {
                setT("");
                return;
              }
              const u = buscar(todos, t); // con un solo resultado, Enter lo pasa
              if (u.length === 1 && caja.pasar(u[0]!.id)) setT("");
            }}
          />
        </label>
        <div className="v-grupos" role="group" aria-label="Filtrar por grupo">
          {["", ...grupos].map((g) => (
            <button key={g} type="button" aria-pressed={!busca && grupo === g} onClick={() => (setGrupo(g), setT(""))}>
              {g || "Todo"}
            </button>
          ))}
        </div>
      </div>
      {L.length ? (
        <ul className="v-lista">
          {L.map((a) => {
            const n = cuantos(lineas, a.id);
            return (
              <li key={a.id}>
                <button
                  type="button"
                  className="v-pasar"
                  data-lleva={n > 0}
                  disabled={hay(d, a.id) <= n}
                  onClick={() => caja.pasar(a.id)}
                >
                  <Foto id={a.id} />
                  <b>{a.nombre}</b>
                  <span className="v-precio">{soles(a.precio)}</span>
                  <Quedan id={a.id} />
                  {n > 0 && (
                    <i className="v-cuenta" key={n}>
                      <span className="oculto">En la cuenta: </span>
                      {n}
                    </i>
                  )}
                </button>
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="v-nada">
          {leido && "falta" in leido ? leido.falta : `No hay productos con «${busca}». Prueba con otra palabra.`}
        </p>
      )}
    </section>
  );
}

/** El recibo de una venta. Es lo único que sale al imprimir. */
export function Recibo({ v }: { v: Venta }) {
  const { nombre, caja } = useTiendaDe();
  return (
    <div className="boleta v-recibo">
      <p className="boleta-titulo">
        {nombre}
        <br />
        Nota de venta <b>{v.numero}</b>
      </p>
      <p className="menor">
        {dia(v.cuando)}, {hora(v.cuando)}
        <br />
        Cliente: {v.cliente}
      </p>
      <ul>
        {v.renglones.map((r) => (
          <li key={r.id}>
            <span>
              {r.n} × {caja.libro.catalogo.get(r.id)?.nombre ?? r.id}
            </span>
            <span>{soles(r.precio * r.n)}</span>
          </li>
        ))}
      </ul>
      <dl>
        {v.envio > 0 && (
          <div>
            <dt>Envío</dt>
            <dd>{soles(v.envio)}</dd>
          </div>
        )}
        <div className="boleta-total">
          <dt>Total</dt>
          <dd>{soles(v.total)}</dd>
        </div>
        <div>
          <dt>{v.cobrada ? "Pagó con" : "Por cobrar"}</dt>
          <dd>{v.detalle}</dd>
        </div>
        {v.recibido !== undefined && (
          <div>
            <dt>Recibido</dt>
            <dd>{soles(v.recibido)}</dd>
          </div>
        )}
        {v.recibido !== undefined && (
          <div>
            <dt>Vuelto</dt>
            <dd>{soles(vuelto(v.recibido, v.total))}</dd>
          </div>
        )}
      </dl>
      <p className="menor">De práctica, sin valor comercial.</p>
    </div>
  );
}

function Hecha({ v, alSeguir }: { v: Venta; alSeguir(): void }) {
  const titulo = useRef<HTMLHeadingElement>(null),
    da = v.recibido === undefined ? 0 : vuelto(v.recibido, v.total);
  useEffect(() => {
    titulo.current?.focus({ preventScroll: true });
    titulo.current?.scrollIntoView({ block: "center" }); // lo primero es el vuelto
  }, []);
  return (
    <section className="v-hecha">
      <h2 ref={titulo} tabIndex={-1}>
        {Icono.bien}
        {da ? "Da de vuelto" : "Venta cobrada"}
      </h2>
      {da > 0 && <p className="v-vuelto">{soles(da)}</p>}
      <Recibo v={v} />
      <div className="v-fila">
        <button type="button" className="principal" onClick={alSeguir}>
          Siguiente cliente
        </button>
        <button type="button" className="secundario" onClick={() => print()}>
          {Icono.imprimir}
          Imprimir
        </button>
      </div>
    </section>
  );
}

/** Lo que lleva el cliente, cómo paga y el botón de cobrar. */
function Cuenta() {
  const { caja } = useTiendaDe(),
    d = useDatos(),
    s = caja.use(),
    t = caja.suma(),
    con = importe(s.recibido),
    falta = s.pago === "recibir" && con !== null ? Math.round((t - con) * 100) / 100 : 0,
    lista = useRef<HTMLUListElement>(null),
    medios = useRef<HTMLFieldSetElement>(null),
    billetes = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (s.paso) lista.current?.querySelector(`[data-id="${s.paso.id}"]`)?.scrollIntoView({ block: "nearest" });
  }, [s.paso]);
  // con poco alto, la vista acompaña: primero cómo paga, después con cuánto
  useEffect(() => {
    if (s.toca) medios.current?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }, [s.toca]);
  useEffect(() => {
    billetes.current?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }, [s.pago]);
  return (
    <section className="v-cuenta-caja" aria-label="Cuenta del cliente" data-vacia={!s.lineas.length}>
      {!s.lineas.length ? (
        <p className="v-nada">La cuenta está vacía. Toca los productos que trae el cliente o búscalos por su nombre.</p>
      ) : (
        <ul ref={lista} className="v-renglones">
          {s.lineas.map((l) => {
            const a = caja.libro.catalogo.get(l.id)!;
            return (
              <li key={l.id} data-id={l.id} data-paso={s.paso?.id === l.id ? s.paso.n : undefined}>
                <span className="v-nombre">
                  {a.nombre}
                  <small>{soles(a.precio)} c/u</small>
                </span>
                <span className="cantidad">
                  <button
                    type="button"
                    aria-label={l.n > 1 ? `Quitar un ${a.nombre}` : `Quitar ${a.nombre} de la cuenta`}
                    onClick={() => caja.poner(l.id, l.n - 1)}
                  >
                    {Icono.menos}
                  </button>
                  <output aria-label={`Cantidad de ${a.nombre}`}>{l.n}</output>
                  <button
                    type="button"
                    aria-label={`Agregar un ${a.nombre}`}
                    disabled={l.n >= hay(d, l.id)}
                    onClick={() => caja.pasar(l.id)}
                  >
                    {Icono.mas}
                  </button>
                </span>
                <b>{soles(a.precio * l.n)}</b>
              </li>
            );
          })}
        </ul>
      )}
      <form
        className="v-pagar"
        data-listo={!!s.pago && (s.pago !== "recibir" || (con !== null && falta <= 0))}
        onSubmit={(e) => {
          e.preventDefault();
          void caja.cobrar();
        }}
      >
        <p className="v-total">
          <span>Total</span>
          <strong>{soles(t)}</strong>
        </p>
        <fieldset ref={medios} className="opciones v-medios" disabled={!s.lineas.length}>
          <legend>¿Cómo paga?</legend>
          {EN_CAJA.map(([p, nombre]) => {
            const no = impide(p, t);
            return (
              <label key={p} title={no ?? undefined}>
                <input
                  type="radio"
                  name="v-pago"
                  checked={s.pago === p}
                  disabled={!!no}
                  onChange={() => caja.pon({ pago: p })}
                />
                <span>{nombre}</span>
              </label>
            );
          })}
        </fieldset>
        {s.pago === "recibir" && (
          <div ref={billetes} className="v-efectivo">
            <div className="campo">
              <label htmlFor="v-recibido">¿Con cuánto paga?</label>
              <input
                id="v-recibido"
                inputMode="decimal"
                autoComplete="off"
                value={s.recibido}
                aria-describedby="v-devuelve"
                onChange={(e) => caja.pon({ recibido: e.target.value })}
              />
            </div>
            <div className="v-billetes" role="group" aria-label="Importes rápidos">
              {conQue(t).map((b, i) => (
                <button
                  key={b}
                  type="button"
                  aria-pressed={con === b}
                  onClick={() => caja.pon({ recibido: String(b) })}
                >
                  {i ? soles(b) : "Justo"}
                </button>
              ))}
            </div>
            <p id="v-devuelve" className="v-devuelve" role="status">
              {con === null ? (
                "Escribe el importe o toca un billete."
              ) : falta > 0 ? (
                <>
                  Faltan <b>{soles(falta)}</b>
                </>
              ) : (
                <>
                  Vuelto <b>{soles(vuelto(con, t))}</b>
                </>
              )}
            </p>
          </div>
        )}
        {(s.pago === "yape" || s.pago === "plin") && (
          <p className="menor">Antes de cobrar, revisa que te llegó el aviso del pago.</p>
        )}
        <p className="error" role="alert">
          {s.falta}
        </p>
        <button type="submit" className="principal v-cobrar" disabled={!s.lineas.length}>
          Cobrar {soles(t)}
        </button>
        {s.lineas.length > 0 && (
          <button type="button" className="enlace v-suave" onClick={() => caja.limpiar()}>
            Vaciar la cuenta
          </button>
        )}
      </form>
    </section>
  );
}

/** El mostrador. Con poco ancho se ve una cosa a la vez: los productos o la cuenta. */
export function Cobrar() {
  const { caja } = useTiendaDe(),
    { lineas, hecha, ve, falta } = caja.use(),
    n = unidades(lineas);
  if (hecha) return <Hecha v={hecha} alSeguir={() => caja.limpiar()} />;
  return (
    <div className="v-mostrador" data-ve={ve}>
      <Estante />
      <Cuenta />
      <div className="v-cambia">
        {ve === "productos" ? (
          <>
            {falta && (
              <p className="error" role="alert">
                {falta}
              </p>
            )}
            <button type="button" className="principal" onClick={() => caja.ver("cuenta")}>
              Ver la cuenta{n > 0 && <span className="importe">{soles(caja.suma())}</span>}
            </button>
          </>
        ) : (
          <button type="button" className="secundario" onClick={() => caja.ver("productos")}>
            {Icono.mas}
            Agregar productos
          </button>
        )}
      </div>
    </div>
  );
}
