import { test } from "node:test";
import assert from "node:assert/strict";
import {
  CAPTURE,
  captureFov,
  captureLead,
  captureImpact,
  capturePulse,
  capturePulses,
  captureShake,
} from "../src/game/capture.ts";

test("Espera varia e a captura inteira termina em até três segundos", () => {
  const earliest = captureLead(0);
  const latest = captureLead(1);
  assert.ok(earliest >= 0.5 && latest > earliest);
  assert.ok(latest + CAPTURE.end <= 3);
  assert.ok(captureLead(0.5) > earliest && captureLead(0.5) < latest);
});

test("Sete pulsos de captura dentro da janela visível", () => {
  assert.equal(capturePulses.length, 7);
  for (let k = 0; k < 7; k++) {
    const p = capturePulse(k);
    const hit = captureImpact(k);
    assert.ok(hit > CAPTURE.start && hit < CAPTURE.cut);
    assert.ok(CAPTURE.cut - hit > 0.1, `impacto do andar ${k} perto do corte`);
    for (const [at] of p.echo ?? [])
      assert.ok(hit + at < CAPTURE.cut, `eco do andar ${k} após o corte`);
    assert.ok(p.punch > 0 && p.shake > 0 && p.flash > 0 && p.flash <= 1);
  }
  const punches = new Set(capturePulses.map((p) => p.punch));
  assert.equal(punches.size, 7);
});

test("Soco de FOV: recua antes, fecha no impacto e assenta depois", () => {
  for (let k = 0; k < 7; k++) {
    const p = capturePulse(k);
    const hit = captureImpact(k);
    assert.equal(captureFov(k, 0), CAPTURE.fov);
    assert.ok(Math.abs(captureFov(k, hit) - (CAPTURE.fov - p.punch)) < 1e-6);
    assert.ok(captureFov(k, hit - 0.01) > CAPTURE.fov);
    assert.ok(Math.abs(captureFov(k, 3) - CAPTURE.fov) < 0.01);
    for (let t = 0; t <= 1.2; t += 0.004) {
      const fov = captureFov(k, t);
      assert.ok(fov >= 48 && fov <= 112);
    }
  }
});

test("Tremor de câmera: antecipa, estoura no impacto e some", () => {
  for (let k = 0; k < 7; k++) {
    const p = capturePulse(k);
    const hit = captureImpact(k);
    assert.equal(captureShake(k, 0), 0);
    assert.ok(Math.abs(captureShake(k, hit) - p.shake) < 1e-9);
    assert.ok(captureShake(k, hit - 0.05) < p.shake * 0.4);
    assert.ok(captureShake(k, 3) < 0.001);
  }
  assert.ok(captureShake(3, captureImpact(3) + 0.12) > 0);
});
