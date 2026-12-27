import {
  type BufferGeometry,
  Color,
  Group,
  type Material,
  Matrix4,
  Mesh,
  type PerspectiveCamera,
  Quaternion,
  type Ray,
  type Scene,
  type Texture,
  Vector3,
} from "three";
import { Cultivo as Matas } from "@motor/cultivo";
import { Cosecha, type Pose } from "@motor/fisica";
import { materialPlanta } from "@motor/materiales";
import type { Malla } from "@motor/paquete";
import { Gotas, terron, type Terreno, Terrones } from "@motor/particulas";
import { entraSale, hacia, lim, mezcla, salida, suave } from "@motor/suave";
import { Campo, Tierra } from "@motor/tierra";
import { type Cultivo, type Falta, type Herramienta, LISTA, type Mata, Parcela } from "../huerto/parcela";
import { medidas, plano } from "../datos/plano";
import type { SonidoVivero } from "./sonido";

const A = plano.andenes,
  B = A.bancal,
  LARGO = B.z * 2,
  FONDO = B.x1 - B.x0,
  MURO = A.gradas[0]!,
  /** x de la canasta de la cosecha */ CESTA = MURO.x + A.muro / 2 + 0.012;
/** Qué tan grande crece cada mata aquí, desde qué momento se considera fruto y qué se le recoge. cara: giro con el que muestra su lado ancho. */
const FORMA: Record<
  Cultivo,
  {
    escala: number;
    corte: number;
    copa: number;
    fruto: string;
    variantes: number;
    cuantos: number;
    talla: number;
    cara?: number;
  }
> = {
  papa: { escala: 0.74, corte: 2, copa: 0.2, fruto: "papa_cosecha", variantes: 5, cuantos: 7, talla: 1.12 },
  maiz: { escala: 0.6, corte: 0.73, copa: 0.16, fruto: "mazorca", variantes: 2, cuantos: 4, talla: 1, cara: 1.107 },
  quinua: { escala: 0.66, corte: 0.595, copa: 0.09, fruto: "panoja", variantes: 3, cuantos: 4, talla: 0.62 },
  aji: { escala: 0.92, corte: 0.695, copa: 0.2, fruto: "aji_cosecha", variantes: 3, cuantos: 7, talla: 1, cara: 1.571 },
};
/** Semillas: cuántas caen, de qué tamaño y color. */
const SEMILLA: Record<Cultivo, { n: number; r: number; color: number }> = {
  papa: { n: 2, r: 0.015, color: 0xd9a08f },
  maiz: { n: 5, r: 0.0058, color: 0x3a1a3c },
  quinua: { n: 22, r: 0.0024, color: 0xf0dcae },
  aji: { n: 7, r: 0.0036, color: 0xf2dfa8 },
};
export interface EstadoHuerto {
  herramienta: Herramienta;
  fija: boolean;
  semilla: Cultivo;
  pista: string;
  matas: { id: number; etapa: Mata["etapa"]; cultivo: Cultivo | null }[];
}
export interface AvisosHuerto {
  cambio(e: EstadoHuerto): void;
  /** la canasta va a la carretilla; false si ya no cabe en el pedido */ cosecho(c: Cultivo, desde: Pose): boolean;
  falta(f: Falta): void;
}
/** Radio de los hoyos y cuánto sube el botón para no taparlos. */
const HOYO = 0.086,
  ASOMA = 0.21;
interface Gesto {
  t: number;
  dura: number;
  mata: Mata | null;
  paso(t: number, dt: number): void;
  fin?(): void;
}
interface Fruto {
  malla: Mesh;
  fase: "suelto" | "espera" | "vuela" | "dentro";
  t: number;
  clave: number;
  de: Pose;
  a: Pose;
}
const ARRIBA = new Vector3(0, 1, 0),
  _v = new Vector3(),
  _w = new Vector3(),
  _x = new Vector3(),
  _y = new Vector3(),
  _z = new Vector3(),
  _q = new Quaternion(),
  _q2 = new Quaternion(),
  _m = new Matrix4(),
  _r = new Matrix4(),
  _c = new Color(),
  _pose: Pose = { p: new Vector3(), q: new Quaternion() };

/** Ruido suave en [-1, 1] para que la tierra no sea pareja. */
function ruido(x: number, y: number): number {
  const i = Math.floor(x),
    j = Math.floor(y),
    u = suave(0, 1, x - i),
    v = suave(0, 1, y - j),
    h = (a: number, b: number): number => {
      const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
      return (s - Math.floor(s)) * 2 - 1;
    };
  return mezcla(mezcla(h(i, j), h(i + 1, j), u), mezcla(h(i, j + 1), h(i + 1, j + 1), u), v);
}
/** Tres camellones a lo largo, algo desordenados, que bajan al llegar a las piedras. */
const perfil = (a: number, b: number): number =>
  suave(-0.02, 0.07, Math.min(a, LARGO - a, b, FONDO - b)) * 0.012 -
  0.01 -
  0.011 * Math.cos((b / FONDO) * Math.PI * 6 + ruido(a * 3, 4) * 0.5) +
  ruido(a * 17, b * 17) * 0.0045 +
  ruido(a * 41, b * 41) * 0.0026;

/** El bancal que se trabaja: se cava, se siembra, se riega y se cosecha. */
export class Huerto {
  readonly parcela = new Parcela(LARGO, FONDO);
  readonly campo: Campo;
  readonly tierra: Tierra;
  /** lo que da sombra al moverse */ readonly suelto = new Group();
  /** botones de la página que siguen a cada mata */ readonly etiquetas = new Map<number, HTMLElement>();
  activo = false;
  quieto = false;
  /** cambió algo que afecta a la sombra */ sucia = true;
  /** z y alto de las piedras de encima del muro */ private readonly cimas: [number, number][] = [];
  private readonly matas: Record<Cultivo, Matas>;
  private readonly terrones: Terrones;
  private readonly granos: Terrones;
  private readonly gotas: Gotas;
  private readonly pala: Mesh;
  private readonly regadera: Mesh;
  private readonly cesta = new Group();
  private readonly cestaMalla: Mesh;
  private readonly materiales: Material[] = [];
  private fisica: Cosecha | null = null;
  private readonly gestos: Gesto[] = [];
  private frutos: Fruto[] = [];
  private cestaDe: Cultivo | null = null;
  private cestaT = 0;
  private cestaZ = 0;
  private clave = 1;
  private firma = "";
  private copa = "";
  private riega: { a: number; b: number; resta: number; suelto: boolean } | null = null;
  private vuelca = 0;
  private readonly mano = new Vector3();
  private punto: { a: number; b: number } | null = null;
  /** pulsación sin mover: al soltar cuenta como un toque aunque haya sido larga */ private pulso: Ray | null = null;
  private marca = 0;
  private apoyo: { a: number; b: number } | null = null;
  private hundida = 0;
  private muestraPala = 0;
  private muestraRegadera = 0;
  private k = 0;
  private centro = 0;
  private meta = 0;
  private readonly suelo: Terreno = {
    piso: (x, z) => {
      const a = z + B.z,
        b = x - B.x0;
      if (a >= 0 && a <= LARGO && b >= 0 && b <= FONDO) return B.y + this.campo.altura(a, b);
      if (x >= B.x1 || Math.abs(z) > A.z) return null;
      return x > MURO.x ? MURO.alto : 0;
    },
    cuesta: (x, z) => {
      const a = z + B.z,
        b = x - B.x0;
      if (a < 0 || a > LARGO || b < 0 || b > FONDO) return [0, 0];
      const [da, db] = this.campo.pendiente(a, b);
      return [-db, -da];
    },
  };

  constructor(
    private readonly escena: Scene,
    moviles: Scene,
    rec: {
      huerto: Map<string, Malla>;
      plantas: Map<string, Malla>;
      entorno: Map<string, Malla>;
      tex: Record<string, Texture>;
    },
    private readonly matPlanta: Material,
    intensidad: number,
    private readonly sonido: SonidoVivero,
    private readonly av: AvisosHuerto,
    ligera: boolean,
  ) {
    const Q = rec.entorno.get("pirca")!.geo.getAttribute("position");
    for (let i = 0; i < Q.count; i++) {
      const y = Q.getY(i);
      if (Math.abs(y - MURO.alto) < 0.06 && Math.abs(Q.getX(i) - CESTA) < 0.085 && Math.abs(Q.getZ(i)) < 1.45)
        this.cimas.push([Q.getZ(i), y]);
    }
    const t = rec.tex,
      map = t.suelo_huerto_albedo!,
      nra = t.suelo_huerto_nra!;
    this.geo = (n) => {
      const m = rec.plantas.get(n);
      if (!m) throw new Error(`No existe la malla ${n}`);
      return m.geo;
    };
    this.campo = new Campo(ligera ? 176 : 240, ligera ? 56 : 76, LARGO, FONDO, perfil);
    this.tierra = new Tierra(this.campo, {
      map,
      nra,
      luz: t.luz!,
      intensidad,
      tesela: 0.9,
      x: B.x0,
      y: B.y,
      z: -B.z,
      uvLuz: esquinas(rec.entorno.get("bancal")!),
      falda: 0.09,
    });
    this.tierra.malla.renderOrder = 3;
    escena.add(this.tierra.malla);
    const una = (c: Cultivo): Matas => {
      const x = new Matas(
        rec.huerto.get(c)!.geo,
        { map: t.plantas_albedo!, nra: t.plantas_nra! },
        FORMA[c].corte,
        8,
        c,
      );
      escena.add(x.malla);
      moviles.add(x.sombra);
      return x;
    };
    this.matas = { papa: una("papa"), maiz: una("maiz"), quinua: una("quinua"), aji: una("aji") };
    const mt = materialPlanta({ map, nra, opaco: true }),
      mg = materialPlanta({ map, nra, opaco: true });
    mt.color.setScalar(1.05);
    mg.color.setScalar(4.2);
    this.materiales.push(mt, mg);
    this.terrones = new Terrones(terron(), mt, ligera ? 170 : 260, this.suelo, (x, z, r, v) => {
      if (r > 0.008 && v > 0.8) this.campo.picar(z + B.z, x - B.x0, r * 1.3, r * 0.18);
    });
    this.granos = new Terrones(terron(31), mg, 64, this.suelo);
    this.gotas = new Gotas(ligera ? 260 : 440, this.suelo, (x, z) => {
      const a = z + B.z,
        b = x - B.x0;
      this.campo.mojar(a, b, 0.05, 0.06);
      this.campo.picar(a, b, 0.009, 0.0007);
    });
    const suelta = (n: string): Mesh => {
      const m = new Mesh(this.geo(n), matPlanta);
      m.receiveShadow = true;
      m.visible = false;
      this.suelto.add(m);
      return m;
    };
    this.pala = suelta("palita_1_1");
    this.regadera = suelta("regadera_1_1");
    this.cestaMalla = new Mesh(this.geo("canasta_vacia_1_1"), matPlanta);
    this.cestaMalla.receiveShadow = true;
    this.cesta.add(this.cestaMalla);
    this.cesta.visible = false;
    this.suelto.add(this.cesta, this.terrones.malla, this.granos.malla);
    moviles.add(this.suelto);
    escena.add(this.gotas.malla);
    let s = 23;
    const azar = (): number => (s = (s * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < (ligera ? 70 : 120); i++) {
      const a = 0.03 + azar() * (LARGO - 0.06),
        b = 0.03 + azar() * (FONDO - 0.06);
      this.terrones.suelta(B.x0 + b, 0, a - B.z, 0.0028 + 0.0105 * azar() ** 3);
    }
    const papa = this.parcela.plantar("papa", 0.62, 0.4, "madura", 1),
      maiz = this.parcela.plantar("maiz", 1.86, 0.42, "sed", 0.5);
    this.campo.tapar(papa.a, papa.b, 0.12, 1, 0.035);
    this.campo.tapar(maiz.a, maiz.b, 0.08, 1, 0.018);
    this.dibujarMatas();
    this.tierra.subir();
  }
  private readonly geo: (n: string) => BufferGeometry;
  /** Con el motor de física, las papas ruedan; sin él, van directo a la canasta. */
  conectar(f: Cosecha): void {
    this.fisica = f;
  }

  // ───────── entrar y salir
  entrar(z = 0): void {
    if (this.activo) return;
    this.activo = true;
    this.meta = this.centro = lim(z, -1, 1);
    this.tierra.detalle(true);
    this.alternarSombra(true);
    this.firma = "";
    this.contar();
  }
  salir(): void {
    if (!this.activo) return;
    this.activo = false;
    this.cancelar();
    this.punto = null;
    this.sonido.agua(false);
    this.tierra.detalle(false);
    this.alternarSombra(false);
  }
  /** Dentro, la sombra de las matas se redibuja al crecer; fuera, entra en la sombra fija de la sala. */
  private alternarSombra(viva: boolean): void {
    for (const c of LISTA) this.matas[c].malla.castShadow = !viva;
  }
  /** Solo durante el dibujo de la sombra viva: ahí las matas se ven en negro. */
  enSombra(si: boolean, siempre = this.activo): void {
    for (const c of LISTA) this.matas[c].sombra.visible = si && siempre && this.matas[c].cuantas > 0;
  }
  usar(h: Herramienta | null): void {
    this.parcela.fija = h;
    this.contar();
  }
  sembrarCon(c: Cultivo): void {
    this.parcela.semilla = c;
    this.parcela.fija = "semillas";
    this.contar();
  }
  /** Lleva la vista hacia un lado, en metros. */
  correr(d: number): void {
    this.meta += d;
  }

  // ───────── lo que hace la persona
  /** Punto de la tierra bajo un rayo; con un poco de margen fuera de las piedras. */
  private bajo(r: Ray): { a: number; b: number } | null {
    if (r.direction.y > -0.05) return null;
    let y = B.y,
      x = 0,
      z = 0;
    for (let i = 0; i < 5; i++) {
      const t = (y - r.origin.y) / r.direction.y;
      x = r.origin.x + r.direction.x * t;
      z = r.origin.z + r.direction.z * t;
      const a = lim(z + B.z, 0, LARGO),
        b = lim(x - B.x0, 0, FONDO);
      y = mezcla(y, B.y + this.campo.altura(a, b), 0.8);
    }
    const a = z + B.z,
      b = x - B.x0,
      g = 0.11;
    return a > -g && a < LARGO + g && b > -g && b < FONDO + g
      ? { a: lim(a, 0.02, LARGO - 0.02), b: lim(b, 0.02, FONDO - 0.02) }
      : null;
  }
  private mataBajo(r: Ray, p: { a: number; b: number } | null): Mata | null {
    let mejor: Mata | null = null,
      menos = Infinity;
    for (const m of this.parcela.matas) {
      if (m.etapa === "sale" || m.vida < 0.08 || !m.cultivo) continue;
      const f = FORMA[m.cultivo],
        h = this.altura(m),
        y = this.pie(m);
      _v.set(B.x0 + m.b, y, m.a - B.z);
      _w.copy(_v).setY(y + h);
      const d = Math.sqrt(r.distanceSqToSegment(_v, _w, _x)),
        radio = f.copa * (0.35 + 0.65 * m.vida) + 0.02,
        t = _x.distanceTo(r.origin) + d;
      if (d < radio && t < menos) {
        menos = t;
        mejor = m;
      }
    }
    return mejor ?? (p ? this.parcela.cerca(p.a, p.b, 0.12) : null);
  }
  private altura(m: Mata): number {
    return m.cultivo ? medidas.plantas[m.cultivo]!.alto * FORMA[m.cultivo].escala * (m.vida * (1.7 - 0.7 * m.vida)) : 0;
  }
  private pie(m: Mata): number {
    return B.y + this.campo.altura(m.a, m.b) - 0.006;
  }

  /** Deja a medias lo que se estuviera arrastrando o regando. */
  cancelar(): void {
    this.riega = this.apoyo = this.pulso = null;
  }
  /** true si se apoyó sobre la tierra; si no, el arrastre mueve la vista. */
  pulsar(r: Ray): boolean {
    const p = this.bajo(r);
    this.punto = this.apoyo = p;
    this.pulso = r;
    if (p && this.parcela.herramienta === "regadera" && !this.estorba(this.mataBajo(r, p)))
      this.riega = { ...p, resta: 0.9, suelto: false };
    return p !== null;
  }
  private estorba(m: Mata | null): boolean {
    return m?.etapa === "madura" || m?.etapa === "hoyo";
  }
  arrastrar(r: Ray): void {
    const p = this.bajo(r);
    this.punto = p;
    this.pulso = null;
    if (this.riega) {
      if (p) Object.assign(this.riega, p);
      return;
    }
    if (!p) {
      this.apoyo = null;
      return;
    }
    const d = this.apoyo;
    this.apoyo = p;
    if (!d) return;
    const L = Math.hypot(p.a - d.a, p.b - d.b),
      n = Math.max(1, Math.ceil(L / 0.02));
    for (let i = 1; i <= n; i++) {
      const a = mezcla(d.a, p.a, i / n),
        b = mezcla(d.b, p.b, i / n);
      if (this.parcela.cerca(a, b, 0.075)) continue;
      this.campo.surcar(mezcla(d.a, p.a, (i - 1) / n), mezcla(d.b, p.b, (i - 1) / n), a, b, 0.03, 0.03);
      if (Math.random() < 0.35) this.salta(a, b, 1, 0.5);
    }
    this.terrones.despierta(B.x0 + p.b, p.a - B.z, 0.09);
    this.hundida = 1;
    if (L > 0.004) this.sonido.tierra(lim(L * 9, 0.12, 0.5));
  }
  soltar(toque: Ray | null): void {
    const r = toque ?? (this.riega ? null : this.pulso);
    if (this.riega) this.riega.suelto = true;
    this.pulso = this.apoyo = null;
    if (r) this.actuar(r);
  }
  /** El ratón pasa por encima. Devuelve true si ahí hay algo que hacer. */
  pasar(r: Ray | null): boolean {
    this.punto = r ? this.bajo(r) : null;
    return !!r && (!!this.punto || !!this.mataBajo(r, null));
  }
  /** Toque corto: hace lo que ese sitio pide. */
  private actuar(r: Ray): void {
    const p = this.bajo(r),
      m = this.mataBajo(r, p);
    if (m) {
      this.atender(m);
      return;
    }
    if (!p) return;
    const h = this.parcela.herramienta;
    if (h === "regadera") {
      this.riega ??= { ...p, resta: 0.9, suelto: true };
      return;
    }
    this.cavar(p.a, p.b, h === "semillas" ? this.parcela.semilla : null);
  }
  /** Lo que una mata necesita ahora. También lo llaman los botones de la página. */
  atender(m: Mata): void {
    if (this.gestos.some((g) => g.mata === m)) return;
    if (m.etapa === "madura") {
      this.riega = null;
      this.cosechar(m);
    } else if (m.etapa === "hoyo") {
      this.riega = null;
      this.sembrar(m, this.parcela.semilla);
    } else if (m.etapa === "semilla" || m.etapa === "sed") {
      if (this.parcela.fija && this.parcela.fija !== "regadera") this.parcela.fija = null;
      this.riega = { a: m.a, b: m.b, resta: 1.25, suelto: true };
    } else {
      this.sonido.hojas();
      this.salta(m.a, m.b, 0, 0);
    }
  }
  atenderA(id: number): void {
    const m = this.parcela.matas.find((x) => x.id === id);
    if (m) {
      this.mirarA(m.a);
      this.atender(m);
    }
  }
  /** Con el teclado: mueve el aro y actúa donde está. */
  apuntar(da: number, db: number): void {
    const p = this.punto ?? { a: this.centro + B.z, b: FONDO / 2 };
    this.punto = { a: lim(p.a + da, 0.05, LARGO - 0.05), b: lim(p.b + db, 0.05, FONDO - 0.05) };
    this.mirarA(this.punto.a);
  }
  actuarAqui(): void {
    const p = (this.punto ??= { a: this.centro + B.z, b: FONDO / 2 }),
      m = this.parcela.cerca(p.a, p.b, 0.14);
    if (m) this.atender(m);
    else if (this.parcela.herramienta === "regadera") this.riega = { ...p, resta: 1, suelto: true };
    else this.cavar(p.a, p.b, this.parcela.herramienta === "semillas" ? this.parcela.semilla : null);
  }
  private mirarA(a: number): void {
    this.meta = a - B.z;
  }

  // ───────── gestos
  private encolar(g: Omit<Gesto, "t">): void {
    if (this.gestos.length < 4) this.gestos.push({ ...g, t: 0 });
  }
  /** Terrones que saltan de un punto. */
  private salta(a: number, b: number, n: number, fuerza: number, haciaA = 0.3, haciaB = 0.5): void {
    const y = B.y + this.campo.altura(a, b) + 0.015;
    for (let i = 0; i < n; i++) {
      const v = new Vector3(
        (haciaB + (Math.random() - 0.5) * 1.3) * fuerza * 0.8,
        (0.9 + Math.random() * 0.9) * fuerza,
        (haciaA + (Math.random() - 0.5) * 1.3) * fuerza * 0.8,
      );
      this.terrones.suelta(
        B.x0 + b + (Math.random() - 0.5) * 0.05,
        y,
        a - B.z + (Math.random() - 0.5) * 0.05,
        0.003 + 0.01 * Math.random() ** 2,
        v,
      );
    }
  }
  private cavar(a: number, b: number, luego: Cultivo | null): void {
    const m = this.parcela.cavar(a, b);
    if (typeof m === "string") {
      this.av.falta(m);
      return;
    }
    const HONDO = 0.088,
      T0 = 0.15,
      T1 = 0.44;
    let golpes = 0;
    this.encolar({
      dura: 0.7,
      mata: m,
      paso: (t, dt) => {
        if (t > T0 && t < T1) {
          this.campo.cavar(m.a, m.b, HOYO, (HONDO * 1.5 * dt) / (T1 - T0), HONDO, 0.9);
          this.terrones.despierta(B.x0 + m.b, m.a - B.z, 0.16);
        }
        if ((golpes === 0 && t > 0.2) || (golpes === 1 && t > 0.34)) {
          golpes++;
          this.salta(m.a, m.b, golpes === 1 ? 7 : 11, 1.05, 0.9, 0.35);
          this.sonido.tierra(0.8);
        }
        const baja = suave(0, T0, t),
          saca = suave(T0 + 0.06, T1 + 0.06, t),
          va = suave(T1, 0.7, t);
        this.posar(m.a, m.b, mezcla(0.1, -0.052, baja) + saca * 0.06 + va * 0.1, saca * 0.75 + va * 0.25, va * 0.07);
        this.muestraPala = 1;
        this.pala.scale.setScalar(1);
      },
      fin: () => {
        if (luego) this.sembrar(m, luego);
      },
    });
  }
  private sembrar(m: Mata, c: Cultivo): void {
    const s = SEMILLA[c];
    let cae = false,
      tapa = false;
    this.encolar({
      dura: 0.95,
      mata: m,
      paso: (t, dt) => {
        if (!cae) {
          cae = true;
          for (let i = 0; i < s.n; i++)
            this.granos.suelta(
              B.x0 + m.b + (Math.random() - 0.5) * 0.045,
              B.y + 0.13 + Math.random() * 0.05,
              m.a - B.z + (Math.random() - 0.5) * 0.045,
              s.r * (0.85 + Math.random() * 0.3),
              new Vector3(0, -0.2, 0),
              _c.setHex(s.color).multiplyScalar(0.85 + Math.random() * 0.25),
            );
          this.sonido.semillas(s.n);
        }
        if (t > 0.48) {
          if (!tapa) {
            tapa = true;
            this.granos.quita(B.x0 + m.b, m.a - B.z, 0.11);
            this.sonido.tierra(0.45);
            this.salta(m.a, m.b, 4, 0.4, 0, 0);
          }
          this.campo.tapar(m.a, m.b, HOYO, hacia(0.1, dt), 0.016);
          this.terrones.despierta(B.x0 + m.b, m.a - B.z, 0.15);
        }
      },
      fin: () => {
        this.parcela.sembrar(m, c);
      },
    });
  }
  private cosechar(m: Mata): void {
    const c = m.cultivo!,
      f = FORMA[c];
    let hecho = false;
    if (this.cestaDe) {
      this.encolar({
        dura: 0.1,
        mata: null,
        paso: () => undefined,
        fin: () => {
          if (m.etapa === "madura") this.cosechar(m);
        },
      });
      return;
    }
    this.cestaDe = c;
    this.cestaT = 0;
    this.cestaZ = this.dondeCesta(m.a - B.z);
    this.cesta.position.set(CESTA, this.apoyoDe(this.cestaZ), this.cestaZ);
    this.cesta.visible = true;
    this.cesta.scale.setScalar(0.001);
    this.sonido.hojas();
    this.encolar({
      dura: c === "papa" ? 0.5 : 0.25,
      mata: m,
      paso: (t, dt) => {
        if (c === "papa" && t > 0.06 && t < 0.42) {
          this.campo.cavar(m.a, m.b, 0.125, (0.05 * dt) / 0.36, 0.05, Math.random() * 6);
          this.terrones.despierta(B.x0 + m.b, m.a - B.z, 0.24);
          if (Math.random() < 0.55)
            this.salta(m.a + (Math.random() - 0.5) * 0.1, m.b + (Math.random() - 0.5) * 0.1, 2, 1, 0, 0);
        }
        if (!hecho && t > 0.12) {
          hecho = true;
          const y = this.pie(m),
            h = this.altura(m);
          this.parcela.cosechar(m);
          this.sonido.tiron();
          if (c === "papa") {
            this.sonido.tierra(1);
            this.fisica?.relieve((x, z) => this.campo.altura(z + B.z, x - B.x0));
          }
          for (let i = 0; i < f.cuantos; i++) {
            const malla = new Mesh(this.geo(`${f.fruto}_${1 + (i % f.variantes)}_1`), this.matPlanta),
              g = i * 2.4 + m.azar * 6;
            malla.receiveShadow = true;
            malla.scale.setScalar(f.talla);
            const fr: Fruto = {
              malla,
              fase: "espera",
              t: -0.1 * i,
              clave: this.clave++,
              de: { p: new Vector3(), q: new Quaternion() },
              a: this.asiento(c, i),
            };
            malla.quaternion.setFromAxisAngle(_v.set(Math.sin(g), 0.4, Math.cos(g)).normalize(), g);
            if (c === "papa") {
              malla.position.set(
                B.x0 + m.b + Math.cos(g) * 0.045,
                y + 0.035 + i * 0.009,
                m.a - B.z + Math.sin(g) * 0.045,
              );
              if (this.fisica) {
                this.fisica.poner(
                  fr.clave,
                  { t: "bola", radio: 0.027 * f.talla, masa: 0.09 },
                  malla.position,
                  malla.quaternion,
                  new Vector3(Math.cos(g) * 0.42 - 0.12, 1.0 + Math.random() * 0.6, Math.sin(g) * 0.55),
                );
                fr.fase = "suelto";
                fr.t = -1.15 - i * 0.085;
              }
            } else {
              const k =
                  c === "maiz"
                    ? 0.38 + 0.14 * (i % 2)
                    : c === "quinua"
                      ? 0.66 + 0.05 * i
                      : 0.5 + 0.4 * ((i * 0.37) % 1),
                r = c === "aji" ? 0.13 : 0.02;
              malla.position.set(B.x0 + m.b + Math.cos(g) * r, y + h * k, m.a - B.z + Math.sin(g) * r);
              if (c !== "aji")
                malla.quaternion.setFromAxisAngle(_v.set(0, 0, 1), 1.35).premultiply(_q.setFromAxisAngle(ARRIBA, g));
            }
            this.suelto.add(malla);
            this.frutos.push(fr);
          }
        }
      },
    });
  }
  /** Alto de la piedra más saliente bajo la canasta: ahí se apoya. */
  private apoyoDe(z: number): number {
    return this.cimas.reduce((y, c) => (Math.abs(c[0] - z) < 0.085 ? Math.max(y, c[1]) : y), MURO.alto) + 0.001;
  }
  /** Sitio de la canasta sobre el muro: junto a la mata, sin tapar los toritos. */
  private dondeCesta(z: number): number {
    const p = z + (z > 0.2 ? -0.26 : 0.26);
    return lim(p, -1.28, 1.28);
  }
  /** Dónde queda cada fruto dentro de la canasta. */
  private asiento(c: Cultivo, i: number): Pose {
    const g = i * 2.4;
    if (c === "maiz" || c === "quinua") {
      const q = new Quaternion()
        .setFromAxisAngle(new Vector3(0, 0, 1), 1.38 - 0.1 * (i % 2))
        .premultiply(new Quaternion().setFromAxisAngle(ARRIBA, g));
      return { p: new Vector3(Math.cos(g) * 0.035, c === "maiz" ? 0.075 : 0.1, -Math.sin(g) * 0.035), q };
    }
    const r = i < 4 ? 0.058 : 0.026;
    return {
      p: new Vector3(Math.cos(g) * r, 0.056 + (i < 4 ? 0 : 0.038), Math.sin(g) * r),
      q: new Quaternion().setFromAxisAngle(new Vector3(0.3, 1, 0.2).normalize(), g * 1.7),
    };
  }
  /** Pone la palita con la punta en (a, b), a `alto` del suelo. abre: 0 clavada, 1 levantando la tierra. */
  private posar(a: number, b: number, alto: number, abre: number, corre = 0): void {
    const d = _y.set(mezcla(-0.34, -0.8, abre), mezcla(0.9, 0.52, abre), mezcla(0.28, 0.34, abre)).normalize();
    _z.copy(ARRIBA).addScaledVector(d, -d.y).normalize();
    _x.crossVectors(d, _z);
    this.pala.quaternion.setFromRotationMatrix(_r.makeBasis(_x, d, _z));
    this.pala.position.set(B.x0 + b, B.y + 0.004 + alto, a - B.z + corre);
    this.pala.visible = true;
  }

  // ───────── cada fotograma
  /** Devuelve true si cambió algo que da sombra. */
  paso(dt: number): boolean {
    const P = this.parcela,
      S = P.paso(dt);
    for (const s of S) {
      if (s.que === "madura") this.sonido.campana();
      if (s.que === "sed" && this.activo) this.sonido.hojas();
    }
    let mueve = P.moviendo || S.length > 0;
    if (mueve || this.sucia) {
      this.dibujarMatas();
      mueve = true;
    }
    const g = this.gestos[0];
    if (g) {
      g.t += dt;
      g.paso(Math.min(g.t, g.dura), dt);
      mueve = true;
      if (g.t >= g.dura) {
        this.gestos.shift();
        g.fin?.();
      }
    }
    if (this.activo || this.riega || this.gotas.malla.visible) mueve = this.regar(dt) || mueve;
    mueve = this.llenar(dt) || mueve;
    if (this.activo) mueve = this.herramientas(dt, !!g) || mueve;
    if (this.terrones.paso(dt)) mueve = true;
    if (this.granos.paso(dt)) mueve = true;
    if (this.activo || this.gestos.length) this.campo.paso(dt);
    this.marca = mezcla(this.marca, this.activo && this.punto && !g ? 1 : 0, hacia(0.07, dt));
    const u = this.tierra.aro.value;
    if (this.punto) {
      const riega = P.herramienta === "regadera",
        q = riega || this.apoyo ? this.punto : P.dentro(this.punto.a, this.punto.b);
      u.set(q.a, q.b, riega ? 0.135 : HOYO, 0);
    }
    u.w = this.marca * 0.55;
    this.tierra.subir();
    if (this.activo) this.contar();
    this.sucia = false;
    return mueve;
  }
  private regar(dt: number): boolean {
    const w = this.riega;
    let echa = false;
    if (w) {
      if (w.suelto && (w.resta -= dt) <= 0) this.riega = null;
      else {
        if (!w.suelto) w.resta = Math.max(0.25, w.resta - dt);
        echa = true;
        this.punto = { a: w.a, b: w.b };
      }
    }
    this.muestraRegadera = mezcla(
      this.muestraRegadera,
      echa || (this.activo && this.punto && this.parcela.herramienta === "regadera" && !this.gestos.length) ? 1 : 0,
      hacia(0.08, dt),
    );
    this.vuelca = mezcla(this.vuelca, echa ? 1 : 0, hacia(0.11, dt));
    const r = this.regadera;
    r.visible = this.muestraRegadera > 0.02;
    if (r.visible && this.punto) {
      const y = B.y + this.campo.altura(this.punto.a, this.punto.b);
      _v.set(B.x0 + this.punto.b - 0.05, y + 0.3 + (1 - this.vuelca) * 0.06, this.punto.a - B.z + 0.075);
      if (this.muestraRegadera < 0.12) this.mano.copy(_v);
      this.mano.lerp(_v, this.quieto ? 1 : hacia(0.07, dt)); // la mano sigue al puntero
      _q.setFromAxisAngle(ARRIBA, 0.98).multiply(
        _q2.setFromAxisAngle(_w.set(0, 0, 1), mezcla(-0.05, -0.74, this.vuelca)),
      );
      r.quaternion.copy(_q);
      r.scale.setScalar(0.35 + 0.65 * this.muestraRegadera);
      _w.set(0.261, 0.197, 0).applyQuaternion(_q);
      r.position.copy(this.mano).sub(_w);
      if (echa && this.vuelca > 0.55) {
        _x.set(B.x0 + this.punto.b, y, this.punto.a - B.z);
        this.gotas.echa(dt, this.mano, _x, 330 * suave(0.5, 0.9, this.vuelca));
        const L = this.parcela.regar(this.punto.a, this.punto.b, dt);
        if (L.length && this.riega && !this.riega.suelto) this.riega.resta = 0.4;
      }
    }
    this.sonido.agua(echa && this.vuelca > 0.5);
    return this.gotas.paso(dt) || r.visible;
  }
  private herramientas(dt: number, ocupada: boolean): boolean {
    if (ocupada) return true;
    const si = !!this.punto && !this.riega && this.parcela.herramienta === "palita";
    this.muestraPala = mezcla(this.muestraPala, si ? 1 : 0, hacia(0.08, dt));
    this.hundida = this.apoyo ? this.hundida : mezcla(this.hundida, 0, hacia(0.1, dt));
    if (this.muestraPala < 0.03) {
      const v = this.pala.visible;
      this.pala.visible = false;
      return v;
    }
    if (si && this.punto) {
      const h = this.campo.altura(this.punto.a, this.punto.b);
      this.posar(this.punto.a, this.punto.b, h + mezcla(0.055, -0.016, this.hundida), mezcla(0.15, 0.5, this.hundida));
    }
    this.pala.scale.setScalar(0.3 + 0.7 * this.muestraPala);
    return true;
  }
  /** Frutos que ruedan, vuelan a la canasta y, cuando está llena, la canasta que se va a la carretilla. */
  private llenar(dt: number): boolean {
    if (!this.cestaDe) return false;
    const c = this.cestaDe;
    this.cestaT += dt;
    const e = Math.min(1, this.cestaT / 0.32);
    this.cesta.scale.setScalar(Math.max(0.001, salida(e) * (1 + 0.1 * Math.sin(e * Math.PI))));
    this.fisica?.mover(dt);
    if (this.fisica && this.fisica.golpe > 0.5) this.sonido.tierra(lim(this.fisica.golpe / 5, 0.1, 0.4));
    let faltan = 0;
    for (const f of this.frutos) {
      if (f.fase === "suelto" && this.fisica?.leer(f.clave, _pose)) {
        f.malla.position.copy(_pose.p);
        f.malla.quaternion.copy(_pose.q);
      }
      if (f.fase !== "dentro") {
        f.t += dt;
        faltan++;
      }
      if ((f.fase === "suelto" || f.fase === "espera") && f.t >= 0) {
        this.fisica?.quitar(f.clave);
        f.de.p.copy(f.malla.position);
        f.de.q.copy(f.malla.quaternion);
        f.fase = "vuela";
        f.t = 0;
      }
      if (f.fase === "vuela") {
        const k = Math.min(1, f.t / (this.quieto ? 0.05 : 0.46)),
          s = entraSale(k);
        this.cesta.updateMatrixWorld();
        _v.copy(f.a.p).applyMatrix4(this.cesta.matrixWorld);
        f.malla.position.lerpVectors(f.de.p, _v, s);
        f.malla.position.y += Math.sin(Math.PI * k) * 0.2;
        f.malla.quaternion.slerpQuaternions(f.de.q, f.a.q, s);
        if (k >= 1) {
          f.fase = "dentro";
          this.cesta.add(f.malla);
          f.malla.position.copy(f.a.p);
          f.malla.quaternion.copy(f.a.q);
          this.sonido.cae();
        }
      }
    }
    if (this.frutos.length && !faltan) {
      this.cestaT = Math.max(this.cestaT, 10);
      if (this.cestaT > 10.28) {
        for (const f of this.frutos) this.cesta.remove(f.malla);
        this.frutos = [];
        this.cestaDe = null;
        this.cesta.visible = false;
        this.av.cosecho(c, { p: this.cesta.position.clone(), q: new Quaternion() });
      }
    }
    return true;
  }
  /** Coloca cada mata con su edad, su sed y, si se arrancó, cayéndose. */
  private dibujarMatas(): void {
    const n: Record<Cultivo, number> = { papa: 0, maiz: 0, quinua: 0, aji: 0 };
    for (const m of this.parcela.matas) {
      const c = m.cultivo;
      if (!c || m.etapa === "hoyo" || (m.etapa === "semilla" && m.vida === 0)) continue;
      const f = FORMA[c],
        s = m.etapa === "sale" ? m.t : 0;
      let e = f.escala * (0.92 + 0.16 * m.azar),
        y = this.pie(m);
      _q.setFromAxisAngle(
        ARRIBA,
        f.cara === undefined
          ? m.azar * 6.2832
          : f.cara + (((m.azar * 7) % 1) - 0.5) * 1.1 + (m.azar > 0.5 ? Math.PI : 0),
      );
      if (m.etapa === "sale") {
        if (c === "papa") {
          y += 0.16 * salida(lim(s / 0.35, 0, 1));
          _q.premultiply(_q2.setFromAxisAngle(_v.set(0, 0, 1), -0.5 * suave(0.1, 0.5, s)));
        } else _q.premultiply(_q2.setFromAxisAngle(_v.set(0.35, 0, -0.94), 1.35 * suave(0, 0.62, s) ** 1.6));
        e *= 1 - suave(0.58, 0.98, s) * 0.999;
      }
      this.matas[c].pon(n[c]++, _m.compose(_w.set(B.x0 + m.b, y, m.a - B.z), _q, _v.set(e, e, e)), {
        vida: m.vida,
        sed: suave(0, 1, m.sed) * 0.8,
        azar: m.azar,
        corte: m.corte,
      });
    }
    for (const c of LISTA) this.matas[c].cuantas = n[c];
    const k = this.parcela.matas.map((m) => `${m.id}:${m.etapa === "sale" ? 0 : Math.round(m.vida * 14)}`).join();
    if (k !== this.copa) {
      this.copa = k;
      this.campo.cubrir(
        this.parcela.matas
          .filter((m) => m.cultivo && m.vida > 0.05 && m.etapa !== "sale")
          .map((m) => ({
            a: m.a,
            b: m.b,
            r: FORMA[m.cultivo!].copa * (0.5 + 0.9 * m.vida),
            f: 0.5 * suave(0, 0.7, m.vida),
          })),
      );
    }
  }
  /** Avisa a la página solo cuando algo cambia. */
  private contar(): void {
    const P = this.parcela,
      pista = P.pista,
      f = `${P.herramienta}|${P.fija}|${P.semilla}|${pista}|${P.matas.map((m) => `${m.id}${m.etapa}${m.cultivo}`).join()}`;
    if (f === this.firma) return;
    this.firma = f;
    this.av.cambio({
      herramienta: P.herramienta,
      fija: P.fija !== null,
      semilla: P.semilla,
      pista,
      matas: P.matas.filter((m) => m.etapa !== "sale").map((m) => ({ id: m.id, etapa: m.etapa, cultivo: m.cultivo })),
    });
  }

  /** Lleva la cámara del visitante a la vista de trabajo y de vuelta. Devuelve true mientras manda. */
  vista(c: PerspectiveCamera, dt: number): boolean {
    this.k = this.quieto ? +this.activo : lim(this.k + (this.activo ? dt : -dt) / 0.85, 0, 1);
    if (this.k <= 0) return false;
    const lejos = 1.93,
      medio = Math.tan((c.fov * Math.PI) / 360) * c.aspect * lejos,
      tope = Math.max(0, B.z + 0.12 - medio);
    this.meta = lim(this.meta, -tope, tope);
    this.centro = mezcla(this.centro, this.meta, this.quieto ? 1 : hacia(0.16, dt));
    const e = entraSale(this.k);
    _v.set(14.12, 1.92, this.centro);
    _q.setFromRotationMatrix(_m.lookAt(_v, _w.set(15.2, 0.45, this.centro), ARRIBA));
    c.position.lerp(_v, e);
    c.quaternion.slerp(_q, e);
    return true;
  }
  get dentro(): boolean {
    return this.k > 0.98;
  }
  /** Pone cada botón encima de su mata. */
  etiquetar(c: PerspectiveCamera, ancho: number, alto: number): void {
    for (const [id, el] of this.etiquetas) {
      const m = this.parcela.matas.find((x) => x.id === id);
      if (!m || !this.activo) {
        el.style.visibility = "hidden";
        continue;
      }
      _v.set(B.x0 + m.b, this.pie(m) + Math.max(ASOMA, this.altura(m) * 0.92 + 0.07), m.a - B.z).project(c);
      const x = (_v.x * 0.5 + 0.5) * ancho,
        y = (0.5 - _v.y * 0.5) * alto;
      el.style.visibility = this.k > 0.6 && x > -20 && x < ancho + 20 ? "visible" : "hidden";
      el.style.transform = `translate(-50%, -100%) translate(${lim(x, 30, ancho - 30).toFixed(1)}px, ${Math.max(120, y).toFixed(1)}px)`;
    }
  }
  destruir(): void {
    this.escena.remove(this.tierra.malla);
    this.tierra.destruir();
    for (const c of LISTA) this.matas[c].destruir();
    this.terrones.destruir();
    this.granos.destruir();
    this.gotas.destruir();
    for (const m of this.materiales) m.dispose();
    this.fisica?.destruir();
    this.fisica = null;
  }
}

/** Lee del plano horneado dónde cae su luz: esquinas (a=0 b=0), (a=1 b=0), (a=0 b=1). */
function esquinas(m: Malla): [number, number][] {
  const P = m.geo.attributes.position!,
    U = m.geo.attributes.uv1!,
    en = (x: number, z: number): [number, number] => {
      let k = 0,
        d = Infinity;
      for (let i = 0; i < P.count; i++) {
        const e = Math.hypot(P.getX(i) - x, P.getZ(i) - z);
        if (e < d) {
          d = e;
          k = i;
        }
      }
      return [U.getX(k), U.getY(k)];
    };
  return [en(B.x0, -B.z), en(B.x0, B.z), en(B.x1, -B.z)];
}
