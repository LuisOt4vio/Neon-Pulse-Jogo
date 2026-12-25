// Ferramentas de desenho das bancadas (benchArt.ts): metal, latão, faíscas e
// o fundo de chapa, tudo em um quadro lógico de 640×340.
export type Ctx = CanvasRenderingContext2D;
export const BENCH = { w: 640, h: 340 } as const;
export const INK = {
  bone: "#e8e4d8",
  dim: "#aca797",
  lamp: "#efb148",
  ok: "#8ecb86",
  blood: "#b3201a",
};
export const hex = (c: number) => "#" + c.toString(16).padStart(6, "0");
export const clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v));

/** Mistura uma cor com preto (k < 0) ou branco (k > 0). */
export function tone(c: number, k: number) {
  const t = k < 0 ? 0 : 255,
    a = Math.abs(k);
  return (
    "rgb(" +
    [c >> 16, (c >> 8) & 255, c & 255]
      .map((v) => Math.round(v + (t - v) * a))
      .join() +
    ")"
  );
}
export function dice(seed: number) {
  let s = seed >>> 0;
  return () => (s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296;
}
export function grad(
  p: Ctx,
  x: number,
  y: number,
  x2: number,
  y2: number,
  stops: [number, string][],
) {
  const g = p.createLinearGradient(x, y, x2, y2);
  for (const [at, c] of stops) g.addColorStop(at, c);
  return g;
}
export function ball(
  p: Ctx,
  x: number,
  y: number,
  r: number,
  stops: [number, string][],
  dx = -0.35,
  dy = -0.4,
) {
  const g = p.createRadialGradient(x + dx * r, y + dy * r, r * 0.05, x, y, r);
  for (const [at, c] of stops) g.addColorStop(at, c);
  p.fillStyle = g;
  p.beginPath();
  p.arc(x, y, r, 0, 7);
  p.fill();
}
export function box(
  p: Ctx,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
  fill: string | CanvasGradient,
) {
  p.fillStyle = fill;
  p.beginPath();
  p.roundRect(x, y, w, h, r);
  p.fill();
}
/** Linha grossa em camadas, da borda ao brilho: cabos, canos, hastes. */
export function layered(p: Ctx, path: Path2D, layers: [number, string][]) {
  for (const [w, c] of layers) {
    p.lineWidth = w;
    p.strokeStyle = c;
    p.stroke(path);
  }
}
export function screw(p: Ctx, x: number, y: number, r = 6, turn = 0.6) {
  ball(p, x, y + 1.5, r + 1.5, [
    [0, "#000"],
    [1, "#000"],
  ]);
  ball(p, x, y, r, [
    [0, "#8b8d86"],
    [0.6, "#4a4c47"],
    [1, "#1d1f1c"],
  ]);
  p.save();
  p.translate(x, y);
  p.rotate(turn);
  p.fillStyle = "#0b0c0b";
  p.fillRect(-r * 0.8, -1, r * 1.6, 2);
  p.restore();
}
export function label(
  p: Ctx,
  text: string,
  x: number,
  y: number,
  size: number,
  color: string,
  align: CanvasTextAlign = "center",
  font = '600 {}px "Special Gothic", sans-serif',
) {
  p.font = font.replace("{}", String(size));
  p.textAlign = align;
  p.textBaseline = "middle";
  p.fillStyle = color;
  p.fillText(text, x, y);
}
export const CONDENSED = '{}px "Special Gothic Condensed One", sans-serif';
/** Número da tecla, discreto, ao lado do que ela pega. */
export function keycap(p: Ctx, n: number, x: number, y: number) {
  box(p, x - 9, y - 8, 18, 18, 4, "#7f7a6b");
  box(p, x - 9, y - 10, 18, 18, 4, "#d9d4c4");
  label(p, String(n), x, y - 0.5, 13, "#191815");
}

/** Chapa de fundo: aço escuro, arranhado, com óleo e ferrugem escorrida. */
export function plate(p: Ctx, seed: number) {
  const { w, h } = BENCH,
    r = dice(seed * 7919 + 3);
  p.fillStyle = grad(p, 0, 0, 0, h, [
    [0, "#2b302e"],
    [0.12, "#1f2322"],
    [1, "#121514"],
  ]);
  p.fillRect(0, 0, w, h);
  for (let i = 0; i < 1500; i++) {
    p.fillStyle = r() < 0.5 ? "rgba(255,255,255,.022)" : "rgba(0,0,0,.09)";
    p.fillRect(r() * w, r() * h, 1 + r() * 9, 1);
  }
  for (let i = 0; i < 26; i++) {
    const x = r() * w,
      y = r() * h,
      a = r() * 0.7 - 0.35,
      l = 16 + r() * 60;
    p.strokeStyle = `rgba(190,196,188,${0.03 + r() * 0.07})`;
    p.lineWidth = 0.6 + r() * 0.7;
    p.beginPath();
    p.moveTo(x, y);
    p.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l);
    p.stroke();
  }
  for (let i = 0; i < 11; i++) {
    const x = r() * w,
      y = r() * h * 0.5,
      l = 50 + r() * 180;
    p.fillStyle = grad(p, 0, y, 0, y + l, [
      [0, "rgba(98,52,22,0)"],
      [0.3, `rgba(98,52,22,${0.1 + r() * 0.16})`],
      [1, "rgba(70,34,14,0)"],
    ]);
    p.fillRect(x, y, 2 + r() * 7, l);
  }
  for (let i = 0; i < 9; i++) {
    const x = r() * w,
      y = r() * h,
      s = 20 + r() * 60,
      g = p.createRadialGradient(x, y, 0, x, y, s);
    g.addColorStop(0, "rgba(4,4,3,.4)");
    g.addColorStop(1, "rgba(4,4,3,0)");
    p.fillStyle = g;
    p.fillRect(x - s, y - s, s * 2, s * 2);
  }
  for (const [x, y] of [
    [13, 13],
    [w - 13, 13],
    [13, h - 13],
    [w - 13, h - 13],
  ])
    screw(p, x, y, 5, r() * 3);
}
/** Sombra nas bordas, por cima de tudo: a caixa é funda. */
export function depth(p: Ctx) {
  const { w, h } = BENCH;
  p.fillStyle = grad(p, 0, 0, 0, h, [
    [0, "rgba(0,0,0,.62)"],
    [0.1, "rgba(0,0,0,0)"],
    [0.93, "rgba(0,0,0,0)"],
    [1, "rgba(0,0,0,.4)"],
  ]);
  p.fillRect(0, 0, w, h);
  p.fillStyle = grad(p, 0, 0, w, 0, [
    [0, "rgba(0,0,0,.5)"],
    [0.05, "rgba(0,0,0,0)"],
    [0.95, "rgba(0,0,0,0)"],
    [1, "rgba(0,0,0,.5)"],
  ]);
  p.fillRect(0, 0, w, h);
}
export function blot(p: Ctx, x: number, y: number, s: number, seed: number) {
  const r = dice(seed * 131 + 17);
  p.fillStyle = "rgba(58,8,6,.82)";
  for (let i = 0; i < 16; i++) {
    const a = r() * 7,
      d = r() ** 1.6 * s;
    p.beginPath();
    p.ellipse(
      x + Math.cos(a) * d,
      y + Math.sin(a) * d * 0.7,
      s * (0.1 + r() * 0.3),
      s * (0.08 + r() * 0.2),
      a,
      0,
      7,
    );
    p.fill();
  }
}

type Speck = {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  max: number;
  hot: boolean;
};
/** Faíscas e fumaça curtas, para acerto e erro. */
export class Sparks {
  private list: Speck[] = [];
  burst(x: number, y: number, n: number, power = 1, hot = true) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * 6.28,
        v = (40 + Math.random() * 210) * power,
        max = (hot ? 0.18 : 0.5) + Math.random() * 0.4;
      this.list.push({
        x,
        y,
        vx: Math.cos(a) * v * (hot ? 1 : 0.2),
        vy: Math.sin(a) * v * (hot ? 1 : 0.2) - (hot ? 60 : 30) * power,
        life: max,
        max,
        hot,
      });
    }
  }
  draw(p: Ctx, dt: number) {
    this.list = this.list.filter((s) => (s.life -= dt) > 0);
    p.lineCap = "round";
    for (const s of this.list) {
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      if (s.hot) s.vy += 620 * dt;
      const k = s.life / s.max;
      if (s.hot) {
        p.strokeStyle = `rgba(255,${Math.round(150 + 105 * k)},${Math.round(60 + 160 * k)},${k})`;
        p.lineWidth = 1 + 1.4 * k;
        p.beginPath();
        p.moveTo(s.x, s.y);
        p.lineTo(s.x - s.vx * 0.022, s.y - s.vy * 0.022);
        p.stroke();
      } else {
        p.fillStyle = `rgba(150,146,136,${k * 0.16})`;
        p.beginPath();
        p.arc(s.x, s.y, 9 + (1 - k) * 22, 0, 7);
        p.fill();
      }
    }
  }
}
