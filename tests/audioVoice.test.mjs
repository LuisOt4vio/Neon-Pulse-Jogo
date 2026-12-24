import { test } from "node:test";
import assert from "node:assert/strict";
import {
  cutClip,
  firstVoiceAt,
  laughPools,
  monsterVoices,
  nextVoiceAt,
  segmentsOf,
  voiceMix,
} from "../src/game/audioAssets.ts";

// AudioBuffer mínimo para cortar em Node: canais de Float32Array.
function fakeBuffer(channels, length, sampleRate, fill = () => 0) {
  const data = Array.from({ length: channels }, () => {
    const a = new Float32Array(length);
    for (let i = 0; i < length; i++) a[i] = fill(i);
    return a;
  });
  return {
    numberOfChannels: channels,
    length,
    sampleRate,
    duration: length / sampleRate,
    getChannelData: (c) => data[c],
  };
}
const ctx = {
  createBuffer: (channels, length, rate) => fakeBuffer(channels, length, rate),
};

test("cutClip grava o decaimento pedido no fim do recorte", () => {
  const file = fakeBuffer(1, 4000, 1000, () => 0.5);
  const [clip] = cutClip(ctx, file, [1, 2, 0.1, 0, 0.5], false, 0.68);
  const data = clip.buffer.getChannelData(0);
  assert.equal(data.length, 2000);
  assert.ok(Math.abs(data[data.length - 1]) < 0.01, "termina em silêncio");
  // Meio do decaimento de 0,5 s: metade do volume.
  assert.ok(Math.abs(data[data.length - 250] - 0.25) < 0.03);
  // Antes do decaimento o som fica intacto.
  assert.equal(data[1000], 0.5);
});

test("cutClip sem decaimento extra mantém só o fade curto de 40 ms", () => {
  const file = fakeBuffer(1, 4000, 1000, () => 0.5);
  const [clip] = cutClip(ctx, file, [1, 2, 0.1], false, 0.68);
  const data = clip.buffer.getChannelData(0);
  assert.equal(data[data.length - 100], 0.5);
});

test("recortes de voz não se sobrepõem nem passam de 4,5 s", () => {
  for (const asset of ["monster", "child", "laugh"]) {
    const list = [...segmentsOf(asset)].sort((a, b) => a[0] - b[0]);
    for (const [start, duration] of list) {
      assert.ok(duration > 0.3 && duration <= 4.5, `${asset} ${start}+${duration}`);
    }
    for (let i = 1; i < list.length; i++)
      assert.ok(
        list[i][0] >= list[i - 1][0] + list[i - 1][1] - 0.001,
        `${asset}: ${list[i - 1][0]} invade ${list[i][0]}`,
      );
  }
});

test("rosnado de caça usa só trechos curtos; todos os índices existem", () => {
  const monster = segmentsOf("monster");
  for (const voice of monsterVoices)
    for (const kind of ["grunt", "growl", "roar"])
      for (const i of voice[kind]) {
        assert.ok(i >= 0 && i < monster.length, `índice ${i}`);
        if (kind === "growl")
          assert.ok(monster[i][1] / voice.rate <= 3.4, `rosnado ${i} longo demais`);
      }
});

test("risadas curtas cabem numa aparição; as longas ficam pra distância", () => {
  const laugh = segmentsOf("laugh");
  assert.ok(laughPools.short.length >= 3 && laughPools.far.length >= 2);
  for (const i of laughPools.short) assert.ok(laugh[i][1] <= 3.1, `curta ${i}`);
  for (const i of [...laughPools.short, ...laughPools.far])
    assert.ok(i >= 0 && i < laugh.length);
  assert.equal(
    new Set([...laughPools.short, ...laughPools.far]).size,
    laugh.length,
    "toda risada pertence a um grupo",
  );
});

test("o Firewall não grunhe no começo da fase; o reforço se anuncia", () => {
  assert.equal(firstVoiceAt(10, true, 0), 38);
  assert.equal(firstVoiceAt(10, true, 1), 52);
  assert.equal(firstVoiceAt(10, false, 0), 13);
  assert.equal(firstVoiceAt(10, false, 1), 17);
});

test("nextVoiceAt espera a fala acabar antes de agendar a próxima", () => {
  assert.equal(nextVoiceAt(10, 2, true, 0), 12.8);
  assert.equal(nextVoiceAt(10, 2, true, 1), 14);
  assert.equal(nextVoiceAt(10, 2, false, 0), 18);
  assert.equal(nextVoiceAt(10, 2, false, 1), 26);
  assert.equal(nextVoiceAt(10, 0, true, 0), 10.8);
});

test("voiceMix: distância, parede e lado decidem volume, abafamento e pan", () => {
  const out = { gain: 0, cutoff: 0, pan: 0 };
  assert.equal(voiceMix("grunt", 40, 0, false, out), out);
  assert.equal(out.gain, 0);
  voiceMix("growl", 4, 3, false, out);
  const open = out.gain;
  assert.equal(out.pan, 1);
  assert.ok(open > 0.5 && out.cutoff > 5000);
  voiceMix("growl", 4, -3, true, out);
  assert.equal(out.pan, -1);
  assert.ok(Math.abs(out.gain - open * 0.5) < 1e-9);
  assert.equal(out.cutoff, 520);
  voiceMix("growl", 12, 0, false, out);
  assert.ok(out.gain < open);
  // O rugido chega mais longe que o grunhido.
  voiceMix("roar", 30, 0, false, out);
  const roar = out.gain;
  voiceMix("grunt", 30, 0, false, out);
  assert.ok(roar > 0 && out.gain === 0);
});
