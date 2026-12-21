import { test } from "node:test";
import assert from "node:assert/strict";
import {
  memories,
  unlocked,
  archiveSlot,
  mergeArchive,
  readArchive,
  writeArchive,
  remember,
  archivedCount,
} from "../src/game/memories.ts";
import {
  empty,
  history,
  persist,
  checkpoint,
} from "../src/game/story.ts";

const store = new Map();
let failStorage = false;
Object.defineProperty(globalThis, "localStorage", {
  configurable: true,
  value: {
    getItem: (key) => {
      if (failStorage) throw new Error("storage indisponível");
      return store.has(key) ? store.get(key) : null;
    },
    setItem: (key, value) => {
      if (failStorage) throw new Error("storage indisponível");
      store.set(key, String(value));
    },
    removeItem: (key) => {
      if (failStorage) throw new Error("storage indisponível");
      store.delete(key);
    },
  },
});

test("Arquivo válido aceita só bits de memória e ignora lixo", () => {
  assert.equal(readArchive(), 0);
  assert.equal(mergeArchive(0b0000101, 0b0000010), 0b0000111);
  assert.equal(mergeArchive(127, 255), 127);
  for (const raw of ["", "abc", "-3", "1.5", "999", "null", "0"]) {
    store.set(archiveSlot, raw);
    assert.equal(readArchive(), 0, raw);
  }
  assert.equal(writeArchive(0b111111111), 127);
  assert.equal(store.get(archiveSlot), "127");
  store.delete(archiveSlot);
});

test("remember acumula memórias sem sobrescrever as anteriores", () => {
  store.clear();
  assert.equal(remember(0), 0);
  assert.equal(remember(0b0000101), 5);
  assert.equal(remember(0b0000010), 7);
  assert.equal(readArchive(), 7);
  assert.equal(archivedCount(7), 3);
  assert.equal(archivedCount(readArchive()), 3);
  for (const [i, m] of memories.entries()) {
    assert.equal(unlocked(m, 1 << i), true);
    assert.equal(unlocked(m, 1 << ((i + 1) % 7)), false);
  }
});

test("Arquivo de memórias sobrevive ao reset e à conclusão da campanha", () => {
  store.clear();
  persist(empty());
  // Campanha preserva os andares 1, 4 e 6 e grava no arquivo.
  const h = history();
  h.saved = 0b0101001;
  persist(h);
  const archived = remember(h.saved);
  assert.equal(archived, 0b0101001);
  assert.equal(archivedCount(archived), 3);

  // Reset da campanha: checkpoint some e histórico volta ao vazio.
  removeCheckpoint();
  persist(empty());
  assert.equal(history().saved, 0);
  assert.equal(readArchive(), 0b0101001);
  assert.equal(remember(history().saved), 0b0101001);

  // Nova campanha salva outro andar e o arquivo só cresce.
  const second = history();
  second.saved = 0b0000010;
  persist(second);
  assert.equal(remember(second.saved), 0b0101011);
  assert.equal(archivedCount(readArchive()), 4);

  // Conclusão do jogo zera o histórico, mas não o arquivo.
  persist(empty());
  removeCheckpoint();
  assert.equal(history().saved, 0);
  assert.equal(readArchive(), 0b0101011);
});

test("Falha de armazenamento não derruba o jogo", () => {
  store.clear();
  failStorage = true;
  try {
    assert.equal(readArchive(), 0);
    assert.equal(remember(0b111), 7);
  } finally {
    failStorage = false;
  }
  assert.equal(readArchive(), 0);
});

function removeCheckpoint() {
  store.delete(checkpoint);
}
