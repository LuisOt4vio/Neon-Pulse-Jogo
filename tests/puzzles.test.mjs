import { test } from "node:test";
import assert from "node:assert/strict";
import { codes, pinPress } from "../src/game/pin.ts";

test("Sete códigos únicos de três dígitos", () => {
  assert.equal(codes.length, 7);
  assert.equal(new Set(codes).size, 7);
  for (const code of codes) assert.match(code, /^\d{3}$/);
});

test("Digitação aceita fileira principal e teclado numérico até 3 dígitos", () => {
  const keys = [...codes[0]].map(
    (digit, i) => (i % 2 ? "Numpad" : "Digit") + digit,
  );
  let state = { pin: "", action: "none" };
  for (const key of keys) {
    state = pinPress(0, state.pin, key);
    assert.equal(state.action, "digit");
  }
  assert.equal(state.pin, codes[0]);
  assert.deepEqual(pinPress(0, state.pin, "Digit9"), {
    pin: codes[0],
    action: "none",
  });
  assert.equal(pinPress(0, state.pin, "Numpad5").pin, codes[0]);
});

test("Apagar funciona com Backspace, Delete e separadores do numpad", () => {
  for (const key of ["Backspace", "Delete", "NumpadDecimal", "NumpadComma"]) {
    assert.deepEqual(pinPress(2, "742", key), { pin: "74", action: "erase" });
  }
  assert.deepEqual(pinPress(2, "", "Backspace"), { pin: "", action: "erase" });
});

test("Validar com Enter ou NumpadEnter aceita o código do andar e nega o resto", () => {
  for (let floor = 0; floor < codes.length; floor++) {
    for (const key of ["Enter", "NumpadEnter"]) {
      const ok = pinPress(floor, codes[floor], key);
      assert.deepEqual(ok, { pin: codes[floor], action: "accept" });
      const wrong = pinPress(floor, "000", key);
      assert.deepEqual(wrong, { pin: "", action: "deny" });
    }
  }
  assert.equal(pinPress(0, codes[1], "Enter").action, "deny");
  assert.equal(pinPress(6, codes[6], "Enter").action, "accept");
});

test("Teclas fora do teclado numérico não mudam o PIN", () => {
  for (const key of ["KeyA", "Space", "Escape", "Tab", "ShiftLeft", ""]) {
    assert.deepEqual(pinPress(1, "04", key), { pin: "04", action: "none" });
  }
});