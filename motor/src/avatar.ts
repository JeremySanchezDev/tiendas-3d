import { type Scene, type Texture, Vector3 } from "three";
import type { Descarga } from "./descarga";
import type { Etapa } from "./etapa";
import { abrirPaquete, type Malla } from "./paquete";
import { Persona } from "./persona";
import { SombraViva } from "./viva";

type ArchivosPersona = [Map<string, Malla>, Texture, Texture, Map<string, Malla>, Texture, Texture];
const siguiente = (): Promise<unknown> => new Promise((r) => requestAnimationFrame(r));

/** Ciclo de vida compartido del cuerpo en tercera persona (descarga, compilación, sombra y limpieza). */
export class CuerpoPropio {
  persona: Persona | null = null;
  sombra: SombraViva | null = null;
  private archivos: Promise<ArchivosPersona> | null = null;
  private trae: Promise<Persona | null> | null = null;
  constructor(
    private readonly etapa: Etapa,
    private readonly recursos: string,
    private readonly sol: readonly [number, number, number],
    private readonly moviles: Scene,
  ) {}
  /** Los archivos de la persona. En computadora vienen con lo demás; en celular, solo al pedir la vista. */
  bajar(baja?: Descarga): Promise<ArchivosPersona> {
    const e = this.etapa,
      t = (n: string, color: boolean): Promise<Texture> => e.textura(n, { color }, baja?.de(e.archivo(n)));
    return (this.archivos ??= Promise.all([
      abrirPaquete(`${this.recursos}persona.bin`, baja?.de("persona.bin")),
      t("persona_albedo", true),
      t("persona_nra", false),
      abrirPaquete(`${this.recursos}manos.bin`, baja?.de("manos.bin")),
      t("manos_albedo", true),
      t("manos_nra", false),
    ]).catch((x: unknown) => {
      this.archivos = null;
      throw x;
    }));
  }
  traer(op: {
    vivo(): boolean;
    pose(): { x: number; z: number; cuerpo: number };
    alPisar(f: number): void;
    alListo(): void;
  }): Promise<Persona | null> {
    return (this.trae ??= (async () => {
      const e = this.etapa,
        r = e.r;
      try {
        const [m, map, nra, manos, piel, poros] = await this.bajar();
        if (!op.vivo()) return null;
        const p = new Persona(m.get("persona")!, map, nra),
          { x, z, cuerpo } = op.pose();
        p.ponerManos(manos.get("manos")!, piel, poros);
        p.alPisar = op.alPisar;
        for (const t of [map, nra, piel, poros]) {
          await siguiente();
          r.initTexture(t);
        }
        p.colocar(x, z, cuerpo);
        for (const mat of p.materiales) {
          p.malla.material = mat;
          try {
            await r.compileAsync(p.grupo, e.camara, e.escena);
          } catch {
            /* se compilará al usarla */
          }
        }
        if (!op.vivo()) {
          p.destruir();
          return null;
        }
        this.sombra = new SombraViva(new Vector3(...this.sol), 1.5, e.perfil.ligera ? 768 : 1152);
        this.moviles.add(p.grupo);
        for (const mat of p.materiales) {
          p.malla.material = mat;
          await siguiente();
          e.ensayar(e.escena);
        }
        await siguiente();
        p.enSombra(true);
        this.sombra.dibujar(r, this.moviles, x, 0.72, z);
        p.enSombra(false);
        p.grupo.visible = false;
        this.persona = p;
        op.alListo();
        e.aligerar();
        return p;
      } catch (x) {
        console.warn("Sin tercera persona:", x);
        this.trae = null;
        return null;
      }
    })());
  }
  destruir(): void {
    this.sombra?.destruir();
    this.persona?.destruir();
    this.sombra = null;
    this.persona = null;
  }
}
