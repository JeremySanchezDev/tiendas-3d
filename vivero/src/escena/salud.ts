import { type BufferGeometry, type Mesh, type Object3D, Vector3 } from "three";
import { Gotas, type Terreno } from "@motor/particulas";
import { type Salud, saludNueva, sombraSalud } from "@motor/salud";
import { entraSale, lim, mezcla } from "@motor/suave";
import type { Aro } from "@motor/vitrina";
import FORMAS from "../datos/esqueleto.json";
import type { Mal, Prueba } from "../datos/conocer";

/** Cuánto ceden el tallo, la hoja y la flor cuando les falta o les sobra agua, y cuánto tiene la planta de carnosa. */
const CEDE: Record<string, [tallo: number, hoja: number, flor: number, carnosa: number]> = {
  monstera: [0.56, 0.85, 0, 0],
  calathea: [0.7, 0.95, 0, 0],
  cuna: [0.95, 0.95, 0.8, 0],
  helecho: [0.45, 0.95, 0, 0],
  zamio: [0.28, 0.75, 0, 0],
  sansevieria: [0, 0.42, 0, 0],
  potus: [0.45, 0.95, 0, 0],
  hortensia: [0.42, 1, 0.42, 0],
  orquidea: [0.16, 0.62, 0.85, 0],
  fitonia: [0.7, 0.9, 0, 0],
  geranio: [0.62, 0.95, 0.75, 0],
  lavanda: [0.34, 0.5, 0.6, 0],
  cantuta: [0.14, 0.95, 0.9, 0],
  buganvilla: [0.14, 0.9, 0.8, 0],
  echeveria: [0, 0.4, 0, 1],
  sabila: [0, 0.5, 0, 0.8],
  barril: [0, 0, 0, 1],
  cereus: [0, 0, 0, 1],
  algodon: [0.2, 1, 0.35, 0],
  romero: [0.3, 0.28, 0, 0],
  albahaca: [0.55, 1, 0, 0],
  hierbabuena: [0.62, 0.95, 0, 0],
};
/** Con poca luz, cuánto se ladea y cuánto crece por cada palmo de alto; al cactus, el agua también lo tumba. */
const BUSCA: Record<string, [lado: number, alto: number]> = {
  echeveria: [0.45, 0.95],
  sabila: [0.12, 0.1],
  barril: [0.35, 0.12],
  cereus: [0.45, 0.12],
};
type Forma = { forma: number[][]; partes: Record<string, number[][]> };
const ESQUELETO = FORMAS as unknown as Record<string, Forma>;
/** ¿Trae esqueleto? Solo las plantas: ni macetas, ni tierra, ni canastas. */
export const viveAqui = (p: string): boolean => p in ESQUELETO;
/** Dónde está una parte de la planta, y desde dónde se ve mejor. */
export interface Sitio {
  p: Vector3;
  /** rumbo de la mirada */ rumbo: number;
  inclina: number;
  /** cuánto la mece el aire, y a qué compás */ mece: number;
  fase: number;
}
export function partesDe(p: string, variante: number): Record<string, Sitio> {
  return Object.fromEntries(
    Object.entries(ESQUELETO[p]?.partes ?? {}).map(([k, v]) => {
      const [x, y, z, rumbo, inclina] = v[variante - 1] as [number, number, number, number, number];
      return [k, { p: new Vector3(x, y, z), rumbo, inclina, mece: 0, fase: 0 }];
    }),
  );
}
/** Cada parte se mece como el vértice que tiene al lado. */
export function prender(S: Record<string, Sitio>, g: BufferGeometry): void {
  const P = g.attributes.position!.array,
    n = g.attributes.position!.count,
    F = g.attributes.flex;
  if (!F) return;
  for (const s of Object.values(S)) {
    const { p } = s;
    let d = Infinity,
      k = 0;
    for (let i = 0; i < n; i++) {
      const x = P[i * 3]! - p.x,
        y = P[i * 3 + 1]! - p.y,
        z = P[i * 3 + 2]! - p.z,
        q = x * x + y * y + z * z;
      if (q < d) {
        d = q;
        k = i;
      }
    }
    s.mece = F.getX(k);
    s.fase = F.getY(k);
  }
}

/** Cuánto hay que acercarse a cada parte: a las diminutas, más. */
const ZOOM: Record<string, number> = {
  "buganvilla.flor": 2.4,
  espadice: 2.3,
  labelo: 2.2,
  flor: 2.1,
  codo: 1.9,
  fibra: 1.9,
  color: 1.7,
  petalos: 2,
  aceite: 2,
  abejas: 1.7,
  espinas: 2,
  polvillo: 1.6,
  roseta: 1.4,
  sepalos: 1.9,
  latex: 1.7,
  nudo: 1.8,
  hoja: 2,
  nombre: 1.5,
  cortar: 1.7,
  olor: 1.7,
  noche: 1.3,
};
export const acerca = (producto: string, parte: string): number => ZOOM[`${producto}.${parte}`] ?? ZOOM[parte] ?? 1.5;

/** Un valor que va de un sitio a otro con calma, después de esperar un poco. */
class Canal {
  v = 0;
  private de = 0;
  private a = 0;
  private t = 1;
  private dura = 1;
  private espera = 0;
  private salto = false;
  constructor(v = 0) {
    this.v = this.de = this.a = v;
  }
  lleva(a: number, dura: number, espera = 0): void {
    if (a === this.a && this.t < 1) return;
    this.de = this.v;
    this.a = a;
    this.t = this.v === a ? 1 : 0;
    this.dura = dura;
    this.espera = espera;
  }
  salta(v: number): void {
    if (v !== this.v) this.salto = true;
    this.v = this.de = this.a = v;
    this.t = 1;
  }
  get quieto(): boolean {
    return this.t >= 1;
  }
  paso(dt: number): boolean {
    if (this.salto) {
      this.salto = false;
      return true;
    }
    if (this.t >= 1) return false;
    if (this.espera > 0) {
      this.espera -= dt;
      return false;
    }
    this.t = Math.min(1, this.t + dt / this.dura);
    this.v = this.t >= 1 ? this.a : mezcla(this.de, this.a, entraSale(this.t));
    return true;
  }
}
const MALES: readonly Mal[] = ["sed", "ahogo", "sol", "sombra"];
const _v = new Vector3(),
  _w = new Vector3();

/** La salud de la planta que se tiene delante: la enferma, la cura y cambia la luz con que se ve. */
export class Cuidado {
  readonly salud: Salud = saludNueva();
  readonly sombra = sombraSalud(this.salud);
  quieto = false;
  private readonly mal = MALES.map(() => new Canal());
  private readonly noche = new Canal();
  private readonly hincha = new Canal();
  private readonly tinte = new Canal();
  private readonly tierra = new Canal();
  /** luz directa, luz del cielo y tono (de -1, noche, a 1, sol fuerte) */ readonly sol = new Canal(1);
  readonly cielo = new Canal(1);
  readonly tono = new Canal();
  private readonly gotas: Gotas;
  private riega = 0;
  private ys = 0.1;
  private boca = 0.1;
  private alto = 0.5;
  /** hasta dónde llega sin flores */ private verde = 0.5;
  private busca: [number, number] = [0.35, 0.05];
  private cactus = false;
  constructor() {
    const suelo: Terreno = {
      piso: (x, z) => (Math.hypot(x, z) < this.boca - 0.012 ? this.ys + 0.002 : null),
      cuesta: () => [0, 0],
    };
    this.gotas = new Gotas(300, suelo, () => undefined);
  }
  get canales(): Canal[] {
    return [...this.mal, this.noche, this.hincha, this.tinte, this.tierra, this.sol, this.cielo, this.tono];
  }

  /** Empieza con una planta sana. */
  poner(producto: string, variante: number): void {
    for (const c of this.canales) c.salta(0);
    this.sol.salta(1);
    this.cielo.salta(1);
    this.riega = 0;
    const f = ESQUELETO[producto]?.forma[variante - 1],
      c = CEDE[producto];
    if (f) {
      this.salud.forma.value.fromArray(f);
      /* los cuatro primeros */ [this.ys, this.boca, , this.alto, this.verde] = f as [
        number,
        number,
        number,
        number,
        number,
      ];
    }
    this.busca = BUSCA[producto] ?? [0.35, 0.05];
    this.cactus = producto === "barril" || producto === "cereus";
    if (c) this.salud.cede.value.fromArray(c);
    this.escribe();
  }
  /** Cuelga las gotas de la planta: caen con ella aunque se la gire. */
  colgar(o: Object3D): void {
    o.add(this.gotas.malla);
  }
  conSombra(m: Mesh): void {
    m.customDepthMaterial = this.sombra;
  }
  private lleva(c: Canal, a: number, dura: number, espera = 0): void {
    if (this.quieto) c.salta(a);
    else c.lleva(a, dura, espera);
  }

  /** `luz`: rumbo, en la propia planta, del lado de donde viene la luz. */
  enfermar(m: Mal | null, luz = 0): void {
    if (m === "sombra") this.salud.rumbo.value = luz;
    const antes = this.mal[0]!.v > 0.3;
    this.lleva(this.noche, 0, 0.8);
    this.lleva(this.hincha, 0, 0.8);
    this.lleva(this.tinte, 0, 0.8);
    this.mal.forEach((c, i) => {
      const si = MALES[i] === m;
      this.lleva(c, si ? 1 : 0, si ? 2.6 : m ? 0.9 : 2.4, si ? 0.5 : m ? 0 : 0.75);
    });
    if (m === "sed") this.lleva(this.tierra, -1, 1.2);
    else if (m === "ahogo") {
      this.lleva(this.tierra, 1, 1.1, 0.25);
      this.riega = this.quieto ? 0 : 1.7;
    } else if (!m && antes) {
      this.lleva(this.tierra, 0.42, 0.9, 0.3);
      this.riega = this.quieto ? 0 : 1.5;
    } else this.lleva(this.tierra, 0, 1.8);
    this.lleva(this.sol, m === "sol" ? 1.6 : m === "sombra" ? 0.34 : 1, 1.2);
    this.lleva(this.cielo, m === "sol" ? 1.12 : m === "sombra" ? 0.8 : 1, 1.2);
    this.lleva(this.tono, m === "sol" ? 1 : 0, 1.2);
  }
  /** Los experimentos: que anochezca, que beba el cactus, que cambie la tierra de la hortensia. */
  probar(p: Prueba | null): void {
    for (const c of this.mal) this.lleva(c, 0, 0.8);
    this.lleva(this.noche, p === "noche" ? 1 : 0, 3, p ? 0.5 : 0.2);
    this.lleva(this.hincha, p === "lluvia" ? 1 : 0, 2.8, p ? 0.9 : 0);
    this.lleva(this.tinte, p === "acida" ? -1 : p === "alcalina" ? 1 : 0, 2.2, 0.1);
    this.lleva(this.tierra, p === "lluvia" ? 0.5 : 0, 1.2, 0.3);
    if (p === "lluvia") this.riega = this.quieto ? 0 : 1.8;
    this.lleva(this.sol, p === "noche" ? 0.2 : 1, 1.8);
    this.lleva(this.cielo, p === "noche" ? 0.42 : 1, 1.8);
    this.lleva(this.tono, p === "noche" ? -1 : 0, 1.8);
  }
  /** Se la deja como estaba, deprisa: vuelve a la mesa o se va en la carretilla. */
  sanar(seg: number): void {
    for (const c of this.canales) this.lleva(c, c === this.sol || c === this.cielo ? 1 : 0, seg);
    this.riega = 0;
  }
  /** Deja listas las gotas para que la primera lluvia no dé un tirón. */
  ensayar(o: Object3D, si: boolean): void {
    const m = this.gotas.malla;
    if (si) {
      o.add(m);
      m.count = 1;
      m.visible = true;
    } else {
      o.remove(m);
      m.visible = false;
    }
  }
  get regando(): boolean {
    return this.riega > 0;
  }
  /** El contorno que ocupa ahora: al caerse se abre, y buscando luz se ladea, se estira y pierde lo que solo sostenía flores. */
  contorno(C: readonly Aro[]): Aro[] {
    const [sed, agua, , sombra] = this.mal.map((c) => c.v) as [number, number, number, number],
      t = this.ys,
      g = Math.max(sed, agua * 0.9) * this.salud.cede.value.x * 1.15,
      e = Math.max(sombra, this.cactus ? agua : 0),
      S = Math.sin(g) * 0.45,
      K = 1 - 0.75 * (1 - Math.cos(g)),
      [lado, alto] = this.busca;
    return C.map(([r, y]): Aro => {
      if (y <= t) return [r, y];
      let h = (y - t) * K;
      r += S * (y - t);
      if (y > this.verde) {
        h = mezcla(h, Math.min(h, this.verde - t), sombra);
        r *= 1 - 0.6 * sombra;
      }
      return [r + lado * e * h, t + h * (1 + alto * e)];
    });
  }
  private escribe(): void {
    const S = this.salud,
      [a, b, c, d] = this.mal;
    S.mal.value.set(a!.v, b!.v, c!.v, d!.v);
    S.extra.value.set(this.noche.v, this.hincha.v, this.tinte.v, this.tierra.v);
  }
  /** true si cambió la forma o el color. */
  paso(dt: number): boolean {
    let mueve = false;
    for (const c of this.canales) if (c.paso(dt)) mueve = true;
    if (mueve) this.escribe();
    if (this.riega > 0) {
      this.riega -= dt;
      const R = Math.max(0.012, this.boca - 0.035);
      for (let i = 0; i < 3; i++) {
        const a = Math.random() * 6.283,
          r = R * Math.sqrt(Math.random());
        _w.set(Math.cos(a) * r, this.ys, Math.sin(a) * r);
        _v.set(_w.x * 1.05, lim(this.alto + 0.06, this.ys + 0.16, this.ys + 0.42), _w.z * 1.05);
        this.gotas.echa(dt / 3, _v, _w, 420);
      }
    }
    if (this.gotas.paso(dt)) mueve = true;
    return mueve;
  }
  destruir(): void {
    this.gotas.destruir();
    this.sombra.dispose();
  }
}
