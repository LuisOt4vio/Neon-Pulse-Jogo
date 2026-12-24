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
export type Lamp = { cell: number; x: number; z: number; group: LampGroup };
export const lampTexels = 4;
export const lampSize = N * lampTexels;
const reach = 10.5;

/** Poucas lâmpadas ainda funcionam, e menos a cada andar. */
export function lampPlan(level: number, seed = 0): Lamp[] {
  const random = seeded(mixSeed(seed, level, 77));
  const quota = Math.round(cells.length / (17 + level * 1.5));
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
    // Encostada para um lado do corredor, nunca alinhada demais.
    const side = neighbors[id].length > 2 ? 0 : 0.5;
    return {
      cell: id,
      x: p.x + (random() - 0.5) * side,
      z: p.z + (random() - 0.5) * side,
      group,
    };
  });
}

/**
 * Mapa de luz do andar: um canal por grupo de lâmpada. Só ilumina o que a
 * lâmpada enxerga, então nada vaza para o corredor vizinho, e o custo no
 * quadro é uma única leitura de textura.
 */
export function bakeLamps(lamps: Lamp[]) {
  const size = lampSize,
    data = new Uint8Array(size * size * 4),
    texel = cell / lampTexels,
    lit = new Uint8Array(size * size);
  const world = (k: number) => (k + 0.5) * texel - cell / 2;
  const isOpen = (x: number, z: number) =>
    open(Math.floor(z / lampTexels) * N + Math.floor(x / lampTexels));
  for (let z = 0; z < size; z++)
    for (let x = 0; x < size; x++) lit[z * size + x] = Number(isOpen(x, z));
  for (const lamp of lamps) {
    const cx = Math.round((lamp.x + cell / 2) / texel),
      cz = Math.round((lamp.z + cell / 2) / texel),
      r = Math.ceil(reach / texel);
    for (let z = Math.max(0, cz - r); z < Math.min(size, cz + r); z++)
      for (let x = Math.max(0, cx - r); x < Math.min(size, cx + r); x++) {
        if (!lit[z * size + x]) continue;
        const dx = world(x) - lamp.x,
          dz = world(z) - lamp.z,
          d = Math.hypot(dx, dz);
        if (d >= reach) continue;
        const parts = Math.ceil(d / (texel * 0.6));
        let clear = true;
        for (let k = 1; k < parts && clear; k++)
          clear = open(
            Math.round((lamp.x + (dx * k) / parts) / cell) +
              N * Math.round((lamp.z + (dz * k) / parts) / cell),
          );
        if (!clear) continue;
        const edge = 1 - (d / reach) ** 2,
          value = (edge * edge) / (1 + (d / 2.4) ** 2);
        const k = (z * size + x) * 4 + lamp.group;
        data[k] = Math.min(255, data[k] + Math.round(value * 255));
      }
  }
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
  const s = Math.sin(n * 127.1) * 43758.5453;
  return s - Math.floor(s);
}
/** Força de cada grupo agora. `calm` (movimento reduzido) não pisca. */
export function lampPower(time: number, calm: boolean, out: number[]) {
  if (calm) {
    out[0] = 0.85;
    out[1] = 0.6;
    out[2] = 0.2;
    out[3] = 0.55;
    return out;
  }
  out[0] = 0.86 + 0.05 * Math.sin(time * 31);
  // Falhando: segundos acesa, depois uma rajada de gagueira.
  const window = Math.floor(time / 1.9),
    bad = noise(window) < 0.42;
  out[1] = bad ? (noise(Math.floor(time * 15)) < 0.45 ? 0.08 : 0.82) : 0.78;
  // Quase morta: escuro, com um estalo de reator de vez em quando.
  const tick = time % 5.3;
  out[2] =
    tick < 0.55 ? (noise(Math.floor(time * 19) + 3) < 0.5 ? 0.95 : 0.1) : 0.03;
  out[3] = 0.22 + 0.62 * Math.max(0, Math.sin(time * 1.7)) ** 2;
  return out;
}
