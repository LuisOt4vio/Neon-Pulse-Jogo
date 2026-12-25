import assert from "node:assert/strict";
import test from "node:test";
import * as maze from "../src/game/maze.ts";
import {
  badgePlan,
  mounts,
  inReach,
  nextFace,
  dealFaces,
  FACES,
  grabPose,
  GRAB,
} from "../src/game/badgePlan.ts";

const seeds = [undefined, 1, 77, 4242, 90210, 31337];
const each = (run) => {
  for (const seed of seeds)
    for (let level = 0; level < maze.levels.length; level++) {
      maze.loadFloor(level, seed);
      run(level, seed ?? 0, `andar ${level + 1}, semente ${seed}`);
    }
};

test("Todo crachá tem onde ficar preso, e a parede existe mesmo", () => {
  each((level, seed, label) => {
    const plan = badgePlan(level, seed);
    assert.deepEqual(new Set(plan.map((b) => b.cell)), maze.orbs, label);
    assert.equal(plan.length, maze.levels[level].quota, label);
    for (const { cell, kind, step } of plan) {
      const mount = mounts[kind];
      assert.ok(mount, `${label}: suporte ${kind}`);
      if (!mount.wall) continue;
      assert.ok(!maze.open(cell + step), `${label}: ${kind} sem parede`);
      for (const m of [...maze.seals, ...maze.passages])
        assert.ok(m.cell !== cell || m.step !== step, `${label}: na porta`);
    }
  });
});

test("Os suportes variam: nenhum passa do limite do andar", () => {
  each((level, seed, label) => {
    const plan = badgePlan(level, seed),
      seen = new Map();
    for (const { kind } of plan) seen.set(kind, (seen.get(kind) ?? 0) + 1);
    for (const [kind, n] of seen)
      assert.ok(n <= mounts[kind].max(level), `${label}: ${n} de ${kind}`);
    assert.ok(seen.size >= 5, `${label}: só ${seen.size} tipos`);
  });
});

test("A mesma semente prende os crachás nos mesmos lugares", () => {
  each((level, seed, label) =>
    assert.deepEqual(badgePlan(level, seed), badgePlan(level, seed), label),
  );
});

test("São seis outras Kais no jogo inteiro, cada sessão uma vez", () => {
  const found = [];
  each((level, seed, label) => {
    const faces = dealFaces(level, seed);
    assert.equal(faces.length, maze.levels[level].quota, label);
    if (seed === 4242)
      found.push(...faces.filter((f) => f >= FACES.kai && f < FACES.self));
    // Ninguém com nome aparece duas vezes no mesmo andar.
    const named = faces.filter((f) => f < FACES.unknown);
    assert.equal(new Set(named).size, named.length, label);
    for (const f of faces) assert.notEqual(f, FACES.blank, label);
    assert.ok(level >= 2 || faces.every((f) => f < FACES.kai), label);
  });
  assert.deepEqual(
    found.sort((a, b) => a - b),
    [0, 1, 2, 3, 4, 5].map((i) => FACES.kai + i),
  );
});

test("Triagem abre com a Kai riscada; o Coração fecha com a de agora", () => {
  for (const seed of [1, 77, 4242]) {
    const triage = dealFaces(2, seed);
    assert.ok(triage[0] >= FACES.kai && triage[0] < FACES.self);
    const heart = dealFaces(6, seed);
    assert.equal(heart.at(-1), FACES.self);
    assert.equal(heart.filter((f) => f === FACES.self).length, 1);
  }
});

test("O rosto segue a ordem da coleta, e não o lugar", () => {
  const triage = dealFaces(2, 7),
    heart = dealFaces(6, 7);
  assert.equal(nextFace(triage, 0), triage[0]);
  assert.equal(nextFace(heart, heart.length - 1), FACES.self);
  // Depois do último não há próximo: continua valendo o último.
  assert.equal(nextFace(heart, heart.length), FACES.self);
});

test("A mão vai, agarra e guarda sem saltos", () => {
  for (const kin of [false, true]) {
    const end = GRAB[kin ? "kin" : "any"];
    let last = grabPose(0, kin);
    assert.ok(last.reach < 0.01 && last.held === 0 && !last.done);
    for (let t = 0; t <= end + 0.1; t += 1 / 240) {
      const pose = grabPose(t, kin);
      for (const k of ["reach", "curl", "held", "show", "stow"]) {
        assert.ok(pose[k] >= 0 && pose[k] <= 1, `${k} em ${t}`);
        assert.ok(Math.abs(pose[k] - last[k]) < 0.12, `${k} salta em ${t}`);
      }
      last = pose;
    }
    assert.ok(last.done && last.stow === 1);
  }
  assert.ok(GRAB.any < 0.9, "a pega comum não pode atrapalhar a fuga");
});

test("Só dá para pegar o que está perto e não está às costas", () => {
  // Kai olha para -Z com yaw 0; +X é a direita dela.
  assert.ok(inReach(0, -1.8, 0), "na frente");
  assert.ok(inReach(1.7, 0, 0), "na parede ao lado, correndo pelo corredor");
  assert.ok(!inReach(0, -2.6, 0), "longe demais");
  assert.ok(!inReach(0, 1.9, 0), "atrás dela");
  assert.ok(inReach(0, 1, 0), "encostado nela, mesmo atrás");
  assert.ok(inReach(0, 1.9, Math.PI), "ela se virou");
});
