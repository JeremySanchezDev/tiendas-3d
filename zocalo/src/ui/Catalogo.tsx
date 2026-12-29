import { useMemo } from "react";
import { desliza } from "@motor/ui/desliza";
import { cuantos, soles } from "@motor/dinero";
import { Dialogo } from "@motor/ui/Dialogo";
import { dentroDe } from "../datos/armadas";
import { BREVE, encaja } from "../datos/compat";
import {
  CATEGORIAS,
  type Categoria,
  type Filtro,
  filtrar,
  ORDEN,
  type Producto,
  producto,
  resumen,
} from "../datos/productos";
import {
  abrirAsesoria,
  buscar,
  cambiar,
  cerrarPanel,
  reemplazar,
  SIN_BUSQUEDA,
  TOPE,
  useTienda,
  verDeCerca,
} from "../tienda";
import { Alerta, Lupa, Mas, Tipo } from "./iconos";
import { Cantidad, Quedan, Retrato, useEquipo, useHay, VARIAS } from "./piezas";

/** Lo que choca con lo que ya se lleva, si choca. */
export const pega = (p: Producto, E: readonly Producto[]): string | null => {
  const c = encaja(p, E).find((x) => x.nivel === "error");
  return c ? BREVE[c.regla] : null;
};
function Articulo({ p, choca }: { p: Producto; choca: string | null }) {
  const n = useTienda((s) => cuantos(s.carro, p.id) - dentroDe(s.armadas, p.id)),
    otra = useTienda((s) =>
      CATEGORIAS[p.categoria].tope > 1
        ? undefined
        : s.carro.find(
            (l) =>
              l.id !== p.id &&
              producto(l.id).categoria === p.categoria &&
              cuantos(s.carro, l.id) > dentroDe(s.armadas, l.id),
          )?.id,
    ),
    enMesa = useTienda((s) => !!s.mesa),
    armadas = useTienda((s) => dentroDe(s.armadas, p.id)),
    quedan = Math.min(TOPE, useHay(p.id)) - armadas;
  // desde la mesa se viene por una pieza: al elegirla se vuelve a ella
  const pone = (): void => {
    if (otra) reemplazar(p.id);
    else cambiar(p.id, 1);
    if (enMesa) cerrarPanel();
  };
  return (
    <li className="articulo" data-llevas={n > 0}>
      <button type="button" className="articulo-ver" onClick={() => verDeCerca(p.id)}>
        <span className="foto">
          <Retrato id={p.id} />
        </span>
        <span className="articulo-texto">
          <b>
            <span className="oculto">Ver </span>
            {p.nombre}
            <span className="oculto">, {soles(p.precio)}</span>
          </b>
          <span>
            {resumen(p)
              .split(" · ")
              .map((t) => (
                <span key={t}>{t}</span>
              ))}
          </span>
          <Quedan id={p.id} />
          {choca && (
            <em>
              <Alerta />
              No encaja: {choca}
            </em>
          )}
        </span>
      </button>
      <div className="articulo-pie">
        <strong>{soles(p.precio)}</strong>
        {n ? (
          <Cantidad n={n} minimo={0} maximo={quedan} cambia={(k) => cambiar(p.id, k)} de={p.nombre} />
        ) : otra ? (
          <button
            type="button"
            className="agregar"
            disabled={quedan < 1}
            onClick={pone}
            aria-label={`Cambiar ${producto(otra).nombre} por ${p.nombre}`}
            title={`En lugar de ${producto(otra).nombre}`}
          >
            Cambiar
          </button>
        ) : (
          <button
            type="button"
            className="agregar"
            disabled={quedan < 1}
            onClick={pone}
            aria-label={`Agregar ${p.nombre} al carrito`}
          >
            <Mas />
            Agregar
          </button>
        )}
      </div>
    </li>
  );
}
const ORDENES: [Filtro["orden"], string][] = [
  ["armado", "Como se arma"],
  ["barato", "Menor precio"],
  ["caro", "Mayor precio"],
];

export function Catalogo() {
  const f = useTienda((s) => s.filtro),
    E = useEquipo(),
    L = useMemo(
      () =>
        filtrar(f)
          .map((p) => ({ p, choca: E.length ? pega(p, E) : null }))
          .filter((x) => !(f.encajan && E.length && x.choca)),
      [f, E],
    ),
    porTipo = !f.texto && f.orden === "armado";
  const grupos: [string, typeof L][] = porTipo
    ? ORDEN.map((c) => [CATEGORIAS[c].nombre, L.filter((x) => x.p.categoria === c)])
    : [["", L]];
  return (
    <div className="catalogo">
      <search className="filtros">
        <label className="buscar">
          <span className="oculto">Buscar en el catálogo</span>
          <Lupa />
          <input
            type="search"
            name="buscar"
            value={f.texto}
            onChange={(e) => buscar({ texto: e.target.value })}
            placeholder="Nombre, zócalo, vatios"
            autoComplete="off"
            autoCorrect="off"
            spellCheck={false}
            enterKeyHint="search"
          />
        </label>
        <label className="orden">
          <span>Ordenar</span>
          <select name="orden" value={f.orden} onChange={(e) => buscar({ orden: e.target.value as Filtro["orden"] })}>
            {ORDENES.map(([v, t]) => (
              <option key={v} value={v}>
                {t}
              </option>
            ))}
          </select>
        </label>
        <fieldset ref={desliza} className="opciones tipos desliza">
          <legend className="oculto">Tipo de pieza</legend>
          <label>
            <input type="radio" name="tipo" checked={!f.categoria} onChange={() => buscar({ categoria: null })} />
            <span>Todo</span>
          </label>
          {ORDEN.map((c: Categoria) => (
            <label key={c}>
              <input type="radio" name="tipo" checked={f.categoria === c} onChange={() => buscar({ categoria: c })} />
              <span>
                <Tipo de={c} />
                {CATEGORIAS[c].nombre}
              </span>
            </label>
          ))}
        </fieldset>
        {E.length > 0 && (
          <label className="casilla">
            <input type="checkbox" checked={f.encajan} onChange={(e) => buscar({ encajan: e.target.checked })} />
            Solo lo que encaja con lo que llevo
          </label>
        )}
      </search>
      <div className="resultados">
        <p className="menor" role="status">
          {L.length === 1 ? "1 pieza" : `${L.length} piezas`}
        </p>
        {L.length === 0 && (
          <div className="nada">
            <p>
              {f.encajan && !f.texto
                ? `No tenemos ${f.categoria ? VARIAS[f.categoria] : "piezas"} que encajen con todo lo que llevas.`
                : "No hay piezas con esos filtros."}
            </p>
            <button
              type="button"
              className="secundario"
              onClick={() => buscar(f.encajan && !f.texto ? { encajan: false } : SIN_BUSQUEDA)}
            >
              {f.encajan && !f.texto ? "Ver también las que no encajan" : "Quitar filtros"}
            </button>
          </div>
        )}
        {grupos.map(
          ([t, G]) =>
            G.length > 0 && (
              <section key={t || "todo"} aria-label={t || "Resultados"}>
                {t && !f.categoria && <h2>{t}</h2>}
                <ul className="estante">
                  {G.map((x) => (
                    <Articulo key={x.p.id} {...x} />
                  ))}
                </ul>
              </section>
            ),
        )}
      </div>
    </div>
  );
}
export function PanelCatalogo() {
  const abierto = useTienda((s) => s.panel === "catalogo");
  return (
    <Dialogo
      abierto={abierto}
      alCerrar={cerrarPanel}
      titulo="Catálogo"
      clase="amplia"
      cabeza={
        <button type="button" className="enlace al-lado" onClick={() => abrirAsesoria("nueva")}>
          Ayúdame a elegir
        </button>
      }
    >
      <Catalogo />
    </Dialogo>
  );
}
