import { test } from "node:test";
import assert from "node:assert/strict";
import { keypadPress, liftCode } from "../src/game/keypad.ts";
import { wires, pickLeft, pickRight, done, wireCount } from "../src/game/tasks.ts";

const type = (code, keys) => {
  let pin = "";
  let action = "none";
  for (const key of keys) ({ pin, action } = keypadPress(code, pin, key));
  return { pin, action };
};

test("keypadPress aceita código de 4 dígitos e limita o tamanho", () => {
  const ok = type("4719", ["Digit4", "Numpad7", "Digit1", "Digit9", "Enter"]);
  assert.equal(ok.action, "accept");
  const full = type("4719", ["Digit4", "Digit7", "Digit1", "Digit9", "Digit5"]);
  assert.equal(full.pin, "4719");
  assert.equal(full.action, "none");
  const wrong = type("4719", ["Digit4", "Digit7", "Digit1", "Digit8", "NumpadEnter"]);
  assert.equal(wrong.action, "deny");
  assert.equal(wrong.pin, "");
});

test("liftCode gera 4 dígitos", () => {
  for (let i = 0; i < 200; i++) assert.match(liftCode(), /^\d{4}$/);
  const flat = liftCode(() => 0);
  assert.match(flat, /^\d{4}$/);
  assert.notEqual(flat, "0000");
});

const solve = (w) => {
  for (let i = 0; i < w.colors.length; i++) {
    const r = pickRight(pickLeft(w, i), w.order[i]);
    assert.equal(r.result, "linked");
    w = r.w;
  }
  return w;
};

test("Fios: as ligações certas completam a task", () => {
  const w = wires(5);
  assert.equal(w.colors.length, 5);
  assert.equal(done(w), false);
  assert.equal(done(solve(w)), true);
});

test("Fios: ligação errada conta erro e não liga nada", () => {
  const w = wires(4);
  const wrongEnd = (w.order[0] + 1) % 4;
  const r = pickRight(pickLeft(w, 0), wrongEnd);
  assert.equal(r.result, "wrong");
  assert.equal(r.w.errors, 1);
  assert.equal(r.w.pick, -1);
  assert.ok(r.w.linked.every((l) => !l));
});

test("Fios: ponta direita sem ponta esquerda escolhida não faz nada", () => {
  const w = wires(4);
  const r = pickRight(w, 0);
  assert.equal(r.result, "none");
  assert.equal(r.w.errors, 0);
});

test("Fios: a ordem da direita nunca é a mesma da esquerda", () => {
  for (let n = 0; n < 100; n++) {
    const w = wires(4 + (n % 3));
    assert.ok(w.order.some((j, i) => j !== i));
    assert.deepEqual([...w.order].sort(), w.order.map((_, i) => i));
  }
  const flat = wires(4, () => 0);
  assert.ok(flat.order.some((j, i) => j !== i));
});

test("Fios: quantidade cresce com o andar até 6", () => {
  assert.equal(wireCount(0), 4);
  assert.equal(wireCount(2), 5);
  assert.equal(wireCount(6), 6);
});
