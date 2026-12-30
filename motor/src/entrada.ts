import { lim } from "./suave";
export interface Palanca {
  x0: number;
  y0: number;
  x: number;
  y: number;
}
export interface Manos {
  /** toque o clic corto */ tocar(x: number, y: number, tactil: boolean): void;
  /** arrastre, en píxeles; (x, y) es dónde está ahora */ arrastrar(dx: number, dy: number, x: number, y: number): void;
  soltar(vx: number, vy: number): void;
  agarrar(x: number, y: number, tactil: boolean): void;
  /** dos dedos que se mueven juntos cuando no se camina; llega (0, 0) al apoyar el segundo */ desplazar?(
    dx: number,
    dy: number,
  ): void;
  /** una tecla pulsada; true si ya se usó y no debe caminar */ tecla?(codigo: string, repetida: boolean): boolean;
  /** puntero sin pulsar (solo ratón) */ pasar(x: number, y: number): void;
  salir(): void;
  rueda(d: number): void;
  pellizcar(f: number): void;
  palanca(p: Palanca | null): void;
  moverse(): void;
  escapar(): void;
  /** cambió cómo mira el ratón. `desde`: dónde se hizo el clic que lo tomó */ raton?(q: Raton, desde?: [number, number]): void;
}
/** preso: no se ve, mueve la vista y apunta el centro · libre: el cursor de siempre, y se mira arrastrando */
export type Raton = "preso" | "libre";
const CAMINAR: Record<string, [number, number, number]> = {
  KeyW: [1, 0, 0],
  ArrowUp: [1, 0, 0],
  KeyS: [-1, 0, 0],
  ArrowDown: [-1, 0, 0],
  KeyA: [0, -1, 0],
  KeyD: [0, 1, 0],
  ArrowLeft: [0, 0, 1],
  ArrowRight: [0, 0, -1],
  KeyQ: [0, 0, 1],
  KeyE: [0, 0, -1],
};
const RADIO = 54,
  /** con el ratón preso, cada punto que se mueve gira más que al arrastrar */ SENSIBLE = 1.5,
  /** algunos equipos mandan un salto suelto al mover rápido: no se le hace caso */ SALTO = 400,
  /** al salir con Esc, el navegador no deja volver a capturarlo durante algo más de un segundo: se insiste cada tanto */ INSISTE = 250,
  VECES = 10,
  /** donde el navegador nunca deja capturarlo: parte de la pantalla, a cada lado, donde empujar hacia afuera sigue girando la vista */ ORILLA = 0.06;

const espera = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms));

/** Ratón, teclado y dedos convertidos en intenciones. En pantallas táctiles, la zona baja izquierda es una palanca que aparece donde pones el dedo. */
export class Entrada {
  private teclas = new Set<string>();
  private dedos = new Map<
    number,
    { x: number; y: number; x0: number; y0: number; t: number; lejos: number; es: "mirar" | "palanca"; tactil: boolean }
  >();
  private vx = 0;
  private vy = 0;
  private tv = 0;
  private quita: (() => void)[] = [];
  /** un clic en la escena deja preso el ratón: se mira con solo moverlo. Esc lo suelta */ presa = false;
  /** lo soltó la página, no quien visita: al terminar vuelve a quedar preso */ private vuelve = false;
  /** false durante una ficha: solo se gira la planta */ caminar = true;
  activa = true;
  constructor(
    private readonly el: HTMLElement,
    private readonly m: Manos,
  ) {
    const on = <K extends keyof HTMLElementEventMap>(
      o: EventTarget,
      t: K | string,
      f: (e: never) => void,
      op?: AddEventListenerOptions,
    ): void => {
      o.addEventListener(t, f as EventListener, op);
      this.quita.push(() => o.removeEventListener(t, f as EventListener, op));
    };
    on(el, "pointerdown", (e: PointerEvent) => this.baja(e));
    on(el, "pointermove", (e: PointerEvent) => this.mueve(e));
    on(el, "pointerup", (e: PointerEvent) => this.sube(e, false));
    on(el, "pointercancel", (e: PointerEvent) => this.sube(e, true));
    on(el, "lostpointercapture", (e: PointerEvent) => {
      if (this.dedos.has(e.pointerId)) this.sube(e, true);
    });
    on(el, "pointerleave", (e: PointerEvent) => {
      this.cursor = null;
      this.empuja = 0;
      if (e.pointerType !== "touch" && this.raton === "libre") m.salir();
    });
    on(el, "contextmenu", (e: Event) => e.preventDefault());
    on(
      el,
      "wheel",
      (e: WheelEvent) => {
        e.preventDefault();
        if (e.ctrlKey) m.pellizcar(Math.exp(-e.deltaY * 0.01));
        else m.rueda(lim(e.deltaMode === 1 ? e.deltaY * 30 : e.deltaY, -160, 160));
      },
      { passive: false },
    );
    on(el, "dragstart", (e: Event) => e.preventDefault());
    on(window, "keydown", (e: KeyboardEvent) => this.tecla(e, true));
    on(window, "keyup", (e: KeyboardEvent) => this.tecla(e, false));
    on(document, "pointerlockchange", () => {
      if (this.capturado) {
        /* quien visita no nota el cambio: sigue caminando y el punto sigue en su sitio */
        this.fijo = false;
        this.cursor = null;
        this.estrena = true;
      } else {
        this.estrena = false;
        if (!this.fijo) this.suelta();
      }
      this.avisa();
    });
    on(window, "blur", () => this.suelta());
    on(document, "visibilitychange", () => {
      if (document.hidden) this.suelta();
    });
  }
  /** mira con el ratón aunque el navegador todavía no lo haya entregado: se esconde el cursor y cuenta lo que se mueve */ private fijo = false;
  /** dónde quedó el cursor escondido */ private cursor: [number, number] | null = null;
  /** empuja contra una orilla: -1 a la izquierda, 1 a la derecha */ private empuja = 0;
  /** recién capturado: el primer movimiento trae el salto hasta el centro, y no es de la mano */ private estrena = false;
  private dicho: Raton = "libre";
  private get capturado(): boolean {
    return document.pointerLockElement === this.el;
  }
  get raton(): Raton {
    return this.capturado || this.fijo ? "preso" : "libre";
  }
  private avisa(desde?: [number, number]): void {
    if (this.dicho === this.raton) return;
    this.dicho = this.raton;
    this.m.raton?.(this.raton, desde);
  }
  /** esta ventana nunca deja capturar el ratón: no hay que insistir */ private nunca = false;
  /** cambia cada vez que se pide o se suelta: así un intento viejo no hace nada al llegar tarde */ private intento = 0;
  private async capturar(): Promise<boolean> {
    try {
      await this.el.requestPointerLock();
      /* hay navegadores que no avisan al terminar: se les da un momento */
      for (let i = 0; i < 6 && !this.capturado; i++) await espera(25);
    } catch (e) {
      if (/^(WrongDocument|NotSupported|Type)Error$/.test((e as Error).name)) this.nunca = true;
    }
    return this.capturado;
  }
  /** Pide el ratón al navegador. Tras Esc se niega un segundo: se insiste sin que se note. */
  private async prender(): Promise<void> {
    if (!this.presa || !this.activa || this.capturado) return;
    const n = ++this.intento;
    for (let i = 0; i < VECES; i++) {
      const si = !this.nunca && (await this.capturar());
      if (n !== this.intento) {
        /* mientras tanto se pidió soltarlo */
        if (si && this.capturado && !this.quiere) document.exitPointerLock();
        return;
      }
      if (si || this.nunca) return;
      await espera(INSISTE);
      if (n !== this.intento || !this.presa || !this.activa) return;
    }
  }
  /** lo último que se pidió fue mirar con el ratón */ private quiere = false;
  /** Desde este momento se mira con solo mover el ratón. */
  private pedir(desde?: [number, number]): void {
    if (!this.presa || !this.activa) return;
    this.quiere = true;
    if (!this.capturado) this.fijo = true;
    this.cursor = desde ?? null;
    this.empuja = 0;
    this.avisa(desde);
    void this.prender();
  }
  /** Devuelve el cursor de siempre. */
  liberar(): void {
    this.intento++;
    this.quiere = false;
    this.fijo = false;
    this.cursor = null;
    this.empuja = 0;
    if (this.capturado) document.exitPointerLock();
    this.avisa();
  }
  private prestado = false;
  /** Algo de la página necesita el cursor, o ya no. */
  prestar(si: boolean): void {
    this.prestado = si;
    if (si) {
      if (this.raton !== "libre") {
        this.vuelve = true;
        this.liberar();
      }
    } else if (this.vuelve) {
      this.vuelve = false;
      this.pedir();
    }
  }
  private enBoton(): boolean {
    return !!(document.activeElement as HTMLElement | null)?.closest("button, a, summary, label");
  }
  /** Esa tecla es de quien tiene el foco: ahí se escribe, o hace otra cosa. */
  private ajena(codigo: string): boolean {
    const a = document.activeElement as HTMLElement | null;
    if (!a) return false;
    if (a.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName)) return true;
    const donde = a.closest<HTMLElement>("dialog, [popover], [data-teclado]");
    // de una nota o una conversación se sale caminando; en su texto, las flechas lo suben y lo bajan
    if (donde?.dataset.teclado === "camina")
      return a.tabIndex === 0 && a.matches(".vertical") && /^Arrow(Up|Down)$/.test(codigo);
    return !!donde;
  }
  private tecla(e: KeyboardEvent, si: boolean): void {
    if (!si) {
      this.teclas.delete(e.code);
      return;
    }
    if (!this.activa) return;
    if (e.code === "Escape" && this.fijo) {
      this.liberar();
      return;
    }
    if (e.code === "Escape" && !document.querySelector("dialog[open]")) {
      this.m.escapar();
      return;
    }
    if (e.ctrlKey || e.metaKey || e.altKey || this.ajena(e.code)) return;
    if (!(this.enBoton() && /^(Enter|NumpadEnter|Space)$/.test(e.code)) && this.m.tecla?.(e.code, e.repeat)) {
      e.preventDefault();
      return;
    }
    if (CAMINAR[e.code] || e.code.startsWith("Shift")) {
      if (CAMINAR[e.code]) {
        e.preventDefault();
        if (!this.teclas.has(e.code)) this.m.moverse();
      }
      this.teclas.add(e.code);
    }
  }
  /** [adelante, lado, giro, correr] */
  ejes(): [number, number, number, boolean] {
    if (!this.activa) return [0, 0, 0, false];
    let a = 0,
      l = 0,
      g = 0;
    for (const t of this.teclas) {
      const c = CAMINAR[t];
      if (c) {
        a += c[0];
        l += c[1];
        g += c[2];
      }
    }
    a = lim(a, -1, 1);
    l = lim(l, -1, 1);
    if (a && l) {
      a *= 0.7071;
      l *= 0.7071;
    }
    for (const d of this.dedos.values())
      if (d.es === "palanca" && d.lejos > 9) {
        const x = (d.x - d.x0) / RADIO,
          y = (d.y - d.y0) / RADIO,
          r = Math.hypot(x, y);
        if (r > 0.12) {
          const k = lim((r - 0.12) / 0.88, 0, 1) / r;
          a += -y * k;
          l += x * k;
        }
      }
    if (this.fijo && this.nunca && this.caminar) g -= this.empuja * 0.8;
    return [lim(a, -1, 1), lim(l, -1, 1), lim(g, -1, 1), this.teclas.has("ShiftLeft") || this.teclas.has("ShiftRight")];
  }
  get pulsando(): boolean {
    return this.dedos.size > 0;
  }
  private xy(e: PointerEvent): [number, number] {
    const r = this.el.getBoundingClientRect();
    return [e.clientX - r.left, e.clientY - r.top];
  }
  private baja(e: PointerEvent): void {
    if (!this.activa || (e.pointerType === "mouse" && e.button !== 0) || this.dedos.size >= 2) return;
    if (this.capturado || (this.fijo && e.pointerType === "mouse")) {
      if (this.fijo && !this.nunca) void this.prender();
      this.m.tocar(...this.centro(), false);
      return;
    }
    /* un dedo en una pantalla que también tiene ratón */
    if (this.fijo) this.liberar();
    if (e.pointerType === "mouse" && this.presa && this.caminar) {
      /* el primer clic solo toma el ratón, dure lo que dure y aunque la mano se mueva */
      if (this.prestado) this.vuelve = true;
      else {
        (document.activeElement as HTMLElement | null)?.blur?.();
        this.pedir(this.xy(e));
        return;
      }
    }
    const [x, y] = this.xy(e),
      tactil = e.pointerType === "touch",
      r = this.el.getBoundingClientRect(),
      hay = [...this.dedos.values()].some((d) => d.es === "palanca");
    (document.activeElement as HTMLElement | null)?.blur?.();
    try {
      this.el.setPointerCapture(e.pointerId);
    } catch {
      /* el puntero ya no existe */
    }
    this.dedos.set(e.pointerId, {
      x,
      y,
      x0: x,
      y0: y,
      t: performance.now(),
      lejos: 0,
      tactil,
      es: tactil && this.caminar && !hay && x < r.width * 0.46 && y > r.height * 0.42 ? "palanca" : "mirar",
    });
    this.vx = this.vy = 0;
    this.tv = performance.now();
    if (this.dedos.size > 1 && !this.caminar) this.m.desplazar?.(0, 0);
    else this.m.agarrar(x, y, tactil);
  }
  private centro(): [number, number] {
    return [this.el.clientWidth / 2, this.el.clientHeight / 2];
  }
  private mueve(e: PointerEvent): void {
    if (this.capturado || (this.fijo && e.pointerType === "mouse")) {
      let { movementX: dx, movementY: dy } = e;
      const [x, y] = this.centro();
      if (this.estrena) {
        this.estrena = false;
        return;
      }
      if (this.fijo) {
        const p = this.xy(e),
          de = this.cursor ?? p,
          u = p[0] / this.el.clientWidth;
        this.cursor = p;
        dx = p[0] - de[0];
        dy = p[1] - de[1];
        if (u > ORILLA && u < 1 - ORILLA) this.empuja = 0;
        else if (dx) this.empuja = u < 0.5 ? (dx < 0 ? -1 : 0) : dx > 0 ? 1 : 0;
      }
      if (!this.activa || Math.abs(dx) > SALTO || Math.abs(dy) > SALTO) return;
      /* al revés que arrastrar: la vista va hacia donde va el ratón */
      this.m.arrastrar(-dx * SENSIBLE, -dy * SENSIBLE, x, y);
      this.m.pasar(x, y);
      return;
    }
    const [x, y] = this.xy(e),
      d = this.dedos.get(e.pointerId);
    if (!d) {
      if (e.pointerType !== "touch" && this.activa) this.m.pasar(x, y);
      return;
    }
    const dx = x - d.x,
      dy = y - d.y,
      otro = [...this.dedos.entries()].find(([k, v]) => k !== e.pointerId && v.es === "mirar")?.[1];
    if (d.es === "mirar" && otro && !this.caminar) {
      const a = Math.hypot(d.x - otro.x, d.y - otro.y),
        b = Math.hypot(x - otro.x, y - otro.y);
      if (a > 8 && b > 8) this.m.pellizcar(b / a);
      this.m.desplazar?.(dx / 2, dy / 2);
      d.lejos = otro.lejos = 99;
    }
    d.x = x;
    d.y = y;
    d.lejos = Math.max(d.lejos, Math.hypot(x - d.x0, y - d.y0));
    const umbral = d.tactil ? 9 : 4;
    if (d.es === "palanca") {
      if (d.lejos > 9) {
        const vx = x - d.x0,
          vy = y - d.y0,
          r = Math.hypot(vx, vy);
        if (r > RADIO * 1.7) {
          d.x0 = x - (vx / r) * RADIO * 1.7;
          d.y0 = y - (vy / r) * RADIO * 1.7;
        }
        this.m.moverse();
        this.m.palanca({ x0: d.x0, y0: d.y0, x, y });
      }
      return;
    }
    if (d.lejos <= umbral) return;
    const t = performance.now(),
      dt = Math.max(1, t - this.tv) / 1000;
    this.tv = t;
    const k = 1 - Math.exp(-dt / 0.045);
    this.vx += (dx / dt - this.vx) * k;
    this.vy += (dy / dt - this.vy) * k;
    if (!(otro && !this.caminar)) this.m.arrastrar(dx, dy, x, y);
  }
  private sube(e: PointerEvent, anulado: boolean): void {
    const d = this.dedos.get(e.pointerId);
    if (!d) return;
    this.dedos.delete(e.pointerId);
    const ahora = performance.now();
    if (d.es === "palanca" && d.lejos > 9) {
      this.m.palanca(null);
      return;
    }
    if (!anulado && d.lejos <= (d.tactil ? 9 : 4) && ahora - d.t < (d.tactil ? 420 : 600)) {
      this.m.tocar(...this.xy(e), d.tactil);
      this.m.soltar(0, 0);
      return;
    }
    const viejo = ahora - this.tv > 70 || anulado;
    this.m.soltar(viejo ? 0 : this.vx, viejo ? 0 : this.vy);
  }
  suelta(): void {
    this.teclas.clear();
    for (const d of this.dedos.values()) if (d.es === "palanca") this.m.palanca(null);
    this.dedos.clear();
    this.m.soltar(0, 0);
  }
  destruir(): void {
    this.liberar();
    for (const f of this.quita) f();
    this.quita = [];
  }
}
