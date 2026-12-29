import {
  BufferAttribute,
  Color,
  DirectionalLight,
  type Material,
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
import { abrirPaquete, type Malla } from "@motor/paquete";
import { materialEdificio, materialPlanta, materialVidrio } from "@motor/materiales";
import { Lote, matriz } from "@motor/lote";
import { encuadrarSol } from "@motor/sol";
import { medidas, plano, ristra, siembra, unidades, type Unidad } from "../datos/plano";
import { Canal } from "./canal";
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
const PLANOS = new Set(["ladrillo", "grava", "huerto"]);
export interface Recursos {
  plantas: Map<string, Malla>;
  entorno: Map<string, Malla>;
  carretilla: Map<string, Malla>;
  huerto: Map<string, Malla>;
  tex: Record<string, Texture>;
}

/** El invernadero montado: edificio con su luz horneada, sol con sombra y todas las plantas en un solo lote. */
export class Invernadero {
  /** el QR de cada producto, junto a su precio */ readonly codigos: Mesh;
  readonly canal = new Canal();
  readonly lote: Lote;
  readonly sol: DirectionalLight;
  readonly unidades: Unidad[];
  readonly pieza: number[] = [];
  readonly sueltas: number[] = [];
  /** las piezas del lote que solo adornan, en el orden del plano */ readonly decoradas: number[];
  readonly materialPlanta: ReturnType<typeof materialPlanta>;
  readonly vidrio: Material;
  private constructor(
    readonly etapa: Etapa,
    readonly rec: Recursos,
    rotulos: Texture,
  ) {
    const e = etapa.escena,
      tex = rec.tex,
      luz = tex.luz!,
      k = Math.PI * medidas.escalaLuz;
    for (const n of Object.keys(ORDEN)) {
      const m = rec.entorno.get(n)!,
        t = IMAGEN[n] ?? n,
        malla = new Mesh(
          m.geo,
          materialEdificio({
            map: tex[`${t}_albedo`]!,
            nra: tex[`${t}_nra`]!,
            luz,
            intensidad: k,
            uv: m.uv,
            relieve: n === "metal" ? 0.5 : 1,
            ...(GRANO[n] ? { grano: { t: tex.grano!, k: GRANO[n] } } : {}),
          }),
        );
      malla.receiveShadow = true;
      malla.castShadow = !PLANOS.has(n);
      malla.matrixAutoUpdate = false;
      malla.name = n;
      malla.renderOrder = ORDEN[n]!;
      e.add(malla);
    }
    const v = rec.entorno.get("vidrio")!,
      sol = new Vector3(...plano.sol).normalize();
    this.vidrio = materialVidrio({
      exterior: tex.exterior!,
      suciedad: tex.vidrio!,
      sol,
      brillo: 1.12,
      uv: v.uv,
      centro: [(plano.sala.x0 + plano.sala.x1) / 2, 0],
      radio: 30,
    });
    const vm = new Mesh(v.geo, this.vidrio);
    vm.name = "vidrio";
    vm.matrixAutoUpdate = false;
    vm.renderOrder = 9;
    e.add(vm);
    const rm = new Mesh(rec.entorno.get("rotulos")!.geo, new MeshStandardMaterial({ map: rotulos, roughness: 0.62 }));
    rm.name = "rotulos";
    rm.receiveShadow = true;
    rm.matrixAutoUpdate = false;
    rm.renderOrder = 1;
    const R = medidas.rotulos,
      alto = Math.ceil(R.productos.length / 4) + Math.ceil(R.zonas.length / 2),
      qr = placasQr(
        rm.geometry,
        R.productos.map((id, i) => ({
          id,
          x: (i % 4) / 4,
          y: Math.floor(i / 4) / alto,
          ancho: 1 / 4,
          alto: 1 / alto,
        })),
        (id) => enlaceDe("raiz-cuadrada", id),
        { punto: etapa.perfil.ligera ? 2 : 3, aniso: etapa.perfil.aniso, fondo: "#1f211f" },
      );
    this.codigos = qr;
    e.add(rm, qr, this.canal.grupo);
    this.sol = new DirectionalLight(new Color(1, 0.945, 0.86), 5.2);
    this.sol.position.copy(sol).multiplyScalar(-14);
    this.sol.castShadow = true;
    e.add(this.sol, this.sol.target);
    const S = plano.sala;
    encuadrarSol(
      this.sol,
      [S.x0 - 0.1, S.x1 + 0.1].flatMap((x) => [
        ...[S.z0 - 0.1, S.z1 + 0.1].flatMap((z): [number, number, number][] => [
          [x, 0, z],
          [x, S.alero, z],
        ]),
        [x, S.cumbrera + 0.05, 0] as [number, number, number],
      ]),
      etapa.perfil.sombra,
    );
    this.materialPlanta = materialPlanta({
      map: tex.plantas_albedo!,
      nra: tex.plantas_nra!,
      muro: new Vector2(S.x1 - 0.1, S.z1 - 0.105), // justo delante de los parantes
    });
    this.unidades = unidades();
    const campo = [...siembra(), ...ristra()];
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
    const penumbra = new Color(0.4, 0.42, 0.42);
    this.decoradas = plano.decoracion.map((d, i) =>
      this.lote.agrega(
        this.lods(d.planta, d.var),
        matriz(d.x, medidas.plantado[i]!, d.z, d.giro, d.escala, d.vuelco),
        d.y === 0.274 ? penumbra : undefined, // las de la repisa de abajo, a media luz
      ),
    );
    for (const q of campo)
      this.lote.agrega(this.lods(q.planta, q.variante), matriz(q.x, q.y, q.z, q.giro, q.escala, q.vuelco));
    for (const c of plano.colgantes) this.lote.agrega(this.lods(c.planta, 1), matriz(c.x, c.y, c.z));
    for (const s of plano.sueltas)
      this.sueltas.push(this.lote.agrega(this.lods("maceta_vivero", s.var), matriz(s.x, s.y, s.z)));
  }
  lods(planta: string, variante: number): string[] {
    return [`${planta}_${variante}_1`, `${planta}_${variante}_2`];
  }

  static async cargar(etapa: Etapa, recursos: string, baja: Descarga): Promise<Invernadero> {
    const N = [
      "luz",
      "exterior",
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
        : n === "exterior"
          ? { repite: true, mip: false }
          : { color: !n.endsWith("_nra") && n !== "grano", repite: !n.startsWith("plantas") };
    const [huerto, plantas, entorno, carretilla, marca, rotulos] = await Promise.all([
      abre("huerto"),
      abre("plantas"),
      abre("entorno"),
      abre("carretilla"),
      abre("letrero"),
      pintarRotulos(etapa.perfil.ligera ? 0.75 : 1, etapa.perfil.aniso),
      ...N.map(async (n) => {
        tex[n] = await etapa.textura(n, op(n), baja.de(etapa.archivo(n)));
      }),
    ]);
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
    return new Invernadero(etapa, { huerto, plantas, entorno, carretilla, tex }, rotulos);
  }

  /** Recalcula la sombra del sol en el próximo fotograma (solo cuando algo cambia de sitio). */
  sombrear(): void {
    this.etapa.r.shadowMap.needsUpdate = true;
  }
}
