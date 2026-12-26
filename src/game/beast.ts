import * as T from "three";
import type { Leak, Spit } from "./carcass";
import type { Foot, March } from "./gait";
import type { Maul } from "./maul";
import { reach, type Limb, type Stage } from "./mauler";
import type { Heft, Weapon } from "./wield";
import { Clay, type Bead, type Tone, type V3 } from "./sculpt";

// O que os Firewalls de carne têm em comum: ossos, mãos, tripas, baba e ferros.
// Cada corpo (warden.ts, mimic.ts, watcher.ts, reaper.ts, archon.ts) é uma malha
// só, esculpida sobre estas articulações e vestida nelas pela Forge.

/** Altura da sola abaixo do tornozelo, a mesma em todos os andares. */
export const SOLE = -0.105;
/** Piso no espaço do corpo. */
export const GROUND = -1.52;

type SwayMaker = (
  parent: T.Group,
  at: [number, number, number],
  x: number,
  y: number,
  z: number,
  speed: number,
  phase?: number,
  walk?: number,
  behind?: number,
) => T.Group;
export type Rig = {
  body: T.Group;
  head: T.Group;
  jaw: T.Group;
  tail: T.Group;
  arms: T.Group[];
  elbows: T.Group[];
  legs: T.Group[];
  shins: T.Group[];
  paws: T.Group[];
  sway: SwayMaker;
};
/** Golpe de duas mãos, em três tempos de 0 a 1: ergue, desce e solta. */
export type Hew = {
  lift: number;
  blow: number;
  loose: number;
  /** O quanto a mão livre segura o cabo. */
  both: number;
  /** Onde a ponta pesada bate, no mundo. */
  mark: T.Vector3;
};
/** O estado do quadro que a animação comum entrega a cada corpo. */
export type Beat = {
  root: T.Object3D;
  t: number;
  dt: number;
  /** Fase da passada, em radianos, e o quanto ele anda (0–1). */
  phase: number;
  drive: number;
  alert: number;
  hunt: number;
  /** Golpe e preparação, 0–1. */
  snap: number;
  wind: number;
  voice: number;
  calm: boolean;
  stunned: boolean;
  /** Aviso do poder do andar (a onda do Warden e do Arconte), 0–1. */
  omen: number;
  /** Altura do piso no mundo. */
  floor: number;
  /** Fase da respiração, em radianos: puxa o ar enquanto o seno sobe. */
  air: number;
  /** Metros andados e o tamanho de um passo completo. */
  travel: number;
  cycle: number;
  /** Para que lado ele está virando (−1 a 1) e o quão perto da Kai (0–1). */
  turn: number;
  near: number;
  kill?: { pose: Maul; stage: Stage };
  hew?: Hew;
};
export type Beast = {
  /** Pernas presas no piso: atordoado, quem cai é o corpo, não a raiz. */
  rooted?: boolean;
  carve(): T.BufferGeometry;
  bones: T.Group[];
  spit: Spit;
  /** Quem agarra na cena da morte: à esquerda e à direita de quem o encara. */
  limbs: { left: Limb; right: Limb };
  /** De onde sai o olhar, no espaço da cabeça. */
  gaze: T.Vector3;
  /** Arma de cabo na mão direita (wield.ts). */
  weapon?: Weapon;
  /** O quanto alguma coisa dele raspa no chão, 0–1. */
  drag?: () => number;
  /** Marcha própria: a passada comum não mexe no tronco nem nas pernas dele. */
  gait?: March;
  /** Tronco e braços da marcha própria; roda antes de a mão pegar a arma. */
  walk?(b: Beat): void;
  /** Golpe próprio: põe o braço da arma e diz para onde ela aponta. */
  hew?(b: Beat): Heft | undefined;
  /** Pernas da marcha própria, com o tronco já no lugar. */
  tread?(b: Beat): void;
  /** Gestos do corpo. Na morte roda antes de o roteiro pôr o rosto no lugar. */
  flex(b: Beat): void;
  /** O que depende da pose final: pés no chão, correntes, cabelo a prumo. */
  settle?(b: Beat): void;
};

/** Barra do esqueleto: cada osso guarda onde nasce no corpo montado. */
export class Frame {
  readonly bones: T.Group[] = [];
  /** De onde a escultura mede cada osso. */
  readonly from: V3[] = [];
  private readonly at: V3[] = [];
  private readonly rig: Rig;
  constructor(rig: Rig) {
    this.rig = rig;
    this.adopt(rig.body, -1, 0, 0, 0);
  }
  /** Prende uma articulação já existente ao osso `up`, no ponto do corpo. */
  adopt(p: T.Group, up: number, x: number, y: number, z: number, whole: boolean | V3 = false) {
    if (up >= 0) {
      const o = this.at[up];
      p.position.set(x - o[0], y - o[1], z - o[2]);
      if (p.parent !== this.bones[up]) this.bones[up].add(p);
    }
    this.at.push([x, y, z]);
    // `whole`: esculpido em coordenadas do corpo, ou de outro ponto dele.
    this.from.push(whole === true ? [0, 0, 0] : whole || [x, y, z]);
    return this.bones.push(p) - 1;
  }
  joint(up: number, x: number, y: number, z: number, whole: boolean | V3 = false) {
    return this.adopt(new T.Group(), up, x, y, z, whole);
  }
  /** Osso que balança sozinho (ver sways em Corruption.ts). */
  hang(
    up: number,
    [x, y, z]: V3,
    [sx, sy, sz]: V3,
    speed: number,
    phase = 0,
    walk = 0,
    behind = Infinity,
    whole: boolean | V3 = false,
  ) {
    const o = this.at[up],
      p = this.rig.sway(
        this.bones[up],
        [x - o[0], y - o[1], z - o[2]],
        sx,
        sy,
        sz,
        speed,
        phase,
        walk,
        behind,
      );
    return this.adopt(p, up, x, y, z, whole);
  }
  place(id: number): V3 {
    return this.at[id];
  }
}

export const vec = (p: V3) => new T.Vector3(p[0], p[1], p[2]);
export const add = (a: V3, b: V3): V3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
/** Sorteio fixo: o mesmo corpo em toda partida. */
export const dice = (seed: number) => () =>
  (seed = (Math.imul(seed, 48271) >>> 0) % 2147483647) / 2147483647;

// ── Ferragens ─────────────────────────────────────────────────────────────
export const tube = (pts: readonly V3[], r: number, around = 7, steps = 0) =>
  new T.TubeGeometry(
    new T.CatmullRomCurve3(pts.map(vec)),
    steps || Math.max(6, pts.length * 6),
    r,
    around,
  );
export const rod = (a: V3, b: V3, r: number, r2 = r, around = 9) => {
  const from = vec(a),
    axis = vec(b).sub(from);
  return new T.CylinderGeometry(r2, r, axis.length(), around)
    .applyQuaternion(
      new T.Quaternion().setFromUnitVectors(
        new T.Vector3(0, 1, 0),
        axis.clone().normalize(),
      ),
    )
    .translate(...from.addScaledVector(axis, 0.5).toArray());
};
/** Bola achatada: parafuso, rebite, olho. */
export const knob = (at: V3, x: number, y = x, z = x, detail = 9) =>
  new T.SphereGeometry(1, detail, Math.max(5, detail - 2))
    .scale(x, y, z)
    .translate(...(at as [number, number, number]));
/** Chapa: contorno no plano XY com espessura e quina chanfrada. */
export function plate(outline: readonly (readonly [number, number])[], thick: number, bevel = thick * 0.35) {
  const shape = new T.Shape(outline.map(([x, y]) => new T.Vector2(x, y))),
    geo = new T.ExtrudeGeometry(shape, {
      depth: Math.max(0.0005, thick - 2 * bevel),
      bevelEnabled: true,
      bevelThickness: bevel,
      bevelSize: bevel,
      bevelSegments: 1,
      curveSegments: 6,
    });
  geo.translate(0, 0, -thick / 2 + bevel);
  geo.computeVertexNormals();
  return indexed(geo);
}
/**
 * Lâmina de armadura: uma faixa em volta do tronco (elipse rx, rz), do ângulo a0
 * ao a1 a partir da frente. `flare` entorta a ponta da frente para fora.
 */
export function band(y: number, h: number, a0: number, a1: number, rx: number, rz: number, thick: number, flare = 0, drop = 0) {
  const n = 16,
    pos: number[] = [],
    index: number[] = [],
    ring = Array.from({ length: n + 1 }, (_, i) => {
      const u = i / n,
        a = a0 + (a1 - a0) * u,
        lift = flare * Math.max(0, 1 - u * 5) ** 2,
        // Borda rasgada nas pontas.
        tall = h * (0.5 - 0.12 * Math.max(0, 1 - u * 7)),
        p = (r: number, up: number): V3 => [Math.sin(a) * (rx + r + lift), y + up - drop * u, Math.cos(a) * (rz + r + lift)];
      return [p(thick, tall), p(thick * 1.25, 0), p(thick, -tall), p(0, -tall), p(0, tall)];
    });
  const quad = (a: V3, b: V3, c: V3, d: V3) => {
    const k = pos.length / 3;
    pos.push(...a, ...b, ...c, ...d);
    index.push(k, k + 1, k + 2, k, k + 2, k + 3);
  };
  for (let i = 0; i < n; i++) for (let j = 0; j < 5; j++) quad(ring[i][j], ring[i][(j + 1) % 5], ring[i + 1][(j + 1) % 5], ring[i + 1][j]);
  for (const [e, flip] of [[ring[0], false], [ring[n], true]] as const) {
    const [a, b, c, d, g] = e;
    if (flip) {
      quad(a, b, c, d);
      quad(a, d, g, g);
    } else {
      quad(d, c, b, a);
      quad(g, d, a, a);
    }
  }
  const geo = new T.BufferGeometry();
  geo.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
  geo.setAttribute("uv", new T.Float32BufferAttribute(new Float32Array((pos.length / 3) * 2), 2));
  // Vista de fora, a volta precisa ser anti-horária.
  if (a1 > a0) for (let i = 0; i < index.length; i += 3) [index[i], index[i + 1]] = [index[i + 1], index[i]];
  geo.setIndex(index);
  geo.computeVertexNormals();
  return geo;
}
/** As peças da malha única têm todas índice. */
export function indexed(geo: T.BufferGeometry) {
  if (!geo.index)
    geo.setIndex(Array.from({ length: geo.attributes.position.count }, (_, i) => i));
  return geo;
}

/** Leva uma peça do espaço da mão para o osso que nasce em `o`. */
export function cast(geo: T.BufferGeometry, to: Placer, o: V3) {
  const p = geo.attributes.position,
    [a, x, y, z] = [to(0, 0, 0), to(1, 0, 0), to(0, 1, 0), to(0, 0, 1)].map(vec);
  for (let i = 0; i < p.count; i++) {
    const q = to(p.getX(i), p.getY(i), p.getZ(i));
    p.setXYZ(i, q[0] - o[0], q[1] - o[1], q[2] - o[2]);
  }
  // Mão espelhada: as faces trocam de lado.
  if (x.sub(a).cross(y.sub(a)).dot(z.sub(a)) < 0) {
    const n = indexed(geo).index!;
    for (let i = 0; i < n.count; i += 3) {
      const k = n.getX(i);
      n.setX(i, n.getX(i + 1));
      n.setX(i + 1, k);
    }
  }
  geo.computeVertexNormals();
  return geo;
}

// ── Carne ─────────────────────────────────────────────────────────────────
/** Tripa: tubo com gomos. */
export function coil(c: Clay, id: number, pts: V3[], r: number, tone: Tone, k = 0.008) {
  const line = new T.CatmullRomCurve3(pts.map(vec)),
    n = Math.ceil(line.getLength() / (r * 0.62));
  c.limb(
    id,
    Array.from({ length: n + 1 }, (_, i): Bead => {
      const p = line.getPointAt(i / n);
      return [p.x, p.y, p.z, r * (0.84 + 0.18 * Math.abs(Math.sin(i * 0.85)))];
    }),
    tone,
    { k },
  );
}

/** Costura: pontos grossos atravessando a linha, colados na pele ainda mole. */
export function seam(c: Clay, id: number, line: V3[], out: V3, tone: Tone, { n = 9, wide = 0.016, r = 0.0032, gap = 0.1 } = {}) {
  const path = new T.CatmullRomCurve3(line.map(vec)),
    up = vec(out).normalize(),
    across = new T.Vector3(),
    p = new T.Vector3();
  for (let i = 0; i < n; i++) {
    const u = (i + 0.5) / n;
    path.getPointAt(u, p);
    across.crossVectors(path.getTangentAt(u), up).normalize().applyAxisAngle(up, 0.35 * Math.sin(i * 2.3));
    const at = (side: number, lift: number): V3 => {
      const q = p.clone().addScaledVector(across, side * wide),
        hit = c.touch(id, add(q.toArray(), up.clone().multiplyScalar(gap).toArray()), add(q.toArray(), up.clone().multiplyScalar(-gap).toArray()));
      return add(hit, up.clone().multiplyScalar(lift).toArray());
    };
    c.solid(id, tube([at(-1, -0.003), at(-0.8, 0.0035), at(0, 0.006), at(0.8, 0.0035), at(1, -0.003)], r, 5, 8), tone);
  }
}
/** Remendo de pele de outra pessoa, costurado por cima. */
export function patch(c: Clay, id: number, at: V3, out: V3, size: V3, tone: Tone, thread: Tone, { turn = 0, n = 13 } = {}) {
  const up = vec(out).normalize(),
    q = new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 0, 1), up).multiply(new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 0, 1), turn)),
    e = new T.Euler().setFromQuaternion(q),
    far = up.clone().multiplyScalar(0.12).toArray(),
    hit = c.touch(id, add(at, far), add(at, up.clone().multiplyScalar(-0.12).toArray())),
    ring = Array.from({ length: n + 1 }, (_, i): V3 => {
      const a = (i / n) * Math.PI * 2;
      return add(hit, new T.Vector3(Math.cos(a) * size[0] * 0.62, Math.sin(a) * size[1] * 0.62, 0).applyQuaternion(q).toArray());
    });
  c.mass(id, add(hit, up.clone().multiplyScalar(0.007 - size[2]).toArray()), size, tone, { k: 0.005, turn: [e.x, e.y, e.z] });
  seam(c, id, ring, out, thread, { n, wide: 0.012, r: 0.0026 });
}

/** Um rosto que não é dele: empurrando a pele por dentro ou preso na carne. */
export function visage(c: Clay, id: number, at: V3, out: V3, size: number, tones: { skin: Tone; hollow: Tone; blood: Tone }, spin = 0, k = 0.05) {
  const { skin, hollow, blood } = tones,
    q = new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 0, 1), vec(out).normalize()).multiply(new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 0, 1), spin)),
    e = new T.Euler().setFromQuaternion(q),
    turn: V3 = [e.x, e.y, e.z],
    p = (x: number, y: number, z: number): V3 => add(at, new T.Vector3(x, y, z).multiplyScalar(size).applyQuaternion(q).toArray()),
    b = (x: number, y: number, z: number, r: number): Bead => [...p(x, y, z), r * size] as unknown as Bead,
    m = (x: number, y: number, z: number): V3 => [x * size, y * size, z * size],
    soft = 0.02 * size;
  c.mass(id, p(0, 0, 0), m(0.09, 0.125, 0.085), skin, { k, turn });
  c.limb(id, [b(-0.055, 0.04, 0.066, 0.017), b(0, 0.03, 0.082, 0.014), b(0.055, 0.04, 0.066, 0.017)], skin, { k: soft });
  c.limb(id, [b(0, 0.03, 0.084, 0.01), b(0, -0.008, 0.104, 0.015)], skin, { k: soft * 0.8 });
  c.limb(id, [b(-0.05, -0.012, 0.066, 0.017), b(-0.04, -0.075, 0.056, 0.012), b(0, -0.1, 0.06, 0.018), b(0.04, -0.075, 0.056, 0.012), b(0.05, -0.012, 0.066, 0.017)], skin, { k: soft * 0.9, smooth: 2 });
  for (const s of [-1, 1]) c.mass(id, p(s * 0.032, 0.016, 0.094), m(0.021, 0.0145, 0.032), hollow, { k: soft * 0.6, cut: true, turn });
  c.mass(id, p(0, -0.055, 0.09), m(0.025, 0.034, 0.042), hollow, { k: soft * 0.6, cut: true, turn });
  c.stain(id, p(0, -0.05, 0.08), 0.055 * size, blood, 0.7);
}

/** Uma mão em três tempos: palma, primeira falange e o resto dos dedos. */
export type Palm = { wrist: number; knuckle: number; tip: number; thumb: number };
export type Grasp = {
  /** Tamanho em relação a uma mão humana. */
  size: number;
  /** Dobra de cada falange, em radianos (0: esticada). */
  bend: readonly [number, number, number];
  /** Comprimento e abertura dos dedos. */
  long?: number;
  fan?: number;
  fat?: number;
  thumb?: readonly [number, number];
  nail?: number;
};
/**
 * Espaço da mão: dedos para -Y, polegar para +X e palma virada para +Z, com o
 * pulso na origem. `to` leva cada ponto para o corpo montado.
 */
export type Placer = (x: number, y: number, z: number) => V3;
export function placer(origin: V3, turn: T.Quaternion, mirror = 1): Placer {
  const v = new T.Vector3();
  return (x, y, z) => {
    v.set(x * mirror, y, z).applyQuaternion(turn);
    return [v.x + origin[0], v.y + origin[1], v.z + origin[2]];
  };
}
/** Onde ficam as juntas dos dedos, para montar os ossos antes de esculpir. */
export function fingerAt(g: Grasp, f: number, joint: 0 | 1 | 2 | 3): V3 {
  const s = g.size,
    long = g.long ?? 1,
    reach = [0.92, 1, 0.95, 0.78][f],
    lengths = [0.05 * long, 0.034 * long, 0.027 * long],
    fan = (1.5 - f) * (g.fan ?? 0.1);
  let x = (1.5 - f) * 0.0215,
    y = -0.092 + 0.004 * Math.abs(f - 1.3),
    z = 0,
    a = 0;
  for (let j = 0; j < joint; j++) {
    a += g.bend[j];
    const l = lengths[j] * reach;
    x += Math.sin(fan) * l * Math.cos(a);
    y -= Math.cos(a) * Math.cos(fan) * l;
    z += Math.sin(a) * l;
  }
  return [x * s, y * s, z * s];
}
export function hand(
  c: Clay,
  ids: Palm,
  from: readonly V3[],
  to: Placer,
  g: Grasp,
  tones: { skin: Tone; dark: Tone; nail: Tone; blood: Tone },
) {
  const s = g.size,
    fat = g.fat ?? 1;
  // De ponto da mão para ponto do osso.
  const at = (id: number, x: number, y: number, z: number, r: number): Bead => {
    const p = to(x, y, z),
      o = from[id];
    return [p[0] - o[0], p[1] - o[1], p[2] - o[2], r];
  };
  const { wrist, knuckle, tip, thumb } = ids,
    { skin, dark, nail, blood } = tones;
  // Palma: quatro metacarpos fundidos e a base do polegar.
  for (let f = 0; f < 4; f++) {
    const k = fingerAt(g, f, 0);
    c.limb(wrist, [at(wrist, k[0] * 0.42, 0.012 * s, 0, 0.0175 * s * fat), at(wrist, k[0] * 0.8, -0.05 * s, -0.001 * s, 0.0145 * s * fat), at(wrist, k[0], k[1], 0, 0.0128 * s * fat)], f % 2 ? dark : skin, { k: 0.012 * s, smooth: 2 });
    // Tendão nas costas da mão.
    c.limb(wrist, [at(wrist, k[0] * 0.4, -0.012 * s, -0.013 * s, 0.0036 * s), at(wrist, k[0] * 0.97, k[1] + 0.008 * s, -0.012 * s, 0.0042 * s)], skin, { k: 0.005 * s });
  }
  const [ta, tb] = g.thumb ?? [0.55, 0.35];
  const base: V3 = [0.03 * s, -0.022 * s, 0.008 * s],
    t1: V3 = [base[0] + 0.03 * s * Math.cos(ta * 0.6), base[1] - 0.036 * s, base[2] + 0.034 * s * Math.sin(ta)],
    t2: V3 = [t1[0] + 0.012 * s * Math.cos(ta + tb) - 0.016 * s * Math.sin(tb), t1[1] - 0.034 * s * Math.cos(tb), t1[2] + 0.03 * s * Math.sin(ta + tb)];
  c.limb(wrist, [at(wrist, 0.012 * s, -0.004 * s, 0.004 * s, 0.017 * s * fat), at(wrist, ...base, 0.0165 * s * fat)], skin, { k: 0.014 * s });
  c.limb(thumb, [at(thumb, ...base, 0.0155 * s * fat), at(thumb, ...t1, 0.0118 * s * fat), at(thumb, ...t2, 0.0088 * s * fat)], skin, { k: 0.007 * s, smooth: 2 });
  const claw = g.nail ?? 1;
  const grow = (id: number, a: V3, b: V3, r: number) => {
    const d: V3 = [b[0] - a[0], b[1] - a[1], b[2] - a[2]],
      l = Math.hypot(...d) || 1,
      n = (0.03 * s * claw) / l;
    c.fang(id, [
      at(id, b[0] - d[0] * 0.18, b[1] - d[1] * 0.18, b[2] - d[2] * 0.18, r * 0.92),
      at(id, b[0] + d[0] * n * 0.5, b[1] + d[1] * n * 0.5, b[2] + d[2] * n * 0.5 + 0.002 * s, r * 0.62),
      at(id, b[0] + d[0] * n, b[1] + d[1] * n, b[2] + d[2] * n + 0.006 * s, r * 0.1),
    ].map((p): Bead => [p[0], p[1], p[2], Math.max(0.0008, p[3])]), nail, 6);
  };
  grow(thumb, t1, t2, 0.0088 * s * fat);
  for (let f = 0; f < 4; f++) {
    const [a, b, d, e] = ([0, 1, 2, 3] as const).map((j) => fingerAt(g, f, j)),
      r = [0.0118, 0.0122, 0.0116, 0.0102][f] * s * fat;
    c.limb(knuckle, [at(knuckle, ...a, r * 1.08), at(knuckle, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2, r * 0.9), at(knuckle, ...b, r)], f % 2 ? skin : dark, { k: 0.005 * s });
    c.mass(knuckle, at(knuckle, ...a, 0).slice(0, 3) as unknown as V3, [r * 1.25, r * 1.2, r * 1.25], skin, { k: 0.006 * s });
    c.limb(tip, [at(tip, ...b, r * 1.02), at(tip, ...d, r * 0.88), at(tip, ...e, r * 0.72)], f % 2 ? dark : skin, { k: 0.005 * s });
    grow(tip, d, e, r * 0.72);
    c.stain(tip, at(tip, ...e, 0).slice(0, 3) as unknown as V3, 0.02 * s, blood, 0.8);
  }
}
/** Cria os ossos de uma mão a partir do pulso já montado. */
export function palm(f: Frame, wrist: number, to: Placer, g: Grasp): Palm {
  const mid = (j: 0 | 1): V3 => {
      const a = fingerAt(g, 1, j),
        b = fingerAt(g, 2, j);
      return to((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2);
    },
    knuckle = f.joint(wrist, ...mid(0)),
    tip = f.joint(knuckle, ...mid(1)),
    thumb = f.joint(wrist, ...to(0.03 * g.size, -0.022 * g.size, 0.008 * g.size));
  return { wrist, knuckle, tip, thumb };
}

/**
 * Mão que anda: os nós dobram ao contrário do pulso, para os dedos ficarem no
 * piso, e nunca deixam uma ponta passar dele. Devolve quem faz isso a cada quadro.
 */
export function splay(f: Frame, { wrist, knuckle }: Palm, to: Placer, g: Grasp) {
  const bone = f.bones[knuckle],
    root = f.place(wrist),
    mid = f.place(knuckle),
    high = mid[1] - root[1],
    ahead = mid[2] - root[2],
    tips = [0, 1, 2, 3].map((n) => {
      const last = fingerAt(g, n, 2),
        end = fingerAt(g, n, 3),
        // A unha segue o dedo além da última junta.
        past = (i: 0 | 1 | 2) => end[i] + (end[i] - last[i]) * 0.6 * (g.nail ?? 1),
        tip = to(past(0), past(1), past(2)),
        down = mid[1] - tip[1],
        out = tip[2] - mid[2];
      return { long: Math.hypot(down, out), rest: Math.atan2(out, down) };
    });
  return (foot: Foot) => {
    const { pitch, down, y } = foot,
      room = y + high * Math.cos(pitch) - ahead * Math.sin(pitch);
    let left = down ? 0 : 0.38 * pitch;
    for (const { long, rest } of tips) if (room < long) left = Math.min(left, rest - Math.acos(Math.max(-1, room / long)));
    bone.rotation.x = left - pitch;
  };
}

// ── Baba ──────────────────────────────────────────────────────────────────
const SPAN = 0.2;
type Web = { from: V3; to: V3 };
type Drip = {
  /** Borda do lábio de baixo, no corpo montado, e o caminho até ela. */
  at: V3;
  run?: V3[];
  out: V3;
  length: number;
};
/**
 * Fios entre as arcadas e fios que escorrem do lábio. Os pontos são do corpo
 * montado com a boca fechada; quem estica tudo é slobber() (carcass.ts).
 */
export function drool(
  f: Frame,
  head: number,
  jaw: number,
  webs: Web[],
  drips: Drip[],
  tones: { slime: Tone; blood: Tone },
  thick = 1,
) {
  const spit: Spit = { span: SPAN, webs: [], leaks: [] },
    jawAt = f.place(jaw);
  const strands = webs.map(({ from, to }) => {
    const id = f.joint(head, ...from);
    spit.webs.push({
      pivot: f.bones[id],
      tip: new T.Vector3(to[0] - jawAt[0], to[1] - jawAt[1], to[2] - jawAt[2]),
    });
    return id;
  });
  const falls = drips.map(({ at, out, length }, i) => {
    const id = f.joint(jaw, ...at),
      drop = f.joint(jaw, ...at);
    spit.leaks.push({
      pivot: f.bones[id],
      bead: f.bones[drop],
      out: vec(out).normalize(),
      length,
      rate: 0.12 + ((i * 0.37) % 1) * 0.08,
      clock: (i * 0.31 + 0.13) % 1,
      lag: new T.Vector3(),
      seen: 0,
    } satisfies Leak);
    return { id, drop };
  });
  const carve = (c: Clay) => {
    const { slime, blood } = tones;
    strands.forEach((id, i) =>
      c.solid(id, tube([[0, 0, 0], [0, -SPAN / 2, 0.012], [0, -SPAN, 0]], (i % 2 ? 0.0042 : 0.003) * thick, 5, 6), i % 4 === 3 ? blood : slime),
    );
    falls.forEach(({ id, drop }, i) => {
      const tone = i % 4 === 3 ? blood : slime,
        { at, run } = drips[i];
      if (run)
        c.solid(jaw, tube([...run, at].map((p): V3 => [p[0] - jawAt[0], p[1] - jawAt[1], p[2] - jawAt[2]]), 0.0088 * thick, 7, 14), tone);
      c.solid(jaw, knob([at[0] - jawAt[0], at[1] - jawAt[1], at[2] - jawAt[2]], 0.0102 * thick, 0.0145 * thick, 0.0108 * thick), tone);
      c.fang(id, [[0, 0.004, 0, 0.0095 * thick], [0, -0.1 * SPAN, 0, 0.005 * thick], [0, -0.5 * SPAN, 0, 0.0028 * thick], [0, -SPAN, 0, 0.0038 * thick]], tone, 7);
      c.solid(drop, knob([0, 0, 0], 0.0106 * thick, 0.0132 * thick, 0.0106 * thick), tone);
    });
  };
  return { spit, carve };
}

// ── Corrente solta ────────────────────────────────────────────────────────
const bodyQ = new T.Quaternion(),
  linkQ = new T.Quaternion(),
  flatQ = new T.Quaternion(),
  lying = new T.Matrix4(),
  ridge = new T.Vector3(),
  wide = new T.Vector3(),
  DOWN = new T.Vector3(0, -1, 0),
  step = new T.Vector3(),
  hold = new T.Vector3();
/**
 * O que ele arrasta: uma fila de nós no mundo, com peso, piso e atrito. Os ossos
 * são filhos diretos do corpo e só recebem posição e direção prontas.
 */
export class Tether {
  /** O quanto está raspando no chão agora (0–1), para o som. */
  scrape = 0;
  private readonly now: T.Vector3[];
  private readonly old: T.Vector3[];
  private readonly body: T.Group;
  private readonly links: T.Group[];
  private readonly gap: number;
  private readonly radius: number;
  private readonly end: number;
  private readonly long: number;
  private fresh = true;
  constructor(body: T.Group, links: T.Group[], gap: number, radius: number, end = radius, long = 0) {
    this.body = body;
    this.links = links;
    this.gap = gap;
    this.radius = radius;
    this.end = end;
    this.long = long;
    // Peça solta: repousa onde cair, e não numa pose fixa.
    for (const p of links) p.name = "solto";
    this.now = links.map(() => new T.Vector3());
    this.old = links.map(() => new T.Vector3());
  }
  /**
   * `end`: folga da ponta até o piso; `long`: o comprimento do que vai nela.
   * `anchor`: onde a ponta de cima está presa, no mundo. `pin`: para onde a ponta
   * solta é puxada na cena da morte.
   */
  update(anchor: T.Vector3, floor: number, dt: number, back: T.Vector3, pin?: { at: T.Vector3; w: number }) {
    const { now, old, links, gap, radius, end, long } = this,
      last = now.length - 1;
    // Mudou de lugar de uma vez (andar novo, corte de cena): recomeça estendida.
    if (this.fresh || now[0].distanceToSquared(anchor) > 1.2) {
      this.fresh = false;
      now.forEach((p, i) => {
        p.copy(anchor);
        const drop = Math.min(i * gap, Math.max(0, anchor.y - floor - radius));
        p.y -= drop;
        p.addScaledVector(back, i * gap - drop);
        old[i].copy(p);
      });
    }
    const h = Math.min(dt, 0.034),
      moved = hold.copy(now[last]).sub(old[last]).length();
    let touching = 0;
    for (let i = 1; i <= last; i++) {
      const p = now[i],
        low = floor + (i === last ? end : radius);
      step.copy(p).sub(old[i]).clampLength(0, 0.4);
      old[i].copy(p);
      const onFloor = p.y <= low + 0.004;
      if (onFloor) touching++;
      step.multiplyScalar(onFloor ? 0.55 : 0.982);
      p.add(step);
      p.y -= 9.8 * h * h;
    }
    now[0].copy(anchor);
    for (let pass = 0; pass < 7; pass++) {
      for (let i = 1; i <= last; i++) {
        const a = now[i - 1],
          b = now[i];
        step.copy(b).sub(a);
        const d = step.length() || 1e-5,
          off = (d - gap) / d;
        if (i === 1) b.addScaledVector(step, -off);
        else {
          a.addScaledVector(step, off * 0.5);
          b.addScaledVector(step, -off * 0.5);
        }
      }
      if (pin && pin.w > 0) now[last].lerp(pin.at, pin.w);
      for (let i = 1; i <= last; i++) {
        const low = floor + (i === last ? end : radius);
        if (now[i].y < low) now[i].y = low;
      }
    }
    this.scrape = touching ? Math.min(1, moved / Math.max(1e-3, dt) / 1.6) : 0;
    // Do mundo para o corpo.
    this.body.updateWorldMatrix(true, false);
    this.body.getWorldQuaternion(bodyQ).invert();
    for (let i = 0; i <= last; i++) {
      const a = i < last ? now[i] : now[i - 1],
        b = i < last ? now[i + 1] : now[i];
      this.body.worldToLocal(links[i].position.copy(now[i]));
      step.copy(b).sub(a);
      if (step.lengthSq() < 1e-8) step.set(0, -1, 0);
      step.normalize();
      // O que vai na ponta (gancho, monitor) só pende até onde cabe: perto do
      // piso ele deita, com o lado chato para baixo, em vez de atravessar.
      const most = long && i === last ? T.MathUtils.clamp((now[i].y - floor - end) / long, 0, 1) : 1;
      if (most < 1) {
        if (step.y < -most) {
          step.y = 0;
          step.addScaledVector(back, 0.06).normalize().multiplyScalar(Math.sqrt(1 - most * most));
          step.y = -most;
        }
        ridge.set(0, 1, 0).addScaledVector(step, -step.y).normalize();
        wide.crossVectors(ridge, step).normalize();
        flatQ.setFromRotationMatrix(lying.makeBasis(wide, upright.copy(step).negate(), ridge)).premultiply(bodyQ);
      }
      links[i].quaternion.copy(linkQ.setFromUnitVectors(DOWN, step.applyQuaternion(bodyQ)));
      if (most < 1) links[i].quaternion.slerp(flatQ, 1 - most * most);
    }
  }
  get tip() {
    return this.now[this.now.length - 1];
  }
}
/** Elos de `count` nós, cada um pendurado para -Y a partir do próprio osso. */
export function chain(c: Clay, ids: readonly number[], gap: number, r: number, tone: Tone, dark: Tone) {
  ids.forEach((id, i) => {
    if (i === ids.length - 1) return;
    const n = Math.max(1, Math.round(gap / (r * 3.4))),
      pitch = gap / n;
    for (let j = 0; j < n; j++)
      c.solid(
        id,
        new T.TorusGeometry(r, r * 0.29, 6, 12)
          .scale(0.7, 1.24 * Math.max(1, pitch / (r * 3.4)), 1)
          .rotateY((i * n + j) % 2 ? Math.PI / 2 : 0)
          .translate(0, -(j + 0.5) * pitch, 0),
        (i + j) % 5 === 3 ? dark : tone,
      );
  });
}

// ── Pernas de aranha ──────────────────────────────────────────────────────
const plant = new T.Vector3(),
  rootQ = new T.Quaternion(),
  footQ = new T.Quaternion();
const step2 = new T.Euler(0, 0, 0, "YXZ"),
  tiltQ = new T.Quaternion();
/**
 * Leva cada pata ao ponto em que a marcha (crawl.ts) a cravou, com o corpo onde
 * estiver. `ground`: na cena da morte a raiz sai do lugar, mas o piso não.
 */
export function plod(struts: readonly (Limb & { foot: T.Group })[], feet: readonly Foot[], root: T.Object3D, ground = false) {
  root.updateWorldMatrix(true, true);
  root.getWorldQuaternion(rootQ);
  struts.forEach((s, i) => {
    const { x, y, z, pitch, yaw } = feet[i];
    for (const j of s.joints) j.quaternion.identity();
    root.localToWorld(plant.set(x, y + GROUND, z));
    if (ground) plant.y = y;
    reach(s, plant, 1);
    s.foot.parent!.getWorldQuaternion(footQ).invert();
    s.foot.quaternion.copy(footQ.multiply(rootQ)).multiply(tiltQ.setFromEuler(step2.set(pitch, yaw, 0)));
  });
}

const lean = new T.Quaternion(),
  held = new T.Quaternion(),
  upright = new T.Vector3(),
  UP = new T.Vector3(0, 1, 0);
/** Cabelo e penduricalhos caem a prumo, por mais que a cabeça tombe. */
export function droop(bones: T.Object3D[], amount = 0.9) {
  const from = bones[0].parent!;
  from.updateWorldMatrix(true, false);
  from.getWorldQuaternion(held);
  upright.set(0, 1, 0).applyQuaternion(held);
  lean.setFromUnitVectors(upright, UP).slerp(footQ.identity(), 1 - amount);
  // Do mundo para o espaço de quem segura as mechas.
  lean.multiply(held).premultiply(held.invert());
  for (const p of bones) p.quaternion.premultiply(lean);
}
