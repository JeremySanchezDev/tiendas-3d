/** Reconoce un procesador real por su nombre, tal como lo escriben el sistema o una persona: «13th Gen Intel(R) Core(TM) i5-13400F», «ryzen 5 5600».
 * Las notas van de 0 a 10, en la misma escala que los de la tienda. Son una estimación por generación, gama y núcleos: sirven para decidir qué cambiar, no reemplazan una prueba de rendimiento. */
import { ficha } from "./modelos";

export type TipoRam = "DDR3" | "DDR4" | "DDR5";
export interface Procesador {
  /** corto y limpio: «Ryzen 7 7730U» */ nombre: string;
  marca: "Intel" | "AMD" | "Apple" | "Qualcomm";
  nucleos: number;
  hilos: number;
  /** los núcleos los dijo el equipo o están en la lista: no son una estimación */ contado: boolean;
  /** año en que salió ese modelo, si está en la lista */ salio: number | null;
  /** el mismo año o, si no se sabe, el de su generación */ anio: number;
  /** el de la placa donde va; null si va soldado */ zocalo: string | null;
  /** memorias que admite su plataforma */ ddr: TipoRam[];
  portatil: boolean;
  /** trae gráficos */ video: boolean;
  vatios: number;
  juegos: number;
  trabajo: number;
  /** puntos orientativos con todos los núcleos: separa a los modestos, que en la escala de la tienda quedan todos abajo */ total: number;
}
/** Lo que se sabe de él, en una línea. Lo estimado no se muestra como dato. */
export const datosDe = (c: Procesador): string =>
  [
    c.contado && `${c.nucleos} núcleo${c.nucleos > 1 ? "s" : ""}, ${c.hilos} hilo${c.hilos > 1 ? "s" : ""}`,
    c.salio && (c.contado ? `de ${c.salio}` : `Salió en ${c.salio}`),
  ]
    .filter(Boolean)
    .join(", ") || "Lo reconocemos por su familia: su nota es aproximada.";
export interface Cuenta {
  nucleos?: number;
  hilos?: number;
}

const lim = (x: number, a: number, b: number): number => Math.min(b, Math.max(a, x));
/** De rendimiento por núcleo y total (puntos orientativos) a la escala de la tienda. */
const notas = (uno: number, todos: number, nucleos: number): [number, number] => [
  lim(10 - (4650 - uno * Math.min(1, (nucleos + 2) / 8)) * 0.00315, 0.4, 10),
  lim(10 + 5.3 * Math.log(todos / 54500), 0.4, 10),
];
type Base = Omit<Procesador, "juegos" | "trabajo" | "total">;
/** `k`: cuánto de un núcleo suma cada uno cuando trabajan todos. `e`: núcleos pequeños y lo que aporta cada uno. */
function arma(b: Base, uno: number, k: number, e: [n: number, cada: number] = [0, 0]): Procesador {
  const total = (b.nucleos - e[0]) * uno * k + e[0] * e[1],
    [juegos, trabajo] = notas(uno, total, b.nucleos - e[0] * 0.5);
  return { ...b, juegos, trabajo, total };
}

/** Lo que se sabe de un modelo: lo que dijo el equipo, lo que dice la lista o, si no, lo habitual en su gama. */
function saber(
  clave: string,
  c: Cuenta,
  anio: number,
  n0: number,
  hilosDe: (nucleos: number) => number,
): Pick<Procesador, "nucleos" | "hilos" | "contado" | "salio" | "anio"> {
  const [n, h, salio] = ficha(clave) ?? [0, 0, null],
    nucleos = c.nucleos || n || n0;
  return {
    nucleos,
    hilos: c.hilos || (n && n === nucleos ? h : hilosDe(nucleos)),
    contado: !!(c.nucleos || n),
    salio,
    anio: salio ?? anio,
  };
}

/** Cómo rinde una laptop frente a su gemela de escritorio: [por núcleo, con todos]. */
const LAPTOP: Record<string, [number, number]> = {
  U: [0.86, 0.72],
  P: [0.92, 0.8],
  H: [0.95, 0.88],
  HX: [0.97, 0.95],
  V: [0.95, 0.8],
};
const claseLaptop = (s: string): [number, number] =>
  LAPTOP[/^HX/.test(s) ? "HX" : /^H/.test(s) ? "H" : /^P/.test(s) ? "P" : /^V/.test(s) ? "V" : "U"]!;

// ───────── Intel
const ANIO_I = [0, 2008, 2011, 2012, 2013, 2015, 2015, 2017, 2017, 2018, 2020, 2021, 2022, 2023, 2024],
  UNO_I = [0, 1350, 1750, 1950, 2150, 2250, 2250, 2350, 2500, 2650, 2700, 3300, 3600, 3900, 4000];
/** Las de entusiasta van en una placa propia: 3930K, 5820K, 7820X… */
const DE_ENTUSIASTA = /^(3(82|9[367])|4(82|9[36])|5(82|9[36])|6[89][05])0K?$|^\d{4,5}X/;
const zocaloIntel = (g: number, grande: boolean): [string, TipoRam[]] =>
  grande
    ? g <= 4
      ? ["LGA2011", ["DDR3"]]
      : [g <= 6 ? "LGA2011-3" : "LGA2066", ["DDR4"]]
    : g >= 12
      ? ["LGA1700", ["DDR4", "DDR5"]]
      : g >= 10
        ? ["LGA1200", ["DDR4"]]
        : g >= 6
          ? ["LGA1151", ["DDR4"]]
          : g >= 4
            ? ["LGA1150", ["DDR3"]]
            : g >= 2
              ? ["LGA1155", ["DDR3"]]
              : ["LGA1156", ["DDR3"]];
/** Núcleos e hilos habituales de cada gama, por si nadie los dice. */
function nucleosIntel(t: number, g: number, n: number, laptop: boolean, s: string): [number, number] {
  if (laptop)
    return g >= 12
      ? /^H/.test(s)
        ? t >= 7
          ? [14, 20]
          : [12, 16]
        : /^P/.test(s)
          ? [12, 16]
          : t === 3
            ? [6, 8]
            : [10, 12]
      : g >= 8
        ? /^H/.test(s)
          ? t >= 7 && g >= 11
            ? [8, 16]
            : [6, 12]
          : t === 3
            ? [2, 4]
            : [4, 8]
        : /^H|^MQ|^HQ/.test(s)
          ? [4, 8]
          : [2, 4];
  if (t === 3) return g >= 10 ? [4, 8] : g >= 8 ? [4, 4] : [2, 4];
  if (t === 5)
    return g >= 13
      ? n % 1000 >= 600 || n % 1000 === 500
        ? [14, 20]
        : [10, 16]
      : g === 12
        ? n % 1000 >= 600
          ? [10, 16]
          : [6, 12]
        : g >= 10
          ? [6, 12]
          : g >= 8
            ? [6, 6]
            : [4, 4];
  if (t === 7)
    return g === 14
      ? [20, 28]
      : g === 13
        ? [16, 24]
        : g === 12
          ? [12, 20]
          : g >= 10
            ? [8, 16]
            : g === 9
              ? [8, 8]
              : g === 8
                ? [6, 12]
                : [4, 8];
  return g >= 13 ? [24, 32] : g === 12 ? [16, 24] : g === 10 ? [10, 20] : [8, 16];
}
/** Lo que aporta cada núcleo de una laptop cuando trabajan todos. La energía es poca y se reparte: cuantos menos son, más le toca a cada uno. */
function reparte(g: number, n: number, hilos: number, s: string, frenado: boolean): number {
  if (g >= 12 || hilos <= n)
    return (g >= 12 ? 0.95 : 0.62) * (g >= 12 && n <= 6 && /^U/.test(s) ? 0.95 : claseLaptop(s)[1]);
  if (/^H/.test(s)) return g >= 8 && (n <= 4 || g === 11) ? 0.8 : 0.7;
  if (/^G/.test(s)) return n <= 2 ? 1.1 : 0.83;
  if (n > 2) return 0.68;
  return frenado ? 1 : g >= 8 ? 0.87 : g === 7 ? 0.85 : g === 6 ? 0.77 : /M/.test(s) ? 0.72 : 0.64;
}
/** Dentro de una generación, lo que sube cada gama por su velocidad. */
const porGama = (g: number): number => (g === 3 ? 0.97 : g === 7 ? 1.06 : g === 9 ? 1.1 : 1);
/** Pentium y Celeron de escritorio: su número dice en qué placa van. */
const placaG = (x: string): [zocalo: string, ddr: TipoRam[], uno: number, anio: number] =>
  /^G(16|2)/.test(x)
    ? ["LGA1155", ["DDR3"], 1650, 2013]
    : /^G(18|3[0-8])/.test(x)
      ? ["LGA1150", ["DDR3"], 1800, 2013]
      : /^G(59|6[0-8])/.test(x)
        ? ["LGA1200", ["DDR4"], 2400, 2020]
        : /^G(69|7)/.test(x)
          ? ["LGA1700", ["DDR4", "DDR5"], 3250, 2022]
          : ["LGA1151", ["DDR4"], 2100, 2017];
/** Los de bajo consumo, de laptops sencillas y mini PC. */
const pequeno = (x: string): [uno: number, anio: number] =>
  /^(D|N(2[78]0|4[57]\d|5[57]0)$)/.test(x)
    ? /* las netbooks */ [320, 2010]
    : /^(Z|[JN][123]\d{3})/.test(x)
      ? [750, 2015]
      : /^[JN](45|5[01]|6\d)\d[05]/.test(x) && !/^[JN]50[034]/.test(x)
        ? [1450, 2021]
        : /^[JN]\d{4}/.test(x)
          ? [1150, 2018]
          : [1900, 2023];
/** Los sencillos de Intel cambiaron de memoria cada pocos años, y varios admiten dos. */
const ddrDe = (x: string): TipoRam[] =>
  /^(Z|D|J1|N2[678]|N\d70|N280|N45|N550|[JN]3([01]|7[01]))/.test(x)
    ? ["DDR3"]
    : /^([JN]3|[JN]42)/.test(x)
      ? ["DDR3", "DDR4"]
      : /^N\d{2,3}$/.test(x)
        ? ["DDR4", "DDR5"]
        : ["DDR4"];
/** Los Pentium y Celeron de laptop, igual. */
const ddrDePentium = (x: string, anio: number): TipoRam[] =>
  anio <= 2014 || /^(3[27]\d5|38[02]5)U/.test(x)
    ? ["DDR3"]
    : anio <= 2018
      ? ["DDR3", "DDR4"]
      : anio < 2022
        ? ["DDR4"]
        : ["DDR4", "DDR5"];
function intel(t: string, c: Cuenta): Procesador | null {
  /* los primeros de laptop ponían la letra delante: «i5 CPU M 450» */
  let m = /\bi([3579])[- ]?(\d{3,5})([a-z]{0,2}\d?)\b/.exec(t.replace(/\b(i[3579]) ([mq]) (\d{3})\b/, "$1-$3$2"));
  if (m) {
    const gama = +m[1]!,
      num = m[2]!,
      s = m[3]!.toUpperCase().replace(/^Q$/, "QM"),
      /* el i5-110 es un i5-10400 con otro nombre */ g =
        num === "110"
          ? 10
          : num.length === 3
            ? 1
            : num.length === 5 || num[0] === "1"
              ? Math.min(14, +num.slice(0, 2))
              : +num[0]!,
      corta = num.length === 4 && num[0] === "1",
      laptop = corta || /^(U|Y|H|G\d|M$|MQ|MX|QM|LM|UM)/.test(s) || (g >= 12 && /^P/.test(s)),
      clase = claseLaptop(s === "HK" || s === "HQ" ? "H" : s),
      /* hasta la 7.ª, los i3 de laptop no aceleran: se quedan en su velocidad base */ frenado =
        laptop && gama === 3 && g <= 7;
    const [n0, h0] = nucleosIntel(gama, g, +num, laptop, s),
      /* F, T y S no cambian los núcleos: sin video, de bajo consumo */ letra = laptop
        ? s.replace(/^HF$/, "H")
        : /^(KS|K|X)/.exec(s)?.[0],
      k0 = saber(`i${gama}-${num}${letra ?? ""}`, c, ANIO_I[g]!, n0, (x) => Math.max(x, h0)),
      { nucleos: n, hilos: h } = k0,
      [z0, ddr] = zocaloIntel(g, !laptop && g > 1 && DE_ENTUSIASTA.test(num + s)),
      z = g === 1 && num[0] === "9" ? "LGA1366" : z0,
      hibrido = g >= 12 && h > n && h < 2 * n,
      chicos = hibrido ? 2 * n - h : 0;
    const uno = UNO_I[g]! * porGama(gama) * (/^K/.test(s) ? 1.05 : 1) * (laptop ? clase[0] : 1) * (frenado ? 0.6 : 1),
      k = laptop ? reparte(g, n, h, s, frenado) : h > n || hibrido ? (g >= 12 ? 0.95 : 0.8) : 0.62;
    return arma(
      {
        nombre: `Core i${gama}-${num}${s}`,
        marca: "Intel",
        ...k0,
        zocalo: laptop ? null : z,
        /* en la 6.ª y la 7.ª hubo laptops con una y con la otra */ ddr:
          laptop && g >= 12 ? ["DDR4", "DDR5"] : laptop && (g === 6 || g === 7) ? ["DDR3", "DDR4"] : ddr,
        portatil: laptop,
        video: !/F/.test(s) && !(g < 12 && s === "P") && g > 1,
        vatios: laptop ? (/^H/.test(s) ? 45 : 15) : /K/.test(s) ? 125 : 65,
      },
      uno,
      k,
      [chicos, laptop ? 1500 * (n <= 6 ? 0.87 : clase[1]) : 1600],
    );
  }
  m = /\bultra (x?)([3579]) (?:processor )?(?:pro )?(\d{3})([a-z]{0,2})( plus)?\b/.exec(t);
  if (m) {
    const gama = +m[2]!,
      num = +m[3]!,
      s = m[4]!.toUpperCase(),
      /* la serie 3 (2026) ya no reparte un núcleo en dos hilos */ tres = num >= 300,
      laptop = num < 200 || tres || /^(U|H|V)/.test(s),
      clase = claseLaptop(s || (tres ? "P" : "H")),
      d: [number, number] = laptop
        ? tres
          ? /^H/.test(s)
            ? [16, 16]
            : [8, 8]
          : /^V/.test(s)
            ? [8, 8]
            : /^U/.test(s)
              ? [12, 14]
              : gama >= 7
                ? [16, 22]
                : [14, 18]
        : gama === 9
          ? [24, 24]
          : gama === 7
            ? [20, 20]
            : gama === 3
              ? [8, 8]
              : num >= 230
                ? [14, 14]
                : [10, 10],
      k0 = saber(
        `u${num}${s.replace(/[FT]$/, "")}`,
        c,
        num < 200 ? 2023 : num < 300 ? (/^[KV]/.test(s) ? 2024 : 2025) : 2026,
        d[0],
        (x) => Math.max(x, d[1]),
      ),
      n = k0.nucleos;
    const grandes =
        !laptop || /^HX/.test(s)
          ? gama === 3
            ? 4
            : gama === 5
              ? 6
              : 8
          : tres
            ? num % 10 === 2
              ? 2
              : 4
            : /^V/.test(s)
              ? 4
              : /^U/.test(s)
                ? 2
                : gama >= 7
                  ? 6
                  : 4,
      uno =
        (laptop ? (tres ? 4250 : 3900) : 4700) *
        (gama === 9 ? 1.04 : gama === 7 ? 1.02 : gama === 3 ? 0.9 : 1) *
        (laptop ? clase[0] : 1);
    return arma(
      {
        nombre: `Core Ultra ${m[1]!.toUpperCase()}${gama} ${num}${s}${m[5] ? " Plus" : ""}`,
        marca: "Intel",
        ...k0,
        zocalo: laptop ? null : "LGA1851",
        ddr: ["DDR5"],
        portatil: laptop,
        video: !/F/.test(s),
        vatios: laptop ? (/^H/.test(s) ? 45 : 17) : /K/.test(s) ? 125 : 65,
      },
      uno,
      laptop ? 0.9 * clase[1] : 0.7,
      [Math.max(0, n - grandes), laptop ? 2100 * clase[1] : 2600],
    );
  }
  m = /\bcore (?:processor )?([3579]) (?:processor )?(\d{3})([a-z]{0,2})\b/.exec(t);
  if (m) {
    const gama = +m[1]!,
      s = m[3]!.toUpperCase(),
      num = +m[2]!,
      tres = num >= 300,
      /* Core 5 120 y 120F */ torre = num < 200 && /^F?$/.test(s),
      clase: [number, number] = torre ? [1, 1] : claseLaptop(s),
      [n0, h0] = tres
        ? gama === 3
          ? [5, 5]
          : [6, 6]
        : torre
          ? [6, 12]
          : /^H/.test(s)
            ? [10, 16]
            : gama === 3
              ? [6, 8]
              : [10, 12],
      k0 = saber(`c${num}${s.replace(/F$/, "")}`, c, num < 200 ? 2024 : num < 300 ? 2025 : 2026, n0!, (x) =>
        Math.max(x, h0!),
      ),
      { nucleos: n, hilos: h } = k0;
    return arma(
      {
        nombre: `Core ${gama} ${num}${s}`,
        marca: "Intel",
        ...k0,
        zocalo: torre ? "LGA1700" : null,
        ddr: tres ? ["DDR5"] : ["DDR4", "DDR5"],
        portatil: !torre,
        video: !/F$/.test(s),
        vatios: torre ? 65 : /^H/.test(s) ? 45 : 15,
      },
      (torre ? 3550 : tres ? 4200 : 3900) * porGama(gama) * clase[0],
      0.95 * clase[1],
      [tres ? n - (gama === 3 ? 1 : 2) : Math.max(0, 2 * n - h), 1500 * clase[1]],
    );
  }
  /* el sencillo de muchas laptops de 2023: un núcleo grande y cuatro pequeños */
  if (/\bu300[el]?\b/.test(t) && /intel|processor/.test(t))
    return arma(
      {
        nombre: "Intel U300",
        marca: "Intel",
        ...saber("U300", c, 2023, 5, (n) => n + 1),
        zocalo: null,
        ddr: ["DDR4", "DDR5"],
        portatil: true,
        video: true,
        vatios: 15,
      },
      2850,
      0.68,
      [4, 1080],
    );
  m = /\b(n\d{2,3}|[jn]\d{4}|g\d{4}|(?:x[57]-)?z\d{4}|d[45]\d{2})[a-z]?\b/.exec(t);
  if (m && /intel|pentium|celeron|atom|\bn\d/.test(t)) {
    const x = m[1]!.replace(/^x\d-/, "").toUpperCase(),
      torre = x[0] === "G",
      [uno0, anio0] = pequeno(x),
      [z, ddr, uno, anio] = torre ? placaG(x) : [null, ddrDe(x), uno0, anio0],
      k0 = saber(x, c, anio, torre || /^N[45][05]/.test(x) ? 2 : 4, (n) => n);
    return arma(
      {
        nombre: /i3/.test(t)
          ? `Core i3-${x}`
          : `${/celeron/.test(t) ? "Celeron" : /pentium/.test(t) ? "Pentium" : /atom/.test(t) ? "Atom" : "Intel"} ${m[1]!.startsWith("x") ? `${m[1]!.slice(0, 3)}${x}` : x}`,
        marca: "Intel",
        ...k0,
        zocalo: z,
        ddr,
        portatil: !torre,
        video: true,
        vatios: torre ? 58 : 10,
      },
      uno,
      k0.hilos > k0.nucleos ? 0.8 : 0.62,
    );
  }
  m = /\bpentium (4|d)\b/.exec(t);
  if (m)
    return arma(
      {
        nombre: `Pentium ${m[1]!.toUpperCase()}`,
        marca: "Intel",
        ...saber("", c, 2005, m[1] === "d" ? 2 : 1, (n) => n),
        zocalo: "LGA775",
        ddr: ["DDR3"],
        portatil: false,
        video: false,
        vatios: 95,
      },
      550,
      0.62,
    );
  m = /\b(celeron|pentium)\b.*?\b([a-z]?\d{3,4}[a-z]{0,2})\b/.exec(t);
  if (m) {
    const x = m[2]!.toUpperCase(),
      torre = x[0] === "E",
      k0 = saber(`p${x}`, c, torre ? 2009 : 2015, 2, (n) => n),
      a = k0.anio;
    return arma(
      {
        nombre: `${m[1]![0]!.toUpperCase()}${m[1]!.slice(1)} ${x}`,
        marca: "Intel",
        ...k0,
        zocalo: torre ? "LGA775" : null,
        ddr: ddrDePentium(x, a),
        portatil: !torre,
        video: !torre,
        vatios: torre ? 65 : 15,
      },
      /* el 7505 y los 8500 llevan núcleos de los grandes a buena velocidad */ /^8\d{3}/.test(x)
        ? 2800
        : /^75\d\d/.test(x)
          ? 2100
          : a < 2011
            ? 1000
            : a < 2015
              ? 1150
              : 1350,
      k0.hilos === 2 * k0.nucleos ? (torre ? 0.8 : 1.1) : 0.62,
      /* uno grande y cuatro pequeños */ k0.nucleos === 5 ? [4, /^8/.test(x) ? 1300 : 900] : undefined,
    );
  }
  /* los de tabletas y laptops sin ventilador: «m3-7Y30», «M-5Y10c», «i5-7Y54» */
  m = /\bcore ?(m[357]?|i[57])[- ](?:(\d)y(\d{2})c?|(8)100y)\b/.exec(t);
  if (m) {
    const g = +(m[2] ?? m[4]!),
      x = m[2] ? `${g}Y${m[3]}` : "8100Y";
    return arma(
      {
        nombre: `Core ${m[1] === "m" ? "M" : m[1]}-${x}`,
        marca: "Intel",
        ...saber(`m${x}`, c, ANIO_I[g] ?? 2016, 2, (n) => n * 2),
        zocalo: null,
        ddr: [g >= 7 ? "DDR4" : "DDR3"],
        portatil: true,
        video: true,
        vatios: 5,
      },
      (UNO_I[g] ?? 2300) * 0.72,
      0.6,
    );
  }
  m =
    /\bxeon\b.*?\b((?:e[357]?-|w-?|gold |silver |bronze |platinum )?\d{4,5}(?:[a-z]{1,2}(?!\d))?(?: ?v\d)?|[elx]\d{4})\b/.exec(
      t.replace(/\b(e[357]) (?=\d{4})/, "$1-"),
    );
  if (m) {
    const x = m[1]!.toUpperCase().replace(/ ?V(\d)$/, " v$1"),
      v = +(/v(\d)$/.exec(x)?.[1] ?? 1),
      /* los de antes de la primera serie E5 */ viejo = /^([LX]|E\d{4}|W3)/.test(x),
      e3 = x.startsWith("E3-"),
      [uno, anio] = viejo
        ? [1250, 2010]
        : e3
          ? ([
              [1750, 2011],
              [1950, 2012],
              [2150, 2013],
              [2150, 2015],
              [2250, 2015],
              [2350, 2017],
            ][v - 1] ?? [2350, 2017])
          : /^E[57]-/.test(x)
            ? ([
                [1550, 2012],
                [1650, 2013],
                [1800, 2014],
                [1950, 2016],
              ][v - 1] ?? [1950, 2016])
            : [2100, 2018];
    return arma(
      {
        nombre: `Xeon ${x}`,
        marca: "Intel",
        ...saber(x.replace(" ", ""), c, anio!, viejo || e3 ? 4 : 8, (n) => n * 2),
        zocalo: "de servidor",
        ddr: [viejo || (e3 ? v <= 4 : /^E[57]-/.test(x) && v <= 2) ? "DDR3" : "DDR4"],
        portatil: false,
        video: false,
        vatios: 120,
      },
      uno!,
      0.72,
    );
  }
  m = /\bcore ?2 (duo|quad|extreme)\b(?:.*?\b([a-z]{1,2}\d{4}))?/.exec(t);
  if (m) {
    const x = m[2]?.toUpperCase() ?? "";
    return arma(
      {
        nombre: `Core 2 ${m[1]![0]!.toUpperCase()}${m[1]!.slice(1)}${x && ` ${x}`}`,
        marca: "Intel",
        ...saber(x, c, 2008, m[1] === "duo" ? 2 : 4, (n) => n),
        zocalo: "LGA775",
        ddr: ["DDR3"],
        portatil: /^[LPT]/.test(x),
        video: false,
        vatios: 80,
      },
      1100,
      0.62,
    );
  }
  return null;
}

// ───────── AMD
type Zen = 1 | 1.5 | 2 | 3 | 3.5 | 4 | 5;
const UNO_A: Record<Zen, number> = { 1: 2000, 1.5: 2250, 2: 2600, 3: 3300, 3.5: 3450, 4: 4000, 5: 4550 },
  ANIO_A: Record<Zen, number> = { 1: 2017, 1.5: 2018, 2: 2019, 3: 2020, 3.5: 2022, 4: 2022, 5: 2024 };
/** En los de laptop de la serie 7000 y 8000, la arquitectura la dice la tercera cifra, no la primera. */
function zenDe(num: number, laptop: boolean, s: string): Zen {
  const mil = Math.floor(num / 1000),
    dec = Math.floor(num / 10) % 10;
  if (!laptop)
    return mil <= 1
      ? 1
      : mil === 2
        ? /^G/.test(s)
          ? 1
          : 1.5
        : mil === 3
          ? /^G/.test(s)
            ? 1.5
            : 2
          : mil === 4
            ? 2
            : mil <= 6
              ? 3
              : mil <= 8
                ? 4
                : 5;
  if (mil <= 2) return 1;
  if (mil === 3) return 1.5;
  if (mil === 4) return 2;
  if (mil === 5) return /^U/.test(s) && [300, 500, 700].includes(num % 1000) ? 2 : 3;
  if (mil === 6) return 3.5;
  if (mil <= 8) return dec <= 2 ? 2 : dec === 3 ? (num % 10 >= 3 ? 3.5 : 3) : 4;
  return dec >= 5 ? 5 : 4;
}
const kAmd = (n: number, h: number): number => (h <= n ? 0.72 : n <= 8 ? 1.08 : n <= 12 ? 0.98 : 0.9);
/** Lo mismo en las laptops de bajo consumo: con menos núcleos, cada uno rinde más. */
const kAmdU = (n: number, h: number, z: Zen): number =>
  h <= n
    ? n <= 4
      ? 0.87
      : n <= 6
        ? 0.82
        : 0.74
    : n <= 2
      ? 1.02
      : n <= 4
        ? z >= 2
          ? 1.08
          : 0.9
        : n <= 6
          ? 0.92
          : z === 2
            ? 0.85
            : 0.8;
function amd(t: string, c: Cuenta): Procesador | null {
  let m = /\bthreadripper (?:pro )?(\d{4})([a-z]{0,2})\b/.exec(t);
  if (m) {
    const mil = +m[1]![0]!,
      z: Zen = mil <= 1 ? 1 : mil === 2 ? 1.5 : mil === 3 ? 2 : mil <= 5 ? 3 : mil <= 7 ? 4 : 5,
      x = `${m[1]}${m[2]!.toUpperCase()}`;
    return arma(
      {
        nombre: `Ryzen Threadripper ${x}`,
        marca: "AMD",
        ...saber(`tr${x}`, c, ANIO_A[z], 24, (n) => n * 2),
        zocalo: "de estación de trabajo",
        ddr: z >= 4 ? ["DDR5"] : ["DDR4"],
        portatil: false,
        video: false,
        vatios: 280,
      },
      UNO_A[z],
      0.8,
    );
  }
  m = /\bryzen ai (?:(\d) )?(?:pro )?(?:(max\+?|hx) )?(?:pro )?(\d{3})(ge?)?\b/.exec(t);
  if (m) {
    const gama = +(m[1] ?? 9),
      /* 450G, 440G y 435G son de escritorio */ torre = !!m[4],
      n0 = m[2]?.startsWith("max") ? 16 : gama === 9 ? 12 : gama === 7 ? 8 : 6;
    return arma(
      {
        nombre: `Ryzen AI ${m[1] ? `${m[1]} ` : ""}${m[2] ? `${m[2] === "hx" ? "HX" : `Max${m[2].endsWith("+") ? "+" : ""}`} ` : ""}${m[3]}${m[4]?.toUpperCase() ?? ""}`,
        marca: "AMD",
        ...saber(`ai${m[3]}`, c, +m[3]! < 400 ? 2025 : 2026, n0, (n) => n * 2),
        zocalo: torre ? "AM5" : null,
        ddr: ["DDR5"],
        portatil: !torre,
        video: true,
        vatios: torre ? 65 : 28,
      },
      4250,
      torre ? 0.95 : 0.72,
    );
  }
  m = /\bryzen ([3579]) (?:pro )?(\d{4})([a-z]{0,2}(?:3d2?)?)\b/.exec(t);
  if (m) {
    const gama = +m[1]!,
      num = +m[2]!,
      s = m[3]!.toUpperCase(),
      laptop = /^(U|H|C)/.test(s),
      /* el «1600 AF» de 2019 es de la siguiente */ z = s === "AF" ? 1.5 : zenDe(num, laptop, s),
      mil = Math.floor(num / 1000),
      cien = num % 1000,
      clase = claseLaptop(s === "HS" ? "H" : s),
      viejo4 = !laptop && ((mil <= 2 && cien < 600) || (mil === 3 && /^G/.test(s)));
    const n0 = laptop
        ? z <= 1.5
          ? gama === 3 && cien < 300
            ? 2
            : 4
          : gama === 3
            ? 4
            : gama === 5
              ? z === 2 && mil === 7
                ? 4
                : 6
              : gama === 9 && mil >= 7 && /^HX/.test(s)
                ? cien >= 945
                  ? 16
                  : 12
                : 8
        : viejo4
          ? 4
          : gama === 3
            ? 4
            : gama === 5
              ? 6
              : gama === 7
                ? 8
                : cien >= 950
                  ? 16
                  : 12,
      k0 = saber(
        `r${num}${s === "GE" ? "G" : s === "HS" ? "H" : s}`,
        c,
        laptop ? 2016 + mil : [0, 2017, 2018, 2019, 2020, 2020, 2022, 2022, 2024, 2024][mil]!,
        n0,
        (n) => (viejo4 && gama === 3 ? n : n * 2),
      ),
      { nucleos: n, hilos: h } = k0,
      apu = /^G/.test(s) && mil >= 8;
    const uno =
        (apu ? 3800 : UNO_A[z]) *
        (gama === 3 ? 0.96 : gama === 7 ? 1.02 : gama === 9 ? 1.03 : 1) *
        (laptop ? clase[0] : 1),
      p = arma(
        {
          nombre: `Ryzen ${gama} ${num}${s}`,
          marca: "AMD",
          ...k0,
          zocalo: laptop ? null : mil >= 7 ? "AM5" : "AM4",
          ddr: laptop ? (z >= 3.5 || (z === 2 && mil === 7) ? ["DDR5"] : ["DDR4"]) : mil >= 7 ? ["DDR5"] : ["DDR4"],
          portatil: laptop,
          /* el 7235HS y el 7435HS vienen sin gráficos */ video: laptop
            ? !/^7[24]35H/.test(num + s)
            : /^G/.test(s) || (mil >= 7 && !/F/.test(s)),
          vatios: laptop ? (/^H/.test(s) ? 45 : 15) : /X/.test(s) ? 105 : 65,
        },
        uno,
        laptop && !/^H/.test(s) ? kAmdU(n, h, z) : kAmd(n, h) * (laptop ? clase[1] : 1),
      );
    /* la memoria apilada de los X3D ayuda sobre todo a jugar */ return /X3D/.test(s)
      ? { ...p, juegos: Math.min(10, p.juegos + 1.6) }
      : p;
  }
  /* las laptops de 2025: Ryzen 7 250, Ryzen 5 150, Ryzen 5 40 */
  m = /\bryzen ([3579]) (?:pro )?([12]\d{2}|[34]0)\b(?! ?[gt]b)/.exec(t);
  if (m) {
    const gama = +m[1]!,
      z: Zen = +m[2]! >= 200 ? 4 : +m[2]! >= 100 ? 3.5 : 2,
      k0 = saber(`r${m[2]}`, c, 2025, gama === 3 || z === 2 ? 4 : gama === 5 ? 6 : 8, (n) => n * 2);
    return arma(
      {
        nombre: `Ryzen ${gama} ${m[2]}`,
        marca: "AMD",
        ...k0,
        zocalo: null,
        ddr: ["DDR5"],
        portatil: true,
        video: true,
        vatios: z === 2 ? 15 : 35,
      },
      UNO_A[z] * 0.92,
      kAmd(k0.nucleos, k0.hilos) * 0.8,
    );
  }
  /* las consolas de mano que llevan Windows: ROG Ally, Legion Go */
  m = /\bryzen (?:ai )?z([12])(?: (extreme|go|a))?\b/.exec(t);
  if (m) {
    const version = m[2] ? `${m[2][0]!.toUpperCase()}${m[2].slice(1)}` : "",
      z: Zen = version === "A" ? 2 : version === "Go" ? 3.5 : m[1] === "2" && version ? 5 : 4,
      k0 = saber(`z${m[1]}${version}`, c, m[1] === "1" ? 2023 : 2025, z >= 4 ? 8 : 4, (n) => n * 2);
    return arma(
      {
        nombre: `Ryzen Z${m[1]}${version && ` ${version}`}`,
        marca: "AMD",
        ...k0,
        zocalo: null,
        ddr: ["DDR5"],
        portatil: true,
        video: true,
        vatios: 20,
      },
      UNO_A[z] * 0.9,
      kAmd(k0.nucleos, k0.hilos) * 0.75,
    );
  }
  m = /\bathlon (?:(gold|silver) )?(?:pro )?(\d{3,4})(ge?|u|e|c)?\b/.exec(t);
  if (m) {
    const laptop = !!m[1] || /^[uec]$/.test(m[3] ?? ""),
      x = `${m[2]}${(m[3] ?? "").toUpperCase()}`;
    return arma(
      {
        nombre: `Athlon ${m[1] ? `${m[1][0]!.toUpperCase()}${m[1].slice(1)} ` : ""}${x}`,
        marca: "AMD",
        ...saber(`at${x.replace("GE", "G")}`, c, 2019, 2, (n) => (m![1] === "silver" ? n : n * 2)),
        zocalo: laptop ? null : "AM4",
        ddr: [laptop && /^7/.test(x) ? "DDR5" : "DDR4"],
        portatil: laptop,
        video: true,
        vatios: laptop ? 15 : 35,
      },
      laptop ? 1750 : 2000,
      0.95,
    );
  }
  m = /\bfx(?:tm)?[- ]*(\d{4})([ep]?)\b/.exec(t);
  if (m) {
    const laptop = /^(7[56]0|880|98[03])0/.test(m[1]!);
    return arma(
      {
        nombre: `FX-${m[1]}${m[2]!.toUpperCase()}`,
        marca: "AMD",
        ...saber(`fx${m[1]}${m[2] === "e" ? "E" : ""}`, c, 2012, Math.min(8, +m[1]![0]!), (n) => n),
        zocalo: laptop ? null : "AM3+",
        ddr: [+m[1]! >= 9800 ? "DDR4" : "DDR3"],
        portatil: laptop,
        video: laptop,
        vatios: laptop ? 35 : 125,
      },
      laptop ? 1250 : 1450,
      0.5,
    );
  }
  m = /\b(a(?:4|6|8|9|10|12))[- ](\d{4})([a-z]?)/.exec(t);
  if (m) {
    const mil = +m[2]![0]!,
      am4 = mil === 9,
      /* los de laptop llevan letra o terminan en 10, 20 o 25 */ laptop =
        (/[a-z]/.test(m[3]!) && !/[egk]/.test(m[3]!)) ||
        /^(5[0-2]\d\d|6[1-4]10|7[2-4]10|9[0-4]\d\d)$/.test(m[2]!) ||
        /^(a10-73|a8-71|a6-70)00/.test(`${m[1]}-${m[2]}`),
      x = `${m[1]!.toUpperCase()}-${m[2]}`;
    return arma(
      {
        nombre: `${x}${m[3]!.toUpperCase()}`,
        marca: "AMD",
        ...saber(
          laptop ? `${x}${m[3]!.toUpperCase().replace("E", "")}` : x,
          c,
          2007 + mil,
          /a4|a6|a9/.test(m[1]!) ? 2 : 4,
          (n) => n,
        ),
        zocalo: laptop ? null : am4 ? "AM4" : mil >= 7 ? "FM2+" : mil >= 4 ? "FM2" : "FM1",
        ddr: am4 ? ["DDR4"] : ["DDR3"],
        portatil: laptop,
        video: true,
        vatios: laptop ? 15 : 65,
      },
      laptop ? 1150 : 1350,
      0.55,
    );
  }
  /* los más sencillos: «E1-2100», «E-450», «AMD 3020e» */
  m = /\be(?:([12])-(\d{4})|-(\d{3}))e?\b/.exec(t);
  if (m) {
    const x = m[3] ? `E-${m[3]}` : `E${m[1]}-${m[2]}`,
      k0 = saber(x, c, m[3] ? 2011 : 2013, 2, (n) => n);
    return arma(
      {
        nombre: x,
        marca: "AMD",
        ...k0,
        zocalo: null,
        ddr: [k0.anio >= 2016 ? "DDR4" : "DDR3"],
        portatil: true,
        video: true,
        vatios: 15,
      },
      k0.anio >= 2016 ? 950 : 600,
      0.6,
    );
  }
  m = /\bamd (30[12]\d)c?e\b/.exec(t);
  if (m)
    return arma(
      {
        nombre: `AMD ${m[1]}e`,
        marca: "AMD",
        ...saber(`am${m[1]}`, c, 2020, 2, (n) => n),
        zocalo: null,
        ddr: ["DDR4"],
        portatil: true,
        video: true,
        vatios: 6,
      },
      1350,
      0.75,
    );
  m =
    /\b(athlon|sempron)\b(?: (ii|64))?(?: x([234]))?(?:(?: dual core)?(?: processor)? (\d{3,4}[a-z]?)\b(?! ?[gtm]b))?/.exec(
      t,
    );
  if (m && (m[2] || m[3] || m[1] === "sempron")) {
    const x4 = m[1] === "athlon" && !m[2],
      am4 = x4 && /^9[4-7]0/.test(m[4] ?? ""),
      [uno, anio, zocalo]: [number, number, string] = am4
        ? [1700, 2017, "AM4"]
        : x4
          ? [1400, 2014, "FM2+"]
          : m[2] === "64"
            ? [650, 2006, "AM2"]
            : [1000, 2010, "AM3"];
    return arma(
      {
        nombre: [m[1]![0]!.toUpperCase() + m[1]!.slice(1), m[2]?.toUpperCase(), m[3] && `X${m[3]}`, m[4]?.toUpperCase()]
          .filter(Boolean)
          .join(" "),
        marca: "AMD",
        ...saber("", { ...c, nucleos: c.nucleos || +(m[3] ?? 1) }, anio, 1, (n) => n),
        zocalo,
        ddr: [am4 ? "DDR4" : "DDR3"],
        portatil: false,
        video: false,
        vatios: 80,
      },
      uno,
      0.6,
    );
  }
  m = /\bphenom(?: (ii))?(?: x(\d))?(?: (\d{3,4}t?)\b(?! ?[gtm]b))?/.exec(t);
  if (m) {
    return arma(
      {
        nombre: ["Phenom", m[1] && "II", m[2] && `X${m[2]}`, m[3]?.toUpperCase()].filter(Boolean).join(" "),
        marca: "AMD",
        ...saber("", { ...c, nucleos: c.nucleos || +(m[2] ?? 0) }, 2009, 4, (n) => n),
        zocalo: "AM3",
        ddr: ["DDR3"],
        portatil: false,
        video: false,
        vatios: 95,
      },
      1150,
      0.6,
    );
  }
  return null;
}

/** Quita marcas registradas, velocidades y adornos: «AMD Ryzen 5 5600X 6-Core Processor» queda en lo que importa. */
const limpia = (t: string): string =>
  ` ${t
    .toLowerCase()
    .replace(/\((?:r|tm|c)\)|®|™/g, " ")
    .replace(/@.*$/, " ")
    .replace(/\bcpu\b|\d+-core|(?:six|eight|quad|dual)-core/g, " ")
    .replace(/ryzen(?=\d)/g, "ryzen ")
    .replace(/\b(r)([3579])[- ](?=\d{4})/g, "ryzen $2 ")
    .replace(/\b1600 \(?af\)?\b/, "1600af")
    .replace(/\s+/g, " ")
    .trim()} `;
export function procesador(nombre: string, c: Cuenta = {}): Procesador | null {
  const t = limpia(nombre);
  if (t.trim().length < 2) return null;
  const m = /\b(?:apple )?m([1-9])(?: (pro|max|ultra))?\b(?!-)/.exec(t);
  /* «SSD M2» es una ranura, no un procesador */ if (
    m &&
    (/apple|mac/.test(t) || !/intel|amd|ryzen|core|ssd|nvme|disco|s[oó]lido|\d ?[gt]b/.test(t))
  ) {
    const g = +m[1]!,
      version = m[2] ? `${m[2][0]!.toUpperCase()}${m[2].slice(1)}` : "",
      extra = m[2] === "ultra" ? 2.6 : m[2] === "max" ? 1.5 : m[2] === "pro" ? 1.4 : 1,
      k0 = saber(
        `M${g}${version}`,
        c,
        [2020, 2022, 2023, 2024, 2025][g - 1] ?? 2026,
        m[2] === "ultra" ? 20 : m[2] ? 12 : 8,
        (n) => n,
      );
    return arma(
      {
        nombre: `Apple M${g}${version && ` ${version}`}`,
        marca: "Apple",
        ...k0,
        zocalo: null,
        ddr: [],
        portatil: true,
        video: true,
        vatios: 30,
      },
      3500 + g * 230,
      (0.55 * 8 * extra) / k0.nucleos,
    );
  }
  const q = /snapdragon(?: (x2?)\b(?: (elite|plus))?( extreme)?)?/.exec(t);
  if (q) {
    /* a veces Windows solo dice la clave: X1E80100 es un X Elite y X1P64100, un X Plus */
    const clave = /\bx[12]([ep])-?\d/.exec(t)?.[1],
      linea = q[2] ?? { e: "elite", p: "plus" }[clave ?? ""],
      de = [q[1], linea, q[3]?.trim()].filter((x) => !!x).map((x) => `${x![0]!.toUpperCase()}${x!.slice(1)}`),
      dos = q[1] === "x2";
    return arma(
      {
        nombre: ["Snapdragon", ...de].join(" "),
        marca: "Qualcomm",
        ...saber(`sd${de.join("")}`, c, dos ? 2026 : q[1] ? 2024 : 2020, dos ? 12 : 8, (n) => n),
        zocalo: null,
        ddr: ["DDR5"],
        portatil: true,
        video: true,
        vatios: 23,
      },
      dos ? 4300 : q[1] ? 3700 : 1700,
      0.62,
    );
  }
  return amd(t, c) ?? intel(t, c);
}
