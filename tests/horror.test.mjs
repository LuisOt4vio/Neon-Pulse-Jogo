import { test } from "node:test";
import assert from "node:assert/strict";
import {
  APPARITION_KINDS,
  APPARITION_PRESSURE,
  MIN_HORROR_GAP,
  SCARE_FACES,
  SCARE_PRELUDE,
  SCARE_PRESSURE,
  SCARE_SLOTS,
  apparitionAllowed,
  apparitionCrossing,
  apparitionKind,
  apparitionMode,
  CHASE_COOLDOWN,
  LOOK_BACK,
  scareMoment,
  nextApparitionDelay,
  nextScareDelay,
  scareAllowed,
  scareFlash,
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

test("Aparições alternam entre observar e atravessar", () => {
  const rng = seeded(7);
  const seen = new Set();
  for (let i = 0; i < 200; i++) seen.add(apparitionMode(rng));
  assert.deepEqual([...seen].sort(), ["crosser", "watcher"]);
});

test("Clarões nunca repetem posição nem rosto consecutivos", () => {
  const rng = seeded(7);
  const positions = new Set();
  const kinds = new Set();
  let previous = null;
  for (let i = 0; i < 6000; i++) {
    const drop = scareFlash(previous, rng);
    assert.ok(Number.isInteger(drop.slot));
    assert.ok(drop.slot >= 0 && drop.slot < SCARE_SLOTS.length);
    assert.ok(Number.isInteger(drop.kind));
    assert.ok(drop.kind >= 0 && drop.kind < SCARE_FACES);
    if (previous) {
      assert.notEqual(drop.slot, previous.slot, "slot repetido");
      assert.notEqual(drop.kind, previous.kind, "rosto repetido");
    }
    const [bx, by] = SCARE_SLOTS[drop.slot];
    assert.ok(Math.abs(drop.x - bx) <= 4.5 + 1e-9);
    assert.ok(Math.abs(drop.y - by) <= 4 + 1e-9);
    // Rosto grande, quase colado na tela.
    assert.ok(drop.size >= 0.9 && drop.size <= 1.34);
    assert.ok(drop.rotate >= -12 && drop.rotate <= 12);
    assert.equal(drop.rotate, Math.round(drop.rotate));
    assert.equal(typeof drop.flip, "boolean");
    // Corte rápido: não dá tempo de atrapalhar a fuga.
    assert.ok(drop.duration >= 0.28 && drop.duration <= 0.44);
    positions.add(drop.slot);
    kinds.add(drop.kind);
    previous = { slot: drop.slot, kind: drop.kind };
  }
  assert.equal(positions.size, SCARE_SLOTS.length, "nem todo slot foi usado");
  assert.equal(kinds.size, SCARE_FACES, "nem todo rosto foi usado");
  // Os pontos da tela são distintos.
  const unique = new Set(SCARE_SLOTS.map(([x, y]) => x + ":" + y));
  assert.equal(unique.size, SCARE_SLOTS.length);
});

test("Para qualquer posição anterior, o próximo clarão muda de slot e rosto", () => {
  for (let slot = 0; slot < SCARE_SLOTS.length; slot++) {
    for (const value of [0, 0.25, 0.5, 0.75, 0.999999]) {
      for (const kind of [0, 1, 2, 3]) {
        const seq = seeded(100 + slot * 13 + kind * 7);
        const rng = () => (seq() < 0.2 ? value : value);
        const drop = scareFlash({ slot, kind }, rng);
        assert.notEqual(drop.slot, slot);
        assert.notEqual(drop.kind, kind);
      }
    }
  }
  const first = scareFlash(null, () => 0);
  assert.equal(first.slot, 0);
  assert.equal(first.kind, 0);
  const last = scareFlash(null, () => 0.999999);
  assert.equal(last.slot, SCARE_SLOTS.length - 1);
  assert.equal(last.kind, SCARE_FACES - 1);
});

test("Aparições escolhem criança ou vulto e cruzam o corredor na faixa certa", () => {
  const rng = seeded(41);
  const seen = new Set();
  let childLow = 0,
    childHigh = 0;
  for (let i = 0; i < 4000; i++) {
    seen.add(apparitionKind(0, rng));
    if (apparitionKind(0, rng) === "child") childLow++;
    if (apparitionKind(6, rng) === "child") childHigh++;
  }
  assert.deepEqual([...seen].sort(), [...APPARITION_KINDS].sort());
  // Crianças predominam nos primeiros andares e dividem espaço com os vultos no fim.
  assert.ok(childLow > childHigh);
  assert.ok(childLow > 2000 && childLow < 3200);
  assert.equal(apparitionKind(0, () => 0), "child");
  assert.equal(apparitionKind(0, () => 0.999), "shadow");
  assert.equal(apparitionKind(6, () => 0.39), "shadow");

  for (const kind of APPARITION_KINDS) {
    for (let i = 0; i < 800; i++) {
      const cross = apparitionCrossing(kind, rng);
      assert.ok(cross.side === -1 || cross.side === 1);
      assert.ok(cross.amplitude >= 2.35 && cross.amplitude <= 2.8);
      if (kind === "child") assert.ok(cross.speed >= 3.2 && cross.speed <= 4.5);
      else assert.ok(cross.speed >= 2.2 && cross.speed <= 3.1);
      const raw = (2 * cross.amplitude) / cross.speed;
      assert.ok(Math.abs(cross.duration - Math.min(1.75, Math.max(0.8, raw))) < 1e-9);
      assert.ok(cross.duration >= 0.8 && cross.duration <= 1.75);
    }
  }
  const fast = apparitionCrossing("child", () => 0);
  assert.equal(fast.side, -1);
  assert.equal(fast.speed, 3.2);
  assert.equal(fast.amplitude, 2.35);
});
