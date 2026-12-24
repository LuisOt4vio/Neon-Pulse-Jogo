import { nextStrike } from "./prowl";
import { loudness } from "./settings";
import { finish, type SoundPrefs } from "./soundOutput";

// Trilha do menu: a caixinha de música inteira, com o toque sinistro por baixo
// em meia velocidade e, a cada duas voltas do Firewall, o toque original
// crescendo até o instante do bote. Os dois áudios giram em torno de ré.
const FILES = {
  music:
    "FUNDO MUSICAL SUSPENSE TERROR HORROR THEMES MÚSICAS DE TERROR SOUNDTRACK 70.mp3",
  toll: "toque sinistro.mp3",
} as const;
/** Afinação de cada passagem: a segunda volta vem meio tom abaixo. */
const TURNS = [1, 2 ** (-1 / 12)];
const LEVEL = 1;
const OPEN = 9000,
  SUNK = 620;
/** O golpe acerta este tempo depois do começo do bote. */
export const IMPACT = 0.42;

export class MenuScore {
  private c = new AudioContext();
  private master = this.c.createGain();
  private fade = this.c.createGain();
  private veil = this.c.createBiquadFilter();
  private hall = this.c.createConvolver();
  private music?: AudioBuffer;
  private toll?: AudioBuffer;
  private on = false;
  private turn = 0;
  private musicAt = 0;
  private bedAt = 0;
  private side = 1;
  private heard = false;
  private timer = 0;

  private limit = this.c.createDynamicsCompressor();

  constructor(p: SoundPrefs) {
    const c = this.c,
      wet = c.createGain();
    this.fade.gain.value = 0;
    this.master.gain.value = 0;
    this.apply(p);
    this.fade.connect(this.master).connect(this.limit).connect(c.destination);
    this.veil.type = "lowpass";
    this.veil.frequency.value = OPEN;
    this.veil.Q.value = 0.4;
    this.veil.connect(this.fade);
    // Eco de corredor vazio, feito de ruído que some em três segundos.
    const tail = c.createBuffer(2, c.sampleRate * 3, c.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const d = tail.getChannelData(ch);
      let soft = 0;
      for (let i = 0; i < d.length; i++) {
        soft += (Math.random() * 2 - 1 - soft) * 0.22;
        d[i] = soft * (1 - i / d.length) ** 3.2;
      }
    }
    this.hall.buffer = tail;
    wet.gain.value = 0.5;
    this.hall.connect(wet).connect(this.fade);
    void this.load("music");
    void this.load("toll");
    // Sem um gesto o navegador segura o som: o primeiro clique ou tecla solta.
    addEventListener("pointerdown", this.wake);
    addEventListener("keydown", this.wake);
    document.addEventListener("visibilitychange", this.wake);
  }
  private async load(id: keyof typeof FILES) {
    try {
      const r = await fetch("/audio/" + encodeURIComponent(FILES[id]));
      if (!r.ok) return;
      // 32 kHz: os dois arquivos não têm nada acima disso e a memória cai.
      this[id] = await new OfflineAudioContext(2, 1, 32000).decodeAudioData(
        await r.arrayBuffer(),
      );
    } catch {
      // Sem o arquivo, o menu continua com o outro som ou em silêncio.
    }
  }
  private wake = () => {
    if (this.c.state === "closed") return;
    if (document.hidden) void this.c.suspend().catch(() => {});
    else if (this.on) void this.c.resume().catch(() => {});
  };
  apply(p: SoundPrefs) {
    this.master.gain.setTargetAtTime(
      p.muted ? 0 : LEVEL * loudness(p.volume) * loudness(p.music),
      this.c.currentTime,
      0.03,
    );
    finish(this.master, this.limit, p);
  }
  private play(
    buffer: AudioBuffer,
    out: AudioNode,
    peak: number,
    o: {
      at: number;
      from?: number;
      long?: number;
      rate?: number;
      rise: number;
      fall: number;
      pan?: number;
      echo: number;
    },
  ) {
    const c = this.c,
      source = c.createBufferSource(),
      gain = c.createGain(),
      pan = c.createStereoPanner(),
      echo = c.createGain(),
      rate = o.rate ?? 1,
      from = o.from ?? 0,
      long = Math.min(o.long ?? Infinity, (buffer.duration - from) / rate);
    source.buffer = buffer;
    source.playbackRate.value = rate;
    pan.pan.value = o.pan ?? 0;
    echo.gain.value = o.echo;
    gain.gain.setValueAtTime(0, o.at);
    gain.gain.linearRampToValueAtTime(peak, o.at + o.rise);
    gain.gain.setValueAtTime(peak, o.at + long - o.fall);
    gain.gain.linearRampToValueAtTime(0, o.at + long);
    source.connect(gain).connect(pan);
    pan.connect(out);
    pan.connect(echo).connect(this.hall);
    source.onended = () => {
      for (const n of [source, gain, pan, echo]) n.disconnect();
    };
    source.start(o.at, from);
    source.stop(o.at + long);
    return long;
  }
  /** Chamado a cada quadro do menu; `time` é o relógio da encenação. */
  tick(floor: number, time: number, calm: boolean) {
    const c = this.c;
    if (!this.on) {
      this.on = true;
      clearTimeout(this.timer);
      this.wake();
      this.fade.gain.cancelScheduledValues(c.currentTime);
      this.fade.gain.setTargetAtTime(1, c.currentTime, 0.9);
    }
    if (c.state !== "running") return;
    const now = c.currentTime + 0.05,
      tune = TURNS[this.turn % TURNS.length],
      { music, toll } = this;
    if (toll && now >= this.bedAt) {
      // Trechos longos e sorteados se cobrem: o fundo nunca repete igual.
      const long = 8.4,
        rate = 0.5 * tune;
      const from = 0.9 + Math.random() * (toll.duration - 1.1 - long * rate);
      this.play(toll, this.fade, 0.42, {
        at: now,
        from,
        long,
        rate,
        rise: 3.4,
        fall: 3.6,
        pan: 0.35 * this.side,
        echo: 0.25,
      });
      this.side = -this.side;
      this.bedAt = now + long - 3.5;
      if (!this.musicAt) this.musicAt = now + 2.2;
    }
    if (music && now >= this.musicAt && (this.musicAt || !toll)) {
      const long = this.play(music, this.veil, 0.8, {
        at: now,
        rate: tune,
        rise: 1.6,
        fall: 0.6,
        echo: 0.55,
      });
      // Um respiro só com o fundo antes de a caixinha recomeçar.
      this.musicAt = now + long + 4.5;
      this.turn++;
    }
    if (!toll || calm) return;
    const strike = nextStrike(floor, time),
      left = strike.wait + IMPACT;
    const swell = toll.duration - 0.15;
    if (left > swell) this.heard = false;
    else if (!this.heard) {
      this.heard = true;
      // Volta sim, volta não; e nunca pela metade.
      if (strike.lap % 2 || left < swell - 0.25) return;
      this.play(toll, this.fade, 1, {
        at: now,
        long: left + 0.1,
        rise: 0.5,
        fall: 0.2,
        echo: 1,
      });
      const f = this.veil.frequency;
      f.cancelScheduledValues(now);
      f.setValueAtTime(OPEN, now);
      f.exponentialRampToValueAtTime(SUNK, now + left);
      f.setValueAtTime(SUNK, now + left + 0.9);
      f.exponentialRampToValueAtTime(OPEN, now + left + 4.5);
    }
  }
  /** Saiu do menu: some rápido e para de gastar processador. */
  leave() {
    if (!this.on) return;
    this.on = false;
    const g = this.fade.gain,
      t = this.c.currentTime;
    g.cancelScheduledValues(t);
    g.setTargetAtTime(0, t, 0.22);
    this.timer = window.setTimeout(
      () => void this.c.suspend().catch(() => {}),
      1300,
    );
  }
  dispose() {
    clearTimeout(this.timer);
    removeEventListener("pointerdown", this.wake);
    removeEventListener("keydown", this.wake);
    document.removeEventListener("visibilitychange", this.wake);
    if (this.c.state !== "closed") void this.c.close().catch(() => {});
  }
}
