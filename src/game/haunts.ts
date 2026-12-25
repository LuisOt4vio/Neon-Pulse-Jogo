import type { Ghoul } from "./ghoulBody.ts";
import { N, at, cell, index, open } from "./maze.ts";

// Quem assombra cada andar, onde pode surgir e em que tempo. Sem DOM nem
// Three: tudo aqui é conta, e os testes conferem no labirinto de verdade.
export const haunts = [
  "runner",
  "still",
  "streak",
  "peeker",
  "turned",
  "crawler",
  "follower",
  "mirror",
] as const;
export type HauntKind = (typeof haunts)[number];
export type Body = "girl" | Ghoul;

/** O susto próprio de cada andar. */
export const MAIN: readonly HauntKind[] = [
  "runner", // a menina que corre
  "streak", // o vulto rápido demais
  "peeker", // alguém que espia da quina
  "turned", // o médico de costas
  "crawler", // o que anda no teto
  "follower", // os passos atrás de você
  "mirror", // a cópia da Kai
];
/** Quem dá o bote no susto grande de cada andar. */
export const STRIKER: readonly Body[] = [
  "girl",
  "husk",
  "hooded",
  "doctor",
  "husk",
  "hooded",
  "double",
];

/**
 * Ordem em que os sustos são tentados. O primeiro do andar é sempre o próprio
 * dele; depois entram os dos andares de baixo, e o último nunca se repete
 * enquanto outro couber no lugar.
 */
export function lineup(
  floor: number,
  last: HauntKind | undefined,
  rng: () => number = Math.random,
): HauntKind[] {
  const main = MAIN[floor];
  if (!last) return [main];
  const pool: HauntKind[] = ["still", ...MAIN.slice(0, floor)].filter(
    (kind) => kind !== last && kind !== main,
  ) as HauntKind[];
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  if (last === main) return [...pool, main];
  return rng() < 0.6
    ? [main, ...pool, last]
    : [pool[0], main, ...pool.slice(1), last].filter(Boolean);
}

// ── Lugares ──────────────────────────────────────────────────────────────
/** Meia largura do corredor: a parede fica a isto do meio. */
export const HALF = cell / 2;
/** Até onde uma figura recua para dentro de um corredor lateral. */
const DEEP = HALF + 3.2;

/** O corredor reto à frente do jogador. */
export type Lane = {
  /** Para a frente e para a direita, sempre em cima de um eixo. */
  ax: number;
  az: number;
  rx: number;
  rz: number;
  /** Células abertas em linha, a primeira é a do jogador. */
  cells: number[];
  /** Quanto o jogador está adiantado e à direita do meio da sua célula. */
  ahead: number;
  aside: number;
};
export function lane(
  x: number,
  z: number,
  yaw: number,
  reach = 7,
  tolerance = 0.6,
): Lane | undefined {
  const fx = -Math.sin(yaw),
    fz = -Math.cos(yaw),
    wide = Math.abs(fx) > Math.abs(fz);
  if (Math.max(Math.abs(fx), Math.abs(fz)) < Math.cos(tolerance)) return;
  const ax = wide ? Math.sign(fx) : 0,
    az = wide ? 0 : Math.sign(fz),
    rx = -az || 0,
    rz = ax,
    here = index(x, z);
  if (!open(here)) return;
  const cells = [here];
  while (cells.length <= reach) {
    const next = here + cells.length * (ax + az * N);
    if (!open(next)) break;
    cells.push(next);
  }
  const c = at(here);
  return {
    ax,
    az,
    rx,
    rz,
    cells,
    ahead: (x - c.x) * ax + (z - c.z) * az,
    aside: (x - c.x) * rx + (z - c.z) * rz,
  };
}
/** Distância, para a frente, do jogador até o meio da célula `i`. */
const depth = (l: Lane, i: number) => i * cell - l.ahead;
const opening = (l: Lane, i: number, side: number) =>
  open(l.cells[i] + side * (l.rx + l.rz * N));

/**
 * Um ponto dentro do corredor lateral da célula `i` está escondido pela quina?
 * `along` é a posição ao longo do corredor, a partir do meio da célula.
 */
export function tucked(
  l: Lane,
  i: number,
  lateral: number,
  along = 0,
  margin = 0.3,
) {
  const far = depth(l, i) + along,
    near = depth(l, i) - HALF;
  if (near <= 0.2) return false;
  const side = Math.sign(lateral),
    seen = l.aside + (lateral - l.aside) * (near / far);
  return seen * side > HALF + margin;
}

export type Pace = { x: number; z: number; heading: number };
/** Um caminho com as curvas arredondadas, medido em metros. */
export type Route = {
  points: Pace[];
  /** Distância percorrida até cada ponto. */
  marks: number[];
  length: number;
  /** Onde ele cruza o meio do corredor do jogador. */
  mid: number;
  /** Distância do jogador até esse cruzamento. */
  depth: number;
  /** Atravessa direto (dois lados abertos) ou segue pelo corredor. */
  straight: boolean;
};
function trace(corners: readonly (readonly [number, number])[], bend = 1.25) {
  const line: [number, number][] = [[...corners[0]]];
  for (let i = 1; i < corners.length - 1; i++) {
    const [ax, az] = corners[i - 1],
      [bx, bz] = corners[i],
      [cx, cz] = corners[i + 1],
      into = Math.hypot(bx - ax, bz - az),
      out = Math.hypot(cx - bx, cz - bz),
      r = Math.min(bend, into / 2, out / 2),
      px = bx - ((bx - ax) / into) * r,
      pz = bz - ((bz - az) / into) * r,
      qx = bx + ((cx - bx) / out) * r,
      qz = bz + ((cz - bz) / out) * r;
    for (let k = 0; k <= 8; k++) {
      const t = k / 8,
        u = 1 - t;
      line.push([
        u * u * px + 2 * u * t * bx + t * t * qx,
        u * u * pz + 2 * u * t * bz + t * t * qz,
      ]);
    }
  }
  line.push([...corners[corners.length - 1]]);
  const points: Pace[] = [],
    marks: number[] = [];
  let length = 0;
  line.forEach(([x, z], i) => {
    const [nx, nz] = line[Math.min(i + 1, line.length - 1)],
      [ox, oz] = line[Math.max(0, i - 1)];
    if (i) length += Math.hypot(x - ox, z - oz);
    marks.push(length);
    points.push({ x, z, heading: Math.atan2(nx - ox, nz - oz) });
  });
  return { points, marks, length };
}
/** Posição e rumo depois de andar `d` metros; passa reto do fim. */
export function follow(route: Route, d: number, out: Pace): Pace {
  const { points, marks } = route;
  let i = 1;
  while (i < marks.length - 1 && marks[i] < d) i++;
  const a = points[i - 1],
    b = points[i],
    t = (d - marks[i - 1]) / Math.max(1e-6, marks[i] - marks[i - 1]),
    turn = Math.atan2(
      Math.sin(b.heading - a.heading),
      Math.cos(b.heading - a.heading),
    );
  out.x = a.x + (b.x - a.x) * t;
  out.z = a.z + (b.z - a.z) * t;
  out.heading = a.heading + turn * Math.min(1, Math.max(0, t));
  return out;
}
/**
 * Uma travessia: sai de trás de uma quina e some atrás de outra, sem nascer
 * nem sumir à vista. Prefere cruzar o corredor; sem dois lados abertos, corre
 * por ele até a próxima abertura.
 */
export function crossing(
  l: Lane,
  near: number,
  far: number,
  rng: () => number = Math.random,
): Route | undefined {
  const straight: [number, number][] = [],
    turning: [number, number, number, number][] = [];
  for (let i = 1; i < l.cells.length; i++) {
    const d = depth(l, i);
    if (d < near || d > far) continue;
    const sides = [-1, 1].filter(
      (s) => opening(l, i, s) && tucked(l, i, s * DEEP),
    );
    if (sides.length === 2) straight.push([i, rng() < 0.5 ? -1 : 1]);
    for (const s of sides)
      for (let j = i + 1; j < Math.min(l.cells.length, i + 4); j++)
        for (const e of [-1, 1])
          if (opening(l, j, e) && tucked(l, j, e * DEEP))
            turning.push([i, s, j, e]);
  }
  const place = (i: number, lateral: number) => {
    const c = at(l.cells[i]);
    return [c.x + l.rx * lateral, c.z + l.rz * lateral] as const;
  };
  if (straight.length) {
    const [i, side] = straight[Math.floor(rng() * straight.length)],
      line = trace([place(i, side * DEEP), place(i, -side * DEEP)]);
    return { ...line, mid: DEEP, depth: depth(l, i), straight: true };
  }
  if (!turning.length) return;
  const [i, s, j, e] = turning[Math.floor(rng() * turning.length)],
    line = trace([
      place(i, s * DEEP),
      place(i, 0),
      place(j, 0),
      place(j, e * DEEP),
    ]);
  return { ...line, mid: DEEP, depth: depth(l, i), straight: false };
}

/**
 * Sai de um corredor lateral e vem na direção do jogador, parando a `stop`
 * metros dele. É por onde anda o que vem pelo teto.
 */
export function approach(
  l: Lane,
  near: number,
  far: number,
  stop: number,
  rng: () => number = Math.random,
): Route | undefined {
  const ways: [number, number][] = [];
  for (let i = 1; i < l.cells.length; i++) {
    const d = depth(l, i);
    if (d < near || d > far || d < stop + 1.4) continue;
    for (const s of [-1, 1])
      if (opening(l, i, s) && tucked(l, i, s * DEEP)) ways.push([i, s]);
  }
  if (!ways.length) return;
  const [i, s] = ways[Math.floor(rng() * ways.length)],
    c = at(l.cells[i]),
    d = depth(l, i),
    line = trace([
      [c.x + l.rx * s * DEEP, c.z + l.rz * s * DEEP],
      [c.x, c.z],
      [c.x - l.ax * (d - stop), c.z - l.az * (d - stop)],
    ]);
  return { ...line, mid: line.length, depth: stop, straight: false };
}

/** Atrás da quina mais próxima de um corredor lateral, de frente para a Kai. */
export type Nook = Pace & {
  /** Lado do corredor em que ele se esconde: 1 é a direita do jogador. */
  side: -1 | 1;
  depth: number;
};
/** Do corpo até a parede do corredor, e do corpo até a quina. */
export const HIDE = 0.44,
  BEHIND = 0.45;
export function nook(
  l: Lane,
  near: number,
  far: number,
  rng: () => number = Math.random,
): Nook | undefined {
  const spots: Nook[] = [];
  for (let i = 1; i < l.cells.length; i++) {
    const d = depth(l, i);
    if (d < near || d > far) continue;
    for (const side of [-1, 1] as const) {
      const lateral = side * (HALF + HIDE),
        along = BEHIND - HALF;
      if (
        !opening(l, i, side) ||
        !tucked(l, i, side * (HALF + 0.24), along, 0.02)
      )
        continue;
      const c = at(l.cells[i]);
      spots.push({
        x: c.x + l.rx * lateral + l.ax * along,
        z: c.z + l.rz * lateral + l.az * along,
        heading: Math.atan2(-l.ax, -l.az),
        side,
        depth: d + along,
      });
    }
  }
  return spots[Math.floor(rng() * spots.length)];
}
/** O jogador já andou tanto que a quina não esconde mais quem está atrás? */
export function exposed(n: Nook, x: number, z: number) {
  const sin = Math.sin(n.heading),
    cos = Math.cos(n.heading),
    along = (x - n.x) * sin + (z - n.z) * cos,
    across = (x - n.x) * cos - (z - n.z) * sin;
  return along <= BEHIND || (-n.side * across * BEHIND) / along > HIDE - 0.05;
}
/** Um ponto no meio do corredor, o mais fundo possível dentro da faixa. */
export function stand(l: Lane, near: number, far: number) {
  for (let i = l.cells.length - 1; i > 0; i--) {
    const d = depth(l, i);
    if (d < near || d > far) continue;
    const c = at(l.cells[i]);
    return {
      x: c.x,
      z: c.z,
      heading: Math.atan2(-l.ax, -l.az),
      depth: d,
      end: i === l.cells.length - 1,
    };
  }
}

// ── Tempos ───────────────────────────────────────────────────────────────
/**
 * Pisadas dadas entre duas distâncias. O pé toca o chão a um quarto e a três
 * quartos do ciclo da corrida; é aí, e só aí, que o som sai.
 */
export function footfalls(from: number, to: number, stride: number) {
  const beat = (d: number) => Math.floor(d / (stride / 2) - 0.5);
  return Math.max(0, beat(to) - beat(from));
}
/** Batidas de mãos e pés de quem engatinha, com as frações do ciclo. */
export function taps(
  from: number,
  to: number,
  cycle: number,
  beats: readonly number[],
) {
  let n = 0;
  for (const beat of beats)
    n += Math.floor(to / cycle - beat) - Math.floor(from / cycle - beat);
  return Math.max(0, n);
}

/** Luz falhando: o que estava ali some no escuro entre um estalo e outro. */
export const BLINK = { gone: 0.13, end: 0.42 } as const;
export function blink(age: number) {
  if (age < 0 || age >= BLINK.end) return 0;
  if (age < 0.05) return 0.9;
  if (age < 0.09) return 0.25;
  if (age < 0.24) return 1;
  if (age < 0.29) return 0.3;
  if (age < 0.35) return 0.85;
  return 0.2;
}

/**
 * O bote. A luz cai, ele chega com ela voltando, segura o rosto na lente e o
 * escuro o leva. `on`: há figura; `near`: metros entre o rosto e o olho.
 */
export const LUNGE = {
  cut: 0.09,
  hit: 0.24,
  gone: 0.98,
  back: 1.3,
  end: 1.8,
  calm: 1.5,
} as const;
export type Lunge = {
  on: boolean;
  near: number;
  /** 0–1: quanto já fechou em cima da câmera. */
  in: number;
  dark: number;
  shake: number;
  fade: number;
};
export function lunge(age: number, calm: boolean): Lunge {
  if (calm) {
    // Movimento reduzido: surge e some devagar, parado e mais longe.
    const fade = Math.min(1, age / 0.3, Math.max(0, LUNGE.calm - age) / 0.4);
    return {
      on: age < LUNGE.calm,
      near: 0.95,
      in: 0.35,
      dark: 0,
      shake: 0,
      fade: Math.max(0, fade),
    };
  }
  const { cut, hit, gone, back, end } = LUNGE,
    rush = Math.min(1, Math.max(0, (age - cut) / (hit - cut))),
    hold = Math.min(1, Math.max(0, (age - hit) / (gone - hit))),
    after = (age - back) / (end - back);
  return {
    on: age >= cut && age < gone,
    // Acelera até o rosto e continua empurrando, devagar.
    near: 2.6 - 2.1 * rush * rush - 0.07 * hold,
    in: rush,
    dark:
      age < cut || (age >= gone && age < back)
        ? 1
        : age >= back && age < end
          ? // A lâmpada volta aos trancos.
            Math.max(0, 1 - after * 1.15) *
            (Math.sin(after * 41) > -0.2 ? 0.35 : 1)
          : 0,
    shake:
      age < hit
        ? 0
        : age < gone
          ? 1 - 0.62 * hold
          : Math.max(0, 0.38 - (age - gone) * 1.2),
    fade: 1,
  };
}

/**
 * Volume do grito. Fica cheio enquanto o rosto está na tela e depois morre no
 * corredor, sem corte: cai sempre pela mesma proporção até sumir.
 */
export const SCREAM = {
  start: LUNGE.cut,
  hold: 0.82,
  end: 3.4,
  fall: 0.5,
} as const;
export function screamGain(age: number) {
  if (age <= 0 || age >= SCREAM.end) return 0;
  const attack = Math.min(1, age / 0.012);
  if (age <= SCREAM.hold) return attack;
  const tail = Math.exp(-(age - SCREAM.hold) / SCREAM.fall),
    rest = Math.min(1, (SCREAM.end - age) / 0.5);
  return tail * rest;
}
