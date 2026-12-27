import { useEffect, useRef, useState } from "react";

/** Contador de fotogramas, para quien quiera comprobar la fluidez. */
export function Fotogramas({
  lee,
}: {
  lee(): { fps: number; tope: boolean; ancho: number; alto: number; triangulos: number } | null;
}) {
  const [t, setT] = useState("");
  const f = useRef(lee);
  f.current = lee;
  useEffect(() => {
    const id = setInterval(() => {
      const e = f.current();
      if (e)
        setT(
          `${Math.round(e.fps)} fps${e.tope ? " (tope de tu navegador)" : ""}, ${e.ancho} × ${e.alto}, ${Math.round(e.triangulos / 1000)} mil triángulos`,
        );
    }, 500);
    return () => clearInterval(id);
  }, []);
  return (
    <p className="fotogramas" aria-hidden="true">
      {t}
    </p>
  );
}

/** Dentro de los ajustes. Si es el navegador quien no deja pasar de cierto número, lo dice: así no parece que la tienda vaya lenta. */
export function TopeFotogramas({ lee }: { lee(): { fps: number; tope: boolean } | null }) {
  const [n, setN] = useState(0),
    ref = useRef<HTMLParagraphElement>(null),
    f = useRef(lee);
  f.current = lee;
  useEffect(() => {
    const ajustes = ref.current?.closest("[popover]"),
      mira = (): void => {
        const e = f.current();
        setN(e?.tope ? Math.round(e.fps) : 0);
      };
    ajustes?.addEventListener("toggle", mira);
    return () => ajustes?.removeEventListener("toggle", mira);
  }, []);
  return (
    <p ref={ref} className="menor frena" hidden={!n}>
      Ahora tu navegador no pasa de {n}, casi siempre para ahorrar batería.
      <span className="con-raton"> Enchufa la laptop para ver la tienda más fluida.</span>
    </p>
  );
}
