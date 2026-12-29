import { type Dispatch, type FormEvent, type SetStateAction, useEffect, useMemo, useRef, useState } from "react";
import { type Armada, sueltas } from "../datos/armadas";
import { PRECIOS_DE } from "../datos/precios";
import { type Linea, soles } from "@motor/dinero";
import { hay, numeroLibre } from "@motor/ventas/libro";
import { copiarTexto } from "@motor/ui/copiar";
import { Dialogo } from "@motor/ui/Dialogo";
import { describe } from "@motor/pagos";
import { ElegirPago, Pagar } from "@motor/ui/Pago";
import { faltan, revisar } from "../datos/compat";
import {
  ARMADO,
  costoEnvio,
  cuenta,
  type Datos,
  enlaceWhatsApp,
  type Errores,
  limpiar,
  mensaje,
  precioDe,
  SIN_DATOS,
  validar,
} from "../datos/pedido";
import { producto } from "../datos/productos";
import { abrirPanel, atender, cerrarPanel, elMundo, irAClase, loQueLleva, useTienda, vaciar, yaPago } from "../tienda";
import { libro, SERVICIO } from "../ventas";
import { Armar, Bien, Copiar, WhatsApp } from "./iconos";
import { Choques, useEquipo } from "./piezas";

interface Hecho {
  numero: string;
  lineas: Linea[];
  armadas: readonly Armada[];
  datos: Datos;
}

function Boleta({
  lineas,
  armadas,
  datos,
  numero,
  pagado,
}: {
  lineas: readonly Linea[];
  armadas: readonly Armada[];
  datos: Datos;
  numero?: string;
  pagado?: boolean;
}) {
  const c = cuenta(lineas, datos.entrega, datos.armada);
  return (
    <div className="boleta">
      <p className="boleta-titulo">
        {numero ? (
          <>
            Pedido <b>{numero}</b>
          </>
        ) : (
          "Tu pedido"
        )}
      </p>
      <ul>
        {armadas.map((a) => (
          <li key={`a${a.k}`} className="boleta-pc">
            <span>
              Tu PC armada
              <small>{a.ids.map((id) => producto(id).nombre).join(", ")}</small>
            </span>
            <span>{soles(precioDe(a))}</span>
          </li>
        ))}
        {sueltas(lineas, armadas).map((l) => {
          const p = producto(l.id);
          return (
            <li key={l.id}>
              <span>
                {l.n} × {p.nombre}
              </span>
              <span>{soles(p.precio * l.n)}</span>
            </li>
          );
        })}
      </ul>
      <dl>
        <div>
          <dt>Subtotal</dt>
          <dd>{soles(c.sub)}</dd>
        </div>
        {c.armado > 0 && (
          <div>
            <dt>Armado y prueba</dt>
            <dd>{soles(c.armado)}</dd>
          </div>
        )}
        <div>
          <dt>{datos.entrega === "envio" ? "Envío" : "Recojo en la tienda"}</dt>
          <dd>{c.envio ? soles(c.envio) : "Gratis"}</dd>
        </div>
        <div className="boleta-total">
          <dt>Total</dt>
          <dd>{soles(c.total)}</dd>
        </div>
      </dl>
      {pagado && (
        <p className="boleta-pago">
          {datos.pago === "recibir" ? (
            "Pagas al recibirlo"
          ) : (
            <>
              Pagado: {describe(datos, c.total)}
              <br />
              <span className="menor">De práctica, sin cobro</span>
            </>
          )}
        </p>
      )}
    </div>
  );
}

const CAMPOS = ["nombre", "distrito", "direccion"] as const,
  ORDEN = [...CAMPOS, "pago", "banco"] as const;
function Formulario({
  lineas,
  d,
  setD,
  falta,
  alSeguir,
}: {
  lineas: Linea[];
  /** por qué la tienda no pudo aceptar el pedido */ falta: string;
  d: Datos;
  setD: Dispatch<SetStateAction<Datos>>;
  alSeguir(h: Hecho): void;
}) {
  const [e, setE] = useState<Errores>({}),
    form = useRef<HTMLFormElement>(null),
    E = useEquipo(),
    armadas = useTienda((s) => s.armadas),
    malos = revisar(E).filter((c) => c.nivel === "error"),
    completa = !malos.length && !faltan(E).length,
    datos = completa ? d : { ...d, armada: false },
    sub = cuenta(lineas, "recojo").sub,
    t = cuenta(lineas, datos.entrega, datos.armada).total;
  const pon = (x: Partial<Datos>): void => {
    setD((a) => ({ ...a, ...x }));
    setE((v) => {
      const n = { ...v };
      for (const k of Object.keys(x) as (keyof Datos)[]) delete n[k];
      return n;
    });
  };
  /** Al salir de un campo ya escrito se revisa solo ese. */
  const revisa = (k: (typeof CAMPOS)[number]): void => {
    if (!d[k].trim()) return;
    const m = validar(d)[k];
    setE((v) => ({ ...v, [k]: m }));
  };
  const enviar = (ev: FormEvent): void => {
    ev.preventDefault();
    const mal = validar(datos, t);
    setE(mal);
    const primero = ORDEN.find((k) => mal[k]);
    if (primero) {
      const c = form.current!.elements.namedItem(primero);
      ((c instanceof RadioNodeList ? [...c].find((x) => !(x as HTMLInputElement).disabled) : c) as HTMLElement).focus();
      return;
    }
    alSeguir({ numero: numeroLibre(libro.ver(), "web", Date.now()), lineas, armadas, datos });
  };
  const campo = (k: (typeof CAMPOS)[number] | "referencia", nombre: string, auto: string, extra?: string) => {
    const m = k === "referencia" ? undefined : e[k];
    return (
      <div className="campo">
        <label htmlFor={`c-${k}`}>
          {nombre}
          {extra && <span> {extra}</span>}
        </label>
        <input
          id={`c-${k}`}
          name={k}
          value={d[k]}
          onChange={(ev) => pon({ [k]: ev.target.value })}
          onBlur={() => k !== "referencia" && revisa(k)}
          autoComplete={auto}
          maxLength={90}
          required={k !== "referencia"}
          aria-invalid={!!m}
          aria-describedby={m ? `e-${k}` : undefined}
          enterKeyHint="next"
        />
        {m && (
          <p id={`e-${k}`} className="error">
            {m}
          </p>
        )}
      </div>
    );
  };
  return (
    <form ref={form} className="caja" onSubmit={enviar} noValidate aria-label="Datos del pedido">
      <div className="caja-datos">
        {campo("nombre", "Tu nombre", "name")}
        {completa && (
          <fieldset className="opciones grandes">
            <legend>¿Quién la arma?</legend>
            <label>
              <input type="radio" name="armada" checked={!d.armada} onChange={() => pon({ armada: false })} />
              <span>
                Yo, en casa<small>Las piezas van en su caja</small>
              </span>
            </label>
            <label>
              <input type="radio" name="armada" checked={d.armada} onChange={() => pon({ armada: true })} />
              <span>
                Ustedes, armada y probada<small>{soles(ARMADO)}</small>
              </span>
            </label>
          </fieldset>
        )}
        <fieldset className="opciones grandes">
          <legend>¿Cómo lo recibes?</legend>
          <label>
            <input
              type="radio"
              name="entrega"
              checked={d.entrega === "recojo"}
              onChange={() => pon({ entrega: "recojo" })}
            />
            <span>
              Lo recojo en la tienda<small>Gratis</small>
            </span>
          </label>
          <label>
            <input
              type="radio"
              name="entrega"
              checked={d.entrega === "envio"}
              onChange={() => pon({ entrega: "envio" })}
            />
            <span>
              Envío a domicilio<small>{costoEnvio(sub, "envio") ? soles(costoEnvio(sub, "envio")) : "Gratis"}</small>
            </span>
          </label>
        </fieldset>
        {d.entrega === "envio" && (
          <div className="campos">
            {campo("distrito", "Distrito", "address-level2")}
            {campo("direccion", "Dirección", "address-line1")}
            {campo("referencia", "Referencia", "address-line2", "(opcional)")}
          </div>
        )}
        <ElegirPago como={d} total={t} error={e} alCambiar={pon} />
        <div className="campo">
          <label htmlFor="c-nota">
            Nota para la tienda <span>(opcional)</span>
          </label>
          <textarea
            id="c-nota"
            name="nota"
            rows={2}
            maxLength={240}
            value={d.nota}
            onChange={(ev) => pon({ nota: ev.target.value })}
          />
        </div>
      </div>
      <div className="caja-lado">
        {malos.length > 0 && (
          <div className="encaje" data-nivel="error">
            <p className="encaje-titulo">Antes de pagar: algo no encaja</p>
            <Choques L={malos} />
            <button type="button" className="enlace" onClick={() => abrirPanel("carrito")}>
              Volver al carrito
            </button>
          </div>
        )}
        <Boleta lineas={lineas} armadas={armadas} datos={datos} />
        {falta && (
          <p className="error" role="alert">
            {falta}{" "}
            <button type="button" className="enlace" onClick={() => abrirPanel("carrito")}>
              Cambiar mi pedido
            </button>
          </p>
        )}
        <button type="submit" className="principal">
          {d.pago && d.pago !== "recibir" ? <>Ir a pagar {soles(t)}</> : <>Confirmar pedido por {soles(t)}</>}
        </button>
        <p className="menor">
          Es una tienda de demostración: el pago es de práctica y no se cobra nada. Precios de referencia de{" "}
          {PRECIOS_DE}.
        </p>
      </div>
    </form>
  );
}

function Listo({ h }: { h: Hecho }) {
  const [copia, setCopia] = useState<"" | "si" | "no">(""),
    titulo = useRef<HTMLHeadingElement>(null),
    texto = useMemo(() => mensaje(h.numero, h.lineas, h.datos, h.armadas), [h]);
  // el formulario quedó desplazado hasta el botón: el resultado se lee desde arriba
  useEffect(() => {
    const t = titulo.current!;
    t.focus({ preventScroll: true });
    t.closest(".ventana-cuerpo")?.scrollTo(0, 0);
  }, []);
  const copiar = async (): Promise<void> => setCopia((await copiarTexto(texto)) ? "si" : "no");
  return (
    <div className="listo">
      <div>
        <span className="visto">
          <Bien />
        </span>
        <h2 ref={titulo} tabIndex={-1}>
          Listo, {h.datos.nombre.trim().split(/\s+/)[0]}
        </h2>
        <p>
          Tu pedido <b>{h.numero}</b> ya llegó al sistema de la tienda. ¿Quieres ver qué pasa del otro lado del
          mostrador?
        </p>
        <div className="listo-botones">
          <button type="button" className="principal" onClick={() => void atender("pedidos")}>
            Atender mi pedido
          </button>
          <a className="secundario" href={enlaceWhatsApp(texto)} target="_blank" rel="noopener noreferrer">
            <WhatsApp />
            Enviar por WhatsApp
          </a>
          <button type="button" className="secundario" onClick={copiar}>
            <Copiar />
            {copia === "si" ? "Copiado" : "Copiar pedido"}
          </button>
        </div>
        <p role="status" className="menor">
          {copia === "si"
            ? "El pedido está en tu portapapeles."
            : copia === "no"
              ? "Tu navegador no dejó copiar. Selecciona el texto de abajo y cópialo."
              : ""}
        </p>
        {copia === "no" && (
          <textarea
            className="para-copiar"
            readOnly
            rows={8}
            value={texto}
            aria-label="Texto del pedido"
            onFocus={(e) => e.target.select()}
          />
        )}
        {/* quien se lleva una placa sin armar va a armarla: que practique antes */}
        {!h.datos.armada && sueltas(h.lineas, h.armadas).some((l) => producto(l.id).categoria === "placa") && (
          <div className="listo-armar">
            <p>¿La vas a armar tú? Practica antes en la mesa, paso a paso.</p>
            <button type="button" className="secundario" onClick={() => irAClase()}>
              <Armar />
              Aprender a armar
            </button>
          </div>
        )}
        <button type="button" className="enlace" onClick={cerrarPanel}>
          Seguir en la tienda
        </button>
      </div>
      <Boleta lineas={h.lineas} armadas={h.armadas} datos={h.datos} numero={h.numero} pagado />
    </div>
  );
}

type Paso = { t: "datos" } | { t: "pagar" | "listo"; h: Hecho };
export function PanelCaja() {
  const abierto = useTienda((s) => s.panel === "caja"),
    carro = useTienda(loQueLleva),
    [d, setD] = useState<Datos>(SIN_DATOS),
    [paso, setPaso] = useState<Paso>({ t: "datos" }),
    [falta, setFalta] = useState("");
  // al volver a abrirla: después de un pedido se empieza de cero; a medio pagar, se vuelve a los datos ya escritos
  const antes = useRef(abierto);
  useEffect(() => {
    if (abierto && !antes.current && paso.t !== "datos") {
      if (paso.t === "listo") setD(SIN_DATOS);
      setPaso({ t: "datos" });
    }
    if (!abierto) setFalta("");
    antes.current = abierto;
  }, [abierto, paso]);
  /** Lo que ya no alcanza se dice antes de pagar, no después. */
  const alcanza = (h: Hecho): boolean => {
    const l = h.lineas.find((x) => hay(libro.ver(), x.id) < x.n);
    if (!l) return true;
    const n = hay(libro.ver(), l.id);
    setFalta(n ? `De ${producto(l.id).nombre} solo quedan ${n}.` : `${producto(l.id).nombre} se agotó.`);
    setPaso({ t: "datos" });
    return false;
  };
  const terminar = async (h: Hecho): Promise<void> => {
    const { envio, total } = cuenta(h.lineas, h.datos.entrega, h.datos.armada),
      x = limpiar(h.datos),
      hechas = h.armadas.length,
      nota = [hechas && (hechas === 1 ? "Lleva 1 PC ya armada." : `Lleva ${hechas} PC ya armadas.`), x.nota]
        .filter(Boolean)
        .join(" "),
      r = await libro.hacer({
        t: "vender",
        pedido: {
          numero: h.numero,
          canal: "web",
          cliente: x.nombre,
          renglones: h.datos.armada ? [...h.lineas, { id: SERVICIO, n: 1 }] : h.lineas,
          envio,
          pago: x.pago || "recibir",
          detalle: describe(x, total),
          ...(x.entrega === "envio"
            ? { destino: { distrito: x.distrito, direccion: x.direccion, referencia: x.referencia } }
            : {}),
          ...(nota ? { nota } : {}),
        },
      });
    if (!r.bien) {
      setFalta(r.falta);
      setPaso({ t: "datos" });
      return;
    }
    setPaso({ t: "listo", h });
    vaciar();
    yaPago();
    elMundo()?.sonido.bien();
  };
  return (
    <Dialogo abierto={abierto} alCerrar={cerrarPanel} titulo="Caja" clase="media">
      {paso.t === "listo" ? (
        <Listo h={paso.h} />
      ) : !carro.length ? (
        <div className="nada">
          <p>Tu carrito está vacío.</p>
          <button type="button" className="principal" onClick={() => abrirPanel("catalogo")}>
            Ver el catálogo
          </button>
        </div>
      ) : paso.t === "datos" ? (
        <Formulario
          lineas={carro}
          d={d}
          setD={setD}
          falta={falta}
          alSeguir={(h) => {
            setFalta("");
            if (h.datos.pago === "recibir") void terminar(h);
            else if (alcanza(h)) setPaso({ t: "pagar", h });
          }}
        />
      ) : (
        <div className="listo">
          <Pagar
            activo={abierto}
            como={paso.h.datos}
            total={cuenta(paso.h.lineas, paso.h.datos.entrega, paso.h.datos.armada).total}
            tienda="Tornillo Suelto"
            numero={paso.h.numero}
            alCambiar={(c) => setPaso({ t: "pagar", h: { ...paso.h, datos: { ...paso.h.datos, ...c } } })}
            alPagar={() => void terminar(paso.h)}
            alVolver={() => setPaso({ t: "datos" })}
            suena={() => elMundo()?.sonido.cobra()}
          />
          <Boleta lineas={paso.h.lineas} armadas={paso.h.armadas} datos={paso.h.datos} numero={paso.h.numero} />
        </div>
      )}
    </Dialogo>
  );
}
