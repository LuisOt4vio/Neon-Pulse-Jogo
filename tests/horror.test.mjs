import { test } from "node:test";
import assert from "node:assert/strict";
import {
  APPARITION_PRESSURE,
  MIN_HORROR_GAP,
  SCARE_PRELUDE,
  SCARE_PRESSURE,
  apparitionAllowed,
  CHASE_COOLDOWN,
  LOOK_BACK,
  scareMoment,
  nextApparitionDelay,
  nextScareDelay,
  scareAllowed,
} from "../src/game/horror.ts";

function seeded(seed) {
  let s = seed >>> 0;
  return () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296);
}

test("Intervalos dos sustos ficam nas faixas e encurtam nos andares altos", () => {
  const rng = seeded(1);
  for (let floor = 0; floor <= 6; floor++) {
    for (let i = 0; i < 200; i++) {
      const firstScare = nextScareDelay(floor, true, rng);
      assert.ok(firstScare >= 38 && firstScare <= 60 - floor * 2 + 1e-9);
      const scare = nextScareDelay(floor, false, rng);
      assert.ok(
        scare >= 52 && scare <= 52 + 34 - floor * 4.5 + 1e-9,
        "clarão " + scare + " no andar " + floor,
      );
      const firstGhost = nextApparitionDelay(floor, true, rng);
      assert.ok(firstGhost >= 16 && firstGhost <= 28);
      const ghost = nextApparitionDelay(floor, false, rng);
      assert.ok(
        ghost >= 28 && ghost <= 28 + 19 - floor * 2.4 + 1e-9,
        "aparição " + ghost + " no andar " + floor,
      );
    }
  }
  // O primeiro susto é sempre mais demorado que a primeira aparição.
  const a = nextScareDelay(0, true, () => 0);
  const b = nextApparitionDelay(0, true, () => 0);
  assert.equal(a, 38);
  assert.equal(b, 16);
  // Clarões ficam bem mais espaçados do que antes (nada de susto em série).
  assert.ok(nextScareDelay(0, false, () => 0) >= 52);
  assert.ok(MIN_HORROR_GAP >= 12, "folga mínima curta: " + MIN_HORROR_GAP);
  // A folga mínima não deixa o intervalo entre eventos ficar apertado.
  assert.ok(nextApparitionDelay(6, false, () => 0) >= MIN_HORROR_GAP);
  // Gerador inválido não produz NaN nem Infinity.
  for (const bad of [() => NaN, () => -1, () => 2]) {
    for (const value of [
      nextScareDelay(3, false, bad),
      nextApparitionDelay(3, true, bad),
    ]) {
      assert.ok(Number.isFinite(value) && value > 0);
    }
  }
  assert.ok(SCARE_PRELUDE > 0.3 && SCARE_PRELUDE < 1.2);
});

test("Portões de tensão adiam sustos durante caçadas e explosões de pressão", () => {
  assert.equal(scareAllowed(0, false), true);
  assert.equal(scareAllowed(SCARE_PRESSURE - 0.01, false), true);
  assert.equal(scareAllowed(SCARE_PRESSURE, false), false);
  assert.equal(scareAllowed(0.8, false), false);
  assert.equal(scareAllowed(0, true), false);
  assert.equal(scareAllowed(NaN, false), false);

  assert.equal(apparitionAllowed(0, false), true);
  assert.equal(apparitionAllowed(APPARITION_PRESSURE - 0.01, false), true);
  assert.equal(apparitionAllowed(APPARITION_PRESSURE, false), false);
  assert.equal(apparitionAllowed(0, true), false);
  // Aparição é mais exigente que o clarão: some antes de a caçada começar.
  assert.ok(APPARITION_PRESSURE < SCARE_PRESSURE);
  assert.equal(apparitionAllowed(0.19, false), false);
  assert.equal(scareAllowed(0.19, false), true);
  // Correndo ou logo depois de uma perseguição, nada de susto.
  assert.equal(scareAllowed(0, false, { sprinting: true }), false);
  assert.equal(scareAllowed(0, false, { sinceChase: 3 }), false);
  assert.equal(scareAllowed(0, false, { sinceChase: CHASE_COOLDOWN + 0.1 }), true);
  assert.equal(apparitionAllowed(0, false, { sprinting: true }), false);
  assert.equal(apparitionAllowed(0, false, { sinceChase: 2 }), false);
});

test("O clarão espera uma deixa e nunca cai durante a fuga", () => {
  const base = {
    pressure: 0,
    detected: false,
    armedFor: 5,
    turn: 0,
    sinceCollect: 99,
    still: 0,
    sprinting: false,
    sinceChase: Infinity,
  };
  // Armado, mas sem deixa: espera.
  assert.equal(scareMoment(base), null);
  // Ainda não armado: nada, mesmo olhando para trás.
  assert.equal(scareMoment({ ...base, armedFor: -1, turn: 3 }), null);
  // Olhar para trás dispara na hora.
  assert.equal(scareMoment({ ...base, turn: LOOK_BACK + 0.1 }), "now");
  assert.equal(scareMoment({ ...base, turn: -(LOOK_BACK + 0.1) }), "now");
  // Cartão recém-coletado puxa o prenúncio.
  assert.equal(scareMoment({ ...base, sinceCollect: 0.2 }), "prelude");
  // Muito tempo armado e parado.
  assert.equal(scareMoment({ ...base, armedFor: 30, still: 2 }), "prelude");
  assert.equal(scareMoment({ ...base, armedFor: 30, still: 0.5 }), null);
  // Nenhuma deixa vale correndo, fugindo ou logo após a caçada.
  for (const veto of [
    { sprinting: true },
    { detected: true },
    { pressure: 0.6 },
    { sinceChase: 4 },
  ]) {
    assert.equal(scareMoment({ ...base, ...veto, turn: 3 }), null);
    assert.equal(scareMoment({ ...base, ...veto, sinceCollect: 0 }), null);
  }
});
