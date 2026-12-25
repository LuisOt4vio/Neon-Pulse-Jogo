import * as T from "three";
import { Clay, type Bead, type Tone, type V3 } from "./sculpt";
import {
  Frame,
  GROUND,
  Tether,
  add,
  coil,
  crawl,
  dice,
  drool,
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
  type Strut,
} from "./beast";

// Vigia: o olho que nunca fecha direito. Um globo do tamanho de um tronco numa
// bola de carne, com pálpebras cheias de dentes: piscar é morder. A pupila é uma
// goela. Anda sobre quatro braços humanos esticados, segura um arpão em cada
// uma das outras duas mãos e arrasta pelo nervo o monitor em que assistia a tudo.

const flesh: Tone = { color: 0x43242a },
  wet: Tone = { color: 0x54272a },
  skin: Tone = { color: 0x57413f },
  bruise: Tone = { color: 0x291626 },
  meat: Tone = { color: 0x330b0b },
  raw: Tone = { color: 0x49110f },
  gut: Tone = { color: 0x471a1c },
  blood: Tone = { color: 0x1d0203 },
  sclera: Tone = { color: 0x75695a },
  vein: Tone = { color: 0x4a0a0c },
  bone: Tone = { color: 0x74674d },
  tooth: Tone = { color: 0x86744c },
  nail: Tone = { color: 0x18110f },
  pit: Tone = { color: 0x080203 },
  slime: Tone = { color: 0x4f4540, channel: -1, finish: [0.45, 0.06] },
  steel: Tone = { color: 0x65625a, channel: -1, finish: [0.7, 0.42] },
  iron: Tone = { color: 0x292d30, channel: -1, finish: [0.5, 0.58] },
  rust: Tone = { color: 0x3a1c10, channel: -1, finish: [0.2, 0.88] },
  casing: Tone = { color: 0x3f3b30, channel: -1, finish: [0.05, 0.7] },
  glass: Tone = { color: 0x07080a, channel: -1, finish: [0.35, 0.08] },
  leather: Tone = { color: 0x17100c, channel: -4, finish: [0, 0.6] },
  rope: Tone = { color: 0x3a3020, channel: -4, finish: [0, 0.95] },
  violet: Tone = { color: 0x8b58c9, channel: 1 },
  spark: Tone = { color: 0x9a6ad6, channel: 4 },
  screen: Tone = { color: 0x6f58a8, channel: 3 };

const EYE: V3 = [0, 0.03, 0.13],
  R = 0.3,
  /** Raio da íris e da pupila em repouso. */
  IRIS = 0.142,
  PUPIL = 0.052,
  LINKS = 14,
  GAP = 0.13;

export function watcher(rig: Rig): Beast {
  const f = new Frame(rig),
    BODY = 0,
    BALL = f.adopt(rig.head, BODY, ...EYE),
    LOWER = f.adopt(rig.jaw, BODY, ...EYE),
    UPPER = f.joint(BODY, ...EYE),
    HOLE = f.joint(BALL, ...EYE),
    MAST = f.joint(BODY, -0.02, 0.4, -0.12),
    CAMS = ([[-0.13, 0.63, -0.06], [0.1, 0.7, -0.1], [0.2, 0.52, -0.16]] as const).map(([x, y, z]) => f.joint(MAST, x, y, z));
  const sides = [-1, 1] as const;

  // ── Quatro patas: braços de gente, esticados até o chão ─────────────────
  type Leg = { s: number; up: number; low: number; foot: number; hip: V3; knee: V3; wrist: V3; out: V3 };
  const legs = sides.flatMap((s) =>
    ([[0.22, 0.66, 0.68], [-0.3, 0.74, -0.68]] as const).map(([hz, fx, fz], n): Leg => {
      const hip: V3 = [s * 0.33, -0.14, hz - 0.06],
        knee: V3 = [s * 0.82, 0.2 - 0.05 * n, fz * 0.66],
        wrist: V3 = [s * fx, GROUND + 0.115, fz],
        up = f.joint(BODY, ...hip),
        low = f.joint(up, ...knee),
        foot = f.joint(low, ...wrist);
      return { s, up, low, foot, hip, knee, wrist, out: [s * 0.62, -0.05, n ? -0.7 : 0.8] };
    }),
  );
  const flat: Grasp = { size: 1.62, bend: [0.02, 0.16, 0.14], long: 1.5, fan: 0.24, nail: 1.2, fat: 0.95, thumb: [0.3, 0.2] };
  const soles = legs.map(({ s, wrist, out }) => {
    // Palma para baixo, dedos para fora, polegar para o lado de dentro.
    const y = new T.Vector3(...(out as [number, number, number])).normalize().negate(),
      z = new T.Vector3(0, -1, 0).addScaledVector(y, y.y).normalize(),
      x = new T.Vector3().crossVectors(y, z);
    return placer([...wrist], new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(x, y, z)), s * (out[2] > 0 ? -1 : 1));
  });
  // ── Dois braços com arpão ───────────────────────────────────────────────
  const arms = sides.map((s) => {
    const shoulder: V3 = [s * 0.36, 0.1, 0.12],
      elbow: V3 = [s * 0.74, -0.2, 0.26],
      wrist: V3 = [s * 0.6, -0.24, 0.74],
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

  const nerve = Array.from({ length: LINKS }, (_, i) => f.joint(BODY, 0.02, -0.3 - i * GAP, -0.34)),
    tether = new Tether(rig.body, nerve.map((id) => f.bones[id]), GAP, 0.035, 0.175, 0.4),
    root0 = new T.Vector3(0.02, -0.3, -0.34);
  const ropes = ([[-0.16, 0.12, 0.3, 0.042], [0.13, 0.05, 0.38, 0.038], [0.02, 0.2, 0.24, 0.034], [-0.05, -0.12, 0.34, 0.04]] as const).map(([x, z, fall, r], i) => {
    const y = -0.34,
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
    [-0.62, -0.34, -0.1, 0.2, 0.48, 0.7].map((a) => ({ from: rim(a, 0.008), to: rim(a * 0.96, -0.012) })),
    ([[-0.5, 0.34], [-0.18, 0.46], [0.12, 0.3], [0.42, 0.42]] as const).map(([a, length]) => ({
      at: add(rim(a, -0.062), [Math.sin(a) * 0.012, 0, Math.cos(a) * 0.012]),
      run: [rim(a, 0.0), add(rim(a, -0.018), [Math.sin(a) * 0.017, 0, Math.cos(a) * 0.017]), add(rim(a, -0.042), [Math.sin(a) * 0.016, 0, Math.cos(a) * 0.016])],
      out: [Math.sin(a), 0, Math.cos(a)] as V3,
      length,
    })),
    { slime, blood },
    0.72,
  );

  function carve() {
    const c = new Clay(f.from),
      rnd = dice(0x3e11);
    // ── A bola de carne ───────────────────────────────────────────────────
    const lumps = 26;
    c.mass(BODY, [0, 0.0, -0.05], [0.42, 0.4, 0.4], flesh, { k: 0.06 });
    c.mass(BODY, [0, -0.16, -0.12], [0.33, 0.27, 0.34], wet, { k: 0.1 });
    for (let i = 0; i < lumps; i++) {
      // Gomos espalhados pela esfera, menos na frente do olho.
      const y = 1 - (2 * (i + 0.5)) / lumps,
        a = i * 2.39996,
        q = Math.sqrt(1 - y * y),
        x = Math.cos(a) * q,
        z = Math.sin(a) * q;
      if (z > 0.55 && Math.abs(y) < 0.7) continue;
      const g = 0.075 + 0.055 * rnd();
      c.mass(BODY, [x * 0.38, y * 0.36, -0.05 + z * 0.37], [g, g * (0.7 + 0.5 * rnd()), g], [flesh, wet, skin, bruise][i % 4], { k: 0.055 });
    }
    // Dobras em anel apertando o globo, como lábios.
    for (let n = 0; n < 4; n++) {
      const beads: Bead[] = [];
      for (let i = 0; i <= 20; i++) {
        const a = (i / 20) * Math.PI * 2,
          w = 0.02 * Math.sin(a * (3 + n) + n * 2);
        beads.push([Math.cos(a) * (0.365 + 0.02 * n + w), EYE[1] + Math.sin(a) * (0.335 + 0.02 * n + w), 0.265 - n * 0.075, 0.034 + 0.008 * Math.sin(a * 5 + n)]);
      }
      c.limb(BODY, beads, [wet, skin, flesh, bruise][n], { k: 0.026, smooth: 2 });
    }
    // Espinha por cima, onde os ferros foram cravados.
    for (let i = 0; i < 7; i++) {
      const a = 0.15 + i * 0.26;
      c.limb(BODY, [[0, Math.cos(a) * 0.4, -0.06 - Math.sin(a) * 0.4, 0.034], [0.006 * ((i % 3) - 1), Math.cos(a) * 0.475, -0.06 - Math.sin(a) * 0.475, 0.014]], bone, { k: 0.03 });
    }
    c.mass(BODY, [...EYE], [R + 0.05, R + 0.05, R + 0.05], meat, { k: 0.012, cut: true });
    c.mass(BODY, [0, EYE[1], 0.5], [0.335, 0.31, 0.3], raw, { k: 0.03, cut: true });
    // Barriga rasgada por baixo.
    c.mass(BODY, [0, -0.42, 0.06], [0.17, 0.1, 0.16], pit, { k: 0.03, cut: true });
    for (let i = 0; i < 9; i++) c.mass(BODY, [Math.sin(i * 0.7) * 0.15, -0.35, 0.06 + Math.cos(i * 0.7) * 0.14], [0.04, 0.035, 0.04], i % 2 ? gut : raw, { k: 0.03 });
    for (const s of sides) {
      c.mass(BODY, [s * 0.34, 0.1, 0.1], [0.1, 0.1, 0.1], skin, { k: 0.06 });
      c.stain(BODY, [s * 0.3, 0.22, 0.1], 0.13, bruise, 0.85);
      c.stain(BODY, [s * 0.36, -0.1, 0.12], 0.13, blood, 0.85);
    }
    c.stain(BODY, [0, 0.36, 0.12], 0.17, blood, 0.8);
    c.stain(BODY, [0, 0.4, -0.12], 0.13, meat, 0.9);
    c.stain(BODY, [0, -0.36, 0.1], 0.2, blood, 0.9);
    c.stain(BODY, [-0.25, 0.1, -0.35], 0.16, bruise, 0.9);
    c.stain(BODY, [0.2, 0.0, -0.4], 0.14, skin, 0.7);
    // Olhos menores abertos na carne.
    const small = ([[-0.28, 0.3, 0.12, 0.034], [0.24, 0.35, 0.08, 0.027], [0.39, 0.16, -0.06, 0.03], [-0.42, 0.05, -0.05, 0.025], [0.32, -0.24, 0.12, 0.03], [-0.25, -0.29, 0.13, 0.024], [0.12, 0.42, -0.12, 0.022]] as const).map(([x, y, z, r]) => {
      const out = new T.Vector3(x, y, z + 0.05).normalize(),
        at = c.touch(BODY, add([x, y, z], out.clone().multiplyScalar(0.15).toArray()), add([x, y, z], out.clone().multiplyScalar(-0.2).toArray()));
      return { at, out, r };
    });
    for (const { at, out, r } of small) {
      c.mass(BODY, [...at], [r * 1.75, r * 1.75, r * 1.75], wet, { k: 0.03 });
      c.mass(BODY, add(at, out.clone().multiplyScalar(r * 1.2).toArray()), [r * 1.05, r * 0.8, r * 1.3], pit, { k: 0.008, cut: true });
    }
    c.bake(0.0162, 0.0055, 15, 0.05);
    for (const { at, out, r } of small) {
      const p = (d: number): V3 => add(at, out.clone().multiplyScalar(d).toArray());
      c.solid(BODY, knob(p(r * 0.62), r, r, r, 14), sclera);
      c.solid(BODY, knob(p(r * 1.22), r * 0.5, r * 0.5, r * 0.42, 12), spark);
      c.solid(BODY, knob(p(r * 1.58), r * 0.2, r * 0.24, r * 0.16, 9), pit);
    }

    eyeball(c);
    lids(c);

    // ── Patas ─────────────────────────────────────────────────────────────
    legs.forEach(({ s, up, low, hip, knee, wrist }, i) => {
      const u: V3 = [knee[0] - hip[0], knee[1] - hip[1], knee[2] - hip[2]],
        d: V3 = [wrist[0] - knee[0], wrist[1] - knee[1], wrist[2] - knee[2]],
        on = (v: V3, k: number, r: number, x = 0, y = 0, z = 0): Bead => [v[0] * k + x, v[1] * k + y, v[2] * k + z, r];
      c.limb(up, [on(u, -0.12, 0.1), on(u, 0.25, 0.082), on(u, 0.7, 0.056), on(u, 1, 0.058)], skin, { k: 0.04, smooth: 3 });
      c.limb(up, [on(u, 0.05, 0.03, 0, 0.055), on(u, 0.45, 0.036, 0, 0.045), on(u, 0.92, 0.016, 0, 0.035)], raw, { k: 0.024, smooth: 3 });
      // Cotovelo furando a pele.
      c.mass(low, [0, 0.02, 0], [0.052, 0.062, 0.052], bone, { k: 0.022 });
      c.limb(low, [on(d, 0, 0.052), on(d, 0.2, 0.06, s * 0.02), on(d, 0.55, 0.038, s * 0.015), on(d, 0.85, 0.028), on(d, 1, 0.033)], i % 2 ? skin : flesh, { k: 0.03, smooth: 4 });
      for (const e of [-1, 1]) c.limb(low, [on(d, 0.08, 0.016, e * 0.03, 0, 0.03), on(d, 0.5, 0.012, e * 0.018, 0, 0.026), on(d, 0.97, 0.01, e * 0.014, 0, 0.018)], e > 0 ? raw : skin, { k: 0.016, smooth: 3 });
      if (i % 3 === 0) {
        c.limb(low, [on(d, 0.36, 0.024, 0, 0, 0.034), on(d, 0.6, 0.024, 0, 0, 0.028)], blood, { k: 0.016, cut: true });
        c.limb(low, [on(d, 0.33, 0.014, 0, 0, 0.012), on(d, 0.48, 0.012, 0, 0, 0.012), on(d, 0.64, 0.014, 0, 0, 0.01)], bone, { k: 0.008 });
      }
      c.stain(up, on(u, 0.1, 0).slice(0, 3) as unknown as V3, 0.12, blood, 0.85);
      c.stain(up, on(u, 0.95, 0).slice(0, 3) as unknown as V3, 0.08, meat, 0.85);
      c.stain(low, on(d, 0.4, 0).slice(0, 3) as unknown as V3, 0.13, bruise, 0.85);
      c.stain(low, on(d, 0.97, 0).slice(0, 3) as unknown as V3, 0.13, blood, 0.9);
    });
    // ── Braços dos arpões ─────────────────────────────────────────────────
    arms.forEach(({ up, low, shoulder, elbow, wrist }, i) => {
      const u: V3 = [elbow[0] - shoulder[0], elbow[1] - shoulder[1], elbow[2] - shoulder[2]],
        d: V3 = [wrist[0] - elbow[0], wrist[1] - elbow[1], wrist[2] - elbow[2]],
        on = (v: V3, k: number, r: number, y = 0): Bead => [v[0] * k, v[1] * k + y, v[2] * k, r];
      c.limb(up, [on(u, -0.1, 0.08), on(u, 0.3, 0.066), on(u, 0.72, 0.048), on(u, 1, 0.05)], skin, { k: 0.035, smooth: 3 });
      c.limb(up, [on(u, 0.0, 0.03, 0.045), on(u, 0.45, 0.034, 0.036), on(u, 0.9, 0.014, 0.028)], i ? raw : skin, { k: 0.02, smooth: 3 });
      c.mass(low, [0, 0, -0.012], [0.046, 0.046, 0.05], bone, { k: 0.02 });
      c.limb(low, [on(d, 0, 0.046), on(d, 0.3, 0.05), on(d, 0.75, 0.034), on(d, 1, 0.032)], skin, { k: 0.026, smooth: 3 });
      for (const y of [-0.02, 0.022]) c.limb(low, [on(d, 0.12, 0.014, y * 1.6), on(d, 0.6, 0.0105, y * 1.4), on(d, 0.98, 0.009, y)], y > 0 ? raw : skin, { k: 0.013, smooth: 2 });
      c.stain(low, on(d, 0.9, 0).slice(0, 3) as unknown as V3, 0.1, blood, 0.9);
      c.stain(up, on(u, 0.5, 0).slice(0, 3) as unknown as V3, 0.09, bruise, 0.9);
    });
    c.bake(0.0138, 0.003, 27, 0.028);
    legs.forEach(({ foot }, i) => hand(c, { wrist: foot, knuckle: foot, tip: foot, thumb: foot }, f.from, soles[i], flat, { skin, dark: bruise, nail, blood }));
    c.bake(0.0092, 0.0015, 42, 0.014);
    arms.forEach((_, i) => hand(c, FISTS[i], f.from, grips[i], shut, { skin, dark: flesh, nail, blood }));
    c.bake(0.0082, 0.0014, 46, 0.014);

    // ── Tripas e o nervo do monitor ───────────────────────────────────────
    ropes.forEach(({ a, b, fall, r }, i) => {
      const s = i % 2 ? 1 : -1;
      coil(c, a, [[-s * 0.02, 0.09, -0.02], [s * 0.04, 0.0, 0.03], [-s * 0.035, -fall * 0.45, 0.05], [0, -fall, 0.02]], r, i % 2 ? gut : wet);
      coil(c, b, [[0, 0, 0], [s * 0.055, -0.1, 0.0], [0, -0.21, 0.01], [-s * 0.055, -0.13, 0.03], [-s * 0.06, 0.0, 0.025]], r * 0.92, gut);
      c.limb(b, [[0, -0.22, 0.01, 0.013], [0.004, -0.38, 0.01, 0.003]], blood, { k: 0.01 });
      c.stain(b, [0, -0.14, 0.01], 0.08, blood, 0.75);
    });
    nerve.forEach((id, i) => {
      if (i === LINKS - 1) return;
      const r = 0.034 - 0.0012 * i;
      c.limb(id, [[0, 0.01, 0, r], [0.004 * Math.sin(i * 2), -GAP * 0.5, 0.004 * Math.cos(i * 2), r * 0.82], [0, -GAP, 0, r]], i % 3 ? wet : raw, { k: 0.02 });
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
    c.bake(0.0135, 0.0028, 28, 0.032);
    irons(c, TV);
    spitty.carve(c);
    return c.finish();
  }

  function eyeball(c: Clay) {
    const rnd = dice(0x71c5);
    c.mass(BALL, [0, 0, 0], [R, R, R], sclera, { k: 0.01 });
    // Veias inchadas correndo para a íris.
    for (let i = 0; i < 22; i++) {
      const a = (i / 22) * Math.PI * 2 + rnd() * 0.2,
        far = 1.35 + rnd() * 0.25,
        line: Bead[] = [];
      for (let n = 0; n <= 5; n++) {
        const b = far + (0.56 + rnd() * 0.14 - far) * (n / 5),
          w = a + 0.16 * Math.sin(n * 1.9 + i);
        line.push([Math.sin(b) * Math.cos(w) * R * 1.001, Math.sin(b) * Math.sin(w) * R * 1.001, Math.cos(b) * R * 1.001, 0.0062 - 0.0007 * n]);
      }
      c.limb(BALL, line, vein, { k: 0.008, smooth: 2 });
    }
    // A goela atrás da pupila.
    c.mass(BALL, [0, 0, 0.3], [IRIS - 0.006, IRIS - 0.006, 0.06], raw, { k: 0.012, cut: true });
    c.mass(BALL, [0, 0, 0.2], [0.12, 0.12, 0.23], meat, { k: 0.02, cut: true });
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2;
      c.stain(BALL, [Math.cos(a) * 0.19, Math.sin(a) * 0.19, 0.23], 0.05, i % 3 ? vein : blood, 0.65);
    }
    c.stain(BALL, [0, 0, 0.0], 0.14, pit, 0.9);
    c.bake(0.0112, 0.0008, 30, 0.02);
    // Três voltas de dentes goela abaixo.
    for (let row = 0; row < 3; row++) {
      const n = 15 - row * 2,
        r = 0.116 - row * 0.012,
        z = 0.205 - row * 0.062;
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2 + row * 0.2,
          l = 0.05 + 0.022 * rnd(),
          x = Math.cos(a),
          y = Math.sin(a);
        c.fang(BALL, [[x * r, y * r, z, 0.0105], [x * (r - l * 0.6), y * (r - l * 0.6), z + 0.016, 0.0075], [x * (r - l), y * (r - l), z + 0.006, 0.001]], rnd() < 0.2 ? nail : tooth, 7);
      }
    }
    // Íris: a borda de dentro segue a pupila; a de fora fica presa no globo.
    const rings = 12,
      around = 96,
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
        // Fibras finas e tortas, um anel claro junto da pupila e a borda preta.
        const fine = Math.abs(Math.sin(i * 1.9 + j * 0.13) * Math.cos(i * 0.73 + j * 0.31)),
          ray = 0.16 + 0.84 * fine ** 1.4,
          ring = 0.95 * Math.exp(-(((u - 0.2) / 0.13) ** 2)) + 0.42 * (1 - u) + 0.1;
        shade.push(ray * ring * (u < 0.06 ? 0.2 : u > 0.84 ? 0.08 : 1));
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
    c.solid(BALL, iris, violet);
    const color = iris.attributes.color,
      bones = iris.attributes.skinIndex,
      weights = iris.attributes.skinWeight;
    grow.forEach((g, i) => {
      color.setXYZ(i, color.getX(i) * shade[i], color.getY(i) * shade[i], color.getZ(i) * shade[i]);
      bones.setXYZW(i, HOLE, BALL, 0, 0);
      weights.setXYZW(i, g, 1 - g, 0, 0);
    });
    // Dentes na beira da pupila: abrem e fecham com ela.
    for (let i = 0; i < 17; i++) {
      const a = (i / 17) * Math.PI * 2,
        x = Math.cos(a),
        y = Math.sin(a),
        l = 0.017 + 0.008 * rnd();
      c.fang(HOLE, [[x * (PUPIL + 0.004), y * (PUPIL + 0.004), 0.269, 0.0052], [x * (PUPIL - l * 0.6), y * (PUPIL - l * 0.6), 0.279, 0.0034], [x * (PUPIL - l), y * (PUPIL - l), 0.276, 0.0006]], tooth, 6);
    }
    // Uma brasa mínima no fundo: a pupila é preta, com um ponto que encara.
    c.solid(BALL, knob([0, 0, -0.01], 0.013, 0.013, 0.01, 10), spark);
  }

  /** Duas pálpebras de carne com dentes no lugar dos cílios. */
  function lids(c: Clay) {
    const rnd = dice(0x2f6d);
    for (const [id, d] of [[UPPER, 1], [LOWER, -1]] as const) {
      const S = R + 0.046;
      c.mass(id, [0, 0, 0], [S, S, S], id === UPPER ? skin : flesh, { k: 0.01 });
      for (let n = 0; n < 5; n++) {
        const line: Bead[] = [];
        for (let i = 0; i <= 10; i++) {
          const a = -1.35 + (i / 10) * 2.7,
            e = 0.12 + n * 0.17 + 0.03 * Math.sin(i * 1.7 + n * 2);
          line.push([Math.sin(a) * Math.cos(e) * S, d * Math.sin(e) * S, Math.cos(a) * Math.cos(e) * S, 0.0135]);
        }
        c.limb(id, line, n % 2 ? wet : id === UPPER ? skin : bruise, { k: 0.018, smooth: 2 });
      }
      c.mass(id, [0, 0, 0], [R + 0.007, R + 0.007, R + 0.007], raw, { k: 0.006, cut: true });
      c.mass(id, [0, -d * 1.0, 0], [3, 1.0, 3], raw, { k: 0.01, cut: true });
      c.mass(id, [0, 0, -1.04], [3, 3, 1], raw, { k: 0.01, cut: true });
      // Gengiva na borda.
      const gum: Bead[] = [];
      for (let i = 0; i <= 14; i++) {
        const a = -1.45 + (i / 14) * 2.9;
        gum.push([Math.sin(a) * (R + 0.027), d * 0.012, Math.cos(a) * (R + 0.027), 0.0205 + 0.004 * Math.sin(i * 2.3)]);
      }
      c.limb(id, gum, raw, { k: 0.012, smooth: 2 });
      c.stain(id, [0.1, d * 0.05, 0.3], 0.1, blood, 0.9);
      c.stain(id, [-0.2, d * 0.1, 0.25], 0.09, blood, 0.8);
      c.stain(id, [-0.02, d * 0.2, 0.26], 0.1, bruise, 0.85);
      c.bake(0.0128, 0.0026, 32, 0.02);
      for (let i = 0; i < 27; i++) {
        if (rnd() < 0.08) continue;
        const a = -1.18 + (i / 26) * 2.36,
          l = (0.045 + 0.05 * rnd()) * (1 - 0.25 * Math.abs(a)),
          r = R + 0.03,
          lean = (rnd() - 0.5) * 0.1;
        c.fang(id, [[Math.sin(a) * r, d * 0.014, Math.cos(a) * r, 0.0098], [Math.sin(a + lean * 0.5) * (r + 0.022), -d * l * 0.45, Math.cos(a + lean * 0.5) * (r + 0.022), 0.0078], [Math.sin(a + lean) * (r + 0.012), -d * l, Math.cos(a + lean) * (r + 0.012), 0.001]], rnd() < 0.2 ? nail : tooth, 7);
      }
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
      c.limb(id, [[h[0], h[1], h[2], 0.026], [h[0] + 0.01, h[1] - 0.06, h[2] - 0.01, 0.018], [h[0] + 0.006, h[1] - 0.17, h[2], 0.004]], raw, { k: 0.02, smooth: 3 });
      c.limb(id, [[h[0], h[1] - 0.01, h[2] - 0.06, 0.018], [h[0] - 0.01, h[1] - 0.1, h[2] - 0.06, 0.004]], skin, { k: 0.02, smooth: 2 });
    });
    c.bake(0.0085, 0.002, 36, 0.02);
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
    // Aro de ferro cravado em volta do olho, com ganchos na carne.
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + 0.2,
        x = Math.cos(a),
        z = 0.315 - 0.02 * (i % 2),
        yy = Math.sin(a);
      c.solid(BODY, rod([x * 0.4, EYE[1] + yy * 0.37, z - 0.06], [x * 0.43, EYE[1] + yy * 0.4, z + 0.035], 0.0115, 0.0095, 7), i % 3 ? steel : rust);
      c.solid(BODY, rod([x * 0.428, EYE[1] + yy * 0.398, z + 0.026], [x * 0.434, EYE[1] + yy * 0.404, z + 0.044], 0.021, 0.021, 6), iron);
    }
    const ring: V3[] = [];
    for (let i = 0; i <= 40; i++) {
      const a = (i / 40) * 5.4 + 0.2;
      ring.push([Math.cos(a) * 0.427, EYE[1] + Math.sin(a) * 0.397, 0.335 + 0.01 * Math.sin(a * 3)]);
    }
    c.solid(BODY, tube(ring, 0.0085, 7, 60), rust);
  }

  const upper = f.bones[UPPER],
    hole = f.bones[HOLE],
    mast = f.bones[MAST],
    cams = CAMS.map((id) => f.bones[id]),
    lever = arms.map(({ up, low, fist }) => [up, low, fist].map((id) => f.bones[id])),
    anchor = new T.Vector3(),
    back = new T.Vector3(),
    away = new T.Vector3();
  const struts: Strut[] = legs.map(({ s, up, low, foot, wrist, knee, out }, i) => ({
    joints: [f.bones[up], f.bones[low]],
    tip: new T.Vector3(wrist[0] - knee[0], wrist[1] - knee[1], wrist[2] - knee[2]),
    bend: new T.Vector3(s, 0.9, Math.sign(out[2]) * 0.35),
    foot: f.bones[foot],
    rest: [wrist[0], wrist[1], wrist[2]],
    shift: [0, 0.5, 0.5, 0][i],
  }));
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
    crawl(struts, root, b, 0.24);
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
    flex,
    settle,
    rooted: true,
  };
}
