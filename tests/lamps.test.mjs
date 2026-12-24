import { test } from "node:test";
import assert from "node:assert/strict";
import * as maze from "../src/game/maze.ts";
import { bakeLamps, lampPlan, lampPower, lampSize, lampTexels } from "../src/game/lamps.ts";
const { N } = maze;

test("Lâmpadas são poucas, espaçadas e iguais para a mesma semente", () => {
  for (let level = 0; level < 7; level++)
    for (const seed of [1, 2, 3, 4]) {
      maze.loadFloor(level, seed);
      const plan = lampPlan(level, seed);
      assert.deepEqual(lampPlan(level, seed), plan);
      assert.ok(plan.length >= 4 && plan.length <= 12, `${plan.length}`);
      for (const a of plan) {
        assert.ok(maze.open(a.cell));
        for (const b of plan)
          if (a !== b) assert.ok(maze.distance(a.cell, b.cell) >= 5);
      }
    }
});

test("A luz não atravessa parede", () => {
  maze.loadFloor(0);
  const lamp = { cell: maze.start, ...maze.at(maze.start), group: 0 };
  const data = bakeLamps([lamp]);
  const value = (id) => {
    const x = (id % N) * lampTexels + 2,
      z = Math.floor(id / N) * lampTexels + 2;
    return data[(z * lampSize + x) * 4];
  };
  assert.ok(value(maze.start) > 200, "debaixo da lâmpada");
  assert.ok(value(maze.start + 1) > 20, "corredor ao lado");
  assert.equal(value(maze.node(4, 13)), 0, "corredor atrás do bloco");
});

test("Movimento reduzido nunca pisca", () => {
  const first = [...lampPower(0, true, [])];
  for (let t = 0; t < 20; t += 0.05)
    assert.deepEqual(lampPower(t, true, []), first);
});
