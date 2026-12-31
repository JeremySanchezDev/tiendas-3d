import { useEffect, useRef } from "react";
import { PRECIOS_DE } from "../datos/precios";
import { soles, total, unidades } from "@motor/dinero";
import type { Nivel } from "@motor/calidad";
import { TopeFotogramas } from "@motor/ui/Fotogramas";
import { TECLAS } from "../acciones";
import { producto } from "../datos/productos";
import {
  abrirDeBarra,
  agacharse,
  ajustar,
  atender,
  cambiarVista,
  elMundo,
  sacarCelular,
  tapada,
  tomarODejar,
  useTienda,
} from "../tienda";
import { Tecla } from "./Accion";
import { Marca } from "./Marca";
import {
  Ajustes,
  Carretilla,
  Cerrar,
  ConSonido,
  Cuclillas,
  Cuaderno,
  IconoCelular,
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
    huerto = useTienda((s) => s.huerto !== null),
    lejos = useTienda((s) => s.lejos),
    lleva = useTienda((s) => s.lleva),
    trayendo = useTienda((s) => s.trayendo),
    agachado = useTienda((s) => s.agachado),
    celular = useTienda((s) => s.celular !== null),
    n = unidades(carro),
    suma = total(carro, (id) => producto(id).precio);
  return (
    <header className="barra" inert={atras} data-vende={vende}>
      <Marca />
      {!plana && (
        <nav className="barra-botones" aria-label="Tienda">
          <button type="button" className="compacto"
            aria-keyshortcuts={TECLAS.catalogo}
            onClick={() => abrirDeBarra("catalogo")}
          >
            <Lista />
            <Tecla k={TECLAS.catalogo} />
            <span>Catálogo</span>
          </button>
          <button
            type="button"
            className="compacto"
            aria-pressed={celular}
            aria-keyshortcuts={TECLAS.celular}
            disabled={huerto}
            title="Escanear productos con la app y pagar desde el celular"
            onClick={sacarCelular}
          >
            <IconoCelular />
            <Tecla k={TECLAS.celular} />
            <span>Celular</span>
          </button>
          <button
            type="button"
            className="compacto"
            aria-keyshortcuts={TECLAS.vender}
            title="Atender la caja: vienen clientes y tú les vendes"
            onClick={() => void atender()}
          >
            <Registradora />
            <Tecla k={TECLAS.vender} />
            <span>Vender</span>
          </button>
          <button type="button" className="compacto baja"
            aria-keyshortcuts={TECLAS.cuaderno}
            onClick={() => abrirDeBarra("cuaderno")}
          >
            <Cuaderno />
            <Tecla k={TECLAS.cuaderno} />
            <span>Cuaderno</span>
          </button>
          <button
            type="button"
            className="compacto baja vista"
            aria-pressed={lejos}
            aria-busy={trayendo}
            disabled={huerto}
            aria-label="Vista en tercera persona"
            aria-keyshortcuts={TECLAS.vista}
            title={lejos ? "Volver a primera persona (V)" : "Verte desde atrás (V)"}
            onClick={cambiarVista}
          >
            <Persona />
            <Tecla k={TECLAS.vista} />
            <span>Vista</span>
          </button>
          <button
            type="button"
            className="compacto manos"
            aria-keyshortcuts={TECLAS.carretilla}
            disabled={huerto}
            title={lleva ? "Caminar sin carretilla (C)" : "Tomar la carretilla (C)"}
            onClick={tomarODejar}
          >
            <Manos />
            <Tecla k={TECLAS.carretilla} />
            <span>{lleva ? "Dejar carretilla" : "Tomar carretilla"}</span>
          </button>
          <button
            type="button"
            className="compacto"
            aria-pressed={agachado}
            aria-keyshortcuts={TECLAS.agacharse}
            title={agachado ? "Levantarte (Z)" : "Agacharte para ver los estantes de abajo (Z)"}
            onClick={agacharse}
          >
            <Cuclillas />
            <Tecla k={TECLAS.agacharse} />
            <span>Agacharse</span>
          </button>
          <button
            type="button"
            className="solo-icono solo-ancho"
            aria-pressed={sonido}
            aria-label="Sonido"
            aria-keyshortcuts={TECLAS.sonido}
            title={sonido ? "Apagar sonido" : "Encender sonido"}
            onClick={() => ajustar({ sonido: !sonido })}
          >
            {sonido ? <ConSonido /> : <SinSonido />}
            <Tecla k={TECLAS.sonido} />
          </button>
          <button
            type="button"
            className="compacto ajuste"
            aria-label="Ajustes y controles"
            aria-keyshortcuts={TECLAS.ajustes}
            title="Ajustes y controles"
            popoverTarget="ajustes"
          >
            <Ajustes />
            <Tecla k={TECLAS.ajustes} />
            <span>Ajustes</span>
          </button>
        </nav>
      )}
      <button
        type="button"
        className="mi-carretilla"
        aria-keyshortcuts={TECLAS.pedido}
        title="Ver mi carretilla"
        onClick={() => abrirDeBarra("carretilla")}
      >
        <span className="oculto">{n ? "Ver carretilla: " : "Ver carretilla, vacía"}</span>
        <Carretilla />
        <Tecla k={TECLAS.pedido} />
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
    caja = useRef<HTMLDivElement>(null),
    cierra = useRef<HTMLButtonElement>(null);
  /* abiertos con la tecla, piden el cursor; al cerrarlos se vuelve a mirar */
  useEffect(() => {
    const e = caja.current!,
      f = (x: Event): void => useTienda.setState({ enAjustes: (x as ToggleEvent).newState === "open" });
    e.addEventListener("toggle", f);
    return () => e.removeEventListener("toggle", f);
  }, []);
  return (
    <div ref={caja} id="ajustes" popover="auto" className="ajustes" role="dialog" aria-label="Ajustes y controles">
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
          <dd>W A S D o las flechas. Con Shift vas más rápido.{!a.raton && " También con un clic en el piso."}</dd>
        </div>
        <div className="con-raton">
          <dt>Mirar</dt>
          <dd>
            {a.raton
              ? "Haz clic en la escena y mueve el ratón. Esc te devuelve el cursor."
              : "Arrastra, o usa las flechas de los lados."}
          </dd>
        </div>
        <div>
          <dt>Agacharse</dt>
          <dd>
            Con el botón Agacharse<span className="con-raton"> o la tecla Z</span>. Así ves lo que está en los estantes de
            abajo. Repítelo para levantarte.
          </dd>
        </div>
        <div className="con-raton">
          <dt>Clic</dt>
          <dd>Ver y tomar una planta: la de una mesa, la que cuelga o la que está sembrada.</dd>
        </div>
        <div className="con-raton">
          <dt>Tecla E</dt>
          <dd>Todo lo demás: hablar, pagar, entrar a una zona, conocer una pieza, sembrar y cosechar.</dd>
        </div>
        <div>
          <dt>Escanear con el celular</dt>
          <dd>
            Con el botón Celular<span className="con-raton"> o la tecla Q</span> lees los códigos QR, armas tu pedido y lo pagas.
            En la caja solo muestras tu código.
          </dd>
        </div>
        <div className="con-raton">
          <dt>Tecla X</dt>
          <dd>Cerrar lo que está abierto. Las demás teclas se ven en la barra mientras miras.</dd>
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
            Tócala. Arrastra para girarla y toca fuera para dejarla en su sitio. En su ficha puedes conocerla por partes
            y ver qué le pasa si se la descuida.
          </dd>
        </div>
        <div>
          <dt>Trabajar la chacra</dt>
          <dd>
            Elige una semilla y toca la tierra para sembrarla. Toca una mata para regarla o cosecharla: si entraste
            con la carretilla, la canasta va en ella; si no, espera en el suelo a que la traigas. Se paga en la caja.
            <span className="con-raton"> Con el teclado: 1 a 5 eligen la semilla, E hace lo que tengas delante, R riega y X te devuelve a la tienda.</span>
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
      <label className="casilla con-raton">
        <input type="checkbox" checked={a.raton} onChange={(e) => ajustar({ raton: e.target.checked })} />
        Mirar moviendo el ratón, sin mantenerlo pulsado
      </label>
      <label className="casilla">
        <input type="checkbox" checked={a.quieto} onChange={(e) => ajustar({ quieto: e.target.checked })} />
        Menos movimiento: ir a saltos, sin viento ni vaivén
      </label>
      <label className="casilla">
        <input type="checkbox" checked={a.efectos} onChange={(e) => ajustar({ efectos: e.target.checked })} />
        Efectos visuales: brillos, bruma y reflejos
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
