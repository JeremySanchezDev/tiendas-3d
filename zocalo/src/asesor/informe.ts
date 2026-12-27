import { grafica } from "./graficas";
import { type Disco, type Pantalla, type Pc, SIN_PC, type TipoDisco } from "./pc";
import { procesador, type TipoRam } from "./procesadores";
/** Lo que un navegador no puede ver (placa, módulos, discos) lo dice el sistema. Estos comandos solo leen, y dejan en el portapapeles un texto que se entiende a simple vista. No piden nombre de usuario, archivos ni números de serie. */
export const COMANDO = {
  Windows: `&{'Processor','BaseBoard','PhysicalMemory','PhysicalMemoryArray','VideoController','Battery'|%{"[$_]";Get-CimInstance Win32_$_|Format-List Name,NumberOfCores,NumberOfLogicalProcessors,Manufacturer,Product,Capacity,ConfiguredClockSpeed,SMBIOSMemoryType,FormFactor,MemoryDevices,CurrentHorizontalResolution,CurrentVerticalResolution,CurrentRefreshRate};'[Disk]';Get-PhysicalDisk|Format-List MediaType,BusType,Size;'[Video]';Get-ItemProperty 'HKLM:\\SYSTEM\\CurrentControlSet\\Control\\Class\\{4d36e968-e325-11ce-bfc1-08002be10318}\\0*' -ErrorAction 0|Format-List DriverDesc,HardwareInformation.qwMemorySize}|Out-String -Width 200|Set-Clipboard`,
  Linux: `LC_ALL=C lscpu | grep -E '^(Model name|CPU\\(s\\)|Core\\(s\\) per socket|Socket\\(s\\))'; grep MemTotal /proc/meminfo; lspci | grep -Ei 'vga|3d controller|display'; lsblk -bdno TYPE,ROTA,TRAN,SIZE`,
  macOS: `system_profiler SPHardwareDataType SPDisplaysDataType | grep -E 'Model Name|Chip:|Processor Name|Number of Cores|Memory:|Chipset Model' | pbcopy`,
} as const;
export type Sistema = keyof typeof COMANDO;

const G = 1024 ** 3,
  num = (t: string | undefined): number => {
    const n = parseFloat((t ?? "").replace(/,/g, ""));
    return Number.isFinite(n) ? n : 0;
  };
/** De lo que dice el fabricante del disco, cuando el sistema no aclara el tipo. */
function discoPorNombre(n: string): TipoDisco | null {
  const t = n.toLowerCase();
  return /nvme|mz[vaq]l|mz-v|\bsn\d{3}|9[5-9]0 (?:pro|evo|plus)|\bnv[1-3]\b|skc|kc[23]000|ssdpe|hfs\d|kbg\d|cl[1-4]-|p[1-5]\b.*crucial|ct\d+p\d|pc sn/.test(
    t,
  )
    ? "nvme"
    : /ssd|mz-?7|ct\d+[mb]x|sa400|wds\d/.test(t)
      ? "ssd"
      : /^st\d{3}|wd\d{2}|wdc wd|hgst|hitachi|toshiba (?:mq|dt|hdw)/.test(t)
        ? "hdd"
        : null;
}
/** Los tamaños se venden redondos: 486,8 GiB es un disco de 512. */
const TALLAS = [120, 128, 240, 256, 480, 512, 1000, 2000, 4000, 8000];
const talla = (gb: number): number => TALLAS.find((x) => Math.abs(gb - x) / x < 0.035) ?? gb;
const DDR: Record<number, TipoRam> = { 24: "DDR3", 26: "DDR4", 30: "DDR4", 34: "DDR5", 35: "DDR5" };
/** Si hay dos gráficas manda la más capaz: es la que usan los juegos. */
const laMejor = (L: string[]): string =>
  [...L].sort((a, b) => (grafica(b)?.puntos ?? 0) - (grafica(a)?.puntos ?? 0))[0] ?? "";
/** Los nombres quedan cortos y limpios, como los diría una persona; con ellos se vuelve a llegar a la misma pieza. */
const conPc = (p: Partial<Pc>): Pc | null => {
  const r: Pc = { ...SIN_PC, origen: "informe", ...p },
    c = procesador(r.cpu, r),
    g = grafica(r.gpu);
  if (!c && !g && !(r.origen === "informe" && r.cpu)) return null;
  return {
    ...r,
    cpu: c?.nombre ?? r.cpu,
    nucleos: r.nucleos || (c?.contado && r.hilos ? c.nucleos : 0),
    gpu: g?.nombre ?? r.gpu,
    vram: r.vram || (g && !g.integrada && !g.otra ? g.gb : 0),
  };
};

// ───────── el informe del comando de Windows
type Ficha = Map<string, string>;
/** Cada `[Sección]` trae una o varias fichas de «Nombre : valor», separadas por líneas vacías. */
function secciones(t: string): Map<string, Ficha[]> {
  const S = new Map<string, Ficha[]>();
  let en: Ficha[] | null = null,
    f: Ficha | null = null;
  for (const l of t.split(/\r?\n/)) {
    const s = /^\s*\[(\w+)\]\s*$/.exec(l);
    if (s) {
      S.set(s[1]!, (en = S.get(s[1]!) ?? []));
      f = null;
      continue;
    }
    const m = /^\s*([\w.]+)\s*: ?(.*)$/.exec(l);
    if (!m || !en) {
      if (!l.trim()) f = null;
      continue;
    }
    if (!f || f.has(m[1]!)) en.push((f = new Map()));
    f.set(m[1]!, m[2]!.trim());
  }
  return S;
}
function deWindows(t: string): Pc | null {
  const S = secciones(t),
    de = (s: string, k: string): string[] => (S.get(s) ?? []).map((f) => f.get(k) ?? "").filter(Boolean),
    cpu = S.get("Processor")?.[0],
    M = (S.get("PhysicalMemory") ?? []).filter((f) => num(f.get("Capacity")) > 0),
    tipo = num(M[0]?.get("SMBIOSMemoryType")),
    /* 8: módulos de escritorio; 12: de laptop */ forma = (n: number): boolean =>
      M.some((f) => num(f.get("FormFactor")) === n);
  const gpu = laMejor(
      de("VideoController", "Name").filter((n) => !/basic display|remote|virtual|parsec|displaylink|meta /i.test(n)),
    ),
    v = (S.get("Video") ?? []).find((f) => f.get("DriverDesc") === gpu),
    pant = (S.get("VideoController") ?? []).find((f) => num(f.get("CurrentHorizontalResolution")) > 0),
    placa = S.get("BaseBoard")?.[0];
  const discos: Disco[] = (S.get("Disk") ?? [])
    .filter((f) => !/usb|virtual|sd|mmc/i.test(f.get("BusType") ?? ""))
    .map((f) => {
      const b = f.get("BusType") ?? "",
        m = f.get("MediaType") ?? "";
      return {
        tipo:
          /nvme/i.test(b) || (/raid/i.test(b) && /ssd/i.test(m))
            ? ("nvme" as const)
            : /ssd/i.test(m)
              ? ("ssd" as const)
              : /hdd/i.test(m)
                ? ("hdd" as const)
                : null,
        gb: talla(Math.round(num(f.get("Size")) / 1e9)),
      };
    });
  return conPc({
    /* un UPS también se anuncia como batería */ portatil: de("Battery", "Name").length > 0 && !forma(8),
    cpu: cpu?.get("Name") ?? "",
    nucleos: num(cpu?.get("NumberOfCores")),
    hilos: num(cpu?.get("NumberOfLogicalProcessors")),
    gpu,
    vram: grafica(gpu)?.integrada ? 0 : Math.round(num(v?.get("HardwareInformation.qwMemorySize")) / G),
    ram: Math.round(M.reduce((s, f) => s + num(f.get("Capacity")), 0) / G),
    ddr: DDR[tipo] ?? null,
    mts: num(M[0]?.get("ConfiguredClockSpeed")),
    modulos: M.map((f) => Math.round(num(f.get("Capacity")) / G)),
    ranuras: num(de("PhysicalMemoryArray", "MemoryDevices")[0]),
    soldada: tipo === 30 || tipo === 35,
    sodimm: forma(12),
    discos,
    placa: [placa?.get("Manufacturer")?.replace(/ (computer )?(inc|co|corp|ltd)\b.*$/i, ""), placa?.get("Product")]
      .filter(Boolean)
      .join(" "),
    pantalla: pant
      ? {
          ancho: num(pant.get("CurrentHorizontalResolution")),
          alto: num(pant.get("CurrentVerticalResolution")),
          hz: num(pant.get("CurrentRefreshRate")),
        }
      : null,
  });
}
/** De mesa, pero con piezas de laptop. */
const MINI =
  /all[- ]in[- ]one|todo en uno|\baio\b|\bmini ?pc\b|\b(?:desktop|desk|pro|g\d) mini\b|\bnuc\b|optiplex.*micro|thinkcentre.*tiny/i;
// ───────── el archivo de dxdiag
function deDxdiag(t: string): Pc | null {
  const todos = (k: string): string[] => [...t.matchAll(new RegExp(`^ *${k}: *(.+?) *\\r?$`, "gm"))].map((m) => m[1]!),
    uno = (k: string): string => todos(k)[0] ?? "",
    p = uno("Processor"),
    hilos = /\((\d+) CPUs?\)/.exec(p),
    gpu = laMejor(todos("Card name")),
    modo = /(\d{3,5}) x (\d{3,5}).*?\((\d+) ?Hz/.exec(uno("Current Mode")),
    mini = MINI.test(uno("System Model")),
    i = todos("Card name").indexOf(gpu),
    D = new Map<string, Disco>();
  // un mismo disco puede tener varias letras: se suman; los de menos de 20 GB son lectores o particiones sueltas
  const modelos = t
    .slice(Math.max(0, t.search(/Disk & DVD/)))
    .split(/^ *Drive:/m)
    .slice(1);
  for (const b of modelos) {
    const m = /^ *Model: *(.+?) *\r?$/m.exec(b)?.[1] ?? "",
      gb = num(/^Total Space: *([\d.,]+)/m.exec(b)?.[1]),
      d = D.get(m);
    if (gb < 20) continue;
    if (d) d.gb += Math.round(gb * 1.074);
    else D.set(m, { tipo: discoPorNombre(m), gb: Math.round(gb * 1.074) });
  }
  return conPc({
    portatil:
      !mini && (/laptop|notebook|book\b/i.test(uno("System Model")) || /internal/i.test(uno("Output Type")) || null),
    sodimm: mini,
    cpu: p.replace(/\s*\(\d+ CPUs?\).*$/, ""),
    hilos: hilos ? +hilos[1]! : 0,
    gpu,
    vram: grafica(gpu)?.integrada ? 0 : Math.round(num(todos("Dedicated Memory")[i]) / 1024),
    ram: Math.round(num(uno("Memory")) / 1024),
    discos: [...D.values()].map((d) => ({ ...d, gb: talla(d.gb) })),
    placa: uno("System Model").replace(/_.*$/, ""),
    pantalla: modo ? { ancho: +modo[1]!, alto: +modo[2]!, hz: +modo[3]! } : null,
  });
}
// ───────── Linux y macOS
function deLinux(t: string): Pc | null {
  const uno = (r: RegExp): string => r.exec(t)?.[1]?.trim() ?? "",
    nuc = num(uno(/^Core\(s\) per socket: *(\d+)/m)) * (num(uno(/^Socket\(s\): *(\d+)/m)) || 1),
    gpus = [...t.matchAll(/(?:VGA compatible controller|3D controller|Display controller): *(.+)$/gm)].map((m) => {
      const c = [...m[1]!.matchAll(/\[([^\]]+)\]/g)]
        .map((x) => x[1]!)
        .filter((x) => !/^(AMD\/ATI|\w{4}:\w{4})$/.test(x));
      return /nvidia/i.test(m[1]!) ? `NVIDIA ${c[0] ?? m[1]}` : (c.at(-1)?.split(" / ")[0] ?? m[1]!);
    });
  const discos = [...t.matchAll(/^disk +([01]) +(\w*) +(\d+)/gm)]
      .filter((m) => m[2] !== "usb")
      .map((m): Disco => ({
        tipo: m[2] === "nvme" ? "nvme" : m[1] === "1" ? "hdd" : "ssd",
        gb: talla(Math.round(+m[3]! / 1e9)),
      })),
    kb = num(uno(/^MemTotal: *(\d+)/m));
  return conPc({
    cpu: uno(/^Model name: *(.+)$/m),
    nucleos: nuc,
    hilos: num(uno(/^CPU\(s\): *(\d+)/m)),
    gpu: laMejor(gpus),
    /* el sistema se guarda una parte: se redondea al tamaño de verdad */ ram: kb
      ? Math.round(((kb / 1024 ** 2) * 1.04) / 2) * 2
      : 0,
    discos,
  });
}
function deMac(t: string): Pc | null {
  const uno = (r: RegExp): string => r.exec(t)?.[1]?.trim() ?? "",
    chip = uno(/^ *Chip: *(.+)$/m),
    intel = uno(/^ *Processor Name: *(.+)$/m);
  return conPc({
    portatil: /book/i.test(uno(/Model Name: *(.+)$/m)),
    cpu: chip || intel,
    nucleos: num(uno(/Number of Cores: *(\d+)/m)),
    gpu: chip || laMejor([...t.matchAll(/Chipset Model: *(.+)$/gm)].map((m) => m[1]!)),
    ram: num(uno(/^ *Memory: *(\d+)/m)),
    soldada: !!chip,
    placa: uno(/Model Name: *(.+)$/m),
  });
}
// ───────── una lista escrita por una persona: «Ryzen 5 5600, RTX 3060, 16 GB DDR4, SSD 1 TB»
function deTexto(t: string): Pc | null {
  const trozos = t
      .split(/[\n,;|]+| \+ | y /)
      .map((x) => x.trim())
      .filter(Boolean),
    cpu = trozos.find((x) => procesador(x)) ?? (procesador(t) ? t : ""),
    gpus = trozos.filter((x) => x !== cpu && grafica(x)),
    gb = /(\d+) ?gb(?: de)?(?: ram| memoria)?(?: ddr[345])?/i,
    conRam =
      trozos.find((x) => /ram|ddr|memoria/i.test(x) && gb.test(x)) ??
      trozos.find((x) => x !== cpu && !gpus.includes(x) && gb.test(x) && !/ssd|hdd|disco|nvme/i.test(x)),
    par = /(\d) ?x ?(\d+) ?gb/i.exec(conRam ?? "");
  const discos = trozos
      .filter((x) => /ssd|hdd|disco|nvme|m\.2/i.test(x))
      .map((x): Disco => {
        const c =
          /(?:ssd|hdd|disco|nvme|m\.2|s[oó]lido|duro)[^\d]{0,14}(\d+(?:[.,]\d+)?) ?(tb|gb)/i.exec(x) ??
          /(\d+(?:[.,]\d+)?) ?(tb|gb)/i.exec(x);
        return {
          tipo: /nvme|m\.2/i.test(x) ? "nvme" : /ssd|s[oó]lido/i.test(x) ? "ssd" : "hdd",
          gb: c ? num(c[1]!.replace(",", ".")) * (/tb/i.test(c[2]!) ? 1000 : 1) : 0,
        };
      }),
    w = /(\d{3,4}) ?w\b/i.exec(trozos.find((x) => /fuente|psu|\d ?w\b/i.test(x)) ?? "");
  return conPc({
    origen: "mano",
    portatil: /laptop|notebook|port[aá]til/i.test(t) ? true : MINI.test(t) ? false : null,
    sodimm: MINI.test(t),
    cpu,
    gpu: laMejor(gpus) || (grafica(t) ? t : ""),
    ram: par ? +par[1]! * +par[2]! : num(gb.exec(conRam ?? "")?.[1]),
    modulos: par ? Array.from({ length: +par[1]! }, () => +par[2]!) : [],
    ddr: (/ddr[345]/i.exec(t)?.[0].toUpperCase() as TipoRam | undefined) ?? null,
    discos,
    fuente: w ? +w[1]! : 0,
  });
}
/** Entiende cualquiera de los informes, o una lista escrita a mano. null si ahí no hay una PC. */
export function leerInforme(t: string): Pc | null {
  const s = t
    .slice(0, 400_000)
    .replace(/\u0000/g, "")
    .replace(/^\uFEFF/, "");
  if (/^\s*\[Processor\]/m.test(s)) return deWindows(s);
  if (/^\s*Card name:/m.test(s) && /^\s*Processor:/m.test(s)) return deDxdiag(s);
  if (/^Model name:/m.test(s)) return deLinux(s);
  if (/^\s*(Chip|Processor Name):/m.test(s)) return deMac(s);
  return s.trim().length > 3 && s.length < 4000 ? deTexto(s) : null;
}
export type { Pantalla };
