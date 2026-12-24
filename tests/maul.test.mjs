import { test } from "node:test";
import assert from "node:assert/strict";
import { CAPTURE, captureImpact } from "../src/game/capture.ts";
import { blows, maul, wounds } from "../src/game/maul.ts";

const floors = [0, 1, 2, 3, 4, 5, 6];
const times = Array.from({ length: 136 }, (_, i) => i / 60);

const numbers = (value) =>
  typeof value === "number"
    ? [value]
    : value && typeof value === "object"
      ? Object.values(value).flatMap(numbers)
      : [];

test("As sete mortes têm pose válida do primeiro ao último quadro", () => {
  for (const floor of floors)
    for (const t of times) {
      const pose = maul(floor, t);
      assert.ok(
        numbers(pose).every(Number.isFinite),
        `andar ${floor + 1}, ${t}s`,
      );
      assert.ok(
        pose.cam.y > 0.08 && pose.cam.y < 2.7,
        `câmera fora do corredor: andar ${floor + 1}, ${t}s, ${pose.cam.y}`,
      );
    }
});

test("Nenhuma morte repete a coreografia de outra", () => {
  const seen = new Set(
    floors.map((floor) => JSON.stringify(times.map((t) => maul(floor, t).cam))),
  );
  assert.equal(seen.size, floors.length);
});

test("No golpe o Firewall está à vista", () => {
  for (const floor of floors)
    assert.equal(maul(floor, captureImpact(floor) + 0.03).foe.seen, true);
});

test("Cada som cai dentro da cena e o grito sai uma vez, nunca antes do golpe", () => {
  assert.equal(blows.length, floors.length);
  for (const floor of floors) {
    const score = blows[floor];
    assert.ok(score.every(([at]) => at >= 0 && at <= CAPTURE.end));
    const screams = score.filter(([, kind]) => kind === "scream");
    assert.equal(screams.length, 1, `andar ${floor + 1}`);
    // O Ceifador corta em silêncio e o Arconte só grita ao abrir a boca.
    assert.ok(
      screams[0][0] > captureImpact(floor) - 0.05 &&
        screams[0][0] < CAPTURE.cut - 0.2,
      `andar ${floor + 1}: ${screams[0][0]} e ${captureImpact(floor)}`,
    );
  }
});

test("O sangue só chega à lente a partir do golpe", () => {
  for (const floor of floors)
    assert.ok(
      wounds[floor] >= captureImpact(floor) - 0.05 &&
        wounds[floor] <= CAPTURE.cut,
      `andar ${floor + 1}: ${wounds[floor]}`,
    );
});

test("Com movimento reduzido a câmera e o Firewall ficam parados", () => {
  for (const floor of floors) {
    const { cam, foe } = maul(floor, 0.3, true);
    for (const t of [0.7, 1.1, 1.8]) {
      const later = maul(floor, t, true);
      assert.deepEqual(later.cam, cam);
      assert.deepEqual([later.foe.x, later.foe.z], [foe.x, foe.z]);
    }
  }
});
