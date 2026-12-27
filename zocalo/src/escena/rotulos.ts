import { CanvasTexture, SRGBColorSpace, type Texture } from "three";
import { cifra, soles } from "@motor/dinero";
import { costo } from "../datos/compat";
import { medidas, plano } from "../datos/plano";
import { CATEGORIAS, type Categoria, ORDEN, producto, resumen } from "../datos/productos";
const F = "'Archivo Variable', 'Segoe UI', sans-serif",
  GRAFITO = "#1d1f23",
  PAPEL = "#f7f8f8",
  ORO = "#ffc531";

/** Etiquetas de precio, cenefas y letreros, pintados en un solo lienzo: cada celda la usa un rótulo del modelo. */
export async function pintarRotulos(escala: number, aniso: number): Promise<Texture> {
  await Promise.all(
    ["800 40px", "600 40px", "500 40px"].map((f) => document.fonts.load(`${f} 'Archivo Variable'`, "Ññó")),
  ).catch(() => undefined);
  const R = medidas.rotulos,
    [AN, AL] = medidas.lienzo,
    c = document.createElement("canvas");
  c.width = AN * escala;
  c.height = AL * escala;
  const g = c.getContext("2d", { alpha: false })!;
  g.scale(escala, escala);
  g.fillStyle = GRAFITO;
  g.fillRect(0, 0, AN, AL);
  g.textBaseline = "alphabetic";
  const cabe = (t: string, peso: number, tam: number, ancho: number): number => {
    do g.font = `${peso} ${tam}px ${F}`;
    while (g.measureText(t).width > ancho && --tam > 10);
    return tam;
  };
  const celda = (id: string, fondo: string, f: (x: number, y: number, w: number, h: number) => void): void => {
    const [x, y, w, h] = R[id]!;
    g.save();
    g.beginPath();
    g.rect(x, y, w, h);
    g.clip();
    g.fillStyle = fondo;
    g.fillRect(x, y, w, h);
    f(x, y, w, h);
    g.restore();
  };
  /** Los contactos de un zócalo de procesador: la marca de la casa. */
  const pines = (x: number, y: number, n: number, m: number, paso: number, lado: number, color: string): void => {
    g.fillStyle = color;
    for (let i = 0; i < n; i++)
      for (let j = 0; j < m; j++)
        if (!(i > 1 && i < n - 2 && j > 0 && j < m - 1)) g.fillRect(x + i * paso, y + j * paso, lado, lado);
  };
  /** En una línea si entra grande; si no, en dos partes lo más parejas posible. */
  const enLineas = (t: string, ancho: number): string[] => {
    g.font = `700 25px ${F}`;
    const w = t.split(" ");
    if (g.measureText(t).width <= ancho || w.length < 2) return [t];
    const mide = (L: string[]): number => Math.max(...L.map((l) => g.measureText(l).width));
    return w
      .slice(1)
      .map((_, k) => [w.slice(0, k + 1).join(" "), w.slice(k + 1).join(" ")])
      .reduce((a, b) => (mide(b) < mide(a) ? b : a));
  };
  for (const id of Object.keys(R)) {
    const [t, k] = id.split(":") as [string, string | undefined];
    if (t === "p") {
      const p = producto(k!);
      celda(id, PAPEL, (x, y, w, h) => {
        g.fillStyle = ORO;
        g.fillRect(x + w - 88, y, 88, h);
        g.fillStyle = GRAFITO;
        const L = enLineas(p.nombre, 150),
          tam = Math.min(...L.map((l) => cabe(l, 700, L.length > 1 ? 24 : 27, 150)));
        g.font = `700 ${tam}px ${F}`;
        L.forEach((l, i) => g.fillText(l, x + 9, y + 26 + i * tam * 1.02));
        g.fillStyle = "#4b5058";
        const r = resumen(p).split(" · ");
        let ty = y + h - 10 - (r.length - 1) * 17;
        for (const l of r) {
          cabe(l, 600, 16, 150);
          g.fillText(l, x + 9, ty);
          ty += 17;
        }
        g.fillStyle = GRAFITO;
        g.textAlign = "center";
        const n = cifra(p.precio);
        g.font = `700 19px ${F}`;
        g.fillText("S/", x + w - 44, y + 32);
        cabe(n, 800, 37, 80);
        g.fillText(n, x + w - 44, y + 69);
      });
    } else if (t === "c")
      celda(id, GRAFITO, (x, y, w, h) => {
        g.fillStyle = PAPEL;
        g.font = `800 60px ${F}`;
        g.fillText(CATEGORIAS[k as Categoria].nombre, x + 26, y + 68);
        g.fillStyle = ORO;
        g.fillRect(x, y + h - 5, w, 5);
        const n = ORDEN.indexOf(k as Categoria) + 1;
        pines(x + w - 26 - 7 * 11 + 4, y + 12, 7, 6, 11, 7, "rgba(255,197,49,.9)");
        g.fillStyle = PAPEL;
        g.font = `700 25px ${F}`;
        g.textAlign = "center";
        g.fillText(String(n), x + w - 26 - 3.5 * 11 + 2, y + 52);
      });
    else if (t === "e") {
      const e = plano.equipos.find((q) => q.id === k)!;
      celda(id, PAPEL, (x, y, w, h) => {
        g.fillStyle = ORO;
        g.fillRect(x, y + h - 46, w, 46);
        g.fillStyle = GRAFITO;
        g.textAlign = "center";
        cabe(e.nombre, 800, 40, w - 30);
        g.fillText(e.nombre, x + w / 2, y + 52);
        g.font = `800 34px ${F}`;
        g.fillText(soles(costo(e.piezas.map(producto))), x + w / 2, y + h - 12);
      });
    } else if (id === "logo")
      celda(id, GRAFITO, (x, y, _w, h) => {
        pines(x + 118, y + 51, 9, 9, 13.6, 8.6, ORO);
        g.fillStyle = PAPEL;
        g.font = `800 168px ${F}`;
        g.fillText("Zócalo", x + 292, y + h / 2 + 56);
      });
    else if (id === "caja")
      celda(id, ORO, (x, y, w, h) => {
        g.fillStyle = GRAFITO;
        g.textAlign = "center";
        g.font = `800 84px ${F}`;
        g.fillText("Caja", x + w / 2, y + h / 2 + 30);
      });
  }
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
