import { type ReactNode, useContext, createContext, useEffect, useState } from "react";
import type { Pago } from "../../pagos";
import type { Caja } from "../caja";
import { useLibro } from "../guardado";
import { type Datos, type Estado, hay, POCO } from "../libro";

/** Lo que cada tienda le da al sistema: su libro, su marca y las fotos de sus productos. */
export interface Tienda {
  nombre: string;
  caja: Caja;
  foto(id: string): string;
  /** donde se descarga su app, si tiene: con ella los clientes compran desde el celular */ app?: string;
  /** parte de lo que vende sale de su propia tierra */ cosecha?: true;
}
const Contexto = createContext<Tienda | null>(null);
export const DeTienda = Contexto.Provider;
export const useTiendaDe = (): Tienda => useContext(Contexto)!;
export const useDatos = (): Datos => useLibro(useTiendaDe().caja.libro);

const Trazo = ({ children, t = 24 }: { children: ReactNode; t?: number }) => (
  <svg
    viewBox="0 0 24 24"
    width={t}
    height={t}
    fill="none"
    stroke="currentColor"
    strokeWidth="1.9"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
    focusable="false"
  >
    {children}
  </svg>
);
export const Icono = {
  cobrar: (
    <Trazo>
      <path d="M4 10h16v9.500H4zM6.500 10l1.500-5.500h8L17.500 10M8 14h.100M12 14h.100M16 14h.100M10 17h4" />
    </Trazo>
  ),
  pedidos: (
    <Trazo>
      <path d="M4 8l8-4 8 4v8.500l-8 4-8-4zM4 8l8 4 8-4M12 12v8.500" />
    </Trazo>
  ),
  productos: (
    <Trazo>
      <path d="M4 5h6v6H4zM14 5h6v6h-6zM4 14.500h6v5H4zM14 14.500h6v5h-6z" />
    </Trazo>
  ),
  ventas: (
    <Trazo>
      <path d="M4 20h16M6.500 16.500v-5M12 16.500V5M17.500 16.500V9" />
    </Trazo>
  ),
  buscar: (
    <Trazo t={20}>
      <path d="M10.500 4.500a6 6 0 1 0 0 12 6 6 0 0 0 0-12zM15 15l5 5" />
    </Trazo>
  ),
  mas: (
    <Trazo t={20}>
      <path d="M12 5.500v13M5.500 12h13" />
    </Trazo>
  ),
  menos: (
    <Trazo t={20}>
      <path d="M5.500 12h13" />
    </Trazo>
  ),
  alerta: (
    <Trazo t={20}>
      <path d="M12 4.500l8.500 15h-17zM12 10.500v4M12 17h.100" />
    </Trazo>
  ),
  bien: (
    <Trazo t={20}>
      <path d="M5 12.700l4.600 4.500L19 7.500" />
    </Trazo>
  ),
  atras: (
    <Trazo t={20}>
      <path d="M14.500 5.500L8 12l6.500 6.500" />
    </Trazo>
  ),
  qr: (
    <Trazo t={20}>
      <path d="M4.500 4.500h5.500v5.500H4.500zM14 4.500h5.500v5.500H14zM4.500 14h5.500v5.500H4.500zM14 14h2v2h-2zM19.500 14v2.500M14 19.500h2.500M19.500 19.500h-.100" />
    </Trazo>
  ),
  imprimir: (
    <Trazo t={20}>
      <path d="M7 9V4.500h10V9M7 16.500H4V9h16v7.500h-3M7 14h10v5.500H7z" />
    </Trazo>
  ),
};
/** En el mostrador el efectivo va primero: es lo que se cuenta con las manos. */
export const EN_CAJA: [Pago, string][] = [
  ["recibir", "Efectivo"],
  ["yape", "Yape"],
  ["plin", "Plin"],
  ["tarjeta", "Tarjeta"],
  ["banco", "Transferencia"],
];
export const ESTADO: Record<Estado, string> = {
  "por-preparar": "Por preparar",
  lista: "Listo",
  entregada: "Entregado",
  anulada: "Anulado",
};
export function Foto({ id }: { id: string }) {
  return <img className="v-foto" src={useTiendaDe().foto(id)} alt="" width="96" height="96" loading="lazy" />;
}
/** Cuántos quedan. Con pocos o ninguno lo dice también con un dibujo, no solo con color. */
export function Quedan({ id }: { id: string }) {
  const n = hay(useDatos(), id);
  if (useTiendaDe().caja.libro.catalogo.get(id)?.servicio) return <span className="v-quedan">Servicio</span>;
  return (
    <span className="v-quedan" data-poco={n <= POCO} data-nada={!n}>
      {n <= POCO && Icono.alerta}
      {n ? (n === 1 ? "Queda 1" : `Quedan ${n}`) : "Agotado"}
    </span>
  );
}
const HORA = new Intl.DateTimeFormat("es-PE", { hour: "numeric", minute: "2-digit" }),
  DIA = new Intl.DateTimeFormat("es-PE", { weekday: "short", day: "numeric", month: "short" });
export const hora = (t: number): string => HORA.format(t);
export const dia = (t: number): string => {
  const f = DIA.format(t).replaceAll(".", "").replace(",", "");
  return f[0]!.toUpperCase() + f.slice(1);
};
/** «hace 5 min», «hace 2 h», «ayer». */
export function hace(t: number, ahora: number): string {
  const m = Math.max(0, Math.round((ahora - t) / 6e4));
  if (m < 1) return "ahora mismo";
  if (m < 60) return `hace ${m} min`;
  if (m < 60 * 12) return `hace ${Math.round(m / 60)} h`;
  return `${dia(t)}, ${hora(t)}`;
}
/** La hora, puesta al día cada medio minuto. */
export function useAhora(): number {
  const [t, setT] = useState(Date.now);
  useEffect(() => {
    const i = setInterval(() => setT(Date.now()), 3e4);
    return () => clearInterval(i);
  }, []);
  return t;
}
/** Un botón que pide confirmar en el mismo sitio antes de hacer algo que cuesta deshacer. */
export function Confirma({ texto, pregunta, hacer }: { texto: string; pregunta: string; hacer(): void }) {
  const [abierto, setAbierto] = useState(false);
  return abierto ? (
    <span className="v-confirma" role="group" aria-label={pregunta}>
      <span>{pregunta}</span>
      <button
        type="button"
        className="enlace v-mal"
        onClick={() => {
          setAbierto(false);
          hacer();
        }}
      >
        Sí, {texto.toLowerCase()}
      </button>
      <button type="button" className="enlace" autoFocus onClick={() => setAbierto(false)}>
        No
      </button>
    </span>
  ) : (
    <button type="button" className="enlace v-suave" onClick={() => setAbierto(true)}>
      {texto}
    </button>
  );
}
