import { CanvasTexture, SRGBColorSpace, type Texture } from "three";
import { medidas } from "../datos/plano";
import { FRANJA } from "../datos/colores";
import { esNota, NOTAS } from "../datos/notas";
import { producto, ZONAS, type Zona } from "../datos/productos";
import { soles } from "@motor/dinero";
const F = "'Alegreya Sans', 'Segoe UI', sans-serif";

/** Etiquetas de precio y letreros de zona, pintados en un solo lienzo (cada celda la usa un rótulo del modelo). */
export async function pintarRotulos(escala: number, aniso: number): Promise<Texture> {
  await Promise.all(["800 40px", "700 40px"].map((f) => document.fonts.load(`${f} 'Alegreya Sans'`, "Ññ"))).catch(
    () => undefined,
  );
  const R = medidas.rotulos,
    ZY = Math.ceil(R.productos.length / 4) * 128,
    ALTO = ZY + Math.ceil(R.zonas.length / 2) * 128,
    c = document.createElement("canvas");
  c.width = 1024 * escala;
  c.height = ALTO * escala;
  const g = c.getContext("2d", { alpha: false })!;
  g.scale(escala, escala);
  g.fillStyle = "#1b3626";
  g.fillRect(0, 0, 1024, ALTO);
  const cabe = (t: string, estilo: string, tam: number, ancho: number): number => {
    do g.font = `${estilo} ${tam}px ${F}`;
    while (g.measureText(t).width > ancho && --tam > 14);
    return tam;
  };
  /** El nombre va en una línea si entra grande; si no, en dos partes lo más parejas posible. */
  const enLineas = (t: string): string[] => {
    g.font = `700 38px ${F}`;
    const w = t.split(" ");
    if (g.measureText(t).width <= 208 || w.length < 2) return [t];
    const cortes = w.slice(1).map((_, k) => [w.slice(0, k + 1).join(" "), w.slice(k + 1).join(" ")]);
    return cortes.reduce((m, c) =>
      Math.max(...c.map((l) => g.measureText(l).width)) < Math.max(...m.map((l) => g.measureText(l).width)) ? c : m,
    );
  };
  medidas.rotulos.productos.forEach((id, i) => {
    const p = producto(id),
      x = (i % 4) * 256,
      y = Math.floor(i / 4) * 128,
      col = p.luz ? FRANJA[p.luz] : p.zona === "huerto" ? FRANJA.huerto : FRANJA.taller;
    g.save();
    g.beginPath();
    g.rect(x, y, 256, 128);
    g.clip();
    g.fillStyle = "#fbfcf8";
    g.fillRect(x, y, 256, 128);
    g.fillStyle = col;
    g.fillRect(x, y, 30, 128);
    if (p.luz) {
      const cx = x + 15,
        cy = y + 22;
      g.fillStyle = "#fff";
      g.strokeStyle = "#fff";
      g.lineWidth = 2;
      g.beginPath();
      if (p.luz === "sombra") g.arc(cx, cy, 6, Math.PI * 0.5, Math.PI * 1.5);
      else g.arc(cx, cy, 6, 0, 7);
      g.fill();
      if (p.luz !== "media") {
        g.beginPath();
        g.arc(cx, cy, 6, 0, 7);
        g.stroke();
      }
      if (p.luz === "sol")
        for (let k = 0; k < 8; k++) {
          const a = (k * Math.PI) / 4;
          g.beginPath();
          g.moveTo(cx + Math.cos(a) * 9, cy + Math.sin(a) * 9);
          g.lineTo(cx + Math.cos(a) * 12, cy + Math.sin(a) * 12);
          g.stroke();
        }
    }
    g.fillStyle = "#12291c";
    g.textBaseline = "alphabetic";
    const lineas = enLineas(p.nombre),
      t = Math.min(...lineas.map((l) => cabe(l, "700", lineas.length > 1 ? 36 : 44, 208)));
    g.font = `700 ${t}px ${F}`;
    lineas.forEach((l, k) => g.fillText(l, x + 40, y + 41 + k * t * 0.92));
    g.fillStyle = "#12291c";
    g.textAlign = "right";
    g.font = `800 50px ${F}`;
    g.fillText(soles(p.precio), x + 244, y + 115);
    g.restore();
  });
  medidas.rotulos.zonas.forEach((z, i) => {
    const x = (i % 2) * 512,
      y = ZY + Math.floor(i / 2) * 128,
      /* el canal se cuenta en la Sierra, con su misma plaquita */ nota = z === "canal" || esNota(z),
      texto =
        z === "chakra"
          ? "Allin hamusqayki"
          : z === "regiones"
            ? "Costa, sierra y selva"
            : z === "canal"
              ? "Canal de Cumbemayo"
            : esNota(z)
              ? NOTAS[z].placa
              : ZONAS[z as Zona];
    g.save();
    g.beginPath();
    g.rect(x, y, 512, 128);
    g.clip();
    let s = i * 97 + 11;
    const azar = (): number => (s = (s * 16807) % 2147483647) / 2147483647;
    g.fillStyle = "#1e4430";
    g.fillRect(x, y, 512, 128);
    for (let k = 0; k < 90; k++) {
      g.fillStyle = `rgba(${azar() > 0.5 ? "255,255,240" : "0,14,6"},${(azar() * 0.045).toFixed(3)})`;
      g.fillRect(x + azar() * 512, y + azar() * 128, 60 + azar() * 260, 0.6 + azar() * 1.8);
    }
    g.strokeStyle = "rgba(244,239,222,.55)";
    g.lineWidth = 2;
    g.strokeRect(x + 9, y + 9, 494, 110);
    g.fillStyle = "#f6f2e4";
    g.textAlign = "center";
    g.textBaseline = "middle";
    cabe(texto, "700", 62, nota ? 466 : 440);
    g.fillText(texto, x + 256, y + (nota ? 52 : 68));
    if (nota) {
      g.fillStyle = "#cfe08a";
      g.font = `700 32px ${F}`;
      g.fillText("Toca para saber más", x + 256, y + 96);
    }
    g.restore();
  });
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace;
  t.anisotropy = aniso;
  t.flipY = false;
  t.name = "rotulos";
  t.onUpdate = () => {
    c.width = c.height = 0;
    t.onUpdate = null;
  };
  return t;
}
