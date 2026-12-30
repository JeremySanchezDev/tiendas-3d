import { useRef } from "react";
import { PRECIOS_DE } from "../datos/precios";
import type { Nivel } from "@motor/calidad";
import { soles, total, unidades } from "@motor/dinero";
import { TopeFotogramas } from "@motor/ui/Fotogramas";
import { producto } from "../datos/productos";
import {
  abrirAsesoria,
  abrirPanel,
  ajustar,
  atender,
  cambiarVista,
  cerrarFicha,
  elMundo,
  irAMesa,
  SIN_BUSQUEDA,
  salirDeMesa,
  tapada,
  tomarODejar,
  useTienda,
} from "../tienda";
import { Marca } from "./Marca";
import {
  Ajustes,
  Armar,
  Asesor,
  Carrito,
  Cerrar,
  ConSonido,
  Lista,
  Manos,
  Persona,
  Registradora,
  SinSonido,
} from "./iconos";

export function Barra() {
  const carro = useTienda((s) => s.carro),
    sonido = useTienda((s) => s.ajustes.sonido),
    plana = useTienda((s) => s.fase === "plana"),
    atras = useTienda((s) => tapada(s) || s.mostrador),
    vende = useTienda((s) => s.mostrador),
    mesa = useTienda((s) => s.mesa !== null),
    lejos = useTienda((s) => s.lejos),
    lleva = useTienda((s) => s.lleva),
    trayendo = useTienda((s) => s.trayendo),
    n = unidades(carro),
    suma = total(carro, (id) => producto(id).precio);
  const abrir = (p: "catalogo" | "guia" | "carrito"): void => {
    cerrarFicha();
    if (p === "catalogo") useTienda.setState({ filtro: SIN_BUSQUEDA });
    if (p === "guia") abrirAsesoria();
    else abrirPanel(p);
  };
  return (
    <header className="barra" inert={atras} data-vende={vende}>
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
            aria-pressed={mesa}
            onClick={mesa ? salirDeMesa : irAMesa}
            title={mesa ? "Salir de la mesa" : "Ir a la mesa de armado"}
          >
            <Armar />
            <span>Armar</span>
          </button>
          <button
            type="button"
            className="compacto"
            title="Atender la caja: vienen clientes y tú les vendes"
            onClick={() => void atender()}
          >
            <Registradora />
            <span>Vender</span>
          </button>
          <button type="button" className="compacto asesor" onClick={() => abrir("guia")}>
            <Asesor />
            <span>Asesoría</span>
          </button>
          <button
            type="button"
            className="compacto vista"
            aria-pressed={lejos}
            aria-busy={trayendo}
            disabled={mesa}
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
            disabled={mesa}
            title={lleva ? "Caminar sin carrito (C)" : "Tomar el carrito (C)"}
            onClick={tomarODejar}
          >
            <Manos />
            <span>{lleva ? "Dejar carrito" : "Tomar carrito"}</span>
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
      <button type="button" className="mi-carrito" onClick={() => abrir("carrito")}>
        <span className="oculto">{n ? "Ver carrito: " : "Ver carrito, vacío"}</span>
        <Carrito />
        {n > 0 && (
          <b key={n} className="cuenta">
            {n}
          </b>
        )}
        {n > 0 && <span className="oculto">{n === 1 ? " pieza, " : " piezas, "}</span>}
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
    inicial = useRef(a.calidad);
  return (
    <div id="ajustes" popover="auto" className="ajustes" role="dialog" aria-label="Ajustes y controles">
      <button type="button" className="redondo" popoverTarget="ajustes" popoverTargetAction="hide" aria-label="Cerrar">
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
          <dt>Usar el carrito</dt>
          <dd>
            Caminas con las manos libres. Lo tomas con su botón<span className="con-raton"> o la tecla C</span>, y
            aparece solo al llevar algo.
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
          <dt>Ver una pieza</dt>
          <dd>Tócala. Arrastra para girarla y toca fuera para dejarla en el estante.</dd>
        </div>
        <div>
          <dt>Armar</dt>
          <dd>
            En la mesa del fondo, toca una pieza o arrástrala a su lugar. Tócala otra vez para sacarla.
            <span className="con-raton"> Con Enter va la que sigue.</span>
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
        Menos movimiento: ir a saltos, sin vaivén
      </label>
      <fieldset className="opciones en-fila">
        <legend>Fotogramas por segundo</legend>
        {([60, 30] as const).map((n) => (
          <label key={n}>
            <input type="radio" name="tope" checked={a.fpsTope === n} onChange={() => ajustar({ fpsTope: n })} />
            <span>{n === 60 ? "60 (fluido)" : "30 (ahorra batería)"}</span>
          </label>
        ))}
      </fieldset>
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
          El cambio se aplica al volver a abrir la tienda.{" "}
          <button type="button" className="enlace" onClick={() => location.reload()}>
            Abrirla ahora
          </button>
        </p>
      )}
      <p className="menor">
        Proyecto de práctica, sin relación con las marcas. Las piezas y sus medidas son reales; las formas 3D,
        aproximadas. Los precios son de referencia en Perú, de {PRECIOS_DE}, y cambian con el tiempo.
      </p>
    </div>
  );
}
