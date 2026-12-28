import {
  CanvasTexture,
  LinearFilter,
  LinearMipmapLinearFilter,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  PlaneGeometry,
  SRGBColorSpace,
  Vector3,
} from "three";
import { soles } from "@motor/dinero";
import { medidas } from "../datos/plano";
import type { Resultado } from "../mesa/armado";
const AN = 1024,
  AL = 576,
  F = "'Archivo Variable', 'Segoe UI', sans-serif",
  ORO = "#ffc531",
  PAPEL = "#f4f5f5",
  GRIS = "#a5abb3",
  FONDO = "#14161a";
export type Imagen =
  | { que: "espera" }
  | { que: "armando"; puestas: number; total: number; suma: number }
  | { que: "arranque"; lineas: [string, string][]; n: number }
  | { que: "listo"; r: Resultado }
  | { que: "falla"; titulo: string; texto: string }
  | { que: "clase"; paso: number; de: number; titulo: string }
  | { /** lo que se busca al encender por primera vez */ que: "bios"; lineas: [string, string][] };

/** El monitor de la mesa: un lienzo que solo se vuelve a pintar cuando cambia lo que muestra. */
export class Pantalla {
  readonly malla: Mesh;
  private readonly lienzo = document.createElement("canvas");
  private readonly g: CanvasRenderingContext2D;
  private readonly t: CanvasTexture;
  private antes = "";
  constructor(aniso: number) {
    this.lienzo.width = AN;
    this.lienzo.height = AL;
    this.g = this.lienzo.getContext("2d", { alpha: false })!;
    const t = (this.t = new CanvasTexture(this.lienzo));
    t.colorSpace = SRGBColorSpace;
    t.anisotropy = aniso;
    t.minFilter = LinearMipmapLinearFilter;
    t.magFilter = LinearFilter;
    const { c, n, an, al } = medidas.pantalla,
      z = new Vector3(...n).normalize(),
      x = new Vector3(0, 1, 0).cross(z).normalize(),
      y = z.clone().cross(x);
    const m = new Mesh(new PlaneGeometry(an, al), new MeshBasicMaterial({ map: t }));
    m.material.color.setScalar(1.25);
    m.matrixAutoUpdate = false;
    m.matrix.copy(new Matrix4().makeBasis(x, y, z)).setPosition(new Vector3(...c).addScaledVector(z, 0.0012));
    m.name = "pantalla";
    m.renderOrder = 5;
    this.malla = m;
    this.mostrar({ que: "espera" });
  }
  private fuente(peso: number, tam: number): void {
    this.g.font = `${peso} ${tam}px ${F}`;
  }
  private texto(
    t: string,
    x: number,
    y: number,
    peso: number,
    tam: number,
    color: string,
    lado: CanvasTextAlign = "left",
  ): void {
    this.fuente(peso, tam);
    this.g.fillStyle = color;
    this.g.textAlign = lado;
    this.g.fillText(t, x, y);
  }
  /** Parte un texto en líneas que quepan. */
  private parrafo(t: string, x: number, y: number, ancho: number, tam: number, color: string, alto = 1.32): number {
    this.fuente(500, tam);
    this.g.fillStyle = color;
    this.g.textAlign = "left";
    let l = "";
    for (const w of t.split(" ")) {
      const m = l ? `${l} ${w}` : w;
      if (this.g.measureText(m).width > ancho && l) {
        this.g.fillText(l, x, y);
        y += tam * alto;
        l = w;
      } else l = m;
    }
    this.g.fillText(l, x, y);
    return y + tam * alto;
  }
  /** La marca de la casa: un tornillo visto de frente, con la cruz girada. */
  private tornillo(x: number, y: number, lado: number): void {
    const g = this.g,
      r = lado / 2;
    g.save();
    g.translate(x + r, y + r);
    g.rotate(0.35);
    g.fillStyle = ORO;
    g.beginPath();
    g.arc(0, 0, r, 0, 7);
    g.fill();
    g.fillStyle = FONDO;
    g.fillRect(-r * 0.66, -r * 0.16, r * 1.32, r * 0.32);
    g.fillRect(-r * 0.16, -r * 0.66, r * 0.32, r * 1.32);
    g.restore();
  }
  mostrar(q: Imagen): void {
    const clave = JSON.stringify(q);
    if (clave === this.antes) return;
    this.antes = clave;
    const g = this.g;
    g.fillStyle = FONDO;
    g.fillRect(0, 0, AN, AL);
    g.textBaseline = "alphabetic";
    if (q.que === "espera") {
      this.tornillo(AN / 2 - 74, 112, 148);
      this.texto("Aprende a armar una PC", AN / 2, 360, 750, 62, PAPEL, "center");
      this.texto("O trae tus piezas y arma la tuya", AN / 2, 426, 500, 36, GRIS, "center");
    } else if (q.que === "armando") {
      this.tornillo(64, 60, 84);
      this.texto("Armando", 176, 122, 750, 58, PAPEL);
      this.texto(`${q.puestas} de ${q.total}`, 64, 330, 800, 150, PAPEL);
      this.texto(q.total === 1 ? "pieza puesta" : "piezas puestas", 68, 386, 500, 36, GRIS);
      const w = (AN - 128) / Math.max(q.total, 1);
      for (let i = 0; i < q.total; i++) {
        g.fillStyle = i < q.puestas ? ORO : "#32363d";
        g.fillRect(64 + i * w, 438, w - 8, 18);
      }
      this.texto("Suma", 64, 524, 500, 34, GRIS);
      this.texto(soles(q.suma), AN - 64, 524, 750, 44, PAPEL, "right");
    } else if (q.que === "arranque") {
      this.tornillo(64, 60, 72);
      this.texto("Tornillo Suelto", 158, 116, 800, 56, PAPEL);
      let y = 214;
      for (const [a, b] of q.lineas.slice(0, q.n)) {
        this.texto(a, 64, y, 500, 32, GRIS);
        this.texto(b, 330, y, 650, 32, PAPEL);
        y += 54;
      }
    } else if (q.que === "listo") {
      const r = q.r;
      this.texto("Enciende a la primera", 64, 112, 780, 58, PAPEL);
      const barra = (y: number, n: string, v: number, d: string): void => {
        this.texto(n, 64, y, 650, 34, PAPEL);
        this.texto(d, AN - 64, y, 500, 30, GRIS, "right");
        g.fillStyle = "#32363d";
        g.fillRect(64, y + 20, AN - 128, 26);
        g.fillStyle = ORO;
        g.fillRect(64, y + 20, ((AN - 128) * Math.min(10, v)) / 10, 26);
      };
      barra(206, "Jugar", r.jugar, r.juegos);
      barra(
        320,
        "Trabajar",
        r.trabajar,
        r.trabajar >= 8.5
          ? "Video, 3D y programación"
          : r.trabajar >= 6
            ? "Diseño y mucho a la vez"
            : "Oficina, clases y navegar",
      );
      this.texto("Consumo máximo", 64, 464, 500, 30, GRIS);
      this.texto(`${r.vatios} de ${r.fuente} W`, 64, 516, 750, 46, PAPEL);
      this.texto("Total", AN - 64, 464, 500, 30, GRIS, "right");
      this.texto(soles(r.total), AN - 64, 516, 800, 54, ORO, "right");
    } else if (q.que === "clase") {
      this.tornillo(64, 60, 84);
      this.texto("Aprende a armar una PC", 176, 116, 650, 40, GRIS);
      this.parrafo(q.titulo, 62, 316, AN - 128, 86, PAPEL, 1.08);
      const w = (AN - 128) / q.de;
      for (let i = 0; i < q.de; i++) {
        g.fillStyle = i < q.paso ? ORO : "#32363d";
        g.fillRect(64 + i * w, 450, w - 8, 18);
      }
      this.texto(`Paso ${q.paso} de ${q.de}`, 64, 526, 500, 36, GRIS);
    } else if (q.que === "bios") {
      this.texto("Todo reconocido", 64, 112, 780, 58, PAPEL);
      this.tornillo(AN - 136, 58, 72);
      let y = 204;
      for (const [a, b] of q.lineas) {
        g.fillStyle = "#32363d";
        g.fillRect(64, y + 26, AN - 128, 3);
        this.texto(a, 64, y, 500, 34, GRIS);
        this.texto(b, 300, y, 680, 36, PAPEL);
        g.strokeStyle = ORO;
        g.lineWidth = 7;
        g.beginPath();
        g.moveTo(AN - 104, y - 13);
        g.lineTo(AN - 90, y);
        g.lineTo(AN - 64, y - 28);
        g.stroke();
        y += 74;
      }
      this.texto("Ya se puede instalar Windows", 64, 524, 600, 38, PAPEL);
    } else {
      g.fillStyle = "#d92d20";
      g.fillRect(0, 0, AN, 20);
      this.texto(q.titulo, 64, 170, 780, 58, PAPEL);
      this.parrafo(q.texto, 64, 250, AN - 128, 38, "#d5d8dc");
    }
    this.t.needsUpdate = true;
  }
  destruir(): void {
    this.t.dispose();
    this.malla.geometry.dispose();
    (this.malla.material as MeshBasicMaterial).dispose();
    this.lienzo.width = this.lienzo.height = 0;
  }
}
