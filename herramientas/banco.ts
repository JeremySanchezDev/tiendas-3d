/** Banco de movimiento: pone a una persona a caminar o esperar y saca una tira de cuadros, para juzgar su andar sin buscarla por la tienda.
 * Se usa con la tienda en marcha: `await (await import("/@fs/…/herramientas/banco.ts")).banco(["asesora"], "anda")`. */
import {
  Color,
  DirectionalLight,
  HemisphereLight,
  MeshStandardMaterial,
  PerspectiveCamera,
  Scene,
  Vector3,
  WebGLRenderer,
  type Texture,
} from "three";
import { abrirPaquete, type Malla } from "../motor/src/paquete";
import { gesto } from "../motor/src/gente";
import { Persona, type Mano, type Postura } from "../motor/src/persona";
import type { Gesto } from "../motor/src/vecinos";

export async function banco(
  quienes: readonly string[],
  modo: "anda" | "espera" | "gira" | "arranca",
  { cerca = false, rapidez = 0.95, cuadros = 8, alto = 330, gesto: g = null as null | Gesto } = {},
): Promise<string> {
  const W = Math.round(alto * 0.56),
    vistas = 2;
  document.body.innerHTML = "";
  const r = new WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
  r.setSize(W * cuadros, alto * vistas * quienes.length);
  r.autoClear = false;
  document.body.style.cssText = "margin:0;background:#fff;overflow:auto";
  document.body.append(r.domElement);
  const escena = new Scene(),
    cam = new PerspectiveCamera(21, W / alto, 0.1, 30),
    sol = new DirectionalLight(0xffffff, 2.6);
  escena.background = new Color(0xd9dde2);
  sol.position.set(1.5, 3, -2);
  escena.add(sol, new HemisphereLight(0xffffff, 0x8a8f98, 1.5));
  const nota: string[] = [];
  r.setScissorTest(true);
  for (const [fila, id] of quienes.entries()) {
    const m = (await abrirPaquete(`recursos/${id === "persona" ? id : `gente/${id}`}.bin`)) as Map<string, Malla>,
      p = new Persona(m.get(id)!, null as unknown as Texture, null as unknown as Texture),
      barro = new MeshStandardMaterial({ color: 0xc9a58c, roughness: 0.75, side: 2 });
    Object.assign(p, { normal: barro, velo: barro });
    p.malla.material = barro;
    escena.add(p.grupo);
    const q: Postura = { x: 0, z: 0, giro: 0, mira: 0, cabeceo: -0.03 },
      dt = 1 / 120,
      v = modo === "anda" || modo === "arranca" ? rapidez : 0;
    p.colocar(0, 0, 0);
    const mano = (): Mano => ({ p: new Vector3(), d: new Vector3(), u: new Vector3(), k: 0 }),
      manos: [Mano, Mano] = [mano(), mano()];
    if (g) q.manos = manos;
    let t = 0;
    const avanza = (s: number): void => {
      for (const fin = t + s; t < fin - 1e-6; t += dt) {
        q.z -= v * dt;
        if (modo === "gira") q.giro = q.mira = q.giro + 1.6 * dt;
        // en el banco la persona mira al norte y no se mueve de su sitio al hacer un gesto: sus manos ya están en el mundo
        if (g)
          manos.forEach(
            (m, i) =>
              (m.k = gesto(
                g,
                { p, v: { id, blanco: new Vector3(0.2, 1.2, -0.55), a: { p: q, giro: 0 } } } as never,
                i,
                t,
                m,
                new Vector3(0, 1.0, -0.42),
              )
                ? 1
                : 0),
          );
        p.paso(dt, q);
      }
    };
    if (modo !== "arranca") avanza(3);
    const reloj = (): number => (p as unknown as { reloj: number }).reloj,
      a = reloj();
    let ciclo = modo === "espera" ? (g ? 2.6 : 12) : 1.6;
    if (modo === "anda") {
      const t0 = t;
      while (reloj() - a < 1 && t - t0 < 4) avanza(dt);
      ciclo = t - t0;
    }
    const cad: number[] = [];
    for (let i = 0; i < cuadros; i++) {
      p.grupo.updateMatrixWorld(true);
      p.nivel(0);
      for (let k = 0; k < vistas; k++) {
        const rumbo = q.giro,
          lado = k ? -Math.PI / 2 : 0,
          d = cerca ? 2.9 : 5.1;
        cam.position.set(q.x - Math.sin(rumbo + lado) * d, cerca ? 1.2 : 1.0, q.z - Math.cos(rumbo + lado) * d);
        cam.lookAt(new Vector3(q.x, cerca ? 1.18 : 0.87, q.z));
        const y = alto * (vistas * quienes.length - 1 - (fila * vistas + k));
        r.setViewport(i * W, y, W, alto);
        r.setScissor(i * W, y, W, alto);
        r.clear();
        r.render(escena, cam);
      }
      cad.push(+p.articulacion("cadera", new Vector3()).y.toFixed(3));
      avanza(ciclo / cuadros);
    }
    nota.push(`${id}: ciclo ${ciclo.toFixed(2)} s, cadera ${cad.join(" ")}`);
    p.grupo.removeFromParent();
  }
  return nota.join("\n");
}
