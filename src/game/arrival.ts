import * as T from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { at, cell, lift, sectors, start } from "./maze";

/**
 * Porta por onde o jogador chega ao andar, na face +z da célula inicial
 * (atrás de quem começa olhando para -z). Andar 0: cela de despertar, uma
 * folha que desce como comporta. Demais: porta dupla de elevador de serviço.
 * Abre aberta, fecha 0,6 s depois de `open()`, em ~1,1 s.
 */
const H = lift.wallHeight,
  HALF = cell / 2,
  DEPTH = 1.7,
  DELAY = 0.6,
  CLOSE = 1.1;

type Part = [T.Material, number, number, number, number, number, number];

function canvas(w: number, h: number) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  return [c, c.getContext("2d")!] as const;
}
function texture(c: HTMLCanvasElement) {
  const tex = new T.CanvasTexture(c);
  tex.colorSpace = T.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}
function rng(seed: number) {
  let s = seed >>> 0;
  return () => (s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296;
}

/** Folha da cela: aço frio, unhas raspadas de dentro e uma mão de sangue. */
function cellLeaf(inner = false) {
  const [c, p] = canvas(256, 512);
  const r = rng(0x07d0);
  const g = p.createLinearGradient(0, 0, 256, 512);
  g.addColorStop(0, "#56606a");
  g.addColorStop(1, "#3a424b");
  p.fillStyle = g;
  p.fillRect(0, 0, 256, 512);
  for (let i = 0; i < 60; i++) {
    p.fillStyle = `rgba(20,16,12,${0.05 + r() * 0.12})`;
    p.beginPath();
    p.ellipse(r() * 256, r() * 512, 4 + r() * 22, 3 + r() * 14, r() * 3, 0, 7);
    p.fill();
  }
  // Rebites e reforço horizontal.
  p.fillStyle = "#2a3038";
  for (const y of [150, 330]) p.fillRect(10, y, 236, 14);
  p.fillStyle = "#8a949e";
  for (const y of [157, 337])
    for (let x = 22; x < 240; x += 36) p.fillRect(x, y - 2, 4, 4);
  // Visor estreito com grade.
  p.fillStyle = "#05070a";
  p.fillRect(78, 92, 100, 26);
  p.fillStyle = "#5c666f";
  for (let x = 92; x < 178; x += 18) p.fillRect(x, 92, 4, 26);
  // Arranhões em grupos de quatro, mais densos na metade de baixo.
  for (let set = 0; set < 26; set++) {
    const x = 20 + r() * 216,
      y =
        (inner ? 262 : 200) +
        r() * (inner ? 170 : 290) -
        (set < 6 && !inner ? 150 : 0),
      len = 30 + r() * 90,
      lean = (r() - 0.5) * 0.5;
    for (let f = 0; f < 4; f++) {
      const ox = x + f * (5 + r() * 2);
      p.strokeStyle = `rgba(205,214,220,${0.35 + r() * 0.35})`;
      p.lineWidth = 0.8 + r() * 1.1;
      p.beginPath();
      p.moveTo(ox, y);
      p.quadraticCurveTo(
        ox + lean * len * 0.5,
        y + len * 0.5,
        ox + lean * len,
        y + len,
      );
      p.stroke();
      p.strokeStyle = "rgba(10,8,8,0.45)";
      p.lineWidth = 0.6;
      p.beginPath();
      p.moveTo(ox + 1.2, y);
      p.lineTo(ox + 1.2 + lean * len, y + len);
      p.stroke();
    }
  }
  // Mão de sangue seco: palma e dedos em manchas falhas, arrastadas para baixo.
  const hx = inner ? 128 : 150,
    hy = inner ? 268 : 250;
  const dab = (x: number, y: number, rx: number, ry: number, turn: number) => {
    for (let k = 0; k < 26; k++) {
      const a = r() * 6.28,
        d = Math.sqrt(r());
      const u = Math.cos(a) * d * rx,
        v = Math.sin(a) * d * ry;
      p.fillStyle = `rgba(${50 + r() * 34},${5 + r() * 7},${5 + r() * 5},${0.16 + r() * 0.26})`;
      p.beginPath();
      p.ellipse(
        x + u * Math.cos(turn) - v * Math.sin(turn),
        y + u * Math.sin(turn) + v * Math.cos(turn),
        2 + r() * rx * 0.5,
        2 + r() * ry * 0.42,
        turn + (r() - 0.5),
        0,
        7,
      );
      p.fill();
    }
  };
  dab(hx - 7, hy - 2, 9, 14, 0.2);
  dab(hx + 8, hy + 1, 8, 16, -0.1);
  dab(hx, hy + 13, 13, 7, 0);
  // Cada dedo: raiz na palma, ponta e largura, em riscos finos e falhos.
  const fingers: [number, number, number, number, number][] = [
    [-11, 6, -33, -13, 5],
    [-11, -10, -20, -49, 4.6],
    [-3, -13, -5, -58, 4.8],
    [5, -12, 10, -53, 4.6],
    [12, -7, 24, -38, 4],
  ];
  for (const [ax, ay, bx, by, w] of fingers) {
    for (let k = 0; k < 34; k++) {
      const u = r() * 0.8,
        v = Math.min(1, u + 0.12 + r() * 0.3),
        o = (r() - 0.5) * 2 * w;
      // Falha entre as falanges.
      if (Math.abs(u - 0.46) < 0.05) continue;
      p.strokeStyle = `rgba(${50 + r() * 32},${5 + r() * 6},6,${0.2 + r() * 0.35})`;
      p.lineWidth = 1.2 + r() * 2.6;
      p.beginPath();
      p.moveTo(hx + ax + (bx - ax) * u + o, hy + ay + (by - ay) * u);
      p.lineTo(hx + ax + (bx - ax) * v + o * 0.8, hy + ay + (by - ay) * v);
      p.stroke();
    }
    dab(hx + bx, hy + by, w * 0.8, w, 0);
  }
  for (let i = 0; i < 16; i++) {
    const x = hx - 20 + r() * 42,
      len = 30 + r() * 110;
    const d = p.createLinearGradient(x, hy, x, hy + len);
    d.addColorStop(0, `rgba(66,7,7,${0.2 + r() * 0.4})`);
    d.addColorStop(1, "rgba(46,4,5,0)");
    p.fillStyle = d;
    p.fillRect(x, hy + 4 + r() * 12, 0.8 + r() * 2.4, len);
  }
  if (inner) {
    // Seis traços, um por sessão. O sexto ainda está limpo.
    p.lineCap = "round";
    for (let i = 0; i < 6; i++) {
      const x = 50 + i * 31 + r() * 5,
        lean = (r() - 0.5) * 9;
      for (let pass = 0; pass < 7; pass++) {
        const o = (pass - 3) * 0.9 + (r() - 0.5);
        p.strokeStyle =
          pass === 0 || pass === 6
            ? "rgba(6,7,8,0.75)"
            : i === 5
              ? `rgba(226,236,240,${0.5 + r() * 0.4})`
              : `rgba(150,160,166,${0.3 + r() * 0.4})`;
        p.lineWidth = 1 + r() * 1.4;
        p.beginPath();
        p.moveTo(x + o, 172 + r() * 7);
        p.lineTo(x + o + lean, 222 + r() * 12);
        p.stroke();
      }
    }
  }
  return texture(c);
}

/** Folha do elevador de serviço: chapa com faixa de perigo embaixo. */
function serviceLeaf(side: number) {
  const [c, p] = canvas(128, 256);
  const r = rng(0x5e41 + side);
  p.fillStyle = "#4a535c";
  p.fillRect(0, 0, 128, 256);
  for (let y = 0; y < 256; y += 3) {
    p.fillStyle = `rgba(255,255,255,${0.015 + r() * 0.025})`;
    p.fillRect(0, y, 128, 1);
  }
  p.fillStyle = "#2b3138";
  p.fillRect(8, 8, 112, 196);
  p.fillStyle = "#545e68";
  p.fillRect(12, 12, 104, 188);
  p.save();
  p.beginPath();
  p.rect(0, 214, 128, 34);
  p.clip();
  p.fillStyle = "#c98a1c";
  p.fillRect(0, 214, 128, 34);
  p.fillStyle = "#15171a";
  for (let x = -40; x < 160; x += 22) {
    p.beginPath();
    p.moveTo(x, 248);
    p.lineTo(x + 11, 248);
    p.lineTo(x + 45, 214);
    p.lineTo(x + 34, 214);
    p.fill();
  }
  p.restore();
  for (let i = 0; i < 18; i++) {
    p.fillStyle = `rgba(30,16,10,${0.08 + r() * 0.16})`;
    p.fillRect(r() * 128, r() * 256, 1 + r() * 2, 8 + r() * 40);
  }
  return texture(c);
}

/** Chapas da fachada: emendas, rebites, ferrugem e escorridos. */
function facadeSkin() {
  const [c, p] = canvas(256, 512);
  const r = rng(0xfaca);
  const g = p.createLinearGradient(0, 0, 0, 512);
  g.addColorStop(0, "#4a525c");
  g.addColorStop(1, "#353b43");
  p.fillStyle = g;
  p.fillRect(0, 0, 256, 512);
  for (let i = 0; i < 40; i++) {
    p.fillStyle = `rgba(18,14,10,${0.05 + r() * 0.14})`;
    p.beginPath();
    p.ellipse(r() * 256, r() * 512, 6 + r() * 30, 4 + r() * 18, r() * 3, 0, 7);
    p.fill();
  }
  for (let i = 0; i < 14; i++) {
    const x = r() * 256,
      y = r() * 400,
      len = 40 + r() * 160;
    const d = p.createLinearGradient(x, y, x, y + len);
    d.addColorStop(0, "rgba(70,34,14,0.4)");
    d.addColorStop(1, "rgba(20,14,10,0)");
    p.fillStyle = d;
    p.fillRect(x, y, 2 + r() * 4, len);
  }
  p.fillStyle = "rgba(8,10,12,0.85)";
  for (const y of [0, 170, 340]) p.fillRect(0, y, 256, 4);
  p.fillRect(126, 0, 4, 512);
  p.fillStyle = "rgba(170,180,190,0.55)";
  for (const y of [12, 158, 182, 328, 352, 500])
    for (let x = 10; x < 256; x += 40) p.fillRect(x, y, 3, 3);
  p.fillStyle = "rgba(255,255,255,0.05)";
  for (const y of [5, 175, 345]) p.fillRect(0, y, 256, 1);
  return texture(c);
}

function plate(text: string, color: string, back: string) {
  const [c, p] = canvas(512, 96);
  p.fillStyle = back;
  p.fillRect(0, 0, 512, 96);
  p.strokeStyle = color;
  p.globalAlpha = 0.5;
  p.lineWidth = 4;
  p.strokeRect(6, 6, 500, 84);
  p.globalAlpha = 1;
  p.font = "bold 46px monospace";
  p.textAlign = "center";
  p.textBaseline = "middle";
  p.fillStyle = color;
  p.fillText(text, 256, 50);
  return [c, texture(c)] as const;
}

export function arrival() {
  const group = new T.Group();
  group.name = "arrival-door";
  const s = at(start);
  group.position.set(s.x, 0, s.z + HALF);
  // Local +z aponta para o corredor (mundo -z); a porta fica em z = 0.
  group.rotation.y = Math.PI;

  const cube = new T.BoxGeometry();
  const lambert = (color: number, emissive: number) =>
    new T.MeshLambertMaterial({ color, emissive });
  const facade = new T.MeshLambertMaterial({
      color: 0x9aa3ad,
      emissive: 0x07090c,
      map: facadeSkin(),
    }),
    frame = lambert(0x252b33, 0x05070a),
    inside = lambert(0x2a3038, 0x06080b),
    floorMat = lambert(0x20262d, 0x050608);
  const cold = new T.MeshBasicMaterial({ color: 0xbfe2ff }),
    amber = new T.MeshBasicMaterial({ color: 0xffa646 }),
    status = new T.MeshBasicMaterial({ color: 0x48ffd0 });

  /** Mescla as peças estáticas por material: poucas chamadas de desenho. */
  function build(parts: Part[]) {
    const out = new T.Group();
    const byMat = new Map<T.Material, T.BufferGeometry[]>();
    for (const [m, x, y, z, w, h, d] of parts) {
      const g = cube.clone().scale(w, h, d).translate(x, y, z);
      const list = byMat.get(m) ?? [];
      list.push(g);
      byMat.set(m, list);
    }
    for (const [m, list] of byMat) {
      const mesh = new T.Mesh(mergeGeometries(list), m);
      for (const g of list) g.dispose();
      out.add(mesh);
    }
    return out;
  }
  /** Fachada inteira da face com um vão de `hw` x `oh`, mais o miolo escuro. */
  function shell(hw: number, oh: number, light: T.Material): Part[] {
    const side = HALF - hw;
    return [
      [facade, -(hw + side / 2), H / 2, 0.06, side, H, 0.12],
      [facade, hw + side / 2, H / 2, 0.06, side, H, 0.12],
      [facade, 0, oh + (H - oh) / 2, 0.06, hw * 2 + 0.02, H - oh, 0.12],
      // Batentes.
      [frame, -(hw + 0.06), oh / 2, 0.16, 0.12, oh + 0.06, 0.12],
      [frame, hw + 0.06, oh / 2, 0.16, 0.12, oh + 0.06, 0.12],
      [frame, 0, oh + 0.06, 0.16, hw * 2 + 0.24, 0.12, 0.12],
      [frame, 0, 0.015, 0.1, hw * 2, 0.03, 0.24],
      [light, 0, oh + 0.2, 0.135, hw * 2 - 0.1, 0.035, 0.03],
      // Miolo raso atrás da porta.
      [floorMat, 0, 0.01, -DEPTH / 2, hw * 2, 0.02, DEPTH],
      [inside, 0, oh / 2, -DEPTH, hw * 2 + 0.2, oh + 0.1, 0.06],
      [inside, -(hw + 0.03), oh / 2, -DEPTH / 2, 0.06, oh + 0.1, DEPTH],
      [inside, hw + 0.03, oh / 2, -DEPTH / 2, 0.06, oh + 0.1, DEPTH],
      [inside, 0, oh + 0.03, -DEPTH / 2, hw * 2 + 0.2, 0.06, DEPTH],
      [light, 0, oh - 0.02, -DEPTH * 0.55, hw * 1.1, 0.015, 0.12],
    ];
  }

  // Andar 0: cela de despertar.
  const cellHw = 0.66,
    cellH = 2.36;
  const cellRoot = build([
    ...shell(cellHw, cellH, cold),
    // Maca de contenção caída no fundo da cela.
    [frame, 0.18, 0.42, -DEPTH + 0.5, 0.78, 0.08, 0.62],
    [frame, -0.12, 0.2, -DEPTH + 0.3, 0.05, 0.4, 0.05],
    [frame, 0.48, 0.2, -DEPTH + 0.3, 0.05, 0.4, 0.05],
    [frame, -0.12, 0.2, -DEPTH + 0.72, 0.05, 0.4, 0.05],
  ]);
  const gash = new T.Mesh(
    new T.PlaneGeometry(cellHw * 2 - 0.04, cellH - 0.02),
    new T.MeshLambertMaterial({ map: cellLeaf(), emissive: 0x0a0c0f }),
  );
  const cellLeafRoot = new T.Group();
  cellLeafRoot.add(
    new T.Mesh(
      cube
        .clone()
        .scale(cellHw * 2 - 0.02, cellH, 0.07)
        .translate(0, cellH / 2, 0),
      frame,
    ),
  );
  gash.position.set(0, cellH / 2, 0.036);
  cellLeafRoot.add(gash);
  // O lado de dentro, visto por quem acorda na cela.
  const inner = new T.Mesh(
    gash.geometry,
    new T.MeshLambertMaterial({ map: cellLeaf(true), emissive: 0x0a0c0f }),
  );
  inner.position.set(0, cellH / 2, -0.036);
  inner.rotation.y = Math.PI;
  cellLeafRoot.add(inner);
  cellLeafRoot.position.z = -0.04;
  cellRoot.add(cellLeafRoot);
  const [, wakeTex] = plate("DESPERTAR 07", "#cfe9ff", "#070b10");
  const wakePlate = new T.Mesh(
    new T.PlaneGeometry(1.5, 0.28),
    new T.MeshBasicMaterial({ map: wakeTex }),
  );
  wakePlate.position.set(0, cellH + 0.52, 0.125);
  cellRoot.add(wakePlate);

  // Andares 1–6: elevador de serviço com porta dupla.
  const liftHw = 0.95,
    liftH = 2.7;
  const serviceRoot = build([
    ...shell(liftHw, liftH, amber),
    // Corrimão no fundo da cabine.
    [frame, 0, 1.0, -DEPTH + 0.08, liftHw * 2 - 0.2, 0.05, 0.05],
  ]);
  const leaves = [-1, 1].map((dir) => {
    const leaf = new T.Mesh(
      cube
        .clone()
        .scale(liftHw + 0.02, liftH - 0.02, 0.06)
        .translate(0, (liftH - 0.02) / 2, 0),
      [
        frame,
        frame,
        frame,
        frame,
        new T.MeshLambertMaterial({
          map: serviceLeaf(dir),
          emissive: 0x0a0c0f,
        }),
        frame,
      ],
    );
    leaf.position.z = -0.05;
    serviceRoot.add(leaf);
    return leaf;
  });
  const [signCanvas, signTex] = plate("SERVIÇO", "#ffc46a", "#120b04");
  const servicePlate = new T.Mesh(
    new T.PlaneGeometry(1.7, 0.32),
    new T.MeshBasicMaterial({ map: signTex }),
  );
  servicePlate.position.set(0, liftH + 0.55, 0.125);
  serviceRoot.add(servicePlate);
  // Lâmpada de estado ao lado do batente: verde aberta, vermelha trancada.
  const lampMesh = new T.Mesh(cube.clone().scale(0.09, 0.09, 0.03), status);
  lampMesh.position.set(liftHw + 0.34, 1.5, 0.135);
  serviceRoot.add(lampMesh);
  const cellLamp = new T.Mesh(cube.clone().scale(0.07, 0.07, 0.03), status);
  cellLamp.position.set(cellHw + 0.3, 1.5, 0.135);
  cellRoot.add(cellLamp);

  group.add(cellRoot, serviceRoot);

  let openAt = Infinity,
    closed = false,
    started = false,
    floor = 0;
  function pose(k: number) {
    if (floor === 0) {
      // Comporta: desce acelerando e quica um pouco ao bater.
      const fall =
        k < 0.86
          ? (k / 0.86) ** 2
          : 1 - 0.035 * Math.sin(((k - 0.86) / 0.14) * Math.PI);
      cellLeafRoot.position.y = (1 - fall) * (cellH + 0.02);
    } else {
      const e = k * k * (3 - 2 * k);
      leaves.forEach((leaf, i) => {
        const dir = i ? 1 : -1;
        leaf.position.x =
          dir * ((liftHw + 0.02) / 2 + (1 - e) * (liftHw - 0.02));
      });
    }
  }
  function setFloor(level: number) {
    floor = level;
    cellRoot.visible = level === 0;
    serviceRoot.visible = level !== 0;
    if (level !== 0) {
      const p = signCanvas.getContext("2d")!;
      p.fillStyle = "#120b04";
      p.fillRect(10, 10, 492, 76);
      p.fillStyle = "#ffc46a";
      p.font = "bold 40px monospace";
      p.textAlign = "center";
      p.textBaseline = "middle";
      p.fillText(`SERVIÇO • ${sectors[level]?.toUpperCase() ?? ""}`, 256, 50);
      signTex.needsUpdate = true;
    }
    openAt = Infinity;
    closed = started = false;
    status.color.setHex(0x48ffd0);
    pose(0);
  }
  setFloor(0);
  return {
    group,
    setFloor,
    open(time: number) {
      openAt = time;
      closed = started = false;
    },
    /** Abertura do jogo: fixa a folha (1 fechada, 0 aberta). */
    hold(k: number) {
      openAt = Infinity;
      closed = started = false;
      pose(k);
    },
    /** Retorna verdadeiro no quadro em que as folhas começam a fechar. */
    animate(time: number) {
      if (closed || !Number.isFinite(openAt)) return false;
      const k = (time - openAt - DELAY) / CLOSE;
      if (k <= 0) return false;
      const begin = !started;
      started = true;
      pose(Math.min(1, k));
      if (k >= 1) {
        closed = true;
        status.color.setHex(0xff3030);
      }
      return begin;
    },
  };
}
