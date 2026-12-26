import { test } from "node:test";
import assert from "node:assert/strict";
import { Crawl } from "../src/game/crawl.ts";

const dt = 1 / 60;
// Um cão e uma aranha de seis patas.
const dog = {
  legs: [
    { x: -0.26, z: 0.4, walk: 0.75, run: 0.88 },
    { x: -0.24, z: -0.85, walk: 0, run: 0.38 },
    { x: 0.26, z: 0.4, walk: 0.25, run: 0 },
    { x: 0.24, z: -0.85, walk: 0.5, run: 0.5 },
  ],
  ankle: 0.105, ball: 0.12, heel: 0.04, sweep: [0.42, 0.2, 0.95], duty: [0.78, 0.52, 0.31], fast: [2.6, 4.4], lift: 0.12, push: 0.6, weight: 0.6,
};
const spider = {
  legs: [-1, 1].flatMap((s) => [0.9, 0.1, -0.8].map((z, n) => ({ x: s * 0.8, z, walk: ((n + (s > 0 ? 1 : 0)) % 2) * 0.5, run: ((n + (s > 0 ? 1 : 0)) % 2) * 0.5 }))),
  ankle: 0.004, ball: 0, heel: 0, sweep: [0.35, 0.16, 0.85], duty: [0.68, 0.58, 0.52], fast: [2.6, 4.4], lift: 0.26, push: 0, weight: 0.4,
};
function march(build, speed, seconds, turn = 0, g = new Crawl(build)) {
  const out = [];
  let hits = 0;
  for (let t = 0; t < seconds; t += dt) {
    const hit = g.advance(dt, speed * dt, turn * dt);
    hits += hit;
    out.push({ hit, feet: g.feet.map((f) => ({ ...f })) });
  }
  return { g, out, hits };
}

test("a pata apoiada fica cravada no piso, reto e na curva", () => {
  for (const build of [dog, spider])
    for (const [speed, turn] of [[1, 0], [3, 0.8], [5.6, 0]]) {
      const { out } = march(build, speed, 5, turn);
      let worst = 0;
      for (let n = 91; n < out.length; n++)
        out[n].feet.forEach((b, i) => {
          const a = out[n - 1].feet[i];
          if (!a.down || !b.down || a.pitch !== 0 || b.pitch !== 0) return;
          const q = -turn * dt,
            z = a.z - speed * dt,
            x = a.x * Math.cos(q) + z * Math.sin(q),
            zz = -a.x * Math.sin(q) + z * Math.cos(q);
          worst = Math.max(worst, Math.hypot(b.x - x, b.z - zz));
        });
      assert.ok(worst < 0.004, `escorregou ${worst.toFixed(4)} m a ${speed} m/s`);
    }
});

test("nenhuma pata entra no piso nem pula de lugar", () => {
  for (const build of [dog, spider])
    for (const speed of [1, 3, 5.6]) {
      const { out } = march(build, speed, 5);
      for (let n = 91; n < out.length; n++)
        out[n].feet.forEach((b, i) => {
          const a = out[n - 1].feet[i];
          assert.ok(b.y >= build.ankle - 1e-6, "abaixo do piso");
          const jump = Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z);
          assert.ok(jump < 0.07 + speed * 0.06, `pulo de ${jump.toFixed(3)} m a ${speed} m/s`);
        });
    }
});

test("andando sempre há apoio; o cão a galope salta", () => {
  const low = (r) => Math.min(...r.out.slice(90).map(({ feet }) => feet.filter((f) => f.down).length));
  assert.ok(low(march(dog, 1.1, 6)) >= 2);
  assert.ok(low(march(spider, 1.1, 6)) >= 3);
  assert.ok(low(march(spider, 5.6, 6)) >= 3);
  assert.equal(low(march(dog, 5.8, 6)), 0);
});

test("acelerar do passo ao galope não solta pata do ar para o chão", () => {
  const g = new Crawl(dog);
  let last;
  for (let t = 0; t < 6; t += dt) {
    const v = Math.min(5.8, 1 + t * 1.6);
    g.advance(dt, v * dt, 0);
    g.feet.forEach((f, i) => {
      if (last) assert.ok(Math.abs(f.y - last[i].y) < 0.075, `degrau de ${Math.abs(f.y - last[i].y).toFixed(3)} m`);
    });
    last = g.feet.map((f) => ({ ...f }));
  }
});

test("ao parar, as patas voltam para baixo do corpo e ficam", () => {
  for (const build of [dog, spider]) {
    const { g } = march(build, 3, 3);
    march(build, 0, 2.5, 0, g);
    const before = g.feet.map((f) => ({ ...f }));
    const { hits } = march(build, 0, 1, 0, g);
    assert.equal(hits, 0);
    g.feet.forEach((f, i) => {
      assert.ok(f.down);
      assert.ok(Math.hypot(f.x - build.legs[i].x, f.z - build.legs[i].z) < 0.28);
      assert.deepEqual(f, before[i]);
    });
  }
});

test("cada pisada conta uma vez e diz de que lado foi", () => {
  const g = new Crawl(dog),
    sides = new Set();
  let hits = 0;
  for (let t = 0; t < 4; t += dt) {
    const h = g.advance(dt, 1.4 * dt, 0);
    hits += h;
    if (h) sides.add(g.last);
  }
  assert.equal(hits, g.steps);
  assert.deepEqual([...sides].sort(), [0, 1]);
  const rate = hits / 4;
  assert.ok(rate > 3 && rate < 7, `${rate} pisadas por segundo`);
});
