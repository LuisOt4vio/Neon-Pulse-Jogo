export const audioFiles = {
  steps:
    "Som De Passos Som De Passos Caminhando Som De Passos Correndo Sound Effects.mp3",
  breath: "Breathing Running Sound Effect for editing.mp3",
  room: "Efeito Sonoro Ambiente Assustador.mp3",
  hunt: "Efeito Sonoro Ambiente Assustador 2.mp3",
  escape: "Efeito Sonoro Ambiente de Caos Psicodélico.mp3",
  heart: "Efeito Sonoro Batimento Cardíaco Lento.mp3",
  metal: "Efeito Sonoro Sons Metálicos de Terror.mp3",
  scare: "Jumpscare Sound.mp3",
} as const;

export type Asset = keyof typeof audioFiles;
export type Clip = { buffer: AudioBuffer; gain: number };

export function level(
  buffer: AudioBuffer,
  rmsTarget: number,
  peakLimit = 0.65,
) {
  let peak = 0,
    squared = 0;
  for (let channel = 0; channel < buffer.numberOfChannels; channel++) {
    for (const v of buffer.getChannelData(channel)) {
      peak = Math.max(peak, Math.abs(v));
      squared += v * v;
    }
  }
  const rms = Math.sqrt(squared / (buffer.length * buffer.numberOfChannels));
  return Math.min(
    6,
    rmsTarget / Math.max(rms, 0.001),
    peakLimit / Math.max(peak, 0.001),
  );
}

type Segment = readonly [
  start: number,
  duration: number,
  rms: number,
  seam?: number,
];
const segments: Record<Asset, readonly Segment[]> = {
  // Só o primeiro contato de cada pisada. O começo do arquivo e os
  // repiques mais longos ficam fora do conjunto.
  steps: [
    [0.916, 0.091, 0.081],
    [1.415, 0.087, 0.081],
    [2.396, 0.093, 0.081],
    [2.902, 0.064, 0.081],
    [4.382, 0.063, 0.081],
    [1.915, 0.083, 0.095],
    [3.397, 0.077, 0.095],
    [3.878, 0.082, 0.095],
    [4.879, 0.091, 0.095],
    [5.359, 0.088, 0.095],
  ],
  // Os MP3 de efeito já vêm recortados; os inícios abaixo são relativos ao
  // arquivo cortado, mantendo uma folga antes e depois de cada trecho útil.
  breath: [[0.37, 9.8, 0.045, 0.44]],
  room: [
    [42.95, 10.7, 0.058],
    [0.35, 8.0, 0.057],
    [18.95, 9.6, 0.059],
  ],
  hunt: [
    [0.35, 5.9, 0.09],
    [4.45, 4.9, 0.082],
  ],
  escape: [
    [0.35, 8.4, 0.102],
    [8.25, 6.8, 0.096],
  ],
  heart: [
    [0.378, 0.61, 0.136],
    [1.905, 0.61, 0.136],
  ],
  metal: [
    [0.28, 0.85, 0.109],
    [1.43, 0.69, 0.109],
    [2.94, 1.2, 0.089],
  ],
  // O arquivo já começa no trecho do grito, sem o silêncio inicial.
  scare: [
    [0.375, 1.36, 0.235],
    [1.46, 1.28, 0.235],
    [2.53, 1.37, 0.235],
  ],
};

export function prepareClips(
  c: BaseAudioContext,
  file: AudioBuffer,
  asset: Asset,
): Clip[] {
  return segments[asset].flatMap(([start, duration, rms, seam = 0]) => {
    const rate = file.sampleRate;
    let from = Math.round(start * rate);
    if (asset === "steps" && from < file.length) {
      // Retira a folga antes de cada pisada sem cortar o começo do ataque.
      const left = file.getChannelData(0);
      const end = Math.min(file.length, from + Math.round(rate * 0.041));
      let peak = 0;
      for (let p = from; p < end; p++) peak = Math.max(peak, Math.abs(left[p]));
      if (peak > 0.015) {
        let onset = from;
        while (onset < end && Math.abs(left[onset]) < peak * 0.083) onset++;
        from = Math.max(from, onset - Math.round(rate * 0.005));
      }
    }
    const length = Math.min(Math.round(duration * rate), file.length - from);
    if (length < 32) return [];
    const overlap = Math.min(Math.round(seam * rate), Math.floor(length / 4));
    const size = length - overlap;
    const mono = asset === "steps";
    const buffer = c.createBuffer(mono ? 1 : file.numberOfChannels, size, rate);
    const attack = Math.min(Math.floor(rate * 0.006), Math.floor(size / 4));
    const release = Math.min(Math.floor(rate * 0.04), Math.floor(size / 4));
    for (let channel = 0; channel < buffer.numberOfChannels; channel++) {
      const source = file.getChannelData(channel);
      const target = buffer.getChannelData(channel);
      target.set(source.subarray(from, from + size));
      if (mono && file.numberOfChannels > 1) {
        const right = file.getChannelData(1);
        for (let i = 0; i < size; i++)
          target[i] = (target[i] + right[from + i]) * 0.5;
      }
      if (overlap) {
        for (let i = 0; i < overlap; i++) {
          const head = (1 - Math.cos((Math.PI * i) / overlap)) / 2;
          target[i] = target[i] * head + source[from + size + i] * (1 - head);
        }
      } else {
        for (let i = 0; i < attack; i++) target[i] *= i / attack;
        for (let i = 0; i < release; i++) target[size - 1 - i] *= i / release;
      }
    }
    return [
      { buffer, gain: level(buffer, rms, asset === "scare" ? 0.56 : 0.68) },
    ];
  });
}
