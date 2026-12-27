import "./pago.css";
import { type ReactNode, useEffect, useId, useMemo, useRef, useState } from "react";
import { soles } from "../dinero";
import {
  avisoPago,
  billetera,
  type ComoPaga,
  CON_CCI,
  CON_CUENTA,
  conCuenta,
  CUOTAS,
  envios,
  impide,
  type Pago,
  PAGOS,
  TARJETAS,
  textoQr,
} from "../pagos";
import { qr } from "../qr";

const Trazo = ({ children }: { children: ReactNode }) => (
  <svg
    viewBox="0 0 24 24"
    width="24"
    height="24"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.8"
    strokeLinejoin="round"
    strokeLinecap="round"
    aria-hidden="true"
    focusable="false"
  >
    {children}
  </svg>
);
const Codigo = () => (
  <Trazo>
    <path d="M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h2.500v2.500M20 14v.100M14 20h.100M17.200 17.200H20V20h-2.500" />
  </Trazo>
);
const ICONO: Record<Pago, ReactNode> = {
  yape: <Codigo />,
  plin: <Codigo />,
  banco: (
    <Trazo>
      <path d="M3.500 9.500L12 4.500l8.500 5zM5.500 9.500v7.500M10 9.500v7.500M14 9.500v7.500M18.500 9.500v7.500M3.500 19.500h17" />
    </Trazo>
  ),
  tarjeta: (
    <Trazo>
      <path d="M3.500 6h17v12.500h-17zM3.500 10h17M6.500 15h4" />
    </Trazo>
  ),
  recibir: (
    <Trazo>
      <path d="M3.500 6.500h17v11h-17z" />
      <circle cx="12" cy="12" r="2.600" />
      <path d="M6.700 12h.100M17.200 12h.100" />
    </Trazo>
  ),
};
const Visto = () => (
  <svg
    viewBox="0 0 24 24"
    width="44"
    height="44"
    fill="none"
    stroke="currentColor"
    strokeWidth="2.600"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
    focusable="false"
  >
    <path d="M5 12.700l4.600 4.500L19 7.500" pathLength="1" />
  </svg>
);

/** ¿Cómo quieres pagar? Lo que no alcanza para ese total se ve apagado y dice por qué. */
export function ElegirPago({
  como,
  total,
  error,
  alCambiar,
}: {
  como: ComoPaga;
  total: number;
  error: { pago?: string; banco?: string };
  alCambiar(c: Partial<ComoPaga>): void;
}) {
  const id = useId(),
    aviso = avisoPago(como.pago, total);
  return (
    <fieldset className="medios-pago" aria-describedby={error.pago ? `${id}-e` : undefined}>
      <legend>¿Cómo quieres pagar?</legend>
      <div className="medios">
        {(Object.keys(PAGOS) as Pago[]).map((k) => {
          const no = impide(k, total);
          return (
            <label key={k} className="medio" data-pago={k}>
              <input
                type="radio"
                name="pago"
                value={k}
                checked={como.pago === k}
                disabled={!!no}
                aria-invalid={!!error.pago || undefined}
                onChange={() => alCambiar({ pago: k })}
              />
              <span>
                <i>{ICONO[k]}</i>
                <b>{PAGOS[k].nombre}</b>
                <small>{no ?? PAGOS[k].pista}</small>
              </span>
            </label>
          );
        })}
      </div>
      {error.pago && (
        <p id={`${id}-e`} className="error">
          {error.pago}
        </p>
      )}
      <div aria-live="polite">{aviso && <p className="menor">{aviso}</p>}</div>
      {como.pago === "banco" && (
        <div className="campo">
          <label htmlFor={`${id}-b`}>¿Desde qué banco?</label>
          <select
            id={`${id}-b`}
            name="banco"
            value={como.banco}
            onChange={(e) => alCambiar({ banco: e.target.value })}
            aria-invalid={!!error.banco}
            aria-describedby={error.banco ? `${id}-eb` : undefined}
          >
            <option value="" disabled>
              Elige tu banco
            </option>
            <optgroup label="La tienda tiene cuenta aquí">
              {CON_CUENTA.map((b) => (
                <option key={b}>{b}</option>
              ))}
            </optgroup>
            <optgroup label="Con código interbancario (CCI)">
              {CON_CCI.map((b) => (
                <option key={b}>{b}</option>
              ))}
            </optgroup>
          </select>
          {error.banco && (
            <p id={`${id}-eb`} className="error">
              {error.banco}
            </p>
          )}
        </div>
      )}
    </fieldset>
  );
}

function CartelQr({
  pago,
  tienda,
  monto,
  hecho,
  pasa,
}: {
  pago: "yape" | "plin";
  tienda: string;
  monto: number;
  hecho: boolean;
  pasa: boolean;
}) {
  const q = useMemo(() => qr(textoQr(tienda)), [tienda]);
  return (
    <div className="cartel-qr" data-pago={pago} data-pasa={pasa || undefined}>
      <p className="cartel-marca">{PAGOS[pago].nombre}</p>
      <div className="cartel-codigo">
        <svg
          viewBox={`0 0 ${q.n} ${q.n}`}
          shapeRendering="crispEdges"
          role="img"
          aria-label={`Código QR de ejemplo de ${tienda}. No cobra nada.`}
        >
          <path d={q.trazo} />
        </svg>
        {hecho && (
          <span className="cartel-visto">
            <Visto />
          </span>
        )}
      </div>
      <p>{tienda}</p>
      <p className="cartel-monto">{soles(monto)}</p>
    </div>
  );
}
const Pos = ({ monto, dice, pasa, hecho }: { monto: number; dice: string; pasa: boolean; hecho: boolean }) => (
  <div className="pos" data-pasa={pasa || undefined} data-hecho={hecho || undefined} aria-hidden="true">
    <div className="pos-cuerpo">
      <div className="pos-pantalla">
        <span>{dice}</span>
        <b>{soles(monto)}</b>
      </div>
      <div className="pos-teclas">
        {Array.from({ length: 12 }, (_, i) => (
          <i key={i} />
        ))}
      </div>
    </div>
    <div className="pos-tarjeta">
      <i />
    </div>
  </div>
);

interface Props {
  /** con la ventana cerrada no sigue pagando sola */ activo: boolean;
  como: ComoPaga;
  total: number;
  tienda: string;
  numero: string;
  alCambiar(c: Partial<ComoPaga>): void;
  alPagar(): void;
  alVolver(): void;
  /** cada vez que entra un pago */ suena(): void;
}
const HACE: Record<Exclude<Pago, "recibir">, [string, string]> = {
  yape: ["Simular el pago", "Esperando a Yape…"],
  plin: ["Simular el pago", "Esperando a Plin…"],
  banco: ["Simular la transferencia", "Esperando al banco…"],
  tarjeta: ["Acercar la tarjeta", "Leyendo la tarjeta…"],
};
/** El momento de pagar, simulado de principio a fin. */
export function Pagar({ activo, como, total, tienda, numero, alCambiar, alPagar, alVolver, suena }: Props) {
  const p = como.pago as Exclude<Pago, "recibir">,
    E = useMemo(() => envios(p, total), [p, total]),
    [i, setI] = useState(0),
    [va, setVa] = useState<"espera" | "pasa" | "hecho">("espera"),
    titulo = useRef<HTMLHeadingElement>(null),
    id = useId(),
    fin = useRef(alPagar),
    son = useRef(suena),
    monto = E[i]!,
    varios = E.length > 1,
    resta = E.slice(i + 1).reduce((a, b) => a + b, 0);
  fin.current = alPagar;
  son.current = suena;
  useEffect(() => {
    const t = titulo.current!;
    t.focus({ preventScroll: true });
    t.closest(".ventana-cuerpo")?.scrollTo(0, 0);
  }, []);
  useEffect(() => {
    if (va === "espera" || !activo) return;
    if (va === "hecho") son.current();
    const r = setTimeout(
      () => {
        if (va === "pasa") setVa("hecho");
        else if (i + 1 < E.length) {
          setI(i + 1);
          setVa("espera");
        } else fin.current();
      },
      va === "pasa" ? 1400 : 950,
    );
    return () => clearTimeout(r);
  }, [va, i, E.length, activo]);
  return (
    <div className="pagar" data-pago={p}>
      <button type="button" className="enlace" onClick={alVolver}>
        Cambiar la forma de pago
      </button>
      <h2 ref={titulo} tabIndex={-1}>
        {p === "banco" ? (
          <>Transfiere {soles(total)}</>
        ) : (
          <>
            Paga {soles(total)} con {p === "tarjeta" ? "tarjeta" : PAGOS[p].nombre}
          </>
        )}
      </h2>
      {varios && (
        <div className="pagar-partes">
          <p>
            Pago {i + 1} de {E.length}
          </p>
          <span aria-hidden="true">
            {E.map((_, k) => (
              <i key={k} data-va={k < i || (k === i && va === "hecho") ? "si" : k === i ? "ahora" : undefined} />
            ))}
          </span>
        </div>
      )}
      {billetera(p) && (
        <div className="pagar-escena">
          <CartelQr pago={p} tienda={tienda} monto={monto} pasa={va === "pasa"} hecho={va === "hecho"} />
          <ol className="pagar-pasos">
            <li>Abre {PAGOS[p].nombre} y escanea el código. Sirve cualquier billetera.</li>
            <li>Escribe {soles(monto)}.</li>
            <li>Confirma y muestra la constancia en caja.</li>
          </ol>
        </div>
      )}
      {p === "tarjeta" && (
        <div className="pagar-escena">
          <Pos
            monto={total}
            pasa={va === "pasa"}
            hecho={va === "hecho"}
            dice={va === "espera" ? "Acerca tu tarjeta" : va === "pasa" ? "Procesando" : "Aprobado"}
          />
          <div className="pagar-tarjeta">
            <fieldset className="opciones dos">
              <legend>¿Qué tarjeta es?</legend>
              <label>
                <input
                  type="radio"
                  name={`${id}-t`}
                  checked={!como.cuotas}
                  disabled={va !== "espera"}
                  onChange={() => alCambiar({ cuotas: 0 })}
                />
                <span>Débito</span>
              </label>
              <label>
                <input
                  type="radio"
                  name={`${id}-t`}
                  checked={como.cuotas > 0}
                  disabled={va !== "espera"}
                  onChange={() => alCambiar({ cuotas: 1 })}
                />
                <span>Crédito</span>
              </label>
            </fieldset>
            {como.cuotas > 0 && (
              <div className="campo">
                <label htmlFor={`${id}-c`}>¿En cuántas cuotas?</label>
                <select
                  id={`${id}-c`}
                  value={como.cuotas}
                  disabled={va !== "espera"}
                  onChange={(e) => alCambiar({ cuotas: +e.target.value })}
                >
                  {CUOTAS.map((n) => (
                    <option key={n} value={n}>
                      {n === 1 ? "Sin cuotas" : `${n} cuotas`}
                    </option>
                  ))}
                </select>
                <p className="menor">El interés lo pone tu banco, no la tienda.</p>
              </div>
            )}
            <p className="menor">Aceptamos {TARJETAS}.</p>
          </div>
        </div>
      )}
      {p === "banco" && (
        <>
          <p>
            {conCuenta(como.banco)
              ? `De ${como.banco} a ${como.banco}: usa el número de cuenta.`
              : "Desde otro banco se usa el código interbancario (CCI): 20 dígitos que sirven entre bancos distintos."}
          </p>
          <dl className="cuenta-banco">
            <div>
              <dt>Titular</dt>
              <dd>{tienda}</dd>
            </div>
            <div>
              <dt>{conCuenta(como.banco) ? `Cuenta ${como.banco} en soles` : "CCI en soles"}</dt>
              <dd className="hueco">Aquí iría el número</dd>
            </div>
            <div>
              <dt>Monto</dt>
              <dd>{soles(total)}</dd>
            </div>
            <div>
              <dt>Concepto</dt>
              <dd>{numero}</dd>
            </div>
          </dl>
        </>
      )}
      <button
        type="button"
        className="principal"
        aria-disabled={va !== "espera"}
        onClick={() => va === "espera" && setVa("pasa")}
      >
        {va === "espera" ? HACE[p][0] : va === "pasa" ? HACE[p][1] : p === "tarjeta" ? "Aprobado" : "Recibido"}
      </button>
      <p className="menor">
        Es de práctica:{" "}
        {billetera(p)
          ? "el código solo muestra un aviso y no cobra nada"
          : p === "tarjeta"
            ? "no se pide el número de ninguna tarjeta ni se cobra nada"
            : "no transfieras dinero de verdad"}
        .
      </p>
      <p role="status" className="oculto">
        {va === "pasa"
          ? HACE[p][1]
          : va === "hecho"
            ? resta
              ? `Pago ${i + 1} recibido. Faltan ${soles(resta)}.`
              : "Pago recibido."
            : ""}
      </p>
    </div>
  );
}
