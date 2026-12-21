import { test } from "node:test";
import assert from "node:assert/strict";
import {
  empty,
  history,
  persist,
  outcome,
  crossing,
} from "../src/game/story.ts";

let slot;
Object.defineProperty(globalThis, "localStorage", {
  value: {
    getItem: () => slot,
    setItem: (_, data) => {
      slot = data;
    },
  },
});

test("migração sem perder o sinal da campanha antiga", () => {
  slot = JSON.stringify({ saved: 7, burned: 0, shared: false });
  const h = history();
  assert.deepEqual(h.metrics, {
    trust: 5,
    puzzlesSolved: 0,
    echoesFound: 3,
    foundSignal041: true,
    detections: 0,
    deaths: 0,
    ignoredIrisWarnings: 0,
    echoWhispersSeen: 0,
  });
});

for (const [saved, burned, echoes, warnings, expected] of [
  [0, 0, 0, 0, "control"],
  [7, 0, 2, 0, "control"],
  [7, 0, 3, 0, "free"],
  [37, 0, 0, 0, "free"],
  [37, 0, 0, 3, "control"],
  [37, 10, 0, 0, "zero"],
]) {
  test(`Registros ${saved}, sobrecargas ${burned}, ecos ${echoes}, alertas ignorados ${warnings} → ${expected}`, () => {
    const h = empty();
    Object.assign(h, { saved, burned });
    Object.assign(h.metrics, {
      deaths: 9,
      detections: 22,
      ignoredIrisWarnings: warnings,
      echoWhispersSeen: echoes,
    });
    persist(h);
    const restored = history();
    assert.deepEqual(restored, h);
    assert.equal(outcome(restored), expected);
    const text = crossing(6, restored, 7).flat().join(" ");
    assert.ok(
      text.includes(
        {
          free: "THE SIGNAL IS FREE",
          control: "LIFE DOESN’T HAVE TO END",
          zero: "CORE SHUTDOWN",
        }[expected],
      ),
    );
  });
}
test("Renascimento exige terminais únicos e o resgate de 041", () => {
  const h = empty();
  h.saved = h.hacked = 0b0101111;
  persist(h);
  persist(h);
  assert.equal(history().metrics.puzzlesSolved, 5);
  assert.equal(outcome(h), "rebirth");
  assert.match(crossing(6, h, 7).flat().join(" "), /RENASCIMENTO/);
  h.saved &= ~2;
  persist(h);
  assert.notEqual(outcome(h), "rebirth");
});
