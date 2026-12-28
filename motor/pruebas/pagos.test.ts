import jsQR from "jsqr";
import { describe as grupo, expect, it } from "vitest";
import { soles } from "../src/dinero";
import {
  avisoPago,
  CON_CCI,
  CON_CUENTA,
  describe,
  envios,
  impide,
  type Pago,
  PAGOS,
  POR_DIA,
  POR_ENVIO,
  SIN_PAGO,
  textoQr,
  validarPago,
} from "../src/pagos";
import { qr } from "../src/qr";
grupo("pagos", () => {
  it("parte los envíos sin perder un céntimo", () => {
    for (const t of [0.5, 65, 499.99, 500, 500.01, 1234.56, 1999.99, 2000])
      for (const p of ["yape", "plin"] as Pago[]) {
        const E = envios(p, t);
        expect(Math.round(E.reduce((a, b) => a + b, 0) * 100), `${p} ${t}`).toBe(Math.round(t * 100));
        expect(Math.max(...E)).toBeLessThanOrEqual(POR_ENVIO);
        expect(Math.min(...E)).toBeGreaterThan(0);
        expect(E.length).toBe(Math.ceil(Math.round(t * 100) / (POR_ENVIO * 100)));
      }
    expect(envios("banco", 9000)).toEqual([9000]);
  });
  it("avisa del límite y lo impide solo cuando no alcanza", () => {
    expect(impide("yape", POR_DIA)).toBeNull();
    expect(impide("yape", POR_DIA + 0.01)).toContain(soles(POR_DIA));
    for (const p of ["banco", "tarjeta", "recibir"] as Pago[]) {
      expect(impide(p, 20_000)).toBeNull();
      expect(avisoPago(p, 20_000)).toBeNull();
    }
    expect(avisoPago("yape", 500)).toBeNull();
    expect(avisoPago("yape", 1200)).toContain("3 pagos");
    expect(avisoPago("plin", 1800)).toContain(soles(1500));
    expect(avisoPago("plin", 1500)).not.toContain(soles(1500));
    expect(avisoPago("yape", 2500)).toBeNull();
  });
  it("valida lo elegido", () => {
    expect(validarPago(SIN_PAGO, 50).pago).toBeTruthy();
    expect(validarPago({ ...SIN_PAGO, pago: "yape" }, 50)).toEqual({});
    expect(validarPago({ ...SIN_PAGO, pago: "yape" }, 3000).pago).toContain("Yape no alcanza");
    expect(validarPago({ ...SIN_PAGO, pago: "banco" }, 50)).toEqual({ banco: expect.any(String) });
    expect(validarPago({ ...SIN_PAGO, pago: "banco", banco: "BCP" }, 50)).toEqual({});
  });
  it("se describe en una línea", () => {
    expect(describe({ ...SIN_PAGO, pago: "plin" }, 80)).toBe("Plin");
    expect(describe({ ...SIN_PAGO, pago: "yape" }, 1100)).toBe("Yape, en 3 pagos");
    expect(describe({ ...SIN_PAGO, pago: "banco", banco: "BCP" }, 1)).toBe("Transferencia desde BCP");
    expect(describe({ ...SIN_PAGO, pago: "banco", banco: CON_CCI.at(-1)! }, 1)).toBe("Transferencia desde otro banco");
    expect(describe({ ...SIN_PAGO, pago: "tarjeta" }, 1)).toBe("Tarjeta de débito");
    expect(describe({ ...SIN_PAGO, pago: "tarjeta", cuotas: 12 }, 1)).toBe("Tarjeta de crédito, en 12 cuotas");
    expect(new Set([...CON_CUENTA, ...CON_CCI]).size).toBe(CON_CUENTA.length + CON_CCI.length);
    expect(Object.keys(PAGOS)).toHaveLength(5);
  });
  it("el código se lee con un lector de verdad y solo dice que no cobra", () => {
    for (const t of ["Tornillo Suelto", "Tierra Suelta"]) {
      const q = qr(textoQr(t), 4),
        k = 6,
        n = q.n * k,
        px = new Uint8ClampedArray(n * n * 4).fill(255);
      for (let y = 0; y < n; y++)
        for (let x = 0; x < n; x++)
          if (q.lleno(Math.floor(x / k), Math.floor(y / k))) px.fill(0, (y * n + x) * 4, (y * n + x) * 4 + 3);
      const leido = jsQR(px, n, n);
      expect(leido?.data).toBe(textoQr(t));
      expect(leido!.data).toContain("no cobra nada");
      expect(leido!.data).not.toMatch(/https?:|\d{6,}/);
    }
  });
});
