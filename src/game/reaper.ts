import * as T from "three";
import { Clay, type Bead, type Tone, type V3 } from "./sculpt";
import { flesh, lock, mapped, mouth, skull, type Cranium } from "./cadaver";
import { Crawl } from "./crawl";
import {
  Frame,
  GROUND,
  add,
  coil,
  dice,
  droop,
  hand,
  knob,
  palm,
  placer,
  plate,
  plod,
  rod,
  tube,
  visage,
  type Beast,
  type Beat,
  type Grasp,
  type Rig,
} from "./beast";

// Ceifador: uma afogada costurada pela cintura numa aranha feita de ossos de
// gente. Ainda veste a camisola do hospital, encharcada. O cabelo cai sobre o
// rosto e só deixa ver a boca solta e, bem no fundo de uma órbita, um ponto de
// luz. Em cada punho, uma foice amarrada com arame. A barriga incha com quem ela
// engoliu (rostos e mãos empurram por dentro) e a cauda de vértebras termina numa
// serra circular que nunca para.

const tones = flesh({ skin: 0x4a4b45, pale: 0x57584f, livid: 0x2a2830, rot: 0x30362a, raw: 0x34120f, meat: 0x290b09, gut: 0x45281f, bone: 0x685b45, tongue: 0x2a1519, white: 0x7c786c, tooth: 0x51472f, brown: 0x382b1a }),
  { skin, pale, livid, rot, meat, raw, gut, bile, blood, clot, dry, pit, bone, brown: old, nail, steel, iron, rust, soaked } = tones,
  sac: Tone = { color: 0x35231f, finish: [0, 0.26] },
  thin: Tone = { color: 0x4d3e36, finish: [0, 0.3] },
  gown: Tone = { color: 0x3d3c35, channel: -4, finish: [0, 0.55] },
  grime: Tone = { color: 0x24231d, channel: -4, finish: [0, 0.5] },
  wood: Tone = { color: 0x2a1c10, channel: -4, finish: [0, 0.8] },
  hair: Tone = { color: 0x030303, channel: -4, finish: [0.86, 0.6] },
  femur: Tone = { color: 0x4d412e, finish: [0.3, 0.52] },
  ember: Tone = { color: 0xd6200c, channel: 1 };
/** Em que ângulo da cabeça cada mecha nasce (0 é a testa) e até onde desce. */
const MESH = [
  [-0.5, 0.4],
  [0.74, 0.34],
  [-1.05, 0.52],
  [1.15, 0.5],
  [-1.7, 0.46],
  [1.75, 0.48],
  [-2.45, 0.24],
  [2.5, 0.22],
] as const;
/** Onde o cabelo larga a cabeça e passa a cair solto. */
const strand = (a: number, y: number): V3 => [Math.sin(a) * 0.107, y, Math.cos(a) * (Math.cos(a) < 0 ? 0.162 : 0.137) - 0.02];
/** Da cabeça à dobradiça da mandíbula. */
const HINGE: V3 = [0, 0.0093, 0.0115];

export function reaper(rig: Rig): Beast {
  const f = new Frame(rig),
    H: V3 = [0, 0.44, 0.5];
  const BODY = 0,
    CHEST = f.joint(BODY, 0, -0.12, 0.2, true),
    NECK = f.joint(CHEST, 0, 0.27, 0.32, true),
    HEAD = f.adopt(rig.head, NECK, ...H),
    JAW = f.adopt(rig.jaw, HEAD, ...add(H, HINGE)),
    SAC = f.adopt(rig.tail, BODY, 0, -0.16, -0.3, true),
    TAIL = ([[0, 0.0, -1.06], [0, 0.42, -1.24], [0, 0.84, -1.12], [0, 1.08, -0.74]] as const).reduce<number[]>((ids, [x, y, z]) => [...ids, f.joint(ids.at(-1) ?? SAC, x, y, z)], []),
    SAW = f.joint(TAIL[3], 0, 1.06, -0.36);
  const sides = [-1, 1] as const;
  // ── Seis patas de osso ──────────────────────────────────────────────────
  type Leg = { s: number; n: number; up: number; low: number; foot: number; hip: V3; knee: V3; toe: V3 };
  const legs = sides.flatMap((s) =>
    ([[0.07, 0.62, 0.74, 0.86], [-0.07, 0.76, 1.0, 0.04], [-0.22, 0.64, 0.82, -0.82]] as const).map(([hz, kx, tx, tz], n): Leg => {
      const hip: V3 = [s * 0.15, -0.24, hz],
        knee: V3 = [s * kx, 0.2 - 0.04 * n, hz + (tz - hz) * (n ? 0.4 : 0.24)],
        toe: V3 = [s * tx, GROUND + 0.004, tz],
        up = f.joint(BODY, ...hip),
        low = f.joint(up, ...knee),
        foot = f.joint(low, ...toe);
      return { s, n, up, low, foot, hip, knee, toe };
    }),
  );
  // ── Braços de louva-a-deus com as foices ────────────────────────────────
  const arms = sides.map((s) => {
    const shoulder: V3 = [s * 0.25, 0.18, 0.3],
      elbow: V3 = [s * 0.46, -0.15, 0.43],
      wrist: V3 = [s * 0.4, 0.06, 0.68],
      up = f.joint(CHEST, ...shoulder),
      low = f.joint(up, ...elbow),
      fist = f.joint(low, ...wrist);
    return { s, up, low, fist, shoulder, elbow, wrist };
  });
  const shut: Grasp = { size: 1.42, bend: [1.2, 1.4, 0.9], long: 1.15, fan: 0.02, nail: 0.9, fat: 0.95, thumb: [1.3, 1] };
  // Punho para a frente, polegar para cima, palma para dentro.
  const grips = arms.map(({ s, wrist }) => {
    const y = new T.Vector3(0, -0.45, -0.9).normalize(),
      z = new T.Vector3(-1, 0, 0),
      x = new T.Vector3().crossVectors(y, z),
      to = placer(wrist, new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(x, y, z)));
    return s > 0
      ? to
      : (a: number, b: number, c: number): V3 => {
          const p = to(a, b, c);
          return [2 * wrist[0] - p[0], p[1], p[2]];
        };
  });
  const FISTS = arms.map(({ fist }, i) => palm(f, fist, grips[i], shut));
  const hold = grips.map((to) => to(0, -0.125, 0.045));

  const ropes = ([[-0.08, 0.1, 0.24, 0.026], [0.06, 0.02, 0.32, 0.024], [0.0, -0.12, 0.22, 0.027]] as const).map(([x, z, fall, r], i) => {
    const y = -0.38,
      a = f.hang(BODY, [x, y, z], [0.12, 0.07, 0.11], 1.2 + i * 0.25, i * 1.8, 0.3),
      b = f.hang(a, [x * 1.1, y - fall, z + 0.02], [0.2, 0.1, 0.17], 1.35 + i * 0.25, i * 1.8 - 0.9, 0.4);
    return { a, b, fall, r };
  });
  const cape = [-0.17, -0.06, 0.06, 0.17].map((x, i) => f.hang(CHEST, [x, 0.27, 0.17 + Math.abs(x) * 0.25], [0.1, 0.05, 0.05], 1 + i * 0.13, i * 1.6, 0.35, 0.06));

  const face: Cranium = {
      head: HEAD,
      jaw: JAW,
      at: [0, 0.045, 0],
      hinge: HINGE,
      size: [0.9, 1.02, 0.96],
      tones,
      seed: 0x5e1d,
      eyes: ["dead", "hollow"],
      spark: [undefined, ember],
      gaunt: 0.82,
      chin: 0.03,
      nose: "whole",
      lips: true,
      ears: "stub",
      torn: 1,
      teeth: { long: 1.0, gone: 0.16, bent: 1.2 },
    },
    scalp = mapped(face),
    wet = mouth(f, face, 0.11, [[-0.036, 0.24], [-0.006, 0.4], [0.03, 0.3]]),
    LOCKS = MESH.map(([a], i) => f.hang(HEAD, add(H, scalp.p(...strand(a, 0.07))), [0.05, 0.03, 0.05], 1.1 + 0.08 * i, i * 1.3, Math.cos(a) > 0.2 ? 0.04 : 0.12, Math.cos(a) > 0.2 ? 0.02 : 0.05));

  function carve() {
    const c = new Clay(f.from, true);
    // ── Caixa das costelas, deitada ───────────────────────────────────────
    c.mass(BODY, [0, -0.2, -0.02], [0.15, 0.125, 0.3], livid, { k: 0.06 });
    c.limb(BODY, [[0, -0.09, 0.24, 0.045], [0, -0.06, 0.0, 0.05], [0, -0.1, -0.3, 0.045]], skin, { k: 0.05, smooth: 3 });
    for (let i = 0; i < 9; i++) {
      const z = 0.24 - i * 0.065;
      c.limb(BODY, [[0, -0.045 - 0.05 * Math.abs(z), z, 0.02], [0.005 * ((i % 3) - 1), 0.004 - 0.04 * Math.abs(z), z - 0.018, 0.0085]], i % 4 === 1 ? pale : bone, { k: 0.02 });
      for (const s of sides) c.limb(BODY, [[0, -0.05 - 0.05 * Math.abs(z), z, 0.013], [s * 0.05, -0.066, z - 0.01, 0.0075]], pale, { k: 0.016 });
    }
    for (const s of sides) {
      for (let i = 0; i < 8; i++) {
        const z = 0.24 - i * 0.068,
          w = 0.18 + 0.02 * Math.sin(i * 0.9);
        c.limb(BODY, [[s * 0.03, -0.072, z, 0.0085], [s * w * 0.62, -0.09, z - 0.006, 0.0098], [s * w * 0.95, -0.16, z - 0.012, 0.0095], [s * w * 0.96, -0.25, z - 0.012, 0.009], [s * w * 0.6, -0.33, z, 0.0078], [s * 0.05, -0.345, z + 0.02, 0.0062]], i % 4 === 2 ? old : bone, { k: 0.009, smooth: 4 });
        // Couro que sobrou de uma costela à outra.
        if (i < 7 && i !== 3) c.limb(BODY, [[s * w * 0.8, -0.115, z - 0.01, 0.009], [s * w * 0.84, -0.13, z - 0.045, 0.004], [s * w * 0.8, -0.115, z - 0.078, 0.009]], i % 2 ? raw : skin, { k: 0.014, smooth: 3 });
      }
    }
    c.mass(BODY, [0, -0.36, 0.0], [0.09, 0.085, 0.19], pit, { k: 0.026, cut: true });
    for (let i = 0; i < 8; i++) c.mass(BODY, [Math.sin(i * 0.8) * 0.078, -0.305, Math.cos(i * 0.8) * 0.16], [0.03, 0.026, 0.032], i % 2 ? gut : raw, { k: 0.02 });

    // ── A mulher: só costelas debaixo da camisola ─────────────────────────
    c.mass(CHEST, [0, 0.03, 0.275], [0.143, 0.21, 0.103], skin, { k: 0.05 });
    c.limb(CHEST, [[0, -0.05, 0.255, 0.082], [0, -0.15, 0.222, 0.07], [0, -0.25, 0.17, 0.088]], skin, { k: 0.05, smooth: 3 });
    c.limb(CHEST, [[-0.225, 0.19, 0.29, 0.04], [-0.1, 0.205, 0.275, 0.05], [0.1, 0.205, 0.275, 0.05], [0.225, 0.19, 0.29, 0.04]], skin, { k: 0.045, smooth: 3 });
    const ribs = (s: number, i: number, lift: number, r: number) =>
      [0.3, 0.75, 1.25, 1.8, 2.4].map((a): Bead => {
        const y = 0.115 - i * 0.041 + 0.012 * Math.cos(a) * -1,
          w = Math.sqrt(Math.max(0.1, 1 - ((y - 0.03) / 0.21) ** 2));
        return [s * Math.sin(a) * (0.143 * w + lift), y, 0.275 + Math.cos(a) * (0.103 * w + lift), r];
      });
    for (const s of sides) {
      for (let i = 0; i < 7; i++) {
        c.limb(CHEST, ribs(s, i, -0.002, 0.0088), i % 3 ? pale : skin, { k: 0.012, smooth: 2 });
        if (i < 6) c.limb(CHEST, ribs(s, i + 0.5, 0.007, 0.006), livid, { k: 0.015, cut: true, smooth: 2 });
      }
      c.limb(CHEST, [[s * 0.016, 0.2, 0.36, 0.0095], [s * 0.1, 0.222, 0.352, 0.0098], [s * 0.225, 0.226, 0.298, 0.015]], pale, { k: 0.016, smooth: 3 });
      c.mass(CHEST, [s * 0.248, 0.186, 0.298], [0.043, 0.045, 0.046], skin, { k: 0.034 });
      c.mass(CHEST, [s * 0.225, 0.226, 0.29], [0.02, 0.012, 0.02], pale, { k: 0.016 });
      // Cristas da bacia, onde ela foi emendada na aranha.
      c.limb(CHEST, [[s * 0.05, -0.2, 0.262, 0.011], [s * 0.095, -0.19, 0.215, 0.014], [s * 0.1, -0.215, 0.14, 0.012]], pale, { k: 0.02, smooth: 3 });
    }
    for (let i = 0; i < 15; i++) {
      const a = -2.7 + (i / 14) * 5.4;
      c.limb(CHEST, [[Math.sin(a) * 0.098, -0.225, 0.18 + Math.cos(a) * 0.092, 0.0085], [Math.sin(a) * 0.118, -0.255, 0.165 + Math.cos(a) * 0.1, 0.0115], [Math.sin(a) * 0.13, -0.3, 0.15 + Math.cos(a) * 0.1, 0.006]], i % 3 === 1 ? raw : i % 3 ? skin : gut, { k: 0.012 });
    }
    c.mass(CHEST, [0.012, -0.12, 0.31], [0.036, 0.056, 0.045], pit, { k: 0.014, cut: true });
    for (let i = 0; i < 5; i++) c.mass(CHEST, [0.012 + 0.016 * Math.sin(i * 2.3), -0.085 - i * 0.018, 0.275], [0.02, 0.016, 0.02], i % 2 ? gut : raw, { k: 0.01 });
    for (let i = 0; i < 9; i++) c.limb(CHEST, [[0, 0.21 - i * 0.05, 0.178 - 0.0035 * i, 0.0165], [0.002 * ((i % 3) - 1), 0.195 - i * 0.05, 0.152 - 0.0035 * i, 0.0085]], i === 3 || i === 6 ? bone : pale, { k: 0.016 });
    // Pescoço: traqueia, dois tendões e as vértebras.
    c.limb(NECK, [[0, 0.2, 0.275, 0.05], [0, 0.32, 0.358, 0.038], [0, 0.41, 0.45, 0.044]], skin, { k: 0.032, smooth: 3 });
    c.limb(NECK, [[0, 0.215, 0.345, 0.014], [0, 0.3, 0.39, 0.0135], [0, 0.36, 0.446, 0.013]], livid, { k: 0.012, smooth: 3 });
    for (const s of sides) {
      c.limb(NECK, [[s * 0.018, 0.21, 0.355, 0.0095], [s * 0.034, 0.31, 0.388, 0.0092], [s * 0.056, 0.41, 0.44, 0.011]], pale, { k: 0.011, smooth: 3 });
      c.limb(NECK, [[s * 0.09, 0.22, 0.285, 0.013], [s * 0.045, 0.3, 0.34, 0.011], [s * 0.042, 0.42, 0.41, 0.012]], skin, { k: 0.016, smooth: 3 });
    }
    for (let i = 0; i < 5; i++) c.limb(NECK, [[0, 0.24 + i * 0.04, 0.262 + i * 0.03, 0.014], [0, 0.254 + i * 0.04, 0.236 + i * 0.03, 0.0075]], pale, { k: 0.014 });
    for (const [id, x, y, z, r, tone, w] of [
      [CHEST, 0, -0.12, 0.32, 0.1, clot, 0.85],
      [CHEST, 0.12, 0.0, 0.32, 0.06, livid, 0.8],
      [CHEST, -0.12, -0.05, 0.3, 0.06, rot, 0.8],
      [CHEST, 0.23, 0.18, 0.33, 0.06, livid, 0.7],
      [CHEST, 0, -0.25, 0.2, 0.12, clot, 0.85],
      [NECK, 0.03, 0.31, 0.4, 0.05, livid, 0.85],
      [BODY, 0, -0.3, 0.05, 0.2, blood, 0.8],
      [BODY, 0.1, -0.08, -0.15, 0.1, rot, 0.75],
      [BODY, -0.1, -0.08, 0.1, 0.09, meat, 0.75],
    ] as const) c.stain(id, [x, y, z], r, tone, w);
    c.bake(0.0092, 0.0008, 28, 0.026);
    // Camisola colada no corpo, em farrapos da costela para baixo.
    c.mass(CHEST, [0, 0.092, 0.279], [0.151, 0.098, 0.111], gown, { k: 0.02 });
    for (const s of sides) c.limb(CHEST, [[s * 0.085, 0.15, 0.36, 0.017], [s * 0.115, 0.232, 0.33, 0.0145], [s * 0.115, 0.236, 0.262, 0.0145], [s * 0.095, 0.16, 0.19, 0.017]], gown, { k: 0.014, smooth: 3 });
    const tear = dice(0x44b1);
    for (let i = 0; i < 22; i++) {
      const a = (i / 22) * Math.PI * 2,
        l = 0.05 + 0.13 * tear() ** 1.6,
        sx = Math.sin(a),
        sz = Math.cos(a);
      c.limb(CHEST, [[sx * 0.143, 0.05, 0.278 + sz * 0.105, 0.013], [sx * 0.15, 0.02, 0.276 + sz * 0.111, 0.0098], [sx * (0.148 - l * 0.16), 0.02 - l * 0.6, 0.272 + sz * 0.112 - l * 0.12, 0.0075], [sx * (0.146 - l * 0.24), 0.02 - l, 0.268 + sz * 0.112 - l * 0.22, 0.0028]], i % 4 === 1 ? soaked : i % 3 ? gown : grime, { k: 0.013, smooth: 2 });
    }
    for (let i = 0; i < 9; i++) {
      // Pregas do pano molhado.
      const x = -0.11 + i * 0.0275;
      c.limb(CHEST, [[x * 0.8, 0.165, 0.372 - 6 * x * x * 0.5, 0.0022], [x, 0.09, 0.39 - 3.2 * x * x, 0.0036], [x * 1.05, 0.03, 0.39 - 3.4 * x * x, 0.0026]], grime, { k: 0.008, cut: true, smooth: 2 });
    }
    c.stain(CHEST, [0.03, 0.06, 0.39], 0.07, soaked, 0.9);
    c.stain(CHEST, [-0.1, 0.12, 0.36], 0.05, grime, 0.8);
    c.stain(CHEST, [0, 0.12, 0.17], 0.09, grime, 0.8);
    c.bake(0.0078, 0.0011, 44, 0.016);

    belly(c);
    head(c);

    // ── Patas: fêmur com carne, canela afiada ─────────────────────────────
    legs.forEach(({ s, n, up, low, hip, knee, toe }) => {
      const u: V3 = [knee[0] - hip[0], knee[1] - hip[1], knee[2] - hip[2]],
        d: V3 = [toe[0] - knee[0], toe[1] - knee[1], toe[2] - knee[2]],
        on = (v: V3, k: number, r: number, x = 0, y = 0, z = 0): Bead => [v[0] * k + x, v[1] * k + y, v[2] * k + z, r];
      // Coxa de gente que acaba no meio: dali em diante é osso.
      c.mass(up, [0, 0, 0], [0.056, 0.056, 0.056], livid, { k: 0.03 });
      c.limb(up, [on(u, 0, 0.022), on(u, 0.5, 0.0175), on(u, 0.9, 0.0205), on(u, 1, 0.026)], femur, { k: 0.016, smooth: 4 });
      c.limb(up, [on(u, 0, 0.045), on(u, 0.24, 0.041), on(u, 0.46, 0.028), on(u, 0.6, 0.017)], n === 1 ? pale : skin, { k: 0.02, smooth: 3 });
      for (let i = 0; i < 5; i++) {
        const a = i * 1.26 + n,
          x = Math.cos(a) * 0.5 * s,
          z = Math.sin(a);
        c.limb(up, [on(u, 0.05, 0.014, x * 0.03, 0, z * 0.033), on(u, 0.34, 0.016, x * 0.034, 0, z * 0.031), on(u, 0.62 + 0.05 * (i % 3), 0.0068, x * 0.022, 0, z * 0.019), on(u, 0.96, 0.0045, x * 0.026, 0, z * 0.022)], i % 3 === 0 ? raw : i % 3 === 1 ? meat : skin, { k: 0.008, smooth: 3 });
      }
      // Joelho: os dois côndilos e a rótula pendurada no tendão.
      for (const e of [-1, 1]) c.mass(up, on(u, 1, 0, 0, 0, e * 0.018).slice(0, 3) as unknown as V3, [0.023, 0.026, 0.021], femur, { k: 0.012 });
      c.mass(low, [s * 0.026, 0.012, 0], [0.013, 0.021, 0.017], old, { k: 0.01 });
      // Tíbia e fíbula: duas hastes que só se encontram embaixo.
      c.mass(low, [0, -0.012, 0], [0.027, 0.02, 0.031], femur, { k: 0.014 });
      c.limb(low, [on(d, 0.01, 0.026), on(d, 0.1, 0.0185, s * 0.006), on(d, 0.4, 0.0145, s * 0.014), on(d, 0.75, 0.0125, s * 0.007), on(d, 0.9, 0.0115), on(d, 0.995, 0.0032)], n === 1 ? old : femur, { k: 0.012, smooth: 4 });
      c.limb(low, [on(d, 0.03, 0.0125, -s * 0.016, 0, -0.022), on(d, 0.2, 0.0068, -s * 0.024, 0, -0.026), on(d, 0.5, 0.0062, -s * 0.018, 0, -0.022), on(d, 0.78, 0.0072, -s * 0.004, 0, -0.01)], femur, { k: 0.008, smooth: 4 });
      c.limb(low, [on(d, 0.0, 0.0085, s * 0.03), on(d, 0.12, 0.0062, s * 0.028), on(d, 0.26, 0.0045, s * 0.018)], raw, { k: 0.008, smooth: 3 });
      for (let i = 0; i < 4; i++) c.limb(low, [on(d, 0.03, 0.0105, -s * 0.01 * i, 0, 0.016 - i * 0.014), on(d, 0.13 + 0.02 * i, 0.0125, -s * 0.012 * i, 0, 0.014 - i * 0.014), on(d, 0.3 + 0.05 * ((i * 7 + n) % 3), 0.0032, -s * 0.004 * i, 0, 0.006 - i * 0.01)], i % 2 ? raw : skin, { k: 0.009, smooth: 3 });
      // Ponta quebrada em lasca.
      c.limb(low, [on(d, 0.86, 0.0085, s * 0.006, 0, 0.004), on(d, 0.95, 0.0022, s * 0.016, 0, 0.012)], bone, { k: 0.006 });
      c.stain(low, on(d, 0.94, 0).slice(0, 3) as unknown as V3, 0.15, dry, 0.95);
      c.stain(low, on(d, 0.5, 0).slice(0, 3) as unknown as V3, 0.09, old, 0.85);
      for (let i = 0; i < 4; i++) c.stain(low, on(d, 0.12 + i * 0.2 + 0.05 * Math.sin(i * 3 + n * 2 + s), 0).slice(0, 3) as unknown as V3, 0.05 + 0.02 * (i % 2), [clot, rot, old, dry][(i + n) % 4], 0.75);
      c.stain(up, on(u, 0.6, 0).slice(0, 3) as unknown as V3, 0.07, clot, 0.85);
      c.stain(up, on(u, 0.2, 0).slice(0, 3) as unknown as V3, 0.06, n === 2 ? rot : livid, 0.75);
    });
    // ── Braços ────────────────────────────────────────────────────────────
    arms.forEach(({ up, low, shoulder, elbow, wrist }) => {
      const u: V3 = [elbow[0] - shoulder[0], elbow[1] - shoulder[1], elbow[2] - shoulder[2]],
        d: V3 = [wrist[0] - elbow[0], wrist[1] - elbow[1], wrist[2] - elbow[2]],
        on = (v: V3, k: number, r: number, x = 0, y = 0, z = 0): Bead => [v[0] * k + x, v[1] * k + y, v[2] * k + z, r];
      c.limb(up, [on(u, 0, 0.036), on(u, 0.35, 0.029), on(u, 0.75, 0.0215), on(u, 1, 0.0245)], skin, { k: 0.026, smooth: 4 });
      for (const [x, z, tone] of [[0, 0.02, 0], [0.012, -0.018, 1]] as const) c.limb(up, [on(u, 0.05, 0.015, x, 0, z), on(u, 0.42, 0.0185, x, 0, z), on(u, 0.92, 0.0085, x * 0.7, 0, z * 0.8)], tone ? pale : skin, { k: 0.012, smooth: 3 });
      c.limb(low, [on(d, 0, 0.0235), on(d, 0.22, 0.0245), on(d, 0.62, 0.0165), on(d, 1, 0.0195)], skin, { k: 0.02, smooth: 4 });
      for (const [x, y, tone] of [[0.012, 0.012, 0], [-0.013, 0.006, 1], [0.002, -0.015, 1]] as const) c.limb(low, [on(d, 0.05, 0.0098, x, y), on(d, 0.4, 0.0088, x * 0.9, y * 0.9), on(d, 0.96, 0.005, x * 0.8, y * 0.8)], tone ? pale : livid, { k: 0.007, smooth: 3 });
      c.limb(low, [[0, 0, 0, 0.022], [-d[0] * 0.09, -d[1] * 0.09 - 0.014, -d[2] * 0.09 - 0.014, 0.01]], pale, { k: 0.014 });
      c.stain(low, on(d, 0.85, 0).slice(0, 3) as unknown as V3, 0.08, clot, 0.9);
      c.stain(low, on(d, 0.25, 0).slice(0, 3) as unknown as V3, 0.05, livid, 0.8);
      c.stain(up, on(u, 0.6, 0).slice(0, 3) as unknown as V3, 0.06, rot, 0.7);
    });
    c.bake(0.0086, 0.0008, 34, 0.018);
    arms.forEach((_, i) => hand(c, FISTS[i], f.from, grips[i], shut, { skin, dark: livid, nail, blood: dry }));
    c.bake(0.006, 0.0005, 46, 0.012);

    // ── Cauda de vértebras ────────────────────────────────────────────────
    const chain: { id: number; a: V3; b: V3 }[] = [
      { id: SAC, a: [0, -0.02, -0.9], b: f.place(TAIL[0]) },
      ...TAIL.map((id, i) => ({ id, a: f.place(id), b: i < 3 ? f.place(TAIL[i + 1]) : f.place(SAW) })),
    ];
    chain.forEach(({ id, a, b }, j) => {
      const o = f.from[id],
        n = 5;
      for (let i = 0; i < n; i++) {
        const at = (k: number, up = 0): V3 => [a[0] + (b[0] - a[0]) * k - o[0], a[1] + (b[1] - a[1]) * k - o[1] + up, a[2] + (b[2] - a[2]) * k - o[2]],
          dir = new T.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize(),
          // Espinhos para fora da curva.
          out = new T.Vector3(0, -dir.z, dir.y).multiplyScalar(-1),
          r = (0.046 - 0.004 * j) * (1 - 0.03 * i),
          p = at((i + 0.5) / n);
        c.mass(id, p, [r, r * 0.95, r * 0.95], i % 2 ? bone : old, { k: 0.014 });
        c.limb(id, [[p[0], p[1], p[2], r * 0.5], [p[0], p[1] - out.y * r * 1.7, p[2] - out.z * r * 1.7, 0.0055]], bone, { k: 0.012 });
        for (const s of sides) c.limb(id, [[p[0], p[1], p[2], r * 0.42], [s * r * 1.9, p[1] + out.y * 0.01, p[2] + out.z * 0.01, 0.006]], bone, { k: 0.012 });
      }
      const line = (dx: number, w: number): Bead[] => [0, 0.33, 0.66, 1].map((k) => [a[0] + (b[0] - a[0]) * k - o[0] + dx, a[1] + (b[1] - a[1]) * k - o[1], a[2] + (b[2] - a[2]) * k - o[2], w * (1 - 0.06 * j)]);
      c.limb(id, line(0.021, 0.0105), j % 2 ? raw : skin, { k: 0.011 });
      c.limb(id, line(-0.021, 0.0115), meat, { k: 0.011 });
    });
    c.bake(0.0105, 0.0009, 34, 0.018);

    // ── Tripas e o manto do saco ──────────────────────────────────────────
    ropes.forEach(({ a, b, fall, r }, i) => {
      const s = i % 2 ? 1 : -1;
      coil(c, a, [[-s * 0.02, 0.09, -0.02], [s * 0.035, 0.0, 0.03], [-s * 0.03, -fall * 0.45, 0.045], [0, -fall, 0.02]], r, gut);
      coil(c, b, [[0, 0, 0], [s * 0.05, -0.09, 0.0], [0, -0.18, 0.01], [-s * 0.05, -0.11, 0.03], [-s * 0.05, 0.0, 0.025]], r * 0.92, gut);
      c.limb(b, [[0, -0.19, 0.01, 0.009], [0.004, -0.31, 0.01, 0.002]], blood, { k: 0.01 });
      c.stain(a, [0, -fall * 0.4, 0.02], 0.06, bile, 0.8);
      c.stain(b, [0, -0.12, 0.01], 0.07, blood, 0.75);
    });
    cape.forEach((id, i) => {
      const l = [0.42, 0.58, 0.5, 0.36][i];
      for (let n = -1; n <= 1; n++)
        c.limb(id, [[n * 0.034, 0.03, 0.02, 0.022], [n * 0.044, -l * 0.35, -0.07 + 0.012 * n, 0.0165], [n * 0.042, -l * 0.72, -0.13 - 0.014 * n, 0.013], [n * 0.034 + 0.01, -l * (1 - 0.1 * Math.abs(n + i - 2)), -0.15, 0.005]], n === (i % 3) - 1 ? soaked : gown, { k: 0.03, smooth: 3 });
      c.stain(id, [0, -l * 0.95, -0.14], 0.13, soaked, 0.95);
    });
    c.bake(0.0098, 0.0011, 34, 0.022);
    blades(c);
    wet.carve(c);
    return c.finish();
  }

  function belly(c: Clay) {
    c.limb(SAC, [[0, -0.17, -0.28, 0.1], [0, -0.14, -0.42, 0.13], [0, -0.1, -0.56, 0.2]], sac, { k: 0.08, smooth: 2 });
    c.mass(SAC, [0, -0.08, -0.72], [0.31, 0.29, 0.38], sac, { k: 0.08 });
    c.mass(SAC, [0.05, -0.17, -0.82], [0.25, 0.23, 0.27], sac, { k: 0.1 });
    const rnd = dice(0x6a3d);
    // Veias grossas por cima.
    for (let i = 0; i < 13; i++) {
      const a = (i / 13) * Math.PI * 2,
        line: Bead[] = [];
      for (let n = 0; n <= 5; n++) {
        const b = 0.35 + n * 0.42,
          w = a + 0.22 * Math.sin(n * 1.7 + i * 2);
        line.push([Math.cos(w) * Math.sin(b) * 0.312, -0.08 + Math.sin(w) * Math.sin(b) * 0.292, -0.72 + Math.cos(b) * 0.382, 0.0088 - 0.001 * n + 0.003 * rnd()]);
      }
      c.limb(SAC, line, i % 3 ? livid : meat, { k: 0.012, smooth: 3 });
    }
    visage(c, SAC, [0.262, 0.04, -0.6], [1, 0.3, 0.3], 1.3, { skin: thin, hollow: pit, blood }, -0.15, 0.028);
    visage(c, SAC, [-0.258, 0.05, -0.7], [-1, 0.35, 0.15], 1.35, { skin: thin, hollow: pit, blood }, 0.2, 0.028);
    visage(c, SAC, [0.05, 0.14, -0.86], [0.2, 0.9, -0.6], 1.2, { skin: thin, hollow: pit, blood }, 2.7, 0.028);
    visage(c, SAC, [-0.14, -0.2, -0.98], [-0.5, -0.3, -1], 1.15, { skin: thin, hollow: pit, blood }, 0.3, 0.028);
    // Mãos que empurram de dentro para fora.
    for (const [x, y, z, ox, oy, oz] of [[0.29, -0.12, -0.84, 1, -0.1, -0.3], [-0.28, -0.16, -0.56, -1, -0.15, 0.4], [0.14, 0.18, -0.68, 0.4, 1, 0.1]] as const) {
      const out = new T.Vector3(ox, oy, oz).normalize(),
        side = new T.Vector3().crossVectors(out, new T.Vector3(0, 1, 0.3)).normalize(),
        up = new T.Vector3().crossVectors(side, out);
      const at = (s: number, u: number, o: number, r: number): Bead => [x + side.x * s + up.x * u + out.x * o, y + side.y * s + up.y * u + out.y * o, z + side.z * s + up.z * u + out.z * o, r];
      c.limb(SAC, [at(0, -0.04, -0.02, 0.05), at(0, 0.01, 0.012, 0.045)], sac, { k: 0.04 });
      for (let i = 0; i < 5; i++) {
        const a = (i - 2) * 0.36;
        c.limb(SAC, [at(Math.sin(a) * 0.045, Math.cos(a) * 0.045, 0.02, 0.017), at(Math.sin(a) * 0.09, Math.cos(a) * 0.09 - (i ? 0 : 0.02), 0.035, 0.0145), at(Math.sin(a) * 0.125, Math.cos(a) * 0.125 - (i ? 0 : 0.03), 0.022, 0.012)], sac, { k: 0.016, smooth: 2 });
      }
    }
    // Rasgo embaixo, costurado com arame.
    c.limb(SAC, [[0.03, -0.38, -0.55, 0.035], [0.04, -0.42, -0.75, 0.05], [0.05, -0.36, -0.98, 0.03]], pit, { k: 0.03, cut: true, smooth: 2 });
    for (let i = 0; i < 7; i++) c.mass(SAC, [0.04 + 0.03 * Math.sin(i * 2), -0.35, -0.56 - i * 0.062], [0.036, 0.03, 0.036], i % 2 ? gut : raw, { k: 0.02 });
    for (const [x, y, z, r, tone] of [[0.12, 0.2, -0.45, 0.08, blood], [-0.2, -0.2, -0.85, 0.12, livid], [0, 0.22, -0.5, 0.09, meat], [0.1, -0.3, -0.9, 0.17, blood], [0.12, 0.0, -1.05, 0.1, livid], [-0.1, 0.1, -0.95, 0.1, rot]] as const) c.stain(SAC, [x, y, z], r, tone, 0.75);
    c.bake(0.0088, 0.0009, 30, 0.034);
    for (let i = 0; i < 8; i++) {
      const z = -0.53 - i * 0.058;
      c.solid(SAC, tube([[-0.035, -0.375 - 0.01 * Math.sin(i), z], [0.0, -0.408, z + 0.008], [0.08, -0.405, z - 0.006], [0.115, -0.365, z + 0.004]], 0.0038, 5, 10), rust);
    }
  }

  function head(c: Clay) {
    skull(c, face);
    const { p } = scalp,
      wild = dice(0x3e77);
    // Repartido no meio, colado no crânio até a altura dos olhos.
    for (let i = 0; i < 52; i++) {
      const a = -3.1 + (i / 51) * 6.2;
      if (Math.abs(a) < 0.3) continue;
      const [x, , z] = strand(a, 0);
      lock(c, HEAD, [p(0.007 * Math.sign(a), 0.19 - 0.02 * Math.max(0, -z * 4), 0.02 + z * 0.42), p(x * 0.56, 0.176, 0.004 + z * 0.62), p(x * 0.88, 0.138, -0.004 + z * 0.88), p(x * 1.0, 0.09, z), p(x * 1.03, 0.045, z)], hair, 400 + i, { n: 14, wide: 0.0135, thin: 0.0015, tip: 0.95 });
      if (i % 2) lock(c, HEAD, [p(x * 0.05, 0.191, -0.045 + z * 0.1), p(x * 0.4, 0.187, -0.03 + z * 0.45), p(x * 0.78, 0.155, -0.01 + z * 0.8), p(x * 0.99, 0.1, z)], hair, 470 + i, { n: 14, wide: 0.0145, thin: 0.0016, tip: 0.95 });
    }
    MESH.forEach(([a, l], n) => {
      const o = strand(a, 0.07),
        front = Math.cos(a) > 0.2;
      for (let i = 0; i < 6; i++) {
        const b = a + (i / 5 - 0.5) * 0.52,
          q = strand(b, 0.1),
          e = l * (0.7 + 0.36 * wild()),
          x = (q[0] - o[0]) * 0.9,
          z = (q[2] - o[2]) * 0.96,
          bend = (wild() - 0.5) * 0.05;
        lock(c, LOCKS[n], [[x, 0.032, z], [x + Math.sin(b) * 0.006, -0.06, z + (front ? 0.012 : -0.004)], [x * 0.8 + bend, -e * 0.55, z * 0.8 + (front ? 0.014 : -0.012)], [x * 0.35 - bend * 0.5, -e, z * 0.4 + (front ? 0.004 : -0.02)]], hair, 600 + n * 10 + i, { n: 14, wide: 0.0135, thin: 0.0012, tip: 0.3 });
      }
    });
    // Fios colados no rosto molhado.
    for (const line of [[[0.012, 0.158, 0.075], [0.026, 0.1, 0.116], [0.03, 0.02, 0.112], [0.022, -0.05, 0.132], [0.03, -0.12, 0.13]], [[-0.012, 0.158, 0.075], [-0.034, 0.1, 0.112], [-0.052, 0.03, 0.1], [-0.056, -0.05, 0.1], [-0.05, -0.15, 0.102]], [[-0.008, 0.16, 0.072], [-0.012, 0.1, 0.12], [-0.02, 0.03, 0.12], [-0.03, -0.04, 0.118], [-0.024, -0.12, 0.128]]] as V3[][]) lock(c, HEAD, line.map(([x, y, z]) => p(x, y, z)), hair, 800 + Math.round(line[1][0] * 1000), { n: 6, wide: 0.005, thin: 0.001, tip: 0.5 });
  }

  /** Foices, serra e arame. */
  function blades(c: Clay) {
    arms.forEach(({ s, fist, low, elbow, wrist }, i) => {
      const o = f.place(fist),
        h = hold[i],
        at = (p: V3): V3 => [h[0] - o[0] + p[0], h[1] - o[1] + p[1], h[2] - o[2] + p[2]],
        // Cabo cruzando o punho, inclinado para a frente.
        lean = new T.Vector3(0, 0.9, -0.45).normalize(),
        on = (k: number, z = 0): V3 => at([0, lean.y * k, lean.z * k + z]);
      c.solid(fist, rod(on(-0.2), on(0.19), 0.0165, 0.0155, 9), wood);
      c.solid(fist, rod(on(0.14), on(0.215), 0.0245, 0.0225, 9), rust);
      c.solid(fist, rod(on(-0.215), on(-0.19), 0.021, 0.021, 9), iron);
      // Lâmina: sai do alto do cabo, avança e desce até a ponta.
      const spine = new T.CatmullRomCurve3([[0, 0.18, -0.1], [0, 0.235, 0.06], [0, 0.215, 0.28], [0, 0.09, 0.5], [0, -0.13, 0.66], [0, -0.3, 0.7]].map(([x, y, z]) => new T.Vector3(x, y, z))),
        steps = 22,
        shape = (inner: number, outer: number) => {
          const a: [number, number][] = [],
            b: [number, number][] = [];
          for (let n = 0; n <= steps; n++) {
            const u = n / steps,
              p = spine.getPointAt(u),
              t = spine.getTangentAt(u),
              w = 0.082 * (1 - u) ** 0.55 * Math.min(1, 0.45 + u * 5) + 0.002;
            a.push([p.z + t.y * w * outer, p.y - t.z * w * outer * -1]);
            b.push([p.z + t.y * w * inner, p.y + t.z * w * inner]);
          }
          return [...a, ...b.reverse()];
        };
      // plate() trabalha em XY: aqui X é a frente dele.
      const put = (geo: T.BufferGeometry, tone: Tone) => c.solid(fist, geo.rotateY(-Math.PI / 2).translate(...(at([0, 0, 0]) as [number, number, number])), tone);
      put(plate(shape(-0.62, 0.42), 0.0085, 0.0024), rust);
      put(plate(shape(-1, -0.55), 0.0045, 0.0014), steel);
      put(plate(shape(0.36, 0.5), 0.0125, 0.003), iron);
      // Arame prendendo o cabo ao antebraço: não tem como largar.
      const wire: V3[] = [];
      for (let n = 0; n <= 60; n++) {
        const u = n / 60,
          a = u * Math.PI * 12,
          k = 0.62 + 0.36 * u,
          r = 0.03 - 0.005 * u;
        wire.push([(wrist[0] - elbow[0]) * k + Math.cos(a) * r, (wrist[1] - elbow[1]) * k + Math.sin(a) * r * 0.8, (wrist[2] - elbow[2]) * k - Math.sin(a) * r * 0.5]);
      }
      c.solid(low, tube(wire, 0.0042, 5, 110), rust);
      // Restos no fio.
      for (const [k, l] of [[0.35, 0.1], [0.6, 0.15], [0.8, 0.07]] as const) {
        const p = at(spine.getPointAt(k).toArray());
        c.limb(fist, [[p[0], p[1] - 0.045 * (1 - k), p[2], 0.0105], [p[0] + s * 0.004, p[1] - 0.05 - l * 0.35, p[2], 0.0052], [p[0], p[1] - 0.05 - l * 0.8, p[2], 0.0016]], k === 0.6 ? raw : blood, { k: 0.01, smooth: 2 });
      }
    });
    c.bake(0.0075, 0.0008, 44, 0.016);
    // Serra circular: disco dentado no fim da cauda, com motor de britadeira.
    const teeth: [number, number][] = [],
      N = 26;
    for (let i = 0; i < N; i++) {
      const a = (i / N) * Math.PI * 2,
        b = ((i + 0.78) / N) * Math.PI * 2;
      teeth.push([Math.cos(a) * 0.168, Math.sin(a) * 0.168], [Math.cos(b) * 0.2, Math.sin(b) * 0.2]);
    }
    c.solid(SAW, plate(teeth, 0.006, 0.0016), steel);
    c.solid(SAW, new T.CylinderGeometry(0.11, 0.11, 0.0085, 28).rotateX(Math.PI / 2), rust);
    c.solid(SAW, new T.CylinderGeometry(0.045, 0.05, 0.034, 14).rotateX(Math.PI / 2), iron);
    for (let i = 0; i < 5; i++) c.solid(SAW, knob([Math.cos(i * 1.257) * 0.078, Math.sin(i * 1.257) * 0.078, 0.004], 0.012, 0.012, 0.006, 8), pit);
    const T3 = TAIL[3];
    c.solid(T3, new T.CylinderGeometry(0.056, 0.062, 0.17, 14).rotateX(Math.PI / 2).translate(0, 0.0, 0.2), iron);
    for (let i = 0; i < 6; i++) c.solid(T3, new T.TorusGeometry(0.061, 0.0055, 5, 20).translate(0, 0, 0.135 + i * 0.024), rust);
    for (const s of sides) c.solid(T3, tube([[s * 0.045, 0.0, 0.14], [s * 0.075, 0.03, 0.24], [s * 0.05, 0.0, 0.36], [0, -0.02, 0.38]], 0.0125, 7), iron);
    // Mangueira pela cauda abaixo.
    c.solid(T3, tube([[0.03, 0.03, 0.16], [0.1, 0.09, 0.05], [0.06, 0.0, -0.08], [0.03, -0.06, -0.12]], 0.0105, 6), pit);
  }

  const chest = f.bones[CHEST],
    neck = f.bones[NECK],
    saw = f.bones[SAW],
    tail = TAIL.map((id) => f.bones[id]),
    locks = LOCKS.map((id) => f.bones[id]),
    lever = arms.map(({ up, low, fist }) => [up, low, fist].map((id) => f.bones[id]));
  const struts = legs.map(({ s, n, up, low, foot, knee, toe }) => ({
      joints: [f.bones[up], f.bones[low]],
      tip: new T.Vector3(toe[0] - knee[0], toe[1] - knee[1], toe[2] - knee[2]),
      bend: new T.Vector3(s, 1.1, [0.05, 0, -0.35][n]),
      foot: f.bones[foot],
    })),
    // Três apoiadas, três no ar, sem bater todas no mesmo instante.
    gait = new Crawl({
      legs: legs.map(({ s, n, toe }) => {
        const at = ((n + (s < 0 ? 0 : 1)) % 2) * 0.5 + 0.02 * (n - 1);
        return { x: toe[0], z: toe[2], walk: (at + 1) % 1, run: (at + 1) % 1 };
      }),
      ankle: 0.004,
      ball: 0,
      heel: 0,
      sweep: [0.36, 0.17, 1],
      duty: [0.68, 0.58, 0.46],
      fast: [2.6, 4.4],
      lift: 0.2,
      push: 0,
      weight: 0.5,
    });
  function walk(b: Beat) {
    const { body, head } = rig,
      { run, going, jolt } = gait,
      soft = b.calm ? 0.5 : 1,
      free = b.kill ? 0 : 1;
    // O corpo balança pendurado nas patas; andando, abaixa-se para farejar.
    body.position.set(
      0.035 * gait.beat(0.2) * soft + 0.02 * Math.sin(b.t * 0.6) * (1 - going),
      -0.03 * going - 0.05 * b.hunt + 0.02 * gait.beat(0.18, 2) * soft + jolt + 0.012 * Math.sin(b.air),
      0.05 * b.hunt - 0.05 * b.wind + 0.09 * b.snap,
    );
    body.rotation.set(0.05 * b.hunt + 0.035 * gait.beat(0.4, 2) * soft, (0.06 * gait.beat(0.45) * soft + 0.16 * b.turn) * free, (0.045 * gait.beat(0.2) * soft - 0.1 * b.turn) * free);
    if (!b.kill) {
      // A cabeça vai solta, um instante atrás de cada passo.
      head.rotation.z += 0.11 * gait.beat(0.36) * (1 - 0.4 * run) * soft;
      head.rotation.x += 0.12 + 0.07 * gait.beat(0.3, 2) * soft - 0.16 * b.hunt;
    }
  }
  let spin = 0,
    rear = 0,
    faint = 0;
  // Fica de lado para a frente, para o disco aparecer inteiro.
  const facing = new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 1, 0), 0.75),
    whirl = new T.Quaternion(),
    axle = new T.Vector3(0, 0, 1);
  function flex(b: Beat) {
    rig.head.scale.setScalar(1.32);
    const still = b.calm ? 0.3 : 1;
    const free = b.kill ? 0 : 1;
    neck.rotation.set(rig.head.rotation.x * 0.4 * free, rig.head.rotation.y * 0.5 * free, rig.head.rotation.z * 0.4 * free);
    // Ergue o torso quando caça e arqueia para trás antes do golpe.
    rear += ((0.12 * b.hunt + 0.35 * b.wind - 0.3 * b.snap) - rear) * (1 - Math.exp(-b.dt * 10));
    const breath = Math.sin(b.air);
    chest.rotation.set((b.kill ? b.kill.pose.foe.bow : -rear + 0.05 * gait.beat(0.32, 2)) + 0.018 * breath, 0, b.kill ? 0 : -0.05 * gait.beat(0.28));
    chest.scale.set(1 + 0.018 * breath, 1, 1 + 0.02 * breath);
    // A barriga se mexe com quem está dentro.
    const kick = Math.max(0, Math.sin(b.t * 1.3)) ** 12 * Math.sin(b.t * 31) * still;
    rig.tail.scale.set(1 + 0.02 * Math.sin(b.t * 1.1) + 0.03 * kick, 1 + 0.02 * Math.sin(b.t * 1.4 + 1), 1 + 0.015 * kick);
    rig.tail.rotation.x = 0.4 * rig.tail.rotation.x - 0.05 * b.hunt;
    rig.tail.rotation.y *= 0.45;
    tail.forEach((p, i) => {
      const w = b.t * (1.3 + 1.2 * b.hunt) - i * 0.7;
      p.rotation.set((0.05 + 0.04 * b.hunt) * Math.sin(w) + (b.calm ? 0 : 0.09 * b.hunt + 0.2 * b.wind + 0.05 * b.snap) + (b.kill ? 0.12 * b.kill.pose.foe.bow : 0), 0.02 * Math.sin(w * 1.3), 0.07 * Math.cos(w * 0.8) * still);
    });
    spin += b.dt * (b.calm ? 1.2 : b.stunned ? 2 : 9 + 26 * b.hunt);
    saw.quaternion.copy(facing).multiply(whirl.setFromAxisAngle(axle, spin % (Math.PI * 2)));
    // Foices: sobem alternadas enquanto ele anda e descem juntas no golpe.
    lever.forEach(([up, low, fist], i) => {
      const s = sides[i],
        saws = Math.sin(b.t * (1.2 + 4 * b.hunt) + i * Math.PI) * (0.05 + 0.2 * b.hunt) * still;
      up.rotation.set(saws - 0.25 * b.hunt - 1.0 * b.wind + 0.35 * b.snap, s * (0.35 * b.wind - 0.25 * b.snap), s * (0.12 * b.hunt + 0.4 * b.wind));
      low.rotation.set(-0.6 * saws - 0.35 * b.wind + 0.75 * b.snap, -s * 0.3 * b.snap, 0);
      fist.rotation.set(0.1 * Math.sin(b.t * 1.7 + i * 2) * still, 0, 0);
    });
    // Atordoado, desaba sobre as pernas e pende para um lado.
    faint += ((b.stunned && !b.calm ? 1 : 0) - faint) * (1 - Math.exp(-b.dt * 9));
    rig.body.position.y -= 0.34 * faint;
    rig.body.rotation.z += 0.17 * faint;
    chest.rotation.x += 0.5 * faint;
    neck.rotation.x += 0.35 * faint;
  }
  const settle = (b: Beat) => {
    plod(struts, gait.feet, b.root, !!b.kill);
    droop(locks);
  };
  // Alcança com o meio do gume: é ele que fecha no pescoço.
  const limb = (i: number) => {
    const { up, low, elbow } = arms[i],
      h = hold[i];
    return { joints: [f.bones[up], f.bones[low]], tip: new T.Vector3(h[0] - elbow[0], h[1] + 0.02 - elbow[1], h[2] + 0.46 - elbow[2]), bend: new T.Vector3(sides[i], -0.5, -0.5) };
  };
  return { carve, bones: f.bones, spit: wet.spit, limbs: { left: limb(0), right: limb(1) }, gaze: new T.Vector3(0, 0.03, 0.14), gait, walk, flex, settle, rooted: true };
}
