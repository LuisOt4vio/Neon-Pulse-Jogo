import type { ApparitionKind } from "./horror";

// Aparições desenhadas em canvas como folhas de quadros (stop-motion). Cada
// quadro tem 256 × 512 px e os pés ficam na base, para o sprite apoiar no chão.
// Quadros: 0 parada · 1 cabeça tombada · 2 espasmo · 3–5 passos.
export const APPARITION_FRAMES = 6;
export const FRAME_W = 256;
export const FRAME_H = 512;
// Fração da altura do quadro ocupada pela figura e folga abaixo dos pés.
export const FIGURE_SPAN: Record<ApparitionKind, number> = {
  child: (500 - 118) / FRAME_H,
  shadow: (506 - 24) / FRAME_H,
};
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
// Dedos longos e finos, levemente curvados.
function hand(ctx: Ctx, x: number, y: number, dir: number, length: number) {
  ctx.strokeStyle = "#6f777c";
  ctx.lineCap = "round";
  for (let i = 0; i < 4; i++) {
    const off = (i - 1.5) * 2.1;
    ctx.lineWidth = 1.9 - i * 0.15;
    ctx.beginPath();
    ctx.moveTo(x + off, y);
    ctx.quadraticCurveTo(
      x + off + dir * 1.5,
      y + length * 0.6,
      x + off * 1.3 + dir * 3,
      y + length * (0.85 + 0.12 * Math.sin(i * 2.1)),
    );
    ctx.stroke();
  }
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

function drawChild(ctx: Ctx, p: Pose, rand: () => number) {
  const cx = 128,
    feet = 500,
    hip = 352,
    shoulder = 232 - p.hunch * 6,
    neck = 216 - p.hunch * 4;
  const skin = "#7f878b",
    skinDark = "#3f4549";
  ctx.save();
  ctx.translate(cx, feet);
  ctx.rotate(p.lean);
  ctx.translate(-cx, -feet);
  // Sombra no chão.
  ctx.fillStyle = radial(ctx, cx, feet + 2, 46, [
    [0, "rgba(0,0,0,.55)"],
    [1, "rgba(0,0,0,0)"],
  ]);
  ctx.beginPath();
  ctx.ellipse(cx, feet + 2, 46, 9, 0, 0, Math.PI * 2);
  ctx.fill();
  // Pernas finas, sujas perto dos pés.
  for (const side of [-1, 1]) {
    const sw = p.step * side;
    const fx = cx + side * 9 + sw * 22,
      fy = feet - Math.max(0, -sw) * 9;
    const leg = linear(ctx, 0, hip, 0, feet, [
      [0, skinDark],
      [0.35, skin],
      [0.85, "#5c6266"],
      [1, "#2a2d2f"],
    ]);
    limb(ctx, cx + side * 11, hip + 30, cx + side * 12 + sw * 9, hip + 84, fx, fy - 6, 6.5, 4, leg);
    ctx.fillStyle = "#2b2e30";
    ctx.beginPath();
    ctx.ellipse(fx + side * 2, fy - 3, 8, 4.5, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  // Camisola de hospital: larga, até o joelho, barra rasgada e manchas.
  const hem = feet - 92;
  ctx.beginPath();
  ctx.moveTo(cx - 25 - p.hunch * 2, shoulder);
  ctx.quadraticCurveTo(cx - 34, hip - 40, cx - 41, hem);
  const teeth = 9;
  for (let i = 0; i <= teeth; i++) {
    const x = cx - 41 + (82 * i) / teeth;
    ctx.lineTo(x, hem + (i % 2 ? 10 + rand() * 12 : rand() * 5));
  }
  ctx.quadraticCurveTo(cx + 34, hip - 40, cx + 25 + p.hunch * 2, shoulder);
  ctx.closePath();
  ctx.fillStyle = linear(ctx, cx - 42, 0, cx + 42, 0, [
    [0, "#2a2c2d"],
    [0.3, "#77766f"],
    [0.55, "#8c8a82"],
    [1, "#2f3132"],
  ]);
  ctx.fill();
  ctx.save();
  ctx.clip();
  // Dobras verticais.
  ctx.strokeStyle = "rgba(10,10,12,.35)";
  ctx.lineWidth = 1.4;
  for (let i = 0; i < 7; i++) {
    const x = cx - 30 + i * 10 + rand() * 4;
    ctx.beginPath();
    ctx.moveTo(x, shoulder + 30 + rand() * 30);
    ctx.quadraticCurveTo(x + (rand() - 0.5) * 8, hip, x + (rand() - 0.5) * 10, hem + 14);
    ctx.stroke();
  }
  // Manchas escuras escorrendo da gola e da barra.
  for (const [x, y, r, a] of [
    [cx + 8, shoulder + 22, 26, 0.55],
    [cx - 14, hem - 6, 34, 0.5],
    [cx + 20, hem - 20, 22, 0.4],
  ] as const) {
    ctx.fillStyle = radial(ctx, x, y, r, [
      [0, `rgba(48,14,10,${a})`],
      [1, "rgba(48,14,10,0)"],
    ]);
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }
  ctx.fillStyle = "rgba(40,12,9,.55)";
  for (let i = 0; i < 4; i++) {
    const x = cx - 6 + i * 6 + rand() * 4;
    ctx.fillRect(x, shoulder + 26, 1.6, 30 + rand() * 60);
  }
  // Escurece as bordas para ler como volume no escuro.
  ctx.fillStyle = linear(ctx, 0, shoulder, 0, hem + 20, [
    [0, "rgba(0,0,0,.25)"],
    [0.5, "rgba(0,0,0,0)"],
    [1, "rgba(0,0,0,.45)"],
  ]);
  ctx.fillRect(cx - 50, shoulder, 100, hem - shoulder + 30);
  ctx.restore();
  // Braços longos demais, pendurados; mãos abaixo do quadril.
  for (const side of [-1, 1]) {
    const reach = side > 0 ? p.reach : 0;
    const sx = cx + side * (23 + p.hunch * 2),
      hx = cx + side * (30 - reach * 10),
      hy = hip + 52 - reach * 40;
    const arm = linear(ctx, 0, shoulder, 0, hy, [
      [0, "#3d4346"],
      [0.5, skin],
      [1, "#6c7377"],
    ]);
    limb(ctx, sx, shoulder + 8, sx + side * 6, (shoulder + hy) / 2, hx, hy, 5.5, 3.6, arm);
    hand(ctx, hx, hy - 2, side, 20);
  }
  // Pescoço.
  ctx.fillStyle = skinDark;
  ctx.fillRect(cx - 5, neck - 6, 10, shoulder - neck + 10);
  // Cabeça com a rolagem do pescoço; o cabelo cai depois, com a gravidade.
  ctx.save();
  ctx.translate(cx + p.turn, neck);
  ctx.rotate(p.tilt);
  const headY = -40;
  ctx.fillStyle = "#07080a";
  ctx.beginPath();
  ctx.ellipse(0, headY, 26, 32, 0, 0, Math.PI * 2);
  ctx.fill();
  // Fresta do rosto: pele pálida, um olho e a boca entreaberta.
  ctx.fillStyle = linear(ctx, -7, 0, 7, 0, [
    [0, "#3c4246"],
    [0.5, "#b5baba"],
    [1, "#3c4246"],
  ]);
  ctx.beginPath();
  ctx.ellipse(1, headY + 7, 7.5, 25, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#060708";
  ctx.beginPath();
  ctx.ellipse(1.5, headY - 1, 4.4, 3.4, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#eef0ee";
  ctx.beginPath();
  ctx.arc(2.1, headY - 1.3, 1.45, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#110607";
  ctx.beginPath();
  ctx.ellipse(1, headY + 21, 3, 6, 0, 0, Math.PI * 2);
  ctx.fill();
  // Raízes do cabelo no couro cabeludo, já no espaço da tela.
  const m = ctx.getTransform();
  const roots: { x: number; y: number; out: number }[] = [];
  for (let i = 0; i <= 90; i++) {
    const u = (i / 90) * 2 - 1;
    if (Math.abs(u) < 0.1) continue; // fresta do rosto
    const a = Math.PI * (1.5 + 0.62 * u);
    const lx = 27 * Math.cos(a) + (rand() - 0.5) * 2,
      ly = headY + 33 * Math.sin(a) + 6;
    const w = m.transformPoint(new DOMPoint(lx, ly));
    roots.push({ x: w.x, y: w.y, out: Math.sign(u) });
  }
  ctx.restore();
  // Mechas pendem na vertical: grossas por baixo, fios finos por cima,
  // pontas desiguais. Nada de bloco sólido.
  const crown = Math.min(...roots.map((r) => r.y));
  ctx.lineCap = "round";
  for (const pass of [0, 1, 2]) {
    for (const r of roots) {
      if (pass === 2 && rand() < 0.5) continue;
      const len =
        (pass === 0 ? 120 : 100) + rand() * 70 + Math.abs(r.x - cx) * 0.9;
      const endY = Math.max(r.y + 40, crown + len);
      const sway = (rand() - 0.5) * 10;
      const endX = r.x + r.out * (2 + rand() * 7) + sway;
      ctx.strokeStyle =
        pass === 2
          ? "rgba(70,76,84," + (0.45 + rand() * 0.4) + ")"
          : "rgba(4,5,6," + (0.85 + rand() * 0.15) + ")";
      ctx.lineWidth = pass === 0 ? 5 + rand() * 3 : pass === 1 ? 1.6 + rand() * 2 : 0.6 + rand() * 0.8;
      ctx.beginPath();
      ctx.moveTo(r.x, r.y);
      ctx.bezierCurveTo(
        r.x + r.out * (5 + rand() * 6),
        r.y + 18,
        r.x + r.out * 4 + sway * 0.5,
        r.y + (endY - r.y) * 0.6,
        endX,
        endY,
      );
      ctx.stroke();
    }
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

const sheets: Partial<Record<ApparitionKind, HTMLCanvasElement>> = {};
// Folha com todos os quadros lado a lado (uma textura, troca por deslocamento).
export function apparitionSheet(kind: ApparitionKind) {
  const cached = sheets[kind];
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
    const rand = seeded(kind === "child" ? 0x51ed : 0x0b5c);
    ctx.clearRect(0, 0, FRAME_W, FRAME_H);
    if (kind === "child") drawChild(ctx, pose, rand);
    else drawShadow(ctx, pose, rand);
    grime(ctx, seeded(0x9e37 + i), FRAME_W, FRAME_H, 2600);
    // Borda levemente desfocada: a figura não parece recortada em papel.
    out.save();
    out.filter = "blur(0.6px)";
    out.drawImage(frame, i * FRAME_W, 0);
    out.restore();
  });
  sheets[kind] = sheet;
  return sheet;
}
