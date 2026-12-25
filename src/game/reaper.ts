import * as T from "three";
import { Clay, type Bead, type Tone, type V3 } from "./sculpt";
import {
  Frame,
  GROUND,
  add,
  coil,
  crawl,
  dice,
  drool,
  hand,
  knob,
  palm,
  placer,
  plate,
  rod,
  tube,
  visage,
  type Beast,
  type Beat,
  type Grasp,
  type Rig,
  type Strut,
} from "./beast";

// Ceifador: um torso esfolado costurado numa aranha de ossos. O capuz de saco
// ainda está na cabeça; debaixo dele há seis olhos e dedos em volta da boca. Em
// cada punho, uma foice amarrada com arame. A barriga incha com quem ele engoliu
// (rostos e mãos empurram por dentro) e a cauda de vértebras termina numa serra
// circular que nunca para.

const flayed: Tone = { color: 0x35100d },
  muscle: Tone = { color: 0x451512 },
  sinew: Tone = { color: 0x6a4a3e },
  meat: Tone = { color: 0x250706 },
  sac: Tone = { color: 0x3a1a1a },
  thin: Tone = { color: 0x5b3a33 },
  bruise: Tone = { color: 0x21101a },
  gut: Tone = { color: 0x471b13 },
  blood: Tone = { color: 0x190202 },
  bone: Tone = { color: 0x6e6047 },
  old: Tone = { color: 0x4b3e2b },
  tooth: Tone = { color: 0x82704a },
  nail: Tone = { color: 0x120d0a },
  pit: Tone = { color: 0x050102 },
  slime: Tone = { color: 0x493d30, channel: -1, finish: [0.45, 0.07] },
  steel: Tone = { color: 0x6d695f, channel: -1, finish: [0.75, 0.34] },
  iron: Tone = { color: 0x24282a, channel: -1, finish: [0.5, 0.6] },
  rust: Tone = { color: 0x3c1c0f, channel: -1, finish: [0.2, 0.88] },
  wood: Tone = { color: 0x2a1c10, channel: -4, finish: [0, 0.8] },
  sack: Tone = { color: 0x1d1712, channel: -4, finish: [0, 0.95] },
  soaked: Tone = { color: 0x1c0403, channel: -4, finish: [0, 0.4] },
  crimson: Tone = { color: 0xd8231c, channel: 1 },
  ember: Tone = { color: 0xc21d16, channel: 4 };

export function reaper(rig: Rig): Beast {
  const f = new Frame(rig),
    H: V3 = [0, 0.44, 0.5];
  const BODY = 0,
    CHEST = f.joint(BODY, 0, -0.12, 0.2, true),
    NECK = f.joint(CHEST, 0, 0.27, 0.32, true),
    HEAD = f.adopt(rig.head, NECK, ...H),
    JAW = f.adopt(rig.jaw, HEAD, 0, H[1] - 0.04, H[2] + 0.03),
    SAC = f.adopt(rig.tail, BODY, 0, -0.16, -0.3, true),
    TAIL = ([[0, 0.0, -1.06], [0, 0.42, -1.24], [0, 0.84, -1.12], [0, 1.08, -0.74]] as const).reduce<number[]>((ids, [x, y, z]) => [...ids, f.joint(ids.at(-1) ?? SAC, x, y, z)], []),
    SAW = f.joint(TAIL[3], 0, 1.06, -0.36);
  const sides = [-1, 1] as const;
  // Dedos em volta da boca, dois de cada lado.
  const FEEL = sides.flatMap((s) => [0, 1].map((n) => f.joint(HEAD, ...add(H, [s * (0.066 - 0.014 * n), -0.045 - 0.03 * n, 0.075 + 0.008 * n]))));

  // ── Seis patas de osso ──────────────────────────────────────────────────
  type Leg = { s: number; n: number; up: number; low: number; foot: number; hip: V3; knee: V3; toe: V3 };
  const legs = sides.flatMap((s) =>
    ([[0.18, 0.6, 0.7, 0.92], [-0.02, 0.76, 1.0, 0.08], [-0.22, 0.64, 0.82, -0.82]] as const).map(([hz, kx, tx, tz], n): Leg => {
      const hip: V3 = [s * 0.15, -0.24, hz],
        knee: V3 = [s * kx, 0.2 - 0.04 * n, hz + (tz - hz) * 0.4],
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
      elbow: V3 = [s * 0.47, -0.16, 0.36],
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

  const ropes = ([[-0.1, 0.1, 0.3, 0.036], [0.08, 0.02, 0.38, 0.034], [0.0, -0.12, 0.28, 0.038]] as const).map(([x, z, fall, r], i) => {
    const y = -0.38,
      a = f.hang(BODY, [x, y, z], [0.12, 0.07, 0.11], 1.2 + i * 0.25, i * 1.8, 0.3),
      b = f.hang(a, [x * 1.1, y - fall, z + 0.02], [0.2, 0.1, 0.17], 1.35 + i * 0.25, i * 1.8 - 0.9, 0.4);
    return { a, b, fall, r };
  });
  const cape = [-0.17, -0.06, 0.06, 0.17].map((x, i) => f.hang(CHEST, [x, 0.27, 0.17 + Math.abs(x) * 0.25], [0.1, 0.05, 0.05], 1 + i * 0.13, i * 1.6, 0.35, 0.06));

  const lip = (x: number): V3 => add(H, [x, -0.112 - 0.5 * x * x, 0.142 - 3 * x * x]);
  const wet = drool(
    f,
    HEAD,
    JAW,
    [-0.038, -0.013, 0.016, 0.04].map((x) => ({ from: add(H, [x, -0.055, 0.135 - 3 * x * x]), to: add(H, [x * 0.95, -0.1, 0.128 - 3 * x * x]) })),
    ([[-0.036, 0.3], [-0.008, 0.44], [0.028, 0.34]] as const).map(([x, length]) => {
      const p = lip(x);
      return { at: add(p, [0, -0.034, 0.002]), run: [add(p, [0, 0.018, -0.016]), add(p, [0, 0.008, 0.002]), add(p, [0, -0.012, 0.006])], out: [0, 0, 1] as V3, length };
    }),
    { slime, blood },
    0.5,
  );

  function carve() {
    const c = new Clay(f.from);
    // ── Caixa das costelas, deitada ───────────────────────────────────────
    c.mass(BODY, [0, -0.2, -0.02], [0.17, 0.14, 0.32], flayed, { k: 0.06 });
    c.limb(BODY, [[0, -0.09, 0.24, 0.05], [0, -0.06, 0.0, 0.055], [0, -0.1, -0.3, 0.05]], sinew, { k: 0.05, smooth: 3 });
    for (let i = 0; i < 9; i++) {
      const z = 0.24 - i * 0.065;
      c.limb(BODY, [[0, -0.05 - 0.05 * Math.abs(z) , z, 0.028], [0.005 * ((i % 3) - 1), 0.012 - 0.04 * Math.abs(z), z - 0.02, 0.012]], bone, { k: 0.024 });
    }
    for (const s of sides)
      for (let i = 0; i < 6; i++) {
        const z = 0.24 - i * 0.09,
          w = 0.19 + 0.02 * Math.sin(i * 1.1);
        c.limb(BODY, [[s * 0.03, -0.075, z, 0.013], [s * w * 0.85, -0.12, z - 0.01, 0.0145], [s * w, -0.24, z - 0.015, 0.0135], [s * w * 0.6, -0.34, z, 0.011], [s * 0.05, -0.355, z + 0.02, 0.009]], i % 4 === 2 ? old : bone, { k: 0.012, smooth: 3 });
      }
    c.mass(BODY, [0, -0.36, 0.0], [0.1, 0.09, 0.2], pit, { k: 0.03, cut: true });
    for (let i = 0; i < 8; i++) c.mass(BODY, [Math.sin(i * 0.8) * 0.085, -0.31, Math.cos(i * 0.8) * 0.17], [0.034, 0.03, 0.036], i % 2 ? gut : muscle, { k: 0.026 });

    // ── Torso esfolado que sobe da frente dela ────────────────────────────
    c.limb(CHEST, [[0, -0.24, 0.18, 0.12], [0, -0.08, 0.25, 0.108], [0, 0.06, 0.28, 0.135], [0, 0.17, 0.29, 0.13]], flayed, { k: 0.06, smooth: 3 });
    c.limb(CHEST, [[-0.23, 0.18, 0.29, 0.062], [-0.1, 0.22, 0.28, 0.068], [0.1, 0.22, 0.28, 0.068], [0.23, 0.18, 0.29, 0.062]], flayed, { k: 0.05, smooth: 3 });
    for (const s of sides) {
      // Músculo em leque, com as fibras à mostra.
      for (let i = 0; i < 6; i++) c.limb(CHEST, [[s * 0.015, 0.16 - i * 0.034, 0.408 - i * 0.004, 0.0105], [s * 0.1, 0.15 - i * 0.022, 0.4 - i * 0.004, 0.015], [s * 0.215, 0.18 - i * 0.01, 0.33, 0.013]], i % 3 === 1 ? sinew : muscle, { k: 0.01, smooth: 3 });
      for (let i = 0; i < 4; i++) c.limb(CHEST, [[s * 0.016, -0.05 - i * 0.04, 0.352 - i * 0.012, 0.013], [s * 0.052, -0.052 - i * 0.04, 0.345 - i * 0.012, 0.0165], [s * 0.088, -0.045 - i * 0.04, 0.31 - i * 0.012, 0.011]], i % 2 ? muscle : flayed, { k: 0.009, smooth: 2 });
      c.limb(CHEST, [[s * 0.02, 0.245, 0.375, 0.014], [s * 0.12, 0.262, 0.365, 0.0135], [s * 0.24, 0.235, 0.31, 0.02]], bone, { k: 0.016, smooth: 3 });
      c.mass(CHEST, [s * 0.25, 0.18, 0.3], [0.075, 0.08, 0.08], muscle, { k: 0.035 });
    }
    // Emenda grosseira do torso com a aranha.
    for (let i = 0; i < 9; i++) {
      const a = -1.5 + (i / 8) * 3;
      c.limb(CHEST, [[Math.sin(a) * 0.13, -0.2, 0.18 + Math.cos(a) * 0.12, 0.012], [Math.sin(a) * 0.155, -0.27, 0.15 + Math.cos(a) * 0.12, 0.015]], i % 2 ? sinew : gut, { k: 0.02 });
    }
    for (let i = 0; i < 7; i++) c.limb(CHEST, [[0, 0.2 - i * 0.055, 0.165 - 0.006 * i, 0.024], [0, 0.175 - i * 0.055, 0.125 - 0.006 * i, 0.011]], bone, { k: 0.022 });
    c.limb(NECK, [[0, 0.22, 0.28, 0.075], [0, 0.33, 0.36, 0.055], [0, 0.4, 0.44, 0.058]], flayed, { k: 0.04, smooth: 3 });
    for (const s of sides) for (let i = 0; i < 3; i++) c.limb(NECK, [[s * (0.02 + i * 0.04), 0.24, 0.375 - i * 0.035, 0.0125], [s * (0.02 + i * 0.018), 0.33, 0.415 - i * 0.03, 0.0095], [s * (0.035 + i * 0.018), 0.4, 0.51 - i * 0.03, 0.0115]], i % 2 ? sinew : muscle, { k: 0.01, smooth: 3 });
    c.stain(CHEST, [0, 0.0, 0.37], 0.12, blood, 0.85);
    c.stain(CHEST, [0.17, 0.2, 0.36], 0.08, sinew, 0.8);
    c.stain(BODY, [0, -0.3, 0.05], 0.2, blood, 0.8);
    c.bake(0.0125, 0.0032, 24, 0.035);

    belly(c);
    skull(c);

    // ── Patas: fêmur com carne, canela afiada ─────────────────────────────
    legs.forEach(({ s, n, up, low, hip, knee, toe }) => {
      const u: V3 = [knee[0] - hip[0], knee[1] - hip[1], knee[2] - hip[2]],
        d: V3 = [toe[0] - knee[0], toe[1] - knee[1], toe[2] - knee[2]],
        on = (v: V3, k: number, r: number, x = 0, y = 0, z = 0): Bead => [v[0] * k + x, v[1] * k + y, v[2] * k + z, r];
      c.mass(up, [0, 0, 0], [0.07, 0.07, 0.07], muscle, { k: 0.03 });
      c.limb(up, [on(u, 0, 0.036), on(u, 0.5, 0.027), on(u, 0.92, 0.034), on(u, 1, 0.043)], bone, { k: 0.02, smooth: 3 });
      for (const [e, r] of [[0.03, 0.03], [-0.026, 0.026]] as const) c.limb(up, [on(u, 0, r, 0, e), on(u, 0.35, r * 1.1, 0, e), on(u, 0.72, 0.012, 0, e * 0.8), on(u, 0.95, 0.008, 0, e * 0.6)], e > 0 ? muscle : flayed, { k: 0.016, smooth: 3 });
      c.mass(low, [0, 0, 0], [0.047, 0.047, 0.047], bone, { k: 0.018 });
      c.limb(low, [on(d, 0, 0.04), on(d, 0.12, 0.034, s * 0.012), on(d, 0.4, 0.027, s * 0.022), on(d, 0.75, 0.02, s * 0.01), on(d, 0.985, 0.0065)], n === 1 ? old : bone, { k: 0.018, smooth: 4 });
      // Tendão esticado por trás e carne podre pendurada.
      c.limb(low, [on(d, 0.02, 0.013, -s * 0.035), on(d, 0.2, 0.0085, -s * 0.03), on(d, 0.5, 0.0065, -s * 0.006)], sinew, { k: 0.01, smooth: 3 });
      c.limb(low, [on(d, 0.05, 0.03, 0, 0, 0.012), on(d, 0.16, 0.026, 0, 0, 0.018), on(d, 0.3, 0.008, 0, 0, 0.018)], n % 2 ? flayed : muscle, { k: 0.018, smooth: 2 });
      for (let i = 0; i < 4; i++) c.limb(low, [on(d, 0.3 + i * 0.1, 0.0125, s * 0.03), on(d, 0.27 + i * 0.1, 0.0035, s * 0.085)], bone, { k: 0.012 });
      c.stain(low, on(d, 0.93, 0).slice(0, 3) as unknown as V3, 0.2, blood, 0.95);
      c.stain(low, on(d, 0.55, 0).slice(0, 3) as unknown as V3, 0.09, old, 0.9);
    });
    // ── Braços ────────────────────────────────────────────────────────────
    arms.forEach(({ up, low, shoulder, elbow, wrist }) => {
      const u: V3 = [elbow[0] - shoulder[0], elbow[1] - shoulder[1], elbow[2] - shoulder[2]],
        d: V3 = [wrist[0] - elbow[0], wrist[1] - elbow[1], wrist[2] - elbow[2]],
        on = (v: V3, k: number, r: number, x = 0, y = 0, z = 0): Bead => [v[0] * k + x, v[1] * k + y, v[2] * k + z, r];
      c.limb(up, [on(u, -0.05, 0.066), on(u, 0.35, 0.058), on(u, 0.75, 0.04), on(u, 1, 0.045)], flayed, { k: 0.03, smooth: 3 });
      for (let i = 0; i < 4; i++) {
        const a = i * 1.5 + 0.4;
        c.limb(up, [on(u, 0, 0.018, Math.cos(a) * 0.04, 0, Math.sin(a) * 0.04), on(u, 0.45, 0.021, Math.cos(a) * 0.042, 0, Math.sin(a) * 0.042), on(u, 0.95, 0.009, Math.cos(a) * 0.03, 0, Math.sin(a) * 0.03)], i % 2 ? sinew : muscle, { k: 0.009, smooth: 3 });
        c.limb(low, [on(d, 0.02, 0.012, Math.cos(a) * 0.032, Math.sin(a) * 0.032), on(d, 0.35, 0.0165, Math.cos(a) * 0.034, Math.sin(a) * 0.034), on(d, 0.95, 0.0075, Math.cos(a) * 0.02, Math.sin(a) * 0.02)], i % 2 ? muscle : sinew, { k: 0.008, smooth: 3 });
      }
      c.limb(low, [on(d, 0, 0.042), on(d, 0.35, 0.041), on(d, 1, 0.028)], flayed, { k: 0.02, smooth: 3 });
      c.limb(low, [on(d, 0.0, 0.03), [-d[0] * 0.16, -d[1] * 0.16 - 0.02, -d[2] * 0.16 - 0.02, 0.012]], bone, { k: 0.016 });
      c.stain(low, on(d, 0.9, 0).slice(0, 3) as unknown as V3, 0.09, blood, 0.9);
    });
    c.bake(0.0128, 0.0022, 32, 0.024);
    arms.forEach((_, i) => hand(c, FISTS[i], f.from, grips[i], shut, { skin: flayed, dark: muscle, nail, blood }));
    c.bake(0.0074, 0.0014, 46, 0.014);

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
        c.limb(id, [[p[0], p[1], p[2], r * 0.5], [p[0], p[1] - out.y * r * 2.1, p[2] - out.z * r * 2.1, 0.006]], bone, { k: 0.012 });
        for (const s of sides) c.limb(id, [[p[0], p[1], p[2], r * 0.42], [s * r * 1.9, p[1] + out.y * 0.01, p[2] + out.z * 0.01, 0.006]], bone, { k: 0.012 });
      }
      const line = (dx: number, w: number): Bead[] => [0, 0.33, 0.66, 1].map((k) => [a[0] + (b[0] - a[0]) * k - o[0] + dx, a[1] + (b[1] - a[1]) * k - o[1], a[2] + (b[2] - a[2]) * k - o[2], w * (1 - 0.06 * j)]);
      c.limb(id, line(0.022, 0.014), j % 2 ? muscle : sinew, { k: 0.014 });
      c.limb(id, line(-0.022, 0.015), muscle, { k: 0.014 });
    });
    c.bake(0.0138, 0.0022, 32, 0.022);

    // ── Tripas e o manto do saco ──────────────────────────────────────────
    ropes.forEach(({ a, b, fall, r }, i) => {
      const s = i % 2 ? 1 : -1;
      coil(c, a, [[-s * 0.02, 0.09, -0.02], [s * 0.035, 0.0, 0.03], [-s * 0.03, -fall * 0.45, 0.045], [0, -fall, 0.02]], r, gut);
      coil(c, b, [[0, 0, 0], [s * 0.05, -0.09, 0.0], [0, -0.18, 0.01], [-s * 0.05, -0.11, 0.03], [-s * 0.05, 0.0, 0.025]], r * 0.92, gut);
      c.limb(b, [[0, -0.19, 0.01, 0.012], [0.004, -0.33, 0.01, 0.003]], blood, { k: 0.01 });
      c.stain(b, [0, -0.12, 0.01], 0.07, blood, 0.75);
    });
    cape.forEach((id, i) => {
      const l = [0.42, 0.58, 0.5, 0.36][i];
      for (let n = -1; n <= 1; n++)
        c.limb(id, [[n * 0.034, 0.03, 0.02, 0.022], [n * 0.044, -l * 0.35, -0.07 + 0.012 * n, 0.0165], [n * 0.042, -l * 0.72, -0.13 - 0.014 * n, 0.013], [n * 0.034 + 0.01, -l * (1 - 0.1 * Math.abs(n + i - 2)), -0.15, 0.005]], n === (i % 3) - 1 ? soaked : sack, { k: 0.03, smooth: 3 });
      c.stain(id, [0, -l * 0.95, -0.14], 0.13, soaked, 0.95);
    });
    c.bake(0.0125, 0.0028, 28, 0.03);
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
        line.push([Math.cos(w) * Math.sin(b) * 0.312, -0.08 + Math.sin(w) * Math.sin(b) * 0.292, -0.72 + Math.cos(b) * 0.382, 0.013 - 0.0014 * n + 0.004 * rnd()]);
      }
      c.limb(SAC, line, i % 3 ? bruise : muscle, { k: 0.016, smooth: 3 });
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
    for (let i = 0; i < 7; i++) c.mass(SAC, [0.04 + 0.03 * Math.sin(i * 2), -0.35, -0.56 - i * 0.062], [0.036, 0.03, 0.036], i % 2 ? gut : muscle, { k: 0.02 });
    for (const [x, y, z, r, tone] of [[0.12, 0.2, -0.45, 0.08, blood], [-0.2, -0.2, -0.85, 0.12, bruise], [0, 0.22, -0.5, 0.09, meat], [0.1, -0.3, -0.9, 0.17, blood], [0.12, 0.0, -1.05, 0.1, bruise]] as const) c.stain(SAC, [x, y, z], r, tone, 0.75);
    c.bake(0.0098, 0.0024, 26, 0.04);
    for (let i = 0; i < 8; i++) {
      const z = -0.53 - i * 0.058;
      c.solid(SAC, tube([[-0.035, -0.375 - 0.01 * Math.sin(i), z], [0.0, -0.408, z + 0.008], [0.08, -0.405, z - 0.006], [0.115, -0.365, z + 0.004]], 0.0038, 5, 10), rust);
    }
  }

  function skull(c: Clay) {
    c.mass(HEAD, [0, 0.055, -0.01], [0.1, 0.112, 0.125], muscle, { k: 0.04 });
    c.mass(HEAD, [0, -0.005, 0.075], [0.07, 0.07, 0.075], flayed, { k: 0.04 });
    for (const s of sides) {
      c.limb(HEAD, [[s * 0.01, 0.072, 0.122, 0.013], [s * 0.05, 0.082, 0.108, 0.018], [s * 0.094, 0.07, 0.05, 0.019]], bone, { k: 0.02, smooth: 3 });
      c.limb(HEAD, [[s * 0.026, -0.012, 0.128, 0.011], [s * 0.066, -0.016, 0.098, 0.0185], [s * 0.098, 0.0, 0.03, 0.016]], bone, { k: 0.018, smooth: 3 });
      for (let i = 0; i < 4; i++) c.limb(HEAD, [[s * 0.104, 0.05 - i * 0.018, 0.0 + i * 0.012, 0.012], [s * 0.092, -0.02 - i * 0.012, 0.02 + i * 0.018, 0.011], [s * 0.07, -0.075, 0.03 + i * 0.018, 0.009]], i % 2 ? sinew : muscle, { k: 0.008, smooth: 3 });
      c.mass(HEAD, [s * 0.0095, 0.006, 0.143], [0.0085, 0.02, 0.028], pit, { k: 0.006, cut: true, turn: [0.15, 0, s * 0.25] });
      // Três olhos de cada lado: um grande e dois que subiram para a testa.
      for (const [x, y, z, r] of EYES) c.mass(HEAD, [s * x, y, z + 0.018], [r * 1.35, r * 1.2, 0.034], pit, { k: 0.008, cut: true, turn: [0, s * x * 7, 0] });
      c.limb(HEAD, [[0, -0.045, 0.142, 0.012], [s * 0.034, -0.05, 0.13, 0.0125], [s * 0.066, -0.062, 0.09, 0.0125]], muscle, { k: 0.01, smooth: 3 });
    }
    c.mass(HEAD, [0, -0.088, 0.065], [0.056, 0.034, 0.09], pit, { k: 0.012, cut: true });
    c.stain(HEAD, [0, 0.12, 0.08], 0.06, bone, 0.85);
    c.stain(HEAD, [0.05, 0.03, 0.12], 0.04, blood, 0.8);
    c.stain(HEAD, [-0.04, 0.09, 0.11], 0.03, blood, 0.8);
    c.bake(0.0064, 0.0016, 48, 0.014);
    for (const s of sides) {
      c.limb(JAW, [[s * 0.082, 0.01, -0.035, 0.0165], [s * 0.076, -0.05, 0.0, 0.0175], [s * 0.052, -0.078, 0.065, 0.0155], [0, -0.088, 0.105, 0.016]], bone, { k: 0.014, smooth: 3 });
      c.limb(JAW, [[s * 0.056, -0.06, 0.056, 0.0105], [s * 0.034, -0.066, 0.092, 0.0105], [0, -0.069, 0.108, 0.011]], muscle, { k: 0.009, smooth: 3 });
      for (let i = 0; i < 3; i++) c.limb(JAW, [[s * (0.08 - i * 0.006), 0.0, -0.01 + i * 0.02, 0.005], [s * (0.074 - i * 0.006), -0.05, 0.0 + i * 0.022, 0.008]], i % 2 ? sinew : muscle, { k: 0.009 });
    }
    c.mass(JAW, [0, -0.074, 0.04], [0.05, 0.013, 0.055], meat, { k: 0.016 });
    // Língua fina e comprida, caída para fora.
    c.limb(JAW, [[0, -0.062, 0.0, 0.018], [0.004, -0.05, 0.06, 0.016], [0.008, -0.058, 0.115, 0.013], [0.012, -0.105, 0.138, 0.0105], [0.016, -0.17, 0.132, 0.007], [0.01, -0.215, 0.138, 0.004]], gut, { k: 0.01, smooth: 3 });
    c.stain(JAW, [0, -0.08, 0.1], 0.04, blood, 0.9);
    c.bake(0.0064, 0.0014, 48, 0.012);
    const rnd = dice(0x4b1f);
    for (const lower of [false, true])
      for (let i = -7; i <= 7; i++) {
        if (rnd() < 0.1) continue;
        const u = i / 7,
          a = u * 1.3,
          x = Math.sin(a) * 0.054,
          z = (lower ? 0.045 : 0.078) + Math.cos(a) * 0.056,
          l = (0.028 + rnd() * 0.022) * (Math.abs(i) === 2 ? 1.35 : 1),
          y = lower ? -0.066 : -0.052 - 0.01 * u * u,
          d = lower ? 1 : -1,
          lean = (rnd() - 0.5) * 0.012;
        c.fang(lower ? JAW : HEAD, [[x, y - d * 0.008, z, 0.0055], [x + lean * 0.4, y + d * l * 0.55, z + 0.004, 0.0046], [x + lean, y + d * l, z - 0.002, 0.0008]], rnd() < 0.3 ? nail : tooth, 7);
      }
    for (const s of sides)
      EYES.forEach(([x, y, z, r], i) => {
        c.solid(HEAD, knob([s * x, y, z], r, r, r, 14), i === 1 ? ember : crimson);
        const n = new T.Vector3(s * x * 0.5, 0, 0.1).normalize();
        c.solid(HEAD, knob([s * x + n.x * r * 0.86, y, z + n.z * r * 0.86], r * 0.24, r * 0.5, r * 0.2, 9), pit);
      });
    // Dedos no lugar das presas: cada um termina numa unha preta.
    FEEL.forEach((id, i) => {
      const s = i < 2 ? -1 : 1,
        n = i % 2,
        l = n ? 0.82 : 1;
      c.limb(id, [[0, 0, 0, 0.0165], [s * 0.05 * l, -0.02 * l, 0.045 * l, 0.0145]], flayed, { k: 0.008 });
      c.limb(id, [[s * 0.05 * l, -0.02 * l, 0.045 * l, 0.0155], [s * 0.045 * l, -0.065 * l, 0.085 * l, 0.0118]], n ? sinew : muscle, { k: 0.007 });
      c.limb(id, [[s * 0.045 * l, -0.065 * l, 0.085 * l, 0.0125], [s * 0.012 * l, -0.105 * l, 0.092 * l, 0.0088]], flayed, { k: 0.007 });
      c.fang(id, [[s * 0.018 * l, -0.098 * l, 0.092 * l, 0.0085], [-s * 0.002, -0.122 * l, 0.086 * l, 0.006], [-s * 0.014, -0.14 * l, 0.072 * l, 0.0008]], nail, 7);
      c.stain(id, [s * 0.02, -0.09 * l, 0.09 * l], 0.02, blood, 0.85);
    });
    c.bake(0.0062, 0.0012, 50, 0.01);
    // Capuz de saco, rasgado na frente e amarrado no pescoço.
    c.mass(HEAD, [0, 0.055, -0.03], [0.135, 0.15, 0.16], sack, { k: 0.03 });
    c.limb(HEAD, [[0, 0.19, -0.06, 0.04], [0.01, 0.2, -0.16, 0.03], [0.02, 0.13, -0.24, 0.012]], sack, { k: 0.05, smooth: 3 });
    for (let i = 0; i < 9; i++) {
      const a = 0.55 + (i / 8) * 5.2;
      c.limb(HEAD, [[Math.sin(a) * 0.122, -0.02, Math.cos(a) * 0.13 - 0.03, 0.02], [Math.sin(a) * 0.115, -0.1, Math.cos(a) * 0.12 - 0.045, 0.017], [Math.sin(a) * 0.125, -0.165 - 0.025 * (i % 3), Math.cos(a) * 0.125 - 0.06, 0.007]], i % 4 ? sack : soaked, { k: 0.03, smooth: 2 });
    }
    c.mass(HEAD, [0, 0.03, 0.005], [0.113, 0.135, 0.15], soaked, { k: 0.01, cut: true });
    c.mass(HEAD, [0, -0.01, 0.17], [0.108, 0.135, 0.15], soaked, { k: 0.014, cut: true });
    c.mass(HEAD, [0, -0.13, 0.0], [0.08, 0.1, 0.2], soaked, { k: 0.02, cut: true });
    // Borda grossa caída sobre a testa.
    c.limb(HEAD, [[-0.118, -0.05, 0.05, 0.0125], [-0.112, 0.06, 0.085, 0.015], [-0.055, 0.145, 0.095, 0.0165], [0.055, 0.148, 0.095, 0.0165], [0.112, 0.06, 0.085, 0.015], [0.118, -0.05, 0.05, 0.0125]], sack, { k: 0.018, smooth: 4 });
    c.stain(HEAD, [0.08, 0.12, 0.06], 0.06, soaked, 0.95);
    c.stain(HEAD, [-0.06, 0.17, -0.06], 0.07, soaked, 0.9);
    c.bake(0.0085, 0.003, 60, 0.014);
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
          r = 0.05 - 0.008 * u;
        wire.push([(wrist[0] - elbow[0]) * k + Math.cos(a) * r, (wrist[1] - elbow[1]) * k + Math.sin(a) * r * 0.8, (wrist[2] - elbow[2]) * k - Math.sin(a) * r * 0.5]);
      }
      c.solid(low, tube(wire, 0.0042, 5, 110), rust);
      // Restos no fio.
      for (const [k, l] of [[0.35, 0.1], [0.6, 0.15], [0.8, 0.07]] as const) {
        const p = at(spine.getPointAt(k).toArray());
        c.limb(fist, [[p[0], p[1] - 0.045 * (1 - k), p[2], 0.017], [p[0] + s * 0.005, p[1] - 0.05 - l * 0.5, p[2], 0.01], [p[0], p[1] - 0.05 - l, p[2], 0.0025]], k === 0.6 ? muscle : blood, { k: 0.01, smooth: 2 });
      }
    });
    c.bake(0.0085, 0.002, 40, 0.02);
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
    feel = FEEL.map((id) => f.bones[id]),
    lever = arms.map(({ up, low, fist }) => [up, low, fist].map((id) => f.bones[id]));
  const struts: Strut[] = legs.map(({ s, n, up, low, foot, knee, toe }, i) => ({
    joints: [f.bones[up], f.bones[low]],
    tip: new T.Vector3(toe[0] - knee[0], toe[1] - knee[1], toe[2] - knee[2]),
    bend: new T.Vector3(s, 1.1, [0.35, 0, -0.35][n]),
    foot: f.bones[foot],
    rest: [toe[0], toe[1], toe[2]],
    // Três apoiadas, três no ar.
    shift: (i % 3) * 0.5 + (i < 3 ? 0 : 0.5),
  }));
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
    const breath = Math.sin(b.t * (1.9 + 2 * b.hunt));
    chest.rotation.set((b.kill ? b.kill.pose.foe.bow : -rear) + 0.015 * breath, 0, 0);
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
    // Os dedos tateiam o ar e se abrem com a boca.
    const open = Math.max(0, rig.jaw.rotation.x - 0.1);
    feel.forEach((p, i) => {
      const s = i < 2 ? -1 : 1,
        w = b.t * (5 + 5 * b.hunt) + i * 1.7;
      p.rotation.set(0.12 * Math.sin(w) * still - 0.35 * open, s * (0.75 * open + 0.1 * Math.sin(w * 0.7) * still), s * 0.35 * open);
    });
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
  const settle = (b: Beat) => crawl(struts, rig.body.parent!, b, 0.3);
  // Alcança com o meio do gume: é ele que fecha no pescoço.
  const limb = (i: number) => {
    const { up, low, elbow } = arms[i],
      h = hold[i];
    return { joints: [f.bones[up], f.bones[low]], tip: new T.Vector3(h[0] - elbow[0], h[1] + 0.02 - elbow[1], h[2] + 0.46 - elbow[2]), bend: new T.Vector3(sides[i], -0.5, -0.5) };
  };
  return { carve, bones: f.bones, spit: wet.spit, limbs: { left: limb(0), right: limb(1) }, gaze: new T.Vector3(0, 0.03, 0.14), flex, settle, rooted: true };
}
/** Olhos de um lado: x, y, z e raio. */
const EYES = [
  [0.042, 0.034, 0.108, 0.0175],
  [0.034, 0.098, 0.103, 0.0115],
  [0.074, 0.058, 0.082, 0.0105],
] as const;
