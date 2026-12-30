import fs from "node:fs";
const T = process.argv[2],
  S = "vivero/public/recursos/tex",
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
  { e: `${T}/entorno/luz.png`, s: `${S}/luz.ktx2`, modo: "fino", lado: 2048, mip: false, rdo: 1 },
  { e: `${T}/entorno/luz.png`, s: `${S}/m/luz.ktx2`, modo: "fino", lado: 1024, mip: false, rdo: 1 },
);
t("plantas_albedo", "plantas_albedo", "finoA", 4096, { alto: 2048, rdo: 1.2 });
t("plantas_nra", "plantas_nra", "datos", 2048, { alto: 1024, rdo: 1.6 });
t("exterior", "exterior", "fino", 2048, { alto: 256, mip: false, rdo: 0.8 });
t("vidrio_albedo", "vidrio", "color", 512);
t("grano", "grano", "datos", 512, { rdo: 1 });
// el alfa de la tierra es su relieve fino: lo usa el huerto
for (const [n, l] of [
  ["ladrillo", 1024],
  ["madera", 1024],
  ["cemento", 512],
  ["roca", 1024],
  ["grava", 512],
  ["chapa", 512],
  ["suelo_huerto", 1024],
  ["suelo_pirca", 2048],
  ["tela", 1024],
]) {
  t(n + "_albedo", n + "_albedo", n === "suelo_huerto" ? "colorA" : "color", l, {
    calidad: n === "tela" || n === "suelo_huerto" ? 250 : 200,
  });
  t(n + "_nra", n + "_nra", "datos", l > 512 && !["ladrillo", "madera", "roca"].includes(n) ? 1024 : 512, { rdo: 2 });
}
// los muros de las zonas: el alfa es la altura, para el relieve
for (const n of ["adobe", "inca", "cana"]) {
  t(`muro_${n}_albedo`, `muro_${n}_albedo`, "colorA", 2048, { calidad: 215 });
  t(`muro_${n}_nra`, `muro_${n}_nra`, "datos", 1024, { rdo: 2 });
}
fs.writeFileSync(`${T}/ktx_vivero.json`, JSON.stringify(J));
console.log(J.length);
