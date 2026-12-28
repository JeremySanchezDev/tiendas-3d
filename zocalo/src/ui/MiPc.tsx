import {
  type CSSProperties,
  type DragEvent,
  Fragment,
  type ReactNode,
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { soles } from "@motor/dinero";
import { copiarTexto } from "@motor/ui/copiar";
import { aconsejar, type Asesoria, LA, type Mejora, type Parte } from "../asesor/consejo";
import { grafica } from "../asesor/graficas";
import { COMANDO, leerInforme, type Sistema } from "../asesor/informe";
import { CPUS, MEMORIAS, PANTALLAS, TARJETAS, VATIOS } from "../asesor/listas";
import { mirarNavegador, type Vista } from "../asesor/navegador";
import { contada, interpreta, type Leida, type Pc, SIN_PC, type TipoDisco } from "../asesor/pc";
import { datosDe, procesador, type TipoRam } from "../asesor/procesadores";
import { costo, type Uso, USOS } from "../datos/compat";
import type { Categoria } from "../datos/productos";
import { producto } from "../datos/productos";
import { abrirAsesoria, elMundo, recordarPc, sumar, useTienda } from "../tienda";
import { Piezas } from "./Ficha";
import { Alerta, Bien, Copiar, Equipo, Pantalla, Tipo } from "./iconos";
import { CORTO, enLista, LlevarTodo } from "./piezas";

const DISCOS: Record<TipoDisco, string> = {
  nvme: "SSD M.2, el rápido",
  ssd: "SSD de 2.5 pulgadas",
  hdd: "Disco duro con platos",
};
/** Lo dicho en una lista completa lo que ya se sabía; un informe del sistema lo reemplaza. */
function une(vieja: Pc, nueva: Pc): Pc {
  if (nueva.origen === "informe") return { ...nueva, pantalla: nueva.pantalla ?? vieja.pantalla };
  return {
    ...vieja,
    ...Object.fromEntries(Object.entries(nueva).filter(([, v]) => (Array.isArray(v) ? v.length > 0 : !!v))),
    origen: "mano",
  };
}
/** Un archivo de texto en la codificación en que se guardó: sus dos primeros bytes dicen si es UTF-16. */
async function leerTexto(f: File): Promise<string> {
  const b = await f.arrayBuffer(),
    [x, y] = new Uint8Array(b);
  return new TextDecoder(
    x === 0xff && y === 0xfe ? "utf-16le" : x === 0xfe && y === 0xff ? "utf-16be" : "utf-8",
  ).decode(b);
}
const mejorDisco = (pc: Pc): TipoDisco | "" =>
  (["nvme", "ssd", "hdd"] as const).find((t) => pc.discos.some((d) => d.tipo === t)) ?? "";

// ───────── sus piezas, una por línea
function Fila({
  icono,
  nombre,
  para,
  children,
}: {
  icono: ReactNode;
  nombre: string;
  para?: string;
  children: ReactNode;
}) {
  return (
    <div className="fila-pc">
      {icono}
      {para ? <label htmlFor={para}>{nombre}</label> : <span className="fila-nombre">{nombre}</span>}
      <div className="fila-valor">{children}</div>
    </div>
  );
}
/** Un modelo escrito a mano: se acepta en cuanto se reconoce. Al salir del campo queda con su nombre corto, aunque se haya pegado el que da Windows, y solo entonces se reclama lo que no se entiende. */
function Modelo({
  de,
  valor,
  lista,
  nombra,
  detalle,
  ejemplo,
  cambia,
}: {
  de: "cpu" | "gpu";
  valor: string;
  lista: readonly string[];
  /** el nombre corto de lo escrito; nada si no lo reconoce */ nombra(t: string): string | undefined;
  detalle: string;
  ejemplo: string;
  cambia(t: string): void;
}) {
  const id = useId(),
    [texto, setTexto] = useState(valor),
    [ultimo, setUltimo] = useState(valor),
    [mal, setMal] = useState(false);
  if (valor !== ultimo) {
    setUltimo(valor);
    setTexto(valor);
    setMal(false);
  }
  const escribe = (t: string): void => {
      const v = nombra(t) ? t : "";
      setTexto(t);
      setMal(false);
      setUltimo(v);
      if (v !== valor) cambia(v);
    },
    deja = (): void => {
      const n = nombra(texto);
      if (!n) setMal(!!texto.trim());
      else if (n !== texto) escribe(n);
    };
  return (
    <Fila icono={<Tipo de={de} />} nombre={CORTO[de]} para={id}>
      <input
        id={id}
        type="text"
        list={`${id}-l`}
        value={texto}
        onChange={(e) => escribe(e.target.value)}
        onBlur={deja}
        onKeyDown={(e) => {
          if (e.key === "Enter" && !e.nativeEvent.isComposing) e.currentTarget.blur();
        }}
        placeholder={ejemplo}
        maxLength={90}
        autoComplete="off"
        autoCorrect="off"
        autoCapitalize="none"
        spellCheck={false}
        enterKeyHint="done"
        aria-invalid={mal}
        aria-describedby={`${id}-d`}
      />
      <datalist id={`${id}-l`}>
        {lista.map((x) => (
          <option key={x} value={x} />
        ))}
      </datalist>
      <p id={`${id}-d`} className={mal ? "error" : "menor"} role={mal ? "alert" : undefined}>
        {mal ? `No lo reconozco. Escríbelo completo, como ${ejemplo}.` : detalle}
      </p>
    </Fila>
  );
}
function Elegir({
  icono,
  nombre,
  valor,
  opciones,
  cambia,
  detalle,
  nada = "No sé",
}: {
  icono: ReactNode;
  nombre: string;
  valor: string;
  opciones: [string, string][];
  cambia(v: string): void;
  detalle?: ReactNode;
  nada?: string;
}) {
  const id = useId();
  return (
    <Fila icono={icono} nombre={nombre} para={id}>
      <select id={id} value={valor} onChange={(e) => cambia(e.target.value)}>
        <option value="">{nada}</option>
        {opciones.map(([v, t]) => (
          <option key={v} value={v}>
            {t}
          </option>
        ))}
      </select>
      {detalle}
    </Fila>
  );
}
function SusPiezas({
  l,
  vista,
  uso,
  cambia,
}: {
  l: Leida;
  vista: Vista | null;
  uso: Uso;
  cambia(p: Partial<Pc>): void;
}) {
  const { pc, cpu, gpu, portatil, fija } = l,
    id = useId(),
    d = mejorDisco(pc),
    dudaDdr = !!cpu && cpu.ddr.length > 1 && !fija,
    pant = pc.pantalla ? `${pc.pantalla.ancho}x${pc.pantalla.alto}` : "",
    conocidas = PANTALLAS.map(([w, h, t]): [string, string] => [`${w}x${h}`, t]);
  return (
    <div className="mi-pc">
      <Fila icono={<Equipo />} nombre="Tipo">
        <fieldset className="opciones dos">
          <legend className="oculto">Tipo de equipo</legend>
          {(
            [
              [false, "Escritorio"],
              [true, "Laptop"],
            ] as const
          ).map(([v, t]) => (
            <label key={t}>
              <input
                type="radio"
                name={`${id}-t`}
                checked={pc.portatil === null ? portatil === v && (!!cpu || !!pc.gpu) : pc.portatil === v}
                onChange={() => cambia({ portatil: v })}
              />
              <span>{t}</span>
            </label>
          ))}
        </fieldset>
        {l.compacta && (
          <p className="menor">
            Lleva {pc.sodimm ? "memoria" : cpu?.portatil ? "un procesador" : "una tarjeta"} de laptop: la contamos como
            mini PC o todo en uno.
          </p>
        )}
      </Fila>
      <Modelo
        de="cpu"
        valor={pc.cpu}
        lista={CPUS}
        nombra={(t) => procesador(t)?.nombre}
        ejemplo="Ryzen 5 5600"
        cambia={(t) => cambia({ cpu: t, nucleos: 0, hilos: 0 })}
        detalle={
          cpu
            ? datosDe(cpu)
            : vista?.hilos && !vista.celular
              ? `Tu navegador cuenta ${vista.hilos} hilos, pero no ve el modelo.`
              : "Marca y número, como sale en tu PC."
        }
      />
      <Modelo
        de="gpu"
        valor={pc.gpu}
        lista={TARJETAS}
        nombra={(t) => grafica(t)?.nombre}
        ejemplo="RTX 3060"
        cambia={(t) => cambia({ gpu: t, vram: 0 })}
        detalle={
          gpu
            ? gpu.integrada
              ? gpu.nombre === "Intel GMA"
                ? "Integrada en la placa"
                : "Integrada en el procesador"
              : gpu.otra
                ? `${Math.min(gpu.gb, gpu.otra)} ${Math.max(gpu.gb, gpu.otra) === 8 ? "u" : "o"} ${Math.max(gpu.gb, gpu.otra)} GB de video, según la versión`
                : gpu.gb
                  ? `${gpu.gb} GB de video`
                  : ""
            : "Si no tiene una aparte, escribe «integrada»."
        }
      />
      <Elegir
        icono={<Tipo de="ram" />}
        nombre={CORTO.ram}
        valor={pc.ram ? String(pc.ram) : ""}
        cambia={(v) => cambia({ ram: +v, modulos: [], mts: 0 })}
        opciones={[...new Set([...MEMORIAS, ...(pc.ram ? [pc.ram] : [])])]
          .sort((a, b) => a - b)
          .map((g): [string, string] => [String(g), `${g} GB`])}
        detalle={
          <>
            {dudaDdr && (
              <div className="opciones dos">
                {(cpu.ddr as TipoRam[]).map((t) => (
                  <label key={t}>
                    <input type="radio" name={`${id}-d`} checked={pc.ddr === t} onChange={() => cambia({ ddr: t })} />
                    <span>{t}</span>
                  </label>
                ))}
              </div>
            )}
            <p className="menor">
              {pc.modulos.length
                ? `${pc.modulos.join(" + ")} GB${l.ddr ? `, ${l.ddr}${pc.mts ? `-${pc.mts}` : ""}` : ""}`
                : !pc.ram && vista?.ram && !vista.celular
                  ? `Tu navegador calcula ${vista.ram} GB${vista.ram >= 8 ? " o más" : ""}.`
                  : l.ddr && !dudaDdr
                    ? `Tu procesador usa ${l.memoria}.`
                    : ""}
            </p>
          </>
        }
      />
      <Elegir
        icono={<Tipo de="disco" />}
        nombre={CORTO.disco}
        valor={d}
        cambia={(v) => cambia({ discos: v ? [{ tipo: v as TipoDisco, gb: 0 }] : [] })}
        opciones={Object.entries(DISCOS)}
        detalle={
          pc.discos.some((x) => x.gb) && (
            <p className="menor">
              {enLista(
                pc.discos
                  .filter((x) => x.gb)
                  .map((x) => (x.gb >= 1000 ? `${Math.round(x.gb / 100) / 10} TB` : `${x.gb} GB`)),
              )}
            </p>
          )
        }
      />
      {uso !== "estudio" && !fija && (
        <Elegir
          icono={<Tipo de="fuente" />}
          nombre={CORTO.fuente}
          valor={pc.fuente ? String(pc.fuente) : ""}
          cambia={(v) => cambia({ fuente: +v })}
          opciones={[...new Set([...VATIOS, ...(pc.fuente ? [pc.fuente] : [])])]
            .sort((a, b) => a - b)
            .map((w): [string, string] => [String(w), `${w} W`])}
        />
      )}
      {uso === "juegos" && (
        <Elegir
          icono={<Pantalla />}
          nombre="Pantalla"
          valor={pant}
          cambia={(v) => {
            const [ancho = 0, alto = 0] = v.split("x").map(Number);
            cambia({ pantalla: v ? { ancho, alto, hz: 0 } : null });
          }}
          opciones={
            conocidas.some(([v]) => v === pant) || !pant ? conocidas : [[pant, pant.replace("x", " × ")], ...conocidas]
          }
        />
      )}
    </div>
  );
}

// ───────── que la lea el sistema
/** Teclas que se pulsan juntas: no se parten entre dos líneas, ni se les suelta el punto. */
const Teclas = ({ de, fin = "" }: { de: string; fin?: string }) => (
  <span className="teclas">
    {de.split(" ").map((k, i) => (
      <Fragment key={k}>
        {i > 0 && " + "}
        <kbd>{k}</kbd>
      </Fragment>
    ))}
    {fin}
  </span>
);

const DONDE: Record<Sistema, ReactNode> = {
  Windows: (
    <>
      Abre Inicio, escribe <b>PowerShell</b> y entra. Pégalo con <Teclas de="Ctrl V" /> y pulsa{" "}
      <Teclas de="Enter" fin="." />
    </>
  ),
  macOS: (
    <>
      Abre la app <b>Terminal</b>, pégalo con <Teclas de="⌘ V" /> y pulsa <Teclas de="Enter" fin="." />
    </>
  ),
  Linux: (
    <>
      Pégalo en una terminal, pulsa <Teclas de="Enter" /> y copia lo que salga.
    </>
  ),
};
function Leer({ sistema, leida, alLeer }: { sistema: Sistema; leida: boolean; alLeer(t: string): boolean }) {
  const [abierta, setAbierta] = useState(false),
    [modo, setModo] = useState<"comando" | "archivo">("comando"),
    [copia, setCopia] = useState<"" | "si" | "no">(""),
    [mal, setMal] = useState(""),
    [pegado, setPegado] = useState(""),
    codigo = useRef<HTMLElement>(null),
    id = useId(),
    reloj = useRef(0),
    win = sistema === "Windows",
    como = win ? modo : "comando";
  useEffect(() => () => clearTimeout(reloj.current), []);
  const copiar = async (): Promise<void> => {
    clearTimeout(reloj.current);
    if (await copiarTexto(COMANDO[sistema])) {
      setCopia("si");
      reloj.current = window.setTimeout(() => setCopia(""), 2600);
    } else {
      setCopia("no");
      if (codigo.current) getSelection()?.selectAllChildren(codigo.current);
    }
  };
  const recibe = (t: string): void => {
    if (!t.trim()) return;
    if (alLeer(t)) {
      setPegado("");
      setMal("");
      setAbierta(false);
    } else {
      setPegado(t);
      setMal("Ahí no encuentro las piezas de una PC. Pega el texto completo.");
    }
  };
  const archivo = async (f: File | undefined): Promise<void> => {
    if (!f) return;
    if (f.size > 4e6) {
      setMal("Ese archivo es muy grande para ser un informe de dxdiag.");
      return;
    }
    const t = await leerTexto(f);
    if (!alLeer(t)) setMal(`«${f.name}» no parece un informe de dxdiag. Elige el que guardaste con ese programa.`);
    else {
      setMal("");
      setAbierta(false);
    }
  };
  const suelta = (e: DragEvent): void => {
    e.preventDefault();
    void archivo(e.dataTransfer.files[0]);
  };
  return (
    <details
      className="leer"
      open={abierta}
      onToggle={(e) => setAbierta(e.currentTarget.open)}
      onDragOver={(e) => e.preventDefault()}
      onDrop={suelta}
    >
      <summary className={leida || abierta ? "secundario" : "principal"}>
        {leida ? "Leer mi PC otra vez" : "Leer mi PC completa"}
      </summary>
      <div className="leer-cuerpo">
        <p>
          Un navegador no puede ver tu procesador, tu placa ni tus discos.{" "}
          {win ? "Windows" : sistema === "macOS" ? "Tu Mac" : "Tu sistema"} sí: escribe la lista en un texto que se lee
          aquí mismo y no se envía a ninguna parte.
        </p>
        {win && (
          <fieldset className="opciones dos">
            <legend className="oculto">Cómo leerla</legend>
            <label>
              <input
                type="radio"
                name={`${id}-m`}
                checked={modo === "comando"}
                onChange={() => {
                  setModo("comando");
                  setMal("");
                }}
              />
              <span>Con un comando</span>
            </label>
            <label>
              <input
                type="radio"
                name={`${id}-m`}
                checked={modo === "archivo"}
                onChange={() => {
                  setModo("archivo");
                  setMal("");
                }}
              />
              <span>Con un archivo</span>
            </label>
          </fieldset>
        )}
        {como === "comando" ? (
          <ol className="leer-pasos">
            <li>
              <div className="copiar">
                <button type="button" className="principal" onClick={() => void copiar()}>
                  {copia === "si" ? <Bien /> : <Copiar />}Copiar el comando
                </button>
                <span role="status" className="menor">
                  {copia === "si"
                    ? "Copiado"
                    : copia === "no"
                      ? "Tu navegador no dejó copiar: ya está seleccionado, usa Ctrl + C."
                      : ""}
                </span>
              </div>
              <code ref={codigo} tabIndex={0} role="group" aria-label="Comando que se copia">
                {COMANDO[sistema]}
              </code>
              <p className="menor">
                Está completo para que lo revises: solo lee nombres de piezas. No pegues ahí comandos de páginas que no
                conozcas.
              </p>
            </li>
            <li>
              <p>{DONDE[sistema]}</p>
            </li>
            <li>
              <label htmlFor={`${id}-p`}>Vuelve y pega aquí el resultado</label>
              <textarea
                id={`${id}-p`}
                rows={2}
                value={pegado}
                onChange={(e) => {
                  setPegado(e.target.value);
                  setMal("");
                }}
                onPaste={(e) => {
                  const t = e.clipboardData.getData("text");
                  if (t) {
                    e.preventDefault();
                    recibe(t);
                  }
                }}
                onBlur={() => recibe(pegado)}
                spellCheck={false}
                aria-invalid={!!mal}
                aria-describedby={`${id}-e`}
              />
            </li>
          </ol>
        ) : (
          <ol className="leer-pasos">
            <li>
              <p>
                Presiona <Teclas de="Windows R" fin="," /> escribe <b>dxdiag</b> y pulsa <Teclas de="Enter" fin="." />
              </p>
            </li>
            <li>
              <p>
                Cuando la barra de abajo termine, pulsa <b>Guardar toda la información</b>.
              </p>
            </li>
            <li>
              <label className="principal elegir-archivo">
                Elegir ese archivo
                <input
                  type="file"
                  accept=".txt,text/plain"
                  onChange={(e) => {
                    void archivo(e.target.files?.[0]);
                    e.target.value = "";
                  }}
                  aria-describedby={`${id}-e`}
                />
              </label>
              <p className="menor">
                También puedes arrastrarlo hasta aquí. No trae cada módulo de memoria, así que confirma el tipo.
              </p>
            </li>
          </ol>
        )}
        <p id={`${id}-e`} className="error" role="alert">
          {mal}
        </p>
      </div>
    </details>
  );
}

// ───────── qué cambiaría un buen vendedor
const NOMBRE: Record<Parte, Categoria> = { cpu: "cpu", gpu: "gpu", ram: "ram", disco: "disco" },
  COMO = { bien: "Bien", justo: "Justo", corto: "Limita" } as const;
function Salto({ a, uso }: { a: Asesoria; uso: Uso }) {
  if (uso === "estudio") return null;
  const k = uso === "juegos" ? "jugar" : "trabajar",
    v = a.hoy[k],
    w = a.despues[k],
    sube = w > v + 0.05;
  return (
    <div className="salto">
      <p>
        <b>{uso === "juegos" ? "Rinde para jugar" : "Rinde para diseño y video"}</b>
        <span>
          {sube ? (
            <>
              hoy {v}, con los cambios <strong>{w}</strong>
            </>
          ) : (
            <strong>{v}</strong>
          )}{" "}
          de 10
        </span>
      </p>
      <div className="salto-barra" style={{ "--v": v, "--w": Math.max(v, w) } as CSSProperties} aria-hidden="true" />
    </div>
  );
}
function Cambio({ m }: { m: Mejora }) {
  const lleva = useTienda((s) => m.ids.every((id) => s.carro.some((l) => l.id === id))),
    L = m.ids.map(producto);
  return (
    <li className="cambio">
      <p>{m.porque}</p>
      <Piezas L={L} />
      <ul className="ojo">
        {m.ojo.map((x) => (
          <li key={x}>{x}</li>
        ))}
      </ul>
      {lleva ? (
        <p className="encaje-titulo tuya">
          <Bien />
          En tu carrito
        </p>
      ) : (
        <button type="button" className="secundario" onClick={() => sumar(m.ids)}>
          {L.length > 1 ? `Poner las ${L.length} en el carrito` : "Poner en el carrito"}
        </button>
      )}
    </li>
  );
}
const FALTA: Record<Parte, string> = {
  cpu: "Escribe el modelo.",
  gpu: "Escribe el modelo.",
  ram: "Elige cuánta tiene.",
  disco: "Elige de qué tipo es.",
};
function Consejo({ a, uso, tope, celular }: { a: Asesoria; uso: Uso; tope: number; celular: boolean }) {
  const juntas = a.mejoras.flatMap((m) => m.ids),
    todas = useTienda((s) => juntas.every((id) => s.carro.some((l) => l.id === id))),
    sinSaber = !a.puntos.length || a.faltan.length > 2,
    lista = (
      <ul className="puntos">
        {(["cpu", "gpu", "ram", "disco"] as Parte[]).map((k) => {
          const p = a.puntos.find((x) => x.parte === k);
          return (
            <li key={k} data-estado={p?.estado ?? "falta"}>
              <Tipo de={NOMBRE[k]} />
              <p>
                <b>{CORTO[NOMBRE[k]]}</b> {p?.texto ?? FALTA[k]}
              </p>
              <span>
                {!p ? (
                  "Por saber"
                ) : (
                  <>
                    {p.estado === "bien" ? <Bien /> : <Alerta />}
                    {COMO[p.estado]}
                  </>
                )}
              </span>
            </li>
          );
        })}
      </ul>
    );
  if (sinSaber)
    return (
      <>
        <h2>Completa tu PC y te decimos qué cambiar primero.</h2>
        {lista}
        <p className="menor">
          {celular
            ? "Si abres Tornillo Suelto en esa PC, parte de esto se llena solo."
            : "Con «Leer mi PC completa» se llena todo de una vez."}
        </p>
      </>
    );
  return (
    <>
      <h2>
        <span role="status">{a.titular}</span>
      </h2>
      <Salto a={a} uso={uso} />
      {lista}
      {a.nueva && (
        <div className="una-nueva">
          <p>{a.nueva.porque}</p>
          {a.nueva.piezas ? (
            <>
              <div className="guia-titulo">
                <h3>Esta alcanza con {soles(tope)}</h3>
                <strong>{soles(costo(a.nueva.piezas))}</strong>
              </div>
              <Piezas L={a.nueva.piezas} />
              <LlevarTodo ids={a.nueva.piezas.map((p) => p.id)} />
            </>
          ) : (
            <>
              <p>
                Con {soles(tope)} no alcanza para una completa: empiezan cerca de {soles(3900)}.
              </p>
              <button type="button" className="secundario" onClick={() => abrirAsesoria("nueva")}>
                Ver cómo sería una nueva
              </button>
            </>
          )}
        </div>
      )}
      {a.mejoras.length > 0 && (
        <>
          <h3>{a.nueva ? "Si prefieres estirar la que tienes" : "Qué cambiar"}</h3>
          <ol className="cambios">
            {a.mejoras.map((m) => (
              <Cambio key={m.parte} m={m} />
            ))}
          </ol>
        </>
      )}
      {a.mejoras.length > 1 && (
        <div className="junto">
          <p>
            Todo junto <strong>{soles(a.costo)}</strong>
          </p>
          {!todas && (
            <button type="button" className="principal" onClick={() => sumar(juntas)}>
              Poner todo en el carrito
            </button>
          )}
        </div>
      )}
      {a.sigue && a.mejoras.length > 0 && (
        <p className="luego">
          Después, {LA[a.sigue.parte]}: {a.sigue.ids.length > 1 ? "ese cambio" : producto(a.sigue.ids[0]!).nombre}{" "}
          cuesta {soles(a.sigue.costo)}.
        </p>
      )}
      {!a.mejoras.length && a.desde > 0 && (
        <p className="encaje" data-nivel="aviso">
          Con {soles(tope)} no alcanza para ese cambio: empieza en {soles(a.desde)}.
        </p>
      )}
      {a.aparte.length > 0 && (
        <ul className="aparte">
          {a.aparte.map((x) => (
            <li key={x}>{x}</li>
          ))}
        </ul>
      )}
      <p className="menor">Es una estimación con pruebas promedio. Cada juego y cada programa pide algo distinto.</p>
    </>
  );
}

const DESDE = 150,
  HASTA = 9000;
/** Lo último que dejó ver el navegador: al volver no hay que esperar a que se mire otra vez. */
let ultima: Vista | null = null;
export function Mejorar({ uso, setUso, arriba }: { uso: Uso; setUso(u: Uso): void; arriba: ReactNode }) {
  const pc = useTienda((s) => s.pc) ?? SIN_PC,
    abierta = useTienda((s) => s.panel === "guia"),
    mira = useTienda((s) => abierta || s.fase !== "carga"),
    [vista, setVista] = useState(ultima),
    [tope, setTope] = useState(2500),
    [dicho, setDicho] = useState(""),
    l = useMemo(() => interpreta(pc), [pc]),
    a = useMemo(() => aconsejar(l, uso, tope), [l, uso, tope]),
    id = useId();
  useEffect(() => {
    if (!mira) return;
    let vivo = true;
    void mirarNavegador(elMundo()?.etapa.r.getContext()).then((v) => {
      ultima = v;
      if (vivo) setVista(v);
    });
    return () => {
      vivo = false;
    };
  }, [mira]);
  // esta ventana se ensaya detrás de la portada: la PC se recuerda solo si alguien la abre
  useLayoutEffect(() => {
    if (abierta && vista && !useTienda.getState().pc && (vista.pc.gpu || vista.pc.pantalla)) recordarPc(vista.pc);
  }, [abierta, vista]);
  const cambia = (p: Partial<Pc>): void => {
    setDicho("");
    recordarPc({ ...pc, ...p, origen: pc.origen === "navegador" ? "mano" : pc.origen });
  };
  const leer = (t: string): boolean => {
    const n = leerInforme(t);
    if (!n) return false;
    const j = une(pc, n);
    recordarPc(j);
    const i = interpreta(j);
    setDicho(
      `Listo. Encontré ${enLista([i.cpu?.nombre, i.gpu?.nombre, j.ram ? `${j.ram} GB de memoria` : "", j.discos.length ? `${j.discos.length > 1 ? `${j.discos.length} discos` : "un disco"}` : ""].filter((x): x is string => !!x))}.`,
    );
    return true;
  };
  const ve = [pc.gpu && "tu tarjeta gráfica", pc.pantalla && "tu pantalla"].filter((x): x is string => !!x),
    sabe = contada(pc);
  return (
    <div className="guia">
      <div className="guia-preguntas">
        {arriba}
        <div className="tu-pc">
          <div className="guia-titulo">
            <h2>Tu PC</h2>
            {sabe && (
              <button
                type="button"
                className="enlace"
                onClick={() => {
                  setDicho("");
                  recordarPc(vista && !vista.celular ? vista.pc : null);
                }}
              >
                Olvidarla
              </button>
            )}
          </div>
          <p className="menor" role="status">
            {dicho ||
              (pc.origen === "informe"
                ? "Se guarda solo en este navegador. Corrige lo que haga falta."
                : vista?.celular
                  ? "Abre Tornillo Suelto en tu PC para que la lea, o escribe aquí sus piezas."
                  : ve.length && !sabe
                    ? `Tu navegador ya reconoció ${enLista(ve)}. Falta lo demás.`
                    : "Se guarda solo en este navegador.")}
          </p>
          {!vista?.celular && (
            <Leer sistema={vista?.sistema ?? "Windows"} leida={pc.origen === "informe"} alLeer={leer} />
          )}
          <SusPiezas l={l} vista={vista} uso={uso} cambia={cambia} />
        </div>
        <fieldset className="opciones grandes">
          <legend>¿Para qué la usarás más?</legend>
          {(Object.keys(USOS) as Uso[]).map((u) => (
            <label key={u}>
              <input type="radio" name={`${id}-uso`} checked={uso === u} onChange={() => setUso(u)} />
              <span>{USOS[u].nombre}</span>
            </label>
          ))}
        </fieldset>
        <div className="tope">
          <label htmlFor={`${id}-tope`}>¿Hasta cuánto gastarías?</label>
          <output htmlFor={`${id}-tope`}>{soles(tope)}</output>
          <input
            id={`${id}-tope`}
            type="range"
            min={DESDE}
            max={HASTA}
            step={50}
            value={tope}
            onChange={(e) => setTope(+e.target.value)}
            aria-valuetext={soles(tope)}
          />
          <p className="menor" aria-hidden="true">
            <span>{soles(DESDE)}</span>
            <span>{soles(HASTA)}</span>
          </p>
        </div>
      </div>
      <div className="guia-respuesta consejo-pc">
        <Consejo a={a} uso={uso} tope={tope} celular={!!vista?.celular} />
      </div>
    </div>
  );
}
