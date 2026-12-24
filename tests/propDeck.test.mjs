import { test } from "node:test";
import assert from "node:assert/strict";
import { propDeck } from "../src/game/propDeck.ts";
import { seeded } from "../src/game/variation.ts";

const line = (a, b) => Math.abs(a - b);
const cards = [
  ["saco", 9, 2],
  ["cadeira", 3, 3],
  ["balde", 1, 2],
  ["boneca", 1, 1],
];

test("Nada passa do máximo por andar, nem o que tem peso alto", () => {
  for (let seed = 0; seed < 50; seed++) {
    const deal = propDeck(cards, seeded(seed), line);
    const count = {};
    for (let cell = 0; cell < 200; cell++) {
      const name = deal(cell);
      if (name) count[name] = (count[name] ?? 0) + 1;
    }
    for (const [name, , max] of cards) assert.equal(count[name], max);
  }
});

test("Dois iguais nunca ficam perto", () => {
  for (let seed = 0; seed < 50; seed++) {
    const deal = propDeck(cards, seeded(seed), line, 7);
    const seen = {};
    for (let cell = 0; cell < 60; cell++) {
      const name = deal(cell);
      if (!name) continue;
      assert.ok(seen[name] === undefined || cell - seen[name] >= 7);
      seen[name] = cell;
    }
  }
});
