import type { ReactNode, SVGProps } from "react";
import type { Categoria } from "../datos/productos";

/** Trazos de 24 × 24 dibujados para esta tienda: esquinas rectas, como un plano. */
function Trazo({ children, ...p }: SVGProps<SVGSVGElement> & { children: ReactNode }) {
  return (
    <svg
      viewBox="0 0 24 24"
      width="24"
      height="24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinejoin="miter"
      aria-hidden="true"
      focusable="false"
      {...p}
    >
      {children}
    </svg>
  );
}
export const Cerrar = () => (
  <Trazo>
    <path d="M5.500 5.500l13 13M18.500 5.500l-13 13" />
  </Trazo>
);
export const Mas = () => (
  <Trazo>
    <path d="M12 5v14M5 12h14" />
  </Trazo>
);
export const Menos = () => (
  <Trazo>
    <path d="M5 12h14" />
  </Trazo>
);
export const Registradora = () => (
  <Trazo>
    <path d="M4 14h16v6H4zM6 14l1.400-6h9.200L18 14M10 8V4h7v4M10 17h4" />
  </Trazo>
);
export const Lupa = () => (
  <Trazo>
    <circle cx="10.500" cy="10.500" r="6" />
    <path d="M14.800 14.800L20.500 20.500" />
  </Trazo>
);
export const Lista = () => (
  <Trazo>
    <path d="M9 6.500h11.500M9 12h11.500M9 17.500h11.500" />
    <path d="M3.500 6.500h2.600M3.500 12h2.600M3.500 17.500h2.600" strokeWidth="2.600" />
  </Trazo>
);
export const Ajustes = () => (
  <Trazo>
    <path d="M3.500 8h9M18 8h2.500M3.500 16H6M11.500 16h9" />
    <path d="M12.900 5.400h5.200v5.200h-5.200zM5.900 13.400h5.200v5.200H5.900z" />
  </Trazo>
);
export const ConSonido = () => (
  <Trazo>
    <path d="M4 9.500v5h3.300l4.200 3.700V5.800L7.300 9.500z" />
    <path d="M15 9.200a4 4 0 010 5.600M17.600 6.700a7.500 7.500 0 010 10.600" />
  </Trazo>
);
export const SinSonido = () => (
  <Trazo>
    <path d="M4 9.500v5h3.300l4.200 3.700V5.800L7.300 9.500z" />
    <path d="M15.200 9.600l4.800 4.800M20 9.600l-4.800 4.800" />
  </Trazo>
);
/** El carrito de la tienda: plataforma alta, estante bajo y cuatro ruedas. */
export const Carrito = () => (
  <Trazo>
    <path d="M2.500 4.800h3.300v10.400M5.800 8.500h14.700M5.800 15.200h14.700M20.500 7v9.700" />
    <circle cx="8.300" cy="18.700" r="1.500" />
    <circle cx="18" cy="18.700" r="1.500" />
  </Trazo>
);
export const Girar = () => (
  <Trazo>
    <path d="M4.500 12.500a7.500 7.500 0 1 0 2.300-5.900" />
    <path d="M6.400 2.700v4.300h4.300" />
  </Trazo>
);
/** Dos manos en la barra que empuja. */
export const Manos = () => (
  <Trazo>
    <path d="M2.800 8.500h18.400M7 8.500v3.200M17 8.500v3.200" />
    <path d="M4.800 5.800h4.400v5.400H4.800zM14.800 5.800h4.400v5.400h-4.400zM7 14.500v5M17 14.500v5" />
  </Trazo>
);
export const Persona = () => (
  <Trazo>
    <circle cx="12" cy="7.700" r="3.700" />
    <path d="M4.800 20.500v-1.700c0-2.900 2.300-4.800 7.200-4.800s7.200 1.900 7.200 4.800v1.700" />
  </Trazo>
);
export const Papelera = () => (
  <Trazo>
    <path d="M4.500 7h15M9.500 7V4.500h5V7M6.700 7l.9 12.500h8.800L17.300 7M10.300 10.500v5.500M13.700 10.500v5.500" />
  </Trazo>
);
export const Copiar = () => (
  <Trazo>
    <path d="M8.500 8.500h11v11.500h-11z" />
    <path d="M15.500 8.500V4h-11v11.500h4" />
  </Trazo>
);
export const Bien = () => (
  <Trazo strokeWidth="2.500">
    <path d="M4.500 12.600l5 4.900L19.500 7" />
  </Trazo>
);
export const Alerta = () => (
  <Trazo>
    <path d="M12 3.800L21.300 20H2.700z" />
    <path d="M12 9.700v5M12 16.300v1.900" strokeWidth="2.100" />
  </Trazo>
);
/** Destornillador: armar. */
export const Armar = () => (
  <Trazo>
    <path d="M20.800 3.200l-7.600 7.600" strokeWidth="2.600" />
    <path d="M10.800 9.900l3.300 3.300-6.400 7.100H3.700v-4z" />
  </Trazo>
);
export const Encender = () => (
  <Trazo strokeWidth="2.100">
    <path d="M12 3.500v8.500" />
    <path d="M7 6.300a7.500 7.500 0 1 0 10 0" />
  </Trazo>
);
export const WhatsApp = () => (
  <svg viewBox="0 0 24 24" width="24" height="24" fill="currentColor" aria-hidden="true" focusable="false">
    <path d="M12 2.500a9.400 9.400 0 00-8.100 14.200L2.600 21.400l4.800-1.300A9.400 9.400 0 1012 2.500zm0 1.800a7.600 7.600 0 11-3.900 14.100l-.4-.2-2.600.7.700-2.500-.2-.4A7.600 7.600 0 0112 4.300zM8.700 7.500c-.2 0-.5.1-.8.4-.3.300-1 1-1 2.300s1 2.700 1.100 2.900c.2.200 2 3.100 4.900 4.200 2.400.9 2.900.8 3.400.7.500 0 1.700-.7 1.900-1.300.2-.700.2-1.200.2-1.300-.1-.1-.3-.2-.6-.3l-1.900-.9c-.3-.1-.5-.2-.7.1l-.9 1.100c-.1.2-.3.2-.6.1s-1.200-.4-2.200-1.400c-.8-.7-1.400-1.600-1.500-1.900-.2-.3 0-.4.1-.6l.4-.5.300-.5v-.5l-.9-2c-.2-.5-.4-.5-.6-.5z" />
  </svg>
);

/** Pregunta y respuesta: la asesoría. */
export const Asesor = () => (
  <Trazo>
    <path d="M3.500 4h17v12.500H11l-4.300 4v-4H3.500z" />
    <path d="M9.800 8.600a2.250 2.250 0 1 1 3.300 2c-.8.400-1.100.8-1.100 1.500M12 13.500v.200" strokeWidth="1.900" />
  </Trazo>
);
export const Pantalla = () => (
  <Trazo>
    <path d="M2.500 4h19v12.500h-19zM12 16.500V20M7.500 20.200h9" />
  </Trazo>
);
/** Torre con su monitor. */
export const Equipo = () => (
  <Trazo>
    <path d="M3 3.500h7.500v17H3z" />
    <path d="M5.300 6.800h2.900" />
    <path d="M13.500 7h8v7.500h-8zM17.500 14.500v3.200M14.800 17.900h5.400" />
    <circle cx="6.700" cy="16.700" r="1.200" />
  </Trazo>
);

/** Cada tipo de pieza, de un vistazo. */
const DIBUJO: Record<Categoria, ReactNode> = {
  cpu: (
    <>
      <path d="M6.500 6.500h11v11h-11z" />
      <path d="M9.300 6.500V3M14.700 6.500V3M9.300 21v-3.500M14.700 21v-3.500M6.500 9.300H3M6.500 14.700H3M21 9.300h-3.500M21 14.700h-3.500" />
      <path d="M9 9h3.200L9 12.200z" fill="currentColor" stroke="none" />
    </>
  ),
  placa: (
    <>
      <path d="M4 3.500h16v17H4z" />
      <path d="M7.500 7h5v5h-5zM15.300 6.500V13M17.700 6.500V13M7 16.800h10" />
    </>
  ),
  ram: (
    <>
      <path d="M2.500 7.500h19v6.300H20v2.700H4v-2.700H2.500z" />
      <path
        d="M6.200 10h2.300v2.300H6.200zM10.900 10h2.300v2.300h-2.300zM15.600 10h2.300v2.300h-2.300z"
        strokeWidth="1.500"
      />
    </>
  ),
  frio: (
    <>
      <path d="M3.500 3.500h17v17h-17z" />
      <circle cx="12" cy="12" r="1.800" />
      <path d="M12 10.200c-.6-2 .2-3.600 2.200-3.900M13.800 12c2-.6 3.600.2 3.900 2.200M12 13.800c.6 2-.2 3.600-2.200 3.900M10.200 12c-2 .6-3.600-.2-3.900-2.200" />
    </>
  ),
  gpu: (
    <>
      <path d="M3 4.500v15M3 7h18v9.500H3" />
      <circle cx="8.700" cy="11.700" r="2.500" />
      <circle cx="15.700" cy="11.700" r="2.500" />
      <path d="M7 16.500v2.300h7v-2.300" />
    </>
  ),
  disco: (
    <>
      <path d="M2.500 8h19v8h-19z" />
      <path d="M6 10.700h4v2.600H6zM12.500 10.700h4v2.600h-4z" strokeWidth="1.500" />
      <path d="M19 8v8" strokeWidth="1.400" />
    </>
  ),
  fuente: (
    <>
      <path d="M3 5.500h18v13H3z" />
      <path d="M13.200 7.700l-3.900 5h3l-1.500 3.700 4-5h-3z" fill="currentColor" stroke="none" />
    </>
  ),
  gabinete: (
    <>
      <path d="M6 3h12v18H6z" />
      <path d="M9 6.700h6M9 9.700h6" />
      <circle cx="12" cy="16.300" r="1.700" />
    </>
  ),
};
export const Tipo = ({ de }: { de: Categoria }) => <Trazo>{DIBUJO[de]}</Trazo>;
