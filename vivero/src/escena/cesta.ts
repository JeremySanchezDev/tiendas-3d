import { Quaternion, Vector3 } from "three";
import type { Pose } from "@motor/fisica";
import type { Cultivo } from "../huerto/parcela";

const ARRIBA = new Vector3(0, 1, 0);
/** Dónde queda cada fruto dentro de la canasta. */
export function asiento(c: Cultivo, i: number): Pose {
  const g = i * 2.4;
  if (c === "maiz" || c === "quinua" || c === "yuca") {
    const q = new Quaternion()
      .setFromAxisAngle(new Vector3(0, 0, 1), 1.38 - 0.1 * (i % 2))
      .premultiply(new Quaternion().setFromAxisAngle(ARRIBA, g));
    return { p: new Vector3(Math.cos(g) * 0.035, c === "quinua" ? 0.1 : 0.075, -Math.sin(g) * 0.035), q };
  }
  if (c === "pina")
    return { p: new Vector3(0, 0.04, 0), q: new Quaternion().setFromAxisAngle(new Vector3(0, 0, 1), 0.12) };
  const r = i < 4 ? 0.058 : 0.026;
  return {
    p: new Vector3(Math.cos(g) * r, 0.056 + (i < 4 ? 0 : 0.038), Math.sin(g) * r),
    q: new Quaternion().setFromAxisAngle(new Vector3(0.3, 1, 0.2).normalize(), g * 1.7),
  };
}
