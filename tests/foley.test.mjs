import { test } from "node:test";
import assert from "node:assert/strict";
import { breath, cook, drown, flutter, lungs, scrape, scuff, stomp, throats, tread, treads } from "../src/game/foley.ts";

const rate = 24000;
const dice = (seed = 7) => () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};
const peak = (x) => x.reduce((a, v) => Math.max(a, Math.abs(v)), 0);
const rms = (x, from = 0, to = x.length / rate) => {
  const part = x.subarray(Math.round(from * rate), Math.round(to * rate));
  return Math.sqrt(part.reduce((a, v) => a + v * v, 0) / part.length);
};
/** Quanto da energia está entre duas alturas (Goertzel numa grade). */
const share = (x, lo, hi) => {
  let inside = 0,
    all = 0;
  for (let hz = 30; hz < 8000; hz *= 1.06) {
    const w = (2 * Math.PI * hz) / rate,
      c = 2 * Math.cos(w);
    let a = 0,
      b = 0;
    for (const v of x) [a, b] = [v + c * a - b, a];
    const e = (a * a + b * b - c * a * b) * hz;
    all += e;
    if (hz >= lo && hz < hi) inside += e;
  }
  return inside / all;
};

test("todo som sai limpo: sem número inválido, sem estourar e terminando em silêncio", () => {
  for (const x of [stomp(rate, dice()), scuff(rate, dice()), breath(rate, "in", dice()), breath(rate, "out", dice())]) {
    assert.ok(x.every(Number.isFinite));
    assert.ok(peak(x) > 0.5 && peak(x) <= 0.93);
    assert.ok(Math.abs(x.at(-1)) < 0.002);
  }
});

test("a pisada é um baque: forte no começo, grave, e some antes da próxima", () => {
  const x = stomp(rate, dice(3));
  assert.ok(rms(x, 0, 0.12) > 8 * rms(x, 0.5, 0.8));
  assert.ok(share(x, 30, 260) > 0.35);
  // Tem pele batendo, não só o grave de tambor.
  assert.ok(share(x, 500, 3000) > 0.03);
});

test("duas pisadas nunca são iguais", () => {
  const a = stomp(rate, dice(1)),
    b = stomp(rate, dice(2));
  assert.ok(a.some((v, i) => Math.abs(v - b[i]) > 0.05));
});

test("ele puxa o ar crescendo e solta caindo", () => {
  const pull = breath(rate, "in", dice(5)),
    push = breath(rate, "out", dice(5));
  assert.ok(rms(pull, 0.7, 1.1) > 1.6 * rms(pull, 0.05, 0.3));
  assert.ok(rms(push, 0.1, 0.5) > 1.6 * rms(push, 1.1, 1.5));
});

test("a marreta raspa sem apito agudo e dá a volta sem estalo", () => {
  const x = scrape(rate, 2, dice(9));
  assert.equal(x.length, 2 * rate);
  assert.ok(share(x, 2200, 8000) < 0.06);
  let jump = 0;
  for (let i = 1; i < x.length; i++) jump = Math.max(jump, Math.abs(x[i] - x[i - 1]));
  assert.ok(Math.abs(x[0] - x.at(-1)) <= jump);
});

test("a voz afogada perde o ronco de motor e mantém a força", () => {
  // Motor de 63 Hz com um fio de garganta em 500 Hz.
  const voice = Float32Array.from(
    { length: rate * 2 },
    (_, i) => 0.2 * Math.sin((2 * Math.PI * 63 * i) / rate) + 0.05 * Math.sin((2 * Math.PI * 500 * i) / rate),
  );
  const wet = drown(voice, rate, dice(4));
  assert.equal(wet.length, voice.length);
  assert.ok(share(wet, 30, 120) < 0.5 * share(voice, 30, 120));
  assert.ok(Math.abs(rms(wet) / rms(voice) - 1) < 0.35);
  assert.ok(peak(wet) <= 0.951);
});

test("sem voz não há bolha", () => {
  assert.equal(peak(drown(new Float32Array(rate), rate, dice())), 0);
});

test("o tremor fica entre 0 e 1", () => {
  const x = flutter(rate, 1, 20, dice());
  assert.ok(x.every((v) => v >= 0 && v <= 1));
  assert.ok(rms(x) > 0.3);
});

const names = ["Sentinel", "Interceptor", "Warden", "Mímico", "Vigia", "Ceifador", "Arconte"];

test("cada Firewall tem a própria pisada, fôlego e garganta", () => {
  assert.equal(treads.length, 6);
  assert.equal(lungs.length, 7);
  assert.equal(throats.length, 7);
  treads.forEach((own, i) => {
    const x = tread(rate, own, dice(11 + i)),
      name = names[i + 1];
    assert.ok(x.every(Number.isFinite), name);
    assert.ok(peak(x) > 0.5 && peak(x) <= 0.93, name);
    assert.ok(Math.abs(x.at(-1)) < 0.002, name);
    const half = own.seconds / 2;
    assert.ok(rms(x, 0, 0.1) > 3 * rms(x, half, own.seconds), name + " some antes da próxima");
    // Pisada não apita: quase nada nos agudos.
    assert.ok(share(x, 3500, 8000) < 0.12, name + " sem apito");
  });
});

test("o peso se ouve: o Arconte é mais grave que o Ceifador e o cão", () => {
  const grave = (k) => share(tread(rate, treads[k - 1], dice(21)), 30, 110);
  assert.ok(grave(6) > 1.5 * grave(1));
  assert.ok(grave(6) > 1.5 * grave(5));
  // Osso na grade: estalo no meio, não tambor.
  assert.ok(share(tread(rate, treads[4], dice(8)), 400, 2200) > 0.3);
});

test("o fôlego de cada um sai limpo e o cão ofega em arquejos curtos", () => {
  lungs.forEach((own, k) => {
    for (const way of ["in", "out"]) {
      const x = breath(rate, way, dice(31 + k), own);
      assert.ok(x.every(Number.isFinite), names[k]);
      assert.ok(peak(x) > 0.5 && peak(x) <= 0.93, names[k]);
      assert.ok(Math.abs(x.at(-1)) < 0.002, names[k]);
    }
  });
  const pant = breath(rate, "in", dice(5), lungs[1]),
    each = 1.35 / 3.6;
  // Cheio no meio do arquejo, mudo entre um e outro.
  assert.ok(rms(pant, 0.3 * each, 0.45 * each) > 4 * rms(pant, 0.8 * each, 0.97 * each));
});

test("nenhuma garganta muda o tamanho, estoura a voz ou inventa som no silêncio", () => {
  const voice = Float32Array.from(
    { length: rate * 1.5 },
    (_, i) =>
      Math.sin((Math.PI * i) / (rate * 1.5)) *
      (0.2 * Math.sin((2 * Math.PI * 140 * i) / rate) + 0.12 * Math.sin((2 * Math.PI * 610 * i) / rate)),
  );
  const said = throats.map((own, k) => {
    const x = drown(voice, rate, dice(41 + k), own);
    assert.equal(x.length, voice.length, names[k]);
    assert.ok(x.every(Number.isFinite), names[k]);
    assert.ok(peak(x) <= 0.951, names[k]);
    assert.ok(Math.abs(rms(x) / rms(voice) - 1) < 0.4, names[k]);
    assert.equal(peak(drown(new Float32Array(rate), rate, dice(), own)), 0, names[k]);
    return x;
  });
  // A garganta do Vigia é a mais funda; a do Mímico, a mais fina.
  assert.ok(share(said[4], 30, 450) > share(said[3], 30, 450));
});

test("só o Sentinel arrasta o pé; todos têm variações de sobra", () => {
  for (let k = 0; k < 7; k++) {
    const { body } = cook({ rate: 8000, k, voices: [] });
    assert.equal(body.scuff.length, k ? 0 : 3);
    assert.ok(body.stomp.length >= 4 && body.in.length >= 3 && body.out.length >= 3);
    assert.equal(body.scrape.length, 1);
  }
});
