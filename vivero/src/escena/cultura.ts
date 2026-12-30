import {
  BoxGeometry,
  type BufferGeometry,
  CircleGeometry,
  Color,
  CylinderGeometry,
  Float32BufferAttribute,
  Group,
  type Material,
  Mesh,
  MeshStandardMaterial,
  PlaneGeometry,
  type Texture,
} from "three";
import { mergeGeometries, mergeVertices } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import type { IdTierra } from "../datos/chacra";
import { CANAL, MEDIA_ZONA } from "../datos/plano";
import { ANDEN, CAMELLON, CAMPO, FONDO, HOYA, LAMINAS, LARGO, manchas, perfil } from "./labranza";

/** Un canto de piedra: una caja de esquinas gastadas, distinta en cada sitio. */
function canto(w: number, h: number, d: number, azar: () => number, romo = 0.42): BufferGeometry {
  const caja = new BoxGeometry(1, 1, 1, 2, 2, 2);
  caja.deleteAttribute("uv");
  caja.deleteAttribute("normal");
  const g = mergeVertices(caja),
    p = g.attributes.position!;
  for (let i = 0; i < p.count; i++) {
    const [x, y, z] = [p.getX(i), p.getY(i), p.getZ(i)],
      k = 1 + romo * (0.62 / Math.hypot(x, y, z) - 1),
      s = (): number => 1 + (azar() - 0.5) * 0.13;
    p.setXYZ(i, x * k * w * s(), y * k * h * s(), z * k * d * s());
  }
  g.computeVertexNormals();
  return g;
}
const OCRE = new Color(0.5, 0.36, 0.22);
/** Color parejo, y la textura puesta por el lado que más se mira. */
function pintar(g: BufferGeometry, c: Color, tesela = 0.9): BufferGeometry {
  const p = g.attributes.position!,
    U: number[] = [],
    C: number[] = [];
  for (let i = 0; i < p.count; i++) {
    U.push((p.getX(i) + p.getY(i)) / tesela, (p.getZ(i) + 0.3 * p.getX(i)) / tesela);
    C.push(c.r, c.g, c.b);
  }
  g.setAttribute("uv", new Float32BufferAttribute(U, 2));
  g.setAttribute("color", new Float32BufferAttribute(C, 3));
  return g;
}

/** Lo que cada cultura levantó en su chacra: los muros y gradas de los andenes, la espiral del puquio, los tocones de la roza y los restos de la tierra negra. */
export function levantar(id: IdTierra, tex: Record<string, Texture>, agua: Material, azar: () => number): { grupo: Group; destruir(): void } {
  const grupo = new Group(),
    alto = perfil(id),
    PIEDRA: BufferGeometry[] = [],
    CARBON: BufferGeometry[] = [],
    BARRO: BufferGeometry[] = [],
    color = new Color(),
    gris = (claro = 1): Color => color.setRGB(0.93, 0.96, 1).multiplyScalar((0.34 + azar() * 0.34) * claro).lerp(OCRE, azar() * 0.25),
    /* un pedazo de vasija: de tres a cinco puntas, delgado */
    trozo = (r: number, e: number): BufferGeometry => {
      const g = new CylinderGeometry(r * e, r * e, 0.009, 3 + Math.floor(azar() * 3)),
        k = 0.55 + azar() * 0.4;
      return g.scale(1, 1, k);
    },
    piso = (a: number, b: number): number => alto(a, b),
    sueltas: { dispose(): void }[] = [];
  if (id === "sierra") {
    const { muros, grueso, gradas: g, alto: h } = ANDEN;
    muros.forEach((m, piso0) => {
      const x = CAMPO.x0 + m - grueso / 2,
        y0 = piso0 * h;
      for (const l of [-1, 1])
        for (let f = 0; f < 4; f++) {
          /* cada hilada, un poco más atrás que la de abajo; la última remata sobre la tierra */
          const [de, hasta] = [g.medio, MEDIA_ZONA],
            alta = f === 3 ? 0.11 : 0.125;
          for (let z = de - (f % 2) * 0.05; z < hasta; ) {
            const w = Math.min(0.2 + azar() * 0.24, hasta + 0.05 - z);
            PIEDRA.push(
              pintar(canto(grueso * (0.94 + azar() * 0.18), alta * 1.16, w * 1.08, azar, 0.34).translate(x + f * 0.012, y0 - 0.02 + f * 0.125 + alta / 2, l * (z + w / 2)), gris(f === 3 ? 1.12 : 1)),
            );
            z += w;
          }
        }
      for (let k = 0; k < 3; k++) {
        const hondo = g.hondo / 3;
        PIEDRA.push(
          pintar(canto(hondo * 1.18, 0.13, g.medio * 2.02, azar, 0.16).translate(CAMPO.x0 + m - g.hondo + hondo * (k + 0.5), y0 + (h * (k + 1)) / 4 - 0.045, 0), gris(1.1)),
        );
      }
      PIEDRA.push(pintar(canto(0.2, 0.12, g.medio * 2.02, azar, 0.16).translate(CAMPO.x0 + m + 0.06, y0 + h - 0.045, 0), gris(1.1)));
    });
    /* la base del canal: un marco de piedras labradas que lo levanta del suelo */
    const { sitio: s, largo, hondo } = CANAL,
      frente = s.x - hondo / 2 - 0.13,
      lado = largo / 2 + 0.14,
      y = s.y - 0.19,
      n = 7,
      w = (2 * lado + 0.24) / n;
    for (let i = 0; i < n; i++) PIEDRA.push(pintar(canto(0.24, 0.42, w * 1.05, azar, 0.14).translate(frente, y, (i - (n - 1) / 2) * w), gris(1.08)));
    for (const l of [-1, 1]) for (let i = 0; i < 2; i++) PIEDRA.push(pintar(canto(0.42, 0.42, 0.24, azar, 0.14).translate(frente + 0.32 + i * 0.4, y, l * lado), gris(1.08)));
  } else if (id === "costa") {
    const q = HOYA.puquio,
      [cx, cz] = [CAMPO.x0 + q.b, CAMPO.z0 + q.a],
      VUELTAS = 2.6;
    /* la rampa de piedra baja en espiral hasta el agua, como los ojos de Cantalloc */
    let w = 0;
    while (w < VUELTAS * 2 * Math.PI) {
      const t = w / (VUELTAS * 2 * Math.PI),
        r = q.r + 0.06 - (q.r + 0.06 - q.fondo - 0.08) * t,
        largo = 0.15 + azar() * 0.09,
        y = -HOYA.hondo + 0.02 - q.hondo * t;
      PIEDRA.push(pintar(canto(0.21, 0.21, largo * 1.12, azar, 0.4).rotateY(-w).translate(cx + Math.cos(w) * r, y - 0.03, cz + Math.sin(w) * r), gris(1.05)));
      w += largo / r;
    }
    const ojo = new Mesh(new CircleGeometry(q.fondo + 0.16, 24).rotateX(-Math.PI / 2), agua);
    ojo.position.set(cx, -HOYA.hondo - q.hondo + 0.13, cz);
    ojo.renderOrder = 6;
    ojo.name = "agua del puquio";
    grupo.add(ojo);
    sueltas.push(ojo.geometry);
  } else {
    const t = CAMELLON.tocon,
      negro = (): Color => color.setScalar(0.03 + azar() * 0.05),
      tocon = (x: number, y: number, z: number, r: number, h: number): void => {
        const g = new CylinderGeometry(r * 0.82, r * 1.25, h, 14, 5),
          p = g.attributes.position!;
        for (let i = 0; i < p.count; i++) {
          const w = Math.atan2(p.getZ(i), p.getX(i)),
            s = 1 + 0.16 * Math.sin(w * 3 + x * 9) + 0.08 * Math.sin(w * 7 + p.getY(i) * 9),
            /* se quebró al arder: la punta queda dispareja */
            punta = p.getY(i) > h * 0.35 ? (manchas(Math.cos(w) * 2 + 5 + x, Math.sin(w) * 2 + 5) - 0.6) * h * 0.55 : 0;
          p.setXYZ(i, p.getX(i) * s, p.getY(i) + punta, p.getZ(i) * s);
        }
        g.computeVertexNormals();
        CARBON.push(pintar(g.translate(x, y + h / 2 - 0.04, z), color.setRGB(0.1, 0.082, 0.07), 0.5));
      };
    tocon(CAMPO.x0 + t.b, piso(t.a, t.b), CAMPO.z0 + t.a, t.r, 0.42);
    for (const [x, z, r, h] of [
      [4.72, -0.35, 0.17, 0.5],
      [4.8, 2.05, 0.13, 0.34],
      [4.75, 4.65, 0.2, 0.62],
    ] as const)
      tocon(x, 0, z, r, h);
    /* junto a la entrada, un tronco a medio quemar con lo que hace negra a la tierra: carbón y vasijas rotas */
    const tronco = new CylinderGeometry(0.1, 0.13, 0.66, 12, 4).rotateX(Math.PI / 2).rotateY(0.5);
    CARBON.push(pintar(tronco.translate(-4, 0.09, 3.34), color.setRGB(0.13, 0.1, 0.08), 0.5));
    const pizca = (x: number, y: number, z: number, e: number): void => {
      if (azar() < 0.72) CARBON.push(pintar(canto(0.035 * e, 0.024 * e, 0.045 * e, azar, 0.2).rotateY(azar() * 6).translate(x, y + 0.006, z), negro()));
      else
        BARRO.push(
          pintar(
            trozo(0.03 + azar() * 0.022, e).rotateX((azar() - 0.5) * 0.7).rotateY(azar() * 6).translate(x, y + 0.012, z),
            color.setRGB(0.22, 0.075, 0.036).multiplyScalar(0.7 + azar() * 0.5),
          ),
        );
    };
    for (let i = 0; i < 46; i++) {
      const w = azar() * 6.28,
        r = 0.36 * Math.sqrt(azar());
      pizca(-3.98 + Math.cos(w) * r, 0.01, 3.1 + Math.sin(w) * r, 1.5);
    }
    for (let i = 0, van = 0; van < 230 && i < 900; i++) {
      const a = 0.4 + azar() * (LARGO - 0.8),
        b = 0.4 + azar() * (FONDO - 0.8),
        y = piso(a, b);
      if (y < 0.06) continue;
      van++;
      pizca(CAMPO.x0 + b, y, CAMPO.z0 + a, 0.6 + azar() * 0.7);
    }
  }
  const roca = { map: tex.roca_albedo!, normalMap: tex.roca_nra!, roughness: 0.92, vertexColors: true };
  for (const [L, m, nombre] of [
    [PIEDRA, new MeshStandardMaterial(roca), "piedra"],
    [CARBON, new MeshStandardMaterial({ map: tex.madera_albedo!, roughness: 0.95, vertexColors: true }), "carbon"],
    [BARRO, new MeshStandardMaterial({ roughness: 0.85, vertexColors: true }), "barro"],
  ] as const) {
    sueltas.push(m);
    if (!L.length) continue;
    const malla = new Mesh(mergeGeometries(L.map((g) => (g.index ? g.toNonIndexed() : g))), m);
    malla.name = nombre;
    malla.castShadow = malla.receiveShadow = true;
    malla.matrixAutoUpdate = false;
    grupo.add(malla);
    sueltas.push(malla.geometry);
  }
  return { grupo, destruir: () => sueltas.forEach((s) => s.dispose()) };
}
/** Las láminas de agua del riego, cada una a la altura de su tierra. */
export function laminas(id: IdTierra): BufferGeometry {
  return mergeGeometries(
    LAMINAS[id].map(([a0, a1, b0, b1, y]) =>
      new PlaneGeometry(b1 - b0, a1 - a0).rotateX(-Math.PI / 2).translate(CAMPO.x0 + (b0 + b1) / 2, y, CAMPO.z0 + (a0 + a1) / 2),
    ),
  );
}
/** El agua que siempre hay entre los camellones de la selva. */
export function zanjas(): BufferGeometry {
  const { cada, fondo, agua } = CAMELLON,
    L: BufferGeometry[] = [];
  for (let k = 1; k * cada < LARGO - 0.1; k++) L.push(new PlaneGeometry(fondo - 0.5, 0.72).rotateX(-Math.PI / 2).translate(CAMPO.x0 + (fondo + 0.5) / 2, agua, CAMPO.z0 + k * cada));
  L.push(new PlaneGeometry(0.7, LARGO - 1).rotateX(-Math.PI / 2).translate(CAMPO.x0 + fondo, agua - 0.002, 0));
  return mergeGeometries(L);
}
