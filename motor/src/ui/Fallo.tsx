import { type ReactNode, useEffect } from "react";
import { recargar } from "../red";

/** Por qué no hay 3D: el navegador no lo tiene, algo falló al abrir, se cortó la conexión o, ya abierta, el equipo soltó la gráfica o falló la interfaz. */
export type Motivo = "navegador" | "equipo" | "red" | "grafica" | "interfaz";

/** Cuando el 3D no abre: qué pasó y cómo seguir. Si se cortó la conexión, la página se abre de nuevo apenas vuelve. */
export function Fallo({
  marca,
  que,
  motivo,
  alSeguir,
}: {
  marca: ReactNode;
  /** «El vivero», «La tienda» */ que: string;
  motivo: Motivo;
  alSeguir: () => void;
}) {
  useEffect(() => {
    if (motivo !== "red") return;
    addEventListener("online", recargar);
    return () => removeEventListener("online", recargar);
  }, [motivo]);
  return (
    <div className="carga fallo" role="alert">
      {marca}
      <p>
        {motivo === "grafica"
          ? `Tu equipo cerró ${que.toLowerCase()} en 3D. Suele pasar al volver de otra aplicación. Lo que elegiste sigue guardado.`
          : motivo === "interfaz"
            ? "Algo falló al mostrar esta pantalla. Lo que elegiste sigue guardado."
            : motivo !== "red"
              ? `${que} en 3D no se pudo abrir en este equipo.`
              : navigator.onLine
                ? `${que} no terminó de abrir porque se cortó la conexión.`
                : `${que} no terminó de abrir porque te quedaste sin conexión. Seguirá cuando vuelva.`}
      </p>
      <div>
        <button type="button" className="principal" onClick={() => location.reload()}>
          Volver a intentar
        </button>
        <button type="button" className="secundario" onClick={alSeguir}>
          Comprar sin 3D
        </button>
      </div>
    </div>
  );
}
