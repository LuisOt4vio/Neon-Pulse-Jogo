// Triturador emperrado: o que ficou preso sai puxado pelo vão entre os dois
// rolos, sem encostar nos dentes. Medidas em alturas do painel: x vai do fundo
// (0) à bandeja (EXIT em diante), y de 0 a 1. Lógica pura.

export interface JamSpec {
  count: number;
  /** Meia altura do vão. */
  half: number;
  /** Rolos girando: radianos por segundo que a onda anda. */
  drift: number;
}
export type JunkKind = "finger" | "tooth" | "ring" | "clip" | "hair" | "eye";
export interface Junk {
  kind: JunkKind;
  home: number;
  x: number;
  y: number;
  r: number;
  out: boolean;
}
export interface Jam extends JamSpec {
  junk: Junk[];
  held: number;
  t: number;
  phase: number;
  errors: number;
}
export type JamEvent = "cut" | "out" | "none";

export const EXIT = 1.55;
const AMP = 0.17,
  WAVE = 5.2;
const KINDS: JunkKind[] = ["finger", "tooth", "clip", "hair", "ring", "eye"];

export function jam(spec: JamSpec, rand: () => number = Math.random): Jam {
  const kinds = KINDS.slice();
  for (let i = kinds.length - 1; i > 0; i--) {
    const j = Math.min(i, Math.floor(rand() * (i + 1)));
    [kinds[i], kinds[j]] = [kinds[j], kinds[i]];
  }
  // Sempre tem um dedo no meio.
  const f = kinds.indexOf("finger");
  if (f >= spec.count) [kinds[0], kinds[f]] = [kinds[f], kinds[0]];
  const j: Jam = {
    ...spec,
    junk: [],
    held: -1,
    t: 0,
    phase: rand() * Math.PI * 2,
    errors: 0,
  };
  for (let i = 0; i < spec.count; i++) {
    const home = 0.22 + ((i + rand() * 0.4) * 1.02) / spec.count;
    j.junk.push({
      kind: kinds[i],
      home,
      x: home,
      y: middle(j, home),
      r: 0.04,
      out: false,
    });
  }
  return j;
}

/** Altura do meio do vão. */
export function middle(j: Jam, x: number) {
  return 0.5 + AMP * Math.sin(x * WAVE + j.phase - j.drift * j.t);
}

function touches(j: Jam, x: number, y: number, r: number) {
  for (const s of [-0.7, 0, 0.7]) {
    const q = x + s * r;
    if (q >= EXIT) continue;
    if (Math.abs(y - middle(j, q)) + (s ? 0.7 : 1) * r > j.half) return true;
  }
  return false;
}
function slip(j: Jam): JamEvent {
  const o = j.junk[j.held];
  o.x = o.home;
  o.y = middle(j, o.home);
  j.held = -1;
  j.errors++;
  return "cut";
}

export function grabJunk(j: Jam, i: number) {
  if (!j.junk[i] || j.junk[i].out || j.held === i) return false;
  dropJunk(j);
  j.held = i;
  return true;
}
/** Soltar no meio do caminho: a peça escorrega de volta. */
export function dropJunk(j: Jam) {
  if (j.held < 0) return false;
  const o = j.junk[j.held];
  o.x = o.home;
  j.held = -1;
  return true;
}

/** Leva a peça da mão até o ponto, passo a passo: salto não pula dente. */
export function dragJunk(j: Jam, x: number, y: number): JamEvent {
  const o = j.junk[j.held];
  if (!o) return "none";
  const dx = x - o.x,
    dy = y - o.y,
    steps = Math.max(1, Math.ceil(Math.hypot(dx, dy) / 0.012)),
    sx = o.x,
    sy = o.y;
  for (let s = 1; s <= steps; s++) {
    o.x = Math.max(0.05, sx + (dx * s) / steps);
    o.y = sy + (dy * s) / steps;
    if (touches(j, o.x, o.y, o.r)) return slip(j);
    if (o.x >= EXIT + o.r) {
      o.out = true;
      j.held = -1;
      return "out";
    }
  }
  return "none";
}

/** Os rolos andam; o que está na mão pode ser pego por eles. */
export function jamTick(j: Jam, dt: number): JamEvent {
  j.t += dt;
  j.junk.forEach((o, i) => {
    if (!o.out && i !== j.held) o.y = middle(j, o.home);
  });
  const o = j.junk[j.held];
  return o && touches(j, o.x, o.y, o.r) ? slip(j) : "none";
}
export const jamDone = (j: Jam) => j.junk.every((o) => o.out);
