import { useEffect, useRef, useState } from "react";
import "./mientras.css";

const ESPERA = 3,
  LARGO = 6;
/**
 * El catálogo funciona desde el principio, antes que el 3D. Con internet lento se ofrece en la portada: a los tres segundos,
 * si al ritmo que va faltan más de seis. Guarda su sitio desde que abre para que nada se mueva cuando aparece.
 */
export function Mientras({ avance, alVer }: { avance: number; alVer: () => void }) {
  const p = useRef(avance),
    [tarda, setTarda] = useState(false);
  p.current = avance;
  useEffect(() => {
    if (p.current >= 1) return;
    const desde = performance.now(),
      id = setInterval(() => {
        const t = (performance.now() - desde) / 1000;
        if (t < ESPERA || (t * (1 - p.current)) / Math.max(p.current, 0.01) < LARGO) return;
        clearInterval(id);
        setTarda(true);
      }, 500);
    return () => clearInterval(id);
  }, []);
  return (
    <button type="button" className="enlace mientras" data-tarda={tarda} onClick={alVer}>
      Ver el catálogo mientras tanto
    </button>
  );
}
