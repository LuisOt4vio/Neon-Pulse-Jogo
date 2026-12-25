import { test } from "node:test";
import assert from "node:assert/strict";
import { surgeAt, wires } from "../src/game/tasks.ts";
import { fuses, take, seat, total, fusesDone } from "../src/game/fuses.ts";
import { crank, crankTick, crankDone } from "../src/game/crank.ts";
import {
  jam,
  middle,
  grabJunk,
  dragJunk,
  jamTick,
  jamDone,
  EXIT,
} from "../src/game/jam.ts";
import { heart, heartTick, heartPress, heartDone } from "../src/game/heart.ts";
import {
  pipes,
  turnPipe,
  flood,
  pipesTick,
  openings,
} from "../src/game/pipes.ts";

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

test("cabos: o choque vem depois do aviso, em ciclo", () => {
  const s = { calm: 3, warn: 0.8, live: 0.5 };
  assert.equal(surgeAt(undefined, 5), "calm");
  assert.equal(surgeAt(s, 0), "calm");
  assert.equal(surgeAt(s, 2.99), "calm");
  assert.equal(surgeAt(s, 3.1), "warn");
  assert.equal(surgeAt(s, 3.9), "live");
  assert.equal(surgeAt(s, 4.31), "calm");
  assert.equal(wires(4, seeded(1)).colors.length, 4);
});

test("fusíveis: sempre dá para fechar todas as linhas", () => {
  for (let n = 0; n < 200; n++) {
    const rows = 2 + (n % 3),
      f = fuses(rows, 1, seeded(n));
    assert.equal(f.lines.length, rows);
    assert.equal(f.amps.length, rows * 2 + 1);
    assert.ok(f.amps.length <= 9, "cabe nas teclas 1 a 9");
    // Procura uma distribuição que feche tudo.
    const used = new Set();
    const solve = (k) => {
      if (k === rows) return true;
      for (let a = 0; a < f.amps.length; a++)
        for (let b = a + 1; b < f.amps.length; b++) {
          if (used.has(a) || used.has(b)) continue;
          if (f.amps[a] + f.amps[b] !== f.lines[k].need) continue;
          used.add(a).add(b);
          if (solve(k + 1)) return true;
          used.delete(a);
          used.delete(b);
        }
      return false;
    };
    assert.ok(solve(0), "semente " + n);
    assert.equal(fusesDone(f), false);
  }
});

test("fusíveis: encaixa, tira de volta e queima quando passa da carga", () => {
  const f = {
    amps: [5, 10, 30, 15],
    lines: [
      { need: 15, slots: [-1, -1] },
      { need: 45, slots: [-1, -1] },
    ],
    held: -1,
    errors: 0,
  };
  assert.equal(seat(f, 0), "none");
  assert.ok(take(f, 0));
  assert.equal(seat(f, 0), "seated");
  assert.equal(f.held, -1);
  assert.equal(total(f, 0), 5);
  // Passou da carga: queima e volta para a caixa.
  take(f, 2);
  assert.equal(seat(f, 0), "blown");
  assert.equal(total(f, 0), 5);
  assert.equal(f.errors, 1);
  assert.equal(f.held, -1);
  take(f, 1);
  assert.equal(seat(f, 0, 1), "seated");
  take(f, 2);
  assert.equal(seat(f, 1), "seated");
  take(f, 3);
  assert.equal(seat(f, 0), "full");
  assert.equal(f.held, 3, "linha cheia não toma o fusível da mão");
  assert.equal(seat(f, 1), "seated");
  assert.equal(fusesDone(f), true);
  // Pegar um encaixado esvazia o lugar.
  take(f, 0);
  assert.equal(total(f, 0), 10);
  assert.equal(fusesDone(f), false);
});

const spin = (c, rate, seconds, dt = 1 / 60) => {
  const out = [];
  for (let t = 0; t < seconds; t += dt) {
    const e = crankTick(c, dt, rate * Math.PI * 2 * dt, false, true);
    if (e !== "none") out.push(e);
  }
  return out;
};

test("manivela: na faixa carrega, devagar perde e rápido demais dá coice", () => {
  const c = crank({ lo: 1, hi: 1.8, need: 4, shift: 0 });
  assert.deepEqual(spin(c, 0.4, 2), []);
  assert.equal(c.charge, 0);
  spin(c, 1.4, 2);
  assert.ok(c.charge > 0.3 && c.charge < 0.6, String(c.charge));
  const before = c.charge;
  spin(c, 0.3, 1);
  assert.ok(c.charge < before);
  const kick = spin(c, 3.2, 1.6);
  assert.ok(kick.includes("backfire"));
  assert.ok(c.errors >= 1);
  assert.ok(spin(c, 1.4, 9).includes("charged"));
  assert.ok(crankDone(c));
});

test("manivela: no teclado, segurar acelera e soltar deixa rodar", () => {
  const c = crank({ lo: 1, hi: 1.8, need: 4, shift: 0 });
  for (let t = 0; t < 1.5; t += 1 / 60) crankTick(c, 1 / 60, 0, true, false);
  const fast = c.speed;
  assert.ok(fast > 1);
  for (let t = 0; t < 0.5; t += 1 / 60) crankTick(c, 1 / 60, 0, false, false);
  assert.ok(c.speed < fast && c.speed > 0.2, "o volante continua girando");
  // Dá para terminar só com a barra de espaço.
  let done = false;
  for (let t = 0; t < 40 && !done; t += 1 / 60)
    done = crankTick(c, 1 / 60, 0, c.speed < 1.4, false) === "charged";
  assert.ok(done);
});

test("manivela: a marcha muda no meio da carga", () => {
  const c = crank({ lo: 1, hi: 1.6, need: 4, shift: 0.5 });
  assert.equal(c.lo, 1);
  c.charge = 0.55;
  crankTick(c, 1 / 60, 0, false, true);
  assert.ok(Math.abs(c.lo - 1.5) < 1e-9 && Math.abs(c.hi - 2.1) < 1e-9);
});

// Leva a peça pelo meio do vão até a bandeja.
const pull = (j, i, dt = 1 / 60) => {
  assert.ok(grabJunk(j, i));
  let x = j.junk[i].x;
  for (let n = 0; n < 600 && j.held === i; n++) {
    x += 0.4 * dt;
    const e = jamTick(j, dt);
    if (e !== "none") return e;
    const r = dragJunk(j, x, middle(j, x));
    if (r !== "none") return r;
  }
  return "none";
};

test("engrenagem: pelo meio do vão tudo sai sem encostar", () => {
  for (const [count, half, drift] of [
    [2, 0.13, 0],
    [3, 0.115, 0.35],
    [4, 0.105, 0.6],
  ])
    for (let s = 0; s < 20; s++) {
      const j = jam({ count, half, drift }, seeded(s));
      assert.equal(j.junk.length, count);
      for (let i = 0; i < count; i++) assert.equal(pull(j, i), "out");
      assert.ok(jamDone(j));
      assert.equal(j.errors, 0);
    }
});

test("engrenagem: encostar no dente corta e a peça volta", () => {
  const j = jam({ count: 2, half: 0.13, drift: 0 }, seeded(3));
  grabJunk(j, 0);
  const { x } = j.junk[0];
  // Um salto do ponteiro não atravessa o metal.
  assert.equal(dragJunk(j, x + 0.02, 0.02), "cut");
  assert.equal(j.held, -1);
  assert.equal(j.errors, 1);
  assert.equal(j.junk[0].out, false);
  assert.ok(Math.abs(j.junk[0].x - j.junk[0].home) < 1e-9);
  grabJunk(j, 0);
  assert.equal(dragJunk(j, EXIT + 0.2, 0.5), "cut", "linha reta bate na onda");
});

test("engrenagem: com o rolo andando, parar no lugar errado também corta", () => {
  const j = jam({ count: 2, half: 0.1, drift: 1.2 }, seeded(5));
  grabJunk(j, 1);
  let cut = false;
  for (let t = 0; t < 8 && !cut; t += 1 / 60)
    cut = jamTick(j, 1 / 60) === "cut";
  assert.ok(cut);
});

test("coração: choque na hora mantém vivo, fora da hora custa uma batida", () => {
  const h = heart({ need: 5, gap: 1, window: 0.14, wild: 0 }, 0, seeded(1));
  assert.ok(h.beats[0] > 1);
  assert.equal(heartPress(h, h.beats[0] - 0.5), "wrong");
  assert.equal(h.lit, 0);
  assert.equal(h.errors, 1);
  assert.equal(heartPress(h, h.beats[0] + 0.1), "beat");
  assert.equal(heartPress(h, h.beats[0] - 0.12), "beat");
  assert.equal(h.lit, 2);
  // Deixar passar também perde.
  const late = h.beats[0];
  assert.equal(heartTick(h, late + 0.1), "none");
  assert.equal(heartTick(h, late + 0.15), "skip");
  assert.equal(h.lit, 1);
  assert.equal(h.errors, 1, "deixar passar não faz barulho");
  for (let i = 0; i < 4; i++) heartPress(h, h.beats[0]);
  assert.ok(heartDone(h));
});

test("coração: acelera conforme enche e as batidas ficam em ordem", () => {
  for (let s = 0; s < 40; s++) {
    const h = heart(
      { need: 9, gap: 0.95, window: 0.12, wild: 1 },
      10,
      seeded(s),
    );
    let last = 0,
      first = 0,
      n = 0;
    while (!heartDone(h)) {
      const at = h.beats[0];
      assert.ok(at > last);
      if (n) {
        assert.ok(at - last >= 0.42, "dá tempo de apertar: " + (at - last));
        first ||= at - last;
      }
      for (let i = 1; i < h.beats.length; i++)
        assert.ok(h.beats[i] > h.beats[i - 1]);
      last = at;
      n++;
      assert.equal(heartPress(h, at), "beat");
    }
    assert.equal(n, 9);
  }
});

// Gira cada cano até a rota desenhada na criação ficar ligada.
const connect = (p) => {
  for (const [i, turn] of p.answer)
    while (p.tiles[i].turn !== turn) turnPipe(p, i);
};

test("canos: começam desligados e sempre há um caminho", () => {
  for (let s = 0; s < 120; s++) {
    const [w, h] = [
      [4, 3],
      [5, 3],
      [6, 3],
    ][s % 3];
    const p = pipes({ w, h, limit: 20 }, seeded(s));
    assert.equal(p.tiles.length, w * h);
    assert.equal(flood(p).reached, false, "semente " + s);
    connect(p);
    assert.equal(flood(p).reached, true, "semente " + s);
  }
});

test("canos: girar anda um quarto de volta e volta ao começo em quatro", () => {
  assert.deepEqual(
    [0, 1, 2, 3].map((t) => openings({ shape: "L", turn: t })),
    [3, 6, 12, 9],
  );
  assert.deepEqual(
    [0, 1].map((t) => openings({ shape: "I", turn: t })),
    [5, 10],
  );
  const p = pipes({ w: 4, h: 3, limit: 20 }, seeded(2)),
    was = p.tiles[0].turn;
  for (let i = 0; i < 4; i++) turnPipe(p, 0);
  assert.equal(p.tiles[0].turn, was);
});

test("canos: a pressão estoura no limite sem desfazer o trabalho", () => {
  const p = pipes({ w: 4, h: 3, limit: 10 }, seeded(4));
  turnPipe(p, 1);
  const turns = p.tiles.map((t) => t.turn).join();
  let burst = 0;
  for (let t = 0; t < 10.05; t += 0.05)
    if (pipesTick(p, 0.05) === "burst") burst++;
  assert.equal(burst, 1);
  assert.ok(p.pressure < 0.02);
  assert.equal(p.tiles.map((t) => t.turn).join(), turns);
});
