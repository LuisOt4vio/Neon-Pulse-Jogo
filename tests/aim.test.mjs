import { test } from "node:test";
import assert from "node:assert/strict";
import { Steady, holdPointer } from "../src/game/aim.ts";

/** Passa os movimentos a 144 Hz e soma quanto a câmera andou. */
const total = (moves, gap = 7) => {
  const aim = new Steady();
  let at = 1000,
    x = 0;
  const each = moves.map((m) => {
    const [dx] = aim.read(m, 0, (at += gap), gap);
    x += dx;
    return dx;
  });
  return { x, each };
};

test("movimento normal passa inteiro, devagar ou num giro rápido", () => {
  for (const moves of [
    [1, 2, 1, 3, 2, 0, -1, -4, -2],
    [4, 22, 70, 160, 260, 310, 240, 120, 40, 6],
    // Mouse muito rápido: sai do zero já com muito movimento.
    [0, 220, 380, 420, 300, 90],
  ]) {
    const sum = moves.reduce((a, b) => a + b, 0);
    assert.equal(total(moves).x, sum, moves.join(" "));
  }
  // A 30 quadros por segundo cada aviso junta mais movimento.
  assert.equal(total([10, 280, 300, 120], 33).x, 710);
});

test("um pulo solto do ponteiro não gira a câmera", () => {
  assert.equal(total([3, 4, 3, -640, 4, 3]).x, 17);
  // O navegador erra o centro e corrige no aviso seguinte.
  assert.equal(total([3, 4, 700, -700, 4, 3]).x, 14);
  // Logo depois de prender o mouse, sem nada antes para comparar.
  assert.equal(total([960, 2, 3]).x, 5);
  // Com o mouse parado há um tempo e o jogo liso, o pulo também não passa.
  const aim = new Steady();
  aim.read(3, 0, 1000, 7);
  assert.deepEqual(aim.read(-430, 0, 1900, 7), [0, 0]);
  assert.deepEqual(aim.read(4, 0, 1907, 7), [4, 0]);
});

test("o mouse é pedido direto e volta ao modo comum se o navegador não aceitar", async () => {
  const canvas = (refuse) => {
    const asked = [];
    return {
      asked,
      requestPointerLock: async (options) => {
        asked.push(options?.unadjustedMovement ?? false);
        if (options && refuse)
          throw Object.assign(new Error("não"), { name: refuse });
      },
    };
  };
  const fine = canvas();
  await holdPointer(fine, true);
  assert.deepEqual(fine.asked, [true]);
  const off = canvas();
  await holdPointer(off, false);
  assert.deepEqual(off.asked, [false]);
  // Quem acabou de apertar Esc é recusado por um instante: não insiste.
  const early = canvas("NotAllowedError");
  await holdPointer(early, true);
  assert.deepEqual(early.asked, [true]);
  const old = canvas("NotSupportedError");
  await holdPointer(old, true);
  assert.deepEqual(old.asked, [true, false]);
  // Já sabe que não dá: nem pergunta de novo.
  await holdPointer(old, true);
  assert.deepEqual(old.asked, [true, false, false]);
});
