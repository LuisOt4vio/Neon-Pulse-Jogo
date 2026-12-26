import { test } from "node:test";
import assert from "node:assert/strict";
import { CAPTURE, captureImpact } from "../src/game/capture.ts";
import { beats, blows, maul, wounds } from "../src/game/maul.ts";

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

test("cada morte gira em torno do equipamento de quem mata", () => {
  const near = (goal, cam) =>
    Math.hypot(goal.x - cam.x, goal.y - cam.y, goal.z - cam.z);
  // Warden: o gancho crava nela e as costelas terminam trancadas.
  const hooked = maul(2, wounds[2] + 0.02, false);
  assert.ok(hooked.tool.w === 1 && near(hooked.tool, hooked.cam) < 0.6);
  assert.ok(maul(2, 1.5, false).gate > 0.9);
  assert.ok(maul(2, CAPTURE.cut - 0.02, false).gate < 0.1);
  // Mímico: tira a máscara com a tesoura aberta; ela fecha antes do corte.
  assert.equal(maul(3, 1.2, false).mask, 0);
  const bare = maul(3, 1.7, false);
  assert.ok(bare.mask === 1 && bare.gate > 0.6 && bare.right.w === 1);
  assert.ok(maul(3, CAPTURE.cut - 0.02, false).gate < 0.1);
  // Vigia: um arpão de cada lado dela, e a pupila vira boca.
  const pinned = maul(4, wounds[4], false);
  assert.ok(pinned.left.w === 1 && pinned.right.w === 1);
  assert.ok(
    (pinned.left.x - pinned.cam.x) * (pinned.right.x - pinned.cam.x) < 0,
  );
  assert.ok(maul(4, CAPTURE.cut - 0.05, false).iris > 2.4);
  // Ceifador: a cabeça chega ao piso e depois é erguida até os dentes.
  assert.ok(maul(5, 1.3, false).cam.y < 0.3);
  assert.ok(maul(5, CAPTURE.cut - 0.05, false).cam.y > 0.7);
  // Arconte: a chave aponta para ela e gira depois de entrar.
  const stabbed = maul(6, wounds[6], false);
  assert.ok(stabbed.tool.w === 1 && stabbed.tool.z < 0 && stabbed.twist === 0);
  assert.ok(maul(6, 1.5, false).twist > 1);
});

test("a marreta sobe e desce com as duas mãos e acerta a Kai", () => {
  const { swing, hit, last } = beats.sentinel;
  // Arma o golpe por inteiro antes de descer.
  assert.equal(maul(0, swing).hew.lift, 1);
  for (const [from, to] of [
    [swing, hit],
    [1.84, last],
  ]) {
    let before = -1;
    for (let t = from; t <= to; t += 1 / 60) {
      const { blow, both } = maul(0, t).hew;
      assert.ok(blow >= before, `a marreta volta no meio do golpe: ${t}s`);
      assert.equal(both, 1, `uma mão só no cabo: ${t}s`);
      before = blow;
    }
    const { cam, hew } = maul(0, to);
    assert.ok(hew.blow > 0.99);
    assert.ok(
      Math.hypot(hew.x - cam.x, hew.y - cam.y, hew.z - cam.z) < 0.75,
      `a marreta erra a Kai: ${to}s`,
    );
  }
});
