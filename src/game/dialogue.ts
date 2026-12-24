import type { AudioEngine } from "./AudioEngine";

// Hz, duração do pulso, milissegundos por letra e intervalo entre pulsos.
const voices = {
  ÍRIS: [570, 0.088, 28, 0.068],
  alerta: [604, 0.059, 20, 0.049],
  KAI: [342, 0.057, 32, 0.069],
  "THE ECHO": [152, 0.113, 46, 0.087],
  CAEL: [183, 0.098, 36, 0.102],
  ARCONTE: [128, 0.121, 44, 0.108],
  MAYA: [415, 0.087, 32, 0.085],
  PULSE: [880, 0.033, 18, 0.054],
  "SINAL 041": [695, 0.175, 42, 0.112],
  ARQUIVO: [390, 0.088, 32, 0.087],
  "KAI · ARQUIVO": [306, 0.079, 34, 0.078],
} as const;
type Voice = keyof typeof voices;

export function radioBank(c: BaseAudioContext) {
  const bank = new Map<Voice, AudioBuffer>();
  for (const id of Object.keys(voices) as Voice[]) {
    const [hz, duration] = voices[id];
    const clip = c.createBuffer(
      1,
      Math.ceil(duration * c.sampleRate),
      c.sampleRate,
    );
    const samples = clip.getChannelData(0);
    const sin = Math.sin;
    const tape = id === "ARQUIVO" || id === "KAI · ARQUIVO";
    const filter = (hz: number) =>
      1 - Math.exp((-2 * Math.PI * hz) / c.sampleRate);
    const alpha = filter(
      tape
        ? 670
        : id === "MAYA"
          ? 1300
          : id === "KAI" || id === "PULSE"
            ? 1550
            : 9000,
    );
    const highpass = filter(tape ? 290 : id === "MAYA" ? 196 : 0);
    let noise = 0,
      low = 0,
      base = 0;
    for (let i = 0; i < samples.length; i++) {
      const t = i / samples.length,
        p = (2 * Math.PI * hz * i) / c.sampleRate;
      const hiss = Math.random() * 2 - 1;
      noise += 0.21 * (hiss - noise);
      let wave = 0;
      const triangle = (Math.asin(sin(p)) * 2) / Math.PI;
      switch (id) {
        case "ÍRIS":
          wave = 0.84 * sin(p);
          break;
        case "alerta":
          wave = 0.87 * sin(p) + 0.41 * noise + 0.09 * hiss;
          break;
        case "KAI":
          wave = triangle;
          break;
        case "THE ECHO":
          wave =
            0.8 * Math.tanh(1.7 * (sin(p) + sin(p * 1.047))) +
            0.22 * hiss * (t < 0.2 ? 1 : 0.17);
          break;
        case "CAEL":
          wave = triangle;
          break;
        case "MAYA":
          wave = sin(p + 0.21 * sin(t * 7)) + 0.19 * noise;
          break;
        case "PULSE":
          wave = 0.62 * Math.sign(sin(p));
          break;
        case "SINAL 041": {
          const echo = Math.max(0, t - 0.48);
          wave =
            0.74 * sin(p) * Math.max(0, 1 - t * 2) +
            0.36 * sin(p * 0.99) * Math.min(1, echo * 24);
          break;
        }
        case "ARQUIVO":
          wave = sin(p + 0.36 * sin(t * 8)) + 0.29 * hiss;
          break;
        case "KAI · ARQUIVO":
          wave = triangle + 0.24 * hiss;
          break;
      }
      low += alpha * (wave - low);
      base += highpass * (low - base);
      samples[i] = 0.078 * (low - base) * Math.min(1, t * 10) * (1 - t) ** 1.15;
    }
    bank.set(id, clip);
  }
  return bank;
}

export class Dialogue {
  private listeners = new Set<() => void>();
  subscribe = (fn: () => void) => {
    this.listeners.add(fn);
    return () => {
      this.listeners.delete(fn);
    };
  };
  private count = 0;
  snapshot = () => this.count;
  private text = "";
  private voice: Voice = "PULSE";
  private times: number[] = [];
  private nextSound = 0;
  private silent = false;

  start(name: string, text: string, now: number, tense = false, speech = 0) {
    if (name === "K-09") name = "KAI";
    if (name === "MAYA VOSS") name = "MAYA";
    this.voice =
      name === "ÍRIS" &&
      (tense || /!|desliga o canal|por favor|corre\b/i.test(text))
        ? "alerta"
        : Object.hasOwn(voices, name)
          ? (name as Voice)
          : "PULSE";
    this.text = text;
    this.silent = text.includes("SILÊNCIO");
    this.nextSound = now;
    this.times.length = 0;
    const step = voices[this.voice][2] / 1000;
    let elapsed = 0;
    for (let i = 0; i < text.length; i++) {
      const ch = text[i];
      elapsed +=
        this.voice === "THE ECHO" ? 0.022 + Math.random() * 0.048 : step;
      this.times.push(now + elapsed);
      if (this.voice === "PULSE") continue;
      const pause =
        ch === "…" || text.slice(i - 2, i + 1) === "..."
          ? 0.42
          : /[!?.]/.test(ch) && text[i + 1] !== "."
            ? 0.28
            : /[,;:—]/.test(ch)
              ? 0.12
              : 0;
      elapsed += pause * (name === "KAI" && /[?…]/.test(ch) ? 1.4 : 1);
    }
    // Preserva as pausas de pontuação e deixa tempo para ler o fim da fala.
    if (speech && elapsed) {
      const pace = (speech * 0.82) / elapsed;
      for (let i = 0; i < this.times.length; i++)
        this.times[i] = now + (this.times[i] - now) * pace;
      elapsed *= pace;
    }
    this.show(0);
    return elapsed;
  }
  private show(n: number) {
    if (n === this.count) return;
    this.count = n;
    this.listeners.forEach((fn) => fn());
  }
  finish() {
    if (this.count === this.text.length) return false;
    this.show(this.text.length);
    return true;
  }
  tick(now: number, audio?: AudioEngine) {
    let n = this.count;
    while (n < this.times.length && this.times[n] <= now) n++;
    if (n === this.count) return;
    const chunk = this.text.slice(this.count, n);
    this.show(n);
    // Drop missed pulses on slow frames instead of playing a burst.
    if (
      !audio ||
      this.silent ||
      now < this.nextSound ||
      !/[\p{L}\d]$/u.test(chunk)
    )
      return;
    const echo = this.voice === "THE ECHO";
    const tail = this.text.slice(n, n + 5);
    const contour = tail.includes("?")
      ? 1
      : tail.includes("!")
        ? 0.8
        : /[.…]/.test(tail)
          ? -1
          : Math.sin(n * 1.7);
    const pitch =
      this.voice === "PULSE"
        ? 1
        : echo
          ? 0.81 + Math.random() * 0.43
          : 1 + contour * (this.voice === "CAEL" ? 0.018 : 0.06);
    audio.blip(this.voice, pitch);
    this.nextSound =
      now + voices[this.voice][3] * (echo ? 0.7 + Math.random() * 0.92 : 1);
  }
}
export type { Voice };
