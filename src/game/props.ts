import * as T from "three";
import type { Card } from "./propDeck";
import type { Tile } from "./dressing";
import { paint, shade } from "./paint";

type Turn = [number, number, number];
export type Tools = {
  level: number;
  random: () => number;
  r: (a: number, b: number) => number;
  put: (
    g: T.BufferGeometry,
    tint: T.Color,
    glow?: number,
    wear?: number,
  ) => void;
  box: (
    w: number,
    h: number,
    d: number,
    x: number,
    y: number,
    z: number,
    tint: T.Color,
    turn?: Turn,
    glow?: number,
  ) => void;
  tube: (
    points: number[][],
    radius: number,
    tint: T.Color,
    sides?: number,
  ) => void;
  decal: (
    name: Tile,
    w: number,
    h: number,
    set: (g: T.BufferGeometry) => void,
    tone?: number,
  ) => void;
  /** Tinta na parede: escorre pelo relevo dos racks. */
  mural: (
    name: Tile,
    x: number,
    y: number,
    w: number,
    h: number,
    turn?: number,
    tone?: number,
  ) => void;
  flat: (
    x: number,
    z: number,
    y: number,
    turn?: number,
  ) => (g: T.BufferGeometry) => void;
  message: () => Tile;
};

/**
 * Acervo de objetos. Origem no pé da parede: x ao longo dela, z para dentro.
 * Nada passa de 0,6 m da parede no chão: o corredor segue livre para correr.
 */
export function propKit(tools: Tools) {
  const { level, random, r, put, box, tube, decal, mural, flat, message } =
    tools;
  const cyl = (
    top: number,
    base: number,
    h: number,
    x: number,
    y: number,
    z: number,
    tint: T.Color,
    turn: Turn = [0, 0, 0],
    sides = 10,
    glow = 0,
  ) =>
    put(
      new T.CylinderGeometry(top, base, h, sides)
        .rotateX(turn[0])
        .rotateY(turn[1])
        .rotateZ(turn[2])
        .translate(x, y, z),
      tint,
      glow,
    );
  const ball = (
    radius: number,
    x: number,
    y: number,
    z: number,
    tint: T.Color,
    scale: Turn = [1, 1, 1],
    glow = 0,
  ) =>
    put(
      new T.SphereGeometry(radius, 10, 7).scale(...scale).translate(x, y, z),
      tint,
      glow,
    );
  const ring = (
    radius: number,
    wire: number,
    x: number,
    y: number,
    z: number,
    tint: T.Color,
    turn: Turn = [0, 0, 0],
  ) =>
    put(
      new T.TorusGeometry(radius, wire, 5, 16)
        .rotateX(turn[0])
        .rotateY(turn[1])
        .rotateZ(turn[2])
        .translate(x, y, z),
      tint,
    );
  const pools = ["pool", "pool2", "pool3"] as const;
  const pool = (x: number, z: number, size: number) =>
    decal(
      pools[Math.floor(random() * 3)],
      size * r(0.85, 1.2),
      size * r(0.6, 0.85),
      flat(x, z, 0.013 + random() * 0.003, r(0, 6.2)),
    );
  const papers = () => {
    for (let i = 0; i < 2 + Math.floor(random() * 2); i++)
      mural(
        "sheet",
        -1 + i * 0.75 + r(-0.15, 0.15),
        r(1.35, 2.1),
        0.44,
        0.44,
        r(-0.25, 0.25),
        0.7,
      );
  };
  /** Braço caído: antebraço, mão e dedos. */
  const arm = (x: number, y: number, z: number, tint: T.Color, down = true) => {
    const s = down ? -1 : 1;
    tube(
      [
        [x, y, z],
        [x + 0.05, y + s * 0.2, z + 0.06],
        [x + 0.02, y + s * 0.42, z + 0.07],
      ],
      0.036,
      tint,
      6,
    );
    ball(0.05, x + 0.02, y + s * 0.47, z + 0.07, tint, [0.9, 1.2, 0.5]);
    for (let k = -1.5; k <= 1.5; k++)
      tube(
        [
          [x + 0.02 + k * 0.02, y + s * 0.5, z + 0.07],
          [x + 0.02 + k * 0.03, y + s * 0.56, z + 0.09],
          [x + 0.02 + k * 0.03, y + s * 0.6, z + 0.075],
        ],
        0.009,
        tint,
        4,
      );
  };
  const bodyBag = (x: number, tint: T.Color, stained: boolean) => {
    const g = new T.CapsuleGeometry(0.24, 1.3, 4, 11, 16);
    const pos = g.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      // Perfil de um corpo: cabeça, pescoço, ombros, quadril e pés.
      const y = pos.getY(i),
        bump = (at: number, w: number, h: number) =>
          h * Math.exp(-(((y - at) / w) ** 2));
      const a = Math.atan2(pos.getZ(i), pos.getX(i));
      const k =
        0.62 +
        bump(0.7, 0.13, 0.12) -
        bump(0.5, 0.07, 0.14) +
        bump(0.27, 0.17, 0.44) +
        bump(-0.12, 0.16, 0.24) -
        bump(-0.85, 0.12, 0.12) +
        0.06 * Math.sin(y * 37 + a * 3) * Math.sin(a * 5 + y * 9);
      pos.setXYZ(i, pos.getX(i) * k * 1.2, y, pos.getZ(i) * k);
    }
    g.computeVertexNormals();
    put(
      g
        .rotateZ(Math.PI / 2)
        .rotateY(r(-0.07, 0.07))
        .translate(x, 0.18, 0.41),
      tint,
    );
    tube(
      [
        [x - 0.72, 0.33, 0.43],
        [x - 0.5, 0.3, 0.43],
        [x - 0.27, 0.42, 0.44],
        [x + 0.12, 0.38, 0.44],
        [x + 0.75, 0.31, 0.43],
      ],
      0.012,
      paint.bagEdge,
      4,
    );
    box(0.11, 0.004, 0.07, x + 0.86, 0.09, 0.6, paint.paper, [0.3, 0.4, 0]);
    if (stained)
      decal("pool", 1.5, 0.95, flat(x + r(-0.3, 0.3), 0.62, 0.014, r(0, 3)));
  };
  const gurney = () => {
    // Maca tombada contra a parede, com as correias arrebentadas.
    const lean = -0.24;
    box(1.95, 0.72, 0.09, 0, 0.44, 0.36, paint.cloth, [lean, 0, 0]);
    box(2.05, 0.05, 0.05, 0, 0.06, 0.5, paint.steel);
    box(2.05, 0.05, 0.05, 0, 0.82, 0.3, paint.steel);
    for (const x of [-0.9, 0.9]) {
      box(0.045, 0.045, 0.32, x, 0.68, 0.46, paint.steel);
      put(
        new T.CylinderGeometry(0.075, 0.075, 0.04, 9)
          .rotateX(Math.PI / 2)
          .translate(x, 0.68, 0.6),
        paint.cable,
      );
    }
    for (const x of [-0.45, 0.35])
      box(0.07, 0.6, 0.012, x, 0.32, 0.47, paint.rust, [-0.6, 0, r(-0.4, 0.4)]);
    decal(
      "splat",
      0.9,
      0.8,
      (g) => void g.rotateX(lean).translate(-0.35, 0.46, 0.425),
    );
    decal("pool", 1.3, 0.8, flat(-0.3, 0.6, 0.014, 0.4));
  };
  const boxes = () => {
    let y = 0;
    for (let i = 0; i < 3; i++) {
      const h = r(0.26, 0.36);
      box(
        r(0.44, 0.54),
        h,
        0.34,
        -0.7 + r(-0.07, 0.07),
        y + h / 2,
        0.4,
        paint.card,
        [0, r(-0.2, 0.2), 0],
      );
      y += h;
    }
    box(0.5, 0.32, 0.34, 0.45, 0.17, 0.41, paint.card, [0, 0.25, 0.09]);
    for (let i = 0; i < 9; i++)
      box(
        0.2,
        0.004,
        0.28,
        r(-1.4, 1.5),
        0.012 + i * 0.002,
        r(0.35, 0.6),
        paint.paper,
        [0, r(0, 3), 0],
      );
    papers();
  };
  const monitors = () => {
    // Banca de vigilância: a maioria morta, uma ainda ligada em chiado.
    const live = Math.floor(r(0, 5));
    for (let i = 0; i < 5; i++) {
      const x = -1.05 + (i % 3) * 1 + (i > 2 ? 0.45 : 0),
        y = i > 2 ? 2.45 : 1.72,
        tilt = r(-0.12, 0.12);
      box(0.78, 0.56, 0.12, x, y, 0.27, paint.dark, [0.12, 0, tilt]);
      box(
        0.66,
        0.44,
        0.012,
        x,
        y,
        0.338,
        i === live ? paint.screen : paint.cable,
        [0.12, 0, tilt],
        i === live ? 1.5 : 0,
      );
      if (i === live) {
        // Alguém parado, perto demais da câmera.
        const black = shade(0x020303);
        put(
          new T.CircleGeometry(0.085, 14)
            .scale(0.8, 1.15, 1)
            .translate(x + 0.05, y + 0.02, 0.364),
          black,
        );
        put(
          new T.CircleGeometry(0.17, 14, 0, Math.PI).translate(
            x + 0.05,
            y - 0.21,
            0.363,
          ),
          black,
        );
        box(0.07, 0.12, 0.002, x + 0.05, y - 0.07, 0.362, black);
      }
    }
    for (let i = 0; i < 4; i++) {
      const x = r(-1.2, 1.2);
      tube(
        [
          [x, 1.5, 0.27],
          [x + r(-0.2, 0.2), 0.7, 0.31],
          [x + r(-0.4, 0.4), 0.05, 0.4],
        ],
        0.018,
        paint.cable,
        4,
      );
    }
  };
  const sinew = (points: number[][], radius: number) => {
    const curve = new T.CatmullRomCurve3(
      points.map(([x, y, z]) => new T.Vector3(x, y, z)),
    );
    const rings = 22,
      sides = 7,
      g = new T.TubeGeometry(curve, rings, radius, sides),
      pos = g.attributes.position,
      normal = g.attributes.normal,
      phase = r(0, 9);
    for (let i = 0; i <= rings; i++) {
      const u = i / rings,
        knot =
          0.55 * Math.sin(u * 17 + phase) * Math.sin(u * 41 + phase * 2) +
          (1 - u) ** 6 * 1.4 -
          u ** 5 * 0.8;
      for (let j = 0; j <= sides; j++) {
        const k = i * (sides + 1) + j,
          lump = knot + 0.3 * Math.sin((j % sides) * 2.6 + u * 29 + phase);
        pos.setXYZ(
          k,
          pos.getX(k) + normal.getX(k) * radius * lump,
          pos.getY(k) + normal.getY(k) * radius * lump,
          Math.max(0.17, pos.getZ(k) + normal.getZ(k) * radius * lump),
        );
      }
    }
    g.computeVertexNormals();
    put(g, random() < 0.65 ? paint.flesh : paint.vein, 0, 0.75);
  };
  const growth = () => {
    // Carne que cresceu pelos cabos: troncos, nódulos e raízes no piso.
    const trunks = 6 + level;
    for (let i = 0; i < trunks; i++) {
      const x = r(-1.8, 1.8),
        top = r(2.2, 3.9);
      const bend = () => r(-0.35, 0.35);
      sinew(
        [
          [x + bend(), 0.02, r(0.42, 0.58)],
          [x, 0.3, 0.3],
          [x + bend(), top * 0.45, 0.24],
          [x + bend(), top * 0.8, 0.23],
          [x + bend() * 1.8, top, 0.18],
        ],
        r(0.02, 0.085),
      );
    }
    for (let i = 0; i < 9; i++) {
      const s = r(0.06, 0.2);
      put(
        new T.IcosahedronGeometry(s, 1)
          .scale(1, r(0.8, 1.7), 0.42)
          .translate(r(-1.6, 1.6), r(0.3, 2.9), 0.22),
        i % 4 ? paint.flesh : paint.bone,
        0,
        0.7,
      );
    }
    mural("drip", r(-0.8, 0.8), 1.7, 1.9, 1.9);
  };

  // ---- Corpos: cada um de um jeito, e poucos por andar.
  const wrapped = () => bodyBag(r(-0.6, 0.6), paint.bag, true);
  const sheeted = () => {
    // Coberto com lençol, um braço para fora.
    const x = r(-0.5, 0.5);
    bodyBag(x, paint.cloth, false);
    tube(
      [
        [x - 0.25, 0.3, 0.5],
        [x - 0.3, 0.1, 0.6],
        [x - 0.45, 0.05, 0.68],
      ],
      0.036,
      paint.skin,
      6,
    );
    for (let k = 0; k < 4; k++)
      tube(
        [
          [x - 0.45, 0.05, 0.68],
          [x - 0.53, 0.05, 0.67 + k * 0.022],
          [x - 0.58, 0.02, 0.67 + k * 0.028],
        ],
        0.009,
        paint.skin,
        4,
      );
    pool(x - 0.4, 0.66, 0.7);
  };
  const seated = (x = r(-0.7, 0.7)) => {
    // Largado contra a parede: tronco escorregado, queixo no peito, cabelo
    // sobre o rosto e a barriga aberta. Cada um cai para um lado, com uma perna
    // dobrada e, às vezes, um braço ainda erguido pelos cabos.
    const lean = r(0.05, 0.16) * (r(0, 1) < 0.5 ? -1 : 1),
      hung = r(0, 1) < 0.5,
      fold = lean > 0 ? 1 : -1;
    const hip: Turn = [x, 0.15, 0.5],
      chest: Turn = [x + lean * 0.7, 0.56, 0.35],
      neck: Turn = [x + lean * 1.2, 0.79, 0.37];
    // Tronco em três massas que se encaixam, com ombros largos.
    ball(0.2, ...hip, paint.gown, [1.05, 0.78, 0.9]);
    ball(0.21, x + lean * 0.35, 0.36, 0.41, paint.gown, [0.92, 1.1, 0.74]);
    ball(0.22, ...chest, paint.gown, [1.08, 0.95, 0.68]);
    tube(
      [
        [chest[0] - 0.25, chest[1] + 0.09 + lean * 0.4, 0.36],
        [neck[0], neck[1] - 0.05, 0.34],
        [chest[0] + 0.25, chest[1] + 0.09 - lean * 0.4, 0.36],
      ],
      0.075,
      paint.gown,
      7,
    );
    // Cabeça caída para a frente.
    const head: Turn = [neck[0] + lean * 0.7, 0.86, 0.47];
    tube(
      [[neck[0], 0.7, 0.35], neck, [head[0], 0.84, 0.43]],
      0.05,
      paint.skin,
      7,
    );
    ball(0.105, ...head, paint.skin, [0.9, 1.16, 1.02]);
    ball(
      0.118,
      head[0],
      head[1] + 0.035,
      head[2] - 0.022,
      paint.hair,
      [0.95, 1.08, 1.02],
    );
    for (let i = 0; i < 9; i++) {
      const a = -1.25 + (i / 8) * 2.5,
        hx = head[0] + Math.sin(a) * 0.1,
        hz = head[2] + Math.cos(a) * 0.09;
      tube(
        [
          [hx * 0.6 + head[0] * 0.4, head[1] + 0.12, hz * 0.6 + head[2] * 0.4],
          [hx, head[1] + 0.02, hz + 0.02],
          [hx + r(-0.03, 0.03), head[1] - r(0.16, 0.3), hz + r(0, 0.03)],
        ],
        r(0.012, 0.022),
        paint.hair,
        4,
      );
    }
    // Pernas: uma estendida, outra dobrada.
    for (const side of [-1, 1]) {
      const bent = side === fold,
        knee: Turn = bent
          ? [x + side * 0.24, 0.4, 0.64]
          : [x + side * 0.33, 0.13, 0.62],
        foot: Turn = bent
          ? [x + side * 0.16, 0.07, 0.7]
          : [x + side * 0.68, 0.07, 0.66];
      tube([[x + side * 0.1, 0.16, 0.52], knee], 0.082, paint.gown, 8);
      ball(0.078, ...knee, paint.gown);
      tube([knee, foot], 0.05, paint.skin, 7);
      box(0.075, 0.16, 0.07, foot[0], 0.09, foot[2] + 0.05, paint.skin, [
        bent ? 1.35 : 0.35,
        0,
        side * -0.3,
      ]);
    }
    // Braços presos ao ombro.
    for (const side of [-1, 1]) {
      const from: Turn = [
          chest[0] + side * 0.25,
          chest[1] + 0.08 - side * lean * 0.4,
          0.36,
        ],
        up = hung && side !== fold,
        elbow: Turn = up
          ? [from[0] + side * 0.24, 0.92, 0.36]
          : [from[0] + side * 0.1, 0.33, 0.44],
        wrist: Turn = up
          ? [from[0] + side * 0.2, 1.22, 0.3]
          : [from[0] + side * 0.1, 0.06, 0.62];
      tube([from, elbow], 0.058, paint.gown, 7);
      ball(0.052, ...elbow, paint.skin);
      tube([elbow, wrist], 0.036, paint.skin, 7);
      ball(0.044, ...wrist, paint.skin, [1, up ? 1.3 : 0.6, 1.3]);
      for (let f = -1; f < 3; f++)
        tube(
          [
            wrist,
            [
              wrist[0] + (f - 0.5) * 0.022,
              wrist[1] + (up ? -0.09 : -0.025),
              wrist[2] + (up ? 0.06 : 0.1),
            ],
          ],
          0.009,
          paint.skin,
          4,
        );
      if (up)
        for (let i = 0; i < 3; i++)
          tube(
            [
              [wrist[0], wrist[1] - 0.04 + i * 0.03, wrist[2]],
              [wrist[0] + r(-0.08, 0.08), 1.6, 0.26],
              [wrist[0] + r(-0.25, 0.25), r(2, 2.7), 0.18],
            ],
            0.014,
            paint.cable,
            4,
          );
    }
    // Ventre aberto, com o que saiu dele no colo.
    ball(0.12, x + lean * 0.3, 0.36, 0.53, paint.vein, [0.8, 1.15, 0.45]);
    for (let i = 0; i < 4; i++)
      tube(
        [
          [x + r(-0.05, 0.05), 0.4, 0.56],
          [x + r(-0.1, 0.1), 0.28, 0.65],
          [x + r(-0.12, 0.12), 0.14, 0.68],
          [x + r(-0.2, 0.2), 0.04, r(0.62, 0.74)],
        ],
        r(0.018, 0.028),
        i % 2 ? paint.flesh : paint.vein,
        6,
      );
    mural("drip", neck[0], 1.15, 0.8, 1.3, 0, 0.8);
    return neck;
  };
  const remains = () => {
    // Costelas e crânio limpos demais.
    const x = r(-0.8, 0.8);
    tube(
      [
        [x - 0.42, 0.07, 0.42],
        [x, 0.11, 0.45],
        [x + 0.4, 0.06, 0.42],
      ],
      0.026,
      paint.bone,
    );
    for (let i = 0; i < 6; i++)
      put(
        new T.TorusGeometry(
          0.15 - Math.abs(i - 2.5) * 0.012,
          0.012,
          4,
          11,
          r(3.6, 4.6),
        )
          .rotateY(Math.PI / 2 + r(-0.14, 0.14))
          .rotateX(r(-0.3, 0.3))
          .translate(x - 0.26 + i * 0.1, 0.15, 0.44),
        paint.bone,
      );
    ball(0.1, x + 0.58, 0.1, 0.47, paint.bone, [1.2, 1, 0.92]);
    for (const dz of [-0.035, 0.04])
      ball(0.027, x + 0.675, 0.115, 0.47 + dz, paint.cable);
    tube(
      [
        [x - 0.45, 0.04, 0.4],
        [x - 0.7, 0.06, 0.52],
        [x - 0.95, 0.03, 0.5],
      ],
      0.02,
      paint.bone,
    );
    pool(x, 0.5, 1.1);
  };
  const wallArm = () => {
    // Alguém tentou sair por dentro da parede.
    const x = r(-1, 1);
    box(0.62, 0.46, 0.05, x, 1.35, 0.2, paint.torn);
    box(0.5, 0.34, 0.03, x, 1.35, 0.225, paint.black);
    box(0.62, 0.4, 0.02, x + 0.3, 0.98, 0.32, paint.torn, [0.5, 0.3, 0.7]);
    arm(x - 0.05, 1.36, 0.24, paint.skin);
    if (random() < 0.5) arm(x + 0.14, 1.3, 0.24, paint.skin);
    mural("drip", x, 0.75, 0.75, 1.05, 0, 0.9);
  };

  // ---- Hospital.
  const drip = () => {
    const x = r(-1.3, 1.3);
    box(0.035, 1.95, 0.035, x, 0.98, 0.37, paint.steel, [0, 0, r(-0.05, 0.05)]);
    box(0.44, 0.03, 0.03, x, 1.93, 0.37, paint.steel);
    box(0.4, 0.04, 0.06, x, 0.05, 0.37, paint.dark);
    box(0.06, 0.04, 0.34, x, 0.05, 0.38, paint.dark);
    box(0.17, 0.28, 0.05, x + 0.17, 1.74, 0.37, paint.flesh);
    tube(
      [
        [x + 0.17, 1.6, 0.37],
        [x + 0.26, 1.0, 0.43],
        [x + 0.1, 0.3, 0.46],
        [x + 0.5, 0.03, 0.55],
      ],
      0.011,
      paint.vein,
      4,
    );
  };
  const dripDown = () => {
    // Suporte de soro caído, sem bolsa.
    const x = r(-0.4, 0.4);
    box(1.9, 0.035, 0.035, x, 0.14, 0.42, paint.steel, [
      0,
      r(-0.12, 0.12),
      0.09,
    ]);
    box(0.03, 0.03, 0.42, x + 0.93, 0.23, 0.42, paint.steel);
    ring(0.17, 0.02, x - 0.93, 0.17, 0.42, paint.dark, [0, Math.PI / 2, 0]);
    tube(
      [
        [x + 0.9, 0.2, 0.5],
        [x + 0.5, 0.02, 0.6],
        [x + 0.1, 0.02, 0.5],
        [x - 0.3, 0.02, 0.62],
      ],
      0.01,
      paint.cloth,
      4,
    );
  };
  const wheelchair = () => {
    const x = r(-0.8, 0.8),
      z = 0.42;
    for (const side of [-1, 1]) {
      ring(0.27, 0.018, x + side * 0.27, 0.29, z, paint.cable, [
        0,
        Math.PI / 2,
        0,
      ]);
      ring(0.24, 0.009, x + side * 0.29, 0.29, z, paint.steel, [
        0,
        Math.PI / 2,
        0,
      ]);
      for (let k = 0; k < 4; k++)
        box(0.006, 0.5, 0.008, x + side * 0.27, 0.29, z, paint.steel, [
          (k * Math.PI) / 4,
          0,
          0,
        ]);
      box(0.024, 0.95, 0.024, x + side * 0.23, 0.56, z - 0.19, paint.steel);
      box(0.03, 0.03, 0.36, x + side * 0.23, 0.68, z, paint.dark);
    }
    box(0.44, 0.04, 0.36, x, 0.47, z, paint.gown);
    box(0.44, 0.44, 0.03, x, 0.78, z - 0.18, paint.gown);
    // Correias abertas: quem estava aqui não saiu andando.
    box(0.05, 0.3, 0.012, x - 0.18, 0.34, z + 0.19, paint.strap, [0.3, 0, 0.2]);
    box(0.05, 0.22, 0.012, x + 0.2, 0.4, z + 0.19, paint.strap, [0.2, 0, -0.3]);
    if (random() < 0.6) pool(x, 0.62, 0.7);
  };
  const screen = () => {
    // Biombo de hospital com o pano rasgado.
    const x = r(-0.6, 0.6);
    for (let k = 0; k < 3; k++) {
      const a = k % 2 ? 0.22 : -0.22,
        cx = x + (k - 1) * 0.62;
      box(
        0.03,
        1.75,
        0.03,
        cx - 0.31,
        0.88,
        0.38 + (k % 2 ? 0.07 : -0.07),
        paint.steel,
      );
      if (k === 2 && random() < 0.6) continue;
      const g = new T.PlaneGeometry(0.6, 1.35, 9, 4),
        pos = g.attributes.position;
      for (let i = 0; i < pos.count; i++)
        pos.setZ(
          i,
          0.025 * Math.sin(pos.getX(i) * 34 + k) +
            (pos.getY(i) < -0.6 ? r(-0.02, 0.04) : 0),
        );
      g.computeVertexNormals();
      put(g.rotateY(a).translate(cx, 1.03, 0.38), paint.gown, 0, 0.5);
    }
    box(0.03, 1.75, 0.03, x + 0.93, 0.88, 0.34, paint.steel);
    box(1.86, 0.025, 0.025, x, 1.74, 0.38, paint.steel);
    decal("splat", 0.8, 0.95, (g) => void g.translate(x, 1.0, 0.44), 0.5);
  };
  const cart = () => {
    // Carrinho de instrumentos.
    const x = r(-0.9, 0.9);
    for (const y of [0.32, 0.78])
      box(0.72, 0.025, 0.36, x, y, 0.4, paint.steel);
    for (const dx of [-0.34, 0.34])
      for (const dz of [-0.15, 0.15])
        box(0.022, 0.82, 0.022, x + dx, 0.43, 0.4 + dz, paint.dark);
    for (let i = 0; i < 6; i++)
      box(
        0.012,
        0.012,
        r(0.12, 0.22),
        x - 0.25 + i * 0.09,
        0.8,
        0.4 + r(-0.04, 0.04),
        paint.steel,
        [0, r(-0.4, 0.4), 0],
      );
    cyl(0.07, 0.05, 0.06, x + 0.22, 0.82, 0.36, paint.flesh);
    cyl(0.045, 0.045, 0.16, x - 0.2, 0.42, 0.4, paint.glass);
    cyl(0.04, 0.04, 0.12, x - 0.08, 0.4, 0.36, paint.glass);
  };
  const oxygen = () => {
    const x = r(-1, 0.8),
      fallen = random() < 0.5;
    cyl(0.095, 0.095, 1.05, x, 0.53, 0.36, paint.green, [0, 0, 0]);
    ball(0.095, x, 1.05, 0.36, paint.green, [1, 0.6, 1]);
    cyl(0.03, 0.03, 0.12, x, 1.15, 0.36, paint.steel);
    if (fallen) {
      cyl(0.095, 0.095, 1, x + 0.65, 0.1, 0.44, paint.green, [
        0,
        0,
        Math.PI / 2 + 0.05,
      ]);
      cyl(0.03, 0.03, 0.12, x + 1.2, 0.1, 0.44, paint.steel, [
        0,
        0,
        Math.PI / 2,
      ]);
    }
    tube(
      [
        [x, 1.18, 0.38],
        [x - 0.24, 0.8, 0.46],
        [x - 0.14, 0.2, 0.5],
        [x - 0.5, 0.03, 0.55],
      ],
      0.012,
      paint.cable,
      4,
    );
    ball(0.075, x - 0.55, 0.05, 0.56, paint.glass, [1.2, 0.6, 0.9]);
  };

  // ---- Coisas de gente.
  const chair = () => {
    const x = r(-1, 1),
      z = 0.4;
    box(0.42, 0.035, 0.38, x, 0.24, z, paint.plastic, [0, 0, 1.45]);
    box(0.4, 0.035, 0.38, x + 0.23, 0.06, z, paint.plastic, [0, 0, 0.06]);
    for (const dz of [-0.16, 0.16])
      for (const dy of [0.08, 0.42])
        box(0.44, 0.022, 0.022, x - 0.24, dy, z + dz, paint.steel, [
          0,
          0,
          r(-0.05, 0.05),
        ]);
  };
  const locker = () => {
    // Armário de funcionário entreaberto. Lá dentro, dois pontos de luz.
    const x = r(-1.1, 1.1);
    box(0.62, 1.95, 0.06, x, 0.98, 0.21, paint.black);
    for (const side of [-1, 1])
      box(0.03, 1.95, 0.32, x + side * 0.31, 0.98, 0.35, paint.locker);
    for (const y of [0.02, 1.94])
      box(0.65, 0.04, 0.32, x, y, 0.35, paint.locker);
    const open = r(0.5, 1.1);
    box(
      0.6,
      1.88,
      0.025,
      x + 0.31 - Math.cos(open) * 0.3,
      0.98,
      0.5 + Math.sin(open) * 0.13,
      paint.locker,
      [0, open * 0.45, 0],
    );
    if (random() < 0.45)
      for (const dx of [-0.17, -0.11])
        ball(0.011, x + dx, 1.42, 0.26, paint.glow, [1, 1, 1], 0.9);
    else {
      box(0.3, 0.8, 0.05, x - 0.06, 1.25, 0.28, paint.gown, [0.05, 0, 0.04]);
      box(0.22, 0.05, 0.1, x - 0.12, 0.09, 0.34, paint.cable);
    }
  };
  const bucket = () => {
    const x = r(-1.2, 1.2);
    cyl(0.16, 0.12, 0.28, x, 0.15, 0.42, paint.plastic, [0, 0, 0], 12);
    cyl(0.145, 0.145, 0.01, x, 0.26, 0.42, paint.vein, [0, 0, 0], 12);
    tube(
      [
        [x + 0.04, 0.26, 0.42],
        [x + 0.16, 0.9, 0.31],
        [x + 0.26, 1.6, 0.23],
      ],
      0.015,
      paint.card,
      5,
    );
    for (let i = 0; i < 7; i++)
      tube(
        [
          [x + 0.04, 0.26, 0.42],
          [x + r(-0.1, 0.1), 0.2, 0.46],
          [x + r(-0.16, 0.16), 0.06, 0.55],
        ],
        0.013,
        paint.cloth,
        4,
      );
    decal("drag", 1.5, 0.6, flat(x + 0.4, 0.66, 0.014, r(-0.3, 0.3)));
  };
  const paperBall = (x: number, z: number) => {
    const size = r(0.03, 0.055);
    put(
      new T.IcosahedronGeometry(size, 0)
        .rotateX(r(0, 3))
        .translate(x, size * 0.8, z),
      paint.paper,
    );
  };
  const trash = () => {
    const x = r(-0.7, 0.7),
      kind = Math.floor(random() * 3);
    if (kind === 0) {
      // Lixeira tombada, boca virada para o corredor.
      cyl(0.17, 0.14, 0.44, x, 0.17, 0.42, paint.steel, [0, 0, 1.5], 12);
      cyl(
        0.155,
        0.155,
        0.02,
        x - 0.22,
        0.18,
        0.42,
        paint.black,
        [0, 0, 1.5],
        12,
      );
      for (let i = 0; i < 7; i++)
        paperBall(x - 0.3 - random() * 0.5, r(0.3, 0.6));
    } else if (kind === 1) {
      // Pilha de prontuários escorregada.
      let lean = 0;
      for (let i = 0; i < 9; i++) {
        lean += r(-0.01, 0.03);
        box(
          0.3,
          0.028,
          0.22,
          x + lean,
          0.015 + i * 0.029,
          0.4,
          i % 3 ? paint.paper : paint.card,
          [0, r(-0.35, 0.35), 0],
        );
      }
      for (let i = 0; i < 5; i++)
        box(
          0.2,
          0.006,
          0.28,
          x + r(-0.7, 0.7),
          0.012 + i * 0.002,
          r(0.4, 0.58),
          paint.paper,
          [0, r(0, 3), 0],
        );
    } else {
      // Balde de sucata: placas e hastes para fora.
      cyl(0.2, 0.16, 0.36, x, 0.18, 0.4, paint.rust, [0, 0, 0], 12);
      cyl(0.18, 0.18, 0.02, x, 0.35, 0.4, paint.black, [0, 0, 0], 12);
      for (let i = 0; i < 6; i++)
        box(
          i % 2 ? 0.025 : 0.13,
          r(0.3, 0.5),
          0.02,
          x + r(-0.1, 0.1),
          0.45,
          0.4 + r(-0.07, 0.07),
          [paint.steel, paint.green, paint.copper][i % 3],
          [r(-0.25, 0.25), r(0, 3), r(-0.3, 0.3)],
        );
      paperBall(x + 0.32, 0.5);
    }
  };
  const doll = () => {
    // Uma boneca sentada, virada para o corredor.
    const x = r(-1.1, 1.1);
    cyl(0.05, 0.1, 0.2, x, 0.16, 0.33, paint.dress);
    for (const side of [-1, 1]) {
      tube(
        [
          [x + side * 0.05, 0.08, 0.36],
          [x + side * 0.08, 0.05, 0.5],
        ],
        0.022,
        paint.doll,
      );
      tube(
        [
          [x + side * 0.06, 0.24, 0.33],
          [x + side * 0.13, 0.14, 0.38],
        ],
        0.016,
        paint.doll,
      );
    }
    if (random() < 0.55) {
      ball(0.068, x, 0.34, 0.335, paint.doll);
      for (const dx of [-0.024, 0.026])
        ball(0.012, x + dx, 0.35, 0.397, paint.black);
      ball(0.074, x, 0.36, 0.318, paint.hair);
    } else ball(0.068, x + 0.3, 0.065, 0.45, paint.doll);
    mural(
      "crayon",
      x + (x > 0 ? -0.75 : 0.75),
      1.05,
      0.9,
      0.9,
      r(-0.08, 0.08),
      1,
    );
  };
  const toys = () => {
    const x = r(-0.7, 0.7);
    for (let i = 0; i < 7; i++)
      box(
        0.09,
        0.09,
        0.09,
        x + (i < 3 ? 0 : r(-0.6, 0.6)),
        i < 3 ? 0.05 + i * 0.092 : 0.045,
        0.42 + r(-0.03, 0.14),
        [paint.dress, paint.card, paint.green][i % 3],
        [0, r(0, 2), 0],
      );
    mural("crayon", x, 1.1, 1.1, 1.1, r(-0.06, 0.06), 1);
  };
  const shoes = () => {
    // Pares alinhados. Ninguém descalço em volta.
    for (let i = 0; i < 4; i++)
      for (const side of [-0.055, 0.055]) {
        const x = -0.7 + i * 0.42 + side;
        box(
          0.08,
          0.045,
          0.23,
          x,
          0.03,
          0.42,
          i % 2 ? paint.cable : paint.card,
          [0, r(-0.06, 0.06), 0],
        );
        box(0.075, 0.07, 0.1, x, 0.075, 0.37, i % 2 ? paint.cable : paint.card);
      }
  };
  const phone = () => {
    // Fora do gancho, balançando pelo fio.
    const x = r(-1.1, 1.1);
    box(0.26, 0.38, 0.12, x, 1.5, 0.27, paint.black);
    box(0.17, 0.16, 0.02, x, 1.43, 0.34, paint.steel);
    box(0.05, 0.03, 0.02, x + 0.06, 1.62, 0.34, paint.vein, [0, 0, 0], 0.6);
    const points = Array.from({ length: 13 }, (_, i) => [
      x - 0.1 + Math.sin(i * 1.7) * 0.022,
      1.36 - i * 0.055,
      0.33 + Math.cos(i * 1.7) * 0.022,
    ]);
    tube(points, 0.008, paint.cable, 4);
    box(0.05, 0.22, 0.05, x - 0.1, 0.57, 0.34, paint.black, [0, 0, 0.2]);
    mural("hands", x + 0.6, 1.2, 0.8, 0.8, 0.2, 0.7);
  };
  const candles = () => {
    // Um altar para quem não voltou.
    const x = r(-0.7, 0.7);
    for (let i = 0; i < 9; i++) {
      const h = r(0.06, 0.24),
        cx = x + (i - 4) * 0.14 + r(-0.03, 0.03),
        cz = 0.42 + r(-0.06, 0.12);
      cyl(0.026, 0.032, h, cx, h / 2, cz, paint.wax, [0, 0, 0], 7);
      if (i % 3 !== 1)
        ball(0.011, cx, h + 0.022, cz, paint.flame, [0.8, 1.9, 0.8], 3.2);
    }
    for (let i = 0; i < 3; i++)
      mural(
        "sheet",
        x - 0.5 + i * 0.5,
        r(0.75, 1.1),
        0.4,
        0.4,
        r(-0.14, 0.14),
        0.85,
      );
  };

  // ---- Oficina e servidores.
  const drawers = () => {
    const x = r(-0.5, 0.5);
    for (let i = 0; i < 4; i++)
      box(
        r(0.5, 0.85),
        0.12,
        r(0.26, 0.38),
        x + r(-0.4, 0.4),
        0.07 + i * 0.09,
        0.4,
        i % 2 ? paint.steel : paint.dark,
        [r(-0.1, 0.1), r(-0.35, 0.35), r(-0.12, 0.12)],
      );
  };
  const guts = () => {
    // Uma gaveta arrancada: o buraco escuro, a tampa pendurada por um canto e
    // os cabos caindo de dentro como tripa, enrolados no chão.
    const x = r(-0.8, 0.8),
      y = r(1.05, 1.5),
      side = r(0, 1) < 0.5 ? -1 : 1;
    box(0.56, 0.4, 0.03, x, y, 0.21, paint.black);
    for (const e of [-1, 1]) {
      box(0.6, 0.035, 0.05, x, y + e * 0.21, 0.22, paint.steel);
      box(0.035, 0.44, 0.05, x + e * 0.29, y, 0.22, paint.steel);
    }
    box(0.54, 0.4, 0.02, x + side * 0.38, y - 0.24, 0.29, paint.torn, [
      0.12,
      side * 0.3,
      side * 0.75,
    ]);
    for (let i = 0; i < 10; i++) {
      const a = x + r(-0.2, 0.2),
        drop = i < 6 ? 0.03 : r(0.35, 0.8),
        end = a + r(-0.16, 0.16),
        path: Turn[] = [
          [a, y + r(-0.1, 0.1), 0.2],
          [a + r(-0.05, 0.05), y - 0.1, r(0.32, 0.42)],
          [(a + end) / 2, y * 0.5 + drop * 0.5, r(0.33, 0.4)],
          [end, drop, r(0.36, 0.44)],
        ];
      if (i < 6)
        path.push(
          [end + r(-0.25, 0.25), 0.03, r(0.5, 0.6)],
          [end + r(-0.4, 0.4), 0.03, r(0.38, 0.6)],
        );
      tube(
        path,
        r(0.009, 0.024),
        [paint.cable, paint.copper, paint.vein][i % 3],
        5,
      );
    }
  };
  const tools2 = () => {
    const x = r(-1, 1);
    box(0.46, 0.2, 0.24, x, 0.11, 0.42, paint.vein);
    box(0.46, 0.025, 0.24, x, 0.3, 0.32, paint.vein, [-1.1, 0, 0]);
    box(0.03, 0.02, 0.32, x + 0.42, 0.02, 0.48, paint.steel, [0, 0.7, 0]);
    box(0.09, 0.05, 0.05, x + 0.52, 0.035, 0.6, paint.dark, [0, 0.7, 0]);
    box(0.02, 0.02, 0.2, x - 0.36, 0.015, 0.55, paint.steel, [0, -0.5, 0]);
  };
  const barrel = () => {
    const x = r(-1.1, 1.1),
      tint = random() < 0.5 ? paint.rust : paint.locker;
    cyl(0.25, 0.25, 0.8, x, 0.4, 0.45, tint, [0, 0, 0], 14);
    for (const y of [0.05, 0.28, 0.54, 0.78])
      ring(0.253, 0.012, x, y, 0.45, paint.dark, [Math.PI / 2, 0, 0]);
    cyl(0.23, 0.23, 0.01, x, 0.802, 0.45, paint.black, [0, 0, 0], 14);
    if (random() < 0.6) arm(x + 0.16, 0.84, 0.58, paint.skin);
  };
  const crates = () => {
    const x = r(-0.6, 0.6);
    box(0.66, 0.42, 0.4, x, 0.21, 0.41, paint.locker, [0, r(-0.08, 0.08), 0]);
    box(0.5, 0.34, 0.34, x + r(-0.1, 0.1), 0.6, 0.4, paint.dark, [
      0,
      r(-0.3, 0.3),
      0,
    ]);
    for (const dx of [-0.24, 0.24])
      box(0.05, 0.43, 0.42, x + dx, 0.21, 0.41, paint.steel);
    if (random() < 0.5)
      mural("tally", x + 0.9 * (x > 0 ? -1 : 1), 1.25, 0.9, 0.9, 0, 1);
  };
  const vent = () => {
    // Grade de ventilação arrombada por dentro.
    const x = r(-0.9, 0.9);
    box(0.95, 0.62, 0.06, x, 2.95, 0.2, paint.torn);
    box(0.82, 0.5, 0.03, x, 2.95, 0.225, paint.black);
    for (let i = 0; i < 4; i++)
      box(
        0.05,
        r(0.2, 0.46),
        0.015,
        x - 0.3 + i * 0.2,
        2.9 + r(-0.1, 0.1),
        0.27,
        paint.steel,
        [r(-0.4, 0.4), 0, r(-0.7, 0.7)],
      );
    box(0.86, 0.02, 0.5, x + 0.1, 0.03, 0.46, paint.steel, [0.05, 0.2, 0]);
    mural("drip", x, 2, 1, 1.5, 0, 0.8);
  };
  const robot = () => {
    // Braço mecânico arrancado da linha.
    const x = r(-0.6, 0.6);
    cyl(0.17, 0.2, 0.18, x - 0.55, 0.1, 0.42, paint.dark);
    box(0.62, 0.14, 0.14, x - 0.26, 0.34, 0.42, paint.hazard, [0, 0, 0.62]);
    cyl(0.1, 0.1, 0.2, x, 0.52, 0.42, paint.steel, [Math.PI / 2, 0, 0]);
    box(0.62, 0.11, 0.11, x + 0.27, 0.32, 0.44, paint.hazard, [0, 0.1, -0.72]);
    for (const s of [-1, 1])
      box(
        0.2,
        0.03,
        0.05,
        x + 0.58,
        0.06 + 0.03 * s,
        0.46 + 0.05 * s,
        paint.steel,
        [0, s * 0.4, 0],
      );
    tube(
      [
        [x - 0.5, 0.2, 0.46],
        [x - 0.1, 0.62, 0.52],
        [x + 0.4, 0.3, 0.52],
      ],
      0.017,
      paint.cable,
      5,
    );
  };
  const terminal = () => {
    // Mesa de operador com a tela ainda acesa.
    const x = r(-0.8, 0.8);
    box(0.95, 0.04, 0.4, x, 0.74, 0.4, paint.dark);
    for (const dx of [-0.44, 0.44])
      box(0.035, 0.74, 0.36, x + dx, 0.37, 0.4, paint.locker);
    box(0.46, 0.36, 0.22, x, 0.96, 0.34, paint.plastic, [0.06, 0.1, 0]);
    box(
      0.36,
      0.26,
      0.01,
      x + 0.02,
      0.97,
      0.462,
      paint.screen,
      [0.06, 0.1, 0],
      1.1,
    );
    box(0.4, 0.025, 0.13, x + 0.02, 0.77, 0.54, paint.cable, [0, 0.12, 0]);
    cyl(0.035, 0.03, 0.08, x + 0.36, 0.8, 0.48, paint.cloth);
    papers();
  };
  const tripod = () => {
    // Uma câmera apontada para o corredor. O ponto vermelho está gravando.
    const x = r(-1, 1);
    for (const [dx, dz] of [
      [-0.2, 0.5],
      [0.2, 0.5],
      [0, 0.26],
    ])
      tube(
        [
          [x, 1.2, 0.38],
          [x + dx * 0.5, 0.6, 0.38 + (dz - 0.38) * 0.5],
          [x + dx, 0.02, dz],
        ],
        0.012,
        paint.dark,
        4,
      );
    box(0.13, 0.13, 0.22, x, 1.29, 0.38, paint.black, [0, 0.2, 0]);
    cyl(0.045, 0.05, 0.07, x + 0.03, 1.29, 0.52, paint.dark, [
      Math.PI / 2,
      0.2,
      0,
    ]);
    ball(0.009, x - 0.04, 1.34, 0.5, paint.glow, [1, 1, 1], 1.6);
    mural("eyes", x + (x > 0 ? -0.8 : 0.8), 1.65, 1.4, 1.4, 0, 1);
  };
  const tapes = () => {
    // Fitas e livros-caixa derrubados.
    const x = r(-0.4, 0.4);
    for (let i = 0; i < 13; i++)
      box(
        r(0.14, 0.2),
        0.03,
        r(0.09, 0.13),
        x + r(-0.8, 0.8),
        0.018 + (i % 4) * 0.03,
        r(0.34, 0.6),
        i % 3 ? paint.black : paint.card,
        [0, r(0, 3), r(-0.08, 0.08)],
      );
    for (let i = 0; i < 4; i++)
      tube(
        Array.from({ length: 7 }, (_, k) => [
          x + r(-0.7, 0.7),
          0.012 + 0.03 * (k % 2),
          r(0.34, 0.62),
        ]),
        0.005,
        paint.vein,
        3,
      );
    papers();
  };

  // ---- Carne.
  const pods = () => {
    // Bolsas presas à parede; alguma já abriu.
    for (let i = 0; i < 5; i++) {
      const s = r(0.13, 0.27),
        x = -1.2 + i * 0.6 + r(-0.2, 0.2),
        y = r(0.35, 2.3);
      ball(s, x, y, 0.22, i % 2 ? paint.flesh : paint.vein, [0.85, 1.3, 0.7]);
      if (i % 3 === 0)
        ball(
          s * 0.55,
          x,
          y - s * 0.2,
          0.22 + s * 0.52,
          paint.black,
          [0.5, 1.2, 0.3],
        );
      for (let k = 0; k < 3; k++)
        sinew(
          [
            [x, y + s, 0.21],
            [x + r(-0.2, 0.2), y + s + 0.4, 0.2],
            [x + r(-0.5, 0.5), y + s + r(0.6, 1.1), 0.18],
          ],
          0.014,
        );
    }
  };
  const maw = () => {
    // A parede abriu uma boca.
    const x = r(-0.8, 0.8),
      y = 1.4;
    ring(0.4, 0.09, x, y, 0.2, paint.flesh);
    put(new T.CircleGeometry(0.38, 16).translate(x, y, 0.205), paint.black);
    for (let i = 0; i < 15; i++) {
      const a = (i / 15) * Math.PI * 2;
      put(
        new T.ConeGeometry(0.027, r(0.12, 0.2), 5)
          .rotateZ(a + Math.PI / 2)
          .translate(x + Math.cos(a) * 0.31, y + Math.sin(a) * 0.31, 0.25),
        paint.bone,
      );
    }
    for (let i = 0; i < 7; i++) {
      const a = i * 0.9 + r(-0.2, 0.2);
      sinew(
        [
          [x + Math.cos(a) * 0.4, y + Math.sin(a) * 0.4, 0.22],
          [x + Math.cos(a) * 0.8, y + Math.sin(a) * 0.8, 0.2],
          [x + Math.cos(a + 0.3) * 1.25, y + Math.sin(a + 0.3) * 1.2, 0.18],
        ],
        r(0.025, 0.05),
      );
    }
    mural("drip", x, 0.7, 0.9, 1.1, 0, 0.9);
  };

  // ---- Só tinta.
  const say = () => {
    mural(message(), r(-0.4, 0.4), r(1.65, 2), 3, 1.5, r(-0.05, 0.05), 1);
    if (random() < 0.5)
      mural("hands", r(-1.4, 1.4), r(0.75, 1), 0.9, 0.9, r(-0.3, 0.3), 0.8);
  };
  const splash = () => {
    mural(
      "splat",
      r(-0.8, 0.8),
      r(1.2, 1.8),
      r(1.2, 2.3),
      r(1.2, 2.1),
      r(-0.5, 0.5),
      0.8,
    );
    pool(r(-0.8, 0.8), 0.75, 1.3);
  };
  const clawed = () =>
    mural(
      "claws",
      r(-1, 1),
      r(1.2, 1.9),
      r(0.9, 1.6),
      r(1, 1.7),
      r(-0.6, 0.6),
      1,
    );
  const crawled = () => {
    // Mãos que sobem até o teto.
    for (let i = 0; i < 3; i++)
      mural(
        "hands",
        r(-0.4, 0.4) + i * 0.3 - 0.3,
        0.9 + i * 0.95,
        0.85 - i * 0.08,
        0.85,
        r(-0.4, 0.4),
        0.85,
      );
  };
  const tally = () =>
    mural("tally", r(-1, 1), r(1.1, 1.6), 1.3, 1.3, r(-0.05, 0.05), 1);
  const watched = () =>
    mural("eyes", r(-0.6, 0.6), r(1.5, 2), 2.2, 2.2, r(-0.1, 0.1), 1);
  const portraits = () => papers();

  return {
    wrapped,
    sheeted,
    seated,
    remains,
    wallArm,
    drip,
    dripDown,
    wheelchair,
    screen,
    cart,
    oxygen,
    gurney,
    chair,
    locker,
    bucket,
    trash,
    doll,
    toys,
    shoes,
    phone,
    candles,
    drawers,
    guts,
    toolbox: tools2,
    barrel,
    crates,
    vent,
    robot,
    terminal,
    tripod,
    tapes,
    boxes,
    monitors,
    growth,
    pods,
    maw,
    say,
    splash,
    clawed,
    crawled,
    tally,
    watched,
    portraits,
  } satisfies Record<string, () => unknown>;
}
export type PropName = keyof ReturnType<typeof propKit>;
type Theme = readonly (readonly [PropName, number, number])[];
// Coisas que aparecem em qualquer setor, sempre pouco.
const common: Theme = [
  ["say", 4, 4],
  ["splash", 2, 2],
  ["clawed", 2, 2],
  ["chair", 2, 2],
  ["trash", 2, 1],
  ["bucket", 1, 1],
  ["toolbox", 1, 1],
  ["locker", 2, 1],
  ["vent", 2, 1],
  ["shoes", 1, 1],
  ["phone", 1, 1],
  ["wallArm", 1, 1],
];
const themes: Theme[] = [
  [
    ["gurney", 5, 2],
    ["drip", 3, 1],
    ["dripDown", 3, 1],
    ["wheelchair", 5, 2],
    ["screen", 5, 2],
    ["cart", 4, 2],
    ["oxygen", 3, 2],
    ["tally", 3, 1],
    ["doll", 2, 1],
    ["sheeted", 2, 1],
  ],
  [
    ["drawers", 5, 3],
    ["guts", 5, 3],
    ["crates", 4, 3],
    ["barrel", 4, 2],
    ["robot", 5, 2],
    ["terminal", 4, 2],
    ["crawled", 2, 1],
    ["tapes", 1, 1],
  ],
  [
    ["wrapped", 4, 2],
    ["sheeted", 4, 1],
    ["seated", 3, 1],
    ["screen", 4, 2],
    ["cart", 4, 2],
    ["wheelchair", 3, 1],
    ["gurney", 3, 1],
    ["oxygen", 2, 1],
    ["shoes", 5, 1],
    ["toys", 3, 1],
    ["tally", 3, 1],
    ["drip", 1, 1],
    ["portraits", 2, 1],
  ],
  [
    ["boxes", 5, 3],
    ["tapes", 5, 3],
    ["terminal", 4, 2],
    ["portraits", 5, 3],
    ["phone", 5, 1],
    ["doll", 4, 1],
    ["toys", 3, 1],
    ["crates", 3, 2],
    ["watched", 2, 1],
    ["crawled", 2, 1],
  ],
  [
    ["monitors", 5, 3],
    ["tripod", 5, 3],
    ["watched", 5, 2],
    ["terminal", 4, 2],
    ["portraits", 3, 2],
    ["seated", 3, 1],
    ["guts", 3, 2],
    ["crawled", 3, 1],
    ["doll", 2, 1],
    ["remains", 2, 1],
  ],
  [
    ["growth", 6, 4],
    ["pods", 6, 3],
    ["maw", 4, 1],
    ["remains", 5, 2],
    ["guts", 4, 2],
    ["barrel", 3, 2],
    ["crawled", 3, 1],
    ["robot", 2, 1],
    ["wrapped", 2, 1],
    ["drawers", 2, 1],
  ],
  [
    ["growth", 6, 4],
    ["maw", 5, 2],
    ["pods", 5, 3],
    ["candles", 5, 3],
    ["remains", 5, 2],
    ["seated", 4, 1],
    ["watched", 3, 1],
    ["doll", 3, 1],
    ["monitors", 2, 1],
    ["crawled", 3, 1],
    ["sheeted", 2, 1],
    ["gurney", 2, 1],
  ],
];
export const propCards = (level: number): Card[] => {
  const own = themes[level];
  return [...own, ...common.filter(([name]) => !own.some(([n]) => n === name))];
};
