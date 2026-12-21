import { radioBank, type Voice } from "./dialogue";
import { scream } from "./scream";
import { CAPTURE, captureImpact, capturePulse } from "./capture";
import { shots } from "./prologue";

const transitions = new Map([
  ["PULSE|DESVIO COMPORTAMENTAL. INICIANDO RESET.", "reset"],
  ["ÍRIS|KAI! Não deixa eles reiniciarem você!", "alerta"],
  ["THE ECHO|Ela não contou.", "eco"],
  ["KAI|Íris. Eu morri?", "kai"],
  ["ÍRIS|Tô. Morri tentando tirar você daqui na primeira vez.", "iris"],
]);
// Antecipar o download no menu sem criar AudioContext antes do primeiro gesto.
const files = [...shots.map((s) => s.clip), ...transitions.values()].map(
  (name) => ({
    name,
    bytes: fetch("/audio/" + name + ".mp3")
      .then((r) => (r.ok ? r.arrayBuffer() : null))
      .catch(() => null),
  }),
);
export class AudioEngine {
  private c = new AudioContext();
  private readonly shrieks: AudioBuffer[];
  private radio = radioBank(this.c);
  private nextBlip = 0;
  private clips = new Map<string, AudioBuffer>();
  private speaking?: AudioBufferSourceNode;
  private cue = 0;
  voice(name?: string) {
    this.speaking?.stop();
    this.speaking = undefined;
    const cue = ++this.cue;
    if (!name) return 0;
    const start = this.c.currentTime;
    const play = () => {
      const clip = this.clips.get(name);
      if (!clip || cue !== this.cue) return 0;
      const src = this.c.createBufferSource();
      src.buffer = clip;
      src.connect(this.master);
      src.start(0, this.c.currentTime - start);
      this.speaking = src;
      src.onended = () => {
        src.disconnect();
        if (this.speaking === src) this.speaking = undefined;
      };
      return clip.duration;
    };
    const duration = play();
    if (!duration && name === shots[0].clip) window.setTimeout(play, 120);
    return duration;
  }
  line(speaker: string, message: string) {
    return this.voice(transitions.get(speaker + "|" + message));
  }
  blip(id: Voice, pitch: number) {
    if (this.speaking) return;
    if (this.c.currentTime < this.nextBlip) return;
    this.nextBlip = this.c.currentTime + 0.038;
    const src = this.c.createBufferSource();
    src.buffer = this.radio.get(id)!;
    src.playbackRate.value = pitch;
    src.connect(this.master);
    src.start();
  }
  private master = this.c.createGain();
  private noise = this.c.createBuffer(1, this.c.sampleRate, this.c.sampleRate);
  private near = this.c.createGain();
  private muffled = this.c.createBiquadFilter();
  private space = this.c.createGain();
  private pan = this.c.createStereoPanner();
  private hum = this.c.createOscillator();
  private beat = 0;
  private dread = this.c.createGain();
  private cutoff = this.c.createBiquadFilter();
  private strike = 0;
  private reversal = 0;
  private close = false;
  private nextKnock = 0;
  private nextPulse = 0;
  private nextMachine = 0;
  private wind = this.c.createGain();
  private nextSpatial = 0;
  private next = 0;
  private last = -2;
  private combo = 0;
  constructor() {
    for (const { name, bytes } of files) {
      void bytes
        .then(async (data) => {
          if (data)
            this.clips.set(name, await this.c.decodeAudioData(data.slice(0)));
        })
        .catch(() => {}); // Sem arquivo ou codec disponível, manter o rádio.
    }
    this.shrieks = Array.from({ length: 7 }, (_, kind) => scream(this.c, kind));
    const data = this.noise.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    const limit = this.c.createDynamicsCompressor();
    this.master.gain.value = 0.46;
    this.dread.gain.value = 0;
    this.cutoff.type = "lowpass";
    this.cutoff.frequency.value = 240;
    this.cutoff.connect(this.dread).connect(this.master);
    // Cluster desafinado em torno de ré. O filtro abre ao encurtar a distância.
    for (const hz of [
      36.71, 73.42, 74.2, 110.2, 155.57, 294.1, 311.44, 594.6,
    ]) {
      const o = this.c.createOscillator(),
        amp = this.c.createGain(),
        pan = this.c.createStereoPanner();
      o.frequency.value = hz;
      o.type = hz < 40 ? "sine" : "sawtooth";
      amp.gain.value =
        hz < 40 ? 0.24 : hz < 100 ? 0.084 : hz < 260 ? 0.044 : 0.022;
      pan.pan.value = hz < 70 ? 0 : Math.sin(hz * 2) * 0.66;
      o.connect(amp).connect(pan).connect(this.cutoff);
      o.start();
    }
    this.master.connect(limit).connect(this.c.destination);
    this.hum.type = "triangle";
    this.hum.frequency.value = 48;
    this.near.gain.value = 0;
    this.muffled.type = "lowpass";
    this.muffled.frequency.value = 3200;
    this.hum
      .connect(this.near)
      .connect(this.pan)
      .connect(this.muffled)
      .connect(this.space)
      .connect(this.master);
    const echo = this.c.createDelay(0.4),
      tail = this.c.createGain();
    echo.delayTime.value = 0.133;
    tail.gain.value = 0.19;
    this.space.connect(echo).connect(tail).connect(this.master);
    this.hum.start();
    const air = this.c.createBufferSource(),
      filter = this.c.createBiquadFilter();
    air.buffer = this.noise;
    air.loop = true;
    filter.type = "lowpass";
    filter.frequency.value = 412;
    this.wind.gain.value = 0;
    air.connect(filter).connect(this.wind).connect(this.master);
    air.start();
    for (const hz of [54.7, 55.25, 109.6]) {
      const osc = this.c.createOscillator(),
        gain = this.c.createGain();
      osc.frequency.value = hz;
      gain.gain.value = hz > 100 ? 0.027 : 0.052;
      osc.connect(gain).connect(this.wind);
      osc.start();
    }
  }
  resume() {
    void this.c.resume();
  }
  pause() {
    void this.c.suspend();
  }
  mute(off: boolean, volume = 100) {
    this.master.gain.setTargetAtTime(
      off ? 0 : (0.46 * volume) / 100,
      this.c.currentTime,
      0.02,
    );
  }
  dispose() {
    this.voice();
    void this.c.close();
  }
  private tone(
    f: number,
    end: number,
    d: number,
    v: number,
    type: OscillatorType = "sine",
    delay = 0,
    output: AudioNode = this.master,
  ) {
    const c = this.c,
      t = c.currentTime + delay,
      o = c.createOscillator(),
      g = c.createGain();
    o.type = type;
    o.frequency.setValueAtTime(f, t);
    o.frequency.exponentialRampToValueAtTime(end, t + d);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(v, t + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0001, t + d);
    o.connect(g).connect(output);
    o.start(t);
    o.stop(t + d + 0.01);
  }
  private hiss(hz: number, d: number, v: number, delay = 0) {
    const c = this.c,
      t = c.currentTime + delay,
      o = c.createBufferSource(),
      g = c.createGain(),
      filter = c.createBiquadFilter();
    o.buffer = this.noise;
    filter.type = "bandpass";
    filter.frequency.value = hz;
    filter.Q.value = 1;
    g.gain.setValueAtTime(v, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + d);
    o.connect(filter).connect(g).connect(this.master);
    o.start(t, Math.random() * 0.1, d);
  }
  // Corpo de ruído com filtro descendo: peso do golpe, sempre pelo master (mute/volume).
  private burst(hz: number, endHz: number, d: number, v: number, delay = 0) {
    const c = this.c,
      t = c.currentTime + delay,
      o = c.createBufferSource(),
      g = c.createGain(),
      filter = c.createBiquadFilter();
    o.buffer = this.noise;
    o.loop = true;
    filter.type = "lowpass";
    filter.Q.value = 0.8;
    filter.frequency.setValueAtTime(hz, t);
    filter.frequency.exponentialRampToValueAtTime(Math.max(40, endHz), t + d);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(v, t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t + d);
    o.connect(filter).connect(g).connect(this.master);
    o.start(t, Math.random() * 0.2);
    o.stop(t + d + 0.02);
  }
  introCue(shot: number) {
    const now = this.c.currentTime;
    this.wind.gain.setTargetAtTime(
      shot === 0 ? 0.36 : shot === 1 ? 0.21 : 0,
      now,
      0.055,
    );
    if (shot < 0) return;
    this.stopScore();
    this.near.gain.setTargetAtTime(0, now, 0.02);
    this.dread.gain.setTargetAtTime(shot === 2 ? 0.04 : 0.14, now, 0.08);
    if (shot === 0) {
      this.tone(92, 38, 1.5, 0.37);
    }
    if (shot === 1) {
      this.hiss(3300, 0.62, 0.57);
      this.tone(162, 31, 1.05, 0.62);
      this.tone(730, 52, 0.5, 0.107, "sawtooth");
    }
    if (shot === 2) {
      this.hiss(970, 0.24, 0.44);
      this.tone(111, 37, 1.8, 0.45);
      this.tone(930, 903, 0.52, 0.06);
    }
    if (shot === 3) {
      this.tone(104, 46, 0.39, 0.38);
      this.tone(82, 39, 0.29, 0.25, "sine", 0.21);
    }
  }
  step() {
    this.hiss(1200, 0.14, 0.23);
    this.tone(151, 48, 0.17, 0.26);
    this.tone(723, 710, 0.15, 0.037, "triangle");
  }
  interference() {
    this.hiss(1400, 0.44, 0.11);
  }
  warning() {
    this.tone(690, 1460, 0.24, 0.13, "sine");
  }
  decoy() {
    this.blip("ÍRIS", 0.78);
    this.tone(513, 290, 0.38, 0.061, "triangle", 0.12);
    this.interference();
  }
  lift() {
    this.stopScore();
    this.next = 0;
    this.near.gain.setTargetAtTime(0, this.c.currentTime, 0.025);
    this.hiss(180, 0.8, 0.36);
    this.tone(92, 27, 1.48, 0.46, "triangle");
    this.tone(628, 621, 0.93, 0.083, "sine", 0.28);
  }
  door() {
    this.tone(87, 35, 0.84, 0.44, "triangle");
    this.hiss(350, 0.77, 0.38);
    this.tone(308, 109, 0.47, 0.13, "sawtooth", 0.12);
    this.tone(112, 48, 0.24, 0.41, "sine", 0.57);
  }
  click() {
    this.hiss(2900, 0.065, 0.4);
    this.tone(392, 173, 0.05, 0.13, "square", 0.03);
  }
  collect() {
    const t = this.c.currentTime;
    this.combo = t - this.last < 1.7 ? Math.min(this.combo + 1, 7) : 0;
    this.last = t;
    const f = 708 * 2 ** (this.combo / 12);
    this.tone(f, f, 0.49, 0.23);
    this.tone(f * 1.5, f * 1.5, 0.66, 0.1, "sine", 0.045);
    this.tone(f * 2, f * 2, 0.27, 0.06, "sine", 0.08);
  }
  codec() {
    this.tone(1060, 1170, 0.07, 0.08);
    this.tone(1450, 1430, 0.115, 0.054, "sine", 0.085);
  }
  transition() {
    this.beat = 0;
    this.next = 0;
    this.tone(89, 26, 0.82, 0.65, "triangle");
    this.tone(254, 701, 0.6, 0.12, "sawtooth");
    this.hiss(1400, 0.55, 0.32);
  }
  private stopScore() {
    this.close = false;
    this.dread.gain.setTargetAtTime(0, this.c.currentTime, 0.035);
    this.next = 0;
    this.beat = 0;
  }
  private swell(freq: number, end: number, volume: number, duration: number) {
    const c = this.c,
      t = c.currentTime,
      o = c.createOscillator(),
      g = c.createGain();
    o.type = "sawtooth";
    o.frequency.setValueAtTime(freq, t);
    o.frequency.exponentialRampToValueAtTime(end, t + duration);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(volume, t + duration * 0.86);
    g.gain.exponentialRampToValueAtTime(0.0001, t + duration);
    o.connect(g).connect(this.cutoff);
    o.start();
    o.stop(t + duration);
  }
  capture(floor: number) {
    this.stopScore();
    const t = this.c.currentTime;
    for (const bus of [this.wind, this.near, this.dread, this.space])
      bus.gain.setTargetAtTime(0, t, 0.008);
    const source = this.c.createBufferSource();
    source.buffer = this.shrieks[floor];
    source.connect(this.master);
    source.start(t + CAPTURE.start);
    this.tone(136, 26, 0.64, 0.48, "sine", CAPTURE.start + 0.008);
    this.tone(390, 38, 0.13, 0.23, "triangle", 0.746);
    // Impacto sincronizado com o soco de FOV/tremor e com o flash na cor do andar.
    const pulse = capturePulse(floor),
      hit = captureImpact(floor),
      weight = pulse.weight,
      pitch = pulse.pitch,
      body = 0.58 + 0.14 * weight;
    this.tone(96 * pitch, 23, body, 0.88 * weight, "sine", hit);
    this.tone(184 * pitch, 34, 0.4, 0.52 * weight, "triangle", hit);
    this.tone(370 * pitch, 58, 0.19, 0.26 * weight, "sawtooth", hit);
    this.burst(2800 * pitch, 190, 0.44, 0.78 * weight, hit);
    this.hiss(4100 * pitch, 0.3, 0.44 * weight, hit);
    this.hiss(860 * pitch, 0.52, 0.34 * weight, hit + 0.012);
    // Golpes secundários (segunda mordida, saltos do Mímico, coroa do Arconte).
    for (const [at, gain] of pulse.echo ?? []) {
      this.tone(72 * pitch, 26, 0.34, 0.42 * weight * gain, "sine", hit + at);
      this.tone(
        210 * pitch,
        48,
        0.2,
        0.22 * weight * gain,
        "sawtooth",
        hit + at,
      );
    }
  }
  end(win: boolean) {
    this.stopScore();
    this.wind.gain.setTargetAtTime(0, this.c.currentTime, 0.14);
    this.near.gain.setTargetAtTime(0, this.c.currentTime, 0.02);
    if (win) {
      [330, 495, 660, 988].forEach((f, i) =>
        this.tone(f, f, 1.5, 0.25, "sine", i * 0.11),
      );
    } else {
      this.tone(180, 24, 0.72, 0.68, "sawtooth");
      this.hiss(670, 0.85, 1);
      this.hiss(3800, 0.46, 0.6);
    }
  }
  rush(pan: number) {
    this.pan.pan.setTargetAtTime(pan, this.c.currentTime, 0.035);
    this.tone(183, 37, 0.48, 0.42, "triangle", 0, this.pan);
    this.tone(393, 111, 0.55, 0.072, "sawtooth", 0.018, this.pan);
  }
  update(
    act: number,
    distance: number,
    pan: number,
    floor: number,
    blocked: boolean,
  ) {
    const t = this.c.currentTime,
      k = Math.max(0, 1 - distance / 24) * (blocked ? 0.27 : 1);
    if (t >= this.nextSpatial) {
      this.nextSpatial = t + 1 / 48;
      this.muffled.frequency.setTargetAtTime(
        blocked ? 270 : 580 + 6200 * k * k,
        t,
        0.085,
      );
      this.space.gain.setTargetAtTime(blocked ? 0.35 : 0.35 + 0.8 * k, t, 0.09);
      const tension = Math.min(
        1,
        k * 1.08 + (act === 2 ? 0.3 : act ? 0.14 : 0),
      );
      this.cutoff.frequency.setTargetAtTime(
        152 + 2150 * tension ** 2 + 0.036 * 1000 * Math.sin(t * 3),
        t,
        0.085,
      );
      this.dread.gain.setTargetAtTime(
        (act ? 0.28 : 0.035) + tension * (0.79 + 0.14 * Math.sin(8 * t)),
        t,
        0.14,
      );
      if (!blocked && distance < 7 && !this.close) {
        this.close = true;
        if (t > this.strike) {
          this.strike = t + 4.2;
          this.tone(801, 112, 0.71, 0.115, "sawtooth", 0, this.pan);
          this.tone(101, 29, 1.4, 0.61, "sine");
          this.hiss(2040, 0.88, 0.48);
        }
      }
      if (blocked || distance > 12) this.close = false;
      if (t >= this.reversal && (act || k > 0.33)) {
        this.reversal = t + 4.9 - tension * 2.6;
        this.swell(
          118 + floor * 33,
          512 + floor * 68,
          0.076,
          2.23 - tension * 0.79,
        );
        this.swell(152, 547, 0.043, 2.2 - tension * 0.79);
      }
      this.wind.gain.setTargetAtTime(
        (0.33 + 0.09 * Math.sin(t * 0.67)) * (act ? 0.49 : 1),
        t,
        0.2,
      );
      this.pan.pan.setTargetAtTime(Math.max(-1, Math.min(1, pan)), t, 0.07);
      this.near.gain.setTargetAtTime(
        k * k * (0.45 + 0.18 * Math.sin(t * (7 + k * 17))),
        t,
        0.04,
      );
      this.hum.frequency.setTargetAtTime(43 + 64 * k * k, t, 0.08);
    }
    if (t > this.nextKnock) {
      this.nextKnock = t + 4 + Math.random() * 6;
      const hz = 156 + Math.random() * 87;
      this.tone(hz, hz * 0.87, 1.5, 0.056, "triangle");
      this.tone(hz * 2.37, hz * 2.31, 0.86, 0.035, "sine", 0.044);
      this.tone(hz, hz * 0.85, 0.92, 0.019, "triangle", 0.36);
    }
    const urgent = act
      ? Math.max(0, 1 - distance / 12) * (blocked ? 0.22 : 1)
      : 0;
    const escape = act === 2;
    if (k > 0.25 && t > this.nextPulse) {
      this.nextPulse = t + Math.max(0.29, 1.14 - k * 0.78 - urgent * 0.19);
      this.tone(91, 38, 0.26, k * 0.35 + urgent * 0.17);
      this.tone(
        78,
        32,
        0.21,
        k * 0.26 + urgent * 0.11,
        "sine",
        0.144 - urgent * 0.054,
      );
      if (urgent > 0.12)
        this.tone(259, 381, 0.24, urgent * 0.105, "triangle", 0.02, this.pan);
    }
    if (k > 0.09 && t > this.nextMachine) {
      this.nextMachine = t + 1.75 - k * 1.14;
      if (floor === 0) {
        this.tone(237, 56, 0.33, k * 0.24, "triangle", 0, this.pan);
        this.tone(518, 409, 0.44, k * 0.08, "triangle", 0.12, this.pan);
      } else if (floor === 1) {
        for (let j = 0; j < 3; j++)
          this.tone(
            750 - j * 93,
            282,
            0.12,
            k * 0.076,
            "triangle",
            j * 0.095,
            this.pan,
          );
      } else if (floor === 3) {
        // O Mímico devolve o passo com um pequeno atraso.
        for (const delay of [0, 0.17, 0.46])
          this.tone(117, 41, 0.16, k * 0.28, "triangle", delay, this.pan);
      } else if (floor === 4) {
        for (const hz of [411, 422])
          this.tone(hz, hz * 0.68, 0.74, k * 0.061, "sine", 0, this.pan);
      } else if (floor === 5) {
        for (const delay of [0, 0.09])
          this.tone(89, 559, 0.29, k * 0.095, "sawtooth", delay, this.pan);
      } else if (floor === 6) {
        for (const hz of [62, 93, 129])
          this.tone(hz, hz * 0.72, 0.95, k * 0.16, "triangle", 0, this.pan);
      } else {
        this.tone(178, 46, 0.91, k * 0.124, "sawtooth", 0, this.pan);
        this.tone(83, 39, 1.04, k * 0.27, "triangle", 0, this.pan);
      }
    }
    if (t < this.next) return;
    if (!act && k < 0.25) {
      this.next = t + 0.31;
      return;
    }
    const n = this.beat++ % 16;
    const span =
      30 /
      ((escape ? 178 : act ? 125 : 108) + k * 54 + floor * 6 + urgent * 37);
    this.next = Math.max(t, this.next) + span;
    const chord = [73.42, 69.3, 73.42, 77.78, 73.42, 73.42, 51.91, 55][n % 8];
    if (escape && n % 2 === 1) this.hiss(1840, 0.075, 0.19);
    if ([0, 3, 6, 8, 9, 12, 14].includes(n) || (escape && n % 2 === 0)) {
      this.tone(
        escape ? 174 : 138,
        32,
        escape ? 0.16 : 0.34,
        escape ? 0.53 : 0.16 + k * 0.42,
      );
      this.tone(
        chord * 1.02,
        chord * 0.98,
        escape ? 0.16 : 0.47,
        0.17,
        "triangle",
      );
      this.hiss(478, escape ? 0.08 : 0.16, 0.11 + k * 0.2);
    }
    if (n === 2 || n === 7 || n === 13 || (k > 0.64 && n % 2 === 0)) {
      this.tone(
        chord * 4,
        chord * 3.6,
        span * (escape ? 0.84 : 1.87),
        0.16,
        "sawtooth",
        0,
        this.cutoff,
      );
      this.tone(
        chord * 4.24,
        chord * 3.97,
        span * (escape ? 0.75 : 1.8),
        0.102,
        "sawtooth",
        0.014,
        this.cutoff,
      );
    }
    if (n === 0 || n === 11) this.hiss(3420, 0.67, 0.079 + k * 0.13);
  }
}
