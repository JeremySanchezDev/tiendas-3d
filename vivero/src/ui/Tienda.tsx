import { tierra, tierraDe } from "../datos/chacra";
import { CULTIVOS } from "../huerto/parcela";
import { type CSSProperties, Fragment, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { cuantos, soles, total, unidades } from "@motor/dinero";
import type { Palanca } from "@motor/entrada";
import { huecoDe } from "@motor/recuadro";
import { Corte, insistir, reabrir, sinRed } from "@motor/red";
import { cuantasConoce, saber, SABERES } from "../datos/conocer";
import { LOGRO, TITULO, tramos } from "../datos/meta";
import { NOTAS } from "../datos/notas";
import { PERSONAS } from "../datos/personas";
import { CONOCER, TECLAS } from "../acciones";
import { deTierra, existe, producto, type Uso, USOS } from "../datos/productos";
import { libro } from "../ventas";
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
  COMPRA_PARA_COSECHAR,
  cosecharYo,
  llevarUno,
  mostrarCodigo,
  totalCarro,
  irANota,
  mostrarla,
  recoger,
  seguirAviso,
  tapada,
  useTienda,
} from "../tienda";
import { desliza } from "@motor/ui/desliza";
import { Escaneado } from "@motor/ui/Codigo";
import { useLibro } from "@motor/ventas/guardado";
import { paraLlevar } from "@motor/ventas/recojo";
import { Dialogo, ensayarVentanas } from "@motor/ui/Dialogo";
import { Fallo } from "@motor/ui/Fallo";
import { cuidarFoco, useVuelta } from "@motor/ui/foco";
import { Fotogramas } from "@motor/ui/Fotogramas";
import { Camino, type Tramo } from "@motor/ui/Meta";
import { Mientras } from "@motor/ui/Mientras";
import { Muestras } from "@motor/ui/Muestras";
import { Mira, Tecla, TeclaE } from "./Accion";
import { Barra, PanelAjustes } from "./Barra";
import { PanelCaja } from "./Caja";
import { PanelCarretilla } from "./Carretilla";
import { Catalogo, PanelCatalogo } from "./Catalogo";
import { Chacra, NotaChacra, Velo } from "./Chacra";
import { Celular, Revision } from "./Celular";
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
/** A qué se viene, en dos líneas, mientras abre. */
function Bienvenida() {
  return (
    <div className="bienvenida">
      <h2>Compra, cosecha y aprende</h2>
      <p>Un vivero con plantas de la costa, la sierra y la selva.</p>
    </div>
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
      {llega ? <Llega id={llega} /> : <Bienvenida />}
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
/** La meta no ocupa la vista: se abre desde el cuaderno o desde el aviso que cuenta un avance. */
function PanelMeta() {
  const abierto = useTienda((s) => s.panel === "meta"),
    L = useCamino();
  return (
    <Dialogo abierto={abierto} alCerrar={cerrarPanel} titulo={TITULO} clase="media">
      <Camino tramos={L} logro={LOGRO} />
    </Dialogo>
  );
}

/** Una línea de lo que ofrece una zona. */
function Oferta({ id, nombre, alCosechar }: { id: string; nombre: string; alCosechar?: (() => void) | undefined }) {
  const n = useTienda((s) => cuantos(s.carro, id));
  return (
    <li>
      <Retrato id={id} ancho={72} />
      <span>
        <b>{nombre}</b>
        {soles(producto(id).precio)}
        {n > 0 && <small>Llevas {n}</small>}
      </span>
      <div>
        <button type="button" className={alCosechar ? "secundario" : "principal"} aria-label={`Agregar ${nombre}`} onClick={() => llevarUno(id)}>
          Agregar
        </button>
        {alCosechar && (
          <button type="button" className="principal" onClick={alCosechar}>
            Cosechar yo
          </button>
        )}
      </div>
    </li>
  );
}
/** Elegir qué llevar: ya listo, o cosechado por uno mismo si la compra alcanza. Ante una entrada, solo lo de esa zona; desde otro sitio se elige la tierra. */
function PanelCosecha() {
  const abierto = useTienda((s) => s.panel === "cosecha"),
    puerta = useTienda((s) => s.puerta),
    carro = useTienda((s) => s.carro),
    dentro = useTienda((s) => !!s.chacra),
    [estaba, setEstaba] = useState(false),
    /** la zona ante la que se abrió */ [zona, setZona] = useState(puerta),
    [vista, setVista] = useState(puerta ?? "costa"),
    llevo = carro.length ? totalCarro() : 0,
    falta = COMPRA_PARA_COSECHAR - llevo;
  if (abierto !== estaba) {
    setEstaba(abierto);
    if (abierto) {
      setZona(puerta);
      if (puerta) setVista(puerta);
    }
  }
  return (
    <Dialogo abierto={abierto} alCerrar={cerrarPanel} titulo={zona ? `Productos de la ${tierra(zona).nombre}` : "¿Qué quieres llevar?"} clase="media">
      <div className="elegir">
        <div className="elegir-meta" data-lista={falta <= 0}>
          <p role="status">
            {falta > 0 ? (
              <>
                Suma <b>{soles(falta)}</b> y podrás cosecharlo tú
              </>
            ) : (
              <b>Ya puedes cosecharlo tú</b>
            )}
          </p>
          <progress max={COMPRA_PARA_COSECHAR} value={Math.min(llevo, COMPRA_PARA_COSECHAR)} aria-label="Compra para cosechar" />
        </div>
        {!zona && (
          <div className="elegir-tierras" role="group" aria-label="Tierra">
            {(["costa", "sierra", "selva"] as const).map((t) => (
              <button key={t} type="button" data-tierra={t} aria-pressed={vista === t} onClick={() => setVista(t)}>
                {tierra(t).nombre}
              </button>
            ))}
          </div>
        )}
        <h3>Cosecha</h3>
        <ul>
          {(Object.keys(CULTIVOS) as (keyof typeof CULTIVOS)[])
            .filter((c) => tierraDe(c) === vista)
            .map((c) => (
              <Oferta key={c} id={CULTIVOS[c].producto} nombre={CULTIVOS[c].nombre} alCosechar={falta <= 0 && !dentro ? () => cosecharYo(c) : undefined} />
            ))}
        </ul>
        {(Object.keys(USOS) as Uso[]).map((u) => {
          const L = deTierra(vista, u);
          return (
            L.length > 0 && (
              <Fragment key={u}>
                <h3>{USOS[u]}</h3>
                <ul>
                  {L.map((p) => (
                    <Oferta key={p.id} id={p.id} nombre={p.nombre} />
                  ))}
                </ul>
              </Fragment>
            )
          );
        })}
      </div>
    </Dialogo>
  );
}

/** Ante una entrada cerrada: se ofrece elegir, sin tapar la vista. */
function AvisoDeReja() {
  const t = useTienda((s) =>
    s.fase === "lista" && !s.panel && !s.chacra && !s.mostrador && s.raton === "libre" ? s.puerta : null,
  );
  if (!t) return null; // mirando con el ratón lo dice el aviso del centro
  return (
    <div className="ante-reja" role="status">
      <b>La {tierra(t).nombre} está cerrada</b>
      <button type="button" className="principal" onClick={() => abrirPanel("cosecha")}>
        Ver qué llevar <TeclaE de="elegir" />
      </button>
    </div>
  );
}

/** Lo que se está cosechando: qué es, de qué zona y qué falta. */
function PedidoDeZona() {
  const p = useTienda((s) => (s.fase === "lista" && !s.mostrador ? s.pedido : null));
  if (!p) return null;
  return (
    <p className="pedido-zona" role="status">
      <b>Tu cosecha: {CULTIVOS[p.cultivo].nombre}</b>
      <span>{p.listo ? "Paga en la caja" : `Cosecha en la ${tierra(p.tierra).nombre}`}</span>
    </p>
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
              onClick={seguirAviso}
              aria-keyshortcuts={TECLAS.aviso}
            >
              {
                {
                  meta: "Ver mi meta",
                  carretilla: "Ver carretilla",
                  deshacer: "Deshacer",
                  ventas: "Ver ventas",
                  pedidos: "Atenderlo",
                  app: "Descargar la app",
                  recoger: "Ir a la caja",
                }[a.accion]
              }
              <Tecla k={TECLAS.aviso} />
            </button>
          )}
          <button type="button" className="redondo" onClick={() => callar(a.n)} aria-label="Cerrar aviso">
            <Salir />
          </button>
        </div>
      )}
    </div>
  );
}

/** Cerrar algo con el cursor, o con la X mientras se mira con el ratón. */
const Salir = () => (
  <>
    <Cerrar />
    <Tecla k={TECLAS.salir} />
  </>
);
/** Lo que toca hacer ahora, abajo al centro: una sola cosa a la vez. Mirando con el ratón, los botones pasan al aviso del centro y aquí quedan las frases. */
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
      raton,
      celular,
      revisa,
      miPedido,
    } = useTienda(),
    mira = raton === "preso",
    listo = paraLlevar(useLibro(libro).ventas, miPedido),
    n = unidades(carro),
    sabe = cuantasConoce(cuaderno),
    /* lo que solo se sugiere se va solo */ sugiere = fase === "lista" && !ficha && (invita || pista);
  useEffect(() => {
    if (!sugiere) return;
    const id = setTimeout(() => useTienda.setState({ invita: false, pista: false }), 9000);
    return () => clearTimeout(id);
  }, [sugiere, invita]);
  if (fase !== "lista" || ficha || nota || charla || huerto || chacra || mostrador || celular || revisa) return null;
  if (yendoACaja)
    return (
      <div className="pie">
        <p>Yendo a la caja</p>
        <button type="button" className="enlace" onClick={() => abrirPanel("caja")}>
          Abrirla ya <TeclaE de="abrir-caja" />
        </button>
      </div>
    );
  if (mira && enCaja) return null;
  if (enCaja && listo && listo.numero === miPedido)
    return (
      <div className="pie accion">
        <button type="button" className="principal" onClick={() => void mostrarCodigo()}>
          Mostrar mi código <TeclaE de="codigo" />
        </button>
      </div>
    );
  if (enCaja && listo)
    return (
      <div className="pie accion">
        <button type="button" className="principal" onClick={() => void recoger(listo.numero)}>
          {listo.cobrada ? "Recoger" : "Pagar y recoger"} el {listo.numero}
          {!listo.cobrada && <span className="importe">{soles(listo.total)}</span>}
          <TeclaE de="recoger" />
        </button>
        {n > 0 && (
          <button type="button" className="secundario" onClick={irACaja}>
            Pagar la carretilla
          </button>
        )}
      </div>
    );
  if (enCaja)
    return n ? (
      <div className="pie accion">
        <button type="button" className="principal" onClick={irACaja}>
          Pagar<span className="importe">{soles(total(carro, (id) => producto(id).precio))}</span>
          <TeclaE de="pagar" />
        </button>
      </div>
    ) : (
      <div className="pie">
        <p>Aquí se paga. Tu carretilla está vacía.</p>
        <button type="button" className="enlace" onClick={() => void atender()}>
          Atender yo la caja <TeclaE de="atender" />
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
          Muéstramela <TeclaE de="muestra" />
        </button>
        <button type="button" className="redondo" onClick={dejarPista} aria-label="Dejar de buscar">
          <Salir />
        </button>
      </div>
    );
  if (junto && !mira)
    return (
      <div className="pie suelto">
        <button type="button" className="enlace" onClick={() => hablar(junto)}>
          Hablar con {PERSONAS[junto].con} <TeclaE de="hablar" />
        </button>
      </div>
    );
  if (cerca && !mira)
    return (
      <div className="pie suelto">
        <button type="button" className="enlace" onClick={() => irANota(cerca)}>
          {CONOCER[cerca]} <TeclaE de="nota" />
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
          Dame una pista <TeclaE de="pista" />
        </button>
        <button type="button" className="redondo" onClick={dejarPista} aria-label="Ahora no">
          <Salir />
        </button>
      </div>
    );
  if (pista)
    return (
      <div className="con-dedo">
        <div className="pie">
          <p>Toca el piso para caminar y una planta para verla de cerca. Arrastra para mirar.</p>
          <button
            type="button"
            className="redondo"
            onClick={() => useTienda.setState({ pista: false })}
            aria-label="Ocultar ayuda"
          >
            <Cerrar />
          </button>
        </div>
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
  const id = useTienda((s) =>
      !s.ficha && s.raton === "libre" && s.senalada && (esPersona(s.senalada) || existe(s.senalada)) ? s.senalada : null,
    ),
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
    fase = useTienda((s) => s.fase),
    raton = useTienda((s) => s.raton),
    desde = useTienda((s) => s.desde),
    [yaMiro, setYaMiro] = useState(false),
    /* lo que se toca con el cursor lo recupera mientras está abierto */
    pide = useTienda((s) => !!(s.panel || s.ficha || s.nota || s.pieza || s.charla || s.huerto || s.mostrador || s.enAjustes || (s.celular && s.celular !== "camara" && !s.revisa) || s.revisa?.paso === "pago")),
    apunta = useTienda((s) => s.celular === "camara");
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
            raton: s.ajustes.raton,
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
  useEffect(() => elMundo()?.prestarRaton(pide), [pide]);
  useEffect(() => {
    document.documentElement.dataset.raton = raton;
    if (raton !== "libre") setYaMiro(true);
  }, [raton]);
  return (
    <>
      <div
        ref={caja}
        className="lienzo"
        tabIndex={-1}
        role="application"
        aria-label="Vivero en 3D. Con las flechas o W A S D se camina. En el catálogo están los mismos productos."
      />
      {raton === "preso" && !apunta && (
        <i
          className="punto"
          aria-hidden="true"
          style={desde ? ({ "--de-x": `${desde[0]}px`, "--de-y": `${desde[1]}px` } as CSSProperties) : undefined}
        />
      )}
      <Mira yaMiro={yaMiro} pide={pide} />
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
      <Nota />
      <Charla />
      <Celular />
      <Revision />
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
      <PedidoDeZona />
      <AvisoDeReja />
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
      <PanelCosecha />
      <PanelGuia />
      <PanelCuaderno />
      <PanelCarretilla />
      <PanelCaja />
    </>
  );
}
