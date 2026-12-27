import { describe, expect, it } from "vitest";
import { aconsejar, puntos, sinWindows11, vatiosPara } from "../src/asesor/consejo";
import { enTuPc, PARECE } from "../src/asesor/equivale";
import { conocidas, grafica, nota, puntosDe } from "../src/asesor/graficas";
import { COMANDO, leerInforme } from "../src/asesor/informe";
import { CPUS, TARJETAS } from "../src/asesor/listas";
import { claves, ficha } from "../src/asesor/modelos";
import { pixeles, sistema } from "../src/asesor/navegador";
import { contada, interpreta, type Leida, revive, SIN_PC } from "../src/asesor/pc";
import { datosDe, procesador } from "../src/asesor/procesadores";
import { revisar, type Uso } from "../src/datos/compat";
import { existe, producto, PRODUCTOS } from "../src/datos/productos";

const pc = (t: string): Leida => interpreta(leerInforme(t)!),
  ids = (l: Leida, uso: Uso, tope: number): string[] => aconsejar(l, uso, tope).mejoras.flatMap((m) => m.ids);

describe("reconoce piezas de verdad", () => {
  it.each([
    ["AMD Ryzen 5 5600 6-Core Processor", "Ryzen 5 5600", 6, 12, "AM4", ["DDR4"], false],
    ["12th Gen Intel(R) Core(TM) i5-12400F", "Core i5-12400F", 6, 12, "LGA1700", ["DDR4", "DDR5"], false],
    ["Intel(R) Core(TM) i5-3470 CPU @ 3.20GHz", "Core i5-3470", 4, 4, "LGA1155", ["DDR3"], false],
    ["AMD Ryzen 7 7800X3D 8-Core Processor", "Ryzen 7 7800X3D", 8, 16, "AM5", ["DDR5"], false],
    ["11th Gen Intel(R) Core(TM) i5-1135G7 @ 2.40GHz", "Core i5-1135G7", 4, 8, null, null, true],
    ["i5 10400f", "Core i5-10400F", 6, 12, "LGA1200", ["DDR4"], false],
    ["R5 5600G", "Ryzen 5 5600G", 6, 12, "AM4", ["DDR4"], false],
  ] as const)("procesador: %s", (t, nombre, nucleos, hilos, zocalo, ddr, portatil) => {
    const c = procesador(t)!;
    expect(c).toMatchObject({ nombre, nucleos, hilos, zocalo, portatil });
    if (ddr) expect(c.ddr).toEqual(ddr);
  });
  it.each([
    ["ANGLE (NVIDIA, NVIDIA GeForce RTX 3060 (0x00002503) Direct3D11 vs_5_0 ps_5_0, D3D11)", "GeForce RTX 3060"],
    ["AMD Radeon RX 6600 (radeonsi, navi23, LLVM 15.0.7, DRM 3.49)", "Radeon RX 6600"],
    ["rtx 3060ti", "GeForce RTX 3060 Ti"],
    ["GTX 1660 super", "GeForce GTX 1660 Super"],
    ["Intel(R) Arc(TM) B390 GPU", "Intel Arc B390"],
    ["rx 9070gre", "Radeon RX 9070 GRE"],
  ])("tarjeta: %s", (t, nombre) => expect(grafica(t)?.nombre).toBe(nombre));
  it("en laptop, el mismo nombre trae otra memoria", () => {
    for (const [t, gb, otra] of [
      ["RTX 3060", 12, 8],
      ["RTX 3060 Laptop", 6, 0],
      ["RTX 4070", 12, 0],
      ["RTX 4070 Laptop", 8, 0],
      ["RTX 4090 Laptop", 16, 0],
      ["RTX 3050 6GB Laptop", 6, 0],
      ["RX 580", 8, 4],
      ["RX 580 4GB", 4, 0],
      ["RX 9070 GRE", 12, 0],
    ] as const)
      expect(grafica(t), t).toMatchObject({ gb, otra });
  });
  it("no inventa piezas", () => {
    for (const t of ["", "hola", "licuadora 5600", "Mali-G78", "Windows 11"]) {
      expect(procesador(t)).toBeNull();
      expect(grafica(t)).toBeNull();
    }
  });
  it.each([
    ["NVIDIA GeForce 940MX", "GeForce 940MX", [2, 4], true],
    ["GeForce GTX 950M", "GeForce GTX 950M", [2, 4], true],
    ["GeForce GT 750M", "GeForce GT 750M", [2, 4], true],
    ["NVIDIA GeForce GT 610", "GeForce GT 610", [1, 2], false],
    ["GeForce GTX 560 Ti", "GeForce GTX 560 Ti", [1, 2], false],
    ["NVIDIA GeForce 9800 GT", "GeForce 9800 GT", [0, 0], false],
    ["NVIDIA GeForce 210", "GeForce 210", [0, 0], false],
    ["AMD Radeon (TM) R5 M330", "Radeon R5 M330", [2, 0], true],
    ["AMD Radeon R7 M460", "Radeon R7 M460", [2, 4], true],
    ["AMD Radeon 530", "Radeon 530", [2, 4], false],
    ["AMD Radeon HD 6450", "Radeon HD 6450", [1, 2], false],
    ["AMD Radeon HD 5700 Series", "Radeon HD 5700", [1, 0], false],
    ["Radeon R9 280X", "Radeon R9 280X", [3, 0], false],
    ["AMD Radeon RX 7600M XT", "Radeon RX 7600M XT", [8, 0], true],
    ["AMD Radeon RX 5600M", "Radeon RX 5600M", [6, 0], true],
    ["AMD Radeon Pro 5500M", "Radeon Pro 5500M", [4, 8], true],
    ["NVIDIA Quadro M1200", "Quadro M1200", [4, 0], true],
    ["NVIDIA RTX A2000 Laptop GPU", "RTX A2000 de laptop", [4, 8], true],
    ["NVIDIA RTX 2000 Ada Generation Laptop GPU", "RTX 2000 Ada de laptop", [8, 0], true],
    ["Intel(R) Arc(TM) A530M Graphics", "Intel Arc A530M", [4, 8], true],
    ["ATI Mobility Radeon HD 4200", "Radeon HD integrada", [0, 0], false],
    ["AMD Radeon(TM) 840M Graphics", "Radeon 840M", [0, 0], false],
    ["Intel(R) G41 Express Chipset", "Intel GMA", [0, 0], false],
    /* como las escribe la gente */
    ["MX 450", "MX450", [2, 0], true],
    ["940 mx 4gb", "GeForce 940MX 4 GB", [4, 0], true],
    ["GTX-1650", "GeForce GTX 1650", [4, 0], false],
    ["rx580", "Radeon RX 580", [8, 4], false],
    ["9800gt", "GeForce 9800 GT", [0, 0], false],
    ["intel b580", "Intel Arc B580", [12, 0], false],
    ["hd 4600", "Intel HD", [0, 0], false],
  ] as const)("de antes, de laptop y de trabajo: %s", (t, nombre, [a, b], portatil) => {
    const g = grafica(t)!;
    expect(g).toMatchObject({ nombre, portatil });
    expect([g.gb, g.otra].sort()).toEqual([a, b].sort());
  });
  it("el nombre corto de cada tarjeta lleva a la misma tarjeta", () => {
    expect(conocidas().length).toBeGreaterThan(500);
    for (const k of conocidas()) {
      const g = grafica(k)!;
      expect(g, k).not.toBeNull();
      expect(grafica(g.nombre), k).toEqual(g);
      expect(Math.min(g.puntos, g.vatios), k).toBeGreaterThan(0);
    }
  });
  it("no toma por tarjeta lo que no lo es", () => {
    for (const t of ["HD 500 GB", "disco HD 1 TB", "HD 5400 rpm", "Core i3-310M", "Core i5-520M", "i7-820QM", "B550M"])
      expect(grafica(t), t).toBeNull();
  });
  it("entiende todo lo que sugiere, y su propio nombre", () => {
    for (const x of CPUS) {
      const c = procesador(x);
      expect(c, x).not.toBeNull();
      expect(procesador(c!.nombre)?.nombre).toBe(c!.nombre);
    }
    for (const x of TARJETAS) {
      const g = grafica(x);
      expect(g, x).not.toBeNull();
      expect(grafica(g!.nombre)?.nombre).toBe(g!.nombre);
    }
  });
  it("la ficha de cada modelo se encuentra con su nombre completo", () => {
    const NOMBRES: [RegExp, string][] = [
      [/^(i\d-.+)/, "Core $1"],
      [/^u(.+)/, "Core Ultra 7 $1"],
      [/^c(.+)/, "Core 5 $1"],
      [/^(G.+)/, "Pentium $1"],
      [/^([JN]\d{4}|N[13-9]?[05]0?|N[123]\d\d)$/, "Celeron $1"],
      [/^([DNZ]\d+)$/, "Atom $1"],
      [/^p(.+)/, "Celeron $1"],
      [/^m(8100Y)$/, "Core m3-$1"],
      [/^m(\d.+)/, "Core i5-$1"],
      [/^am(.+)/, "AMD $1e"],
      [/^(E[35]-\d+)(v\d)?$/, "Xeon $1 $2"],
      [/^([XL]\d{4}|E5645)$/, "Xeon $1"],
      [/^(E\d{4})$/, "Core 2 Duo $1"],
      [/^(Q\d{4})$/, "Core 2 Quad $1"],
      [/^r(\d.+)/, "Ryzen 5 $1"],
      [/^ai(\d+)/, "Ryzen AI 9 HX $1"],
      [/^tr(.+)/, "Ryzen Threadripper $1"],
      [/^at(.+)/, "Athlon $1"],
      [/^fx(.+)/, "FX-$1"],
      [/^(A\d+-\d+[MP]?|E[12]?-\d+)$/, "$1"],
      [/^(M\d)(\w*)$/, "Apple $1 $2"],
      [/^z(\d)(\w*)$/, "Ryzen Z$1 $2"],
      [/^sd(X2?)(Elite|Plus)?(Extreme)?$/, "Snapdragon $1 $2 $3"],
      [/^(U300)$/, "Intel Processor $1"],
    ];
    expect(claves().length).toBeGreaterThan(1400);
    for (const k of claves()) {
      const [de, a] = NOMBRES.find(([r]) => r.test(k))!,
        c = procesador(k.replace(de, a).trim()),
        [n, h, anio] = ficha(k)!;
      expect(c, k).not.toBeNull();
      expect(c!.salio, k).toBe(anio);
      if (n) expect([c!.nucleos, c!.hilos, c!.contado], k).toEqual([n, h, true]);
      expect(c!.juegos, k).toBeGreaterThan(0);
    }
  });
  it.each([
    ["Intel(R) Core(TM) i5-9300H CPU @ 2.40GHz", "4 núcleos, 8 hilos, de 2019"],
    ["AMD Ryzen 5 PRO 4650U with Radeon Graphics", "6 núcleos, 12 hilos, de 2020"],
    ["12th Gen Intel(R) Core(TM) i7-12700KF", "12 núcleos, 20 hilos, de 2021"],
    ["Intel(R) Core(TM) i5 CPU       M 450  @ 2.40GHz", "2 núcleos, 4 hilos, de 2010"],
    ["Intel(R) Xeon(R) CPU E5-2680 v4 @ 2.40GHz", "14 núcleos, 28 hilos, de 2016"],
    ["Intel(R) Core(TM)2 Duo CPU     E8400  @ 3.00GHz", "2 núcleos, 2 hilos, de 2008"],
    ["Apple M2", "8 núcleos, 8 hilos, de 2022"],
    ["Apple M4", "Salió en 2024"],
    ["Intel(R) Celeron(R) CPU 3867U @ 1.80GHz", "2 núcleos, 2 hilos"],
    ["Intel(R) Atom(TM) CPU N270 @ 1.60GHz", "1 núcleo, 2 hilos, de 2008"],
    ["AMD Sempron(tm) 145 Processor", "1 núcleo, 1 hilo"],
    ["Intel(R) Pentium(R) 4 CPU 3.00GHz", "Lo reconocemos por su familia: su nota es aproximada."],
    ["Core i7-7999U", "Lo reconocemos por su familia: su nota es aproximada."],
  ])("de %s dice «%s»", (t, dice) => expect(datosDe(procesador(t)!)).toBe(dice));
  it.each([
    ["Intel(R) Core(TM) i5-110", "Core i5-110", "6 núcleos, 12 hilos, de 2025", "LGA1200"],
    ["Intel(R) Core(TM) 5 120F", "Core 5 120F", "6 núcleos, 12 hilos, de 2025", "LGA1700"],
    ["Intel(R) Core(TM) 5 120U", "Core 5 120U", "10 núcleos, 12 hilos, de 2024", null],
    ["Intel(R) Core(TM) 9 270H", "Core 9 270H", "14 núcleos, 20 hilos, de 2024", null],
    ["Intel(R) Core(TM) 7 360", "Core 7 360", "6 núcleos, 6 hilos, de 2026", null],
    ["Intel(R) Core(TM) Ultra 3 205", "Core Ultra 3 205", "8 núcleos, 8 hilos, de 2025", "LGA1851"],
    ["Intel(R) Core(TM) Ultra 7 270K Plus", "Core Ultra 7 270K Plus", "24 núcleos, 24 hilos, de 2026", "LGA1851"],
    ["Intel(R) Core(TM) Ultra X7 358H", "Core Ultra X7 358H", "16 núcleos, 16 hilos, de 2026", null],
    ["Intel(R) Processor U300", "Intel U300", "5 núcleos, 6 hilos, de 2023", null],
    ["AMD Ryzen 9 9950X3D2 16-Core Processor", "Ryzen 9 9950X3D2", "16 núcleos, 32 hilos, de 2026", "AM5"],
    ["AMD Ryzen 7 250 w/ Radeon 780M Graphics", "Ryzen 7 250", "8 núcleos, 16 hilos, de 2025", null],
    ["AMD Ryzen 5 PRO 230 w/ Radeon 760M Graphics", "Ryzen 5 230", "6 núcleos, 12 hilos, de 2025", null],
    ["AMD Ryzen 5 40", "Ryzen 5 40", "4 núcleos, 8 hilos, de 2025", null],
    ["AMD Ryzen AI 7 450G w/ Radeon 860M", "Ryzen AI 7 450G", "8 núcleos, 16 hilos, de 2026", "AM5"],
    ["AMD RYZEN AI MAX+ 388 w/ Radeon 8060S", "Ryzen AI Max+ 388", "8 núcleos, 16 hilos, de 2026", null],
    ["AMD Ryzen Z1 Extreme", "Ryzen Z1 Extreme", "8 núcleos, 16 hilos, de 2023", null],
    ["AMD Ryzen Z2 Go", "Ryzen Z2 Go", "4 núcleos, 8 hilos, de 2025", null],
    ["Snapdragon(R) X 12-core X1E80100 @ 3.40 GHz", "Snapdragon X Elite", "12 núcleos, 12 hilos, de 2024", null],
    ["Snapdragon(R) X2 Elite Extreme", "Snapdragon X2 Elite Extreme", "18 núcleos, 18 hilos, de 2026", null],
    ["Apple M5 Max", "Apple M5 Max", "18 núcleos, 18 hilos, de 2026", null],
  ])("de lo más nuevo: %s", (t, nombre, dice, zocalo) => {
    const c = procesador(t)!;
    expect([c.nombre, datosDe(c), c.zocalo, c.portatil]).toEqual([nombre, dice, zocalo, !zocalo]);
    expect(procesador(c.nombre)).toEqual(c);
  });
  it.each([
    ["AMD Ryzen 5 7235HS", "Ryzen 5 7235HS", "4 núcleos, 8 hilos, de 2024", null],
    ["AMD Ryzen 7 7445HS w/ Radeon 740M Graphics", "Ryzen 7 7445HS", "6 núcleos, 12 hilos", null],
    ["AMD Ryzen 5 1600 (AF) Six-Core Processor", "Ryzen 5 1600AF", "6 núcleos, 12 hilos, de 2019", "AM4"],
    ["12th Gen Intel(R) Core(TM) i5-12450HX", "Core i5-12450HX", "8 núcleos, 12 hilos, de 2022", null],
    ["11th Gen Intel(R) Core(TM) i3-1125G4 @ 2.00GHz", "Core i3-1125G4", "4 núcleos, 8 hilos, de 2021", null],
    ["Intel(R) Core(TM) Ultra 5 235T", "Core Ultra 5 235T", "14 núcleos, 14 hilos, de 2025", "LGA1851"],
    ["Intel(R) Core(TM) i5-4210H CPU @ 2.90GHz", "Core i5-4210H", "2 núcleos, 4 hilos, de 2014", null],
    ["Intel(R) Core(TM) m3-7Y30 CPU @ 1.00GHz", "Core m3-7Y30", "2 núcleos, 4 hilos, de 2016", null],
    ["Intel(R) Core(TM) i5-7Y54 CPU @ 1.20GHz", "Core i5-7Y54", "2 núcleos, 4 hilos, de 2016", null],
    ["Intel(R) Pentium(R) Gold 8505", "Pentium 8505", "5 núcleos, 6 hilos, de 2022", null],
    ["11th Gen Intel(R) Celeron(R) 6305 @ 1.80GHz", "Celeron 6305", "2 núcleos, 2 hilos, de 2020", null],
    ["Intel(R) Pentium(R) CPU B950 @ 2.10GHz", "Pentium B950", "2 núcleos, 2 hilos, de 2011", null],
    ["Pentium(R) Dual-Core CPU E5700 @ 3.00GHz", "Pentium E5700", "2 núcleos, 2 hilos, de 2010", "LGA775"],
    ["Intel(R) Atom(TM) x5-Z8350 CPU @ 1.44GHz", "Atom x5-Z8350", "4 núcleos, 4 hilos, de 2016", null],
    ["AMD A10-9600P RADEON R5, 10 COMPUTE CORES 4C+6G", "A10-9600P", "4 núcleos, 4 hilos, de 2016", null],
    ["AMD E1-7010 APU with AMD Radeon R2 Graphics", "E1-7010", "2 núcleos, 2 hilos, de 2015", null],
    ["AMD 3020e with Radeon Graphics", "AMD 3020e", "2 núcleos, 2 hilos, de 2020", null],
    ["AMD FX(tm)-8320E Eight-Core Processor", "FX-8320E", "8 núcleos, 8 hilos, de 2014", "AM3+"],
    ["AMD Phenom(tm) II X4 965 Processor", "Phenom II X4 965", "4 núcleos, 4 hilos", "AM3"],
    ["AMD Athlon(tm) II X2 250 Processor", "Athlon II X2 250", "2 núcleos, 2 hilos", "AM3"],
    ["AMD Athlon(tm) X4 860K Quad Core Processor", "Athlon X4 860K", "4 núcleos, 4 hilos", "FM2+"],
    ["Intel(R) Xeon(R) E-2224 CPU @ 3.40GHz", "Xeon E-2224", "familia", "de servidor"],
  ])("de laptops sencillas y PC viejas: %s", (t, nombre, dice, zocalo) => {
    const c = procesador(t)!;
    expect([c.nombre, c.zocalo, c.portatil]).toEqual([nombre, zocalo, !zocalo]);
    expect(datosDe(c)).toContain(dice);
    expect(procesador(c.nombre)).toEqual(c);
  });
  it("un tamaño en GB no se toma por un modelo", () => {
    expect(procesador("Ryzen 5 5600, 240 GB SSD")?.nombre).toBe("Ryzen 5 5600");
    expect(procesador("laptop con ryzen 5 120 gb")).toBeNull();
    expect(procesador("Athlon II X2 320 GB")?.nombre).toBe("Athlon II X2");
  });
  it("si el equipo dijo cuántos núcleos tiene, manda eso", () => {
    expect(datosDe(procesador("Core i7-7999U", { nucleos: 2, hilos: 4 })!)).toBe("2 núcleos, 4 hilos");
    expect(datosDe(procesador("Apple M4", { nucleos: 10 })!)).toBe("10 núcleos, 10 hilos, de 2024");
  });
  it("sabe en qué placa va cada uno y qué memoria usa", () => {
    for (const [t, zocalo, ddr] of [
      ["Pentium G3220", "LGA1150", "DDR3"],
      ["Pentium G4560", "LGA1151", "DDR4"],
      ["Celeron G5905", "LGA1200", "DDR4"],
      ["Pentium Gold G7400", "LGA1700", "DDR4"],
      ["Core i7-5820K", "LGA2011-3", "DDR4"],
      ["Core i7-3930K", "LGA2011", "DDR3"],
      ["A10-5800K", "FM2", "DDR3"],
      ["Xeon E5-2670 v3", "de servidor", "DDR4"],
      ["Xeon E5-2670 v2", "de servidor", "DDR3"],
    ])
      expect([procesador(t!)!.zocalo, procesador(t!)!.ddr[0]], t).toEqual([zocalo, ddr]);
  });
  it("de una laptop solo dice qué memoria usa cuando no hay duda", () => {
    for (const [t, ddr] of [
      ["i5-3230M", "DDR3"],
      ["i5-6200U", null],
      ["i5-8250U", "DDR4"],
      ["i5-1135G7", "DDR4"],
      ["i5-1235U", null],
      ["Celeron N2840", "DDR3"],
      ["Celeron N3350", null],
      ["Celeron N4020", "DDR4"],
      ["Intel N100", null],
      ["Pentium 4405U", null],
      ["Celeron 3205U", "DDR3"],
      ["Celeron 7305", null],
      ["Ryzen 5 5500U", "DDR4"],
      ["Ryzen 5 7520U", "DDR5"],
      ["Athlon Silver 7120U", "DDR5"],
    ] as const)
      expect(pc(`laptop ${t}`).ddr, t).toBe(ddr);
    /* la placa de un Core 2 Duo pudo salir con una o con la otra */
    expect(pc("Core 2 Duo E8400")).toMatchObject({ ddr: "DDR3", memoria: "DDR2 o DDR3" });
    expect(pc("Core 2 Duo E8400, 4 GB DDR3").memoria).toBe("DDR3");
  });
  it("en una laptop, la tarjeta es la de laptop aunque no lo diga", () => {
    const l = pc("laptop Core i7-13650HX, RTX 4070, 16 GB"),
      m = pc("Core i7-13700K, RTX 4070, 16 GB");
    expect(l.gpu).toMatchObject({ nombre: "GeForce RTX 4070 de laptop", gb: 8, portatil: true });
    expect(m.gpu).toMatchObject({ nombre: "GeForce RTX 4070", gb: 12, portatil: false });
    expect(l.gpu!.nota).toBeLessThan(m.gpu!.nota - 1);
    /* también si solo lo delata el procesador, y sin repetirlo en las que ya lo son */
    expect(pc("Ryzen 7 5800H, RTX 3060").gpu?.nombre).toBe("GeForce RTX 3060 de laptop");
    expect(pc("i5-7200U, GeForce 940MX").gpu?.nombre).toBe("GeForce 940MX");
    expect(pc("i5-8250U, Radeon 530").gpu).toMatchObject({ nombre: "Radeon 530", puntos: 4.2 });
  });
  it("«integrada» es la que trae su procesador", () => {
    expect(pc("Ryzen 5 3400G, integrada, 8 GB").gpu).toMatchObject({ nombre: "Radeon integrada", marca: "AMD" });
    expect(pc("Core i5-10400, integrada, 8 GB").gpu?.nombre).toBe("Intel UHD");
    expect(pc("Core i5-10400F, integrada, 8 GB").gpu?.nombre).toBe("Integrada");
  });
  it("una ranura M2 no es un Apple M2", () => {
    expect(leerInforme("SSD M2 1TB, i5-12400F, 16 GB DDR4")).toMatchObject({ cpu: "Core i5-12400F" });
    expect(procesador("MacBook Air M2")?.nombre).toBe("Apple M2");
  });
  it("puntúa en orden: lo nuevo y caro por encima de lo viejo y barato", () => {
    const j = (t: string): number => procesador(t)!.juegos,
      g = (t: string): number => grafica(t)!.nota;
    expect(j("Ryzen 7 7800X3D")).toBeGreaterThan(j("Ryzen 5 5600"));
    expect(j("Ryzen 5 5600")).toBeGreaterThan(j("Core i5-7400"));
    expect(j("Core Ultra 7 270K Plus")).toBeGreaterThan(j("Core 5 120F"));
    expect(j("Core 5 120F")).toBeGreaterThan(j("Core i5-110"));
    /* los mismos chips con otro nombre rinden parecido */
    for (const [a, b] of [
      ["Core 9 270H", "Core i9-13900H"],
      ["Core 5 120F", "Core i5-12400F"],
      ["Core i5-110", "Core i5-10400"],
      ["Ryzen 7 170", "Ryzen 7 7735HS"],
      ["Ryzen 7 250", "Ryzen 7 8840U"],
    ])
      expect(Math.abs(j(a!) - j(b!)), a).toBeLessThan(0.8);
    expect(g("RX 9070")).toBeGreaterThan(g("RX 9070 GRE"));
    expect(g("RX 9070 GRE")).toBeGreaterThan(g("RTX 5060 Ti"));
    expect(g("RTX 4050 Laptop")).toBeGreaterThan(g("Intel Arc B390"));
    expect(g("Intel Arc B390")).toBeGreaterThan(g("Radeon 890M"));
    expect(g("RTX 4090")).toBeGreaterThan(g("RTX 4070"));
    expect(g("RTX 4070")).toBeGreaterThan(g("RTX 3060"));
    expect(g("RTX 3060")).toBeGreaterThan(g("GTX 1650"));
    expect(g("GTX 1650")).toBeGreaterThan(g("Intel UHD"));
  });
  it("la escala de tarjetas va y vuelve", () => {
    for (const n of [1, 4, 5.3, 6, 8, 9.5]) expect(nota(puntosDe(n))).toBeCloseTo(n, 1);
  });
});

// un informe como el que escribe el comando, de una PC inventada
const WINDOWS = `[Processor]

Name                      : AMD Ryzen 5 3600 6-Core Processor
NumberOfCores             : 6
NumberOfLogicalProcessors : 12

[BaseBoard]

Name         : Placa base
Manufacturer : Gigabyte Technology Co., Ltd.
Product      : B450M DS3H

[PhysicalMemory]

Name                 : Memoria física
Capacity             : 8589934592
ConfiguredClockSpeed : 3200
SMBIOSMemoryType     : 26
FormFactor           : 8

[PhysicalMemoryArray]

Name          : Matriz de memoria física
MemoryDevices : 4

[VideoController]

Name                        : Microsoft Basic Display Adapter

Name                        : NVIDIA GeForce GTX 1650
CurrentHorizontalResolution : 1920
CurrentVerticalResolution   : 1080
CurrentRefreshRate          : 60

[Battery]
[Disk]

MediaType : HDD
BusType   : SATA
Size      : 1000204886016

MediaType : SSD
BusType   : USB
Size      : 256060514304

[Video]

DriverDesc                         : NVIDIA GeForce GTX 1650
HardwareInformation.qwMemorySize   : 4294967296
`;
const DXDIAG = `------------------
System Information
------------------
     System Manufacturer: LENOVO
            System Model: 82KU
               Processor: AMD Ryzen 5 5500U with Radeon Graphics          (12 CPUs), ~2.1GHz
                  Memory: 8192MB RAM
---------------
Display Devices
---------------
           Card name: AMD Radeon(TM) Graphics
    Dedicated Memory: 485 MB
        Current Mode: 1920 x 1080 (32 bit) (60Hz)
         Output Type: Internal
------------------------
Disk & DVD/CD-ROM Drives
------------------------
      Drive: C:
 Free Space: 100.0 GB
Total Space: 237.2 GB
File System: NTFS
      Model: SAMSUNG MZVLB256HBHQ-000L2
`;
describe("lee informes", () => {
  it("el del comando de Windows, sin contar pantallas virtuales ni discos USB", () => {
    const p = leerInforme(WINDOWS)!;
    expect(p).toMatchObject({
      origen: "informe",
      portatil: false,
      cpu: "Ryzen 5 3600",
      nucleos: 6,
      hilos: 12,
      gpu: "GeForce GTX 1650",
      vram: 4,
      ram: 8,
      ddr: "DDR4",
      mts: 3200,
      modulos: [8],
      ranuras: 4,
      soldada: false,
      placa: "Gigabyte Technology B450M DS3H",
      pantalla: { ancho: 1920, alto: 1080, hz: 60 },
    });
    expect(p.discos).toEqual([{ tipo: "hdd", gb: 1000 }]);
  });
  it("distingue una laptop, una mini PC y una de mesa con UPS", () => {
    const con = (forma: number, bateria: string): Leida =>
      interpreta(
        leerInforme(
          WINDOWS.replace(/^(FormFactor +: )8$/m, `$1${forma}`)
            .replace("[Battery]", `[Battery]\n${bateria && `\nName : ${bateria}\n`}`)
            .replace("AMD Ryzen 5 3600 6-Core Processor", forma === 12 ? "Intel(R) Core(TM) i5-10400T CPU" : "$&")
            .replace(/NVIDIA GeForce GTX 1650/g, forma === 12 ? "Intel(R) UHD Graphics 630" : "$&"),
        )!,
      );
    expect(con(12, "Primary")).toMatchObject({ portatil: true, compacta: false });
    expect(con(12, "")).toMatchObject({ portatil: false, compacta: true, fija: true });
    expect(con(8, "UPS APC")).toMatchObject({ portatil: false, compacta: false, fija: false });
  });
  it("con saltos de línea de Windows, marca de orden y dos bytes por letra", () => {
    const crlf = "\ufeff" + WINDOWS.replace(/\n/g, "\r\n");
    expect(leerInforme(crlf)).toEqual(leerInforme(WINDOWS));
    expect(leerInforme([...WINDOWS].join("\u0000"))).toEqual(leerInforme(WINDOWS));
  });
  it("el archivo de dxdiag", () => {
    const p = leerInforme(DXDIAG)!,
      l = interpreta(p);
    expect(p).toMatchObject({
      portatil: true,
      cpu: "Ryzen 5 5500U",
      gpu: "Radeon integrada",
      ram: 8,
      discos: [{ tipo: "nvme", gb: 256 }],
    });
    expect(l.ddr).toBe("DDR4");
    expect(l.gpu?.integrada).toBe(true);
  });
  it("el de Linux y el de macOS", () => {
    expect(
      leerInforme(
        "Model name:   Intel(R) Core(TM) i7-8700 CPU @ 3.20GHz\nCPU(s):   12\nCore(s) per socket:  6\nSocket(s):  1\nMemTotal:  16309828 kB\n01:00.0 VGA compatible controller: NVIDIA Corporation TU106 [GeForce RTX 2060 Rev. A] (rev a1)\ndisk    1 sata   1000204886016\ndisk    0 usb   64000000000",
      ),
    ).toMatchObject({ cpu: "Core i7-8700", gpu: "GeForce RTX 2060", ram: 16, discos: [{ tipo: "hdd", gb: 1000 }] });
    expect(
      leerInforme(
        "      Model Name: MacBook Air\n      Chip: Apple M2\n      Total Number of Cores: 8\n      Memory: 16 GB",
      ),
    ).toMatchObject({ portatil: true, cpu: "Apple M2", ram: 16, soldada: true });
  });
  it("una lista escrita a mano", () => {
    expect(leerInforme("i5 10400f + gtx 1660 super + 2x8gb ram + disco duro 1tb")).toMatchObject({
      origen: "mano",
      cpu: "Core i5-10400F",
      gpu: "GeForce GTX 1660 Super",
      ram: 16,
      modulos: [8, 8],
      discos: [{ tipo: "hdd", gb: 1000 }],
    });
    expect(leerInforme("Ryzen 5 5600, RTX 3060, 16 GB DDR4, SSD 1 TB, fuente 650W")).toMatchObject({
      ram: 16,
      ddr: "DDR4",
      discos: [{ tipo: "ssd", gb: 1000 }],
      fuente: 650,
    });
  });
  it("lo que no es una PC se rechaza sin caerse", () => {
    for (const t of ["", "   ", "hola, ¿qué tal?", "[Processor]", "{}", "x".repeat(500_000), "[Disk]\n: :\n::"])
      expect(leerInforme(t)).toBeNull();
  });
  it("el comando solo lee: ni nombres, ni series, ni nada que escriba en el disco", () => {
    for (const c of Object.values(COMANDO)) {
      expect(c).not.toMatch(/serial|UserName|CSName|Invoke-|iex|curl|wget|http|Out-File|Set-Content|Remove|sudo|rm /i);
      expect(c).not.toContain("\n");
    }
  });
});

describe("lo que ve el navegador", () => {
  it("vuelve a los píxeles de verdad con cualquier escala o zoom", () => {
    expect(pixeles(1536, 864, 1.25)).toEqual([1920, 1080]);
    expect(pixeles(1920, 1080, 1.5)).toEqual([1920, 1080]);
    expect(pixeles(2560, 1440, 1)).toEqual([2560, 1440]);
    expect(pixeles(1280, 720, 1.5)).toEqual([1920, 1080]);
    expect(pixeles(1920, 1080, 2)).toEqual([3840, 2160]);
  });
  it("sabe en qué sistema está", () => {
    expect(sistema("Mozilla/5.0 (Windows NT 10.0; Win64; x64)")).toBe("Windows");
    expect(sistema("Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)")).toBe("macOS");
    expect(sistema("Mozilla/5.0 (X11; Linux x86_64)")).toBe("Linux");
    expect(sistema("Mozilla/5.0 (Linux; Android 14)")).toBeNull();
    expect(sistema("Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)")).toBeNull();
  });
  it("con lo que ve el navegador no basta para decir que conoce la PC", () => {
    const vista = { ...SIN_PC, gpu: "Radeon RX 6600", pantalla: { ancho: 1920, alto: 1080, hz: 60 } };
    expect(contada(null)).toBe(false);
    expect(contada({ ...vista, origen: "navegador" })).toBe(false);
    expect(contada({ ...vista, ram: 16 })).toBe(true);
    expect(contada({ ...vista, origen: "informe" })).toBe(true);
  });
  it("lo guardado con daños se limpia o se descarta", () => {
    expect(revive(null)).toBeNull();
    expect(revive("x")).toBeNull();
    expect(revive({})).toBeNull();
    expect(
      revive({
        cpu: "Ryzen 5 5600",
        ram: -4,
        ddr: "DDR9",
        modulos: "no",
        discos: [{ tipo: "cinta", gb: 1 }, null],
        pantalla: { ancho: 0 },
        origen: "marte",
      }),
    ).toEqual({
      ...SIN_PC,
      cpu: "Ryzen 5 5600",
      discos: [
        { tipo: null, gb: 1 },
        { tipo: null, gb: 0 },
      ],
    });
  });
});

describe("aconseja", () => {
  it("a una PC que ya sirve le dice que no gaste", () => {
    const a = aconsejar(pc("Ryzen 7 7800X3D, RTX 4080, 32 GB DDR5, nvme 2 TB"), "juegos", 5000);
    expect(a.mejoras).toEqual([]);
    expect(a.nueva).toBeNull();
    expect(a.titular).toMatch(/No gastes/);
  });
  it("para jugar, la tarjeta manda", () => {
    const a = aconsejar(pc("Ryzen 5 5600, GTX 1650, 16 GB DDR4, SSD 480 GB, fuente 450W"), "juegos", 2000);
    expect(a.mejoras.map((m) => m.parte)).toEqual(["gpu"]);
    expect(a.despues.jugar).toBeGreaterThan(a.hoy.jugar + 1);
  });
  it("para estudiar, primero el disco", () =>
    expect(ids(pc("i3-10100, 8 GB DDR4, disco duro 1 TB"), "estudio", 300)).toEqual(["yachay-m2-1"]));
  it("con poco dinero propone los cambios baratos y cuenta cuál sigue", () => {
    const a = aconsejar(pc("Ryzen 5 3600, GTX 1650, 8 GB DDR4, disco duro 1 TB"), "juegos", 700);
    expect(a.mejoras.map((m) => m.parte).sort()).toEqual(["disco", "ram"]);
    expect(a.sigue?.parte).toBe("gpu");
  });
  it("nunca se pasa del monto, ni repite una pieza", () => {
    for (const t of [
      "i5-7400, GTX 1050 Ti, 8 GB DDR4, disco duro 1 TB",
      "Ryzen 5 3600, GTX 1650, 8 GB DDR4, disco duro 1 TB, fuente 400W",
      "i5-12400F, 8 GB DDR4, SSD 240 GB",
      "FX-8350, GTX 960, 8 GB DDR3, disco duro 500 GB",
    ])
      for (const uso of ["estudio", "juegos", "crear"] as Uso[])
        for (let tope = 100; tope <= 6000; tope += 350) {
          const a = aconsejar(pc(t), uso, tope),
            L = a.mejoras.flatMap((m) => m.ids);
          expect(L.reduce((s, id) => s + producto(id).precio, 0)).toBe(a.costo);
          expect(a.costo).toBeLessThanOrEqual(tope);
          expect(new Set(L).size).toBe(L.length);
          expect(L.every(existe)).toBe(true);
          expect(a.despues.jugar).toBeGreaterThanOrEqual(a.hoy.jugar);
          expect(a.despues.trabajar).toBeGreaterThanOrEqual(a.hoy.trabajar);
        }
  });
  it("la memoria que ofrece es del tipo que usa la PC", () => {
    for (const [t, ddr] of [
      ["Ryzen 5 3600, 8 GB, SSD 480 GB", "DDR4"],
      ["Ryzen 5 7600, 8 GB, SSD 480 GB", "DDR5"],
      ["i5-12400F, 8 GB DDR5, SSD 480 GB", "DDR5"],
    ] as const)
      for (const uso of ["estudio", "juegos", "crear"] as Uso[])
        for (const id of ids(pc(t), uso, 900)) {
          const p = producto(id);
          if (p.categoria === "ram") expect(p.ddr).toBe(ddr);
        }
  });
  it("si no sabe el tipo de memoria, pregunta en vez de adivinar", () => {
    const a = aconsejar(pc("i5-12400F, 8 GB, SSD 1 TB"), "crear", 1000);
    expect(a.mejoras.some((m) => m.parte === "ram")).toBe(false);
    expect(a.aparte.join()).toMatch(/DDR4 o DDR5/);
  });
  it("con DDR3 no vende memoria que no entra", () => {
    const a = aconsejar(pc("i5-3470, 4 GB DDR3, disco duro 500 GB"), "estudio", 1000);
    expect(a.mejoras.some((m) => m.parte === "ram")).toBe(false);
    expect(a.aparte.join()).toMatch(/DDR3/);
  });
  it("a una laptop no le vende tarjeta, procesador ni memoria de escritorio", () => {
    for (const uso of ["estudio", "juegos", "crear"] as Uso[])
      for (const id of ids(pc("laptop i5-1135G7, 8 GB, disco duro 1 TB"), uso, 5000))
        expect(["disco"]).toContain(producto(id).categoria);
  });
  it("a una Mac no le vende piezas, aunque sea de mesa", () => {
    const mini: Leida = interpreta({
        ...SIN_PC,
        cpu: "Apple M2",
        ram: 8,
        portatil: false,
        discos: [{ tipo: "nvme", gb: 256 }],
      }),
      safari: Leida = interpreta({ ...SIN_PC, gpu: "Apple", ram: 8, portatil: false }),
      imac = pc(
        "      Model Name: iMac\n      Processor Name: 6-Core Intel Core i5\n      Total Number of Cores: 6\n      Memory: 8 GB\n      Chipset Model: Radeon Pro 5300",
      );
    expect(imac.portatil).toBe(false);
    for (const l of [mini, safari, imac]) {
      for (const uso of ["estudio", "juegos", "crear"] as Uso[]) {
        const a = aconsejar(l, uso, 5000);
        expect(a.mejoras).toEqual([]);
        expect(a.sigue).toBeNull();
        expect(a.aparte.join()).not.toMatch(/DDR4 o DDR5|Windows 11/);
      }
      expect(enTuPc(producto("inti-60"), l)).toBeNull();
    }
    for (const l of [mini, safari]) expect(aconsejar(l, "juegos", 5000).nueva?.porque).toMatch(/una Mac/);
    expect(aconsejar(mini, "crear", 5000).aparte.join()).toMatch(/soldada.*externo/);
    expect(aconsejar(imac, "crear", 5000).aparte.join()).toMatch(/SO-DIMM/);
  });
  it("a una laptop que no da para jugar le propone una de escritorio que alcanza", () => {
    const a = aconsejar(pc("laptop i5-1135G7, 8 GB, ssd 256 GB"), "juegos", 5000);
    expect(a.nueva?.piezas).toHaveLength(8);
    expect(a.nueva!.piezas!.reduce((s, p) => s + p.precio, 0)).toBeLessThanOrEqual(5000);
    expect(revisar(a.nueva!.piezas!).filter((c) => c.nivel === "error")).toEqual([]);
  });
  it("mide la tarjeta con la pantalla, y en una laptop cuenta con bajar la resolución", () => {
    const con = (portatil: boolean, cpu: string, gpu: string, ancho: number, alto: number): Leida =>
        interpreta({
          ...SIN_PC,
          portatil,
          cpu,
          gpu,
          ram: 16,
          ddr: "DDR5",
          discos: [{ tipo: "nvme", gb: 1000 }],
          pantalla: { ancho, alto, hz: 120 },
        }),
      tarjeta = (l: Leida): string => {
        const p = puntos(l, "juegos").find((x) => x.parte === "gpu")!;
        return `${p.estado}: ${p.texto}`;
      },
      cumple = "Para jugar, tu laptop cumple. No gastes todavía.",
      usual = con(true, "Core i7-13700H", "RTX 4060 Laptop", 2560, 1600),
      fuerte = con(true, "Core Ultra X7 358H", "Intel Arc B390", 2880, 1800),
      ligera = con(true, "Core i5-1335U", "Intel Iris Xe", 1920, 1080),
      mesa = con(false, "Ryzen 5 5600", "RTX 3060", 3840, 2160);
    expect(tarjeta(usual)).toBe("justo: En 1440p tocará bajar detalles.");
    expect(tarjeta(fuerte)).toBe("justo: En 1080p juega bajando detalles; en la resolución de tu pantalla no llega.");
    expect(tarjeta(ligera)).toBe("corto: Es la del procesador: alcanza para juegos ligeros.");
    expect(tarjeta(mesa)).toBe("corto: En 1080p juega bien; en 4K no llega.");
    expect(tarjeta(con(false, "Ryzen 5 5600", "RTX 3060", 2560, 1440))).toMatch(/^justo/);
    expect(tarjeta(con(false, "Ryzen 5 5600", "GTX 1650", 2560, 1440))).toBe(
      "corto: No llega a juegos actuales en 1440p.",
    );
    for (const l of [usual, fuerte])
      expect(aconsejar(l, "juegos", 3000)).toMatchObject({ titular: cumple, nueva: null, mejoras: [] });
    expect(aconsejar(ligera, "juegos", 3000).nueva).not.toBeNull();
    expect(aconsejar(mesa, "juegos", 6000).mejoras.map((m) => m.parte)).toEqual(["gpu"]);
  });
  it("si lo que frena a una laptop no se cambia, no le dice que empiece por ahí", () => {
    const l = interpreta({
      ...SIN_PC,
      portatil: true,
      cpu: "Core i5-1335U",
      ram: 4,
      soldada: true,
      discos: [{ tipo: "nvme", gb: 512 }],
    });
    expect(aconsejar(l, "estudio", 1000).titular).toBe("Para estudiar y trabajar, a tu laptop la frena la memoria.");
    /* hay procesadores que solo usan memoria soldada: no hace falta que el informe lo diga */
    for (const t of ["Ryzen 5 7520U", "Core Ultra 7 258V", "Snapdragon X Plus"]) {
      const a = aconsejar(pc(`laptop ${t}, 8 GB, nvme 512 GB`), "estudio", 1000);
      expect(a.titular, t).toBe("Para estudiar y trabajar, tu laptop cumple. No gastes todavía.");
      expect(a.aparte.join(), t).toMatch(/soldada: no se puede/);
    }
    expect(aconsejar(pc("laptop i5-1235U, 8 GB, nvme 512 GB"), "estudio", 1000).aparte.join()).toMatch(/SO-DIMM/);
  });
  it("a una mini PC o una todo en uno no le vende lo que no le entra", () => {
    const mesa = (t: string): Leida => interpreta({ ...leerInforme(t)!, portatil: false });
    for (const t of [
      "Ryzen 7 7735HS, 16 GB, nvme 512 GB",
      "Intel N100, 8 GB, ssd 256 GB",
      "Core i7-1165G7, 8 GB, hdd 1 TB",
    ]) {
      const l = mesa(t),
        a = aconsejar(l, "juegos", 4000);
      expect([l.portatil, l.compacta, l.fija], t).toEqual([false, true, true]);
      expect(
        a.mejoras.map((m) => m.parte).filter((x) => x !== "disco"),
        t,
      ).toEqual([]);
      expect(a.nueva?.porque, t).toMatch(/mini PC.*no entra una tarjeta/);
      expect(`${a.titular} ${a.aparte.join()} ${a.mejoras.flatMap((m) => m.ojo).join()}`, t).not.toMatch(/tu laptop/i);
    }
    expect(aconsejar(mesa("Intel N100, 8 GB"), "estudio", 900).aparte.join()).toMatch(
      /casi siempre usan memoria SO-DIMM/,
    );
    /* con una tarjeta de escritorio puesta ya no es compacta, y las de siempre tampoco */
    for (const t of ["Core i7-11800H, RTX 3060, 16 GB", "Ryzen 5 5600G, 8 GB DDR4", "i3-10105, 8 GB"])
      expect(mesa(t).compacta, t).toBe(false);
    /* con memoria de laptop, la de escritorio no entra aunque sea la misma DDR */
    expect(
      enTuPc(producto("yachay-d4-16"), interpreta({ ...leerInforme("i5-12400F, RTX 3060, 8 GB DDR4")!, sodimm: true })),
    ).toMatchObject({ bien: false });
    /* lo escrito también cuenta */
    expect(pc("mini PC Ryzen 5 5600H, 16 GB")).toMatchObject({ portatil: false, compacta: true });
    expect(pc("todo en uno i5-12400T, 8 GB")).toMatchObject({ portatil: false, compacta: true });
    /* una tarjeta que solo existió en laptops, con un procesador de mesa: es una todo en uno */
    expect(pc("Core i5-7400T, GeForce 930MX, 8 GB")).toMatchObject({ portatil: false, compacta: true });
  });
  it("a una laptop con disco de platos le ofrece el que entra en su lugar", () => {
    for (const t of ["laptop Celeron N4020, 4 GB, disco duro 500 GB", "laptop i5-8250U, 8 GB, disco duro 1 TB"]) {
      const m = aconsejar(pc(t), "estudio", 600).mejoras.find((x) => x.parte === "disco")!;
      expect(m.ids, t).toEqual(["yachay-sata"]);
      expect(m.ojo.join(), t).toMatch(/lugar de tu disco.*M\.2 libre/);
    }
    expect(ids(pc("i5-12400F, 16 GB DDR4, disco duro 1 TB"), "estudio", 600)).toEqual(["yachay-m2-1"]);
  });
  it("un procesador nuevo va con una placa y una memoria que le sirven", () => {
    let vistos = 0;
    for (const t of [
      "i5-7400, RTX 3060, 16 GB DDR4, nvme 1 TB",
      "Ryzen 3 3200G, RTX 3060, 8 GB DDR4, nvme 1 TB",
      "FX-8350, RTX 3060, 8 GB DDR3, nvme 1 TB",
    ])
      for (const uso of ["juegos", "crear"] as Uso[])
        for (const m of aconsejar(pc(t), uso, 2200).mejoras.filter((x) => x.parte === "cpu")) {
          vistos++;
          const L = m.ids.map(producto);
          expect(L.some((p) => p.categoria === "placa")).toBe(true);
          expect(revisar(L).filter((c) => c.nivel === "error")).toEqual([]);
        }
    expect(vistos).toBeGreaterThan(0);
  });
  it("si la fuente no alcanza, suma una que sí", () => {
    const m = aconsejar(pc("Ryzen 5 5600, GTX 1650, 16 GB DDR4, nvme 1 TB, fuente 300W"), "juegos", 3000).mejoras.find(
        (x) => x.parte === "gpu",
      )!,
      f = m.ids.map(producto).find((p) => p.categoria === "fuente");
    expect(f).toBeDefined();
    expect(f!.categoria === "fuente" && f!.vatios).toBeGreaterThanOrEqual(vatiosPara(76, 150));
  });
  it("ningún plan deja la PC sin imagen, sin fuente ni fuera del presupuesto", () => {
    const EQUIPOS = [
      "Core i3-2100, 4 GB, disco duro 500 GB",
      "Core i3-6100, 8 GB DDR4, ssd 240 GB",
      "Core i5-7400, GTX 1050 Ti, 16 GB DDR4, ssd 480 GB, fuente 450W",
      "Core i3-6100, GTX 1660, 16 GB DDR4, ssd 480 GB, fuente 300W",
      "Core i5-9400F, RTX 3080, 32 GB DDR4, nvme 1 TB, fuente 500W",
      "Core 2 Duo E8400, 4 GB, disco duro 320 GB",
      "Athlon II X2 250, GT 610, 4 GB, disco duro 500 GB",
      "Ryzen 3 2200G, 8 GB DDR4, ssd 240 GB, fuente 400W",
      "Ryzen 5 2600, GTX 1060, 16 GB DDR4, ssd 480 GB, fuente 500W",
      "Core i3-12100, 16 GB DDR4, nvme 512 GB, fuente 300W",
      "Core i3-12100F, GTX 1650, 16 GB DDR4, nvme 512 GB, fuente 400W",
      "Pentium G7400, 8 GB DDR4, ssd 240 GB",
    ];
    let conCpu = 0,
      conDos = 0;
    for (const t of EQUIPOS)
      for (const alto of [1080, 1440, 2160])
        for (const uso of ["estudio", "juegos", "crear"] as Uso[])
          for (let tope = 300; tope <= 9000; tope += 300) {
            const leida = leerInforme(t)!,
              l = interpreta({ ...leida, pantalla: { ancho: Math.round((alto * 16) / 9), alto, hz: 60 } }),
              a = aconsejar(l, uso, tope),
              de = `${t} · ${uso} · ${tope} · ${alto}`,
              L = a.mejoras.flatMap((m) => m.ids).map(producto),
              cpu = L.find((p) => p.categoria === "cpu"),
              gpu = L.find((p) => p.categoria === "gpu"),
              fuentes = L.filter((p) => p.categoria === "fuente"),
              propia = !!l.gpu && !l.gpu.integrada,
              dicho = a.mejoras.flatMap((m) => m.ojo).join(" ");
            expect(
              L.reduce((s, p) => s + p.precio, 0),
              de,
            ).toBe(a.costo);
            expect(a.costo, de).toBeLessThanOrEqual(tope);
            expect(new Set(L).size, de).toBe(L.length);
            expect(fuentes.length, de).toBeLessThan(2);
            if (cpu) {
              conCpu++;
              expect(cpu.video || propia || !!gpu, de).toBe(true);
              if (gpu || !propia) expect(dicho, de).not.toMatch(/tu tarjeta/);
              if (fuentes.length) expect(dicho, de).not.toMatch(/quedan[^.]*tu fuente/);
            }
            if (cpu && gpu) {
              conDos++;
              expect(gpu.rinde[0], de).toBeLessThanOrEqual(cpu.rinde[0] + 3.2);
              expect(dicho, de).not.toMatch(/la frenará/);
            }
            const vatios = fuentes[0]?.vatios ?? leida.fuente;
            if (vatios && gpu && gpu.vatios > 75)
              expect(vatios, de).toBeGreaterThanOrEqual(vatiosPara(cpu?.vatios ?? l.cpu!.vatios, gpu.vatios));
          }
    expect(Math.min(conCpu, conDos)).toBeGreaterThan(50);
  });
  it("si también cambia el procesador, la tarjeta se elige para el nuevo", () => {
    const plan = (alto: number, tope: number): string[] =>
      ids(
        interpreta({
          ...leerInforme("Core i5-7400, GTX 1050 Ti, 16 GB DDR4, ssd 480 GB, fuente 450W")!,
          pantalla: { ancho: Math.round((alto * 16) / 9), alto, hz: 60 },
        }),
        "juegos",
        tope,
      );
    expect(plan(1080, 6000)).toContain("inti-60");
    expect(plan(1440, 6000)).toEqual(expect.arrayContaining(["inti-70", "qori-650"]));
    /* si solo alcanza para la tarjeta, la que su procesador puede seguir */
    expect(plan(1080, 1500)).toEqual(["inti-50"]);
  });
  it("con una placa que sigue vigente no manda a comprar otra PC", () => {
    for (const t of ["Core i3-12100, 16 GB DDR4", "Pentium G7400, 8 GB DDR4", "Ryzen 5 7600, 16 GB DDR5"])
      for (const uso of ["estudio", "juegos", "crear"] as Uso[])
        expect(aconsejar(pc(`${t}, nvme 512 GB`), uso, 6000).nueva, `${t} ${uso}`).toBeNull();
  });
  it("para estudiar, separa a las que cumplen de las que ya no", () => {
    const estado = (t: string): string => puntos(pc(`${t}, 8 GB, ssd 480 GB`), "estudio")[0]!.estado;
    for (const t of ["Celeron N4020", "Celeron N4500", "Celeron 847", "i3-6006U", "i5-4210U", "A9-9425", "AMD 3020e"])
      expect(estado(t), t).toBe("corto");
    for (const t of ["i5-7200U", "i3-1005G1", "i3-10110U", "Ryzen 3 3250U", "Athlon Silver 3050U", "Intel N100"])
      expect(estado(t), t).toBe("justo");
    for (const t of ["i3-1115G4", "i5-8250U", "i5-1135G7", "i3-1215U", "Ryzen 5 3500U", "Ryzen 5 4500U", "i5-6500"])
      expect(estado(t), t).toBe("bien");
  });
  it("Windows 11: avisa solo a los que se quedaron fuera", () => {
    for (const t of [
      "Core i5-7400",
      "Core i5-3470",
      "Core i7-7500U",
      "Core m3-7Y30",
      "Core 2 Duo E8400",
      "Pentium G4560",
      "Celeron N3350",
      "Celeron B820",
      "FX-8350",
      "A8-7410",
      "E1-7010",
      "Athlon 200GE",
      "Athlon II X2 250",
      "Ryzen 5 1600",
      "Ryzen 3 2200G",
    ])
      expect(sinWindows11(procesador(t)!), t).toBe(true);
    for (const t of [
      "Core i5-8400",
      "Core i5-8250U",
      "Core i5-12400F",
      "Ryzen 5 3600",
      "Ryzen 5 2600",
      "Ryzen 3 3200G",
      "Core i7-7820HQ",
      "Core m3-8100Y",
      "Pentium G5400",
      "Celeron N4020",
      "Celeron 3867U",
      "Pentium 7505",
      "Intel N100",
      "Athlon 3000G",
      "AMD 3020e",
    ])
      expect(sinWindows11(procesador(t)!), t).toBe(false);
  });
  it("sin datos no opina", () => {
    const a = aconsejar(interpreta(SIN_PC), "juegos", 2000);
    expect(a.puntos).toEqual([]);
    expect(a.mejoras).toEqual([]);
    expect(a.titular).toBe("");
  });
  it("las piezas que recomienda siguen a la venta", () => expect(PRODUCTOS.length).toBeGreaterThan(20));
});

describe("las piezas de la tienda frente a la tuya", () => {
  it("solo nombra piezas que existen, y las reconoce", () => {
    for (const [id, real] of Object.entries(PARECE)) {
      expect(existe(id), id).toBe(true);
      const p = producto(id);
      if (p.categoria === "cpu") {
        const c = procesador(real);
        expect(c, real).not.toBeNull();
        expect(c!.zocalo, real).toBe(p.zocalo);
        expect(c!.nucleos, real).toBe(p.nucleos);
      }
      if (p.categoria === "gpu") expect(grafica(real), real).not.toBeNull();
    }
    for (const p of PRODUCTOS)
      if (["cpu", "gpu", "placa"].includes(p.categoria)) expect(PARECE[p.id], p.id).toBeTruthy();
  });
  it("dice si entra y si se nota", () => {
    const l = interpreta({
        ...SIN_PC,
        cpu: "Intel Core i5-12400F",
        gpu: "GTX 1650",
        ram: 16,
        ddr: "DDR4",
        portatil: false,
        origen: "mano",
      }),
      t = (id: string) => enTuPc(producto(id), l);
    expect(t("puma-7")).toMatchObject({ bien: true });
    expect(t("kuntur-9")).toMatchObject({ bien: false });
    expect(t("kuntur-9")!.texto).toContain("LGA1700");
    expect(t("inti-70")!.texto).toMatch(/^Rinde /);
    expect(t("inti-70")!.bien).toBe(true);
    expect(t("yachay-d4-32")!.bien).toBe(true);
    expect(t("yachay-d5-32")!.bien).toBe(false);
    expect(t("pacha-b76m")!.bien).toBe(true);
    expect(t("pacha-b65m")!.bien).toBe(false);
    expect(t("rumi-m")).toBeNull();
    /* un procesador sin gráficos en una PC sin tarjeta: entra, pero no se vería nada */
    const sin = interpreta(leerInforme("Pentium G7400, 8 GB DDR4")!);
    expect(enTuPc(producto("puma-3"), sin)).toMatchObject({ bien: false, texto: expect.stringMatching(/sin imagen/) });
    expect(enTuPc(producto("puma-7"), sin)).toMatchObject({ bien: true });
  });
  it("en una portátil no propone piezas sueltas", () => {
    const l = interpreta({
      ...SIN_PC,
      cpu: "11th Gen Intel(R) Core(TM) i5-1135G7 @ 2.40GHz",
      portatil: true,
      origen: "informe",
    });
    for (const p of PRODUCTOS) expect(enTuPc(p, l)).toBeNull();
  });
});
