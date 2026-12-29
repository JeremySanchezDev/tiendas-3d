import { useMemo, useState } from "react";
import { desliza } from "@motor/ui/desliza";
import { cuantos, soles } from "@motor/dinero";
import {
  type Filtro,
  filtrar,
  LUCES,
  type Luz,
  type Orden,
  type Producto,
  SIN_FILTRO,
  ZONAS,
  type Zona,
} from "../datos/productos";
import { abrirPanel, cambiar, cerrarPanel, TOPE, useTienda, verDeCerca } from "../tienda";
import { Dialogo } from "@motor/ui/Dialogo";
import { Lupa, Mas, SignoLuz } from "./iconos";
import { Cantidad, franja, Quedan, Retrato, useHay } from "./piezas";

function Articulo({ p }: { p: Producto }) {
  const n = useTienda((s) => cuantos(s.carro, p.id)),
    quedan = useHay(p.id);
  return (
    <li className="articulo" style={franja(p)}>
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
          {p.cientifico && <i>{p.cientifico}</i>}
          {p.luz && (
            <small>
              <SignoLuz luz={p.luz} />
              {LUCES[p.luz].corto}
            </small>
          )}
          <Quedan id={p.id} />
        </span>
      </button>
      <div className="articulo-pie">
        <strong>{soles(p.precio)}</strong>
        {n ? (
          <Cantidad n={n} minimo={0} maximo={Math.min(TOPE, quedan)} cambia={(k) => cambiar(p.id, k)} de={p.nombre} />
        ) : (
          <button
            type="button"
            className="agregar"
            disabled={!quedan}
            onClick={() => cambiar(p.id, 1)}
            aria-label={`Agregar ${p.nombre} a la carretilla`}
          >
            <Mas />
            Agregar
          </button>
        )}
      </div>
    </li>
  );
}
const ORDENES: [Orden, string][] = [
  ["tienda", "Por zonas"],
  ["barato", "Menor precio"],
  ["caro", "Mayor precio"],
  ["facil", "Más fáciles"],
];

export function Catalogo() {
  const [f, setF] = useState<Filtro>(SIN_FILTRO),
    L = useMemo(() => filtrar(f), [f]),
    pon = (x: Partial<Filtro>): void => setF((a) => ({ ...a, ...x })),
    limpio = f === SIN_FILTRO || (!f.texto && !f.luz && !f.mascotas && f.orden === "tienda");
  const grupos: [string, Producto[]][] = limpio
    ? (Object.keys(ZONAS) as Zona[]).map((z) => [ZONAS[z], L.filter((p) => p.zona === z)])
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
            onChange={(e) => pon({ texto: e.target.value })}
            placeholder="Busca por nombre"
            autoComplete="off"
            autoCorrect="off"
            spellCheck={false}
            enterKeyHint="search"
          />
        </label>
        <fieldset ref={desliza} className="opciones desliza">
          <legend className="oculto">Luz que necesita</legend>
          <label>
            <input type="radio" name="luz" checked={!f.luz} onChange={() => pon({ luz: null })} />
            <span>Todas</span>
          </label>
          {(Object.keys(LUCES) as Luz[]).map((l) => (
            <label key={l}>
              <input type="radio" name="luz" checked={f.luz === l} onChange={() => pon({ luz: l })} />
              <span>
                <SignoLuz luz={l} />
                {LUCES[l].corto}
              </span>
            </label>
          ))}
        </fieldset>
        <label className="orden">
          <span>Ordenar</span>
          <select name="orden" value={f.orden} onChange={(e) => pon({ orden: e.target.value as Orden })}>
            {ORDENES.map(([v, t]) => (
              <option key={v} value={v}>
                {t}
              </option>
            ))}
          </select>
        </label>
        <label className="casilla">
          <input type="checkbox" checked={f.mascotas} onChange={(e) => pon({ mascotas: e.target.checked })} />
          Segura para mascotas
        </label>
      </search>
      <div className="resultados">
        <p className="menor" role="status">
          {L.length === 1 ? "1 producto" : `${L.length} productos`}
        </p>
        {L.length === 0 && (
          <div className="nada">
            <p>No hay plantas con esos filtros.</p>
            <button type="button" className="secundario" onClick={() => setF(SIN_FILTRO)}>
              Quitar filtros
            </button>
          </div>
        )}
        {grupos.map(
          ([t, G]) =>
            G.length > 0 && (
              <section key={t || "todo"} aria-label={t || "Resultados"}>
                {t && <h2>{t}</h2>}
                <ul className="estante">
                  {G.map((p) => (
                    <Articulo key={p.id} p={p} />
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
        <button type="button" className="enlace al-lado" onClick={() => abrirPanel("guia")}>
          Ayúdame a elegir
        </button>
      }
    >
      <Catalogo />
    </Dialogo>
  );
}
