import "./codigo.css";
import { type ReactNode, useMemo, useState } from "react";
import { enlaceDe, type IdTienda } from "../codigo";
import { soles } from "../dinero";
import { qr } from "../qr";
import { copiarTexto } from "./copiar";

/** El dibujo del código. Siempre oscuro sobre blanco: al revés, muchos celulares no lo leen. */
export function DibujoQr({ texto, nombre, margen = 4 }: { texto: string; nombre?: string; margen?: number }) {
  const q = useMemo(() => qr(texto, margen), [texto, margen]);
  return (
    <svg
      className="dibujo-qr"
      viewBox={`0 0 ${q.n} ${q.n}`}
      shapeRendering="crispEdges"
      role={nombre ? "img" : undefined}
      aria-label={nombre}
      aria-hidden={!nombre}
    >
      <path d={q.trazo} />
    </svg>
  );
}
/** En la ficha: el código de ese producto, para seguir en el celular. */
export function Codigo({ tienda, id, nombre }: { tienda: IdTienda; id: string; nombre: string }) {
  const enlace = enlaceDe(tienda, id),
    [copia, setCopia] = useState<"" | "bien" | "mal">("");
  return (
    <div className="codigo">
      <DibujoQr texto={enlace} nombre={`Código QR de ${nombre}`} />
      <div>
        <p>
          <b className="con-puntero">Míralo en tu celular.</b>
          <b className="sin-puntero">Ábrelo en otro celular.</b> Apunta con la cámara a este código.
        </p>
        <button
          type="button"
          className="enlace"
          onClick={() => void copiarTexto(enlace).then((si) => setCopia(si ? "bien" : "mal"))}
        >
          {copia === "bien" ? "Enlace copiado" : "Copiar enlace"}
        </button>
        <span className="oculto" role="status">
          {copia === "bien" && "Enlace copiado"}
        </span>
        {copia === "mal" && <p className="menor">No se pudo copiar. Escanea el código.</p>}
      </div>
    </div>
  );
}
/** En la portada, cuando se llega escaneando: el producto se ve y se puede llevar desde ya, sin esperar al 3D. */
export function Escaneado({
  foto,
  nombre,
  precio,
  intro,
  quedan,
  hay,
  lleva,
  donde,
  alEchar,
}: {
  foto: ReactNode;
  nombre: string;
  precio: number;
  intro: string;
  /** aviso de que quedan pocos */ quedan: ReactNode;
  hay: boolean;
  lleva: boolean;
  /** «el carrito», «la carretilla» */ donde: string;
  alEchar(): void;
}) {
  return (
    <article className="escaneado">
      {foto}
      <div>
        <h2>{nombre}</h2>
        <p className="escaneado-precio">
          {soles(precio)} {quedan}
        </p>
        <p>{intro}</p>
        <button type="button" className="principal" disabled={!hay || lleva} onClick={alEchar}>
          {!hay ? "Agotado" : lleva ? `Ya está en ${donde}` : `Poner en ${donde}`}
        </button>
      </div>
    </article>
  );
}
