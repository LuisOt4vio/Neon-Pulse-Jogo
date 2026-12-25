import {
  cells,
  center,
  clueSite,
  distance,
  N,
  neighbors,
  open,
  orbs,
  passages,
  records,
  seals,
  signSites,
  start,
} from "./maze.ts";
import { mixSeed, seeded } from "./variation.ts";

const steps = [-N, 1, N, -1];
/** Caixa de task: célula e lado da parede em que está presa. */
export type TaskSite = { cell: number; step: number };

/**
 * Onde ficam as caixas do andar já carregado (ver loadFloor). A mesma semente
 * devolve os mesmos lugares, então o cenário sabe quais paredes deixar livres.
 */
export function taskSites(
  level: number,
  seed: number,
  count: number,
): TaskSite[] {
  const random = seeded(mixSeed(seed, level, 7331)),
    taken = new Set<string>(),
    key = (id: number, step: number) => id + ":" + step;
  for (const m of [...seals, ...passages]) taken.add(key(m.cell, m.step));
  for (const { cell, wall } of signSites(level))
    taken.add(key(cell, steps[wall]));
  const pool: TaskSite[] = [];
  for (const cell of cells) {
    if (
      cell === records[level].id ||
      cell === clueSite(level) ||
      orbs.has(cell) ||
      neighbors[cell].length < 2 ||
      distance(cell, start) < 5 ||
      distance(cell, center) < 4
    )
      continue;
    const walls = steps.filter(
        (s) => !open(cell + s) && !taken.has(key(cell, s)),
      ),
      // De frente para um corredor, a luz da caixa é vista de longe.
      facing = walls.filter((s) => open(cell - s)),
      from = facing.length ? facing : walls;
    if (from.length)
      pool.push({ cell, step: from[Math.floor(random() * from.length)] });
  }
  // Espalha: de vários sorteios, fica o que deixa as caixas mais longe umas
  // das outras (até 14 passos; mais que isso já é o outro lado do andar).
  let best: TaskSite[] = [],
    score = -1;
  for (let k = 0; k < 60; k++) {
    const set: TaskSite[] = [];
    for (let i = 0; i < count; i++)
      set.push(pool[Math.floor(random() * pool.length)]);
    let near = 14;
    for (let i = 0; i < count; i++)
      for (let j = 0; j < i; j++)
        near = Math.min(near, distance(set[i].cell, set[j].cell));
    if (near > score) {
      score = near;
      best = set;
    }
  }
  return best;
}
