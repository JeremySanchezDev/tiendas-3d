import { useRef } from "react";
import { PRECIOS_DE } from "../datos/precios";
import { soles, total, unidades } from "@motor/dinero";
import type { Nivel } from "@motor/calidad";
import { TopeFotogramas } from "@motor/ui/Fotogramas";
import { producto } from "../datos/productos";
import {
  abrirPanel,
  ajustar,
  cambiarVista,
  cerrarFicha,
  elMundo,
  irAChacra,
  tapada,
  tomarODejar,
  useTienda,
  volverDeChacra,
} from "../tienda";
import { Ajustes, Brote, Carretilla, Cerrar, ConSonido, Cuaderno, Lista, Manos, Persona, SinSonido } from "./iconos";

export function Marca() {
  return (
    <span className="marca">
      <svg viewBox="0 0 26 30" width="22" height="26" aria-hidden="true">
        <path d="M13 29V13" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" />
        <path d="M13 15C12.500 7 8 3.500 1.500 3.500 1.500 10.500 5.500 15 13 15z" fill="#7CB518" />
        <path d="M13 12.500C13 6 17 1.500 24.500 1.500c.2 7-3.800 11.400-11.500 11z" fill="#4d8b12" />
      </svg>
      Tierra Suelta
    </span>
  );
}

export function Barra() {
  const carro = useTienda((s) => s.carro),
    sonido = useTienda((s) => s.ajustes.sonido),
    plana = useTienda((s) => s.fase === "plana"),
    atras = useTienda(tapada),
    huerto = useTienda((s) => s.huerto !== null),
    chacra = useTienda((s) => s.chacra !== null),
    lejos = useTienda((s) => s.lejos),
    lleva = useTienda((s) => s.lleva),
    trayendo = useTienda((s) => s.trayendo),
    n = unidades(carro),
    suma = total(carro, (id) => producto(id).precio);
  const abrir = (p: "catalogo" | "guia" | "cuaderno" | "carretilla"): void => {
    cerrarFicha();
    abrirPanel(p);
  };
  return (
    <header className="barra" inert={atras}>
      <Marca />
      {!plana && (
        <nav className="barra-botones" aria-label="Tienda">
          <button type="button" className="compacto" onClick={() => abrir("catalogo")}>
            <Lista />
            <span>Catálogo</span>
          </button>
          <button
            type="button"
            className="compacto"
            aria-pressed={chacra}
            title={chacra ? "Volver a la tienda" : "Sembrar y cosechar en costa, sierra y selva"}
            onClick={() => void (chacra ? volverDeChacra() : irAChacra())}
          >
            <Brote />
            <span>Chacra</span>
          </button>
          <button type="button" className="compacto baja" onClick={() => abrir("cuaderno")}>
            <Cuaderno />
            <span>Cuaderno</span>
          </button>
          <button
            type="button"
            className="compacto baja vista"
            aria-pressed={lejos}
            aria-busy={trayendo}
            disabled={huerto}
            aria-label="Vista en tercera persona"
            title={lejos ? "Volver a primera persona (V)" : "Verte desde atrás (V)"}
            onClick={cambiarVista}
          >
            <Persona />
            <span>Vista</span>
          </button>
          <button
            type="button"
            className="compacto manos"
            aria-pressed={lleva}
            disabled={huerto || chacra}
            title={lleva ? "Caminar sin carretilla (C)" : "Tomar la carretilla (C)"}
            onClick={tomarODejar}
          >
            <Manos />
            <span>{lleva ? "Dejar carretilla" : "Tomar carretilla"}</span>
          </button>
          <button type="button" className="solo-ancho" onClick={() => abrir("guia")}>
            <span>Ayúdame a elegir</span>
          </button>
          <button
            type="button"
            className="solo-icono solo-ancho"
            aria-pressed={sonido}
            aria-label="Sonido"
            title={sonido ? "Apagar sonido" : "Encender sonido"}
            onClick={() => ajustar({ sonido: !sonido })}
          >
            {sonido ? <ConSonido /> : <SinSonido />}
          </button>
          <button
            type="button"
            className="compacto ajuste"
            aria-label="Ajustes y controles"
            title="Ajustes y controles"
            popoverTarget="ajustes"
          >
            <Ajustes />
            <span>Ajustes</span>
          </button>
        </nav>
      )}
      <button type="button" className="mi-carretilla" onClick={() => abrir("carretilla")}>
        <span className="oculto">{n ? "Ver carretilla: " : "Ver carretilla, vacía"}</span>
        <Carretilla />
        {n > 0 && (
          <b key={n} className="cuenta">
            {n}
          </b>
        )}
        {n > 0 && <span className="oculto">{n === 1 ? " producto, " : " productos, "}</span>}
        {n > 0 && <span className="suma">{soles(suma)}</span>}
      </button>
    </header>
  );
}

const CALIDADES: [Nivel, string][] = [
  ["auto", "Automática"],
  ["alta", "Alta"],
  ["media", "Media"],
  ["baja", "Baja"],
];
export function PanelAjustes() {
  const a = useTienda((s) => s.ajustes),
    inicial = useRef(a.calidad),
    cierra = useRef<HTMLButtonElement>(null);
  return (
    <div id="ajustes" popover="auto" className="ajustes" role="dialog" aria-label="Ajustes y controles">
      <button
        ref={cierra}
        type="button"
        className="redondo"
        popoverTarget="ajustes"
        popoverTargetAction="hide"
        aria-label="Cerrar"
      >
        <Cerrar />
      </button>
      <h2>Cómo moverte</h2>
      <dl className="controles">
        <div className="con-raton">
          <dt>Caminar</dt>
          <dd>Clic en el piso, flechas o W A S D. Con Shift vas más rápido.</dd>
        </div>
        <div className="con-raton">
          <dt>Mirar</dt>
          <dd>Arrastra, o usa Q y E.</dd>
        </div>
        <div className="con-dedo">
          <dt>Caminar</dt>
          <dd>Toca el piso, o arrastra el pulgar desde la esquina de abajo a la izquierda.</dd>
        </div>
        <div className="con-dedo">
          <dt>Mirar</dt>
          <dd>Arrastra con un dedo.</dd>
        </div>
        <div>
          <dt>Usar la carretilla</dt>
          <dd>
            Caminas con las manos libres. La tomas con su botón<span className="con-raton"> o la tecla C</span>, y
            aparece sola al llevar algo.
          </dd>
        </div>
        <div>
          <dt>Cambiar de vista</dt>
          <dd>
            Con el botón Vista<span className="con-raton"> o la tecla V</span> pasas de tus ojos a verte desde atrás.
            <span className="con-raton"> Desde atrás, la rueda acerca y aleja.</span>
          </dd>
        </div>
        <div>
          <dt>Ver una planta</dt>
          <dd>
            Tócala. Arrastra para girarla y toca fuera para dejarla en la mesa. En su ficha puedes conocerla por partes
            y ver qué le pasa si se la descuida.
          </dd>
        </div>
        <div>
          <dt>Trabajar la chacra</dt>
          <dd>
            Elige una semilla y toca la tierra para sembrarla. Toca una mata para regarla o cosecharla: la canasta va a
            tu carretilla y se paga en la caja.
            <span className="con-raton"> Con el teclado: E hace lo que tengas delante y R abre el agua.</span>
          </dd>
        </div>
      </dl>
      <h2>Ajustes</h2>
      <label className="casilla">
        <input type="checkbox" checked={a.sonido} onChange={(e) => ajustar({ sonido: e.target.checked })} />
        Sonido de la tienda
      </label>
      <label className="casilla">
        <input type="checkbox" checked={a.fps} onChange={(e) => ajustar({ fps: e.target.checked })} />
        Mostrar fotogramas por segundo
      </label>
      <TopeFotogramas lee={() => elMundo()?.estadisticas() ?? null} />
      <label className="casilla">
        <input type="checkbox" checked={a.quieto} onChange={(e) => ajustar({ quieto: e.target.checked })} />
        Menos movimiento: ir a saltos, sin viento ni vaivén
      </label>
      <fieldset className="opciones en-fila">
        <legend>Calidad de imagen</legend>
        {CALIDADES.map(([v, t]) => (
          <label key={v}>
            <input
              type="radio"
              name="calidad"
              value={v}
              checked={a.calidad === v}
              onChange={() => ajustar({ calidad: v })}
            />
            <span>{t}</span>
          </label>
        ))}
      </fieldset>
      {a.calidad !== inicial.current && (
        <p className="recargar">
          El cambio se aplica al volver a abrir el vivero.{" "}
          <button type="button" className="enlace" onClick={() => location.reload()}>
            Abrirlo ahora
          </button>
        </p>
      )}
      <p className="menor">
        Tienda de demostración. Los precios son de referencia en Perú, de {PRECIOS_DE}, y cambian con el tiempo.
      </p>
    </div>
  );
}
