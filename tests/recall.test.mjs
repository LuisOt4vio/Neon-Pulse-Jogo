import test from "node:test";
import assert from "node:assert/strict";
import { reels } from "../src/game/recall.ts";
import { memories } from "../src/game/memories.ts";

test("Cada memória tem uma cena que diz exatamente o texto do arquivo", () => {
  assert.equal(reels.length, memories.length);
  for (const [i, r] of reels.entries())
    assert.equal(r.shots.map((s) => s.line).join(" "), memories[i].text);
});

test("As tomadas são contínuas e dão tempo de ler", () => {
  for (const [i, r] of reels.entries()) {
    let end = 0;
    for (const s of r.shots) {
      assert.ok(Math.abs(s.start - end) < 1e-9, `memória ${i + 1}: buraco`);
      assert.ok(
        s.end - s.start >= 1.4 + s.line.length * 0.05,
        `memória ${i + 1}: "${s.line}" passa rápido demais`,
      );
      end = s.end;
    }
    assert.equal(r.length, end);
    assert.ok(end >= 14 && end <= 22, `memória ${i + 1}: ${end}s`);
  }
});

test("Todo som cai dentro da cena", () => {
  for (const [i, r] of reels.entries())
    for (const [at, noise] of r.noises)
      assert.ok(at > 0 && at < r.length, `memória ${i + 1}: ${noise} em ${at}`);
});
