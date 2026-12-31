import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { useShallow } from "zustand/react/shallow";
import { cuantos, soles, total, unidades } from "@motor/dinero";
import { moverPalanca } from "@motor/ui/palanca";
import { huecoDe } from "@motor/recuadro";
import { Corte, insistir, reabrir, sinRed } from "@motor/red";
import { desliza } from "@motor/ui/desliza";
import { Escaneado } from "@motor/ui/Codigo";
import { Dialogo, ensayarVentanas } from "@motor/ui/Dialogo";
import { Fallo } from "@motor/ui/Fallo";
import { cuidarFoco, useVuelta } from "@motor/ui/foco";
import { Fotogramas } from "@motor/ui/Fotogramas";
import { Aprenderas, Camino, Meta, type Tramo } from "@motor/ui/Meta";
import { Mientras } from "@motor/ui/Mientras";
import { Muestras } from "@motor/ui/Muestras";
import { useLibro } from "@motor/ventas/guardado";
import { porRecoger } from "@motor/ventas/recojo";
import { costo } from "../datos/compat";
import { piezasDe } from "../datos/equipos";
import { NOTAS } from "../datos/notas";
import { LOGRO, SIN_LOGROS, TITULO, tramos } from "../datos/meta";
import { PERSONAS } from "../datos/personas";
import { producto } from "../datos/productos";
import { empezada } from "../mesa/clase";
import { APP, libro } from "../ventas";
import {
  abrirAsesoria,
  abrirPanel,
  atender,
  avisosDelMundo,
  callar,
  cerrarNota,
  conectar,
  irATramo,
  cerrarPanel,
  deshacer,
  echar,
  elMundo,
  equipoDe,
  esEquipo,
  esPersona,
  hablar,
  irACaja,
  irAClase,
  irAMesa,
  irANota,
  irARecoger,
  recoger,
  tapada,
  useTienda,
} from "../tienda";
import { Barra, PanelAjustes } from "./Barra";
import { PanelCaja } from "./Caja";
import { PanelCarrito } from "./Carrito";
import { Catalogo, PanelCatalogo } from "./Catalogo";
import { Charla, Globo } from "./Charla";
import { Clase, PanelClase } from "./Clase";
import { Ficha, FichaEquipo, FichaPlana } from "./Ficha";
import { PanelGuia } from "./Guia";
import { Armar, Cerrar } from "./iconos";
import { CuboQueSeArma, Marca } from "./Marca";
import { Mesa } from "./Mesa";
import { Mostrador, Velo } from "./Mostrador";
import { CORTO, Quedan, Retrato, useHay } from "./piezas";

/** Quien escaneó un producto lo ve de inmediato: el 3D sigue cargando debajo. */
function Llega({ id }: { id: string }) {
  const p = producto(id),
    lleva = useTienda((s) => cuantos(s.carro, id) > 0),
    hay = useHay(id) > 0;
  return (
    <Escaneado
      foto={<Retrato id={id} />}
      nombre={p.nombre}
      precio={p.precio}
      intro={p.intro}
      quedan={<Quedan id={id} />}
      hay={hay}
      lleva={lleva}
      donde="el carrito"
      alEchar={() => echar(id)}
    />
  );
}
/** Mientras abre la tienda se van llenando los contactos de un zócalo. */
function Carga() {
  const fase = useTienda((s) => s.fase),
    motivo = useTienda((s) => s.motivo),
    cortada = useSyncExternalStore(sinRed.oir, sinRed.hay),
    llega = useTienda((s) => s.escaneado),
    p = useTienda((s) => s.avance),
    n = Math.round(p * 100);
  useEffect(() => (fase === "carga" ? ensayarVentanas() : undefined), [fase]);
  if (fase === "fallo")
    return (
      <Fallo marca={<Marca />} que="La tienda" motivo={motivo} alSeguir={() => useTienda.setState({ fase: "plana" })} />
    );
  return (
    <section
      className="carga"
      data-lista={fase === "lista"}
      aria-hidden={fase === "lista"}
      aria-label="Abriendo la tienda"
    >
      {llega ? <Llega id={llega} /> : <Aprenderas que={TITULO} tramos={tramos(SIN_LOGROS)} />}
      <CuboQueSeArma avance={p} />
      <p role="status">{cortada ? "Sin conexión. Sigue cuando vuelva." : "Abriendo la tienda"}</p>
      <progress className="oculto" max={100} value={n} aria-label="Abriendo la tienda">
        {n}%
      </progress>
      <Mientras key={fase} avance={p} alVer={() => abrirPanel("catalogo")} />
    </section>
  );
}

/** Los tramos de la meta, con el botón que lleva a cada uno. */
const useCamino = (): Tramo[] => {
  const l = useTienda((s) => s.logros);
  return tramos(l).map((t) => ({ ...t, hacer: () => irATramo[t.id]!() }));
};
function MiMeta() {
  const lista = useTienda((s) => s.fase === "lista" && !s.charla && !s.mostrador),
    L = useCamino();
  return lista ? <Meta tramos={L} alVer={() => abrirPanel("meta")} /> : null;
}
function PanelMeta() {
  const abierto = useTienda((s) => s.panel === "meta"),
    L = useCamino();
  return (
    <Dialogo abierto={abierto} alCerrar={cerrarPanel} titulo={TITULO} clase="media">
      <Camino tramos={L} logro={LOGRO} />
    </Dialogo>
  );
}

function Aviso() {
  const a = useTienda((s) => s.aviso),
    [encima, setEncima] = useState(false);
  useEffect(() => {
    if (!a || encima) return;
    const id = setTimeout(() => callar(a.n), a.accion ? 6500 : 4500);
    return () => clearTimeout(id);
  }, [a, encima]);
  return (
    <div className="aviso" role="status" onPointerEnter={() => setEncima(true)} onPointerLeave={() => setEncima(false)}>
      {a && (
        <div key={a.n} className="aviso-caja">
          <p>
            <b>{a.texto}</b>
            {a.detalle && <span>{a.detalle}</span>}
          </p>
          {a.accion && (
            <button
              type="button"
              className="enlace"
              onClick={() =>
                a.accion === "carrito" || a.accion === "meta"
                  ? abrirPanel(a.accion)
                  : a.accion === "mesa"
                    ? irAMesa()
                    : a.accion === "caja"
                      ? irACaja()
                      : a.accion === "ventas" || a.accion === "pedidos"
                        ? void atender(a.accion)
                        : a.accion === "recoger"
                          ? irARecoger()
                          : a.accion === "app"
                            ? location.assign(APP)
                            : deshacer()
              }
            >
              {
                {
                  carrito: "Ver carrito",
                  mesa: "Armarla",
                  deshacer: "Deshacer",
                  meta: "Ver mi meta",
                  caja: "Ir a la caja",
                  ventas: "Ver ventas",
                  pedidos: "Atenderlo",
                  recoger: "Ir a la caja",
                  app: "Descargar la app",
                }[a.accion]
              }
            </button>
          )}
          <button type="button" className="redondo" onClick={() => callar(a.n)} aria-label="Cerrar aviso">
            <Cerrar />
          </button>
        </div>
      )}
    </div>
  );
}

/** Lo que toca hacer ahora, abajo al centro: una sola cosa a la vez. */
function Pie() {
  const {
      fase,
      ficha,
      nota,
      charla,
      equipo,
      mesa,
      mostrador,
      pista,
      enCaja,
      yendoACaja,
      carro,
      cercaMesa,
      cerca,
      junto,
      clase,
      enClase,
    } = useTienda(
      useShallow((s) => ({
        fase: s.fase,
        ficha: s.ficha,
        nota: s.nota,
        charla: s.charla,
        equipo: s.equipo,
        mesa: s.mesa,
        mostrador: s.mostrador,
        pista: s.pista,
        enCaja: s.enCaja,
        yendoACaja: s.yendoACaja,
        carro: s.carro,
        cercaMesa: s.cercaMesa,
        cerca: s.cerca,
        junto: s.junto,
        clase: s.clase,
        enClase: s.enClase,
      })),
    ),
    listo = porRecoger(useLibro(libro).ventas),
    n = unidades(carro);
  if (fase !== "lista" || ficha || nota || charla || equipo || mesa || mostrador) return null;
  if (yendoACaja)
    return (
      <div className="pie">
        <p>Yendo a la caja</p>
        <button type="button" className="enlace" onClick={() => abrirPanel("caja")}>
          Abrirla ya
        </button>
      </div>
    );
  if (enCaja && listo)
    return (
      <div className="pie accion">
        <button type="button" className="principal" onClick={() => void recoger(listo.numero)}>
          {listo.cobrada ? "Recoger" : "Pagar y recoger"} el {listo.numero}
          {!listo.cobrada && <span className="importe">{soles(listo.total)}</span>}
        </button>
        {n > 0 && (
          <button type="button" className="secundario" onClick={irACaja}>
            Pasar por caja
          </button>
        )}
      </div>
    );
  if (enCaja)
    return n ? (
      <div className="pie accion">
        <button type="button" className="principal" onClick={irACaja}>
          Pasar por caja<span className="importe">{soles(total(carro, (id) => producto(id).precio))}</span>
        </button>
      </div>
    ) : (
      <div className="pie">
        <p>Aquí se paga. Tu carrito está vacío.</p>
        <button type="button" className="enlace" onClick={() => void atender()}>
          Atender yo la caja
        </button>
      </div>
    );
  if (cercaMesa && !enClase) {
    const aprender = empezada(clase) ? "Seguir con la clase" : "Aprender a armar";
    return (
      <div className="pie accion">
        <button type="button" className="principal" onClick={irAMesa}>
          <Armar />
          Armar mi PC
        </button>
        <button type="button" className="secundario" onClick={() => irAClase()}>
          {aprender}
        </button>
      </div>
    );
  }
  if (junto)
    return (
      <div className="pie suelto">
        <button type="button" className="enlace" onClick={() => hablar(junto)}>
          Hablar con {PERSONAS[junto].nombre}
        </button>
      </div>
    );
  if (cerca)
    return (
      <div className="pie suelto">
        <button type="button" className="enlace" onClick={() => irANota(cerca)}>
          {cerca === "guia" ? "Qué tiene que coincidir" : "Qué hace cada pieza"}
        </button>
      </div>
    );
  if (pista)
    return (
      <div className="pie">
        <p>
          <span className="con-raton">Haz clic en el piso para caminar y en una pieza para verla de cerca.</span>
          <span className="con-dedo">
            Toca el piso para caminar y una pieza para verla de cerca. Arrastra para mirar.
          </span>
        </p>
        <button
          type="button"
          className="redondo"
          onClick={() => useTienda.setState({ pista: false })}
          aria-label="Ocultar ayuda"
        >
          <Cerrar />
        </button>
      </div>
    );
  return null;
}
/** Lo que cuenta una pared. No la tapa: se lee mirándola. */
function Nota() {
  const id = useTienda((s) => s.nota),
    ref = useRef<HTMLElement>(null);
  useEffect(() => {
    const e = ref.current;
    if (!id || !e) return;
    elMundo()?.leer({ nota: id, hueco: () => huecoDe(e) });
    return () => elMundo()?.leer(null);
  }, [id]);
  useVuelta(!!id);
  if (!id) return null;
  const n = NOTAS[id];
  return (
    <section ref={ref} className="nota" data-teclado="camina" role="status" aria-labelledby="nota-titulo">
      <div ref={desliza} className="nota-texto desliza vertical">
        <h2 id="nota-titulo">{n.titulo}</h2>
        {n.parrafos.map((p) => (
          <p key={p}>{p}</p>
        ))}
      </div>
      <button
        type="button"
        className="enlace"
        onClick={() => (n.accion === "armar" ? irAMesa() : abrirAsesoria("nueva"))}
      >
        {n.accion === "armar" ? "Ir a la mesa de armado" : "Ayúdame a elegir"}
      </button>
      <button type="button" className="redondo" onClick={cerrarNota} aria-label="Cerrar">
        <Cerrar />
      </button>
    </section>
  );
}
function Senalada() {
  const id = useTienda((s) => (s.ficha ? null : s.senalada)),
    enClase = useTienda((s) => s.enClase && s.mesa !== null),
    [visto, setVisto] = useState(id);
  if (id && id !== visto) setVisto(id);
  const e = visto ? esEquipo(visto) : null,
    q = visto ? esPersona(visto) : null,
    nombre = q ? PERSONAS[q].nombre : e ? equipoDe(e).nombre : visto ? producto(visto).nombre : "",
    precio = q || !visto ? null : e ? costo(piezasDe(e)) : producto(visto).precio;
  if (enClase && visto && !e && !q)
    return (
      <span className="senalada" data-abierta={!!id}>
        <b>{CORTO[producto(visto).categoria]}</b>
        <span>{nombre}</span>
      </span>
    ); // en la clase importa qué es, no cuánto cuesta
  return (
    <span className="senalada" data-abierta={!!id}>
      {visto && (
        <>
          <span>{nombre}</span>
          <b>{q ? PERSONAS[q].cargo : soles(precio!)}</b>
        </>
      )}
    </span>
  );
}

function Taller() {
  const caja = useRef<HTMLDivElement>(null),
    etiqueta = useRef<HTMLDivElement>(null),
    globo = useRef<HTMLDivElement>(null),
    aro = useRef<HTMLDivElement>(null),
    panel = useTienda((s) => s.panel),
    fps = useTienda((s) => s.ajustes.fps),
    fase = useTienda((s) => s.fase),
    enClase = useTienda((s) => s.enClase && s.mesa !== null);
  useEffect(() => {
    let vivo = true,
      quita = (): void => undefined;
    const lienzo = document.createElement("canvas");
    caja.current!.append(lienzo);
    const palanca = (p: Parameters<typeof moverPalanca>[1]): void => moverPalanca(aro.current, p);
    (async () => {
      const { Mundo } = await insistir(() => import("../escena/mundo"), [600]);
      if (!vivo) return;
      const s = useTienda.getState(),
        m = new Mundo(
          lienzo,
          {
            nivel: s.ajustes.calidad,
            quieto: s.ajustes.quieto,
            sonido: s.ajustes.sonido,
            lejos: s.ajustes.lejos,
            recursos: "./recursos/",
            carro: [], // se cuadra al conectar, con lo suelto y lo armado
          },
          { ...avisosDelMundo, palanca },
        );
      quita = () => m.destruir();
      m.etiqueta = etiqueta.current;
      m.globo = globo.current;
      await m.cargar();
      if (!vivo) return;
      conectar(m);
      m.empezar();
      if (useTienda.getState().panel) m.pausar(true);
    })().catch((e: unknown) => {
      if (!vivo) return;
      console.error(e);
      const corte = e instanceof Corte;
      if (!corte || !reabrir()) useTienda.setState({ fase: "fallo", motivo: corte ? "red" : "equipo" });
    });
    return () => {
      vivo = false;
      conectar(null);
      quita();
      lienzo.remove();
    };
  }, []);
  // lo que se pida o se venda desde un celular unido se ve aquí en unos segundos
  useEffect(() => libro.nube?.seguir(), []);
  useEffect(() => {
    if (fase === "lista") elMundo()?.pausar(!!panel);
  }, [panel, fase]);
  return (
    <>
      <div
        ref={caja}
        className="lienzo"
        tabIndex={-1}
        role="application"
        aria-label="Tienda de computadoras en 3D. Con las flechas o W A S D se camina. En el catálogo están las mismas piezas."
      />
      <div ref={etiqueta} className="sigue" aria-hidden="true">
        <Senalada />
      </div>
      <Globo caja={globo} />
      <div ref={aro} className="palanca" data-abierta="false" aria-hidden="true">
        <i />
      </div>
      <Ficha />
      <FichaEquipo />
      {enClase ? <Clase /> : <Mesa />}
      <Mostrador />
      <MiMeta />
      <Nota />
      <Charla />
      <Pie />
      {fps && fase === "lista" && <Fotogramas lee={() => elMundo()?.estadisticas() ?? null} />}
    </>
  );
}

export function Tienda() {
  const plana = useTienda((s) => s.fase === "plana"),
    sin3D = useTienda((s) => s.motivo === "navegador"),
    cargando = useTienda((s) => s.fase === "carga"),
    atras = useTienda(tapada);
  useEffect(cuidarFoco, []);
  return (
    <>
      {!plana && (
        <button type="button" className="saltar" onClick={() => abrirPanel("catalogo")}>
          Ir al catálogo
        </button>
      )}
      <Barra />
      {plana ? (
        <main className="plana">
          <h1 className="oculto" tabIndex={-1}>
            Al Cubo, tienda de computadoras
          </h1>
          <p className="plana-nota">
            {sin3D && "Este navegador no muestra la tienda en 3D. "}
            Aquí tienes el catálogo completo{sin3D ? "" : ", sin 3D"}: se compra igual.{" "}
            <button type="button" className="enlace" onClick={() => abrirAsesoria()}>
              Pedir asesoría
            </button>{" "}
            <button type="button" className="enlace" onClick={() => abrirPanel("clase")}>
              Aprender a armar una PC
            </button>
            {!sin3D && (
              <button type="button" className="enlace" onClick={() => location.reload()}>
                Abrir en 3D
              </button>
            )}
          </p>
          <Catalogo />
        </main>
      ) : (
        <main inert={atras}>
          <h1 className="oculto">Al Cubo, tienda de computadoras en 3D</h1>
          <Taller />
        </main>
      )}
      <Aviso />
      {plana ? (
        <FichaPlana />
      ) : (
        <>
          <Velo />
          <PanelCatalogo />
          <PanelAjustes />
          {cargando && <Muestras />}
          <Carga />
        </>
      )}
      <PanelMeta />
      <PanelGuia />
      <PanelClase />
      <PanelCarrito />
      <PanelCaja />
    </>
  );
}
