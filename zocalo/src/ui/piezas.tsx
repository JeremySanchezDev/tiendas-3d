import { useMemo } from "react";
import { cifra, type Linea, soles } from "@motor/dinero";
import { sueltas } from "../datos/armadas";
import { type Choque, encaja, enLista, paraArmar } from "../datos/compat";
import { CATEGORIAS, type Categoria, type Producto, producto } from "../datos/productos";
import { useLibro } from "@motor/ventas/guardado";
import { hay, POCO } from "@motor/ventas/libro";
import { llevarTodo, TOPE, useTienda, vaciar } from "../tienda";
import { libro } from "../ventas";
import type { IdEquipo } from "../datos/equipos";
import { Alerta, Bien, Mas, Menos } from "./iconos";

/** «Este procesador», «esta placa». */
const ELLAS = new Set<Categoria>(["placa", "ram", "frio", "gpu", "fuente"]);
export const ella = (c: Categoria): boolean => ELLAS.has(c);
/** Nombre corto y plural de cada tipo de pieza. */
export const CORTO: Record<Categoria, string> = {
  cpu: "Procesador",
  placa: "Placa",
  ram: "Memoria",
  frio: "Disipador",
  gpu: "Tarjeta",
  disco: "Disco",
  fuente: "Fuente",
  gabinete: "Gabinete",
};
export const VARIAS: Record<Categoria, string> = {
  cpu: "procesadores",
  placa: "placas madre",
  ram: "memorias",
  frio: "disipadores",
  gpu: "tarjetas gráficas",
  disco: "discos",
  fuente: "fuentes",
  gabinete: "gabinetes",
};
export { enLista };

export function Retrato({ id, ancho = 400 }: { id: string; ancho?: number }) {
  return (
    <img
      className="retrato"
      src={`./retratos/${id}.webp`}
      width={ancho}
      height={Math.round(ancho * 0.75)}
      alt=""
      loading="lazy"
      decoding="async"
      draggable={false}
    />
  );
}
/** El precio como en la etiqueta del estante. */
export function Precio({ de }: { de: number }) {
  return (
    <p className="precio">
      <span className="oculto">{soles(de)}</span>
      <span aria-hidden="true">
        <small>S/</small>
        {cifra(de)}
      </span>
    </p>
  );
}
/** Cuántos hay en la tienda ahora mismo. */
export const useHay = (id: string): number => hay(useLibro(libro), id);
/** Solo se dice cuando ya quedan pocos. */
export function Quedan({ id }: { id: string }) {
  const n = useHay(id);
  return n > POCO ? null : <span className="quedan">{n ? (n === 1 ? "Queda 1" : `Quedan ${n}`) : "Agotado"}</span>;
}
export function Cantidad({
  n,
  cambia,
  minimo = 1,
  maximo = TOPE,
  de,
}: {
  n: number;
  cambia(n: number): void;
  minimo?: number;
  maximo?: number;
  de: string;
}) {
  return (
    <div className="cantidad" role="group" aria-label={`Cantidad de ${de}`}>
      <button type="button" onClick={() => cambia(n - 1)} disabled={n <= minimo} aria-label="Uno menos">
        <Menos />
      </button>
      <output aria-live="polite">{n}</output>
      <button type="button" onClick={() => cambia(n + 1)} disabled={n >= maximo} aria-label="Uno más">
        <Mas />
      </button>
    </div>
  );
}

/** Lo que lleva en cajas, sin lo que ya va armado. */
export function useCajas(): Linea[] {
  const carro = useTienda((s) => s.carro),
    armadas = useTienda((s) => s.armadas);
  return useMemo(() => sueltas(carro, armadas), [carro, armadas]);
}
/** Las piezas que irían a la mesa con lo que se lleva ahora. */
export function useEquipo(): Producto[] {
  const carro = useCajas();
  return useMemo(() => paraArmar(carro), [carro]);
}
export function Choques({ L }: { L: readonly Choque[] }) {
  return (
    <ul className="choques">
      {L.map((c) => (
        <li key={c.regla} data-nivel={c.nivel}>
          <Alerta />
          <p>
            {c.texto} <span>{c.arreglo}</span>
          </p>
        </li>
      ))}
    </ul>
  );
}
/** Lo primero que hay que saber de una pieza: si sirve con las que ya se llevan. */
export function Encaje({ p }: { p: Producto }) {
  const E = useEquipo();
  if (!E.some((x) => x.id !== p.id && (x.categoria !== p.categoria || CATEGORIAS[p.categoria].tope > 1))) return null;
  const C = encaja(p, E),
    malos = C.filter((c) => c.nivel === "error"),
    L = malos.length ? malos : C.slice(0, 1);
  return (
    <div className="encaje" data-nivel={malos.length ? "error" : L.length ? "aviso" : "bien"}>
      <p className="encaje-titulo">
        {L.length ? null : <Bien />}
        {malos.length
          ? "No encaja con lo que llevas"
          : L.length
            ? "Encaja, con un detalle"
            : "Encaja con lo que llevas"}
      </p>
      {L.length > 0 && <Choques L={L} />}
    </div>
  );
}

/** Llevarse una computadora entera, sin perder por sorpresa lo que ya había en el carrito. */
export function LlevarTodo({ ids, en, alLlevar }: { ids: readonly string[]; en?: IdEquipo; alLlevar?(): void }) {
  const cajas = useCajas(),
    hay = cajas.length > 0,
    igual = cajas.length === ids.length && ids.every((id) => cajas.some((l) => l.id === id && l.n === 1)),
    lleva = (cambia: boolean): void => {
      alLlevar?.();
      llevarTodo(ids, cambia, en);
    };
  if (igual)
    return (
      <div className="llevar">
        <p className="encaje-titulo">
          <Bien />
          Ya la llevas completa en el carrito.
        </p>
        <button type="button" className="secundario" onClick={vaciar}>
          Vaciar el carrito
        </button>
      </div>
    );
  return (
    <div className="llevar">
      {hay ? (
        <>
          <button type="button" className="principal" onClick={() => lleva(true)}>
            Cambiar mi carrito por esta
          </button>
          <button type="button" className="secundario" onClick={() => lleva(false)}>
            Sumarla a lo que llevo
          </button>
        </>
      ) : (
        <button type="button" className="principal" onClick={() => lleva(false)}>
          Llevar las {ids.length} piezas
        </button>
      )}
    </div>
  );
}
export const nombres = (ids: readonly string[]): string => enLista(ids.map((id) => producto(id).nombre));
