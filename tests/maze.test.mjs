import { test } from "node:test";
import assert from "node:assert/strict";
import {
  N,
  cells,
  levels,
  orbs,
  center,
  start,
  node,
  loadFloor,
  open,
  path,
  distance,
  nextStep,
  clueSite,
  keyLocation,
  reinforcement,
  records,
  spawnNode,
  predict,
} from "../src/game/maze.ts";

const steps = (a, b) => path(a, b).length - 1;
const walls = [1, -1, N, -N];
const withRandom = (values, fn) => {
  const original = Math.random;
  let i = 0;
  Math.random = () => values[i++ % values.length];
  try {
    return fn();
  } finally {
    Math.random = original;
  }
};

test("Pista de manutenção é alcançável, junto a uma parede e longe do painel", () => {
  for (let level = 0; level < 7; level++) {
    loadFloor(level);
    const site = clueSite(level);
    assert.equal(clueSite(level), site, "posição determinística");
    assert.ok(open(site), `andar ${level}: pista precisa estar aberta`);
    assert.notEqual(site, records[level].id);
    assert.notEqual(site, center);
    assert.notEqual(site, start);
    assert.ok(
      walls.some((d) => !open(site + d)),
      `andar ${level}: pista precisa ficar numa parede`,
    );
    const fromStart = path(start, site).length;
    assert.ok(fromStart >= 4 && fromStart <= 11, `andar ${level}: ${fromStart}`);
    assert.ok(
      path(site, records[level].id).length >= 6,
      `andar ${level}: pista precisa ficar longe do painel`,
    );
  }
});

test("Chave respeita distância mínima, porta e exclusões", () => {
  for (let level = 0; level < 7; level++) {
    loadFloor(level);
    const site = clueSite(level);
    const hunters = [spawnNode(level)];
    for (const roll of [0, 0.5, 0.9999]) {
      const key = withRandom([roll], () =>
        keyLocation(level, start, hunters, -1, site),
      );
      assert.ok(open(key), `andar ${level}: chave aberta`);
      assert.notEqual(key, records[level].id);
      assert.notEqual(key, site, `andar ${level}: chave não cai na pista`);
      assert.ok(
        steps(start, key) >= 8 + level,
        `andar ${level}: chave perto demais (${steps(start, key)})`,
      );
      assert.ok(
        steps(center, key) >= 4,
        `andar ${level}: chave perto da porta`,
      );
      const occupied = keyLocation(level, start, hunters, -1, site);
      assert.notEqual(occupied, records[level].id);
    }
    // Bloquear justamente a primeira escolha força o próximo candidato.
    const first = withRandom([0], () =>
      keyLocation(level, start, hunters, -1, site),
    );
    const next = withRandom([0], () =>
      keyLocation(level, start, hunters, -1, first),
    );
    assert.notEqual(next, first);
    assert.notEqual(next, site);
  }
});

test("Qualquer cartão pode ser o último, inclusive com dois Firewalls", () => {
  for (const [level, config] of levels.entries()) {
    loadFloor(level);
    const clue = clueSite(level);
    const lead = spawnNode(level);
    assert.equal(orbs.size, config.quota);
    assert.ok(!orbs.has(clue));
    for (const player of orbs) {
      const label = `andar ${level + 1}, cartão ${player}`;
      const wing = withRandom([0], () =>
        reinforcement(level, player, lead, () => false),
      );
      assert.ok(open(wing), label);
      assert.ok(steps(player, wing) >= 9, label);
      assert.ok(steps(lead, wing) >= 6, label);
      assert.ok(steps(center, wing) >= 4, label);
      for (const roll of [0, 0.5, 0.99999]) {
        const key = withRandom([roll], () =>
          keyLocation(level, player, [lead, wing], -1, clue),
        );
        assert.notEqual(key, clue, label);
        assert.notEqual(key, records[level].id, label);
        assert.ok(steps(player, key) >= 8 + level, label);
        assert.ok(steps(center, key) >= 4, label);
        assert.ok(steps(lead, key) >= 3 && steps(wing, key) >= 3, label);
      }
    }
  }
});

test("Chave evita repetir a última posição quando há alternativas", () => {
  for (let level = 0; level < 7; level++) {
    loadFloor(level);
    const site = clueSite(level);
    const hunters = [spawnNode(level)];
    const first = withRandom([0], () =>
      keyLocation(level, start, hunters, -1, site),
    );
    const second = withRandom([0], () =>
      keyLocation(level, start, hunters, first, site),
    );
    assert.notEqual(second, first);
    assert.notEqual(second, site);
  }
});

test("Reforço nasce oculto, longe do jogador, do líder e da porta", () => {
  for (let level = 0; level < 7; level++) {
    loadFloor(level);
    const lead = spawnNode(level);
    for (const roll of [0, 0.37, 0.73, 0.999]) {
      const site = withRandom([roll], () =>
        reinforcement(level, start, lead, () => true),
      );
      assert.equal(typeof site, "number");
      assert.ok(open(site));
      assert.notEqual(site, records[level].id);
      assert.ok(steps(start, site) >= 9);
      assert.ok(steps(lead, site) >= 6);
      assert.ok(steps(center, site) >= 4);
    }
    const target = reinforcement(level, start, lead, () => true);
    assert.equal(
      withRandom([0], () =>
        reinforcement(level, start, lead, (q) => q === target),
      ),
      target,
    );
    // Sem nenhum ponto oculto válido, o reserva ainda garante um destino
    // longe do jogador, do líder e da porta.
    for (const roll of [0, 0.5, 0.999]) {
      const fallback = withRandom([roll], () =>
        reinforcement(level, start, lead, () => false),
      );
      assert.equal(typeof fallback, "number");
      assert.ok(open(fallback));
      assert.notEqual(fallback, records[level].id);
      assert.ok(steps(start, fallback) >= 9);
      assert.ok(steps(lead, fallback) >= 6);
      assert.ok(steps(center, fallback) >= 4);
    }
  }
});

test("Distância e próximo passo equivalem ao caminho sem alocar rota", () => {
  for (let level = 0; level < 7; level++) {
    loadFloor(level);
    const goal = records[level].id;
    const route = path(start, goal);
    assert.equal(distance(start, goal), route.length - 1);
    assert.equal(distance(goal, start), route.length - 1);
    assert.equal(distance(start, start), 0);
    assert.equal(nextStep(start, start), -1);
    assert.equal(nextStep(start, goal), route[1]);
    assert.equal(nextStep(goal, start), path(goal, start)[1]);
    const after = path(start, goal)[1];
    assert.equal(nextStep(start, goal, after), path(start, goal, after)[1]);
    // Célula inalcançável (parede) devolve -1 como o caminho vazio.
    const wall = node(0, 0);
    assert.equal(open(wall), false);
    assert.equal(path(start, wall).length, 0);
    assert.equal(distance(start, wall), -1);
    assert.equal(nextStep(start, wall), -1);
    // Distância continua correta depois de uma busca sem rota.
    assert.equal(distance(start, goal), route.length - 1);
  }
});

test("Caminho e previsão andam só por células abertas e vizinhas", () => {
  for (let level = 0; level < 7; level++) {
    loadFloor(level);
    const goal = records[level].id;
    const route = path(start, goal);
    assert.equal(route[0], start);
    assert.equal(route.at(-1), goal);
    assert.equal(route.length - 1, steps(start, goal));
    for (let i = 0; i < route.length; i++) {
      assert.ok(open(route[i]));
      if (i > 0) assert.ok([1, -1, N, -N].includes(route[i] - route[i - 1]));
    }
    assert.equal(new Set(route).size, route.length, "sem repetir células");
    const blocked = route[Math.floor(route.length / 2)];
    const detour = path(start, goal, blocked);
    assert.ok(!detour.includes(blocked));
    if (detour.length) {
      assert.equal(detour[0], start);
      assert.equal(detour.at(-1), goal);
    }
    assert.deepEqual(path(start, goal), route, "buffers do BFS são reaproveitados");
  }
  loadFloor(0);
  for (const i of cells.slice(0, 80)) {
    const predicted = withRandom([0], () => predict(i, 0, 0));
    assert.ok(open(predicted));
    assert.ok(steps(i, predicted) <= 4);
  }
});
