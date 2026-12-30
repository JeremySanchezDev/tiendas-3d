import { useEffect, useRef, useState } from "react";
import { cuantos, soles } from "@motor/dinero";
import { TECLAS } from "../acciones";
import { Tecla } from "./Accion";
import { LUCES, MASCOTAS, producto, type Producto } from "../datos/productos";
import { altoCm } from "../datos/plano";
import { type Cultivo, CULTIVOS } from "../huerto/parcela";
import { atajo, cerrarFicha, devolver, echar, deChacra, elMundo, irASembrar, TOPE, useTienda, verParte } from "../tienda";
import { saber, seConoce } from "../datos/conocer";
import { Cerrar, Girar, Gota, Huella, Regla, SignoLuz } from "./iconos";
import { desliza } from "@motor/ui/desliza";
import { Codigo } from "@motor/ui/Codigo";
import { Dialogo } from "@motor/ui/Dialogo";
import { useVuelta } from "@motor/ui/foco";
import { masCerca } from "@motor/ui/puntos";
import { Cantidad, franja, Quedan, Retrato, useHay } from "./piezas";
import { Conocer, ConocerPlano, Cuidar, CuidarPlano, Hoja, idPestana, Pestanas } from "./Saber";

function Cuidados({ p }: { p: Producto }) {
  if (!p.luz)
    return (
      <dl className="cuidados">
        <div>
          <dt>
            <Regla />
            Tamaño
          </dt>
          <dd>{altoCm(p.id)} cm de alto</dd>
        </div>
      </dl>
    );
  return (
    <dl className="cuidados">
      <div>
        <dt>
          <SignoLuz luz={p.luz} />
          Luz
        </dt>
        <dd>{p.luzTexto ?? LUCES[p.luz].nombre}</dd>
      </div>
      <div>
        <dt>
          <Gota />
          Riego
        </dt>
        <dd>{p.riegoTexto}</dd>
      </div>
      <div>
        <dt>
          <Huella />
          Mascotas
        </dt>
        <dd>{p.mascotasTexto ?? MASCOTAS[p.mascotas!]}</dd>
      </div>
      <div>
        <dt>
          <Regla />
          Tamaño
        </dt>
        <dd>{altoCm(p.id)} cm con maceta</dd>
      </div>
    </dl>
  );
}
function Comprar({ p }: { p: Producto }) {
  const [n, setN] = useState(1),
    llevas = useTienda((s) => cuantos(s.carro, p.id)),
    plana = useTienda((s) => s.fase === "plana"),
    hay = useHay(p.id),
    quedan = Math.min(TOPE, hay) - llevas;
  return (
    <div className="ficha-pie comprar">
      {llevas > 0 && (
        <p className="menor">
          Ya llevas {llevas} en la carretilla.{" "}
          <button type="button" className="enlace" onClick={() => devolver(p.id)}>
            {llevas > 1 ? `Devolver ${p.luz ? "una" : "uno"}` : "Devolver"}
          </button>
        </p>
      )}
      <div className="comprar-fila">
        <Cantidad n={n} cambia={(k) => setN(Math.min(k, Math.max(1, quedan)))} maximo={quedan} de={p.nombre} />
        <button type="button" className="principal" disabled={quedan < 1} onClick={() => echar(p.id, n)}>
          {hay ? "Poner en la carretilla" : "Agotado"}
          {n > 1 && <span className="importe">{soles(p.precio * n)}</span>}
          {!plana && !deChacra(p.id) && <Tecla k="E" />}
        </button>
      </div>
      {!plana && (
        <button type="button" className="secundario" onClick={cerrarFicha}>
          {deChacra(p.id) ? "Ahora no" : "Dejar en su sitio"}
          {!deChacra(p.id) && <Tecla k={TECLAS.salir} />}
        </button>
      )}
    </div>
  );
}
const Texto = ({ p }: { p: Producto }) => (
  <>
    <p className="intro">{p.intro}</p>
    <Cuidados p={p} />
    <p className="consejo">
      <b>Consejo:</b> {p.consejo[0]!.toLowerCase() + p.consejo.slice(1)}
    </p>
    <Codigo key={p.id} tienda="raiz-cuadrada" id={p.id} nombre={p.nombre} />
  </>
);

/** Con poco alto (celular echado) o buen ancho la ficha va al costado; en un celular de pie, abajo. */
const LATERAL = "(min-width: 760px), (max-height: 520px) and (orientation: landscape)";

/** Lo que se puede tocar en la planta que se tiene delante: un punto sobre cada parte que se cuenta. */
function Puntos({ id, abierta, lista }: { id: string; abierta: boolean; lista: boolean }) {
  const ref = useRef<HTMLDivElement>(null),
    parte = useTienda((s) => s.parte),
    vistas = useTienda((s) => s.cuaderno[id] ?? 0),
    se = useTienda((s) => s.pestana === "conocer" && !s.prueba),
    P = seConoce(id) ? saber(id)!.partes : [];
  useEffect(() => {
    const m = elMundo();
    if (!m || !lista) return;
    m.puntos = ref.current;
    return () => {
      m.puntos = null;
    };
  }, [lista]);
  return (
    <div
      ref={ref}
      className="partes"
      data-teclado
      data-listos="false"
      data-abierta={abierta && se && P.length > 0}
      role="group"
      aria-label="Partes que puedes tocar"
    >
      {P.map(
        (q, i) =>
          q.id && (
            <button
              key={`${id}.${q.id}`}
              type="button"
              className="parte"
              data-p={q.id}
              data-vista={!!(vistas & (1 << i))}
              aria-pressed={i === parte}
              aria-label={q.titulo}
              onClick={(e) => {
                const cual = masCerca(e, q.id!);
                verParte(P.findIndex((x) => x.id === cual));
              }}
            >
              <i />
            </button>
          ),
      )}
    </div>
  );
}

/** La etiqueta de la planta, en grande. No tapa la tienda: la planta se sigue girando a su lado. */
/** Las canastas también se pueden traer con las propias manos. */
function Cosecharla({ id }: { id: string }) {
  const c = (Object.keys(CULTIVOS) as Cultivo[]).find((x) => CULTIVOS[x].producto === id);
  return c ? (
    <button type="button" className="enlace" onClick={() => void irASembrar(c)}>
      Cosecharla yo en la chacra
    </button>
  ) : null;
}
export function Ficha() {
  const id = useTienda((s) => (s.ficha && !deChacra(s.ficha) ? s.ficha : null)),
    enMano = useTienda((s) => !!s.enMano && s.enMano === s.ficha),
    lista = useTienda((s) => s.fase === "lista"),
    [visto, setVisto] = useState(id),
    ref = useRef<HTMLElement>(null),
    titulo = useRef<HTMLHeadingElement>(null);
  if (id && id !== visto) setVisto(id);
  const p = visto ? producto(visto) : null,
    abierta = !!id;
  // la escena centra la planta en el hueco que deja libre la ficha
  useEffect(() => {
    const e = ref.current;
    if (!e || !abierta || !lista) return;
    const mide = (): void => {
      const W = innerWidth,
        H = innerHeight,
        arriba = document.querySelector(".barra")?.getBoundingClientRect().bottom ?? 0;
      elMundo()?.libre(
        matchMedia(LATERAL).matches
          ? {
              x: 0,
              y: arriba * 0.5,
              ancho: Math.max(120, W - e.offsetWidth - 20),
              alto: Math.max(120, H - arriba * 0.5 - 64),
            }
          : { x: 0, y: arriba, ancho: W, alto: Math.max(120, H - e.offsetHeight - arriba) },
      );
    };
    const o = new ResizeObserver(mide);
    o.observe(e);
    addEventListener("resize", mide);
    mide();
    return () => {
      o.disconnect();
      removeEventListener("resize", mide);
    };
  }, [abierta, visto, lista]);
  const pestana = useTienda((s) => s.pestana),
    parte = useTienda((s) => s.parte),
    mal = useTienda((s) => s.mal);
  // cada cosa se empieza a leer por arriba
  useEffect(() => {
    for (const e of ref.current?.querySelectorAll(".ficha-cuerpo") ?? []) e.scrollTo(0, 0);
  }, [abierta, visto, pestana, parte, mal]);
  // si lo que se tocó ya no está a la vista, el foco pasa a la pestaña
  useEffect(() => {
    const a = document.activeElement;
    if (abierta && a?.closest(".hoja[hidden]"))
      document.getElementById(idPestana(pestana))?.focus({ preventScroll: true });
  }, [pestana, abierta]);
  useVuelta(abierta);
  // quien usa teclado o lector de pantalla llega directo a la ficha
  useEffect(() => {
    if (!abierta) return;
    const f = (): void => titulo.current?.focus({ preventScroll: true }),
      d = document.querySelector("dialog[open]");
    if (!d) {
      f();
      return;
    }
    d.addEventListener("close", f, { once: true });
    return () => d.removeEventListener("close", f);
  }, [abierta, visto]);
  if (!p) return null;
  const se = seConoce(p.id),
    compra = (
      <>
        <div ref={desliza} className="ficha-cuerpo desliza vertical">
          <p className="precio">
            {soles(p.precio)} <Quedan id={p.id} />
          </p>
          <Texto p={p} />
          {p.zona === "huerto" && <Cosecharla id={p.id} />}
        </div>
        <Comprar key={`${visto}${abierta}`} p={p} />
      </>
    );
  return (
    <>
      <section
        ref={ref}
        className="ficha"
        data-pestana={se ? pestana : undefined}
        data-abierta={abierta}
        data-teclado
        inert={!abierta}
        aria-labelledby="ficha-nombre"
        onKeyDown={(e) => {
          if (e.repeat || e.ctrlKey || e.metaKey || e.altKey || !/^Key[EX]$/.test(e.code)) return;
          if ((e.target as HTMLElement).matches("input, textarea, select")) return;
          const f = atajo(e.code);
          if (!f) return;
          e.preventDefault();
          f();
        }}
        style={franja(p)}
      >
        <button type="button" className="redondo" onClick={cerrarFicha} aria-label="Cerrar la ficha">
          <Cerrar />
        </button>
        <header className="ficha-cabeza">
          <h2 id="ficha-nombre" ref={titulo} tabIndex={-1}>
            {p.nombre}
          </h2>
          {p.cientifico && <p className="cientifico">{p.cientifico}</p>}
          {se && <Pestanas />}
        </header>
        {se ? (
          <>
            <Hoja de="comprar">{compra}</Hoja>
            <Hoja de="conocer">
              <Conocer id={p.id} />
            </Hoja>
            <Hoja de="cuidar">
              <Cuidar p={p} />
            </Hoja>
          </>
        ) : (
          <div className="hoja">{compra}</div>
        )}
      </section>
      <Puntos id={p.id} abierta={abierta} lista={lista} />
      <div className="girar" data-abierta={enMano} inert={!enMano}>
        <button type="button" onClick={() => elMundo()?.girarPlanta(-1)} aria-label="Girar a la izquierda">
          <Girar />
        </button>
        <span>
          <span className="con-raton">Arrastra para girarla</span>
          <span className="con-dedo">Gírala con el dedo</span>
        </span>
        <button
          type="button"
          className="espejo"
          onClick={() => elMundo()?.girarPlanta(1)}
          aria-label="Girar a la derecha"
        >
          <Girar />
        </button>
      </div>
    </>
  );
}

/** La misma ficha cuando no hay escena 3D: con el retrato de la planta y todo por escrito. */
export function FichaPlana() {
  const plana = useTienda((s) => s.fase === "plana"),
    id = useTienda((s) => (s.ficha && (s.fase === "plana" || deChacra(s.ficha)) ? s.ficha : null)),
    [visto, setVisto] = useState(id);
  if (id && id !== visto) setVisto(id);
  const p = visto ? producto(visto) : null,
    compra = p && (
      <>
        <p className="precio">
          {soles(p.precio)} <Quedan id={p.id} />
        </p>
        <Texto p={p} />
        {!plana && <Cosecharla id={p.id} />}
      </>
    );
  return (
    <Dialogo
      abierto={!!id}
      alCerrar={cerrarFicha}
      titulo={p?.nombre ?? "Planta"}
      clase="ficha-plana"
      pie={p && <Comprar key={`${visto}${!!id}`} p={p} />}
    >
      {p && (
        <div key={p.id} className="ficha-plana-cuerpo" style={franja(p)}>
          <div className="foto">
            <Retrato id={p.id} />
          </div>
          <div>
            {p.cientifico && <p className="cientifico">{p.cientifico}</p>}
            {seConoce(p.id) ? (
              <>
                <Pestanas />
                <Hoja de="comprar">{compra}</Hoja>
                <Hoja de="conocer">
                  <ConocerPlano id={p.id} />
                </Hoja>
                <Hoja de="cuidar">
                  <CuidarPlano p={p} />
                </Hoja>
              </>
            ) : (
              compra
            )}
          </div>
        </div>
      )}
    </Dialogo>
  );
}
