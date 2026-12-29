import { useEffect, useRef } from "react";
import { alaEscena, useVuelta } from "@motor/ui/foco";
import { Cliente, MiTurno } from "@motor/ventas/ui/Atender";
import type { Tienda as DeVentas } from "@motor/ventas/ui/comun";
import { Sistema } from "@motor/ventas/ui/Sistema";
import { PERSONAS } from "../datos/personas";
import { dejarDeAtender, elMundo, useTienda } from "../tienda";
import { turno } from "../turno";
import { APP, caja, retrato } from "../ventas";

const TIENDA: DeVentas = {
  nombre: "Al Cubo",
  caja,
  app: APP,
  foto: (id) => `./${retrato(id)}`,
};
const VIAJE = {
  caja: ["Pasas detrás del mostrador", "Ahora atiendes tú"],
  salon: ["De vuelta como cliente", `La caja queda con ${PERSONAS.cajero.nombre}`],
} as const;
/** El fundido al cambiar de lado: dice a dónde se va mientras se prepara. */
export function Velo() {
  const v = useTienda((s) => s.viaje),
    quieto = useTienda((s) => s.ajustes.quieto);
  return (
    <div className="velo" data-cubre={!!v} data-quieto={quieto} role="status">
      {v && (
        <p>
          {VIAJE[v][0]}
          <span>{VIAJE[v][1]}</span>
        </p>
      )}
    </div>
  );
}
/** Detrás del mostrador: la tienda a un lado y su sistema de ventas al otro. */
export function Mostrador() {
  const abierto = useTienda((s) => s.mostrador),
    ref = useRef<HTMLElement>(null);
  useVuelta(abierto);
  useEffect(() => {
    const e = ref.current;
    if (!abierto || !e) return;
    alaEscena();
    // lo que el panel tapa se compensa corriendo la imagen: el cliente queda centrado en lo que se ve
    const mide = (): void => {
      const alLado = e.offsetWidth < innerWidth * 0.8;
      elMundo()?.taparCaja(alLado ? e.offsetWidth : 0, alLado ? 0 : e.offsetHeight);
    };
    const o = new ResizeObserver(mide);
    o.observe(e);
    addEventListener("resize", mide);
    return () => {
      o.disconnect();
      removeEventListener("resize", mide);
    };
  }, [abierto]);
  if (!abierto) return null;
  return (
    <section ref={ref} className="mostrador" data-teclado="escribe" aria-label="Caja de la tienda">
      <Cliente turno={turno} />
      <Sistema
        dentro
        tienda={TIENDA}
        marca={<MiTurno turno={turno} />}
        extra={
          <span className="v-extra">
            <a className="enlace" href="./ventas/" target="_blank" rel="noopener">
              Abrir aparte
            </a>
            <button type="button" className="enlace" onClick={() => void dejarDeAtender()}>
              Dejar la caja
            </button>
          </span>
        }
      />
    </section>
  );
}
