import { type Grafica, grafica } from "./graficas";
import { type Procesador, procesador, type TipoRam } from "./procesadores";
/** ssd: por cable (SATA). nvme: en ranura M.2, el rápido. hdd: con platos que giran. */
export type TipoDisco = "hdd" | "ssd" | "nvme";
export interface Disco {
  tipo: TipoDisco | null;
  gb: number;
}
/** Lo que se sabe de una PC de verdad. Vacío, 0 o null: no se sabe. */
export interface Pc {
  portatil: boolean | null;
  cpu: string;
  nucleos: number;
  hilos: number;
  gpu: string;
  vram: number;
  ram: number;
  ddr: TipoRam | null;
  mts: number;
  /** GB de cada módulo */ modulos: number[];
  ranuras: number;
  /** memoria que no se puede cambiar */ soldada: boolean;
  /** lleva memoria de laptop (SO-DIMM), sea o no una laptop */ sodimm: boolean;
  discos: Disco[];
  placa: string;
  /** vatios de la fuente: solo lo sabe quien la mira */ fuente: number;
  pantalla: Pantalla | null;
  origen: Origen;
}
export interface Pantalla {
  ancho: number;
  alto: number;
  hz: number;
}
export type Origen = "navegador" | "informe" | "mano";
export const SIN_PC: Pc = {
  portatil: null,
  cpu: "",
  nucleos: 0,
  hilos: 0,
  gpu: "",
  vram: 0,
  ram: 0,
  ddr: null,
  mts: 0,
  modulos: [],
  ranuras: 0,
  soldada: false,
  sodimm: false,
  discos: [],
  placa: "",
  fuente: 0,
  pantalla: null,
  origen: "mano",
};
/** ¿Ya contó qué PC tiene? Lo poco que deja ver el navegador no basta para decir que se conoce. */
export const contada = (pc: Pc | null): boolean =>
  !!pc && (pc.origen === "informe" || !!pc.cpu || !!pc.ram || pc.discos.length > 0);
/** La misma PC, ya interpretada: qué procesador y qué tarjeta son. */
export interface Leida {
  pc: Pc;
  cpu: Procesador | null;
  gpu: Grafica | null;
  portatil: boolean;
  mac: boolean;
  /** de mesa, pero hecha con piezas de laptop: mini PC o todo en uno */ compacta: boolean;
  /** su procesador y su tarjeta no se cambian: laptop, compacta o Mac, aunque sea de mesa */ fija: boolean;
  ddr: TipoRam | null;
  /** la memoria que usa, para decirla: «DDR4», «DDR2 o DDR3» */ memoria: string;
}
export function interpreta(pc: Pc): Leida {
  const cpu = pc.cpu ? procesador(pc.cpu, { nucleos: pc.nucleos, hilos: pc.hilos }) : null,
    dicha = pc.gpu ? grafica(pc.vram && !/\d ?gb/i.test(pc.gpu) ? `${pc.gpu} ${pc.vram}GB` : pc.gpu) : null,
    /* sin tarjeta, o si solo dice «integrada», la imagen la da el procesador */ vista =
      cpu?.video && (!pc.gpu || dicha?.nombre === "Integrada")
        ? grafica(
            cpu.marca === "AMD"
              ? "Radeon integrada"
              : cpu.marca === "Apple"
                ? cpu.nombre
                : cpu.marca === "Qualcomm"
                  ? "Adreno"
                  : "Intel UHD",
          )
        : dicha,
    deLaptop = !!vista && !vista.integrada && vista.portatil,
    portatil = pc.portatil ?? (cpu ? cpu.portatil : deLaptop),
    /* en una laptop, una «RTX 4070» es la de laptop: el mismo nombre con otro chip, que rinde bastante menos */ gpu =
      portatil && vista && !vista.integrada && !vista.portatil ? (grafica(`${vista.nombre} laptop`) ?? vista) : vista,
    mac = cpu?.marca === "Apple" || gpu?.marca === "Apple" || /\bi?mac(book)?\b/i.test(pc.placa),
    compacta =
      !portatil && !mac && (pc.sodimm || !!cpu?.portatil || deLaptop) && (!gpu || gpu.integrada || gpu.portatil),
    ddr = pc.ddr ?? (cpu?.ddr.length === 1 ? cpu.ddr[0]! : null);
  return {
    pc,
    cpu,
    gpu,
    portatil,
    mac,
    compacta,
    fija: portatil || mac || compacta,
    ddr,
    /* esas placas salieron con una o con la otra */ memoria:
      !pc.ddr && /^(LGA775|AM[23])$/.test(cpu?.zocalo ?? "") ? "DDR2 o DDR3" : (ddr ?? ""),
  };
}
/** Lo guardado puede venir de otra versión o estar dañado: se acepta campo por campo. */
export function revive(j: unknown): Pc | null {
  if (!j || typeof j !== "object") return null;
  const o = j as Record<string, unknown>,
    tx = (k: string): string => (typeof o[k] === "string" ? (o[k] as string).slice(0, 120) : ""),
    num = (x: unknown, max: number): number =>
      typeof x === "number" && Number.isFinite(x) && x > 0 ? Math.min(max, x) : 0,
    lista = (k: string): unknown[] => (Array.isArray(o[k]) ? (o[k] as unknown[]).slice(0, 12) : []);
  const p = o.pantalla as Partial<Pantalla> | null,
    pc: Pc = {
      portatil: typeof o.portatil === "boolean" ? o.portatil : null,
      cpu: tx("cpu"),
      nucleos: num(o.nucleos, 256),
      hilos: num(o.hilos, 512),
      gpu: tx("gpu"),
      vram: num(o.vram, 256),
      ram: num(o.ram, 4096),
      ddr: ["DDR3", "DDR4", "DDR5"].includes(tx("ddr")) ? (tx("ddr") as TipoRam) : null,
      mts: num(o.mts, 20000),
      modulos: lista("modulos")
        .map((x) => num(x, 512))
        .filter(Boolean),
      ranuras: num(o.ranuras, 16),
      soldada: o.soldada === true,
      sodimm: o.sodimm === true,
      discos: lista("discos").map((d) => {
        const x = (d ?? {}) as Partial<Disco>;
        return { tipo: x.tipo && ["hdd", "ssd", "nvme"].includes(x.tipo) ? x.tipo : null, gb: num(x.gb, 1e6) };
      }),
      placa: tx("placa"),
      fuente: num(o.fuente, 3000),
      pantalla:
        p && num(p.ancho, 2e4) && num(p.alto, 2e4)
          ? { ancho: num(p.ancho, 2e4), alto: num(p.alto, 2e4), hz: num(p.hz, 1000) }
          : null,
      origen: ["navegador", "informe"].includes(tx("origen")) ? (tx("origen") as Origen) : "mano",
    };
  return pc.cpu || pc.gpu || pc.ram ? pc : null;
}
