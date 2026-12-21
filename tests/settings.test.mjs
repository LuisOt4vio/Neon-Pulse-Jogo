import { test } from "node:test";
import assert from "node:assert/strict";

const slot = "neon_pulse_settings_v1";
const storage = { value: null, writes: [] };
Object.defineProperty(globalThis, "localStorage", {
  configurable: true,
  value: {
    getItem: (key) => (key === slot ? storage.value : null),
    setItem: (key, data) => {
      if (key === slot) storage.value = data;
      storage.writes.push([key, data]);
    },
  },
});
let cases = 0;
async function load(stored) {
  storage.value = stored;
  return import(`../src/game/settings.ts?case=${++cases}`);
}

test("Padrões quando não há ajustes salvos ou o JSON é inválido", async () => {
  for (const stored of [null, "{quebrado", "null"]) {
    const { prefs, defaults } = await load(stored);
    assert.deepEqual(prefs(), defaults());
  }
});

test("Valores fora da faixa são limitados e tipos inválidos ignorados", async () => {
  const { prefs } = await load(
    JSON.stringify({
      sensitivity: 99,
      brightness: -4,
      volume: 250,
      invert: true,
      muted: 1,
      keys: null,
    }),
  );
  assert.equal(prefs().sensitivity, 3);
  assert.equal(prefs().brightness, 0.65);
  assert.equal(prefs().volume, 100);
  assert.equal(prefs().invert, true);
  assert.equal(prefs().muted, false);
  assert.equal(prefs().keys.KeyW, "KeyW");

  const low = await load(
    JSON.stringify({ sensitivity: 0, brightness: 9, volume: -20 }),
  );
  assert.equal(low.prefs().sensitivity, 0.05);
  assert.equal(low.prefs().brightness, 1.5);
  assert.equal(low.prefs().volume, 0);
});

test("Mapeamento inválido, duplicado ou reservado volta aos padrões", async () => {
  const base = {
    KeyW: "KeyZ",
    KeyS: "KeyS",
    KeyA: "KeyA",
    KeyD: "KeyD",
    ShiftLeft: "ShiftLeft",
    KeyC: "KeyC",
    KeyF: "KeyF",
    KeyE: "KeyE",
    Escape: "Escape",
  };
  const ok = await load(JSON.stringify({ keys: { ...base, Escape: "KeyL" } }));
  assert.equal(ok.prefs().keys.KeyW, "KeyZ");
  assert.equal(ok.command("KeyL"), "Escape");

  const duplicate = await load(
    JSON.stringify({ keys: { ...base, KeyS: "KeyZ" } }),
  );
  assert.equal(duplicate.prefs().keys.KeyW, "KeyW");
  assert.equal(duplicate.prefs().keys.KeyS, "KeyS");

  for (const bad of [
    { ...base, KeyW: "Escape" },
    { ...base, KeyW: "KeyR" },
    { ...base, KeyW: "ShiftRight" },
    { ...base, KeyW: "F2" },
    { ...base, KeyW: "" },
  ]) {
    const mod = await load(JSON.stringify({ keys: bad }));
    assert.equal(mod.prefs().keys.KeyW, "KeyW", JSON.stringify(bad.KeyW));
    assert.equal(mod.prefs().keys.KeyF, "KeyF");
  }
});

test("Remapear grava, notifica e libera a tecla antiga", async () => {
  const mod = await load(null);
  let calls = 0;
  const off = mod.subscribe(() => calls++);
  mod.save({ keys: { ...mod.prefs().keys, Escape: "KeyL", KeyW: "KeyZ" } });
  off();
  assert.equal(calls, 1);
  assert.equal(JSON.parse(storage.value).keys.KeyW, "KeyZ");
  assert.equal(mod.command("KeyW"), "");
  assert.equal(mod.command("KeyZ"), "KeyW");
  assert.equal(mod.command("Escape"), "Escape");
  assert.equal(mod.command("KeyL"), "Escape");
  mod.save({ keys: { ...mod.prefs().keys, KeyW: "KeyW", Escape: "Escape" } });
});

test("Nomes, teclas válidas e teclas fixas", async () => {
  const { keyName, validKey, command, prefs } = await load(null);
  assert.equal(keyName("KeyW"), "W");
  assert.equal(keyName("Digit3"), "3");
  assert.equal(keyName("Escape"), "Esc");
  assert.equal(keyName("ShiftLeft"), "Shift");
  assert.equal(keyName("ControlLeft"), "Ctrl");
  assert.equal(keyName("Mouse2"), "Mouse dir.");
  assert.equal(validKey("KeyZ"), true);
  assert.equal(validKey("Digit0"), true);
  assert.equal(validKey("ShiftLeft"), true);
  assert.equal(validKey("ControlLeft"), true);
  assert.equal(validKey("Mouse2"), true);
  assert.equal(validKey("Escape"), true);
  for (const reserved of [
    "KeyQ",
    "KeyT",
    "KeyM",
    "KeyP",
    "KeyR",
    "KeyX",
    "ShiftRight",
    "F2",
    "Space",
    "Tab",
  ])
    assert.equal(validKey(reserved), false, reserved);
  assert.equal(command("ShiftRight"), "ShiftLeft");
  assert.equal(command("ControlRight"), "");
  assert.equal(command("KeyR"), "KeyR");
  assert.equal(command("F2"), "F2");
  assert.equal(command("KeyU"), "");
  assert.equal(command("Escape"), "Escape");
  assert.equal(prefs().keys.KeyE, "KeyE");
});
test("Vídeo persiste níveis independentes e ignora preferências inválidas", async () => {
  const config = await load(
    JSON.stringify({
      textures: "invalid",
      shadows: "constructor",
      resolution: true,
      adaptive: 0,
    }),
  );
  assert.deepEqual(config.prefs(), config.defaults());
  const choice = {
    resolution: "low",
    textures: "medium",
    shadows: "high",
    adaptive: false,
  };
  config.save(choice);
  const restored = await load(storage.value);
  assert.deepEqual(restored.prefs(), { ...restored.defaults(), ...choice });
});
