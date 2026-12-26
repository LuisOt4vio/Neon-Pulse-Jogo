export const labels = {
  KeyW: "Frente",
  KeyS: "Trás",
  KeyA: "Esquerda",
  KeyD: "Direita",
  ShiftLeft: "Correr",
  KeyC: "Andar em silêncio",
  KeyF: "Lanterna",
  KeyE: "Usar",
  Escape: "Pausa",
};
export type Action = keyof typeof labels;
export const actions = Object.keys(labels) as Action[];
export const qualityNames = {
  low: "Baixa",
  medium: "Média",
  high: "Alta",
} as const;
export type Quality = keyof typeof qualityNames;
export const videoLimits = {
  low: { width: 920, height: 575, texture: 256, anisotropy: 1, shadow: 0 },
  medium: {
    width: 1280,
    height: 800,
    texture: 512,
    anisotropy: 4,
    shadow: 512,
  },
  high: {
    width: 2560,
    height: 1600,
    texture: 1024,
    anisotropy: 16,
    shadow: 1024,
  },
};
/** Tamanho interno da imagem, na ordem em que aparece nos Ajustes. */
export const resolutions = {
  low: { name: "540p", width: 920, height: 575 },
  medium: { name: "720p", width: 1280, height: 800 },
  full: { name: "1080p", width: 1920, height: 1200 },
  high: { name: "1440p", width: 2560, height: 1600 },
  max: { name: "Nativa", width: 7680, height: 4800 },
};
export type Resolution = keyof typeof resolutions;
export const shadowSizes = { low: 0, medium: 512, high: 1024, max: 2048 };
export type Shadows = keyof typeof shadowSizes;
export const smoothings = { off: "Sem", normal: "Normal", high: "Forte" };
export type Smoothing = keyof typeof smoothings;
export const captionSizes = {
  normal: "Normal",
  large: "Grande",
  huge: "Enorme",
};
export type CaptionSize = keyof typeof captionSizes;
/** 0 é sem limite. */
export const frameLimits = [60, 75, 90, 120, 144, 165, 240, 0] as const;

// Cada som do jogo passa por um destes volumes, e todos pelo volume geral.
export const soundChannels = {
  music: "Música e tensão",
  ambience: "Ambiente",
  monsters: "Monstros e aparições",
  scares: "Sustos e gritos",
  voices: "Vozes e rádio",
  body: "Passos, respiração e coração",
  effects: "Portas, painéis e cliques",
};
export type SoundChannel = keyof typeof soundChannels;
export const channelIds = Object.keys(soundChannels) as SoundChannel[];
/** O ouvido percebe volume em curva: 50% soa perto da metade. */
export const loudness = (percent: number) => (percent / 100) ** 1.7;

/** Atalhos que mudam todos os itens de qualidade de uma vez. */
export const presets = {
  light: {
    name: "Leve",
    set: {
      resolution: "low" as Resolution,
      textures: "low" as Quality,
      reach: "low" as Quality,
      shadows: "low" as Shadows,
      smoothing: "normal" as Smoothing,
    },
  },
  balanced: {
    name: "Média",
    set: {
      resolution: "medium" as Resolution,
      textures: "medium" as Quality,
      reach: "medium" as Quality,
      shadows: "medium" as Shadows,
      smoothing: "normal" as Smoothing,
    },
  },
  fine: {
    name: "Alta",
    set: {
      resolution: "full" as Resolution,
      textures: "high" as Quality,
      reach: "high" as Quality,
      shadows: "high" as Shadows,
      smoothing: "normal" as Smoothing,
    },
  },
  best: {
    name: "Máxima",
    set: {
      resolution: "max" as Resolution,
      textures: "high" as Quality,
      reach: "high" as Quality,
      shadows: "max" as Shadows,
      smoothing: "high" as Smoothing,
    },
  },
};
export const videoDefaults = () => ({
  resolution: "medium" as Resolution,
  textures: "high" as Quality,
  reach: "high" as Quality,
  shadows: "low" as Shadows,
  smoothing: "normal" as Smoothing,
  adaptive: true,
  vsync: true,
  frameLimit: 0,
  showFps: false,
  sharpness: 50,
  grain: 50,
  brightness: 1,
  fov: 78,
  bob: 100,
  shake: 100,
  calm: false,
});
export const soundDefaults = () => ({
  volume: 100,
  music: 100,
  ambience: 100,
  monsters: 100,
  scares: 100,
  voices: 100,
  body: 100,
  effects: 100,
  muted: false,
  night: false,
  mono: false,
  captions: "normal" as CaptionSize,
});
export const controlDefaults = () => ({
  sensitivity: 0.75,
  directMouse: true,
  invert: false,
  keys: Object.fromEntries(actions.map((k) => [k, k])) as Record<
    Action,
    string
  >,
});
export const defaults = () => ({
  ...videoDefaults(),
  ...soundDefaults(),
  ...controlDefaults(),
});
export type Preferences = ReturnType<typeof defaults>;
const slot = "neon_pulse_settings_v1";
export function keyName(code: string) {
  return code === "Mouse2"
    ? "Mouse dir."
    : code
        .replace(/^Key|^Digit/, "")
        .replace("Escape", "Esc")
        .replace("ShiftLeft", "Shift")
        .replace("ControlLeft", "Ctrl");
}
export function validKey(code: string) {
  return (
    /^(Key[A-Z]|Digit[0-9]|ShiftLeft|ControlLeft|Mouse2|Escape)$/.test(code) &&
    !/^Key[QTMPRX]$/.test(code)
  );
}
function load() {
  const p = defaults();
  try {
    const v = JSON.parse(localStorage.getItem(slot) ?? "null");
    if (localStorage.getItem("np-fast") === "1") {
      p.resolution = p.textures = p.reach = "low";
    }
    if (!v) return p;
    // Antes o alcance dos objetos vinha junto com as texturas.
    v.reach ??= v.textures;
    for (const [key, options] of [
      ["resolution", resolutions],
      ["textures", qualityNames],
      ["reach", qualityNames],
      ["shadows", shadowSizes],
      ["smoothing", smoothings],
      ["captions", captionSizes],
    ] as const)
      if (typeof v[key] === "string" && Object.hasOwn(options, v[key]))
        Object.assign(p, { [key]: v[key] });
    if (frameLimits.includes(v.frameLimit)) p.frameLimit = v.frameLimit;
    for (const k of [
      "adaptive",
      "vsync",
      "showFps",
      "calm",
      "directMouse",
      "invert",
      "muted",
      "night",
      "mono",
    ] as const)
      if (typeof v[k] === "boolean") p[k] = v[k];
    for (const [k, min, max] of [
      ["sensitivity", 0.05, 3],
      ["brightness", 0.65, 1.5],
      ["fov", 65, 100],
      ["volume", 0, 100],
      ...channelIds.map((k) => [k, 0, 100] as const),
      ["sharpness", 0, 100],
      ["grain", 0, 100],
      ["bob", 0, 100],
      ["shake", 0, 100],
    ] as const)
      if (Number.isFinite(v[k])) p[k] = Math.min(max, Math.max(min, v[k]));
    if (
      actions.every(
        (k) =>
          typeof v.keys?.[k] === "string" &&
          validKey(v.keys[k]) &&
          (k === "Escape" || v.keys[k] !== "Escape"),
      ) &&
      new Set(actions.map((k) => v.keys[k])).size === actions.length
    )
      for (const k of actions) p.keys[k] = v.keys[k];
  } catch {}
  return p;
}
let current = load();
const listeners = new Set<() => void>();
export const prefs = () => current;
export function subscribe(fn: () => void) {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
}
export function save(patch: Partial<Preferences>) {
  current = { ...current, ...patch };
  try {
    localStorage.setItem(slot, JSON.stringify(current));
  } catch {}
  listeners.forEach((fn) => fn());
}
export function command(code: string): string {
  if (code === "Escape") return code;
  if (code === "ShiftRight") code = "ShiftLeft";
  if (code === "ControlRight") code = "ControlLeft";
  return (
    actions.find((a) => current.keys[a] === code) ??
    (validKey(code) ? "" : code)
  );
}
