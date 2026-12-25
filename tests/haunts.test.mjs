import { test } from "node:test";
import assert from "node:assert/strict";
import {
  HALF,
  LUNGE,
  MAIN,
  SCREAM,
  STRIKER,
  blink,
  BLINK,
  approach,
  crossing,
  exposed,
  follow,
  footfalls,
  lane,
  lineup,
  lunge,
  nook,
  screamGain,
  stand,
  taps,
} from "../src/game/haunts.ts";
import { at, cell, cells, index, open } from "../src/game/maze.ts";

function seeded(seed) {
  let s = seed >>> 0;
  return () => (s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296;
}
/** Linha reta sem nenhuma parede no meio, em passos de 5 cm. */
function clear(ax, az, bx, bz) {
  const n = Math.ceil(Math.hypot(bx - ax, bz - az) / 0.05);
  for (let i = 0; i <= n; i++)
    if (!open(index(ax + ((bx - ax) * i) / n, az + ((bz - az) * i) / n)))
      return false;
  return true;
}
/** Vários lugares e rumos do andar, com o jogador fora do meio do corredor. */
function* views(rng) {
  for (const id of cells)
    for (const yaw of [0, Math.PI / 2, Math.PI, -Math.PI / 2]) {
      const c = at(id),
        x = c.x + (rng() - 0.5) * 2.6,
        z = c.z + (rng() - 0.5) * 2.6;
      yield { x, z, yaw: yaw + (rng() - 0.5) * 0.5 };
    }
}

test("Cada andar tem o seu susto e ele é sempre o primeiro", () => {
  assert.equal(new Set(MAIN).size, 7);
  assert.equal(STRIKER.length, 7);
  for (let floor = 0; floor < 7; floor++)
    assert.deepEqual(lineup(floor, undefined), [MAIN[floor]]);
  // A menina não é a única: quase todo andar dá o bote com outro corpo.
  assert.ok(STRIKER.filter((body) => body === "girl").length <= 1);
});

test("O mesmo susto não vem duas vezes seguidas se outro couber", () => {
  const rng = seeded(3);
  for (let floor = 0; floor < 7; floor++) {
    let last = MAIN[floor];
    const seen = new Set([last]);
    for (let i = 0; i < 300; i++) {
      const order = lineup(floor, last, rng);
      assert.equal(new Set(order).size, order.length, "tentativa repetida");
      assert.notEqual(order[0], last);
      assert.equal(order.at(-1), last);
      last = order[0];
      seen.add(last);
    }
    // Todos os que podem aparecer no andar aparecem mesmo.
    assert.equal(seen.size, floor + 2);
  }
});

test("Quem atravessa sai de trás de uma quina e some atrás de outra", () => {
  const rng = seeded(11),
    p = { x: 0, z: 0, heading: 0 };
  let found = 0,
    straight = 0;
  for (const { x, z, yaw } of views(rng)) {
    const l = lane(x, z, yaw),
      r = l && crossing(l, 5, 15, rng);
    if (!r) continue;
    found++;
    if (r.straight) straight++;
    follow(r, 0, p);
    assert.ok(!clear(x, z, p.x, p.z), "nasceu à vista do jogador");
    follow(r, r.length, p);
    assert.ok(!clear(x, z, p.x, p.z), "sumiu à vista do jogador");
    follow(r, r.mid, p);
    assert.ok(clear(x, z, p.x, p.z), "o cruzamento não aparece");
    let px = p.x,
      pz = p.z;
    for (let d = 0; d <= r.length; d += 0.1) {
      follow(r, d, p);
      // Dentro do corredor, com folga para o corpo não raspar na parede.
      const c = at(index(p.x, p.z));
      assert.ok(open(index(p.x, p.z)), "atravessou uma parede");
      assert.ok(
        Math.min(Math.abs(p.x - c.x), Math.abs(p.z - c.z)) < HALF - 0.6,
      );
      if (d) assert.ok(Math.hypot(p.x - px, p.z - pz) < 0.11, "deu um pulo");
      px = p.x;
      pz = p.z;
    }
  }
  assert.ok(found > 100, "travessias demais sem lugar: " + found);
  assert.ok(straight > 40, "poucos cruzamentos: " + straight);
});

test("O do teto nasce escondido e para antes de chegar na Kai", () => {
  const rng = seeded(21),
    p = { x: 0, z: 0, heading: 0 };
  let found = 0;
  for (const { x, z, yaw } of views(rng)) {
    const l = lane(x, z, yaw),
      r = l && approach(l, 6.6, 12, 4.3, rng);
    if (!r) continue;
    found++;
    follow(r, 0, p);
    assert.ok(!clear(x, z, p.x, p.z), "nasceu à vista do jogador");
    follow(r, r.length, p);
    assert.ok(clear(x, z, p.x, p.z));
    const d = Math.hypot(p.x - x, p.z - z);
    assert.ok(d > 4.2 && d < 4.9, "parou a " + d.toFixed(1) + " m");
    for (let q = 0; q <= r.length; q += 0.1) {
      follow(r, q, p);
      assert.ok(open(index(p.x, p.z)), "atravessou uma parede");
    }
  }
  assert.ok(found > 60, "poucos lugares: " + found);
});

test("Quem espia fica escondido em pé e aparece ao se inclinar", () => {
  const rng = seeded(5);
  let found = 0;
  for (const { x, z, yaw } of views(rng)) {
    const l = lane(x, z, yaw),
      n = l && nook(l, 5, 14, rng);
    if (!n) continue;
    found++;
    assert.ok(open(index(n.x, n.z)));
    assert.ok(!clear(x, z, n.x, n.z), "já estava à vista antes de espiar");
    assert.equal(exposed(n, x, z), false);
    // Chegando na esquina, a quina deixa de esconder.
    const past = n.depth + 0.4;
    assert.ok(exposed(n, x + l.ax * past, z + l.az * past));
    // Tombado meio metro para o corredor, o rosto passa da quina.
    const lean = 0.62;
    assert.ok(
      clear(x, z, n.x - l.rx * n.side * lean, n.z - l.rz * n.side * lean),
      "inclinado e ainda escondido",
    );
  }
  assert.ok(found > 100, "poucas quinas: " + found);
});

test("Quem fica parado está no meio do corredor e à vista", () => {
  const rng = seeded(8);
  let found = 0;
  for (const { x, z, yaw } of views(rng)) {
    const l = lane(x, z, yaw),
      s = l && stand(l, 8, 20);
    if (!s) continue;
    found++;
    assert.ok(clear(x, z, s.x, s.z));
    const d = Math.hypot(s.x - x, s.z - z);
    assert.ok(d >= 7.9 && d < 20.3);
  }
  assert.ok(found > 200);
});

test("Olhando na diagonal não há corredor para armar o susto", () => {
  const c = at(cells[0]);
  assert.equal(lane(c.x, c.z, Math.PI / 4), undefined);
});

test("O som do passo sai quando o pé toca o chão, nem antes nem a mais", () => {
  const stride = 1.9;
  // Uma corrida de 9,5 m são cinco ciclos: dez pisadas, em qualquer taxa de
  // quadros.
  for (const fps of [30, 60, 144]) {
    let d = 0,
      n = 0;
    const marks = [];
    while (d < 9.5 - 1e-9) {
      const next = Math.min(9.5, d + 4.4 / fps),
        k = footfalls(d, next, stride);
      if (k) marks.push(next);
      n += k;
      d = next;
    }
    assert.equal(n, 10);
    for (let i = 1; i < marks.length; i++)
      assert.ok(Math.abs(marks[i] - marks[i - 1] - stride / 2) < 0.16);
  }
  assert.equal(footfalls(2, 2, stride), 0);
  // Engatinhando são quatro toques por ciclo.
  assert.equal(taps(0.01, 1.15 * 3 + 0.01, 1.15, [0, 0.28, 0.5, 0.78]), 12);
});

test("No bote a luz cai antes, o rosto chega e o escuro o leva", () => {
  assert.equal(lunge(0, false).dark, 1);
  assert.equal(lunge(0, false).on, false);
  let near = Infinity;
  for (let t = LUNGE.cut; t < LUNGE.gone; t += 1 / 120) {
    const l = lunge(t, false);
    assert.ok(l.on);
    assert.equal(l.dark, 0);
    assert.ok(l.near <= near + 1e-9, "recuou no meio do bote");
    assert.ok(l.near > 0.4, "passou por dentro da câmera");
    near = l.near;
  }
  // Tempo de ver o rosto: bem mais que o clarão antigo (0,28–0,44 s).
  assert.ok(LUNGE.gone - LUNGE.hit > 0.6);
  assert.equal(lunge(LUNGE.gone + 0.01, false).dark, 1);
  assert.equal(lunge(LUNGE.end, false).dark, 0);
  // Movimento reduzido: sem piscar nem tremer.
  for (let t = 0; t < 2; t += 0.02) {
    const l = lunge(t, true);
    assert.equal(l.dark, 0);
    assert.equal(l.shake, 0);
  }
});

test("O grito cobre o rosto inteiro e morre sem corte seco", () => {
  const on = LUNGE.gone - SCREAM.start;
  for (let t = 0.02; t < SCREAM.hold; t += 0.01) assert.equal(screamGain(t), 1);
  assert.ok(SCREAM.hold > on - 0.12, "o grito cai antes de o rosto sumir");
  // Depois disso ele só diminui, e nunca mais que uma fração por centésimo.
  let last = 1;
  for (let t = SCREAM.hold; t <= SCREAM.end; t += 0.01) {
    const g = screamGain(t);
    assert.ok(g <= last + 1e-9);
    assert.ok(last - g < 0.025, "degrau de volume em " + t.toFixed(2));
    last = g;
  }
  // Um segundo depois de o rosto sumir ainda se ouve o fim dele no corredor.
  assert.ok(screamGain(on + 1) > 0.08);
  assert.equal(screamGain(SCREAM.end), 0);
});

test("A luz pisca, a figura some no escuro e a luz volta", () => {
  assert.equal(blink(-1), 0);
  assert.equal(blink(BLINK.gone), 1);
  assert.equal(blink(BLINK.end), 0);
  assert.ok(cell > 4);
});
