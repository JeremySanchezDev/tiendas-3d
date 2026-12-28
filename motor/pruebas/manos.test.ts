import { readFileSync } from "node:fs";
import { PerspectiveCamera, type SkinnedMesh, Texture, Vector3 } from "three";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { abrirPaquete, type Malla } from "../src/paquete";
import { Persona } from "../src/persona";

const leer = (tienda: string, r: string): Promise<Map<string, Malla>> =>
    abrirPaquete(new URL(`../../${tienda}/public/recursos/${r}.bin`, import.meta.url).href),
  t = (): Texture => new Texture();
beforeAll(() => {
  vi.stubGlobal("fetch", async (u: string) => new Response(readFileSync(new URL(u))));
});
/** Dos segundos quieta, mirando con sus ojos hacia `mira`. Devuelve dónde queda cada hueso de las manos en la vista (−1..1) y en el mundo. */
async function mirar(tienda: string, mira: number, aspecto: number, x = 2, z = -1, giro = 0.7) {
  const p = new Persona((await leer(tienda, "persona")).get("persona")!, t(), t()),
    c = new PerspectiveCamera(aspecto < 1 ? 76 : 62, aspecto, 0.06, 70);
  p.ponerManos((await leer(tienda, "manos")).get("manos")!, t(), t());
  c.rotation.order = "YXZ";
  c.position.set(x - Math.sin(giro) * 0.11, 1.66, z - Math.cos(giro) * 0.11);
  c.rotation.set(mira, giro, 0);
  c.updateMatrixWorld();
  for (let i = 0; i < 120; i++) p.paso(1 / 60, { x, z, giro, mira: giro, cabeceo: mira, ojos: c });
  p.grupo.updateMatrixWorld();
  const manos = p.grupo.getObjectByName("manos") as SkinnedMesh,
    huesos = manos.skeleton.bones.map((b) =>
      new Vector3().setFromMatrixPosition(b.matrixWorld).applyMatrix4(p.grupo.matrixWorld),
    ),
    n = huesos.length / 2;
  return { p, c, manos, huesos, n, vista: huesos.map((h) => h.clone().project(c)) };
}
describe.each(["vivero", "zocalo"])("las manos propias en %s", (tienda) => {
  it.each([
    ["horizontal", 1.7],
    ["vertical", 0.5],
  ])("quieta y mirando al frente, los brazos cuelgan fuera de la vista, en %s", async (_, aspecto) => {
    const { huesos, vista } = await mirar(tienda, -0.2, aspecto);
    for (const v of vista) expect(Math.abs(v.x) < 1 && Math.abs(v.y) < 1 && v.z < 1).toBe(false);
    for (const h of huesos) expect(h.y).toBeLessThan(1.25);
  });
  it.each([
    ["andando", 1.3],
    ["deprisa", 2.8],
  ])("%s asoman por abajo, de una en una, y vuelven a salir", async (_, v) => {
    const { p, c, manos, n } = await mirar(tienda, -0.2, 1.7),
      s = Math.sin(0.7),
      k = Math.cos(0.7),
      veces = [0, 0, 0],
      w = new Vector3();
    for (let i = 1; i <= 240; i++) {
      const d = (v * i) / 60,
        x = 2 - s * d,
        z = -1 - k * d;
      c.position.set(x - s * 0.11, 1.66, z - k * 0.11);
      c.updateMatrixWorld();
      p.paso(1 / 60, { x, z, giro: 0.7, mira: 0.7, cabeceo: -0.2, ojos: c });
      p.grupo.updateMatrixWorld();
      const alta = [0, 1].map((l) =>
        Math.max(
          ...manos.skeleton.bones.slice(l * n + 1, (l + 1) * n).map((b) => {
            w.setFromMatrixPosition(b.matrixWorld).applyMatrix4(p.grupo.matrixWorld).project(c);
            return w.z < 1 ? w.y : -9;
          }),
        ),
      );
      for (const y of alta) expect(y).toBeLessThan(-0.55);
      if (i > 60) {
        if (alta[0]! > -1) veces[0]!++;
        if (alta[1]! > -1) veces[1]!++;
        if (alta[0]! > -1 && alta[1]! > -1) veces[2]!++;
      }
    }
    for (const l of [0, 1]) {
      expect(veces[l]).toBeGreaterThan(8);
      expect(veces[l]).toBeLessThan(110);
    }
    expect(veces[2]).toBe(0);
  });
  it("al bajar la mirada se ven las dos", async () => {
    const { vista, n } = await mirar(tienda, -1.25, 1.7);
    for (const l of [0, 1])
      for (const v of vista.slice(l * n + 1, (l + 1) * n)) {
        expect(Math.abs(v.x)).toBeLessThan(1);
        expect(Math.abs(v.y)).toBeLessThan(1);
      }
  });
  it("van derechas: los dedos siguen al antebrazo, sin torcer la muñeca más de lo que puede", async () => {
    for (const mira of [-0.2, -1.3]) {
      const { huesos, n } = await mirar(tienda, mira, 1.7);
      for (const i of [0, 1]) {
        const [ante, mano, medio] = [huesos[i * n]!, huesos[i * n + 1]!, huesos[i * n + 2 + 6]!],
          a = mano.clone().sub(ante).normalize(),
          b = medio.clone().sub(mano).normalize();
        expect(a.angleTo(b)).toBeLessThan(1);
      }
    }
  });
  it("el cuerpo solo se dibuja sin cabeza con los propios ojos, y su sombra lo lleva entero", async () => {
    const { p } = await mirar(tienda, -1.3, 1.7),
      todos = p.malla.geometry.index!.count,
      sin = p.malla.geometry.drawRange.count;
    expect(sin).toBeLessThan(todos * 0.9);
    p.enSombra(true);
    expect(p.malla.geometry.drawRange.count).toBe(todos);
    p.enSombra(false);
    p.paso(1 / 60, { x: 2, z: -1, giro: 0.7, mira: 0.7, cabeceo: 0 });
    expect(p.malla.geometry.drawRange.count).toBeGreaterThan(sin);
  });
});
