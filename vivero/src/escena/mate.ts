import {
  CanvasTexture,
  LatheGeometry,
  Mesh,
  MeshStandardMaterial,
  RepeatWrapping,
  SRGBColorSpace,
  Vector2,
} from "three";

const W = 2048,
  H = 1024,
  CLARO = "#e3b878",
  QUEMADO = "#4a2411",
  TINTA = "#1f0f08";

/** El dibujo del mate: franjas quemadas y, entre ellas, un pueblo con sus cerros, sus llamas y su siembra. Un homenaje, no copia de una obra. */
function dibujo(): HTMLCanvasElement {
  const e = document.createElement("canvas");
  e.width = W;
  e.height = H;
  const c = e.getContext("2d")!,
    raya = (y: number, alto: number, color: string): void => {
      c.fillStyle = color;
      c.fillRect(0, y, W, alto);
    },
    trazo = (f: () => void, grueso = 5, color = TINTA, relleno?: string): void => {
      c.beginPath();
      f();
      if (relleno) {
        c.fillStyle = relleno;
        c.fill();
      }
      c.lineWidth = grueso;
      c.strokeStyle = color;
      c.lineJoin = c.lineCap = "round";
      c.stroke();
    };
  raya(0, H, CLARO);
  // vetas de la calabaza
  for (let i = 0; i < 260; i++) {
    c.fillStyle = `rgba(120, 66, 24, ${0.03 + 0.05 * ((i * 0.37) % 1)})`;
    c.fillRect((i * 397) % W, 0, 2 + (i % 5) * 3, H);
  }
  // franjas: quemada con grecas claras, arriba y abajo
  const greca = (y: number): void => {
    raya(y, 96, QUEMADO);
    for (let x = 0; x < W; x += 64)
      trazo(
        () => {
          c.moveTo(x + 6, y + 78);
          for (const [a, b] of [
            [6, 18],
            [52, 18],
            [52, 62],
            [24, 62],
            [24, 40],
            [38, 40],
          ])
            c.lineTo(x + a!, y + b!);
        },
        6,
        CLARO,
      );
  };
  greca(250);
  greca(780);
  for (const y of [236, 356, 766, 886]) raya(y, 7, TINTA);
  for (let x = 0; x < W; x += 32) {
    trazo(() => c.arc(x + 16, 206, 10, Math.PI, 0), 4);
    trazo(() => {
      c.moveTo(x, 960);
      c.lineTo(x + 16, 920);
      c.lineTo(x + 32, 960);
    }, 5);
  }
  // cerros al fondo, rayados
  for (let i = 0; i < 16; i++) {
    const x = i * 128,
      h = 90 + ((i * 53) % 60);
    trazo(
      () => {
        c.moveTo(x, 560);
        c.lineTo(x + 64, 560 - h);
        c.lineTo(x + 128, 560);
      },
      5,
      TINTA,
      i % 2 ? "#b97a3c" : "#8d4f22",
    );
    for (let k = 1; k < 7; k++)
      trazo(() => {
        c.moveTo(x + 64 + k * 8, 560 - h + (k * 8 * h) / 64);
        c.lineTo(x + 64 + k * 8 - 14, 556);
      }, 2);
  }
  const casa = (x: number, y: number): void => {
      trazo(() => c.rect(x, y - 54, 84, 54), 5, TINTA, "#d79a55");
      trazo(
        () => {
          c.moveTo(x - 14, y - 52);
          c.lineTo(x + 42, y - 98);
          c.lineTo(x + 98, y - 52);
          c.closePath();
        },
        5,
        TINTA,
        QUEMADO,
      );
      trazo(() => c.rect(x + 32, y - 34, 20, 34), 4, TINTA, TINTA);
    },
    llama = (x: number, y: number): void => {
      trazo(() => c.ellipse(x, y - 44, 34, 17, 0, 0, 7), 4, TINTA, "#f0d3a0");
      trazo(() => {
        c.moveTo(x + 28, y - 50);
        c.lineTo(x + 38, y - 92);
        c.lineTo(x + 54, y - 88);
        for (const a of [-22, -10, 12, 24]) {
          c.moveTo(x + a, y - 30);
          c.lineTo(x + a, y);
        }
      }, 7);
    },
    persona = (x: number, y: number, falda: boolean): void => {
      trazo(
        () => {
          c.moveTo(x - 9, y - 66);
          c.lineTo(x + 9, y - 66);
          c.lineTo(x + (falda ? 24 : 12), y - 14);
          c.lineTo(x - (falda ? 24 : 12), y - 14);
          c.closePath();
        },
        4,
        TINTA,
        falda ? "#8d2f1c" : QUEMADO,
      );
      trazo(() => c.arc(x, y - 78, 10, 0, 7), 4, TINTA, "#c98a4b");
      trazo(() => {
        c.moveTo(x - 20, y - 88);
        c.lineTo(x + 20, y - 88);
        c.moveTo(x - 6, y - 14);
        c.lineTo(x - 6, y);
        c.moveTo(x + 6, y - 14);
        c.lineTo(x + 6, y);
        c.moveTo(x + 8, y - 56);
        c.lineTo(x + 32, y - 40);
      }, 5);
    },
    maiz = (x: number, y: number): void =>
      trazo(() => {
        c.moveTo(x, y);
        c.lineTo(x, y - 74);
        for (const k of [20, 38, 56]) {
          c.moveTo(x - 20, y - k - 16);
          c.quadraticCurveTo(x - 4, y - k - 14, x, y - k);
          c.quadraticCurveTo(x + 4, y - k - 14, x + 20, y - k - 16);
        }
      }, 5);
  for (let i = 0; i < 4; i++) {
    const x = i * 512;
    casa(x + 40, 660);
    persona(x + 176, 672, true);
    maiz(x + 236, 672);
    maiz(x + 282, 672);
    persona(x + 330, 672, false);
    llama(x + 418, 668);
    trazo(() => c.arc(x + 256, 418, 24, 0, 7), 5, TINTA, "#c98a2e");
    for (let k = 0; k < 12; k++)
      trazo(() => {
        const w = (k / 12) * 6.283;
        c.moveTo(x + 256 + Math.cos(w) * 32, 418 + Math.sin(w) * 32);
        c.lineTo(x + 256 + Math.cos(w) * 44, 418 + Math.sin(w) * 44);
      }, 4);
  }
  // el suelo del pueblo: surcos
  for (let y = 684; y < 764; y += 16)
    for (let x = 0; x < W; x += 32)
      trazo(() => {
        c.moveTo(x, y + 8);
        c.quadraticCurveTo(x + 16, y - 4, x + 32, y + 8);
      }, 3);
  return e;
}
/** Una calabaza redonda con su tapa, dibujada a buril. */
export function mateBurilado(): { malla: Mesh<LatheGeometry, MeshStandardMaterial>; destruir(): void } {
  const P: Vector2[] = [new Vector2(0, 0)],
    N = 34;
  for (let i = 0; i <= N; i++) {
    const w = (i / N) * Math.PI * 0.93;
    P.push(
      new Vector2(Math.sin(w) * 0.118 * (1 - 0.06 * Math.cos(w)) + (i === N ? -0.004 : 0), 0.1 - Math.cos(w) * 0.1),
    );
  }
  P.push(new Vector2(0.014, 0.206), new Vector2(0.01, 0.226), new Vector2(0, 0.228));
  const g = new LatheGeometry(P, 56),
    t = new CanvasTexture(dibujo());
  t.colorSpace = SRGBColorSpace;
  t.wrapS = RepeatWrapping;
  t.repeat.y = 0.82; // el dibujo sube hasta el cuello: se mira desde arriba
  t.anisotropy = 8;
  const m = new MeshStandardMaterial({ map: t, roughness: 0.52 }),
    malla = new Mesh(g, m);
  malla.castShadow = malla.receiveShadow = true;
  malla.name = "mate burilado";
  return {
    malla,
    destruir: () => {
      g.dispose();
      t.dispose();
      m.dispose();
    },
  };
}
