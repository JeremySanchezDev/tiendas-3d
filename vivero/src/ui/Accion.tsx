import { type ReactNode, useEffect, useState } from "react";
import { useShallow } from "zustand/react/shallow";
import { soles } from "@motor/dinero";
import { useLibro } from "@motor/ventas/guardado";
import { paraLlevar } from "@motor/ventas/recojo";
import { type Accion, type Acciones, acciones, ES_FRASE, type Orden } from "../acciones";
import { useTienda } from "../tienda";
import { libro } from "../ventas";

/** Una tecla dibujada. Quien usa lector de pantalla la oye por aria-keyshortcuts del botón. */
export const Tecla = ({ k }: { k: string }) => (
  <kbd className="tecla con-raton" aria-hidden="true">
    {k}
  </kbd>
);
export const Raton = () => (
  <svg className="tecla-raton" viewBox="0 0 18 24" width="18" height="24" aria-hidden="true" focusable="false">
    <rect x="1.5" y="1.5" width="15" height="21" rx="7.5" fill="none" stroke="currentColor" strokeWidth="2" />
    <path d="M8.4 2.2v8H2.2V9a6.8 6.8 0 016.2-6.8z" fill="currentColor" />
  </svg>
);
export function useAcciones(): Acciones {
  const s = useTienda(
    useShallow((x) => ({
      fase: x.fase,
      panel: x.panel,
      ficha: x.ficha,
      nota: x.nota,
      pieza: x.pieza,
      charla: x.charla,
      chacra: x.chacra,
      mostrador: x.mostrador,
      viaje: x.viaje,
      celular: x.celular,
      revisa: x.revisa,
      miPedido: x.miPedido,
      raton: x.raton,
      senalada: x.senalada,
      carro: x.carro,
      enCaja: x.enCaja,
      yendoACaja: x.yendoACaja,
      puerta: x.puerta,
      busca: x.busca,
      junto: x.junto,
      cerca: x.cerca,
      invita: x.invita,
      lleva: x.lleva,
    })),
  );
  return acciones(s, paraLlevar(useLibro(libro).ventas, s.miPedido) ?? null);
}
/** La E junto a un botón, solo si ahora mismo hace eso. */
export function TeclaE({ de }: { de: Orden["que"] }) {
  return useAcciones().usa?.orden.que === de ? <Tecla k="E" /> : null;
}
const Fila = ({ a, clic }: { a: Accion; clic?: boolean }) => (
  <span className="mira-fila">
    {clic ? <Raton /> : <Tecla k="E" />}
    <span>
      {a.texto}
      {a.dato && <small>{a.dato}</small>}
    </span>
    {a.importe !== undefined && <b>{soles(a.importe)}</b>}
  </span>
);
/** Al tomar el ratón, el navegador ya dice arriba cómo recuperar el cursor: repetirlo sobra. Solo se dice si no lo tomó. */
const trasCaminar = (): "cursor" | null => (document.pointerLockElement ? null : "cursor");
const CAMINAR = /^(Key[WASD]|Arrow(Up|Down|Left|Right))$/;
/** Un consejo a la vez, cuando hace falta: se va al hacerlo o a los pocos segundos, y no se repite. */
function useConsejo(yaMiro: boolean, pide: boolean): ReactNode {
  const preso = useTienda((s) => s.raton === "preso"),
    conRaton = useTienda((s) => s.ajustes.raton),
    lista = useTienda((s) => s.fase === "lista" && !s.chacra && !s.viaje),
    [paso, setPaso] = useState<"caminar" | "cursor" | null>("caminar"),
    [visto, setVisto] = useState(""),
    /* sin mirar con el ratón, primero se invita a hacer clic; mirando, a caminar y después a soltar el cursor */
    cual = !lista || pide ? "" : preso ? (paso ?? "") : !conRaton ? "arrastra" : yaMiro ? "volver" : "mirar",
    /** el de volver a mirar se ofrece cada vez que se suelta el cursor */ sale = cual !== visto ? cual : "";
  useEffect(() => {
    if (!preso) return;
    setVisto("");
    if (paso !== "caminar") return;
    const f = (e: KeyboardEvent): void => {
      if (CAMINAR.test(e.code)) setPaso(trasCaminar());
    };
    addEventListener("keydown", f);
    return () => removeEventListener("keydown", f);
  }, [preso, paso]);
  useEffect(() => {
    if (!sale) return;
    const id = setTimeout(
      () => (sale === "caminar" ? setPaso(trasCaminar()) : sale === "cursor" ? setPaso(null) : setVisto(sale)),
      sale === "mirar" || sale === "arrastra" ? 10000 : sale === "caminar" ? 7000 : 4000,
    );
    return () => clearTimeout(id);
  }, [sale]);
  switch (sale) {
    case "mirar":
    case "volver":
      return (
        <>
          <Raton /> Haz clic para {sale === "mirar" ? "mirar alrededor" : "volver a mirar"}
        </>
      );
    case "arrastra":
      return (
        <>
          <Raton /> Arrastra para mirar
        </>
      );
    case "caminar":
      return (
        <>
          <span className="teclas">
            {["W", "A", "S", "D"].map((k) => (
              <Tecla key={k} k={k} />
            ))}
          </span>
          Caminar
        </>
      );
    case "cursor":
      return (
        <>
          <Tecla k="Esc" /> Usar el cursor
        </>
      );
  }
  return null;
}
/** Abajo al centro, sin tapar lo que se mira: qué hace el clic y qué hace la E con lo que se está mirando, y el consejo del momento. */
export function Mira({ yaMiro, pide }: { yaMiro: boolean; pide: boolean }) {
  const preso = useTienda((s) => s.raton === "preso"),
    { clic, usa } = useAcciones(),
    ocupado = useTienda((s) => !!(s.celular || s.revisa)),
    acercate = useTienda((s) => s.acercate),
    suelto = useConsejo(yaMiro, pide),
    consejo = acercate ? "Acércate un poco más" : suelto,
    e = usa && !ES_FRASE.has(usa.orden.que) ? usa : null;
  const hay = preso && (clic || e);
  if (ocupado || (!hay && !consejo)) return null;
  return (
    <div className="mira con-raton" aria-hidden="true">
      {preso && clic && <Fila a={clic} clic />}
      {preso && e && <Fila a={e} />}
      {/* una cosa a la vez: el consejo cede ante lo que se tiene delante */ !hay && consejo && <span className="mira-fila mira-consejo">{consejo}</span>}
    </div>
  );
}
