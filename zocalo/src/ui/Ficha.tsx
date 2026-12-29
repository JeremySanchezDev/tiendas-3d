import { type CSSProperties, type ReactNode, useEffect, useMemo, useRef, useState } from "react";
import { cuantos, soles } from "@motor/dinero";
import { desliza } from "@motor/ui/desliza";
import { Codigo } from "@motor/ui/Codigo";
import { Dialogo } from "@motor/ui/Dialogo";
import { useVuelta } from "@motor/ui/foco";
import type { Hueco } from "@motor/vitrina";
import { enTuPc } from "../asesor/equivale";
import { interpreta } from "../asesor/pc";
import { dentroDe } from "../datos/armadas";
import { costo } from "../datos/compat";
import { equipoDe, type IdEquipo, INTRO, piezasDe } from "../datos/equipos";
import { CATEGORIAS, datos, producto, type Producto } from "../datos/productos";
import { resultado } from "../mesa/armado";
import { cerrarEquipo, cerrarFicha, echar, elMundo, TOPE, useTienda, verDeCerca } from "../tienda";
import { Cerrar, Equipo, Girar } from "./iconos";
import { Cantidad, CORTO, ella, Encaje, LlevarTodo, Precio, Quedan, Retrato, useCajas, useHay } from "./piezas";

function Comprar({ p }: { p: Producto }) {
  const carro = useCajas(),
    plana = useTienda((s) => s.fase === "plana"),
    [n, setN] = useState(1),
    llevas = cuantos(carro, p.id),
    otra = carro.find((l) => l.id !== p.id && producto(l.id).categoria === p.categoria),
    varias = CATEGORIAS[p.categoria].tope > 1,
    cambia = !varias && !!otra && !llevas,
    a = ella(p.categoria),
    hay = useHay(p.id),
    quedan = Math.min(TOPE, hay) - llevas - useTienda((s) => dentroDe(s.armadas, p.id));
  return (
    <div className="comprar">
      {llevas > 0 ? (
        <p className="menor">Ya llevas {llevas} en el carrito.</p>
      ) : (
        cambia && <p className="menor">Ahora llevas {producto(otra.id).nombre}.</p>
      )}
      <div className="comprar-fila">
        {varias && (
          <Cantidad n={n} cambia={(k) => setN(Math.min(k, Math.max(1, quedan)))} maximo={quedan} de={p.nombre} />
        )}
        <button type="button" className="principal" disabled={quedan < 1} onClick={() => echar(p.id, n, cambia)}>
          {!hay
            ? "Agotado"
            : cambia
              ? `Cambiar por est${a ? "a" : "e"}`
              : llevas && !varias
                ? `Llevar otr${a ? "a" : "o"}`
                : "Poner en el carrito"}
          {n > 1 && <span className="importe">{soles(p.precio * n)}</span>}
        </button>
      </div>
      {cambia && hay > 0 ? (
        <button type="button" className="secundario" onClick={() => echar(p.id)}>
          Llevar {a ? "las" : "los"} dos
        </button>
      ) : (
        !plana && (
          <button type="button" className="secundario dejar" onClick={cerrarFicha}>
            Dejar en el estante
          </button>
        )
      )}
    </div>
  );
}
/** Si contó qué PC tiene, cada pieza se compara con la suya. */
function EnTuPc({ p }: { p: Producto }) {
  const pc = useTienda((s) => s.pc),
    x = useMemo(() => (pc ? enTuPc(p, interpreta(pc)) : null), [pc, p]);
  return (
    x && (
      <p className="en-tu-pc">
        <Equipo />
        <span>
          <b>En tu PC.</b> {x.texto}
        </span>
      </p>
    )
  );
}
const Texto = ({ p }: { p: Producto }) => (
  <>
    <Encaje p={p} />
    <EnTuPc p={p} />
    <p className="intro">{p.intro}</p>
    <dl className="datos">
      {datos(p).map(([k, v]) => (
        <div key={k}>
          <dt>{k}</dt>
          <dd>{v}</dd>
        </div>
      ))}
    </dl>
    <p className="consejo">{p.consejo}</p>
    <Codigo key={p.id} tienda="tornillo-suelto" id={p.id} nombre={p.nombre} />
  </>
);

/** Con poco alto (celular echado) o buen ancho la ficha va al costado; en un celular de pie, abajo. */
export const LATERAL = "(min-width: 760px), (max-height: 520px) and (orientation: landscape)";
/** Panel que acompaña a lo que se mira, sin tapar la tienda. */
function Hoja({
  clase = "",
  abierta,
  clave,
  tipo,
  nombre,
  precio,
  alCerrar,
  encaja,
  cuerpo,
  pie,
}: {
  clase?: string;
  abierta: boolean;
  clave: string;
  tipo: string;
  nombre: string;
  precio: number;
  alCerrar(): void;
  /** la escena centra la pieza, o esa computadora de la isla, en lo que la hoja deja libre */ encaja: true | IdEquipo;
  cuerpo: ReactNode;
  pie: ReactNode;
}) {
  const lista = useTienda((s) => s.fase === "lista"),
    ref = useRef<HTMLElement>(null),
    titulo = useRef<HTMLHeadingElement>(null),
    id = `hoja-${tipo.length}-${clase || "p"}`;
  useEffect(() => {
    const e = ref.current;
    if (!e || !abierta || !lista) return;
    const hueco = (): Hueco => {
      const W = innerWidth,
        H = innerHeight,
        arriba = document.querySelector(".barra")?.getBoundingClientRect().bottom ?? 0;
      return matchMedia(LATERAL).matches
        ? {
            x: 0,
            y: arriba * 0.5,
            ancho: Math.max(120, W - e.offsetWidth - 20),
            alto: Math.max(120, H - arriba * 0.5 - 64),
          }
        : { x: 0, y: arriba, ancho: W, alto: Math.max(120, H - e.offsetHeight - arriba) };
    };
    const mide = (): void => {
      const m = elMundo();
      if (encaja === true) m?.libre(hueco());
      else m?.leer({ equipo: encaja, hueco });
    };
    const o = new ResizeObserver(mide);
    o.observe(e);
    addEventListener("resize", mide);
    mide();
    return () => {
      o.disconnect();
      removeEventListener("resize", mide);
      if (encaja !== true) elMundo()?.leer(null);
    };
  }, [abierta, clave, lista, encaja]);
  useVuelta(abierta);
  // quien usa teclado o lector de pantalla llega directo a la ficha
  useEffect(() => {
    if (!abierta) return;
    ref.current?.querySelector(".ficha-cuerpo")?.scrollTo(0, 0);
    const f = (): void => titulo.current?.focus({ preventScroll: true }),
      d = document.querySelector("dialog[open]");
    if (!d) {
      f();
      return;
    }
    d.addEventListener("close", f, { once: true });
    return () => d.removeEventListener("close", f);
  }, [abierta, clave]);
  return (
    <section
      ref={ref}
      className={`ficha ${clase}`}
      data-abierta={abierta}
      data-teclado
      inert={!abierta}
      aria-labelledby={id}
    >
      <header className="ficha-cabeza">
        <p>{tipo}</p>
        <button type="button" className="redondo" onClick={alCerrar} aria-label="Cerrar">
          <Cerrar />
        </button>
      </header>
      <div className="etiqueta">
        <h2 id={id} ref={titulo} tabIndex={-1}>
          {nombre.replace(/(\d) (GB|TB)/g, "$1\u00a0$2")}
        </h2>
        <Precio de={precio} />
      </div>
      <div ref={desliza} className="ficha-cuerpo desliza vertical">
        {cuerpo}
      </div>
      {pie}
    </section>
  );
}

/** La etiqueta del estante, en grande: la pieza se sigue girando a su lado. */
export function Ficha() {
  const id = useTienda((s) => s.ficha),
    enMano = useTienda((s) => !!s.enMano && s.enMano === s.ficha),
    [visto, setVisto] = useState(id);
  if (id && id !== visto) setVisto(id);
  const p = visto ? producto(visto) : null,
    abierta = !!id;
  if (!p) return null;
  return (
    <>
      <Hoja
        abierta={abierta}
        clave={p.id}
        tipo={CATEGORIAS[p.categoria].una}
        nombre={p.nombre}
        precio={p.precio}
        alCerrar={cerrarFicha}
        encaja
        cuerpo={<Texto p={p} />}
        pie={<Comprar key={`${visto}${abierta}`} p={p} />}
      />
      <div className="girar" data-abierta={enMano} inert={!enMano}>
        <button type="button" onClick={() => elMundo()?.girarPieza(-1)} aria-label="Girar a la izquierda">
          <Girar />
        </button>
        <span>
          <span className="con-raton">Arrastra para girar</span>
          <span className="con-dedo">Gírala con el dedo</span>
        </span>
        <button
          type="button"
          className="espejo"
          onClick={() => elMundo()?.girarPieza(1)}
          aria-label="Girar a la derecha"
        >
          <Girar />
        </button>
      </div>
    </>
  );
}

/** De 0 a 10, como en el monitor de la mesa. */
export function Rinde({ L }: { L: readonly Producto[] }) {
  const r = resultado(L);
  return (
    <div className="rinde">
      {(
        [
          ["Jugar", r.jugar, r.juegos],
          [
            "Trabajar",
            r.trabajar,
            r.trabajar >= 8.5
              ? "Video, 3D y programación"
              : r.trabajar >= 6
                ? "Diseño y mucho a la vez"
                : "Oficina, clases y navegar",
          ],
        ] as const
      ).map(([n, v, d]) => (
        <div key={n}>
          <p>
            <b>{n}</b>
            <span>{d}</span>
          </p>
          <meter min={0} max={10} value={v} style={{ "--v": v } as CSSProperties} aria-label={`${n}: ${v} de 10`} />
        </div>
      ))}
    </div>
  );
}
/** Piezas de una computadora entera; cada una lleva a su estante. */
export const Piezas = ({ L }: { L: readonly Producto[] }) => (
  <ul className="piezas">
    {L.map((p) => (
      <li key={p.id}>
        <button type="button" onClick={() => verDeCerca(p.id)}>
          <Retrato id={p.id} ancho={96} />
          <span>
            <small>{CORTO[p.categoria]}</small>
            {p.nombre}
          </span>
          <b>{soles(p.precio)}</b>
        </button>
      </li>
    ))}
  </ul>
);

/** Una de las computadoras ya armadas de la isla. */
export function FichaEquipo() {
  const id = useTienda((s) => s.equipo),
    [visto, setVisto] = useState<IdEquipo | null>(id);
  if (id && id !== visto) setVisto(id);
  if (!visto) return null;
  const L = piezasDe(visto);
  return (
    <Hoja
      clase="de-equipo"
      abierta={!!id}
      clave={visto}
      tipo="Computadora armada"
      nombre={equipoDe(visto).nombre}
      precio={costo(L)}
      alCerrar={cerrarEquipo}
      encaja={visto}
      cuerpo={
        <>
          <p className="intro">{INTRO[visto]}</p>
          <Rinde L={L} />
          <Piezas L={L} />
        </>
      }
      pie={<LlevarTodo ids={L.map((p) => p.id)} en={visto} />}
    />
  );
}

/** La misma ficha cuando no hay escena 3D: con el retrato de la pieza. */
export function FichaPlana() {
  const id = useTienda((s) => s.ficha),
    [visto, setVisto] = useState(id);
  if (id && id !== visto) setVisto(id);
  const p = visto ? producto(visto) : null;
  return (
    <Dialogo
      abierto={!!id}
      alCerrar={cerrarFicha}
      titulo={p?.nombre ?? "Pieza"}
      clase="ficha-plana"
      pie={p && <Comprar key={`${visto}${!!id}`} p={p} />}
    >
      {p && (
        <div className="ficha-plana-cuerpo">
          <div className="foto">
            <Retrato id={p.id} />
          </div>
          <div>
            <Precio de={p.precio} />
            <Quedan id={p.id} />
            <Texto p={p} />
          </div>
        </div>
      )}
    </Dialogo>
  );
}
