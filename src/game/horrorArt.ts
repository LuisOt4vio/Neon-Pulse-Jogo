import { SCARE_FACES, type ApparitionKind } from "./horror";

// Arte procedural dos sustos: quatro rostos corrompidos para o clarão e duas
// silhuetas para as aparições. Tudo é desenhado uma vez em canvas e reaproveitado,
// sem baixar imagens extras no meio da partida.
type Ctx = CanvasRenderingContext2D;
const SIZE = 640;

function surface(width: number, height: number) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  return canvas;
}
function seeded(seed: number) {
  let s = seed >>> 0;
  return () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296);
}
function oval(
  ctx: Ctx,
  x: number,
  y: number,
  rx: number,
  ry: number,
  rotation = 0,
) {
  ctx.beginPath();
  ctx.ellipse(
    x,
    y,
    Math.max(0.5, rx),
    Math.max(0.5, ry),
    rotation,
    0,
    Math.PI * 2,
  );
}
function paint(
  ctx: Ctx,
  x: number,
  y: number,
  rx: number,
  ry: number,
  fill: string | CanvasGradient,
  rotation = 0,
) {
  oval(ctx, x, y, rx, ry, rotation);
  ctx.fillStyle = fill;
  ctx.fill();
}
function radial(
  ctx: Ctx,
  x: number,
  y: number,
  r0: number,
  r1: number,
  stops: [number, string][],
) {
  const g = ctx.createRadialGradient(x, y, r0, x, y, r1);
  for (const [stop, color] of stops) g.addColorStop(stop, color);
  return g;
}
function crack(
  ctx: Ctx,
  rand: () => number,
  x: number,
  y: number,
  angle: number,
  length: number,
  width: number,
  color: string,
) {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineCap = "round";
  let lx = x,
    ly = y,
    a = angle,
    w = width;
  const segments = 4 + Math.floor(rand() * 4);
  for (let i = 0; i < segments && w > 0.4; i++) {
    const step = (length / segments) * (0.7 + rand() * 0.6);
    a += (rand() - 0.5) * 0.8;
    const nx = lx + Math.cos(a) * step,
      ny = ly + Math.sin(a) * step;
    ctx.lineWidth = w;
    ctx.beginPath();
    ctx.moveTo(lx, ly);
    ctx.quadraticCurveTo(
      lx + Math.cos(a - 0.4) * step * 0.5,
      ly + Math.sin(a - 0.4) * step * 0.5,
      nx,
      ny,
    );
    ctx.stroke();
    if (rand() < 0.5)
      crack(
        ctx,
        rand,
        (lx + nx) / 2,
        (ly + ny) / 2,
        a + (rand() < 0.5 ? 1 : -1) * (0.5 + rand() * 0.7),
        length * 0.45,
        w * 0.65,
        color,
      );
    lx = nx;
    ly = ny;
    w *= 0.82;
  }
  ctx.restore();
}
function pores(
  ctx: Ctx,
  rand: () => number,
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  count: number,
  dark: number,
  light: number,
) {
  ctx.save();
  oval(ctx, cx, cy, rx, ry);
  ctx.clip();
  for (let i = 0; i < count; i++) {
    const a = rand() * Math.PI * 2,
      r = Math.sqrt(rand());
    const x = cx + Math.cos(a) * r * rx,
      y = cy + Math.sin(a) * r * ry;
    const s = 1 + rand() * 4.5;
    ctx.fillStyle =
      rand() < 0.6
        ? `rgba(20,16,12,${dark * (0.4 + rand())})`
        : `rgba(255,246,226,${light * (0.4 + rand())})`;
    oval(ctx, x, y, s, s * (0.5 + rand()), rand() * 3);
    ctx.fill();
  }
  ctx.restore();
}
function strand(
  ctx: Ctx,
  rand: () => number,
  x: number,
  y: number,
  angle: number,
  length: number,
  width: number,
  color: string,
  curve = 0.5,
) {
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.quadraticCurveTo(
    x + Math.cos(angle + (rand() - 0.5) * curve) * length * 0.5,
    y + Math.sin(angle + (rand() - 0.5) * curve) * length * 0.5,
    x + Math.cos(angle) * length,
    y + Math.sin(angle) * length,
  );
  ctx.stroke();
}

type EyeOptions = {
  pupil?: "pin" | "milky" | "none";
  lookX?: number;
  lookY?: number;
  glow?: string;
  tear?: number;
  ring?: string;
  pinScale?: number;
};
function hollowEye(
  ctx: Ctx,
  rand: () => number,
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  rotation: number,
  opts: EyeOptions = {},
) {
  ctx.save();
  // Veias finas saindo da órbita para dentro da pele.
  for (let i = 0; i < 4; i++) {
    const a = rand() * Math.PI * 2;
    crack(
      ctx,
      rand,
      cx + Math.cos(a) * rx * 1.02,
      cy + Math.sin(a) * ry * 1.02,
      a + (rand() - 0.5) * 0.6,
      Math.max(rx, ry) * (0.35 + rand() * 0.4),
      2.2,
      "rgba(74,20,24,.42)",
    );
  }
  const halo = radial(ctx, cx, cy, rx * 0.35, Math.max(rx, ry) * 2.25, [
    [0, "rgba(6,3,4,.9)"],
    [0.48, "rgba(18,7,10,.52)"],
    [0.8, "rgba(34,12,16,.2)"],
    [1, "rgba(34,12,16,0)"],
  ]);
  ctx.fillStyle = halo;
  oval(ctx, cx, cy, rx * 2.25, ry * 2.15, rotation);
  ctx.fill();
  // Contorno irregular: a borda da órbita parece rasgada, nunca um círculo limpo.
  ctx.beginPath();
  const n = 26;
  for (let i = 0; i <= n; i++) {
    const a = (i / n) * Math.PI * 2;
    const wob = 1 + (rand() - 0.5) * 0.14;
    const x = cx + Math.cos(a) * rx * wob,
      y = cy + Math.sin(a) * ry * wob;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
  const hole = radial(ctx, cx + rx * 0.08, cy + ry * 0.1, 1, Math.max(rx, ry) * 1.14, [
    [0, "#000"],
    [0.5, "#010101"],
    [0.8, "#0b0405"],
    [0.93, "#2a0c0c"],
    [1, opts.ring ?? "#3a1915"],
  ]);
  ctx.fillStyle = hole;
  ctx.fill();
  ctx.strokeStyle = "rgba(0,0,0,.92)";
  ctx.lineWidth = 4.5;
  ctx.stroke();
  // Borda úmida superior: um brilho fino separa a órbita da pele.
  ctx.save();
  ctx.strokeStyle = "rgba(255,226,210,.16)";
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.ellipse(
    cx,
    cy + ry * 0.08,
    rx * 1.04,
    ry * 0.94,
    rotation,
    Math.PI * 1.08,
    Math.PI * 1.72,
  );
  ctx.stroke();
  ctx.restore();

  const px = cx + (opts.lookX ?? 0),
    py = cy + (opts.lookY ?? 0);
  const pupil = opts.pupil ?? "pin";
  if (pupil === "pin") {
    const pr = Math.max(3.5, rx * 0.17 * (opts.pinScale ?? 1));
    // Bloom em volta da pupila para o ponto de luz saltar no escuro.
    ctx.fillStyle = radial(ctx, px, py, 0, pr * 3.4, [
      [0, "rgba(255,236,208,.55)"],
      [0.35, "rgba(255,200,150,.2)"],
      [1, "rgba(255,180,120,0)"],
    ]);
    oval(ctx, px, py, pr * 3.4, pr * 3.4);
    ctx.fill();
    ctx.fillStyle = radial(ctx, px, py, 0, pr, [
      [0, "#ffffff"],
      [0.3, opts.glow ?? "#fff0d2"],
      [0.68, "rgba(255,196,150,.72)"],
      [1, "rgba(255,160,120,0)"],
    ]);
    oval(ctx, px, py, pr, pr);
    ctx.fill();
    ctx.fillStyle = "rgba(0,0,0,.9)";
    oval(ctx, px, py, Math.max(1, pr * 0.24), Math.max(1, pr * 0.24));
    ctx.fill();
    ctx.fillStyle = "rgba(255,255,255,.9)";
    oval(
      ctx,
      px - pr * 0.3,
      py - pr * 0.3,
      Math.max(0.8, pr * 0.16),
      Math.max(0.8, pr * 0.16),
    );
    ctx.fill();
  } else if (pupil === "milky") {
    const r = rx * 0.36;
    paint(ctx, px, py, r * 1.18, r * 1.18, "rgba(0,0,0,.9)");
    paint(
      ctx,
      px,
      py,
      r,
      r,
      radial(ctx, px - r * 0.25, py - r * 0.25, 1, r * 1.1, [
        [0, "#fffef4"],
        [0.35, "#d7e2dc"],
        [0.7, "#8fa3a0"],
        [0.92, "#3a4a4a"],
        [1, "rgba(14,20,20,.4)"],
      ]),
    );
    paint(
      ctx,
      px,
      py,
      r * 0.34,
      r * 0.34,
      radial(ctx, px, py, 0, r * 0.34, [
        [0, "#0b0f10"],
        [0.7, "#1d2828"],
        [1, "rgba(40,60,60,.5)"],
      ]),
    );
    paint(
      ctx,
      px - r * 0.34,
      py - r * 0.3,
      r * 0.16,
      r * 0.11,
      "rgba(255,255,255,.75)",
      -0.4,
    );
  }
  const tears = opts.tear ?? 0;
  for (let i = 0; i < tears; i++) {
    const x = cx + (rand() - 0.5) * rx * 1.2,
      base = cy + ry * 0.62,
      len = ry * (0.7 + rand() * 1.7);
    ctx.strokeStyle = `rgba(2,2,2,${0.65 + rand() * 0.25})`;
    ctx.lineWidth = rx * (0.08 + rand() * 0.07);
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(x, base);
    ctx.quadraticCurveTo(
      x + (rand() - 0.5) * 9,
      base + len * 0.5,
      x + (rand() - 0.5) * 16,
      base + len,
    );
    ctx.stroke();
  }
  ctx.restore();
}

function teethRow(
  ctx: Ctx,
  rand: () => number,
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  dir: -1 | 1,
  count: number,
  scale: number,
  long: boolean,
) {
  const span = rx * 0.84;
  for (let i = 0; i < count; i++) {
    if (rand() < 0.1) continue;
    const t = ((i + 0.5) / count) * 2 - 1;
    if (Math.abs(t) > 0.87) continue;
    const x = cx + t * span;
    const edgeY = cy + dir * Math.sqrt(Math.max(0, 1 - t * t)) * ry * 0.82;
    const w = (span * 2) / count;
    const len = ry * scale * (0.75 + rand() * 0.5) * (long ? 1.5 : 1);
    const tipX = x + (rand() - 0.5) * w * 0.35,
      tipY = edgeY - dir * len;
    ctx.beginPath();
    ctx.moveTo(x - w * 0.44, edgeY - dir * 4);
    ctx.lineTo(x + w * 0.44, edgeY - dir * 4);
    ctx.lineTo(tipX + w * 0.26, tipY + dir * 5);
    ctx.quadraticCurveTo(tipX, tipY - dir * 4, tipX - w * 0.3, tipY + dir * 2);
    ctx.closePath();
    const g = ctx.createLinearGradient(0, edgeY, 0, tipY);
    g.addColorStop(0, "#3e2f22");
    g.addColorStop(0.18, "#a8977a");
    g.addColorStop(0.62, "#e4dabf");
    g.addColorStop(0.9, "#f4eedb");
    g.addColorStop(1, "#b9ab88");
    ctx.fillStyle = g;
    ctx.fill();
    ctx.strokeStyle = "rgba(12,8,6,.72)";
    ctx.lineWidth = 1.6;
    ctx.stroke();
    // Brilho úmido no lado iluminado do dente.
    ctx.strokeStyle = "rgba(255,252,240,.5)";
    ctx.lineWidth = Math.max(1, w * 0.06);
    ctx.beginPath();
    ctx.moveTo(x - w * 0.22, edgeY - dir * len * 0.28);
    ctx.lineTo(tipX - w * 0.14, tipY + dir * len * 0.16);
    ctx.stroke();
  }
}
type MawOptions = {
  jag?: number;
  teethTop?: number;
  teethBottom?: number;
  scale?: number;
  long?: boolean;
};
function maw(
  ctx: Ctx,
  rand: () => number,
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  opts: MawOptions = {},
) {
  ctx.save();
  const halo = radial(ctx, cx, cy, ry * 0.2, Math.max(rx, ry) * 1.9, [
    [0, "rgba(5,3,3,.7)"],
    [0.55, "rgba(14,8,7,.35)"],
    [1, "rgba(14,8,7,0)"],
  ]);
  ctx.fillStyle = halo;
  oval(ctx, cx, cy, rx * 1.9, ry * 1.7);
  ctx.fill();
  const n = 34;
  const edge: [number, number][] = [];
  for (let i = 0; i <= n; i++) {
    const a = (i / n) * Math.PI * 2;
    const wob = 1 + (rand() - 0.5) * (opts.jag ?? 0.1);
    edge.push([cx + Math.cos(a) * rx * wob, cy + Math.sin(a) * ry * wob]);
  }
  ctx.beginPath();
  edge.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  ctx.closePath();
  ctx.fillStyle = radial(ctx, cx, cy, 2, Math.max(rx, ry) * 1.25, [
    [0, "#000"],
    [0.52, "#050001"],
    [0.84, "#1a0306"],
    [1, "#3a0a0e"],
  ]);
  ctx.fill();
  // Lábio grosso e escuro, com um brilho úmido por dentro.
  ctx.strokeStyle = "rgba(78,17,21,.85)";
  ctx.lineWidth = 12;
  ctx.stroke();
  ctx.strokeStyle = "rgba(4,1,2,.92)";
  ctx.lineWidth = 4;
  ctx.stroke();
  ctx.save();
  ctx.clip();
  // Fundo da garganta e língua sombria.
  paint(
    ctx,
    cx,
    cy + ry * 0.34,
    rx * 0.72,
    ry * 0.44,
    radial(ctx, cx, cy + ry * 0.34, 2, ry * 0.6, [
      [0, "rgba(92,18,24,.55)"],
      [0.6, "rgba(46,8,12,.4)"],
      [1, "rgba(0,0,0,0)"],
    ]),
  );
  const scale = opts.scale ?? 0.34;
  if (opts.teethTop)
    teethRow(ctx, rand, cx, cy, rx, ry, -1, opts.teethTop, scale, !!opts.long);
  if (opts.teethBottom)
    teethRow(ctx, rand, cx, cy, rx, ry, 1, opts.teethBottom, scale, !!opts.long);
  // Vignette interna: os dentes afundam na garganta.
  ctx.fillStyle = radial(
    ctx,
    cx,
    cy,
    Math.min(rx, ry) * 0.35,
    Math.max(rx, ry) * 1.02,
    [
      [0, "rgba(0,0,0,0)"],
      [0.62, "rgba(0,0,0,.12)"],
      [1, "rgba(0,0,0,.72)"],
    ],
  );
  ctx.fillRect(cx - rx * 1.2, cy - ry * 1.2, rx * 2.4, ry * 2.4);
  ctx.restore();
  ctx.strokeStyle = "rgba(228,140,130,.2)";
  ctx.lineWidth = 2.6;
  ctx.stroke();
  // Fios de saliva puxando da borda superior.
  ctx.lineCap = "round";
  for (let i = 0; i < 2; i++) {
    const dx = cx + (rand() - 0.5) * rx * 1.1;
    const y0 = cy - ry * 0.5 + rand() * ry * 0.2;
    const len = ry * (0.5 + rand() * 0.5);
    ctx.strokeStyle = "rgba(214,228,228,.24)";
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(dx, y0);
    ctx.quadraticCurveTo(
      dx + (rand() - 0.5) * 12,
      y0 + len * 0.5,
      dx + (rand() - 0.5) * 6,
      y0 + len,
    );
    ctx.stroke();
    paint(ctx, dx, y0 + len + 3, 2.6, 4, "rgba(214,228,228,.3)");
  }
  ctx.restore();
}

function grain(ctx: Ctx, rand: () => number, count: number) {
  const w = ctx.canvas.width,
    h = ctx.canvas.height;
  ctx.save();
  ctx.globalCompositeOperation = "source-atop";
  ctx.fillStyle = "rgba(0,0,0,.14)";
  for (let y = 0; y < h; y += 4) ctx.fillRect(0, y, w, 1.3);
  for (let i = 0; i < count; i++) {
    const a = rand() * 0.18;
    ctx.fillStyle =
      rand() < 0.45 ? `rgba(255,250,240,${a})` : `rgba(0,0,0,${a * 1.6})`;
    ctx.fillRect(rand() * w, rand() * h, 1 + rand() * 3.4, 1 + rand() * 2.2);
  }
  ctx.restore();
}
function chroma(ctx: Ctx, shift: number) {
  const w = ctx.canvas.width,
    h = ctx.canvas.height;
  const src = surface(w, h);
  src.getContext("2d")!.drawImage(ctx.canvas, 0, 0);
  for (const [color, dx] of [
    ["#ff1f4f", -shift],
    ["#19e6ff", shift],
  ] as const) {
    const layer = surface(w, h),
      l = layer.getContext("2d")!;
    l.drawImage(src, 0, 0);
    l.globalCompositeOperation = "source-in";
    l.fillStyle = color;
    l.fillRect(0, 0, w, h);
    ctx.save();
    ctx.globalCompositeOperation = "screen";
    ctx.globalAlpha = 0.24;
    ctx.drawImage(layer, dx, dx * 0.15);
    ctx.restore();
  }
}
function glitchSlices(
  ctx: Ctx,
  rand: () => number,
  count: number,
  maxShift: number,
) {
  const w = ctx.canvas.width,
    h = ctx.canvas.height;
  const src = surface(w, h);
  src.getContext("2d")!.drawImage(ctx.canvas, 0, 0);
  for (let i = 0; i < count; i++) {
    const y = Math.floor(rand() * h),
      bh = Math.floor(10 + rand() * 64);
    const shift = Math.round((rand() - 0.5) * 2 * maxShift);
    ctx.clearRect(0, y, w, bh);
    ctx.drawImage(src, 0, y, w, bh, shift, y, w, bh);
  }
}

// 0 — A criança: rosto redondo e pálido, olhos fundos e boca escancarada.
function childFace(rand: () => number) {
  const ctx = surface(SIZE, SIZE).getContext("2d")!;
  const cx = 320,
    cy = 345;
  ctx.fillStyle = radial(ctx, cx, 315, 90, 330, [
    [0, "rgba(0,0,0,.62)"],
    [0.55, "rgba(0,0,0,.3)"],
    [1, "rgba(0,0,0,0)"],
  ]);
  oval(ctx, cx, 320, 332, 332);
  ctx.fill();
  ctx.fillStyle = "#0b0c11";
  oval(ctx, cx, 248, 214, 220);
  ctx.fill();
  ctx.fillStyle = "#0c0f16";
  paint(ctx, cx - 168, 610, 118, 96, "#0b0e15");
  paint(ctx, cx + 168, 610, 118, 96, "#0b0e15");
  const fx = cx,
    fy = cy - 20,
    frx = 172,
    fry = 224;
  const skin = radial(ctx, fx - 46, fy - 90, 16, 258, [
    [0, "#f6f0df"],
    [0.3, "#d4cbb4"],
    [0.62, "#8d8473"],
    [0.86, "#3c3731"],
    [1, "#15130f"],
  ]);
  oval(ctx, fx, fy, frx, fry);
  ctx.fillStyle = skin;
  ctx.fill();
  paint(ctx, fx - frx + 6, fy + 18, 26, 42, "#8a8474", -0.15);
  paint(ctx, fx + frx - 6, fy + 18, 26, 42, "#837d6e", 0.15);
  ctx.save();
  oval(ctx, fx, fy, frx, fry);
  ctx.clip();
  // Suor frio: brilhos suaves na testa e na maçã do rosto.
  paint(
    ctx,
    fx - 54,
    fy - 102,
    72,
    34,
    radial(ctx, fx - 54, fy - 102, 2, 76, [
      [0, "rgba(255,250,236,.3)"],
      [0.6, "rgba(255,244,224,.12)"],
      [1, "rgba(255,244,224,0)"],
    ]),
    -0.18,
  );
  paint(
    ctx,
    fx + 60,
    fy + 28,
    26,
    44,
    radial(ctx, fx + 60, fy + 28, 2, 46, [
      [0, "rgba(255,240,220,.18)"],
      [1, "rgba(255,240,220,0)"],
    ]),
    0.2,
  );
  paint(ctx, fx, fy - fry + 28, frx * 1.2, 90, "rgba(10,8,7,.5)");
  paint(ctx, fx - frx + 30, fy + 80, 58, 86, "rgba(12,9,8,.3)", 0.3);
  paint(ctx, fx + frx - 30, fy + 80, 58, 86, "rgba(12,9,8,.3)", -0.3);
  paint(
    ctx,
    fx,
    fy + fry - 12,
    120,
    60,
    radial(ctx, fx, fy + fry - 12, 2, 120, [
      [0, "rgba(10,8,7,.4)"],
      [1, "rgba(10,8,7,0)"],
    ]),
  );
  pores(ctx, rand, fx, fy, frx, fry, 420, 0.24, 0.12);
  for (let i = 0; i < 5; i++)
    crack(
      ctx,
      rand,
      fx - 112 + i * 58 + rand() * 20,
      fy - fry + 36,
      Math.PI / 2 + (rand() - 0.5) * 0.9,
      70 + rand() * 80,
      2.2,
      "rgba(18,14,12,.55)",
    );
  ctx.restore();
  hollowEye(ctx, rand, fx - 74, fy - 32, 50, 60, -0.14, {
    lookX: 7,
    lookY: 4,
    tear: 3,
    ring: "#3a2a20",
  });
  hollowEye(ctx, rand, fx + 76, fy - 34, 54, 64, 0.16, {
    lookX: -6,
    lookY: 6,
    tear: 4,
    ring: "#3a2a20",
  });
  ctx.strokeStyle = "rgba(10,8,8,.55)";
  ctx.lineWidth = 7;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(fx - 132, fy - 102);
  ctx.quadraticCurveTo(fx - 76, fy - 116, fx - 28, fy - 98);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(fx + 28, fy - 100);
  ctx.quadraticCurveTo(fx + 82, fy - 122, fx + 136, fy - 104);
  ctx.stroke();
  paint(ctx, fx - 12, fy + 68, 8, 5, "rgba(12,9,8,.55)", 0.4);
  paint(ctx, fx + 12, fy + 68, 8, 5, "rgba(12,9,8,.55)", -0.4);
  maw(ctx, rand, fx, fy + 124, 68, 92, {
    jag: 0.14,
    teethTop: 8,
    teethBottom: 7,
    scale: 0.3,
  });
  crack(ctx, rand, fx - 58, fy + 118, 2.6, 64, 3.2, "rgba(16,10,10,.7)");
  crack(ctx, rand, fx + 58, fy + 118, 0.55, 64, 3.2, "rgba(16,10,10,.7)");
  for (let i = 0; i < 48; i++) {
    const x = fx - 166 + rand() * 332,
      y0 = fy - fry - 16 + rand() * 40;
    const tone = Math.floor(7 + rand() * 12);
    strand(
      ctx,
      rand,
      x,
      y0,
      Math.PI / 2 + (rand() - 0.5) * 0.5,
      60 + rand() * 150,
      2 + rand() * 5,
      `rgba(${tone},${tone + 1},${tone + 4},${0.72 + rand() * 0.25})`,
    );
  }
  for (let i = 0; i < 22; i++) {
    const left = rand() < 0.5;
    const x = left ? fx - frx + rand() * 44 : fx + frx - rand() * 44;
    strand(
      ctx,
      rand,
      x,
      fy - fry + rand() * 120,
      Math.PI / 2 + (left ? 0.1 : -0.1) + (rand() - 0.5) * 0.3,
      140 + rand() * 150,
      3 + rand() * 6,
      "rgba(7,8,12,.88)",
    );
  }
  grain(ctx, rand, 1600);
  chroma(ctx, 5);
  glitchSlices(ctx, rand, 4, 12);
  return ctx.canvas;
}

// 1 — O Eco: rosto comprido e azulado, boca costurada e olhos leitosos.
function echoFace(rand: () => number) {
  const ctx = surface(SIZE, SIZE).getContext("2d")!;
  const cx = 320;
  ctx.fillStyle = radial(ctx, cx, 320, 80, 330, [
    [0, "rgba(4,8,14,.62)"],
    [0.6, "rgba(2,6,10,.28)"],
    [1, "rgba(0,0,0,0)"],
  ]);
  oval(ctx, cx, 320, 330, 330);
  ctx.fill();
  ctx.fillStyle = "#05070c";
  ctx.beginPath();
  ctx.moveTo(cx, 40);
  ctx.bezierCurveTo(200, 48, 130, 180, 136, 400);
  ctx.bezierCurveTo(138, 500, 154, 590, 166, 636);
  ctx.lineTo(474, 636);
  ctx.bezierCurveTo(486, 590, 502, 500, 504, 400);
  ctx.bezierCurveTo(510, 180, 440, 48, cx, 40);
  ctx.closePath();
  ctx.fill();
  const fx = cx,
    fy = 330,
    frx = 136,
    fry = 236;
  const skin = radial(ctx, fx - 30, fy - 80, 12, 255, [
    [0, "#f0f6f2"],
    [0.28, "#bccbc9"],
    [0.62, "#75868a"],
    [0.88, "#2c383d"],
    [1, "#10161a"],
  ]);
  oval(ctx, fx, fy, frx, fry);
  ctx.fillStyle = skin;
  ctx.fill();
  ctx.save();
  oval(ctx, fx, fy, frx, fry);
  ctx.clip();
  paint(
    ctx,
    fx - 34,
    fy - 118,
    52,
    28,
    radial(ctx, fx - 34, fy - 118, 2, 56, [
      [0, "rgba(242,252,250,.34)"],
      [0.6, "rgba(230,246,244,.12)"],
      [1, "rgba(230,246,244,0)"],
    ]),
    -0.15,
  );
  paint(ctx, fx, fy - fry + 26, frx * 1.2, 86, "rgba(5,9,12,.55)");
  paint(ctx, fx - frx + 26, fy + 78, 42, 92, "rgba(5,9,12,.4)", 0.25);
  paint(ctx, fx + frx - 26, fy + 78, 42, 92, "rgba(5,9,12,.4)", -0.25);
  pores(ctx, rand, fx, fy, frx, fry, 360, 0.26, 0.14);
  for (let i = 0; i < 6; i++)
    crack(
      ctx,
      rand,
      fx - 82 + i * 33 + rand() * 14,
      fy - fry + 34,
      Math.PI / 2 + (rand() - 0.5) * 0.8,
      80 + rand() * 90,
      2.4,
      "rgba(8,14,16,.55)",
    );
  // marcas de afogamento: manchas escuras sob a pele
  for (let i = 0; i < 9; i++)
    paint(
      ctx,
      fx - frx + rand() * frx * 2,
      fy - 60 + rand() * fry * 1.7,
      10 + rand() * 26,
      7 + rand() * 18,
      `rgba(10,22,26,${0.08 + rand() * 0.12})`,
      rand() * 3,
    );
  ctx.restore();
  hollowEye(ctx, rand, fx - 58, fy - 56, 50, 46, -0.05, {
    pupil: "milky",
    lookX: -4,
    lookY: 3,
    tear: 4,
    ring: "#2a3438",
  });
  hollowEye(ctx, rand, fx + 60, fy - 54, 52, 48, 0.06, {
    pupil: "milky",
    lookX: 5,
    lookY: 3,
    tear: 3,
    ring: "#2a3438",
  });
  paint(ctx, fx - 13, fy + 54, 8, 4, "rgba(6,10,12,.72)", 0.5);
  paint(ctx, fx + 13, fy + 54, 8, 4, "rgba(6,10,12,.72)", -0.5);
  // boca costurada
  const my = fy + 112;
  paint(
    ctx,
    fx,
    my,
    104,
    34,
    radial(ctx, fx, my, 2, 104, [
      [0, "rgba(8,5,6,.55)"],
      [1, "rgba(8,5,6,0)"],
    ]),
  );
  ctx.strokeStyle = "#070405";
  ctx.lineWidth = 19;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(fx - 88, my - 2);
  ctx.quadraticCurveTo(fx, my + 18, fx + 88, my - 2);
  ctx.stroke();
  for (let i = -6; i <= 6; i++) {
    const t = i / 6.5,
      x = fx + t * 82,
      y = my + (1 - t * t) * 9;
    ctx.strokeStyle = "rgba(10,7,7,.96)";
    ctx.lineWidth = 5;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(x - 3, y - 24 - rand() * 5);
    ctx.lineTo(x + 3, y + 24 + rand() * 5);
    ctx.stroke();
    ctx.strokeStyle = "rgba(150,140,122,.5)";
    ctx.lineWidth = 1.7;
    ctx.beginPath();
    ctx.moveTo(x - 12, y - 19);
    ctx.lineTo(x + 12, y + 19);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(x + 12, y - 19);
    ctx.lineTo(x - 12, y + 19);
    ctx.stroke();
  }
  // fios de cabelo emoldurando e cobrindo a testa
  for (let i = 0; i < 62; i++) {
    const left = i % 2 === 0;
    const x = left ? fx - frx - 8 - rand() * 72 : fx + frx + 8 + rand() * 72;
    strand(
      ctx,
      rand,
      x,
      76 + rand() * 64,
      Math.PI / 2 + (rand() - 0.5) * 0.18,
      380 + rand() * 212,
      2 + rand() * 5,
      "rgba(4,6,10,.9)",
      0.18,
    );
  }
  for (let i = 0; i < 30; i++) {
    const x = fx - frx + rand() * frx * 2;
    strand(
      ctx,
      rand,
      x,
      fy - fry - 12 + rand() * 22,
      Math.PI / 2 + (rand() - 0.5) * 0.35,
      52 + rand() * 96,
      2 + rand() * 4,
      "rgba(5,7,11,.85)",
    );
  }
  grain(ctx, rand, 1700);
  chroma(ctx, 6);
  glitchSlices(ctx, rand, 6, 16);
  return ctx.canvas;
}

// 2 — O Sinal: máscara metálica rachada, um olho cego e um olho aceso.
function signalFace(rand: () => number) {
  const ctx = surface(SIZE, SIZE).getContext("2d")!;
  ctx.fillStyle = radial(ctx, 320, 320, 90, 330, [
    [0, "rgba(2,8,10,.62)"],
    [0.58, "rgba(0,4,6,.26)"],
    [1, "rgba(0,0,0,0)"],
  ]);
  oval(ctx, 320, 320, 330, 330);
  ctx.fill();
  const mask = new Path2D();
  mask.moveTo(320, 68);
  mask.lineTo(434, 140);
  mask.lineTo(494, 330);
  mask.lineTo(412, 562);
  mask.lineTo(320, 602);
  mask.lineTo(230, 562);
  mask.lineTo(148, 330);
  mask.lineTo(206, 140);
  mask.closePath();
  const metal = ctx.createLinearGradient(140, 80, 500, 600);
  metal.addColorStop(0, "#8a9ca1");
  metal.addColorStop(0.32, "#39484d");
  metal.addColorStop(0.68, "#11181d");
  metal.addColorStop(1, "#40535a");
  ctx.fillStyle = metal;
  ctx.fill(mask);
  ctx.strokeStyle = "rgba(0,0,0,.8)";
  ctx.lineWidth = 9;
  ctx.stroke(mask);
  ctx.save();
  ctx.clip(mask);
  ctx.fillStyle = radial(ctx, 236, 200, 20, 310, [
    [0, "rgba(224,244,244,.55)"],
    [0.5, "rgba(150,190,195,.18)"],
    [1, "rgba(0,0,0,0)"],
  ]);
  ctx.fillRect(0, 0, SIZE, SIZE);
  // emendas e rebites
  ctx.strokeStyle = "rgba(4,8,10,.55)";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(160, 250);
  ctx.lineTo(480, 236);
  ctx.moveTo(320, 70);
  ctx.lineTo(320, 236);
  ctx.stroke();
  for (let i = 0; i < 12; i++) {
    const x = 176 + (i % 4) * 96,
      y = 120 + Math.floor(i / 4) * 62;
    paint(ctx, x, y, 4.5, 4.5, "rgba(8,12,14,.8)");
    paint(ctx, x - 1.2, y - 1.2, 1.8, 1.8, "rgba(190,214,214,.55)");
  }
  for (let i = 0; i < 80; i++) {
    const x = 140 + rand() * 360,
      y = 90 + rand() * 490;
    ctx.strokeStyle =
      rand() < 0.5
        ? `rgba(200,224,224,${0.05 + rand() * 0.12})`
        : `rgba(0,0,0,${0.08 + rand() * 0.16})`;
    ctx.lineWidth = 1 + rand() * 2;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + (rand() - 0.5) * 50, y + (rand() - 0.5) * 24);
    ctx.stroke();
  }
  // olho esquerdo: buraco fundo
  hollowEye(ctx, rand, 242, 300, 62, 54, -0.08, {
    pupil: "none",
    ring: "#050708",
  });
  // olho direito: esfera pálida acesa com pupila em fenda
  const ex = 398,
    ey = 292;
  paint(ctx, ex, ey, 74, 62, "#020405", 0.1);
  paint(
    ctx,
    ex,
    ey,
    44,
    42,
    radial(ctx, ex - 8, ey - 8, 2, 46, [
      [0, "#fffdf2"],
      [0.45, "#d8f4ee"],
      [0.85, "#5aa6a4"],
      [1, "#0c2024"],
    ]),
    0.1,
  );
  paint(ctx, ex + 2, ey, 7, 31, "#020405", 0.05);
  // placa nasal
  ctx.fillStyle = "#040506";
  ctx.beginPath();
  ctx.moveTo(320, 318);
  ctx.lineTo(296, 392);
  ctx.lineTo(344, 392);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = "rgba(140,168,170,.25)";
  ctx.lineWidth = 2.5;
  ctx.stroke();
  // sorriso largo demais
  maw(ctx, rand, 320, 472, 150, 66, {
    jag: 0.06,
    teethTop: 12,
    teethBottom: 11,
    scale: 0.42,
  });
  crack(ctx, rand, 172, 458, -0.6, 96, 4, "rgba(3,5,6,.85)");
  crack(ctx, rand, 468, 458, Math.PI + 0.6, 96, 4, "rgba(3,5,6,.85)");
  crack(ctx, rand, 218, 162, 1.1, 70, 3, "rgba(3,5,6,.7)");
  crack(ctx, rand, 430, 172, 2.0, 62, 3, "rgba(3,5,6,.7)");
  // glifos corrompidos na testa
  for (let i = 0; i < 9; i++) {
    const x = 262 + (i % 5) * 15,
      y = 172 + Math.floor(i / 5) * 12;
    ctx.fillStyle = `rgba(150,246,250,${0.25 + rand() * 0.3})`;
    ctx.fillRect(x, y, 2 + rand() * 8, 2 + rand() * 3);
  }
  ctx.restore();
  grain(ctx, rand, 1500);
  chroma(ctx, 7);
  glitchSlices(ctx, rand, 7, 22);
  for (let i = 0; i < 6; i++) {
    const x = 230 + rand() * 180,
      y = 88 + rand() * 400,
      h = 26 + rand() * 100;
    ctx.fillStyle = `rgba(140,250,255,${0.1 + rand() * 0.18})`;
    ctx.fillRect(x, y, 2 + rand() * 5, h);
  }
  return ctx.canvas;
}

// 3 — A Fome: rosto encovado, olhos quase sumindo e uma boca vertical cheia de agulhas.
function hungerFace(rand: () => number) {
  const ctx = surface(SIZE, SIZE).getContext("2d")!;
  const fx = 320,
    fy = 318,
    frx = 152,
    fry = 254;
  ctx.fillStyle = radial(ctx, fx, 320, 80, 320, [
    [0, "rgba(4,4,6,.65)"],
    [0.58, "rgba(2,2,3,.3)"],
    [1, "rgba(0,0,0,0)"],
  ]);
  oval(ctx, fx, 320, 326, 326);
  ctx.fill();
  ctx.fillStyle = "#06070a";
  oval(ctx, fx, 250, 176, 232);
  ctx.fill();
  const skin = radial(ctx, 290, 220, 10, 285, [
    [0, "#e4dfcd"],
    [0.26, "#a8a391"],
    [0.6, "#5d5a4f"],
    [0.85, "#24221e"],
    [1, "#0c0b0a"],
  ]);
  oval(ctx, fx, fy, frx, fry);
  ctx.fillStyle = skin;
  ctx.fill();
  // Maçãs do rosto fundas: luz dura num lado, sombra no outro.
  paint(
    ctx,
    fx - 62,
    fy - 118,
    46,
    30,
    radial(ctx, fx - 62, fy - 118, 2, 50, [
      [0, "rgba(255,248,226,.3)"],
      [1, "rgba(255,248,226,0)"],
    ]),
    -0.2,
  );
  paint(ctx, fx - frx + 4, fy + 10, 22, 44, "#57544a", 0.1);
  paint(ctx, fx + frx - 4, fy + 10, 22, 44, "#514e45", -0.1);
  ctx.save();
  oval(ctx, fx, fy, frx, fry);
  ctx.clip();
  paint(ctx, fx, fy - fry + 26, frx * 1.2, 80, "rgba(4,4,4,.55)");
  paint(ctx, 228, 408, 46, 86, "rgba(4,4,4,.68)", 0.35);
  paint(ctx, 412, 408, 46, 86, "rgba(4,4,4,.68)", -0.35);
  paint(ctx, 212, 268, 36, 74, "rgba(4,4,4,.5)", 0.2);
  paint(ctx, 428, 268, 36, 74, "rgba(4,4,4,.5)", -0.2);
  pores(ctx, rand, fx, fy, frx, fry, 540, 0.3, 0.12);
  for (let i = 0; i < 14; i++)
    crack(
      ctx,
      rand,
      190 + rand() * 260,
      150 + rand() * 90,
      1.1 + rand() * 1.2,
      60 + rand() * 90,
      3.2,
      "rgba(8,10,12,.6)",
    );
  paint(ctx, fx, 212, 128, 18, "rgba(225,220,200,.14)");
  ctx.restore();
  hollowEye(ctx, rand, 250, 302, 62, 52, -0.18, {
    lookX: 4,
    lookY: 2,
    glow: "#eef8ff",
    ring: "#0c0b0a",
    pinScale: 0.62,
  });
  hollowEye(ctx, rand, 394, 300, 64, 54, 0.18, {
    lookX: -4,
    lookY: 2,
    glow: "#eef8ff",
    ring: "#0c0b0a",
    pinScale: 0.62,
  });
  ctx.fillStyle = "#050404";
  ctx.beginPath();
  ctx.moveTo(320, 356);
  ctx.bezierCurveTo(302, 372, 288, 392, 296, 408);
  ctx.bezierCurveTo(304, 400, 312, 396, 320, 396);
  ctx.bezierCurveTo(328, 396, 336, 400, 344, 408);
  ctx.bezierCurveTo(352, 392, 338, 372, 320, 356);
  ctx.closePath();
  ctx.fill();
  maw(ctx, rand, 320, 490, 54, 92, {
    jag: 0.16,
    teethTop: 7,
    teethBottom: 7,
    scale: 0.36,
    long: true,
  });
  crack(ctx, rand, 272, 470, 2.5, 84, 3.5, "rgba(6,5,5,.75)");
  crack(ctx, rand, 368, 470, 0.65, 84, 3.5, "rgba(6,5,5,.75)");
  for (let i = 0; i < 34; i++) {
    const x = fx - frx + rand() * frx * 2,
      y0 = fy - fry - 10 + rand() * 34;
    strand(
      ctx,
      rand,
      x,
      y0,
      Math.PI / 2 + (rand() - 0.5) * 0.6,
      50 + rand() * 150,
      1.5 + rand() * 3.5,
      "rgba(5,6,8,.82)",
    );
  }
  grain(ctx, rand, 1900);
  chroma(ctx, 5);
  glitchSlices(ctx, rand, 4, 14);
  return ctx.canvas;
}

let faces: HTMLCanvasElement[] | undefined;
// Desenha os quatro rostos uma única vez (chamado no boot do GameScene para
// o primeiro susto não pagar o custo de criação no meio do quadro).
export function scareFaceArt(kind: number) {
  if (!faces) {
    const makers = [childFace, echoFace, signalFace, hungerFace];
    faces = Array.from({ length: SCARE_FACES }, (_, i) =>
      makers[i % makers.length](seeded(0x9e3779b9 + i * 7919)),
    );
  }
  return faces[((kind % SCARE_FACES) + SCARE_FACES) % SCARE_FACES];
}

const faceUrls: string[] = [];
// Imagem pronta (data URL) para o overlay em React. Fica em cache por variante.
export function scareFaceSrc(kind: number) {
  const i = ((kind % SCARE_FACES) + SCARE_FACES) % SCARE_FACES;
  // WebP com transparência: o rosto se funde ao breu em vez de virar um retângulo.
  return (faceUrls[i] ??= scareFaceArt(i).toDataURL("image/webp", 0.92));
}

// Prepara os rostos em segundo plano, depois que o menu já está na tela: um
// rosto por vez em tempo ocioso, com codificação assíncrona (toBlob) em vez de
// toDataURL síncrono. Se um susto vier antes, scareFaceSrc gera na hora.
export function prepareScareArt() {
  const idle = (next: () => void) =>
    typeof requestIdleCallback === "function"
      ? requestIdleCallback(next, { timeout: 1500 })
      : setTimeout(next, 40);
  let i = 0;
  const step = () => {
    if (i >= SCARE_FACES) return;
    const k = i++;
    if (faceUrls[k]) return idle(step);
    scareFaceArt(k).toBlob(
      (blob) => {
        if (blob && !faceUrls[k]) faceUrls[k] = URL.createObjectURL(blob);
        idle(step);
      },
      "image/webp",
      0.92,
    );
  };
  idle(() => {
    apparitionArt("child");
    apparitionArt("shadow");
    step();
  });
}

function childFigure() {
  const c = surface(256, 512),
    ctx = c.getContext("2d")!;
  const ink = "#070b12";
  ctx.fillStyle = radial(ctx, 128, 270, 20, 154, [
    [0, "rgba(4,7,12,.55)"],
    [0.6, "rgba(4,7,12,.25)"],
    [1, "rgba(4,7,12,0)"],
  ]);
  oval(ctx, 128, 270, 154, 250);
  ctx.fill();
  // pernas e pés
  ctx.fillStyle = ink;
  ctx.beginPath();
  ctx.moveTo(108, 368);
  ctx.lineTo(122, 368);
  ctx.lineTo(117, 486);
  ctx.lineTo(104, 486);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(134, 368);
  ctx.lineTo(148, 368);
  ctx.lineTo(152, 486);
  ctx.lineTo(139, 486);
  ctx.closePath();
  ctx.fill();
  paint(ctx, 107, 488, 13, 7, ink);
  paint(ctx, 149, 488, 13, 7, ink);
  // camisola escura com barra rasgada
  const gown = ctx.createLinearGradient(0, 170, 0, 392);
  gown.addColorStop(0, "#121a26");
  gown.addColorStop(0.55, "#0b111a");
  gown.addColorStop(1, "#060a10");
  ctx.fillStyle = gown;
  ctx.beginPath();
  ctx.moveTo(98, 178);
  ctx.quadraticCurveTo(128, 162, 158, 178);
  ctx.bezierCurveTo(176, 240, 196, 330, 200, 380);
  ctx.lineTo(182, 366);
  ctx.lineTo(168, 390);
  ctx.lineTo(150, 370);
  ctx.lineTo(136, 392);
  ctx.lineTo(120, 368);
  ctx.lineTo(104, 390);
  ctx.lineTo(90, 370);
  ctx.lineTo(74, 388);
  ctx.lineTo(56, 380);
  ctx.bezierCurveTo(62, 320, 82, 238, 98, 178);
  ctx.closePath();
  ctx.fill();
  // braços finos caídos para os lados
  ctx.strokeStyle = "#0a0f17";
  ctx.lineWidth = 11;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(94, 196);
  ctx.quadraticCurveTo(66, 250, 56, 316);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(162, 196);
  ctx.quadraticCurveTo(190, 252, 202, 320);
  ctx.stroke();
  paint(ctx, 55, 322, 8, 12, "#b7bdb3", 0.15);
  paint(ctx, 203, 326, 8, 12, "#b7bdb3", -0.15);
  // brilho frio na borda do vestido
  ctx.strokeStyle = "rgba(92,128,158,.48)";
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(100, 184);
  ctx.bezierCurveTo(84, 244, 66, 320, 58, 378);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(156, 182);
  ctx.bezierCurveTo(176, 242, 192, 320, 198, 378);
  ctx.stroke();
  // pescoço, cabelo e rosto
  ctx.fillStyle = "#9ea39a";
  ctx.fillRect(116, 150, 24, 28);
  ctx.fillStyle = ink;
  oval(ctx, 128, 104, 54, 58);
  ctx.fill();
  paint(
    ctx,
    128,
    114,
    36,
    44,
    radial(ctx, 116, 104, 4, 58, [
      [0, "#e6e4d6"],
      [0.45, "#c2c1b2"],
      [0.8, "#75766c"],
      [1, "#24262a"],
    ]),
  );
  ctx.fillStyle = ink;
  ctx.beginPath();
  ctx.moveTo(90, 108);
  ctx.quadraticCurveTo(96, 54, 128, 52);
  ctx.quadraticCurveTo(160, 54, 166, 108);
  ctx.quadraticCurveTo(152, 80, 134, 86);
  ctx.quadraticCurveTo(116, 76, 90, 108);
  ctx.closePath();
  ctx.fill();
  paint(ctx, 113, 112, 9.5, 12, "#020203", -0.08);
  paint(ctx, 143, 112, 9.5, 12, "#020203", 0.08);
  paint(ctx, 115, 111, 2.2, 2.2, "rgba(245,250,255,.92)");
  paint(ctx, 141, 111, 2.2, 2.2, "rgba(245,250,255,.92)");
  paint(ctx, 128, 140, 5.5, 8, "#030304");
  // brilho pálido nas bochechas
  paint(
    ctx,
    113,
    132,
    8,
    5,
    radial(ctx, 113, 132, 0, 8, [
      [0, "rgba(120,160,180,.18)"],
      [1, "rgba(120,160,180,0)"],
    ]),
  );
  paint(
    ctx,
    143,
    132,
    8,
    5,
    radial(ctx, 143, 132, 0, 8, [
      [0, "rgba(120,160,180,.18)"],
      [1, "rgba(120,160,180,0)"],
    ]),
  );
  return c;
}

function shadowFigure() {
  const c = surface(256, 512),
    ctx = c.getContext("2d")!;
  const ink = "#04070c";
  ctx.fillStyle = radial(ctx, 128, 250, 20, 170, [
    [0, "rgba(2,5,10,.62)"],
    [0.6, "rgba(2,5,10,.26)"],
    [1, "rgba(2,5,10,0)"],
  ]);
  oval(ctx, 128, 260, 156, 260);
  ctx.fill();
  // pernas muito compridas
  ctx.strokeStyle = ink;
  ctx.lineCap = "round";
  ctx.lineWidth = 13;
  ctx.beginPath();
  ctx.moveTo(112, 344);
  ctx.quadraticCurveTo(104, 420, 108, 492);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(144, 344);
  ctx.quadraticCurveTo(154, 420, 150, 492);
  ctx.stroke();
  // tronco esquálido
  ctx.fillStyle = ink;
  ctx.beginPath();
  ctx.moveTo(86, 126);
  ctx.quadraticCurveTo(128, 104, 170, 126);
  ctx.bezierCurveTo(166, 200, 152, 280, 162, 356);
  ctx.lineTo(94, 356);
  ctx.bezierCurveTo(104, 280, 90, 200, 86, 126);
  ctx.closePath();
  ctx.fill();
  // braços longos com dedos
  ctx.strokeStyle = ink;
  ctx.lineWidth = 14;
  ctx.beginPath();
  ctx.moveTo(94, 138);
  ctx.quadraticCurveTo(58, 230, 36, 368);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(162, 138);
  ctx.quadraticCurveTo(198, 228, 220, 364);
  ctx.stroke();
  ctx.lineWidth = 4.5;
  for (let i = 0; i < 4; i++) {
    ctx.beginPath();
    ctx.moveTo(36, 368);
    ctx.lineTo(22 + i * 8, 424 + (i % 2) * 12);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(220, 364);
    ctx.lineTo(234 - i * 8, 420 + (i % 2) * 12);
    ctx.stroke();
  }
  // brilho azulado nas bordas
  ctx.strokeStyle = "rgba(96,132,160,.5)";
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(88, 134);
  ctx.quadraticCurveTo(58, 230, 38, 360);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(94, 140);
  ctx.bezierCurveTo(104, 210, 98, 290, 96, 350);
  ctx.stroke();
  // cabeça alongada
  ctx.fillStyle = "#98a2a0";
  ctx.fillRect(118, 96, 20, 32);
  const head = radial(ctx, 116, 52, 4, 64, [
    [0, "#cdd5d2"],
    [0.45, "#9ba6a5"],
    [0.8, "#525d60"],
    [1, "#161d21"],
  ]);
  oval(ctx, 128, 66, 31, 44);
  ctx.fillStyle = head;
  ctx.fill();
  ctx.fillStyle = ink;
  oval(ctx, 128, 44, 36, 26);
  ctx.fill();
  paint(ctx, 116, 62, 9, 13, "#010203", -0.1);
  paint(ctx, 141, 62, 9, 13, "#010203", 0.1);
  paint(
    ctx,
    116,
    62,
    9,
    13,
    radial(ctx, 117, 62, 0, 8, [
      [0, "rgba(240,250,255,.95)"],
      [0.18, "rgba(220,245,255,.75)"],
      [1, "rgba(180,230,255,0)"],
    ]),
    -0.1,
  );
  paint(
    ctx,
    141,
    62,
    9,
    13,
    radial(ctx, 140, 62, 0, 8, [
      [0, "rgba(240,250,255,.95)"],
      [0.18, "rgba(220,245,255,.75)"],
      [1, "rgba(180,230,255,0)"],
    ]),
    0.1,
  );
  paint(ctx, 128, 88, 5, 15, "#020304");
  ctx.strokeStyle = "rgba(10,14,16,.6)";
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(124, 76);
  ctx.lineTo(132, 76);
  ctx.moveTo(124, 100);
  ctx.lineTo(132, 100);
  ctx.stroke();
  return c;
}

let figures: Partial<Record<ApparitionKind, HTMLCanvasElement>> | undefined;
export function apparitionArt(kind: ApparitionKind) {
  if (!figures) figures = { child: childFigure(), shadow: shadowFigure() };
  return figures[kind]!;
}
