/** Las reglas del huerto, sin nada de 3D: qué se puede hacer en cada sitio y cómo pasa el tiempo para cada mata. */
export type Cultivo = "papa" | "maiz" | "quinua" | "aji" | "camote" | "olluco" | "yuca" | "pina";
/** hoyo: abierto · semilla: tapada, espera agua · crece · sed: se detuvo por falta de agua · madura: se puede cosechar · sale: ya cosechada, deja su sitio */
export type Etapa = "hoyo" | "semilla" | "crece" | "sed" | "madura" | "sale";
export type Herramienta = "palita" | "semillas" | "regadera" | "canasta";
export interface Mata {
  readonly id: number;
  /** sitio en el bancal, en metros: a hacia la derecha, b hacia el fondo */ readonly a: number;
  readonly b: number;
  cultivo: Cultivo | null;
  etapa: Etapa;
  /** 0 recién sembrada, 1 madura */ vida: number;
  /** lo bebido desde la última vez que tuvo sed; con 1 le basta */ agua: number;
  /** 0 fresca, 1 marchita */ sed: number;
  /** 1: ya se le quitó el fruto */ corte: number;
  /** segundos en la etapa actual */ t: number;
  readonly azar: number;
}
export interface DatosCultivo {
  nombre: string;
  /** con artículo, para las frases */ el: string;
  quechua?: string;
  producto: string;
  dato: string;
}
export const CULTIVOS: Record<Cultivo, DatosCultivo> = {
  papa: {
    nombre: "Papa nativa",
    el: "La papa",
    quechua: "papa",
    producto: "canasta_papa",
    dato: "Hay más de 3,000 variedades en los Andes.",
  },
  maiz: {
    nombre: "Maíz morado",
    el: "El maíz",
    quechua: "sara",
    producto: "canasta_maiz",
    dato: "Con él se prepara la chicha morada.",
  },
  quinua: {
    nombre: "Quinua",
    el: "La quinua",
    quechua: "kinwa",
    producto: "canasta_quinua",
    dato: "Se cultiva en el altiplano desde hace unos cinco mil años.",
  },
  aji: {
    nombre: "Ají amarillo",
    el: "El ají",
    quechua: "uchu",
    producto: "canasta_aji",
    dato: "Es la base de la causa y del ají de gallina. La misma mata vuelve a dar.",
  },
  camote: {
    nombre: "Camote",
    el: "El camote",
    quechua: "apichu",
    producto: "canasta_camote",
    dato: "El valle de Cañete es la principal zona camotera de Lima.",
  },
  olluco: {
    nombre: "Olluco",
    el: "El olluco",
    quechua: "ulluku",
    producto: "canasta_olluco",
    dato: "Cusco, Apurímac, Huánuco, Puno y Junín están entre las regiones que más lo cultivan.",
  },
  yuca: {
    nombre: "Yuca",
    el: "La yuca",
    producto: "canasta_yuca",
    dato: "Cerca de un tercio de la que se come en el Perú viene de Loreto.",
  },
  pina: {
    nombre: "Piña",
    el: "La piña",
    producto: "canasta_pina",
    dato: "Tres de cada cuatro piñas peruanas se cosechan en Junín.",
  },
};
/** Los que se siembran en el bancal del vivero. */
export const LISTA: readonly Cultivo[] = ["papa", "maiz", "quinua", "aji"];
export type Falta = "cerca" | "lleno";
/** Algo que cambió solo, con el paso del tiempo. */
export interface Suceso {
  mata: Mata;
  que: "sed" | "madura" | "fuera";
}

export const REGLAS = {
  tope: 8,
  separa: 0.27,
  margen: 0.12,
  /** a los lados hay piedras: se cava un poco más lejos */ piedras: 0.17,
  /** a esta altura de la vida vuelve a pedir agua */ mitad: 0.5,
  /** segundos de crecimiento de principio a fin */ dura: 15,
  rebrota: 7,
  marchita: 9,
  alcance: 0.17,
};
export type Reglas = typeof REGLAS;

export class Parcela {
  matas: Mata[] = [];
  private sig = 1;
  /** herramienta elegida a mano; null: la que toque */ fija: Herramienta | null = null;
  semilla: Cultivo = "maiz";
  constructor(
    readonly largo: number,
    readonly fondo: number,
    private readonly azar: () => number = Math.random,
    readonly reglas: Reglas = REGLAS,
  ) {}

  /** La mata más cercana a un punto, si está a menos de `r`. */
  cerca(a: number, b: number, r = Infinity): Mata | null {
    let m: Mata | null = null,
      d = r;
    for (const x of this.matas) {
      if (x.etapa === "sale") continue;
      const e = Math.hypot(x.a - a, x.b - b);
      if (e < d) {
        d = e;
        m = x;
      }
    }
    return m;
  }
  private libre(a: number, b: number): boolean {
    return !this.cerca(a, b, this.reglas.separa - 1e-6);
  }
  /** El punto más cercano donde un hoyo no toca el muro ni las piedras. */
  dentro(a: number, b: number): { a: number; b: number } {
    const l = (x: number, m: number, hi: number): number => Math.max(m, Math.min(hi - m, x));
    return { a: l(a, this.reglas.piedras, this.largo), b: l(b, this.reglas.margen, this.fondo) };
  }
  /** Dónde se puede abrir un hoyo para quien tocó en (a, b): ahí mismo o un poco corrido si hay una mata al lado. */
  sitio(a: number, b: number): { a: number; b: number } | Falta {
    const { tope, separa } = this.reglas;
    if (this.matas.filter((x) => x.etapa !== "sale").length >= tope) return "lleno";
    const p = this.dentro(a, b);
    if (this.libre(p.a, p.b)) return p;
    let mejor: { a: number; b: number } | null = null,
      menos = 0.15;
    for (let r = 0.03; r <= 0.15; r += 0.03)
      for (let k = 0; k < 20; k++) {
        const t = (k * Math.PI) / 10,
          q = this.dentro(p.a + Math.cos(t) * r, p.b + Math.sin(t) * r),
          d = Math.hypot(q.a - p.a, q.b - p.b);
        if (d < menos && this.cerca(q.a, q.b, separa) === null) {
          menos = d;
          mejor = q;
        }
      }
    return mejor ?? "cerca";
  }
  private nueva(a: number, b: number, x: Partial<Mata>): Mata {
    const m: Mata = {
      id: this.sig++,
      a,
      b,
      cultivo: null,
      etapa: "hoyo",
      vida: 0,
      agua: 0,
      sed: 0,
      corte: 0,
      t: 0,
      azar: this.azar(),
      ...x,
    };
    this.matas.push(m);
    return m;
  }
  /** Abre un hoyo. */
  cavar(a: number, b: number): Mata | Falta {
    const p = this.sitio(a, b);
    return typeof p === "string" ? p : this.nueva(p.a, p.b, {});
  }
  /** Pone una mata ya empezada: con ellas arranca el huerto. */
  plantar(cultivo: Cultivo, a: number, b: number, etapa: Etapa, vida: number): Mata {
    return this.nueva(a, b, { cultivo, etapa, vida, sed: etapa === "sed" ? 0.8 : 0 });
  }
  sembrar(m: Mata, cultivo: Cultivo): boolean {
    if (m.etapa !== "hoyo") return false;
    m.cultivo = cultivo;
    m.etapa = "semilla";
    m.agua = m.vida = m.t = 0;
    return true;
  }
  /** Cae agua en (a, b) durante dt. Devuelve las matas que ya bebieron lo suyo. */
  regar(a: number, b: number, dt: number): Mata[] {
    const L: Mata[] = [];
    for (const m of this.matas) {
      if (m.etapa !== "semilla" && m.etapa !== "sed") continue;
      const d = Math.hypot(m.a - a, m.b - b);
      if (d > this.reglas.alcance) continue;
      m.agua += dt * (1.15 - 0.5 * (d / this.reglas.alcance));
      if (m.agua >= 1) {
        m.agua = 1;
        m.etapa = "crece";
        m.t = 0;
        L.push(m);
      }
    }
    return L;
  }
  /** Se lleva el fruto. El ají se queda y vuelve a dar si se riega; las demás dejan libre su sitio. */
  cosechar(m: Mata): Cultivo | null {
    if (m.etapa !== "madura" || !m.cultivo) return null;
    m.t = 0;
    m.agua = 0;
    m.corte = 1;
    m.etapa = m.cultivo === "aji" ? "sed" : "sale";
    return m.cultivo;
  }
  /** true mientras algo cambia de aspecto. */
  get moviendo(): boolean {
    return this.matas.some(
      (m) => m.etapa === "crece" || m.etapa === "sale" || (m.etapa === "sed" ? m.sed < 1 : m.sed > 0),
    );
  }
  paso(dt: number): Suceso[] {
    const S: Suceso[] = [],
      { mitad, dura, rebrota, marchita } = this.reglas;
    for (const m of this.matas) {
      m.t += dt;
      if (m.etapa === "sed") m.sed = Math.min(1, m.sed + dt / marchita);
      else if (m.sed > 0) m.sed = Math.max(0, m.sed - dt / 1.2);
      if (m.etapa === "crece") {
        if (m.corte > 0) {
          m.corte = Math.max(0, m.corte - dt / rebrota);
          if (m.corte === 0) {
            m.etapa = "madura";
            m.t = 0;
            S.push({ mata: m, que: "madura" });
          }
          continue;
        }
        const meta = m.vida < mitad ? mitad : 1;
        m.vida = Math.min(meta, m.vida + dt / dura);
        if (m.vida >= meta) {
          m.t = 0;
          if (meta < 1) {
            m.etapa = "sed";
            m.agua = 0;
            S.push({ mata: m, que: "sed" });
          } else {
            m.etapa = "madura";
            S.push({ mata: m, que: "madura" });
          }
        }
      } else if (m.etapa === "sale" && m.t >= 1) S.push({ mata: m, que: "fuera" });
    }
    if (S.some((s) => s.que === "fuera")) this.matas = this.matas.filter((m) => m.etapa !== "sale" || m.t < 1);
    return S;
  }
  /** Lo que conviene hacer ahora y cómo decirlo. */
  sugerencia(): { herramienta: Herramienta; texto: string } {
    const de = (e: Etapa): Mata | undefined => this.matas.find((m) => m.etapa === e),
      nombre = (m: Mata): string => CULTIVOS[m.cultivo!].el;
    let m = de("madura");
    if (m)
      return {
        herramienta: "canasta",
        texto: `${nombre(m)} ya está a punto. Tócal${nombre(m).startsWith("El ") ? "o" : "a"} para cosechar.`,
      };
    m = de("semilla");
    if (m) return { herramienta: "regadera", texto: "Mantén pulsado sobre lo sembrado para regarlo." };
    m = de("sed");
    if (m) return { herramienta: "regadera", texto: `${nombre(m)} tiene sed. Mantén pulsado para regar.` };
    if (de("hoyo")) return { herramienta: "semillas", texto: "Elige qué sembrar y toca el hoyo." };
    if (this.matas.filter((x) => x.etapa !== "sale").length >= this.reglas.tope)
      return { herramienta: "palita", texto: "El bancal está completo. Espera la próxima cosecha." };
    return {
      herramienta: "palita",
      texto: de("crece")
        ? "Está creciendo. Mientras tanto, abre otro hoyo."
        : "Toca la tierra para abrir un hoyo, o arrastra para hacer un surco.",
    };
  }
  /** Qué decir ahora: lo que hace la herramienta elegida a mano o, si no, lo que conviene. */
  get pista(): string {
    return this.fija === "palita"
      ? "Toca la tierra para abrir un hoyo, o arrastra para hacer un surco."
      : this.fija === "semillas"
        ? "Elige qué sembrar y toca la tierra: se abre el hoyo y queda sembrado."
        : this.fija === "regadera"
          ? "Mantén pulsado donde quieras regar."
          : this.sugerencia().texto;
  }
  get herramienta(): Herramienta {
    return this.fija ?? this.sugerencia().herramienta;
  }
}
