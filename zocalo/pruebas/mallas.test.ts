import fs from "node:fs";
import { MeshoptDecoder } from "meshoptimizer/decoder";
import zlib from "node:zlib";
import { describe, expect, it } from "vitest";

const DE = "zocalo/public/recursos/",
  L = fs.readdirSync(DE).filter((f) => f.endsWith(".bin"));
/** Una normal en cero da un color imposible que, por el reflejo de la sala, deja todo negro. */
describe("las mallas empaquetadas de Al Cubo", () => {
  it.each(L)("%s no trae normales en cero", async (f) => {
    await MeshoptDecoder.ready;
    let b = fs.readFileSync(DE + f);
    if (b[0] === 0x1f && b[1] === 0x8b) b = zlib.gunzipSync(b);
    if (b.readUInt32LE(0) !== 0x44334954) return; // no es de mallas
    const lj = b.readUInt32LE(4),
      { nv, flujos } = JSON.parse(b.subarray(8, 8 + lj).toString()) as {
        nv: number;
        flujos: Record<string, [number, number, number]>;
      },
      [o, l, t] = flujos.nor!,
      sal = new Uint8Array(nv * t);
    MeshoptDecoder.decodeVertexBuffer(sal, nv, t, new Uint8Array(b.subarray(8 + lj + o, 8 + lj + o + l)));
    const n = new Int8Array(sal.buffer);
    let nulas = 0;
    for (let i = 0; i < nv; i++) if (Math.hypot(n[i * t]!, n[i * t + 1]!, n[i * t + 2]!) < 60) nulas++;
    expect(nulas).toBe(0);
  });
});
