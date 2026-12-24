import { test } from "node:test";
import assert from "node:assert/strict";
import {
  breakers,
  flip,
  breakersDone,
  affected,
} from "../src/game/breakers.ts";
import {
  sequence,
  seqLit,
  seqTick,
  seqPress,
  seqReplay,
} from "../src/game/sequence.ts";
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
import { floorPlan, TaskRun, intro, HANDOFF } from "../src/game/taskRun.ts";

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

test("sequência: nunca três iguais seguidas e tamanho da maior rodada", () => {
  for (const rand of [() => 0, () => 0.999, seeded(7)]) {
    const s = sequence([4, 5, 6], 0.5, 0, rand);
    assert.equal(s.pattern.length, 6);
    for (let i = 2; i < 6; i++)
      assert.ok(
        !(
          s.pattern[i] === s.pattern[i - 1] && s.pattern[i] === s.pattern[i - 2]
        ),
      );
    for (const p of s.pattern) assert.ok(p >= 0 && p < 4);
  }
});

test("sequência: acende cada passo na hora certa", () => {
  const s = sequence([3, 4], 0.6, 10, seeded(3));
  assert.equal(s.at, 10.8);
  assert.equal(seqLit(s, 10.5), -1);
  assert.equal(seqLit(s, 10.9), s.pattern[0]);
  assert.equal(seqLit(s, 10.8 + 0.6 * 0.75), -1);
  assert.equal(seqLit(s, 10.8 + 0.7), s.pattern[1]);
  assert.equal(seqLit(s, 10.8 + 3 * 0.6 + 0.1), -1, "rodada 1 tem 3 passos");
});

test("sequência: só aceita entrada depois de mostrar", () => {
  const s = sequence([3, 4], 0.6, 10, seeded(3));
  assert.equal(seqPress(s, s.pattern[0], 11).result, "none");
  assert.equal(seqTick(s, 10.8 + 1.7).phase, "show");
  assert.equal(seqTick(s, 10.8 + 1.8).phase, "input");
});

test("sequência: acertar rodada passa à próxima e acertar tudo termina", () => {
  let s = seqTick(sequence([3, 4], 0.6, 0, seeded(4)), 5);
  let r;
  for (let k = 0; k < 3; k++) {
    r = seqPress(s, s.pattern[k], 6);
    s = r.s;
    assert.equal(r.result, k < 2 ? "ok" : "round");
  }
  assert.equal(s.round, 1);
  assert.equal(s.phase, "show");
  assert.equal(s.input, 0);
  assert.equal(s.at, 6.7);
  s = seqTick(s, 6.7 + 4 * 0.6);
  assert.equal(s.phase, "input");
  for (let k = 0; k < 4; k++) {
    r = seqPress(s, s.pattern[k], 10);
    s = r.s;
  }
  assert.equal(r.result, "done");
  assert.equal(s.phase, "done");
});

test("sequência: errar faz faísca e repete a rodada", () => {
  let s = seqTick(sequence([3, 4], 0.6, 0, seeded(5)), 5);
  s = seqPress(s, s.pattern[0], 6).s;
  const wrong = (s.pattern[1] + 1) % 4;
  const r = seqPress(s, wrong, 6.2);
  assert.equal(r.result, "wrong");
  assert.equal(r.s.errors, 1);
  assert.equal(r.s.round, 0);
  assert.equal(r.s.input, 0);
  assert.equal(r.s.phase, "show");
  assert.equal(r.s.at, 7.2);
  const again = seqReplay(seqTick(r.s, 20), 30);
  assert.equal(again.phase, "show");
  assert.equal(again.input, 0);
  assert.equal(again.at, 30.8);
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

test("plano por andar segue a tabela", () => {
  const kinds = (f) => floorPlan(f).map((s) => s.map((x) => x.kind));
  assert.deepEqual(kinds(0), [["wires"]]);
  assert.deepEqual(kinds(1), [["breakers"]]);
  assert.deepEqual(kinds(2), [["sequence"]]);
  assert.deepEqual(kinds(3), [["valve"]]);
  assert.deepEqual(kinds(4), [["wires"], ["valve"]]);
  assert.deepEqual(kinds(5), [["wires", "breakers"]]);
  assert.deepEqual(kinds(6), [["sequence"]]);
  assert.deepEqual(floorPlan(0)[0][0], { kind: "wires", count: 4 });
  assert.deepEqual(floorPlan(1)[0][0], { kind: "breakers", count: 5 });
  assert.deepEqual(floorPlan(2)[0][0], {
    kind: "sequence",
    rounds: [3, 4],
    slot: 0.6,
  });
  assert.deepEqual(floorPlan(3)[0][0], { kind: "valve", count: 3, half: 0.08 });
  assert.deepEqual(floorPlan(4)[0][0], { kind: "wires", count: 5 });
  assert.deepEqual(floorPlan(4)[1][0], { kind: "valve", count: 2, half: 0.07 });
  assert.deepEqual(floorPlan(5)[0], [
    { kind: "wires", count: 6 },
    { kind: "breakers", count: 6 },
  ]);
  assert.deepEqual(floorPlan(6)[0][0], {
    kind: "sequence",
    rounds: [4, 5, 6],
    slot: 0.5,
  });
});

function solveWires(run, now = 0) {
  const types = [];
  const w = run.board.wires;
  for (let i = 0; i < w.colors.length; i++) {
    for (const e of run.press(i, now, "left")) types.push(e.type);
    for (const e of run.press(w.order[i], now, "right")) types.push(e.type);
  }
  return types;
}

function solveBreakers(run, now = 0) {
  const b = run.board.breakers,
    n = b.on.length;
  let sol = -1;
  for (let mask = 0; mask < 1 << n && sol < 0; mask++) {
    const on = b.on.slice();
    for (let i = 0; i < n; i++)
      if (mask & (1 << i)) for (const j of affected(n, i)) on[j] = !on[j];
    if (on.every(Boolean)) sol = mask;
  }
  const types = [];
  for (let i = 0; i < n; i++)
    if (sol & (1 << i)) for (const e of run.press(i, now)) types.push(e.type);
  return types;
}

test("TaskRun: fios do andar 1 resolvidos geram solved", () => {
  const run = new TaskRun(0, 0, seeded(20));
  assert.equal(run.kind(), "wires");
  assert.equal(run.goal(), "RELIGUE OS FIOS");
  const types = solveWires(run);
  assert.equal(types.at(-1), "solved");
  assert.ok(!types.includes("spark"));
  assert.ok(run.solved);
});

test("TaskRun: teclas sem lado escolhem a ponta e depois o terminal", () => {
  const run = new TaskRun(0, 0, seeded(21));
  const w = run.board.wires;
  assert.deepEqual(
    run.press(0, 0).map((e) => e.type),
    ["click"],
  );
  assert.equal(run.board.wires.pick, 0);
  const wrong = (w.order[0] + 1) % w.colors.length;
  assert.deepEqual(
    run.press(wrong, 0).map((e) => e.type),
    ["spark"],
  );
  run.press(1, 0);
  assert.deepEqual(
    run.drop().map((e) => e.type),
    ["click"],
  );
  assert.equal(run.board.wires.pick, -1);
  assert.deepEqual(run.drop(), []);
});

test("TaskRun: andar 2 resolve os disjuntores", () => {
  const run = new TaskRun(1, 0, seeded(27));
  assert.equal(run.goal(), "ARME OS DISJUNTORES");
  assert.equal(solveBreakers(run).at(-1), "solved");
});

test("TaskRun: andar 5 passa para a segunda caixa", () => {
  const run = new TaskRun(4, 0, seeded(22));
  run.open(0);
  assert.equal(run.stations, 2);
  const types = solveWires(run);
  assert.equal(types.at(-1), "station");
  assert.equal(run.station, 1);
  assert.equal(run.kind(), "valve");
  assert.equal(run.kind(0), "wires");
  assert.equal(run.board.kind, "valve");
  assert.equal(run.goal(), "VÁ ATÉ A SEGUNDA CAIXA");
  run.open(1);
  assert.equal(run.goal(), "PRESSURIZE A VÁLVULA");
  assert.ok(!run.solved);
});

test("TaskRun: andar 6 tem duas etapas no mesmo painel", () => {
  const run = new TaskRun(5, 0, seeded(23));
  assert.equal(solveWires(run).at(-1), "stage");
  assert.equal(run.station, 0);
  assert.equal(run.stage, 1);
  assert.equal(run.board.kind, "breakers");
  assert.equal(run.view().stages, 2);
  assert.equal(run.view().stage, 1);
  assert.equal(run.goal(), "ARME OS DISJUNTORES");
  assert.equal(solveBreakers(run).at(-1), "solved");
});

test("TaskRun: version muda só em mudança discreta", () => {
  const run = new TaskRun(3, 0, seeded(24));
  run.open(0);
  const v0 = run.version,
    view0 = run.view();
  for (let i = 0; i < 30; i++) run.tick(i / 120, 1 / 120, true);
  assert.ok(run.pressure() > 0);
  assert.equal(run.version, v0);
  const center = run.board.valve.bands[0];
  let t = 1;
  while (run.pressure() < center) run.tick((t += 1 / 120), 1 / 120, true);
  assert.deepEqual(
    run.tick(t, 1 / 120, false).map((e) => e.type),
    ["lock"],
  );
  assert.ok(run.version > v0);
  assert.equal(run.view().board.valve.gauge, 1);
  assert.equal(view0.board.valve.gauge, 0, "view é uma cópia");
});

test("TaskRun: válvula faz tique a cada 0,1 de pressão", () => {
  const run = new TaskRun(3, 0, seeded(25));
  run.open(0);
  const levels = [];
  for (let t = 0; run.pressure() < 0.35; t += 1 / 120)
    for (const e of run.tick(t, 1 / 120, true))
      if (e.type === "tick") levels.push(e.level);
  assert.deepEqual(levels, [1, 2, 3]);
});

test("TaskRun: reabrir a válvula zera a pressão", () => {
  const run = new TaskRun(3, 0, seeded(28));
  run.open(0);
  for (let t = 0; run.pressure() < 0.3; t += 1 / 120)
    run.tick(t, 1 / 120, true);
  run.open(5);
  assert.equal(run.pressure(), 0);
  assert.equal(run.board.valve.held, false);
});

test("TaskRun: sequência emite lamp na ordem e reabrir mostra de novo", () => {
  const run = new TaskRun(2, 0, seeded(26));
  run.open(0);
  const lamps = [];
  for (let t = 0; t < 3; t += 1 / 60)
    for (const e of run.tick(t, 1 / 60, false))
      if (e.type === "lamp") lamps.push(e.i);
  const s = run.board.sequence;
  assert.deepEqual(lamps, s.pattern.slice(0, 3));
  assert.equal(s.phase, "input");
  assert.deepEqual(
    run.press(s.pattern[0], 3).map((e) => e.type),
    ["lamp"],
  );
  assert.equal(run.board.lit, s.pattern[0], "o toque acende a lâmpada");
  run.open(4);
  assert.equal(run.board.sequence.phase, "show");
  assert.equal(run.board.sequence.input, 0);
  assert.equal(run.board.sequence.at, 4.8);
});

test("TaskRun: sequência completa resolve e erro faz faísca", () => {
  const run = new TaskRun(2, 0, seeded(29));
  run.open(0);
  run.tick(10, 0, false);
  let s = run.board.sequence;
  const wrong = (s.pattern[0] + 1) % 4;
  assert.deepEqual(
    run.press(wrong, 10).map((e) => e.type),
    ["spark"],
  );
  let types = [];
  let t = 20;
  for (const length of [3, 4]) {
    run.tick(t, 0, false);
    s = run.board.sequence;
    assert.equal(s.phase, "input");
    for (let k = 0; k < length; k++)
      for (const e of run.press(s.pattern[k], t)) types.push(e.type);
    t += 10;
  }
  assert.equal(types.at(-1), "solved");
  assert.ok(run.solved);
});

test("falas da Íris: primeira vez, repetida e andares 5/6", () => {
  const seen = new Set();
  assert.equal(
    intro(0, seen),
    "Um painel de manutenção acendeu. Religa os fios e ele te dá o código do elevador.",
  );
  assert.equal(
    intro(1, seen),
    "Disjuntores. Cada chave mexe nas vizinhas. Deixa todas verdes e não força demais.",
  );
  assert.equal(
    intro(2, seen),
    "Sequenciador. Ele pisca a ordem uma vez só. Repete sem errar.",
  );
  assert.equal(
    intro(3, seen),
    "Válvula. Segura pra subir a pressão e solta na faixa verde. Passou do ponto, estoura.",
  );
  assert.equal(
    intro(4, seen),
    "Esse relé só desvia a energia. O código sai de outra caixa.",
  );
  assert.equal(
    intro(5, seen),
    "Dois serviços na mesma caixa. Fios, depois disjuntores.",
  );
  assert.equal(intro(6, seen), "Outro sequenciador. Agora mais rápido.");
  assert.equal(intro(0, seen), "Outro painel de fios. Religa e pega o código.");
  assert.equal(intro(1, seen), "Disjuntores de novo. Todas verdes.");
  assert.equal(intro(3, seen), "Outra válvula. Solta na faixa verde.");
  assert.equal(
    intro(6, new Set()),
    "Sequenciador. Ele pisca a ordem uma vez só. Repete sem errar.",
  );
  assert.equal(
    HANDOFF,
    "Energia desviada. Tem uma válvula acesa do outro lado.",
  );
});
