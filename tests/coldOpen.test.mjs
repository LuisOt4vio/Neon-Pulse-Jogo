import test from "node:test";
import assert from "node:assert/strict";
import { chaseTrack, onTrack, EYE } from "../src/game/coldOpen.ts";
import { shots, poseAt } from "../src/game/prologue.ts";
import { at, cell, index, loadFloor, open, start } from "../src/game/maze.ts";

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
    assert.ok(track.length >= 5 * cell, `reta curta na semente ${seed}`);
    for (const calm of [false, true])
      for (let t = 0; t < shots[2].end; t += 0.05) {
        const p = poseAt(track, t, calm);
        assert.ok(open(index(p.x, p.z)), `câmera na parede em ${t}`);
        assert.ok(p.foe >= 1.9, `Sentinel dentro da câmera em ${t}`);
        const s = track.length - 0.3 - p.foe;
        if (t >= shots[1].start) {
          const f = onTrack(track, s);
          assert.ok(s >= 0 && open(index(f.x, f.z)), `Sentinel fora em ${t}`);
        }
      }
  }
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
