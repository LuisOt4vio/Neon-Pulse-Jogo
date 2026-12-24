import { test } from "node:test";
import assert from "node:assert/strict";
import * as maze from "../src/game/maze.ts";
const { N, center, start, node, levels, records, patrol, clearance } = maze;
const seeds = Array.from({ length: 60 }, (_, i) => i * 7919 + 11);
const steps = [-N, 1, N, -1];
const each = (fn) => {
  for (const seed of seeds)
    for (let level = 0; level < 7; level++) {
      maze.loadFloor(level, seed);
      fn(level, `semente ${seed}, andar ${level + 1}`);
    }
};
const authored = levels.map((_, level) => {
  maze.loadFloor(level);
  return { map: maze.matrix.join("\n"), record: records[level].id };
});

test("Sem semente, a planta e os painéis são os desenhados à mão", () => {
  for (let level = 0; level < 7; level++) {
    maze.loadFloor(level, 99);
    maze.loadFloor(level);
    assert.equal(maze.matrix.join("\n"), authored[level].map);
    assert.equal(records[level].id, authored[level].record);
    assert.equal(maze.seals.length + maze.passages.length, 0);
  }
});

test("A mesma semente devolve o mesmo andar, com as mesmas memórias", () => {
  const shot = (level, seed) => {
    maze.loadFloor(level, seed);
    return JSON.stringify([
      maze.matrix,
      [...maze.orbs],
      records[level].id,
      maze.seals,
      maze.passages,
      maze.clueSite(level),
    ]);
  };
  for (let level = 0; level < 7; level++) {
    const first = shot(level, 1234);
    shot((level + 3) % 7, 5);
    assert.equal(shot(level, 1234), first);
  }
});

test("Cada andar tem muitas plantas e quase nunca cai na desenhada", () => {
  for (let level = 0; level < 7; level++) {
    const seen = new Set();
    let same = 0;
    for (const seed of seeds) {
      maze.loadFloor(level, seed);
      const map = maze.matrix.join("\n");
      seen.add(map);
      if (map === authored[level].map) same++;
    }
    assert.equal(same, 0, `andar ${level + 1}: voltou à planta fixa ${same}x`);
    assert.ok(seen.size >= 50, `andar ${level + 1}: só ${seen.size} plantas`);
  }
});

test("Toda planta é jogável", () => {
  each((level, label) => {
    const { cells, neighbors, open, distance } = maze;
    for (const id of cells) assert.ok(distance(start, id) >= 0, label);
    assert.ok(!open(center + 1), `${label}: cabine do elevador`);
    assert.ok(!open(start + N), `${label}: porta de chegada`);
    for (const id of [...patrol, node(1, 15), node(15, 15), maze.spawnNode(level)])
      assert.ok(open(id), `${label}: ronda`);
    assert.ok(neighbors[start].length >= 2, `${label}: saída única no início`);
    assert.ok(neighbors[center].length >= 2, `${label}: elevador sem fuga`);
    assert.equal(cells.filter((i) => neighbors[i].length < 2).length, 0, `${label}: beco`);
    // Bordas da malha sempre fechadas.
    for (let i = 0; i < N; i++)
      for (const id of [i, i * N, i * N + N - 1, N * N - 1 - i])
        assert.ok(!open(id), label);
  });
});

test("Painéis, memórias e pistas respeitam as distâncias de sempre", () => {
  each((level, label) => {
    const { distance, open, orbs, cells } = maze;
    const record = records[level].id;
    assert.ok(open(record) && !open(record + 1), `${label}: painel sem parede`);
    assert.ok(distance(start, record) >= 6, label);
    assert.ok(distance(center, record) >= 3, label);
    assert.equal(orbs.size, levels[level].quota, label);
    const list = [...orbs];
    for (const a of list) {
      assert.ok(a !== record, label);
      assert.ok(distance(start, a) >= clearance.start, label);
      assert.ok(distance(center, a) >= clearance.door, label);
      for (const b of list)
        if (a < b) assert.ok(distance(a, b) >= clearance.memory, label);
    }
    const clue = maze.clueSite(level);
    const far = distance(start, clue) + 1;
    assert.ok(far >= 4 && far <= 11, `${label}: pista a ${far}`);
    assert.ok(distance(clue, record) >= 5, label);
    const signs = maze.signSites(level);
    assert.ok(signs.length >= 4 && signs.length <= 5, label);
    assert.ok(cells.length > 70, label);
  });
});

test("Chave e reforço sempre têm lugar, com qualquer memória por último", () => {
  each((level, label) => {
    const { distance, orbs } = maze;
    const lead = maze.spawnNode(level),
      clue = maze.clueSite(level);
    for (const player of orbs) {
      const wing = maze.reinforcement(level, player, lead, () => false);
      assert.ok(wing !== undefined, `${label}: sem reforço`);
      const key = maze.keyLocation(level, player, [lead, wing], -1, clue);
      assert.ok(distance(player, key) >= 8 + level, `${label}: chave perto`);
      assert.ok(distance(center, key) >= 4, label);
      assert.ok(distance(wing, key) >= 3 && distance(lead, key) >= 3, label);
    }
  });
});

test("Lacres e atalhos ficam na boca certa do corredor", () => {
  let seals = 0,
    passages = 0;
  each((level, label) => {
    for (const { cell, step } of maze.seals) {
      assert.ok(steps.includes(step), label);
      assert.ok(maze.open(cell) && !maze.open(cell + step), `${label}: lacre`);
      seals++;
    }
    for (const { cell, step } of maze.passages) {
      assert.ok(maze.open(cell) && maze.open(cell + step), `${label}: atalho`);
      passages++;
    }
  });
  assert.ok(seals > 420 && passages > 420, `${seals} lacres, ${passages} atalhos`);
});

test("O caminho até o elevador não encolhe nem dobra", () => {
  const reference = levels.map((_, level) => {
    maze.loadFloor(level);
    return maze.distance(start, center);
  });
  each((level, label) => {
    const way = maze.distance(start, center);
    assert.ok(way >= reference[level] - 2 && way <= reference[level] + 8, `${label}: ${way}`);
  });
});
