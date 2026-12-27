/** Pequeñas funciones de suavizado independientes de los fotogramas por segundo. */
export const lim = (x: number, a: number, b: number): number => (x < a ? a : x > b ? b : x);
export const mezcla = (a: number, b: number, t: number): number => a + (b - a) * t;
export const suave = (a: number, b: number, x: number): number => {
  const t = lim((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};
/** Fracción que se avanza hacia el objetivo en dt con constante de tiempo tau. */
export const hacia = (tau: number, dt: number): number => 1 - Math.exp(-dt / Math.max(tau, 1e-4));
/** Diferencia de ángulos en (-π, π]. */
export const giro = (de: number, a: number): number => {
  let d = (a - de) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  if (d <= -Math.PI) d += Math.PI * 2;
  return d;
};
/** Muelle con amortiguación crítica: [posición, velocidad]. */
export function muelle(s: { p: number; v: number }, meta: number, w: number, dt: number): number {
  const e = Math.exp(-w * dt),
    d = s.p - meta,
    q = (s.v + w * d) * dt;
  s.p = meta + (d + q) * e;
  s.v = (s.v - w * q) * e;
  return s.p;
}
export const salida = (t: number): number => 1 - (1 - t) ** 3;
export const entraSale = (t: number): number => (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2);
