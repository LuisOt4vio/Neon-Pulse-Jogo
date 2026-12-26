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
  monster: "Monster Sound Effects.mp3",
  child: "Criança sei lá.mp3",
  laugh: "Risada Fantasmas.mp3",
} as const;

// Recortes do arquivo de monstros (índices em segments.monster). Cada
// Firewall tem a sua voz: grunhido de patrulha, rosnado de caça e rugido ao
// descobrir a Kai, com timbre próprio pela velocidade de reprodução.
export type Growl = "grunt" | "growl" | "roar";
export type MonsterVoice = Record<Growl, readonly number[]> & { rate: number };
export const monsterVoices: readonly MonsterVoice[] = [
  // Sentinel: garganta de gente num corpo enorme, gemendo e se afogando. Todas
  // passam pela garganta do dono em foley.ts.
  { grunt: [13, 15, 12], growl: [6, 20, 22], roar: [8, 14], rate: 0.8 },
  // Interceptor: cão, rosnados curtos e secos.
  { grunt: [21, 23], growl: [4, 5, 21, 23], roar: [20], rate: 1.12 },
  // Warden: carcereiro, bufadas e grito de alarme.
  { grunt: [1, 2], growl: [22, 6, 18], roar: [14], rate: 0.95 },
  // Mímico: porcelana, guinchos agudos.
  { grunt: [12, 16], growl: [9, 16], roar: [9], rate: 1.18 },
  // Vigia: chiado de ar, quase mecânico.
  { grunt: [11, 15], growl: [12, 1, 2], roar: [10], rate: 1 },
  // Ceifador: gemido longo e arrastado.
  { grunt: [13, 11], growl: [6, 22, 5], roar: [14], rate: 0.88 },
  // Arconte: o mais grave de todos.
  { grunt: [13, 17], growl: [19, 22, 2], roar: [7, 10], rate: 0.7 },
];

/** Começo quase mudo destes trechos, em segundos: a boca abre já com a voz. */
export const drownFrom: Readonly<Record<number, number>> = { 6: 0.5, 12: 0.55, 14: 1.75 };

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

// seam: emenda de loop; fadeOut: decaimento gravado no fim quando o som
// original continua (o corte cai num vale, mas não em silêncio).
type Segment = readonly [
  start: number,
  duration: number,
  rms: number,
  seam?: number,
  fadeOut?: number,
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
    // O grito inteiro, do ataque ao fim gravado: é o do bote nos corredores.
    [0.25, 3.92, 0.235],
  ],
  // O arquivo repete cada som duas vezes; fica uma cópia de cada. Cada
  // recorte começa 30 ms antes do ataque e termina quando o som some; os
  // quatro gemidos longos demais (7–16 s) param no vale mais fundo antes de
  // 4,4 s com meio segundo de decaimento gravado.
  monster: [
    [0.58, 3.3, 0.1], // 0 rosnado grave longo
    [11.37, 1.67, 0.1], // 1 bufada grave
    [15.06, 1.54, 0.1], // 2 bufada grave
    [18.78, 2.76, 0.1], // 3 rosnado grave
    [28.03, 2.33, 0.1], // 4 rosnado médio
    [37.24, 2.67, 0.1], // 5 rosnado médio
    [40.97, 2.62, 0.1], // 6 rosnado com voz
    [44.6, 2.47, 0.11], // 7 rugido
    [52.05, 2.61, 0.11], // 8 rugido
    [61.24, 3.81, 0.09], // 9 guincho
    [72.7, 4.28, 0.09], // 10 grito longo
    [85.47, 4.03, 0.085], // 11 chiado
    [98.31, 2.43, 0.085, 0, 0.5], // 12 respiração rasgada
    [107.49, 3.27, 0.09, 0, 0.5], // 13 gemido longo
    [125.92, 3.98, 0.1], // 14 grito com voz
    [133.29, 4.12, 0.085, 0, 0.5], // 15 ruído de garganta
    [143.01, 3.99, 0.09, 0, 0.5], // 16 lamento
    [154.51, 3.3, 0.1], // 17 rosnado grave
    [165.57, 2.03, 0.1], // 18 grunhido
    [172.95, 1.19, 0.11], // 19 grunhido forte
    [182.18, 1.37, 0.1], // 20 latido rouco
    [191.41, 1.33, 0.1], // 21 rosnado curto
    [198.79, 1.63, 0.1], // 22 rosnado médio
    [206.18, 0.82, 0.1], // 23 rosnado curto
  ],
  // A frase inteira da criança, do fôlego antes ao fim da última sílaba.
  child: [[1.15, 3.15, 0.1]],
  // A risada é contínua: os cortes caem nos fôlegos (vales de -30 a -50 dB).
  // 0–2 curtas (aparições e sussurros); 3–5 longas (risada distante).
  laugh: [
    [4.7, 2.93, 0.08, 0, 0.12],
    [7.63, 2.78, 0.08, 0, 0.12],
    [19.0, 2.62, 0.075, 0, 0.12],
    [0.4, 3.3, 0.07],
    [10.41, 4.15, 0.07, 0, 0.2],
    [21.62, 4.09, 0.07, 0, 0.3],
  ],
};
// Vozes viram mono: metade da memória e o pan decide de onde vêm.
const monoAssets = new Set<Asset>(["steps", "monster", "child", "laugh"]);

/** Índices das risadas por uso (ver segments.laugh). */
export const laughPools = { short: [0, 1, 2], far: [3, 4, 5] } as const;

export function segmentsOf(asset: Asset): readonly Segment[] {
  return segments[asset];
}

/** Primeira fala de patrulha: silêncio no começo da fase, cedo no reforço. */
export function firstVoiceAt(t: number, opening: boolean, r: number) {
  return t + (opening ? 28 + r * 14 : 3 + r * 4);
}

/** Próxima fala de um Firewall: só depois da atual acabar, com folga. */
export function nextVoiceAt(
  t: number,
  said: number,
  tracking: boolean,
  r: number,
) {
  return t + said + (tracking ? 0.8 + r * 1.2 : 6 + r * 8);
}

export type VoiceMix = { gain: number; cutoff: number; pan: number };
/**
 * Volume, abafamento e lado de uma voz de Firewall. Usado no começo da fala e
 * a cada quadro enquanto ela toca, para o som acompanhar o monstro. Escreve em
 * `out` (sem alocar por quadro).
 */
export function voiceMix(
  kind: Growl,
  distance: number,
  pan: number,
  blocked: boolean,
  out: VoiceMix,
) {
  const reach = kind === "roar" ? 34 : 26;
  const raw = Math.max(0, 1 - distance / reach) ** 1.25;
  const near = raw < 0.03 ? 0 : raw;
  const loud = kind === "roar" ? 1.15 : kind === "growl" ? 0.85 : 0.6;
  out.gain = loud * near * (blocked ? 0.5 : 1);
  out.cutoff = blocked ? 520 : 1800 + near * 9000;
  out.pan = Math.max(-1, Math.min(1, pan));
  return out;
}

/** Recorta um trecho com fades sem clique e, se pedido, decaimento gravado. */
export function cutClip(
  c: Pick<BaseAudioContext, "createBuffer">,
  file: AudioBuffer,
  [start, duration, rms, seam = 0, fadeOut = 0]: Segment,
  mono: boolean,
  peakLimit: number,
): Clip[] {
  const rate = file.sampleRate;
  const from = Math.round(start * rate);
  const length = Math.min(Math.round(duration * rate), file.length - from);
  if (length < 32) return [];
  const overlap = Math.min(Math.round(seam * rate), Math.floor(length / 4));
  const size = length - overlap;
  const buffer = c.createBuffer(mono ? 1 : file.numberOfChannels, size, rate);
  const attack = Math.min(Math.floor(rate * 0.006), Math.floor(size / 4));
  const release = Math.min(Math.floor(rate * 0.04), Math.floor(size / 4));
  const decay = Math.min(Math.round(fadeOut * rate), Math.floor(size / 2));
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
      if (decay > release)
        // Decaimento em cosseno: soa como o fim natural do som.
        for (let i = 0; i < decay; i++)
          target[size - decay + i] *= (1 + Math.cos((Math.PI * i) / decay)) / 2;
      else
        for (let i = 0; i < release; i++) target[size - 1 - i] *= i / release;
    }
  }
  return [{ buffer, gain: level(buffer, rms, peakLimit) }];
}

export function prepareClips(
  c: BaseAudioContext,
  file: AudioBuffer,
  asset: Asset,
): Clip[] {
  const mono = monoAssets.has(asset);
  const peakLimit = asset === "scare" ? 0.56 : 0.68;
  return segments[asset].flatMap((segment) => {
    const rate = file.sampleRate;
    let from = Math.round(segment[0] * rate);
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
    const [, duration, rms, seam, fadeOut] = segment;
    return cutClip(
      c,
      file,
      [from / rate, duration, rms, seam, fadeOut],
      mono,
      peakLimit,
    );
  });
}
