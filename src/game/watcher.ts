import * as T from "three";
import { Clay, type Bead, type Tone, type V3 } from "./sculpt";
import { crown, flesh, mapped, wisps } from "./cadaver";
import { Crawl } from "./crawl";
import {
  Frame,
  GROUND,
  SOLE,
  Tether,
  add,
  coil,
  dice,
  drool,
  hand,
  knob,
  palm,
  placer,
  plod,
  splay,
  rod,
  seam,
  tube,
  type Beast,
  type Beat,
  type Grasp,
  type Rig,
} from "./beast";

// Vigia: uma cabeça de gente que nunca parou de crescer, arrancada do corpo. Tem um
// olho só, do tamanho de um torso, injetado e molhado; na beira das pálpebras
// nasceram dentes, como nos tumores que criam dente e cabelo. Quando a pupila se
// abre inteira, atrás dela há uma goela. A boca, embaixo, só resmunga. Anda sobre
// quatro braços humanos, segura um arpão em cada uma das outras duas mãos e arrasta
// pela medula o monitor em que assistia a tudo.

const tones = flesh({ skin: 0x423e35, pale: 0x4e483c, livid: 0x292328, rot: 0x30332a, raw: 0x3d120e, meat: 0x2c0a08, gut: 0x43241d, gum: 0x2f1512, white: 0x5f5344, iris: 0x54513f, bone: 0x625640, tooth: 0x51462e, brown: 0x36291a }),
  { skin, pale, livid, rot, raw, meat, gut, bile, blood, clot, dry, pit, bone, tooth, brown, gum, nail, white: sclera, iris: hazel, slime, steel, iron, rust, leather } = tones,
  hair: Tone = { color: 0x050403, channel: -4, finish: [0.8, 0.6] },
  /** Fundo da goela: não devolve luz nenhuma. */
  abyss: Tone = { color: 0x020000, channel: -4, finish: [1, 1] },
  vein: Tone = { color: 0x3d0b08, finish: [0.85, 0.12] },
  lip: Tone = { color: 0x33201f, finish: [0, 0.4] },
  casing: Tone = { color: 0x3f3b30, channel: -1, finish: [0.05, 0.7] },
  glass: Tone = { color: 0x07080a, channel: -1, finish: [0.35, 0.08] },
  rope: Tone = { color: 0x3a3020, channel: -4, finish: [0, 0.95] },
  /** O vermelho do fundo do olho, o mesmo das fotos com flash. */
  retina: Tone = { color: 0xb2200a, channel: 1 },
  spark: Tone = { color: 0xb02015, channel: 4 },
  screen: Tone = { color: 0x6f58a8, channel: 3 };

const EYE: V3 = [0, 0.03, 0.13],
  R = 0.3,
  /** Raio da íris e da pupila em repouso. */
  IRIS = 0.142,
  PUPIL = 0.052,
  LINKS = 14,
  GAP = 0.13,
  /** Dobradiça da boca, abaixo das orelhas. */
  HINGE: V3 = [0, -0.3, 0.0];

export function watcher(rig: Rig): Beast {
  const f = new Frame(rig),
    BODY = 0,
    BALL = f.adopt(rig.head, BODY, ...EYE),
    LOWER = f.adopt(rig.jaw, BODY, ...EYE),
    UPPER = f.joint(BODY, ...EYE),
    HOLE = f.joint(BALL, ...EYE),
    CHIN = f.joint(BODY, ...HINGE),
    MAST = f.joint(BODY, -0.02, 0.52, -0.14),
    CAMS = ([[-0.13, 0.75, -0.08], [0.1, 0.82, -0.12], [0.2, 0.64, -0.18]] as const).map(([x, y, z]) => f.joint(MAST, x, y, z));
  const sides = [-1, 1] as const;

  // ── Quatro patas: braços de gente, esticados até o chão ─────────────────
  type Leg = { s: number; n: number; up: number; low: number; foot: number; hip: V3; knee: V3; wrist: V3; out: V3 };
  const legs = sides.flatMap((s) =>
    ([[0.1, 0.72, 0.7], [-0.32, 0.78, -0.7]] as const).map(([hz, fx, fz], n): Leg => {
      const hip: V3 = [s * 0.22, -0.38, hz],
        knee: V3 = [s * 0.86, 0.14 - 0.05 * n, fz * 0.62],
        wrist: V3 = [s * fx, GROUND - SOLE, fz],
        up = f.joint(BODY, ...hip),
        low = f.joint(up, ...knee),
        foot = f.joint(low, ...wrist);
      return { s, n, up, low, foot, hip, knee, wrist, out: n ? [s * 0.85, -0.05, 0.35] : [s * 0.5, -0.05, 0.86] };
    }),
  );
  const flat: Grasp = { size: 1.62, bend: [0.05, 0.24, 0.2], long: 1.42, fan: 0.22, nail: 1.1, fat: 0.9, thumb: [0.3, 0.2] };
  const soles = legs.map(({ s, wrist, out }) => {
    // Palma para baixo, dedos para a frente e para fora.
    const y = new T.Vector3(...(out as [number, number, number])).normalize().negate(),
      z = new T.Vector3(0, -1, 0).addScaledVector(y, y.y).normalize(),
      x = new T.Vector3().crossVectors(y, z);
    return placer([...wrist], new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(x, y, z)), -s);
  });
  const palms = legs.map(({ foot }, i) => palm(f, foot, soles[i], flat));
  const claws = palms.map((p, i) => splay(f, p, soles[i], flat));
  // ── Dois braços com arpão ───────────────────────────────────────────────
  const arms = sides.map((s) => {
    const shoulder: V3 = [s * 0.27, -0.34, -0.06],
      elbow: V3 = [s * 0.6, -0.5, 0.2],
      wrist: V3 = [s * 0.5, -0.26, 0.72],
      up = f.joint(BODY, ...shoulder),
      low = f.joint(up, ...elbow),
      fist = f.joint(low, ...wrist);
    return { s, up, low, fist, shoulder, elbow, wrist };
  });
  const shut: Grasp = { size: 1.5, bend: [1.2, 1.4, 0.9], long: 1.15, fan: 0.02, nail: 0.7, fat: 1, thumb: [1.3, 1] };
  // Punho fechado no cabo: palma para dentro, polegar para cima.
  const grips = arms.map(({ s, wrist }) => {
    const to = placer([...wrist], new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(new T.Vector3(0, 1, 0), new T.Vector3(0, 0, -1), new T.Vector3(-1, 0, 0))));
    return s > 0 ? to : (x: number, y: number, z: number): V3 => {
      const p = to(x, y, z);
      return [2 * wrist[0] - p[0], p[1], p[2]];
    };
  });
  const FISTS = arms.map(({ fist }, i) => palm(f, fist, grips[i], shut));
  // O cabo atravessa o punho apontado para a frente e um pouco para dentro.
  const spears = arms.map(({ s, fist }, i) => {
    const c = grips[i](0, -0.125, 0.045);
    return { id: f.joint(fist, ...c), at: c, dir: new T.Vector3(-s * 0.16, 0.1, 1).normalize() };
  });
  const REACH = 0.78;

  const nerve = Array.from({ length: LINKS }, (_, i) => f.joint(BODY, 0.02, -0.42 - i * GAP, -0.36)),
    tether = new Tether(rig.body, nerve.map((id) => f.bones[id]), GAP, 0.035, 0.175, 0.4),
    root0 = new T.Vector3(0.02, -0.42, -0.36);
  const ropes = ([[-0.07, 0.0, 0.2, 0.024], [0.06, -0.06, 0.28, 0.021], [-0.02, -0.16, 0.24, 0.026]] as const).map(([x, z, fall, r], i) => {
    const y = -0.56,
      a = f.hang(BODY, [x, y, z], [0.12, 0.07, 0.11], 1.2 + i * 0.22, i * 1.7, 0.3),
      b = f.hang(a, [x * 1.1, y - fall, z + 0.02], [0.2, 0.1, 0.17], 1.3 + i * 0.22, i * 1.7 - 0.9, 0.4);
    return { a, b, fall, r };
  });

  // Fios de baba de pálpebra a pálpebra e do lábio de baixo.
  const rim = (a: number, drop = 0): V3 => add(EYE, [Math.sin(a) * (R + 0.03), drop, Math.cos(a) * (R + 0.03)]);
  const spitty = drool(
    f,
    UPPER,
    LOWER,
    [-0.7, -0.36, 0.22, 0.52].map((a) => ({ from: rim(a, 0.008), to: rim(a * 0.96, -0.012) })),
    ([[-0.46, 0.24], [0.14, 0.32], [0.5, 0.2]] as const).map(([a, length]) => ({
      at: add(rim(a, -0.062), [Math.sin(a) * 0.012, 0, Math.cos(a) * 0.012]),
      run: [rim(a, 0.0), add(rim(a, -0.018), [Math.sin(a) * 0.017, 0, Math.cos(a) * 0.017]), add(rim(a, -0.042), [Math.sin(a) * 0.016, 0, Math.cos(a) * 0.016])],
      out: [Math.sin(a), 0, Math.cos(a)] as V3,
      length,
    })),
    { slime, blood },
    0.34,
  );

  function carve() {
    const c = new Clay(f.from, true),
      rnd = dice(0x3e11);
    // ── A cabeça ──────────────────────────────────────────────────────────
    c.mass(BODY, [0, 0.13, -0.12], [0.4, 0.43, 0.42], skin, { k: 0.08 });
    c.mass(BODY, [0, -0.2, -0.04], [0.33, 0.27, 0.33], skin, { k: 0.12 });
    c.mass(BODY, [0, 0.36, 0.1], [0.33, 0.2, 0.255], skin, { k: 0.09 });
    c.mass(BODY, [0, -0.3, 0.14], [0.21, 0.14, 0.17], skin, { k: 0.08 });
    for (const s of sides) c.mass(BODY, [s * 0.24, -0.2, 0.12], [0.15, 0.15, 0.17], skin, { k: 0.08 });
    // Órbita: a arcada pesa sobre o olho, as maçãs do rosto o apertam por baixo.
    for (let n = 0; n < 4; n++) {
      // Dobras de pele que despencam da testa, mais pesadas nos cantos.
      const fold: Bead[] = [];
      for (let i = 0; i <= 12; i++) {
        const u = (i / 12) * 2 - 1,
          y = 0.335 + n * 0.04 - (0.2 + 0.05 * n) * u * u + 0.012 * Math.sin(i * 1.7 + n * 2.1) - 0.02 * u * (n % 2 ? 1 : -0.6);
        fold.push([u * (0.35 + 0.008 * n), y, 0.385 - 0.026 * n - 0.225 * u * u, (0.034 - 0.005 * n) * (0.8 + 0.3 * Math.abs(u) + 0.14 * Math.sin(i * 2.6 + n))]);
      }
      c.limb(BODY, fold, n % 2 ? pale : skin, { k: 0.045, smooth: 2 });
    }
    const under: Bead[] = [];
    for (let i = 0; i <= 10; i++) {
      const u = (i / 10) * 2 - 1;
      under.push([u * 0.33, -0.245 + 0.17 * u * u + 0.008 * Math.sin(i * 2.3), 0.345 - 0.19 * u * u, 0.026 + 0.006 * Math.sin(i * 1.9)]);
    }
    c.limb(BODY, under, skin, { k: 0.075, smooth: 2 });
    for (const s of sides) {
      c.limb(BODY, [[s * 0.37, -0.06, 0.13, 0.045], [s * 0.31, -0.2, 0.225, 0.042], [s * 0.19, -0.31, 0.29, 0.03]], pale, { k: 0.06, smooth: 3 });
      // Têmpora funda e a veia que passa por ela.
      c.mass(BODY, [s * 0.42, 0.2, 0.06], [0.05, 0.13, 0.11], livid, { k: 0.06, cut: true });
      c.limb(BODY, [[s * 0.2, 0.52, 0.02, 0.0085], [s * 0.3, 0.43, 0.07, 0.0095], [s * 0.335, 0.36, 0.1, 0.0085], [s * 0.375, 0.29, 0.06, 0.0095], [s * 0.385, 0.19, 0.03, 0.007]], livid, { k: 0.012, smooth: 3 });
      c.limb(BODY, [[s * 0.33, 0.37, 0.09, 0.0075], [s * 0.27, 0.41, 0.17, 0.0065], [s * 0.2, 0.47, 0.17, 0.005]], livid, { k: 0.011, smooth: 3 });
      // Bolsas embaixo do olho.
      for (let n = 0; n < 3; n++) {
        const line: Bead[] = [];
        for (let i = 0; i <= 7; i++) {
          const u = 0.04 + (i / 7) * (0.86 - 0.12 * n);
          line.push([s * u * 0.33, -0.285 - 0.033 * n + 0.17 * u * u + 0.007 * Math.sin(i * 2 + n + s), 0.375 - 0.012 * n - 0.2 * u * u, 0.0075 * (1 - 0.5 * u)]);
        }
        c.limb(BODY, line, livid, { k: 0.018, cut: true, smooth: 2 });
      }
      ear(c, s);
      // Músculo que segura a boca, esticado por fora da pele rasgada.
      c.limb(BODY, [[s * 0.31, -0.16, 0.1, 0.034], [s * 0.27, -0.32, 0.09, 0.03], [s * 0.225, -0.45, 0.07, 0.022]], s > 0 ? raw : skin, { k: 0.03, smooth: 3 });
    }
    // Testa franzida.
    for (let n = 0; n < 5; n++) {
      const line: Bead[] = [];
      for (let i = 0; i <= 10; i++) {
        const u = (i / 10) * 2 - 1;
        line.push([u * (0.25 - 0.02 * n), 0.425 + n * 0.027 - 0.05 * u * u + 0.006 * Math.sin(i * 1.9 + n * 2), 0.345 - 0.03 * n - 0.2 * u * u, 0.0075 * (1 - 0.6 * u * u)]);
      }
      c.limb(BODY, line, livid, { k: 0.015, cut: true, smooth: 2 });
    }
    // Nariz comido até o osso: um buraco só, partido no meio.
    c.limb(BODY, [[0, -0.315, 0.335, 0.026], [0, -0.35, 0.335, 0.03], [0, -0.4, 0.315, 0.02]], skin, { k: 0.05, smooth: 3 });
    for (const s of sides) c.mass(BODY, [s * 0.017, -0.374, 0.355], [0.017, 0.03, 0.05], clot, { k: 0.007, cut: true, turn: [0.25, 0, s * 0.4] });
    c.mass(BODY, [0.004, -0.345, 0.365], [0.012, 0.022, 0.04], pit, { k: 0.008, cut: true });
    c.limb(BODY, [[0.002, -0.35, 0.33, 0.0035], [-0.002, -0.4, 0.332, 0.005]], bone, { k: 0.004 });
    // Boca de cima: o lábio, e o buraco atrás dele.
    const smile = (u: number, y: number, r: number, out = 0): Bead => [u * 0.14, y - 0.036 * u * u - 0.012 * u, 0.33 - 0.095 * u * u + out, r];
    c.mass(BODY, [0, -0.41, 0.19], [0.165, 0.055, 0.14], skin, { k: 0.05 });
    c.mass(BODY, [0, -0.52, 0.2], [0.13, 0.078, 0.155], pit, { k: 0.014, cut: true });
    c.limb(BODY, [-1, -0.6, -0.2, 0.2, 0.6, 1].map((u) => smile(u, -0.44 + 0.006 * Math.cos(u * 9), 0.0095 - 0.003 * Math.abs(u))), lip, { k: 0.014, smooth: 3 });
    for (let i = 0; i < 9; i++) c.limb(BODY, [smile(-0.8 + i * 0.2, -0.446, 0.0022, 0.012), smile(-0.8 + i * 0.2, -0.418, 0.0014, 0.013)], livid, { k: 0.005, cut: true });
    c.limb(BODY, [-1, -0.5, 0, 0.5, 1].map((u): Bead => [u * 0.114, -0.45 - 0.022 * u * u - 0.01 * u, 0.3 - 0.082 * u * u, 0.0165]), gum, { k: 0.01, smooth: 3 });
    // ── Toco do pescoço, de onde saem os braços ───────────────────────────
    c.limb(BODY, [[0, -0.36, -0.14, 0.2], [0, -0.52, -0.12, 0.15]], skin, { k: 0.08 });
    for (const s of sides) {
      c.mass(BODY, [s * 0.2, -0.38, 0.08], [0.09, 0.075, 0.09], skin, { k: 0.06 });
      c.mass(BODY, [s * 0.21, -0.38, -0.3], [0.095, 0.08, 0.095], skin, { k: 0.06 });
      c.mass(BODY, [s * 0.24, -0.35, -0.08], [0.08, 0.07, 0.085], pale, { k: 0.05 });
    }
    c.mass(BODY, [0, -0.67, -0.1], [0.11, 0.1, 0.12], pit, { k: 0.02, cut: true });
    for (let i = 0; i < 18; i++) {
      const a = (i / 18) * Math.PI * 2,
        l = 0.03 + 0.06 * rnd();
      c.limb(BODY, [[Math.sin(a) * 0.128, -0.575, -0.115 + Math.cos(a) * 0.132, 0.0175], [Math.sin(a) * 0.118, -0.6 - l * 0.5, -0.112 + Math.cos(a) * 0.12, 0.0095], [Math.sin(a) * 0.112, -0.6 - l, -0.11 + Math.cos(a) * 0.115, 0.003]], i % 3 === 1 ? skin : i % 3 ? raw : meat, { k: 0.016, smooth: 2 });
    }
    // Traqueia, em anéis, e a coluna partida.
    for (let i = 0; i < 6; i++) c.mass(BODY, [0.004, -0.56 - i * 0.024, 0.0], [0.034 - i * 0.001, 0.0095, 0.032], i % 2 ? pale : livid, { k: 0.006 });
    c.mass(BODY, [0.004, -0.72, 0.0], [0.022, 0.04, 0.02], pit, { k: 0.004, cut: true });
    for (let i = 0; i < 3; i++) {
      c.mass(BODY, [0, -0.58 - i * 0.045, -0.17], [0.036, 0.0185, 0.032], bone, { k: 0.01 });
      for (const s of sides) c.limb(BODY, [[0, -0.58 - i * 0.045, -0.18, 0.014], [s * 0.062, -0.585 - i * 0.045, -0.2, 0.0075]], bone, { k: 0.01 });
    }
    // Encaixe do olho.
    c.mass(BODY, [...EYE], [R + 0.05, R + 0.05, R + 0.05], meat, { k: 0.01, cut: true });
    c.mass(BODY, [0, EYE[1] - 0.005, 0.52], [0.345, 0.238, 0.33], raw, { k: 0.016, cut: true });
    // Testa aberta até o osso.
    c.mass(BODY, [-0.17, 0.47, 0.25], [0.06, 0.04, 0.05], raw, { k: 0.012, cut: true, turn: [0.5, -0.3, 0.4] });
    c.mass(BODY, [-0.16, 0.44, 0.2], [0.05, 0.034, 0.04], bone, { k: 0.008 });
    for (const [x, y, z, r, tone, w] of [
      [0, 0.45, 0.2, 0.13, pale, 0.6],
      [0.3, 0.25, 0.15, 0.12, livid, 0.8],
      [0.18, 0.25, 0.36, 0.1, livid, 0.9],
      [-0.18, 0.25, 0.36, 0.1, livid, 0.9],
      [0, 0.3, 0.4, 0.09, raw, 0.55],
      [0.18, -0.19, 0.33, 0.09, livid, 0.9],
      [-0.17, -0.2, 0.33, 0.09, raw, 0.55],
      [-0.17, 0.47, 0.27, 0.085, clot, 0.8],
      [0.12, 0.44, 0.3, 0.07, rot, 0.7],
      [-0.32, -0.12, 0.2, 0.12, livid, 0.8],
      [-0.22, 0.46, 0.0, 0.12, rot, 0.8],
      [0.34, -0.25, 0.1, 0.1, clot, 0.85],
      [0.05, -0.33, 0.31, 0.06, livid, 0.85],
      [0, -0.45, 0.28, 0.08, clot, 0.6],
      [0.16, -0.26, 0.29, 0.05, dry, 0.7],
      [-0.2, -0.24, 0.28, 0.04, dry, 0.7],
      [0, 0.52, -0.14, 0.13, clot, 0.85],
      [0, -0.55, -0.1, 0.17, blood, 0.85],
      [-0.25, 0.1, -0.42, 0.17, rot, 0.75],
      [0.22, 0.05, -0.45, 0.15, livid, 0.8],
      [0.0, 0.36, -0.42, 0.13, clot, 0.7],
    ] as const) c.stain(BODY, [x, y, z], r, tone, w);
    // Cabelo ralo, sobrancelha e a serra que abriu o crânio para o mastro.
    wisps(c, BODY, mapped({ at: [0, 0.1, -0.1], hinge: [0, 0, 0], size: [2.7, 2.6, 2.7] }), hair, 0x51a7, { n: 90, from: -2.5, to: 2.5, long: 9 });
    for (let i = 0; i < 190; i++) {
      // Sobrancelha deitada na pele, falhada.
      const u = -1 + 2 * rnd(),
        s = Math.sign(u) || 1;
      if (Math.sin(u * 9) > 0.75) continue;
      const lay = (x: number, y: number): V3 => {
          const hit = c.touch(BODY, [x, y, 0.8], [x, y, 0]);
          return [hit[0], hit[1], hit[2] + 0.0012];
        },
        x = u * 0.29,
        y = 0.345 - 0.15 * u * u + 0.034 * (rnd() - 0.5),
        l = 0.026 + 0.03 * rnd(),
        up = 0.35 - 0.6 * Math.abs(u) + 0.4 * (rnd() - 0.5);
      c.solid(BODY, tube([lay(x, y), lay(x + s * l * 0.5, y + l * 0.5 * up), lay(x + s * l, y + l * 0.7 * up)], 0.0013, 3, 4), hair);
    }
    const scar = (a: number): V3 => [Math.sin(a) * 0.17, 0.52 - 0.03 * Math.cos(a), -0.14 + Math.cos(a) * 0.17];
    for (const from of [0.4, 2.5, 4.4]) seam(c, BODY, [scar(from), scar(from + 0.5), scar(from + 1.0), scar(from + 1.5)], [0, 1, 0.1], iron, { n: 6, wide: 0.034, r: 0.0036 });
    c.bake(0.0096, 0.0011, 24, 0.034);

    mumbler(c);
    eyeball(c);
    lids(c);

    // ── Patas ─────────────────────────────────────────────────────────────
    legs.forEach(({ s, up, low, hip, knee, wrist }, i) => {
      const u: V3 = [knee[0] - hip[0], knee[1] - hip[1], knee[2] - hip[2]],
        d: V3 = [wrist[0] - knee[0], wrist[1] - knee[1], wrist[2] - knee[2]],
        on = (v: V3, k: number, r: number, x = 0, y = 0, z = 0): Bead => [v[0] * k + x, v[1] * k + y, v[2] * k + z, r];
      const bare = i === 1 || i === 2;
      c.limb(up, [on(u, 0, 0.078), on(u, 0.2, 0.068), on(u, 0.6, 0.046), on(u, 1, 0.041)], skin, { k: 0.036, smooth: 4 });
      c.limb(up, [on(u, 0.04, 0.03, 0, 0.034, 0.012), on(u, 0.42, 0.035, 0, 0.034, 0.012), on(u, 0.88, 0.0135, 0, 0.026, 0.008)], bare ? raw : pale, { k: 0.018, smooth: 3 });
      c.limb(up, [on(u, 0.06, 0.028, 0, -0.036, -0.012), on(u, 0.45, 0.032, 0, -0.03, -0.012), on(u, 0.94, 0.0135, 0, -0.024, -0.006)], skin, { k: 0.018, smooth: 3 });
      // Cotovelo furando a pele.
      c.mass(low, [0, 0.012, 0], [0.036, 0.034, 0.036], pale, { k: 0.02 });
      c.limb(low, [[s * 0.004, 0.02, -0.004, 0.024], [s * 0.03, 0.036, -0.012, 0.0125]], bone, { k: 0.016 });
      c.limb(low, [on(d, 0, 0.038), on(d, 0.18, 0.043), on(d, 0.5, 0.029), on(d, 0.85, 0.0215), on(d, 1, 0.027)], bare ? livid : skin, { k: 0.026, smooth: 4 });
      for (const [x, z, tone] of [[-0.02, 0.026, 0], [0.014, 0.03, 1], [0.028, -0.004, 0], [-0.012, -0.028, 1]] as const) c.limb(low, [on(d, 0.05, 0.0145, x, 0, z), on(d, 0.36, 0.0135, x * 0.9, 0, z * 0.95), on(d, 0.97, 0.0062, x * 0.72, 0, z * 0.72)], tone ? pale : bare ? raw : skin, { k: 0.01, smooth: 3 });
      // Veias grossas descendo para a mão.
      c.limb(low, [on(d, 0.15, 0.0055, s * 0.036, 0, 0.022), on(d, 0.45, 0.0062, s * 0.012, 0, 0.032), on(d, 0.7, 0.0058, s * 0.02, 0, 0.018), on(d, 0.98, 0.0048, s * 0.006, 0, 0.022)], livid, { k: 0.008, smooth: 3 });
      if (i % 3 === 0) {
        c.limb(low, [on(d, 0.38, 0.0165, 0, 0, 0.03), on(d, 0.6, 0.0165, 0, 0, 0.026)], clot, { k: 0.012, cut: true });
        c.limb(low, [on(d, 0.35, 0.0098, 0, 0, 0.013), on(d, 0.48, 0.0086, 0, 0, 0.014), on(d, 0.63, 0.0098, 0, 0, 0.011)], bone, { k: 0.006 });
      }
      c.stain(up, on(u, 0.1, 0).slice(0, 3) as unknown as V3, 0.12, clot, 0.8);
      c.stain(up, on(u, 0.6, 0).slice(0, 3) as unknown as V3, 0.09, livid, 0.8);
      c.stain(low, on(d, 0.05, 0).slice(0, 3) as unknown as V3, 0.06, raw, 0.8);
      c.stain(low, on(d, 0.5, 0).slice(0, 3) as unknown as V3, 0.09, i % 2 ? rot : clot, 0.8);
      c.stain(low, on(d, 0.93, 0).slice(0, 3) as unknown as V3, 0.13, dry, 0.85);
    });
    // ── Braços dos arpões ─────────────────────────────────────────────────
    arms.forEach(({ up, low, shoulder, elbow, wrist }, i) => {
      const u: V3 = [elbow[0] - shoulder[0], elbow[1] - shoulder[1], elbow[2] - shoulder[2]],
        d: V3 = [wrist[0] - elbow[0], wrist[1] - elbow[1], wrist[2] - elbow[2]],
        on = (v: V3, k: number, r: number, y = 0): Bead => [v[0] * k, v[1] * k + y, v[2] * k, r];
      c.limb(up, [on(u, 0, 0.055), on(u, 0.3, 0.048), on(u, 0.72, 0.034), on(u, 1, 0.034)], skin, { k: 0.03, smooth: 4 });
      c.limb(up, [on(u, 0.02, 0.024, 0.026), on(u, 0.45, 0.028, 0.026), on(u, 0.92, 0.0115, 0.02)], i ? raw : pale, { k: 0.015, smooth: 3 });
      c.limb(low, [[0, 0, 0, 0.03], [d[0] * -0.09, d[1] * -0.09 - 0.012, d[2] * -0.09, 0.0125]], bone, { k: 0.016 });
      c.limb(low, [on(d, 0, 0.032), on(d, 0.25, 0.036), on(d, 0.7, 0.024), on(d, 1, 0.026)], skin, { k: 0.024, smooth: 4 });
      for (const y of [-0.018, 0.02]) c.limb(low, [on(d, 0.08, 0.0125, y * 1.3), on(d, 0.5, 0.0105, y * 1.15), on(d, 0.98, 0.0062, y * 0.9)], y > 0 ? pale : i ? skin : raw, { k: 0.009, smooth: 3 });
      c.stain(low, on(d, 0.9, 0).slice(0, 3) as unknown as V3, 0.1, clot, 0.85);
      c.stain(up, on(u, 0.5, 0).slice(0, 3) as unknown as V3, 0.09, livid, 0.85);
    });
    c.bake(0.0098, 0.0009, 28, 0.024);
    palms.forEach((ids, i) => hand(c, ids, f.from, soles[i], flat, { skin, dark: livid, nail, blood: dry }));
    c.bake(0.0072, 0.0006, 44, 0.013);
    arms.forEach((_, i) => hand(c, FISTS[i], f.from, grips[i], shut, { skin, dark: livid, nail, blood: dry }));
    c.bake(0.0064, 0.0006, 46, 0.013);

    // ── Tripas e o nervo do monitor ───────────────────────────────────────
    ropes.forEach(({ a, b, fall, r }, i) => {
      const s = i % 2 ? 1 : -1;
      coil(c, a, [[-s * 0.02, 0.09, -0.02], [s * 0.04, 0.0, 0.03], [-s * 0.035, -fall * 0.45, 0.05], [0, -fall, 0.02]], r, gut);
      coil(c, b, [[0, 0, 0], [s * 0.055, -0.1, 0.0], [0, -0.21, 0.01], [-s * 0.055, -0.13, 0.03], [-s * 0.06, 0.0, 0.025]], r * 0.92, gut);
      c.stain(a, [0, -fall * 0.4, 0.02], 0.06, bile, 0.8);
      c.limb(b, [[0, -0.22, 0.01, 0.009], [0.004, -0.34, 0.01, 0.002]], blood, { k: 0.01 });
      c.stain(b, [0, -0.14, 0.01], 0.08, blood, 0.75);
    });
    nerve.forEach((id, i) => {
      if (i === LINKS - 1) return;
      const r = 0.027 - 0.0009 * i;
      c.limb(id, [[0, 0.01, 0, r], [0.004 * Math.sin(i * 2), -GAP * 0.5, 0.004 * Math.cos(i * 2), r * 0.82], [0, -GAP, 0, r]], i % 3 ? pale : raw, { k: 0.02 });
      for (let n = 0; n < 2; n++) {
        const a = i * 1.9 + n * 3.1;
        c.limb(id, [[Math.cos(a) * r, 0, Math.sin(a) * r, 0.0075], [Math.cos(a + 0.9) * r, -GAP, Math.sin(a + 0.9) * r, 0.0075]], n ? vein : gut, { k: 0.008 });
      }
    });
    // A carne agarrou a traseira do monitor.
    const TV = nerve[LINKS - 1];
    c.limb(TV, [[0, 0.02, 0, 0.034], [0, -0.05, 0.0, 0.05]], raw, { k: 0.03 });
    for (let i = 0; i < 6; i++) {
      const a = i * 1.05;
      c.limb(TV, [[0, -0.03, 0, 0.03], [Math.cos(a) * 0.1, -0.075, Math.sin(a) * 0.08, 0.018], [Math.cos(a) * 0.165, -0.13 - 0.03 * (i % 2), Math.sin(a) * 0.135, 0.007]], i % 2 ? gut : raw, { k: 0.02, smooth: 3 });
    }
    c.bake(0.0105, 0.001, 32, 0.024);
    irons(c, TV);
    spitty.carve(c);
    return c.finish();
  }

  function ear(c: Clay, s: number) {
    const o = (x: number, y: number, z: number, r: number): Bead => [s * x, y, z, r];
    c.mass(BODY, [s * 0.408, 0.02, -0.12], [0.022, 0.095, 0.066], skin, { k: 0.022, turn: [0, s * -0.35, 0] });
    c.limb(BODY, [o(0.39, -0.005, -0.06, 0.013), o(0.412, 0.075, -0.052, 0.0165), o(0.436, 0.135, -0.09, 0.0165), o(0.455, 0.125, -0.158, 0.0165), o(0.455, 0.04, -0.192, 0.015), o(0.43, -0.045, -0.158, 0.0155), o(0.402, -0.095, -0.105, 0.0215)], s < 0 ? livid : skin, { k: 0.011, smooth: 4 });
    c.limb(BODY, [o(0.428, -0.03, -0.125, 0.0105), o(0.445, 0.035, -0.148, 0.0115), o(0.441, 0.09, -0.115, 0.0085)], skin, { k: 0.01, smooth: 3 });
    c.mass(BODY, [s * 0.435, 0.005, -0.098], [0.026, 0.042, 0.03], pit, { k: 0.012, cut: true });
    // Uma delas foi mordida.
    if (s < 0) for (const [y, z] of [[0.13, -0.19], [0.085, -0.215]] as const) c.mass(BODY, [-0.455, y, z], [0.04, 0.026, 0.03], dry, { k: 0.007, cut: true });
    c.stain(BODY, [s * 0.44, 0.0, -0.1], 0.05, s < 0 ? clot : livid, 0.8);
  }

  /** A boca que resmunga: queixo, gengiva, língua e dentes gastos. */
  function mumbler(c: Clay) {
    const rnd = dice(0x2b99),
      q = (x: number, y: number, z: number, r: number): Bead => [x - HINGE[0], y - HINGE[1], z - HINGE[2], r];
    for (const s of sides) {
      c.limb(CHIN, [q(s * 0.25, -0.3, 0.0, 0.03), q(s * 0.225, -0.44, 0.04, 0.032), q(s * 0.15, -0.555, 0.17, 0.031), q(0, -0.592, 0.272, 0.036)], s > 0 ? livid : skin, { k: 0.04, smooth: 4 });
      if (s > 0) for (let i = 0; i < 5; i++) c.limb(CHIN, [q(0.245 - i * 0.012, -0.34 - i * 0.012, 0.03 + i * 0.022, 0.007), q(0.205 - i * 0.014, -0.45 - i * 0.012, 0.075 + i * 0.024, 0.0095), q(0.16 - i * 0.016, -0.53 - i * 0.006, 0.13 + i * 0.02, 0.006)], i % 2 ? raw : meat, { k: 0.009, smooth: 3 });
    }
    c.mass(CHIN, q(0, -0.618, 0.272, 0).slice(0, 3) as unknown as V3, [0.052, 0.032, 0.034], skin, { k: 0.04 });
    c.mass(CHIN, q(0, -0.56, 0.15, 0).slice(0, 3) as unknown as V3, [0.12, 0.022, 0.12], meat, { k: 0.026 });
    const low = (u: number, y: number, r: number, out = 0): Bead => q(u * 0.13, y - 0.018 * u * u - 0.01 * u, 0.326 - 0.095 * u * u + out, r);
    c.limb(CHIN, [-1, -0.6, -0.2, 0.2, 0.6, 1].map((u) => low(u, -0.538 - 0.012 * Math.cos(u * 3), 0.0105 - 0.004 * Math.abs(u))), lip, { k: 0.015, smooth: 3 });
    for (let i = 0; i < 9; i++) c.limb(CHIN, [low(-0.8 + i * 0.2, -0.54, 0.0022, 0.01), low(-0.8 + i * 0.2, -0.57, 0.0014, 0.008)], livid, { k: 0.005, cut: true });
    c.limb(CHIN, [-1, -0.5, 0, 0.5, 1].map((u): Bead => q(u * 0.11, -0.53 - 0.012 * u * u - 0.008 * u, 0.296 - 0.082 * u * u, 0.0155)), gum, { k: 0.01, smooth: 3 });
    for (const x of [-0.02, 0.02]) c.limb(CHIN, [q(x, -0.535, 0.09, 0.028), q(x, -0.522, 0.19, 0.024), q(x * 0.8, -0.526, 0.258, 0.015)], tones.tongue, { k: 0.016, smooth: 3 });
    c.stain(CHIN, q(0.09, -0.56, 0.22, 0).slice(0, 3) as unknown as V3, 0.06, clot, 0.8);
    c.stain(CHIN, q(-0.05, -0.6, 0.24, 0).slice(0, 3) as unknown as V3, 0.06, livid, 0.8);
    c.stain(CHIN, q(0.0, -0.53, 0.3, 0).slice(0, 3) as unknown as V3, 0.035, dry, 0.7);
    c.bake(0.0078, 0.0008, 40, 0.018);
    for (const lower of [false, true])
      for (let i = 0; i < 11; i++) {
        if (rnd() < 0.26) continue;
        const u = -1 + (i + 0.5) * (2 / 11),
          h = (lower ? 0.036 : 0.044) * (0.8 + 0.35 * rnd()),
          geo = crown(0.0215 * (Math.abs(u) < 0.25 && !lower ? 1.2 : 1), h, 0.016, (rnd() - 0.5) * 0.4);
        if (lower) geo.rotateX(Math.PI);
        geo.rotateY(u * 0.9).translate(u * 0.112, (lower ? -0.522 + h * 0.36 : -0.456 - h * 0.36) - 0.02 * u * u - 0.009 * u, 0.3 - 0.082 * u * u);
        if (lower) geo.translate(-HINGE[0], -HINGE[1], -HINGE[2]);
        c.solid(lower ? CHIN : BODY, geo, rnd() < 0.3 ? brown : tooth);
      }
  }

  function eyeball(c: Clay) {
    const rnd = dice(0x71c5);
    c.mass(BALL, [0, 0, 0], [R, R, R], sclera, { k: 0.01 });
    // Veias que nascem nos cantos, se dividem e morrem antes da íris.
    const on = (b: number, w: number): V3 => [Math.sin(b) * Math.cos(w) * R, Math.sin(b) * Math.sin(w) * R, Math.cos(b) * R],
      vessels: [V3[], number][] = [];
    for (let i = 0; i < 58; i++) {
      const side = i % 2 ? 0 : Math.PI,
        a = side + (rnd() - 0.5) * 2.9,
        far = 1.5 + rnd() * 0.15,
        close = 0.6 + rnd() * 0.4,
        line: V3[] = [],
        fork: V3[] = [];
      for (let n = 0; n <= 9; n++) {
        const b = far + (close - far) * (n / 9),
          w = a + 0.07 * Math.sin(n * 2.3 + i * 1.7) + 0.045 * Math.sin(n * 4.1 + i);
        line.push(on(b, w));
        if (n >= 3) fork.push(on(b, w + (n - 3) * 0.035 * (i % 4 < 2 ? 1 : -1) + 0.02 * Math.sin(n * 5)));
      }
      vessels.push([line, 0.0012 + 0.0012 * rnd()], [fork, 0.0009 + 0.0005 * rnd()]);
    }
    // E outras, finas, que descem e sobem das pálpebras.
    for (let i = 0; i < 40; i++) {
      const a = (i / 40) * Math.PI * 2 + 0.1 * rnd(),
        close = 0.56 + 0.3 * rnd(),
        line: V3[] = [];
      for (let n = 0; n <= 8; n++) line.push(on(1.35 + (close - 1.35) * (n / 8), a + 0.06 * Math.sin(n * 2.1 + i * 1.3) + 0.04 * Math.sin(n * 4.7 + i)));
      vessels.push([line, 0.0008 + 0.0007 * rnd()]);
    }
    for (const s of sides) {
      c.stain(BALL, [s * 0.285, 0.0, 0.08], 0.11, raw, 0.55);
      c.stain(BALL, [s * 0.2, -0.17, 0.14], 0.1, tones.fat, 0.35);
    }
    c.stain(BALL, [0.14, 0.13, 0.23], 0.04, clot, 0.75);
    // Injetado em volta da íris inteira.
    for (let i = 0; i < 11; i++) {
      const a = i * 0.571,
        r = 0.2 + 0.03 * Math.sin(i * 2.7);
      c.stain(BALL, [Math.cos(a) * r, Math.sin(a) * r, Math.sqrt(R * R - r * r)], 0.06 + 0.02 * Math.sin(i * 1.9), i % 3 ? raw : clot, 0.3 + 0.12 * Math.sin(i * 3.3));
    }
    // A goela atrás da pupila.
    c.mass(BALL, [0, 0, 0.3], [IRIS - 0.006, IRIS - 0.006, 0.06], meat, { k: 0.012, cut: true });
    c.mass(BALL, [0, 0, 0.12], [0.122, 0.122, 0.34], meat, { k: 0.016, cut: true });
    for (let n = 0; n < 5; n++) {
      // Anéis de músculo descendo.
      const ring: Bead[] = [],
        r = 0.124 - 0.007 * n;
      for (let i = 0; i <= 14; i++) {
        const a = (i / 14) * Math.PI * 2;
        ring.push([Math.cos(a) * r, Math.sin(a) * r, 0.225 - n * 0.055, 0.0135 + 0.003 * Math.sin(i * 2.3 + n)]);
      }
      c.limb(BALL, ring, n % 2 ? meat : raw, { k: 0.012 });
    }
    c.stain(BALL, [0, 0, -0.1], 0.2, abyss, 1);
    c.bake(0.0092, 0.0002, 40, 0.012);
    for (const [line, r] of vessels) c.solid(BALL, tube(line, r, 4, 26), vein);
    // Três voltas de dentes goela abaixo.
    for (let row = 0; row < 3; row++) {
      const n = 15 - row * 2,
        r = 0.118 - row * 0.008,
        z = 0.205 - row * 0.062;
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2 + row * 0.2,
          l = 0.036 + 0.012 * rnd(),
          x = Math.cos(a),
          y = Math.sin(a);
        c.fang(BALL, [[x * r, y * r, z, 0.0105], [x * (r - l * 0.6), y * (r - l * 0.6), z + 0.016, 0.0075], [x * (r - l), y * (r - l), z + 0.006, 0.001]], rnd() < 0.2 ? nail : tooth, 7);
      }
    }
    // Íris: a borda de dentro segue a pupila; a de fora fica presa no globo.
    const rings = 12,
      around = 240,
      pos: number[] = [],
      grow: number[] = [],
      shade: number[] = [],
      index: number[] = [];
    for (let j = 0; j <= rings; j++)
      for (let i = 0; i <= around; i++) {
        const u = j / rings,
          r = PUPIL + (IRIS - PUPIL) * u,
          a = (i / around) * Math.PI * 2;
        pos.push(Math.cos(a) * r, Math.sin(a) * r, Math.sqrt(R * R - r * r) - 0.004 - 0.018 * Math.sin(Math.PI * u) - 0.02 * (1 - u));
        grow.push(1 - u);
        // Fibras finas e tortas, a borda escura e a sombra que a pálpebra faz.
        const hash = (n: number) => Math.abs(Math.sin(n * 12.9898 + 4.1) * 43758.5453) % 1,
          n = i % around,
          fine = 0.5 * hash(n) + 0.3 * hash(Math.floor(n / 3) + 500) + 0.2 * hash(n + 97 * Math.floor(j / 3)),
          blot = 0.5 + 0.5 * Math.sin(a * 3 + 1.3 * Math.sin(a * 2 + u * 4)),
          ring = 0.55 + 0.55 * Math.exp(-(((u - 0.3) / 0.16) ** 2));
        shade.push((0.32 + 0.68 * fine) * (0.72 + 0.28 * blot) * ring * T.MathUtils.smoothstep(u, -0.02, 0.1) * (1 - 0.94 * T.MathUtils.smoothstep(u, 0.72, 0.96)));
      }
    for (let j = 0; j < rings; j++)
      for (let i = 0; i < around; i++) {
        const a = j * (around + 1) + i,
          b = a + around + 1;
        index.push(a, b, a + 1, b, b + 1, a + 1);
      }
    const iris = new T.BufferGeometry();
    iris.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
    iris.setAttribute("uv", new T.Float32BufferAttribute(new Float32Array(grow.length * 2), 2));
    iris.setIndex(index);
    iris.computeVertexNormals();
    c.solid(BALL, iris, hazel);
    const color = iris.attributes.color,
      bones = iris.attributes.skinIndex,
      weights = iris.attributes.skinWeight;
    grow.forEach((g, i) => {
      color.setXYZ(i, color.getX(i) * shade[i], color.getY(i) * shade[i], color.getZ(i) * shade[i]);
      bones.setXYZW(i, HOLE, BALL, 0, 0);
      weights.setXYZW(i, g, 1 - g, 0, 0);
    });
    // O fundo do olho: um ponto vermelho dentro do preto.
    c.solid(BALL, knob([0, 0, -0.16], 0.1, 0.1, 0.03, 14), abyss);
    c.solid(BALL, knob([0, 0, -0.115], 0.0125, 0.0125, 0.008, 10), retina);
  }

  /** Pálpebras pesadas; na beira nascem cílios e dentes. */
  function lids(c: Clay) {
    const rnd = dice(0x2f6d);
    for (const [id, d] of [[UPPER, 1], [LOWER, -1]] as const) {
      const S = R + 0.044;
      c.mass(id, [0, 0, 0], [S, S, S], id === UPPER ? skin : pale, { k: 0.01 });
      // Pregas da pálpebra.
      for (let n = 0; n < 5; n++) {
        const line: Bead[] = [];
        for (let i = 0; i <= 12; i++) {
          const a = -1.3 + (i / 12) * 2.6,
            e = 0.17 + n * 0.13 + 0.03 * Math.sin(i * 0.9 + n * 2.3) - 0.07 * Math.abs(a);
          line.push([Math.sin(a) * Math.cos(e) * S, d * Math.sin(e) * S, Math.cos(a) * Math.cos(e) * S, (n === 1 ? 0.01 : 0.0036) * (1 - 0.4 * Math.abs(a)) * (0.7 + 0.3 * Math.sin(i * 1.7 + n))]);
        }
        c.limb(id, line, livid, { k: 0.014, cut: true, smooth: 2 });
      }
      for (let n = 0; n < 6; n++) {
        const a = -0.9 + n * 0.36,
          e = (t: number) => 0.2 + t * 0.6;
        c.limb(id, [0, 0.35, 0.7, 1].map((t): Bead => [Math.sin(a + 0.12 * Math.sin(t * 5 + n)) * Math.cos(e(t)) * S, d * Math.sin(e(t)) * S, Math.cos(a + 0.12 * Math.sin(t * 5 + n)) * Math.cos(e(t)) * S, 0.0052 - 0.002 * (1 - t)]), livid, { k: 0.008, smooth: 3 });
      }
      c.mass(id, [0, 0, 0], [R + 0.007, R + 0.007, R + 0.007], raw, { k: 0.006, cut: true });
      c.mass(id, [0, -d * 1.0, 0], [3, 1.0, 3], raw, { k: 0.01, cut: true });
      c.mass(id, [0, 0, -1.04], [3, 3, 1], raw, { k: 0.01, cut: true });
      // Borda: por fora a pele grossa, por dentro a linha molhada.
      const edge: Bead[] = [],
        wet: Bead[] = [];
      for (let i = 0; i <= 16; i++) {
        const a = -1.45 + (i / 16) * 2.9;
        edge.push([Math.sin(a) * (R + 0.034), d * 0.013, Math.cos(a) * (R + 0.034), 0.0112 + 0.0022 * Math.sin(i * 2.3)]);
        wet.push([Math.sin(a) * (R + 0.0165), d * 0.008, Math.cos(a) * (R + 0.0165), 0.0088]);
      }
      c.limb(id, edge, id === UPPER ? livid : skin, { k: 0.012, smooth: 2 });
      c.limb(id, wet, gum, { k: 0.005, smooth: 2 });
      c.stain(id, [0.1, d * 0.02, 0.33], 0.06, clot, 0.8);
      c.stain(id, [-0.22, d * 0.05, 0.25], 0.08, raw, 0.7);
      c.stain(id, [-0.02, d * 0.22, 0.26], 0.12, livid, 0.8);
      c.stain(id, [0.2, d * 0.18, 0.2], 0.09, rot, 0.7);
      c.bake(0.0086, 0.0008, 34, 0.014);
      for (let i = 0; i < 46; i++) {
        // Cílios grudados em tufos.
        if (rnd() < 0.2) continue;
        const a = -1.2 + (i / 45) * 2.4 + 0.02 * Math.sin(i * 2.1),
          l = (d > 0 ? 0.075 : 0.045) * (0.7 + 0.5 * rnd()),
          r = R + 0.04,
          b = a + 0.12 * Math.sin(Math.floor(i / 3) * 2.4) + 0.1 * a;
        c.fang(id, [[Math.sin(a) * r, d * 0.012, Math.cos(a) * r, 0.0028], [Math.sin(b) * (r + l * 0.6), d * 0.004, Math.cos(b) * (r + l * 0.6), 0.0021], [Math.sin(b) * (r + l), d * (0.012 + l * 0.35), Math.cos(b) * (r + l), 0.0005]], hair, 4);
      }
      for (let i = 0; i < 13; i++) {
        // Dentes de gente, tortos, cada um saindo da sua própria gengiva.
        if ((d > 0 ? [0, 3, 6, 7, 9, 12] : [1, 4, 5, 8, 10, 11]).includes(i) || rnd() < 0.15) continue;
        const a = -0.95 + (i / 12) * 1.9 + (rnd() - 0.5) * 0.1,
          h = 0.026 + 0.036 * rnd(),
          r = R + 0.021,
          geo = crown(0.02 + 0.008 * rnd(), h, 0.015, (rnd() - 0.5) * 0.7);
        if (d < 0) geo.rotateX(Math.PI);
        c.solid(id, geo.rotateX(d * 0.14).rotateY(a).translate(Math.sin(a) * (r + 0.006), d * (0.012 - h * 0.42), Math.cos(a) * (r + 0.006)), rnd() < 0.3 ? brown : tooth);
        c.limb(id, [[Math.sin(a) * r, d * 0.016, Math.cos(a) * r, 0.0135], [Math.sin(a) * (r + 0.004), d * 0.002, Math.cos(a) * (r + 0.004), 0.0115]], gum, { k: 0.006 });
      }
      c.bake(0.0062, 0.0004, 50, 0.008);
    }
  }

  /** Arpões, câmeras, monitor e os ferros que os prendem. */
  function irons(c: Clay, TV: number) {
    spears.forEach(({ id, dir }, i) => {
      const at = (k: number): V3 => [dir.x * k, dir.y * k, dir.z * k],
        q = new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), dir);
      c.solid(id, rod(at(-0.62), at(0.42), 0.0165, 0.0155, 10), leather);
      c.solid(id, rod(at(0.4), at(0.7), 0.0125, 0.0095, 9), steel);
      c.solid(id, rod(at(0.38), at(0.45), 0.024, 0.02, 9), rust);
      // Ponta em farpa dupla.
      c.fang(id, [[...at(0.68), 0.0115], [...at(0.75), 0.026], [...at(REACH + 0.09), 0.001]] as Bead[], steel, 4);
      for (const s of sides)
        for (const [back, wide] of [[0.72, 0.075], [0.6, 0.06]] as const) {
          const side = new T.Vector3(s * wide, 0, 0).applyQuaternion(q),
            b = at(back - 0.075),
            m = at(back + 0.02);
          c.fang(id, [[...m, 0.0095], [m[0] + side.x * 0.5, m[1] + side.y * 0.5, (m[2] + b[2]) / 2 + side.z * 0.5, 0.0085], [b[0] + side.x, b[1] + side.y, b[2] + side.z, 0.001]] as Bead[], i ? rust : steel, 5);
        }
      // Corda enrolada no cabo e pedaços da última pessoa na farpa.
      for (let n = 0; n < 7; n++) c.solid(id, new T.TorusGeometry(0.0185, 0.0062, 5, 14).rotateX(Math.PI / 2).applyQuaternion(q).translate(...(at(0.22 + n * 0.0115) as [number, number, number])), rope);
      const h = at(0.62);
      c.limb(id, [[h[0], h[1], h[2], 0.0165], [h[0] + 0.008, h[1] - 0.045, h[2] - 0.01, 0.0085], [h[0] + 0.004, h[1] - 0.12, h[2], 0.002]], meat, { k: 0.02, smooth: 3 });
      c.limb(id, [[h[0], h[1] - 0.01, h[2] - 0.06, 0.0135], [h[0] - 0.008, h[1] - 0.06, h[2] - 0.06, 0.0025]], skin, { k: 0.02, smooth: 2 });
    });
    c.bake(0.0074, 0.0008, 44, 0.016);
    // Mastro quebrado com três câmeras de vigilância.
    c.solid(MAST, tube([[0, -0.08, 0.02], [0.0, 0.1, 0], [0.03, 0.2, 0.0], [0.09, 0.3, -0.0]], 0.0165, 9), iron);
    c.solid(MAST, tube([[0.0, 0.1, 0], [-0.06, 0.16, 0.02], [-0.11, 0.22, 0.05]], 0.0125, 8), rust);
    c.solid(MAST, tube([[0.0, 0.03, 0], [0.12, 0.07, -0.02], [0.2, 0.11, -0.04]], 0.0125, 8), rust);
    c.solid(MAST, new T.CylinderGeometry(0.075, 0.085, 0.018, 12).translate(0, -0.012, 0.0), iron);
    for (let i = 0; i < 6; i++) c.solid(MAST, knob([Math.cos(i * 1.05) * 0.06, 0.002, Math.sin(i * 1.05) * 0.06], 0.0105, 0.009, 0.0105, 6), steel);
    CAMS.forEach((id, i) => {
      const w = [1, 1.15, 0.85][i];
      c.solid(id, new T.BoxGeometry(0.075 * w, 0.07 * w, 0.17 * w).translate(0, 0.02, 0.02), casing);
      c.solid(id, new T.BoxGeometry(0.09 * w, 0.008, 0.2 * w).translate(0, 0.06 * w, 0.03), rust);
      c.solid(id, rod([0, 0.02, 0.1 * w], [0, 0.02, 0.145 * w], 0.028 * w, 0.032 * w, 14), iron);
      c.solid(id, knob([0, 0.02, 0.14 * w], 0.026 * w, 0.026 * w, 0.012, 14), glass);
      c.solid(id, knob([0.024 * w, 0.045 * w, 0.106 * w], 0.0055, 0.0055, 0.005, 8), spark);
      // Fio partido.
      c.solid(id, tube([[0, 0.0, -0.06 * w], [0.02, -0.05, -0.1], [-0.01, -0.13, -0.09], [0.03 * (i - 1), -0.22, -0.05]], 0.0052, 5), leather);
    });
    // O monitor: tubo quebrado, ainda ligado.
    const y = -0.2;
    c.solid(TV, new T.BoxGeometry(0.34, 0.2, 0.29).translate(0, y - 0.05, 0), casing);
    c.solid(TV, new T.BoxGeometry(0.24, 0.12, 0.2).translate(0, y + 0.1, 0), casing);
    // A tela olha para baixo da corda: para trás de quem o arrasta.
    const glow = new T.SphereGeometry(0.4, 18, 10, 0, Math.PI * 2, 0, 0.36).scale(1, 1, 0.8).rotateX(Math.PI).translate(0, y + 0.224, 0);
    c.solid(TV, glow, screen);
    for (const [x, z, w, d] of [[0, 0.128, 0.34, 0.034], [0, -0.128, 0.34, 0.034], [0.153, 0, 0.034, 0.29], [-0.153, 0, 0.034, 0.29]] as const) c.solid(TV, new T.BoxGeometry(w, 0.04, d).translate(x, y - 0.162, z), iron);
    for (let i = 0; i < 9; i++) {
      const a = i * 0.7;
      c.fang(TV, [[Math.cos(a) * 0.02, y - 0.178, Math.sin(a) * 0.02, 0.003], [Math.cos(a) * (0.08 + 0.05 * (i % 2)), y - 0.17, Math.sin(a) * 0.1, 0.0016]], glass, 4);
    }
    for (const s of sides) c.solid(TV, rod([s * 0.05, y - 0.02, 0.13], [s * 0.19, y + 0.12, 0.3], 0.004, 0.0025, 6), steel);
  }

  const upper = f.bones[UPPER],
    hole = f.bones[HOLE],
    chin = f.bones[CHIN],
    mast = f.bones[MAST],
    cams = CAMS.map((id) => f.bones[id]),
    lever = arms.map(({ up, low, fist }) => [up, low, fist].map((id) => f.bones[id])),
    anchor = new T.Vector3(),
    back = new T.Vector3(),
    away = new T.Vector3();
  const struts = legs.map(({ s, n, up, low, foot, wrist, knee }) => ({
      joints: [f.bones[up], f.bones[low]],
      tip: new T.Vector3(wrist[0] - knee[0], wrist[1] - knee[1], wrist[2] - knee[2]),
      bend: new T.Vector3(s, 0.9, n ? -0.35 : 0.3),
      foot: f.bones[foot],
    })),
    // Troca as mãos em diagonal, com um tempo de diferença: é pesado demais.
    gait = new Crawl({
      legs: legs.map(({ s, n, wrist }) => {
        const at = (s < 0) === !n ? 0 : 0.5;
        return { x: wrist[0], z: wrist[2], walk: at + 0.05 * n, run: at + 0.03 * n };
      }),
      ankle: -SOLE,
      ball: 0.1,
      heel: 0.03,
      sweep: [0.36, 0.17, 0.98],
      duty: [0.74, 0.62, 0.46],
      fast: [2.6, 4.4],
      lift: 0.15,
      push: 0.42,
      weight: 0.85,
    });
  function walk(b: Beat) {
    const { body } = rig,
      { run, going, jolt } = gait,
      soft = b.calm ? 0.5 : 1,
      free = b.kill ? 0 : 1,
      breath = Math.sin(b.air);
    // A cabeça pesa: cai para o lado das mãos apoiadas e tranca a cada pisada.
    body.position.set(
      (0.045 * gait.beat(0.28) + 0.02 * Math.sin(b.t * 0.55) * (1 - going)) * soft,
      -0.02 * going - 0.05 * b.hunt + 0.022 * gait.beat(0.22, 2) * soft + 1.2 * jolt + 0.012 * breath,
      0.05 * b.hunt - 0.05 * b.wind + 0.08 * b.snap,
    );
    body.rotation.set(
      (0.03 * gait.beat(0.36, 2) * (0.5 + run) + 0.03 * Math.sin(b.t * 0.7) * (1 - going)) * soft + 0.05 * b.hunt,
      (0.05 * gait.beat(0.5) * soft + 0.14 * b.turn) * free,
      (0.065 * gait.beat(0.28) * soft + 0.03 * Math.sin(b.t * 0.43) * (1 - going) - 0.12 * b.turn) * free,
    );
  }
  let lid = 0.5,
    pupil = 1,
    shut2 = 0;
  function flex(b: Beat) {
    // Pisca de repente, às vezes duas vezes; atordoado, fecha de vez.
    const slot = Math.floor(b.t / 3.1),
      sec = b.t - slot * 3.1,
      odd = Math.abs(Math.sin(slot * 91.7) * 437.58) % 1,
      blink = (at: number) => Math.exp(-(((sec - at) / 0.055) ** 2)),
      shutting = b.calm ? 0.5 * blink(1.4) : Math.max(blink(0.6 + odd), odd > 0.6 ? blink(0.82 + odd) : 0) * (1 - 0.7 * b.hunt);
    shut2 += ((b.stunned && !b.calm ? 1 : 0) - shut2) * (1 - Math.exp(-b.dt * 10));
    const wide = b.kill ? 0.7 * b.kill.pose.gate : 0.4 + 0.22 * b.hunt + 0.12 * b.voice + 0.1 * b.wind;
    lid += (wide - lid) * (b.kill ? 1 : 1 - Math.exp(-b.dt * 9));
    const closed = Math.max(b.kill ? 0 : shutting, shut2, 0.85 * b.snap);
    upper.rotation.x = -lid * (1 - closed) + 0.02 * Math.sin(b.t * 13) * b.hunt;
    rig.jaw.rotation.x *= 1 - 0.9 * Math.max(closed * (b.kill ? 0 : 1), 0);
    // Pupila: respira, encolhe na caça e estala no golpe.
    const want = b.kill ? b.kill.pose.iris : 1 + 0.16 * Math.sin(b.t * 0.9) - 0.42 * b.hunt + 0.9 * b.snap + 0.5 * b.voice;
    pupil += (want - pupil) * (b.kill ? 1 : 1 - Math.exp(-b.dt * 7));
    hole.scale.set(Math.max(0.12, pupil), Math.max(0.12, pupil), 1);
    if (b.kill) rig.head.rotation.set(0, 0, 0);
    // O globo varre os lados mesmo quando o corpo está parado.
    if (!b.kill && !b.calm) {
      const jump = Math.floor(b.t * 1.7);
      rig.head.rotation.y += (1 - b.hunt) * 0.16 * Math.sin(jump * 2.7);
      rig.head.rotation.x += (1 - b.hunt) * 0.09 * Math.sin(jump * 4.1);
    }
    // A boca não para: resmunga baixo e abre junto com a voz.
    const mutter = 0.5 + 0.5 * Math.sin(b.t * 5.3 + 2 * Math.sin(b.t * 1.7));
    chin.rotation.x = 0.05 + 0.05 * mutter * (b.calm ? 0.4 : 1) + 0.34 * b.voice + 0.08 * b.hunt + (b.kill ? 0.3 * b.kill.pose.gate : 0);
    chin.rotation.z = 0.03 * Math.sin(b.t * 2.1) * mutter;
    if (shut2 > 0) {
      rig.body.position.y -= 0.34 * shut2;
      rig.body.rotation.z += 0.2 * shut2;
    }
    mast.rotation.set(0.04 * Math.sin(b.t * 2.3) - 0.2 * rig.body.rotation.x, 0, 0.05 * Math.sin(b.t * 1.7) + 0.3 * rig.body.rotation.z);
    cams.forEach((p, i) => {
      const pan = Math.sin(b.t * (0.7 + 0.2 * i) + i * 2.1);
      p.rotation.set(0.25 + 0.1 * Math.sin(b.t * 0.9 + i), (1 - b.hunt) * 0.9 * T.MathUtils.clamp(pan * 1.6, -1, 1), (i - 1) * 0.12);
    });
    // Arpões: um avança enquanto o outro recua; no golpe os dois espetam.
    lever.forEach(([up, low, fist], i) => {
      const s = sides[i],
        poke = Math.sin(b.t * (1.1 + 3.2 * b.hunt) + i * Math.PI) * (0.06 + 0.16 * b.hunt);
      up.rotation.set(poke - 0.18 * b.hunt - 0.75 * b.wind + 0.35 * b.snap, s * (0.12 * b.wind - 0.3 * b.snap), s * (0.1 * b.hunt + 0.2 * b.wind));
      low.rotation.set(-0.5 * poke - 0.1 * b.hunt + 0.55 * b.wind - 0.35 * b.snap, -s * 0.12 * b.snap, 0);
      fist.rotation.set(0.12 * Math.sin(b.t * 1.6 + i * 2) * (1 - b.hunt), 0, 0);
    });
  }
  function settle(b: Beat) {
    const root = rig.body.parent!;
    plod(struts, gait.feet, root);
    claws.forEach((claw, i) => claw(gait.feet[i]));
    rig.body.localToWorld(anchor.copy(root0));
    back.set(0.12, 0, -1).transformDirection(root.matrixWorld);
    back.y = 0;
    back.normalize();
    // Agarrado nela, o monitor escorre para trás dele, longe do olho.
    const w = b.kill?.pose.face.w ?? 0;
    if (w > 0) {
      away.copy(anchor).addScaledVector(back, 1.1);
      away.y = b.floor + 0.2;
    }
    tether.update(anchor, b.floor, b.dt, back, w > 0 ? { at: away, w: 0.3 * w } : undefined);
  }
  const limb = (i: number) => {
    const { up, low, elbow } = arms[i],
      { at, dir } = spears[i],
      tip = new T.Vector3(...(at as [number, number, number])).addScaledVector(dir, REACH);
    return { joints: [f.bones[up], f.bones[low]], tip: tip.sub(new T.Vector3(...(elbow as [number, number, number]))), bend: new T.Vector3(sides[i], -0.3, -0.4) };
  };
  return {
    carve,
    bones: f.bones,
    spit: spitty.spit,
    limbs: { left: limb(0), right: limb(1) },
    gaze: new T.Vector3(0, 0, R),
    drag: () => tether.scrape,
    gait,
    walk,
    flex,
    settle,
    rooted: true,
  };
}
