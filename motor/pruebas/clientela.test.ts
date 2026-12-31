import { Mesh, Object3D, Vector3 } from "three";
import { describe, expect, it } from "vitest";
import { CUERPO } from "@motor/andante";
import { type Alcance, Clientela } from "@motor/clientela";
import type { Gente } from "@motor/gente";
import { type IdPersona, type Local, type Vecino, Vecinos, type Visitante } from "@motor/vecinos";
import { alcanza, compraDe, formaDePago } from "@motor/ventas/compra";
import { LibroLocal } from "@motor/ventas/guardado";
import { type Articulo, hay } from "@motor/ventas/libro";
import * as planoV from "../../vivero/src/datos/plano";
import { PRODUCTOS as PLANTAS } from "../../vivero/src/datos/productos";
import * as vivero from "../../vivero/src/escena/local";
import * as planoZ from "../../zocalo/src/datos/plano";
import { PRODUCTOS as PIEZAS } from "../../zocalo/src/datos/productos";
import * as zocalo from "../../zocalo/src/escena/local";

const azar = (s: number) => (): number => (s = (s * 16807) % 2147483647) / 2147483647,
  dt = 1 / 30;
interface Tienda {
  local(): Local;
  alcances(l: Local): readonly Alcance[];
  articulos: Articulo[];
}
const art = (p: { id: string; nombre: string; precio: number }): Articulo => ({
    id: p.id,
    nombre: p.nombre,
    precio: p.precio,
    grupo: "x",
  }),
  UV = planoV.unidades(),
  UZ = planoZ.unidades(),
  TIENDAS: [string, Tienda][] = [
    [
      "vivero",
      { local: () => vivero.local(UV), alcances: (l) => vivero.alcances(UV, l.sitios), articulos: PLANTAS.map(art) },
    ],
    [
      "zocalo",
      { local: () => zocalo.local(UZ), alcances: (l) => zocalo.alcances(UZ, l.sitios), articulos: PIEZAS.map(art) },
    ],
  ];
/** Una tienda sin dibujar, con su gente de verdad y su libro. */
function abrir(T: Tienda, semilla: number, nombre: string) {
  const r = azar(semilla),
    W = new Vecinos(T.local(), r),
    { puerta } = W.local,
    libro = new LibroLocal(`${nombre}${semilla}`, T.articulos),
    casa = new Object3D(),
    dichos: string[] = [],
    compraron: string[] = [],
    huecos = new Set<Alcance>(),
    L = T.alcances(W.local),
    u: Visitante = {
      p: { x: puerta.x + 3, z: puerta.z },
      v: { x: 0, z: 0 },
      ojos: new Vector3(puerta.x + 3, 1.66, puerta.z),
      vo: { x: 0, z: 0 },
      mira: { x: 1, z: 0 },
      meta: null,
    };
  W.entra("cajero", 1.6);
  W.entra("cliente", 1.62, W.local.sitios[4]!.p);
  W.entra("clienta", 1.52, W.local.sitios[1]!.p);
  W.entra("asesora", 1.55, W.local.espera[1]!.p);
  const gente = {
      vecinos: W,
      regresa: (v: Vecino) => v.a.poner(puerta.x, puerta.z, 0),
      seNota: () => true,
    } as unknown as Gente,
    C = new Clientela(
      gente,
      casa,
      {
        alcances: () => L.filter((a) => !huecos.has(a)),
        crea: () => new Mesh(),
        quita: (a) => void huecos.add(a),
        quiere: (_, D) => D.filter((a) => alcanza(libro, a.id))[Math.floor(r() * 20)] ?? null,
        cuenta: (q, id) => compraDe(libro, q, id, r),
        dice: (q, t) => void dichos.push(`${q}: ${t}`),
        suena: () => undefined,
        compro: (q, id) => void compraron.push(`${q} ${id}`),
        mesa: { cliente: new Vector3(), pasado: new Vector3() },
      },
      r,
    );
  const m = { entre: 9, muebles: 9, cola: false, carga: 0 };
  /** Pasan unos segundos. Se cede el turno cada tanto: anotar una venta es asíncrono. */
  const pasan = async (s: number, hasta?: () => boolean): Promise<boolean> => {
    for (let i = 0; i < s / dt; i++) {
      if (hasta?.()) return true;
      C.paso(dt, u);
      W.paso(dt, u);
      W.separar(u, { x: 0, z: 0 });
      C.colocar(dt);
      if (i % 5 === 0) await Promise.resolve().then(() => Promise.resolve());
      const F = W.L.filter((v) => v.id !== "cajero" && v.a.p.x < 500);
      for (const v of F) {
        m.muebles = Math.min(m.muebles, W.local.suelo.holgura(v.a.p.x, v.a.p.z));
        if (v.lleva) m.carga += dt;
        for (const o of F)
          if (o !== v) m.entre = Math.min(m.entre, Math.hypot(v.a.p.x - o.a.p.x, v.a.p.z - o.a.p.z) - 2 * CUERPO);
      }
      if (W.cobra && F.some((v) => v !== W.cobra && v.lleva && v.fase === "recado" && !v.a.andando)) m.cola = true;
    }
    return !hasta;
  };
  return { W, C, u, libro, casa, dichos, compraron, huecos, pasan, m, L, de: (q: IdPersona) => W.de(q)! };
}

describe.each(TIENDAS)("los clientes de %s compran solos", (nombre, T) => {
  it.each([3, 29])("semilla %i: toman, pagan y se van, sin atravesarse ni vaciar la tienda", async (semilla) => {
    const t = abrir(T, semilla, nombre),
      antes = t.libro.ver();
    await t.pasan(420);
    // si el corte cayó entre anotar una venta y despedirse, se deja terminar
    const quedan = (): boolean => t.libro.ver().ventas.length - antes.ventas.length === t.compraron.length;
    await t.pasan(6, quedan);
    const ahora = t.libro.ver(),
      nuevas = ahora.ventas.filter((v) => !antes.ventas.some((x) => x.numero === v.numero));
    expect(t.compraron.length).toBeGreaterThan(3);
    expect(nuevas).toHaveLength(t.compraron.length);
    expect(new Set(t.compraron.map((x) => x.split(" ")[0])).size).toBe(2);
    for (const v of nuevas) {
      expect(v).toMatchObject({ canal: "mostrador", estado: "entregada", cobrada: true });
      expect(v.total).toBeGreaterThan(0);
      if (v.pago === "recibir") expect(v.recibido).toBeGreaterThanOrEqual(v.total);
    }
    for (const x of t.compraron) {
      const id = x.split(" ")[1]!;
      expect(hay(ahora, id)).toBeLessThan(hay(antes, id));
      expect(hay(ahora, id)).toBeGreaterThan(4);
    }
    expect(t.m.muebles).toBeGreaterThan(-0.001);
    expect(t.m.entre).toBeGreaterThan(-0.03);
    expect(t.m.carga).toBeGreaterThan(20);
  });
  it("si le hablan a media compra, conversa y después la termina", async () => {
    const t = abrir(T, 11, nombre);
    expect(await t.pasan(120, () => t.W.L.some((v) => !!v.lleva))).toBe(true);
    const v = t.W.L.find((x) => x.lleva)!,
      suya = (): boolean => t.compraron.some((x) => x.startsWith(`${v.id} `));
    t.W.charla(v);
    await t.pasan(20);
    expect(v.fase).toBe("charla");
    expect(v.lleva).toBeTruthy();
    t.W.sigue(v);
    expect(await t.pasan(120, suya)).toBe(true);
  });
  it("con quien visita en la caja espera su turno, y luego pasa", async () => {
    const t = abrir(T, 5, nombre),
      c = t.W.local.caja.cliente!;
    Object.assign(t.u.p, c);
    t.u.ojos.set(c.x, 1.66, c.z);
    await t.pasan(110);
    expect(t.compraron).toHaveLength(0);
    expect(t.W.L.some((v) => v.lleva)).toBe(true);
    Object.assign(t.u.p, { x: c.x, z: 0 });
    t.u.ojos.set(c.x, 1.66, 0);
    expect(await t.pasan(60, () => t.compraron.length > 0)).toBe(true);
  });
  it("al pasar a vender no queda nada a medias", async () => {
    for (const cuando of ["lleva", "cobra", "fuera"] as const) {
      const t = abrir(T, 41, nombre),
        ya = {
          lleva: () => t.W.L.some((v) => !!v.lleva),
          cobra: () => !!t.W.cobra,
          fuera: () => t.W.L.some((v) => v.a.p.x > 500),
        }[cuando];
      expect(await t.pasan(160, ya), cuando).toBe(true);
      t.C.parar();
      expect(t.casa.children).toHaveLength(0);
      expect(t.W.cobra).toBeNull();
      for (const v of t.W.L) {
        expect(v.lleva).toBeNull();
        expect(v.saliendo).toBe(false);
        expect(v.fase).not.toBe("recado");
        expect(Math.abs(v.a.p.x)).toBeLessThan(50);
      }
      let llego = false;
      t.W.compra(t.de("clienta"), () => (llego = true));
      expect(await t.pasan(40, () => llego), "viene a la caja").toBe(true);
      const n = t.compraron.length;
      await t.pasan(30);
      expect(t.compraron, "no compran solos mientras alguien atiende").toHaveLength(n);
      t.W.seVa(t.de("clienta"));
      t.C.seguir();
      expect(await t.pasan(160, () => t.compraron.length > n), "y después sí").toBe(true);
    }
  });
});
describe("cómo paga cada quien", () => {
  it("nadie paga en efectivo miles de soles, y el efectivo alcanza", () => {
    const r = azar(8);
    for (const t of [4.9, 32, 389, 1549, 4999, 9000])
      for (let i = 0; i < 60; i++) {
        const { pago, da } = formaDePago(t, r);
        if (pago === "recibir") expect(da).toBeGreaterThanOrEqual(t);
        else expect(da).toBe(0);
        if (t > 4000) expect(pago).not.toBe("recibir");
      }
  });
});
