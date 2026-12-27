import "./desliza.css";
import "./muestras.css";
/** Van debajo de la portada, mientras se ve: ver muestras.css. */
export const Muestras = () => (
  <div className="muestras" aria-hidden="true" inert>
    <i className="desliza" />
    <div className="articulo">
      <span className="foto" />
    </div>
    <div className="boleta" />
    <i className="punteado" />
    <i className="late" />
    <div className="zona">
      <b>Aa</b>
      <svg viewBox="0 0 20 60" width="20" height="60">
        <path d="M2 2c9 0 9 9 16 16S4 40 2 56" fill="none" stroke="#888" />
      </svg>
    </div>
  </div>
);
