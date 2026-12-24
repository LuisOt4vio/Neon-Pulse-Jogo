import { mixSeed, seeded, vary, type Mouth } from "./variation.ts";
const baseSize = 17,
  margin = 3;
export const N = baseSize + 2 * margin,
  mid = (N - 1) / 2,
  cell = 4.4;
// Vão e cabine do elevador na parede leste da célula central. A cabine ocupa
// a célula fechada vizinha e compartilha estas medidas com a geometria 3D.
export const lift = {
  halfWidth: 1,
  depth: 3,
  height: 3.02,
  wallHeight: 4.15,
  wallInset: 0.34,
  doorSpeed: 0.48,
} as const;
export const node = (x: number, z: number) => (z + margin) * N + x + margin;
export const start = node(1, 15),
  center = node(8, 8);
export const patrol = [node(15, 1), center, node(1, 1), node(15, 12)];
export const spawnNode = (level: number) => patrol[level === 1 ? 0 : 2];
export function hunterStart(level: number, previous = -1) {
  const walk = distances(start);
  const clue = clueSite(level);
  const candidates = cells.filter(
    (id) =>
      walk[id] >= 12 &&
      id !== center &&
      id !== records[level].id &&
      id !== clue &&
      !orbs.has(id) &&
      neighbors[id].length >= 2,
  );
  const fresh = candidates.filter((id) => id !== previous);
  return sample(fresh) ?? sample(candidates) ?? spawnNode(level);
}
const core = [
  "#################",
  "#...............#",
  "#.##.###.###.##.#",
  "#.##.###.###.##.#",
  "#........##.....#",
  "#.##.##.....###.#",
  "#.##.###.##.###.#",
  "#.##.###.##.###.#",
  "#....##..##.....#",
  "#.##.....##.###.#",
  "#.###.##.##.###.#",
  "#.###.##.##.###.#",
  "#.....##........#",
  "#.##.###.###.##.#",
  "#.##.###.###.##.#",
  "#...............#",
  "#################",
];

export const levels = [
  {
    name: "Sentinel",
    quota: 8,
    reinforcementAt: 8,
    speed: 5.66,
    tint: 0xff1638,
    intro:
      "Despertar. O Sentinel ainda acha que está te protegendo. Ele segue o seu rastro.",
    caught: "“Volte para a cama. Você está segura.”",
  },
  {
    name: "Interceptor",
    quota: 10,
    reinforcementAt: 9,
    speed: 5.98,
    tint: 0xff640b,
    intro:
      "Servidores. O Interceptor ouve o seu pânico antes dos passos. Ouviu o apito? Dobra a esquina.",
    caught: "ouviu você respirar",
  },
  {
    name: "Warden",
    quota: 12,
    reinforcementAt: 10,
    speed: 6.13,
    tint: 0xb02fff,
    intro:
      "Triagem. A luz do Warden procura quem ainda sente medo. Quando o anel passar, fica imóvel.",
    caught: "encontrou o seu medo",
  },
  {
    name: "Mímico",
    quota: 14,
    reinforcementAt: 11,
    speed: 6.32,
    tint: 0x13ecbb,
    intro:
      "Arquivo. O Mímico copia as vozes em que você confia. Até a minha. Não segue o chiado.",
    caught: "falou com a sua voz",
  },
  {
    name: "Vigia",
    quota: 16,
    reinforcementAt: 12,
    speed: 6.43,
    tint: 0x619aff,
    intro:
      "Vigilância. O Vigia não pisca, mas a luz trava ele. Mira a lanterna nele.",
    caught: "não esqueceu onde você hesitou",
  },
  {
    name: "Ceifador",
    quota: 18,
    reinforcementAt: 12,
    speed: 6.03,
    tint: 0xff386e,
    intro:
      "Núcleo. O Ceifador espera você se sentir segura e fecha o cerco. Se a tela falhar, muda de direção.",
    caught: "esperou você se sentir segura",
  },
  {
    name: "Arconte",
    quota: 20,
    reinforcementAt: 13,
    speed: 6.35,
    tint: 0xffbb54,
    intro:
      "Coração. O Arconte foi a primeira de nós. Ele alterna o pulso e a arrancada; o silêncio faz parte da caçada.",
    caught: "fechou a porta mais uma vez",
  },
];
export const chapters = [
  "WAKE UP",
  "DEAD SIGNAL",
  "DEAD SIGNAL",
  "GHOSTS IN THE MACHINE",
  "GHOSTS IN THE MACHINE",
  "GHOSTS IN THE MACHINE",
  "THE LAST PULSE",
];
export const sectors = [
  "Despertar",
  "Servidores",
  "Triagem",
  "Arquivo",
  "Vigilância",
  "Núcleo",
  "Coração",
];
const grids = [
  [1, 4, 8, 12, 15],
  [1, 5, 8, 11, 15],
].map((rows, k) =>
  Array.from({ length: baseSize }, (_, z) =>
    Array.from({ length: baseSize }, (_, x) => {
      if (!x || !z || x === 16 || z === 16) return "#";
      const columns = k ? [1, 5, 8, 11, 15] : [1, 4, 8, 12, 15];
      if (z === 8 && x > 8 && x < columns[3]) return "#";
      if (
        k &&
        ((z === 5 && x > 1 && x < 5) ||
          (x === 11 && z > 1 && z < 5) ||
          (z === 11 && x > 8 && x < 11) ||
          (x === 5 && z > 11 && z < 15))
      )
        return "#";
      return rows.includes(z) || columns.includes(x) ? "." : "#";
    }).join(""),
  ),
);
grids.push(core);
// As passagens são definidas por segmentos. As bordas formam rotas de retorno.
for (const [rows, cols, gaps] of [
  [
    [1, 3, 8, 11, 15],
    [1, 4, 8, 13, 15],
    [
      [4, 4, 4, 7],
      [9, 11, 12, 11],
      [2, 3, 3, 3],
    ],
  ],
  [
    [1, 5, 8, 13, 15],
    [1, 3, 8, 11, 15],
    [
      [4, 5, 7, 5],
      [11, 9, 11, 12],
      [3, 9, 3, 12],
    ],
  ],
  [
    [1, 4, 8, 10, 15],
    [1, 6, 8, 12, 15],
    [
      [2, 4, 5, 4],
      [9, 10, 11, 10],
      [6, 11, 6, 14],
    ],
  ],
  [
    [1, 3, 6, 8, 12, 15],
    [1, 4, 8, 11, 13, 15],
    [
      [2, 6, 3, 6],
      [4, 4, 4, 5],
      [12, 3, 14, 3],
      [13, 2, 13, 5],
      [5, 12, 7, 12],
      [11, 9, 11, 11],
      [9, 6, 10, 6],
    ],
  ],
] as [number[], number[], number[][]][]) {
  grids.push(
    Array.from({ length: baseSize }, (_, z) =>
      Array.from({ length: baseSize }, (_, x) => {
        if (
          x === 0 ||
          z === 0 ||
          x === 16 ||
          z === 16 ||
          (z === 8 && x > 8 && x < cols[3])
        )
          return "#";
        if (gaps.some(([a, b, c, d]) => x >= a && x <= c && z >= b && z <= d))
          return "#";
        return rows.includes(z) || cols.includes(x) ? "." : "#";
      }).join(""),
    ),
  );
}
// Alas externas ligadas ao perímetro antigo por pelo menos duas saídas.
// Retângulos em coordenadas locais. O interior de cada ala mantém um bloco de servidores.
const wings = [
  [],
  [[4, -2, 12, 1]],
  [
    [15, 3, 18, 12],
    [-2, 7, 1, 13],
  ],
  [
    [-2, 1, 1, 11],
    [4, 15, 14, 18],
    [6, -2, 12, 1],
  ],
  [
    [-2, 4, 1, 14],
    [1, -2, 11, 1],
    [15, 2, 18, 15],
    [7, 15, 13, 18],
  ],
  [
    [-2, 1, 1, 15],
    [2, -2, 14, 1],
    [15, 1, 18, 15],
    [2, 15, 14, 18],
  ],
  [
    [-2, -2, 18, 18],
    [1, -2, 15, 1],
    [1, 15, 15, 18],
    [-2, 1, 1, 15],
    [15, 1, 18, 15],
  ],
];
function expand(level: number, room = true) {
  const grid = Array.from({ length: N }, () => Array<string>(N).fill("#"));
  function carve(x: number, z: number) {
    grid[z + margin][x + margin] = ".";
  }
  grids[level].forEach((row, z) =>
    [...row].forEach((v, x) => {
      if (v === ".") carve(x, z);
    }),
  );
  for (const [x, z, x2, z2] of wings[level]) {
    for (let i = x; i <= x2; i++) {
      carve(i, z);
      carve(i, z2);
    }
    for (let j = z; j <= z2; j++) {
      carve(x, j);
      carve(x2, j);
    }
  }
  // Travessas e salas abertas mudam as linhas de visão e permitem atalhos.
  if (room && level >= 2) {
    const [cx, cz] = [
      [0, 0],
      [0, 0],
      [12, 4],
      [8, 11],
      [3, 5],
      [6, 10],
      [13, 6],
    ][level];
    for (let z = cz - 1; z <= cz + 1; z++)
      for (let x = cx - 1; x <= cx + 1; x++) carve(x, z);
  }
  if (level >= 5)
    for (let i = 0; i < 3; i++) {
      carve(16 + i, 8);
      carve(8, 16 + i);
    }
  if (level === 6)
    for (let i = 0; i < 3; i++) {
      carve(8, -i);
      carve(-i, 8);
    }
  // A face +z da célula inicial guarda a porta de chegada em todo andar.
  grid[Math.floor(start / N) + 1][start % N] = "#";
  return grid.map((row) => row.join(""));
}
export let matrix = expand(0);
export const open = (i: number) => matrix[Math.floor(i / N)]?.[i % N] === ".";
export let cells = Array.from({ length: N * N }, (_, i) => i).filter(open);
export let neighbors = Array.from({ length: N * N }, (_, i) =>
  [i - N, i + 1, i + N, i - 1].filter(open),
);
// Centros compartilhados. Só quem move um objeto precisa de uma cópia.
const centers = Array.from({ length: N * N }, (_, i) =>
  Object.freeze({ x: (i % N) * cell, z: Math.floor(i / N) * cell }),
);
export function at(i: number) {
  return centers[i];
}
export function index(x: number, z: number) {
  return Math.round(x / cell) + N * Math.round(z / cell);
}
const queue = new Uint16Array(N * N),
  prev = new Int16Array(N * N);
export function path(from: number, goal: number | Set<number>, avoid = -1) {
  prev.fill(-1);
  queue[0] = from;
  let end = 1;
  prev[from] = from;
  for (let j = 0; j < end; j++) {
    let p = queue[j];
    if (typeof goal === "number" ? p === goal : goal.has(p)) {
      const out = [p];
      while (p !== from) {
        p = prev[p];
        out.push(p);
      }
      return out.reverse();
    }
    for (const q of neighbors[p])
      if (prev[q] < 0 && q !== avoid) {
        prev[q] = p;
        queue[end++] = q;
      }
  }
  return [];
}
// Uma busca por origem, só quando surge o reforço ou a chave.
function distances(from: number) {
  const steps = new Int16Array(N * N).fill(-1);
  steps[from] = 0;
  queue[0] = from;
  let end = 1;
  for (let i = 0; i < end; i++) {
    const p = queue[i];
    for (const q of neighbors[p])
      if (steps[q] < 0) {
        steps[q] = steps[p] + 1;
        queue[end++] = q;
      }
  }
  return steps;
}
function sample(options: number[]): number | undefined {
  return options[Math.floor(Math.random() * options.length)];
}
// Console de manutenção em uma parede acessível, distante do painel âmbar.
export function clueSite(level: number) {
  const id = records[level].id;
  const sites = cells.filter(
    (i) =>
      i !== id &&
      i !== center &&
      i !== start &&
      !orbs.has(i) &&
      [1, -1, N, -N].some((d) => !open(i + d)),
  );
  const pool = sites.filter((i) => {
    const walk = path(start, i).length;
    return walk >= 4 && walk <= 11 && path(i, id).length >= 6;
  });
  const choices = pool.length ? pool : sites;
  return choices[(level * 17 + 3) % choices.length];
}
export function keyLocation(
  level: number,
  player: number,
  hunters: number[],
  last: number,
  blocked = -1,
) {
  const walk = distances(player),
    gate = distances(center),
    danger = hunters.map(distances);
  const minimum = 8 + level;
  const clear = (q: number) => spacing[q] >= clearance.key;
  // A chave nunca pode cair sobre o console de pista, mesmo quando outra
  // célula é bloqueada (por exemplo, para forçar o próximo candidato).
  const site = clueSite(level);
  const sites = cells.filter(
    (q) =>
      gate[q] >= 4 &&
      q !== records[level].id &&
      q !== site &&
      q !== blocked &&
      neighbors[q].length >= 2 &&
      walk[q] >= minimum &&
      danger.every((d) => d[q] >= 3) &&
      clear(q),
  );
  const preferred = sites.filter(
    (q) => q !== last && walk[q] <= minimum + 5 && gate[q] <= 16,
  );
  const reserve = cells.filter(
    (q) =>
      q !== center &&
      q !== site &&
      q !== blocked &&
      q !== records[level].id &&
      clear(q),
  );
  const fallback = cells.filter(
    (q) =>
      q !== center && q !== site && q !== blocked && q !== records[level].id,
  );
  return (
    sample(preferred) ??
    sample(sites.filter((q) => q !== last)) ??
    sites[0] ??
    (reserve.length ? reserve : fallback).reduce(
      (a, b) => (walk[b] > walk[a] ? b : a),
      (reserve.length ? reserve : fallback)[0] ?? player,
    )
  );
}
// Um passo do caminho mais curto sem montar o caminho inteiro.
// Retorna -1 quando a origem já é o destino ou não há rota.
export function nextStep(from: number, goal: number, avoid = -1) {
  if (from === goal) return -1;
  prev.fill(-1);
  queue[0] = from;
  prev[from] = from;
  let end = 1;
  for (let j = 0; j < end; j++) {
    const p = queue[j];
    for (const q of neighbors[p]) {
      if (prev[q] >= 0 || q === avoid) continue;
      prev[q] = p;
      if (q === goal) {
        let cur = q;
        while (prev[cur] !== from) cur = prev[cur];
        return cur;
      }
      queue[end++] = q;
    }
  }
  return -1;
}
// Distância em passos usando um buffer fixo, sem alocar arrays.
const scratch = new Int16Array(N * N).fill(-1);
export function distance(from: number, to: number) {
  if (from === to) return 0;
  scratch[from] = 0;
  queue[0] = from;
  let end = 1,
    found = -1;
  for (let i = 0; i < end && found < 0; i++) {
    const p = queue[i],
      next = scratch[p] + 1;
    for (const q of neighbors[p]) {
      if (scratch[q] >= 0) continue;
      scratch[q] = next;
      queue[end++] = q;
      if (q === to) {
        found = next;
        break;
      }
    }
  }
  for (let i = 0; i < end; i++) scratch[queue[i]] = -1;
  return found;
}
// Índice de parede igual ao usado pela geometria: 0 norte, 1 leste, 2 sul,
// 3 oeste. `signArrows` é o passo para onde a seta esquerda da placa aponta.
const signWalls = [-N, 1, N, -1],
  signArrows = [-1, -N, 1, N];
function signNoise(n: number) {
  const s = Math.sin(n) * 43758.5453;
  return s - Math.floor(s);
}
type SignCandidate = {
  cell: number;
  wall: number;
  dS: number;
  dC: number;
  dR: number;
  dClue: number;
  deg: number;
  nextDeg: number;
  turnAhead: boolean;
  onRoute: boolean;
};
// As placas de emergência não seguem mais cada célula do corredor: ficam
// apenas em pontos de orientação (saída do início, painel de memória,
// console de pista e chegada do elevador) e, nos andares maiores, num ponto
// extra bem afastado dos demais. A seta aponta para o próximo passo de uma
// rota real até a porta, por isso toda placa ajuda de fato.
export function signSites(level: number) {
  const target = cells.length > 140 ? 5 : 4;
  const fromStart = distances(start),
    fromCenter = distances(center),
    fromRecord = distances(records[level].id),
    fromClue = distances(clueSite(level)),
    route = fromStart[center];
  const candidates: SignCandidate[] = [];
  for (const id of cells) {
    if (id === center) continue;
    const next = nextStep(id, center);
    if (next < 0) continue;
    const wall = signArrows.indexOf(next - id);
    if (wall < 0 || open(id + signWalls[wall])) continue;
    const after = next === center ? -1 : nextStep(next, center);
    candidates.push({
      cell: id,
      wall,
      dS: fromStart[id],
      dC: fromCenter[id],
      dR: fromRecord[id],
      dClue: fromClue[id],
      deg: neighbors[id].length,
      nextDeg: neighbors[next].length,
      turnAhead: after >= 0 && after - next !== next - id,
      onRoute: fromStart[id] + fromCenter[id] === route,
    });
  }
  const chosen: SignCandidate[] = [];
  const free = (c: SignCandidate, gap: number) =>
    chosen.every((other) => distance(c.cell, other.cell) >= gap);
  const choose = (c: SignCandidate | undefined) => {
    if (c) chosen.push(c);
  };
  const nearest = (value: (c: SignCandidate) => number, limit: number) => {
    let best: SignCandidate | undefined;
    for (const c of candidates) {
      if (value(c) > limit || !free(c, 4)) continue;
      if (
        !best ||
        value(c) < value(best) ||
        (value(c) === value(best) && c.onRoute && !best.onRoute)
      )
        best = c;
    }
    choose(best);
  };
  // Saída do início: uma placa à frente, já na rota principal.
  const startOptions = candidates
    .filter((c) => c.dS >= 1 && c.dS <= 4 && c.onRoute)
    .sort((a, b) => Math.abs(a.dS - 2) - Math.abs(b.dS - 2) || a.dS - b.dS);
  choose(
    startOptions[0] ??
      candidates.filter((c) => c.dS >= 1).sort((a, b) => a.dS - b.dS)[0],
  );
  // Chegada do elevador: confirma a direção nos últimos corredores.
  const doorOptions = candidates
    .filter((c) => c.dC >= 1 && c.dC <= 3 && c.onRoute && free(c, 4))
    .sort((a, b) => a.dC - b.dC || a.dS - b.dS);
  choose(
    doorOptions[0] ??
      candidates
        .filter((c) => c.dC >= 1 && c.dC <= 3 && free(c, 4))
        .sort((a, b) => a.dC - b.dC || a.dS - b.dS)[0],
  );
  // Objetivos do andar: painel de memória e console de pista.
  nearest((c) => c.dR, 2);
  nearest((c) => c.dClue, 2);
  // Andares maiores ganham um ponto extra bem afastado, de preferência
  // junto a curvas e cruzamentos que ainda não têm placa.
  while (chosen.length < target) {
    let best: SignCandidate | undefined,
      bestScore = -Infinity;
    for (const c of candidates) {
      if (!free(c, 5)) continue;
      const spread = Math.min(
        ...chosen.map((other) => distance(c.cell, other.cell)),
      );
      let score = 0.45 * Math.min(spread, 10);
      if (c.turnAhead) score += 1.2;
      if (c.deg >= 3) score += 1.5;
      if (c.nextDeg >= 3) score += 1.1;
      if (c.onRoute) score += 0.5;
      score += signNoise(c.cell * 3.71 + level * 11.3) * 0.7;
      if (score > bestScore) {
        bestScore = score;
        best = c;
      }
    }
    if (!best) break;
    chosen.push(best);
  }
  return chosen.map(({ cell, wall }) => ({ cell, wall }));
}
export function reinforcement(
  level: number,
  player: number,
  lead: number,
  hidden: (i: number) => boolean,
) {
  const steps = distances(player),
    other = distances(lead),
    gate = distances(center);
  const valid = (q: number) =>
    steps[q] >= 9 && other[q] >= 6 && gate[q] >= 4 && q !== records[level].id;
  const sites = cells.filter((q) => valid(q) && hidden(q));
  const reserve = cells.filter(valid);
  const near = (list: number[]) => list.filter((q) => steps[q] <= 15);
  return (
    sample(near(sites)) ??
    sample(sites) ??
    sample(near(reserve)) ??
    sample(reserve)
  );
}
export const records = [
  { id: node(8, 11), code: "VOSS-01" },
  { id: node(11, 6), code: "ECHO-041" },
  { id: node(5, 10), code: "VOSS-02" },
  { id: node(13, 12), code: "OP-09" },
  { id: node(11, 6), code: "KAI-09" },
  { id: node(12, 9), code: "IRIS-00" },
  { id: node(11, 13), code: "UPLINK" },
];
const authoredRecords = records.map((r) => r.id);
export const orbs = new Set<number>();
// Distâncias mínimas em passos de corredor. Memórias nunca nascem perto do
// início, da porta central, do registro, do spawn dos Firewalls ou entre si;
// a chave também evita a vizinhança das memórias.
export const clearance = {
  memory: 5,
  start: 3,
  door: 4,
  key: 4,
} as const;
const spacing = new Int16Array(N * N).fill(999);
function updateSpacing(last: number) {
  const queue = [last];
  spacing[last] = 0;
  for (let j = 0; j < queue.length; j++) {
    const i = queue[j];
    for (const q of neighbors[i])
      if (spacing[q] > spacing[i] + 1) {
        spacing[q] = spacing[i] + 1;
        queue.push(q);
      }
  }
}
function shuffle(list: number[], random: () => number) {
  for (let i = list.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    const swap = list[i];
    list[i] = list[j];
    list[j] = swap;
  }
  return list;
}
/** Corredores lacrados e atalhos abertos nesta partida (vazio sem semente). */
export let seals: Mouth[] = [];
export let passages: Mouth[] = [];
export const isSealed = (id: number, step: number) =>
  seals.some((m) => m.cell === id && m.step === step);
function install(grid: string[]) {
  matrix = grid;
  cells = Array.from({ length: N * N }, (_, i) => i).filter(open);
  neighbors = Array.from({ length: N * N }, (_, i) =>
    [i - N, i + 1, i + N, i - 1].filter(open),
  );
}
/**
 * Monta o andar. Sem semente usa a planta desenhada; com semente, uma
 * variação dela (espelho, salas, atalhos e corredores lacrados) que respeita
 * as mesmas distâncias de jogo. A mesma semente devolve sempre o mesmo andar.
 */
export function loadFloor(level: number, seed?: number) {
  seals = [];
  passages = [];
  records[level].id = authoredRecords[level];
  if (seed !== undefined) {
    install(expand(level));
    const reference = distance(start, center);
    for (let attempt = 0; attempt < 60; attempt++) {
      const random = seeded(mixSeed(seed, level, attempt));
      const plan = vary(
        expand(level, false),
        {
          size: N,
          start,
          center,
          keep: [
            ...patrol,
            node(15, 15),
            node(1, 14),
            node(2, 15),
            ...Array.from({ length: 5 }, (_, i) => node(1 + i, 8)),
          ],
          solid: [],
          rooms: level < 2 ? 1 : 2,
          closures: level < 2 ? 1 : level < 5 ? 2 : 3,
          shortcuts: level < 2 ? 1 : 2,
        },
        random,
      );
      install(plan.grid);
      seals = plan.seals;
      passages = plan.passages;
      const way = distance(start, center);
      if (way < reference - 2 || way > reference + 8) continue;
      const site = recordSite(level, random);
      if (site === undefined) continue;
      records[level].id = site;
      if (scatter(level, random) && playable(level)) return;
    }
    // Rede de segurança: a planta desenhada sempre funciona.
    seals = [];
    passages = [];
    records[level].id = authoredRecords[level];
  }
  install(expand(level));
  scatter(level, Math.random);
}
/** O painel fica na parede leste de uma célula longe do início e da porta. */
function recordSite(level: number, random: () => number) {
  const fromStart = distances(start),
    fromDoor = distances(center);
  const taken = new Set([
    start,
    center,
    spawnNode(level),
    ...[...seals, ...passages].map((m) => m.cell),
  ]);
  const options = cells.filter(
    (i) =>
      !taken.has(i) &&
      !open(i + 1) &&
      i + 1 !== center + 1 &&
      neighbors[i].length >= 2 &&
      fromStart[i] >= 8 &&
      fromStart[i] <= 22 &&
      fromDoor[i] >= 3,
  );
  return options[Math.floor(random() * options.length)];
}
function playable(level: number) {
  if (!seals.length || !passages.length) return false;
  if (cells.some((i) => neighbors[i].length < 2)) return false;
  const record = records[level].id,
    fromStart = distances(start);
  const clue = clueSite(level);
  if (fromStart[clue] < 3 || fromStart[clue] > 10) return false;
  if (distance(clue, record) < 5) return false;
  if (signSites(level).length < 4) return false;
  const gate = distances(center),
    lead = distances(spawnNode(level));
  for (const player of orbs) {
    const walk = distances(player);
    let room = false;
    const spots = cells.filter(
      (q) =>
        walk[q] >= 8 + level &&
        gate[q] >= 4 &&
        lead[q] >= 3 &&
        q !== record &&
        q !== clue &&
        neighbors[q].length >= 2 &&
        spacing[q] >= clearance.key,
    );
    // Dois pontos afastados: o reforço nunca bloqueia os dois.
    if (spots.length > 1) {
      const from = distances(spots[0]);
      room = spots.some((q) => from[q] >= 6);
    }
    if (!room) return false;
    if (
      !cells.some(
        (q) => walk[q] >= 9 && lead[q] >= 6 && gate[q] >= 4 && q !== record,
      )
    )
      return false;
  }
  return true;
}
/** Espalha as memórias. Devolve falso quando precisou apertar a distância. */
function scatter(level: number, random: () => number) {
  spacing.fill(999);
  orbs.clear();
  const quota = levels[level].quota,
    forbidden = new Set([start, center, records[level].id, spawnNode(level)]),
    fromStart = distances(start),
    fromDoor = distances(center);
  const pool = cells.filter(
    (i) =>
      !forbidden.has(i) &&
      fromStart[i] >= clearance.start &&
      fromDoor[i] >= clearance.door,
  );
  // Amostragem aleatória gulosa com distância de corredor real. A folga é
  // relaxada apenas se uma ordem específica não conseguir completar a cota;
  // as tentativas normais preservam o espaçamento declarado em `clearance`.
  const pack = (gap: number, attempts: number) => {
    for (let attempt = 0; attempt < attempts; attempt++) {
      const chosen: number[] = [];
      spacing.fill(999);
      for (const i of shuffle(pool.slice(), random)) {
        if (spacing[i] < gap) continue;
        chosen.push(i);
        updateSpacing(i);
        if (chosen.length === quota) return chosen;
      }
    }
    return [];
  };
  let chosen = pack(clearance.memory, 48);
  const roomy = chosen.length === quota;
  if (chosen.length < quota) chosen = pack(clearance.memory - 1, 48);
  if (chosen.length < quota) chosen = pack(clearance.key, 48);
  if (chosen.length < quota) {
    // Último recurso determinístico: completa a cota sem ficar preso a uma
    // sequência degenerada de Math.random.
    spacing.fill(999);
    chosen = [];
    for (const i of pool) {
      if (spacing[i] < 1) continue;
      chosen.push(i);
      updateSpacing(i);
      if (chosen.length === quota) break;
    }
  }
  spacing.fill(999);
  for (const i of chosen) {
    orbs.add(i);
    updateSpacing(i);
  }
  return roomy;
}
loadFloor(0);
const adjacent = [-N - 1, -N, -N + 1, -1, 1, N - 1, N, N + 1];
function pushBox(
  pos: { x: number; z: number },
  x0: number,
  x1: number,
  z0: number,
  z1: number,
  r: number,
) {
  const a = pos.x - Math.max(x0, Math.min(pos.x, x1)),
    b = pos.z - Math.max(z0, Math.min(pos.z, z1));
  const squared = a * a + b * b;
  if (squared > 0 && squared < r * r) {
    const dist = Math.sqrt(squared);
    pos.x += a * (r / dist - 1);
    pos.z += b * (r / dist - 1);
  }
}
export function slide(
  pos: { x: number; z: number },
  dx: number,
  dz: number,
  liftOpen = false,
) {
  const r = 0.39;
  pos.x += dx;
  pos.z += dz;
  const base = index(pos.x, pos.z);
  const liftCell = center + 1;
  for (const d of adjacent) {
    const neighbor = base + d;
    if (open(neighbor)) continue;
    if (liftOpen && neighbor === liftCell) continue;
    const { x, z } = at(neighbor),
      h = cell / 2;
    pushBox(pos, x - h, x + h, z - h, z + h, r);
  }
  // Vão e cabine do elevador: a parede só é atravessável pelo vão central
  // quando a porta está aberta; batentes, laterais e fundo sempre colidem.
  if (liftOpen || base === liftCell) {
    const c = at(center),
      wallX = c.x + cell / 2,
      hw = lift.halfWidth,
      half = cell / 2;
    pushBox(pos, wallX - 0.09, wallX + 0.09, c.z - half, c.z - hw, r);
    pushBox(pos, wallX - 0.09, wallX + 0.09, c.z + hw, c.z + half, r);
    pushBox(pos, wallX, wallX + lift.depth, c.z - hw - 0.1, c.z - hw, r);
    pushBox(pos, wallX, wallX + lift.depth, c.z + hw, c.z + hw + 0.1, r);
    pushBox(
      pos,
      wallX + lift.depth,
      wallX + lift.depth + 0.1,
      c.z - hw - 0.1,
      c.z + hw + 0.1,
      r,
    );
    if (!liftOpen)
      pushBox(pos, wallX - 0.09, wallX + 0.09, c.z - hw, c.z + hw, r);
  }
}
export function predict(i: number, vx: number, vz: number) {
  let previous = -1;
  for (let k = 0; k < 4; k++) {
    let best = -1,
      bestScore = -Infinity;
    const column = i % N,
      row = Math.floor(i / N);
    for (const q of neighbors[i]) {
      if (q === previous) continue;
      const score = ((q % N) - column) * vx + (Math.floor(q / N) - row) * vz;
      if (score > bestScore) {
        bestScore = score;
        best = q;
      }
    }
    if (best < 0) break;
    if (bestScore < -0.9 && k === 0) break;
    previous = i;
    i = best;
  }
  return i;
}
