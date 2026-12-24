import { test } from "node:test";
import assert from "node:assert/strict";
import { FrameLimit } from "../src/game/framePacer.ts";

const slot = "neon_pulse_settings_v1";
let stored = null;
Object.defineProperty(globalThis, "localStorage", {
  configurable: true,
  value: {
    getItem: (key) => (key === slot ? stored : null),
    setItem: (key, data) => {
      if (key === slot) stored = data;
    },
  },
});
let cases = 0;
async function load(value) {
  stored = value === null ? null : JSON.stringify(value);
  return import(`../src/game/settings.ts?options=${++cases}`);
}

test("Cada volume é guardado sozinho e valores tortos são corrigidos", async () => {
  const { prefs, save, channelIds, defaults } = await load({
    music: 30,
    scares: -5,
    voices: 400,
    monsters: "alto",
    night: true,
    mono: 1,
  });
  assert.equal(prefs().music, 30);
  assert.equal(prefs().scares, 0);
  assert.equal(prefs().voices, 100);
  assert.equal(prefs().monsters, 100);
  assert.equal(prefs().night, true);
  assert.equal(prefs().mono, false);
  for (const [i, channel] of channelIds.entries()) save({ [channel]: i * 7 });
  const again = await load(JSON.parse(stored));
  for (const [i, channel] of channelIds.entries())
    assert.equal(again.prefs()[channel], i * 7);
  assert.equal(again.prefs().volume, defaults().volume);
});

test("Limite de FPS, VSync e campo de visão só aceitam o que existe na tela", async () => {
  const ok = (await load({ frameLimit: 144, vsync: false, fov: 90 })).prefs();
  assert.deepEqual([ok.frameLimit, ok.vsync, ok.fov], [144, false, 90]);
  const bad = (await load({ frameLimit: 12, vsync: "não", fov: 900 })).prefs();
  assert.deepEqual([bad.frameLimit, bad.vsync, bad.fov], [0, true, 100]);
});

test("Quem já usava texturas baixas continua com o cenário leve", async () => {
  assert.equal((await load({ textures: "low" })).prefs().reach, "low");
  assert.equal(
    (await load({ textures: "low", reach: "high" })).prefs().reach,
    "high",
  );
});

test("Os atalhos de qualidade sobrevivem a salvar e abrir de novo", async () => {
  for (const id of ["light", "balanced", "fine", "best"]) {
    const { save, presets } = await load(null);
    save(presets[id].set);
    const { prefs } = await load(JSON.parse(stored));
    for (const [key, value] of Object.entries(presets[id].set))
      assert.equal(prefs()[key], value, id + "/" + key);
  }
});

test("O limite de FPS entrega a média pedida em qualquer monitor", () => {
  for (const hz of [60, 75, 100, 144, 165, 240])
    for (const fps of [60, 75, 90, 120, 144, 165, 240, 0]) {
      const limit = new FrameLimit();
      limit.fps = fps;
      const gap = 1000 / hz;
      let frames = 0,
        longest = 0,
        last = 0;
      for (let i = 1; i <= hz * 20; i++) {
        // O relógio do navegador treme um pouco em volta do valor ideal.
        const now = i * gap + Math.sin(i * 12.9) * 0.4;
        if (!limit.pass(now, gap / 2)) continue;
        if (last) longest = Math.max(longest, now - last);
        last = now;
        frames++;
      }
      const goal = Math.min(hz, fps || Infinity);
      const label = `${fps} FPS num monitor de ${hz} Hz`;
      assert.ok(Math.abs(frames / 20 - goal) < 1.2, `${label}: ${frames / 20}`);
      assert.ok(longest < 1000 / goal + gap + 1, `${label}: ${longest} ms`);
    }
});
