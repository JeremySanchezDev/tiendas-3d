/** Sonidos hechos al vuelo con WebAudio: nada que descargar. Empieza apagado y solo arranca tras un gesto de la persona. */
export class Sonido {
  protected ctx: AudioContext | null = null;
  protected salida: GainNode | null = null;
  private ruidoBuf: AudioBuffer | null = null;
  private on = false;
  private fondo: (() => void) | null = null;
  private reloj = 0;
  get activo(): boolean {
    return this.on;
  }
  encender(si: boolean): void {
    this.on = si;
    clearTimeout(this.reloj);
    if (!si) {
      this.salida?.gain.setTargetAtTime(0, this.ctx!.currentTime, 0.08);
      this.reloj = window.setTimeout(() => {
        this.fondo?.();
        this.fondo = null;
        void this.ctx?.suspend();
      }, 400);
      return;
    }
    if (!this.ctx) {
      try {
        this.ctx = new AudioContext({ latencyHint: "interactive" });
      } catch {
        this.on = false;
        return;
      }
      const c = this.ctx,
        comp = c.createDynamicsCompressor();
      this.salida = c.createGain();
      this.salida.gain.value = 0;
      this.salida.connect(comp).connect(c.destination);
      const b = c.createBuffer(1, c.sampleRate, c.sampleRate),
        d = b.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      this.ruidoBuf = b;
      document.addEventListener("visibilitychange", () => {
        if (!this.on) return;
        if (document.hidden) void this.ctx?.suspend();
        else void this.ctx?.resume();
      });
    }
    void this.ctx.resume();
    this.salida!.gain.setTargetAtTime(0.8, this.ctx.currentTime, 0.1);
    this.fondo ??= this.ambiente();
  }
  /** Sonido continuo de fondo; devuelve cómo pararlo. */
  protected ambiente(): (() => void) | null {
    return null;
  }
  /** Soplo de ruido filtrado. */
  protected soplo(o: {
    tipo?: BiquadFilterType;
    f: number;
    q?: number;
    dura: number;
    gana: number;
    ataque?: number;
    cuando?: number;
    hasta?: number;
    pan?: number;
  }): void {
    if (!this.on || !this.ctx) return;
    const c = this.ctx,
      t = c.currentTime + (o.cuando ?? 0),
      s = c.createBufferSource(),
      f = c.createBiquadFilter(),
      g = c.createGain(),
      p = c.createStereoPanner();
    s.buffer = this.ruidoBuf;
    s.loop = true;
    f.type = o.tipo ?? "bandpass";
    f.frequency.setValueAtTime(o.f, t);
    if (o.hasta) f.frequency.exponentialRampToValueAtTime(o.hasta, t + o.dura);
    f.Q.value = o.q ?? 0.8;
    p.pan.value = o.pan ?? 0;
    g.gain.setValueAtTime(1e-4, t);
    g.gain.linearRampToValueAtTime(o.gana, t + (o.ataque ?? 0.004));
    g.gain.exponentialRampToValueAtTime(1e-4, t + o.dura);
    s.connect(f).connect(g).connect(p).connect(this.salida!);
    s.start(t, Math.random() * 0.8);
    s.stop(t + o.dura + 0.02);
  }
  /** Tonos que se apagan: [frecuencia, ganancia, duración][] */
  protected tonos(m: [number, number, number][], cuando = 0, onda: OscillatorType = "sine", baja = 1, pan = 0): void {
    if (!this.on || !this.ctx) return;
    const c = this.ctx,
      t = c.currentTime + cuando,
      p = c.createStereoPanner();
    p.pan.value = pan;
    p.connect(this.salida!);
    for (const [f, a, d] of m) {
      const o = c.createOscillator(),
        g = c.createGain();
      o.type = onda;
      o.frequency.setValueAtTime(f, t);
      if (baja !== 1) o.frequency.exponentialRampToValueAtTime(f * baja, t + d);
      g.gain.setValueAtTime(1e-4, t);
      g.gain.linearRampToValueAtTime(a, t + 0.003);
      g.gain.exponentialRampToValueAtTime(1e-4, t + d);
      o.connect(g).connect(p);
      o.start(t);
      o.stop(t + d + 0.02);
    }
  }
  /** Ruido filtrado que suena hasta que se le diga. Devuelve cómo apagarlo. */
  protected continuo(
    capas: { tipo?: BiquadFilterType; f: number; q?: number; gana: number }[],
    entra = 0.1,
  ): (() => void) | null {
    if (!this.on || !this.ctx) return null;
    const c = this.ctx,
      t = c.currentTime,
      s = c.createBufferSource(),
      g = c.createGain();
    s.buffer = this.ruidoBuf;
    s.loop = true;
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(1, t + entra);
    g.connect(this.salida!);
    for (const q of capas) {
      const f = c.createBiquadFilter(),
        a = c.createGain();
      f.type = q.tipo ?? "bandpass";
      f.frequency.value = q.f;
      f.Q.value = q.q ?? 0.8;
      a.gain.value = q.gana;
      s.connect(f).connect(a).connect(g);
    }
    s.start(t, Math.random() * 0.8);
    return () => {
      const n = c.currentTime;
      g.gain.cancelScheduledValues(n);
      g.gain.setValueAtTime(g.gain.value, n);
      g.gain.linearRampToValueAtTime(0, n + 0.16);
      s.stop(n + 0.2);
    };
  }
  clic(): void {
    this.tonos([
      [1900, 0.025, 0.03],
      [2900, 0.012, 0.02],
    ]);
  }
  /** El lector, al pasar un producto. */
  lector(): void {
    this.tonos([[2400, 0.045, 0.1]]);
  }
  no(): void {
    this.tonos([[330, 0.05, 0.16]]);
  }
  bien(): void {
    this.tonos([
      [1046, 0.05, 0.5],
      [2093, 0.018, 0.35],
    ]);
    this.tonos(
      [
        [1568, 0.05, 0.7],
        [3136, 0.014, 0.4],
      ],
      0.11,
    );
  }
  /** El doble pitido de un pago que entra. */
  cobra(): void {
    this.tonos([
      [1480, 0.035, 0.1],
      [2960, 0.01, 0.07],
    ]);
    this.tonos(
      [
        [1976, 0.042, 0.26],
        [3952, 0.012, 0.16],
      ],
      0.1,
    );
  }
  destruir(): void {
    clearTimeout(this.reloj);
    this.on = false;
    this.fondo?.();
    this.fondo = null;
    void this.ctx?.close();
    this.ctx = null;
  }
}
