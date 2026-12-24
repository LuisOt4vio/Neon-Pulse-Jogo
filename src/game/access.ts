import * as T from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { at, center, cell, lift } from "./maze";

export function access(map: T.Texture) {
  const gate = new T.Group();
  const c = at(center);
  const inset = lift.wallInset;
  const doorHalf = lift.halfWidth;
  const doorH = lift.height;
  const H = lift.wallHeight;
  const wallZ = -inset;
  const backZ = wallZ - lift.depth;
  gate.position.set(c.x + cell / 2 - inset, 0, c.z);
  gate.rotation.y = -Math.PI / 2;
  gate.name = "elevator-door";
  const rim = new T.MeshBasicMaterial({ color: 0xe2a55f });
  const frame = new T.MeshLambertMaterial({
    color: 0x434857,
    emissive: 0x080b10,
  });
  const facade = new T.MeshLambertMaterial({
    color: 0x3b4352,
    emissive: 0x0a0e15,
  });
  const skin = new T.MeshLambertMaterial({
    color: 0x354759,
    emissive: 0x101923,
  });
  const steel = new T.MeshLambertMaterial({
    color: 0x4c596a,
    emissive: 0x0d141d,
  });
  const interior = new T.MeshLambertMaterial({
    color: 0x364252,
    emissive: 0x111823,
  });
  const deck = new T.MeshLambertMaterial({
    color: 0x1d2734,
    emissive: 0x080d13,
  });
  const ceilingMat = new T.MeshLambertMaterial({
    color: 0x283240,
    emissive: 0x0a0f16,
  });
  const lamp = new T.MeshBasicMaterial({ color: 0x9ab6bf });
  const emergency = new T.MeshBasicMaterial({ color: 0xffa646 });
  const dark = new T.MeshBasicMaterial({ color: 0x010205 });
  const cube = new T.BoxGeometry();
  // Sujeira progressiva aplicada à fachada, porta e cabine conforme o andar.
  const wearCache = new Map<number, T.CanvasTexture>();
  function wearTexture(level: number) {
    const key = Math.max(0, Math.min(6, level));
    const cached = wearCache.get(key);
    if (cached) return cached;
    const c = document.createElement("canvas");
    c.width = c.height = 128;
    const p = c.getContext("2d")!;
    const decay = key / 6,
      cold = key < 2;
    const base = p.createLinearGradient(0, 0, 128, 128);
    base.addColorStop(0, "#f0ece2");
    base.addColorStop(0.5, "#e4e0d6");
    base.addColorStop(1, "#d8d4c8");
    p.fillStyle = base;
    p.fillRect(0, 0, 128, 128);
    const wash = p.createLinearGradient(0, 0, 128, 128);
    if (cold) {
      wash.addColorStop(0, `rgba(90,126,146,${0.08 + key * 0.05})`);
      wash.addColorStop(1, `rgba(42,64,82,${0.16 + key * 0.05})`);
    } else {
      const s = (key - 2) / 4;
      wash.addColorStop(0, `rgba(128,126,74,${0.1 + 0.08 * s})`);
      wash.addColorStop(1, `rgba(80,28,18,${0.12 + 0.12 * s})`);
    }
    p.fillStyle = wash;
    p.fillRect(0, 0, 128, 128);
    let s = 137 + key * 31;
    const r = () =>
      (s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296;
    for (let i = 0; i < 7 + key * 4; i++) {
      const x = r() * 128,
        y = r() * 128,
        rad = 6 + r() * (12 + key * 7),
        g = p.createRadialGradient(x, y, 0, x, y, rad);
      const blood = r() < 0.24 + decay * 0.15;
      g.addColorStop(
        0,
        blood
          ? `rgba(44,7,9,${0.18 + 0.25 * decay})`
          : `rgba(26,20,14,${0.16 + 0.22 * decay})`,
      );
      g.addColorStop(1, "rgba(20,14,10,0)");
      p.fillStyle = g;
      p.beginPath();
      p.ellipse(
        x,
        y,
        rad * (0.55 + r()),
        rad * (0.4 + r() * 0.8),
        r() * 3,
        0,
        7,
      );
      p.fill();
    }
    for (let i = 0; i < 5 + key * 2; i++) {
      const x = r() * 128,
        y = r() * 96,
        len = 10 + r() * (22 + 36 * decay),
        w = 1 + r() * 2.5;
      const streak = p.createLinearGradient(x, y, x, y + len);
      streak.addColorStop(0, `rgba(88,42,16,${0.18 + 0.28 * decay})`);
      streak.addColorStop(0.5, `rgba(24,20,16,${0.16 + 0.24 * decay})`);
      streak.addColorStop(1, "rgba(12,10,8,0)");
      p.fillStyle = streak;
      p.fillRect(x, y, w, len);
    }
    p.strokeStyle = `rgba(176,168,148,${0.16 + 0.15 * decay})`;
    for (let i = 0; i < 9; i++) {
      p.lineWidth = 0.5 + r() * 0.8;
      const x = r() * 128,
        y = r() * 128;
      p.beginPath();
      p.moveTo(x, y);
      p.lineTo(x + (r() - 0.5) * 26, y + (r() - 0.5) * 14);
      p.stroke();
    }
    const tex = new T.CanvasTexture(c);
    tex.colorSpace = T.SRGBColorSpace;
    wearCache.set(key, tex);
    return tex;
  }
  function setFloor(level: number) {
    floorCtx.fillStyle = "#0b0602";
    floorCtx.fillRect(0, 0, 128, 64);
    floorCtx.fillStyle = "#ffb547";
    floorCtx.font = "bold 40px monospace";
    floorCtx.textAlign = "center";
    floorCtx.textBaseline = "middle";
    floorCtx.fillText("▼ " + String(level + 1).padStart(2, "0"), 64, 34);
    floorTex.needsUpdate = true;
    const map = wearTexture(level);
    for (const m of [facade, skin, frame, steel, interior]) {
      if (m.map === map) continue;
      m.map = map;
      m.needsUpdate = true;
    }
  }
  function block(
    parent: T.Group,
    m: T.Material,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
  ) {
    const b = new T.Mesh(cube, m);
    b.position.set(x, y, z);
    b.scale.set(w, h, d);
    parent.add(b);
    return b;
  }

  // Fachada metálica no plano da parede leste, com o vão real da porta.
  const facadeZ = wallZ;
  const columnW = cell / 2 - doorHalf;
  block(
    gate,
    facade,
    -(doorHalf + columnW / 2),
    H / 2,
    facadeZ,
    columnW,
    H,
    0.12,
  );
  block(gate, facade, doorHalf + columnW / 2, H / 2, facadeZ, columnW, H, 0.12);
  block(
    gate,
    facade,
    0,
    doorH + (H - doorH) / 2,
    facadeZ,
    doorHalf * 2 + 0.02,
    H - doorH,
    0.12,
  );
  // Batentes e friso emissivo ao redor do vão.
  for (const dir of [-1, 1]) {
    block(
      gate,
      frame,
      dir * (doorHalf + 0.07),
      doorH / 2,
      facadeZ + 0.09,
      0.14,
      doorH + 0.06,
      0.17,
    );
    block(
      gate,
      rim,
      dir * (doorHalf + 0.005),
      doorH / 2 + 0.04,
      facadeZ + 0.185,
      0.028,
      doorH - 0.08,
      0.028,
    );
  }
  block(
    gate,
    frame,
    0,
    doorH + 0.07,
    facadeZ + 0.09,
    doorHalf * 2 + 0.28,
    0.14,
    0.17,
  );
  block(
    gate,
    rim,
    0,
    doorH + 0.005,
    facadeZ + 0.185,
    doorHalf * 2 - 0.02,
    0.028,
    0.028,
  );
  block(gate, steel, 0, 0.02, facadeZ, doorHalf * 2, 0.04, 0.24);

  // Duas folhas físicas correm para trás dos painéis laterais da fachada.
  const leafW = doorHalf + 0.02;
  const leafH = doorH - 0.03;
  const leafZ = facadeZ - 0.14;
  const panels = [-1, 1].map((dir) => {
    const panel = new T.Group();
    block(panel, frame, 0, leafH / 2, leafZ, leafW, leafH, 0.08);
    block(
      panel,
      skin,
      0,
      leafH / 2,
      leafZ + 0.05,
      leafW - 0.22,
      leafH - 0.26,
      0.02,
    );
    for (const y of [0.94, 1.88]) {
      block(panel, frame, 0, y, leafZ + 0.065, leafW - 0.34, 0.06, 0.025);
    }
    block(
      panel,
      rim,
      -dir * (leafW / 2 - 0.1),
      leafH / 2,
      leafZ + 0.06,
      0.022,
      leafH - 0.18,
      0.026,
    );
    panel.position.set(dir * 0.5, 0, 0);
    gate.add(panel);
    return panel;
  });

  const sign = document.createElement("canvas");
  sign.width = 512;
  sign.height = 80;
  const ctx = sign.getContext("2d")!;
  ctx.fillStyle = "#080d18";
  ctx.fillRect(0, 0, 512, 80);
  ctx.font = "bold 42px monospace";
  ctx.textAlign = "center";
  ctx.fillStyle = "#d3ecff";
  ctx.fillText("AETHER / ELEVADOR", 256, 55);
  const plate = new T.Mesh(
    new T.PlaneGeometry(2.62, 0.39),
    new T.MeshBasicMaterial({ map: new T.CanvasTexture(sign), fog: false }),
  );
  plate.material.map!.colorSpace = T.SRGBColorSpace;
  plate.position.set(0, 3.5, facadeZ + 0.19);
  gate.add(plate);
  // Luminoso suspenso no centro da célula: uma caixa fechada de quatro faces,
  // para marcar o acesso também nos corredores que chegam de lado.
  const box = { wide: 1.7, tall: 0.266, y: 3.72, z: cell / 2 - inset };
  const signpost = new T.InstancedMesh(
    new T.PlaneGeometry(box.wide, box.tall),
    plate.material,
    4,
  );
  signpost.name = "elevator-sign";
  const transform = new T.Matrix4();
  for (let i = 0; i < 4; i++) {
    const yaw = (i * Math.PI) / 2;
    transform
      .makeRotationY(yaw)
      .setPosition(
        (Math.sin(yaw) * box.wide) / 2,
        box.y,
        (Math.cos(yaw) * box.wide) / 2 + box.z,
      );
    signpost.setMatrixAt(i, transform);
  }
  gate.add(signpost);
  for (const side of [-1, 1])
    block(
      gate,
      steel,
      0,
      box.y + side * (box.tall / 2 + 0.02),
      box.z,
      box.wide + 0.06,
      0.04,
      box.wide + 0.06,
    );
  block(gate, rim, 0, box.y - box.tall / 2 - 0.05, box.z, 0.68, 0.03, 0.68);
  for (const x of [-0.6, 0.6])
    for (const z of [-0.6, 0.6])
      block(gate, steel, x, 4.05, box.z + z, 0.03, 0.4, 0.03);

  // Cabine interna: paredes metálicas, piso, teto com luz fraca e painel.
  const cabinZ = (wallZ + backZ) / 2;
  block(gate, deck, 0, 0.015, cabinZ, doorHalf * 2, 0.03, lift.depth);
  for (const x of [-0.46, 0.46]) {
    block(gate, steel, x, 0.036, cabinZ, 0.025, 0.01, lift.depth - 0.1);
  }
  block(
    gate,
    interior,
    0,
    doorH / 2,
    backZ - 0.05,
    doorHalf * 2 + 0.2,
    doorH,
    0.1,
  );
  for (const dir of [-1, 1]) {
    block(
      gate,
      interior,
      dir * (doorHalf + 0.05),
      doorH / 2,
      cabinZ,
      0.1,
      doorH,
      lift.depth,
    );
    block(
      gate,
      frame,
      dir * (doorHalf - 0.012),
      doorH / 2,
      cabinZ,
      0.024,
      0.09,
      lift.depth - 0.1,
    );
    block(
      gate,
      frame,
      dir * (doorHalf - 0.012),
      0.16,
      cabinZ,
      0.024,
      0.09,
      lift.depth - 0.1,
    );
  }
  for (const y of [0.96, 1.9]) {
    block(gate, frame, 0, y, backZ + 0.01, doorHalf * 2 - 0.16, 0.035, 0.02);
  }
  block(
    gate,
    ceilingMat,
    0,
    doorH + 0.04,
    cabinZ,
    doorHalf * 2 + 0.2,
    0.08,
    lift.depth,
  );
  block(gate, lamp, 0, doorH - 0.005, cabinZ, 0.86, 0.018, 0.34);
  block(gate, emergency, 0, doorH - 0.24, backZ + 0.02, 1.1, 0.03, 0.025);
  for (const dir of [-1, 1])
    block(
      gate,
      emergency,
      dir * (doorHalf - 0.025),
      doorH - 0.3,
      cabinZ,
      0.025,
      0.022,
      lift.depth - 0.5,
    );
  // Painel interno simples na parede do fundo.
  const panelX = 0.52,
    panelY = 1.32;
  block(gate, frame, panelX, panelY, backZ + 0.03, 0.42, 0.64, 0.05);
  block(gate, dark, panelX, panelY + 0.05, backZ + 0.06, 0.33, 0.32, 0.012);
  const buttons: T.Mesh[] = [];
  for (let r = 0; r < 3; r++)
    for (let col = 0; col < 2; col++) {
      buttons.push(
        block(
          gate,
          rim,
          panelX - 0.085 + col * 0.17,
          panelY + 0.14 - r * 0.11,
          backZ + 0.072,
          0.085,
          0.07,
          0.016,
        ),
      );
    }
  block(
    gate,
    emergency,
    panelX,
    panelY - 0.23,
    backZ + 0.068,
    0.22,
    0.028,
    0.016,
  );

  // Peças estáticas novas mescladas por material: poucas chamadas de desenho.
  function merged(parent: T.Group, m: T.Material, parts: number[][]) {
    const list = parts.map(([x, y, z, w, h, d]) =>
      cube.clone().scale(w, h, d).translate(x, y, z),
    );
    const mesh = new T.Mesh(mergeGeometries(list), m);
    for (const g of list) g.dispose();
    parent.add(mesh);
    return mesh;
  }
  function canvas(w: number, h: number) {
    const c = document.createElement("canvas");
    c.width = w;
    c.height = h;
    const tex = new T.CanvasTexture(c);
    tex.colorSpace = T.SRGBColorSpace;
    return [c.getContext("2d")!, tex] as const;
  }

  // Cabine: corrimão nas três paredes, grade de ventilação e visor de andar.
  const railY = 0.95,
    railDepth = lift.depth - 0.5;
  merged(gate, steel, [
    [-(doorHalf - 0.07), railY, cabinZ - 0.1, 0.04, 0.04, railDepth],
    [doorHalf - 0.07, railY, cabinZ - 0.1, 0.04, 0.04, railDepth],
    [0, railY, backZ + 0.08, doorHalf * 2 - 0.3, 0.04, 0.04],
    ...[-1, 1].flatMap((dir) =>
      [-0.9, 0.7].map((dz) => [
        dir * (doorHalf - 0.04),
        railY,
        cabinZ + dz,
        0.06,
        0.03,
        0.03,
      ]),
    ),
    [-0.6, railY, backZ + 0.04, 0.03, 0.03, 0.06],
    [0.6, railY, backZ + 0.04, 0.03, 0.03, 0.06],
  ]);
  merged(gate, dark, [[0, doorH - 0.004, cabinZ - 0.75, 0.56, 0.008, 0.42]]);
  merged(
    gate,
    frame,
    [0, 1, 2, 3, 4, 5].map((i) => [
      0,
      doorH - 0.012,
      cabinZ - 0.94 + i * 0.075,
      0.54,
      0.012,
      0.022,
    ]),
  );
  const [floorCtx, floorTex] = canvas(128, 64);
  const floorPlate = new T.Mesh(
    new T.PlaneGeometry(0.34, 0.17),
    new T.MeshBasicMaterial({ map: floorTex }),
  );
  floorPlate.position.set(-0.32, doorH - 0.5, backZ + 0.012);
  gate.add(floorPlate);
  merged(gate, frame, [[-0.32, doorH - 0.5, backZ + 0.006, 0.4, 0.22, 0.01]]);
  // Arranhões e uma mancha escura escorrida no fundo da cabine.
  const [scarCtx, scarTex] = canvas(256, 256);
  {
    let seed = 0x5ca7;
    const r = () =>
      (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
    const stain = scarCtx.createRadialGradient(150, 120, 4, 150, 130, 70);
    stain.addColorStop(0, "rgba(28,4,5,0.85)");
    stain.addColorStop(1, "rgba(28,4,5,0)");
    scarCtx.fillStyle = stain;
    scarCtx.fillRect(60, 40, 190, 180);
    for (let i = 0; i < 9; i++) {
      const x = 120 + r() * 60,
        len = 40 + r() * 110;
      const d = scarCtx.createLinearGradient(x, 130, x, 130 + len);
      d.addColorStop(0, "rgba(30,4,5,0.75)");
      d.addColorStop(1, "rgba(30,4,5,0)");
      scarCtx.fillStyle = d;
      scarCtx.fillRect(x, 130, 2 + r() * 3, len);
    }
    for (let set = 0; set < 7; set++) {
      const x = 20 + r() * 200,
        y = 60 + r() * 150,
        len = 30 + r() * 60;
      for (let k = 0; k < 4; k++) {
        scarCtx.strokeStyle = `rgba(190,200,206,${0.3 + r() * 0.3})`;
        scarCtx.lineWidth = 1 + r();
        scarCtx.beginPath();
        scarCtx.moveTo(x + k * 6, y);
        scarCtx.lineTo(x + k * 6 + (r() - 0.5) * 14, y + len);
        scarCtx.stroke();
      }
    }
  }
  const scars = new T.Mesh(
    new T.PlaneGeometry(1.7, 1.7),
    new T.MeshLambertMaterial({
      map: scarTex,
      transparent: true,
      depthWrite: false,
    }),
  );
  scars.position.set(-0.1, 1.15, backZ + 0.004);
  gate.add(scars);

  // Painel numérico na fachada, à direita de quem olha a porta.
  const padX = doorHalf + 0.55,
    padY = 1.36,
    padZ = facadeZ + 0.09;
  const keyMat = new T.MeshLambertMaterial({
    color: 0x59636f,
    emissive: 0x0c1218,
  });
  merged(gate, frame, [
    [padX, padY, padZ, 0.32, 0.52, 0.05],
    [padX, padY + 0.36, padZ - 0.005, 0.05, 0.2, 0.03],
  ]);
  merged(
    gate,
    keyMat,
    Array.from({ length: 12 }, (_, i) => [
      padX + ((i % 3) - 1) * 0.08,
      padY + 0.03 - Math.floor(i / 3) * 0.065,
      padZ + 0.032,
      0.064,
      0.05,
      0.02,
    ]),
  );
  const [padCtx, padTex] = canvas(160, 56);
  const padScreen = new T.Mesh(
    new T.PlaneGeometry(0.25, 0.087),
    new T.MeshBasicMaterial({ map: padTex }),
  );
  padScreen.position.set(padX, padY + 0.17, padZ + 0.027);
  gate.add(padScreen);
  const padGlow = new T.Sprite(
    new T.SpriteMaterial({
      map,
      color: 0xffb547,
      blending: T.AdditiveBlending,
      depthWrite: false,
      sizeAttenuation: false,
    }),
  );
  padGlow.scale.setScalar(0.06);
  padGlow.position.set(padX, padY + 0.17, padZ + 0.08);
  gate.add(padGlow);
  type PadState = "off" | "idle" | "typing" | "denied" | "granted";
  let padState: PadState | "" = "",
    padDigits = -1;
  const padLook: Record<PadState, [string, string, number]> = {
    off: ["#020304", "", 0],
    idle: ["#140c02", "#ffb547", 0xffb547],
    typing: ["#140c02", "#ffd27a", 0xffb547],
    denied: ["#220405", "#ff4a4a", 0xff3030],
    granted: ["#03170a", "#48ff8a", 0x2aff7a],
  };
  const keypad = {
    /** Ponto no chão em frente ao painel numérico, em coordenadas de mundo. */
    spot: new T.Vector3(),
    setState(state: PadState, digits: number) {
      if (state === padState && digits === padDigits) return;
      padState = state;
      padDigits = digits;
      const [back, ink, glow] = padLook[state];
      padCtx.fillStyle = back;
      padCtx.fillRect(0, 0, 160, 56);
      padGlow.visible = state !== "off";
      padGlow.material.color.setHex(glow);
      if (ink) {
        padCtx.fillStyle = ink;
        padCtx.textAlign = "center";
        padCtx.textBaseline = "middle";
        const word =
          state === "denied" ? "NEGADO" : state === "granted" ? "LIBERADO" : "";
        padCtx.font = word ? "bold 28px monospace" : "bold 34px monospace";
        padCtx.fillText(
          word ||
            Array.from({ length: 4 }, (_, i) => (i < digits ? "•" : "_")).join(
              " ",
            ),
          80,
          30,
        );
      }
      padTex.needsUpdate = true;
    },
  };
  // Local (x, z) -> mundo (gate.x - z, gate.z + x) com a rotação de -90°.
  keypad.spot.set(gate.position.x - (padZ + 0.8), 0, gate.position.z + padX);
  keypad.setState("off", 0);

  let opening = Infinity,
    closing = Infinity,
    closingFrom = 1,
    lastWidth = -1,
    lastReady = false;
  function widthAt(time: number, ready: boolean) {
    if (Number.isFinite(closing))
      return (
        closingFrom *
        Math.max(0, 1 - Math.max(0, time - closing) / lift.doorSpeed)
      );
    if (!ready || !Number.isFinite(opening)) return 0;
    return Math.min(1, Math.max(0, (time - opening) / lift.doorSpeed));
  }
  function reset() {
    opening = closing = Infinity;
    closingFrom = 1;
    lastWidth = -1;
    keypad.setState("off", 0);
    emergency.color.setHex(0xffa646);
    lamp.color.setHex(0x9ab6bf);
    animate(0, false);
  }
  function animate(time: number, ready: boolean, danger = 0, calm = false) {
    // Luz de emergência da cabine falha mais quando o Firewall se aproxima.
    const stress = Math.max(0, Math.min(1, danger));
    if (calm) {
      emergency.color
        .setHex(0xd48a3a)
        .multiplyScalar(0.82 + 0.08 * Math.sin(time * 0.7));
    } else {
      const tick = Math.floor(time * (7 + 15 * stress));
      const h = (((Math.sin(tick * 12.9898 + 4.7) * 43758.5453) % 1) + 1) % 1;
      const fail = stress > 0.04 && h < 0.06 + 0.34 * stress ? 0.07 : 1;
      const buzz = 0.86 + 0.14 * Math.sin(time * 37);
      emergency.color
        .setHex(0xffa646)
        .multiplyScalar(fail * buzz * (1 - 0.14 * stress));
    }
    const width = widthAt(time, ready);
    if (width === lastWidth && ready === lastReady) return;
    lastWidth = width;
    lastReady = ready;
    rim.color.setHex(
      Number.isFinite(closing) ? 0xffb347 : ready ? 0x48ffd0 : 0xe2a55f,
    );
    lamp.color.setHex(
      Number.isFinite(closing) ? 0xffc98a : calm ? 0x8fa9b2 : 0x9ab6bf,
    );
    panels.forEach((panel, i) => {
      panel.position.x =
        (i ? 1 : -1) * (0.5 + width * (doorHalf + leafW / 2 - 0.5));
    });
    buttons.forEach((button, i) =>
      button.scale.set(0.085, 0.07, i === 4 && ready ? 0.03 : 0.016),
    );
  }
  return {
    gate,
    keypad,
    reset,
    setFloor,
    animate,
    unlock(t: number) {
      if (Number.isFinite(opening) || Number.isFinite(closing)) return false;
      opening = t;
      return true;
    },
    close(t: number) {
      if (Number.isFinite(closing)) return false;
      closingFrom = Math.max(0, Math.min(1, widthAt(t, true)));
      closing = t;
      return true;
    },
    isOpen(t: number) {
      return (
        !Number.isFinite(closing) &&
        Number.isFinite(opening) &&
        t - opening >= lift.doorSpeed
      );
    },
    isClosed(t: number) {
      return Number.isFinite(closing) && t - closing >= lift.doorSpeed;
    },
  };
}
