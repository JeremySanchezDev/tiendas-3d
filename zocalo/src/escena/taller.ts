import {
  BufferGeometry,
  Color,
  DataTexture,
  DirectionalLight,
  DoubleSide,
  Float32BufferAttribute,
  type Group,
  type Material,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  NoColorSpace,
  type Texture,
  Vector3,
} from "three";
import { apoyar, cartelQr } from "@motor/cartel";
import { letrero } from "@motor/letrero";
import type { Descarga } from "@motor/descarga";
import type { Etapa } from "@motor/etapa";
import { abrirPaquete, type Malla } from "@motor/paquete";
import { materialCalle, materialEdificio, materialPieza, type Sala } from "@motor/materiales";
import { Lote, matriz } from "@motor/lote";
import { encuadrarSol } from "@motor/sol";
import { medidas, PILA, pila, plano, poseEquipo, unidades, type Unidad } from "../datos/plano";
import { pintarRotulos } from "./rotulos";
import { enlaceDe } from "@motor/codigo";
import { placasQr } from "@motor/etiquetas";

/** De cerca a lejos: lo que tapa se dibuja antes y ahorra trabajo a la tarjeta. */
const ORDEN: Record<string, number> = {
  perforado: 1,
  tablero: 1,
  canto: 1,
  metal: 2,
  grafica: 2,
  tapete: 2,
  goma: 2,
  muro: 3,
  hormigon: 4,
};
/** Imagen de cada material, cuando no se llama igual. */
const IMAGEN: Record<string, string> = {
  tablero: "contrachapado",
  metal: "chapa",
}; /** Los impresos no tienen relieve: solo cuánto brillan. */
const LISOS: Record<string, number> = { grafica: 158, tapete: 204 };
/** Grano fino: cuántas veces se repite por baldosa, contraste y relieve. */
const GRANO: Record<string, [number, number, number]> = { hormigon: [5.1, 0.3, 0.1], muro: [4.3, 0.12, 0.18] };
/** Lo que el carrito tapa de la luz del techo: una mancha bajo las bandejas y otra en cada rueda. */
export const BAJO_CARRITO = /* glsl */ `p = max( abs( l - vec2( 0., - .285 ) ) - vec2( .20, .28 ), 0. ); o += .50 * exp( - dot( p, p ) * 11. ); p = vec2( abs( l.x ) - .205, abs( l.y + .255 ) - .27 ); o += .36 * exp( - dot( p, p ) * 1100. );`;
const S = plano.sala,
  OJO = new Vector3(0, 1.5, 0),
  SALA: Sala = { lo: new Vector3(S.x0, 0, S.z0), hi: new Vector3(S.x1, S.alto, S.z1), ojo: OJO };
export interface Recursos {
  piezas: Map<string, Malla>;
  cajas: Map<string, Malla>;
  entorno: Map<string, Malla>;
  carrito: Map<string, Malla>;
  tex: Record<string, Texture>;
}

/** El techo y el muro norte son láminas, y pegado a ellas la sombra del sol se quedaría corta unos milímetros. Esta segunda piel va por fuera, no se ve y les da grosor. */
function piel(): Mesh {
  const G = 0.06,
    y = S.alto + G,
    A = S.x0 - 0.1,
    B = S.x1 + 0.1,
    n = S.z0 - G,
    pos: number[] = [],
    cara = (...q: [number, number, number][]): void => {
      for (const i of [0, 1, 2, 0, 2, 3]) pos.push(...q[i]!);
    },
    techo = (a: number, b: number, c: number, d: number): void => cara([a, y, c], [b, y, c], [b, y, d], [a, y, d]);
  let z = S.z0 - 0.1;
  for (const q of plano.tragaluces) {
    const c = q.z - q.ancho / 2,
      d = q.z + q.ancho / 2;
    techo(A, B, z, c);
    techo(A, q.x0, c, d);
    techo(q.x1, B, c, d);
    z = d;
  }
  techo(A, B, z, S.z1 + 0.1);
  cara([A, 0, n], [B, 0, n], [B, y, n], [A, y, n]);
  const m = new Mesh(
    new BufferGeometry().setAttribute("position", new Float32BufferAttribute(pos, 3)),
    new MeshBasicMaterial({ side: DoubleSide, colorWrite: false, depthWrite: false }),
  );
  m.castShadow = true;
  m.matrixAutoUpdate = false;
  m.name = "piel";
  return m;
}

/** La tienda montada: sala con su luz horneada, sol con sombra, y dos lotes (cajas y piezas) que se dibujan de una vez. */
export class Taller {
  readonly ojo = OJO;
  readonly sol: DirectionalLight;
  readonly unidades: Unidad[] = unidades();
  /** pieza de cada unidad en su lote */ readonly pieza: number[] = [];
  readonly tonos: Color[] = [];
  readonly cajas: Lote;
  readonly piezas: Lote;
  readonly equipos: number[] = [];
  readonly sueltas: number[] = [];
  readonly materialPieza: Material;
  readonly materialCaja: Material;
  readonly materialVidrio: Material;
  /** vidrio de cada gabinete, por producto o por equipo */ readonly vidrios = new Map<string, Mesh>();
  /** el QR de cada producto, junto a su precio */ readonly codigos: Mesh;
  /** el código para pagar, de pie en el mostrador */ cartel: Mesh | null = null;
  /** la marca de la casa: gira despacio colgada del techo */ cubo: Group | null = null;
  readonly luzEquipo = new Color(1.15, 1.13, 1.08);
  private constructor(
    readonly etapa: Etapa,
    readonly rec: Recursos,
    rotulos: Texture,
  ) {
    const e = etapa.escena,
      tex = rec.tex,
      k = Math.PI * medidas.escalaLuz,
      plana = (rugosidad: number): Texture => {
        const t = new DataTexture(new Uint8Array([128, 128, rugosidad, 255]), 1, 1);
        t.colorSpace = NoColorSpace;
        t.needsUpdate = true;
        return t;
      };
    for (const n of Object.keys(ORDEN)) {
      const m = rec.entorno.get(n)!,
        t = IMAGEN[n] ?? n,
        malla = new Mesh(
          m.geo,
          materialEdificio({
            map: tex[`${t}_albedo`]!,
            nra: n in LISOS ? plana(LISOS[n]!) : tex[`${t}_nra`]!,
            luz: tex.luz!,
            intensidad: k,
            uv: m.uv,
            metal: n === "metal" ? 0.55 : 0,
            relieve: n === "metal" ? 0.5 : 1,
            bajo: BAJO_CARRITO,
            ...(n === "hormigon" ? { sala: SALA } : {}),
            ...(GRANO[n] ? { grano: { t: tex.grano!, k: GRANO[n] } } : {}),
          }),
        );
      malla.receiveShadow = true;
      malla.castShadow = n !== "hormigon" && n !== "tapete";
      malla.matrixAutoUpdate = false;
      malla.name = n;
      malla.renderOrder = ORDEN[n]!;
      e.add(malla);
    }
    const sol = new Vector3(...plano.sol).normalize(),
      v = rec.entorno.get("vidrio")!,
      vm = new Mesh(
        v.geo,
        materialCalle({
          calle: tex.calle!,
          vereda: tex.vereda!,
          suciedad: tex.vidrio!,
          sol,
          brillo: 1.25,
          uv: v.uv,
          frente: -16,
          medidas: [48, 12, -0.15],
          piso: [18, 9],
        }),
      );
    vm.name = "vidrio";
    vm.matrixAutoUpdate = false;
    vm.renderOrder = 9;
    e.add(vm);
    const lm = new Mesh(
      rec.entorno.get("luz")!.geo,
      new MeshBasicMaterial({ color: new Color(1, 0.94, 0.86).multiplyScalar(5) }),
    );
    lm.name = "luz";
    const rm = new Mesh(rec.entorno.get("rotulos")!.geo, new MeshStandardMaterial({ map: rotulos, roughness: 0.55 }));
    rm.name = "rotulos";
    rm.receiveShadow = true;
    const [AN, AL] = medidas.lienzo,
      qr = placasQr(
        rm.geometry,
        Object.entries(medidas.rotulos)
          .filter(([k]) => k.startsWith("p:"))
          .map(([k, [x, y, w, h]]) => ({ id: k.slice(2), x: x / AN, y: y / AL, ancho: w / AN, alto: h / AL })),
        (id) => enlaceDe("al-cubo", id),
        { punto: etapa.perfil.ligera ? 2 : 3, aniso: etapa.perfil.aniso, fondo: "#1d1f23" },
      );
    this.codigos = qr;
    e.add(qr);
    for (const m of [lm, rm]) {
      m.matrixAutoUpdate = false;
      m.renderOrder = 1;
      e.add(m);
    }
    this.sol = new DirectionalLight(new Color(1, 0.95, 0.86), 5.6);
    this.sol.position.copy(sol).multiplyScalar(-14);
    this.sol.castShadow = true;
    e.add(this.sol, this.sol.target);
    encuadrarSol(
      this.sol,
      [S.x0 - 0.1, S.x1 + 0.1].flatMap((x) =>
        [S.z0 - 0.1, S.z1 + 0.1].flatMap((z): [number, number, number][] => [
          [x, 0, z],
          [x, S.alto + 0.15, z],
        ]),
      ),
      etapa.perfil.sombra,
    );
    e.add(piel());
    this.materialPieza = materialPieza({ map: tex.piezas_albedo!, nra: tex.piezas_nra!, luces: { value: 1 } });
    this.materialCaja = materialPieza({ map: tex.cajas_albedo! });
    this.materialVidrio = new MeshStandardMaterial({
      color: 0x20262a,
      transparent: true,
      opacity: 0.16,
      roughness: 0.05,
      metalness: 0,
      depthWrite: false,
      envMapIntensity: 1.6,
    });
    const P = pila(),
      U = this.unidades,
      nm = U.filter((u) => u.muestra).length,
      solidas = [...rec.piezas].filter(([n]) => !n.includes(".vidrio"));
    this.cajas = new Lote(this.materialCaja, rec.cajas, U.length - nm + P.length);
    this.piezas = new Lote(this.materialPieza, solidas, nm + plano.equipos.length);
    this.cajas.malla.name = "cajas";
    this.piezas.malla.name = "piezas";
    e.add(this.cajas.malla, this.piezas.malla);
    for (const u of U) {
      const t = new Color(...u.luz),
        m = matriz(u.x, u.y, u.z, u.giro);
      this.tonos[u.id] = t;
      this.pieza[u.id] = u.muestra
        ? this.piezas.agrega([`${u.producto}_1`, `${u.producto}_2`], m, t)
        : this.cajas.agrega([`caja_${u.producto}`], m, t);
      if (u.muestra) this.ponerVidrio(u.producto, u.producto, u.x, u.y, u.z, u.giro);
    }
    for (const q of plano.equipos) {
      const o = poseEquipo(q),
        m = matriz(o.p.x, o.p.y, o.p.z, -Math.PI / 2);
      this.equipos.push(this.piezas.agrega([`equipo-${q.id}_1`, `equipo-${q.id}_2`], m, this.luzEquipo));
      this.ponerVidrio(q.id, `equipo-${q.id}`, o.p.x, o.p.y, o.p.z, -Math.PI / 2);
    }
    for (const q of P)
      this.sueltas.push(this.cajas.agrega([`caja_${PILA.producto}`], matriz(q.x, q.y, q.z, q.giro), this.luzEquipo));
  }
  private ponerVidrio(id: string, malla: string, x: number, y: number, z: number, giro: number): void {
    const g = this.rec.piezas.get(`${malla}.vidrio_2`);
    if (!g) return;
    const m = new Mesh(g.geo, this.materialVidrio);
    m.position.set(x, y, z);
    m.rotation.y = giro;
    m.renderOrder = 12;
    m.updateMatrix();
    m.matrixAutoUpdate = false;
    m.name = `vidrio ${id}`;
    this.vidrios.set(id, m);
    this.etapa.escena.add(m);
  }
  loteDe(u: Unidad): Lote {
    return u.muestra ? this.piezas : this.cajas;
  }
  /** Muestra u oculta algo de su sitio en el estante. */
  ver(u: Unidad, si: boolean): void {
    this.loteDe(u).ver(this.pieza[u.id]!, si);
    const v = u.muestra ? this.vidrios.get(u.producto) : undefined;
    if (v) v.visible = si;
  }

  static async cargar(etapa: Etapa, recursos: string, baja: Descarga): Promise<Taller> {
    const N = [
        "luz",
        "calle",
        "vereda",
        "vidrio",
        "grano",
        "cajas_albedo",
        "grafica_albedo",
        "tapete_albedo",
        "piezas_albedo",
        "piezas_nra",
        ...["hormigon", "contrachapado", "canto", "perforado", "muro", "chapa", "goma"].flatMap((n) => [
          `${n}_albedo`,
          `${n}_nra`,
        ]),
      ],
      tex: Record<string, Texture> = {},
      SUELTAS = new Set(["calle", "cajas_albedo", "grafica_albedo", "tapete_albedo", "piezas_albedo", "piezas_nra"]);
    const op = (n: string): Parameters<Etapa["textura"]>[1] =>
        n === "luz"
          ? { canal: 1, mip: false }
          : { color: !n.endsWith("_nra") && n !== "grano", repite: !SUELTAS.has(n) },
      abre = (f: string): Promise<Map<string, Malla>> => abrirPaquete(`${recursos}${f}.bin`, baja.de(`${f}.bin`));
    const [piezas, cajas, entorno, carrito, marca, rotulos] = await Promise.all([
      abre("piezas"),
      abre("cajas"),
      abre("entorno"),
      abre("carrito"),
      abre("letrero"),
      pintarRotulos(etapa.perfil.ligera ? 1 : 1.5, etapa.perfil.aniso),
      ...N.map(async (n) => {
        tex[n] = await etapa.textura(n, op(n), baja.de(etapa.archivo(n)));
      }),
    ]);
    const M = plano.caja,
      qr = await cartelQr(
        "Al Cubo",
        {
          papel: "#f7f8f8",
          tinta: "#1d1f23",
          franja: "#ffc531",
          enFranja: "#1d1f23",
          fuente: "'Archivo Variable'",
          pesos: [600, 800],
        },
        etapa.perfil.aniso,
      );
    etapa.escena.add(apoyar(qr, M.x - 0.06, M.alto, M.z - 0.16, Math.PI - 0.16));
    const T = new Taller(etapa, { piezas, cajas, entorno, carrito, tex }, rotulos);
    T.cartel = qr;
    // sobre la tarima, donde se ve al entrar; no da sombra porque gira
    T.cubo = letrero(marca, plano.tarima.x, plano.sala.alto, plano.tarima.z, false);
    T.cubo.scale.setScalar(1.35);
    etapa.escena.add(T.cubo);
    return T;
  }
  /** Recalcula la sombra del sol en el próximo fotograma (solo cuando algo cambia de sitio). */
  sombrear(): void {
    this.etapa.r.shadowMap.needsUpdate = true;
  }
  destruir(): void {
    this.cajas.destruir();
    this.piezas.destruir();
  }
}
