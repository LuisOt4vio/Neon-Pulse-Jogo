import { test } from "node:test";
import assert from "node:assert/strict";
import * as maze from "../src/game/maze.ts";
import {
  bakeLamps,
  lampLevel,
  lampPlan,
  lampSize,
  lampTexels,
  maxLamps,
} from "../src/game/lamps.ts";
const { N } = maze;

test("Lâmpadas são poucas, espaçadas e iguais para a mesma semente", () => {
  for (let level = 0; level < 7; level++)
    for (const seed of [1, 2, 3, 4]) {
      maze.loadFloor(level, seed);
      const plan = lampPlan(level, seed);
      assert.deepEqual(lampPlan(level, seed), plan);
      assert.ok(plan.length >= 4 && plan.length <= maxLamps, `${plan.length}`);
      for (const a of plan) {
        assert.ok(maze.open(a.cell));
        for (const b of plan)
          if (a !== b) assert.ok(maze.distance(a.cell, b.cell) >= 5);
      }
    }
});

test("A luz não atravessa parede", () => {
  maze.loadFloor(0);
  const lamp = {
    cell: maze.start,
    ...maze.at(maze.start),
    group: 0,
    alongX: true,
    phase: 0,
  };
  const data = bakeLamps([lamp]);
  const value = (id) => {
    const x = (id % N) * lampTexels + 3,
      z = Math.floor(id / N) * lampTexels + 3;
    return data[(z * lampSize + x) * 4];
  };
  assert.equal(value(maze.start), 255, "debaixo da lâmpada");
  assert.equal(value(maze.start + 1), 255, "corredor ao lado");
  assert.equal(value(maze.node(4, 13)), 0, "corredor atrás do bloco");
});

test("Duas lâmpadas falhando não piscam juntas, e ficam acesas quase sempre", () => {
  const a = { group: 1, phase: 12.3 },
    b = { group: 1, phase: 71.9 };
  let both = 0,
    dark = 0,
    n = 0;
  for (let t = 0; t < 300; t += 1 / 30, n++) {
    const x = lampLevel(a, t, false) < 0.5,
      y = lampLevel(b, t, false) < 0.5;
    dark += x;
    both += x && y;
  }
  assert.ok(dark / n > 0.005 && dark / n < 0.12, `${dark / n}`);
  assert.ok(both < dark * 0.35, `${both} de ${dark}`);
});

test("Movimento reduzido nunca pisca", () => {
  for (const group of [0, 1, 2, 3]) {
    const lamp = { group, phase: 5 };
    for (let t = 0; t < 20; t += 0.05)
      assert.equal(lampLevel(lamp, t, true), lampLevel(lamp, 0, true));
  }
});
