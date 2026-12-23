import { test } from "node:test";
import assert from "node:assert/strict";
import { KeyboardCapture } from "../src/game/keyboardCapture.ts";

test("Ctrl em tela cheia: captura atalhos, mantém Esc e cancela pedidos atrasados", async () => {
  const oldNavigator = Object.getOwnPropertyDescriptor(globalThis, "navigator");
  const oldDocument = Object.getOwnPropertyDescriptor(globalThis, "document");
  const calls = [];
  let codes;
  const keyboard = {
    async lock(keys) { codes = keys; calls.push("lock"); },
    unlock() { calls.push("unlock"); },
  };
  const doc = {
    fullscreenElement: null,
    documentElement: {
      async requestFullscreen() {
        calls.push("fullscreen");
        doc.fullscreenElement = {};
      },
    },
  };
  Object.defineProperty(globalThis, "navigator", { configurable: true, value: { keyboard } });
  Object.defineProperty(globalThis, "document", { configurable: true, value: doc });
  try {
    const capture = new KeyboardCapture();
    await capture.acquire();
    assert.deepEqual(calls, ["fullscreen", "lock"]);
    assert.ok(capture.active);
    for (const code of ["KeyW", "KeyA", "KeyS", "KeyD", "ControlLeft", "ControlRight"])
      assert.ok(codes.includes(code));
    assert.ok(!codes.includes("Escape"));
    await capture.acquire();
    assert.equal(calls.length, 2);
    capture.release();
    assert.equal(capture.active, false);

    let finish;
    keyboard.lock = () => new Promise(resolve => { finish = resolve; });
    const pending = capture.acquire();
    capture.release();
    finish();
    await pending;
    assert.equal(capture.active, false);
    assert.equal(calls.at(-1), "unlock");

    keyboard.lock = async () => { throw new Error("permission denied"); };
    await capture.acquire();
    assert.equal(capture.active, false);
    navigator.keyboard = undefined;
    await capture.acquire();
    capture.release();
    assert.equal(capture.active, false);
  } finally {
    if (oldNavigator) Object.defineProperty(globalThis, "navigator", oldNavigator);
    else delete globalThis.navigator;
    if (oldDocument) Object.defineProperty(globalThis, "document", oldDocument);
    else delete globalThis.document;
  }
});
