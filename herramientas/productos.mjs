// Saca los productos de Zócalo a un JSON, para que arte/zocalo/cajas.py imprima en cada caja lo mismo que dice el catálogo. node herramientas/productos.mjs salida.json   (Node 22.18 o más nuevo: lee TypeScript sin convertirlo)
import fs from "node:fs";
const { PRODUCTOS, datos, resumen } = await import("../zocalo/src/datos/productos.ts");
fs.writeFileSync(
  process.argv[2],
  JSON.stringify(PRODUCTOS.map((p) => ({ ...p, datos: datos(p), resumen: resumen(p) }))),
);
console.log(PRODUCTOS.length, "productos");
