import { test } from "node:test";
import assert from "node:assert/strict";
import {
  breakers,
  flip,
  breakersDone,
  affected,
} from "../src/game/breakers.ts";
import { valve, valveTick, valveDone } from "../src/game/valve.ts";
import { wires, pickLeft, dropPick } from "../src/game/tasks.ts";
import {
  tuner,
  match,
  tune,
  nudge,
  reveal,
  garble,
} from "../src/game/tuner.ts";
import {
  codeNotes,
  floorPlan,
  powerAt,
  powerLine,
  TaskRun,
} from "../src/game/taskRun.ts";
import {
  at,
  center,
  levels,
  loadFloor,
  open,
  orbs,
  path,
  records,
  clueSite,
  start,
} from "../src/game/maze.ts";
import { taskSites } from "../src/game/taskSites.ts";
import { solveBoard } from "./taskSolver.mjs";

// Gerador determinístico (mulberry32).
function seeded(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

test("disjuntores: começam fora do alvo e com limite k+3", () => {
  const b5 = breakers(5, seeded(1)),
    b6 = breakers(6, seeded(2));
  assert.equal(breakersDone(b5), false);
  assert.equal(breakersDone(b6), false);
  assert.equal(b5.limit, 6);
  assert.equal(b6.limit, 7);
  assert.equal(b5.on.length, 5);
  assert.equal(b5.presses, 0);
  assert.deepEqual(b5.on, b5.start);
});

test("disjuntores: tocar inverte a chave e as vizinhas", () => {
  const b = {
    on: Array(5).fill(true),
    start: Array(5).fill(true),
    presses: 0,
    limit: 9,
    errors: 0,
  };
  assert.deepEqual(flip(b, 0).b.on, [false, false, true, true, true]);
  assert.deepEqual(flip(b, 2).b.on, [true, false, false, false, true]);
  assert.deepEqual(flip(b, 4).b.on, [true, true, true, false, false]);
  assert.equal(flip(b, 2).result, "flip");
  assert.equal(flip(b, 2).b.presses, 1);
  assert.equal(flip(b, 9).result, "none");
  assert.deepEqual(b.on, Array(5).fill(true), "imutável");
  assert.deepEqual(affected(5, 0), [0, 1]);
  assert.deepEqual(affected(5, 2), [1, 2, 3]);
  assert.deepEqual(affected(5, 4), [3, 4]);
});

test("disjuntores: sempre resolvível dentro do limite", () => {
  for (const n of [5, 6]) {
    for (let s = 0; s < 60; s++) {
      const b = breakers(n, seeded(100 + s));
      let best = Infinity;
      for (let mask = 0; mask < 1 << n; mask++) {
        const on = b.on.slice();
        let count = 0;
        for (let i = 0; i < n; i++) {
          if (!(mask & (1 << i))) continue;
          count++;
          for (const j of affected(n, i)) on[j] = !on[j];
        }
        if (on.every(Boolean)) best = Math.min(best, count);
      }
      assert.ok(best >= 1 && best <= b.limit - 3, `n=${n} seed=${s}`);
    }
  }
});

test("disjuntores: estourar o limite volta ao início e conta erro", () => {
  const start = [true, false, false, false, true];
  let b = { on: start.slice(), start, presses: 0, limit: 2, errors: 0 };
  let r = flip(b, 0);
  assert.equal(r.result, "flip");
  r = flip(r.b, 4);
  assert.equal(r.result, "overload");
  assert.deepEqual(r.b.on, start);
  assert.equal(r.b.presses, 0);
  assert.equal(r.b.errors, 1);
  // A manobra que resolve no limite não estoura.
  b = { on: start.slice(), start, presses: 1, limit: 2, errors: 0 };
  r = flip(b, 2);
  assert.equal(r.result, "flip");
  assert.ok(breakersDone(r.b));
});

function holdUntil(v, cond, dt = 1 / 120) {
  let t = 0;
  for (; t < 10 && !cond(v); t += dt) {
    const e = valveTick(v, dt, true);
    if (e !== "none" && e !== undefined && !cond(v)) return { t, e };
  }
  return { t, e: "none" };
}

test("válvula: soltar na faixa trava e passa ao próximo", () => {
  const v = valve(3, 0.08, seeded(8));
  assert.equal(v.bands.length, 3);
  for (const c of v.bands) assert.ok(c >= 0.42 && c <= 0.78);
  holdUntil(v, (x) => x.p >= x.bands[0]);
  assert.equal(valveTick(v, 1 / 120, false), "lock");
  assert.equal(v.gauge, 1);
  assert.equal(v.p, 0);
  for (let g = 1; g < 3; g++) {
    holdUntil(v, (x) => x.p >= x.bands[g]);
    assert.equal(valveTick(v, 1 / 120, false), "lock");
  }
  assert.ok(valveDone(v));
});

test("válvula: passar de 1 estoura entre 2,4 e 2,7 s", () => {
  const v = valve(3, 0.08, seeded(9));
  let t = 0,
    e = "none";
  while (e === "none" && t < 5) {
    e = valveTick(v, 1 / 120, true);
    t += 1 / 120;
  }
  assert.equal(e, "burst");
  assert.ok(t > 2.4 && t < 2.7, String(t));
  assert.equal(v.p, 0);
  assert.equal(v.errors, 1);
  assert.equal(v.gauge, 0);
});

test("válvula: soltar acima da faixa alivia com faísca", () => {
  const v = valve(3, 0.08, seeded(10));
  holdUntil(v, (x) => x.p > x.bands[0] + x.half + 0.02);
  assert.ok(v.p < 1);
  assert.equal(valveTick(v, 1 / 120, false), "vent");
  assert.equal(v.p, 0);
  assert.equal(v.errors, 1);
  assert.equal(v.gauge, 0);
});

test("válvula: soltar abaixo só vaza 0,1/s", () => {
  const v = valve(3, 0.08, seeded(11));
  holdUntil(v, (x) => x.p >= 0.2);
  const p = v.p;
  assert.equal(valveTick(v, 0, false), "none");
  for (let i = 0; i < 100; i++) valveTick(v, 0.01, false);
  assert.ok(Math.abs(v.p - (p - 0.1)) < 1e-6, String(v.p));
  assert.equal(v.errors, 0);
});

test("fios: Backspace solta a ponta escolhida", () => {
  const w = wires(4, seeded(12));
  const picked = pickLeft(w, 1);
  assert.equal(picked.pick, 1);
  assert.equal(dropPick(picked).pick, -1);
  assert.equal(dropPick(w), w);
});

const gap = (t) => Math.hypot(t.ta - t.a, t.tb - t.b);

test("sintonia: começa a 0,28–0,36 do alvo e dentro da tela", () => {
  for (let s = 0; s < 100; s++) {
    const t = tuner(s % 7, seeded(200 + s));
    const d = gap(t);
    assert.ok(d >= 0.28 - 1e-9 && d <= 0.36 + 1e-9, String(d));
    for (const v of [t.ta, t.tb]) assert.ok(v >= 0.1 && v <= 0.9);
    for (const v of [t.a, t.b]) assert.ok(v >= 0 && v <= 1);
    assert.equal(t.lock, 0);
    assert.equal(t.done, false);
  }
});

test("sintonia: match 1 no alvo e 0 a 0,5", () => {
  const t = tuner(0, seeded(1));
  Object.assign(t, { ta: 0.5, tb: 0.5, a: 0.5, b: 0.5 });
  assert.equal(match(t), 1);
  Object.assign(t, { a: 0.8, b: 0.9 });
  assert.ok(Math.abs(match(t)) < 1e-9);
  Object.assign(t, { a: 0.75, b: 0.5 });
  assert.ok(Math.abs(match(t) - 0.5) < 1e-9);
});

test("sintonia: segurar no alvo 2 s salva uma vez", () => {
  const t = tuner(0, seeded(2));
  t.drift = 0;
  t.a = t.ta;
  t.b = t.tb;
  const events = [];
  for (let i = 0; i < 123; i++) {
    const e = tune(t, 1 / 60, i / 60, 0, 0);
    if (e !== "none") events.push(e);
  }
  assert.deepEqual(events, ["locked"]);
  assert.ok(t.done);
  assert.equal(reveal(t), 1);
  assert.equal(tune(t, 1 / 60, 3, 0, 0), "none");
});

test("sintonia: fora da faixa a trava cai 1,5x mais rápido", () => {
  const t = tuner(0, seeded(3));
  Object.assign(t, { drift: 0, lock: 1, ta: 0.5, tb: 0.5, a: 0.7, b: 0.5 });
  for (let i = 0; i < 24; i++) tune(t, 1 / 60, i / 60, 0, 0);
  assert.ok(Math.abs(t.lock - 0.4) < 1e-6, String(t.lock));
});

test("sintonia: chiado após 1,5 s sem sinal e espera 4 s", () => {
  const t = tuner(0, seeded(4));
  Object.assign(t, { drift: 0, ta: 0.2, tb: 0.2, a: 0.9, b: 0.9 });
  const at = [];
  for (let i = 0; i < 60 * 8; i++) {
    const now = i / 60;
    if (tune(t, 1 / 60, now, 0, 0) === "static") at.push(now);
  }
  assert.ok(at.length >= 2, JSON.stringify(at));
  assert.ok(at[0] > 1.4 && at[0] < 1.6, String(at[0]));
  assert.ok(at[1] - at[0] >= 4 - 1e-6 && at[1] - at[0] < 4.2, String(at[1]));
});

test("sintonia: girar anda 0,3/s e respeita 0..1", () => {
  const t = tuner(0, seeded(5));
  Object.assign(t, { drift: 0, a: 0.5, b: 0.5 });
  for (let i = 0; i < 60; i++) tune(t, 1 / 60, i / 60, 1, -1);
  assert.ok(Math.abs(t.a - 0.8) < 1e-6, String(t.a));
  assert.ok(Math.abs(t.b - 0.2) < 1e-6, String(t.b));
  for (let i = 0; i < 600; i++) tune(t, 1 / 60, 1 + i / 60, 1, -1);
  assert.equal(t.a, 1);
  assert.equal(t.b, 0);
  nudge(t, "a", -2);
  assert.ok(Math.abs(t.a - 0.97) < 1e-9);
  nudge(t, "b", -5);
  assert.equal(t.b, 0);
});

test("sintonia: alvo deriva na velocidade do andar e fica em [0,08; 0,92]", () => {
  const t = tuner(6, seeded(6));
  assert.ok(Math.abs(t.drift - 0.051) < 1e-9);
  const x = t.ta,
    y = t.tb;
  for (let i = 0; i < 60; i++) tune(t, 1 / 60, i / 60, 0, 0);
  const moved = Math.hypot(t.ta - x, t.tb - y);
  assert.ok(moved > 0.04 && moved <= 0.0511, String(moved));
  for (let i = 0; i < 60 * 600; i++) {
    tune(t, 1 / 60, 1 + i / 60, 0, 0);
    assert.ok(t.ta >= 0.08 && t.ta <= 0.92 && t.tb >= 0.08 && t.tb <= 0.92);
  }
});

test("sintonia: texto embaralhado revela progressivamente", () => {
  const text = "Tum… tum. A porta abriu. Eu lembro do frio.";
  assert.equal(garble(text, 1), text);
  const zero = garble(text, 0);
  assert.equal(zero.length, text.length);
  for (let i = 0; i < text.length; i++) {
    if (/[\s.,…!?—-]/.test(text[i])) assert.equal(zero[i], text[i]);
    else assert.notEqual(zero[i], text[i]);
  }
  const half = garble(text, 0.5, 3),
    more = garble(text, 0.8, 9);
  const shown = (g) => [...g].filter((c, i) => c === text[i]).length;
  for (let i = 0; i < text.length; i++)
    if (half[i] === text[i]) assert.equal(more[i], text[i]);
  assert.ok(shown(more) > shown(half));
});

test("plano: pelo menos três caixas por andar, todas diferentes entre si", () => {
  const seen = new Map();
  for (let f = 0; f < 7; f++) {
    const plan = floorPlan(f).map((s) => s.kind);
    assert.ok(plan.length >= 3 && plan.length <= 4, "andar " + (f + 1));
    assert.equal(new Set(plan).size, plan.length, "andar " + (f + 1));
    for (const kind of plan) seen.set(kind, (seen.get(kind) ?? 0) + 1);
  }
  // Oito tipos, cada um três vezes no jogo inteiro.
  assert.deepEqual([...seen.values()], Array(8).fill(3));
  const sets = Array.from({ length: 7 }, (_, f) =>
    floorPlan(f)
      .map((s) => s.kind)
      .sort()
      .join(),
  );
  assert.equal(new Set(sets).size, 7, "nenhum andar repete a combinação");
});

test("caixas ligam uma a uma e a última só com todos os crachás", () => {
  levels.forEach(({ quota }, f) => {
    const n = floorPlan(f).length;
    let last = 0;
    for (let i = 0; i < n; i++) {
      const need = powerAt(quota, n, i);
      assert.ok(need > last && need <= quota);
      last = need;
    }
    assert.equal(last, quota);
  });
});

test("código: cada caixa entrega a sua parte e nada mais", () => {
  assert.equal(codeNotes("4719", [false, false, false]), "––––");
  assert.equal(codeNotes("4719", [false, true, false]), "––1–");
  assert.equal(codeNotes("4719", [true, false, true]), "47–9");
  assert.equal(codeNotes("4719", [false, true, true, false]), "–71–");
  assert.equal(codeNotes("4719", [true, true, true]), "4719");
});

test("caixas: em parede livre, longe umas das outras e do que já existe", () => {
  for (let f = 0; f < 7; f++)
    for (const seed of [0, 11, 4242, 987654]) {
      loadFloor(f, seed);
      const n = floorPlan(f).length,
        sites = taskSites(f, seed, n),
        label = "andar " + (f + 1) + " semente " + seed;
      assert.equal(sites.length, n, label);
      assert.deepEqual(sites, taskSites(f, seed, n), "sempre no mesmo lugar");
      sites.forEach(({ cell, step }, i) => {
        assert.ok(open(cell) && !open(cell + step), label);
        assert.ok(!orbs.has(cell), label + " em cima de crachá");
        for (const id of [center, start, records[f].id, clueSite(f)])
          assert.notEqual(cell, id, label);
        for (const other of sites.slice(0, i))
          assert.ok(path(cell, other.cell).length >= 8, label + " juntas");
      });
      assert.ok(at(sites[0].cell));
    }
});

// Teclado de mentira para o mesmo resolvedor que o teste da campanha usa.
function hands(run, clock) {
  const input = { hold: false, x: 0, y: 0 },
    events = [];
  const log = (list) => events.push(...list.map((e) => e.type));
  return {
    events,
    board: () => run.board,
    done: () => run.done[run.current],
    now: () => clock.t,
    digit: (n) => log(run.press(n - 1, clock.t)),
    tap: () => log(run.press(run.board.pipes?.cursor ?? 0, clock.t)),
    hold: (on) => (input.hold = on),
    axis: (x, y) => Object.assign(input, { x, y }),
    arrow: (dx, dy) => log(run.step(dx, dy)),
    tick: (dt) => log(run.tick((clock.t += dt), dt, input)),
  };
}

test("TaskRun: todas as caixas de todos os andares saem só no teclado", () => {
  for (let f = 0; f < 7; f++)
    for (let s = 0; s < 12; s++) {
      const clock = { t: 100 },
        run = new TaskRun(f, clock.t, seeded(f * 50 + s));
      // Em qualquer ordem.
      const order = run.plan.map((_, i) => (i + s) % run.plan.length);
      for (const i of order) {
        const label = `andar ${f + 1}, ${run.plan[i].kind}, semente ${s}`;
        assert.equal(run.solved, false, label);
        run.open(i, clock.t);
        const io = hands(run, clock);
        solveBoard(io);
        assert.equal(io.events.at(-1), "solved", label);
        assert.ok(!io.events.includes("spark"), label + " sem errar");
        assert.ok(run.view().done, label);
        // Caixa pronta não aceita mais nada.
        assert.deepEqual(run.press(0, clock.t), []);
        assert.deepEqual(run.tick(clock.t, 1, { hold: true, x: 1, y: 1 }), []);
      }
      assert.ok(run.solved);
      assert.equal(run.view().ready, run.plan.length);
    }
});

test("TaskRun: cabo na mão quando a corrente passa dá choque e solta", () => {
  const run = new TaskRun(3, 0, seeded(1)),
    types = (list) => list.map((e) => e.type);
  assert.equal(run.plan[0].kind, "wires");
  run.open(0, 10);
  assert.deepEqual(types(run.press(0, 10, "left")), ["click"]);
  assert.deepEqual(types(run.tick(13.3, 0.1)), ["warn"]);
  assert.equal(run.board.surge, "warn");
  assert.deepEqual(types(run.tick(14.1, 0.1)), ["spark"]);
  assert.equal(run.board.wires.pick, -1);
  // Pegar com a corrente passando também.
  assert.deepEqual(types(run.press(1, 14.2, "left")), ["spark"]);
  assert.deepEqual(types(run.tick(14.7, 0.1)), []);
  assert.equal(run.board.surge, "calm");
  assert.deepEqual(types(run.press(1, 14.8, "left")), ["click"]);
  assert.deepEqual(types(run.drop()), ["click"]);
  assert.deepEqual(run.drop(), []);
});

test("TaskRun: fechar o painel solta a peça e a carga continua guardada", () => {
  const run = new TaskRun(0, 0, seeded(2));
  run.open(2, 0);
  run.press(0, 0);
  assert.equal(run.board.jam.held, 0);
  run.close();
  assert.equal(run.board.jam.held, -1);
  run.open(1, 0);
  run.grip(true);
  for (let t = 0; t < 2; t += 1 / 60) {
    run.turn((1.2 * Math.PI * 2) / 60);
    run.tick(t, 1 / 60);
  }
  const { charge } = run.board.crank;
  assert.ok(charge > 0.2);
  run.close();
  run.open(1, 5);
  assert.equal(run.board.crank.charge, charge);
});

test("TaskRun: version muda só em mudança discreta", () => {
  const run = new TaskRun(3, 0, seeded(24));
  run.open(1, 0);
  assert.equal(run.board.kind, "valve");
  const v0 = run.version,
    view0 = run.view(),
    pump = { hold: true, x: 0, y: 0 },
    levelsSeen = [];
  for (let i = 0; run.board.valve.p < 0.35; i++)
    for (const e of run.tick(i / 120, 1 / 120, pump))
      if (e.type === "tick") levelsSeen.push(e.level);
  assert.deepEqual(levelsSeen, [1, 2, 3], "um tique a cada 0,1 de pressão");
  assert.equal(run.version, v0);
  while (run.board.valve.p < run.board.valve.bands[0])
    run.tick(9, 1 / 120, pump);
  assert.deepEqual(
    run.tick(9, 1 / 120).map((e) => e.type),
    ["lock"],
  );
  assert.ok(run.version > v0);
  assert.equal(run.view().board.valve.gauge, 1);
  assert.equal(view0.board.valve.gauge, 0, "view é uma cópia");
  run.tick(9, 0.5, pump);
  run.open(1, 20);
  assert.equal(run.board.valve.p, 0, "reabrir zera a pressão");
});

test("Íris explica cada tipo de caixa uma vez só", () => {
  const seen = new Set(),
    said = [];
  for (let f = 0; f < 7; f++)
    for (const { kind } of floorPlan(f)) said.push(powerLine(kind, seen));
  assert.equal(seen.size, 8);
  assert.equal(new Set(said).size, 16, "oito explicações e oito lembretes");
  assert.match(said[0], /cabo/);
});
