/** La marca: un tornillo visto de frente. Mientras abre la tienda gira hasta quedar ajustado. */
export function Tornillo({ avance }: { avance?: number }) {
  const v = 2 * Math.PI * 15;
  return (
    <svg className="tornillo" viewBox={avance === undefined ? "0 0 24 24" : "-6 -6 36 36"} aria-hidden="true">
      {avance !== undefined && (
        <g fill="none" strokeWidth="2.4" transform="rotate(-90 12 12)">
          <circle className="vuelta" cx="12" cy="12" r="15" />
          <circle className="lleva" cx="12" cy="12" r="15" strokeDasharray={v} strokeDashoffset={v * (1 - avance)} />
        </g>
      )}
      <path
        style={{ rotate: `${20 + (avance ?? 0) * 340}deg` }}
        fillRule="evenodd"
        d="M12 .8a11.200 11.200 0 1 0 0 22.400A11.200 11.200 0 0 0 12 .8zM10.200 4.600h3.600v5.600h5.600v3.600h-5.600v5.600h-3.600v-5.600H4.600v-3.600h5.600z"
      />
    </svg>
  );
}
export const Marca = () => (
  <span className="marca">
    <Tornillo />
    Tornillo Suelto
  </span>
);
