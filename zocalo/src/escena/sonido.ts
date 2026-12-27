import { Sonido } from "@motor/sonido";

/** Pasos sobre concreto pulido, cartón, el clic de una pieza que encaja, ventiladores que arrancan y la calle detrás del vidrio. */
export class SonidoTaller extends Sonido {
  private aire: (() => void) | null = null;
  paso(f: number): void {
    const lado = Math.random() * 0.3 - 0.15;
    this.soplo({ f: 1500 + Math.random() * 500, q: 1.4, dura: 0.032, gana: 0.05 * f, pan: lado });
    this.soplo({ tipo: "lowpass", f: 420, dura: 0.06, gana: 0.07 * f, pan: lado });
    this.tonos([[118, 0.05 * f, 0.05]], 0, "sine", 0.6, lado);
  }
  /** Una caja que cae sobre chapa o sobre otra caja. */
  caja(f: number): void {
    const k = 0.9 + Math.random() * 0.2;
    this.soplo({ tipo: "lowpass", f: 900 * k, hasta: 220, dura: 0.11, gana: 0.17 * f });
    this.tonos(
      [
        [132 * k, 0.11 * f, 0.09],
        [236 * k, 0.04 * f, 0.05],
      ],
      0,
      "sine",
      0.62,
    );
    this.soplo({ f: 2600, q: 0.8, dura: 0.03, gana: 0.022 * f });
  }
  toma(): void {
    this.soplo({ f: 1900, hasta: 3100, q: 0.7, dura: 0.1, gana: 0.035, ataque: 0.03 });
  }
  /** Encaja: el primer clic es el seguro; el segundo, el golpe del plástico. */
  encaja(): void {
    this.tonos([
      [2350, 0.05, 0.035],
      [3900, 0.03, 0.02],
    ]);
    this.soplo({ f: 3400, q: 1.6, dura: 0.02, gana: 0.09 });
    this.tonos(
      [
        [1480, 0.055, 0.05],
        [2960, 0.02, 0.03],
      ],
      0.052,
    );
    this.soplo({ f: 2100, q: 1.2, dura: 0.028, gana: 0.07, cuando: 0.05 });
  }
  /** No entra: dos golpes sordos. */
  topa(): void {
    this.tonos([[164, 0.11, 0.11]], 0, "triangle", 0.8);
    this.tonos([[139, 0.1, 0.15]], 0.12, "triangle", 0.8);
  }
  tornillo(): void {
    for (let i = 0; i < 5; i++) this.soplo({ f: 2700 + i * 160, q: 5, dura: 0.022, gana: 0.03, cuando: i * 0.045 });
  }
  /** Arranque: el relé de la fuente, el pitido corto de la placa y los ventiladores. */
  enciende(bien: boolean): void {
    this.tonos([[210, 0.06, 0.04]], 0, "square", 0.7);
    this.ventiladores(true);
    if (bien) this.tonos([[1000, 0.05, 0.16]], 0.62, "square");
    else for (let i = 0; i < 3; i++) this.tonos([[620, 0.05, 0.16]], 0.62 + i * 0.3, "square");
  }
  ventiladores(si: boolean): void {
    if (!si) {
      this.aire?.();
      this.aire = null;
    } else
      this.aire ??= this.continuo(
        [
          { tipo: "lowpass", f: 320, q: 0.4, gana: 0.05 },
          { f: 780, q: 1.6, gana: 0.012 },
          { f: 205, q: 5, gana: 0.035 },
        ],
        1.6,
      );
  }
  protected override ambiente(): (() => void) | null {
    const sala = this.continuo(
      [
        { tipo: "lowpass", f: 180, q: 0.3, gana: 0.035 },
        { f: 1100, q: 0.3, gana: 0.0022 },
      ],
      1.5,
    );
    let vivo = true,
      id = 0;
    const calle = (): void => {
      if (!vivo) return;
      const pan = Math.random() * 1.4 - 0.7;
      this.soplo({ tipo: "lowpass", f: 260, hasta: 420, dura: 3.4, gana: 0.024, ataque: 1.5, pan });
      id = window.setTimeout(calle, 7000 + Math.random() * 11000);
    };
    id = window.setTimeout(calle, 2500);
    return () => {
      vivo = false;
      clearTimeout(id);
      sala?.();
      this.ventiladores(false);
    };
  }
}
