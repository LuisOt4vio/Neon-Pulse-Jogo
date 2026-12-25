import * as T from "three";
import { Clay, type Bead, type Tone, type V3 } from "./sculpt";

// Quem assombra os corredores além da criança. Um esqueleto de adulto e quatro
// corpos: o Seco (pele, osso e braços longos demais), o Doutor (jaleco e um
// buraco no lugar do rosto), o Paciente (saco amarrado na cabeça) e a Cópia
// (a Kai, quase). Medidas em metros, pés em y = 0, frente em +Z.
export const ghouls = ["husk", "doctor", "hooded", "double"] as const;
export type Ghoul = (typeof ghouls)[number];

const skin: Tone = { color: 0x514d43 },
  dead: Tone = { color: 0x3a3631 },
  bruise: Tone = { color: 0x2a2126 },
  blood: Tone = { color: 0x240303 },
  raw: Tone = { color: 0x4b0f0b, channel: -2 },
  pit: Tone = { color: 0x030202 },
  tooth: Tone = { color: 0x85765a },
  nail: Tone = { color: 0x15100d },
  glint: Tone = { color: 0xf0ead8, channel: 1 },
  cyan: Tone = { color: 0x3fe8ff, channel: 1 },
  rag: Tone = { color: 0x23221f, channel: -4, finish: [0, 0.95] },
  soaked: Tone = { color: 0x210404, channel: -4, finish: [0, 0.4] },
  filth: Tone = { color: 0x2a2419, channel: -4, finish: [0, 0.9] },
  linen: Tone = { color: 0x87857a, channel: -4, finish: [0, 0.9] },
  crease: Tone = { color: 0x5f5c51, channel: -4, finish: [0, 0.94] },
  shirt: Tone = { color: 0x1b1f22, channel: -4, finish: [0, 0.92] },
  sack: Tone = { color: 0x554833, channel: -4, finish: [0, 0.97] },
  gown: Tone = { color: 0x4c5450, channel: -4, finish: [0, 0.94] },
  pleat: Tone = { color: 0x343a37, channel: -4, finish: [0, 0.95] },
  suit: Tone = { color: 0x14171b, channel: -4, finish: [0, 0.7] },
  plate: Tone = { color: 0x30353b, finish: [0.6, 0.5] },
  pink: Tone = { color: 0x8a2258, channel: -4, finish: [0, 0.6] },
  black: Tone = { color: 0x0a0908, channel: -4, finish: [0.7, 0.45] },
  violet: Tone = { color: 0x241437, channel: -4, finish: [0.6, 0.45] };

const REACH: Record<Ghoul, number> = {
  husk: 1.3,
  doctor: 1.06,
  hooded: 1.12,
  double: 1,
};
type Row = readonly [string, number, number, number];
function plan(kind: Ghoul) {
  const a = REACH[kind],
    elbow = 1.42 - 0.29 * a,
    wrist = elbow - 0.26 * a,
    tip = wrist - 0.085;
  return {
    pelvis: ["", 0, 0.95, 0],
    spine: ["pelvis", 0, 1.08, -0.02],
    chest: ["spine", 0, 1.22, -0.02],
    neck: ["chest", 0, 1.455, -0.022],
    head: ["neck", 0, 1.555, -0.012],
    jaw: ["head", 0, 1.61, 0.018],
    face: ["head", 0, 1.635, 0.095],
    armL: ["chest", 0.17, 1.42, -0.015],
    foreL: ["armL", 0.2, elbow, -0.025],
    handL: ["foreL", 0.212, wrist, 0.004],
    digL: ["handL", 0.214, tip, 0.01],
    armR: ["chest", -0.17, 1.42, -0.015],
    foreR: ["armR", -0.2, elbow, -0.025],
    handR: ["foreR", -0.212, wrist, 0.004],
    digR: ["handR", -0.214, tip, 0.01],
    thighL: ["pelvis", 0.085, 0.92, 0],
    shinL: ["thighL", 0.09, 0.495, 0.01],
    footL: ["shinL", 0.092, 0.085, -0.016],
    thighR: ["pelvis", -0.085, 0.92, 0],
    shinR: ["thighR", -0.09, 0.495, 0.01],
    footR: ["shinR", -0.092, 0.085, -0.016],
    hemF: ["pelvis", 0, 0.88, 0.07],
    hemB: ["pelvis", 0, 0.88, -0.07],
    hemL: ["pelvis", 0.1, 0.88, 0],
    hemR: ["pelvis", -0.1, 0.88, 0],
  } satisfies Record<string, Row>;
}
export type GhoulBone = keyof ReturnType<typeof plan>;
export type GhoulRig = Record<GhoulBone, T.Group> & { all: T.Group[] };

export function ghoulBones(kind: Ghoul): GhoulRig {
  const rig = { all: [] as T.Group[] } as GhoulRig,
    rows = plan(kind) as Record<GhoulBone, Row>;
  for (const [name, [parent, x, y, z]] of Object.entries(rows) as [
    GhoulBone,
    Row,
  ][]) {
    const p = new T.Group(),
      from = parent ? rows[parent as GhoulBone] : (["", 0, 0, 0] as const);
    p.position.set(x - from[1], y - from[2], z - from[3]);
    if (parent) rig[parent as GhoulBone].add(p);
    rig[name] = p;
    rig.all.push(p);
  }
  return rig;
}

export function carveGhoul(kind: Ghoul) {
  const rows = plan(kind) as Record<GhoulBone, Row>,
    names = Object.keys(rows) as GhoulBone[],
    id = Object.fromEntries(names.map((n, i) => [n, i])) as Record<
      GhoulBone,
      number
    >;
  // Tudo abaixo está no espaço do corpo inteiro.
  const c = new Clay(names.map((): V3 => [0, 0, 0]));
  let seed = 0x51f3 + ghouls.indexOf(kind) * 977;
  const rnd = () =>
    (seed = (Math.imul(seed, 48271) >>> 0) % 2147483647) / 2147483647;
  const ctx = { c, id, rnd, rows };
  if (kind === "husk") {
    ribs(ctx);
    trousers(ctx);
  } else if (kind === "doctor") coat(ctx);
  else if (kind === "hooded") patient(ctx);
  else {
    uniform(ctx);
    legs(ctx, kind);
  }
  c.bake(kind === "husk" ? 0.0105 : 0.0115, 0.0028, 26, 0.045);

  // Pernas e braços em massas separadas: juntos, a mão caída ao lado do corpo
  // grudaria no quadril e a manga esticaria na corrida.
  if (kind === "double") {
    trim(ctx);
    c.bake(0.0062, 0.0008, 60, 0.008);
  } else {
    legs(ctx, kind);
    c.bake(0.0085, 0.0014, 48, 0.018);
  }
  arms(ctx, kind);
  c.bake(0.0085, 0.0014, 48, 0.018);

  if (kind === "hooded") sackHead(ctx);
  else {
    skull(ctx, kind);
    c.bake(0.0056, 0.0011, 64, 0.013);
    mouth(ctx, kind);
    if (kind !== "husk") {
      hair(ctx, kind);
      c.bake(0.0085, 0.0014, 60, 0.03);
    }
  }
  return c.finish();
}

type Ctx = {
  c: Clay;
  id: Record<GhoulBone, number>;
  rnd: () => number;
  rows: Record<GhoulBone, Row>;
};
const SIDES = [
  [1, "L"],
  [-1, "R"],
] as const;

// ── Troncos ───────────────────────────────────────────────────────────────
function ribs({ c, id }: Ctx) {
  c.mass(id.chest, [0, 1.32, -0.015], [0.128, 0.155, 0.088], skin, { k: 0.04 });
  c.limb(
    id.chest,
    [
      [-0.13, 1.415, -0.02, 0.04],
      [0.13, 1.415, -0.02, 0.04],
    ],
    skin,
    { k: 0.04 },
  );
  c.limb(
    id.spine,
    [
      [0, 1.0, -0.018, 0.074],
      [0, 1.09, -0.03, 0.055],
      [0, 1.2, -0.022, 0.078],
    ],
    skin,
    { k: 0.05, smooth: 2 },
  );
  c.mass(id.pelvis, [0, 0.965, -0.008], [0.118, 0.07, 0.078], skin, {
    k: 0.04,
  });
  // Barriga colada nas costas.
  c.mass(id.spine, [0, 1.12, 0.09], [0.085, 0.1, 0.062], bruise, {
    k: 0.05,
    cut: true,
  });
  for (let i = 0; i < 8; i++) {
    const y = 1.41 - i * 0.031,
      w = 0.082 + 0.05 * Math.sin((i + 1) * 0.42);
    for (const [s] of SIDES) {
      c.limb(
        id.chest,
        [
          [s * 0.012, y + 0.012, -0.108, 0.0085],
          [s * w, y - 0.002, -0.058, 0.0095],
          [s * (w + 0.014), y - 0.024, 0.01, 0.009],
          [s * (0.026 + i * 0.006), y - 0.05, 0.078 - i * 0.002, 0.008],
        ],
        skin,
        { k: 0.013, smooth: 3 },
      );
      if (i < 7)
        c.limb(
          id.chest,
          [
            [s * (w + 0.012), y - 0.016, -0.034, 0.006],
            [s * (w + 0.02), y - 0.038, 0.02, 0.006],
            [s * (0.045 + i * 0.005), y - 0.064, 0.082, 0.004],
          ],
          dead,
          { k: 0.012, cut: true, smooth: 2 },
        );
    }
  }
  for (let i = 0; i < 14; i++)
    c.mass(
      i < 4 ? id.pelvis : i < 8 ? id.spine : id.chest,
      [0, 0.98 + i * 0.035, -0.1 - Math.sin(i * 0.24) * 0.012],
      [0.011, 0.012, 0.018],
      skin,
      { k: 0.014 },
    );
  for (const [s] of SIDES) {
    c.limb(
      id.chest,
      [
        [s * 0.012, 1.405, 0.055, 0.01],
        [s * 0.08, 1.43, 0.04, 0.0095],
        [s * 0.155, 1.44, -0.01, 0.012],
      ],
      skin,
      { k: 0.014, smooth: 2 },
    );
    c.limb(
      id.chest,
      [
        [s * 0.05, 1.42, -0.1, 0.013],
        [s * 0.105, 1.39, -0.092, 0.014],
        [s * 0.08, 1.27, -0.108, 0.01],
        [s * 0.05, 1.42, -0.1, 0.009],
      ],
      skin,
      { k: 0.016 },
    );
    c.limb(
      id.pelvis,
      [
        [s * 0.045, 0.975, 0.066, 0.014],
        [s * 0.105, 1.015, 0.04, 0.018],
        [s * 0.12, 1.02, -0.02, 0.016],
      ],
      skin,
      { k: 0.02, smooth: 2 },
    );
  }
  // Um rasgo antigo na lateral, com as costelas à mostra.
  c.stain(id.chest, [-0.11, 1.27, 0.05], 0.075, raw, 0.95);
  c.stain(id.chest, [0.02, 1.36, 0.08], 0.05, bruise, 0.8);
  c.stain(id.spine, [0.02, 1.08, 0.04], 0.07, bruise, 0.9);
  c.stain(id.chest, [0.06, 1.33, -0.1], 0.08, bruise, 0.8);
}

function trousers({ c, id, rnd }: Ctx) {
  c.limb(
    id.pelvis,
    [
      [0, 0.985, -0.006, 0.102],
      [0, 0.92, -0.004, 0.112],
    ],
    rag,
    { k: 0.03 },
  );
  for (const [s, side] of SIDES) {
    const thigh = id[`thigh${side}`],
      shin = id[`shin${side}`];
    c.limb(
      thigh,
      [
        [s * 0.075, 0.9, 0, 0.082],
        [s * 0.09, 0.7, 0.01, 0.068],
        [s * 0.092, 0.5, 0.012, 0.058],
      ],
      rag,
      { k: 0.03, smooth: 2 },
    );
    c.limb(
      shin,
      [
        [s * 0.092, 0.5, 0.01, 0.058],
        [s * 0.094, 0.3, -0.006, 0.06],
      ],
      rag,
      { k: 0.02 },
    );
    for (let i = 0; i < 9; i++) {
      const a = i * 0.7 + rnd() * 0.4;
      c.mass(
        shin,
        [
          s * 0.094 + Math.sin(a) * 0.058,
          0.27 + rnd() * 0.05,
          Math.cos(a) * 0.058,
        ],
        [0.018, 0.03 + rnd() * 0.06, 0.018],
        filth,
        { k: 0.006, cut: true },
      );
    }
    c.mass(shin, [s * 0.094, 0.24, -0.006], [0.044, 0.09, 0.044], pit, {
      k: 0.006,
      cut: true,
    });
    c.stain(thigh, [s * 0.1, 0.66, 0.05], 0.09, soaked, 0.9);
    c.stain(shin, [s * 0.09, 0.4, 0.05], 0.07, filth, 0.9);
  }
}

/** Saia de pano presa em quatro ossos: jaleco e camisola. */
function skirt(
  { c, id, rnd }: Ctx,
  tone: Tone,
  fold: Tone,
  hem: number,
  flare: number,
  split: boolean,
) {
  const r = 0.1;
  for (const [bone, x, z] of [
    [id.hemF, 0, 1],
    [id.hemB, 0, -1],
    [id.hemL, 1, 0],
    [id.hemR, -1, 0],
  ] as const)
    c.limb(
      bone,
      [
        [x * 0.055, 0.93, z * 0.03, r],
        [x * 0.08, 0.74, z * 0.055, r + 0.01],
        [x * flare, hem, z * (flare - 0.02), r + 0.015],
      ],
      tone,
      { k: 0.08 },
    );
  for (let i = 0; i < 19; i++) {
    const a = (i / 19) * Math.PI * 2 + rnd() * 0.14,
      sx = Math.sin(a),
      sz = Math.cos(a),
      bone =
        Math.abs(sx) > Math.abs(sz)
          ? sx > 0
            ? id.hemL
            : id.hemR
          : sz > 0
            ? id.hemF
            : id.hemB;
    c.limb(
      bone,
      [
        [sx * 0.17, 0.93, sz * 0.148, 0.002],
        [sx * 0.19, 0.74, sz * 0.17, 0.007],
        [sx * (flare + r + 0.018), hem, sz * (flare + r), 0.02],
      ],
      fold,
      { k: 0.034, cut: true, smooth: 2 },
    );
  }
  c.mass(id.pelvis, [0, hem - 0.055, 0], [0.42, 0.085, 0.42], filth, {
    k: 0.008,
    cut: true,
  });
  c.limb(
    id.pelvis,
    [
      [0, 0.84, 0, 0.085],
      [0, hem - 0.03, 0, flare + r - 0.04],
    ],
    pit,
    { k: 0.01, cut: true },
  );
  if (split)
    // Jaleco aberto na frente.
    c.limb(
      id.hemF,
      [
        [0, 0.99, 0.13, 0.012],
        [0, 0.8, 0.17, 0.03],
        [0, hem - 0.05, 0.2, 0.062],
      ],
      pit,
      { k: 0.01, cut: true },
    );
}

function coat(ctx: Ctx) {
  const { c, id } = ctx;
  c.limb(
    id.chest,
    [
      [0, 1.4, -0.018, 0.092],
      [0, 1.3, -0.012, 0.126],
      [0, 1.2, -0.012, 0.122],
    ],
    linen,
    { k: 0.05, smooth: 2 },
  );
  c.limb(
    id.spine,
    [
      [0, 1.2, -0.012, 0.122],
      [0, 1.05, -0.01, 0.12],
    ],
    linen,
    { k: 0.05 },
  );
  c.limb(
    id.pelvis,
    [
      [0, 1.06, -0.01, 0.12],
      [0, 0.95, -0.004, 0.128],
    ],
    linen,
    {
      k: 0.05,
    },
  );
  c.limb(
    id.chest,
    [
      [-0.135, 1.41, -0.02, 0.055],
      [0.135, 1.41, -0.02, 0.055],
    ],
    linen,
    { k: 0.05 },
  );
  skirt(ctx, linen, crease, 0.47, 0.125, true);
  // Abertura da frente com a camisa escura por baixo.
  c.limb(
    id.chest,
    [
      [0, 1.44, 0.1, 0.045],
      [0, 1.3, 0.125, 0.028],
      [0, 1.15, 0.125, 0.012],
    ],
    shirt,
    { k: 0.012, cut: true, smooth: 2 },
  );
  for (const [s, side] of SIDES) {
    // Lapela, gola e bolso.
    c.limb(
      id.chest,
      [
        [s * 0.045, 1.465, 0.02, 0.013],
        [s * 0.062, 1.4, 0.095, 0.014],
        [s * 0.022, 1.2, 0.122, 0.009],
      ],
      linen,
      { k: 0.01, smooth: 2 },
    );
    c.limb(
      id.chest,
      [
        [s * 0.05, 1.47, 0.0, 0.014],
        [0, 1.485, -0.062, 0.015],
      ],
      linen,
      { k: 0.012 },
    );
    c.stain(id[`hem${side}`], [s * 0.18, 0.55, 0.06], 0.12, filth, 0.9);
  }
  // Costura das costas: é por trás que ele é visto primeiro.
  c.limb(
    id.chest,
    [
      [0, 1.42, -0.115, 0.004],
      [0, 1.2, -0.142, 0.005],
    ],
    filth,
    { k: 0.01, cut: true },
  );
  c.limb(
    id.spine,
    [
      [0, 1.2, -0.142, 0.005],
      [0, 1.02, -0.138, 0.005],
    ],
    filth,
    {
      k: 0.01,
      cut: true,
    },
  );
  // O sangue desceu do colarinho e das costas.
  c.stain(id.chest, [0, 1.42, 0.09], 0.09, soaked, 1);
  c.stain(id.chest, [0.03, 1.31, 0.11], 0.07, soaked, 0.95);
  c.stain(id.chest, [0.02, 1.43, -0.09], 0.075, soaked, 0.95);
  c.stain(id.chest, [-0.03, 1.29, -0.13], 0.055, soaked, 0.8);
  c.stain(id.hemB, [0.06, 0.62, -0.19], 0.11, soaked, 0.85);
  c.stain(id.hemB, [-0.08, 0.5, -0.19], 0.1, filth, 0.95);
}

function patient(ctx: Ctx) {
  const { c, id } = ctx;
  c.limb(
    id.chest,
    [
      [0, 1.4, -0.02, 0.08],
      [0, 1.3, -0.015, 0.106],
      [0, 1.2, -0.014, 0.104],
    ],
    gown,
    { k: 0.05, smooth: 2 },
  );
  c.limb(
    id.spine,
    [
      [0, 1.2, -0.014, 0.104],
      [0, 1.05, -0.012, 0.104],
    ],
    gown,
    { k: 0.05 },
  );
  c.limb(
    id.pelvis,
    [
      [0, 1.06, -0.012, 0.104],
      [0, 0.95, -0.004, 0.118],
    ],
    gown,
    {
      k: 0.05,
    },
  );
  c.limb(
    id.chest,
    [
      [-0.13, 1.41, -0.02, 0.047],
      [0.13, 1.41, -0.02, 0.047],
    ],
    gown,
    { k: 0.04 },
  );
  skirt(ctx, gown, pleat, 0.56, 0.11, false);
  // Cintas de couro arrebentadas: ele estava amarrado.
  for (const [y, z] of [
    [1.33, 0.012],
    [1.12, -0.004],
  ])
    for (const [s] of SIDES)
      c.limb(
        y > 1.2 ? id.chest : id.spine,
        [
          [0, y, z - 0.115, 0.012],
          [s * 0.112, y + 0.004, z - 0.02, 0.013],
          [s * 0.03, y - 0.01, z + 0.106, 0.012],
        ],
        black,
        { k: 0.006, smooth: 3 },
      );
  c.stain(id.chest, [0, 1.39, 0.075], 0.085, soaked, 1);
  c.stain(id.spine, [0.02, 1.17, 0.1], 0.08, soaked, 0.9);
  c.stain(id.hemF, [-0.02, 0.76, 0.17], 0.12, soaked, 0.9);
  c.stain(id.hemL, [0.18, 0.62, 0], 0.11, filth, 0.9);
  c.stain(id.hemB, [0, 0.66, -0.17], 0.13, filth, 0.9);
}

function uniform({ c, id }: Ctx) {
  c.limb(
    id.chest,
    [
      [0, 1.4, -0.02, 0.078],
      [0, 1.32, -0.01, 0.112],
      [0, 1.22, -0.012, 0.1],
    ],
    suit,
    { k: 0.05, smooth: 2 },
  );
  c.limb(
    id.spine,
    [
      [0, 1.22, -0.012, 0.1],
      [0, 1.1, -0.014, 0.088],
      [0, 1.03, -0.01, 0.1],
    ],
    suit,
    { k: 0.05, smooth: 2 },
  );
  c.limb(
    id.pelvis,
    [
      [0, 1.03, -0.01, 0.1],
      [0, 0.94, -0.008, 0.12],
    ],
    suit,
    {
      k: 0.05,
    },
  );
  c.limb(
    id.chest,
    [
      [-0.12, 1.41, -0.02, 0.044],
      [0.12, 1.41, -0.02, 0.044],
    ],
    suit,
    { k: 0.04 },
  );
  // Pano manchado continua pano: o tom de sangue da pele viraria metal aqui.
  c.stain(id.chest, [0.03, 1.36, 0.09], 0.085, soaked, 1);
  c.stain(id.spine, [-0.05, 1.1, 0.08], 0.07, soaked, 0.95);
}

/** Frisos, cinto e joelheiras do traje dela, finos e nítidos. */
function trim({ c, id }: Ctx) {
  for (const [s, side] of SIDES) {
    c.limb(
      id.chest,
      [
        [s * 0.078, 1.4, 0.066, 0.0042],
        [s * 0.099, 1.32, 0.074, 0.0046],
        [s * 0.086, 1.23, 0.078, 0.0042],
      ],
      pink,
      { k: 0.002, smooth: 3 },
    );
    c.mass(
      id[`shin${side}`],
      [s * 0.09, 0.49, 0.06],
      [0.03, 0.05, 0.018],
      plate,
      {
        k: 0.004,
      },
    );
  }
  c.limb(
    id.pelvis,
    [
      [-0.122, 1.0, 0.035, 0.013],
      [0, 0.996, 0.112, 0.015],
      [0.122, 1.0, 0.035, 0.013],
    ],
    black,
    { k: 0.004, smooth: 4 },
  );
}

// ── Braços e pernas ──────────────────────────────────────────────────────
function arms({ c, id, rows }: Ctx, kind: Ghoul) {
  const bare = kind === "husk" || kind === "hooded",
    sleeve = kind === "doctor" ? linen : suit,
    thin = kind === "husk" ? 0.82 : 1,
    long = kind === "husk" ? 1.75 : kind === "hooded" ? 1.25 : 1;
  // Pescoço com os tendões repuxados.
  c.limb(
    id.neck,
    [
      [0, 1.42, -0.022, 0.05],
      [0, 1.5, -0.022, 0.036 * (thin + 0.1)],
      [0, 1.575, -0.012, 0.041],
    ],
    skin,
    { k: 0.03, smooth: 2 },
  );
  c.stain(id.neck, [0, 1.59, 0.03], 0.062, pit, 1);
  for (const [s, side] of SIDES) {
    c.limb(
      id.neck,
      [
        [s * 0.022, 1.425, 0.03, 0.009],
        [s * 0.044, 1.555, -0.004, 0.0105],
      ],
      skin,
      { k: 0.012 },
    );
    const arm = id[`arm${side}`],
      fore = id[`fore${side}`],
      hand = id[`hand${side}`],
      dig = id[`dig${side}`];
    const [, ex, ey, ez] = rows[`fore${side}`],
      [, wx, wy, wz] = rows[`hand${side}`],
      tx = rows[`dig${side}`][1],
      ty = rows[`dig${side}`][2],
      tz = rows[`dig${side}`][3],
      w = bare ? thin : 1.42;
    c.limb(
      arm,
      [
        [s * 0.158, 1.415, -0.018, 0.044 * (bare ? 0.92 : 1.25)],
        [(s * 0.17 + ex) / 2, (1.42 + ey) / 2, -0.02, 0.034 * w],
        [ex, ey, ez, 0.03 * w],
      ],
      bare ? skin : sleeve,
      { k: 0.02, smooth: 2 },
    );
    c.mass(
      fore,
      [ex, ey, ez - 0.008],
      [0.03 * w, 0.034 * w, 0.03 * w],
      bare ? skin : sleeve,
      { k: 0.016 },
    );
    c.limb(
      fore,
      [
        [ex, ey, ez, 0.029 * w],
        [(ex * 2 + wx) / 3, ey + (wy - ey) * 0.33, ez + 0.012, 0.031 * w],
        [wx, wy + 0.012, wz, 0.0185 * (bare ? thin + 0.08 : 1.5)],
      ],
      bare ? skin : sleeve,
      { k: 0.018, smooth: 2 },
    );
    if (!bare) {
      c.mass(fore, [wx, wy - 0.012, wz], [0.021, 0.024, 0.023], pit, {
        k: 0.006,
        cut: true,
      });
      c.stain(fore, [wx, wy + 0.03, wz + 0.01], 0.05, soaked, 1);
    }
    // Mão: palma estreita e dedos compridos demais.
    const flesh = kind === "double" ? black : dead;
    c.limb(
      hand,
      [
        [wx, wy + 0.014, wz, 0.0165],
        [wx + s * 0.001, wy - 0.02, wz + 0.004, 0.0175],
      ],
      flesh,
      { k: 0.014 },
    );
    c.mass(
      hand,
      [wx + s * 0.002, wy - 0.05, wz + 0.006],
      [0.0125, 0.042, 0.034],
      flesh,
      { k: 0.014 },
    );
    for (let f = 0; f < 4; f++) {
      const z = tz - 0.026 + f * 0.0175,
        len = [0.072, 0.086, 0.088, 0.074][f] * long,
        fan = (f - 1.5) * 0.006 * long;
      const knuckle: Bead = [tx, ty + 0.012, z, 0.0092],
        mid: Bead = [tx + s * 0.007, ty - len * 0.5, z + fan * 0.6, 0.0074],
        end: Bead = [tx - s * 0.006, ty - len, z + fan, 0.0056];
      c.limb(hand, [[wx, wy - 0.03, z, 0.009], knuckle], flesh, { k: 0.008 });
      c.limb(dig, [knuckle, mid, end], kind === "double" ? dead : flesh, {
        k: 0.005,
        smooth: 2,
      });
      c.mass(dig, [mid[0], mid[1], mid[2]], [0.0088, 0.0098, 0.0088], flesh, {
        k: 0.005,
      });
      c.fang(
        dig,
        [
          [end[0], end[1] + 0.006, end[2], 0.0052],
          [
            end[0] - s * 0.007,
            end[1] - 0.019 * (kind === "husk" ? 1.9 : 1),
            end[2],
            0.0009,
          ],
        ],
        nail,
        6,
      );
    }
    c.limb(
      hand,
      [
        [wx - s * 0.004, wy - 0.028, wz + 0.03, 0.0098],
        [wx - s * 0.014, wy - 0.064, wz + 0.05, 0.0082],
        [wx - s * 0.018, wy - 0.1 - 0.012 * long, wz + 0.054, 0.0062],
      ],
      flesh,
      { k: 0.008, smooth: 2 },
    );
    c.stain(hand, [wx, wy - 0.05, wz + 0.02], 0.05, blood, 0.85);
    c.stain(dig, [tx, ty - 0.05, tz], 0.06, blood, 0.8);
    if (bare) {
      c.stain(fore, [wx, (ey + wy) / 2, 0.01], 0.05, bruise, 0.9);
      c.stain(arm, [s * 0.18, 1.33, 0], 0.05, bruise, 0.8);
    }
  }
}

function legs({ c, id }: Ctx, kind: Ghoul) {
  const bare = kind === "husk" || kind === "hooded",
    leg = kind === "doctor" ? shirt : kind === "double" ? suit : skin;
  for (const [s, side] of SIDES) {
    const thigh = id[`thigh${side}`],
      shin = id[`shin${side}`],
      foot = id[`foot${side}`],
      wide = kind === "double" ? 1.22 : kind === "doctor" ? 1.25 : 0.86,
      flare = kind === "doctor" ? 1.6 : kind === "double" ? 1.3 : 0.92;
    c.limb(
      thigh,
      [
        [s * 0.08, 0.93, 0, 0.066 * wide],
        [s * 0.09, 0.72, 0.01, 0.054 * wide],
        [s * 0.09, 0.495, 0.012, 0.041 * wide],
      ],
      leg,
      { k: 0.025, smooth: 2 },
    );
    c.mass(shin, [s * 0.09, 0.5, 0.022], [0.037, 0.042, 0.034], leg, {
      k: 0.016,
    });
    c.limb(
      shin,
      [
        [s * 0.09, 0.495, 0.008, 0.04 * wide],
        [s * 0.092, 0.36, -0.016, 0.042 * flare],
        [s * 0.092, 0.18, -0.018, 0.027 * flare],
        [s * 0.092, 0.09, -0.016, 0.026 * flare],
      ],
      leg,
      { k: 0.018, smooth: 2 },
    );
    if (bare) {
      c.limb(
        foot,
        [
          [s * 0.092, 0.085, -0.02, 0.028],
          [s * 0.092, 0.036, -0.03, 0.031],
        ],
        skin,
        { k: 0.018 },
      );
      c.limb(
        foot,
        [
          [s * 0.092, 0.066, 0.0, 0.028],
          [s * 0.096, 0.036, 0.07, 0.025],
          [s * 0.1, 0.024, 0.125, 0.021],
        ],
        skin,
        { k: 0.024, smooth: 2 },
      );
      for (let f = 0; f < 5; f++)
        c.limb(
          foot,
          [
            [s * (0.072 + f * 0.0135), 0.018, 0.125, 0.0115],
            [s * (0.07 + f * 0.0155), 0.012, 0.166 - f * 0.008, 0.0095],
          ],
          f % 2 ? dead : skin,
          { k: 0.006 },
        );
      c.stain(foot, [s * 0.096, 0.016, 0.08], 0.09, blood, 0.9);
      c.stain(shin, [s * 0.09, 0.42, 0.03], 0.05, bruise, 0.9);
      c.stain(shin, [s * 0.09, 0.2, 0], 0.05, bruise, 0.8);
    } else {
      c.limb(
        foot,
        [
          [s * 0.092, 0.08, -0.02, 0.042],
          [s * 0.092, 0.04, -0.024, 0.04],
        ],
        black,
        { k: 0.016 },
      );
      c.limb(
        foot,
        [
          [s * 0.092, 0.06, 0.02, 0.042],
          [s * 0.097, 0.042, 0.1, 0.041],
          [s * 0.1, 0.036, 0.15, 0.034],
        ],
        black,
        { k: 0.02, smooth: 2 },
      );
    }
  }
}

// ── Cabeças ───────────────────────────────────────────────────────────────
function skull({ c, id }: Ctx, kind: Ghoul) {
  const head = id.head,
    jaw = id.jaw,
    hollow = kind === "doctor",
    alive = kind === "double",
    tone = skin;
  c.mass(head, [0, 1.682, -0.018], [0.077, 0.092, 0.096], tone, { k: 0.03 });
  c.mass(head, [0, 1.628, 0.026], [alive ? 0.06 : 0.055, 0.056, 0.056], tone, {
    k: 0.03,
  });
  for (const [s] of SIDES) {
    // Arcada, maçãs do rosto, mandíbula e orelha.
    c.limb(
      head,
      [
        [s * 0.012, 1.674, 0.081, 0.0105],
        [s * 0.04, 1.684, 0.07, 0.0125],
        [s * 0.066, 1.668, 0.038, 0.011],
      ],
      tone,
      { k: 0.016, smooth: 2 },
    );
    c.limb(
      head,
      [
        [s * 0.068, 1.636, 0.012, 0.012],
        [s * 0.058, 1.627, 0.05, 0.0145],
        [s * 0.036, 1.616, 0.074, 0.0125],
      ],
      tone,
      { k: 0.014, smooth: 2 },
    );
    c.limb(
      jaw,
      [
        [s * 0.063, 1.602, -0.002, 0.013],
        [s * 0.052, 1.552, 0.03, 0.0125],
        [s * 0.014, 1.53, 0.074, 0.0135],
      ],
      tone,
      { k: 0.016, smooth: 2 },
    );
    c.mass(head, [s * 0.078, 1.648, -0.014], [0.009, 0.028, 0.017], dead, {
      k: 0.008,
      turn: [0.15, 0, s * -0.16],
    });
    // Têmporas e bochechas fundas.
    c.mass(head, [s * 0.082, 1.692, 0.034], [0.018, 0.03, 0.028], bruise, {
      k: 0.022,
      cut: true,
    });
    if (!alive)
      c.mass(head, [s * 0.066, 1.592, 0.05], [0.02, 0.025, 0.03], bruise, {
        k: 0.018,
        cut: true,
      });
  }
  c.limb(
    jaw,
    [
      [-0.014, 1.53, 0.074, 0.0135],
      [0.014, 1.53, 0.074, 0.0135],
    ],
    tone,
    { k: 0.014 },
  );
  c.mass(jaw, [0, 1.548, 0.036], [0.044, 0.018, 0.04], tone, { k: 0.018 });
  c.stain(head, [0.04, 1.75, 0.03], 0.045, bruise, 0.9);
  c.stain(head, [-0.03, 1.74, -0.06], 0.05, blood, 0.85);
  if (hollow) {
    // Onde havia rosto, um poço: a carne dobra para dentro.
    c.mass(head, [0, 1.632, 0.094], [0.05, 0.072, 0.07], pit, {
      k: 0.012,
      cut: true,
    });
    c.mass(jaw, [0, 1.56, 0.08], [0.036, 0.03, 0.05], pit, {
      k: 0.012,
      cut: true,
    });
    for (let i = 0; i < 26; i++) {
      const a = (i / 26) * Math.PI * 2,
        x = Math.sin(a),
        y = Math.cos(a),
        low = y < -0.45,
        bone = low ? jaw : head;
      c.limb(
        bone,
        [
          [x * 0.056, 1.628 + y * 0.078, 0.066 - Math.abs(x) * 0.014, 0.0062],
          [x * 0.047, 1.63 + y * 0.066, 0.078 - Math.abs(x) * 0.014, 0.006],
          [x * 0.036, 1.632 + y * 0.052, 0.05, 0.004],
        ],
        i % 3 ? raw : blood,
        { k: 0.006, smooth: 2 },
      );
    }
    c.stain(head, [0, 1.63, 0.03], 0.06, pit, 1);
    return;
  }
  // Nariz: a Cópia ainda tem um; no Seco sobrou o osso.
  if (alive)
    c.limb(
      head,
      [
        [0, 1.668, 0.082, 0.0072],
        [0, 1.632, 0.099, 0.0105],
      ],
      tone,
      { k: 0.014 },
    );
  else
    for (const [s] of SIDES)
      c.limb(
        head,
        [
          [s * 0.004, 1.644, 0.09, 0.004],
          [s * 0.009, 1.622, 0.088, 0.0072],
        ],
        pit,
        { k: 0.006, cut: true },
      );
  for (const [s] of SIDES) {
    const open = !(alive && s > 0);
    // Órbitas: ocas, com o escuro escorrendo.
    c.mass(
      head,
      [s * 0.031, 1.654, 0.079],
      open ? [0.0215, alive ? 0.017 : 0.0205, 0.034] : [0.017, 0.0095, 0.018],
      pit,
      { k: 0.01, cut: true, turn: [0, 0, s * (alive ? -0.1 : 0.24)] },
    );
    if (open) {
      c.limb(
        head,
        [
          [s * 0.032, 1.638, 0.082, 0.0045],
          [s * 0.036, 1.6, 0.074, 0.0028],
        ],
        pit,
        { k: 0.006, cut: true },
      );
      c.stain(head, [s * 0.034, 1.63, 0.075], 0.026, pit, 0.85);
    }
    // O sorriso foi cortado até quase a orelha.
    c.limb(
      head,
      [
        [s * 0.016, 1.579, 0.088, 0.0075],
        [s * 0.042, 1.588, 0.066, 0.0062],
        [s * 0.063, 1.612, 0.03, 0.0032],
      ],
      raw,
      { k: 0.007, cut: true, smooth: 3 },
    );
    c.limb(
      head,
      [
        [s * 0.02, 1.588, 0.089, 0.0042],
        [s * 0.044, 1.597, 0.067, 0.004],
        [s * 0.064, 1.619, 0.032, 0.0028],
      ],
      raw,
      { k: 0.005, smooth: 3 },
    );
  }
  c.mass(head, [0, 1.574, 0.076], [0.031, 0.021, 0.046], pit, {
    k: 0.01,
    cut: true,
  });
  c.stain(jaw, [0, 1.54, 0.08], 0.042, blood, 1);
  c.stain(head, [0, 1.6, 0.09], 0.024, blood, 0.8);
}

function mouth({ c, id, rnd }: Ctx, kind: Ghoul) {
  if (kind === "doctor") {
    // Dentes em volta do poço, todos apontando para dentro.
    for (let ring = 0; ring < 2; ring++)
      for (let i = 0; i < 17; i++) {
        const a = ((i + ring * 0.5) / 17) * Math.PI * 2 + rnd() * 0.12,
          x = Math.sin(a),
          y = Math.cos(a),
          r = 1 - ring * 0.2,
          z = 0.063 - ring * 0.022 - Math.abs(x) * 0.012,
          bone = y < -0.45 ? id.jaw : id.head;
        c.fang(
          bone,
          [
            [x * 0.045 * r, 1.63 + y * 0.064 * r, z, 0.0042],
            [
              x * 0.026 * r,
              1.632 + y * 0.041 * r,
              z - 0.012,
              0.0008 + rnd() * 0.001,
            ],
          ],
          tooth,
          5,
        );
      }
    return;
  }
  for (let i = 0; i < 13; i++) {
    const u = (i - 6) / 6,
      x = u * 0.047,
      z = 0.084 - u * u * 0.03,
      lift = u * u * 0.014;
    if (kind === "husk" && (i === 4 || i === 9)) continue;
    c.fang(
      id.head,
      [
        [x, 1.592 + lift, z - 0.004, 0.0046],
        [x * 1.02, 1.575 + lift - rnd() * 0.006, z, 0.0018],
      ],
      tooth,
      6,
    );
    c.fang(
      id.jaw,
      [
        [x * 0.86, 1.548 + lift * 0.5, z - 0.008, 0.0046],
        [x * 0.9, 1.572 + lift * 0.5 + rnd() * 0.007, z - 0.004, 0.0015],
      ],
      tooth,
      6,
    );
  }
  for (const [s] of SIDES) {
    const lit = kind === "double" && s > 0;
    c.solid(
      id.head,
      new T.SphereGeometry(lit ? 0.0095 : 0.0052, 12, 9).translate(
        s * 0.031,
        1.654,
        lit ? 0.074 : 0.06,
      ),
      lit ? cyan : glint,
    );
  }
}

function hair({ c, id, rnd }: Ctx, kind: Ghoul) {
  const tone = kind === "double" ? violet : black;
  if (kind === "doctor") {
    // Cabelo ralo, penteado para trás.
    c.mass(id.head, [0, 1.7, -0.034], [0.08, 0.086, 0.09], tone, { k: 0.02 });
    c.mass(id.head, [0, 1.66, 0.08], [0.1, 0.12, 0.075], tone, {
      k: 0.012,
      cut: true,
    });
    for (let i = 0; i < 15; i++) {
      const u = (i - 7) / 7,
        x = u * 0.07;
      c.limb(
        id.head,
        [
          [x * 0.8, 1.752 - u * u * 0.02, 0.012, 0.007],
          [x, 1.76 - u * u * 0.03, -0.05, 0.009],
          [x * 1.05, 1.68, -0.118 + u * u * 0.03, 0.008],
          [x * 0.9, 1.605 - rnd() * 0.02, -0.098 + u * u * 0.03, 0.003],
        ],
        tone,
        { k: 0.008, smooth: 3 },
      );
    }
    return;
  }
  // O corte da Kai: franja, e reto na altura do queixo.
  c.mass(id.head, [0, 1.7, -0.026], [0.088, 0.09, 0.1], tone, { k: 0.02 });
  c.mass(id.head, [0, 1.745, -0.018], [0.07, 0.062, 0.08], tone, { k: 0.03 });
  c.mass(id.head, [0, 1.635, 0.085], [0.062, 0.062, 0.075], tone, {
    k: 0.014,
    cut: true,
  });
  for (let i = 0; i < 21; i++) {
    const a = 0.78 + (i / 20) * (Math.PI * 2 - 1.56),
      x = Math.sin(a),
      z = Math.cos(a);
    c.limb(
      id.head,
      [
        [x * 0.05, 1.782, -0.02 + z * 0.05, 0.012],
        [x * 0.095, 1.71, -0.018 + z * 0.1, 0.015],
        [x * 0.101, 1.63, -0.018 + z * 0.1, 0.014],
        [
          x * 0.098 + (rnd() - 0.5) * 0.012,
          1.555 + rnd() * 0.02,
          -0.016 + z * 0.094,
          0.004,
        ],
      ],
      tone,
      { k: 0.01, smooth: 3 },
    );
  }
  for (let i = 0; i < 7; i++) {
    const u = (i - 3) / 3;
    c.limb(
      id.head,
      [
        [u * 0.03, 1.784, 0.02, 0.011],
        [u * 0.056, 1.735, 0.075 - u * u * 0.02, 0.011],
        [u * 0.066 + 0.006, 1.682 + rnd() * 0.01, 0.092 - u * u * 0.03, 0.0032],
      ],
      tone,
      { k: 0.009, smooth: 3 },
    );
  }
}

function sackHead({ c, id, rnd }: Ctx) {
  // Pano grosso amarrado no pescoço. Quando ele puxa o ar, o saco afunda na
  // boca (osso `jaw`).
  c.mass(id.head, [0, 1.675, -0.012], [0.1, 0.125, 0.114], sack, { k: 0.04 });
  c.limb(
    id.head,
    [
      [0, 1.6, 0.0, 0.088],
      [0, 1.52, -0.012, 0.056],
    ],
    sack,
    { k: 0.04 },
  );
  c.mass(id.jaw, [0, 1.6, 0.066], [0.05, 0.036, 0.036], sack, { k: 0.05 });
  for (let i = 0; i < 18; i++) {
    const a = (i / 18) * Math.PI * 2 + rnd() * 0.2,
      x = Math.sin(a),
      z = Math.cos(a);
    c.limb(
      id.head,
      [
        [x * 0.07, 1.775 - rnd() * 0.03, z * 0.075, 0.002],
        [x * 0.106, 1.67, -0.01 + z * 0.118, 0.0045],
        [x * 0.074, 1.555, -0.01 + z * 0.076, 0.0078],
      ],
      filth,
      { k: 0.02, cut: true, smooth: 2 },
    );
    // A barra franzida, por baixo da corda.
    c.limb(
      id.neck,
      [
        [x * 0.05, 1.515, -0.014 + z * 0.05, 0.012],
        [x * 0.078, 1.455 - rnd() * 0.02, -0.012 + z * 0.074, 0.009],
      ],
      sack,
      { k: 0.012 },
    );
  }
  for (const [s] of SIDES) {
    c.mass(id.head, [s * 0.038, 1.668, 0.104], [0.021, 0.018, 0.05], pit, {
      k: 0.006,
      cut: true,
      turn: [0, 0, s * -0.3],
    });
    c.limb(
      id.head,
      [
        [s * 0.038, 1.65, 0.106, 0.004],
        [s * 0.043, 1.62, 0.1, 0.002],
      ],
      pit,
      { k: 0.004, cut: true },
    );
    c.stain(id.head, [s * 0.04, 1.645, 0.1], 0.034, soaked, 0.95);
  }
  // Boca costurada por fora do pano.
  c.limb(
    id.jaw,
    [
      [-0.048, 1.606, 0.082, 0.004],
      [0, 1.596, 0.104, 0.0052],
      [0.048, 1.606, 0.082, 0.004],
    ],
    pit,
    { k: 0.006, cut: true, smooth: 3 },
  );
  c.stain(id.jaw, [0, 1.595, 0.1], 0.052, soaked, 1);
  c.stain(id.head, [0.05, 1.76, 0.02], 0.07, filth, 0.9);
  c.stain(id.head, [-0.06, 1.7, -0.08], 0.08, soaked, 0.85);
  c.bake(0.0068, 0.0022, 90, 0.016);
  for (let i = 0; i < 7; i++) {
    const x = (i - 3) * 0.0145,
      z = 0.105 - Math.abs(i - 3) * 0.0055,
      y = 1.597 + Math.abs(i - 3) * 0.003,
      t = (rnd() - 0.5) * 0.008;
    c.limb(
      id.jaw,
      [
        [x + t, y + 0.013, z - 0.002, 0.0024],
        [x - t, y - 0.013, z - 0.002, 0.0024],
      ],
      black,
      { k: 0.002 },
    );
  }
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2,
      b = ((i + 1) / 24) * Math.PI * 2;
    for (const y of [1.505, 1.52])
      c.limb(
        id.neck,
        [
          [Math.sin(a) * 0.058, y, -0.014 + Math.cos(a) * 0.058, 0.0068],
          [
            Math.sin(b) * 0.058,
            y + 0.002,
            -0.014 + Math.cos(b) * 0.058,
            0.0068,
          ],
        ],
        filth,
        { k: 0.003 },
      );
  }
  c.limb(
    id.neck,
    [
      [0.05, 1.51, 0.03, 0.006],
      [0.062, 1.42, 0.085, 0.0055],
      [0.055, 1.33, 0.11, 0.004],
    ],
    filth,
    { k: 0.004, smooth: 3 },
  );
  c.bake(0.0052, 0.0008, 90, 0.006);
  for (const [s] of SIDES)
    c.solid(
      id.head,
      new T.SphereGeometry(0.0062, 12, 9).translate(s * 0.036, 1.668, 0.078),
      glint,
    );
}
