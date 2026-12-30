import { Sonido } from "@motor/sonido";
import { lim } from "@motor/suave";

/** Pasos sobre ladrillo, barro contra chapa, hojas que se rozan, tierra que se remueve, agua y pájaros fuera del invernadero. */
export class SonidoVivero extends Sonido {
  private chorro: (() => void) | null = null;
  private rio: { g: GainNode; p: StereoPannerNode } | null = null;
  private cauce = 0;
  private ultima = 0;
  paso(f: number): void {
    const lado = Math.random() * 0.3 - 0.15;
    this.soplo({ f: 620 + Math.random() * 260, q: 0.9, dura: 0.075, gana: 0.05 * f, pan: lado });
    this.soplo({ tipo: "highpass", f: 2600, dura: 0.035, gana: 0.014 * f, pan: lado });
    this.tonos([[92, 0.07 * f, 0.07]], 0, "sine", 0.55, lado);
  }
  maceta(f: number): void {
    const k = 0.96 + Math.random() * 0.1;
    this.tonos([
      [512 * k, 0.05 * f, 0.16],
      [1228 * k, 0.032 * f, 0.11],
      [2140 * k, 0.02 * f, 0.07],
      [3510 * k, 0.01 * f, 0.04],
    ]);
    this.tonos([[150, 0.11 * f, 0.1]], 0, "sine", 0.5);
    this.soplo({ f: 900, q: 0.6, dura: 0.05, gana: 0.05 * f });
  }
  hojas(): void {
    for (let i = 0; i < 6; i++)
      this.soplo({
        tipo: "highpass",
        f: 2400 + Math.random() * 1800,
        dura: 0.07 + Math.random() * 0.09,
        gana: 0.01 + Math.random() * 0.014,
        ataque: 0.02,
        cuando: i * 0.045 + Math.random() * 0.03,
        pan: Math.random() - 0.5,
      });
  }
  /** Tierra removida: un golpe sordo y granos que caen. */
  tierra(f: number): void {
    const t = performance.now();
    if (t - this.ultima < 65) return;
    this.ultima = t;
    const pan = Math.random() * 0.3 - 0.15;
    this.soplo({ tipo: "lowpass", f: 1100, hasta: 280, dura: 0.17, gana: 0.12 * f, ataque: 0.014, pan });
    this.tonos([[105, 0.05 * f, 0.08]], 0, "sine", 0.6, pan);
    for (let i = 0; i < 5; i++)
      this.soplo({
        f: 1500 + Math.random() * 2300,
        q: 2.4,
        dura: 0.016 + Math.random() * 0.02,
        gana: 0.034 * f * (0.3 + Math.random()),
        cuando: 0.03 + Math.random() * 0.17,
        pan: pan + Math.random() * 0.2,
      });
  }
  semillas(n: number): void {
    for (let i = 0; i < Math.min(9, n); i++)
      this.soplo({
        f: 3000 + Math.random() * 1800,
        q: 5,
        dura: 0.014,
        gana: 0.02 + Math.random() * 0.02,
        cuando: 0.12 + i * 0.035 + Math.random() * 0.02,
      });
  }
  /** La mata sale con sus raíces. */
  tiron(): void {
    this.soplo({ f: 700, hasta: 1900, q: 0.7, dura: 0.2, gana: 0.06, ataque: 0.09 });
    for (let i = 0; i < 7; i++)
      this.soplo({
        f: 1200 + Math.random() * 1600,
        q: 3,
        dura: 0.02,
        gana: 0.03 + Math.random() * 0.03,
        cuando: 0.05 + Math.random() * 0.16,
      });
  }
  /** Algo cae en la canasta de mimbre. */
  cae(): void {
    const k = 0.9 + Math.random() * 0.25;
    this.tonos(
      [
        [188 * k, 0.07, 0.09],
        [410 * k, 0.02, 0.05],
      ],
      0,
      "sine",
      0.7,
    );
    this.soplo({ f: 1300 * k, q: 1.2, dura: 0.045, gana: 0.04 });
  }
  agua(si: boolean): void {
    if (!si) {
      this.chorro?.();
      this.chorro = null;
    } else
      this.chorro ??= this.continuo([
        { tipo: "highpass", f: 3400, q: 0.5, gana: 0.016 },
        { f: 1250, q: 0.8, gana: 0.022 },
        { f: 520, q: 1.1, gana: 0.02 },
      ]);
  }
  /** El canal se oye más cuanto más cerca. */
  arroyo(k: number, pan: number): void {
    this.cauce = k;
    const c = this.ctx;
    if (!this.rio || !c) return;
    this.rio.g.gain.setTargetAtTime(k * 0.5, c.currentTime, 0.25);
    this.rio.p.pan.setTargetAtTime(lim(pan, -1, 1) * 0.7, c.currentTime, 0.25);
  }
  /** Hierro que gira en su bisagra: un quejido que sube al abrir y baja al cerrar. */
  reja(abre: boolean, pan: number): void {
    if (abre) this.pestillo(pan);
    for (let i = 0; i < 5; i++) {
      const f = (abre ? 430 + i * 45 : 640 - i * 45) + Math.random() * 40;
      this.soplo({ f, hasta: f * (abre ? 1.25 : 0.8), q: 22, dura: 0.2, gana: 0.05 + Math.random() * 0.03, ataque: 0.06, cuando: 0.1 + i * 0.16 + Math.random() * 0.04, pan });
    }
    this.soplo({ tipo: "lowpass", f: 240, dura: 1, gana: 0.03, ataque: 0.3, pan });
  }
  /** El pestillo de la reja. */
  pestillo(pan: number): void {
    this.tonos([[1480, 0.03, 0.09], [2310, 0.02, 0.07], [3720, 0.01, 0.04]], 0, "sine", 0.96, pan);
    this.tonos([[190, 0.07, 0.08]], 0, "sine", 0.6, pan);
    this.soplo({ f: 2100, q: 1.2, dura: 0.03, gana: 0.05, pan });
  }
  campana(): void {
    this.tonos([
      [1318, 0.07, 1.3],
      [2637, 0.03, 0.9],
      [3951, 0.014, 0.5],
    ]);
    this.tonos(
      [
        [1760, 0.05, 1.1],
        [3520, 0.018, 0.6],
      ],
      0.16,
    );
  }

  protected override ambiente(): (() => void) | null {
    let vivo = true,
      id = 0;
    const c = this.ctx!,
      brisa = c.createBufferSource(),
      f = c.createBiquadFilter(),
      g = c.createGain(),
      lfo = c.createOscillator(),
      lg = c.createGain(),
      n = c.createBuffer(1, c.sampleRate * 2, c.sampleRate),
      d = n.getChannelData(0);
    let u = 0;
    for (let i = 0; i < d.length; i++) {
      u += (Math.random() * 2 - 1 - u) * 0.06;
      d[i] = u * 3;
    }
    for (let i = 0; i < 2000; i++) {
      const k = i / 2000;
      d[i] = d[i]! * k + d[d.length - 2000 + i]! * (1 - k);
    }
    brisa.buffer = n;
    brisa.loop = true;
    brisa.loopEnd = 2 - 2000 / c.sampleRate;
    f.type = "lowpass";
    f.frequency.value = 420;
    g.gain.value = 0.022;
    lfo.frequency.value = 0.09;
    lg.gain.value = 0.012;
    lfo.connect(lg).connect(g.gain);
    brisa.connect(f).connect(g).connect(this.salida!);
    brisa.start();
    lfo.start();
    const canta = (): void => {
      if (!vivo) return;
      const pan = Math.random() * 1.6 - 0.8,
        base = 2900 + Math.random() * 1600,
        notas = 2 + Math.floor(Math.random() * 4),
        sube = Math.random() > 0.5 ? 1.22 : 0.84;
      for (let i = 0; i < notas; i++)
        this.tonos(
          [[base * (1 + Math.random() * 0.08), 0.008 + Math.random() * 0.006, 0.09 + Math.random() * 0.05]],
          i * (0.12 + Math.random() * 0.05),
          "sine",
          sube,
          pan,
        );
      id = window.setTimeout(canta, 3500 + Math.random() * 7500);
    };
    id = window.setTimeout(canta, 1800);
    // el canal: ruido en tres bandas y burbujas sueltas
    const agua = c.createBufferSource(),
      rg = c.createGain(),
      rp = c.createStereoPanner();
    agua.buffer = n;
    agua.loop = true;
    agua.loopEnd = brisa.loopEnd;
    agua.playbackRate.value = 3.1;
    rg.gain.value = 0;
    rg.connect(rp).connect(this.salida!);
    for (const [fq, q, a] of [
      [430, 1.1, 0.1],
      [980, 1.6, 0.13],
      [2300, 0.9, 0.09],
    ] as const) {
      const b = c.createBiquadFilter(),
        v = c.createGain();
      b.type = "bandpass";
      b.frequency.value = fq;
      b.Q.value = q;
      v.gain.value = a;
      agua.connect(b).connect(v).connect(rg);
    }
    agua.start();
    this.rio = { g: rg, p: rp };
    let gota = 0;
    const burbuja = (): void => {
      if (!vivo) return;
      if (this.cauce > 0.12) {
        const b = 420 + Math.random() * 620;
        this.tonos(
          [[b, 0.011 * this.cauce * (0.4 + Math.random()), 0.045 + Math.random() * 0.05]],
          0,
          "sine",
          1.5 + Math.random() * 0.7,
          rp.pan.value,
        );
      }
      gota = window.setTimeout(burbuja, 60 + Math.random() * 260);
    };
    burbuja();
    return () => {
      vivo = false;
      clearTimeout(id);
      clearTimeout(gota);
      brisa.stop();
      lfo.stop();
      agua.stop();
      g.disconnect();
      rp.disconnect();
      this.rio = null;
    };
  }
}
