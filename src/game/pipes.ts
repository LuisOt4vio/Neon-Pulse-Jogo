// Encanamento: girar os trechos até ligar a entrada à saída, antes que a
// pressão estoure. Lógica pura (sem Three.js nem DOM).

export type PipeShape = "I" | "L" | "T";
export interface Pipe {
  shape: PipeShape;
  /** Quartos de volta, 0–3. */
  turn: number;
}
export interface PipesSpec {
  w: number;
  h: number;
  /** Segundos até estourar. */
  limit: number;
}
export interface Pipes extends PipesSpec {
  tiles: Pipe[];
  /** Linha por onde entra (à esquerda) e por onde sai (à direita). */
  from: number;
  to: number;
  /** Trecho escolhido no teclado. */
  cursor: number;
  pressure: number;
  errors: number;
  /** Uma solução: [trecho, giro]. */
  answer: [number, number][];
}

// Lados: norte 1, leste 2, sul 4, oeste 8.
const BASE: Record<PipeShape, number> = { I: 5, L: 3, T: 7 };
export function openings({ shape, turn }: Pipe) {
  const b = BASE[shape];
  return ((b << turn) | (b >> (4 - turn))) & 15;
}
const SIDES = [
  [1, 0, -1, 4],
  [2, 1, 0, 8],
  [4, 0, 1, 1],
  [8, -1, 0, 2],
] as const;

export function pipes(
  spec: PipesSpec,
  rand: () => number = Math.random,
): Pipes {
  const { w, h } = spec,
    roll = (n: number) => Math.min(n - 1, Math.floor(rand() * n));
  const from = roll(h),
    to = roll(h);
  // Caminho sorteado que não se cruza, da primeira à última coluna.
  const seen = new Set<number>(),
    route: number[] = [];
  const walk = (x: number, y: number): boolean => {
    const id = y * w + x;
    if (x < 0 || y < 0 || x >= w || y >= h || seen.has(id)) return false;
    seen.add(id);
    route.push(id);
    if (x === w - 1 && y === to) return true;
    const ways = SIDES.map((s) => ({ s, k: rand() })).sort((a, b) => a.k - b.k);
    for (const { s } of ways) if (walk(x + s[1], y + s[2])) return true;
    route.pop();
    return false;
  };
  walk(0, from);
  const tiles: Pipe[] = Array.from({ length: w * h }, () => ({
    shape: (["I", "L", "L", "T"] as const)[roll(4)],
    turn: roll(4),
  }));
  const answer: Pipes["answer"] = route.map((id, k) => {
    const side = (other: number | undefined, edge: number) =>
      other === undefined
        ? edge
        : SIDES.find(([, dx, dy]) => id + dx + dy * w === other)![0];
    const need = side(route[k - 1], 8) | side(route[k + 1], 2),
      straight = need === 5 || need === 10,
      shape: PipeShape = rand() < 0.2 ? "T" : straight ? "I" : "L";
    tiles[id].shape = shape;
    let turn = 0;
    while ((openings({ shape, turn }) & need) !== need) turn++;
    return [id, turn];
  });
  const p: Pipes = {
    ...spec,
    tiles,
    from,
    to,
    cursor: from * w,
    pressure: 0,
    errors: 0,
    answer,
  };
  while (flood(p).reached) for (const t of tiles) t.turn = roll(4);
  return p;
}

export function turnPipe(p: Pipes, i: number) {
  if (!p.tiles[i]) return false;
  p.tiles[i].turn = (p.tiles[i].turn + 1) % 4;
  return true;
}

/** Até onde o líquido chega: passos desde a entrada, -1 onde está seco. */
export function flood(p: Pipes) {
  const wet = p.tiles.map(() => -1),
    first = p.from * p.w;
  let reached = false;
  if (openings(p.tiles[first]) & 8) {
    const queue = [first];
    wet[first] = 0;
    for (const id of queue) {
      const x = id % p.w,
        y = Math.floor(id / p.w),
        o = openings(p.tiles[id]);
      if (id === p.to * p.w + p.w - 1 && o & 2) reached = true;
      for (const [side, dx, dy, back] of SIDES) {
        const nx = x + dx,
          ny = y + dy,
          q = ny * p.w + nx;
        if (!(o & side) || nx < 0 || ny < 0 || nx >= p.w || ny >= p.h) continue;
        if (wet[q] >= 0 || !(openings(p.tiles[q]) & back)) continue;
        wet[q] = wet[id] + 1;
        queue.push(q);
      }
    }
  }
  return { wet, reached };
}

/** A pressão sobe sozinha; estourar faz barulho, mas os canos ficam no lugar. */
export function pipesTick(p: Pipes, dt: number): "burst" | "none" {
  p.pressure += dt / p.limit;
  if (p.pressure < 1) return "none";
  p.pressure = 0;
  p.errors++;
  return "burst";
}
