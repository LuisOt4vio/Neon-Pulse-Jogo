import type { Noise } from "./recall";
import {
  audioFiles,
  laughPools,
  level,
  monsterVoices,
  prepareClips,
  voiceMix,
  type Asset,
  type Clip,
  type Growl,
} from "./audioAssets";
import { radioBank, type Voice } from "./dialogue";
import { scream } from "./scream";
import { CAPTURE, captureImpact, capturePulse } from "./capture";
import { blows, type Blow } from "./maul";
import { finish, type SoundPrefs } from "./soundOutput";
import { loudness, type SoundChannel } from "./settings";
import type { ApparitionKind } from "./horror";

type Ambience = "room" | "hunt" | "escape";
type PlayingClip = { source: AudioBufferSourceNode; gain: GainNode };
// Voz de um Firewall em andamento: filtro, pan e volume seguem o monstro.
type VoiceBus = {
  filter: BiquadFilterNode;
  panner: StereoPannerNode;
  level: GainNode;
  kind: Growl;
  until: number;
};
export type RoomSound = {
  cell: number;
  zone: number;
  variant: number;
  distance: number;
  pan: number;
  blocked: boolean;
};
type RoomProbe = (activeCell?: number) => RoomSound | undefined;

const transitions = new Map([
  ["PULSE|DESVIO COMPORTAMENTAL. INICIANDO RESET.", "reset"],
  ["ÍRIS|KAI! Não deixa eles reiniciarem você!", "alerta"],
  ["THE ECHO|Ela não contou.", "eco"],
  ["ÍRIS|Tô. Morri tentando tirar você daqui na primeira vez.", "iris"],
]);
// Antecipar o download no menu sem criar AudioContext antes do primeiro gesto.
const files = [...transitions.values()].map((name) => ({
  name,
  bytes: fetch("/audio/" + name + ".mp3")
    .then((r) => (r.ok ? r.arrayBuffer() : null))
    .catch(() => null),
}));
export class AudioEngine {
  private c = new AudioContext();
  private readonly shrieks = new Map<number, AudioBuffer>();
  private radio = radioBank(this.c);
  private nextBlip = 0;
  private clips = new Map<string, AudioBuffer>();
  private voiceGain = new Map<string, number>();
  private assets = new Map<Asset, Clip[]>();
  private loops = new Map<Asset, { gain: GainNode; amount: number }>();
  private stepIndex = 0;
  private heartIndex = 0;
  private nextBreath = 0;
  private pauseTimer = 0;
  private timers = new Set<number>();
  private disposed = false;
  private speaking?: AudioBufferSourceNode;
  private cue = 0;
  voice(name?: string) {
    this.speaking?.stop();
    this.speaking = undefined;
    const cue = ++this.cue;
    this.atmosphere.gain.setTargetAtTime(1, this.c.currentTime, 0.17);
    if (!name) return 0;
    const start = this.c.currentTime;
    const play = () => {
      const clip = this.clips.get(name);
      if (!clip || cue !== this.cue) return 0;
      const src = this.c.createBufferSource();
      src.buffer = clip;
      const offset = this.c.currentTime - start;
      if (offset >= clip.duration || this.c.state === "closed") return 0;
      const gain = this.c.createGain();
      gain.gain.value = this.voiceGain.get(name) ?? 1;
      src.connect(gain).connect(this.voiceOut);
      src.start(0, offset);
      this.speaking = src;
      this.atmosphere.gain.setTargetAtTime(0.32, this.c.currentTime, 0.055);
      src.onended = () => {
        src.disconnect();
        gain.disconnect();
        if (this.speaking === src) {
          this.speaking = undefined;
          this.atmosphere.gain.setTargetAtTime(1, this.c.currentTime, 0.23);
        }
      };
      return clip.duration;
    };
    return play();
  }
  private later(callback: () => void, delay: number) {
    const id = window.setTimeout(() => {
      this.timers.delete(id);
      callback();
    }, delay);
    this.timers.add(id);
    return id;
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
    src.connect(this.voiceOut);
    src.start();
  }
  private master = this.c.createGain();
  private sceneMix = this.c.createGain();
  private atmosphere = this.c.createGain();
  private limit = this.c.createDynamicsCompressor();
  // Um volume por tipo de som. O destino muda: a trilha e a sala abaixam
  // quando alguém fala, e o susto não passa pela mistura da cena.
  private buses: [SoundChannel, GainNode][] = [];
  private bus(channel: SoundChannel, out: AudioNode) {
    const gain = this.c.createGain();
    gain.connect(out);
    this.buses.push([channel, gain]);
    return gain;
  }
  private musicOut = this.bus("music", this.atmosphere);
  private roomOut = this.bus("ambience", this.atmosphere);
  private heartOut = this.bus("body", this.atmosphere);
  private bodyOut = this.bus("body", this.sceneMix);
  private voiceOut = this.bus("voices", this.sceneMix);
  private monsterOut = this.bus("monsters", this.sceneMix);
  private effectOut = this.bus("effects", this.sceneMix);
  private scareOut = this.bus("scares", this.master);
  private roomPan = this.c.createStereoPanner();
  private roomFilter = this.c.createBiquadFilter();
  private roomGain = this.c.createGain();
  private foot = this.c.createBiquadFilter();
  private stepFilter = {
    walk: this.c.createBiquadFilter(),
    run: this.c.createBiquadFilter(),
    sneak: this.c.createBiquadFilter(),
  };
  private transport = this.c.createGain();
  private noise = this.c.createBuffer(1, this.c.sampleRate, this.c.sampleRate);
  private near = this.c.createGain();
  private muffled = this.c.createBiquadFilter();
  private space = this.c.createGain();
  private pan = this.c.createStereoPanner();
  private hum = this.c.createOscillator();
  private dread = this.c.createGain();
  private cutoff = this.c.createBiquadFilter();
  private chaseUntil = 0;
  private ambience: Ambience = "room";
  private atmosphereClip?: PlayingClip;
  private roomCell?: number;
  private heardRooms = new Set<number>();
  private roomReady = 0;
  private threatReady = 0;
  private threatPending = false;
  private huntCooldown = 0;
  private fallbackUntil = 0;
  private effort = 0;
  private nextPulse = 0;
  private wind = this.c.createGain();
  private nextSpatial = 0;
  private last = -2;
  private combo = 0;
  constructor() {
    for (const { name, bytes } of files) {
      void bytes
        .then(async (data) => {
          if (!data || this.c.state === "closed") return;
          const decoded = await this.c.decodeAudioData(data.slice(0));
          this.clips.set(name, decoded);
          this.voiceGain.set(name, level(decoded, 0.135));
        })
        .catch(() => {}); // Sem arquivo ou codec disponível, manter o rádio.
    }

    const data = this.noise.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    this.master.gain.value = 0.46;
    this.dread.gain.value = 0;
    this.cutoff.type = "lowpass";
    this.cutoff.frequency.value = 240;
    this.cutoff.connect(this.dread).connect(this.musicOut);
    // Cluster desafinado em torno de ré. O filtro abre ao encurtar a distância.
    for (const hz of [36.71, 73.42, 110.2]) {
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
    this.atmosphere.connect(this.sceneMix);
    this.roomFilter.type = "lowpass";
    this.roomFilter.Q.value = 0.5;
    this.roomGain.gain.value = 0;
    this.roomPan
      .connect(this.roomFilter)
      .connect(this.roomGain)
      .connect(this.roomOut);
    this.foot.type = "highpass";
    this.foot.frequency.value = 65;
    this.foot.Q.value = 0.55;
    this.foot.connect(this.bodyOut);
    for (const mode of ["walk", "run", "sneak"] as const) {
      const filter = this.stepFilter[mode];
      filter.type = "lowpass";
      filter.frequency.value =
        mode === "walk" ? 1700 : mode === "run" ? 2350 : 480;
      filter.Q.value = 0.55;
      filter.connect(this.foot);
    }
    this.sceneMix.connect(this.master);
    this.transport.gain.value = 0;
    this.master
      .connect(this.limit)
      .connect(this.transport)
      .connect(this.c.destination);
    void this.loadEffects().catch(() => {});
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
      .connect(this.monsterOut);
    const echo = this.c.createDelay(0.4),
      tail = this.c.createGain();
    echo.delayTime.value = 0.133;
    tail.gain.value = 0.19;
    this.space.connect(echo).connect(tail).connect(this.monsterOut);
    this.hum.start();
    const air = this.c.createBufferSource(),
      filter = this.c.createBiquadFilter();
    air.buffer = this.noise;
    air.loop = true;
    filter.type = "lowpass";
    filter.frequency.value = 412;
    this.wind.gain.value = 0;
    air.connect(filter).connect(this.wind).connect(this.roomOut);
    air.start();
  }
  private async loadEffects() {
    const queue: Asset[] = [
      "steps",
      "scare",
      "room",
      "heart",
      "hunt",
      "metal",
      "escape",
      "breath",
      "child",
      "laugh",
      "monster",
    ];
    // Duas decodificações assíncronas por vez. Só os recortes úteis ficam na memória.
    const decoder = new OfflineAudioContext(2, 1, 24000);
    const worker = async () => {
      for (
        let asset = queue.shift();
        asset && this.c.state !== "closed";
        asset = queue.shift()
      ) {
        try {
          const response = await fetch(
            "/audio/" + encodeURIComponent(audioFiles[asset]),
          );
          if (!response.ok) continue;
          const decoded = await decoder.decodeAudioData(
            await response.arrayBuffer(),
          );
          if (this.disposed) return;
          const clips = prepareClips(this.c, decoded, asset);
          if (clips.length) this.assets.set(asset, clips);
        } catch {
          // O evento continua com síntese quando o arquivo ou o codec falhar.
        }
      }
    };
    await Promise.all([worker(), worker()]);
  }

  private mixLoop(asset: Asset, amount: number, fade: number) {
    const clip = this.assets.get(asset)?.[0];
    if (!clip) return;
    let loop = this.loops.get(asset);
    if (!loop && amount > 0.005) {
      const gain = this.c.createGain();
      gain.gain.value = 0;
      const source = this.c.createBufferSource();
      source.buffer = clip.buffer;
      source.loop = true;
      source
        .connect(gain)
        .connect(asset === "breath" ? this.bodyOut : this.musicOut);
      source.start();
      loop = { gain, amount: 0 };
      this.loops.set(asset, loop);
    }
    if (
      loop &&
      (amount === 0
        ? loop.amount !== 0
        : Math.abs(loop.amount - amount) > 0.012)
    ) {
      loop.amount = amount;
      loop.gain.gain.setTargetAtTime(
        amount * clip.gain,
        this.c.currentTime,
        fade,
      );
    }
  }

  private playClip(
    clip: Clip,
    amount: number,
    rate = 1,
    delay = 0,
    output: AudioNode = this.effectOut,
    detune = 0,
    max = Infinity,
    fade: readonly [number, number] = [0.005, 0.06],
  ): PlayingClip | undefined {
    const c = this.c,
      start = c.currentTime + delay;
    const source = c.createBufferSource(),
      gain = c.createGain();
    source.buffer = clip.buffer;
    source.playbackRate.value = rate;
    source.detune.value = detune;
    const duration = Math.min(
      max,
      clip.buffer.duration / (rate * 2 ** (detune / 1200)),
    );
    if (duration < 0.015) return;
    gain.gain.setValueAtTime(0, start);
    const attack = Math.min(fade[0], duration * 0.3);
    const release = Math.min(fade[1], duration * 0.46);
    const peak = clip.gain * amount;
    gain.gain.linearRampToValueAtTime(peak * 0.18, start + attack * 0.38);
    gain.gain.linearRampToValueAtTime(peak, start + attack);
    gain.gain.setValueAtTime(peak, start + duration - release);
    gain.gain.linearRampToValueAtTime(
      peak * 0.16,
      start + duration - release * 0.45,
    );
    gain.gain.linearRampToValueAtTime(0, start + duration);
    source.connect(gain).connect(output);
    source.onended = () => {
      source.disconnect();
      gain.disconnect();
    };
    source.start(start);
    source.stop(start + duration);
    return { source, gain };
  }

  resume() {
    window.clearTimeout(this.pauseTimer);
    if (this.c.state === "closed") return;
    void this.c.resume().catch(() => {});
    this.transport.gain.setTargetAtTime(1, this.c.currentTime, 0.025);
  }
  pause() {
    window.clearTimeout(this.pauseTimer);
    if (this.c.state !== "running") return;
    this.transport.gain.setTargetAtTime(0, this.c.currentTime, 0.012);
    this.pauseTimer = window.setTimeout(
      () => void this.c.suspend().catch(() => {}),
      85,
    );
  }
  /** Aplica todos os volumes dos Ajustes. */
  apply(p: SoundPrefs) {
    const t = this.c.currentTime;
    this.master.gain.setTargetAtTime(
      p.muted ? 0 : 0.46 * loudness(p.volume),
      t,
      0.02,
    );
    for (const [channel, gain] of this.buses)
      gain.gain.setTargetAtTime(loudness(p[channel]), t, 0.02);
    finish(this.master, this.limit, p);
  }
  dispose() {
    this.disposed = true;
    window.clearTimeout(this.pauseTimer);
    for (const id of this.timers) window.clearTimeout(id);
    this.timers.clear();
    this.voice();
    void this.c.close().catch(() => {});
  }
  private tone(
    f: number,
    end: number,
    d: number,
    v: number,
    type: OscillatorType = "sine",
    delay = 0,
    output: AudioNode = this.effectOut,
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
  private hiss(
    hz: number,
    d: number,
    v: number,
    delay = 0,
    output: AudioNode = this.effectOut,
  ) {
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
    o.connect(filter).connect(g).connect(output);
    o.start(t, Math.random() * 0.1, d);
  }
  // Corpo de ruído com filtro descendo: peso do golpe, sempre pelo master (mute/volume).
  private burst(
    hz: number,
    endHz: number,
    d: number,
    v: number,
    delay = 0,
    output: AudioNode = this.effectOut,
  ) {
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
    o.connect(filter).connect(g).connect(output);
    o.start(t, Math.random() * 0.2);
    o.stop(t + d + 0.02);
  }
  introCue(shot: number) {
    const now = this.c.currentTime;
    this.wind.gain.setTargetAtTime(
      [0.2, 0.24, 0.3, 0.16, 0, 0.1][shot] ?? 0,
      now,
      0.08,
    );
    if (shot < 0) {
      this.quietLoops();
      return;
    }
    this.stopScore();
    this.near.gain.setTargetAtTime(0, now, 0.02);
    this.dread.gain.setTargetAtTime(
      [0.16, 0.18, 0.2, 0.24, 0, 0.05][shot] ?? 0,
      now,
      shot === 4 ? 0.02 : 0.3,
    );
    if (shot === 0) this.tone(92, 38, 1.5, 0.37);
    if (shot === 4) this.quietLoops();
  }
  /** Cama sonora de uma memória; -1 devolve o silêncio da cabine. */
  recallBed(floor: number) {
    const now = this.c.currentTime;
    this.wind.gain.setTargetAtTime(
      [0.12, 0.05, 0.16, 0.1, 0.2, 0.08, 0.14][floor] ?? 0,
      now,
      0.4,
    );
    this.dread.gain.setTargetAtTime(
      [0.12, 0.2, 0.16, 0.14, 0.1, 0.16, 0.24][floor] ?? 0,
      now,
      0.4,
    );
  }
  /** Golpes, batimentos e objetos das cenas da abertura e das memórias. */
  filmHit(kind: Noise) {
    switch (kind) {
      case "click":
        this.click();
        break;
      case "spark":
        this.spark();
        break;
      case "door":
        this.door();
        break;
      case "denied":
        this.keypad(false);
        break;
      case "step":
        this.step("sneak");
        break;
      case "static":
        this.staticBurst();
        break;
      case "glass":
        // Palma no vidro grosso: baque abafado e um tinido que demora a morrer.
        this.tone(168, 82, 0.2, 0.36, "sine");
        this.tone(1480, 1420, 0.5, 0.045, "sine", 0.01);
        this.tone(2310, 2250, 0.34, 0.022, "sine", 0.015);
        this.hiss(540, 0.12, 0.2);
        break;
      case "dial":
        this.tone(770, 770, 0.1, 0.06, "sine");
        this.tone(1336, 1336, 0.1, 0.05, "sine");
        break;
      case "chain":
        for (let i = 0; i < 4; i++)
          this.tone(
            2600 + i * 370,
            2100 + i * 290,
            0.09,
            0.035,
            "triangle",
            i * 0.045,
          );
        break;
      case "drain":
        // Bomba da transferência puxando.
        this.hiss(240, 1.3, 0.24);
        this.tone(58, 44, 1.5, 0.22, "triangle");
        this.tone(116, 90, 1.2, 0.06, "sawtooth", 0.1);
        break;
      case "slam":
        // Comporta de aço batendo no piso: pancada grave e ressonância.
        this.tone(88, 30, 0.6, 0.6);
        this.tone(412, 176, 0.42, 0.13, "square");
        this.tone(1130, 640, 0.3, 0.05, "triangle", 0.02);
        this.hiss(1500, 0.22, 0.42);
        break;
      case "scuff":
        // Pano e pele arrastando no chão.
        this.hiss(620, 0.3, 0.17);
        this.hiss(1800, 0.14, 0.07);
        break;
      case "wall":
        this.tone(140, 48, 0.32, 0.42, "triangle");
        this.hiss(900, 0.16, 0.3);
        break;
      case "fall":
        this.tone(96, 34, 0.5, 0.5);
        this.hiss(420, 0.4, 0.34);
        this.tone(1900, 700, 0.07, 0.06, "square", 0.24);
        break;
      case "blow":
        this.tone(70, 24, 0.9, 0.75);
        this.tone(210, 40, 0.22, 0.4, "square");
        this.hiss(700, 0.3, 0.6);
        break;
      case "heart":
        this.tone(74, 40, 0.24, 0.42, "sine");
        this.tone(62, 34, 0.22, 0.3, "sine", 0.22);
        break;
      case "flat":
        this.tone(880, 880, 0.95, 0.05, "sine");
    }
  }
  step(mode: "walk" | "run" | "sneak" = "walk") {
    const clips = this.assets.get("steps");
    const rate = 0.96 + Math.random() * 0.1;
    const strength = mode === "run" ? 1.0 : mode === "sneak" ? 0.3 : 0.74;
    if (clips?.length) {
      const split = Math.max(1, clips.length - 5);
      const clip =
        clips[
          mode === "run"
            ? split + (this.stepIndex++ % Math.max(1, clips.length - split))
            : this.stepIndex++ % split
        ] ?? clips[0];
      this.playClip(
        clip,
        strength,
        rate * (mode === "run" ? 0.98 : 1),
        0,
        this.stepFilter[mode],
      );
      return;
    }
    this.hiss(
      mode === "sneak" ? 370 : 630,
      0.075,
      0.18 * strength,
      0,
      this.stepFilter[mode],
    );
    this.tone(
      115 * rate,
      44,
      0.09,
      0.17 * strength,
      "sine",
      0,
      this.stepFilter[mode],
    );
  }

  breathing(running: boolean, fatigue: number, dt: number) {
    // Depois de correr, a respiração pesada continua enquanto o fôlego volta.
    const target = running
      ? 0.27 + fatigue * 0.73
      : Math.max(0, fatigue - 0.3) * 0.62;
    this.effort +=
      (target - this.effort) * (1 - Math.exp(-dt / (running ? 0.66 : 3.1)));
    const t = this.c.currentTime;
    if (t < this.nextBreath) return;
    if (this.assets.has("breath")) {
      this.nextBreath = t + 0.085;
      this.mixLoop("breath", Math.max(0, this.effort - 0.24) * 0.42, 0.25);
    } else if (running && this.effort > 0.55) {
      this.nextBreath = t + 1.32;
      this.hiss(660, 0.3, 0.023 + this.effort * 0.036, 0, this.bodyOut);
    }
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
    this.near.gain.setTargetAtTime(0, this.c.currentTime, 0.025);
    this.quietLoops();
    this.hiss(180, 0.8, 0.36);
    this.tone(92, 27, 1.48, 0.46, "triangle");
    this.tone(628, 621, 0.93, 0.083, "sine", 0.28);
  }
  /**
   * Porta: trinco, ar comprimido, folha correndo no trilho e batida seca. Só
   * ruído e golpes curtos: nota longa grave aqui soa como bicho rosnando.
   */
  door() {
    const c = this.c,
      t = c.currentTime;
    this.hiss(2600, 0.05, 0.3);
    this.tone(1250, 720, 0.04, 0.05, "square", 0.01);
    this.hiss(5200, 0.34, 0.15, 0.05);
    const roll = c.createBufferSource(),
      band = c.createBiquadFilter(),
      gain = c.createGain();
    roll.buffer = this.noise;
    roll.loop = true;
    band.type = "bandpass";
    band.Q.value = 0.5;
    band.frequency.setValueAtTime(700, t);
    band.frequency.linearRampToValueAtTime(1300, t + 1);
    gain.gain.setValueAtTime(0, t);
    gain.gain.linearRampToValueAtTime(0.13, t + 0.2);
    gain.gain.setValueAtTime(0.13, t + 0.9);
    gain.gain.linearRampToValueAtTime(0, t + 1.08);
    roll.connect(band).connect(gain).connect(this.effectOut);
    roll.onended = () => {
      roll.disconnect();
      band.disconnect();
      gain.disconnect();
    };
    roll.start(t);
    roll.stop(t + 1.1);
    this.tone(92, 44, 0.13, 0.4, "sine", 1.04);
    this.hiss(1100, 0.1, 0.36, 1.04);
    this.hiss(3400, 0.05, 0.14, 1.06);
  }
  /** Estrutura cedendo: o gemido de metal da sobrecarga. */
  strain() {
    const clip = this.assets.get("metal")?.[0];
    if (clip) this.playClip(clip, 0.87, 0.91);
    this.tone(87, 35, 0.84, clip ? 0.19 : 0.44, "triangle");
    if (!clip) this.hiss(350, 0.77, 0.38);
    this.tone(308, 109, 0.47, 0.13, "sawtooth", 0.12);
    this.tone(112, 48, 0.24, 0.41, "sine", 0.57);
  }
  /** Faísca do painel de fios: estalo seco e chiado alto. */
  spark() {
    this.hiss(5200, 0.16, 0.5);
    this.hiss(1800, 0.34, 0.24, 0.03);
    this.tone(130, 58, 0.3, 0.26, "square");
    this.tone(2600, 800, 0.08, 0.07, "sawtooth", 0.02);
  }
  /** Painel do elevador: bipe grave duplo (certo) ou zumbido (errado). */
  keypad(ok: boolean) {
    if (ok) {
      this.tone(196, 196, 0.12, 0.2, "square");
      this.tone(147, 147, 0.2, 0.2, "square", 0.15);
    } else {
      this.tone(92, 86, 0.5, 0.24, "sawtooth");
      this.hiss(820, 0.34, 0.12);
    }
  }
  /** Lâmpada do sequenciador: um tom por cor. */
  lamp(i: number) {
    const f = [262, 330, 392, 494][i % 4];
    this.tone(f, f, 0.32, 0.16, "triangle");
    this.tone(f * 2, f * 2, 0.18, 0.04, "sine", 0.01);
  }
  /** Tique da válvula, subindo com a pressão. */
  pressure(level: number) {
    const f = 240 + level * 95;
    this.tone(f, f * 0.94, 0.05, 0.08, "square");
    this.hiss(900 + level * 300, 0.06, 0.05);
  }
  /** Chiado da memória fora de sintonia. */
  staticBurst() {
    this.hiss(2400, 0.7, 0.32);
    this.hiss(700, 0.5, 0.18, 0.05);
    this.tone(60, 52, 0.5, 0.12, "sawtooth");
  }
  /** Batida grave enquanto a memória trava. */
  lockPulse() {
    this.tone(74, 48, 0.26, 0.3, "sine");
    this.tone(148, 96, 0.12, 0.06, "triangle", 0.01);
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
  /**
   * Crachá arrancado: a mão alcança, o cordão arrebenta, a presilha estala e o
   * cartão vai para o bolso. `kin`: ela demora olhando antes de guardar.
   */
  badge(kin: boolean) {
    const out = this.bodyOut,
      stow = kin ? 1.5 : 0.56;
    this.hiss(900, 0.14, 0.09, 0, out);
    this.hiss(1500, 0.07, 0.34, 0.17, out);
    this.hiss(4300, 0.045, 0.42, 0.185, out);
    this.tone(210, 96, 0.07, 0.16, "triangle", 0.18, out);
    this.tone(2350, 1500, 0.022, 0.06, "square", 0.25, out);
    this.hiss(5600, 0.03, 0.16, 0.25, out);
    this.tone(1720, 1180, 0.018, 0.04, "square", 0.3, out);
    this.hiss(620, 0.17, 0.11, stow, out);
    this.hiss(1250, 0.1, 0.06, stow + 0.06, out);
  }
  /** A isca do Mímico some: o fio corre e o crachá bate no teto. */
  yank() {
    const out = this.monsterOut;
    this.hiss(3200, 0.2, 0.2, 0.05, out);
    this.hiss(1400, 0.3, 0.24, 0.05, out);
    this.tone(120, 52, 0.12, 0.34, "sine", 0.31, out);
    this.hiss(2600, 0.05, 0.3, 0.31, out);
  }
  codec() {
    this.tone(1060, 1170, 0.07, 0.08);
    this.tone(1450, 1430, 0.115, 0.054, "sine", 0.085);
  }
  transition() {
    this.tone(89, 26, 0.82, 0.65, "triangle");
    this.tone(254, 701, 0.6, 0.12, "sawtooth");
    this.hiss(1400, 0.55, 0.32);
  }
  // Prenúncio do clarão: um sopro grave subindo, sussurro agudo e uma batida
  // surda no fim. Constrói a tensão sem entregar o susto; vai direto ao master.
  scareCue(duration = 0.65) {
    if (this.c.state === "closed") return;
    const d = Math.max(0.25, Math.min(1.2, duration));
    this.tone(44, 72, d, 0.2, "sine", 0, this.scareOut);
    this.burst(420, 90, d * 0.95, 0.14, 0, this.scareOut);
    const f = 210 + Math.random() * 60;
    this.tone(f, f * 0.82, d * 0.9, 0.032, "sawtooth", 0, this.scareOut);
    this.hiss(3300, d * 0.88, 0.055, 0, this.scareOut);
    this.tone(64, 30, 0.2, 0.19, "sine", Math.max(0, d - 0.14), this.scareOut);
  }
  // Susto rápido e não letal: corta o grito em menos de meio segundo, com peso
  // grave e ruído por cima. Vai direto ao master (respeita mudo/volume) e não
  // interrompe a trilha nem a ambiência.
  jumpscare(variant = 0) {
    if (this.c.state === "closed") return;
    const c = this.c;
    const clips = this.assets.get("scare");
    const clip = clips?.length ? clips[variant % clips.length] : undefined;
    const rate = 0.88 + Math.random() * 0.26;
    const cents = (Math.random() - 0.5) * 220;
    const length = 0.4 + Math.random() * 0.2;
    if (clip) {
      const grit = c.createWaveShaper(),
        send = c.createGain();
      const amount = 1.8;
      grit.curve = Float32Array.from(
        { length: 257 },
        (_, i) => Math.tanh((i / 128 - 1) * amount) / Math.tanh(amount),
      );
      send.gain.value = 0.82;
      grit.connect(send).connect(this.scareOut);
      this.playClip(clip, 0.76, rate, 0, grit, cents, length, [0.006, 0.14]);
      this.later(
        () => {
          grit.disconnect();
          send.disconnect();
        },
        (length + 0.35) * 1000,
      );
    } else {
      let buffer = this.shrieks.get(variant);
      if (!buffer) {
        buffer = scream(c, variant);
        this.shrieks.set(variant, buffer);
      }
      this.playClip(
        { buffer, gain: 0.62 },
        1,
        rate,
        0,
        this.scareOut,
        0,
        length,
        [0.006, 0.16],
      );
    }
    this.tone(
      132 + (variant % 4) * 11,
      32,
      0.34,
      0.32,
      "triangle",
      0,
      this.scareOut,
    );
    this.burst(2500, 160, 0.24, 0.22, 0, this.scareOut);
    this.hiss(3100, 0.1, 0.16, 0, this.scareOut);
  }
  // Passagem de criança ou vulto: o som atravessa o estéreo junto com a figura.
  apparition(kind: ApparitionKind, side: number, duration = 1.1) {
    if (this.c.state === "closed") return;
    const c = this.c,
      t = c.currentTime;
    const start = Math.max(-1, Math.min(1, side)),
      end = -start;
    const pan = c.createStereoPanner(),
      bus = c.createGain();
    pan.pan.setValueAtTime(start, t);
    pan.pan.linearRampToValueAtTime(end, t + Math.max(0.2, duration));
    bus.gain.value = 0.9;
    pan.connect(bus).connect(this.monsterOut);
    this.later(
      () => {
        pan.disconnect();
        bus.disconnect();
      },
      (duration + 0.9) * 1000,
    );
    if (kind === "child") {
      const steps = this.assets.get("steps");
      const split = steps?.length ? Math.max(1, steps.length - 5) : 0;
      for (let i = 0; i < 8; i++) {
        const delay = i * 0.105 + Math.random() * 0.025;
        if (steps?.length) {
          const clip = steps[this.stepIndex++ % split];
          this.playClip(clip, 0.34, 1.42 + Math.random() * 0.24, delay, pan);
        } else {
          this.hiss(720, 0.06, 0.1, delay, pan);
          this.tone(180, 90, 0.06, 0.09, "sine", delay, pan);
        }
      }
      const voice = this.assets.get("child")?.[0];
      if (voice) {
        // Voz real da criança atravessando junto com ela.
        this.playClip(
          voice,
          0.9,
          1.04 + Math.random() * 0.1,
          0.06,
          pan,
          0,
          Infinity,
          [0.02, 0.3],
        );
        this.hiss(2600, 0.5, 0.04, 0.12, pan);
        return;
      }
      const chirps = 6 + Math.floor(Math.random() * 3);
      for (let i = 0; i < chirps; i++) {
        const f = 820 + Math.random() * 520;
        this.tone(
          f,
          f * (Math.random() < 0.5 ? 1.28 : 0.74),
          0.055,
          0.036 + Math.random() * 0.02,
          i % 2 ? "triangle" : "sine",
          0.2 + i * 0.052,
          pan,
        );
      }
      this.hiss(2600, 0.6, 0.075, 0.12, pan);
      this.hiss(3400, 0.34, 0.045, 0.42, pan);
      return;
    }
    this.burst(880, 55, duration, 0.46, 0, pan);
    this.tone(58, 26, duration, 0.4, "sine", 0, pan);
    this.tone(41, 22, duration + 0.2, 0.3, "triangle", 0.08, pan);
    for (const [delay, gain] of [
      [0.14, 0.32],
      [duration * 0.62, 0.24],
    ] as const) {
      this.tone(74, 30, 0.3, gain, "sine", delay, pan);
      this.burst(260, 60, 0.26, gain * 0.6, delay, pan);
    }
    const laughs = this.assets.get("laugh");
    const metal = this.assets.get("metal")?.[0];
    if (laughs?.length) {
      // Vulto: risada rebaixada, como se viesse de dentro da parede.
      const clip = laughs[this.laugh("short")];
      this.playClip(
        clip,
        1.1,
        0.78 + Math.random() * 0.08,
        0.05,
        pan,
        0,
        Infinity,
        [0.03, 0.12],
      );
    } else if (metal) this.playClip(metal, 0.42, 0.66, duration * 0.18, pan);
    else this.hiss(430, 0.7, 0.13, duration * 0.18, pan);
    this.hiss(1700, 0.5, 0.055, duration * 0.3, pan);
  }
  // Aparição parada que inclina a cabeça: um sussurro baixo vindo dela.
  whisper(kind: ApparitionKind, side: number) {
    if (this.c.state === "closed") return;
    const pool = this.assets.get(kind === "child" ? "child" : "laugh");
    if (!pool?.length) return;
    const clip = pool[kind === "child" ? 0 : this.laugh("short")];
    const rate = kind === "child" ? 0.92 : 0.72;
    const out = this.spatial(
      Math.max(-1, Math.min(1, side)),
      2400,
      clip.buffer.duration / rate,
    );
    this.playClip(clip, 0.55, rate, 0, out, 0, Infinity, [0.05, 0.12]);
  }
  private laughIndex = Math.floor(Math.random() * 6);
  /** Alterna as risadas de um grupo (curtas nas aparições, longas ao longe). */
  private laugh(group: keyof typeof laughPools) {
    const pool = laughPools[group];
    return pool[this.laughIndex++ % pool.length];
  }
  private growlIndex = 0;
  private voices: (VoiceBus | undefined)[] = [];
  private readonly mix = { gain: 0, cutoff: 0, pan: 0 };
  private nextLaugh = 0;
  // Saída temporária com pan e filtro (paredes abafam o agudo); some sozinha.
  private spatial(pan: number, cutoff: number, life: number) {
    const c = this.c,
      filter = c.createBiquadFilter(),
      panner = c.createStereoPanner();
    filter.type = "lowpass";
    filter.frequency.value = cutoff;
    filter.Q.value = 0.4;
    panner.pan.value = pan;
    filter.connect(panner).connect(this.monsterOut);
    panner.connect(this.space);
    this.later(
      () => {
        filter.disconnect();
        panner.disconnect();
      },
      (life + 0.6) * 1000,
    );
    return filter;
  }
  // Voz do Firewall: cada andar tem o seu conjunto de grunhidos, rosnados e
  // rugidos. O som sai de um barramento próprio de cada Firewall (slot) que
  // follow() move junto com ele enquanto a fala toca.
  monster(
    slot: number,
    k: number,
    kind: Growl,
    distance: number,
    pan: number,
    blocked: boolean,
  ) {
    const clips = this.assets.get("monster");
    if (!clips?.length || this.c.state === "closed") return 0;
    const t = this.c.currentTime;
    // Uma voz por vez: o rugido de descoberta é o único que pode atropelar.
    if (kind !== "roar" && this.voices.some((v) => v && v.until > t)) return 0;
    const mix = voiceMix(kind, distance, pan, blocked, this.mix);
    if (!mix.gain) return 0;
    const voice =
      monsterVoices[Math.max(0, Math.min(monsterVoices.length - 1, k))];
    const pool = voice[kind];
    // Sorteia sem repetir o último trecho.
    const pick =
      pool.length > 1
        ? (this.growlIndex +
            1 +
            Math.floor(Math.random() * (pool.length - 1))) %
          pool.length
        : 0;
    this.growlIndex = pick;
    const clip = clips[pool[pick] % clips.length];
    const rate = voice.rate * (0.95 + Math.random() * 0.1);
    const length = Math.min(6.5, clip.buffer.duration / rate);
    const c = this.c,
      filter = c.createBiquadFilter(),
      panner = c.createStereoPanner(),
      gain = c.createGain();
    filter.type = "lowpass";
    filter.Q.value = 0.4;
    filter.frequency.value = mix.cutoff;
    panner.pan.value = mix.pan;
    gain.gain.value = mix.gain;
    filter.connect(panner).connect(gain).connect(this.monsterOut);
    gain.connect(this.space);
    const old = this.voices[slot];
    const bus: VoiceBus = {
      filter,
      panner,
      level: gain,
      kind,
      until: t + length,
    };
    this.voices[slot] = bus;
    this.later(
      () => {
        filter.disconnect();
        panner.disconnect();
        gain.disconnect();
        if (this.voices[slot] === bus) this.voices[slot] = undefined;
      },
      (length + 0.6) * 1000,
    );
    if (old && old.until > t) old.level.gain.setTargetAtTime(0, t, 0.05);
    const played = this.playClip(
      clip,
      1,
      rate,
      0,
      filter,
      0,
      length,
      [0.02, 0.12],
    );
    return played ? length : 0;
  }
  /** Corta a fala de um Firewall com um fade curto. */
  hush(slot: number) {
    const bus = this.voices[slot];
    const t = this.c.currentTime;
    if (!bus || bus.until <= t) return;
    bus.until = t;
    bus.level.gain.setTargetAtTime(0, t, 0.05);
  }
  /** Chamado a cada quadro enquanto o Firewall fala: a voz anda com ele. */
  follow(slot: number, distance: number, pan: number, blocked: boolean) {
    const bus = this.voices[slot];
    const t = this.c.currentTime;
    if (!bus || bus.until <= t) return;
    const mix = voiceMix(bus.kind, distance, pan, blocked, this.mix);
    bus.panner.pan.setTargetAtTime(mix.pan, t, 0.035);
    bus.filter.frequency.setTargetAtTime(mix.cutoff, t, 0.08);
    bus.level.gain.setTargetAtTime(mix.gain, t, 0.08);
  }
  private quietLoops() {
    this.mixLoop("breath", 0, 0.13);
    this.dragNodes?.gain.gain.setTargetAtTime(0, this.c.currentTime, 0.06);
  }

  private stopAtmosphere() {
    const cue = this.atmosphereClip;
    this.atmosphereClip = undefined;
    this.roomCell = undefined;
    this.fallbackUntil = 0;
    if (!cue) return;
    const t = this.c.currentTime;
    // Substituir o trecho não precisa cortar a forma de onda.
    if (typeof cue.gain.gain.cancelAndHoldAtTime === "function")
      cue.gain.gain.cancelAndHoldAtTime(t);
    else {
      const value = cue.gain.gain.value;
      cue.gain.gain.cancelScheduledValues(t);
      cue.gain.gain.setValueAtTime(value, t);
    }
    cue.gain.gain.linearRampToValueAtTime(0, t + 0.95);
    cue.source.stop(t + 0.98);
  }

  private cueEnded(cue: PlayingClip | undefined) {
    this.atmosphereClip = cue;
    cue?.source.addEventListener(
      "ended",
      () => {
        if (this.atmosphereClip !== cue) return;
        this.atmosphereClip = undefined;
        this.roomCell = undefined;
      },
      { once: true },
    );
  }

  private roomAcoustics(t: number, probe?: RoomProbe) {
    if (!probe) return;
    if (this.roomCell === undefined && (this.speaking || t < this.roomReady))
      return;
    const source = probe(this.roomCell);
    if (!source) return;

    const falloff = 0.93 / (1 + (source.distance / 4.2) ** 2);
    this.roomGain.gain.setTargetAtTime(
      falloff * (source.blocked ? 0.24 : 1),
      t,
      0.21,
    );
    this.roomPan.pan.setTargetAtTime(source.pan * 0.86, t, 0.15);
    this.roomFilter.frequency.setTargetAtTime(
      source.blocked ? 390 : Math.max(850, 4600 - source.distance * 315),
      t,
      0.22,
    );
    if (
      this.atmosphereClip ||
      this.heardRooms.has(source.zone) ||
      source.blocked ||
      source.distance > 5.2
    )
      return;

    const clips = this.assets.get("room");
    const clip = clips?.[source.variant] ?? clips?.[0];
    this.heardRooms.add(source.zone);
    this.roomReady = t + (clip?.buffer.duration ?? 3.5) + 4;
    if (clip) {
      this.roomCell = source.cell;
      this.cueEnded(
        this.playClip(clip, 0.86, 1, 0, this.roomPan, 0, Infinity, [1.6, 2.7]),
      );
    } else {
      // Um ronco local e breve continua disponível quando a gravação falta.
      this.tone(48, 42, 1.9, 0.075, "sine", 0, this.roomPan);
    }
  }

  private scheduleAtmosphere(
    mode: Ambience,
    t: number,
    near: number,
    probe?: RoomProbe,
  ) {
    if (mode !== this.ambience) {
      this.stopAtmosphere();
      this.ambience = mode;
      this.threatPending = mode !== "room";
      this.threatReady = t + 0.65;
      if (mode === "room") this.roomReady = Math.max(this.roomReady, t + 2);
    }
    if (mode === "room") {
      this.roomAcoustics(t, probe);
      return;
    }
    if (!this.threatPending || t < this.threatReady || this.speaking) return;
    this.threatPending = false;
    if (mode === "hunt" && t < this.huntCooldown) return;
    if (mode === "hunt") this.huntCooldown = t + 11;
    const clip = this.assets.get(mode)?.[0];
    if (clip)
      this.cueEnded(
        this.playClip(
          clip,
          mode === "hunt" ? 0.61 + near * 0.22 : 0.83,
          1,
          0,
          this.musicOut,
          0,
          Infinity,
          [0.78, 1.75],
        ),
      );
    else this.fallbackUntil = t + 3.3;
  }

  resetRoomAudio() {
    this.quietLoops();
    this.stopScore();
    this.heardRooms.clear();
    this.roomReady = 0;
    this.huntCooldown = 0;
  }

  private stopScore() {
    this.stopAtmosphere();
    this.ambience = "room";
    this.threatPending = false;
    this.chaseUntil = 0;
    this.nextPulse = 0;
    this.effort = 0;
  }
  capture(floor: number, lead = 0) {
    this.stopScore();
    this.quietLoops();
    const c = this.c,
      t = c.currentTime;
    const scene = this.sceneMix.gain;
    scene.cancelScheduledValues(t);
    scene.setValueAtTime(scene.value, t);
    scene.linearRampToValueAtTime(0, t + 0.035);
    scene.setValueAtTime(0, t + lead + CAPTURE.end);
    scene.linearRampToValueAtTime(1, t + lead + CAPTURE.end + 0.07);

    const pulse = capturePulse(floor);
    const hit = lead + captureImpact(floor);
    // O grito cai no golpe; antes dele, passos, respiração e silêncio.
    const score = blows[floor] ?? blows[0];
    const cry = score.find(([, kind]) => kind === "scream")![0];
    const onset = lead + cry;
    const tail = CAPTURE.end - cry;
    this.dread.gain.setTargetAtTime(0, t, 0.05);
    for (const [at, kind] of score) this.blow(kind, floor, lead + at);
    const palette = [
      [0, 0.94, -155],
      [1, 1.2, 190],
      [2, 0.83, -340],
      [1, 1.03, 105],
      [2, 1.11, 245],
      [0, 1.23, 135],
      [2, 0.78, -410],
    ];
    const [variant, rate, cents] = palette[floor];
    const clip = this.assets.get("scare")?.[variant];
    if (clip) {
      const grit = c.createWaveShaper(),
        send = c.createGain();
      const amount = floor === 3 || floor === 4 ? 2.55 : 1.65;
      grit.curve = Float32Array.from(
        { length: 257 },
        (_, i) => Math.tanh((i / 128 - 1) * amount) / Math.tanh(amount),
      );
      send.gain.value = 0.82;
      grit.connect(send).connect(this.scareOut);
      const echo = c.createDelay(0.2),
        wet = c.createGain(),
        low = c.createBiquadFilter();
      echo.delayTime.value = floor === 2 || floor === 6 ? 0.112 : 0.075;
      low.type = "lowpass";
      low.frequency.value = 1700;
      wet.gain.value = floor === 3 ? 0.15 : 0.09;
      grit.connect(echo).connect(low).connect(wet).connect(this.scareOut);
      this.playClip(
        clip,
        0.82,
        rate,
        onset,
        grit,
        cents,
        tail - 0.095,
        [0.008, 0.27],
      );
      this.later(
        () => {
          grit.disconnect();
          send.disconnect();
          wet.disconnect();
        },
        (lead + CAPTURE.end + 0.35) * 1000,
      );
    } else {
      let buffer = this.shrieks.get(floor);
      if (!buffer) {
        buffer = scream(c, floor);
        this.shrieks.set(floor, buffer);
      }
      this.playClip(
        { buffer, gain: 0.69 },
        1,
        1,
        onset,
        this.scareOut,
        0,
        tail - 0.06,
      );
    }
    const { weight, pitch } = pulse;
    this.tone(
      96 * pitch,
      23,
      0.54,
      (clip ? 0.48 : 0.74) * weight,
      "sine",
      hit,
      this.scareOut,
    );
    this.tone(184 * pitch, 34, 0.3, 0.3 * weight, "triangle", hit, this.scareOut);
    this.burst(
      2800 * pitch,
      190,
      0.36,
      (clip ? 0.25 : 0.62) * weight,
      hit,
      this.scareOut,
    );
    for (const [offset, gain] of pulse.echo ?? []) {
      if (hit + offset < lead + CAPTURE.end - 0.1)
        this.tone(
          72 * pitch,
          26,
          0.21,
          0.34 * weight * gain,
          "sine",
          hit + offset,
          this.scareOut,
        );
    }
  }
  /** Um ruído da morte, direto no volume geral (o resto do jogo está mudo). */
  private blow(kind: Blow, floor: number, at: number) {
    const out = this.scareOut,
      { weight, pitch } = capturePulse(floor);
    switch (kind) {
      case "roar":
      case "growl": {
        const clips = this.assets.get("monster"),
          voice = monsterVoices[floor] ?? monsterVoices[0],
          pool = voice[kind];
        if (clips?.length)
          this.playClip(
            clips[pool[0] % clips.length],
            kind === "roar" ? 0.95 : 0.7,
            voice.rate,
            at,
            out,
            0,
            1.7,
            [0.02, 0.2],
          );
        break;
      }
      case "step":
        this.tone(74 * pitch, 30, 0.26, 0.5 * weight, "sine", at, out);
        this.burst(620, 90, 0.2, 0.3 * weight, at, out);
        break;
      case "paw":
        this.tone(118, 52, 0.09, 0.26, "sine", at, out);
        this.burst(1500, 240, 0.07, 0.2, at, out);
        break;
      case "swing":
        // Ar deslocado: cresce e some antes do golpe.
        for (let i = 0; i < 4; i++)
          this.hiss(420 + i * 210, 0.13, 0.08 + i * 0.07, at + i * 0.035, out);
        break;
      case "slam":
        this.tone(92 * pitch, 24, 0.6, 0.62 * weight, "sine", at, out);
        this.burst(3000 * pitch, 130, 0.3, 0.42 * weight, at, out);
        this.tone(236, 88, 0.2, 0.1, "square", at + 0.01, out);
        break;
      case "body":
        this.tone(84, 32, 0.32, 0.46, "sine", at, out);
        this.burst(760, 110, 0.22, 0.4, at, out);
        break;
      case "crunch":
        // Osso: estalos secos e irregulares sobre algo molhado.
        [0, 0.017, 0.041, 0.052, 0.083, 0.118].forEach((d, i) => {
          this.hiss(
            1500 + ((i * 977) % 2300),
            0.028,
            0.75 - i * 0.07,
            at + d,
            out,
          );
          this.tone(330 - i * 31, 90, 0.03, 0.2, "square", at + d, out);
        });
        this.burst(560, 120, 0.2, 0.42, at, out);
        break;
      case "bite":
        this.hiss(2900, 0.03, 0.6, at, out);
        this.tone(410, 120, 0.05, 0.26, "square", at, out);
        this.burst(880, 140, 0.24, 0.5, at + 0.012, out);
        this.hiss(520, 0.2, 0.24, at + 0.05, out);
        break;
      case "blade":
        this.hiss(6200, 0.24, 0.22, at, out);
        this.tone(3350, 2900, 0.42, 0.045, "triangle", at, out);
        this.tone(4710, 4300, 0.3, 0.026, "triangle", at + 0.008, out);
        break;
      case "bulb":
        this.hiss(3600, 0.03, 0.3, at, out);
        this.tone(120, 118, 0.05, 0.1, "square", at, out);
        break;
      case "creak":
        // Metal do forro cedendo, em soluços.
        for (let i = 0; i < 5; i++)
          this.tone(
            520 + 60 * i,
            430 + 85 * i,
            0.035,
            0.05,
            "sawtooth",
            at + i * 0.034 + 0.006 * (i % 2),
            out,
          );
        this.hiss(1900, 0.14, 0.07, at, out);
        break;
      case "breath":
        this.hiss(820, 0.3, 0.2, at, out);
        this.hiss(1500, 0.22, 0.1, at + 0.05, out);
        break;
      case "ring":
        // Ouvido zunindo depois da pancada.
        this.tone(3120, 3060, 0.95, 0.04, "sine", at, out);
    }
  }
  end(win: boolean) {
    this.stopScore();
    this.quietLoops();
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
  // Marreta arrastando: ruído em loop por um passa-faixa metálico que oscila
  // (o ferro pula nas juntas do piso) e um grave de pedra raspando. O volume
  // segue a distância e a parede no meio.
  private dragNodes?: {
    gain: GainNode;
    band: BiquadFilterNode;
    pan: StereoPannerNode;
    low: GainNode;
  };
  drag(amount: number, distance: number, pan: number, blocked: boolean) {
    const t = this.c.currentTime;
    if (!this.dragNodes) {
      if (amount <= 0) return;
      const src = this.c.createBufferSource();
      src.buffer = this.noise;
      src.loop = true;
      const band = this.c.createBiquadFilter();
      band.type = "bandpass";
      band.frequency.value = 620;
      band.Q.value = 1.4;
      // Sem o apito agudo: ferro raspando grave, por baixo das vozes.
      const ring = this.c.createBiquadFilter();
      ring.type = "lowpass";
      ring.frequency.value = 1400;
      const lowpass = this.c.createBiquadFilter();
      lowpass.type = "lowpass";
      lowpass.frequency.value = 260;
      const low = this.c.createGain();
      low.gain.value = 0.6;
      const gain = this.c.createGain();
      gain.gain.value = 0;
      const panner = this.c.createStereoPanner();
      src.connect(band).connect(ring).connect(gain);
      src.connect(lowpass).connect(low).connect(gain);
      gain.connect(panner).connect(this.monsterOut);
      src.start();
      this.dragNodes = { gain, band, pan: panner, low };
    }
    const n = this.dragNodes;
    const near = Math.max(0, 1 - distance / 18) ** 1.6 * (blocked ? 0.3 : 1);
    // Trepida: a cada fração de segundo o ferro bate numa junta.
    const chatter =
      0.55 + 0.45 * Math.abs(Math.sin(t * 17.3) * Math.sin(t * 5.1));
    n.gain.gain.setTargetAtTime(amount * near * chatter * 0.11, t, 0.05);
    n.band.frequency.setTargetAtTime(
      (blocked ? 380 : 620) + 180 * Math.sin(t * 7.7) * Math.sin(t * 2.3),
      t,
      0.04,
    );
    n.low.gain.setTargetAtTime(blocked ? 0.9 : 0.55, t, 0.1);
    n.pan.pan.setTargetAtTime(Math.max(-1, Math.min(1, pan)), t, 0.08);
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
    blocked: boolean,
    detected = false,
    roomProbe?: RoomProbe,
    // Distância real do Firewall mais próximo para o coração: durante o silêncio
    // do andar 6 o resto da ambiência cala, mas o peito continua batendo.
    heartDistance = distance,
  ) {
    const t = this.c.currentTime;
    // O ato indica progressão. A música de caça precisa de detecção real.
    if (detected && distance < (blocked ? 6 : 17)) this.chaseUntil = t + 1.05;
    if (t < this.nextSpatial) return;
    this.nextSpatial = t + 1 / 20;
    const escape = act === 2;
    const chase = !escape && t < this.chaseUntil;
    const near = Math.max(0, 1 - distance / 11) * (blocked ? 0.18 : 1);
    // De vez em quando, longe do Firewall, uma risada distante pelo prédio.
    if (!this.nextLaugh) this.nextLaugh = t + 50 + Math.random() * 40;
    if (t >= this.nextLaugh) {
      this.nextLaugh = t + 60 + Math.random() * 70;
      const laughs = this.assets.get("laugh");
      if (
        laughs?.length &&
        !chase &&
        !escape &&
        !this.speaking &&
        distance > 14
      )
        this.playClip(
          laughs[this.laugh("far")],
          0.32,
          0.84 + Math.random() * 0.14,
          0,
          this.spatial(Math.random() * 1.6 - 0.8, 900, 6.5),
          0,
          Infinity,
          [0.4, 0.3],
        );
    }

    this.scheduleAtmosphere(
      escape ? "escape" : chase ? "hunt" : "room",
      t,
      near,
      roomProbe,
    );
    this.wind.gain.setTargetAtTime(0, t, 0.2);
    this.dread.gain.setTargetAtTime(
      t < this.fallbackUntil
        ? escape || chase
          ? 0.17 + near * 0.1
          : 0.057
        : 0,
      t,
      0.24,
    );
    this.cutoff.frequency.setTargetAtTime(130 + near * 720, t, 0.12);

    this.pan.pan.setTargetAtTime(Math.max(-1, Math.min(1, pan)), t, 0.13);
    this.space.gain.setTargetAtTime(0.42, t, 0.12);
    this.muffled.frequency.setTargetAtTime(
      blocked ? 210 : 470 + near * 1400,
      t,
      0.12,
    );
    this.near.gain.setTargetAtTime(
      escape ? 0 : near * near * (chase ? 0.065 : 0.14),
      t,
      0.12,
    );
    this.hum.frequency.setTargetAtTime(43 + 23 * near, t, 0.12);

    // Coração: dispara com o Firewall por perto mesmo atrás de uma parede ou
    // de quina (mais abafado), acelera e cresce conforme a distância encurta.
    // O esforço físico também mantém o peito batendo enquanto o fôlego volta.
    const fearNear = Math.max(0, 1 - heartDistance / 15);
    const fear = escape ? 0 : fearNear * (blocked ? 0.46 : 1);
    const pulse = Math.min(1, Math.max(fear, this.effort * 0.86));
    if (!this.speaking && pulse > 0.06 && t >= this.nextPulse) {
      const interval = Math.max(0.38, 1.46 - pulse * 1.04);
      this.nextPulse = t + interval;
      const hearts = this.assets.get("heart");
      if (hearts?.length) {
        this.playClip(
          hearts[this.heartIndex++ % hearts.length],
          0.1 + pulse * 0.68,
          0.8 + pulse * 0.42,
          0,
          this.heartOut,
        );
      } else {
        this.tone(
          96,
          34,
          0.22,
          0.06 + pulse * 0.22,
          "sine",
          0,
          this.heartOut,
        );
        this.tone(
          72,
          31,
          0.18,
          0.04 + pulse * 0.17,
          "sine",
          0.15,
          this.heartOut,
        );
      }
      if (pulse > 0.32) {
        // Reforço grave para o coração bater no peito quando o Firewall cola.
        const weight = (pulse - 0.32) * 0.62;
        this.tone(58 + pulse * 12, 30, 0.2, weight, "sine", 0, this.heartOut);
        this.tone(48, 27, 0.16, weight * 0.58, "sine", 0.16, this.heartOut);
      }
    }
  }
}
