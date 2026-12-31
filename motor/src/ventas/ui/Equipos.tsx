import { useEffect, useRef, useState } from "react";
import { enlaceCaja, enlaceTienda } from "../../codigo";
import { copiarTexto } from "../../ui/copiar";
import { DibujoQr } from "../../ui/Codigo";
import type { Nube } from "../nube";
import { Icono, useDatos, useTiendaDe } from "./comun";

const DICE = {
  aqui: "Guardado en este equipo",
  guardando: "Guardando…",
  "al-dia": "Guardado en la nube",
  "sin-red": "Sin conexión: se guarda aquí",
} as const;
/** Dónde está lo vendido, siempre a la vista, y la puerta para abrir esta caja en otro equipo. */
export function EnNube({ nube, abierto, alAbrir }: { nube: Nube; abierto: boolean; alAbrir(): void }) {
  const estado = nube.use((s) => s.estado);
  useEffect(() => nube.seguir(), [nube]);
  return (
    <button type="button" className="enlace v-nube" data-estado={estado} aria-expanded={abierto} onClick={alAbrir}>
      <i aria-hidden="true" />
      <span role="status">{DICE[estado]}</span>
      {Icono.qr}
      <b>Usar en otro equipo</b>
    </button>
  );
}
type Para = "vender" | "comprar";
/** El código que abre esta misma caja en otro equipo, y el que se da a los clientes para que pidan desde su celular. */
export function Equipos({ nube, alVolver }: { nube: Nube; alVolver(): void }) {
  const { caja, app } = useTiendaDe(),
    [para, setPara] = useState<Para>("vender"),
    [clave, setClave] = useState<string | null>(null),
    [falla, setFalla] = useState(false),
    [copia, setCopia] = useState<"" | "bien" | "mal">(""),
    titulo = useRef<HTMLHeadingElement>(null),
    vez = useRef(0),
    pide = (): void => {
      const v = ++vez.current;
      setFalla(false);
      setClave(null);
      setCopia("");
      // si mientras tanto se eligió el otro, este ya no cuenta
      void (para === "vender" ? nube.compartir() : nube.paraClientes()).then(
        (c) => v === vez.current && (c ? setClave(c) : setFalla(true)),
      );
    };
  useEffect(() => titulo.current?.focus({ preventScroll: true }), []);
  useEffect(pide, [nube, para]);
  const enlace = clave && (para === "vender" ? enlaceCaja : enlaceTienda)(caja.tienda, clave);
  return (
    <div className="v-equipos">
      <button type="button" className="enlace v-volver" onClick={alVolver}>
        {Icono.atras}
        Volver al sistema
      </button>
      <h2 ref={titulo} tabIndex={-1}>
        {app ? "Une un celular a esta tienda" : "Usa esta caja en otro equipo"}
      </h2>
      {app && (
        <fieldset className="v-para">
          <legend className="oculto">¿Para quién es el código?</legend>
          {(
            [
              ["vender", "Para quien vende"],
              ["comprar", "Para tus clientes"],
            ] as const
          ).map(([p, nombre]) => (
            <label key={p}>
              <input type="radio" name="v-para" checked={para === p} onChange={() => setPara(p)} />
              <span>{nombre}</span>
            </label>
          ))}
        </fieldset>
      )}
      <div className="v-equipos-codigo" aria-busy={!enlace && !falla}>
        {enlace ? (
          <DibujoQr
            texto={enlace}
            nombre={para === "vender" ? "Código QR que abre esta caja" : "Código QR para tus clientes"}
          />
        ) : (
          <p role="status">{falla ? "No hay conexión con la base de datos." : "Preparando el código…"}</p>
        )}
      </div>
      <div className="v-equipos-texto">
        {para === "vender" ? (
          <>
            <p>Apunta con la cámara del celular. Se abre este mismo sistema, con las mismas ventas y el mismo stock.</p>
            <p>
              Lo que se venda en uno aparece en el otro en unos segundos. Si se va la conexión, se guarda y se envía al
              volver.
            </p>
            <p className="menor">
              Quien tenga este código puede ver y cambiar esta caja. Los nombres, direcciones y notas de los pedidos no
              se suben.
            </p>
          </>
        ) : (
          <>
            <p>
              Lo escanean con la{" "}
              <a className="enlace" href={app}>
                app para Android
              </a>
              , entrando como clientes. Ven lo que queda y hacen su pedido, que te llega a «Pedidos».
            </p>
            <p>Cuando lo marcas listo, lo ven en su app y vienen a recogerlo.</p>
            <p className="menor">
              Con este código no se ve lo que vendes ni se abre tu caja: puedes ponerlo a la vista.
            </p>
          </>
        )}
        {falla ? (
          <button type="button" className="principal" onClick={pide}>
            Volver a intentar
          </button>
        ) : para === "comprar" ? null : (
          <button
            type="button"
            className="principal"
            disabled={!enlace}
            onClick={() => void copiarTexto(enlace!).then((si) => setCopia(si ? "bien" : "mal"))}
          >
            {copia === "bien" ? "Enlace copiado" : "Copiar el enlace"}
          </button>
        )}
        <span role="status" className={copia === "mal" ? "error" : "oculto"}>
          {copia === "mal" ? "No se pudo copiar. Usa el código." : copia ? "Enlace copiado" : ""}
        </span>
      </div>
    </div>
  );
}
/** Al llegar con el código de otra caja. Si aquí ya hay ventas propias, se pregunta antes de cambiarlas. */
export function Entrar({ nube, clave, alSalir }: { nube: Nube; clave: string; alSalir(): void }) {
  const d = useDatos(),
    [propias] = useState(() => d.ventas.filter((v) => !v.ejemplo).length),
    [paso, setPaso] = useState<"pregunta" | "abre" | "no-hay" | "sin-red">(propias ? "pregunta" : "abre"),
    titulo = useRef<HTMLHeadingElement>(null);
  useEffect(() => titulo.current?.focus({ preventScroll: true }), [paso]);
  useEffect(() => {
    if (paso !== "abre") return;
    let sigue = true;
    void nube.entrar(clave).then((r) => {
      if (!sigue) return;
      if (r === "bien") alSalir();
      else setPaso(r);
    });
    return () => {
      sigue = false;
    };
  }, [paso, nube, clave]);
  const otra = (
    <button type="button" className="enlace" onClick={alSalir}>
      Seguir con la de este equipo
    </button>
  );
  return (
    <div className="v-equipos v-entrar">
      <h2 ref={titulo} tabIndex={-1}>
        {paso === "pregunta"
          ? "¿Abrir aquí la caja del otro equipo?"
          : paso === "abre"
            ? "Abriendo la caja…"
            : paso === "no-hay"
              ? "Esa caja ya no existe"
              : "No hay conexión con la base de datos"}
      </h2>
      {paso === "pregunta" && (
        <>
          <p>
            Este equipo dejará de mostrar {propias === 1 ? "su venta" : `sus ${propias} ventas`} y verá las del otro.
          </p>
          <div>
            <button type="button" className="principal" onClick={() => setPaso("abre")}>
              Abrir la caja
            </button>
            {otra}
          </div>
        </>
      )}
      {paso === "no-hay" && (
        <>
          <p>Se borra sola cuando nadie la usa en dos meses. Pide un código nuevo en el otro equipo.</p>
          <div>{otra}</div>
        </>
      )}
      {paso === "sin-red" && (
        <div>
          <button type="button" className="principal" onClick={() => setPaso("abre")}>
            Volver a intentar
          </button>
          {otra}
        </div>
      )}
    </div>
  );
}
