/** Las respuestas con inteligencia artificial cuando las tiendas corren en este equipo: usa el OpenCode instalado aquí y sus modelos gratis.
 * El motor arranca oculto con la primera pregunta, solo escucha en este equipo, no puede tocar archivos ni ejecutar nada, y se cierra con la tienda. */
import { type ChildProcess, execFileSync, spawn } from "node:child_process";
import { randomBytes } from "node:crypto";
import fs from "node:fs";
import type { IncomingMessage } from "node:http";
import { createServer } from "node:net";
import path from "node:path";
import { fileURLToPath } from "node:url";
import type { Plugin } from "vite";

/** Los que se prefieren, en orden. Después van los demás gratis que ofrezca el motor. */
const PREFERIDOS = ["deepseek-v4.1-flash-free", "mimo-v2.6-flash-free", "hy4-flash-free", "big-pickle"],
  CUANTOS = 4,
  ARRANQUE = 25_000;
const CARPETA = fileURLToPath(new URL("../node_modules/.cache/cerebro", import.meta.url));

/** El programa de OpenCode de este equipo, o null si no está. */
export function programa(): string | null {
  const señalado = process.env.OPENCODE_EXE;
  if (señalado) return fs.existsSync(señalado) ? señalado : null;
  const ventana = process.platform === "win32";
  try {
    const L = execFileSync(ventana ? "where.exe" : "which", ["opencode"], {
      encoding: "utf8",
      stdio: ["ignore", "pipe", "ignore"],
      windowsHide: true,
    })
      .split(/\r?\n/)
      .filter(Boolean);
    if (!ventana) return L[0] ?? null;
    // npm deja un guion que llama al programa: se busca el programa, para poder cerrarlo después
    return (
      L.flatMap((x) => [x, path.join(path.dirname(x), "node_modules/opencode-ai/bin/opencode.exe")]).find(
        (x) => x.endsWith(".exe") && fs.existsSync(x),
      ) ?? null
    );
  } catch {
    return null;
  }
}
export const ordenar = (hay: readonly string[]): string[] =>
  [...PREFERIDOS.filter((m) => hay.includes(m)), ...hay.filter((m) => !PREFERIDOS.includes(m))].slice(0, CUANTOS);

/** Lo que se espera antes de volver a preguntar cuando se acabó la cuota gratis. */
const DESCANSO = 10 * 60_000;
/** La cuota gratis es una sola para todos los modelos: si se acaba con uno, no hay que cansar a los demás. */
export const sinCuota = (aviso: string): boolean => /free (usage|limit)|quota|usage (limit|exceeded)/i.test(aviso);

const puertoLibre = (): Promise<number> =>
  new Promise((si, no) => {
    const s = createServer();
    s.once("error", no);
    s.listen(0, "127.0.0.1", () => {
      const a = s.address();
      s.close(() => (a && typeof a === "object" ? si(a.port) : no(new Error("sin puerto"))));
    });
  });
const siesta = (ms: number): Promise<void> => new Promise((si) => setTimeout(si, ms));

interface Mensajes {
  messages: { role: string; content: string }[];
}
export class Motor {
  modelos: string[] = [];
  private constructor(
    private readonly hijo: ChildProcess,
    private readonly base: string,
    private readonly cabeza: Record<string, string>,
  ) {}
  get vivo(): boolean {
    return this.hijo.exitCode === null && !this.hijo.killed;
  }
  cerrar(): void {
    this.hijo.kill();
  }
  static async arrancar(exe: string): Promise<Motor> {
    const puerto = await puertoLibre(),
      clave = randomBytes(24).toString("hex"),
      sub = (n: string): string => {
        const c = path.join(CARPETA, n);
        fs.mkdirSync(c, { recursive: true });
        return c;
      };
    const hijo = spawn(exe, ["serve", "--hostname", "127.0.0.1", "--port", String(puerto)], {
      cwd: sub("trabajo"),
      stdio: "ignore",
      windowsHide: true,
      env: {
        ...process.env,
        OPENCODE_SERVER_PASSWORD: clave,
        OPENCODE_DISABLE_CLAUDE_CODE: "1",
        OPENCODE_CONFIG_CONTENT: JSON.stringify({
          share: "disabled",
          autoupdate: false,
          snapshot: false,
          permission: "deny",
          agent: {
            tienda: {
              mode: "primary",
              prompt: "Eres un personaje de una tienda. Sigue las instrucciones que recibes y responde solo con texto.",
              permission: { "*": "deny" },
            },
          },
        }),
        // carpetas propias: no lee ni toca la configuración de OpenCode de quien usa el equipo
        XDG_DATA_HOME: sub("datos"),
        XDG_CONFIG_HOME: sub("config"),
        XDG_STATE_HOME: sub("estado"),
        XDG_CACHE_HOME: sub("cache"),
      },
    });
    let roto = false;
    hijo.once("error", () => (roto = true));
    const m = new Motor(hijo, `http://127.0.0.1:${puerto}`, {
      authorization: `Basic ${btoa(`opencode:${clave}`)}`,
      "content-type": "application/json",
    });
    const tope = Date.now() + ARRANQUE;
    while (Date.now() < tope && !roto && m.vivo) {
      try {
        await m.pide("/global/health");
        const { providers } = (await m.pide("/config/providers")) as {
          providers: { id: string; models: Record<string, unknown> }[];
        };
        m.modelos = ordenar(Object.keys(providers.find((p) => p.id === "opencode")?.models ?? {}));
        if (m.modelos.length) return m;
      } catch {
        // todavía no contesta
      }
      await siesta(200);
    }
    m.cerrar();
    throw new Error("OpenCode no arrancó");
  }
  private async pide(ruta: string, cuerpo?: unknown, metodo = cuerpo ? "POST" : "GET", ms = 20_000): Promise<unknown> {
    const r = await fetch(this.base + ruta, {
      method: metodo,
      headers: this.cabeza,
      signal: AbortSignal.timeout(ms),
      ...(cuerpo ? { body: JSON.stringify(cuerpo) } : {}),
    });
    if (!r.ok) throw new Error(`OpenCode ${r.status}`);
    return r.json();
  }
  /** Una pregunta, una conversación que se borra al terminar. */
  async run(modelo: string, entrada: unknown): Promise<unknown> {
    const { messages } = entrada as Mensajes,
      dice = (rol: string): string =>
        messages
          .filter((m) => m.role === rol)
          .map((m) => m.content)
          .join("\n\n"),
      { id } = (await this.pide("/session", { title: "tienda" })) as { id: string };
    let sigue = true;
    const vigila = async (): Promise<never> => {
      // sin cuota o con el modelo caído, el motor reintenta por su cuenta durante horas: se corta para pasar al siguiente
      while (sigue) {
        await siesta(300);
        const s = (await this.pide("/session/status").catch(() => ({}))) as Record<
          string,
          { type?: string; message?: string }
        >;
        if (s[id]?.type === "retry") throw new Error(s[id].message ?? "no disponible");
      }
      return new Promise<never>(() => {});
    };
    try {
      const r = (await Promise.race([
        this.pide(`/session/${id}/message`, {
          agent: "tienda",
          model: { providerID: "opencode", modelID: modelo },
          system: dice("system"),
          parts: [{ type: "text", text: dice("user") }],
        }),
        vigila(),
      ])) as { parts?: { type: string; text?: string }[] };
      return {
        response: (r.parts ?? [])
          .filter((p) => p.type === "text")
          .map((p) => p.text ?? "")
          .join(""),
      };
    } finally {
      sigue = false;
      void this.pide(`/session/${id}/abort`, {})
        .catch(() => {})
        .then(() => this.pide(`/session/${id}`, undefined, "DELETE"))
        .catch(() => {});
    }
  }
}

const cuerpoDe = async (q: IncomingMessage): Promise<string> => {
  let t = "";
  for await (const c of q) {
    t += String(c);
    if (t.length > 4000) break;
  }
  return t;
};
const DE_CASA = /^http:\/\/(127\.0\.0\.1|localhost):\d+$/;

/** `/cerebro` mientras se trabaja en la tienda (`npm run vivero`, `npm run zocalo`). Nunca llega a lo que se publica. */
export const cerebroDeCasa = (): Plugin => {
  let motor: Promise<Motor> | null = null,
    ultimo = "",
    descansa = 0;
  const listo = async (exe: string): Promise<Motor> => {
    if (motor && !(await motor.then((m) => m.vivo).catch(() => false))) motor = null;
    return (motor ??= Motor.arrancar(exe));
  };
  return {
    name: "cerebro-de-casa",
    apply: (_, { command, isPreview }) => command === "serve" && !isPreview && !process.env.VITEST,
    config: () => (programa() ? { define: { "import.meta.env.VITE_CEREBRO": JSON.stringify("/cerebro") } } : {}),
    configureServer(s) {
      const exe = programa();
      if (!exe) {
        s.config.logger.info("  Sin OpenCode en este equipo: las personas responden con lo que sabe la tienda.");
        return;
      }
      const cierra = (): void => void motor?.then((m) => m.cerrar()).catch(() => {});
      s.httpServer?.once("close", cierra);
      process.once("exit", cierra);
      s.middlewares.use("/cerebro", (q, r) => {
        void (async () => {
          const origen = q.headers.origin ?? "",
            di = (estado: number, texto: string): void => {
              r.writeHead(estado, { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" });
              r.end(texto);
            };
          if (!DE_CASA.test(origen) || origen !== `http://${q.headers.host}`) return di(403, "{}");
          // sin cuota contesta la tienda, y enseguida
          if (Date.now() < descansa) return di(503, '{"error":"cansada"}');
          try {
            const cuerpo = await cuerpoDe(q),
              m = await listo(exe),
              { default: servicio } = (await s.ssrLoadModule(
                fileURLToPath(new URL("./cerebro.ts", import.meta.url)),
              )) as typeof import("./cerebro"),
              x = await servicio.fetch(
                new Request(`${origen}/cerebro`, {
                  method: q.method ?? "GET",
                  headers: { origin: origen, "content-type": "application/json" },
                  ...(q.method === "POST" && { body: cuerpo }),
                }),
                {
                  AI: {
                    run: async (modelo, entrada) => {
                      if (Date.now() < descansa) throw new Error("sin cuota");
                      return m.run(modelo, entrada).catch((e: Error) => {
                        if (sinCuota(e.message)) descansa = Date.now() + DESCANSO;
                        const aviso = `  Cerebro: ${modelo}: ${e.message}`;
                        if (aviso !== ultimo) s.config.logger.warn((ultimo = aviso));
                        throw e;
                      });
                    },
                  },
                  ORIGENES: origen,
                  modelos: m.modelos,
                  espera: 9000,
                },
              );
            di(x.status, await x.text());
          } catch (e) {
            s.config.logger.warn(`  Cerebro: ${(e as Error).message}`);
            di(503, "{}");
          }
        })();
      });
    },
  };
};
