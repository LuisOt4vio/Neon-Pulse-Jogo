// Variação determinística da planta. A mesma semente sempre devolve a mesma
// planta, então dá para guardar (ou compartilhar) uma partida com um número.
export type Mouth = { cell: number; step: number };
export type Plan = {
  grid: string[];
  /** Bocas de corredores que nesta partida estão lacrados. */
  seals: Mouth[];
  /** Bocas de atalhos que só existem nesta partida. */
  passages: Mouth[];
};
export type PlanSpec = {
  size: number;
  start: number;
  center: number;
  /** Células que precisam continuar abertas. */
  keep: number[];
  /** Células de parede que nunca podem ser abertas. */
  solid: number[];
  rooms: number;
  closures: number;
  shortcuts: number;
};

export function seeded(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export function mixSeed(seed: number, ...parts: number[]) {
  let h = (seed ^ 0x9e3779b9) >>> 0;
  for (const p of parts) {
    h = Math.imul(h ^ (p + 0x7f4a7c15), 0x85ebca6b) >>> 0;
    h = (h ^ (h >>> 13)) >>> 0;
  }
  return h;
}

export function vary(
  base: string[],
  spec: PlanSpec,
  random: () => number,
): Plan {
  const { size: n, start, center } = spec;
  const steps = [-n, 1, n, -1];
  const last = n * n;
  let map = Uint8Array.from(base.join(""), (c) => Number(c === "."));
  const keep = new Set([start, center, ...spec.keep]);
  const solid = new Set([center + 1, start + n, ...spec.solid]);
  // A borda da malha é parede sempre.
  for (let i = 0; i < n; i++)
    for (const id of [i, i * n, i * n + n - 1, last - 1 - i]) solid.add(id);
  const seals: Mouth[] = [],
    passages: Mouth[] = [];
  const at = (x: number, z: number) => z * n + x;
  const degree = (i: number) => steps.reduce((k, d) => k + map[i + d], 0);
  const pick = <V>(list: V[]) => list[Math.floor(random() * list.length)];

  // Espelho pela antidiagonal: o início e o elevador ficam onde estão, mas
  // tudo que era para a direita passa a ser para cima.
  if (random() < 0.5) {
    const flipped = new Uint8Array(last);
    for (let z = 0; z < n; z++)
      for (let x = 0; x < n; x++)
        flipped[at(n - 1 - z, n - 1 - x)] = map[at(x, z)];
    map = flipped;
    // A cabine ocupa o lado leste: fecha aquele trecho e devolve o do norte.
    for (let i = center + 1; map[i] && degree(i) < 3; i++) map[i] = 0;
    map[center + 1] = 0;
    for (let i = center - n; i >= n && !map[i]; i -= n) map[i] = 1;
  }
  for (const i of solid) map[i] = 0;

  function reachable() {
    const seen = new Uint8Array(last),
      queue = [start];
    seen[start] = 1;
    for (let j = 0; j < queue.length; j++)
      for (const d of steps) {
        const q = queue[j] + d;
        if (map[q] && !seen[q]) {
          seen[q] = 1;
          queue.push(q);
        }
      }
    return queue.length === map.reduce((a, b) => a + b, 0);
  }
  function walk(from: number, to: number) {
    const far = new Int16Array(last).fill(-1),
      queue = [from];
    far[from] = 0;
    for (let j = 0; j < queue.length && far[to] < 0; j++)
      for (const d of steps) {
        const q = queue[j] + d;
        if (map[q] && far[q] < 0) {
          far[q] = far[queue[j]] + 1;
          queue.push(q);
        }
      }
    return far[to];
  }

  // Salas 3 x 3 trocam de lugar.
  const middle = (n - 1) / 2;
  for (let k = 0; k < spec.rooms; k++) {
    const spots: number[] = [];
    for (let z = 5; z < n - 5; z++)
      for (let x = 5; x < n - 5; x++) {
        if (Math.abs(x - middle) < 4 && Math.abs(z - middle) < 4) continue;
        if (x < 8 && z > n - 9) continue;
        let free = 0;
        for (let b = -1; b <= 1; b++)
          for (let a = -1; a <= 1; a++) free += map[at(x + a, z + b)];
        if (free >= 3 && free <= 6) spots.push(at(x, z));
      }
    if (!spots.length) break;
    const spot = pick(spots);
    for (const b of [-n, 0, n])
      for (const a of [-1, 0, 1])
        if (!solid.has(spot + a + b)) map[spot + a + b] = 1;
  }

  // Atalhos atravessam um bloco de servidores e ligam corredores distantes.
  for (let k = 0; k < spec.shortcuts; k++) {
    const options: { from: number; step: number; run: number[] }[] = [];
    for (let i = n; i < last - n; i++) {
      if (!map[i] || i === center || i === start) continue;
      for (const step of [1, n]) {
        const side = step === 1 ? n : 1;
        const run: number[] = [];
        let q = i + step;
        while (run.length < 4 && q < last - n && !map[q]) {
          run.push(q);
          q += step;
        }
        if (!run.length || run.length > 3 || !map[q]) continue;
        if (q === center || q === start) continue;
        if (run.some((c) => solid.has(c) || map[c + side] || map[c - side]))
          continue;
        if (walk(i, q) < 8) continue;
        options.push({ from: i, step, run });
      }
    }
    if (!options.length) break;
    const { from, step, run } = pick(options);
    for (const c of run) {
      map[c] = 1;
      keep.add(c);
    }
    passages.push(
      { cell: from, step },
      { cell: run[run.length - 1] + step, step: -step },
    );
    keep.add(from).add(run[run.length - 1] + step);
  }

  // Nenhuma ponta solta: corredor sem saída é podado até o cruzamento.
  for (let pruned = true; pruned;) {
    pruned = false;
    for (let i = n; i < last - n; i++)
      if (map[i] && !keep.has(i) && degree(i) < 2) {
        map[i] = 0;
        pruned = true;
      }
  }

  // Lacres fecham um trecho inteiro entre dois cruzamentos: nunca sobra um
  // beco sem saída onde a caçada vira azar.
  for (let k = 0; k < spec.closures; k++) {
    const options: { a: Mouth; b: Mouth; run: number[] }[] = [];
    for (let i = n; i < last - n; i++) {
      if (!map[i] || degree(i) < 3) continue;
      for (const step of steps) {
        if (!map[i + step]) continue;
        const run: number[] = [];
        let from = i,
          here = i + step,
          valid = true;
        while (degree(here) === 2) {
          if (keep.has(here) || run.length > 6) {
            valid = false;
            break;
          }
          run.push(here);
          const next = steps.find((d) => map[here + d] && here + d !== from)!;
          from = here;
          here += next;
        }
        if (!valid || !run.length || here === i || degree(here) < 3) continue;
        // Cada trecho aparece pelas duas pontas; fica só uma.
        if (here < i) continue;
        options.push({
          a: { cell: i, step },
          b: { cell: here, step: from - here },
          run,
        });
      }
    }
    while (options.length) {
      const [option] = options.splice(Math.floor(random() * options.length), 1);
      for (const c of option.run) map[c] = 0;
      if (reachable()) {
        seals.push(option.a, option.b);
        keep.add(option.a.cell).add(option.b.cell);
        break;
      }
      for (const c of option.run) map[c] = 1;
    }
  }
  const grid = Array.from({ length: n }, (_, z) =>
    Array.from(map.subarray(z * n, z * n + n), (v) => (v ? "." : "#")).join(""),
  );
  return { grid, seals, passages };
}
