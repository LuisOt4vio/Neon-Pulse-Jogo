import {
  at,
  cell,
  cells,
  center,
  distance,
  N,
  neighbors,
  open,
  start,
} from "./maze.ts";
import { mixSeed, seeded } from "./variation.ts";

/** 0 firme, 1 falhando, 2 quase morta, 3 emergência vermelha. */
export type LampGroup = 0 | 1 | 2 | 3;
export type Lamp = {
  cell: number;
  x: number;
  z: number;
  group: LampGroup;
  /** O tubo atravessa o corredor: corre no eixo x (true) ou z (false). */
  alongX: boolean;
  /** Relógio próprio: duas lâmpadas nunca piscam juntas. */
  phase: number;
};
export const maxLamps = 16;
export const lampTexels = 6;
export const lampSize = N * lampTexels;
export const lampReach = 11;
export const lampHalf = 0.68;

/** Poucas lâmpadas ainda funcionam, e menos a cada andar. */
export function lampPlan(level: number, seed = 0): Lamp[] {
  const random = seeded(mixSeed(seed, level, 77));
  const quota = Math.min(
    maxLamps,
    Math.round(cells.length / (17 + level * 1.5)),
  );
  const pool = cells.filter((i) => i !== center && i !== start);
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  // Uma perto da chegada e uma perto do elevador; o resto é sorte.
  const near = (from: number) => {
    const k = pool.findIndex((i) => distance(from, i) === 2);
    if (k >= 0) pool.unshift(...pool.splice(k, 1));
  };
  near(center);
  near(start);
  const chosen: number[] = [];
  for (const id of pool) {
    if (chosen.length >= quota) break;
    if (chosen.every((q) => distance(id, q) >= 5)) chosen.push(id);
  }
  return chosen.map((id, k) => {
    const r = random();
    const steady = 0.42 - level * 0.05,
      failing = steady + 0.32,
      dying = failing + 0.12;
    const group: LampGroup =
      k === 0 ? 1 : r < steady ? 0 : r < failing ? 1 : r < dying ? 2 : 3;
    const p = at(id);
    const side = neighbors[id].length > 2 ? 0 : 0.5;
    return {
      cell: id,
      x: p.x + (random() - 0.5) * side,
      z: p.z + (random() - 0.5) * side,
      group,
      alongX: !(open(id + 1) || open(id - 1)),
      phase: random() * 100,
    };
  });
}

/**
 * O que cada lâmpada enxerga do andar. Vermelho: quanto do tubo é visível
 * daquele ponto (as bordas saem macias); verde: qual lâmpada é. A queda e o
 * ângulo da luz ficam no shader, por pixel; nada vaza pelas paredes.
 */
export function bakeLamps(lamps: Lamp[]) {
  const size = lampSize,
    data = new Uint8Array(size * size * 4),
    best = new Float32Array(size * size),
    texel = cell / lampTexels,
    lit = new Uint8Array(size * size);
  const world = (k: number) => (k + 0.5) * texel - cell / 2;
  const cellOf = (x: number, z: number) =>
    Math.round(x / cell) + N * Math.round(z / cell);
  for (let z = 0; z < size; z++)
    for (let x = 0; x < size; x++)
      lit[z * size + x] = Number(open(cellOf(world(x), world(z))));
  lamps.forEach((lamp, index) => {
    const cx = Math.round((lamp.x + cell / 2) / texel),
      cz = Math.round((lamp.z + cell / 2) / texel),
      r = Math.ceil(lampReach / texel);
    for (let z = Math.max(0, cz - r); z < Math.min(size, cz + r); z++)
      for (let x = Math.max(0, cx - r); x < Math.min(size, cx + r); x++) {
        const k = z * size + x;
        if (!lit[k]) continue;
        const wx = world(x),
          wz = world(z),
          d = Math.hypot(wx - lamp.x, wz - lamp.z);
        if (d >= lampReach) continue;
        let seen = 0;
        for (const t of [-1, 0, 1]) {
          const lx = lamp.x + (lamp.alongX ? t * lampHalf : 0),
            lz = lamp.z + (lamp.alongX ? 0 : t * lampHalf),
            parts = Math.max(1, Math.ceil(d / (texel * 0.7)));
          let clear = true;
          for (let j = 1; j < parts && clear; j++)
            clear = open(
              cellOf(
                lx + ((wx - lx) * j) / parts,
                lz + ((wz - lz) * j) / parts,
              ),
            );
          if (clear) seen += 1 / 3;
        }
        const value = seen * (1 - d / lampReach);
        if (value <= best[k]) continue;
        best[k] = value;
        data[k * 4] = Math.round(seen * 255);
        data[k * 4 + 1] = index;
      }
  });
  // A face da parede fica na divisa: copia dois texels para dentro dela.
  for (let pass = 0; pass < 2; pass++) {
    const filled = lit.slice();
    for (let z = 1; z < size - 1; z++)
      for (let x = 1; x < size - 1; x++) {
        const k = z * size + x;
        if (lit[k]) continue;
        const from = [k - 1, k + 1, k - size, k + size].find((q) => lit[q]);
        if (from === undefined) continue;
        for (let c = 0; c < 4; c++) data[k * 4 + c] = data[from * 4 + c];
        filled[k] = 1;
      }
    lit.set(filled);
  }
  return data;
}

function noise(n: number) {
  const s = Math.sin(n * 127.1 + 11.7) * 43758.5453;
  return s - Math.floor(s);
}
/**
 * Força da lâmpada agora. Um tubo velho passa a maior parte do tempo aceso;
 * de tempos em tempos dá dois ou três trancos e volta esquentando.
 * `calm` (movimento reduzido) não pisca.
 */
export function lampLevel(lamp: Lamp, time: number, calm: boolean) {
  const { group, phase } = lamp;
  if (calm) return [0.95, 0.7, 0.25, 0.55][group];
  if (group === 3)
    return 0.18 + 0.72 * Math.max(0, Math.sin(time * 1.6 + phase)) ** 2;
  const t = time + phase * 7;
  if (group === 0) return 0.97 + 0.03 * Math.sin(t * 2.3);
  // Cada ciclo tem um tranco em hora própria; o resto do ciclo é estável.
  const cycle = group === 1 ? 6.5 : 8,
    turn = Math.floor(t / cycle),
    into = t - turn * cycle,
    at0 = 0.6 + noise(turn + phase) * (cycle - 3),
    age = into - at0;
  if (group === 2) {
    if (age < 0 || age > 0.9) return 0.04;
    return noise(Math.floor(age * 14) + turn + phase) < 0.5 ? 0.75 : 0.08;
  }
  if (age < 0) return 0.9;
  if (age < 0.55)
    return noise(Math.floor(age * 13) + turn + phase) < 0.55 ? 0.12 : 0.8;
  return 0.9 - 0.45 * Math.exp(-(age - 0.55) * 2.2);
}
