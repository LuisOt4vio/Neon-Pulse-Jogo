import { test } from "node:test";
import assert from "node:assert/strict";
import { Gait, pace } from "../src/game/gait.ts";

const build = { side: 0.28, ankle: 0.105, ball: 0.19, heel: 0.1, lame: 1, limp: 0.6 };
const dt = 1 / 60;
/** Anda `seconds` a `speed` e devolve o que aconteceu em cada quadro. */
function march(speed, seconds, turn = 0, g = new Gait(build)) {
  const out = [];
  let hits = 0;
  for (let t = 0; t < seconds; t += dt) {
    const hit = g.advance(dt, speed * dt, turn * dt);
    hits += hit;
    out.push({ hit, feet: g.feet.map((f) => ({ ...f })), y: g.sway().y });
  }
  return { g, out, hits };
}

test("quem corre dá passos maiores, não mais passos", () => {
  const rate = (v) => (2 * v) / pace(v).cycle;
  // Patrulha pesada e perseguição: nunca os seis passinhos por segundo de antes.
  assert.ok(rate(3.05) > 1.6 && rate(3.05) < 2.4, `patrulha ${rate(3.05)}`);
  assert.ok(rate(5.6) > 2.3 && rate(5.6) < 3.1, `corrida ${rate(5.6)}`);
  assert.ok(pace(5.6).cycle > pace(3).cycle && pace(3).cycle > pace(1).cycle);
  assert.ok(pace(5.6).duty < 0.5, "correndo, há um instante sem pé no chão");
  assert.ok(pace(1.5).duty > 0.5, "andando, sempre há um pé no chão");
});

test("o pé apoiado não escorrega no piso, nem nas curvas", () => {
  for (const [speed, turn] of [[1.2, 0], [3.05, 0], [5.6, 0], [3.05, 1.4]]) {
    const { out } = march(speed, 6, turn);
    let worst = 0;
    for (let n = 121; n < out.length; n++)
      for (const i of [0, 1]) {
        const a = out[n - 1].feet[i],
          b = out[n].feet[i];
        // Compara só o meio do apoio: ali o pé está de chapa.
        if (!a.down || !b.down || a.pitch !== 0 || b.pitch !== 0) continue;
        const q = -turn * dt,
          z = a.z - speed * dt,
          x = a.x * Math.cos(q) + z * Math.sin(q),
          zz = -a.x * Math.sin(q) + z * Math.cos(q);
        worst = Math.max(worst, Math.hypot(b.x - x, b.z - zz));
      }
    assert.ok(worst < 0.004, `escorregou ${worst.toFixed(4)} m a ${speed} m/s`);
  }
});

test("o pé sobe, nunca entra no piso e não dá pulos", () => {
  for (const speed of [1, 3.05, 5.6]) {
    const { out } = march(speed, 6);
    let high = 0;
    for (let n = 121; n < out.length; n++)
      for (const i of [0, 1]) {
        const a = out[n - 1].feet[i],
          b = out[n].feet[i];
        high = Math.max(high, b.y);
        assert.ok(b.y > 0.1, "tornozelo abaixo da sola");
        const jump = Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z);
        assert.ok(jump < 0.06 + speed * 0.055, `pulo de ${jump.toFixed(3)} m a ${speed} m/s`);
      }
    assert.ok(high > 0.2, `pé quase não sai do chão (${high.toFixed(2)})`);
  }
});

test("cada pisada avisa uma vez, no pé certo, no ritmo da passada", () => {
  const { hits, g, out } = march(3.05, 8);
  assert.equal(g.steps, hits);
  const rate = out.slice(120).reduce((n, o) => n + o.hit, 0) / 6;
  assert.ok(Math.abs(rate - (2 * 3.05) / pace(3.05).cycle) < 0.35, `ritmo ${rate}`);
  assert.ok(g.force > 0.4 && g.force <= 1.2);
});

test("ao parar ele termina o passo e fica com os dois pés no chão", () => {
  for (const phase of [0.4, 0.75, 1.1, 1.5]) {
    const { g } = march(3.05, 2 + phase);
    march(0, 2.5, 0, g);
    for (const f of g.feet) {
      assert.ok(f.down && Math.abs(f.pitch) < 0.02, "pé no ar");
      assert.ok(Math.abs(f.z) < 0.3, `perna aberta (${f.z.toFixed(2)})`);
    }
    const steps = g.steps;
    march(0, 2, 0, g);
    assert.equal(g.steps, steps, "marchando parado");
  }
});

test("recuar anda para trás; corte de cena recomeça de pé", () => {
  const g = new Gait(build);
  const { out } = march(-0.9, 5, 0, g);
  assert.ok(g.steps >= 3);
  for (let n = 60; n < out.length; n++)
    for (const i of [0, 1]) assert.ok(Math.abs(out[n].feet[i].z) < 0.8);
  g.advance(dt, 4, 0);
  assert.ok(g.feet.every((f) => f.down) && g.speed === 0);
});
