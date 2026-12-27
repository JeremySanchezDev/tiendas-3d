// Lista de texturas de la tienda de computadoras para ktx.mjs. node herramientas/texturas-zocalo.mjs carpeta_trabajo
import fs from "node:fs";
const T = process.argv[2],
  S = "zocalo/public/recursos/tex",
  J = [];
const t = (n, s, modo, lado, op = {}) => {
  J.push({ e: `${T}/tex/${n}.png`, s: `${S}/${s}.ktx2`, modo, lado, ...op });
  J.push({
    e: `${T}/tex/${n}.png`,
    s: `${S}/m/${s}.ktx2`,
    modo,
    lado: lado / 2,
    ...op,
    ...(op.alto ? { alto: op.alto / 2 } : {}),
  });
};
J.push(
  { e: `${T}/entorno_z/luz.png`, s: `${S}/luz.ktx2`, modo: "fino", lado: 2048, mip: false, rdo: 1 },
  { e: `${T}/entorno_z/luz.png`, s: `${S}/m/luz.ktx2`, modo: "fino", lado: 1024, mip: false, rdo: 1 },
);
t("cajas_albedo", "cajas_albedo", "finoA", 4096, { alto: 2048, rdo: 1.4 });
t("grafica_albedo", "grafica_albedo", "fino", 4096, { alto: 2048, rdo: 1.4 });
t("tapete_albedo", "tapete_albedo", "fino", 2048, { alto: 1024, rdo: 1.4 });
t("piezas_albedo", "piezas_albedo", "finoA", 4096, { alto: 2048, rdo: 1.2 });
t("piezas_nra", "piezas_nra", "datos", 2048, { alto: 1024, rdo: 1.4 });
t("calle_albedo", "calle", "fino", 3072, { alto: 768, rdo: 1.2 });
t("vereda_albedo", "vereda", "color", 1024, { alto: 512 });
t("vidrio_albedo", "vidrio", "color", 512);
t("grano", "grano", "datos", 512, { rdo: 1 });
for (const n of ["hormigon", "contrachapado", "canto", "perforado", "muro", "chapa", "goma"]) {
  const l = ["hormigon", "contrachapado", "perforado"].includes(n) ? 1024 : 512;
  t(n + "_albedo", n + "_albedo", "color", l, { calidad: 220 });
  t(n + "_nra", n + "_nra", "datos", l, { rdo: 2 });
}
fs.writeFileSync(`${T}/ktx_zocalo.json`, JSON.stringify(J));
console.log(J.length, "texturas");
