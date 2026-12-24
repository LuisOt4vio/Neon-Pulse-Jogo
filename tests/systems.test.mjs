import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const isWebp = (data) =>
  data.toString("ascii", 0, 4) === "RIFF" &&
  data.toString("ascii", 8, 12) === "WEBP";
import { detect, senses } from "../src/game/perception.ts";
import { memories, unlocked } from "../src/game/memories.ts";
import { command, prefs, save } from "../src/game/settings.ts";
test("Sete ilustrações WebP e permissões independentes", () => {
  const images = new Set();
  assert.equal(memories.length, 7);
  for (const [i, m] of memories.entries()) {
    const data = readFileSync(
      new URL("../public" + m.imagePath, import.meta.url),
    );
    assert.ok(isWebp(data), m.imagePath);
    images.add(data.toString("base64"));
    assert.ok(unlocked(m, 1 << i));
    assert.ok(!unlocked(m, 127 ^ (1 << i)));
  }
  assert.equal(images.size, 7);
});
test("Escuro, som, cobertura e proximidade", () => {
  for (let k = 0; k < 7; k++) {
    assert.equal(
      detect(k, 4, -1, true, false, true, false, false, false).heard,
      true,
    );
    assert.equal(
      detect(k, 4, -1, true, false, true, false, true, true).heard,
      false,
    );
    assert.equal(
      detect(k, 1.8, 1, false, false, false, false, true, true).seen,
      false,
    );
    assert.equal(
      detect(k, 1.8, 1, true, false, false, false, true, true).seen,
      true,
    );
    if (k)
      assert.ok(
        senses[k].search > senses[k - 1].search &&
          senses[k].walk > senses[k - 1].walk,
      );
  }
});
test("Remapeamento mantém Esc e libera a tecla antiga", () => {
  save({
    keys: { ...prefs().keys, Escape: "KeyL", KeyW: "KeyZ", KeyF: "Mouse2" },
  });
  assert.equal(command("KeyW"), "");
  assert.equal(command("KeyZ"), "KeyW");
  assert.equal(command("Mouse2"), "KeyF");
  assert.equal(command("Escape"), "Escape");
  assert.equal(command("KeyL"), "Escape");
});

test("Manifesto de produção aponta para nove imagens e sete falas locais", () => {
  const manifest = JSON.parse(
    readFileSync(new URL("../assets.json", import.meta.url), "utf8"),
  );
  assert.equal(manifest.Higgsfield.length, 9);
  assert.equal(manifest.ElevenLabs.length, 7);
  const voices = new Set();
  for (const { file, voice } of manifest.ElevenLabs) {
    const data = readFileSync(new URL("../" + file, import.meta.url));
    assert.ok(
      data.toString("ascii", 0, 3) === "ID3" ||
        (data.readUInt16BE() & 0xffe0) === 0xffe0,
      file,
    );
    voices.add(voice);
  }
  assert.equal(voices.size, 3);
  for (const { file } of manifest.Higgsfield) {
    assert.ok(isWebp(readFileSync(new URL("../" + file, import.meta.url))), file);
  }
});
