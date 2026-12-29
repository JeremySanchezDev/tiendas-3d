import { type FormEvent, useDeferredValue, useEffect, useRef, useState } from "react";
import { soles } from "../../dinero";
import { type Articulo, hay } from "../libro";
import { buscar, porReponer } from "../resumen";
import { Etiquetas } from "./Etiquetas";
import { Foto, Icono, Quedan, useDatos, useTiendaDe } from "./comun";

const MOTIVOS = [
  ["compra", "Llegó del proveedor"],
  ["cosecha", "Cosecha propia"],
  ["merma", "Se dañó o se perdió"],
] as const;
/** Entra o sale mercadería, siempre con su motivo. */
function Mover({ a, cerrar }: { a: Articulo; cerrar(): void }) {
  const { caja, cosecha } = useTiendaDe(),
    [n, setN] = useState("10"),
    [m, setM] = useState<(typeof MOTIVOS)[number][0]>("compra"),
    [falta, setFalta] = useState(""),
    enviar = async (e: FormEvent): Promise<void> => {
      e.preventDefault();
      const k = Number(n),
        r = await caja.libro.hacer({ t: "mover", id: a.id, n: m === "merma" ? -k : k, motivo: m });
      if (r.bien) cerrar();
      else setFalta(r.falta);
    };
  return (
    <form className="v-mover" onSubmit={(e) => void enviar(e)} aria-label={`Cambiar el stock de ${a.nombre}`}>
      <label>
        Cantidad
        <input
          autoFocus
          inputMode="numeric"
          pattern="[0-9]*"
          maxLength={3}
          value={n}
          onFocus={(e) => e.target.select()}
          onChange={(e) => setN(e.target.value.replace(/\D/g, ""))}
        />
      </label>
      <label>
        Motivo
        <select value={m} onChange={(e) => setM(e.target.value as typeof m)}>
          {MOTIVOS.filter(([k]) => cosecha || k !== "cosecha").map(([k, t]) => (
            <option key={k} value={k}>
              {t}
            </option>
          ))}
        </select>
      </label>
      <button type="submit" className="principal">
        {m === "merma" ? "Quitar del stock" : "Agregar al stock"}
      </button>
      <button type="button" className="enlace" onClick={cerrar}>
        Cancelar
      </button>
      {falta && (
        <p className="error" role="alert">
          {falta}
        </p>
      )}
    </form>
  );
}
export function Productos() {
  const { caja } = useTiendaDe(),
    d = useDatos(),
    C = caja.libro.catalogo,
    [t, setT] = useState(""),
    [solo, setSolo] = useState(false),
    [abre, setAbre] = useState<string | null>(null),
    [etiquetas, setEtiquetas] = useState(false),
    boton = useRef<HTMLButtonElement>(null),
    vuelve = useRef(false),
    busca = useDeferredValue(t),
    faltan = porReponer(d, C),
    leido = caja.codigo(busca),
    L = leido
      ? [...C.values()].filter((a) => "id" in leido && a.id === leido.id)
      : buscar(solo ? faltan : [...C.values()], busca);
  useEffect(() => {
    if (!etiquetas && vuelve.current) boton.current?.focus({ preventScroll: true });
    vuelve.current = etiquetas;
  }, [etiquetas]);
  if (etiquetas) return <Etiquetas alVolver={() => setEtiquetas(false)} />;
  return (
    <div className="v-productos">
      <div className="v-filtros en-fila">
        <label className="buscar">
          <span className="oculto">Buscar un producto</span>
          {Icono.buscar}
          <input
            type="search"
            value={t}
            placeholder="Buscar un producto"
            autoComplete="off"
            onChange={(e) => setT(e.target.value)}
          />
        </label>
        <div className="v-grupos">
          <button type="button" aria-pressed={!solo} onClick={() => setSolo(false)}>
            Todos
          </button>
          <button type="button" aria-pressed={solo} onClick={() => setSolo(true)}>
            Por reponer ({faltan.length})
          </button>
        </div>
        <button ref={boton} type="button" className="secundario v-ver-qr" onClick={() => setEtiquetas(true)}>
          {Icono.qr}
          Etiquetas QR
        </button>
      </div>
      {L.length ? (
        <table className="v-tabla">
          <caption className="oculto">Productos, precio y stock</caption>
          <thead>
            <tr>
              <th scope="col">Producto</th>
              <th scope="col">Grupo</th>
              <th scope="col" className="cifra">
                Precio
              </th>
              <th scope="col">Stock</th>
              <th scope="col">
                <span className="oculto">Cambiar</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {L.map((a) =>
              abre === a.id ? (
                <tr key={a.id} data-abierto>
                  <th scope="row">
                    <Foto id={a.id} />
                    {a.nombre}
                  </th>
                  <td colSpan={4}>
                    <span className="menor">Hay {hay(d, a.id)}.</span>
                    <Mover a={a} cerrar={() => setAbre(null)} />
                  </td>
                </tr>
              ) : (
                <tr key={a.id}>
                  <th scope="row">
                    <Foto id={a.id} />
                    {a.nombre}
                  </th>
                  <td className="v-grupo">{a.grupo}</td>
                  <td className="cifra">{soles(a.precio)}</td>
                  <td>
                    <Quedan id={a.id} />
                  </td>
                  <td>
                    {!a.servicio && (
                      <button
                        type="button"
                        className="enlace"
                        aria-label={`Cambiar el stock de ${a.nombre}`}
                        onClick={() => setAbre(a.id)}
                      >
                        Cambiar stock
                      </button>
                    )}
                  </td>
                </tr>
              ),
            )}
          </tbody>
        </table>
      ) : (
        <p className="v-nada">
          {leido && "falta" in leido
            ? leido.falta
            : solo && !busca
              ? "Todo tiene stock suficiente."
              : `No hay productos con «${busca}». Prueba con otra palabra.`}
        </p>
      )}
    </div>
  );
}
