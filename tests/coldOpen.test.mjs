import test from "node:test";
import assert from "node:assert/strict";
import { chaseTrack, cue, gates, onTrack, EYE } from "../src/game/coldOpen.ts";
import { shots, poseAt } from "../src/game/prologue.ts";
import {
  at,
  cell,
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
    assert.ok(track.length >= 9 * cell, `reta curta na semente ${seed}`);
    for (const calm of [false, true])
      for (let t = 0; t < shots[3].end; t += 0.05) {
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
    assert.ok(!open(track.from + (last + 1) * track.step) ||
      isSealed(track.from + last * track.step, track.step));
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
