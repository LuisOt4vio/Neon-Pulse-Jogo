import assert from "node:assert/strict";
import test from "node:test";
import { prowl, nextStrike, prowlPeriod, STRIKE } from "../src/game/prowl.ts";

const FRAME = 1 / 60;
const kinds = [0, 1, 2, 3, 4, 5, 6];

test("a encenação do menu não dá tranco nem na emenda do laço", () => {
  for (const k of kinds) {
    const period = prowlPeriod(k);
    let before = prowl(k, 0, 2);
    for (let t = FRAME; t < period * 2; t += FRAME) {
      const now = prowl(k, t, 2);
      const step = (a, b, limit, name) =>
        assert.ok(
          Math.abs(a - b) < limit,
          `${name} pulou no Firewall ${k + 1} em ${t.toFixed(2)} s`,
        );
      step(now.z, before.z, 0.06, "posição");
      step(now.yaw, before.yaw, 0.02, "giro");
      step(now.voice, before.voice, 0.08, "voz");
      step(now.look.x, before.look.x, 0.17, "olhar");
      step(now.drive, before.drive, 0.2, "passada");
      before = now;
    }
  }
});

test("as pernas andam exatamente o que o corpo anda", () => {
  for (const k of kinds)
    for (let t = 0; t < prowlPeriod(k); t += 0.1) {
      const a = prowl(k, t, 2),
        b = prowl(k, t + FRAME, 2);
      assert.ok(Math.abs(b.travel - a.travel - (b.z - a.z)) < 1e-9);
      assert.ok(a.travel > 0, "a passada não pode ficar negativa");
      if (Math.abs(b.z - a.z) > 0.004) assert.ok(a.drive > 0.2);
    }
});

test("todos recuam, atacam e rugem sem atravessar a câmera", () => {
  for (const k of kinds) {
    let near = -Infinity,
      far = Infinity,
      roar = 0,
      struck = 0;
    for (let t = 0; t < prowlPeriod(k); t += FRAME) {
      const p = prowl(k, t, 2);
      near = Math.max(near, p.z);
      far = Math.min(far, p.z);
      roar = Math.max(roar, p.voice);
      struck = Math.max(struck, p.attack);
      assert.ok(p.attack === -1 || (p.attack >= 0 && p.attack < STRIKE));
    }
    assert.ok(near <= 0.3, "perto demais da câmera");
    assert.ok(far <= -0.6, "precisa recuar para o escuro");
    assert.ok(roar > 0.65 && struck > 1);
  }
});

test("a trilha do menu sabe a hora exata do bote", () => {
  for (let k = 0; k < 7; k++)
    for (let time = 0; time < 90; time += 0.37) {
      const { wait, lap } = nextStrike(k, time);
      assert.ok(wait >= 0 && wait <= prowlPeriod(k) + 1e-9);
      assert.ok(Number.isInteger(lap) && lap >= 0);
      const at = prowl(k, time + wait + 0.001, 2).attack;
      assert.ok(at >= 0 && at < 0.01, `firewall ${k + 1} em ${time}: ${at}`);
    }
});
