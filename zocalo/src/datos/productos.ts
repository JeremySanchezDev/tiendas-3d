import { SOLES } from "./precios";
export type Zocalo = "AM5" | "LGA1700";
export type Ddr = "DDR4" | "DDR5";
export type FormatoPlaca = "ATX" | "Micro-ATX" | "Mini-ITX";
export type FormatoFuente = "ATX" | "SFX";
export type Categoria = "cpu" | "placa" | "ram" | "frio" | "gpu" | "disco" | "fuente" | "gabinete";

interface Base {
  id: string;
  nombre: string;
  marca: string;
  modelo: string;
  precio: number;
  intro: string;
  consejo: string;
  busca?: string;
  /** qué tanto rinde en su categoría: para jugar y para trabajar, de 1 a 10 */ rinde: [number, number];
}
export interface Cpu extends Base {
  categoria: "cpu";
  zocalo: Zocalo;
  nucleos: number;
  hilos: number;
  ghz: number;
  vatios: number;
  /** trae gráficos: puede dar imagen sin tarjeta */ video: boolean;
}
export interface Placa extends Base {
  categoria: "placa";
  zocalo: Zocalo;
  formato: FormatoPlaca;
  ddr: Ddr;
  ranuras: 2 | 4;
  /** velocidad máxima de memoria, en MT/s */ tope: number;
  m2: number;
  sata: number;
}
export interface Ram extends Base {
  categoria: "ram";
  ddr: Ddr;
  mts: number;
  modulos: 1 | 2 | 4;
  gb: number;
}
export interface Frio extends Base {
  categoria: "frio";
  tipo: "aire" | "agua";
  /** milímetros sobre el procesador */ alto: number;
  radiador?: 240 | 360;
  /** calor que saca, en vatios */ capacidad: number;
  zocalos: Zocalo[];
}
export interface Gpu extends Base {
  categoria: "gpu";
  gb: number;
  largo: number;
  ranuras: number;
  vatios: number;
}
export interface Disco extends Base {
  categoria: "disco";
  tipo: "M.2" | "SATA";
  gb: number;
  mbs: number;
}
export interface Fuente extends Base {
  categoria: "fuente";
  vatios: number;
  formato: FormatoFuente;
}
export interface Gabinete extends Base {
  categoria: "gabinete";
  placas: FormatoPlaca[];
  largoGpu: number;
  altoFrio: number;
  radiadores: number[];
  fuente: FormatoFuente;
  bahias: number;
}
export type Producto = Cpu | Placa | Ram | Frio | Gpu | Disco | Fuente | Gabinete;
export type De<C extends Categoria> = Extract<Producto, { categoria: C }>;

/** En el orden en que se arma. */
export const ORDEN: Categoria[] = ["cpu", "placa", "ram", "frio", "gpu", "disco", "fuente", "gabinete"];
export const CATEGORIAS: Record<
  Categoria,
  { nombre: string; una: string; /** cuántas caben en una computadora */ tope: number }
> = {
  cpu: { nombre: "Procesadores", una: "Procesador", tope: 1 },
  placa: { nombre: "Placas madre", una: "Placa madre", tope: 1 },
  ram: { nombre: "Memoria", una: "Memoria", tope: 2 },
  frio: { nombre: "Refrigeración", una: "Refrigeración", tope: 1 },
  gpu: { nombre: "Tarjetas gráficas", una: "Tarjeta gráfica", tope: 1 },
  disco: { nombre: "Almacenamiento", una: "Almacenamiento", tope: 4 },
  fuente: { nombre: "Fuentes de poder", una: "Fuente de poder", tope: 1 },
  gabinete: { nombre: "Gabinetes", una: "Gabinete", tope: 1 },
};
/** Piezas de verdad, con las cifras de la ficha de cada fabricante. Los precios van aparte, en precios.ts, y las formas 3D son una versión simplificada. */
type SinPrecio<P> = P extends unknown ? Omit<P, "precio"> : never;
const FICHAS: SinPrecio<Producto>[] = [
  {
    id: "intel-3",
    categoria: "cpu",
    nombre: "Intel Core i3-13100F",
    marca: "Intel",
    modelo: "Core i3-13100F",
    zocalo: "LGA1700",
    nucleos: 4,
    hilos: 8,
    ghz: 4.5,
    vatios: 58,
    video: false,
    rinde: [4, 3],
    intro: "Cuatro núcleos rápidos para estudiar, trabajar y jugar sin gastar de más.",
    consejo: "La F significa que no trae gráficos: necesita una tarjeta para dar imagen.",
    busca: "procesador cpu barato economico",
  },
  {
    id: "ryzen-5",
    categoria: "cpu",
    nombre: "AMD Ryzen 5 8600G",
    marca: "AMD",
    modelo: "Ryzen 5 8600G",
    zocalo: "AM5",
    nucleos: 6,
    hilos: 12,
    ghz: 5,
    vatios: 65,
    video: true,
    rinde: [7, 6],
    intro: "Seis núcleos frescos y con gráficos propios. Rinde bien en casi todo.",
    consejo: "Empieza sin tarjeta gráfica y súmala después: este ya da imagen.",
    busca: "procesador cpu",
  },
  {
    id: "intel-7",
    categoria: "cpu",
    nombre: "Intel Core i7-13700K",
    marca: "Intel",
    modelo: "Core i7-13700K",
    zocalo: "LGA1700",
    nucleos: 16,
    hilos: 24,
    ghz: 5.4,
    vatios: 125,
    video: true,
    rinde: [9, 9],
    intro: "Dieciséis núcleos, ocho grandes y ocho pequeños, para editar video, compilar y jugar a la vez.",
    consejo: "Calienta: dale un disipador de torre o refrigeración líquida.",
    busca: "procesador cpu potente",
  },
  {
    id: "ryzen-9",
    categoria: "cpu",
    nombre: "AMD Ryzen 9 9900X",
    marca: "AMD",
    modelo: "Ryzen 9 9900X",
    zocalo: "AM5",
    nucleos: 12,
    hilos: 24,
    ghz: 5.6,
    vatios: 120,
    video: true,
    rinde: [10, 10],
    intro: "Doce núcleos grandes, todos iguales. Pensado para crear y para jugar en serio.",
    consejo: "Acompáñalo con memoria de 6,000 MT/s para que no se frene.",
    busca: "procesador cpu potente",
  },

  {
    id: "placa-b760m",
    categoria: "placa",
    nombre: "MSI PRO B760M-A DDR4",
    marca: "MSI",
    modelo: "PRO B760M-A DDR4",
    zocalo: "LGA1700",
    formato: "Micro-ATX",
    ddr: "DDR4",
    ranuras: 4,
    tope: 5333,
    m2: 2,
    sata: 4,
    rinde: [4, 4],
    intro: "La forma más barata de armar: usa memoria DDR4, que cuesta menos.",
    consejo: "Cabe en gabinetes medianos y grandes.",
    busca: "motherboard tarjeta madre",
  },
  {
    id: "placa-b650m",
    categoria: "placa",
    nombre: "Gigabyte B650M DS3H",
    marca: "Gigabyte",
    modelo: "B650M DS3H",
    zocalo: "AM5",
    formato: "Micro-ATX",
    ddr: "DDR5",
    ranuras: 4,
    tope: 8000,
    m2: 2,
    sata: 4,
    rinde: [6, 6],
    intro: "Compacta, con cuatro ranuras de memoria y dos para discos M.2.",
    consejo: "AMD seguirá sacando procesadores para su zócalo AM5: podrás cambiar solo el procesador.",
    busca: "motherboard tarjeta madre",
  },
  {
    id: "placa-b760i",
    categoria: "placa",
    nombre: "MSI MPG B760I EDGE WIFI",
    marca: "MSI",
    modelo: "MPG B760I EDGE WIFI",
    zocalo: "LGA1700",
    formato: "Mini-ITX",
    ddr: "DDR5",
    ranuras: 2,
    tope: 8000,
    m2: 1,
    sata: 4,
    rinde: [6, 6],
    intro: "Diecisiete centímetros por lado. La placa para una computadora pequeña de verdad.",
    consejo:
      "Solo tiene dos ranuras de memoria: elige bien desde el inicio. Detrás esconde otra ranura M.2, que aquí no se usa.",
    busca: "motherboard tarjeta madre pequeña itx",
  },
  {
    id: "placa-x670",
    categoria: "placa",
    nombre: "ASUS PRIME X670-P",
    marca: "ASUS",
    modelo: "PRIME X670-P",
    zocalo: "AM5",
    formato: "ATX",
    ddr: "DDR5",
    ranuras: 4,
    tope: 6400,
    m2: 3,
    sata: 6,
    rinde: [9, 9],
    intro: "Tamaño completo, tres discos M.2 y disipadores grandes para procesadores exigentes.",
    consejo: "Mide 305 × 244 mm: revisa que tu gabinete reciba ATX.",
    busca: "motherboard tarjeta madre grande",
  },

  {
    id: "ram-d4-16",
    categoria: "ram",
    nombre: "Corsair Vengeance LPX 16 GB",
    marca: "Corsair",
    modelo: "Vengeance LPX 16 GB",
    ddr: "DDR4",
    mts: 3200,
    modulos: 2,
    gb: 16,
    rinde: [4, 3],
    intro: "Dos módulos de 8 GB. Lo justo para estudiar, trabajar y la mayoría de juegos.",
    consejo: "Van siempre de a dos: trabajan juntas y rinden más.",
    busca: "memoria ram",
  },
  {
    id: "ram-d4-32",
    categoria: "ram",
    nombre: "Kingston FURY Beast 32 GB DDR4",
    marca: "Kingston",
    modelo: "FURY Beast 32 GB DDR4",
    ddr: "DDR4",
    mts: 3600,
    modulos: 2,
    gb: 32,
    rinde: [6, 6],
    intro: "Dos módulos de 16 GB para tener mil pestañas abiertas y no enterarse.",
    consejo: "Para que llegue a 3,600 hay que activar su perfil XMP en la BIOS.",
    busca: "memoria ram",
  },
  {
    id: "ram-d5-32",
    categoria: "ram",
    nombre: "Corsair Vengeance RGB 32 GB DDR5",
    marca: "Corsair",
    modelo: "Vengeance RGB 32 GB DDR5",
    ddr: "DDR5",
    mts: 6000,
    modulos: 2,
    gb: 32,
    rinde: [9, 8],
    intro: "El punto dulce de hoy: rápida y con espacio de sobra.",
    consejo: "La muesca está en otro lugar que en DDR4: no entran en la misma placa.",
    busca: "memoria ram",
  },
  {
    id: "ram-d5-64",
    categoria: "ram",
    nombre: "Kingston FURY Beast 64 GB DDR5",
    marca: "Kingston",
    modelo: "FURY Beast 64 GB DDR5",
    ddr: "DDR5",
    mts: 5600,
    modulos: 4,
    gb: 64,
    rinde: [8, 10],
    intro: "Cuatro módulos de 16 GB para video, 3D y máquinas virtuales.",
    consejo: "Ocupa las cuatro ranuras: necesita una placa que las tenga.",
    busca: "memoria ram",
  },

  {
    id: "frio-baja",
    categoria: "frio",
    nombre: "Thermalright AXP90-X47",
    marca: "Thermalright",
    modelo: "AXP90-X47",
    tipo: "aire",
    alto: 47,
    capacidad: 95,
    zocalos: ["AM5", "LGA1700"],
    rinde: [3, 3],
    intro: "Mide menos de cinco centímetros: entra donde ninguno entra.",
    consejo: "Para procesadores de hasta unos 95 W.",
    busca: "disipador cooler ventilador",
  },
  {
    id: "frio-torre",
    categoria: "frio",
    nombre: "DeepCool AK400",
    marca: "DeepCool",
    modelo: "AK400",
    tipo: "aire",
    alto: 155,
    capacidad: 220,
    zocalos: ["AM5", "LGA1700"],
    rinde: [6, 6],
    intro: "Cuatro tubos de cobre y un ventilador de 120 mm. Silenciosa y difícil de malograr.",
    consejo: "Mide 155 mm de alto: revisa que tu gabinete los tenga.",
    busca: "disipador cooler ventilador",
  },
  {
    id: "frio-agua",
    categoria: "frio",
    nombre: "DeepCool LE520",
    marca: "DeepCool",
    modelo: "LE520",
    tipo: "agua",
    alto: 52,
    radiador: 240,
    capacidad: 220,
    zocalos: ["AM5", "LGA1700"],
    rinde: [8, 8],
    intro: "Refrigeración líquida cerrada con radiador de 240 mm y dos ventiladores. No hay que rellenarla.",
    consejo: "Tu gabinete necesita lugar para un radiador de 240 mm.",
    busca: "liquida watercooling aio disipador",
  },

  {
    id: "gpu-50",
    categoria: "gpu",
    nombre: "Palit RTX 3050 StormX",
    marca: "Palit",
    modelo: "RTX 3050 StormX",
    gb: 6,
    largo: 170,
    ranuras: 2,
    vatios: 70,
    rinde: [4, 4],
    intro: "Se alimenta de la propia placa, sin cables extra. Suficiente para juegos ligeros.",
    consejo: "La más corta de la tienda: entra en cualquier gabinete.",
    busca: "tarjeta de video grafica",
  },
  {
    id: "gpu-60",
    categoria: "gpu",
    nombre: "ASUS Dual RTX 5060",
    marca: "ASUS",
    modelo: "Dual RTX 5060",
    gb: 8,
    largo: 228,
    ranuras: 2.5,
    vatios: 150,
    rinde: [6, 6],
    intro: "Juega todo a 1080p con buena calidad.",
    consejo: "Con una fuente de 450 W le alcanza en la mayoría de equipos.",
    busca: "tarjeta de video grafica",
  },
  {
    id: "gpu-70",
    categoria: "gpu",
    nombre: "MSI RTX 4070 SUPER Ventus 3X",
    marca: "MSI",
    modelo: "RTX 4070 SUPER Ventus 3X",
    gb: 12,
    largo: 308,
    ranuras: 2.2,
    vatios: 220,
    rinde: [8, 8],
    intro: "Tres ventiladores y potencia de sobra para 1440p.",
    consejo: "Mide más de 30 cm: compara con el largo que recibe tu gabinete.",
    busca: "tarjeta de video grafica",
  },
  {
    id: "gpu-90",
    categoria: "gpu",
    nombre: "MSI RTX 4080 Gaming X Trio",
    marca: "MSI",
    modelo: "RTX 4080 Gaming X Trio",
    gb: 16,
    largo: 337,
    ranuras: 3.3,
    vatios: 320,
    rinde: [10, 10],
    intro: "Para jugar en 4K y acelerar renders. Grande, pesada y sin disculpas.",
    consejo: "Pide una fuente de 850 W y un gabinete espacioso.",
    busca: "tarjeta de video grafica 4k",
  },

  {
    id: "disco-sata",
    categoria: "disco",
    nombre: "Crucial MX500 1 TB",
    marca: "Crucial",
    modelo: "MX500 1 TB",
    tipo: "SATA",
    gb: 1000,
    mbs: 560,
    rinde: [3, 3],
    intro: "Un segundo disco para fotos, juegos y copias.",
    consejo: "Se conecta con cable de datos y de corriente.",
    busca: "ssd disco solido almacenamiento",
  },
  {
    id: "disco-m2-1",
    categoria: "disco",
    nombre: "Crucial P3 Plus 1 TB",
    marca: "Crucial",
    modelo: "P3 Plus 1 TB",
    tipo: "M.2",
    gb: 1000,
    mbs: 5000,
    rinde: [7, 7],
    intro: "Del tamaño de un chicle y casi nueve veces más rápido que un disco SATA.",
    consejo: "Va directo en la placa, sin cables. Instala aquí el sistema.",
    busca: "ssd nvme disco solido almacenamiento",
  },
  {
    id: "disco-m2-2",
    categoria: "disco",
    nombre: "Kingston KC3000 2 TB",
    marca: "Kingston",
    modelo: "KC3000 2 TB",
    tipo: "M.2",
    gb: 2000,
    mbs: 7000,
    rinde: [9, 9],
    intro: "Doble espacio y todavía más rápido, para proyectos y bibliotecas grandes.",
    consejo: "Ponlo bajo el disipador de la placa si la tuya trae uno.",
    busca: "ssd nvme disco solido almacenamiento",
  },

  {
    id: "fuente-450",
    categoria: "fuente",
    nombre: "Corsair CV450",
    marca: "Corsair",
    modelo: "CV450",
    vatios: 450,
    formato: "ATX",
    rinde: [3, 3],
    intro: "Lo necesario para equipos de oficina y tarjetas medianas. Sus cables son fijos.",
    consejo: "Deja siempre un margen: una fuente al límite calienta y dura menos.",
    busca: "fuente de poder psu 450w",
  },
  {
    id: "fuente-650",
    categoria: "fuente",
    nombre: "Corsair RM650",
    marca: "Corsair",
    modelo: "RM650",
    vatios: 650,
    formato: "ATX",
    rinde: [6, 6],
    intro: "Cables que se quitan y un ventilador que casi no se oye.",
    consejo: "Buena compañera de una RTX 5060 o una RTX 4070 SUPER.",
    busca: "fuente de poder psu 650w modular",
  },
  {
    id: "fuente-600s",
    categoria: "fuente",
    nombre: "Corsair SF600",
    marca: "Corsair",
    modelo: "SF600",
    vatios: 600,
    formato: "SFX",
    rinde: [6, 6],
    intro: "Media fuente de tamaño, fuente entera de potencia.",
    consejo: "El formato SFX es para gabinetes pequeños.",
    busca: "fuente de poder psu 600w pequeña",
  },
  {
    id: "fuente-850",
    categoria: "fuente",
    nombre: "Corsair RM850x",
    marca: "Corsair",
    modelo: "RM850x",
    vatios: 850,
    formato: "ATX",
    rinde: [9, 9],
    intro: "Para tarjetas grandes y para crecer sin cambiar de fuente.",
    consejo: "Con una RTX 4080 no elijas menos que esta.",
    busca: "fuente de poder psu 850w modular",
  },

  {
    id: "gabinete-m",
    categoria: "gabinete",
    nombre: "Fractal Pop Mini Air",
    marca: "Fractal Design",
    modelo: "Pop Mini Air",
    placas: ["Micro-ATX", "Mini-ITX"],
    largoGpu: 365,
    altoFrio: 170,
    radiadores: [240],
    fuente: "ATX",
    bahias: 2,
    rinde: [5, 5],
    intro: "Mediano, con frente de malla y un costado de vidrio.",
    consejo: "No recibe placas ATX: son más altas que él.",
    busca: "case torre caja fractal design",
  },
  {
    id: "gabinete-xl",
    categoria: "gabinete",
    nombre: "Lian Li LANCOOL 216",
    marca: "Lian Li",
    modelo: "LANCOOL 216",
    placas: ["ATX", "Micro-ATX", "Mini-ITX"],
    largoGpu: 392,
    altoFrio: 180,
    radiadores: [240, 360],
    fuente: "ATX",
    bahias: 4,
    rinde: [8, 8],
    intro: "Frente de malla, espacio para la tarjeta más larga y aire de sobra.",
    consejo: "Mide casi medio metro de alto: mejor al costado del escritorio.",
    busca: "case torre caja grande",
  },
  {
    id: "gabinete-mini",
    categoria: "gabinete",
    nombre: "Fractal Terra",
    marca: "Fractal Design",
    modelo: "Terra",
    placas: ["Mini-ITX"],
    largoGpu: 322,
    altoFrio: 77,
    radiadores: [],
    fuente: "SFX",
    bahias: 1,
    rinde: [6, 6],
    intro: "Diez litros. Una computadora completa que cabe en una mochila.",
    consejo: "Pide placa Mini-ITX, fuente SFX y un disipador bajo.",
    busca: "case pequeño caja itx portatil fractal design",
  },
];
export const PRODUCTOS: Producto[] = FICHAS.map((p) => ({ ...p, precio: SOLES[p.id]! }));

const POR_ID = new Map(PRODUCTOS.map((p) => [p.id, p]));
export const existe = (id: string): boolean => POR_ID.has(id);
export function producto(id: string): Producto {
  const p = POR_ID.get(id);
  if (!p) throw new Error(`No existe el producto ${id}`);
  return p;
}
export const esDe = <C extends Categoria>(p: Producto, c: C): p is De<C> => p.categoria === c;
/** Minúsculas y sin tildes, para buscar. */
export const llano = (t: string): string => t.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
export const miles = (n: number): string => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ",");
const teras = (gb: number): string => (gb >= 1000 ? `${gb / 1000} TB` : `${gb} GB`);

/** Los datos que deciden una compra, del más importante al menos. */
export function datos(p: Producto): [string, string][] {
  switch (p.categoria) {
    case "cpu":
      return [
        ["Zócalo", p.zocalo],
        ["Núcleos", `${p.nucleos} (${p.hilos} hilos)`],
        ["Velocidad", `hasta ${p.ghz} GHz`],
        ["Consumo", `${p.vatios} W`],
        ["Gráficos", p.video ? "Incluidos" : "No trae"],
      ];
    case "placa":
      return [
        ["Zócalo", p.zocalo],
        ["Tamaño", p.formato],
        ["Memoria", `${p.ddr}, ${p.ranuras} ranuras`],
        ["Memoria hasta", `${miles(p.tope)} MT/s`],
        ["Discos", `${p.m2} M.2 y ${p.sata} SATA`],
      ];
    case "ram":
      return [
        ["Tipo", p.ddr],
        ["Capacidad", `${p.gb} GB (${p.modulos} × ${p.gb / p.modulos} GB)`],
        ["Velocidad", `${miles(p.mts)} MT/s`],
      ];
    case "frio":
      return [
        ["Sirve para", p.zocalos.join(" y ")],
        ["Saca hasta", `${p.capacidad} W`],
        p.radiador ? ["Radiador", `${p.radiador} mm`] : ["Alto", `${p.alto} mm`],
      ];
    case "gpu":
      return [
        ["Memoria", `${p.gb} GB`],
        ["Largo", `${p.largo} mm`],
        ["Grosor", `${p.ranuras} ranuras`],
        ["Consumo", `${p.vatios} W`],
      ];
    case "disco":
      return [
        ["Conexión", p.tipo],
        ["Capacidad", teras(p.gb)],
        ["Lectura", `${miles(p.mbs)} MB/s`],
      ];
    case "fuente":
      return [
        ["Potencia", `${p.vatios} W`],
        ["Tamaño", p.formato],
      ];
    case "gabinete":
      return [
        ["Placas", p.placas.join(", ")],
        ["Tarjeta hasta", `${p.largoGpu} mm`],
        ["Disipador hasta", `${p.altoFrio} mm`],
        ["Radiador", p.radiadores.length ? `${Math.max(...p.radiadores)} mm` : "No recibe"],
        ["Fuente", p.fuente],
      ];
  }
}
/** El dato que mejor distingue a una pieza de sus vecinas: va en la etiqueta del estante. */
export function resumen(p: Producto): string {
  switch (p.categoria) {
    case "cpu":
      return `${p.zocalo} · ${p.nucleos} núcleos`;
    case "placa":
      return `${p.zocalo} · ${p.formato}`;
    case "ram":
      return `${p.modulos} × ${p.gb / p.modulos} GB · ${miles(p.mts)}`;
    case "frio":
      return p.radiador ? `Radiador ${p.radiador} mm` : `${p.alto} mm de alto`;
    case "gpu":
      return `${p.gb} GB · ${p.largo} mm`;
    case "disco":
      return `${p.tipo} · ${miles(p.mbs)} MB/s`;
    case "fuente":
      return `${p.vatios} W · ${p.formato}`;
    case "gabinete":
      return p.placas[0]!;
  }
}
export interface Filtro {
  texto: string;
  categoria: Categoria | null;
  orden: "armado" | "barato" | "caro";
}
export const SIN_FILTRO: Filtro = { texto: "", categoria: null, orden: "armado" };
const INDICE = new Map(
  PRODUCTOS.map((p) => [
    p.id,
    llano([p.nombre, p.busca, CATEGORIAS[p.categoria].nombre, resumen(p), ...datos(p).flat()].join(" ")),
  ]),
);
export function filtrar(f: Filtro): Producto[] {
  const w = llano(f.texto).split(/\s+/).filter(Boolean),
    L = PRODUCTOS.filter(
      (p) => (!f.categoria || p.categoria === f.categoria) && w.every((x) => INDICE.get(p.id)!.includes(x)),
    );
  return f.orden === "armado"
    ? L.sort((a, b) => ORDEN.indexOf(a.categoria) - ORDEN.indexOf(b.categoria))
    : L.sort((a, b) => (f.orden === "barato" ? a.precio - b.precio : b.precio - a.precio));
}
