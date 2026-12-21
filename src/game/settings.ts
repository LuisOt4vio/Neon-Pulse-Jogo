export const labels = {
  KeyW: "Frente",
  KeyS: "Trás",
  KeyA: "Esquerda",
  KeyD: "Direita",
  ShiftLeft: "Correr",
  KeyC: "Passo furtivo",
  KeyF: "Lanterna",
  KeyE: "Interagir",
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
export const videoDefaults = () => ({
  resolution: "medium" as Quality,
  textures: "high" as Quality,
  shadows: "low" as Quality,
  adaptive: true,
});
export const defaults = () => ({
  ...videoDefaults(),
  sensitivity: 0.75,
  invert: false,
  brightness: 1,
  volume: 100,
  muted: false,
  keys: Object.fromEntries(actions.map((k) => [k, k])) as Record<
    Action,
    string
  >,
});
type Preferences = ReturnType<typeof defaults>;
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
      p.resolution = p.textures = "low";
    }
    if (!v) return p;
    for (const key of ["resolution", "textures", "shadows"] as const)
      if (typeof v[key] === "string" && Object.hasOwn(qualityNames, v[key]))
        p[key] = v[key] as Quality;
    if (typeof v.adaptive === "boolean") p.adaptive = v.adaptive;
    for (const [k, min, max] of [
      ["sensitivity", 0.05, 3],
      ["brightness", 0.65, 1.5],
      ["volume", 0, 100],
    ] as const)
      if (Number.isFinite(v[k])) p[k] = Math.min(max, Math.max(min, v[k]));
    p.invert = v.invert === true;
    p.muted = v.muted === true;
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
