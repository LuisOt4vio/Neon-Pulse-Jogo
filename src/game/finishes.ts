// Detalhes impressos uma vez por setor. O canal alfa do piso guarda umidade.
type Paint = CanvasRenderingContext2D;
type Kind = "deck" | "server" | "roof";
const tau = Math.PI * 2;
function stroke(p: Paint, d: string, width: number, color: string) {
  p.lineWidth = width;
  p.strokeStyle = color;
  p.stroke(new Path2D(d));
}
function hex(h: string) {
  const n = parseInt(h.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
function seeded(seed: number) {
  let s = seed >>> 0 || 1;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}
function blend(a: string, b: string, t: number) {
  const x = hex(a),
    y = hex(b),
    k = Math.max(0, Math.min(1, t));
  return `rgb(${Math.round(x[0] + (y[0] - x[0]) * k)},${Math.round(
    x[1] + (y[1] - x[1]) * k,
  )},${Math.round(x[2] + (y[2] - x[2]) * k)})`;
}
function fastener(p: Paint, x: number, y: number) {
  p.fillStyle = "#101920";
  p.fillRect(x - 3, y - 3, 6, 6);
  p.fillStyle = "#8593a0";
  p.fillRect(x - 2, y - 2, 4, 2);
}
export function deck(p: Paint, level: number) {
  const lv = Math.max(0, Math.min(6, level));
  // K-01/K-02 puxam para o azul frio; de K-03 em diante o piso adoece para
  // verde-amarelado sujo, com ferrugem e escurecimento progressivo.
  const cold = lv < 2 ? (lv === 0 ? 0.42 : 0.6) : 0,
    sick = lv >= 2 ? Math.min(0.78, 0.2 + (lv - 2) * 0.135) : 0;
  const tone = (base: string, cool: string, ill: string) =>
    cold ? blend(base, cool, cold) : sick ? blend(base, ill, sick) : base;
  const rand = seeded(0xdec0 + lv * 977);
  // O mapa cobre 2 x 2 células (8 x 8 placas): a sujeira de uma célula não
  // repete idêntica na seguinte e o piso ganha variedade sem custo extra.
  p.fillStyle = "#141e26";
  p.fillRect(0, 0, 512, 512);
  for (let j = 0; j < 8; j++)
    for (let i = 0; i < 8; i++) {
      p.save();
      p.translate(i * 64, j * 64);
      p.scale(0.5, 0.5);
      const slab = new Path2D("M2 9L9 2H119L126 9V119L119 126H9L2 119Z");
      const face = p.createLinearGradient(0, 0, 97, 144);
      face.addColorStop(0, tone("#7a8a94", "#607b8d", "#80835a"));
      face.addColorStop(0.38, tone("#57666f", "#425b6d", "#5d6145"));
      face.addColorStop(1, tone("#3b4852", "#2c4253", "#3e4132"));
      p.fillStyle = face;
      p.fill(slab);
      // Variação tênue placa a placa para quebrar o padrão.
      if (rand() < 0.6) {
        p.fillStyle = `rgba(5,10,14,${0.04 + rand() * 0.12})`;
        p.fill(slab);
      }
      stroke(p, "M2 119V9L9 2H119", 1.8, tone("#9aa9b1", "#84a0b0", "#9a9770"));
      stroke(p, "M126 9V119L119 126H9", 2.2, "#18242d");
      for (const x of [10, 118]) for (const y of [10, 118]) fastener(p, x, y);
      if (i === 0 || i === 7 || ((i * 3 + j) % 7 === 0)) {
        for (let row = 0; row < 2; row++)
          for (let k = 0; k < 14; k++) {
            const x = 17 + 7 * k,
              y = 16 + row * 52;
            p.fillStyle = "#0e1921";
            p.fillRect(x, y, 4, 45);
            p.fillStyle = "#73838c";
            p.fillRect(x + 4, y + 2, 1, 44);
          }
      } else {
        stroke(p, "M22 11H106L116 21V107L106 117H22L12 107V21Z", 1, "#1b2731");
        for (let k = 0; k < 7; k++)
          stroke(
            p,
            "M" + (42 + 6 * k) + " 20l-4 6",
            3,
            k % 2 ? "#2f3b45" : "#84929a",
          );
        stroke(p, "M49 108H79", 5, "#16212a");
        stroke(p, "M49 111H79", 1, "#7c8b93");
      }
      p.restore();
    }
  // Juntas escuras entre as placas (mantêm a leitura do gradeado no escuro).
  p.strokeStyle = "rgba(7,12,16,.55)";
  p.lineWidth = 1;
  for (let k = 0; k < 8; k++) {
    const v = k * 64 + 0.5;
    p.beginPath();
    p.moveTo(v, 0);
    p.lineTo(v, 512);
    p.moveTo(0, v);
    p.lineTo(512, v);
    p.stroke();
  }
  // Riscos de arrasto, poeira clara e marcas de sola espalhadas.
  for (let k = 0; k < 620; k++) {
    const x = 4 + rand() * 500,
      y = 4 + rand() * 500,
      light = k % 3 === 0;
    p.fillStyle = light
      ? `rgba(190,214,224,${0.025 + rand() * 0.035})`
      : `rgba(5,8,11,${0.12 + rand() * 0.16})`;
    p.fillRect(x, y, 1 + rand() * 9, 0.6 + rand() * 0.8);
  }
  for (let k = 0; k < 26; k++) {
    const x = 10 + rand() * 492,
      y = 10 + rand() * 492,
      a = rand() * tau,
      l = 8 + rand() * 28;
    p.strokeStyle = `rgba(214,226,228,${0.03 + rand() * 0.05})`;
    p.lineWidth = 0.6 + rand() * 0.8;
    p.beginPath();
    p.moveTo(x, y);
    p.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l);
    p.stroke();
  }
}
export function cabinet(p: Paint, level = 0) {
  const decay = Math.max(0, Math.min(6, level)) / 6;
  p.save();
  for (let i = 0; i < 4; i++) {
    p.save();
    p.translate(i * 128, 0);
    const glass = p.createLinearGradient(0, 0, 100, 170);
    glass.addColorStop(0, `rgba(161,249,255,${0.075 - 0.045 * decay})`);
    glass.addColorStop(0.5, "#0b101800");
    glass.addColorStop(
      1,
      `rgba(${6 + 22 * decay},${12 + 12 * decay},${18 + 4 * decay},${0.24 + 0.2 * decay})`,
    );
    p.fillStyle = glass;
    p.fillRect(9, 99, 110, 354);
    for (const x of [7, 120]) {
      stroke(p, "M" + x + " 32v438", 4, "#111a24");
      stroke(
        p,
        "M" + x + " 32v438",
        1,
        blend("#566a76", "#704328", decay * 0.68),
      );
      for (const y of [47, 231, 458]) fastener(p, x, y);
    }
    for (let j = 0; j < 4; j++) {
      const x = 17 + j * 24;
      p.fillStyle = "#11191f";
      p.fillRect(x, 454, 20, 12);
      p.fillStyle = "#596973";
      p.fillRect(x, 455, 20, 1);
    }
    if (decay > 0.12) {
      const seed = seeded(71 + level * 13 + i * 7),
        smudge = p.createLinearGradient(0, 340, 0, 453);
      smudge.addColorStop(0, "rgba(24,14,8,0)");
      smudge.addColorStop(
        1,
        `rgba(${30 + 22 * decay},${14 + 7 * decay},${7 + 3 * decay},${0.18 + 0.32 * decay})`,
      );
      p.fillStyle = smudge;
      p.fillRect(15 + seed() * 12, 340, 88 - seed() * 24, 113);
      p.strokeStyle = `rgba(104,50,24,${0.16 + 0.24 * decay})`;
      for (let k = 0; k < 3; k++) {
        p.lineWidth = 0.7 + seed() * 1.3;
        p.beginPath();
        const x = 18 + seed() * 88,
          y = 300 + seed() * 110;
        p.moveTo(x, y);
        p.lineTo(x + (seed() - 0.5) * 5, y + 16 + seed() * 34);
        p.stroke();
      }
    }
    p.restore();
  }
  // A fiação em relevo é montada em rackDepth.
  for (const y of [11, 501]) {
    p.fillStyle = "#060b12";
    p.fillRect(0, y - 10, 512, 20);
    p.fillStyle = "#222e38";
    p.fillRect(0, y - 6, 512, 11);
    p.fillStyle = blend("#7c909b", "#7c5834", decay * 0.5);
    p.fillRect(0, y - 5, 512, 2);
    for (let x = 18; x < 512; x += 64) {
      p.fillStyle = "#0e151d";
      p.fillRect(x, y - 8, 11, 16);
      p.fillStyle = "#485761";
      p.fillRect(x + 2, y - 7, 6, 9);
    }
  }
  p.restore();
}
// Sujeira, ferrugem, umidade e óleo aplicados por cima do equipamento. Tudo
// aqui é mancha translúcida de baixa opacidade: a estrutura dos racks e as
// luzes de status continuam legíveis, sem blocos escuros que pareçam vãos.
export function grime(p: Paint, kind: Kind, level: number) {
  const lv = Math.max(0, Math.min(6, level)),
    decay = lv / 6,
    cold = lv < 2,
    sick = lv >= 2,
    floor = kind === "deck",
    roof = kind === "roof",
    rand = seeded(
      0x51f15e ^ (lv * 7919) ^ (floor ? 0x1f : roof ? 0x3a : 0x57),
    );
  const between = (a: number, b: number) => a + rand() * (b - a);
  const pick = <T,>(list: T[]) => list[Math.floor(rand() * list.length)];
  p.save();
  p.lineCap = "round";
  // Lavagem de cor: úmido e frio nos dois primeiros andares, mofo e ferrugem
  // do K-03 em diante. No piso a lavagem é uniforme (o mapa é contínuo entre
  // células) e mais leve, para o sangue e a sujeira continuarem legíveis.
  if (floor) {
    if (cold) {
      p.fillStyle = `rgba(44,74,94,${0.05 + lv * 0.02})`;
    } else {
      const s = (lv - 2) / 4;
      p.fillStyle = `rgba(${Math.round(82 - 12 * s)},${Math.round(
        78 - 10 * s,
      )},${Math.round(44 - 6 * s)},${0.06 + 0.035 * s})`;
    }
    p.fillRect(0, 0, 512, 512);
  } else {
    const wash = p.createLinearGradient(0, 0, 512, 512);
    if (roof) {
      wash.addColorStop(0, `rgba(10,12,14,${0.14 + lv * 0.025})`);
      wash.addColorStop(0.5, `rgba(40,42,34,${0.04 + lv * 0.012})`);
      wash.addColorStop(1, `rgba(8,8,8,${0.18 + lv * 0.03})`);
    } else if (cold) {
      wash.addColorStop(0, `rgba(56,88,110,${0.08 + lv * 0.035})`);
      wash.addColorStop(1, `rgba(10,22,32,${0.14 + lv * 0.045})`);
    } else {
      const s = (lv - 2) / 4;
      wash.addColorStop(
        0,
        `rgba(${Math.round(78 - 14 * s)},${Math.round(80 - 14 * s)},${Math.round(
          42 - 6 * s,
        )},${0.1 + 0.07 * s})`,
      );
      wash.addColorStop(
        0.5,
        `rgba(${Math.round(82 - 12 * s)},${Math.round(37 - 6 * s)},${Math.round(
          22 - 4 * s,
        )},${0.06 + 0.08 * s})`,
      );
      wash.addColorStop(1, `rgba(14,10,8,${0.16 + 0.09 * s})`);
    }
    p.fillStyle = wash;
    p.fillRect(0, 0, 512, 512);
  }
  // No piso o mapa envolve o próprio quadrado: manchas perto da borda são
  // repetidas no lado oposto para não aparecer uma emenda no corredor.
  const wrap = (x: number, y: number, r: number, draw: (x: number, y: number) => void) => {
    if (!floor) {
      draw(x, y);
      return;
    }
    for (const ox of [-512, 0, 512])
      for (const oy of [-512, 0, 512]) {
        if (x + ox + r < 0 || x + ox - r > 512 || y + oy + r < 0 || y + oy - r > 512)
          continue;
        draw(x + ox, y + oy);
      }
  };

  // Umidade e fuligem: manchas macias e irregulares, concentradas nas bordas
  // das paredes; no piso ficam espalhadas para dar umidade ao deck.
  const damp = (floor ? 16 : roof ? 5 : 9) + lv * (floor ? 5 : 2);
  for (let i = 0; i < damp; i++) {
    let x = between(0, 512),
      y = between(0, 512);
    if (!floor) {
      if (rand() < 0.62) {
        y = rand() < 0.5 ? between(-10, 56) : between(430, 520);
        x = between(0, 512);
      } else x = rand() < 0.5 ? between(0, 42) : between(470, 512);
    }
    const r = between(16, floor ? 52 + 30 * decay : 54 + 26 * decay),
      a = (floor ? 0.06 + 0.075 * decay : 0.035 + 0.075 * decay) * between(0.7, 1.35);
    const tone = roof
      ? [14, 15, 14]
      : floor && sick && rand() < 0.45
        ? [46, 46, 24]
        : floor
          ? [20, 18, 15]
          : sick && rand() < 0.42
            ? [38, 42, 24]
            : cold
              ? [16, 27, 35]
              : [24, 17, 12];
    for (let lobe = 0; lobe < 3; lobe++) {
      const lx = x + between(-r * 0.45, r * 0.45),
        ly = y + between(-r * 0.35, r * 0.35),
        lr = r * between(0.5, 1);
      const rx = lr * between(0.8, 1.6),
        ry = lr * between(0.55, 1.1),
        rot = between(0, tau);
      wrap(lx, ly, Math.max(rx, ry), (cx, cy) => {
        const g = p.createRadialGradient(cx, cy, 0, cx, cy, lr);
        g.addColorStop(0, `rgba(${tone[0]},${tone[1]},${tone[2]},${a})`);
        g.addColorStop(0.55, `rgba(${tone[0]},${tone[1]},${tone[2]},${a * 0.45})`);
        g.addColorStop(1, `rgba(${tone[0]},${tone[1]},${tone[2]},0)`);
        p.fillStyle = g;
        p.beginPath();
        p.ellipse(cx, cy, rx, ry, rot, 0, tau);
        p.fill();
      });
    }
  }

  // Corrosão nas juntas dos racks (x = 0, 128, 256, 384, 512) e sob as
  // gavetas: pontinhos de ferrugem e escorridos finos, nunca faixas largas.
  if (!roof && !floor) {
    const seams = [0, 128, 256, 384, 512];
    for (const seam of seams) {
      const rough = p.createLinearGradient(seam - 9, 0, seam + 9, 0);
      rough.addColorStop(0, "rgba(8,10,12,0)");
      rough.addColorStop(0.5, `rgba(8,10,12,${0.16 + 0.13 * decay})`);
      rough.addColorStop(1, "rgba(8,10,12,0)");
      p.fillStyle = rough;
      p.fillRect(seam - 9, 0, 18, 512);
      for (let i = 0; i < 3 + lv; i++) {
        const x = seam + between(-4, 4),
          y = between(32, 470),
          len = between(10, 30 + 46 * decay),
          w = between(0.7, 1.5 + decay);
        const g = p.createLinearGradient(x, y, x + between(-2, 2), y + len);
        g.addColorStop(0, `rgba(${96 + Math.round(24 * rand())},${46 + Math.round(10 * rand())},22,${0.1 + 0.14 * decay})`);
        g.addColorStop(0.55, `rgba(72,34,18,${0.08 + 0.12 * decay})`);
        g.addColorStop(1, "rgba(46,24,14,0)");
        p.fillStyle = g;
        p.beginPath();
        p.moveTo(x - w, y);
        p.lineTo(x + w, y);
        p.lineTo(x + between(-1.5, 1.5) + w * 0.35, y + len);
        p.lineTo(x + between(-1.5, 1.5) - w * 0.35, y + len);
        p.closePath();
        p.fill();
      }
    }
    // Sujeira acumulada na base do rack e sob o friso superior.
    const base = p.createLinearGradient(0, 420, 0, 512);
    base.addColorStop(0, "rgba(8,8,7,0)");
    base.addColorStop(0.62, `rgba(8,9,8,${0.12 + 0.14 * decay})`);
    base.addColorStop(1, `rgba(6,7,7,${0.24 + 0.18 * decay})`);
    p.fillStyle = base;
    p.fillRect(0, 420, 512, 92);
  }

  // Ferrugem: flocos e manchas pequenas, mais densos embaixo e nas quinas.
  const freckles = Math.round(26 + lv * 30 + (roof ? 10 : 0));
  for (let i = 0; i < freckles; i++) {
    const x = between(0, 512);
    let y = between(0, 512);
    if (!floor && rand() < 0.55) y = rand() < 0.72 ? between(300, 505) : between(20, 150);
    const r = between(0.8, 3.2 + 2.8 * decay),
      a = (0.1 + 0.2 * decay) * between(0.6, 1.3);
    p.fillStyle = `rgba(${Math.round(103 + between(0, 38))},${Math.round(
      50 + between(0, 18),
    )},${Math.round(22 + between(0, 8))},${a})`;
    p.beginPath();
    p.ellipse(x, y, r * between(0.6, 1.5), r * between(0.45, 1), between(0, tau), 0, tau);
    p.fill();
  }

  // Óleo: no piso forma poças escuras com brilho discreto; nas paredes só
  // escorridos estreitos a partir de juntas (sem blocos pretos).
  if (floor) {
    const pools = 4 + Math.floor(lv * 1.2);
    for (let i = 0; i < pools; i++) {
      const x = between(0, 512),
        y = between(0, 512),
        r = between(16, 34 + 26 * decay);
      for (let lobe = 0; lobe < 4; lobe++) {
        const lx = x + between(-r * 0.65, r * 0.65),
          ly = y + between(-r * 0.45, r * 0.45),
          lr = r * between(0.45, 0.95),
          rx = lr * between(0.85, 1.5),
          ry = lr * between(0.5, 0.95),
          rot = between(0, tau);
        wrap(lx, ly, Math.max(rx, ry), (cx, cy) => {
          const g = p.createRadialGradient(cx - lr * 0.2, cy - lr * 0.25, 0, cx, cy, lr);
          g.addColorStop(0, `rgba(4,5,6,${0.42 + 0.22 * decay})`);
          g.addColorStop(0.62, `rgba(12,10,7,${0.24 + 0.16 * decay})`);
          g.addColorStop(1, "rgba(10,9,8,0)");
          p.fillStyle = g;
          p.beginPath();
          p.ellipse(cx, cy, rx, ry, rot, 0, tau);
          p.fill();
        });
      }
      wrap(x, y, r * 1.4, (cx, cy) => {
        p.strokeStyle = `rgba(132,112,72,${0.1 + 0.1 * decay})`;
        p.lineWidth = 1.1;
        p.beginPath();
        p.ellipse(cx - r * 0.24, cy - r * 0.12, r * 0.42, r * 0.15, -0.35, Math.PI * 0.1, Math.PI * 0.92);
        p.stroke();
      });
      // Óleo escorrido até uma junta próxima.
      const ex = x + between(-r, r),
        ey = y + between(-r, r);
      wrap(x, y, r * 1.5, (cx, cy) => {
        const ox = cx - x,
          oy = cy - y;
        p.strokeStyle = `rgba(5,5,5,${0.18 + 0.14 * decay})`;
        p.lineWidth = between(1.2, 2.8);
        p.beginPath();
        p.moveTo(cx, cy);
        p.quadraticCurveTo((cx + ex + ox) / 2 + between(-9, 9), (cy + ey + oy) / 2, ex + ox, ey + oy);
        p.stroke();
      });
    }
  } else if (!roof) {
    const seeps = 2 + Math.floor(lv * 0.7);
    for (let i = 0; i < seeps; i++) {
      const seam = pick([0, 128, 256, 384, 512]) + between(-6, 6),
        y = between(40, 250),
        len = between(40, 110 + 100 * decay),
        w = between(1, 2.2 + 1.8 * decay);
      const g = p.createLinearGradient(0, y, 0, y + len);
      g.addColorStop(0, `rgba(6,6,6,${0.28 + 0.16 * decay})`);
      g.addColorStop(0.45, `rgba(12,10,8,${0.18 + 0.14 * decay})`);
      g.addColorStop(1, "rgba(12,10,8,0)");
      p.fillStyle = g;
      p.beginPath();
      p.moveTo(seam - w * 0.45, y);
      p.lineTo(seam + w * 0.45, y);
      p.quadraticCurveTo(seam + w * 0.25 + between(-2, 2), y + len * 0.6, seam + between(-1.6, 1.6), y + len);
      p.quadraticCurveTo(seam - w * 0.2 + between(-2, 2), y + len * 0.55, seam - w * 0.5, y);
      p.closePath();
      p.fill();
      p.fillStyle = `rgba(8,7,6,${0.22 + 0.15 * decay})`;
      p.beginPath();
      p.ellipse(seam, y, w * 1.15, w * 0.9, 0, 0, tau);
      p.fill();
    }
  }

  // Sangue seco: marrom-avermelhado, opaco e irregular — poças, borrões,
  // respingos finos e dedadas. No piso é espalhado e legível; nas paredes
  // fica concentrado perto da base, com escorridos.
  const blood = Math.round((floor ? 7 : 1.3) + lv * (floor ? 1.35 : 0.85));
  for (let i = 0; i < blood; i++) {
    const x = between(0, 512),
      y = floor ? between(0, 512) : between(260, 482),
      r = floor ? between(12, 24 + 18 * decay) : between(10, 22 + 16 * decay),
      a = floor ? 0.34 + 0.28 * decay : 0.17 + 0.24 * decay;
    for (let lobe = 0; lobe < 4; lobe++) {
      const lx = x + between(-r, r) * 0.6,
        ly = y + between(-r, r) * 0.45,
        lr = r * between(0.4, 0.85),
        rx = lr * between(0.95, 1.8),
        ry = lr * between(0.45, 0.9),
        rot = between(0, tau);
      wrap(lx, ly, Math.max(rx, ry), (cx, cy) => {
        const g = p.createRadialGradient(cx, cy, 0, cx, cy, lr);
        g.addColorStop(0, `rgba(78,15,12,${a})`);
        g.addColorStop(0.5, `rgba(92,20,15,${a * 0.72})`);
        g.addColorStop(1, "rgba(72,14,12,0)");
        p.fillStyle = g;
        p.beginPath();
        p.ellipse(cx, cy, rx, ry, rot, 0, tau);
        p.fill();
      });
    }
    // Núcleo coagulado mais escuro no centro da mancha.
    wrap(x, y, r * 0.8, (cx, cy) => {
      const g = p.createRadialGradient(cx, cy, 0, cx, cy, r * 0.55);
      g.addColorStop(0, `rgba(34,7,6,${a * 0.6})`);
      g.addColorStop(1, "rgba(34,7,6,0)");
      p.fillStyle = g;
      p.beginPath();
      p.ellipse(cx, cy, r * 0.6, r * 0.34, between(0, tau), 0, tau);
      p.fill();
    });
    // Respingos pequenos e espaçados em uma direção.
    const dir = between(0, tau),
      drops = Math.round(4 + rand() * 7 + decay * 5);
    for (let d = 0; d < drops; d++) {
      const dist = r * between(0.7, 2.4 + decay),
        side = between(-0.55, 0.55);
      const dx = Math.cos(dir + side) * dist,
        dy = Math.sin(dir + side) * dist * 0.75;
      const s = between(0.55, 1.6 + 1.3 * decay);
      wrap(x + dx, y + dy, s * 2.5, (cx, cy) => {
        p.fillStyle = `rgba(88,18,13,${a * between(0.55, 1)})`;
        p.beginPath();
        p.ellipse(cx, cy, s * 1.5, s * 0.7, dir + side, 0, tau);
        p.fill();
      });
    }
    if (!floor && rand() < 0.5) {
      const len = between(18, 50) * (0.45 + decay);
      for (let k = 0; k < 2; k++) {
        const sx = x + between(-r * 0.5, r * 0.5),
          w = between(0.7, 1.8);
        const drip = p.createLinearGradient(0, y, 0, y + len);
        drip.addColorStop(0, `rgba(38,9,8,${a * 0.82})`);
        drip.addColorStop(0.6, `rgba(34,8,7,${a * 0.45})`);
        drip.addColorStop(1, "rgba(34,8,7,0)");
        p.fillStyle = drip;
        p.beginPath();
        p.moveTo(sx - w, y);
        p.lineTo(sx + w, y);
        p.lineTo(sx + w * 0.35, y + len);
        p.lineTo(sx - w * 0.35, y + len);
        p.closePath();
        p.fill();
      }
    }
  }

  // Marcas de arrasto: riscos paralelos irregulares e manchas compridas de
  // sangue seco, como algo pesado levado pelo corredor.
  if (floor) {
    const drags = 1 + Math.floor(lv / 2);
    for (let i = 0; i < drags; i++) {
      const x0 = between(24, 140),
        y0 = between(100, 412),
        x1 = Math.min(488, x0 + between(170, 330)),
        y1 = Math.max(40, Math.min(472, y0 + between(-85, 85))),
        ang = Math.atan2(y1 - y0, x1 - x0),
        nx = -Math.sin(ang),
        ny = Math.cos(ang),
        lanes = 3 + Math.floor(decay * 3),
        width = between(14, 26) + 12 * decay;
      // Borrão comprido por baixo dos riscos.
      const smear = p.createLinearGradient(x0, y0, x1, y1);
      smear.addColorStop(0, "rgba(54,11,9,0)");
      smear.addColorStop(0.22, `rgba(64,13,10,${0.14 + 0.14 * decay})`);
      smear.addColorStop(0.75, `rgba(52,11,9,${0.16 + 0.15 * decay})`);
      smear.addColorStop(1, "rgba(42,9,8,0)");
      p.strokeStyle = smear;
      p.lineWidth = width;
      p.beginPath();
      p.moveTo(x0, y0);
      p.quadraticCurveTo((x0 + x1) / 2 + nx * between(-14, 14), (y0 + y1) / 2 + ny * between(-14, 14), x1, y1);
      p.stroke();
      for (let lane = 0; lane < lanes; lane++) {
        const off = (lane - (lanes - 1) / 2) * between(3.6, 6.2),
          wobble = between(-12, 12);
        p.strokeStyle = `rgba(58,11,9,${(0.16 + 0.16 * decay) * between(0.65, 1.1)})`;
        p.lineWidth = between(1.4, 3.4);
        p.beginPath();
        p.moveTo(x0 + nx * off, y0 + ny * off);
        p.quadraticCurveTo(
          (x0 + x1) / 2 + nx * off + wobble,
          (y0 + y1) / 2 + ny * off + wobble * 0.7,
          x1 + nx * off * 0.72,
          y1 + ny * off * 0.72,
        );
        p.stroke();
        p.strokeStyle = `rgba(140,112,78,${0.05 + 0.055 * decay})`;
        p.lineWidth = 0.7;
        p.beginPath();
        p.moveTo(x0 + nx * off, y0 + ny * off - 1);
        p.quadraticCurveTo((x0 + x1) / 2 + nx * off + wobble, (y0 + y1) / 2 + ny * off + wobble * 0.7, x1 + nx * off * 0.72, y1 + ny * off * 0.72);
        p.stroke();
      }
    }
  } else if (!roof && lv >= 5) {
    // Riscos de arrasto na parede, perto do rodapé.
    const x0 = between(20, 250),
      y0 = between(390, 470),
      len = between(120, 220);
    for (let lane = 0; lane < 4; lane++) {
      const oy = (lane - 1.5) * 5;
      p.strokeStyle = `rgba(28,8,8,${0.08 + 0.09 * decay})`;
      p.lineWidth = between(1.2, 2.8);
      p.beginPath();
      p.moveTo(x0 + between(-8, 8), y0 + oy);
      p.quadraticCurveTo(x0 + len * 0.5, y0 + oy + between(-16, 16), x0 + len, y0 + oy + between(-24, 10));
      p.stroke();
    }
  }

  // Avisos riscados, pequenos e desgastados: estêncil industrial sobre a
  // parede, às vezes raspado ou coberto por uma única pincelada escura.
  if (!floor && !roof && lv >= 1) {
    const notices =
      lv < 3
        ? ["SETOR 0" + (lv + 1), "SAIDA", "NAO PISE"]
        : ["SAIDA", "K-09", "NAO PISE", "SETOR 0" + (lv + 1)];
    const count = 1 + (lv >= 3 ? 1 : 0);
    for (let i = 0; i < count; i++) {
      const word = pick(notices),
        size = between(13, 21),
        x = between(48, 464),
        y = between(340, 462);
      p.save();
      p.translate(x, y);
      p.rotate(between(-0.045, 0.045));
      p.font = `bold ${Math.round(size)}px monospace`;
      p.textAlign = "center";
      const a = 0.16 + 0.2 * decay;
      p.fillStyle = `rgba(196,184,150,${a})`;
      p.fillText(word, 0, 0);
      // Sombra de tinta falhada e arranhões por cima.
      p.fillStyle = `rgba(12,10,8,${0.22 + 0.18 * decay})`;
      for (let k = 0; k < 3; k++) {
        const rx = between(-size * word.length * 0.3, size * word.length * 0.3),
          rw = between(size * 0.4, size * 1.6);
        p.fillRect(rx, between(-size * 0.45, size * 0.35), rw, between(0.8, 2.2));
      }
      if (rand() < 0.55 + 0.25 * decay) {
        p.strokeStyle = `rgba(34,10,10,${0.18 + 0.2 * decay})`;
        p.lineWidth = between(1.2, 2.4);
        const w = size * word.length * 0.33;
        p.beginPath();
        p.moveTo(-w, size * 0.36);
        p.quadraticCurveTo(0, -size * 0.52, w, -size * 0.28);
        p.stroke();
      }
      p.strokeStyle = `rgba(186,174,144,${a * 0.55})`;
      p.lineWidth = 0.7;
      for (let k = 0; k < 5; k++) {
        const sx = between(-size * word.length * 0.35, size * word.length * 0.35),
          sy = between(-size * 0.55, size * 0.45);
        p.beginPath();
        p.moveTo(sx, sy);
        p.lineTo(sx + between(-10, 10), sy + between(-4, 4));
        p.stroke();
      }
      p.restore();
    }
  }

  // Faixa de risco gasta no rodapé das paredes do K-03 em diante.
  if (!floor && !roof && lv >= 2) {
    const strip = p.createLinearGradient(0, 478, 0, 506);
    strip.addColorStop(0, "rgba(146,112,38,0)");
    strip.addColorStop(0.35, `rgba(146,112,38,${0.08 + 0.1 * decay})`);
    strip.addColorStop(0.72, `rgba(36,28,12,${0.14 + 0.14 * decay})`);
    strip.addColorStop(1, "rgba(8,8,7,0.24)");
    p.fillStyle = strip;
    p.fillRect(0, 478, 512, 28);
    p.save();
    p.beginPath();
    p.rect(0, 482, 512, 15);
    p.clip();
    for (let x = -20; x < 540; x += 28) {
      p.strokeStyle = `rgba(162,126,44,${0.07 + 0.07 * decay})`;
      p.lineWidth = 7;
      p.beginPath();
      p.moveTo(x, 500);
      p.lineTo(x + 16, 480);
      p.stroke();
    }
    p.restore();
    // Rasgos e ferrugem por cima da faixa.
    for (let i = 0; i < 8 + lv * 2; i++) {
      const x = between(0, 512);
      p.fillStyle = `rgba(10,9,8,${0.14 + 0.12 * decay})`;
      p.beginPath();
      p.ellipse(x, between(480, 500), between(3, 15), between(1, 4), 0, 0, tau);
      p.fill();
    }
  }

  // Mofo e poeira fina nos cantos e na base.
  const specks = Math.round((floor ? 180 : roof ? 100 : 150) + lv * 90);
  for (let i = 0; i < specks; i++) {
    let x = between(0, 512),
      y = between(0, 512);
    if (!floor && rand() < 0.58) y = rand() < 0.68 ? between(360, 512) : between(0, 90);
    if (rand() < 0.35) x = rand() < 0.5 ? between(0, 70) : between(442, 512);
    const r = between(0.3, 1.4 + decay * 0.9),
      a = (0.07 + 0.13 * decay) * between(0.5, 1.2);
    p.fillStyle =
      sick && rand() < 0.35
        ? `rgba(${Math.round(58 + between(0, 26))},${Math.round(64 + between(0, 22))},${Math.round(38 + between(0, 12))},${a})`
        : `rgba(10,11,11,${a})`;
    p.beginPath();
    p.arc(x, y, r, 0, tau);
    p.fill();
  }

  // Arranhões finos de metal e poeira riscada.
  const scratches = Math.round(14 + lv * 12);
  for (let i = 0; i < scratches; i++) {
    const x = between(0, 512),
      y = between(0, 512),
      l = between(8, 46 + 26 * decay),
      a = between(-0.25, 0.25);
    p.strokeStyle =
      rand() < 0.55
        ? `rgba(168,168,152,${0.035 + 0.055 * decay})`
        : `rgba(6,7,8,${0.09 + 0.11 * decay})`;
    p.lineWidth = between(0.5, 1.15);
    p.beginPath();
    p.moveTo(x, y);
    p.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l);
    p.stroke();
  }

  // Escurecimento suave nas bordas superior/inferior (graxa e poeira).
  // No piso fica de fora: o mapa é contínuo e a borda não pode marcar emenda.
  if (!roof && !floor) {
    const edge = p.createLinearGradient(0, 0, 0, 512);
    edge.addColorStop(0, `rgba(7,8,8,${0.12 + 0.14 * decay})`);
    edge.addColorStop(0.14, "rgba(7,8,8,0)");
    edge.addColorStop(0.84, "rgba(7,8,8,0)");
    edge.addColorStop(1, `rgba(7,8,8,${0.16 + 0.18 * decay})`);
    p.fillStyle = edge;
    p.fillRect(0, 0, 512, 512);
  }
  p.restore();
}
