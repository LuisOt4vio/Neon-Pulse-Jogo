import test from "node:test";
import assert from "node:assert/strict";
import {
  chaseTrack,
  crater,
  cue,
  gates,
  onTrack,
  EYE,
} from "../src/game/coldOpen.ts";
import { shots, poseAt } from "../src/game/prologue.ts";
import {
  at,
  cell,
  center,
  index,
  isSealed,
  loadFloor,
  N,
  open,
  start,
} from "../src/game/maze.ts";

const total = shots.at(-1).end;

test("as tomadas são contínuas e cada fala tem tempo de leitura", () => {
  shots.forEach((s, i) => {
    assert.equal(s.start, i ? shots[i - 1].end : 0);
    assert.ok(s.end - s.start > 1.5 + s.line.length * 0.035, s.line);
  });
});

test("a corrida cabe em qualquer mapa sem atravessar parede", () => {
  for (const seed of [undefined, 1, 7, 777, 4242, 31337, 90210]) {
    loadFloor(0, seed);
    const track = chaseTrack();
    assert.ok(track?.length >= 7 * cell, `reta curta na semente ${seed}`);
    for (const calm of [false, true])
      for (let t = 0; t < cue.swap; t += 0.05) {
        const p = poseAt(track, t, calm);
        assert.ok(open(index(p.x, p.z)), `câmera na parede em ${t}`);
        assert.ok(p.foe >= 1.9, `Sentinel dentro da câmera em ${t}`);
        const f = onTrack(track, p.foeAt);
        assert.ok(open(index(f.x, f.z)), `Sentinel fora em ${t}`);
      }
  }
});

test("não sobra saída: toda passagem à frente fecha antes de ela chegar", () => {
  for (const seed of [undefined, 1, 7, 777, 4242, 31337, 90210]) {
    loadFloor(0, seed);
    const track = chaseTrack(),
      shut = gates(track),
      across = Math.abs(track.step) === 1 ? N : 1,
      last = Math.round(track.length / cell);
    assert.equal(track.from + last * track.step, center, "acaba no elevador");
    for (let i = last - 5; i <= last; i++) {
      const id = track.from + i * track.step;
      let sides = 0;
      for (const d of [across, -across])
        if (open(id + d) && !isSealed(id, d)) sides++;
      assert.equal(shut.filter((g) => Math.abs(g.s - i * cell) < 0.1).length, sides);
    }
    for (const g of shut) {
      assert.ok(g.at + g.fall < cue.door, "fecha tarde demais");
      const p = poseAt(track, g.at + g.fall, true),
        a = at(track.from),
        s = Math.abs(p.x - a.x) + Math.abs(p.z - a.z);
      assert.ok(s < g.s + 0.5, "ela já teria passado pela comporta");
    }
  }
});

test("recuando sentada, o pé que empurra não desliza", () => {
  loadFloor(0, 777);
  const track = chaseTrack();
  const world = (t, i) => {
    const p = poseAt(track, t, true),
      q = onTrack(track, 0),
      s = (p.x - q.x) * q.dx + (p.z - q.z) * q.dz;
    return s - p.legs.pair[i].footZ;
  };
  for (let n = 0; n < 5; n++) {
    const t = cue.crawl[0] + n * 0.6;
    assert.ok(Math.abs(world(t + 0.55, n % 2) - world(t + 0.02, n % 2)) < 0.08);
  }
});

/** Ponto preso à mão, em metros na reta: `s` à frente, `side` à direita, `y`. */
function onHand(track, hand, [x, y, z]) {
  const [cr, sr, cp, sp, cw, sw] = [hand.roll, hand.pitch, hand.yaw].flatMap(
      (a) => [Math.cos(a), Math.sin(a)],
    ),
    mx = -hand.side * x,
    x1 = mx * cr - y * sr,
    y1 = mx * sr + y * cr,
    y2 = y1 * cp - z * sp,
    z2 = y1 * sp + z * cp,
    o = onTrack(track, track.length),
    wx = hand.x + x1 * cw + z2 * sw - o.x,
    wz = hand.z - x1 * sw + z2 * cw - o.z;
  return {
    s: wx * o.dx + wz * o.dz,
    side: wz * o.dx - wx * o.dz,
    y: hand.y + y2,
  };
}

test("a mão direita digita e cada braço entra pelo seu lado", () => {
  for (const seed of [undefined, 777, 4242]) {
    loadFloor(0, seed);
    const track = chaseTrack(),
      seen = new Set();
    for (let t = cue.door; t < cue.dash; t += 0.02) {
      const p = poseAt(track, t, false);
      for (const hand of p.hands ?? []) {
        seen.add(hand.side);
        if (t < cue.denied) assert.equal(hand.side, 1, "digita com a direita");
        const wrist = onHand(track, hand, [0, 0, 0]),
          elbow = onHand(track, hand, [0, 0, 0.4]);
        assert.ok(
          hand.side * (elbow.side - wrist.side) > 0.05,
          `braço cruzado em ${t}`,
        );
      }
    }
    assert.deepEqual([...seen].sort(), [-1, 1], "as duas mãos na porta");
  }
});

test("o dedo encosta nas teclas e o punho na porta, sem atravessar", () => {
  loadFloor(0, 777);
  const track = chaseTrack();
  // Medidas do painel e da folha da porta em access.ts.
  for (const t of cue.type) {
    const [hand] = poseAt(track, t, true).hands,
      tip = onHand(track, hand, [0.0315, -0.006, -0.184]);
    assert.ok(Math.abs(tip.s - 2.019) < 0.012, `dedo a ${tip.s}`);
    const col = (tip.side - 1.55) / 0.08,
      row = (1.39 - tip.y) / 0.065;
    assert.ok(Math.abs(col - Math.round(col)) < 0.25 && Math.abs(col) < 1.3);
    assert.ok(Math.abs(row - Math.round(row)) < 0.3 && row > -0.3 && row < 3.3);
  }
  for (const [t, ...sides] of cue.pound)
    for (const side of sides) {
      const hand = poseAt(track, t, true).hands.find((h) => h.side === side);
      let far = -Infinity;
      for (const x of [-0.042, 0.042])
        for (const y of [-0.055, 0.02])
          for (const z of [-0.128, -0.02])
            far = Math.max(far, onHand(track, hand, [x, y, z]).s);
      assert.ok(far > 2.24 && far < 2.3, `punho a ${far}`);
    }
});

test("ela só cai porque a marreta desce na frente dela", () => {
  loadFloor(0, 777);
  const track = chaseTrack(),
    s = (t) => {
      const p = poseAt(track, t, true),
        o = onTrack(track, track.length);
      return (p.x - o.x) * o.dx + (p.z - o.z) * o.dz;
    };
  // Corre para passar por ele: arrancada de verdade, não um passo para trás.
  assert.ok(s(cue.dash) - s(cue.blow) > 3);
  assert.ok(cue.blow - cue.dash < 1.1);
  for (let t = cue.dash; t < cue.blow; t += 0.02)
    assert.ok(poseAt(track, t, true).y > EYE - 0.15, "caiu antes do golpe");
  const hit = s(cue.blow) - crater.s;
  assert.ok(hit > 0.6 && hit < 1.2, `marreta a ${hit} m dela`);
  // O tranco a joga para longe dele e ela cai sentada.
  assert.ok(s(cue.land) - s(cue.blow) > 1);
  assert.ok(poseAt(track, cue.land, true).y < 1);
  assert.ok(poseAt(track, cue.land, true).legs);
  // Dali em diante só recua, até a porta segurar as costas.
  for (let t = cue.blow; t < cue.crawl[1]; t += 0.05)
    assert.ok(s(t + 0.05) >= s(t) - 1e-6, `andou na direção dele em ${t}`);
});

test("a abertura termina na pose em que a partida começa", () => {
  loadFloor(0, 777);
  const track = chaseTrack(),
    home = at(start);
  for (const calm of [false, true]) {
    const p = poseAt(track, total - 1e-4, calm);
    assert.ok(Math.hypot(p.x - home.x, p.z - home.z) < 0.02);
    assert.ok(Math.abs(p.y - EYE) < 0.02);
    for (const k of ["yaw", "pitch", "roll", "door", "black", "lids"])
      assert.ok(Math.abs(p[k]) < 0.01, k);
  }
});

test("movimento reduzido não balança nem inclina a câmera", () => {
  loadFloor(0, 777);
  const track = chaseTrack();
  for (let t = 0; t < total; t += 0.05)
    assert.equal(Math.abs(poseAt(track, t, true).roll), 0);
});
