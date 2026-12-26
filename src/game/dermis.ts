// Texturas de pele e de desgaste, geradas aqui e sem emenda nas bordas. Lógica
// pura (sem Three.js nem DOM): roda na oficina (chisel.ts), fora do quadro do jogo.
//
// `skin`: RG inclinação do relevo, B poros e sulcos (1 = liso), A manchas largas.
// `wear`: R veias, G ferrugem e arranhões, B sangue escorrido, A fibras.

export type Dermis = { size: number; skin: Uint8Array; wear: Uint8Array };

/** Sorteio fixo por ponto da grade: a mesma pele em toda partida. */
const hash = (x: number, y: number, seed: number) => {
  let h =
    Math.imul(x + 1, 0x27d4eb2d) ^
    Math.imul(y + 1, 0x165667b1) ^
    Math.imul(seed + 1, 0x9e3779b1);
  h = Math.imul(h ^ (h >>> 15), 0x85ebca6b);
  h ^= h >>> 13;
  return (h >>> 0) / 4294967296;
};
const step = (a: number, b: number, x: number) => {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** Ruído suave que se repete a cada `px` por `py` células. */
function lattice(px: number, py: number, seed: number) {
  const grid = new Float32Array(px * py);
  for (let y = 0; y < py; y++)
    for (let x = 0; x < px; x++) grid[y * px + x] = hash(x, y, seed);
  return (u: number, v: number) => {
    const x = u * px,
      y = v * py,
      ix = Math.floor(x),
      iy = Math.floor(y);
    let fx = x - ix,
      fy = y - iy;
    fx *= fx * (3 - 2 * fx);
    fy *= fy * (3 - 2 * fy);
    const x0 = ((ix % px) + px) % px,
      x1 = (x0 + 1) % px,
      y0 = (((iy % py) + py) % py) * px,
      y1 = (((((iy + 1) % py) + py) % py)) * px,
      a = grid[y0 + x0] + (grid[y0 + x1] - grid[y0 + x0]) * fx,
      b = grid[y1 + x0] + (grid[y1 + x1] - grid[y1 + x0]) * fx;
    return a + (b - a) * fy;
  };
}
/** Várias oitavas somadas, 0–1. */
function cloud(px: number, py: number, octaves: number, seed: number) {
  const layers = Array.from({ length: octaves }, (_, i) =>
    lattice(px << i, py << i, seed + i * 17),
  );
  let sum = 0;
  for (let i = 0; i < octaves; i++) sum += 0.5 ** i;
  return (u: number, v: number) => {
    let n = 0;
    for (let i = 0; i < octaves; i++) n += layers[i](u, v) * 0.5 ** i;
    return n / sum;
  };
}
/** Células irregulares: distância à primeira e à segunda semente, e qual é. */
function cells(gx: number, gy: number, seed: number) {
  const sx = new Float32Array(gx * gy),
    sy = new Float32Array(gx * gy);
  for (let y = 0; y < gy; y++)
    for (let x = 0; x < gx; x++) {
      sx[y * gx + x] = hash(x, y, seed);
      sy[y * gx + x] = hash(x, y, seed + 5);
    }
  const out = { near: 0, next: 0, id: 0 };
  return (u: number, v: number) => {
    const x = u * gx,
      y = v * gy,
      ix = Math.floor(x),
      iy = Math.floor(y);
    let near = 9,
      next = 9,
      id = 0;
    for (let j = -1; j <= 1; j++) {
      const row = ((((iy + j) % gy) + gy) % gy) * gx;
      for (let i = -1; i <= 1; i++) {
        const at = row + ((((ix + i) % gx) + gx) % gx),
          dx = ix + i + sx[at] - x,
          dy = iy + j + sy[at] - y,
          d = dx * dx + dy * dy;
        if (d < near) {
          next = near;
          near = d;
          id = at;
        } else if (d < next) next = d;
      }
    }
    out.near = Math.sqrt(near);
    out.next = Math.sqrt(next);
    out.id = id;
    return out;
  };
}

/** Guarda um campo largo numa grade menor: o miolo caro roda poucas vezes. */
function sketch(n: number, field: (u: number, v: number) => number) {
  const grid = new Float32Array(n * n);
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) grid[y * n + x] = field(x / n, y / n);
  return (u: number, v: number) => {
    const x = (u - Math.floor(u)) * n,
      y = (v - Math.floor(v)) * n,
      x0 = x | 0,
      y0 = y | 0,
      fx = x - x0,
      fy = y - y0,
      x1 = (x0 + 1) % n,
      r0 = (y0 % n) * n,
      r1 = ((y0 + 1) % n) * n,
      a = grid[r0 + (x0 % n)] * (1 - fx) + grid[r0 + x1] * fx,
      b = grid[r1 + (x0 % n)] * (1 - fx) + grid[r1 + x1] * fx;
    return a + (b - a) * fy;
  };
}

/** `skin` sai em `size`; `wear`, só de formas largas, na metade. */
export function dermis(size = 1024): Dermis {
  const half = size / 2,
    skin = new Uint8Array(size * size * 4),
    wear = new Uint8Array(half * half * 4),
    warpU = sketch(128, cloud(5, 5, 3, 11)),
    warpV = sketch(128, cloud(5, 5, 3, 29)),
    slack = sketch(192, cloud(9, 9, 4, 41));
  {
    const height = new Float32Array(size * size),
      fine = cells(104, 92, 3),
      plates = cells(34, 27, 7),
      pores = cells(72, 72, 13),
      blotch = sketch(256, cloud(3, 3, 6, 59)),
      speck = lattice(150, 150, 61);
    for (let y = 0, at = 0; y < size; y++) {
      const v = y / size;
      for (let x = 0; x < size; x++, at++) {
        const u = x / size,
          du = warpU(u, v) - 0.5,
          dv = warpV(u, v) - 0.5,
          loose = slack(u + du * 0.12, v + dv * 0.12);
        // Sulcos finos entre as escamas da pele, rugas maiores e poros abertos.
        const f = fine(u + du * 0.03, v + dv * 0.03),
          crease = 1 - step(0, 0.2, f.next - f.near),
          dome = 1 - f.near;
        const p = plates(u + du * 0.09, v + dv * 0.05),
          fold = (1 - step(0, 0.13, p.next - p.near)) * (0.2 + 0.8 * hash(p.id, 3, 1));
        const o = pores(u + dv * 0.05, v + du * 0.03),
          big = hash(o.id, 1, 2),
          pore = big > 0.55 ? (1 - step(0.02, 0.1 + 0.16 * (big - 0.55), o.near)) * (0.3 + 1.4 * (big - 0.55)) : 0;
        height[at] = 0.34 * dome - 0.62 * crease - 0.85 * fold - 0.8 * pore + 3.4 * loose;
        skin[at * 4 + 2] = 255 * Math.max(0, 1 - 0.5 * crease - 0.62 * fold - 0.6 * pore);
        // Manchas: nuvens largas que se quebram em pintas.
        const stain = blotch(u + du * 0.25, v + dv * 0.25) + 0.1 * (speck(u, v) - 0.5);
        skin[at * 4 + 3] = 255 * step(0.22, 0.78, stain);
      }
    }
    // A inclinação sai da altura; as bordas se encontram.
    const lean = (127.5 * 1.7 * size) / 1024,
      pack = (d: number) => Math.max(0, Math.min(255, 127.5 + d * lean));
    for (let y = 0; y < size; y++) {
      const row = y * size,
        up = ((y + 1) % size) * size,
        down = ((y - 1 + size) % size) * size;
      for (let x = 0; x < size; x++) {
        skin[(row + x) * 4] = pack(height[row + ((x + 1) % size)] - height[row + ((x - 1 + size) % size)]);
        skin[(row + x) * 4 + 1] = pack(height[up + x] - height[down + x]);
      }
    }
  }
  const vein = cloud(5, 5, 3, 71),
    twig = cloud(11, 11, 3, 83),
    where = cloud(3, 3, 3, 97),
    rust = cloud(6, 6, 6, 101),
    pit = lattice(72, 72, 113),
    scratch = cloud(3, 150, 2, 127),
    run = cloud(26, 3, 3, 131),
    drop = cells(38, 27, 139),
    fibre = cloud(72, 5, 3, 149),
    strand = cloud(190, 9, 1, 151);
  for (let y = 0, i = 0; y < half; y++) {
    const v = y / half;
    for (let x = 0; x < half; x++, i += 4) {
      const u = x / half,
        du = warpU(u, v) - 0.5,
        dv = warpV(u, v) - 0.5,
        uw = u + du * 0.22,
        vw = v + dv * 0.22,
        spread = step(0.4, 0.62, where(v, u));
      // Veias: linhas onde o ruído cruza o meio, só em alguns lugares.
      const trunk = 1 - step(0, 0.022, Math.abs(vein(uw, vw) - 0.5)),
        branch = 1 - step(0, 0.02, Math.abs(twig(uw, vw) - 0.5));
      wear[i] = 255 * Math.min(1, trunk * (0.3 + 0.7 * spread) + 0.75 * branch * spread);
      const flake = rust(uw, vw),
        line = step(0.72, 0.86, scratch(u, v + du * 0.02));
      wear[i + 1] = 255 * Math.min(1, step(0.42, 0.68, flake + 0.16 * (pit(u, v) - 0.5)) * 0.86 + line * 0.14);
      // Escorridos na vertical e respingos em grupos.
      const d = drop(u + du * 0.1, v + dv * 0.1),
        fat = hash(d.id, 9, 4),
        dot = hash(d.id, 2, 8) < 0.75 * spread ? 1 - step(0.05 * fat, 0.06 + 0.34 * fat ** 3, d.near) : 0,
        trail = step(0.6, 0.78, run(u + du * 0.05, v)) * step(0.35, 0.6, slack(u, v));
      wear[i + 2] = 255 * Math.max(trail, dot);
      wear[i + 3] = 255 * (0.62 * step(0.25, 0.75, fibre(u + dv * 0.05, v)) + 0.38 * strand(u + dv * 0.05, v));
    }
  }
  return { size, skin, wear };
}
