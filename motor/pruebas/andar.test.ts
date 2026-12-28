import { readFileSync } from "node:fs";
import { Matrix4, Texture, Vector3 } from "three";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { gesto } from "../src/gente";
import { abrirPaquete } from "../src/paquete";
import { type Mano, Persona, type Postura } from "../src/persona";
import type { Gesto } from "../src/vecinos";

const dt = 1 / 60,
  ids = ["asesora", "cajero", "cliente", "clienta"] as const,
  tiendas = ["vivero", "zocalo"] as const;
beforeAll(() => {
  vi.stubGlobal("fetch", async (u: string) => new Response(readFileSync(new URL(u))));
});
async function trae(tienda: string, id: string): Promise<Persona> {
  const m = await abrirPaquete(new URL(`../../${tienda}/public/recursos/gente/${id}.bin`, import.meta.url).href),
    p = new Persona(m.get(id)!, new Texture(), new Texture());
  p.colocar(0, 0, 0);
  return p;
}
const mano = (): Mano => ({ p: new Vector3(), d: new Vector3(), u: new Vector3(), k: 0 });
/** Codo y muñeca de cada lado, sin el avance del cuerpo. */
function brazos(p: Persona): Vector3[] {
  const c = p.articulacion("pecho", new Vector3());
  return ["anteD", "manoD", "anteI", "manoI"].map((n) => p.articulacion(n, new Vector3()).sub(c));
}
/** Lo que más se estira una arista de la malla en esta postura, en metros: dos telas soldadas (las perneras, la manga al costado) dan decenas de cm. */
function estiron(p: Persona): { cm: number; y: number } {
  const g = p.malla.geometry,
    P = g.getAttribute("position"),
    J = g.getAttribute("skinIndex"),
    W = g.getAttribute("skinWeight"),
    I = g.index!,
    { bones, boneInverses } = p.malla.skeleton,
    M = bones.map((b, i) => new Matrix4().multiplyMatrices(b.matrixWorld, boneInverses[i]!)),
    a = new Vector3(),
    L = Array.from({ length: P.count }, (_, i) => {
      const s = new Vector3();
      for (let k = 0; k < 4; k++) {
        const w = W.getComponent(i, k);
        if (w) s.addScaledVector(a.fromBufferAttribute(P, i).applyMatrix4(M[J.getComponent(i, k)]!), w);
      }
      return s;
    }),
    R = Array.from({ length: P.count }, (_, i) => new Vector3().fromBufferAttribute(P, i));
  let cm = 0,
    y = 0;
  for (let i = 0; i < I.count; i++) {
    const u = I.getX(i),
      v = I.getX(i % 3 === 2 ? i - 2 : i + 1),
      d = (L[u]!.distanceTo(L[v]!) - R[u]!.distanceTo(R[v]!)) * 100;
    if (d > cm) [cm, y] = [d, R[u]!.y];
  }
  return { cm, y };
}
describe.each(tiendas.flatMap((t) => ids.map((id) => [t, id] as const)))("%s: %s", (tienda, id) => {
  it("camina con los brazos en contra de las piernas, sin tirones", async () => {
    const p = await trae(tienda, id),
      q: Postura = { x: 0, z: 0, giro: 0, mira: 0, cabeceo: 0 };
    let antes = brazos(p),
      salto = 0,
      contra = 0,
      dMin = 9,
      dMax = -9;
    for (let i = 0; i < 260; i++) {
      q.z -= 0.95 * dt;
      p.paso(dt, q);
      const b = brazos(p);
      if (i > 90) {
        b.forEach((v, k) => (salto = Math.max(salto, v.distanceTo(antes[k]!))));
        const pie = p.articulacion("pieD", new Vector3()).z - p.articulacion("pieI", new Vector3()).z,
          m = b[1]!.z - b[3]!.z;
        contra += Math.sign(-pie * m) / 169;
        dMin = Math.min(dMin, b[1]!.z);
        dMax = Math.max(dMax, b[1]!.z);
      }
      antes = b;
    }
    expect(salto).toBeLessThan(0.045); // 2,7 m/s: más es un tirón
    expect(contra).toBeGreaterThan(0.6);
    expect(dMax - dMin).toBeGreaterThan(0.22); // se ve que balancea
  });
  it("dobla la rodilla al pasar, casi la estira al pisar y la cadera no da tirones", async () => {
    const p = await trae(tienda, id),
      q: Postura = { x: 0, z: 0, giro: 0, mira: 0, cabeceo: 0 },
      P = (n: string): Vector3 => p.articulacion(n, new Vector3());
    let dobla = 0,
      recta = 9,
      alto = 0,
      tiron = 0,
      y1 = 0,
      y2 = 0;
    for (let i = 0; i < 300; i++) {
      q.z -= 0.95 * dt;
      p.paso(dt, q);
      const y = P("cadera").y;
      if (i > 100) {
        const a =
          P("piernaD")
            .sub(P("musloD"))
            .angleTo(P("pieD").sub(P("piernaD"))) * 57.3;
        dobla = Math.max(dobla, a);
        recta = Math.min(recta, a);
        alto = Math.max(alto, P("pieD").y - p.talla.tobillo);
        tiron = Math.max(tiron, Math.abs(y - 2 * y1 + y2) / dt / dt);
      }
      y2 = y1;
      y1 = y;
    }
    expect(dobla).toBeGreaterThan(50);
    expect(dobla).toBeLessThan(75);
    expect(recta).toBeLessThan(16);
    expect(alto).toBeGreaterThan(0.08); // el tobillo se despega del suelo
    expect(tiron, "aceleración de la cadera, m/s²").toBeLessThan(6);
  });
  it("ninguna tela une las dos piernas ni la manga con el cuerpo", async () => {
    const p = await trae(tienda, id),
      manos: [Mano, Mano] = [mano(), mano()],
      q: Postura = { x: 0, z: 0, giro: 0, mira: 0, cabeceo: 0, manos },
      v = { id, blanco: new Vector3(), a: { p: q, giro: 0 } } as never;
    // al levantar el brazo la axila estira de verdad; al andar, casi nada
    const peor = { anda: { cm: 0, y: 0 }, saluda: { cm: 0, y: 0 } };
    for (let i = 0; i < 300; i++) {
      if (i < 200) q.z -= 0.95 * dt;
      else manos.forEach((m, k) => (m.k = gesto("saluda", { p, v }, k, i * dt, m, null) ? 1 : 0));
      p.paso(dt, q);
      if (i > 90 && (i % 12 === 0 || i === 299)) {
        const e = estiron(p),
          k = i < 200 ? "anda" : "saluda";
        if (e.cm > peor[k].cm) peor[k] = e;
      }
    }
    expect(peor.anda.cm, `al andar, a ${peor.anda.y.toFixed(2)} m del suelo`).toBeLessThan(5);
    expect(peor.saluda.cm, `al saludar, a ${peor.saluda.y.toFixed(2)} m del suelo`).toBeLessThan(12);
  });
  it("las dos mangas siguen a su brazo por igual", async () => {
    const p = await trae(tienda, id),
      g = p.malla.geometry,
      P = g.getAttribute("position"),
      J = g.getAttribute("skinIndex"),
      W = g.getAttribute("skinWeight"),
      hombro = p.reposo("brazoD"),
      suma = [0, 0],
      n = [0, 0],
      deBrazo = new Set([5, 6, 8, 9]);
    let suelto = 0;
    for (let i = 0; i < P.count; i++) {
      const x = P.getX(i);
      // y el vientre y el pecho no siguen a ningún brazo
      if (P.getY(i) < hombro.y - 0.13 && Math.abs(x) < hombro.x - 0.07 && P.getY(i) > hombro.y - 0.4)
        for (let k = 0; k < 4; k++)
          if (deBrazo.has(J.getComponent(i, k))) suelto = Math.max(suelto, W.getComponent(i, k));
      // la cara de fuera de la manga, por debajo del hombro
      if (P.getY(i) > hombro.y - 0.08 || Math.abs(x) < hombro.x + 0.06) continue;
      const l = x > 0 ? 0 : 1;
      n[l]!++;
      for (let k = 0; k < 4; k++) if (J.getComponent(i, k) === 2) suma[l]! += W.getComponent(i, k);
    }
    expect(suelto, "tronco").toBeLessThan(0.1);
    for (const l of [0, 1]) expect(suma[l]! / n[l]!, l ? "izquierda" : "derecha").toBeLessThan(0.03);
  });
  it("al escuchar, pensar, explicar o saludar, los brazos no entran en el cuerpo ni chocan", async () => {
    for (const g of ["junta", "piensa", "explica", "saluda"] as Gesto[]) {
      const p = await trae(tienda, id),
        manos: [Mano, Mano] = [mano(), mano()],
        q: Postura = { x: 0, z: 0, giro: 0, mira: 0, cabeceo: 0, manos },
        v = { id, blanco: new Vector3(), a: { p: q, giro: 0 } } as never;
      // sube medio segundo, se queda y baja: también se mira el camino
      for (let i = 0; i < 180; i++) {
        const sube = i < 120 ? Math.min(1, i / 30) : Math.max(0, 1 - (i - 120) / 30);
        manos.forEach((m, k) => (m.k = gesto(g, { p, v }, k, i * dt, m, null) ? sube : 0));
        p.paso(dt, q);
        const [d, z, cd, ci] = ["manoD", "manoI", "anteD", "anteI"].map((n) => p.articulacion(n, new Vector3()));
        // el hueso va por dentro del brazo: que ninguno llegue a la superficie del tronco
        for (const m of [d!, z!, cd!, ci!]) expect(p.contorno!.sacar(m.clone(), 0), `${g}, cuadro ${i}`).toBe(false);
        expect(d!.distanceTo(z!), g).toBeGreaterThan(0.09);
      }
    }
  });
});
