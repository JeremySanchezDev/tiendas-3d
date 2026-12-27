import {
  CATEGORIAS,
  type Categoria,
  type De,
  esDe,
  miles,
  ORDEN,
  type Producto,
  producto,
  PRODUCTOS,
} from "./productos";

/** error: no entra o no enciende. aviso: funciona, pero conviene saberlo. */
export interface Choque {
  nivel: "error" | "aviso";
  regla: Regla;
  /** piezas que chocan entre sí */ piezas: string[];
  texto: string;
  arreglo: string;
}
export type Regla =
  | "zocalo"
  | "memoria"
  | "ranuras"
  | "velocidad"
  | "tamano"
  | "largo"
  | "alto"
  | "radiador"
  | "anclaje"
  | "calor"
  | "fuente"
  | "potencia"
  | "margen"
  | "m2"
  | "sata"
  | "bahias"
  | "imagen";
/** Lo que chocan dos piezas, comprobado al armar: así la mesa y el estante dicen siempre lo mismo. */
/** «placa madre, memoria y fuente» */
export const enLista = (L: readonly string[]): string =>
  L.length < 2 ? (L[0] ?? "") : `${L.slice(0, -1).join(", ")} y ${L.at(-1)}`;
export const una = <C extends Categoria>(L: readonly Producto[], c: C): De<C> | undefined =>
  L.find((p) => esDe(p, c)) as De<C> | undefined;
export const todas = <C extends Categoria>(L: readonly Producto[], c: C): De<C>[] =>
  L.filter((p) => esDe(p, c)) as De<C>[];
const suma = <T>(L: readonly T[], f: (x: T) => number): number => L.reduce((s, x) => s + f(x), 0);
const yo = (L: string[]): string => (L.length < 2 ? (L[0] ?? "") : `${L.slice(0, -1).join(", ")} o ${L.at(-1)}`);

/** Vatios que puede llegar a pedir el equipo en un pico. */
export function consumo(L: readonly Producto[]): number {
  const c = una(L, "cpu"),
    g = una(L, "gpu");
  return c || g
    ? Math.round(
        (c ? c.vatios * 1.35 : 0) +
          (g ? g.vatios * 1.1 : 0) +
          40 +
          suma(todas(L, "disco"), () => 5) +
          suma(todas(L, "ram"), (r) => r.modulos * 3),
      )
    : 0;
}

/** Compara todo con todo y dice qué no encaja, en palabras de quien va a armarla. */
export function revisar(L: readonly Producto[]): Choque[] {
  const S: Choque[] = [],
    cpu = una(L, "cpu"),
    placa = una(L, "placa"),
    gab = una(L, "gabinete"),
    frio = una(L, "frio"),
    gpu = una(L, "gpu"),
    fuente = una(L, "fuente"),
    ram = todas(L, "ram"),
    m2 = todas(L, "disco").filter((d) => d.tipo === "M.2"),
    sata = todas(L, "disco").filter((d) => d.tipo === "SATA");
  const pon = (nivel: Choque["nivel"], regla: Regla, piezas: Producto[], texto: string, arreglo: string): void =>
    void S.push({ nivel, regla, piezas: piezas.map((p) => p.id), texto, arreglo });
  if (cpu && placa && cpu.zocalo !== placa.zocalo)
    pon(
      "error",
      "zocalo",
      [cpu, placa],
      `${cpu.nombre} usa el zócalo ${cpu.zocalo} y ${placa.nombre} tiene el ${placa.zocalo}.`,
      `Elige una placa ${cpu.zocalo} o un procesador ${placa.zocalo}.`,
    );
  if (placa) {
    const otra = ram.filter((r) => r.ddr !== placa.ddr);
    if (otra.length)
      pon(
        "error",
        "memoria",
        [...otra, placa],
        `La memoria es ${otra[0]!.ddr} y ${placa.nombre} solo recibe ${placa.ddr}.`,
        `Cambia a una memoria ${placa.ddr}.`,
      );
    const n = suma(ram, (r) => r.modulos);
    if (n > placa.ranuras)
      pon(
        "error",
        "ranuras",
        [...ram, placa],
        `Son ${n} módulos de memoria y ${placa.nombre} tiene ${placa.ranuras} ranuras.`,
        "Elige un juego con menos módulos o una placa con más ranuras.",
      );
    const lenta = ram.find((r) => r.ddr === placa.ddr && r.mts > placa.tope);
    if (lenta)
      pon(
        "aviso",
        "velocidad",
        [lenta, placa],
        `La memoria llega a ${miles(lenta.mts)} MT/s y la placa a ${miles(placa.tope)}: trabajará a la velocidad de la placa.`,
        "Funciona bien; solo pagas por una velocidad que no usarás.",
      );
    if (m2.length > placa.m2)
      pon(
        "error",
        "m2",
        [...m2, placa],
        `Son ${m2.length} discos M.2 y ${placa.nombre} tiene ${placa.m2 === 1 ? "una sola ranura" : `${placa.m2} ranuras`}.`,
        "Cambia uno por un disco SATA o elige otra placa.",
      );
    if (sata.length > placa.sata)
      pon(
        "error",
        "sata",
        [...sata, placa],
        `Son ${sata.length} discos SATA y ${placa.nombre} tiene ${placa.sata} conexiones.`,
        "Quita un disco o elige otra placa.",
      );
  }
  if (gab) {
    if (placa && !gab.placas.includes(placa.formato))
      pon(
        "error",
        "tamano",
        [placa, gab],
        `${placa.nombre} es ${placa.formato} y ${gab.nombre} recibe ${yo(gab.placas)}.`,
        `Busca un gabinete para placas ${placa.formato} o una placa más pequeña.`,
      );
    if (gpu && gpu.largo > gab.largoGpu)
      pon(
        "error",
        "largo",
        [gpu, gab],
        `${gpu.nombre} mide ${gpu.largo} mm y en ${gab.nombre} caben ${gab.largoGpu}.`,
        "Elige una tarjeta más corta o un gabinete más grande.",
      );
    if (frio?.tipo === "aire" && frio.alto > gab.altoFrio)
      pon(
        "error",
        "alto",
        [frio, gab],
        `${frio.nombre} mide ${frio.alto} mm de alto y en ${gab.nombre} caben ${gab.altoFrio}: el costado no cerraría.`,
        "Elige un disipador más bajo o un gabinete más ancho.",
      );
    if (frio?.radiador && !gab.radiadores.includes(frio.radiador))
      pon(
        "error",
        "radiador",
        [frio, gab],
        `${gab.nombre} no tiene dónde poner un radiador de ${frio.radiador} mm.`,
        "Elige un disipador de aire o un gabinete más grande.",
      );
    if (fuente && fuente.formato !== gab.fuente) {
      if (gab.fuente === "SFX")
        pon(
          "error",
          "fuente",
          [fuente, gab],
          `${gab.nombre} usa fuentes SFX y ${fuente.nombre} es ATX, más grande.`,
          "Elige una fuente SFX.",
        );
      else
        pon(
          "aviso",
          "fuente",
          [fuente, gab],
          `${fuente.nombre} es más pequeña que el hueco de ${gab.nombre}.`,
          "Entra con la placa adaptadora que trae en la caja.",
        );
    }
    if (sata.length > gab.bahias)
      pon(
        "error",
        "bahias",
        [...sata, gab],
        `Son ${sata.length} discos SATA y ${gab.nombre} tiene ${gab.bahias === 1 ? "un solo espacio" : `${gab.bahias} espacios`}.`,
        "Quita un disco o elige un gabinete más grande.",
      );
  }
  if (frio) {
    const z = cpu?.zocalo ?? placa?.zocalo;
    if (z && !frio.zocalos.includes(z))
      pon(
        "error",
        "anclaje",
        [frio, ...(cpu ? [cpu] : [placa!])],
        `${frio.nombre} se ancla en ${frio.zocalos.join(" y ")}, no en ${z}.`,
        `Elige un disipador que sirva para ${z}.`,
      );
    if (cpu && cpu.vatios > frio.capacidad)
      pon(
        "aviso",
        "calor",
        [frio, cpu],
        `${cpu.nombre} da ${cpu.vatios} W de calor y ${frio.nombre} saca ${frio.capacidad}: bajará su velocidad para no calentarse.`,
        "Elige un disipador con más capacidad.",
      );
  }
  if (fuente) {
    const w = consumo(L);
    if (w > fuente.vatios)
      pon(
        "error",
        "potencia",
        [fuente, ...[gpu ?? cpu!]],
        `El equipo puede pedir ${w} W y ${fuente.nombre} da ${fuente.vatios}.`,
        "Elige una fuente con más potencia.",
      );
    else if (w * 1.25 > fuente.vatios)
      pon(
        "aviso",
        "margen",
        [fuente, ...[gpu ?? cpu!]],
        `El equipo puede pedir ${w} W: a ${fuente.nombre} le queda poco margen.`,
        "Una fuente más grande trabaja fresca y dura más.",
      );
  }
  if (cpu && !cpu.video && !gpu)
    pon(
      "aviso",
      "imagen",
      [cpu],
      `${cpu.nombre} no trae gráficos: sin tarjeta no habrá imagen.`,
      "Suma una tarjeta gráfica o elige un procesador con gráficos.",
    );
  return S.sort((a, b) => Number(b.nivel === "error") - Number(a.nivel === "error"));
}

/** Cómo quedaría el equipo al sumar esta pieza: las de su tipo que ya no caben ceden su lugar. */
export function sumar(L: readonly Producto[], p: Producto): Producto[] {
  let sobran = L.filter((x) => x.categoria === p.categoria).length - CATEGORIAS[p.categoria].tope + 1;
  return [...L.filter((x) => x.categoria !== p.categoria || sobran-- <= 0), p];
}
/** Lo que choca con esta pieza si se suma a las que ya hay. */
export function encaja(p: Producto, L: readonly Producto[]): Choque[] {
  const M = sumar(L, p);
  return revisar(M).filter((c) => c.piezas.includes(p.id));
}

/** Las piezas que irían a una sola computadora: de cada tipo, las últimas que se eligieron. */
export const paraArmar = (L: readonly { id: string; n: number }[]): Producto[] =>
  L.reduce<Producto[]>((E, l) => {
    const p = producto(l.id);
    for (let i = 0; i < Math.min(l.n, CATEGORIAS[p.categoria].tope); i++) E = sumar(E, p);
    return E;
  }, []);
/** El motivo en dos o tres palabras, para las fichas pequeñas. */
export const BREVE: Record<Regla, string> = {
  zocalo: "zócalo distinto",
  memoria: "otro tipo de memoria",
  ranuras: "faltan ranuras de memoria",
  velocidad: "irá más lenta",
  tamano: "la placa no cabe",
  largo: "la tarjeta no cabe",
  alto: "disipador muy alto",
  radiador: "sin lugar para el radiador",
  anclaje: "no se ancla en tu zócalo",
  calor: "poca refrigeración",
  fuente: "fuente de otro tamaño",
  potencia: "faltan vatios",
  margen: "poco margen de vatios",
  m2: "falta una ranura M.2",
  sata: "faltan conexiones SATA",
  bahias: "sin espacio para el disco",
  imagen: "necesita tarjeta gráfica",
};

/** Sin esto no enciende. La tarjeta solo hace falta si el procesador no da imagen. */
export function faltan(L: readonly Producto[]): Categoria[] {
  const cpu = una(L, "cpu");
  return ORDEN.filter((c) => !una(L, c) && (c !== "gpu" || (!!cpu && !cpu.video)));
}

export type Uso = "estudio" | "juegos" | "crear";
export const USOS: Record<Uso, { nombre: string; detalle: string }> = {
  estudio: { nombre: "Estudio y oficina", detalle: "Documentos, clases, navegar" },
  juegos: { nombre: "Jugar", detalle: "Juegos actuales, buena imagen" },
  crear: { nombre: "Diseño y video", detalle: "Editar, 3D, programar" },
};
/** Peso de cada parte según para qué será. */
const PESA: Record<Uso, Partial<Record<Categoria, number>>> = {
  estudio: { cpu: 3, ram: 2, disco: 2, placa: 0.5, frio: 0.5, gabinete: 0.6, fuente: 0.3 },
  juegos: { gpu: 6, cpu: 3, ram: 1.6, disco: 1, placa: 0.4, frio: 0.5, gabinete: 0.5, fuente: 0.3 },
  crear: { cpu: 4.2, gpu: 3.2, ram: 3, disco: 1.6, placa: 0.6, frio: 0.6, gabinete: 0.5, fuente: 0.3 },
};
export const costo = (L: readonly Producto[]): number => suma(L, (p) => p.precio);
/** El equipo completo que más rinde sin pasar del presupuesto y sin ningún choque ni aviso. null si no alcanza para ninguno. */
export function sugerir(uso: Uso, tope: number): Producto[] | null {
  const k = uso === "crear" ? 1 : 0,
    val = (p: Producto): number => (PESA[uso][p.categoria] ?? 0) * p.rinde[k],
    de = <C extends Categoria>(c: C): De<C>[] => PRODUCTOS.filter((p) => esDe(p, c)) as De<C>[];
  let mejor: Producto[] | null = null,
    nota = -1,
    gasto = 0;
  const barato = (c: Categoria): number => Math.min(...de(c).map((p) => p.precio)),
    resto = (cs: Categoria[]): number => suma(cs, barato);
  for (const cpu of de("cpu"))
    for (const placa of de("placa")) {
      if (
        cpu.zocalo !== placa.zocalo ||
        cpu.precio + placa.precio + resto(["ram", "frio", "disco", "fuente", "gabinete"]) > tope
      )
        continue;
      for (const gpu of [null, ...de("gpu")]) {
        if (!gpu && (!cpu.video || uso === "juegos")) continue;
        if (gpu && uso === "estudio" && cpu.video) continue;
        const b1 = [cpu, placa, ...(gpu ? [gpu] : [])],
          c1 = costo(b1);
        if (c1 + resto(["ram", "frio", "disco", "fuente", "gabinete"]) > tope) continue;
        for (const gab of de("gabinete")) {
          if (!gab.placas.includes(placa.formato) || (gpu && gpu.largo > gab.largoGpu)) continue;
          for (const ram of de("ram")) {
            if (ram.ddr !== placa.ddr || ram.modulos > placa.ranuras) continue;
            for (const frio of de("frio"))
              for (const disco of de("disco")) {
                if (disco.tipo === "SATA") continue;
                const b2 = [...b1, gab, ram, frio, disco],
                  c2 = c1 + gab.precio + ram.precio + frio.precio + disco.precio;
                if (c2 + barato("fuente") > tope) continue;
                for (const fuente of de("fuente")) {
                  const c = c2 + fuente.precio;
                  if (c > tope) continue;
                  const L: Producto[] = [...b2, fuente],
                    n = suma(L, val);
                  if (n < nota - 1e-9 || (Math.abs(n - nota) < 1e-9 && c >= gasto) || revisar(L).length) continue;
                  mejor = L;
                  nota = n;
                  gasto = c;
                }
              }
          }
        }
      }
    }
  return mejor && mejor.sort((a, b) => ORDEN.indexOf(a.categoria) - ORDEN.indexOf(b.categoria));
}
