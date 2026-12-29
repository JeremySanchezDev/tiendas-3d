import type { Obstaculo } from "@motor/choques";
import { circ, rect } from "@motor/choques";
import type { Mirador } from "@motor/encuadre";
import type { IdNota } from "./notas";
import crudo from "./plano.json";
import medidasCrudas from "./medidas.json";
export interface Mesa {
  id: string;
  x: number;
  z: number;
  ancho: number;
  fondo: number;
  alto: number;
  frentes: string[];
  /** grosor de la tela que la cubre */ manta?: number;
}
export interface Puesto {
  producto: string;
  mesa: string;
  dx: number;
  ancho: number;
  nx: number;
  nz: number;
  sx: number;
  sz: number;
}
export interface Adorno {
  planta: string;
  x: number;
  z: number;
  escala: number;
  giro: number;
  var: number;
  y?: number;
  /** inclinación hacia su izquierda, en radianes */ vuelco?: number;
}
/** Terrazas de piedra al fondo. El bancal es el pedazo de tierra que se trabaja. */
export interface Andenes {
  z: number;
  muro: number;
  fondo: number;
  gradas: { x: number; alto: number }[];
  bancal: { x0: number; x1: number; z: number; y: number };
  escalones: number[];
  /** lo que queda sin sembrar a cada lado de un escalón */ libre: number;
}
/** Canal tallado en una sola roca, con quiebres en ángulo recto: del caño a la poza. */
export interface Canal {
  x0: number;
  x1: number;
  z0: number;
  z1: number;
  alto: number;
  ancho: number;
  suelo: number;
  /** altura del agua */ agua: number;
  cano: [number, number, number];
  /** centro y medio lado */ poza: [number, number, number];
  camino: [number, number][];
}
export interface Hilera {
  planta: string;
  x: number;
  z0: number;
  z1: number;
  paso: number;
  escala: number;
  grada: number;
}
export interface Medida {
  radio: number;
  maceta: number;
  alto: number;
  bajo: number;
  copa: number;
}
export const plano = crudo as unknown as {
  sala: {
    x0: number;
    x1: number;
    z0: number;
    z1: number;
    zocalo: number;
    alero: number;
    cumbrera: number;
    tramo: number;
    puerta: number;
  };
  inicio: { x: number; z: number; giro: number };
  sol: [number, number, number];
  mesas: Mesa[];
  puestos: Puesto[];
  caja: { x: number; z: number; ancho: number; fondo: number; alto: number };
  trasplante: { x: number; z: number; ancho: number; fondo: number; alto: number };
  jardin: { x0: number; x1: number; z0: number; z1: number; alto: number };
  andenes: Andenes;
  canal: Canal;
  cultivos: Hilera[];
  ristra: { x0: number; x1: number; y: number; z: number; paso: number };
  macetones: { x: number; z: number; radio: number }[];
  colgantes: { x: number; z: number; y: number; planta: string }[];
  carteles: {
    zona: string;
    x: number;
    y: number;
    z: number;
    mira: string;
    /** metros; 1.16 si no se dice */ ancho?: number;
  }[];
  decoracion: Adorno[];
  sueltas: { x: number; y: number; z: number; var: number }[];
};
export const medidas = medidasCrudas as {
  escalaLuz: number;
  rotulos: { productos: string[]; zonas: string[] };
  /** altura del pie de cada adorno de `plano.decoracion` */ plantado: number[];
  plantas: Record<string, Medida>;
};
export const altoCm = (id: string): number => Math.round(medidas.plantas[id]!.alto * 100);
export const mesaDe = (id: string): Mesa => plano.mesas.find((m) => m.id === id)!;

/** Una maceta concreta sobre su mesa. */
export interface Unidad {
  id: number;
  producto: string;
  variante: 1 | 2;
  x: number;
  y: number;
  z: number;
  giro: number;
  mesa: Mesa;
  puesto: Puesto;
}
export function unidades(): Unidad[] {
  let s = 41;
  const azar = (): number => (s = (s * 16807) % 2147483647) / 2147483647;
  const sal: Unidad[] = [];
  for (const p of plano.puestos) {
    const m = mesaDe(p.mesa),
      recto = p.producto === "sustrato";
    for (let j = 0; j < p.nz; j++)
      for (let i = 0; i < p.nx; i++)
        sal.push({
          id: sal.length,
          producto: p.producto,
          variante: (1 + ((i + j) % 2)) as 1 | 2,
          x: m.x + p.dx + (i - (p.nx - 1) / 2) * p.sx + (recto ? 0 : (azar() - 0.5) * 0.016),
          y: m.alto + (m.manta ?? 0),
          z: m.z + (j - (p.nz - 1) / 2) * p.sz + (recto ? 0 : (azar() - 0.5) * 0.016),
          giro: recto
            ? (azar() - 0.5) * 0.16 + (m.frentes[0] === "n" ? Math.PI : 0)
            : p.producto === "regadera"
              ? -1.9 + azar() * 0.7
              : azar() * Math.PI * 2,
          mesa: m,
          puesto: p,
        });
  }
  return sal;
}
/** Una mata de los andenes o una mazorca colgada. */
export interface Suelta {
  planta: string;
  variante: number;
  x: number;
  y: number;
  z: number;
  giro: number;
  escala: number;
  vuelco: number;
}
/** Lo sembrado en los andenes. Es la misma cuenta que hace arte/vivero/entorno.py: así las sombras horneadas caen donde está cada mata. */
export function siembra(): Suelta[] {
  let s = 97;
  const azar = (): number => (s = (s * 16807) % 2147483647) / 2147483647;
  const L: Suelta[] = [];
  for (const c of plano.cultivos) {
    const n = Math.round((c.z1 - c.z0) / c.paso) + 1,
      y = plano.andenes.gradas[c.grada]!.alto - 0.05;
    for (let i = 0; i < n; i++) {
      const variante = 1 + Math.floor(azar() * 2),
        x = c.x + (azar() - 0.5) * 0.07,
        z = c.z0 + (i * (c.z1 - c.z0)) / (n - 1) + (azar() - 0.5) * 0.08,
        giro = azar() * 6.2832;
      L.push({ planta: c.planta, variante, x, y, z, giro, escala: c.escala * (0.88 + 0.24 * azar()), vuelco: 0 });
    }
  }
  const { escalones, libre } = plano.andenes; // junto a los escalones no se siembra: por ahí se sube
  return L.filter((q) => escalones.every((e) => Math.abs(q.z - e) > libre));
}
/** Mazorcas y ajíes que se secan colgados sobre el puesto. */
export function ristra(): Suelta[] {
  const q = plano.ristra,
    n = Math.round((q.x1 - q.x0) / q.paso) + 1;
  return Array.from({ length: n }, (_, i) => {
    const aji = i % 4 === 1 || i % 4 === 2;
    return {
      planta: aji ? "aji_cosecha" : "mazorca",
      variante: 1 + (i % 2),
      x: q.x0 + i * q.paso,
      y: q.y - (aji ? 0.2 : 0.23) - 0.02 * ((i * 7) % 3),
      z: q.z,
      giro: i * 2.4,
      escala: aji ? 1.25 : 1,
      vuelco: -Math.PI / 2,
    };
  });
}
/** El caballito de totora, de pie contra el muro. */
export const CABALLITO = plano.decoracion.find((d) => d.planta === "caballito")!;
/** Lo que no se puede atravesar al caminar. Las mesas cuentan con su bordillo. */
export function obstaculos(): Obstaculo[] {
  const p = plano,
    c = p.caja,
    t = p.trasplante,
    j = p.jardin,
    a = p.andenes,
    ax = a.gradas[0]!.x - 0.04,
    k = p.canal;
  return [
    ...p.mesas.map((m) => rect(m.x, m.z, m.ancho + 0.16, m.fondo + 0.14)),
    rect(c.x, c.z, c.ancho + 0.12, c.fondo + 0.12),
    rect(t.x, t.z, t.ancho + 0.02, t.fondo + 0.02),
    rect((j.x0 + j.x1) / 2, (j.z0 + p.sala.z1) / 2, j.x1 - j.x0 + 0.06, p.sala.z1 - j.z0 + 0.06),
    rect((ax + p.sala.x1) / 2, 0, p.sala.x1 - ax, a.z * 2),
    rect((k.x0 + ax) / 2, (k.z0 + k.z1) / 2, ax - k.x0 + 0.06, k.z1 - k.z0 + 0.06),
    ...p.macetones.map((m) => circ(m.x, m.z, m.radio * 1.03)),
    rect(CABALLITO.x, CABALLITO.z + 0.05, 0.8, 0.74),
  ];
}
export const limites = {
  x0: plano.sala.x0 + 0.12,
  x1: plano.sala.x1 - 0.1,
  z0: plano.sala.z0 + 0.1,
  z1: plano.sala.z1 - 0.1,
};
/** Círculo que ocupa quien visita con su carretilla. */
export const RADIO = 0.75;
/** Y el que ocupa sin él. */
export const CUERPO = 0.32;
/** Dónde está el carro al entrar: junto a la puerta, con las manijas hacia la sala. Después, donde lo dejen. */
export const NIDO = { x: -10.3, z: 2.0, giro: 0 };
/** Medio ancho y medio largo del carro. */
export const PARQUEO = { mx: 0.33, mz: 0.65 } as const;
/** Dónde se para quien trabaja el bancal: a un lado, para que la carretilla quede a mano. */
export const JUNTO = { x: plano.andenes.gradas[0]!.x - 0.04 - RADIO - 0.035, z: 1.12 };
/** Desde dónde se ve entera cada pieza del recorrido por costa, selva y sierra. */
export const MIRADOR: Record<IdNota, Mirador> = {
  canal: {
    p: { x: plano.canal.x0 - RADIO - 0.72, z: 3.3 },
    giro: -Math.PI / 2,
    mira: -0.44,
    a: 1.85,
    ancho: 2,
    atras: [0.45, 0],
  },
  clarin: {
    p: { x: plano.caja.x, z: plano.caja.z - plano.caja.fondo / 2 - 0.06 - RADIO - 0.03 },
    giro: Math.PI,
    mira: 0.07,
    a: 2.7,
    ancho: 3.5,
    atras: [0, 2.6],
  },
  caballito: { p: { x: 8.42, z: 2.75 }, giro: Math.PI, mira: -0.02, a: 3.1, ancho: 1.7, atras: [0, 0.4] },
  kene: { p: { x: 11.72, z: 3.1 }, giro: Math.PI, mira: 0.03, a: 3.2, ancho: 1.5, atras: [0, 0.5] },
};
