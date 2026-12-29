import { type Ref, useEffect, useRef } from "react";
import { soles } from "@motor/dinero";
import { desliza, traer } from "@motor/ui/desliza";
import { costo, faltan } from "../datos/compat";
import { type Categoria, ORDEN, type Producto, PRODUCTOS, resumen } from "../datos/productos";
import type { Consejo } from "../mesa/armado";
import { abrirAsesoria, elegir, elegirPieza, siguienteTipo, useTienda } from "../tienda";
import { pega } from "./Catalogo";
import { Alerta, Bien, Cerrar, Tipo } from "./iconos";
import { CORTO, ella, Quedan, Retrato, useEquipo, useHay } from "./piezas";

/** Qué hace cada pieza y en qué fijarse, en dos frases: lo que alguien necesita para decidir la primera vez. */
const AYUDA: Record<Categoria, [que: string, mira: string]> = {
  cpu: ["Es el cerebro.", "Más núcleos sirven para editar video y hacer mucho a la vez. Decide qué placa te toca."],
  placa: ["Une todas las piezas.", "Debe tener el mismo zócalo que tu procesador."],
  ram: ["Guarda lo que usas en este momento.", "Con 16 GB estudias y juegas; con 32 GB editas video sin apuros."],
  frio: ["Se lleva el calor del procesador.", "Si elegiste uno potente, dale una torre o refrigeración líquida."],
  gpu: ["Dibuja lo que ves en la pantalla.", "Es la que más cuenta para jugar y para 3D."],
  disco: ["Guarda Windows, tus programas y tus archivos.", "Un M.2 abre todo más rápido que un SATA."],
  fuente: ["Da corriente a todo.", "Elige más vatios de los que pide tu equipo, para que trabaje con holgura."],
  gabinete: ["Es la caja donde va todo.", "Tiene que caber tu placa y tu tarjeta, y correr bien el aire."],
};

function Opcion({ p, lleva, choca }: { p: Producto; lleva: boolean; choca: string | null }) {
  const quedan = useHay(p.id);
  return (
    <li>
      <button
        type="button"
        className="opcion"
        aria-pressed={lleva}
        disabled={!lleva && !quedan}
        onClick={() => elegirPieza(p.id)}
      >
        <Retrato id={p.id} ancho={120} />
        <span className="opcion-texto">
          <b>{p.nombre}</b>
          <small>
            {resumen(p)} <Quedan id={p.id} />
          </small>
          {choca ? (
            <em>
              <Alerta />
              No encaja: {choca}
            </em>
          ) : (
            <span>{p.intro}</span>
          )}
        </span>
        <strong>{soles(p.precio)}</strong>
      </button>
    </li>
  );
}
/** En la mesa, antes de armar: se elige pieza por pieza viendo cómo van llegando. */
export function Elegir({ de: c, consejo, ref }: { de: Categoria; consejo: Consejo; ref: Ref<HTMLElement> }) {
  const E = useEquipo(),
    quieto = useTienda((s) => s.ajustes.quieto),
    carril = useRef<HTMLElement>(null),
    lista = useRef<HTMLDivElement>(null),
    F = faltan(E),
    lleva = (x: Categoria): Producto | undefined => E.find((p) => p.categoria === x),
    esta = lleva(c),
    mal = consejo.tono === "error" ? consejo.ver : undefined,
    P = PRODUCTOS.filter((p) => p.categoria === c).map((p) => ({ p, choca: pega(p, E) })),
    si = P.filter((x) => !x.choca),
    no = P.filter((x) => x.choca),
    opcional = c === "gpu" && !F.includes("gpu"),
    completa = !F.length && !mal,
    fila = ({ p, choca }: (typeof P)[number]) => (
      <Opcion key={p.id} p={p} choca={choca} lleva={E.some((x) => x.id === p.id)} />
    );
  useEffect(() => {
    traer(carril.current, "[aria-current]", !quieto);
    lista.current?.scrollTo(0, 0);
  }, [c, quieto]);
  return (
    <section ref={ref} className="elegir" aria-label="Elige tus piezas">
      <header>
        <h2>Elige tus piezas</h2>
        {!E.length && (
          <button type="button" className="enlace" onClick={() => abrirAsesoria("nueva")}>
            Elijan por mí
          </button>
        )}
        <button
          type="button"
          className="redondo"
          onClick={() => elegir(null)}
          aria-label="Volver a la mesa"
          title="Volver a la mesa"
        >
          <Cerrar />
        </button>
      </header>
      <nav
        ref={(e) => {
          carril.current = e;
          return e ? desliza(e) : undefined;
        }}
        className="carril desliza"
        aria-label="Tipos de pieza"
      >
        {ORDEN.map((x) => (
          <button
            key={x}
            type="button"
            aria-current={x === c ? "step" : undefined}
            data-llevas={!!lleva(x)}
            data-choca={mal === x}
            onClick={() => elegir(x)}
          >
            <Tipo de={x} />
            {CORTO[x]}
            {lleva(x) && <span className="oculto">{mal === x ? ", no encaja" : ", elegido"}</span>}
          </button>
        ))}
      </nav>
      <div ref={lista} className="elegir-lista">
        <p className="elegir-ayuda">
          <b>{AYUDA[c][0]}</b> {AYUDA[c][1]}
        </p>
        {mal && (
          <div className="elegir-mal" role="status">
            <Alerta />
            <p>
              {consejo.texto} {consejo.arreglo}
              {mal !== c && (
                <button type="button" className="enlace" onClick={() => elegir(mal)}>
                  Cambiar {ella(mal) ? "la" : "el"} {CORTO[mal].toLowerCase()}
                </button>
              )}
            </p>
          </div>
        )}
        <ul>{si.map(fila)}</ul>
        {no.length > 0 && (
          <>
            <h3>No encajan con lo que elegiste</h3>
            <ul>{no.map(fila)}</ul>
          </>
        )}
      </div>
      <footer>
        <p>
          <b>{soles(costo(E))}</b>
          <span>
            {completa ? (
              <>
                <Bien /> Todo encaja
              </>
            ) : (
              `${ORDEN.filter(lleva).length} de ${ORDEN.length} piezas`
            )}
          </span>
        </p>
        {!completa || (opcional && !esta) ? (
          <button type="button" className={esta ? "principal" : "secundario"} onClick={siguienteTipo}>
            {esta ? "Siguiente" : opcional ? "Seguir sin tarjeta" : "Elegir después"}
          </button>
        ) : (
          <button type="button" className="principal" onClick={() => elegir(null)}>
            Armarla
          </button>
        )}
      </footer>
    </section>
  );
}
