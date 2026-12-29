import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { cuantos, soles, total, unidades } from "@motor/dinero";
import type { Palanca } from "@motor/entrada";
import { huecoDe } from "@motor/recuadro";
import { Corte, insistir, reabrir, sinRed } from "@motor/red";
import { cuantasConoce, saber, SABERES } from "../datos/conocer";
import { LOGRO, TITULO, tramos } from "../datos/meta";
import { type IdNota, NOTAS } from "../datos/notas";
import { PERSONAS } from "../datos/personas";
import { producto } from "../datos/productos";
import { APP, libro } from "../ventas";
import {
  abrirPanel,
  atender,
  avisosDelMundo,
  callar,
  cerrarNota,
  cerrarPanel,
  esPersona,
  hablar,
  irATramo,
  conectar,
  darPista,
  echar,
  dejarPista,
  elMundo,
  irACaja,
  irAChacra,
  irAlHuerto,
  irANota,
  irARecoger,
  mostrarla,
  recoger,
  tapada,
  useTienda,
} from "../tienda";
import { desliza } from "@motor/ui/desliza";
import { Escaneado } from "@motor/ui/Codigo";
import { useLibro } from "@motor/ventas/guardado";
import { porRecoger } from "@motor/ventas/recojo";
import { Dialogo, ensayarVentanas } from "@motor/ui/Dialogo";
import { Fallo } from "@motor/ui/Fallo";
import { cuidarFoco, useVuelta } from "@motor/ui/foco";
import { Fotogramas } from "@motor/ui/Fotogramas";
import { Aprenderas, Camino, Meta, type Tramo } from "@motor/ui/Meta";
import { Mientras } from "@motor/ui/Mientras";
import { Muestras } from "@motor/ui/Muestras";
import { Barra, PanelAjustes } from "./Barra";
import { PanelCaja } from "./Caja";
import { PanelCarretilla } from "./Carretilla";
import { Catalogo, PanelCatalogo } from "./Catalogo";
import { Chacra, NotaChacra, Velo } from "./Chacra";
import { Charla, Globo } from "./Charla";
import { PanelCuaderno } from "./Cuaderno";
import { Ficha, FichaPlana } from "./Ficha";
import { PanelGuia } from "./Guia";
import { Huerto } from "./Huerto";
import { Marca, RaizQueCrece } from "./Marca";
import { Mostrador } from "./Mostrador";
import { Brote, Cerrar } from "./iconos";
import { Quedan, Retrato, useHay } from "./piezas";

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
      donde="la carretilla"
      alEchar={() => echar(id)}
    />
  );
}
/** Lo que se ve mientras abre el vivero. */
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
      <Fallo marca={<Marca />} que="El vivero" motivo={motivo} alSeguir={() => useTienda.setState({ fase: "plana" })} />
    );
  return (
    <section
      className="carga"
      data-lista={fase === "lista"}
      aria-hidden={fase === "lista"}
      aria-label="Abriendo el vivero"
    >
      {llega ? <Llega id={llega} /> : <Aprenderas que={TITULO} tramos={tramos({}, [])} />}
      <RaizQueCrece avance={p} />
      <p role="status">{cortada ? "Sin conexión. Sigue cuando vuelva." : "Abriendo el vivero"}</p>
      <progress className="oculto" max={100} value={n} aria-label="Abriendo el vivero">
        {n}%
      </progress>
      <Mientras key={fase} avance={p} alVer={() => abrirPanel("catalogo")} />
    </section>
  );
}

/** Los tramos de la meta, con el botón que lleva a cada uno. */
const useCamino = (): Tramo[] => {
  const cuaderno = useTienda((s) => s.cuaderno),
    curadas = useTienda((s) => s.curadas);
  return tramos(cuaderno, curadas).map((t) => ({ ...t, hacer: () => irATramo[t.id]!() }));
};
function MiMeta() {
  const lista = useTienda((s) => s.fase === "lista" && !s.charla && !s.huerto && !s.chacra && !s.mostrador),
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
    enHuerto = useTienda((s) => !!s.huerto || !!s.chacra),
    [encima, setEncima] = useState(false);
  useEffect(() => {
    if (!a || (encima && !enHuerto)) return;
    const id = setTimeout(() => callar(a.n), a.accion ? 6000 : 4500);
    return () => clearTimeout(id);
  }, [a, encima, enHuerto]);
  if (enHuerto) return null; // ahí lo dice la bandeja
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
                a.accion === "ventas" || a.accion === "pedidos"
                  ? void atender(a.accion === "ventas" ? "ventas" : "pedidos")
                  : a.accion === "app"
                    ? location.assign(APP)
                    : a.accion === "recoger"
                      ? irARecoger()
                      : abrirPanel(a.accion!)
              }
            >
              {
                {
                  meta: "Ver mi meta",
                  carretilla: "Ver carretilla",
                  ventas: "Ver ventas",
                  pedidos: "Atenderlo",
                  app: "Descargar la app",
                  recoger: "Ir a la caja",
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

const CONOCER: Record<IdNota, string> = {
  caballito: "Conocer el caballito de totora",
  kene: "Conocer el kené de la selva",
  canal: "Conocer el canal de Cumbemayo",
  clarin: "Conocer el clarín",
};
/** Lo que toca hacer ahora, abajo al centro: una sola cosa a la vez. */
function Pie() {
  const {
      fase,
      ficha,
      nota,
      charla,
      junto,
      pista,
      enCaja,
      yendoACaja,
      carro,
      cercaHuerto,
      cerca,
      huerto,
      chacra,
      mostrador,
      busca,
      invita,
      cuaderno,
    } = useTienda(),
    listo = porRecoger(useLibro(libro).ventas),
    n = unidades(carro),
    sabe = cuantasConoce(cuaderno);
  if (fase !== "lista" || ficha || nota || charla || huerto || chacra || mostrador) return null;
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
        <p>Aquí se paga. Tu carretilla está vacía.</p>
        <button type="button" className="enlace" onClick={() => void atender()}>
          Atender yo la caja
        </button>
      </div>
    );
  if (cercaHuerto)
    return (
      <div className="pie accion">
        <button type="button" className="principal" onClick={irAlHuerto}>
          <Brote />
          Trabajar la tierra
        </button>
        <button type="button" className="secundario" onClick={() => void irAChacra()}>
          Ir a la chacra
        </button>
      </div>
    );
  if (busca)
    return (
      <div className="pie largo" role="status">
        <p>
          <b>Pista:</b> {saber(busca)!.pista}
        </p>
        <button type="button" className="enlace" onClick={mostrarla}>
          Muéstramela
        </button>
        <button type="button" className="redondo" onClick={dejarPista} aria-label="Dejar de buscar">
          <Cerrar />
        </button>
      </div>
    );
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
          {CONOCER[cerca]}
        </button>
      </div>
    );
  if (invita)
    return (
      <div className="pie largo">
        <p>
          {sabe
            ? `Ya conoces ${sabe} de ${SABERES.length} plantas.`
            : `En el vivero hay ${SABERES.length} plantas por conocer.`}{" "}
          ¿Buscas {sabe ? "otra" : "una"} con una pista?
        </p>
        <button type="button" className="enlace" onClick={darPista}>
          Dame una pista
        </button>
        <button type="button" className="redondo" onClick={dejarPista} aria-label="Ahora no">
          <Cerrar />
        </button>
      </div>
    );
  if (pista)
    return (
      <div className="pie">
        <p>
          <span className="con-raton">Haz clic en el piso para caminar y en una planta para verla de cerca.</span>
          <span className="con-dedo">
            Toca el piso para caminar y una planta para verla de cerca. Arrastra para mirar.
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
/** Lo que se cuenta de una pieza, y la siguiente parada por costa, selva y sierra. No tapa la pieza: se lee mirándola. */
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
      <div className="nota-pie">
        <span>
          {n.region}, {n.lugar}
        </span>
        <button type="button" className="enlace" onClick={() => irANota(n.sigue)}>
          Ver la {NOTAS[n.sigue].region.toLowerCase()}
        </button>
      </div>
      <button type="button" className="redondo" onClick={cerrarNota} aria-label="Cerrar">
        <Cerrar />
      </button>
    </section>
  );
}
function Senalada() {
  const id = useTienda((s) => (s.ficha ? null : s.senalada)),
    [visto, setVisto] = useState(id);
  if (id && id !== visto) setVisto(id);
  const q = visto ? esPersona(visto) : null,
    p = visto && !q ? producto(visto) : null;
  return (
    <span className="senalada" data-abierta={!!id}>
      {q && (
        <>
          {PERSONAS[q].nombre} <b>{PERSONAS[q].cargo}</b>
        </>
      )}
      {p && (
        <>
          {p.nombre} <b>{soles(p.precio)}</b>
        </>
      )}
    </span>
  );
}

function Vivero() {
  const caja = useRef<HTMLDivElement>(null),
    etiqueta = useRef<HTMLDivElement>(null),
    aro = useRef<HTMLDivElement>(null),
    globo = useRef<HTMLDivElement>(null),
    panel = useTienda((s) => s.panel),
    fps = useTienda((s) => s.ajustes.fps),
    fase = useTienda((s) => s.fase);
  useEffect(() => {
    let vivo = true,
      quita = (): void => undefined;
    const lienzo = document.createElement("canvas");
    caja.current!.append(lienzo);
    /** La palanca sigue al dedo en cada movimiento: se mueve directo, sin pasar por React. */
    const palanca = (p: Palanca | null): void => {
      const e = aro.current;
      if (!e) return;
      e.dataset.abierta = String(!!p);
      if (!p) return;
      const x = p.x - p.x0,
        y = p.y - p.y0,
        r = Math.max(1, Math.hypot(x, y) / 44);
      e.style.transform = `translate(${p.x0}px, ${p.y0}px)`;
      (e.firstElementChild as HTMLElement).style.transform = `translate(${x / r}px, ${y / r}px)`;
    };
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
            carro: s.carro,
          },
          { ...avisosDelMundo, palanca },
        );
      quita = () => m.destruir();
      m.etiqueta = etiqueta.current;
      m.globo = globo.current;
      await m.cargar();
      if (!vivo) return;
      conectar(m, s.carro);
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
        aria-label="Vivero en 3D. Con las flechas o W A S D se camina. En el catálogo están los mismos productos."
      />
      <div ref={etiqueta} className="sigue-planta" aria-hidden="true">
        <Senalada />
      </div>
      <Globo caja={globo} />
      <div ref={aro} className="palanca" data-abierta="false" aria-hidden="true">
        <i />
      </div>
      <Ficha />
      <Huerto />
      <Chacra />
      <NotaChacra />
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
            Raíz Cuadrada, vivero
          </h1>
          <p className="plana-nota">
            {sin3D && "Este navegador no muestra el vivero en 3D. "}
            Aquí tienes el catálogo completo{sin3D ? "" : ", sin 3D"}: se compra igual.{" "}
            <span>
              <button type="button" className="enlace" onClick={() => abrirPanel("guia")}>
                Ayúdame a elegir
              </button>
              <button type="button" className="enlace" onClick={() => abrirPanel("cuaderno")}>
                Conocer las plantas
              </button>
              {!sin3D && (
                <button type="button" className="enlace" onClick={() => location.reload()}>
                  Abrir en 3D
                </button>
              )}
            </span>
          </p>
          <Catalogo />
        </main>
      ) : (
        <main inert={atras}>
          <h1 className="oculto">Raíz Cuadrada, vivero en 3D</h1>
          <Vivero />
        </main>
      )}
      <Aviso />
      <FichaPlana />
      {!plana && (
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
      <PanelCuaderno />
      <PanelCarretilla />
      <PanelCaja />
    </>
  );
}
