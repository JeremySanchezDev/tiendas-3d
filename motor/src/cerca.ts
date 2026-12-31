import {
  DataTexture,
  LinearFilter,
  LinearMipmapLinearFilter,
  NoColorSpace,
  RGBAFormat,
  SRGBColorSpace,
  type Texture,
  UnsignedByteType,
  Vector2,
  type WebGLRenderer,
} from "three";
import { type Franja, franjas } from "./franjas";
import { bajarBlob } from "./red";
const cuadro = (): Promise<unknown> => new Promise((r) => requestAnimationFrame(r)),
  _en = new Vector2();
type Aviso = { id: number; franja?: Franja; fin?: true; error?: string };

/** Una imagen AVIF de 2 × 2. Safari no las lee hasta el 16, ni Edge hasta el 121: para ellos hay una copia en WebP, a la mitad de tamaño. */
const PUNTO =
  "AAAAHGZ0eXBhdmlmAAAAAG1pZjFhdmlmbWlhZgAAANZtZXRhAAAAAAAAACFoZGxyAAAAAAAAAABwaWN0AAAAAAAAAAAAAAAAAAAAACJpbG9jAAAAAERAAAEAAQAAAAAA+gABAAAAAAAAACIAAAAjaWluZgAAAAAAAQAAABVpbmZlAgAAAAABAABhdjAxAAAAAA5waXRtAAAAAAABAAAAVmlwcnAAAAA4aXBjbwAAAAxhdjFDgSACAAAAABRpc3BlAAAAAAAAAAIAAAACAAAAEHBpeGkAAAAAAwgICAAAABZpcG1hAAAAAAAAAAEAAQOBAgMAAAAqbWRhdBIACgc4ADbQENBpMhUZQmMEwAA0AAAQkEDWNvvx1QOufvw=";
let lee: Promise<boolean> | undefined;
const leeAvif = (): Promise<boolean> =>
  (lee ??= createImageBitmap(
    new Blob([Uint8Array.from(atob(PUNTO), (c) => c.charCodeAt(0))], { type: "image/avif" }),
  ).then(
    (b) => {
      b.close();
      return true;
    },
    () => false,
  ));

/**
 * Texturas para ver algo de cerca. Se descodifican en un obrero y suben a la gráfica por franjas, una por fotograma:
 * una imagen de 2048 × 2048 de golpe congelaba la animación dos décimas de segundo.
 */
export class TexturasCerca {
  private obrero: Worker | null = null;
  private sinObrero = false;
  private n = 0;
  private readonly esperan = new Map<number, (a: Aviso) => void>();
  constructor(
    private readonly r: WebGLRenderer,
    private readonly aniso: number,
  ) {}
  /** `url`: el archivo AVIF. */
  static async bajar(url: string): Promise<Blob> {
    return bajarBlob((await leeAvif()) ? url : url.replace(/(m\/)?([^/]+)\.avif$/, "m/$2.webp"));
  }

  /** Descodifica la imagen y la pasa a la gráfica. Devuelve la textura y cómo liberarla. `vale` se consulta en cada franja: si ya no hace falta, se deja a medias. */
  async juntar(
    archivo: Blob,
    color: boolean,
    vale: () => boolean = () => true,
  ): Promise<{ t: Texture; liberar: () => void } | null> {
    let t: DataTexture | null = null;
    const cola: Franja[] = [];
    let fin = false,
      fallo: Error | null = null,
      avisar = (): void => undefined;
    const dar = (f: Franja): void => {
        cola.push(f);
        avisar();
      },
      { listo: fuente, cancelar } = this.leer(archivo, dar, vale);
    fuente.then(
      () => {
        fin = true;
        avisar();
      },
      (x: unknown) => {
        fallo = x instanceof Error ? x : new Error(String(x));
        avisar();
      },
    );
    try {
      for (;;) {
        if (fallo) throw fallo;
        const f = cola.shift();
        if (!f) {
          if (fin) break;
          await new Promise<void>((r) => {
            avisar = r;
            if (cola.length || fin || fallo) r();
          });
          continue;
        }
        if (!vale()) {
          cancelar();
          t?.dispose();
          return null;
        }
        t ??= this.reservar(f.ancho, f.alto, color);
        const ultima = f.y + f.filas >= f.alto,
          trozo = new DataTexture(f.datos, f.ancho, f.filas);
        t.mipmapsAutoUpdate = ultima;
        this.r.copyTextureToTexture(trozo, t, null, _en.set(0, f.y));
        await cuadro();
      }
      await fuente;
      if (!t || !vale()) {
        cancelar();
        t?.dispose();
        return null;
      }
      const lista = t;
      return { t: lista, liberar: () => lista.dispose() };
    } catch (x) {
      cancelar();
      t?.dispose();
      throw x;
    }
  }
  /** Aparta el sitio en la gráfica, con sus reducciones, sin datos todavía. */
  private reservar(ancho: number, alto: number, color: boolean): DataTexture {
    const t = new DataTexture(null, ancho, alto, RGBAFormat, UnsignedByteType);
    t.colorSpace = color ? SRGBColorSpace : NoColorSpace;
    t.minFilter = LinearMipmapLinearFilter;
    t.magFilter = LinearFilter;
    t.generateMipmaps = true;
    t.anisotropy = this.aniso;
    t.source.dataReady = false;
    t.needsUpdate = true;
    this.r.initTexture(t);
    return t;
  }
  private leer(
    archivo: Blob,
    dar: (f: Franja) => void,
    vale: () => boolean,
  ): { listo: Promise<void>; cancelar(): void } {
    let cancelado = false;
    // sin obrero (navegadores viejos), lo mismo pero cediendo el paso en cada franja
    const aqui = (): Promise<void> =>
      franjas(
        archivo,
        (w, h) => {
          const c = document.createElement("canvas");
          c.width = w;
          c.height = h;
          return c.getContext("2d", { willReadFrequently: true });
        },
        async (f) => {
          dar(f);
          await cuadro();
        },
        () => !cancelado && vale(),
      );
    if (this.sinObrero || typeof Worker === "undefined" || typeof OffscreenCanvas === "undefined")
      return {
        listo: aqui(),
        cancelar: () => {
          cancelado = true;
        },
      };
    const o = this.llamar(),
      id = ++this.n;
    let resolver: (() => void) | null = null;
    const listo = new Promise<void>((bien, mal) => {
      resolver = bien;
      let dio = false;
      this.esperan.set(id, (a) => {
        if (a.franja) {
          dio = true;
          dar(a.franja);
          return;
        }
        this.esperan.delete(id);
        if (a.fin) bien();
        else if (dio) mal(new Error(a.error));
        else {
          this.sinObrero = true;
          aqui().then(bien, mal);
        }
      });
      o.postMessage({ id, archivo });
    });
    return {
      listo,
      cancelar: () => {
        if (cancelado) return;
        cancelado = true;
        if (this.esperan.delete(id)) {
          this.obrero?.postMessage({ cancelar: id });
          resolver?.();
        }
      },
    };
  }
  private llamar(): Worker {
    if (this.obrero) return this.obrero;
    const o = (this.obrero = new Worker(new URL("./cerca.obrero.ts", import.meta.url), { type: "module" }));
    o.onmessage = (e: MessageEvent<Aviso>) => this.esperan.get(e.data.id)?.(e.data);
    o.onerror = () => {
      this.sinObrero = true;
      o.terminate();
      if (this.obrero === o) this.obrero = null;
      for (const [id, f] of [...this.esperan]) f({ id, error: "El obrero no arrancó" });
    };
    return o;
  }
  destruir(): void {
    this.obrero?.terminate();
    this.obrero = null;
    this.esperan.clear();
  }
}
