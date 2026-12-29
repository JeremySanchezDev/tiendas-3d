// arte/comun/letreros.py -> el letrero con volumen de cada tienda. node herramientas/empacar-letreros.mjs carpeta_trabajo
import { leerGlb, empacar } from "./paquete.mjs";
const T = process.argv[2];
for (const [tienda, n] of [
  ["vivero", "raiz"],
  ["zocalo", "cubo"],
]) {
  const M = leerGlb(`${T}/letreros/${n}.glb`);
  for (const m of M) m.T = null; // sin textura: cada pieza lleva su color
  console.log(tienda.padEnd(8), empacar(M, `${tienda}/public/recursos/letrero.bin`));
}
