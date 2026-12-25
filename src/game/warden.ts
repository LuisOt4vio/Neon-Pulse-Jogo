import * as T from "three";
import { Clay, type Bead, type Tone, type V3 } from "./sculpt";
import {
  Frame,
  SOLE,
  Tether,
  chain,
  coil,
  dice,
  drool,
  droop,
  hand,
  knob,
  palm,
  placer,
  rod,
  tube,
  type Beast,
  type Beat,
  type Grasp,
  type Rig,
} from "./beast";

// Warden: o carcereiro da Triagem. Dois metros e meio de pele e osso, com o
// peito aberto feito porta: as costelas abrem para os lados e o coração bate lá
// dentro. É dele que sai a onda. A cabeça está parafusada num aro de tração, os
// afastadores não deixam a boca fechar, e a mão direita arrasta uma corrente com
// um gancho de açougue.

const skin: Tone = { color: 0x524c3b },
  waxen: Tone = { color: 0x5f5844 },
  bruise: Tone = { color: 0x2b2229 },
  meat: Tone = { color: 0x350d09 },
  raw: Tone = { color: 0x4a140d },
  gut: Tone = { color: 0x43170f },
  blood: Tone = { color: 0x200302 },
  bone: Tone = { color: 0x74674d },
  tooth: Tone = { color: 0x86724a },
  nail: Tone = { color: 0x1b1510 },
  pit: Tone = { color: 0x070202 },
  slime: Tone = { color: 0x4d4634, channel: -1, finish: [0.45, 0.07] },
  iron: Tone = { color: 0x2f3436, channel: -1, finish: [0.5, 0.58] },
  steel: Tone = { color: 0x66635a, channel: -1, finish: [0.68, 0.44] },
  rust: Tone = { color: 0x3a1d10, channel: -1, finish: [0.18, 0.88] },
  leather: Tone = { color: 0x1a120c, channel: -4, finish: [0, 0.6] },
  rag: Tone = { color: 0x39352b, channel: -4, finish: [0, 0.95] },
  soaked: Tone = { color: 0x250504, channel: -4, finish: [0, 0.42] },
  amber: Tone = { color: 0xe8b23a, channel: 1 },
  third: Tone = { color: 0xe8b23a, channel: 3 },
  glow: Tone = { color: 0xb8751c, channel: 5 };

const LINKS = 13,
  GAP = 0.125;

export function warden(rig: Rig): Beast {
  const f = new Frame(rig);
  const BODY = 0,
    CHEST = f.joint(BODY, 0, 0.16, -0.1, true),
    LOIN = f.joint(BODY, 0, -0.16, -0.06, true),
    NECK = f.joint(CHEST, 0, 0.62, -0.02, true),
    HEAD = f.adopt(rig.head, BODY, 0, 0.93, 0.27),
    JAW = f.adopt(rig.jaw, HEAD, 0, 0.885, 0.31),
    HEART = f.joint(CHEST, 0.012, 0.31, 0.02);
  const sides = [-1, 1] as const;
  // Costelas presas atrás: abrem como duas folhas de porta.
  const DOOR = sides.map((s) => f.joint(CHEST, s * 0.1, 0.3, -0.2, true));
  const LEG: number[] = [],
    SHIN: number[] = [],
    PAW: number[] = [],
    ARM: number[] = [],
    FORE: number[] = [],
    HAND: number[] = [];
  for (const s of sides) {
    const leg = f.joint(BODY, s * 0.13, -0.3, -0.05),
      shin = f.joint(leg, s * 0.17, -0.9, 0.08),
      paw = f.joint(shin, s * 0.165, -1.515, -0.03);
    LEG.push(leg);
    SHIN.push(shin);
    PAW.push(paw);
    rig.legs.push(f.bones[leg]);
    rig.shins.push(f.bones[shin]);
    rig.paws.push(f.bones[paw]);
    const arm = f.joint(CHEST, s * 0.31, 0.56, -0.06),
      fore = f.joint(arm, s * 0.42, -0.04, -0.1),
      wrist = f.joint(fore, s * 0.43, -0.58, 0.05);
    ARM.push(arm);
    FORE.push(fore);
    HAND.push(wrist);
    rig.arms.push(f.bones[arm]);
    rig.elbows.push(f.bones[fore]);
  }
  // A esquerda fica aberta, com unhas de um palmo; a direita fecha na corrente.
  const open: Grasp = { size: 1.62, bend: [0.18, 0.3, 0.3], long: 1.75, fan: 0.16, nail: 1.5, fat: 0.86, thumb: [0.5, 0.3] },
    shut: Grasp = { size: 1.62, bend: [1.15, 1.35, 0.8], long: 1.3, fan: 0.03, nail: 0.9, fat: 0.95, thumb: [1.25, 0.9] };
  // Palmas viradas para as coxas, polegares para a frente.
  const turn = new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(new T.Vector3(0, 0.2, 1).normalize(), new T.Vector3(0, 1, -0.2).normalize(), new T.Vector3(-1, 0, 0)));
  const place = sides.map((s, i) => {
    const to = placer(f.place(HAND[i]), turn);
    // Espelha a mão direita: o polegar continua para a frente e a palma troca.
    const o = f.place(HAND[i]);
    return s > 0 ? to : (x: number, y: number, z: number): V3 => {
      const p = to(x, y, z);
      return [2 * o[0] - p[0], p[1], p[2]];
    };
  });
  const LEFT = palm(f, HAND[0], place[0], open),
    RIGHT = palm(f, HAND[1], place[1], shut);
  // Onde a corrente passa dentro do punho.
  const hold = place[1](0, -0.125, 0.045);
  const links = Array.from({ length: LINKS }, (_, i) => f.joint(BODY, hold[0], hold[1] - i * GAP, hold[2]));
  const grip = new T.Group();
  grip.position.set(...(sub(hold, f.place(HAND[1])) as [number, number, number]));
  f.bones[HAND[1]].add(grip);
  const tether = new Tether(rig.body, links.map((id) => f.bones[id]), GAP, 0.022, 0.06, 0.46);

  // Tripas saindo do ventre aberto e a pele do tronco arriada na cintura.
  const ropes = ([[-0.05, 0.02, 0.1, 0.33, 0.04], [0.06, 0.0, 0.11, 0.26, 0.036], [0.0, -0.05, 0.12, 0.4, 0.034]] as const).map(([x, y, z, fall, r], i) => {
    const a = f.hang(LOIN, [x, y, z], [0.1, 0.07, 0.09], 1.2 + i * 0.3, i * 1.9, 0.3, 0.1),
      b = f.hang(a, [x + 0.02 - i * 0.02, y - fall, z + 0.05], [0.18, 0.1, 0.15], 1.2 + i * 0.3, i * 1.9 - 0.9, 0.4, 0.16);
    return { a, b, fall, r };
  });
  const skirt = [-0.16, -0.055, 0.06, 0.165].map((x, i) => {
    const y = -0.27 - 0.02 * (i % 2),
      z = 0.115 - Math.abs(x) * 0.35;
    return f.hang(BODY, [x, y, z], [0.07, 0.05, 0.05], 1.05 + i * 0.13, i * 1.3, 0.34, 0.05);
  });
  // O que sobrou do avental: três abas de couro atrás das pernas.
  const coat = [-0.15, 0.0, 0.15].map((x, i) => f.hang(BODY, [x, -0.25, -0.155 + Math.abs(x) * 0.3], [0.12, 0.05, 0.05], 0.95 + i * 0.12, i * 1.7 + 0.6, 0.45, 0.06));
  const keys = f.hang(BODY, [0.12, -0.285, 0.085], [0.14, 0.1, 0.12], 2.1, 0.9, 0.5);
  const tag = f.hang(HEAD, [-0.21, 0.965, 0.25], [0.2, 0.3, 0.2], 1.9, 0.4, 0.3);
  const belt = ([[-0.2, 0.3], [0.21, 1.7]] as const).map(([x, p]) => f.hang(BODY, [x, -0.285, -0.02], [0.1, 0.1, 0.08], 1.35, p, 0.3));

  // Lábio de baixo: a baba nasce no pé dos dentes e cai do queixo.
  const lip = (x: number): V3 => [x, 0.785 - 0.35 * x * x, 0.462 - 2.2 * x * x];
  const wet = drool(
    f,
    HEAD,
    JAW,
    [-0.055, -0.028, 0.012, 0.04, 0.062].map((x) => ({ from: [x, 0.87, 0.452 - 2.4 * x * x] as V3, to: [x * 0.95, 0.812, 0.44 - 2.2 * x * x] as V3 })),
    ([[-0.058, 0.3], [-0.02, 0.42], [0.026, 0.26], [0.062, 0.36]] as const).map(([x, length]) => {
      const p = lip(x);
      return { at: [p[0], p[1] - 0.045, p[2] + 0.004] as V3, run: [[p[0], p[1] + 0.03, p[2] - 0.022], [p[0], p[1] + 0.012, p[2] + 0.002], [p[0], p[1] - 0.018, p[2] + 0.009]] as V3[], out: [0, 0, 1] as V3, length };
    }),
    { slime, blood },
    0.62,
  );

  function carve() {
    const c = new Clay(f.from);
    // ── Tronco ────────────────────────────────────────────────────────────
    c.mass(CHEST, [0, 0.33, -0.09], [0.235, 0.33, 0.155], skin, { k: 0.08 });
    c.limb(CHEST, [[-0.27, 0.56, -0.07, 0.075], [-0.12, 0.62, -0.1, 0.085], [0.12, 0.62, -0.1, 0.085], [0.27, 0.56, -0.07, 0.075]], skin, { k: 0.06, smooth: 3 });
    c.limb(LOIN, [[0, 0.08, -0.1, 0.13], [0, -0.1, -0.09, 0.088], [0, -0.2, -0.06, 0.1]], skin, { k: 0.08, smooth: 3 });
    c.mass(BODY, [0, -0.27, -0.05], [0.165, 0.12, 0.12], skin, { k: 0.06 });
    for (const s of sides) {
      // Bacia furando a pele, clavícula e omoplata.
      c.limb(BODY, [[s * 0.05, -0.2, 0.05, 0.022], [s * 0.135, -0.15, 0.045, 0.028], [s * 0.18, -0.2, -0.05, 0.03]], waxen, { k: 0.04, smooth: 3 });
      c.limb(CHEST, [[s * 0.02, 0.6, 0.05, 0.018], [s * 0.14, 0.635, 0.035, 0.018], [s * 0.3, 0.6, -0.04, 0.03]], waxen, { k: 0.03, smooth: 3 });
      c.limb(CHEST, [[s * 0.09, 0.56, -0.235, 0.022], [s * 0.21, 0.5, -0.22, 0.035], [s * 0.13, 0.28, -0.24, 0.025]], waxen, { k: 0.045, smooth: 3 });
      c.mass(CHEST, [s * 0.295, 0.56, -0.06], [0.082, 0.09, 0.088], skin, { k: 0.05 });
      // Flancos repuxados para trás, com a borda em carne viva.
      c.limb(CHEST, [[s * 0.2, 0.52, 0.03, 0.04], [s * 0.235, 0.32, 0.03, 0.04], [s * 0.2, 0.1, 0.03, 0.036], [s * 0.12, -0.06, 0.04, 0.03]], raw, { k: 0.035, smooth: 3 });
    }
    // O vão do peito, do pescoço ao umbigo.
    c.mass(CHEST, [0, 0.31, 0.1], [0.185, 0.25, 0.19], pit, { k: 0.035, cut: true });
    c.mass(LOIN, [0, -0.01, 0.09], [0.115, 0.14, 0.13], pit, { k: 0.03, cut: true });
    c.mass(CHEST, [0, 0.32, -0.09], [0.15, 0.24, 0.03], blood, { k: 0.03 });
    // Coluna vista por dentro e por fora.
    for (let i = 0; i < 13; i++) {
      const y = 0.6 - i * 0.068,
        id = y > 0.05 ? CHEST : LOIN,
        z = -0.235 + 0.07 * Math.abs((y - 0.3) / 0.5) ** 1.6 + (y < 0 ? 0.03 : 0);
      if (y > -0.05 && y < 0.52) c.mass(id, [0, y, -0.055], [0.034, 0.025, 0.03], bone, { k: 0.014 });
      c.limb(id, [[0, y, z + 0.02, 0.03], [0.004 * ((i % 3) - 1), y - 0.028, z - 0.034, 0.013]], waxen, { k: 0.026 });
    }
    // Pulmões murchos nos cantos.
    for (const s of sides) c.limb(CHEST, [[s * 0.115, 0.45, -0.02, 0.03], [s * 0.125, 0.3, -0.01, 0.045], [s * 0.1, 0.15, -0.01, 0.03]], s > 0 ? gut : bruise, { k: 0.02, smooth: 3 });
    for (let i = 0; i < 11; i++) {
      const a = (i / 11) * Math.PI * 2;
      c.mass(LOIN, [Math.sin(a) * 0.115, 0.0 + Math.cos(a) * 0.12, 0.055 - 0.03 * Math.abs(Math.sin(a))], [0.027, 0.03, 0.03], i % 2 ? raw : meat, { k: 0.028 });
    }
    // Pescoço comprido, só tendão.
    c.limb(NECK, [[0, 0.58, -0.09, 0.1], [0, 0.68, -0.02, 0.066], [0, 0.78, 0.09, 0.06], [0, 0.86, 0.19, 0.068]], skin, { k: 0.05, smooth: 3 });
    for (const s of sides)
      for (let i = 0; i < 3; i++)
        c.limb(NECK, [[s * (0.03 + i * 0.05), 0.6, 0.02 - i * 0.045, 0.014], [s * (0.03 + i * 0.022), 0.72, 0.075 - i * 0.03, 0.0115], [s * (0.045 + i * 0.022), 0.84, 0.2 - i * 0.04, 0.014]], i === 1 ? raw : waxen, { k: 0.018, smooth: 3 });
    c.stain(NECK, [0, 0.72, 0.09], 0.09, blood, 0.85);
    c.stain(CHEST, [0.2, 0.45, -0.18], 0.13, bruise, 0.9);
    c.stain(CHEST, [-0.22, 0.2, -0.12], 0.12, bruise, 0.85);
    c.stain(CHEST, [-0.12, 0.62, 0], 0.1, blood, 0.8);
    c.stain(CHEST, [0.16, 0.08, -0.12], 0.1, blood, 0.85);
    c.stain(BODY, [0, -0.25, 0.07], 0.17, blood, 0.95);
    c.stain(LOIN, [0.05, -0.1, -0.17], 0.1, meat, 0.8);
    c.bake(0.0135, 0.0045, 17, 0.045);

    // ── Costelas: as folhas da porta ──────────────────────────────────────
    sides.forEach((s, n) => {
      for (let i = 0; i < 7; i++) {
        const y = 0.53 - i * 0.068,
          w = 0.2 + 0.055 * Math.sin((i / 6) * 2.6),
          broken = (i === 2 && s > 0) || (i === 5 && s < 0),
          // Nascem na coluna, dão a volta e param no ar: abertas para fora.
          line: Bead[] = [
            [s * 0.05, y + 0.02, -0.2, 0.017],
            [s * w * 0.75, y + 0.005, -0.2, 0.016],
            [s * (w + 0.035), y - 0.03, -0.08, 0.0165],
            [s * (w + 0.06), y - 0.06, 0.07, 0.0155],
            [s * (w + 0.02), y - 0.085, 0.19, 0.0135],
            [s * (w - 0.06), y - 0.1, 0.265, 0.009],
          ];
        c.limb(DOOR[n], broken ? line.slice(0, 4) : line, bone, { k: 0.012, smooth: 4 });
        if (!broken && i % 2 === 0) c.stain(DOOR[n], [s * (w - 0.05), y - 0.1, 0.25], 0.05, blood, 0.95);
        // Pele e músculo ainda grudados entre uma costela e outra.
        if (i < 6) c.limb(DOOR[n], [[s * (w + 0.03), y - 0.03, -0.1, 0.014], [s * (w + 0.026), y - 0.066, -0.075, 0.009], [s * (w + 0.035), y - 0.098, -0.09, 0.014]], i % 2 ? raw : skin, { k: 0.03, smooth: 2 });
        if (i % 3 === 1) c.limb(DOOR[n], [[s * (w + 0.05), y - 0.075, 0.06, 0.01], [s * (w + 0.03), y - 0.15, 0.08, 0.004], [s * (w + 0.035), y - 0.24, 0.075, 0.002]], meat, { k: 0.016, smooth: 3 });
      }
    });
    c.bake(0.0092, 0.0026, 32, 0.03);

    // ── Coração inchado, com artérias esticadas ───────────────────────────
    c.mass(HEART, [0, 0, 0], [0.082, 0.1, 0.074], raw, { k: 0.02, turn: [0.2, 0, 0.35] });
    c.mass(HEART, [0.034, 0.055, 0.02], [0.05, 0.045, 0.045], meat, { k: 0.03 });
    c.mass(HEART, [-0.045, 0.045, 0.012], [0.042, 0.048, 0.044], raw, { k: 0.03 });
    for (const p of [[[0.02, 0.09, 0, 0.02], [0.035, 0.15, -0.03, 0.017], [0.0, 0.2, -0.06, 0.015]], [[-0.03, 0.08, 0, 0.016], [-0.08, 0.13, -0.03, 0.013], [-0.13, 0.17, -0.07, 0.012]], [[0.03, -0.08, 0, 0.012], [0.05, -0.15, -0.03, 0.01], [0.02, -0.23, -0.06, 0.009]]] as Bead[][])
      c.limb(HEART, p, gut, { k: 0.014, smooth: 3 });
    for (let i = 0; i < 6; i++) {
      const a = i * 1.05 + 0.3;
      c.limb(HEART, [[Math.sin(a) * 0.03, 0.06, Math.cos(a) * 0.05 + 0.02, 0.006], [Math.sin(a + 0.5) * 0.075, -0.01, Math.cos(a + 0.5) * 0.068, 0.0055], [Math.sin(a + 0.9) * 0.05, -0.075, Math.cos(a + 0.9) * 0.045, 0.004]], bruise, { k: 0.006, smooth: 3 });
    }
    c.stain(HEART, [0.03, -0.05, 0.06], 0.05, blood, 0.8);
    c.bake(0.0072, 0.0016, 44, 0.02);
    // A brasa da onda, presa atrás dele.
    c.solid(CHEST, knob([0.012, 0.31, -0.045], 0.075, 0.1, 0.02, 14), glow);

    // ── Cabeça ────────────────────────────────────────────────────────────
    skull(c);

    // ── Braços ────────────────────────────────────────────────────────────
    sides.forEach((s, i) => {
      c.limb(ARM[i], [[0, 0, 0, 0.066], [s * 0.05, -0.18, -0.012, 0.05], [s * 0.095, -0.42, -0.034, 0.037], [s * 0.11, -0.6, -0.04, 0.043]], skin, { k: 0.03, smooth: 3 });
      c.limb(ARM[i], [[s * 0.03, -0.1, 0.045, 0.024], [s * 0.075, -0.3, 0.03, 0.03], [s * 0.105, -0.52, -0.005, 0.014]], s > 0 ? raw : waxen, { k: 0.02, smooth: 3 });
      c.mass(FORE[i], [0, 0, -0.012], [0.046, 0.05, 0.05], waxen, { k: 0.02 });
      c.limb(FORE[i], [[0, 0, 0, 0.042], [s * 0.004, -0.16, 0.035, 0.044], [s * 0.008, -0.38, 0.1, 0.029], [s * 0.01, -0.54, 0.15, 0.028]], skin, { k: 0.024, smooth: 3 });
      if (s < 0) {
        // Antebraço esquerdo descarnado: rádio e ulna à mostra.
        c.mass(FORE[i], [0.028, -0.3, 0.095], [0.024, 0.13, 0.03], blood, { k: 0.02, cut: true });
        c.limb(FORE[i], [[0.016, -0.17, 0.055, 0.013], [0.014, -0.3, 0.09, 0.011], [0.006, -0.43, 0.128, 0.013]], bone, { k: 0.01, smooth: 2 });
      } else
        for (const e of [-0.018, 0.02]) c.limb(FORE[i], [[e, -0.1, 0.06, 0.012], [e * 0.8, -0.34, 0.122, 0.009], [e * 0.6, -0.52, 0.168, 0.0085]], waxen, { k: 0.013, smooth: 2 });
      c.stain(ARM[i], [s * 0.08, -0.25, 0.02], 0.09, bruise, 0.9);
      c.stain(FORE[i], [0, -0.05, 0.02], 0.08, blood, 0.8);
      c.stain(FORE[i], [0, -0.5, 0.14], 0.09, blood, 0.9);
    });
    // ── Pernas ────────────────────────────────────────────────────────────
    sides.forEach((s, i) => {
      c.limb(LEG[i], [[0, 0.02, 0, 0.092], [s * 0.015, -0.2, 0.045, 0.07], [s * 0.035, -0.46, 0.105, 0.05], [s * 0.04, -0.6, 0.13, 0.05]], skin, { k: 0.04, smooth: 3 });
      c.limb(LEG[i], [[-s * 0.03, -0.06, 0.055, 0.03], [s * 0.0, -0.3, 0.105, 0.032], [s * 0.03, -0.54, 0.16, 0.018]], s > 0 ? waxen : raw, { k: 0.022, smooth: 3 });
      c.mass(SHIN[i], [0, 0.0, 0.022], [0.05, 0.056, 0.046], bone, { k: 0.022 });
      c.limb(SHIN[i], [[0, 0, 0, 0.046], [0, -0.17, -0.055, 0.05], [0, -0.4, -0.085, 0.03], [0, -0.6, -0.11, 0.032]], skin, { k: 0.03, smooth: 3 });
      c.limb(SHIN[i], [[0, -0.05, 0.034, 0.018], [0, -0.3, -0.03, 0.0155], [0, -0.56, -0.085, 0.016]], waxen, { k: 0.018, smooth: 3 });
      c.stain(LEG[i], [s * 0.04, -0.25, 0.09], 0.12, s > 0 ? blood : meat, 0.85);
      c.stain(LEG[i], [-s * 0.03, -0.05, 0.05], 0.1, blood, 0.9);
      c.stain(SHIN[i], [0, -0.02, 0.05], 0.07, meat, 0.8);
      c.stain(SHIN[i], [0, -0.35, -0.04], 0.1, bruise, 0.85);
      const id = PAW[i];
      c.limb(id, [[0, 0.02, 0, 0.034], [0, SOLE + 0.05, -0.03, 0.036]], skin, { k: 0.026 });
      c.limb(id, [[0, -0.02, 0.01, 0.036], [s * 0.004, SOLE + 0.055, 0.1, 0.033], [s * 0.01, SOLE + 0.03, 0.2, 0.03]], skin, { k: 0.028, smooth: 3 });
      for (let n = 0; n < 5; n++) {
        const x = s * (-0.036 + n * 0.02),
          l = 0.1 - n * 0.011;
        c.limb(id, [[x, SOLE + 0.028, 0.19, 0.0165], [x * 1.25, SOLE + 0.036, 0.19 + l * 0.5, 0.0145], [x * 1.4, SOLE + 0.014, 0.19 + l, 0.012]], n % 2 ? bruise : skin, { k: 0.008, smooth: 2 });
        c.fang(id, [[x * 1.4, SOLE + 0.02, 0.182 + l, 0.0095], [x * 1.5, SOLE + 0.006, 0.225 + l, 0.0015]], nail, 6);
      }
      c.stain(id, [0, SOLE + 0.02, 0.22], 0.09, blood, 0.8);
    });
    c.bake(0.0108, 0.0028, 28, 0.028);

    const tones = { skin, dark: bruise, nail, blood };
    hand(c, LEFT, f.from, place[0], open, tones);
    hand(c, RIGHT, f.from, place[1], shut, tones);
    c.bake(0.0068, 0.0014, 46, 0.014);

    // ── Tripas e pele arriada ─────────────────────────────────────────────
    ropes.forEach(({ a, b, fall, r }, i) => {
      const s = i % 2 ? 1 : -1;
      coil(c, a, [[-s * 0.02, 0.05, -0.05], [s * 0.035, 0.0, 0.03], [-s * 0.03, -fall * 0.45, 0.07], [0.02 - i * 0.02, -fall, 0.05]], r, gut);
      coil(c, b, [[0, 0, 0], [s * 0.05, -0.09, 0.0], [0, -0.19, 0.01], [-s * 0.05, -0.12, 0.03], [-s * 0.055, 0.0, 0.025]], r * 0.92, gut);
      c.limb(b, [[0, -0.2, 0.01, 0.012], [0.004, -0.33, 0.01, 0.003]], blood, { k: 0.01 });
      c.stain(b, [0, -0.14, 0.01], 0.07, blood, 0.75);
    });
    skirt.forEach((id, i) => {
      // Tiras largas de pele, dobradas para fora: por dentro é carne.
      const l = [0.46, 0.34, 0.52, 0.38][i],
        w = 0.055;
      for (let n = -1; n <= 1; n++)
        c.limb(id, [[n * w * 0.7, 0.035, -0.02, 0.018], [n * w * 0.8, -l * 0.3, 0.03 + 0.012 * n, 0.0125], [n * w * 0.62, -l * (0.72 + 0.1 * n), 0.02, 0.0105], [n * w * 0.35 + 0.01, -l * (1 + 0.12 * n), 0.026, 0.005]], n ? skin : raw, { k: 0.034, smooth: 3 });
      c.stain(id, [0, -l * 0.85, 0.02], 0.1, blood, 0.95);
      c.stain(id, [0, -0.02, 0.02], 0.06, meat, 0.9);
    });
    coat.forEach((id, i) => {
      const l = [0.78, 0.62, 0.86][i];
      for (let n = -2; n <= 2; n++)
        c.limb(id, [[n * 0.034, 0.03, 0.01, 0.02], [n * 0.043, -l * 0.35, -0.025 - 0.012 * (n % 2), 0.0165], [n * 0.046, -l * 0.72, -0.05 + 0.014 * (n % 2), 0.0145], [n * 0.044 + 0.01, -l * (1 - 0.07 * Math.abs(n + i - 1)), -0.045, 0.007]], n === 1 - i ? soaked : leather, { k: 0.032, smooth: 3 });
      c.stain(id, [0, -l * 0.95, -0.04], 0.2, soaked, 0.95);
    });
    // Correias cruzadas nas costas, cortando a pele.
    for (const s of sides) {
      c.limb(CHEST, [[s * 0.2, 0.655, 0.0, 0.017], [s * 0.17, 0.62, -0.17, 0.02], [0, 0.36, -0.272, 0.021], [-s * 0.16, 0.08, -0.215, 0.02], [-s * 0.19, -0.05, -0.12, 0.016]], leather, { k: 0.012, smooth: 4 });
      c.limb(CHEST, [[s * 0.2, 0.655, 0.0, 0.016], [s * 0.215, 0.6, 0.07, 0.016], [s * 0.225, 0.46, 0.085, 0.014]], leather, { k: 0.012, smooth: 3 });
    }
    c.bake(0.0112, 0.0026, 28, 0.03);

    // ── Ferros ────────────────────────────────────────────────────────────
    // Afastadores que mantêm o peito aberto.
    for (const [y, tilt] of [[0.45, 0.03], [0.17, -0.02]] as const) {
      c.solid(CHEST, rod([-0.21, y - tilt, 0.055], [0.21, y + tilt, 0.055], 0.0095), steel);
      c.solid(CHEST, rod([-0.05, y - tilt * 0.2, 0.055], [0.06, y + tilt * 0.3, 0.055], 0.0165), iron);
      for (const s of sides) {
        c.solid(CHEST, tube([[s * 0.2, y + s * tilt, 0.055], [s * 0.235, y + s * tilt, 0.05], [s * 0.25, y + s * tilt - 0.02, 0.005], [s * 0.235, y + s * tilt - 0.03, -0.03]], 0.0095, 7), steel);
        c.solid(CHEST, knob([s * 0.2, y + s * tilt, 0.055], 0.017), rust);
      }
    }
    // Cinto de couro com as ferramentas da triagem.
    c.solid(BODY, new T.TorusGeometry(0.165, 0.019, 7, 34).rotateX(Math.PI / 2).scale(1.06, 1.5, 0.82).translate(0, -0.265, -0.05), leather);
    c.solid(BODY, knob([0, -0.265, 0.092], 0.03, 0.026, 0.01), rust);
    // Cutelo e serra de osso.
    c.solid(belt[0], rod([0, 0.02, 0], [0, -0.13, 0.0], 0.015), leather);
    c.solid(belt[0], new T.BoxGeometry(0.006, 0.17, 0.1).translate(0, -0.21, 0.02), steel);
    c.solid(belt[0], new T.BoxGeometry(0.0075, 0.16, 0.014).translate(0, -0.21, 0.068), rust);
    c.solid(belt[1], tube([[0, 0.02, 0], [0, -0.1, 0.0], [0, -0.14, -0.03]], 0.0125), leather);
    c.solid(belt[1], tube([[0, -0.12, -0.03], [0, -0.17, -0.055], [0, -0.38, -0.055], [0, -0.42, -0.02]], 0.007), steel);
    c.solid(belt[1], new T.BoxGeometry(0.003, 0.3, 0.022).translate(0, -0.27, 0.0), steel);
    for (let i = 0; i < 13; i++) c.solid(belt[1], rod([0, -0.13 - i * 0.0225, 0.009], [0, -0.136 - i * 0.0225, 0.023], 0.006, 0.0008, 5), rust);
    // Molho de chaves das celas.
    c.solid(keys, new T.TorusGeometry(0.03, 0.0032, 6, 20).translate(0, -0.03, 0.012), rust);
    for (let i = 0; i < 5; i++) {
      const a = (i - 2) * 0.34,
        l = 0.075 + 0.012 * (i % 3),
        to = (d: number, o = 0): V3 => [Math.sin(a) * (0.03 + d) + Math.cos(a) * o, -0.03 - Math.cos(a) * (0.03 + d), 0.012 + 0.004 * (i % 2)];
      c.solid(keys, rod(to(0), to(l), 0.0036, 0.0036, 6), i % 2 ? steel : rust);
      for (const d of [0.68, 0.9]) c.solid(keys, rod(to(l * d), to(l * d, 0.017), 0.0034, 0.0034, 5), i % 2 ? steel : rust);
    }
    c.solid(CHEST, knob([0, 0.36, -0.292], 0.026, 0.026, 0.01), rust);
    // Coleira de ferro com cadeado: ele também é preso.
    c.solid(NECK, new T.TorusGeometry(0.086, 0.0135, 7, 26).rotateX(Math.PI / 2 - 0.62).translate(0, 0.705, 0.012), iron);
    c.solid(NECK, new T.BoxGeometry(0.044, 0.05, 0.02).translate(0, 0.628, 0.088), rust);
    c.solid(NECK, new T.TorusGeometry(0.015, 0.0042, 6, 14).translate(0, 0.658, 0.088), steel);
    // Etiqueta de triagem pendurada na orelha.
    c.solid(tag, rod([0, 0, 0], [0, -0.06, 0], 0.002, 0.002, 5), rust);
    c.solid(tag, new T.BoxGeometry(0.05, 0.085, 0.003).translate(0, -0.1, 0), rag);
    c.solid(tag, new T.BoxGeometry(0.05, 0.026, 0.0045).translate(0, -0.126, 0), soaked);
    // ── Corrente enrolada no antebraço, passando pelo punho ───────────────
    const turnAround: V3[] = [];
    for (let i = 0; i <= 40; i++) {
      const u = i / 40,
        a = u * Math.PI * 7,
        r = 0.052 - 0.012 * u;
      turnAround.push([0.008 * u + Math.cos(a) * r, -0.2 - 0.32 * u, 0.045 + 0.1 * u + Math.sin(a) * r]);
    }
    for (let i = 0; i < 40; i++) {
      const a = new T.Vector3(...turnAround[i]),
        b = new T.Vector3(...turnAround[i + 1]),
        d = b.clone().sub(a);
      c.solid(
        FORE[1],
        new T.TorusGeometry(0.0165, 0.005, 5, 10)
          .scale(0.72, 1.35, 1)
          .rotateY(i % 2 ? 1.4 : 0.15)
          .applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), d.normalize()))
          .translate(...a.add(b).multiplyScalar(0.5).toArray()),
        i % 7 === 4 ? rust : steel,
      );
    }
    chain(c, links, GAP, 0.0205, steel, rust);
    // O gancho: do tamanho de um antebraço, com o que sobrou do último.
    const HOOK = links[LINKS - 1];
    c.solid(HOOK, rod([0, 0.03, 0], [0, -0.1, 0], 0.016, 0.014), iron);
    c.solid(HOOK, new T.TorusGeometry(0.026, 0.009, 7, 16).rotateY(0.4).translate(0, 0.03, 0), steel);
    c.fang(HOOK, [[0, -0.08, 0, 0.0145], [0.0, -0.17, 0, 0.0155], [0.03, -0.255, 0, 0.016], [0.095, -0.285, 0, 0.0155], [0.15, -0.245, 0, 0.0135], [0.165, -0.17, 0, 0.009], [0.158, -0.115, 0, 0.0014]], steel, 9);
    c.solid(HOOK, rod([0, -0.02, -0.055], [0, -0.02, 0.055], 0.013), leather);
    c.mass(HOOK, [0.12, -0.265, 0], [0.034, 0.03, 0.028], meat, { k: 0.02 });
    c.limb(HOOK, [[0.145, -0.24, 0, 0.021], [0.14, -0.32, 0.01, 0.013], [0.145, -0.4, 0.006, 0.003]], raw, { k: 0.02, smooth: 3 });
    c.limb(HOOK, [[0.09, -0.28, 0.01, 0.018], [0.085, -0.35, 0.014, 0.008], [0.08, -0.38, 0.01, 0.002]], skin, { k: 0.02, smooth: 2 });
    c.stain(HOOK, [0.14, -0.35, 0], 0.05, blood, 0.9);
    c.bake(0.0072, 0.002, 40, 0.02);
    wet.carve(c);
    return c.finish();
  }

  /** Crânio alongado com a pele grampeada, três olhos e a boca escancarada. */
  function skull(c: Clay) {
    c.mass(HEAD, [0, 0.075, -0.02], [0.125, 0.145, 0.15], skin, { k: 0.05 });
    c.mass(HEAD, [0, 0.0, 0.075], [0.092, 0.1, 0.085], skin, { k: 0.05 });
    c.limb(HEAD, [[0, 0.19, 0.06, 0.03], [0, 0.215, -0.04, 0.035], [0, 0.15, -0.15, 0.04]], waxen, { k: 0.05, smooth: 3 });
    for (const s of [-1, 1]) {
      // Sobrancelha caída, maçã do rosto pontuda e bochecha chupada.
      c.limb(HEAD, [[s * 0.012, 0.075, 0.148, 0.018], [s * 0.055, 0.09, 0.138, 0.024], [s * 0.108, 0.055, 0.085, 0.026]], waxen, { k: 0.026, smooth: 3 });
      c.limb(HEAD, [[s * 0.03, -0.012, 0.15, 0.015], [s * 0.075, -0.012, 0.125, 0.025], [s * 0.115, 0.0, 0.05, 0.02]], waxen, { k: 0.024, smooth: 3 });
      c.mass(HEAD, [s * 0.088, -0.055, 0.075], [0.032, 0.045, 0.05], pit, { k: 0.03, cut: true });
      c.mass(HEAD, [s * 0.052, 0.034, 0.158], [0.031, 0.029, 0.052], pit, { k: 0.014, cut: true, turn: [0, s * 0.2, s * 0.25] });
      c.mass(HEAD, [s * 0.012, -0.022, 0.17], [0.0105, 0.022, 0.04], pit, { k: 0.008, cut: true, turn: [0.2, 0, s * 0.3] });
      // Pálpebras repuxadas em volta do buraco.
      for (let i = 0; i < 7; i++) {
        const a = (i / 7) * Math.PI * 2;
        c.limb(HEAD, [[s * 0.052 + Math.sin(a) * 0.031, 0.034 + Math.cos(a) * 0.028, 0.143, 0.0062], [s * 0.052 + Math.sin(a) * 0.052, 0.036 + Math.cos(a) * 0.046, 0.133, 0.0045]], i % 2 ? raw : skin, { k: 0.01 });
      }
      // Músculo da mandíbula, exposto.
      c.limb(HEAD, [[s * 0.112, 0.03, 0.0, 0.024], [s * 0.108, -0.035, 0.025, 0.024], [s * 0.092, -0.09, 0.03, 0.018]], meat, { k: 0.02, smooth: 3 });
      // Lábio de cima arregaçado até a gengiva.
      c.limb(HEAD, [[0, -0.04, 0.17, 0.0135], [s * 0.04, -0.043, 0.158, 0.013], [s * 0.076, -0.055, 0.115, 0.013], [s * 0.086, -0.075, 0.06, 0.014]], raw, { k: 0.014, smooth: 3 });
      // Orelha derretida.
      c.limb(HEAD, [[s * 0.128, 0.04, -0.03, 0.013], [s * 0.142, 0.01, -0.045, 0.014], [s * 0.128, -0.03, -0.03, 0.01]], skin, { k: 0.014, smooth: 3 });
    }
    // O terceiro olho: um furo de broca na testa.
    c.mass(HEAD, [0.0, 0.122, 0.14], [0.026, 0.028, 0.06], pit, { k: 0.01, cut: true });
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      c.mass(HEAD, [Math.sin(a) * 0.031, 0.122 + Math.cos(a) * 0.033, 0.122], [0.009, 0.009, 0.0085], i % 2 ? raw : skin, { k: 0.01 });
    }
    c.mass(HEAD, [0, -0.075, 0.08], [0.066, 0.036, 0.1], pit, { k: 0.014, cut: true });
    c.stain(HEAD, [0.05, 0.03, 0.15], 0.045, blood, 0.8);
    c.stain(HEAD, [-0.055, 0.02, 0.15], 0.04, bruise, 0.9);
    c.stain(HEAD, [0, 0.12, 0.13], 0.055, blood, 0.85);
    c.stain(HEAD, [0.03, 0.07, 0.16], 0.03, blood, 0.8);
    c.stain(HEAD, [-0.09, 0.16, 0.05], 0.06, raw, 0.85);
    c.stain(HEAD, [0.1, 0.12, -0.02], 0.07, bruise, 0.85);
    c.stain(HEAD, [0, -0.03, 0.16], 0.035, meat, 0.85);
    c.stain(HEAD, [0, 0.2, -0.05], 0.08, bone, 0.75);
    c.bake(0.0062, 0.0016, 46, 0.015);
    // ── Mandíbula comprida demais ─────────────────────────────────────────
    for (const s of [-1, 1]) {
      c.limb(JAW, [[s * 0.095, 0.012, -0.03, 0.02], [s * 0.088, -0.06, 0.0, 0.021], [s * 0.066, -0.098, 0.075, 0.019], [s * 0.03, -0.108, 0.128, 0.019], [0, -0.108, 0.137, 0.019]], skin, { k: 0.016, smooth: 3 });
      c.limb(JAW, [[s * 0.07, -0.075, 0.07, 0.0125], [s * 0.046, -0.082, 0.112, 0.0125], [0, -0.084, 0.135, 0.0125]], raw, { k: 0.012, smooth: 3 });
      // Tiras de bochecha ligando as duas arcadas.
      for (let i = 0; i < 3; i++) {
        const z = 0.0 + i * 0.027;
        c.limb(JAW, [[s * (0.09 - i * 0.005), -0.002, z, 0.0045], [s * (0.084 - i * 0.004), -0.066, z + 0.006, 0.0085]], i % 2 ? raw : skin, { k: 0.012 });
        c.limb(HEAD, [[s * (0.09 - i * 0.005), -0.045, z + 0.04, 0.0095], [s * (0.09 - i * 0.004), -0.085, z + 0.042, 0.004]], i % 2 ? skin : raw, { k: 0.012 });
      }
      c.stain(JAW, [s * 0.07, -0.08, 0.05], 0.045, s > 0 ? blood : bone, 0.9);
    }
    c.mass(JAW, [0, -0.128, 0.12], [0.036, 0.034, 0.028], skin, { k: 0.02 });
    c.mass(JAW, [0, -0.098, 0.05], [0.06, 0.014, 0.07], meat, { k: 0.02 });
    c.limb(JAW, [[0, -0.085, 0.01, 0.022], [0.004, -0.07, 0.06, 0.02], [0.012, -0.07, 0.115, 0.013]], gut, { k: 0.01, smooth: 3 });
    c.stain(JAW, [0.01, -0.12, 0.13], 0.04, blood, 0.85);
    c.bake(0.0062, 0.0014, 46, 0.012);
    // Dentes de gente, longos por falta de gengiva.
    const rnd = dice(0x77b3);
    for (const lower of [false, true])
      for (let i = -7; i <= 7; i++) {
        if (rnd() < 0.14) continue;
        const u = i / 7,
          a = u * 1.35,
          x = Math.sin(a) * 0.066,
          z = (lower ? 0.066 : 0.1) + Math.cos(a) * 0.062,
          l = (0.028 + rnd() * 0.02) * (Math.abs(i) === 3 ? 1.4 : 1),
          y = lower ? -0.082 : -0.044 - 0.012 * u * u,
          d = lower ? 1 : -1,
          lean = (rnd() - 0.5) * 0.012;
        c.fang(lower ? JAW : HEAD, [[x, y - d * 0.008, z, 0.0062], [x + lean * 0.4, y + d * l * 0.55, z + 0.002, 0.0062], [x + lean, y + d * l, z, 0.0022]], rnd() < 0.3 ? nail : tooth, 7);
      }
    // Olhos: a brasa fica no fundo do buraco.
    for (const s of [-1, 1]) c.solid(HEAD, knob([s * 0.05, 0.033, 0.122], 0.0205, 0.0205, 0.0205, 16), amber);
    for (const s of [-1, 1]) c.solid(HEAD, knob([s * 0.0495, 0.0325, 0.1415], 0.0052, 0.0062, 0.0026, 10), pit);
    c.solid(HEAD, knob([0, 0.122, 0.105], 0.018, 0.018, 0.018, 14), third);
    c.solid(HEAD, knob([0.002, 0.121, 0.1222], 0.0042, 0.0054, 0.0022, 9), pit);
    // Grampos fechando o couro cabeludo.
    for (let i = 0; i < 8; i++) {
      const u = i / 7,
        y = 0.2 - 0.05 * u * u + 0.012 * Math.sin(u * 3),
        z = 0.085 - 0.2 * u;
      c.solid(HEAD, tube([[-0.05, y - 0.012, z], [-0.05, y + 0.006, z], [-0.02, y + 0.022, z + 0.004], [-0.018, y + 0.004, z + 0.004]], 0.0028, 5, 8), steel);
    }
    // Afastador de boca: dois ganchos puxando os cantos, presos ao aro.
    for (const s of [-1, 1])
      c.solid(HEAD, tube([[s * 0.07, -0.06, 0.112], [s * 0.092, -0.052, 0.13], [s * 0.122, -0.01, 0.11], [s * 0.165, 0.09, 0.07], [s * 0.175, 0.14, 0.06]], 0.0052, 7), steel);
    // Aro de tração: preso por quatro parafusos no osso.
    const ring = (geo: T.BufferGeometry) => geo.rotateX(Math.PI / 2 - 0.16).translate(0, 0.135, -0.015);
    c.solid(HEAD, ring(new T.TorusGeometry(0.205, 0.0125, 8, 40).scale(1, 1.04, 1)), iron);
    c.solid(HEAD, ring(new T.TorusGeometry(0.205, 0.006, 6, 40).scale(1, 1.04, 1).translate(0, 0, -0.016)), rust);
    for (const a of [0.7, 2.35, 3.9, 5.5]) {
      const x = Math.sin(a),
        z = Math.cos(a),
        y = 0.135 + 0.032 * z;
      c.solid(HEAD, rod([x * 0.24, y, z * 0.25 - 0.015], [x * 0.115, y - 0.002, z * 0.125 - 0.015], 0.0075, 0.0045, 7), steel);
      c.solid(HEAD, rod([x * 0.236, y, z * 0.246 - 0.015], [x * 0.254, y, z * 0.264 - 0.015], 0.0165, 0.0165, 6), iron);
      c.solid(HEAD, knob([x * 0.118, y, z * 0.128 - 0.015], 0.013, 0.012, 0.013), blood);
    }
    // Hastes do colete, arrancadas: sobem tortas e terminam em ponta.
    for (const [s, h, lean] of [[-1, 0.3, 0.05], [1, 0.2, -0.03]] as const) {
      c.solid(HEAD, tube([[s * 0.19, -0.06, -0.07], [s * 0.205, 0.14, -0.05], [s * (0.21 + lean), 0.14 + h * 0.6, -0.07], [s * (0.2 + lean * 2.4), 0.14 + h, -0.1]], 0.0088, 7), steel);
      c.solid(HEAD, rod([s * 0.205, 0.11, -0.05], [s * 0.205, 0.165, -0.05], 0.019, 0.019, 8), iron);
    }
  }

  const anchor = new T.Vector3(),
    behind = new T.Vector3(),
    pinned = new T.Vector3(),
    wristL = f.bones[HAND[0]],
    wristR = f.bones[HAND[1]],
    heart = f.bones[HEART],
    chest = f.bones[CHEST],
    neck = f.bones[NECK],
    doors = DOOR.map((id) => f.bones[id]);
  let open2 = 0.2;
  function flex(b: Beat) {
    rig.head.scale.setScalar(1.28);
    const free = b.kill ? 0 : 1;
    neck.rotation.set(rig.head.rotation.x * 0.4 * free, rig.head.rotation.y * 0.5 * free, rig.head.rotation.z * 0.4 * free);
    // Tum-tum: o peito abre junto com o coração antes de cada onda.
    const rate = b.calm ? 0.7 : 1.15 + 0.9 * b.hunt + 1.4 * b.omen,
      beat = (b.t * rate) % 1,
      thump = Math.exp(-(((beat - 0.12) / 0.07) ** 2)) + 0.7 * Math.exp(-(((beat - 0.34) / 0.08) ** 2));
    heart.scale.setScalar(1 + 0.1 * thump + 0.32 * b.omen + 0.12 * b.snap);
    const want = 0.1 + 0.12 * b.hunt + 0.62 * b.omen + 0.3 * b.wind + 0.35 * b.voice - 0.24 * b.snap;
    // Na morte as costelas são a porta da cela: abrem inteiras e trancam.
    if (b.kill) open2 = -0.34 + 1.35 * b.kill.pose.gate;
    else open2 += (want - open2) * (1 - Math.exp(-b.dt * 9));
    doors.forEach((d, i) => {
      d.rotation.y = sides[i] * (open2 + 0.03 * thump + 0.02 * Math.sin(b.t * 1.7 + i));
    });
    const breath = Math.sin(b.t * (1.5 + 1.6 * b.hunt));
    chest.scale.set(1 + 0.018 * breath, 1 + 0.008 * breath, 1 + 0.024 * breath);
    // A mão livre abre na caça e fecha no golpe.
    const k = T.MathUtils.clamp(0.35 + 0.08 * Math.sin(b.t * 1.1) - 0.45 * b.hunt - 0.3 * b.wind + 0.7 * b.snap + (b.kill ? 0.2 : 0), -0.25, 1.1);
    // Mão espelhada: fechar é girar para dentro, em torno do eixo da frente.
    f.bones[LEFT.knuckle].rotation.z = 0.75 * k;
    f.bones[LEFT.tip].rotation.z = 0.95 * k;
    f.bones[LEFT.thumb].rotation.z = 0.4 * k;
    wristL.rotation.x = 0.12 - 0.35 * b.hunt + 0.2 * b.snap;
    wristR.rotation.x = 0.15 * b.drive;
  }
  function settle(b: Beat) {
    droop([f.bones[tag]]);
    const root = rig.body.parent!;
    root.updateWorldMatrix(true, true);
    grip.getWorldPosition(anchor);
    behind.set(0.25, 0, -1).transformDirection(root.matrixWorld);
    behind.y = 0;
    behind.normalize();
    const tool = b.kill?.pose.tool;
    if (tool && tool.w > 0) {
      const { x, z, dx, dz } = b.kill!.stage;
      pinned.set(x - dz * tool.x + dx * tool.z, tool.y, z + dx * tool.x + dz * tool.z);
      tether.update(anchor, b.floor, b.dt, behind, { at: pinned, w: tool.w });
    } else tether.update(anchor, b.floor, b.dt, behind);
  }
  const tipOf = (i: number) => vecAt(f, FORE[i], place[i](0, -0.13, 0.03));
  return {
    carve,
    bones: f.bones,
    spit: wet.spit,
    limbs: {
      left: { joints: [f.bones[ARM[0]], f.bones[FORE[0]]], tip: tipOf(0), bend: new T.Vector3(-1, -0.35, -0.3) },
      right: { joints: [f.bones[ARM[1]], f.bones[FORE[1]]], tip: tipOf(1), bend: new T.Vector3(1, -0.35, -0.3) },
    },
    gaze: new T.Vector3(0, 0.03, 0.16),
    flex,
    settle,
    drag: () => tether.scrape,
  };
}
const sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
/** Um ponto do corpo montado visto do cotovelo. */
const vecAt = (f: Frame, elbow: number, p: V3) =>
  new T.Vector3(...sub(p, f.place(elbow)));
