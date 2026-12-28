// Pasa por todas las pantallas de una tienda y dice qué se sale, qué texto no entra y qué botón queda tapado. Necesita cabe.js, y window.tienda y window.acc (en desarrollo o en modo prueba).
// await pantallas("vivero" | "zocalo", rótulo, [filtro])   ->  "" si todo está bien
window.tapado = () => {
  const S = [],
    W = innerWidth,
    H = innerHeight,
    dentro = document.querySelector("dialog[open], [popover]:popover-open") ?? document.body,
    nombre = (e) =>
      `${e.tagName.toLowerCase()}${typeof e.className === "string" && e.className ? "." + e.className.trim().split(/\s+/)[0] : ""} «${(e.getAttribute("aria-label") ?? e.innerText ?? "").trim().replace(/\s+/g, " ").slice(0, 36)}»`;
  for (const e of dentro.querySelectorAll("button, a[href], select, textarea, summary, input")) {
    if (
      !e.checkVisibility({ opacityProperty: true, visibilityProperty: true }) ||
      e.closest(".saltar, [aria-hidden=true]")
    )
      continue;
    const b = e instanceof HTMLInputElement && e.labels?.[0] && e.getBoundingClientRect().width < 24 ? e.labels[0] : e,
      r = b.getBoundingClientRect(),
      x = r.left + r.width / 2,
      y = r.top + r.height / 2;
    if (r.width < 2 || x < 0 || y < 0 || x > W || y > H) continue;
    let fuera = false; // lo que su propia lista ya desplazó no cuenta
    for (let p = b.parentElement; p && p !== document.body; p = p.parentElement) {
      if (getComputedStyle(p).overflow === "visible") continue;
      const q = p.getBoundingClientRect();
      if (x < q.left || x > q.right || y < q.top || y > q.bottom) fuera = true;
    }
    if (fuera) continue;
    const h = document.elementFromPoint(x, y);
    if (!h || !(b.contains(h) || h.contains(b) || h.closest("label")?.control === e))
      S.push(`tapado por ${h ? nombre(h) : "nada"}: ${nombre(e)}`);
    if ((r.width < 24 || r.height < 24) && getComputedStyle(b).display !== "inline")
      S.push(`difícil de tocar (${Math.round(r.width)}×${Math.round(r.height)}): ${nombre(e)}`);
  }
  return S;
};
/** Bloques fijos que se pisan a medias: ni uno tapa del todo al otro ni lo deja libre. */
window.pisados = () => {
  if (document.querySelector("dialog[open], [popover]:popover-open")) return [];
  const B = [
      ".barra > .marca",
      ".barra-botones",
      ".mi-carrito",
      ".mi-carretilla",
      ".nota",
      '.ficha[data-abierta="true"]',
      ".mesa",
      ".bandeja",
      ".pie",
      ".aviso-caja",
    ].flatMap((s) => {
      const e = document.querySelector(s);
      if (!e?.checkVisibility({ opacityProperty: true, visibilityProperty: true })) return [];
      const r = e.getBoundingClientRect();
      return r.width > 2 && r.height > 2 ? [[s, r]] : [];
    }),
    S = [];
  B.forEach(([a, p], i) =>
    B.slice(i + 1).forEach(([b, q]) => {
      const x = Math.min(p.right, q.right) - Math.max(p.left, q.left),
        y = Math.min(p.bottom, q.bottom) - Math.max(p.top, q.top);
      if (x > 1 && y > 1) S.push(`${a} y ${b} se pisan ${Math.round(x)}×${Math.round(y)}`);
    }),
  );
  return S;
};
// las entradas terminan de golpe; lo que depende de deslizar no se toca
const yaEntraron = () =>
  document
    .getAnimations()
    .forEach(
      (a) => a.timeline === document.timeline && a.effect?.getComputedTiming().iterations !== Infinity && a.finish(),
    );
const LIMPIO = {
  vivero: {
    panel: null,
    ficha: null,
    enMano: null,
    nota: null,
    huerto: null,
    pista: false,
    enCaja: false,
    yendoACaja: false,
    cercaHuerto: false,
    cerca: null,
    busca: null,
    invita: false,
    aviso: null,
    carro: [],
  },
  zocalo: {
    panel: null,
    ficha: null,
    enMano: null,
    nota: null,
    charla: null,
    equipo: null,
    mesa: null,
    enClase: false,
    pista: false,
    enCaja: false,
    yendoACaja: false,
    cercaMesa: false,
    cerca: null,
    junto: null,
    aviso: null,
    carro: [],
    pc: null,
  },
};
const PANTALLAS = {
  vivero: () => {
    const lleva = [
        { id: "monstera", n: 1 },
        { id: "canasta_aguaymanto", n: 12 },
        { id: "maceta_barro", n: 3 },
      ],
      ids =
        "monstera calathea cuna helecho zamio sansevieria potus hortensia orquidea fitonia geranio lavanda cantuta buganvilla echeveria sabila barril cereus algodon romero albahaca hierbabuena sustrato regadera maceta_barro canasta_papa canasta_maiz canasta_quinua canasta_aji canasta_aguaymanto".split(
          " ",
        ),
      conocen = ids.slice(0, 22);
    return [
      ["paseo", {}],
      ["paseo con pista", { pista: true }],
      ["paseo cargado", { carro: lleva }],
      ["yendo a la caja", { carro: lleva, yendoACaja: true }],
      ["en la caja", { carro: lleva, enCaja: true }],
      ["en la caja sin nada", { enCaja: true }],
      ["junto al huerto", { cercaHuerto: true }],
      ["buscando", { busca: "sansevieria" }],
      ["invita a buscar", { invita: true }],
      ...["canal", "clarin", "caballito", "kene"].flatMap((n) => [
        [`junto a ${n}`, { cerca: n }],
        [`nota ${n}`, { nota: n }],
      ]),
      [
        "aviso",
        {
          carro: lleva,
          aviso: {
            n: 9001,
            texto: "Aguaymanto de Celendín, en tu carretilla",
            detalle: "Se cosecha con su capullo seco, que lo protege.",
            producto: "canasta_aguaymanto",
            accion: "carretilla",
          },
        },
      ],
      ...ids.map((id) => [`ficha ${id}`, { ficha: id, enMano: id, pestana: "comprar" }]),
      ...conocen.flatMap((id) =>
        (id === "zamio" ? [0, 1, 2, 3] : [0, 1, 2]).map((parte) => [
          `conocer ${id} ${parte}`,
          { ficha: id, enMano: id, pestana: "conocer", parte },
        ]),
      ),
      ...["hortensia", "barril", "cuna"].flatMap((id) =>
        [null, "sed", "ahogo", "sol", "sombra"].map((mal) => [
          `cuidar ${id} ${mal ?? ""}`,
          { ficha: id, enMano: id, pestana: "cuidar", mal },
        ]),
      ),
      [
        "huerto",
        {
          huerto: {
            herramienta: "semillas",
            fija: false,
            semilla: "quinua",
            pista: "Toca un hoyo para sembrar quinua. Puedes cambiar de semilla abajo.",
            matas: [],
          },
        },
      ],
      [
        "huerto con aviso",
        {
          huerto: {
            herramienta: "palita",
            fija: true,
            semilla: "papa",
            pista: "Toca la tierra para cavar.",
            matas: [],
          },
          aviso: { n: 9002, texto: "Aquí ya hay algo sembrado", detalle: "Cava en un lugar libre de la tierra." },
        },
      ],
      ["catálogo", { panel: "catalogo" }],
      ["ayúdame a elegir", { panel: "guia" }],
      ["cuaderno", { panel: "cuaderno" }],
      ["carretilla vacía", { panel: "carretilla" }],
      ["carretilla", { panel: "carretilla", carro: lleva }],
      ["caja", { panel: "caja", carro: lleva }],
      ["ajustes", {}, () => document.getElementById("ajustes").showPopover()],
    ];
  },
  zocalo: () => {
    const L = (...ids) => ids.map((id) => ({ id, n: 1 })),
      bien = ["ryzen-5", "placa-b650m", "ram-d5-32", "frio-torre", "gpu-60", "disco-m2-1", "fuente-650", "gabinete-m"],
      choca = [
        "intel-3",
        "placa-x670",
        "ram-d4-16",
        "frio-baja",
        "gpu-90",
        "disco-m2-1",
        "fuente-450",
        "gabinete-mini",
      ],
      ids =
        "intel-3 ryzen-5 intel-7 ryzen-9 placa-b760m placa-b650m placa-b760i placa-x670 ram-d4-16 ram-d4-32 ram-d5-32 ram-d5-64 frio-baja frio-torre frio-agua gpu-50 gpu-60 gpu-70 gpu-90 disco-sata disco-m2-1 disco-m2-2 fuente-450 fuente-650 fuente-600s fuente-850 gabinete-m gabinete-xl gabinete-mini".split(
          " ",
        ),
      pc = {
        portatil: false,
        cpu: "Intel Core i5-7400",
        nucleos: 4,
        hilos: 4,
        gpu: "NVIDIA GeForce GTX 1050 Ti",
        vram: 4,
        ram: 8,
        ddr: "DDR4",
        mts: 2400,
        modulos: [8],
        ranuras: 2,
        soldada: false,
        discos: [{ nombre: "TOSHIBA DT01ACA100", gb: 1000, tipo: "hdd" }],
        placa: "ASUS PRIME H110M-K",
        fuente: 0,
        pantalla: { ancho: 1920, alto: 1080, hz: 60 },
        origen: "informe",
      },
      mesa = (de, fase, puestas, mas = {}) => ({
        fase,
        piezas: de.map((id, i) => ({ clave: `${id}-0`, id, puesta: i < puestas })),
        solo: false,
        lista: puestas >= de.length,
        consejo: {
          tono: "pista",
          texto: "Pon el procesador en su zócalo.",
          arreglo: "El triángulo dorado va con el triángulo de la placa.",
          clave: `${de[0]}-0`,
        },
        aviso: null,
        ...mas,
      }),
      error = {
        tono: "error",
        texto: "La MSI RTX 4080 Gaming X Trio mide 337 mm y en Fractal Terra caben 322.",
        arreglo: "Elige una tarjeta más corta o un gabinete más grande.",
        ver: "gpu",
        clave: "gpu-90-0",
      };
    return [
      ["paseo", {}],
      ["paseo con pista", { pista: true }],
      ["paseo cargado", { carro: L(...bien) }],
      ["yendo a la caja", { carro: L(...bien), yendoACaja: true }],
      ["en la caja", { carro: L(...bien), enCaja: true }],
      ["en la caja sin nada", { enCaja: true }],
      ["junto a la mesa", { cercaMesa: true }],
      ["junto a la mesa con piezas", { cercaMesa: true, carro: L(...bien) }],
      ...["mural", "guia"].flatMap((n) => [
        [`junto a ${n}`, { cerca: n }],
        [`nota ${n}`, { nota: n }],
      ]),
      ...["asesora", "cajero", "cliente", "clienta"].flatMap((q) => [
        [`junto a ${q}`, { junto: q }],
        [`charla ${q}`, { charla: { quien: q, ante: null }, carro: L(...choca) }],
      ]),
      ...["cpu", "placa", "ram", "frio", "gpu", "disco", "fuente", "gabinete", "isla", "mural", "guia"].map((ante) => [
        `charla ante ${ante}`,
        { charla: { quien: "cliente", ante } },
      ]),
      [
        "aviso",
        {
          carro: L(...bien),
          aviso: {
            n: 9001,
            texto: "Corsair Vengeance RGB 32 GB DDR5, en tu carrito",
            detalle: "Encaja con lo que ya llevas.",
            accion: "carrito",
          },
        },
      ],
      ...ids.map((id) => [`ficha ${id}`, { ficha: id, enMano: id, carro: L(...choca), pc }]),
      ...["estudio", "juego", "viaje"].map((equipo) => [`equipo ${equipo}`, { equipo }]),
      [
        "mesa vacía",
        { mesa: mesa([], "armando", 0, { consejo: { tono: "pista", texto: "Elige las piezas que quieres armar." } }) },
      ],
      ["mesa", { carro: L(...bien), mesa: mesa(bien, "armando", 3) }],
      ["mesa que choca", { carro: L(...choca), mesa: mesa(choca, "armando", 4, { aviso: error }) }],
      ["mesa lista", { carro: L(...bien), mesa: mesa(bien, "armando", 8) }],
      ["mesa encendida", { carro: L(...bien), mesa: mesa(bien, "encendida", 8) }],
      ["mesa que no enciende", { carro: L(...choca), mesa: mesa(choca, "apagada", 8) }],
      ...Array.from({ length: 11 }, (_, paso) => paso).flatMap((paso) =>
        [0, 1, 2, 3].map((tarea) => [
          `clase ${paso}.${tarea}`,
          {
            enClase: true,
            mesa: mesa(bien, "armando", Math.min(8, paso)),
            clase: { paso, tarea, van: [], mal: [], ultimo: null, notas: { a: true } },
          },
        ]),
      ),
      ["catálogo", { panel: "catalogo" }],
      ["catálogo con lo que choca", { panel: "catalogo", carro: L(...choca) }],
      ["asesoría", { panel: "guia", modo: "mejorar" }],
      ["asesoría con su PC", { panel: "guia", modo: "mejorar", pc }],
      ["asesoría nueva", { panel: "guia", modo: "nueva" }],
      ["carrito vacío", { panel: "carrito" }],
      ["carrito", { panel: "carrito", carro: L(...bien) }],
      ["carrito que choca", { panel: "carrito", carro: L(...choca) }],
      ["caja", { panel: "caja", carro: L(...bien) }],
      ["guía de la clase", { panel: "clase" }],
      ["ajustes", {}, () => document.getElementById("ajustes").showPopover()],
    ];
  },
};
/** Deja puesta una sola, para mirarla: await pantalla("vivero", "nota canal"). */
window.pantalla = async (cual, nombre) => {
  const [, e, hace] = PANTALLAS[cual]().find(([n]) => n === nombre);
  document.querySelectorAll(":popover-open").forEach((p) => p.hidePopover());
  tienda.setState({ ...LIMPIO[cual], ...e });
  hace?.();
  await new Promise((r) => setTimeout(r, 420));
  yaEntraron();
};
window.pantallas = async (cual, rotulo = "", filtro = "") => {
  const S = new Map(),
    pausa = (ms) => new Promise((r) => setTimeout(r, ms)),
    guardado = tienda.getState();
  for (const [n, e, hace] of PANTALLAS[cual]()) {
    if (filtro && !n.includes(filtro)) continue;
    document.querySelectorAll(":popover-open").forEach((p) => p.hidePopover());
    const abria = !!document.querySelector("dialog[open]");
    tienda.setState({ ...LIMPIO[cual], ...e });
    hace?.();
    await pausa(abria || e.panel ? 420 : 60);
    yaEntraron();
    await pausa(20);
    for (const q of [...cabe().split("\n").slice(1), ...tapado(), ...pisados()]) S.set(q, [...(S.get(q) ?? []), n]);
  }
  tienda.setState({ ...LIMPIO[cual], carro: guardado.carro, pc: guardado.pc ?? null });
  return S.size
    ? `== ${cual} ${rotulo}\n${[...S]
        .slice(0, 24)
        .map(([q, d]) => `${q}\n     en ${d.slice(0, 5).join(", ")}${d.length > 5 ? ` y ${d.length - 5} más` : ""}`)
        .join("\n")}`
    : `${cual} ${rotulo}: bien`;
};
