import {
  BufferAttribute,
  Color,
  DirectionalLight,
  type Material,
  type Matrix4,
  Mesh,
  MeshStandardMaterial,
  type Texture,
  Vector2,
  Vector3,
} from "three";
import { apoyar, cartelQr } from "@motor/cartel";
import { letrero } from "@motor/letrero";
import type { Descarga } from "@motor/descarga";
import type { Etapa } from "@motor/etapa";
import { abrirBytes, abrirPaquete, type Malla } from "@motor/paquete";
import { materialEdificio, materialPlanta, materialCristal } from "@motor/materiales";
import { Lote, matriz } from "@motor/lote";
import { encuadrarSol, enfocarSol } from "@motor/sol";
import { Paisaje } from "./paisaje";
import { ARMAZON, MURETE, RESTOS, TUBERIAS, enElPaso, enVenta, medidas, type Muestra, plano, ristra, type Tomable, unidades, type Unidad, vasijas } from "../datos/plano";
import { Canal } from "./canal";
import { Muros } from "./muros";
import { abrirPorton, borrarHuellas, crearEntradas } from "./patio";
import { pisoDibujado } from "./piso";
import type { Reja } from "./reja";
import { ponerEnMaceta } from "./enmaceta";
import { ampliar, juntas, limpiarTablas, mudarSoportes, placasNuevas, soloZonas } from "./placas";
import { apoyos } from "./apoyos";
import { pintarRotulos } from "./rotulos";
import { enlaceDe } from "@motor/codigo";
import { placasQr } from "@motor/etiquetas";

/** De cerca a lejos: lo que tapa se dibuja antes y ahorra trabajo a la tarjeta. */
const ORDEN: Record<string, number> = {
  madera: 1,
  tela: 1,
  metal: 2,
  pirca: 2,
  cemento: 3,
  roca: 3,
  huerto: 4,
  grava: 5,
  ladrillo: 6,
};
/** Imagen de cada material, cuando no se llama igual. */
const IMAGEN: Record<string, string> = {
  metal: "chapa",
  huerto: "suelo_huerto",
  pirca: "suelo_pirca",
}; /** Grano de cada piedra: cuántas veces se repite por baldosa, contraste y relieve. */
const GRANO: Record<string, [number, number, number]> = {
  pirca: [5.7, 0.95, 0.85],
  roca: [3.7, 0.38, 0.45],
  cemento: [5.3, 0.42, 0.5],
  ladrillo: [4.1, 0.4, 0.5],
};
const REALCE = new Color(1.34, 1.34, 1.24),
  NORMAL = new Color(1, 1, 1),
  PENUMBRA = new Color(0.4, 0.42, 0.42);
const PLANOS = new Set(["ladrillo", "grava", "huerto"]);
export interface Recursos {
  plantas: Map<string, Malla>;
  entorno: Map<string, Malla>;
  carretilla: Map<string, Malla>;
  huerto: Map<string, Malla>;
  tex: Record<string, Texture>;
  luzPueblo: Uint8Array | null;
}

/** El invernadero montado: edificio con su luz horneada, sol con sombra y todas las plantas en un solo lote. */
export class Invernadero {
  /** el QR de cada producto, junto a su precio */ readonly codigos: Mesh;
  readonly canal = new Canal();
  readonly muros: Muros;
  /** la entrada de cada zona */ readonly rejas: Reja[];
  readonly lote: Lote;
  readonly paisaje: Paisaje;
  readonly sol: DirectionalLight;
  private readonly esquinas: [number, number, number][];
  readonly unidades: Unidad[];
  /** lo sembrado, colgado y de adorno que también se vende */ readonly muestras: Muestra[] = [];
  /** todo lo que se puede elegir: su número es su sitio en la lista */ readonly tomables: Tomable[];
  private readonly apagadas = new Set<number>();
  readonly pieza: number[] = [];
  readonly sueltas: number[] = [];
  /** las piezas del lote que solo adornan, en el orden del plano */ readonly decoradas: number[];
  readonly materialPlanta: ReturnType<typeof materialPlanta>;
  readonly vidrio: Material;
  private constructor(
    readonly etapa: Etapa,
    readonly rec: Recursos,
    rotulos: Texture,
    deZonas: Map<string, Malla> | null,
  ) {
    const e = etapa.escena,
      tex = rec.tex,
      luz = tex.luz!,
      k = Math.PI * medidas.escalaLuz;
    this.muros = new Muros(!etapa.perfil.ligera);
    for (const n of Object.keys(ORDEN)) {
      const m = rec.entorno.get(n)!,
        t = IMAGEN[n] ?? n,
        malla = new Mesh(
          n === "ladrillo" ? borrarHuellas(abrirPorton(m.geo)) : ({ metal: mudarSoportes, madera: limpiarTablas }[n] ?? ((g) => g))(abrirPorton(m.geo, n === "metal" ? [...ARMAZON, ...TUBERIAS] : n === "cemento" ? [...MURETE, ...RESTOS] : PLANOS.has(n) ? [] : RESTOS, /* las terrazas rozan el canal, y no van con él */ n !== "pirca")),
          materialEdificio({
            map: tex[`${t}_albedo`]!,
            nra: tex[`${t}_nra`]!,
            luz,
            intensidad: k,
            uv: m.uv,
            relieve: n === "metal" ? 0.5 : 1,
            ...(n === "ladrillo" ? { dibujo: pisoDibujado(tex.roca_albedo!, tex.roca_nra!) } : {}),
            ...(GRANO[n] ? { grano: { t: tex.grano!, k: GRANO[n] } } : {}),
          }),
        );
      malla.receiveShadow = true;
      malla.castShadow = !PLANOS.has(n);
      malla.matrixAutoUpdate = false;
      malla.name = n;
      malla.userData.edificio = true;
      malla.renderOrder = ORDEN[n]!;
      e.add(malla);
    }
    const v = rec.entorno.get("vidrio")!,
      sol = new Vector3(...plano.sol).normalize();
    this.vidrio = materialCristal({ suciedad: tex.vidrio!, sol, uv: v.uv });
    /* afuera hay un valle de verdad, con cerros a medio kilómetro */
    etapa.camara.far = 900;
    etapa.camara.updateProjectionMatrix();
    this.paisaje = new Paisaje(etapa.r, tex, etapa.perfil.ligera, rec.luzPueblo);
    e.add(this.paisaje.grupo);
    const vm = new Mesh(abrirPorton(v.geo), this.vidrio);
    vm.name = "vidrio";
    vm.userData.edificio = true;
    vm.matrixAutoUpdate = false;
    /* lo primero de lo transparente */ vm.renderOrder = -2;
    e.add(vm);
    const traia = ampliar(abrirPorton(rec.entorno.get("rotulos")!.geo)),
      rm = new Mesh(soloZonas(traia), new MeshStandardMaterial({ map: rotulos, roughness: 0.62 }));
    rm.name = "rotulos";
    rm.receiveShadow = true;
    rm.matrixAutoUpdate = false;
    rm.renderOrder = 1;
    const R = medidas.rotulos,
      alto = Math.ceil(R.productos.length / 4) + Math.ceil(R.zonas.length / 2),
      celdas = R.productos.map((id, i) => ({
        id,
        x: (i % 4) / 4,
        y: Math.floor(i / 4) / alto,
        ancho: 1 / 4,
        alto: 1 / alto,
      })),
      nuevas = new Mesh(placasNuevas(traia, celdas), rm.material),
      qr = placasQr(
        juntas(rm.geometry, nuevas.geometry),
        celdas,
        (id) => enlaceDe("raiz-cuadrada", id),
        { punto: etapa.perfil.ligera ? 2 : 3, aniso: etapa.perfil.aniso, fondo: "#1f211f" },
      );
    nuevas.name = "rotulos";
    nuevas.receiveShadow = true;
    nuevas.matrixAutoUpdate = false;
    this.codigos = qr;
    e.add(rm, nuevas, qr, this.canal.grupo, apoyos());
    this.sol = new DirectionalLight(new Color(1, 0.945, 0.86), 5.2);
    this.sol.position.copy(sol).multiplyScalar(-14);
    this.sol.castShadow = true;
    e.add(this.sol, this.sol.target);
    const S = plano.sala;
    this.rejas = crearEntradas(e, tex, this.muros.de);
    encuadrarSol(
      this.sol,
      (this.esquinas = [S.x0 - 0.1, S.x1 + 0.1].flatMap((x) => [
        ...[S.z0 - 0.1, S.z1 + 0.1].flatMap((z): [number, number, number][] => [
          [x, 0, z],
          [x, S.alero, z],
        ]),
        [x, S.cumbrera + 0.05, 0] as [number, number, number],
      ])),
      etapa.perfil.sombra,
    );
    this.materialPlanta = materialPlanta({
      map: tex.plantas_albedo!,
      nra: tex.plantas_nra!,
      muro: new Vector2(S.x1 - 0.1, S.z1 - 0.105), // justo delante de los parantes
    });
    this.unidades = unidades();
    const campo = [...vasijas(), ...ristra().filter((u) => !enElPaso(u.x, u.z))];
    /* antes del lote: las que se llevan en maceta también esperan en las mesas */ ponerEnMaceta(rec.plantas, deZonas);
    this.lote = new Lote(
      this.materialPlanta,
      rec.plantas,
      this.unidades.length +
        campo.length +
        plano.decoracion.length +
        plano.colgantes.length +
        plano.sueltas.length +
        24,
    );
    this.lote.malla.name = "plantas";
    e.add(this.lote.malla);
    for (const u of this.unidades)
      this.pieza[u.id] = this.lote.agrega(this.lods(u.producto, u.variante), matriz(u.x, u.y, u.z, u.giro));
    this.decoradas = plano.decoracion.map((d) =>
      this.lote.agrega(
        this.lods(d.planta, d.var),
        matriz(d.x, d.pie!, d.z, d.giro, d.escala, d.vuelco),
        d.y === 0.274 ? PENUMBRA : undefined, // las de la repisa de abajo, a media luz
      ),
    );
    plano.decoracion.forEach((d, i) => {
      if (d.y === 0.274) this.apagadas.add(this.decoradas[i]!);
      this.ofrecer({ planta: d.planta, variante: d.var, x: d.x, y: d.pie!, z: d.z, giro: d.giro, escala: d.escala }, this.decoradas[i]!);
    });
    for (const q of campo)
      this.ofrecer(q, this.lote.agrega(this.lods(q.planta, q.variante), matriz(q.x, q.y, q.z, q.giro, q.escala, q.vuelco)));
    for (const c of plano.colgantes)
      this.ofrecer({ ...c, variante: 1, giro: 0, escala: 1 }, this.lote.agrega(this.lods(c.planta, 1), matriz(c.x, c.y, c.z)));
    this.tomables = [...this.unidades, ...this.muestras];
    for (const s of plano.sueltas)
      this.sueltas.push(this.lote.agrega(this.lods("maceta_vivero", s.var), matriz(s.x, s.y, s.z)));
  }
  private ofrecer(q: Omit<Muestra, "id" | "producto" | "variante"> & { variante: number }, pieza: number): void {
    const producto = enVenta(q.planta);
    if (!producto) return;
    const id = this.unidades.length + this.muestras.length;
    this.pieza[id] = pieza;
    this.muestras.push({ ...q, variante: q.variante === 2 ? 2 : 1, id, producto });
  }
  /** Las plantas de hojas blandas que un cuerpo puede tocar al pasar: dónde están y hasta dónde llegan. */
  hojosas(): { x: number; z: number; r: number }[] {
    const blanda = (n: string): boolean => {
      const f = this.rec.plantas.get(n)?.geo.attributes.flex;
      if (!f) return false;
      for (let i = 0; i < f.count; i++) if (f.getX(i) > 0.1) return true;
      return false;
    };
    return [
      ...this.unidades.map((u) => ({ x: u.x, y: u.y, z: u.z, planta: u.producto, escala: 1 })),
      ...plano.decoracion.map((d) => ({ x: d.x, y: d.pie!, z: d.z, planta: d.planta, escala: d.escala })),
      ...plano.colgantes.map((c) => ({ ...c, escala: 1 })),
    ].flatMap((q) => {
      const m = medidas.plantas[q.planta];
      return m && q.y < 2.3 && q.y + m.alto * q.escala > 0.6 && blanda(`${q.planta}_1_2`) ? [{ x: q.x, z: q.z, r: m.copa * q.escala * 0.9 }] : [];
    });
  }
  /** Aclara la planta que se señala, o la devuelve a su tono. */
  realzar(u: Tomable, si: boolean): void {
    const p = this.pieza[u.id]!;
    this.lote.tono(p, si ? REALCE : this.apagadas.has(p) ? PENUMBRA : NORMAL);
  }
  lods(planta: string, variante: number): string[] {
    return [`${planta}_${variante}_1`, `${planta}_${variante}_2`];
  }

  static async cargar(etapa: Etapa, recursos: string, baja: Descarga, zonas: Promise<Map<string, Malla> | null>): Promise<Invernadero> {
    const N = [
      "luz",
      "vidrio",
      "grano",
      "plantas_albedo",
      "plantas_nra",
      ...["ladrillo", "grava", "madera", "cemento", "roca", "chapa", "suelo_huerto", "suelo_pirca", "tela"].flatMap(
        (n) => [`${n}_albedo`, `${n}_nra`],
      ),
    ];
    const tex: Record<string, Texture> = {},
      abre = (f: string): Promise<Map<string, Malla>> => abrirPaquete(`${recursos}${f}.bin`, baja.de(`${f}.bin`));
    const op = (n: string): Parameters<Etapa["textura"]>[1] =>
      n === "luz"
        ? { canal: 1, mip: false }
        : { color: !n.endsWith("_nra") && n !== "grano", repite: !n.startsWith("plantas") };
    const [huerto, plantas, peru, entorno, carretilla, marca, rotulos, luzPueblo] = await Promise.all([
      abre("huerto"),
      abre("plantas"),
      abre("peru"),
      abre("entorno"),
      abre("carretilla"),
      abre("letrero"),
      pintarRotulos(etapa.perfil.ligera ? 0.75 : 1, etapa.perfil.aniso),
      /* sin ella el pueblo estima su luz: no vale la pena detener la entrada */
      etapa.perfil.ligera ? null : abrirBytes(`${recursos}pueblo_luz.bin`, baja.de("pueblo_luz.bin")).catch(() => null),
      ...N.map(async (n) => {
        tex[n] = await etapa.textura(n, op(n), baja.de(etapa.archivo(n)));
      }),
    ]);
    for (const [n, m] of peru) plantas.set(n, m);
    for (const m of plantas.values())
      if (!m.geo.attributes.flex)
        m.geo.setAttribute("flex", new BufferAttribute(new Uint8Array(m.geo.attributes.position!.count * 4), 4, true));
    const M = plano.caja,
      qr = await cartelQr(
        "Raíz Cuadrada",
        {
          papel: "#fbfcf8",
          tinta: "#12291c",
          franja: "#1f5a38",
          enFranja: "#fbfcf8",
          fuente: "'Alegreya Sans'",
          pesos: [700, 800],
        },
        etapa.perfil.aniso,
      );
    etapa.escena.add(apoyar(qr, M.x + 0.42, M.alto, M.z - 0.2, Math.PI + 0.16));
    // a la entrada, colgado de un tirante: lo primero que se lee al llegar
    const S = plano.sala,
      nombre = letrero(marca, S.x0 + S.tramo * 4, S.alero - 0.035, 0, true);
    nombre.updateMatrix();
    nombre.matrixAutoUpdate = false;
    etapa.escena.add(nombre);
    return new Invernadero(etapa, { huerto, plantas, entorno, carretilla, tex, luzPueblo }, rotulos, await zonas);
  }

  /** Lleva la sombra del sol a una zona (su sitio en el vivero) o la devuelve a la sala: un solo mapa, siempre nítido donde se está. */
  solEn(zona: Matrix4 | null, conSala = false): void {
    enfocarSol(
      this.sol,
      zona
        ? [
            ...(conSala ? this.esquinas : []),
            ...[-6.6, 6.3].flatMap((x) =>
              [-5.5, 5.5].flatMap((z) =>
                [-0.3, 3.8].map((y) => new Vector3(x, y, z).applyMatrix4(zona).toArray() as [number, number, number]),
              ),
            ),
          ]
        : this.esquinas,
    );
    this.sombrear();
  }
  /** Recalcula la sombra del sol en el próximo fotograma (solo cuando algo cambia de sitio). */
  sombrear(): void {
    this.etapa.r.shadowMap.needsUpdate = true;
  }
}
