import { enLista, sugerir, type Uso } from "../datos/compat";
import { type Cpu, type De, esDe, type Producto, producto, PRODUCTOS } from "../datos/productos";
import { nota as notaDe, puntosDe } from "./graficas";
import type { Leida } from "./pc";
import type { Procesador, TipoRam } from "./procesadores";
/** Qué cambiar de una PC de verdad, con piezas de la tienda. Prefiere decir «no gastes» a vender algo que no se notará. */
export type Parte = "cpu" | "gpu" | "ram" | "disco";
export type Estado = "bien" | "justo" | "corto";
export interface Punto {
  parte: Parte;
  estado: Estado;
  texto: string;
}
export interface Mejora {
  parte: Parte;
  ids: string[];
  costo: number;
  porque: string;
  /** lo que hay que mirar antes de comprar */ ojo: string[];
}
export interface Rendir {
  jugar: number;
  trabajar: number;
}
export interface Asesoria {
  titular: string;
  puntos: Punto[];
  mejoras: Mejora[];
  costo: number;
  hoy: Rendir;
  despues: Rendir;
  /** consejos que no pasan por comprar aquí */ aparte: string[];
  nueva: { piezas: Producto[] | null; porque: string } | null;
  /** partes que faltan saber */ faltan: Parte[];
  /** lo que cuesta empezar, si el presupuesto no llega a ningún cambio */ desde: number;
  /** lo que falta y no alcanzó ahora */ sigue: Mejora | null;
}

const de = <C extends Producto["categoria"]>(c: C): De<C>[] => PRODUCTOS.filter((p) => esDe(p, c)) as De<C>[];
const suma = (ids: string[]): number => ids.reduce((s, id) => s + producto(id).precio, 0);
export const LA: Record<Parte, string> = {
  cpu: "el procesador",
  gpu: "la tarjeta gráfica",
  ram: "la memoria",
  disco: "el disco",
};
const PARA: Record<Uso, string> = { estudio: "estudiar y trabajar", juegos: "jugar", crear: "diseño y video" };
/** En qué orden se nota más cada cambio. */
const ORDEN: Record<Uso, Parte[]> = {
  estudio: ["disco", "ram", "cpu", "gpu"],
  juegos: ["gpu", "ram", "disco", "cpu"],
  crear: ["ram", "cpu", "gpu", "disco"],
};

// ───────── cómo está hoy
/** Nota de tarjeta para jugar a gusto en una pantalla, cómo se llama su resolución y con qué nota alcanza si se bajan detalles. */
type Pide = [nota: number, nombre: string, minima: number];
const EN_1080: Pide = [6, "1080p", 3.4];
export function pide(l: Leida): Pide {
  const p = l.pc.pantalla,
    mp = p ? (p.ancho * p.alto) / 1e6 : 2,
    /* 2880 × 1800 o una ultraancha no tienen un nombre corto */ di = (nombre: string, suyos: number): string =>
      Math.abs(mp / suyos - 1) > 0.15 ? "la resolución de tu pantalla" : nombre;
  return mp > 6 ? [10, di("4K", 8.3), 6.6] : mp > 3.2 ? [8, di("1440p", 3.7), 4.6] : EN_1080;
}
const deEstado = (x: number, bien: number, justo: number): Estado =>
  x >= bien ? "bien" : x >= justo ? "justo" : "corto";
const discoDe = (l: Leida): "nvme" | "ssd" | "hdd" | null =>
  (["nvme", "ssd", "hdd"] as const).find((t) => l.pc.discos.some((d) => d.tipo === t)) ?? null;
export function puntos(l: Leida, uso: Uso): Punto[] {
  const S: Punto[] = [],
    { cpu, gpu, pc } = l,
    pon = (parte: Parte, estado: Estado, texto: string): void => void S.push({ parte, estado, texto });
  if (cpu) {
    const e =
      uso === "juegos"
        ? deEstado(cpu.juegos, 5.5, 3.2)
        : uso === "crear"
          ? deEstado(cpu.trabajo, 5.5, 3.2)
          : deEstado(cpu.total, 5500, 2800);
    pon(
      "cpu",
      e,
      {
        juegos: {
          bien: "Le sigue el paso a una buena tarjeta.",
          justo: "Alcanza, pero frenará a una tarjeta potente.",
          corto: "Se queda atrás en juegos actuales, con cualquier tarjeta.",
        },
        crear: {
          bien: "Tiene núcleos de sobra para exportar y compilar.",
          justo: "Cumple; los trabajos largos se hacen esperar.",
          corto: "Exportar o compilar le toma demasiado.",
        },
        estudio: {
          bien: "Le sobra para clases, documentos y videollamadas.",
          justo: "Cumple si no abres demasiado a la vez.",
          corto: "Ya le cuesta tener varias cosas abiertas.",
        },
      }[uso][e],
    );
  }
  if (gpu) {
    const juega = ([n, , minima]: Pide): Estado => deEstado(gpu.nota, n - 0.9, minima),
      suya = pide(l),
      res = suya[1],
      nativa = juega(suya),
      menor = juega(EN_1080),
      e =
        uso === "estudio"
          ? "bien"
          : gpu.marca === "Apple" && uso === "crear"
            ? "bien"
            : uso === "juegos"
              ? /* la pantalla de una laptop es chica: jugar a 1080p casi no se nota */ (l.portatil || l.mac) &&
                nativa === "corto" &&
                menor !== "corto"
                ? "justo"
                : nativa
              : deEstado(gpu.nota, 5, 3);
    pon(
      "gpu",
      e,
      uso === "estudio"
        ? "Para esto no hace falta más."
        : uso === "juegos"
          ? nativa === "bien"
            ? `Mueve juegos actuales en ${res}.`
            : nativa === "justo"
              ? `En ${res} tocará bajar detalles.`
              : menor !== "corto"
                ? `En 1080p juega ${menor === "bien" ? "bien" : "bajando detalles"}; en ${res} no llega.`
                : gpu.integrada
                  ? gpu.puntos < 3
                    ? "Es integrada y de las básicas: solo mueve juegos antiguos."
                    : "Es la del procesador: alcanza para juegos ligeros."
                  : `No llega a juegos actuales en ${res}.`
          : e === "bien"
            ? "Acelera video y 3D."
            : e === "justo"
              ? "Ayuda en video; en 3D se queda corta."
              : gpu.integrada
                ? "Es la del procesador: edita video sencillo, el 3D le cuesta."
                : "Le queda grande el 3D de hoy.",
    );
  }
  if (pc.ram) {
    const [b, j] = uso === "crear" ? [31, 15] : uso === "juegos" ? [15, 11] : [15, 7.5],
      e0 = deEstado(pc.ram, b, j),
      sola = pc.modulos.length === 1 && !pc.soldada && !l.fija,
      e = e0 === "bien" && sola && uso === "juegos" ? "justo" : e0;
    pon(
      "ram",
      e,
      e0 === "bien"
        ? sola
          ? "La cantidad está bien, pero es un solo módulo: de a dos rinden más."
          : "La cantidad está bien."
        : e === "justo"
          ? "Alcanza justo: con mucho abierto empezará a frenarse."
          : `Con ${pc.ram} GB se queda corta para ${PARA[uso]}.`,
    );
  }
  const d = discoDe(l),
    gb = pc.discos.reduce((s, x) => s + x.gb, 0);
  if (d) {
    const poco = gb > 0 && gb < 400 && uso !== "estudio";
    pon(
      "disco",
      d === "hdd" ? "corto" : poco ? "justo" : "bien",
      d === "hdd"
        ? "Gira con platos: por eso todo tarda en abrir."
        : poco
          ? `Es rápido, pero ${gb} GB se llenan pronto.`
          : d === "nvme"
            ? "Es de los rápidos."
            : "Es de estado sólido: abre todo rápido.",
    );
  }
  return S;
}

// ───────── cuánto rinde, con la misma cuenta que el monitor de la mesa
const notaRam = (gb: number, d: TipoRam | null): [number, number] => {
  const [a, b] =
      gb >= 60
        ? [7, 9]
        : gb >= 30
          ? [6.5, 6.5]
          : gb >= 15
            ? [4, 3.2]
            : gb >= 11
              ? [3, 2.3]
              : gb >= 7
                ? [2, 1.4]
                : [1, 0.8],
    k = d === "DDR5" ? 1.4 : 0;
  return [a + k, b + k];
};
interface Notas {
  c: [number, number];
  g: [number, number] | null;
  r: [number, number];
  d: number;
}
const rinde = ({ c, g, r, d }: Notas): Rendir => {
  const u = (x: number): number => Math.round(Math.min(10, x) * 10) / 10;
  return {
    jugar: u(g ? Math.min(g[0] * 0.66 + c[0] * 0.22 + r[0] * 0.12, g[0] + 1) : 1 + c[0] * 0.12),
    trabajar: u(c[1] * 0.5 + r[1] * 0.22 + (g ? g[1] : 0) * 0.16 + d * 0.12),
  };
};
const notasDe = (l: Leida): Notas => ({
  c: l.cpu ? [l.cpu.juegos, l.cpu.trabajo] : [3, 3],
  g: l.gpu && (!l.gpu.integrada || l.gpu.nota > 2) ? [l.gpu.nota, l.gpu.nota] : null,
  r: notaRam(l.pc.ram || 8, l.ddr),
  d: { nvme: 7, ssd: 3.5, hdd: 0.5 }[discoDe(l) ?? "ssd"],
});
function con(n: Notas, M: Mejora[]): Notas {
  const r = { ...n };
  for (const m of M)
    for (const id of m.ids) {
      const p = producto(id);
      if (p.categoria === "cpu") r.c = p.rinde;
      else if (p.categoria === "gpu") r.g = p.rinde;
      else if (p.categoria === "ram") r.r = [Math.max(r.r[0], p.rinde[0]), Math.max(r.r[1], p.rinde[1])];
      else if (p.categoria === "disco") r.d = Math.max(r.d, p.rinde[1]);
    }
  return r;
}

// ───────── qué cambiar
/** «el doble», «unas 4 veces», «cerca de un 40 % más» */
export const veces = (x: number): string =>
  x >= 9.5
    ? "más de 9 veces lo que la tuya"
    : x >= 3.5
      ? `unas ${Math.round(x)} veces lo que la tuya`
      : x >= 2.6
        ? "cerca del triple que la tuya"
        : x >= 1.8
          ? "cerca del doble que la tuya"
          : `cerca de un ${Math.round((x - 1) * 10) * 10} % más que la tuya`;
const conMargen = (cpu: number, gpu: number): number => Math.ceil(((cpu * 1.35 + gpu * 1.1 + 60) * 1.25) / 50) * 50;
/** Vatios que conviene que dé la fuente, con margen. */
export const vatiosPara = (cpu: number, gpu: number): number => Math.max(400, conMargen(cpu, gpu));
const alMenos = (w: number): De<"fuente"> | undefined =>
  de("fuente")
    .filter((f) => f.formato === "ATX" && f.vatios >= w)
    .sort((a, b) => a.precio - b.precio)[0];

/** `pasa`: al procesador de hoy le queda grande; solo vale si también se cambia. */
type Opcion = Mejora & { pasa?: true };
/** Cuánto puede superar una tarjeta a su procesador sin que se note el freno. */
const HOLGURA = 3.2;
/** Todas las tarjetas que sí serían un salto, de la que mejor le va a esta pantalla a la más barata. */
function tarjetas(l: Leida, uso: Uso): Opcion[] {
  if (l.fija) return [];
  const hoy = l.gpu?.integrada ? Math.min(l.gpu.nota, 2) : (l.gpu?.nota ?? 0),
    n = uso === "juegos" ? pide(l)[0] : 6,
    techo = (l.cpu?.juegos ?? 6) + HOLGURA,
    L = de("gpu")
      .filter((g) => g.rinde[0] >= hoy + 1.2)
      .sort((a, b) => b.rinde[0] - a.rinde[0]),
    caben = L.filter((g) => g.rinde[0] <= Math.max(n, 6)),
    lista = caben.length ? caben : L.slice(-1),
    sin = lista.filter((g) => g.rinde[0] <= techo),
    orden = sin.length ? sin : lista.slice(-1);
  return [...orden, ...lista.filter((g) => !orden.includes(g))].map((g) => ({
    ...tarjeta(l, uso, g, l.cpu && { vatios: l.cpu.vatios, juegos: l.cpu.juegos }),
    ...(orden.includes(g) ? {} : { pasa: true as const }),
  }));
}
/** Una tarjeta, con la fuente que pide junto a ese procesador. */
function tarjeta(l: Leida, uso: Uso, g: De<"gpu">, cpu: { vatios: number; juegos: number } | null): Mejora {
  const [n, res] = uso === "juegos" ? pide(l) : [6, "1080p"],
    w = vatiosPara(cpu?.vatios ?? 90, g.vatios),
    corta = g.vatios > 75 && l.pc.fuente > 0 && l.pc.fuente < w,
    f = corta ? alMenos(w) : undefined,
    x = l.gpu && !l.gpu.integrada ? puntosDe(g.rinde[0]) / l.gpu.puntos : 0,
    ids = [g.id, ...(f ? [f.id] : [])];
  return {
    parte: "gpu",
    ids,
    costo: suma(ids),
    porque: x
      ? `Rinde ${veces(x)}${uso === "juegos" && g.rinde[0] >= n ? `, suficiente para ${res}` : ""}.`
      : uso === "juegos"
        ? `Pasas de juegos ligeros a juegos actuales${g.rinde[0] >= n ? ` en ${res}` : ""}.`
        : "Tus programas de video y 3D dejan de cargar todo al procesador.",
    ojo: [
      g.vatios <= 75
        ? "Se alimenta de la placa: no pide cables ni otra fuente."
        : corta
          ? `Tu fuente de ${l.pc.fuente} W se quedaría corta: por eso va ${f?.nombre ?? `una de ${w} W`}.`
          : l.pc.fuente
            ? `Tu fuente de ${l.pc.fuente} W le alcanza.`
            : `Pide una fuente de ${w} W o más, con cable para tarjeta gráfica.`,
      `Mide ${g.largo} mm de largo: compáralos con tu gabinete.`,
      ...(uso === "juegos" && cpu && g.rinde[0] > cpu.juegos + HOLGURA
        ? ["Tu procesador la frenará en algunos juegos."]
        : []),
    ],
  };
}
function memorias(l: Leida, uso: Uso): Mejora[] {
  if (l.fija || l.pc.soldada || l.pc.sodimm || !l.ddr || l.ddr === "DDR3") return [];
  const quiere = uso === "crear" ? 32 : 16,
    libres = l.pc.ranuras && l.pc.modulos.length ? l.pc.ranuras - l.pc.modulos.length : 0;
  return de("ram")
    .filter(
      (r) => r.ddr === l.ddr && r.gb >= quiere && r.gb > l.pc.ram * 1.2 && (!l.pc.ranuras || r.modulos <= l.pc.ranuras),
    )
    .sort((a, b) => a.precio - b.precio)
    .slice(0, 1)
    .map((r) => ({
      parte: "ram" as const,
      ids: [r.id],
      costo: r.precio,
      porque: `Pasas de ${l.pc.ram || "tus"} a ${r.gb} GB${r.modulos === 2 ? ", en dos módulos que trabajan juntos" : ""}.`,
      ojo: [
        libres >= r.modulos
          ? "Tienes ranuras libres, pero mezclar memorias distintas puede dar problemas: mejor usa solo la nueva."
          : "Reemplaza a la que tienes ahora.",
      ],
    }));
}
function discos(l: Leida, uso: Uso): Mejora[] {
  const d = discoDe(l);
  if (!d || l.mac) return [];
  const m2 = (l.cpu?.anio ?? 0) >= 2018,
    id =
      /* en una laptop con disco de platos, el de 2.5 pulgadas entra seguro: va en su lugar */ !l.fija &&
      (d === "hdd" ? m2 : d === "nvme" && l.pc.discos.length < 2 && uso !== "estudio")
        ? "yachay-m2-1"
        : "yachay-sata",
    p = producto(id);
  return [
    {
      parte: "disco",
      ids: [id],
      costo: p.precio,
      porque:
        d === "hdd"
          ? "Es el cambio que más se nota en el día a día: el sistema y los programas abren en segundos."
          : "Sumas 1 TB sin tocar el disco que ya tienes.",
      ojo:
        l.fija && d === "hdd"
          ? [
              "Va en el lugar de tu disco, que puede seguir como externo en un estuche USB.",
              `Si tu ${l.portatil ? "laptop" : "PC"} tiene una ranura M.2 libre, lleva el Yachay M.2: es más rápido y conservas los dos.`,
            ]
          : [
              id === "yachay-m2-1"
                ? "Necesita una ranura M.2 libre. Si no la tienes, lleva el Yachay SATA."
                : l.fija
                  ? `Necesita un espacio de 2.5 pulgadas: muchas ${l.portatil ? "laptops delgadas" : "mini PC"} ya no lo traen.`
                  : "Pide un cable SATA de datos y uno de corriente.",
              ...(d === "hdd" ? ["Instala ahí el sistema y deja el disco viejo para tus archivos."] : []),
            ],
    },
  ];
}
const conTarjeta = (l: Leida): boolean => !!l.gpu && !l.gpu.integrada;
/** Lo que se aprovecha de la PC de hoy al cambiar la placa. */
const seQuedan = (fuente: boolean, tarjeta: boolean): string =>
  `Se quedan ${enLista(["tu gabinete", ...(fuente ? ["tu fuente"] : []), "tus discos", ...(tarjeta ? ["tu tarjeta"] : [])])}.`;
/** Lo que cambia cuando se cambian juntos: la fuente se calcula con el procesador nuevo, que quizá ya no frena a la tarjeta. Null si la PC se quedaría sin imagen: los procesadores «F» no la dan. */
function encaja(l: Leida, uso: Uso, M: Opcion[]): Mejora[] | null {
  const c = M.find((m) => m.parte === "cpu"),
    g = M.find((m) => m.parte === "gpu"),
    cpu = c && (producto(c.ids[0]!) as Cpu);
  if (!c || !cpu) return g?.pasa ? null : M;
  if (g) {
    const suya = producto(g.ids[0]!) as De<"gpu">,
      otra = tarjeta(l, uso, suya, { vatios: cpu.vatios, juegos: cpu.rinde[0] }),
      suyo = { ...c, ojo: c.ojo.map((o) => (o.startsWith("Se quedan") ? seQuedan(otra.ids.length < 2, false) : o)) };
    return g.pasa && suya.rinde[0] > cpu.rinde[0] + HOLGURA
      ? null
      : M.map((m) => (m === g ? otra : m === c ? suyo : m));
  }
  if (!cpu.video && !conTarjeta(l)) return null;
  const w = conMargen(cpu.vatios, conTarjeta(l) ? l.gpu!.vatios : 0),
    f = l.pc.fuente > 0 && l.pc.fuente < w ? alMenos(w) : undefined;
  if (!f) return M;
  const ids = [...c.ids, f.id],
    suyo = {
      ...c,
      ids,
      costo: suma(ids),
      ojo: [
        `Tu fuente de ${l.pc.fuente} W se quedaría corta: por eso va ${f.nombre}.`,
        ...c.ojo.map((o) => (o.startsWith("Se quedan") ? seQuedan(false, conTarjeta(l)) : o)),
      ],
    };
  return M.map((m) => (m === c ? suyo : m));
}
/** Las placas que todavía reciben procesadores nuevos. */
const vigente = (c: Procesador | null): boolean => /^(AM5|LGA1700|LGA1851)$/.test(c?.zocalo ?? "");
/** Otro procesador. Si la placa ya no recibe nuevos, va con placa y, si hace falta, con memoria. */
function procesadores(l: Leida, uso: Uso): Mejora[] {
  const c = l.cpu;
  if (!c || l.fija || !c.zocalo) return [];
  const k = uso === "crear" ? 1 : 0,
    hoy = k ? c.trabajo : c.juegos,
    mejores = (de("cpu") as Cpu[])
      .filter((p) => p.rinde[k] >= hoy + 1.8 && (p.video || conTarjeta(l) || uso !== "estudio"))
      .sort((a, b) => a.precio - b.precio),
    frio = (p: Cpu): string[] => (p.vatios > 95 ? ["wayra-torre"] : []),
    dan = "Más núcleos y más rápidos";
  const misma = mejores.filter((p) => p.zocalo === c.zocalo);
  if (vigente(c))
    return misma.map((p) => {
      const ids = [p.id, ...frio(p)];
      return {
        parte: "cpu",
        ids,
        costo: suma(ids),
        porque: `${dan}, en la misma placa que ya tienes.`,
        ojo: [
          "Actualiza antes la BIOS de tu placa: sin eso podría no reconocerlo.",
          ...(frio(p).length ? ["Calienta más que el tuyo: por eso va con un disipador de torre."] : []),
        ],
      };
    });
  const queda = l.ddr === "DDR4" && l.pc.ram >= 15;
  return mejores.flatMap((p): Mejora[] => {
    const placa = p.zocalo === "AM5" ? "pacha-b65m" : "pacha-b76m",
      ids = [
        p.id,
        placa,
        ...(p.zocalo === "AM5" ? ["yachay-d5-32"] : queda ? [] : [uso === "crear" ? "yachay-d4-32" : "yachay-d4-16"]),
        "wayra-torre",
      ];
    return [
      {
        parte: "cpu",
        ids,
        costo: suma(ids),
        porque: `En tu placa (${c.zocalo}) no entran los procesadores de hoy: cambian juntos${p.zocalo === "LGA1700" && queda ? " y conservas tu memoria DDR4" : ""}.`,
        ojo: [
          seQuedan(true, conTarjeta(l)),
          ...(p.video || conTarjeta(l) ? [] : ["No trae gráficos: el monitor se conecta a la tarjeta nueva."]),
          "La placa es Micro-ATX: entra en gabinetes medianos y grandes.",
        ],
      },
    ];
  });
}
const conPlaca = (m: Mejora): boolean => m.ids.some((id) => producto(id).categoria === "placa");
const OPCIONES: Record<Parte, (l: Leida, uso: Uso) => Opcion[]> = {
  gpu: tarjetas,
  ram: memorias,
  disco: discos,
  cpu: procesadores,
};

/** Cuánto se nota arreglar cada parte. */
const PESO: Record<Uso, Record<Parte, number>> = {
  estudio: { disco: 5, ram: 3.5, cpu: 3, gpu: 0 },
  juegos: { gpu: 5, cpu: 3.5, ram: 3, disco: 2.5 },
  crear: { ram: 4, cpu: 4, gpu: 3, disco: 2.5 },
};
/** De todas las combinaciones que alcanzan con el presupuesto, la que más se nota: a veces dos cambios baratos valen más que uno caro. */
function repartir(
  l: Leida,
  uso: Uso,
  tope: number,
  P: Punto[],
  sinPlaca = false,
): {
  mejoras: Mejora[];
  /** lo más importante que se quedó fuera */ sigue: Mejora | null;
  ideal: number;
  desde: number;
} {
  const G = P.map((p) => {
    const O = OPCIONES[p.parte](l, uso).filter((m) => (p.estado === "corto" && !sinPlaca) || !conPlaca(m)),
      hoy =
        p.parte === "gpu"
          ? (l.gpu?.nota ?? 0)
          : p.parte === "cpu"
            ? uso === "crear"
              ? l.cpu!.trabajo
              : l.cpu!.juegos
            : 0,
      meta = p.parte === "gpu" ? (uso === "juegos" ? pide(l)[0] : 6) : 6.5,
      k = uso === "crear" && p.parte === "cpu" ? 1 : 0;
    return {
      p,
      O: O.map((m) => {
        const x = producto(m.ids[0]!),
          llega =
            p.parte === "gpu" || p.parte === "cpu"
              ? Math.min(1, Math.max(0.2, (x.rinde[k] - hoy) / Math.max(1, meta - hoy)))
              : 1;
        return { m, v: PESO[uso][p.parte] * (p.estado === "corto" ? 1 : 0.35) * llega };
      }),
    };
  }).filter((g) => g.O.length);
  let mejor: { v: number; c: number; M: Mejora[] } = { v: 0, c: 0, M: [] };
  const prueba = (i: number, v: number, c: number, M: Opcion[]): void => {
    if (c > tope) return;
    if (i === G.length) {
      const N = encaja(l, uso, M),
        k = N ? N.reduce((s, m) => s + m.costo, 0) : 0;
      if (N && k <= tope && (v > mejor.v + 1e-6 || (Math.abs(v - mejor.v) < 1e-6 && k < mejor.c)))
        mejor = { v, c: k, M: N };
      return;
    }
    prueba(i + 1, v, c, M);
    for (const { m, v: x } of G[i]!.O) {
      /* la placa nueva ya viene con su memoria */ if (
        m.parte === "cpu" &&
        m.ids.some((id) => producto(id).categoria === "ram")
      ) {
        const ram = M.find((y) => y.parte === "ram");
        prueba(i + 1, v + x, c + m.costo - (ram?.costo ?? 0), [...M.filter((y) => y !== ram), m]);
      } else if (
        m.parte === "ram" &&
        M.some((y) => y.parte === "cpu" && y.ids.some((id) => producto(id).categoria === "ram"))
      )
        continue;
      else prueba(i + 1, v + x, c + m.costo, [...M, m]);
    }
  };
  prueba(0, 0, 0, []);
  const fuera = G.filter(
      (g) =>
        g.p.estado === "corto" && !mejor.M.some((m) => m.parte === g.p.parte || (g.p.parte === "ram" && conPlaca(m))),
    ).sort((a, b) => PESO[uso][b.p.parte] - PESO[uso][a.p.parte])[0],
    todo = G.flatMap((g) => g.O.map((o) => o.m.costo));
  return {
    mejoras: mejor.M,
    sigue: fuera?.O[0]!.m ?? null,
    ideal: G.filter((g) => g.p.estado === "corto").reduce((s, g) => s + g.O[0]!.m.costo, 0),
    desde: todo.length ? Math.min(...todo) : 0,
  };
}

/** Procesadores que Windows 11 no admite: Intel antes de la 8.ª generación, también sus Pentium y Celeron, y los Ryzen y Athlon de la primera, que incluyen a los 2000 con gráficos y de laptop. */
export const sinWindows11 = (c: Procesador): boolean =>
  c.marca === "Intel"
    ? /^Core [imM2]/.test(c.nombre)
      ? c.anio <= 2017 && !/^Core i\d-(8\d{3}|7\d{3}X|7820HQ)/.test(c.nombre)
      : /^Pentium [4D]$|^Pentium G4[56]|^Celeron G39/.test(c.nombre) ||
        (/^(Pentium|Celeron|Atom)/.test(c.nombre) && !!c.salio && c.salio <= 2016)
    : /^(FX|A\d|E[12]?-|Phenom|Sempron|Athlon (II|64|X4|2[024]0)|Ryzen (Threadripper 1|\d (1\d{3}(?!AF)|2\d{3}[GUH])))/.test(
        c.nombre,
      );

/** Procesadores que solo trabajan con memoria soldada, aunque quien informe no lo diga. */
const SOLDADA =
  /^(Apple|Snapdragon|Atom x?\d?-?Z|Core m|Core M|Core i\d-\dY|Ryzen (Z|AI Max|\d (7\d20|[34]0$))|Athlon (Gold|Silver) 7\d20|Core Ultra \d 2\d\dV)/;

export function aconsejar(l: Leida, uso: Uso, tope: number): Asesoria {
  const P = puntos(l, uso),
    orden = ORDEN[uso],
    por = (e: Estado): Punto[] =>
      P.filter((p) => p.estado === e).sort((a, b) => orden.indexOf(a.parte) - orden.indexOf(b.parte)),
    corto = por("corto"),
    justo = por("justo"),
    aparte: string[] = [],
    { cpu, gpu, pc } = l,
    mala = (x: Parte): boolean => corto.some((p) => p.parte === x),
    soldada = pc.soldada || SOLDADA.test((cpu ?? gpu)?.nombre ?? ""),
    /* lo que en una laptop o en una Mac no se cambia */ fijo = (x: Parte): boolean =>
      l.fija && (x === "cpu" || x === "gpu" || (x === "ram" && soldada) || (x === "disco" && l.mac));
  let { mejoras, sigue, ideal, desde } = repartir(l, uso, tope, [...corto, ...justo]);
  // un equipo nuevo, cuando arreglar el que hay no tiene sentido
  let nueva: Asesoria["nueva"] = null;
  const pesado = uso !== "estudio" && (mala("gpu") || mala("cpu")),
    tuya = l.mac ? "tu Mac" : l.portatil ? "tu laptop" : "tu PC",
    una = l.mac ? "una Mac" : "una laptop",
    meta = uso === "juegos" ? "jugar en serio" : "diseño y video",
    deLaptop = l.fija || pc.sodimm;
  if (l.fija && pesado)
    nueva = {
      piezas: sugerir(uso, tope),
      porque: `${l.compacta ? "En una mini PC o en una todo en uno no entra una tarjeta, y su procesador casi nunca se cambia" : `En ${una} el procesador y la tarjeta no se cambian`}. Para ${meta} conviene una PC de escritorio.`,
    };
  else if (!l.fija && mala("cpu") && !vigente(cpu) && (ideal > 2300 || (cpu && cpu.anio <= 2014 && uso !== "estudio")))
    nueva = {
      piezas: sugerir(uso, tope),
      porque: "Habría que cambiarle casi todo: sale mejor empezar de nuevo y vender o regalar la que tienes.",
    };
  else if (l.fija && uso === "estudio" && mala("cpu"))
    nueva = {
      piezas: sugerir(uso, tope),
      porque: `Su procesador ya no da más, y en ${l.compacta ? "una mini PC o en una todo en uno casi nunca" : `${una} no`} se cambia.`,
    };
  /* quien prefiera estirar la que tiene no cambia de placa */ if (nueva)
    mejoras = repartir(l, uso, tope, [...corto, ...justo], true).mejoras;
  if (deLaptop && P.some((p) => p.parte === "ram" && p.estado !== "bien"))
    aparte.push(
      soldada
        ? "Su memoria viene soldada: no se puede ampliar."
        : `${l.compacta && !pc.sodimm ? "Las mini PC y las todo en uno casi siempre usan" : "Usa"} memoria SO-DIMM${l.ddr ? ` ${l.ddr}` : ""}, la de laptop, y aquí solo hay de escritorio.${pc.modulos.length === 2 && pc.modulos[0] !== pc.modulos[1] ? ` Tienes ${pc.modulos.join(" + ")} GB: cambia el módulo de ${Math.min(...pc.modulos)} por uno más grande.` : ""} Mira antes ${pc.modulos.length ? "si alguno viene soldado" : "que no venga soldada"}.`,
    );
  if (l.mac && P.some((p) => p.parte === "disco" && p.estado !== "bien"))
    aparte.push("Su disco no está pensado para cambiarse: conéctale uno externo de estado sólido.");
  if (l.mac && uso === "juegos") aparte.push("Muchos juegos no salen para macOS: mira antes si están los que quieres.");
  if (!deLaptop && l.ddr === "DDR3" && P.some((p) => p.parte === "ram" && p.estado !== "bien"))
    aparte.push(`Usa memoria ${l.memoria}, cada vez más difícil de encontrar nueva: aquí no la vendemos.`);
  if (!deLaptop && !l.ddr && P.some((p) => p.parte === "ram" && p.estado !== "bien"))
    aparte.push("Dinos si tu memoria es DDR4 o DDR5 y te diremos cuál llevar.");
  if (cpu?.zocalo === "AM4" && P.some((p) => p.parte === "cpu" && p.estado !== "bien"))
    aparte.push(
      "Muchas placas AM4 reciben un Ryzen 5 5600 o un Ryzen 7 5700X con solo actualizar la BIOS: míralo en la página de la tuya. Aquí no los vendemos, pero puede ser el cambio más barato.",
    );
  if (gpu?.nombre === "Sin aceleración")
    aparte.push(
      "Tu navegador está dibujando sin la tarjeta gráfica: activa la aceleración por hardware en sus ajustes, o actualiza el controlador de video.",
    );
  if (pc.pantalla && uso === "juegos" && pc.pantalla.hz && pc.pantalla.hz <= 75 && gpu && gpu.nota >= pide(l)[0] + 1.5)
    aparte.push(
      `Tu pantalla se dibuja ${pc.pantalla.hz} veces por segundo: a tu tarjeta le sobra. Un monitor de más hercios se notaría más que otra pieza.`,
    );
  if (cpu && !l.mac && sinWindows11(cpu))
    aparte.push(
      "Microsoft no incluye tu procesador entre los que admite Windows 11, y Windows 10 dejó de tener soporte en octubre de 2025.",
    );
  const peor = corto[0] ?? justo.find((p) => !fijo(p.parte)),
    titular = !P.length
      ? ""
      : !peor
        ? `Para ${PARA[uso]}, ${tuya} ${justo.length ? "cumple" : "está bien"}. No gastes todavía.`
        : nueva
          ? l.fija
            ? `Para ${PARA[uso]}, ${tuya} se queda corta.`
            : `Para ${PARA[uso]}, conviene una nueva.`
          : corto.length
            ? mejoras.length
              ? `Para ${PARA[uso]}, empieza por ${enLista(mejoras.map((m) => LA[m.parte]))}.`
              : fijo(peor.parte)
                ? `Para ${PARA[uso]}, a ${tuya} la frena ${LA[peor.parte]}.`
                : `Para ${PARA[uso]}, lo primero es ${LA[peor.parte]}.`
            : `Para ${PARA[uso]} cumple. Lo que más se notaría es ${LA[peor.parte]}.`,
    N = notasDe(l);
  return {
    titular,
    puntos: P,
    mejoras,
    costo: mejoras.reduce((s, m) => s + m.costo, 0),
    hoy: rinde(N),
    despues: rinde(con(N, mejoras)),
    aparte,
    nueva,
    faltan: (["cpu", "gpu", "ram", "disco"] as Parte[]).filter((x) => !P.some((p) => p.parte === x)),
    desde: mejoras.length || nueva ? 0 : desde,
    sigue: nueva ? null : sigue,
  };
}
export { notaDe };
