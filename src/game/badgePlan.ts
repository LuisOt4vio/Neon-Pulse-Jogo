import {
  distance,
  levels,
  N,
  open,
  orbs,
  passages,
  records,
  seals,
  signSites,
} from "./maze.ts";
import { mixSeed, seeded } from "./variation.ts";

/**
 * Onde cada crachá do andar está preso e de quem ele é. Só contas: os suportes
 * são montados em dressing.ts e o crachá em si em badges.ts.
 */
const steps = [-N, 1, N, -1];

/** `max` por andar evita repetição; `wall` pede uma parede livre. */
export const mounts = {
  /** Cordão comprido, amarrado nos canos do teto. */
  cable: { wall: false, weight: 4, max: (q: number) => 2 + share(q, 0.2) },
  /** Corrente e gancho de carne. */
  chain: { wall: false, weight: 3, max: (q: number) => 1 + share(q, 0.1) },
  /** Pendurado embaixo de um casulo de cabos. */
  cocoon: { wall: false, weight: 2, max: (q: number) => 1 + share(q, 0.04) },
  /** Mão decepada que não soltou. */
  severed: { wall: false, weight: 2, max: (q: number) => 1 + share(q, 0.09) },
  /** Puxador torto de rack. */
  hook: { wall: true, weight: 4, max: (q: number) => 1 + share(q, 0.2) },
  /** Pregado na parede, atravessando o cartão. */
  nail: { wall: true, weight: 4, max: (q: number) => 1 + share(q, 0.14) },
  /** Braço que sai de dentro da parede. */
  arm: { wall: true, weight: 3, max: (q: number) => 1 + share(q, 0.06) },
  /** No pescoço de quem ficou sentado. */
  corpse: { wall: true, weight: 3, max: () => 1 },
} satisfies Record<
  string,
  { wall: boolean; weight: number; max: (level: number) => number }
>;
function share(level: number, part: number) {
  return Math.ceil(levels[level].quota * part);
}
export type Mount = keyof typeof mounts;
export type BadgeSite = {
  cell: number;
  kind: Mount;
  /** Lado da parede; nos soltos, o rumo do corredor. */
  step: number;
  /** Sorteio próprio, para o suporte variar sem mexer no resto do andar. */
  roll: number;
};

export function badgePlan(level: number, seed: number): BadgeSite[] {
  const random = seeded(mixSeed(seed, level, 4107)),
    taken = new Set<string>(),
    key = (id: number, step: number) => id + ":" + step;
  for (const m of [...seals, ...passages]) taken.add(key(m.cell, m.step));
  taken.add(key(records[level].id, 1));
  for (const { cell, wall } of signSites(level))
    taken.add(key(cell, steps[wall]));
  const sites = [...orbs].map((cell) => ({
    cell,
    order: random(),
    walls: steps.filter((s) => !open(cell + s) && !taken.has(key(cell, s))),
    ways: steps.filter((s) => open(cell + s)),
  }));
  // Quem não tem parede escolhe primeiro: só serve o que pende do teto.
  sites.sort(
    (a, b) =>
      +(a.walls.length > 0) - +(b.walls.length > 0) || a.order - b.order,
  );
  const placed: BadgeSite[] = [];
  const count = (kind: Mount) => placed.filter((p) => p.kind === kind).length;
  for (const { cell, walls, ways } of sites) {
    // De frente para um corredor, o cartão na parede é visto de longe.
    const facing = walls.filter((s) => open(cell - s));
    let total = 0;
    const options: [Mount, number][] = [];
    for (const kind of Object.keys(mounts) as Mount[]) {
      const m = mounts[kind],
        used = count(kind);
      if (used >= m.max(level) || (m.wall && !walls.length)) continue;
      if (kind === "nail" && !facing.length) continue;
      const near = placed.some(
        (p) => p.kind === kind && distance(p.cell, cell) < 7,
      );
      const w = (m.weight / (1 + 3 * used)) * (near ? 0.05 : 1);
      total += w;
      options.push([kind, w]);
    }
    let roll = random() * total,
      kind: Mount = "cable";
    for (const [name, w] of options) {
      kind = name;
      roll -= w;
      if (roll <= 0) break;
    }
    const from = !mounts[kind].wall ? ways : facing.length ? facing : walls;
    placed.push({
      cell,
      kind,
      step: from[Math.floor(random() * from.length)],
      roll: Math.floor(random() * 0xffffffff),
    });
  }
  return placed;
}

// ---- De quem é cada um. Índices da folha public/textures/badges.webp.
export const FACES = {
  /** 0 a 11 têm nome; daqui em diante ninguém mais sabe quem era. */
  unknown: 12,
  /** As seis outras Kais, da Sessão 01 à 06. */
  kai: 20,
  /** A de agora: "em uso". */
  self: 26,
  /** Isca do Mímico: a foto sem rosto. */
  blank: 27,
  back: 28,
} as const;

/**
 * As seis da memória 05, cada uma onde a história a deixou: a 06 acabou de ir
 * para a Triagem e a 01 desceu ao Coração e nunca mais saiu.
 */
const others: Record<number, number[]> = {
  2: [5],
  4: [1, 3],
  5: [4],
  6: [2, 0],
};

/** O maço do andar, na ordem em que os crachás são pegos. */
export function dealFaces(level: number, seed: number) {
  const random = seeded(mixSeed(seed, level, 911)),
    quota = levels[level].quota,
    pool = Array.from({ length: FACES.kai }, (_, i) => i);
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  const kin = (others[level] ?? []).map((s) => FACES.kai + s),
    last = level === levels.length - 1,
    deck = pool.slice(0, quota - kin.length - +last);
  // Triagem começa por ela (é a fala da Kai); nos outros, espalhadas.
  kin.forEach((face, i) =>
    deck.splice(
      level === 2 ? 0 : Math.round(((i + 1) / (kin.length + 1)) * deck.length),
      0,
      face,
    ),
  );
  if (last) deck.push(FACES.self);
  return deck;
}
export const isKai = (face: number) => face >= FACES.kai && face <= FACES.self;
/**
 * O próximo crachá a ser pego é sempre o próximo do maço, onde quer que a Kai
 * vá buscar. De longe não dá para ver a foto, então a troca não aparece.
 */
export const nextFace = (deck: number[], count: number) =>
  deck[Math.min(count, deck.length - 1)];

/**
 * Dá para pegar? `dx` e `dz` vão da Kai até o crachá. Ao lado vale, porque ela
 * passa correndo; às costas, só se estiver encostado nela.
 */
export function inReach(dx: number, dz: number, yaw: number) {
  const d = Math.hypot(dx, dz),
    ahead = -(dx * Math.sin(yaw) + dz * Math.cos(yaw)) / Math.max(d, 0.001);
  return d < 1.3 || (d < 2.4 && ahead > -0.4);
}

// ---- A mão esquerda da Kai: estica, agarra, olha e guarda.
export const GRAB = { any: 0.78, kin: 1.72 } as const;
const smooth = (a: number, b: number, t: number) => {
  const k = Math.max(0, Math.min(1, (t - a) / (b - a)));
  return k * k * (3 - 2 * k);
};
export type GrabPose = {
  reach: number;
  curl: number;
  /** 0 ainda no lugar, 1 na mão. */
  held: number;
  /** Quanto o cartão está virado para os olhos dela. */
  show: number;
  stow: number;
  done: boolean;
};
/** `kin`: um rosto igual ao dela segura o olhar por mais tempo. */
export function grabPose(t: number, kin: boolean): GrabPose {
  const end = GRAB[kin ? "kin" : "any"],
    stow = end - 0.26;
  return {
    reach: smooth(0, 0.18, t),
    curl: smooth(0.12, 0.25, t),
    held: smooth(0.18, 0.31, t),
    show: smooth(0.26, 0.46, t),
    stow: smooth(stow, end, t),
    done: t >= end,
  };
}
