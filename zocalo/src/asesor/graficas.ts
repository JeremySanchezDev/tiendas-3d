/** Reconoce una tarjeta gráfica real por su nombre: el del sistema, el que da el navegador («ANGLE (NVIDIA, NVIDIA GeForce RTX 3060 …») o el que escribe una persona.
 * `puntos`: rendimiento aproximado frente a una RTX 4060 de escritorio (100). Es orientativo: alcanza para saber cuál frena y cuánto se gana, no reemplaza una prueba. */
export interface Grafica {
  nombre: string;
  marca: "NVIDIA" | "AMD" | "Intel" | "Apple" | "Qualcomm" | "otra";
  puntos: number;
  /** en la escala de la tienda, de 0 a 10 */ nota: number;
  gb: number;
  /** el otro tamaño con que se vendió, cuando el nombre no dice cuál es */ otra: number;
  vatios: number;
  integrada: boolean;
  portatil: boolean;
  /** quien informa no dice el modelo exacto */ dudosa: boolean;
}

/** [puntos, vatios, GB] de cada modelo de escritorio */
type Dato = [number, number, number];
const NVIDIA: Record<string, Dato> = {
  "rtx 5090": [380, 575, 32],
  "rtx 5080": [275, 360, 16],
  "rtx 5070 ti": [238, 300, 16],
  "rtx 5070": [188, 250, 12],
  "rtx 5060 ti": [142, 180, 8],
  "rtx 5060": [122, 145, 8],
  "rtx 5050": [82, 130, 8],
  "rtx 4090": [320, 450, 24],
  "rtx 4080 super": [260, 320, 16],
  "rtx 4080": [255, 320, 16],
  "rtx 4070 ti super": [216, 285, 16],
  "rtx 4070 ti": [200, 285, 12],
  "rtx 4070 super": [186, 220, 12],
  "rtx 4070": [160, 200, 12],
  "rtx 4060 ti": [122, 160, 8],
  "rtx 4060": [100, 115, 8],
  "rtx 4050": [74, 100, 6],
  "rtx 3090 ti": [205, 450, 24],
  "rtx 3090": [186, 350, 24],
  "rtx 3080 ti": [182, 350, 12],
  "rtx 3080": [165, 320, 10],
  "rtx 3070 ti": [135, 290, 8],
  "rtx 3070": [127, 220, 8],
  "rtx 3060 ti": [111, 200, 8],
  "rtx 3060": [85, 170, 12],
  "rtx 3050 ti": [58, 90, 4],
  "rtx 3050": [63, 130, 8],
  "rtx 2080 ti": [120, 250, 11],
  "rtx 2080 super": [103, 250, 8],
  "rtx 2080": [97, 215, 8],
  "rtx 2070 super": [92, 215, 8],
  "rtx 2070": [80, 175, 8],
  "rtx 2060 super": [77, 175, 8],
  "rtx 2060": [68, 160, 6],
  "rtx 2050": [38, 45, 4],
  "gtx 1660 ti": [58, 120, 6],
  "gtx 1660 super": [57, 125, 6],
  "gtx 1660": [50, 120, 6],
  "gtx 1650 super": [47, 100, 4],
  "gtx 1650 ti": [38, 55, 4],
  "gtx 1650": [35, 75, 4],
  "gtx 1630": [22, 75, 4],
  "gtx 1080 ti": [95, 250, 11],
  "gtx 1080": [75, 180, 8],
  "gtx 1070 ti": [68, 180, 8],
  "gtx 1070": [60, 150, 8],
  "gtx 1060": [45, 120, 6],
  "gtx 1050 ti": [25, 75, 4],
  "gtx 1050": [20, 75, 2],
  "gt 1030": [10, 30, 2],
  "gt 1010": [6, 30, 2],
  "gtx 980 ti": [57, 250, 6],
  "gtx 980": [45, 165, 4],
  "gtx 970": [38, 145, 4],
  "gtx 960": [23, 120, 2],
  "gtx 950": [19, 90, 2],
  "gtx 780 ti": [35, 250, 3],
  "gtx 780": [28, 250, 3],
  "gtx 770": [22, 230, 2],
  "gtx 760": [17, 170, 2],
  "gtx 750 ti": [14, 60, 2],
  "gtx 750": [11, 55, 1],
  "gtx 680": [20, 195, 2],
  "gtx 670": [18, 170, 2],
  "gtx 660": [13, 140, 2],
  "gtx 650": [7, 64, 1],
  "gt 730": [3, 49, 2],
  "gt 710": [2, 19, 2],
  "gt 740": [5, 64, 2],
  mx570: [28, 25, 4],
  mx550: [20, 25, 2],
  mx450: [18, 25, 2],
  mx350: [14, 20, 2],
  mx330: [11, 25, 2],
  mx250: [10, 25, 2],
  mx230: [8, 25, 2],
  mx150: [10, 25, 2],
  mx130: [7, 25, 2],
  mx110: [5, 25, 2],
};
const AMD: Record<string, Dato> = {
  "rx 9070 xt": [230, 304, 16],
  "rx 9070": [206, 220, 16],
  "rx 9070 gre": [173, 220, 12],
  "rx 9060 xt": [130, 150, 8],
  "rx 9060": [105, 132, 8],
  "rx 7900 xtx": [262, 355, 24],
  "rx 7900 xt": [225, 315, 20],
  "rx 7900 gre": [190, 260, 16],
  "rx 7800 xt": [180, 263, 16],
  "rx 7700 xt": [155, 245, 12],
  "rx 7600 xt": [106, 190, 16],
  "rx 7600": [102, 165, 8],
  "rx 6950 xt": [195, 335, 16],
  "rx 6900 xt": [182, 300, 16],
  "rx 6800 xt": [170, 300, 16],
  "rx 6800": [150, 250, 16],
  "rx 6750 xt": [126, 250, 12],
  "rx 6700 xt": [120, 230, 12],
  "rx 6700": [108, 175, 10],
  "rx 6650 xt": [99, 180, 8],
  "rx 6600 xt": [96, 160, 8],
  "rx 6600": [80, 132, 8],
  "rx 6500 xt": [42, 107, 4],
  "rx 6400": [32, 53, 4],
  "rx 5700 xt": [95, 225, 8],
  "rx 5700": [84, 180, 8],
  "rx 5600 xt": [78, 150, 6],
  "rx 5500 xt": [50, 130, 8],
  "rx 5500": [46, 110, 4],
  "rx 5300": [36, 100, 3],
  "radeon vii": [95, 300, 16],
  "rx vega 64": [78, 295, 8],
  "rx vega 56": [70, 210, 8],
  "rx 590": [53, 225, 8],
  "rx 580": [48, 185, 8],
  "rx 570": [42, 150, 4],
  "rx 560": [20, 80, 4],
  "rx 550": [12, 50, 2],
  "rx 480": [46, 150, 8],
  "rx 470": [40, 120, 4],
  "rx 460": [18, 75, 2],
  "r9 390": [40, 275, 8],
  "r9 380": [27, 190, 4],
  "r9 290": [38, 275, 4],
  "r9 280": [22, 200, 3],
  "r9 270": [17, 150, 2],
  "r7 370": [18, 110, 2],
  "r7 360": [13, 100, 2],
  "r7 260": [10, 95, 1],
  "r7 250": [6, 65, 1],
  "r7 240": [4, 30, 1],
  "r9 200": [32, 200, 4],
  "r9 300": [36, 230, 4],
  "r7 200": [11, 90, 2],
  "r7 300": [15, 100, 2],
  "hd 7970": [24, 250, 3],
  "hd 7900": [22, 220, 3],
  "hd 7800": [15, 130, 2],
  "hd 7700": [9, 80, 1],
  "hd 7850": [14, 130, 2],
  "hd 7770": [9, 80, 1],
};
const INTEL: Record<string, Dato> = {
  "arc b580": [116, 190, 12],
  "arc b570": [100, 150, 10],
  "arc a770": [90, 225, 16],
  "arc a750": [82, 225, 8],
  "arc a580": [74, 175, 8],
  "arc a380": [32, 75, 6],
  "arc a310": [25, 50, 4],
  "arc a770m": [72, 120, 16],
  "arc a730m": [58, 80, 12],
  "arc a550m": [38, 60, 8],
  "arc a370m": [28, 35, 4],
  "arc a350m": [22, 25, 4],
};
const PRO: Record<string, Dato> = {
  "rtx a2000": [62, 70, 6],
  "rtx a4000": [105, 140, 16],
  "rtx a5000": [150, 230, 24],
  t1000: [36, 50, 4],
  t600: [22, 40, 4],
  t400: [11, 30, 2],
  "quadro p2000": [30, 75, 5],
  "quadro p1000": [18, 47, 4],
  "quadro p620": [13, 40, 2],
  "quadro p400": [6, 30, 2],
  "quadro k620": [8, 45, 2],
  "quadro t2000": [38, 60, 4],
};
/** Las que se vendieron con dos tamaños de memoria. */
const OTRA: Record<string, number> = {
  "r9 380": 2,
  "r7 370": 4,
  "rtx a2000": 12,
  "quadro p2000": 4,
  "rtx 5060 ti": 16,
  "rtx 4060 ti": 16,
  "rtx 3060": 8,
  "rtx 3050": 6,
  "gtx 1060": 3,
  "gtx 1050": 3,
  "gtx 960": 4,
  "rx 9060 xt": 16,
  "rx 5500 xt": 4,
  "rx 580": 4,
  "rx 570": 8,
  "rx 560": 2,
  "rx 550": 4,
  "rx 480": 4,
  "rx 470": 8,
  "rx 460": 4,
  "arc a770": 8,
};
/** Las que solo existieron en laptops. */
const SOLO_LAPTOP = new Set<string>();
/** Las de antes, las de laptop y las de trabajo, que siguen en muchas casas. Cada línea: «puntos vatios GB[/el otro tamaño][ L si solo fue de laptop]: modelos». Con 0 GB, la memoria varió tanto que no se dice. */
function suma(T: Record<string, Dato>, texto: string): void {
  for (const l of texto.trim().split("\n")) {
    const [datos, modelos] = l.split(":"),
      [p, w, gb, solo] = datos!.trim().split(" "),
      [a, b] = gb!.split("/").map(Number);
    for (const m of modelos!.split(",")) {
      const k = m.trim();
      T[k] = [+p!, +w!, a!];
      if (b) OTRA[k] = b;
      if (solo) SOLO_LAPTOP.add(k);
    }
  }
}
suma(
  NVIDIA,
  `
  128 280 24: titan rtx
  115 250 12: titan v
  97 250 12: titan xp
  62 250 12: titan x
  32 250 6: titan
  30 300 2: gtx 690
  16 150 2/3: gtx 660 ti
  13.5 244 1.5/3: gtx 580
  12.5 134 2: gtx 650 ti boost
  11.8 219 1.25: gtx 570
  11.5 250 1.5: gtx 480
  10.5 110 1/2: gtx 650 ti
  9.8 170 1/2: gtx 560 ti
  9.3 215 1.25: gtx 470
  9 55 4: gtx 745
  8.6 150 1/2: gtx 560
  7.5 160 1: gtx 460, gtx 465
  6.5 204 1: gtx 285, gtx 280
  5.6 116 1/2: gtx 550 ti
  5.5 200 0: gtx 275, gtx 260
  4.6 106 1: gts 450
  4.5 65 1/2: gt 640
  3.7 150 0: gts 250
  3.5 140 0: 9800 gtx
  3.2 65 1: gt 440
  3 105 0: 9800 gt, 8800 gt, 8800 gts, 8800 gtx
  2.6 65 1/2: gt 630
  2.6 96 0: 9600 gt
  2.5 19 1/2: gt 720
  2.1 49 1: gt 430
  2 69 0: gt 240, 9600 gso
  1.8 49 1/2: gt 620
  1.4 50 1: gt 420
  1.3 29 1: gt 705
  1.2 29 1/2: gt 610, gt 520
  1.2 58 0: gt 220
  1 50 0: 9500 gt, 8600 gt
  0.5 40 0: geforce 210, 9400 gt, 8500 gt, 8400 gs
  23 122 4/8 L: gtx 880m
  20 100 3/6 L: gtx 870m
  20 60 2/4 L: gtx 965m
  16.5 60 2/4 L: gtx 860m
  13.5 45 2/4 L: gtx 850m
  12 65 2 L: gtx 765m
  8.5 50 2 L: gt 755m
  8 35 2 L: 945m
  7.5 50 2/4 L: gt 750m
  7 45 2 L: 845m
  7 45 1/2 L: gt 650m
  6.5 23 2/4 L: 940mx
  6.3 45 2 L: gt 745m
  5.5 33 2/4 L: 940m
  5.3 33 2/4 L: 840m
  5 45 1/2 L: gt 740m, gt 640m, gt 645m
  5 17 2 L: 930mx
  4.5 33 2 L: 930m
  4.2 35 1/2 L: gt 555m
  4 25 2 L: 830m
  3.5 16 2 L: 920mx
  3.4 33 1/2 L: gt 735m, gt 730m, gt 635m, 825m
  2.8 33 2 L: 920m
  2.5 33 1/2 L: 910m, gt 630m, gt 550m, gt 540m
  2 15 1/2 L: 820m, 710m, gt 720m, gt 710m, gt 620m, gt 525m
  1.2 12 1 L: 810m, 705m, 610m, 410m, gt 610m, gt 520m, gt 520mx
  0.7 14 0 L: 315m, 310m, 305m
  `,
);
suma(
  AMD,
  `
  145 245 16: rx 7700
  54 275 4: r9 fury x
  50 275 4: r9 fury
  48 175 4: r9 nano
  44 275 8: r9 390x
  41 290 4: r9 290x
  29 190 4: r9 380x
  28 32 2: rx 6300
  25 250 3: r9 280x
  24 190 2: r9 285
  20.5 200 3: hd 7950
  18.5 180 2/4: r9 270x
  17 175 2: hd 7870
  14.5 150 2: r7 265
  12.2 250 2: hd 6970, radeon hd 6900
  12 115 1/2: r7 260x
  11.5 85 1/2: hd 7790
  11 200 1/2: hd 6950
  11 50 2/4: rx 640, radeon 550
  10 50 2/4: rx 540, radeon 550x
  9.4 151 1: hd 6870
  9 188 1: hd 5870, radeon hd 5800
  9 80 1/2: r7 250x
  9 50 2/4: radeon 540, radeon 540x, radeon 630
  8 127 1: hd 6850, radeon hd 6800
  7.7 151 1: hd 5850
  7 55 2: r7 350
  6.7 55 1/2: hd 7750
  5.8 108 1: hd 6770, hd 5770, radeon hd 6700, radeon hd 5700
  5 86 1: hd 6750, hd 5750
  5 150 0: hd 4890, hd 4870
  4.6 50 2/4: radeon 535, radeon 625
  4.2 50 2/4: radeon 530
  4.2 110 0: hd 4850, hd 4830, radeon hd 4800
  4 66 1/2: hd 8570
  3.5 50 2: radeon 520, radeon 610, radeon 620
  3.5 50 1/2: r5 240, r5 340, r5 430
  3.4 66 1/2: hd 6670, hd 7670, radeon hd 6600
  3 64 1: hd 5670, radeon hd 5600
  2.6 60 1/2: hd 6570, hd 7570, radeon hd 6500
  2.2 39 1: hd 5570, hd 5550, radeon hd 5500
  2 59 0: hd 4670, hd 4650, radeon hd 4600
  1 19 1/2: r5 220, r5 230, r5 235, hd 6450, hd 7470, hd 7450, hd 8470, hd 8490, radeon hd 6400
  0.6 19 0: hd 5450, hd 6350, hd 7350, hd 4550, hd 4350, radeon hd 5400
  165 180 16 L: rx 7900m
  125 165 12 L: rx 6850m xt
  93 100 8 L: rx 7700s
  82 120 8 L: rx 6650m, rx 6650m xt
  66 85 6 L: rx 5600m
  48 100 4 L: rx vega m gh
  42 80 4 L: rx 6550m
  38 50 4 L: rx 6500m
  38 65 4 L: rx vega m gl
  30 50 4 L: rx 6450m
  26 35 2 L: rx 6300m
  24 125 4 L: r9 m395x
  16 100 2 L: hd 7970m, hd 8970m, r9 m290x
  14.5 100 2 L: r9 m390
  11 75 2/4 L: r9 m380
  8.5 50 2 L: r9 m370x, r9 m270x
  7.5 50 2/4 L: r9 m375
  6.6 45 2 L: hd 7870m, hd 8870m, hd 8850m
  6.5 50 2/4 L: r7 m370, r9 m265x
  5 45 2 L: hd 7770m, hd 8770m
  4.5 45 2 L: hd 8750m, hd 7750m, hd 7730m
  4.3 30 2/4 L: r7 m465, r7 m460, r7 m445, r8 m445dx, r5 m470, r5 m465
  3.7 30 2/4 L: r7 m440, r7 m360, r7 m350, r8 m350, r8 m365dx
  3.5 25 2 L: r7 m340, r7 m265
  3 25 1/2 L: r7 m260, r5 m255, hd 8670m
  2.6 25 2 L: r5 m435, r5 m430, r5 m420, r5 m335
  2.6 35 1/2 L: hd 6770m, hd 6750m
  2.4 18 2 L: r5 m330, r5 m320
  2.4 18 1/2 L: r5 m240, hd 8570m, hd 8530m
  2 20 1/2 L: r5 m315, r5 m230, hd 7690m, hd 7670m, hd 7650m, hd 6650m
  1.6 15 1 L: hd 7610m, hd 7590m, hd 5650
  1 12 1 L: hd 7550m, hd 7470m, hd 7450m, hd 6490m, hd 6470m, hd 6370m, hd 5470
  90 130 16: radeon pro 5700 xt
  80 130 8: radeon pro 5700
  78 130 8: radeon pro w5700
  75 100 8: radeon pro w6600
  74 250 16: radeon pro vega 64
  66 210 8: radeon pro vega 56
  62 190 8: radeon pro vega 48
  50 85 8: radeon pro 5500 xt
  46 150 8: radeon pro 580x, radeon pro 580
  41 130 8: radeon pro wx 7100
  40 120 4: radeon pro 575x, radeon pro 575
  36 110 4: radeon pro 570x, radeon pro 570
  36 85 4: radeon pro 5300
  28 75 8: radeon pro wx 5100
  17 50 4: radeon pro wx 4100
  14 75 4: firepro w5100
  11 65 4: radeon pro wx 3200
  10 65 4: radeon pro wx 3100
  8 35 2: radeon pro wx 2100
  7 50 2: firepro w4100
  4 26 2: firepro w2100
  58 50 8 L: radeon pro 5600m
  38 50 4/8 L: radeon pro 5500m
  33 50 4 L: radeon pro 5300m
  27 35 4 L: radeon pro vega 20
  22 35 4 L: radeon pro vega 16
  18 35 4: radeon pro 560x, radeon pro 560
  15 35 4 L: radeon pro 460
  14 35 2/4: radeon pro 555x, radeon pro 555
  12 35 2 L: radeon pro 455
  10 35 2 L: radeon pro 450
  `,
);
suma(
  INTEL,
  `
  100 200 24: arc pro b60
  60 70 16: arc pro b50
  27 75 6: arc pro a50
  24 50 6: arc pro a40
  50 75 8 L: arc a570m
  42 65 4/8 L: arc a530m
  `,
);
suma(
  PRO,
  `
  390 600 96: rtx pro 6000
  300 300 48: rtx 6000 ada
  250 250 32: rtx 5000 ada
  240 300 48: rtx pro 5000
  215 200 32: rtx pro 4500
  200 210 24: rtx 4500 ada
  180 140 24: rtx pro 4000
  140 130 20: rtx 4000 ada
  130 200 20: rtx a4500
  115 70 20: rtx 4000 sff ada
  110 70 16: rtx pro 2000
  95 250 24: quadro p6000
  92 265 16: quadro rtx 5000
  78 70 16: rtx 2000 ada
  76 160 8: quadro rtx 4000
  68 180 16: quadro p5000
  52 105 8: quadro p4000
  52 50 8: rtx a1000
  38 75 5: quadro p2200
  32 120 8: quadro m4000
  28 50 4: rtx a400
  17 75 4: quadro m2000
  13 68 4: quadro k2200
  11 40 2: quadro p600
  10 45 4: quadro k1200
  9 80 3: quadro k4000
  6 142 2: quadro 4000
  6 51 2: quadro k2000
  3 62 1: quadro 2000
  3 41 1/2: quadro k600, quadro k420
  3 35 2: nvs 510
  1.5 40 1: quadro 600
  1 25 1: nvs 315, nvs 310
  135 140 12 L: rtx 3500 ada
  112 100 12 L: rtx pro 3000
  98 115 8 L: rtx 3000 ada
  82 80 8 L: rtx pro 1000
  74 130 6/12 L: rtx a3000
  68 50 6 L: rtx pro 500
  66 95 6 L: rtx 1000 ada
  62 80 6 L: quadro rtx 3000
  56 60 4 L: rtx 500 ada
  45 75 6 L: quadro p3200
  38 60 4 L: rtx a500
  36 45 4 L: t1200
  36 75 6 L: quadro p3000
  23 23 4 L: t550
  22 75 4 L: quadro m3000m
  21 20 2/4 L: t500
  19 55 4 L: quadro m2200
  13 45 4 L: quadro m2000m, quadro m1200
  11 40 2/4 L: quadro m1000m
  11 75 4 L: quadro k3100m
  10 30 2 L: quadro m620
  8 30 2 L: quadro m600m
  8 25 2/4 L: quadro p500, quadro p520
  7 55 2 L: quadro k2100m
  7 25 2 L: quadro m520, quadro m500m
  6 45 2 L: quadro k1100m
  5 55 2 L: quadro k2000m
  4 30 2 L: quadro k620m
  3 45 2 L: quadro k1000m
  3 30 1 L: quadro k610m
  1.8 25 1 L: nvs 5400m, nvs 5200m, nvs 4200m
  `,
);
/** Las de laptop llevan otro chip con el mismo nombre: [puntos, GB, el otro tamaño]. Las que no están rinden cerca del 85 % de la de escritorio. */
const EN_LAPTOP: Record<string, [puntos: number, gb: number, otra?: number]> = {
  "rtx 5090": [205, 24],
  "rtx 5080": [180, 16],
  "rtx 5070 ti": [150, 12],
  "rtx 5070": [112, 8],
  "rtx 5060": [105, 8],
  "rtx 5050": [82, 8],
  "rtx 4090": [190, 16],
  "rtx 4080": [170, 12],
  "rtx 4070": [106, 8],
  "rtx 4060": [90, 8],
  "rtx 4050": [74, 6],
  "rtx 3080 ti": [135, 16],
  "rtx 3080": [116, 8, 16],
  "rtx 3070 ti": [108, 8],
  "rtx 3070": [100, 8],
  "rtx 3060": [76, 6],
  "rtx 3050 ti": [52, 4],
  "rtx 3050": [45, 4, 6],
  "rtx 2050": [34, 4],
  "rtx 2060": [58, 6],
  "rtx 2070": [70, 8],
  "rtx 2080": [82, 8],
  "gtx 1660 ti": [52, 6],
  "gtx 1650 ti": [38, 4],
  "gtx 1650": [33, 4],
  "gtx 1080": [71, 8],
  "gtx 1070": [57, 8],
  "gtx 1060": [40, 6, 3],
  "gtx 1050 ti": [23, 4],
  "gtx 1050": [18, 2, 4],
  "gtx 980": [39, 4, 8],
  "gtx 970": [31, 3, 6],
  "gtx 960": [16, 2, 4],
  "gtx 950": [14, 2, 4],
  "gtx 780": [19, 4],
  "gtx 770": [14.5, 3],
  "gtx 760": [10.5, 2],
  "gtx 680": [16, 4],
  "gtx 670": [9, 3],
  "gtx 660": [8, 2],
  "gtx 560": [5.5, 2],
  "gtx 460": [4.3, 1.5],
  "rx 7600 xt": [96, 8],
  "rx 7600": [85, 8],
  "rx 6800": [113, 12],
  "rx 6700": [94, 10],
  "rx 6600": [73, 8],
  "rx 5700": [71, 8],
  "rx 5500": [42, 4],
  "rx 5300": [33, 3],
  "rtx pro 5000": [205, 24],
  "rtx pro 4000": [155, 16],
  "rtx pro 2000": [95, 8],
  "rtx 5000 ada": [180, 16],
  "rtx 4000 ada": [150, 12],
  "rtx 2000 ada": [80, 8],
  "rtx a5000": [105, 16],
  "rtx a4000": [90, 8],
  "rtx a2000": [51, 4, 8],
  "rtx a1000": [44, 4, 6],
  "quadro rtx 5000": [80, 16],
  "quadro rtx 4000": [72, 8],
  "quadro p2000": [24, 4],
  t600: [26, 4],
};
/** Gráficos que vienen dentro del procesador. En orden: gana el primero que coincida. */
const INTEGRADAS: [RegExp, string, number][] = [
  [/arc.*integrada/, "Intel Arc integrada", 22],
  [/radeon r integrada/, "Radeon R integrada", 4],
  [/radeon.*integrada/, "Radeon integrada", 8],
  [/^ ?intel (?:gr[aá]ficos? )?integrad[ao]s?/, "Intel integrada", 5],
  [/^ ?(?:(?:tarjeta|gr[aá]ficos?|gr[aá]fica|video|la) )*integrad[ao]s?/, "Integrada", 5],
  [
    /radeon hd (?:\d{4}[dg]|3[0-3]00|42[059]0|62[59]0|63[12]0|7290|73[14]0|8180|82[1458]0|8330|8400)\b/,
    "Radeon HD integrada",
    2.5,
  ],
  [/radeon(?: graphics)? ?8040s/, "Radeon 8040S", 52],
  [/radeon(?: graphics)? ?8060s/, "Radeon 8060S", 88],
  [/radeon(?: graphics)? ?8050s/, "Radeon 8050S", 74],
  [/radeon ?(?:tm )?890m/, "Radeon 890M", 30],
  [/radeon ?(?:tm )?880m/, "Radeon 880M", 27],
  [/radeon ?(?:tm )?860m/, "Radeon 860M", 22],
  [/radeon ?(?:tm )?840m/, "Radeon 840M", 14],
  [/radeon ?(?:tm )?820m/, "Radeon 820M", 8],
  [/radeon ?(?:tm )?780m/, "Radeon 780M", 24],
  [/radeon ?(?:tm )?760m/, "Radeon 760M", 19],
  [/radeon ?(?:tm )?740m/, "Radeon 740M", 12],
  [/radeon ?(?:tm )?680m/, "Radeon 680M", 20],
  [/radeon ?(?:tm )?660m/, "Radeon 660M", 12],
  [/radeon ?(?:tm )?610m/, "Radeon 610M", 4],
  [/vega ?(?:1[01]|[3-9])\b(?! ?gb)|radeon vega $/, "Radeon Vega", 8],
  [/radeon r[2-7](?: graphics)?(?![\s-]*m?\d{3})/, "Radeon R integrada", 4],
  [/radeon(?: tm)? graphics/, "Radeon integrada", 8],
  [/arc(?: tm)? b390/, "Intel Arc B390", 56],
  [/arc(?: tm)? b370/, "Intel Arc B370", 46],
  [/arc(?: pro)? 140t/, "Intel Arc 140T", 30],
  [/arc(?: pro)? 130t/, "Intel Arc 130T", 26],
  [/arc 140v/, "Intel Arc 140V", 30],
  [/arc 130v/, "Intel Arc 130V", 26],
  [/arc(?: tm)? (?:pro )?graphics/, "Intel Arc integrada", 22],
  [/iris(?: r)? xe/, "Intel Iris Xe", 10],
  [/iris/, "Intel Iris", 5],
  [/uhd (?:graphics )?7[37]0/, "Intel UHD 770", 5],
  [/uhd/, "Intel UHD", 3.5],
  /* sus números, con cuidado de no tomar por gráfica un disco de «500 GB» */ [
    /hd graphics|intel hd|\bhd (?:2[05]00|3000|4[0246]00|5[0356]00|6000|50[05]|51[05]|5[23]0|61[05]|6[23]0)\b(?! ?[gt]b)/,
    "Intel HD",
    2,
  ],
  /* venía en la placa, antes de estar dentro del procesador */ [
    /\bgma\b|express chipset|intel(?: r)? [gq]\d{2}\b/,
    "Intel GMA",
    0.5,
  ],
  [/intel(?: r)? graphics/, "Intel Graphics", 12],
  [/adreno/, "Adreno", 16],
];
/** De puntos a la escala de la tienda: sus cuatro tarjetas son las cuatro marcas de referencia. */
const ESCALA: [number, number][] = [
  [52, 4],
  [122, 6],
  [186, 8],
  [255, 10],
];
export function nota(p: number): number {
  const x = Math.log(Math.max(p, 0.5));
  for (let i = 1; i < ESCALA.length; i++) {
    const [a, va] = ESCALA[i - 1]!,
      [b, vb] = ESCALA[i]!;
    if (p <= b || i === ESCALA.length - 1)
      return Math.min(10, Math.max(0.3, va + ((vb - va) * (x - Math.log(a))) / (Math.log(b) - Math.log(a))));
  }
  return 10;
}
export const puntosDe = (n: number): number => {
  for (let i = 1; i < ESCALA.length; i++) {
    const [a, va] = ESCALA[i - 1]!,
      [b, vb] = ESCALA[i]!;
    if (n <= vb || i === ESCALA.length - 1)
      return Math.exp(Math.log(a) + ((n - va) * (Math.log(b) - Math.log(a))) / (vb - va));
  }
  return 255;
};

const limpia = (t: string): string =>
  ` ${t
    .toLowerCase()
    .replace(/\((?:r|tm|c)\)|®|™/g, " ")
    .replace(/\(0x[0-9a-f]+\)|direct3d.*|, or similar|\bvs_\d.*|\/pcie.*|\/sse.*/g, " ")
    .replace(/\s+/g, " ")
    /* «GTX-1650», «rx580», «R5-M330», «MX 450», «940 mx», «9800gt» */ .replace(
      /\b(rtx|gtx|gts|gt|rx|hd|r[5789])[- ]?(?=m?\d)/g,
      "$1 ",
    )
    .replace(/\bmx[- ]?(?=\d{3})/g, "mx")
    .replace(/\b(\d{3}) mx\b/g, "$1mx")
    .replace(/(\d{3,4})(ti|super|xtx|xt|gre|gtx?|gs)\b/g, "$1 $2")
    .replace(/\b(?:geforce )?(?:gt |g)210\b/, "geforce 210")
    /* «Intel B580» */ .replace(/(?<!arc |pro )\b(?=(?:a(?:310|380|580|750|770)|b5[78]0)\b)/, "arc ")
    .trim()} `;
/** Los modelos de cada tabla, del nombre más largo al más corto: «rtx 3060 ti» antes que «rtx 3060». Una M, D o G pegada al número es otra tarjeta, y los de solo número y M no son ni un «Core i3-310M» ni una «Radeon 840M». */
const MIRAS = new Map<Record<string, Dato>, [RegExp, string][]>();
function mejor(T: Record<string, Dato>, t: string): string | null {
  let L = MIRAS.get(T);
  if (!L) {
    L = Object.keys(T)
      .sort((a, b) => b.length - a.length)
      .map((k) => [
        new RegExp(`${/^\d{3}m/.test(k) ? "(?<!radeon |core |i\\d[- ])" : ""}\\b${k}(?![0-9]|[msdg]\\b)`),
        k,
      ]);
    MIRAS.set(T, L);
  }
  return L.find(([r]) => r.test(t))?.[1] ?? null;
}
const bonito = (k: string): string =>
  k
    .split(" ")
    .map((x) =>
      x === "firepro"
        ? "FirePro"
        : x === "geforce"
          ? "GeForce"
          : /\d|^(?:rtx|gtx?|gts|gso?|rx|hd|vii|xtx?|gre|g[hl]|wx|sff|nvs)$/.test(x)
            ? x.toUpperCase()
            : x[0]!.toUpperCase() + x.slice(1),
    )
    .join(" ");

/** Todas las que conoce, para comprobarlas. */
export const conocidas = (): string[] => [NVIDIA, PRO, AMD, INTEL].flatMap((T) => Object.keys(T));
export function grafica(nombre: string): Grafica | null {
  /* solo el número, como lo dice mucha gente: «3060», «1660 super» */ if (
    /^\s*\d{4}\s*(?:ti|super|xtx?|gre)?(?:\s*super)?\s*$/i.test(nombre)
  )
    return grafica(`rtx ${nombre}`) ?? grafica(`gtx ${nombre}`) ?? grafica(`rx ${nombre}`);
  const t = limpia(nombre),
    dudosa = /or similar/i.test(nombre) || / series/.test(t);
  if (t.trim().length < 2) return null;
  if (/sin aceleraci|swiftshader|basic render|llvmpipe|softpipe|virtualbox|vmware|parallels|microsoft basic/.test(t))
    return {
      nombre: "Sin aceleración",
      marca: "otra",
      puntos: 1,
      nota: 0.3,
      gb: 0,
      otra: 0,
      vatios: 0,
      integrada: true,
      portatil: false,
      dudosa: true,
    };
  const m = /apple (m[1-9])(?: (pro|max|ultra))?/.exec(t);
  if (m || /apple gpu|^ apple $/.test(t)) {
    const p = m ? (20 + +m[1]![1]! * 7) * (m[2] === "ultra" ? 4 : m[2] === "max" ? 2.6 : m[2] === "pro" ? 1.6 : 1) : 27;
    return {
      nombre: m ? `Apple ${m[1]!.toUpperCase()}${m[2] ? ` ${m[2][0]!.toUpperCase()}${m[2].slice(1)}` : ""}` : "Apple",
      marca: "Apple",
      puntos: p,
      nota: nota(p),
      gb: 0,
      otra: 0,
      vatios: 20,
      integrada: true,
      portatil: true,
      dudosa: !m,
    };
  }
  const laptop = /laptop|mobil|max-q|notebook|port[aá]til/.test(t) || /\b(?:rtx|gtx|rx) \d{3,4}[ms]\b/.test(t),
    con = /\b(?:rtx|gtx|rx) \d{3,4}([ms])\b/.exec(t)?.[1]?.toUpperCase(),
    u = t.replace(/\b((?:rtx|gtx|rx) \d{3,4})[ms]\b/g, "$1");
  for (const [T, marca] of [
    [NVIDIA, "NVIDIA"],
    [PRO, "NVIDIA"],
    [AMD, "AMD"],
    [INTEL, "Intel"],
  ] as const) {
    const k = mejor(T, t) ?? mejor(T, u);
    if (!k) continue;
    const /* la misma en una laptop que en una de mesa, o solo de laptop: su nombre ya lo dice */ misma =
        SOLO_LAPTOP.has(k) || /^mx|^arc .*m$|^radeon (?:\d{3}x?|pro 5[567][05]x?)$/.test(k),
      propia = laptop ? EN_LAPTOP[k] : undefined,
      dicho = /\b(\d{1,2}) ?gb\b/.exec(t);
    let [p, w, gb] = T[k]!,
      otra = (propia ? propia[2] : OTRA[k]) ?? 0,
      extra = "";
    if (propia) gb = propia[1];
    // tres casos en que la memoria cambia de tarjeta, no solo de tamaño
    if (dicho) {
      const g = Math.abs(+dicho[1]! - gb) < 0.6 ? gb : +dicho[1]!;
      if (k === "rtx 3050" && g === 6 && !laptop) [p, w] = [52, 70];
      if (k === "gtx 1060" && g === 3) p = 40;
      if ((g !== gb || otra) && g >= 1) extra = ` ${g} GB`;
      gb = g;
      otra = 0;
    }
    if (laptop && !misma) {
      p = propia?.[0] ?? p * 0.85;
      w *= 0.7;
    }
    const letra = con && !misma ? con : "",
      suya =
        T !== PRO && !/^mx|^radeon|^arc|^titan|^geforce|^firepro/.test(k)
          ? { NVIDIA: "GeForce ", AMD: "Radeon ", Intel: "" }[marca]
          : marca === "Intel"
            ? "Intel "
            : "";
    return {
      nombre: `${suya}${bonito(k).replace(/\d{3,4}/, `$&${letra}`)}${extra}${laptop && !letra && !misma ? " de laptop" : ""}`,
      marca,
      puntos: p,
      nota: nota(p),
      gb,
      otra,
      vatios: Math.round(w),
      integrada: false,
      portatil: laptop || SOLO_LAPTOP.has(k) || /^mx|^arc .*m$/.test(k),
      dudosa,
    };
  }
  for (const [r, n, p] of INTEGRADAS)
    if (r.test(t))
      return {
        nombre: n,
        marca: /radeon/i.test(n) ? "AMD" : /adreno/i.test(n) ? "Qualcomm" : /intel/i.test(n) ? "Intel" : "otra",
        puntos: p,
        nota: nota(p),
        gb: 0,
        otra: 0,
        vatios: 0,
        integrada: true,
        portatil: false,
        dudosa,
      };
  return null;
}
