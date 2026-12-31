import type { ReactNode, SVGProps } from "react";
import type { Luz } from "../datos/productos";

/** Trazos de 24 × 24 dibujados para esta tienda: mismo grosor y esquinas redondas. */
function Trazo({ children, ...p }: SVGProps<SVGSVGElement> & { children: ReactNode }) {
  return (
    <svg
      viewBox="0 0 24 24"
      width="24"
      height="24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.9"
      strokeLinecap="round"
      strokeLinejoin="round"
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
    <path d="M6 6l12 12M18 6L6 18" />
  </Trazo>
);
export const Mas = () => (
  <Trazo>
    <path d="M12 5.5v13M5.5 12h13" />
  </Trazo>
);
export const Menos = () => (
  <Trazo>
    <path d="M5.5 12h13" />
  </Trazo>
);
export const Lupa = () => (
  <Trazo>
    <circle cx="10.5" cy="10.5" r="6" />
    <path d="M15 15l5 5" />
  </Trazo>
);
export const Lista = () => (
  <Trazo>
    <path d="M9.5 6.5H20M9.5 12H20M9.5 17.5H20" />
    <path d="M4.6 6.5h.01M4.6 12h.01M4.6 17.5h.01" strokeWidth="3" />
  </Trazo>
);
export const Ajustes = () => (
  <Trazo>
    <path d="M4 8h9M18 8h2M4 16h2M11 16h9" />
    <circle cx="15.5" cy="8" r="2.4" />
    <circle cx="8.5" cy="16" r="2.4" />
  </Trazo>
);
export const ConSonido = () => (
  <Trazo>
    <path d="M4.5 9.8v4.4h3l4 3.6V6.2l-4 3.6z" />
    <path d="M15 9.4a4 4 0 010 5.2M17.6 7a7.4 7.4 0 010 10" />
  </Trazo>
);
export const SinSonido = () => (
  <Trazo>
    <path d="M4.5 9.8v4.4h3l4 3.6V6.2l-4 3.6z" />
    <path d="M15.5 9.8l4.4 4.4M19.9 9.8l-4.4 4.4" />
  </Trazo>
);
export const Carretilla = () => (
  <Trazo>
    <path d="M2.8 6.2h2.6l2.4 8.6h9.4l2.6-6.6H6" />
    <circle cx="9.4" cy="18.6" r="1.5" />
    <circle cx="16" cy="18.6" r="1.5" />
  </Trazo>
);
export const Gota = () => (
  <Trazo>
    <path d="M12 3.8c3.4 4 5.4 6.9 5.4 9.7a5.4 5.4 0 01-10.8 0c0-2.8 2-5.7 5.4-9.7z" />
    <path d="M9.6 14.2a2.6 2.6 0 002 2.2" />
  </Trazo>
);
/** Le falta agua: la gota, casi vacía. */
export const GotaVacia = () => (
  <Trazo>
    <path d="M12 3.8c3.4 4 5.4 6.9 5.4 9.7a5.4 5.4 0 01-10.8 0c0-2.8 2-5.7 5.4-9.7z" />
    <path d="M8.2 16.7a5.4 5.4 0 007.6 0z" fill="currentColor" />
  </Trazo>
);
/** Le sobra: una gota llena y dos más que caen. */
export const Gotas = () => (
  <Trazo>
    <path
      d="M9.6 3.600c3 3.600 4.800 6.200 4.800 8.700a4.800 4.800 0 01-9.600 0c0-2.500 1.800-5.100 4.800-8.700z"
      fill="currentColor"
    />
    <path
      d="M18.400 8.200c1.200 1.500 1.900 2.500 1.900 3.500a1.900 1.900 0 01-3.800 0c0-1 .7-2 1.900-3.500zM16 15.900c1.200 1.500 1.900 2.500 1.900 3.500a1.900 1.900 0 01-3.800 0c0-1 .7-2 1.900-3.500z"
      fill="currentColor"
      strokeWidth="1.200"
    />
  </Trazo>
);
/** Cuaderno de campo: tapa, lomo y una hoja dibujada. */
export const Cuaderno = () => (
  <Trazo>
    <path d="M6.200 3.700h12.300v16.600H6.200z" />
    <path d="M9 3.700v16.600M4.400 7.700h3M4.400 12h3M4.400 16.300h3" />
    <path d="M12 14.600c-.4-3.300 1.200-5.300 4.300-5.600.2 3.600-1.500 5.700-4.300 5.600zM11.700 16.200c.5-2 1.400-3.500 2.700-4.700" />
  </Trazo>
);
export const Huella = () => (
  <Trazo>
    <path d="M12 12.2c-2.5 0-4.7 2.3-4.7 4.3 0 1.3 1 2 2.2 2 1 0 1.5-.5 2.5-.5s1.5.5 2.5.5c1.2 0 2.2-.7 2.2-2 0-2-2.2-4.3-4.7-4.3z" />
    <path d="M5.4 11.4v.8M9.2 6.8v1M14.8 6.8v1M18.6 11.4v.8" strokeWidth="3" />
  </Trazo>
);
export const Regla = () => (
  <Trazo>
    <path d="M9 3.5h6v17H9z" />
    <path d="M15 7h-2.4M15 10.3h-3.2M15 13.7h-2.4M15 17h-3.2" />
  </Trazo>
);
export const Girar = () => (
  <Trazo>
    <path d="M4.5 12.5a7.5 7.5 0 1 0 2.3-5.9" />
    <path d="M6.4 2.9v4.1h4.1" />
  </Trazo>
);
export const Hoja = () => (
  <Trazo>
    <path d="M5.2 18.8C3.9 10.5 9 5 19.4 4.7c.4 9.3-4.9 15.3-12.3 13.5" />
    <path d="M5.2 18.8c2-4.2 4.7-7.1 8.4-9.1" />
  </Trazo>
);
export const Palita = () => (
  <Trazo>
    <path d="M20 4l-5.500 5.500" strokeWidth="3.200" />
    <path d="M15.700 12.100c-1.500 4.900-5.200 7.900-11.700 8.100.2-6.500 3.200-10.200 8.100-11.700z" />
    <path d="M11.500 12.700l-3.400 3.400" />
  </Trazo>
);
export const Semillas = () => (
  <Trazo>
    <path d="M6 3.800h12v16.400H6zM6 7.300h12" />
    <path d="M12 17.300v-4.100M12 13.600c0-2 1.200-3.100 3.200-3.200 0 2.100-1.100 3.200-3.200 3.200zM12 15.200c-.1-1.600-1.100-2.500-2.900-2.500 0 1.700 1 2.500 2.900 2.500z" />
  </Trazo>
);
export const Regadera = () => (
  <Trazo>
    <path d="M9.600 10h8.300l1.100 9.500H8.700z" />
    <path d="M9.200 14.600L5 8.900M3.300 10.400L6.900 7.600" />
    <path d="M11.900 10c0-3.300 1.200-5 3.200-5s3 1.700 2.800 5" />
  </Trazo>
);
export const Canasta = () => (
  <Trazo>
    <path d="M4 10.800h16l-1.800 8.700H5.800z" />
    <path d="M7.600 10.800c0-4.200 1.700-6.300 4.400-6.300s4.400 2.100 4.400 6.300M9.300 13.800l.4 2.700M14.700 13.800l-.4 2.700M12 13.800v2.700" />
  </Trazo>
);
export const Brote = () => (
  <Trazo>
    <path d="M3.500 19c2-1.600 3.700-1.600 5.700 0s3.700 1.600 5.700 0 3.700-1.600 5.600 0" />
    <path d="M12 15.300V9.600M12 10.900c0-3.300 1.900-5.100 5.300-5.300.1 3.500-1.800 5.400-5.300 5.300zM12 13.200c-.2-2.600-1.800-4-4.700-4.100 0 2.800 1.700 4.200 4.700 4.100z" />
  </Trazo>
);
/** Alguien con sombrero, visto desde atrás. */
/** Dos manos en la barra que empuja. */
export const Manos = () => (
  <Trazo>
    <path d="M2.800 8.500h18.400M7 8.500v3.200M17 8.500v3.200" />
    <path d="M4.800 5.800h4.400v5.400H4.800zM14.800 5.800h4.400v5.400h-4.400zM7 14.500v5M17 14.500v5" />
  </Trazo>
);
export const Registradora = () => (
  <svg
    viewBox="0 0 24 24"
    width="24"
    height="24"
    aria-hidden="true"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinejoin="round"
    strokeLinecap="round"
  >
    <path d="M4 14h16v6H4zM6 14l1.4-6h9.2L18 14M10 8V4h7v4M10 17h4" />
  </svg>
);
/** Un celular que lee un código. */
export const IconoCelular = () => (
  <Trazo>
    <path d="M7.200 3.200h9.600a1.300 1.300 0 011.300 1.300v15a1.300 1.300 0 01-1.300 1.300H7.200a1.300 1.300 0 01-1.300-1.300v-15a1.300 1.300 0 011.300-1.300z" />
    <path d="M9 9.400V7.600h1.800M13.200 7.600H15v1.800M15 12.200V14h-1.800M10.800 14H9v-1.800M11 17.700h2" />
  </Trazo>
);
/** Alguien en cuclillas. */
export const Cuclillas = () => (
  <Trazo>
    <circle cx="9.500" cy="5.800" r="2.300" />
    <path d="M9 10.200l-2.400 5.900 4.800.6-1.200 4M9 10.200l3.300 2.700h3.900M11.400 16.700l3.800-1.300.7 5.300M8.300 20.700h9.900" />
  </Trazo>
);
export const Persona = () => (
  <Trazo>
    <path d="M4.600 7.900c2 1.300 4.500 1.900 7.400 1.900s5.400-.6 7.400-1.900" />
    <path d="M8.300 9.300l.8-4.400c1.900-1.200 3.900-1.200 5.800 0l.8 4.400" />
    <path d="M9 9.800c0 2.300 1.200 3.900 3 3.900s3-1.600 3-3.900M5.200 20.200c0-3.700 2.600-6.200 6.800-6.200s6.800 2.500 6.800 6.200" />
  </Trazo>
);
export const Flecha = () => (
  <Trazo strokeWidth="2.400">
    <path d="M14.500 5.500L8 12l6.500 6.500" />
  </Trazo>
);
/** De vuelta a la mesa. */
export const Devolver = () => (
  <Trazo>
    <path d="M9 5 4.8 9.2 9 13.4M5 9.2h9.2a4.8 4.8 0 0 1 0 9.6H8" />
  </Trazo>
);
export const Papelera = () => (
  <Trazo>
    <path d="M5 7h14M10 7V4.8h4V7M7 7l.8 12.2h8.4L17 7M10.4 10.6v5.2M13.6 10.6v5.2" />
  </Trazo>
);
export const Copiar = () => (
  <Trazo>
    <path d="M8.5 8.5h10.5v11H8.5z" />
    <path d="M15.5 8.5V4.5H5v11h3.5" />
  </Trazo>
);
export const Bien = () => (
  <Trazo strokeWidth="2.4">
    <path d="M5 12.8l4.6 4.5L19 7.5" />
  </Trazo>
);
export const WhatsApp = () => (
  <svg viewBox="0 0 24 24" width="24" height="24" fill="currentColor" aria-hidden="true" focusable="false">
    <path d="M12 2.5a9.4 9.4 0 00-8.1 14.2L2.6 21.4l4.8-1.3A9.4 9.4 0 1012 2.5zm0 1.8a7.6 7.6 0 11-3.9 14.1l-.4-.2-2.6.7.7-2.5-.2-.4A7.6 7.6 0 0112 4.3zM8.7 7.5c-.2 0-.5.1-.8.4-.3.3-1 1-1 2.3s1 2.7 1.1 2.9c.2.2 2 3.1 4.9 4.2 2.4.9 2.9.8 3.4.7.5 0 1.7-.7 1.9-1.3.2-.700.2-1.2.2-1.3-.1-.1-.3-.2-.6-.3l-1.9-.9c-.3-.1-.5-.2-.7.1l-.9 1.1c-.1.2-.3.2-.6.1s-1.2-.4-2.2-1.4c-.8-.7-1.4-1.6-1.5-1.9-.2-.3 0-.4.1-.6l.4-.5.3-.5v-.5l-.9-2c-.2-.5-.4-.5-.6-.5z" />
  </svg>
);

/** El mismo signo de luz que llevan las etiquetas de las mesas. */
export function SignoLuz({ luz }: { luz: Luz }) {
  if (luz === "sol")
    return (
      <Trazo>
        <circle cx="12" cy="12" r="3.9" fill="currentColor" />
        <path d="M12 3.2v2M12 18.8v2M3.2 12h2M18.8 12h2M5.8 5.8l1.4 1.4M16.8 16.8l1.4 1.4M18.2 5.8l-1.4 1.4M7.2 16.8l-1.4 1.4" />
      </Trazo>
    );
  if (luz === "media")
    return (
      <Trazo>
        <circle cx="12" cy="12" r="5.4" fill="currentColor" />
      </Trazo>
    );
  return (
    <Trazo>
      <circle cx="12" cy="12" r="6" />
      <path d="M12 6a6 6 0 000 12z" fill="currentColor" />
    </Trazo>
  );
}
