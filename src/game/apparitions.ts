// O vulto, desenhado em canvas como folha de quadros (stop-motion). A criança
// é um corpo 3D (waif.ts). Cada
// quadro tem 256 × 512 px e os pés ficam na base, para o sprite apoiar no chão.
// Quadros: 0 parada · 1 cabeça tombada · 2 espasmo · 3–5 passos.
export const APPARITION_FRAMES = 6;
export const FRAME_W = 256;
export const FRAME_H = 512;
// Fração da altura do quadro ocupada pela figura e folga abaixo dos pés.
export const FIGURE_SPAN = (506 - 24) / FRAME_H;
export const FEET_GAP = 10 / FRAME_H;

type Ctx = CanvasRenderingContext2D;
type Pose = {
  tilt: number; // rolagem da cabeça (rad)
  turn: number; // deslocamento lateral da cabeça
  lean: number; // inclinação do corpo inteiro
  step: number; // -1..1, perna esquerda/direita à frente
  hunch: number; // ombros erguidos
  reach: number; // braço direito avançando
};
const POSES: Pose[] = [
  { tilt: 0.07, turn: 0, lean: 0, step: 0, hunch: 0, reach: 0 },
  { tilt: 0.62, turn: 5, lean: 0.03, step: 0, hunch: 0.25, reach: 0 },
  { tilt: -0.42, turn: -4, lean: -0.04, step: 0.08, hunch: 1, reach: 0.6 },
  { tilt: 0.12, turn: 1, lean: 0.035, step: 1, hunch: 0.1, reach: 0.15 },
  { tilt: 0.02, turn: 0, lean: 0, step: 0, hunch: 0.05, reach: 0.05 },
  { tilt: -0.1, turn: -1, lean: -0.035, step: -1, hunch: 0.1, reach: -0.1 },
];

function seeded(seed: number) {
  let s = seed >>> 0;
  return () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296);
}
function linear(
  ctx: Ctx,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  stops: [number, string][],
) {
  const g = ctx.createLinearGradient(x0, y0, x1, y1);
  for (const [s, c] of stops) g.addColorStop(s, c);
  return g;
}
function radial(
  ctx: Ctx,
  x: number,
  y: number,
  r: number,
  stops: [number, string][],
) {
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  for (const [s, c] of stops) g.addColorStop(s, c);
  return g;
}
// Membro afunilado com joelho/cotovelo: um traço preenchido, não uma linha.
function limb(
  ctx: Ctx,
  ax: number,
  ay: number,
  kx: number,
  ky: number,
  bx: number,
  by: number,
  wa: number,
  wb: number,
  fill: string | CanvasGradient,
) {
  const nx = (x: number, y: number, w: number) => {
    const l = Math.hypot(x, y) || 1;
    return [(-y / l) * w, (x / l) * w];
  };
  const [ux, uy] = nx(kx - ax, ky - ay, wa);
  const [vx, vy] = nx(bx - kx, by - ky, wb);
  const [mx, my] = nx(bx - ax, by - ay, (wa + wb) / 2);
  ctx.beginPath();
  ctx.moveTo(ax + ux, ay + uy);
  ctx.quadraticCurveTo(kx + mx, ky + my, bx + vx, by + vy);
  ctx.lineTo(bx - vx, by - vy);
  ctx.quadraticCurveTo(kx - mx, ky - my, ax - ux, ay - uy);
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
}
function grime(ctx: Ctx, rand: () => number, w: number, h: number, n: number) {
  ctx.save();
  ctx.globalCompositeOperation = "source-atop";
  for (let i = 0; i < n; i++) {
    const x = rand() * w,
      y = rand() * h,
      a = rand() * 0.16;
    ctx.fillStyle = rand() < 0.5 ? `rgba(0,0,0,${a})` : `rgba(160,170,175,${a * 0.4})`;
    ctx.fillRect(x, y, 1 + rand() * 1.5, 1 + rand() * 1.5);
  }
  ctx.restore();
}

function drawShadow(ctx: Ctx, p: Pose, rand: () => number) {
  const cx = 128,
    feet = 506,
    hip = 300,
    shoulder = 118 - p.hunch * 5,
    neck = 104;
  ctx.save();
  ctx.translate(cx, feet);
  ctx.rotate(p.lean * 0.6);
  ctx.translate(-cx, -feet);
  const ink = "#030405";
  // Pernas longas que se desfazem em fumaça perto do chão.
  for (const side of [-1, 1]) {
    const sw = p.step * side;
    const leg = linear(ctx, 0, hip, 0, feet, [
      [0, ink],
      [0.75, "rgba(3,4,5,.92)"],
      [1, "rgba(3,4,5,0)"],
    ]);
    limb(ctx, cx + side * 9, hip, cx + side * 11 + sw * 10, hip + 110, cx + side * 9 + sw * 26, feet, 9, 5.5, leg);
  }
  // Tronco magro e curvado, ombros estreitos e altos.
  ctx.beginPath();
  ctx.moveTo(cx - 22, shoulder + 4);
  ctx.quadraticCurveTo(cx - 30, shoulder + 40, cx - 15, hip + 6);
  ctx.lineTo(cx + 15, hip + 6);
  ctx.quadraticCurveTo(cx + 30, shoulder + 40, cx + 22, shoulder + 4);
  ctx.quadraticCurveTo(cx, shoulder - 8, cx - 22, shoulder + 4);
  ctx.fillStyle = ink;
  ctx.fill();
  // Costelas mal insinuadas pelo contraluz.
  ctx.strokeStyle = "rgba(70,86,102,.18)";
  ctx.lineWidth = 1.2;
  for (let i = 0; i < 6; i++) {
    const y = shoulder + 34 + i * 13;
    ctx.beginPath();
    ctx.moveTo(cx - 3, y);
    ctx.quadraticCurveTo(cx - 14, y + 4, cx - 20 + i, y + 10);
    ctx.moveTo(cx + 3, y);
    ctx.quadraticCurveTo(cx + 14, y + 4, cx + 20 - i, y + 10);
    ctx.stroke();
  }
  // Braços até abaixo dos joelhos, dedos compridos.
  for (const side of [-1, 1]) {
    const reach = side > 0 ? p.reach : 0;
    const sx = cx + side * 21,
      hx = cx + side * (38 - reach * 18),
      hy = hip + 150 - reach * 70;
    limb(ctx, sx, shoulder + 8, sx + side * 12, (shoulder + hy) / 2 - 10, hx, hy, 5.2, 3.2, ink);
    ctx.strokeStyle = ink;
    ctx.lineCap = "round";
    for (let i = 0; i < 4; i++) {
      ctx.lineWidth = 2.2 - i * 0.2;
      ctx.beginPath();
      ctx.moveTo(hx + (i - 1.5) * 2.4, hy);
      ctx.quadraticCurveTo(hx + (i - 1.5) * 3 + side * 2, hy + 18, hx + (i - 1.5) * 3.4 + side * 5, hy + 34 + i * 2);
      ctx.stroke();
    }
  }
  // Pescoço projetado para a frente e cabeça pequena, sem rosto.
  ctx.save();
  ctx.translate(cx + p.turn, neck + 6);
  ctx.rotate(p.tilt);
  ctx.fillStyle = ink;
  ctx.fillRect(-4.5, -6, 9, 22);
  ctx.beginPath();
  ctx.ellipse(0, -30, 17, 25, 0, 0, Math.PI * 2);
  ctx.fill();
  // Dois pontos de luz no lugar dos olhos, assimétricos.
  for (const [x, y, r] of [
    [-6.5, -33, 2.2],
    [6, -31.5, 1.6],
  ] as const) {
    ctx.fillStyle = radial(ctx, x, y, r * 4, [
      [0, "rgba(220,230,235,.9)"],
      [0.35, "rgba(150,170,185,.35)"],
      [1, "rgba(150,170,185,0)"],
    ]);
    ctx.fillRect(x - r * 4, y - r * 4, r * 8, r * 8);
  }
  ctx.restore();
  // Contraluz frio na borda esquerda e névoa em volta da silhueta.
  ctx.globalCompositeOperation = "source-atop";
  ctx.fillStyle = linear(ctx, cx - 40, 0, cx + 10, 0, [
    [0, "rgba(90,110,130,.35)"],
    [0.4, "rgba(90,110,130,0)"],
  ]);
  ctx.fillRect(0, 0, FRAME_W, FRAME_H);
  ctx.globalCompositeOperation = "source-over";
  void rand;
  ctx.restore();
}

let cached: HTMLCanvasElement | undefined;
// Folha com todos os quadros lado a lado (uma textura, troca por deslocamento).
export function apparitionSheet() {
  if (cached) return cached;
  const sheet = document.createElement("canvas");
  sheet.width = FRAME_W * APPARITION_FRAMES;
  sheet.height = FRAME_H;
  const out = sheet.getContext("2d")!;
  const frame = document.createElement("canvas");
  frame.width = FRAME_W;
  frame.height = FRAME_H;
  const ctx = frame.getContext("2d")!;
  POSES.forEach((pose, i) => {
    // Mesma semente em todos os quadros: cabelo e manchas não "fervem".
    const rand = seeded(0x0b5c);
    ctx.clearRect(0, 0, FRAME_W, FRAME_H);
    drawShadow(ctx, pose, rand);
    grime(ctx, seeded(0x9e37 + i), FRAME_W, FRAME_H, 2600);
    // Borda levemente desfocada: a figura não parece recortada em papel.
    out.save();
    out.filter = "blur(0.6px)";
    out.drawImage(frame, i * FRAME_W, 0);
    out.restore();
  });
  return (cached = sheet);
}
