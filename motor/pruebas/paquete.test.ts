import { readFileSync } from "node:fs";
import { Vector3 } from "three";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { abrirPaquete, type Malla } from "../src/paquete";

const abre = (r: string, avance?: (n: number) => void): Promise<Map<string, Malla>> =>
  abrirPaquete(new URL(`../../${r}.bin`, import.meta.url).href, avance);
beforeAll(() => {
  vi.stubGlobal("fetch", async (u: string) => new Response(readFileSync(new URL(u))));
});

describe("los paquetes de modelos", () => {
  it.each([
    "vivero/public/recursos/detalle/lavanda",
    "vivero/public/recursos/detalle/hortensia",
    "vivero/public/recursos/persona",
    "zocalo/public/recursos/detalle/inti-60",
    "zocalo/public/recursos/gente/asesora",
  ])("%s se abre entero y sin vértices sueltos", async (r) => {
    const M = await abre(r),
      v = new Vector3();
    expect(M.size).toBeGreaterThan(0);
    for (const [n, m] of M) {
      const { position: p, normal: N, viva } = m.geo.attributes,
        ix = m.geo.index!,
        talla = m.caja.getSize(new Vector3()).length(),
        toca = m.caja.clone().makeEmpty();
      let mayor = 0,
        torcidas = 0;
      for (let i = 0; i < p!.count; i++) {
        toca.expandByPoint(v.fromBufferAttribute(p!, i));
        if (Math.abs(v.fromBufferAttribute(N!, i).length() - 1) > 0.03) torcidas++;
      }
      for (let i = 0; i < ix.count; i++) mayor = Math.max(mayor, ix.getX(i));
      // la caja se midió al empaquetar: si coincide, cada punto está en su sitio
      expect(toca.min.distanceTo(m.caja.min) + toca.max.distanceTo(m.caja.max), n).toBeLessThan(talla * 0.001);
      expect(torcidas, n).toBe(0);
      expect(mayor, n).toBeLessThan(p!.count);
      expect(m.niveles.at(-1)![0] + m.niveles.at(-1)![1], n).toBeLessThanOrEqual(ix.count);
      if (viva)
        for (let i = 0; i < viva.count; i += 97) expect(Number.isFinite(viva.getX(i) + viva.getW(i)), n).toBe(true);
    }
  });
  it("cede el paso mientras trabaja, para no congelar la pantalla", async () => {
    let huecos = 0,
      sigue = true;
    const late = (): void => {
      huecos++;
      if (sigue) setImmediate(late);
    };
    const abriendo = abre("vivero/public/recursos/detalle/hortensia");
    // solo cuenta desde que el archivo ya está en la memoria
    await new Promise((r) => setTimeout(r, 5));
    setImmediate(late);
    await abriendo;
    sigue = false;
    expect(huecos).toBeGreaterThan(3);
  });
  it("avisa de cuánto va bajando", async () => {
    let n = 0;
    await abre("vivero/public/recursos/detalle/echeveria", (b) => (n += b));
    expect(n).toBe(readFileSync(new URL("../../vivero/public/recursos/detalle/echeveria.bin", import.meta.url)).length);
  });
  it("recoge lo que el documento ya pidió, una sola vez y solo si llegó bien", async () => {
    const u = new URL("../../vivero/public/recursos/carretilla.bin", import.meta.url).href,
      lee = (): Response => new Response(readFileSync(new URL(u))),
      red = vi.fn(async () => lee());
    vi.stubGlobal("fetch", red);
    vi.stubGlobal("adelanto", { "carretilla.bin": Promise.resolve(lee()) });
    expect((await abrirPaquete(u)).size).toBeGreaterThan(0);
    expect(red).toHaveBeenCalledTimes(0);
    expect((await abrirPaquete(u)).size).toBeGreaterThan(0); // la respuesta ya se gastó: se pide otra
    expect(red).toHaveBeenCalledTimes(1);
    for (const mala of [null, new Response("no está", { status: 503 })]) {
      vi.stubGlobal("adelanto", { "carretilla.bin": Promise.resolve(mala) });
      expect((await abrirPaquete(u)).size).toBeGreaterThan(0);
    }
    expect(red).toHaveBeenCalledTimes(3);
  });
  it("rechaza un archivo que no es un paquete", async () => {
    vi.stubGlobal("fetch", async () => new Response(new Uint8Array(64)));
    await expect(abrirPaquete("nada.bin")).rejects.toThrow("no es un paquete");
    vi.stubGlobal("fetch", async () => new Response("no está", { status: 404 }));
    await expect(abrirPaquete("nada.bin")).rejects.toThrow("404");
  });
});
