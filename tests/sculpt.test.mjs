import assert from "node:assert/strict";
import test from "node:test";
import { Clay } from "../src/game/sculpt.ts";

const skin = { color: 0x554433 },
  blood = { color: 0x220000 };

// Um "braço" de dois ossos com um corte no meio.
const arm = () =>
  new Clay([
    [0, 0, 0],
    [0, -1, 0],
  ])
    .limb(
      0,
      [
        [0, 0, 0, 0.2],
        [0, -1, 0, 0.15],
      ],
      skin,
    )
    .limb(
      1,
      [
        [0, 0, 0, 0.15],
        [0, -1, 0, 0.1],
      ],
      skin,
      { k: 0.05 },
    )
    .mass(0, [0.2, -0.5, 0], [0.1, 0.1, 0.1], blood, { k: 0.02, cut: true })
    .bake(0.05, 0, 9, 0.05)
    .finish();

test("a pele esculpida é fechada: toda aresta tem exatamente duas faces", () => {
  const index = arm().index.array,
    edges = new Map();
  for (let i = 0; i < index.length; i += 3)
    for (let j = 0; j < 3; j++) {
      const a = index[i + j],
        b = index[i + ((j + 1) % 3)],
        key = Math.min(a, b) + ":" + Math.max(a, b);
      edges.set(key, (edges.get(key) ?? 0) + (a < b ? 1 : -1) * 1000 + 1);
    }
  // Uma vez em cada sentido: soma 0 na direção e 2 na contagem.
  for (const [key, n] of edges) assert.equal(n, 2, key);
});

test("os vértices ficam na superfície e apontam para fora", () => {
  const { position, normal } = arm().attributes;
  for (let i = 0; i < position.count; i++) {
    const y = position.getY(i),
      r = Math.hypot(position.getX(i), position.getZ(i));
    assert.ok(Number.isFinite(y + r + normal.getX(i)));
    assert.ok(r < 0.23 && y < 0.23 && y > -2.13);
    // Fora do corte, a normal acompanha o raio.
    if (position.getX(i) < -0.1)
      assert.ok(normal.getX(i) * position.getX(i) > 0);
  }
});

test("cada ponta segue o próprio osso e os pesos somam 1", () => {
  const { position, skinIndex, skinWeight } = arm().attributes;
  for (let i = 0; i < position.count; i++) {
    let sum = 0,
      lower = 0;
    for (let c = 0; c < 4; c++) {
      const w = skinWeight.array[i * 4 + c];
      sum += w;
      if (skinIndex.array[i * 4 + c] === 1) lower += w;
    }
    assert.ok(Math.abs(sum - 1) < 1e-5);
    if (position.getY(i) > -0.6) assert.ok(lower < 0.05);
    if (position.getY(i) < -1.4) assert.ok(lower > 0.95);
  }
});
