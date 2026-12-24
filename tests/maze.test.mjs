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
  signSites,
  keyLocation,
  reinforcement,
  records,
  spawnNode,
  predict,
  clearance,
  lift,
  slide,
  at,
  cell,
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

test("Memórias são aleatórias, acessíveis e respeitam folgas mínimas", () => {
  const withSeed = (seed, fn) => {
    const original = Math.random;
    let state = seed >>> 0;
    Math.random = () => {
      state = (state * 1664525 + 1013904223) >>> 0;
      return state / 4294967296;
    };
    try {
      return fn();
    } finally {
      Math.random = original;
    }
  };
  for (let level = 0; level < 7; level++) {
    const layouts = new Set();
    for (const seed of [7, 19, 43]) {
      const layout = withSeed(seed * 131 + level, () => {
        loadFloor(level);
        return new Set(orbs);
      });
      const list = [...layout];
      assert.equal(list.length, levels[level].quota, `andar ${level}: cota`);
      for (const orb of list) {
        assert.ok(open(orb), `andar ${level}: memória em célula aberta`);
        assert.ok(
          path(start, orb).length > 0,
          `andar ${level}: memória acessível`,
        );
        assert.notEqual(orb, start);
        assert.notEqual(orb, center, `andar ${level}: memória na porta`);
        assert.notEqual(orb, records[level].id);
        assert.notEqual(orb, spawnNode(level));
        assert.ok(
          steps(start, orb) >= clearance.start,
          `andar ${level}: memória perto do início`,
        );
        assert.ok(
          steps(center, orb) >= clearance.door,
          `andar ${level}: memória perto do elevador`,
        );
      }
      for (let a = 0; a < list.length; a++)
        for (let b = a + 1; b < list.length; b++)
          assert.ok(
            steps(list[a], list[b]) >= clearance.memory,
            `andar ${level}: memórias sem espaçamento mínimo`,
          );
      const lead = spawnNode(level),
        clue = clueSite(level);
      assert.ok(!layout.has(clue), `andar ${level}: pista sobre memória`);
      for (const player of list) {
        const key = withRandom([0.5], () =>
          keyLocation(level, player, [lead], -1, clue),
        );
        assert.notEqual(key, clue, `andar ${level}: chave na pista`);
        assert.notEqual(key, records[level].id);
        assert.ok(
          steps(player, key) >= 8 + level,
          `andar ${level}: chave perto do jogador`,
        );
        assert.ok(
          steps(center, key) >= clearance.door,
          `andar ${level}: chave perto do elevador`,
        );
        for (const orb of list)
          assert.ok(
            steps(orb, key) >= clearance.key,
            `andar ${level}: memória colide com a chave`,
          );
      }
      layouts.add(list.sort((a, b) => a - b).join(","));
    }
    assert.ok(layouts.size > 1, `andar ${level}: posições devem variar`);
  }
});

test("Colisão do elevador fecha o vão e libera apenas a cabine", () => {
  loadFloor(0);
  const c = at(center),
    wallX = c.x + cell / 2;
  const move = (pos, dx, dz, open, times = 1) => {
    for (let i = 0; i < times; i++) slide(pos, dx, dz, open);
  };
  // Porta fechada: ninguém atravessa a parede leste.
  const closed = { x: c.x, z: c.z };
  move(closed, 0.05, 0, false, 120);
  assert.ok(closed.x <= wallX - 0.38, "porta fechada precisa bloquear o vão");
  // Porta aberta: o vão central leva à cabine, mas as laterais e o fundo colidem.
  const inside = { x: c.x, z: c.z };
  move(inside, 0.05, 0, true, 120);
  assert.ok(inside.x > wallX + 0.5, "o vão aberto deve permitir entrar na cabine");
  assert.ok(
    inside.x <= wallX + lift.depth - 0.38,
    "o fundo da cabine precisa conter o jogador",
  );
  inside.x = wallX + lift.depth / 2;
  move(inside, 0, 0.05, true, 60);
  assert.ok(
    Math.abs(inside.z - c.z) <= lift.halfWidth - 0.38,
    "as paredes laterais da cabine precisam conter o jogador",
  );
  // Mesmo aberta, a fachada fora do vão continua sólida.
  const side = { x: c.x, z: c.z + 1.5 };
  move(side, 0.05, 0, true, 120);
  assert.ok(
    side.x <= wallX - 0.09 - 0.38 + 0.001 &&
      Math.abs(side.z - c.z) > lift.halfWidth,
    "a fachada fora do vão precisa bloquear a passagem",
  );
});

test("Placas de emergência são poucas, espaçadas e apontam para o elevador", () => {
  const arrow = [-1, -N, 1, N];
  const side = [-N, 1, N, -1];
  for (let level = 0; level < 7; level++) {
    for (const seed of [7, 19, 43]) {
      const original = Math.random;
      let state = (seed * 131 + level) >>> 0;
      Math.random = () => {
        state = (state * 1664525 + 1013904223) >>> 0;
        return state / 4294967296;
      };
      try {
        loadFloor(level);
        const sites = signSites(level);
        assert.ok(
          sites.length >= 4 && sites.length <= 5,
          `andar ${level}: ${sites.length} placas`,
        );
        for (const site of sites) {
          assert.ok(open(site.cell), `andar ${level}: placa em célula aberta`);
          assert.notEqual(site.cell, center);
          assert.ok(site.wall >= 0 && site.wall < 4);
          assert.ok(
            !open(site.cell + side[site.wall]),
            `andar ${level}: placa precisa ficar numa parede sólida`,
          );
          const next = site.cell + arrow[site.wall];
          assert.equal(
            next,
            nextStep(site.cell, center),
            `andar ${level}: seta precisa apontar para a rota`,
          );
          assert.equal(
            distance(next, center),
            distance(site.cell, center) - 1,
            `andar ${level}: seta precisa aproximar do elevador`,
          );
        }
        for (let a = 0; a < sites.length; a++)
          for (let b = a + 1; b < sites.length; b++)
            assert.ok(
              distance(sites[a].cell, sites[b].cell) >= 4,
              `andar ${level}: placas precisam ficar espaçadas`,
            );
        assert.ok(
          sites.some((s) => distance(s.cell, start) <= 4),
          `andar ${level}: placa perto do início`,
        );
        assert.ok(
          sites.some((s) => distance(s.cell, center) <= 3),
          `andar ${level}: placa perto do elevador`,
        );
        assert.ok(
          sites.some((s) => distance(s.cell, records[level].id) <= 2),
          `andar ${level}: placa perto da memória`,
        );
        assert.ok(
          sites.some((s) => distance(s.cell, clueSite(level)) <= 2),
          `andar ${level}: placa perto da pista`,
        );
      } finally {
        Math.random = original;
      }
    }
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

test("A face +z da célula inicial é parede em todo andar (porta de chegada)", () => {
  for (let level = 0; level < levels.length; level++) {
    loadFloor(level);
    assert.equal(open(start + N), false, `andar ${level}`);
  }
  loadFloor(0);
});
