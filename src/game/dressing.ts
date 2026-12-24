import * as T from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import {
  at,
  cell,
  cells,
  center,
  clueSite,
  N,
  neighbors,
  open,
  passages,
  records,
  seals,
  signSites,
  start,
} from "./maze";
import { nearby } from "./hardware";
import { mixSeed, seeded } from "./variation";
import type { Lamp } from "./lamps";

// Tudo o que faz um andar parecer abandonado às pressas: portas soldadas,
// paredes arrombadas, macas, sacos, recados. Vira duas malhas por andar
// (peças e pinturas), recortadas por célula como o resto da arquitetura.
const steps = [-N, 1, N, -1];
const H = 4.15;
type Random = () => number;
const shade = (hex: number) => new T.Color(hex);
const paint = {
  steel: shade(0x59646a),
  dark: shade(0x22282c),
  rust: shade(0x3f2a1e),
  cloth: shade(0x5e5b4d),
  bag: shade(0x262e2c),
  bagEdge: shade(0x39423f),
  flesh: shade(0x4a1c17),
  vein: shade(0x2a0b0c),
  bone: shade(0x6f6248),
  cable: shade(0x14181b),
  copper: shade(0x57402c),
  paper: shade(0x6f6853),
  card: shade(0x54452f),
  screen: shade(0x33443f),
  blood: shade(0x3d0907),
  torn: shade(0x343b3e),
};
const messages = [
  ["ACORDA", "NÃO É SONHO", "ELE CHAMA DE CUIDADO", "CAMA 07"],
  ["RESPIRA BAIXO", "ELE OUVE", "FICA QUIETA", "QUANTAS SOMOS?"],
  ["NÃO SE MEXE", "A LUZ ACHA QUEM TREME", "NÃO ABRE OS SACOS", "TRIADA"],
  [
    "ESSA VOZ NÃO É MINHA",
    "NÃO RESPONDE",
    "ELE SABE SEU NOME",
    "EU NÃO DISSE ISSO",
  ],
  ["NÃO VIRA DE COSTAS", "ELE ESTÁ TE VENDO", "OLHA PRA ELE", "ATRÁS DE VOCÊ"],
  ["ELE DEIXA VOCÊ CORRER", "NÃO TEM SAÍDA", "ESTÁ ESPERANDO", "VIROU CARNE"],
  ["EU FUI A PRIMEIRA", "ELA AINDA BATE", "FECHA A PORTA", "NÃO ACABA"],
];

// Atlas 1024 x 1536: [x, y, largura, altura] de cada pintura.
const tiles = {
  gateA: [0, 0, 512, 512],
  gateB: [512, 0, 512, 512],
  pool: [0, 512, 256, 256],
  splat: [256, 512, 256, 256],
  hands: [512, 512, 256, 256],
  claws: [768, 512, 256, 256],
  drag: [0, 768, 512, 256],
  drip: [512, 768, 256, 256],
  sheet: [768, 768, 256, 256],
  say0: [0, 1024, 512, 256],
  say1: [512, 1024, 512, 256],
  say2: [0, 1280, 512, 256],
  say3: [512, 1280, 512, 256],
} as const;
type Tile = keyof typeof tiles;

function atlas(level: number, scale: number) {
  const canvas = document.createElement("canvas");
  canvas.width = 1024 * scale;
  canvas.height = 1536 * scale;
  const p = canvas.getContext("2d")!;
  p.scale(scale, scale);
  const random = seeded(mixSeed(0xb100d, level));
  const r = (a: number, b: number) => a + random() * (b - a);
  const blood = (a: number) =>
    `rgba(${r(38, 68) | 0},${r(5, 11) | 0},${r(4, 9) | 0},${a})`;
  function tile(name: Tile, draw: (w: number, h: number) => void) {
    const [x, y, w, h] = tiles[name];
    p.save();
    p.beginPath();
    p.rect(x + 1, y + 1, w - 2, h - 2);
    p.clip();
    p.translate(x, y);
    draw(w, h);
    p.restore();
  }
  function blob(x: number, y: number, radius: number, alpha: number) {
    p.fillStyle = blood(alpha);
    p.beginPath();
    const n = 18;
    for (let i = 0; i <= n; i++) {
      const a = (i / n) * Math.PI * 2,
        q = radius * (i === n ? 1 : r(0.74, 1.12));
      if (i) p.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q);
      else p.moveTo(x + radius, y);
    }
    p.fill();
  }
  function run(x: number, y: number, length: number, width: number, a = 0.8) {
    const g = p.createLinearGradient(0, y, 0, y + length);
    g.addColorStop(0, blood(a));
    g.addColorStop(0.8, blood(a * 0.75));
    g.addColorStop(1, blood(0));
    p.fillStyle = g;
    p.fillRect(x, y, width, length);
  }
  function hand(x: number, y: number, size: number, turn: number, slide = 0) {
    p.save();
    p.translate(x, y);
    p.rotate(turn);
    p.lineCap = "round";
    for (let k = 0; k < (slide ? 7 : 1); k++) {
      const a = slide ? 0.5 * (1 - k / 8) : 0.86,
        dy = (k * slide) / 7;
      p.fillStyle = blood(a);
      p.strokeStyle = blood(a);
      p.beginPath();
      p.ellipse(0, dy, size * 0.33, size * 0.4, 0, 0, 7);
      p.fill();
      p.lineWidth = size * 0.145;
      for (const [from, ang, len] of [
        [-0.27, -0.24, 0.62],
        [-0.09, -0.07, 0.72],
        [0.09, 0.07, 0.68],
        [0.26, 0.23, 0.54],
      ]) {
        p.beginPath();
        p.moveTo(from * size, dy - size * 0.36);
        p.lineTo(
          from * size + Math.sin(ang) * size * len,
          dy - size * (0.36 + len),
        );
        p.stroke();
      }
      p.beginPath();
      p.moveTo(size * 0.26, dy + size * 0.12);
      p.lineTo(size * 0.62, dy - size * 0.24);
      p.stroke();
    }
    p.restore();
  }
  function gate(second: boolean) {
    const base = p.createLinearGradient(0, 0, 0, 512);
    base.addColorStop(0, "#23292c");
    base.addColorStop(0.5, "#4a5255");
    base.addColorStop(1, "#24201c");
    p.fillStyle = base;
    p.fillRect(0, 0, 512, 512);
    // Lâminas da porta de enrolar, amassadas de dentro para fora.
    for (let y = 0; y < 512; y += 26) {
      const g = p.createLinearGradient(0, y, 0, y + 26);
      g.addColorStop(0, "rgba(190,200,196,.24)");
      g.addColorStop(0.3, "rgba(120,130,128,.05)");
      g.addColorStop(1, "rgba(0,0,0,.72)");
      p.fillStyle = g;
      p.fillRect(0, y, 512, 26);
    }
    for (let i = 0; i < 5; i++) {
      const x = r(80, 430),
        y = r(150, 400),
        q = r(34, 78);
      const g = p.createRadialGradient(x - q * 0.2, y - q * 0.3, 2, x, y, q);
      g.addColorStop(0, "rgba(206,212,204,.17)");
      g.addColorStop(0.4, "rgba(90,96,94,.06)");
      g.addColorStop(0.72, "rgba(0,0,0,.34)");
      g.addColorStop(1, "rgba(0,0,0,0)");
      p.fillStyle = g;
      p.fillRect(x - q, y - q, q * 2, q * 2);
    }
    for (let i = 0; i < 70; i++) {
      p.fillStyle = `rgba(${r(70, 118) | 0},${r(36, 54) | 0},20,${r(0.08, 0.34)})`;
      p.beginPath();
      p.ellipse(r(0, 512), r(0, 512), r(3, 34), r(2, 13), r(0, 3), 0, 7);
      p.fill();
    }
    // Faixa de risco descascada.
    p.save();
    p.beginPath();
    p.rect(0, 58, 512, 44);
    p.clip();
    p.fillStyle = "rgba(142,108,32,.8)";
    p.fillRect(0, 58, 512, 44);
    p.strokeStyle = "#15130f";
    p.lineWidth = 19;
    for (let x = -40; x < 560; x += 46) {
      p.beginPath();
      p.moveTo(x, 108);
      p.lineTo(x + 46, 52);
      p.stroke();
    }
    p.restore();
    for (let i = 0; i < 46; i++) {
      p.fillStyle = "rgba(30,31,30,.72)";
      p.fillRect(r(0, 512), r(56, 100), r(2, 26), r(1, 7));
    }
    p.textAlign = "center";
    p.font = "bold 34px monospace";
    p.fillStyle = "rgba(196,184,150,.62)";
    p.fillText(second ? "ALA PERDIDA" : "LACRADO", 256, 146);
    p.font = "bold 15px monospace";
    p.fillText(second ? "NINGUÉM VOLTOU" : "NÃO ABRIR / K-09", 256, 170);
    if (second) {
      hand(180, 330, 62, -0.16, 95);
      hand(318, 306, 60, 0.2, 130);
      hand(255, 402, 50, 0.03);
    } else {
      p.lineCap = "round";
      for (const [x, y] of [
        [150, 212],
        [300, 262],
      ])
        for (let k = 0; k < 4; k++) {
          // Rasgo afunilado: abre no meio e morre nas pontas.
          const top = y + r(-22, 22),
            low = y + r(120, 190),
            x0 = x + k * r(20, 26),
            x1 = x0 - r(6, 26),
            belly = r(5, 10);
          p.fillStyle = "rgba(3,4,4,.95)";
          p.beginPath();
          p.moveTo(x0, top);
          p.quadraticCurveTo(x0 + 22 + belly, (top + low) / 2, x1, low);
          p.quadraticCurveTo(x0 + 22 - belly, (top + low) / 2, x0, top);
          p.fill();
          p.strokeStyle = "rgba(176,180,170,.3)";
          p.lineWidth = 1.2;
          p.beginPath();
          p.moveTo(x0 + 2, top);
          p.quadraticCurveTo(x0 + 25 + belly, (top + low) / 2, x1 + 2, low);
          p.stroke();
        }
    }
    // O que vazou por baixo.
    for (let i = 0; i < 24; i++) blob(r(110, 400), r(490, 520), r(12, 40), 0.7);
    const fade = p.createLinearGradient(0, 380, 0, 512);
    fade.addColorStop(0, "rgba(38,5,4,0)");
    fade.addColorStop(1, "rgba(38,5,4,.8)");
    p.fillStyle = fade;
    p.fillRect(0, 380, 512, 132);
  }
  tile("gateA", () => gate(false));
  tile("gateB", () => gate(true));
  tile("pool", () => {
    for (let i = 0; i < 26; i++)
      blob(128 + r(-46, 46), 128 + r(-40, 40), r(16, 58), 0.5);
    for (let i = 0; i < 40; i++) {
      const a = r(0, 7),
        d = r(70, 122);
      blob(128 + Math.cos(a) * d, 128 + Math.sin(a) * d, r(1, 5), 0.8);
    }
  });
  tile("splat", () => {
    for (let i = 0; i < 12; i++)
      blob(120 + r(-26, 26), 92 + r(-24, 24), r(9, 34), 0.7);
    for (let i = 0; i < 90; i++) {
      const a = r(-2.8, 0.6),
        d = r(30, 124) * r(0.5, 1);
      p.save();
      p.translate(120 + Math.cos(a) * d, 96 + Math.sin(a) * d);
      p.rotate(a);
      p.fillStyle = blood(0.8);
      p.beginPath();
      p.ellipse(0, 0, r(2, 11), r(0.8, 2.8), 0, 0, 7);
      p.fill();
      p.restore();
    }
    for (let i = 0; i < 9; i++) run(r(84, 158), 100, r(40, 150), r(2, 6));
  });
  tile("hands", () => {
    hand(76, 112, 46, -0.24, 92);
    hand(166, 94, 48, 0.14, 120);
    for (let i = 0; i < 6; i++) run(r(48, 198), 120, r(30, 110), r(1.5, 4));
  });
  tile("claws", () => {
    p.lineCap = "round";
    for (let k = 0; k < 4; k++) {
      const x = 42 + k * 40;
      p.strokeStyle = "rgba(3,3,4,.95)";
      p.lineWidth = r(6, 10);
      p.beginPath();
      p.moveTo(x + 24, 14 + r(0, 20));
      p.quadraticCurveTo(x + 42, 120, x, 236 - r(0, 34));
      p.stroke();
      p.strokeStyle = blood(0.55);
      p.lineWidth = 2.4;
      p.stroke();
    }
  });
  tile("drag", () => {
    // O eixo x é o rumo do arrasto: entra forte e some.
    for (let k = 0; k < 34; k++) {
      const y = 128 + r(-52, 52);
      const g = p.createLinearGradient(0, 0, 512, 0);
      const a = r(0.16, 0.46);
      g.addColorStop(0, blood(0));
      g.addColorStop(0.06, blood(a));
      g.addColorStop(r(0.45, 0.7), blood(a * 0.8));
      g.addColorStop(1, blood(0));
      p.strokeStyle = g;
      p.lineWidth = r(1.5, 13);
      p.beginPath();
      p.moveTo(0, y);
      p.bezierCurveTo(
        150,
        y + r(-12, 12),
        330,
        y + r(-22, 22),
        512,
        y + r(-16, 16),
      );
      p.stroke();
    }
    // Dedos tentando se segurar.
    for (const side of [40, 208])
      for (let k = 0; k < 4; k++) {
        p.strokeStyle = blood(0.62);
        p.lineWidth = 3.2;
        p.beginPath();
        p.moveTo(210, side + k * 6);
        p.quadraticCurveTo(
          300,
          side + k * 6 + r(-8, 8),
          400 + r(0, 60),
          side + k * 5,
        );
        p.stroke();
      }
  });
  tile("drip", () => {
    for (let i = 0; i < 26; i++)
      blob(128 + r(-88, 88), 44 + r(-22, 22), r(6, 25), 0.55);
    for (let i = 0; i < 26; i++)
      run(r(44, 212), r(38, 70), r(40, 170), r(1.5, 6), 0.8);
  });
  tile("sheet", () => {
    // Ficha de paciente com o rosto riscado.
    p.translate(128, 128);
    p.rotate(-0.06);
    p.fillStyle = "#8d8468";
    p.fillRect(-78, -106, 156, 212);
    p.fillStyle = "rgba(60,44,20,.35)";
    for (let i = 0; i < 16; i++)
      p.fillRect(r(-78, 60), r(-106, 100), r(4, 28), r(3, 18));
    p.fillStyle = "#28241c";
    p.font = "bold 13px monospace";
    p.fillText("AETHER / K-0" + (level + 1), -66, -84);
    p.fillRect(-64, -72, 62, 76);
    p.fillStyle = "#b7a98a";
    p.beginPath();
    p.ellipse(-33, -36, 17, 23, 0, 0, 7);
    p.fill();
    p.strokeStyle = "#0b0908";
    p.lineWidth = 3.4;
    for (let i = 0; i < 15; i++) {
      p.beginPath();
      p.moveTo(r(-54, -40), r(-60, -14));
      p.lineTo(r(-28, -10), r(-60, -14));
      p.stroke();
    }
    p.fillStyle = "#3a3428";
    for (let i = 0; i < 9; i++) p.fillRect(-64, 18 + i * 9, r(60, 126), 3);
    p.fillStyle = "#3a3428";
    for (let i = 0; i < 6; i++) p.fillRect(8, -66 + i * 11, r(30, 58), 3);
    blob(40, 74, 24, 0.62);
  });
  messages[level].forEach((text, k) =>
    tile(("say" + k) as Tile, (w) => {
      const words = text.split(" "),
        lines: string[] = [""];
      for (const word of words) {
        const line = lines[lines.length - 1];
        if (line && (line + " " + word).length > 11) lines.push(word);
        else lines[lines.length - 1] = (line + " " + word).trim();
      }
      const long = Math.max(...lines.map((l) => l.length)),
        size = Math.min(104, 700 / long, 206 / lines.length);
      p.font = `900 ${size}px "Arial Narrow", Arial, sans-serif`;
      p.textAlign = "center";
      p.textBaseline = "middle";
      lines.forEach((line, j) => {
        const y = 108 + (j - (lines.length - 1) / 2) * size * 0.96,
          advance = Math.min(size * 0.66, 470 / line.length);
        let x = w / 2 - ((line.length - 1) * advance) / 2 + r(-10, 10);
        for (const letter of line) {
          p.save();
          p.translate(x, y + r(-5, 5));
          p.rotate(r(-0.12, 0.12));
          p.scale(r(0.86, 1.04), r(0.94, 1.16));
          for (let k2 = 0; k2 < 3; k2++) {
            p.fillStyle = blood(0.52);
            p.fillText(letter, r(-2.4, 2.4), r(-2.4, 2.4));
          }
          p.restore();
          if (letter !== " " && random() < 0.62)
            run(x + r(-12, 12), y + size * 0.2, r(24, 118), r(2, 5), 0.75);
          x += advance;
        }
      });
      // Falhas da mão sem tinta.
      p.globalCompositeOperation = "destination-out";
      for (let i = 0; i < 150; i++) {
        p.fillStyle = `rgba(0,0,0,${r(0.2, 0.8)})`;
        p.fillRect(r(0, w), r(20, 200), r(3, 26), r(0.8, 2.6));
      }
      p.globalCompositeOperation = "source-over";
    }),
  );
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = 4;
  return map;
}

type Batch = { parts: T.BufferGeometry[]; ids: number[] };
export type Dressing = {
  solid: T.BufferGeometry;
  decals: T.BufferGeometry;
  map: T.CanvasTexture;
  update: (visible: Uint8Array) => void;
};

export function dressing(
  level: number,
  seed: number,
  lamps: Lamp[],
  lean: boolean,
): Dressing {
  const random: Random = seeded(mixSeed(seed, level, 1301));
  const r = (a: number, b: number) => a + random() * (b - a);
  const solids: Batch = { parts: [], ids: [] },
    decals: Batch = { parts: [], ids: [] };
  let place = new T.Matrix4(),
    here = 0;
  const color = new T.Color();
  function put(
    geometry: T.BufferGeometry,
    tint: T.Color,
    glow = 0,
    wear = 0.3,
  ) {
    const n = geometry.attributes.position.count,
      colors = new Float32Array(n * 3);
    // O icosaedro vem sem índice; a união exige o mesmo formato em todos.
    if (!geometry.index)
      geometry.setIndex(Array.from({ length: n }, (_, i) => i));
    for (let i = 0; i < n; i++)
      color
        .copy(tint)
        .multiplyScalar(1 - wear * random())
        .toArray(colors, i * 3);
    geometry.setAttribute("color", new T.BufferAttribute(colors, 3));
    geometry.setAttribute(
      "glow",
      new T.BufferAttribute(new Float32Array(n).fill(glow), 1),
    );
    geometry.applyMatrix4(place);
    solids.parts.push(geometry);
    solids.ids.push(here);
  }
  function box(
    w: number,
    h: number,
    d: number,
    x: number,
    y: number,
    z: number,
    tint: T.Color,
    turn: [number, number, number] = [0, 0, 0],
    glow = 0,
  ) {
    const g = new T.BoxGeometry(w, h, d);
    if (turn[0]) g.rotateX(turn[0]);
    if (turn[1]) g.rotateY(turn[1]);
    if (turn[2]) g.rotateZ(turn[2]);
    put(g.translate(x, y, z), tint, glow);
  }
  function tube(points: number[][], radius: number, tint: T.Color, sides = 5) {
    const curve = new T.CatmullRomCurve3(
      points.map(([x, y, z]) => new T.Vector3(x, y, z)),
    );
    put(
      new T.TubeGeometry(curve, Math.max(4, points.length * 3), radius, sides),
      tint,
    );
  }
  function decal(
    name: Tile,
    w: number,
    h: number,
    set: (g: T.BufferGeometry) => void,
    tone = 0.55,
  ) {
    const g = new T.PlaneGeometry(w, h);
    const [tx, ty, tw, th] = tiles[name],
      uv = g.attributes.uv;
    for (let i = 0; i < 4; i++)
      uv.setXY(
        i,
        (tx + 2 + uv.getX(i) * (tw - 4)) / 1024,
        1 - (ty + 2 + (1 - uv.getY(i)) * (th - 4)) / 1536,
      );
    set(g);
    g.applyMatrix4(place);
    g.setAttribute(
      "color",
      new T.BufferAttribute(new Float32Array(12).fill(tone), 3),
    );
    g.setAttribute("glow", new T.BufferAttribute(new Float32Array(4), 1));
    decals.parts.push(g);
    decals.ids.push(here);
  }
  /** Espaço da parede: x ao longo dela, z para dentro do corredor, y do piso. */
  function onWall(id: number, step: number) {
    const angle = (-steps.indexOf(step) * Math.PI) / 2,
      { x, z } = at(id);
    here = id;
    place = new T.Matrix4()
      .makeRotationY(angle)
      .setPosition(
        x - (Math.sin(angle) * cell) / 2,
        0,
        z - (Math.cos(angle) * cell) / 2,
      );
  }
  /** Espaço da célula, com o eixo x apontando para `step`. */
  function onFloor(id: number, step: number) {
    const angle = [Math.PI / 2, 0, -Math.PI / 2, Math.PI][steps.indexOf(step)],
      { x, z } = at(id);
    here = id;
    place = new T.Matrix4().makeRotationY(angle).setPosition(x, 0, z);
  }
  const flat =
    (x: number, z: number, y: number, turn = 0) =>
    (g: T.BufferGeometry) =>
      void g
        .rotateX(-Math.PI / 2)
        .rotateY(turn)
        .translate(x, y, z);
  const upright =
    (x: number, y: number, z: number, turn = 0) =>
    (g: T.BufferGeometry) =>
      void g.rotateZ(turn).translate(x, y, z);

  // ---- Corredores lacrados: porta soldada e arrasto que entra por baixo.
  seals.forEach(({ cell: id, step }, k) => {
    onWall(id, step);
    decal(
      k % 2 ? "gateB" : "gateA",
      cell - 0.5,
      3.5,
      upright(0, 1.75, 0.07),
      0.85,
    );
    box(0.32, H, 0.26, -cell / 2 + 0.16, H / 2, 0.13, paint.dark);
    box(0.32, H, 0.26, cell / 2 - 0.16, H / 2, 0.13, paint.dark);
    box(cell, 0.68, 0.24, 0, H - 0.34, 0.12, paint.dark);
    // Vigas soldadas tortas, de quem tinha pressa.
    box(4.15, 0.17, 0.08, 0, 1.3, 0.17, paint.rust, [0, 0, r(0.09, 0.2)]);
    box(4.1, 0.15, 0.08, 0, 2.15, 0.19, paint.steel, [0, 0, -r(0.08, 0.17)]);
    box(0.36, 0.09, 0.1, 0, 3.6, 0.27, paint.vein, [0, 0, 0], 0.9);
    onFloor(id, step);
    decal("drag", 3.6, 1.7, (g) => {
      // O rastro some para longe da porta.
      g.rotateX(-Math.PI / 2)
        .rotateY(Math.PI)
        .translate(0.42, 0.012, 0);
    });
    decal(
      "pool",
      1.7,
      1.1,
      flat(cell / 2 - 0.35, r(-0.5, 0.5), 0.016, r(0, 3)),
    );
  });

  // ---- Atalhos: a parede foi arrombada.
  for (const { cell: id, step } of passages) {
    onFloor(id, step);
    const edge = cell / 2;
    for (const side of [-1, 1]) {
      // Batente rasgado, com chapas dobradas para fora.
      box(0.3, H, 0.24, edge, H / 2, side * (edge - 0.12), paint.dark);
      for (let i = 0; i < 5; i++)
        box(
          0.05,
          r(0.35, 0.8),
          r(0.16, 0.34),
          edge + r(-0.2, 0.2),
          0.45 + i * 0.78,
          side * (edge - r(0.2, 0.3)),
          i % 2 ? paint.torn : paint.rust,
          [r(-0.5, 0.5), side * r(0.3, 0.9), r(-0.3, 0.3)],
        );
      for (let i = 0; i < 5; i++)
        box(
          r(0.12, 0.42),
          r(0.06, 0.22),
          r(0.12, 0.34),
          edge + r(-0.7, 0.6),
          0.08,
          side * (edge - r(0.28, 0.75)),
          random() < 0.5 ? paint.torn : paint.dark,
          [r(-0.3, 0.3), r(0, 3), r(-0.3, 0.3)],
        );
    }
    box(0.34, 0.5, cell, edge, H - 0.25, 0, paint.dark);
    for (let i = 0; i < 7; i++) {
      const z = r(-1.7, 1.7),
        drop = r(0.35, 1.05);
      box(
        0.03,
        drop,
        r(0.08, 0.26),
        edge + r(-0.12, 0.12),
        H - 0.4 - drop / 2,
        z,
        paint.torn,
        [r(-0.2, 0.2), r(-0.5, 0.5), r(-0.3, 0.3)],
      );
    }
    for (let i = 0; i < 3; i++) {
      const z = r(-1.6, 1.6);
      tube(
        [
          [edge, H - 0.3, z],
          [edge + r(-0.2, 0.2), H - 0.9, z + r(-0.2, 0.2)],
          [edge + r(-0.3, 0.3), H - r(1.2, 1.7), z + r(-0.3, 0.3)],
        ],
        0.024,
        i ? paint.cable : paint.copper,
      );
    }
    decal(
      "claws",
      1.1,
      1.3,
      (g) =>
        void g
          .rotateY(-Math.PI / 2)
          .translate(edge - 0.16, 1.7, 0)
          .translate(0, 0, -edge + 0.12),
    );
  }

  // ---- Paredes livres recebem os objetos do setor.
  const taken = new Set<string>();
  const key = (id: number, step: number) => id + ":" + step;
  for (const m of [...seals, ...passages]) taken.add(key(m.cell, m.step));
  taken.add(key(records[level].id, 1));
  for (const { cell: id, wall } of signSites(level))
    taken.add(key(id, steps[wall]));
  const skip = new Set([start, center, clueSite(level)]);
  const walls: { id: number; step: number }[] = [];
  for (const id of cells) {
    if (skip.has(id)) continue;
    for (const step of steps)
      if (!open(id + step) && !taken.has(key(id, step)))
        walls.push({ id, step });
  }
  for (let i = walls.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [walls[i], walls[j]] = [walls[j], walls[i]];
  }

  // ---- Peças. Nada passa de 0,6 m da parede no chão: o corredor segue livre.
  const bodyBag = (x: number, stained = true) => {
    const g = new T.CapsuleGeometry(0.24, 1.3, 4, 11, 16);
    const pos = g.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      // Perfil de um corpo: cabeça, pescoço, ombros, quadril e pés.
      const y = pos.getY(i),
        bump = (at: number, w: number, h: number) =>
          h * Math.exp(-(((y - at) / w) ** 2));
      const a = Math.atan2(pos.getZ(i), pos.getX(i));
      const k =
        0.62 +
        bump(0.7, 0.13, 0.12) -
        bump(0.5, 0.07, 0.14) +
        bump(0.27, 0.17, 0.44) +
        bump(-0.12, 0.16, 0.24) -
        bump(-0.85, 0.12, 0.12) +
        0.06 * Math.sin(y * 37 + a * 3) * Math.sin(a * 5 + y * 9);
      pos.setXYZ(i, pos.getX(i) * k * 1.2, y, pos.getZ(i) * k);
    }
    g.computeVertexNormals();
    put(
      g
        .rotateZ(Math.PI / 2)
        .rotateY(r(-0.07, 0.07))
        .translate(x, 0.18, 0.41),
      paint.bag,
    );
    tube(
      [
        [x - 0.72, 0.33, 0.43],
        [x - 0.5, 0.3, 0.43],
        [x - 0.27, 0.42, 0.44],
        [x + 0.12, 0.38, 0.44],
        [x + 0.75, 0.31, 0.43],
      ],
      0.012,
      paint.bagEdge,
      4,
    );
    box(0.11, 0.004, 0.07, x + 0.86, 0.09, 0.6, paint.paper, [0.3, 0.4, 0]);
    if (stained)
      decal("pool", 1.5, 0.95, flat(x + r(-0.3, 0.3), 0.62, 0.014, r(0, 3)));
  };
  const drip = () => {
    const x = r(-1.3, 1.3);
    // Suporte de soro com a bolsa escura e a mangueira solta.
    box(0.035, 1.95, 0.035, x, 0.98, 0.37, paint.steel, [0, 0, r(-0.05, 0.05)]);
    box(0.44, 0.03, 0.03, x, 1.93, 0.37, paint.steel);
    box(0.4, 0.04, 0.06, x, 0.05, 0.37, paint.dark);
    box(0.06, 0.04, 0.34, x, 0.05, 0.38, paint.dark);
    box(0.17, 0.28, 0.05, x + 0.17, 1.74, 0.37, paint.flesh);
    tube(
      [
        [x + 0.17, 1.6, 0.37],
        [x + 0.26, 1.0, 0.43],
        [x + 0.1, 0.3, 0.46],
        [x + 0.5, 0.03, 0.55],
      ],
      0.011,
      paint.vein,
      4,
    );
  };
  const gurney = () => {
    // Maca tombada contra a parede, com as correias arrebentadas.
    const lean = -0.24;
    box(1.95, 0.72, 0.09, 0, 0.44, 0.36, paint.cloth, [lean, 0, 0]);
    box(2.05, 0.05, 0.05, 0, 0.06, 0.5, paint.steel);
    box(2.05, 0.05, 0.05, 0, 0.82, 0.3, paint.steel);
    for (const x of [-0.9, 0.9]) {
      box(0.045, 0.045, 0.32, x, 0.68, 0.46, paint.steel);
      put(
        new T.CylinderGeometry(0.075, 0.075, 0.04, 9)
          .rotateX(Math.PI / 2)
          .translate(x, 0.68, 0.6),
        paint.cable,
      );
    }
    for (const x of [-0.45, 0.35])
      box(0.07, 0.6, 0.012, x, 0.32, 0.47, paint.rust, [-0.6, 0, r(-0.4, 0.4)]);
    decal(
      "splat",
      0.9,
      0.8,
      (g) => void g.rotateX(lean).translate(-0.35, 0.46, 0.425),
    );
    decal("pool", 1.3, 0.8, flat(-0.3, 0.6, 0.014, 0.4));
  };
  const modules = () => {
    // Gavetas de servidor arrancadas e fios à mostra.
    for (let i = 0; i < 4; i++)
      box(
        r(0.5, 0.85),
        0.12,
        r(0.26, 0.38),
        r(-1, 1),
        0.07 + i * 0.09,
        0.4,
        i % 2 ? paint.steel : paint.dark,
        [r(-0.1, 0.1), r(-0.35, 0.35), r(-0.12, 0.12)],
      );
    for (let i = 0; i < 6; i++) {
      const x = r(-1.3, 1.3);
      tube(
        [
          [x, r(1.2, 2.5), 0.2],
          [x + r(-0.2, 0.2), 0.8, 0.34],
          [x + r(-0.4, 0.4), 0.12, 0.44],
          [x + r(-0.6, 0.6), 0.03, 0.56],
        ],
        r(0.014, 0.028),
        i % 3 ? paint.cable : paint.copper,
        4,
      );
    }
  };
  const boxes = () => {
    let y = 0;
    for (let i = 0; i < 3; i++) {
      const h = r(0.26, 0.36);
      box(
        r(0.44, 0.54),
        h,
        0.34,
        -0.7 + r(-0.07, 0.07),
        y + h / 2,
        0.4,
        paint.card,
        [0, r(-0.2, 0.2), 0],
      );
      y += h;
    }
    box(0.5, 0.32, 0.34, 0.45, 0.17, 0.41, paint.card, [0, 0.25, 0.09]);
    for (let i = 0; i < 9; i++)
      box(
        0.2,
        0.004,
        0.28,
        r(-1.4, 1.5),
        0.012 + i * 0.002,
        r(0.35, 0.6),
        paint.paper,
        [0, r(0, 3), 0],
      );
    for (let i = 0; i < 3; i++)
      decal(
        "sheet",
        0.42,
        0.42,
        upright(
          -0.6 + i * 0.55 + r(-0.1, 0.1),
          r(1.35, 2),
          0.235,
          r(-0.2, 0.2),
        ),
      );
  };
  const monitors = () => {
    // Banca de vigilância: a maioria morta, uma ainda ligada em chiado.
    const live = Math.floor(r(0, 5));
    for (let i = 0; i < 5; i++) {
      const x = -1.05 + (i % 3) * 1 + (i > 2 ? 0.45 : 0),
        y = i > 2 ? 2.45 : 1.72,
        tilt = r(-0.12, 0.12);
      box(0.78, 0.56, 0.12, x, y, 0.27, paint.dark, [0.12, 0, tilt]);
      box(
        0.66,
        0.44,
        0.012,
        x,
        y,
        0.338,
        i === live ? paint.screen : paint.cable,
        [0.12, 0, tilt],
        i === live ? 1.5 : 0,
      );
      if (i === live) {
        // Alguém parado, perto demais da câmera.
        const black = shade(0x020303);
        put(
          new T.CircleGeometry(0.085, 14)
            .scale(0.8, 1.15, 1)
            .translate(x + 0.05, y + 0.02, 0.364),
          black,
        );
        put(
          new T.CircleGeometry(0.17, 14, 0, Math.PI).translate(
            x + 0.05,
            y - 0.21,
            0.363,
          ),
          black,
        );
        box(0.07, 0.12, 0.002, x + 0.05, y - 0.07, 0.362, black);
      }
    }
    for (let i = 0; i < 4; i++) {
      const x = r(-1.2, 1.2);
      tube(
        [
          [x, 1.5, 0.27],
          [x + r(-0.2, 0.2), 0.7, 0.31],
          [x + r(-0.4, 0.4), 0.05, 0.4],
        ],
        0.018,
        paint.cable,
        4,
      );
    }
  };
  const sinew = (points: number[][], radius: number) => {
    const curve = new T.CatmullRomCurve3(
      points.map(([x, y, z]) => new T.Vector3(x, y, z)),
    );
    const rings = 22,
      sides = 7,
      g = new T.TubeGeometry(curve, rings, radius, sides),
      pos = g.attributes.position,
      normal = g.attributes.normal,
      phase = r(0, 9);
    for (let i = 0; i <= rings; i++) {
      const u = i / rings,
        knot =
          0.55 * Math.sin(u * 17 + phase) * Math.sin(u * 41 + phase * 2) +
          (1 - u) ** 6 * 1.4 -
          u ** 5 * 0.8;
      for (let j = 0; j <= sides; j++) {
        const k = i * (sides + 1) + j,
          lump = knot + 0.3 * Math.sin((j % sides) * 2.6 + u * 29 + phase);
        pos.setXYZ(
          k,
          pos.getX(k) + normal.getX(k) * radius * lump,
          pos.getY(k) + normal.getY(k) * radius * lump,
          Math.max(0.17, pos.getZ(k) + normal.getZ(k) * radius * lump),
        );
      }
    }
    g.computeVertexNormals();
    put(g, random() < 0.65 ? paint.flesh : paint.vein, 0, 0.75);
  };
  const growth = () => {
    // Carne que cresceu pelos cabos: troncos, nódulos e raízes no piso.
    const trunks = 6 + level;
    for (let i = 0; i < trunks; i++) {
      const x = r(-1.8, 1.8),
        top = r(2.2, 3.9);
      const bend = () => r(-0.35, 0.35);
      sinew(
        [
          [x + bend(), 0.02, r(0.42, 0.58)],
          [x, 0.3, 0.3],
          [x + bend(), top * 0.45, 0.24],
          [x + bend(), top * 0.8, 0.23],
          [x + bend() * 1.8, top, 0.18],
        ],
        r(0.02, 0.085),
      );
    }
    for (let i = 0; i < 9; i++) {
      const s = r(0.06, 0.2);
      put(
        new T.IcosahedronGeometry(s, 1)
          .scale(1, r(0.8, 1.7), 0.42)
          .translate(r(-1.6, 1.6), r(0.3, 2.9), 0.22),
        i % 4 ? paint.flesh : paint.bone,
        0,
        0.7,
      );
    }
    decal("drip", 1.8, 1.7, upright(r(-0.8, 0.8), 1.5, 0.215));
  };
  const say = () => {
    const k = Math.floor(random() * 4);
    decal(
      ("say" + k) as Tile,
      2.9,
      1.45,
      upright(r(-0.4, 0.4), r(1.75, 2.05), 0.225, r(-0.05, 0.05)),
      1.1,
    );
    if (random() < 0.6)
      decal(
        "hands",
        0.95,
        0.95,
        upright(r(-1.4, 1.4), r(0.9, 1.2), 0.228, r(-0.2, 0.2)),
        0.9,
      );
  };
  const wound = () => {
    decal(
      random() < 0.5 ? "splat" : "claws",
      1.7,
      1.7,
      upright(r(-0.9, 0.9), r(1.3, 1.9), 0.222, r(-0.3, 0.3)),
    );
    decal("pool", 1.5, 1, flat(r(-0.8, 0.8), 0.72, 0.013, r(0, 3)));
  };
  const bags = () => {
    bodyBag(-0.95);
    bodyBag(1.02, false);
  };
  // Cada setor tem a sua história. O número é o peso do sorteio.
  const theme: [() => void, number][] = (
    [
      [
        [gurney, 4],
        [drip, 5],
        [say, 3],
        [wound, 2],
        [() => bodyBag(0), 1],
      ],
      [
        [modules, 7],
        [say, 3],
        [wound, 3],
        [monitors, 1],
        [() => bodyBag(0), 1],
      ],
      [
        [bags, 6],
        [() => bodyBag(0), 3],
        [gurney, 3],
        [drip, 2],
        [say, 3],
        [wound, 2],
      ],
      [
        [boxes, 7],
        [say, 4],
        [wound, 2],
        [modules, 1],
        [() => bodyBag(0), 1],
      ],
      [
        [monitors, 7],
        [say, 4],
        [wound, 3],
        [boxes, 1],
        [modules, 1],
      ],
      [
        [growth, 7],
        [modules, 2],
        [say, 3],
        [wound, 4],
        [() => bodyBag(0), 2],
      ],
      [
        [growth, 9],
        [monitors, 1],
        [say, 4],
        [wound, 4],
        [bags, 2],
      ],
    ] as [() => void, number][][]
  )[level];
  const total = theme.reduce((sum, [, w]) => sum + w, 0);
  const density = (lean ? 0.18 : 0.29) + level * 0.012;
  const used: number[] = [];
  const quota = Math.round(walls.length * density);
  for (const { id, step } of walls) {
    if (used.length >= quota) break;
    // Um conjunto por célula, para o corredor respirar entre um e outro.
    if (used.includes(id)) continue;
    used.push(id);
    onWall(id, step);
    let roll = random() * total;
    for (const [make, weight] of theme) {
      roll -= weight;
      if (roll <= 0) {
        make();
        break;
      }
    }
  }
  // ---- Casulos de cabo pendurados: um corpo por célula, em salas e curvas.
  const hang = cells.filter(
    (i) =>
      !skip.has(i) &&
      neighbors[i].length >= 3 &&
      random() < 0.05 + level * 0.022,
  );
  for (const id of hang) {
    const p = at(id);
    here = id;
    place = new T.Matrix4()
      .makeRotationY(r(0, 6))
      .setPosition(p.x + r(-1, 1), 0, p.z + r(-1, 1));
    // Os pés ficam a 2 m: dá para passar por baixo, e é essa a ideia.
    const g = new T.CapsuleGeometry(0.21, 1.05, 4, 9, 12);
    const pos = g.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const y = pos.getY(i),
        k = y < -0.2 ? 0.72 : y > 0.45 ? 0.68 : 1.08 + 0.06 * Math.sin(y * 30);
      pos.setXYZ(i, pos.getX(i) * k, y, pos.getZ(i) * k * 0.8);
    }
    g.computeVertexNormals();
    put(
      g.rotateZ(r(-0.1, 0.1)).translate(0, 2.82, 0),
      level > 3 ? paint.flesh : paint.bag,
    );
    for (let i = 0; i < 4; i++) {
      const a = i * 1.7;
      tube(
        Array.from({ length: 6 }, (_, k) => [
          Math.cos(a + k * 1.5) * (k > 4 ? 0.06 : 0.23),
          2.25 + k * 0.25 + (k > 4 ? 0.3 : 0),
          Math.sin(a + k * 1.5) * (k > 4 ? 0.06 : 0.19),
        ]),
        0.02,
        i % 2 ? paint.cable : paint.copper,
        4,
      );
    }
    box(0.05, 0.75, 0.05, 0, 3.8, 0, paint.cable);
    decal("pool", 1.5, 1.4, flat(0, 0, 0.013, r(0, 3)));
  }
  // ---- Rastros soltos pelo corredor.
  for (const id of cells) {
    if (skip.has(id) || random() > 0.07 + level * 0.018) continue;
    const step = steps.find((d) => open(id + d) && open(id - d));
    if (step === undefined) continue;
    onFloor(id, random() < 0.5 ? step : -step);
    decal("drag", 4.1, 1.9, flat(0, r(-0.6, 0.6), 0.011));
  }
  // ---- Luminárias: a carcaça torta pendurada embaixo de cada lâmpada.
  for (const lamp of lamps) {
    here = lamp.cell;
    const turn = open(lamp.cell + 1) || open(lamp.cell - 1) ? 0 : Math.PI / 2;
    place = new T.Matrix4().makeRotationY(turn).setPosition(lamp.x, 0, lamp.z);
    box(1.5, 0.09, 0.3, 0, H - 0.66, 0, paint.dark, [0, 0, lampTilt(lamp)]);
    for (const x of [-0.55, 0.55])
      box(0.018, 0.62, 0.018, x, H - 0.32, 0, paint.steel);
  }

  const finish = (batch: Batch) => {
    // `nearby` lê os trechos em ordem: agrupa por célula antes de unir.
    const order = batch.ids
      .map((id, i) => ({ id, i }))
      .sort((a, b) => a.id - b.id || a.i - b.i);
    const parts = order.map(({ i }) => batch.parts[i]);
    let end = 0;
    const ends = parts.map((g) => (end += g.index!.count));
    const geometry = mergeGeometries(parts);
    for (const g of parts) g.dispose();
    return {
      geometry,
      update: nearby(
        geometry,
        order.map((o) => o.id),
        ends,
      ),
    };
  };
  const a = finish(solids),
    b = finish(decals);
  return {
    solid: a.geometry,
    decals: b.geometry,
    map: atlas(level, lean ? 0.5 : 1),
    update(visible) {
      a.update(visible);
      b.update(visible);
    },
  };
}
/** Inclinação da luminária: as que falham estão soltas de um lado. */
export const lampTilt = (lamp: Lamp) =>
  lamp.group === 0
    ? 0.02
    : lamp.group === 3
      ? 0
      : 0.17 * (lamp.cell % 2 ? 1 : -1);
