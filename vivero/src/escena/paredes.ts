import {
  BoxGeometry,
  type BufferGeometry,
  CanvasTexture,
  CylinderGeometry,
  DoubleSide,
  Float32BufferAttribute,
  InstancedMesh,
  LatheGeometry,
  Matrix4,
  Mesh,
  MeshStandardMaterial,
  Quaternion,
  RepeatWrapping,
  type Scene,
  SRGBColorSpace,
  type Texture,
  Vector2,
  Vector3,
} from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { alturaViga, levantar, plano, ristra, VENTANAS, VIGA } from "../datos/plano";
import { friso, peces, type Trazo } from "./portada";

/**
 * Las paredes del vivero: cal sobre adobe, con ventanas grandes de marco de madera. El techo sigue siendo de vidrio.
 * El armazón blanco también queda solo arriba (ver ARMAZON en plano.ts).
 */
const S = plano.sala,
  /** cara de adentro y de afuera, desde el eje del vidrio */ DENTRO = 0.035,
  FUERA = 0.11,
  /** hasta dónde sube el muro: la viga del alero lo remata */ ALTO = S.alero - 0.03,
  FRISO = { y0: S.alero - 0.56, y1: S.alero - 0.12 };

/** tierra roja, en luz lineal */
const ZOCALO = [0.36, 0.115, 0.055] as const;
/** Cruces escalonadas y gradas, como en los tejidos de la sierra. */
const chakana: Trazo = (c, alto, _, hondo) => {
  c.fillStyle = hondo;
  c.fillRect(0, 26, 512, 204);
  c.fillStyle = alto;
  for (let x = 0; x < 512; x += 128) {
    for (const [w, h] of [[92, 28], [60, 60], [28, 92]] as const) c.fillRect(x + 64 - w / 2, 128 - h / 2, w, h);
    for (const s of [0, 1])
      for (let g = 0; g < 4; g++) c.fillRect(x - 40 + g * 10, s ? 226 - g * 14 - 14 : 30 + g * 14, 80 - g * 20, 14);
  }
  c.fillStyle = hondo;
  for (let x = 64; x < 512; x += 128) c.fillRect(x - 9, 119, 18, 18);
};
/** Líneas que doblan en ángulo y se acompañan, inspiradas en el kené shipibo-konibo. */
const kene: Trazo = (c, alto, _, hondo) => {
  c.fillStyle = hondo;
  c.fillRect(0, 0, 512, 256);
  c.strokeStyle = alto;
  for (const [ancho, e] of [[15, 0], [4, 20], [4, -20]] as const) {
    c.lineWidth = ancho;
    c.beginPath();
    for (let x = -128; x <= 640; x += 128) {
      const y = [40 + e, 216 + e] as const;
      c.lineTo(x + e, y[0]);
      c.lineTo(x + 64 + e, y[0]);
      c.lineTo(x + 64 + e, y[1]);
      c.lineTo(x + 128 + e, y[1]);
    }
    c.stroke();
  }
  c.lineWidth = 6;
  for (let x = 32; x < 512; x += 128)
    for (const [cx, cy] of [[x, 148], [x + 64, 108]] as const) {
      c.beginPath();
      c.moveTo(cx, cy - 26);
      c.lineTo(cx + 20, cy);
      c.lineTo(cx, cy + 26);
      c.lineTo(cx - 20, cy);
      c.closePath();
      c.stroke();
    }
};
/** Cal pasada a mano: manchas suaves y el arrastre de la plana. */
function cal(): MeshStandardMaterial {
  const pinta = (relieve: boolean): CanvasTexture => {
      const l = document.createElement("canvas"),
        T = 512;
      l.width = l.height = T;
      const c = l.getContext("2d")!;
      c.fillStyle = relieve ? "#808080" : "#efe6d4";
      c.fillRect(0, 0, T, T);
      let s = 61;
      const azar = (): number => (s = (s * 16807) % 2147483647) / 2147483647;
      for (let i = 0; i < 90; i++) {
        const x = azar() * T,
          y = azar() * T,
          r = 40 + azar() * 90,
          claro = azar() < 0.5;
        for (const dx of [-T, 0, T])
          for (const dy of [-T, 0, T]) {
            const g = c.createRadialGradient(x + dx, y + dy, 0, x + dx, y + dy, r);
            g.addColorStop(0, claro ? "rgba(255,252,244,0.2)" : "rgba(176,150,112,0.13)");
            g.addColorStop(1, "rgba(255,255,255,0)");
            c.fillStyle = g;
            c.fillRect(0, 0, T, T);
          }
      }
      c.lineCap = "round";
      for (let i = 0; i < 130; i++) {
        const x = azar() * T,
          y = azar() * T,
          r = 40 + azar() * 80,
          a = azar() * 6.28,
          t = 5 + azar() * 16,
          claro = azar() < 0.5;
        c.strokeStyle = claro ? `rgba(255,255,255,${relieve ? 0.07 : 0.08})` : `rgba(${relieve ? "0,0,0,0.07" : "150,122,84,0.045"})`;
        c.lineWidth = t;
        for (const dx of [-T, 0, T])
          for (const dy of [-T, 0, T]) {
            c.beginPath();
            c.arc(x + dx, y + dy, r, a, a + 0.5 + (r % 7) * 0.08);
            c.stroke();
          }
      }
      const t = new CanvasTexture(l);
      t.wrapS = t.wrapT = RepeatWrapping;
      t.anisotropy = 4;
      return t;
    },
    map = pinta(false);
  map.colorSpace = SRGBColorSpace;
  return new MeshStandardMaterial({ map, bumpMap: pinta(true), bumpScale: 1.1, roughness: 0.96, vertexColors: true });
}

export function crearParedes(escena: Scene, tex: Record<string, Texture>): void {
  const M = {
    cal: cal(),
    madera: new MeshStandardMaterial({ map: tex.madera_albedo!, normalMap: tex.madera_nra!, roughness: 0.8, color: "#b98d63" }),
    sierra: new MeshStandardMaterial({ ...friso(chakana, ["#efe6d4", "#3b6a94", "#2f5679"]), bumpScale: 3, roughness: 0.9 }),
    selva: new MeshStandardMaterial({ ...friso(kene, ["#efe6d4", "#2f7d46", "#27653a"]), bumpScale: 3, roughness: 0.9 }),
    costa: new MeshStandardMaterial({ ...friso(peces, ["#f2dfbd", "#c9772f", "#a85f22"]), bumpScale: 3, roughness: 0.9 }),
  };
  type Que = keyof typeof M;
  const L = Object.fromEntries(Object.keys(M).map((k) => [k, []])) as unknown as Record<Que, BufferGeometry[]>;
  for (const lado of ["n", "s", "o", "e"] as const) {
    const largo = lado === "n" || lado === "s",
      signo = lado === "n" || lado === "o" ? -1 : 1,
      eje = largo ? signo * S.z1 : lado === "o" ? S.x0 : S.x1,
      [ini, fin] = largo ? [S.x0 - FUERA, S.x1 + FUERA] : [S.z0, S.z1],
      dibujo: Que = lado === "n" ? "sierra" : lado === "s" ? "selva" : "costa",
      /** un bloque del muro: u corre a lo largo, k sale hacia adentro desde el eje */
      caja = (que: Que, u0: number, u1: number, y0: number, y1: number, k0 = -FUERA, k1 = DENTRO, tinte: readonly [number, number, number] = [1, 1, 1]): void => {
        if (u1 - u0 < 0.005 || y1 - y0 < 0.005) return;
        const a = eje - signo * k0,
          b = eje - signo * k1,
          g = largo ? new BoxGeometry(u1 - u0, y1 - y0, Math.abs(b - a)) : new BoxGeometry(Math.abs(b - a), y1 - y0, u1 - u0);
        g.translate(largo ? (u0 + u1) / 2 : (a + b) / 2, (y0 + y1) / 2, largo ? (a + b) / 2 : (u0 + u1) / 2);
        const p = g.attributes.position!,
          n = g.attributes.normal!,
          uv = g.attributes.uv!,
          t = que === "cal" ? 1.9 : 0.9,
          C: number[] = [];
        for (let i = 0; i < p.count; i++) {
          const u = largo ? p.getX(i) : p.getZ(i),
            y = p.getY(i),
            otro = largo ? p.getZ(i) : p.getX(i),
            plano = Math.abs(n.getY(i)) > 0.5,
            canto = Math.abs(largo ? n.getX(i) : n.getZ(i)) > 0.5;
          if (que === "sierra" || que === "selva" || que === "costa") uv.setXY(i, u / 0.88, (y - FRISO.y0) / (FRISO.y1 - FRISO.y0));
          else if (que === "madera" && (canto || (!plano && y1 - y0 > u1 - u0))) uv.setXY(i, y / t, (canto ? otro : u) / t);
          else uv.setXY(i, (canto ? otro : u) / t, (plano ? otro : y) / t);
          /* el pie del muro y el rincón bajo el alero, algo más oscuros */
          const luz = y < 0.7 ? 0.78 : y > ALTO - 0.05 ? 0.86 : 1;
          C.push(luz * tinte[0], luz * tinte[1], luz * tinte[2]);
        }
        if (que === "cal") g.setAttribute("color", new Float32BufferAttribute(C, 3));
        L[que].push(g);
      },
      /* las aberturas parten el muro: entre ellas, macizo de arriba abajo */
      A = VENTANAS.filter((v) => v.lado === lado).sort((a, b) => a.u0 - b.u0);
    let u = ini;
    /* zócalo pintado con tierra de color, como en las casas del pueblo; se corta en cada paso */
    const pasos = A.filter((v) => v.y0 === 0);
    [...pasos, null].forEach((v, i) =>
      caja("cal", i ? pasos[i - 1]!.u1 : ini, v ? v.u0 : fin, 0, S.zocalo, -FUERA - 0.012, 0.085, ZOCALO),
    );
    for (const v of A) {
      caja("cal", u, v.u0, 0, ALTO);
      caja("cal", v.u0, v.u1, 0, v.y0);
      caja("cal", v.u0, v.u1, v.y1, ALTO);
      u = v.u1;
      const g = 0.075,
        [k0, k1] = [-FUERA - 0.015, DENTRO + 0.02];
      if (v.y0 > 0) {
        /* marco, un parteluz delgado cada metro y medio, y un alféizar que asoma */
        const n = Math.round((v.u1 - v.u0) / 1.6);
        for (let i = 1; i < n; i++) {
          const x = v.u0 + ((v.u1 - v.u0) * i) / n;
          caja("madera", x - 0.022, x + 0.022, v.y0, v.y1, -0.03, 0.03);
        }
        caja("madera", v.u0, v.u0 + g, v.y0, v.y1, k0, k1);
        caja("madera", v.u1 - g, v.u1, v.y0, v.y1, k0, k1);
        caja("madera", v.u0 - 0.06, v.u1 + 0.06, v.y0 - 0.045, v.y0 + 0.014, k0 - 0.03, DENTRO + 0.055);
      }
      /* el dintel: una viga que entra en el muro a cada lado */
      if (v.y0 > 0) caja("madera", v.u0 - 0.2, v.u1 + 0.2, v.y1 - 0.02, v.y1 + 0.11, k0, k1);
    }
    caja("cal", u, fin, 0, ALTO);
    /* las paredes cortas mueren contra las largas */
    caja(dibujo, ini + (largo ? FUERA : 0.05), fin - (largo ? FUERA : 0.05), FRISO.y0, FRISO.y1, 0, DENTRO + 0.012);
  }
  for (const [k, g] of Object.entries(L)) {
    const m = new Mesh(mergeGeometries(g), M[k as Que]);
    m.name = `paredes ${k}`;
    m.userData.edificio = true;
    m.matrixAutoUpdate = false;
    m.castShadow = k === "cal" || k === "madera";
    m.receiveShadow = true;
    escena.add(m);
  }
  colgar(escena, M.madera);
}

/** Lámparas de fibra tejida que cuelgan de los tirantes, y los cordeles de las plantas altas. */
function colgar(escena: Scene, madera: MeshStandardMaterial): void {
  const l = document.createElement("canvas");
  l.width = l.height = 128;
  const c = l.getContext("2d")!;
  c.fillStyle = "#6b4a25";
  c.fillRect(0, 0, 128, 128);
  for (let y = 0; y < 8; y++)
    for (let x = 0; x < 8; x++) {
      const t = (x + y) % 2;
      c.fillStyle = t ? "#d9b06c" : "#b98a48";
      c.fillRect(x * 16 + 1, y * 16 + (t ? 1 : 4), 14, t ? 14 : 8);
    }
  const map = new CanvasTexture(l);
  map.colorSpace = SRGBColorSpace;
  map.wrapS = map.wrapT = RepeatWrapping;
  map.repeat.set(10, 4);
  map.anisotropy = 4;
  const perfil = [[0.05, 0], [0.16, -0.05], [0.25, -0.15], [0.27, -0.25], [0.21, -0.35]].map(([x, y]) => new Vector2(x, y)),
    fibra = new MeshStandardMaterial({ map, roughness: 0.9, side: DoubleSide, emissive: "#ffb45e", emissiveMap: map, emissiveIntensity: 0.35 }),
    cable = new MeshStandardMaterial({ color: "#2a2622", roughness: 0.8 }),
    pantallas = new InstancedMesh(new LatheGeometry(perfil, 20), fibra, LAMPARAS.length),
    cordeles: BufferGeometry[] = [],
    /** un tramo recto entre dos puntos */ tramo = (a: Vector3, b: Vector3, r: number, lados = 5): BufferGeometry => {
      const d = b.clone().sub(a),
        g = new CylinderGeometry(r, r, d.length(), lados);
      g.applyQuaternion(new Quaternion().setFromUnitVectors(new Vector3(0, 1, 0), d.normalize()));
      return g.translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2);
    },
    cordel = (x: number, y: number, z: number, hasta = S.alero, r = 0.006): void => {
      cordeles.push(tramo(new Vector3(x, y, z), new Vector3(x, hasta, z), r));
    },
    /** hasta la viga inclinada más cercana */ aLaViga = (x: number, y: number, z: number, r = 0.006): void => {
      const viga = S.x0 + Math.round((x - S.x0) / VIGA) * VIGA;
      cordeles.push(tramo(new Vector3(x, y, z), new Vector3(viga, alturaViga(z), z), r));
    };
  LAMPARAS.forEach(([x, y, z], i) => {
    pantallas.setMatrixAt(i, new Matrix4().setPosition(x, y, z));
    cordel(x, y, z);
  });
  for (const q of plano.colgantes) if (q.y > 2.5) {
    const y = q.y + (q.planta.startsWith("potus") ? 0.15 : 0.16);
    aLaViga(q.x, y + 0.32, q.z);
    for (let k = 0; k < 3; k++) {
      /* tres hilos del borde de la maceta al nudo */
      const g = new CylinderGeometry(0.003, 0.003, 0.36, 4).translate(0, 0.18, 0).rotateZ(-0.33);
      cordeles.push(g.translate(-0.115, 0, 0).rotateY(k * 2.0944 + 0.4).translate(q.x, y - 0.01, q.z));
    }
  }
  /* dos rieles claros a lo largo de la sala, abrazados a cada tirante: de ellos cuelgan las plantas de los pasillos */
  const riel: BufferGeometry[] = [];
  for (const z of [-RIEL.z, RIEL.z]) {
    riel.push(tramo(new Vector3(S.x0 + 0.05, RIEL.y, z), new Vector3(S.x1 - 0.05, RIEL.y, z), 0.018, 8));
    for (let x = S.x0 + 4 * VIGA; x < S.x1 - 0.5; x += 4 * VIGA) riel.push(new BoxGeometry(0.075, 0.13, 0.05).translate(x, RIEL.y + 0.035, z));
  }
  for (const q of plano.colgantes) {
    if (q.y > 2.5) continue;
    if (Math.abs(q.z) === RIEL.z) cordel(q.x, RIEL.corte - 0.02, q.z, RIEL.y, 0.004);
    else {
      /* la del rincón de la caja, de una ménsula en el muro */
      const y = RIEL.corte + 0.08,
        muro = Math.sign(q.z) * (S.z1 - DENTRO),
        punta = q.z - Math.sign(q.z) * 0.03;
      cordeles.push(tramo(new Vector3(q.x, y, punta), new Vector3(q.x, y, muro), 0.009, 6), tramo(new Vector3(q.x, y, q.z + Math.sign(q.z) * 0.1), new Vector3(q.x, y - 0.22, muro), 0.006));
    }
  }
  /* los letreros de los pasillos: sus alambres se quedaban a la altura de los tirantes */
  for (const c of plano.carteles)
    if (c.mira === "o" && c.y > 1.5 && Math.abs(((c.x - S.x0) / (4 * VIGA)) % 1) > 0.02) for (const s of [-0.46, 0.46]) aLaViga(c.x, S.alero - 0.05, c.z + s, 0.003);
  const guias = new Mesh(mergeGeometries(riel), new MeshStandardMaterial({ color: "#cfcdc4", roughness: 0.55, metalness: 0.2 }));
  guias.name = "rieles";
  /* la vara donde se secan las mazorcas y los ajíes, amarrada a los dinteles de las dos ventanas */
  const { x0, x1, y: arriba, z } = plano.ristra,
    yv = arriba + 0.03,
    vara: BufferGeometry[] = [tramo(new Vector3(x0 - 0.2, yv, z), new Vector3(x1 + 0.2, yv, z), 0.023, 8)],
    soga: BufferGeometry[] = [];
  /* cada una con su pita, amarrada a la vara */
  for (const q of ristra()) {
    soga.push(tramo(new Vector3(q.x, q.y + (q.planta === "mazorca" ? 0.1 : 0.03), q.z), new Vector3(q.x, yv, q.z), 0.0035, 4));
    soga.push(new CylinderGeometry(0.0265, 0.0265, 0.014, 8).rotateZ(Math.PI / 2).translate(q.x, yv, z));
  }
  for (const x of [x0 + 0.07, x1 - 0.07]) {
    soga.push(tramo(new Vector3(x, yv, z), new Vector3(x, DINTEL, z), 0.007));
    for (const [y, r, h] of [[yv, 0.03, 0.05], [DINTEL, 0.016, 0.03]] as const) soga.push(new CylinderGeometry(r, r, h, 8).rotateZ(y === yv ? Math.PI / 2 : 0).translate(x, y, z));
    /* el clavo del que se amarra, metido en el dintel */ soga.push(tramo(new Vector3(x, DINTEL, z + 0.02), new Vector3(x, DINTEL, S.z0 + DENTRO), 0.006));
  }
  const palo = new Mesh(mergeGeometries(vara), madera),
    amarres = new Mesh(mergeGeometries(soga), new MeshStandardMaterial({ color: "#b79a68", roughness: 0.95 }));
  palo.name = "vara";
  amarres.name = "sogas";
  for (const m of [guias, palo, amarres]) {
    m.castShadow = m.receiveShadow = true;
    m.matrixAutoUpdate = false;
    escena.add(m);
  }
  const hilos = new Mesh(mergeGeometries(cordeles), cable);
  pantallas.name = "lámparas";
  hilos.name = "cordeles";
  pantallas.castShadow = true;
  hilos.matrixAutoUpdate = pantallas.matrixAutoUpdate = false;
  escena.add(pantallas, hilos);
}
/** Los rieles de los pasillos, justo bajo los tirantes; `corte` es donde terminan los alambres que ya traía el edificio. */
const RIEL = { z: 2.2, y: S.alero - 0.053, corte: levantar(2.7) };
/** El medio de la viga de madera sobre las ventanas. */
const DINTEL = 2.765;
/** Bajo los tirantes del techo, lejos de los letreros. */
const LAMPARAS: readonly (readonly [number, number, number])[] = [-6.6, 2.2, 11, 15.4].flatMap((x) => [-4.3, 4.3].map((z) => [x, 3.2, z] as const));
