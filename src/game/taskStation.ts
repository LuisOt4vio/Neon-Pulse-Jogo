import * as T from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { at, cell, isSealed, N, open } from "./maze";
import { wirePalette } from "./tasks";
import { lampPalette } from "./sequence";
import type { TaskKind } from "./taskRun";

export type StationState = "idle" | "active" | "done";

const W = 0.6,
  HGT = 0.76,
  D = 0.16,
  // Os racks avançam ~0,2 m; a caixa fica presa por suportes à frente deles.
  OFFSET = 0.24 + D / 2,
  Y = 1.32,
  FRONT = D / 2;

function glowMap() {
  const c = document.createElement("canvas");
  c.width = c.height = 64;
  const p = c.getContext("2d")!;
  const g = p.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, "rgba(255,255,255,1)");
  g.addColorStop(0.25, "rgba(255,255,255,0.45)");
  g.addColorStop(1, "rgba(255,255,255,0)");
  p.fillStyle = g;
  p.fillRect(0, 0, 64, 64);
  return new T.CanvasTexture(c);
}

/** Mostrador do manômetro: escala, faixa verde e números ilegíveis de propósito. */
function gaugeFace() {
  const c = document.createElement("canvas");
  c.width = c.height = 128;
  const p = c.getContext("2d")!;
  const g = p.createRadialGradient(54, 50, 6, 64, 64, 64);
  g.addColorStop(0, "#e8e2cf");
  g.addColorStop(1, "#8f8a79");
  p.fillStyle = g;
  p.fillRect(0, 0, 128, 128);
  p.translate(64, 64);
  const from = Math.PI * 0.75,
    to = Math.PI * 2.25;
  p.lineWidth = 9;
  p.strokeStyle = "#2f8f4e";
  p.beginPath();
  p.arc(0, 0, 44, from + (to - from) * 0.55, from + (to - from) * 0.72);
  p.stroke();
  p.strokeStyle = "#a32b22";
  p.beginPath();
  p.arc(0, 0, 44, from + (to - from) * 0.86, to);
  p.stroke();
  p.strokeStyle = "#1b1a17";
  for (let i = 0; i <= 20; i++) {
    const a = from + ((to - from) * i) / 20,
      r = i % 5 ? 46 : 40;
    p.lineWidth = i % 5 ? 1.5 : 3;
    p.beginPath();
    p.moveTo(Math.cos(a) * r, Math.sin(a) * r);
    p.lineTo(Math.cos(a) * 52, Math.sin(a) * 52);
    p.stroke();
  }
  // Sujeira no vidro.
  p.fillStyle = "rgba(60,40,20,0.18)";
  for (let i = 0; i < 26; i++)
    p.fillRect(
      Math.sin(i * 7.1) * 50,
      Math.cos(i * 3.7) * 50,
      2 + (i % 4),
      1 + (i % 3),
    );
  const map = new T.CanvasTexture(c);
  map.colorSpace = T.SRGBColorSpace;
  return map;
}

/** Pintura da tampa: tinta industrial gasta, ferrugem e estêncil (sem números). */
function lidSkin(label: string, warn: boolean) {
  const c = document.createElement("canvas");
  c.width = 128;
  c.height = 160;
  const p = c.getContext("2d")!;
  p.fillStyle = "#3a4140";
  p.fillRect(0, 0, 128, 160);
  for (let i = 0; i < 900; i++) {
    const v = 40 + ((i * 97) % 23);
    p.fillStyle = `rgba(${v},${v + 4},${v + 2},0.35)`;
    p.fillRect((i * 53) % 128, (i * 31) % 160, 2, 1);
  }
  // Arranhões claros e escorridos de ferrugem.
  p.strokeStyle = "rgba(170,175,170,0.25)";
  p.lineWidth = 1;
  for (let i = 0; i < 14; i++) {
    const x = (i * 41) % 128,
      y = (i * 67) % 160;
    p.beginPath();
    p.moveTo(x, y);
    p.lineTo(x + 18 - (i % 5) * 7, y + 5 + (i % 3) * 4);
    p.stroke();
  }
  for (let i = 0; i < 5; i++) {
    const x = 10 + i * 26,
      g = p.createLinearGradient(0, 0, 0, 160);
    g.addColorStop(0, "rgba(110,55,20,0)");
    g.addColorStop(0.6, "rgba(110,55,20,0.35)");
    g.addColorStop(1, "rgba(80,35,10,0.6)");
    p.fillStyle = g;
    p.fillRect(x, 20 + (i % 3) * 30, 2 + (i % 2), 140);
  }
  p.font = "bold 13px monospace";
  p.textAlign = "center";
  p.fillStyle = warn ? "rgba(214,160,40,0.85)" : "rgba(200,205,200,0.55)";
  p.fillText(label, 64, 150);
  if (warn) {
    p.strokeStyle = "rgba(214,160,40,0.85)";
    p.lineWidth = 3;
    p.beginPath();
    p.moveTo(64, 112);
    p.lineTo(80, 136);
    p.lineTo(48, 136);
    p.closePath();
    p.stroke();
    p.fillRect(62, 119, 4, 9);
  }
  const map = new T.CanvasTexture(c);
  map.colorSpace = T.SRGBColorSpace;
  return map;
}

type Piece = (
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  d: number,
) => T.BufferGeometry;

/** Junta geometrias por material num só mesh (um draw call por material). */
function merged(
  parent: T.Object3D,
  material: T.Material,
  parts: T.BufferGeometry[],
) {
  if (!parts.length) return;
  const mesh = new T.Mesh(mergeGeometries(parts), material);
  for (const g of parts) g.dispose();
  parent.add(mesh);
  return mesh;
}

/**
 * Caixa de manutenção da task do andar, presa na parede da célula (ou num
 * pedestal). A base é comum; a frente muda com o tipo de task: fios soltos,
 * fileira de disjuntores, quatro lâmpadas do sequenciador ou manômetro com
 * volante. O LED pulsa âmbar enquanto espera e fica verde quando feita.
 */
export function taskStation() {
  const group = new T.Group();
  group.name = "task-station";
  group.visible = false;
  const body = new T.Group();
  group.add(body);
  const cube = new T.BoxGeometry();
  const steel = new T.MeshLambertMaterial({
    color: 0x3f4650,
    emissive: 0x0b0d10,
  });
  const dark = new T.MeshLambertMaterial({
    color: 0x0c0f13,
    emissive: 0x020304,
  });
  const hazard = new T.MeshLambertMaterial({
    color: 0xb37a18,
    emissive: 0x1c1204,
  });
  const rust = new T.MeshLambertMaterial({
    color: 0x5a3a22,
    emissive: 0x0d0703,
  });
  const piece: Piece = (x, y, z, w, h, d) =>
    cube.clone().scale(w, h, d).translate(x, y, z);
  const disc = (r: number, depth: number, segments = 20) =>
    new T.CylinderGeometry(r, r, depth, segments).rotateX(Math.PI / 2);

  merged(body, steel, [
    piece(0, 0, -D / 2 + 0.01, W, HGT, 0.02),
    piece(-W / 2 + 0.01, 0, 0, 0.02, HGT, D),
    piece(W / 2 - 0.01, 0, 0, 0.02, HGT, D),
    piece(0, HGT / 2 - 0.01, 0, W, 0.02, D),
    piece(0, -HGT / 2 + 0.01, 0, W, 0.02, D),
    // Suportes até a parede.
    piece(-W / 3, 0.22, -D / 2 - 0.14, 0.05, 0.05, 0.28),
    piece(W / 3, 0.22, -D / 2 - 0.14, 0.05, 0.05, 0.28),
    piece(-W / 3, -0.22, -D / 2 - 0.14, 0.05, 0.05, 0.28),
    piece(W / 3, -0.22, -D / 2 - 0.14, 0.05, 0.05, 0.28),
  ]);
  merged(body, dark, [
    piece(0, -0.02, -D / 2 + 0.025, W - 0.06, HGT - 0.12, 0.01),
  ]);
  merged(body, hazard, [
    piece(0, -HGT / 2 + 0.05, FRONT - 0.005, W - 0.04, 0.06, 0.012),
  ]);

  // Frentes por tipo, ligadas e desligadas em place().
  const faces: Record<TaskKind, T.Group> = {
    wires: new T.Group(),
    breakers: new T.Group(),
    sequence: new T.Group(),
    valve: new T.Group(),
  };
  for (const f of Object.values(faces)) body.add(f);

  // Porta entreaberta (fios e disjuntores), presa na dobradiça da esquerda.
  const door = () => {
    const hinge = new T.Group();
    hinge.position.set(-W / 2, 0, FRONT);
    hinge.rotation.y = -1.9;
    hinge.add(new T.Mesh(piece(W / 2, 0, 0.008, W, HGT, 0.016), steel));
    return hinge;
  };
  // Tampa fechada (sequência e válvula), com parafusos nos cantos.
  const lid = (parent: T.Group, skin: T.Texture) => {
    const paint = new T.MeshLambertMaterial({
      map: skin,
      color: 0x9aa0a4,
      emissive: 0x060707,
    });
    merged(parent, paint, [
      piece(0, 0.03, FRONT - 0.008, W - 0.02, HGT - 0.14, 0.016),
    ]);
    merged(
      parent,
      rust,
      [-1, 1].flatMap((sx) =>
        [-1, 1].map((sy) =>
          disc(0.012, 0.012, 8).translate(
            sx * (W / 2 - 0.05),
            0.03 + sy * (HGT / 2 - 0.12),
            FRONT + 0.002,
          ),
        ),
      ),
    );
  };

  // — Fios: bornes nas duas laterais e fios caídos.
  faces.wires.add(door());
  wirePalette.forEach((color, i) => {
    const y = 0.24 - i * 0.085;
    const parts = [
      piece(-0.17, y, -D / 2 + 0.05, 0.07, 0.03, 0.03),
      piece(0.17, y - (i % 2 ? 0.02 : 0), -D / 2 + 0.05, 0.07, 0.03, 0.03),
    ];
    if (i % 2 === 0)
      parts.push(
        piece(
          -0.12 + i * 0.012,
          y - 0.1,
          -D / 2 + 0.07,
          0.012,
          0.2,
          0.012,
        ).rotateZ(0.2 - i * 0.08),
      );
    merged(
      faces.wires,
      new T.MeshBasicMaterial({
        color: new T.Color(color).multiplyScalar(0.55),
      }),
      parts,
    );
  });

  // — Disjuntores: barramento de cobre, seis chaves e lampadinhas em cima.
  faces.breakers.add(door());
  const copper = new T.MeshLambertMaterial({
    color: 0x9a5a2c,
    emissive: 0x160903,
  });
  merged(faces.breakers, copper, [
    piece(0, -0.17, -D / 2 + 0.04, W - 0.12, 0.025, 0.012),
    piece(0, 0.21, -D / 2 + 0.04, W - 0.12, 0.012, 0.012),
  ]);
  const bases: T.BufferGeometry[] = [],
    levers: T.BufferGeometry[] = [];
  const breakerLamps: T.MeshBasicMaterial[] = [];
  for (let i = 0; i < 6; i++) {
    const x = -0.2 + i * 0.08;
    bases.push(piece(x, 0.02, -D / 2 + 0.06, 0.062, 0.17, 0.05));
    const up = [1, 0, 1, 1, 0, 1][i];
    levers.push(
      piece(0, 0.04, 0, 0.022, 0.08, 0.022)
        .rotateX(up ? -0.55 : 0.55)
        .translate(x, 0.02 + (up ? 0.03 : -0.03), -D / 2 + 0.1),
    );
    const lamp = new T.MeshBasicMaterial({ color: 0x000000 });
    breakerLamps.push(lamp);
    const m = new T.Mesh(disc(0.014, 0.012, 10), lamp);
    m.position.set(x, 0.155, -D / 2 + 0.09);
    faces.breakers.add(m);
  }
  merged(faces.breakers, dark, bases);
  merged(
    faces.breakers,
    new T.MeshLambertMaterial({ color: 0x7a1a14, emissive: 0x1a0402 }),
    levers,
  );

  // — Sequência: tampa com quatro lâmpadas 2×2 e grade de alto-falante.
  lid(faces.sequence, lidSkin("SINAL", false));
  const seqLamps = lampPalette.map(() => new T.MeshBasicMaterial());
  const bezels: T.BufferGeometry[] = [];
  lampPalette.forEach((_, i) => {
    const x = (i % 2 ? 1 : -1) * 0.11,
      y = 0.16 - Math.floor(i / 2) * 0.22;
    bezels.push(disc(0.085, 0.02, 24).translate(x, y, FRONT + 0.006));
    const glass = new T.Mesh(disc(0.066, 0.02, 24), seqLamps[i]);
    glass.position.set(x, y, FRONT + 0.012);
    faces.sequence.add(glass);
  });
  merged(faces.sequence, dark, [
    ...bezels,
    ...Array.from({ length: 5 }, (_, k) =>
      piece(0, -0.2 - k * 0.022, FRONT + 0.002, 0.26, 0.008, 0.008),
    ),
  ]);

  // — Válvula: manômetro, volante e cano que entra na parede e desce.
  lid(faces.valve, lidSkin("ALTA PRESSÃO", true));
  const face = new T.Mesh(
    disc(0.13, 0.01, 32),
    new T.MeshLambertMaterial({ map: gaugeFace(), emissive: 0x15130d }),
  );
  // O cilindro aponta a tampa para +z; a textura gira para ficar de pé.
  face.rotation.z = Math.PI;
  face.position.set(0, 0.1, FRONT + 0.012);
  faces.valve.add(face);
  merged(faces.valve, dark, [
    new T.TorusGeometry(0.135, 0.016, 8, 32).translate(0, 0.1, FRONT + 0.014),
    disc(0.016, 0.02, 10).translate(0, 0.1, FRONT + 0.022),
  ]);
  const needle = new T.Group();
  needle.position.set(0, 0.1, FRONT + 0.024);
  needle.add(
    new T.Mesh(
      piece(0, 0.05, 0, 0.008, 0.1, 0.004),
      new T.MeshBasicMaterial({ color: 0x8c1410 }),
    ),
  );
  faces.valve.add(needle);
  const red = new T.MeshLambertMaterial({
    color: 0x8a1712,
    emissive: 0x220403,
  });
  const wheel = new T.Group();
  wheel.position.set(0.19, -0.16, FRONT + 0.06);
  merged(wheel, red, [
    new T.TorusGeometry(0.07, 0.011, 8, 24),
    piece(0, 0, 0, 0.13, 0.014, 0.012),
    piece(0, 0, 0, 0.014, 0.13, 0.012),
  ]);
  faces.valve.add(wheel);
  merged(faces.valve, rust, [
    disc(0.03, 0.06, 12).translate(0.19, -0.16, FRONT + 0.025),
    // Cano: sai pela lateral, encosta na parede e desce até o chão.
    new T.CylinderGeometry(0.035, 0.035, 0.2, 12)
      .rotateZ(Math.PI / 2)
      .translate(-W / 2 - 0.1, -0.2, -0.02),
    new T.CylinderGeometry(0.035, 0.035, Y - 0.2, 12).translate(
      -W / 2 - 0.2,
      -0.2 - (Y - 0.2) / 2,
      -0.02,
    ),
    new T.SphereGeometry(0.045, 10, 8).translate(-W / 2 - 0.2, -0.2, -0.02),
  ]);

  const led = new T.MeshBasicMaterial({ color: 0x000000 });
  const ledMesh = new T.Mesh(piece(0, 0, 0, 0.05, 0.05, 0.02), led);
  ledMesh.position.set(W / 2 - 0.08, HGT / 2 - 0.08, FRONT);
  body.add(ledMesh);
  const glow = new T.Sprite(
    new T.SpriteMaterial({
      map: glowMap(),
      color: 0xffa22a,
      blending: T.AdditiveBlending,
      depthWrite: false,
      // Tamanho fixo na tela: visível de longe, discreto de perto.
      sizeAttenuation: false,
      transparent: true,
    }),
  );
  glow.position.copy(ledMesh.position).add(new T.Vector3(0, 0, 0.06));
  glow.scale.setScalar(0.07);
  body.add(glow);
  const post = new T.Mesh(
    piece(0, -Y / 2 - HGT / 2 + 0.02, -0.02, 0.12, Y - HGT / 2 + 0.04, 0.12),
    steel,
  );
  body.add(post);

  let kind: TaskKind = "wires";
  const lampColor = new T.Color();
  /** Ponto no chão em frente à caixa: onde o jogador fica para usá-la. */
  const spot = new T.Vector3();
  const dirs: [number, number, number][] = [
    [-N, 0, -1],
    [1, 1, 0],
    [N, 0, 1],
    [-1, -1, 0],
  ];
  return {
    group,
    spot,
    place(id: number, as: TaskKind = "wires") {
      kind = as;
      for (const [k, f] of Object.entries(faces)) f.visible = k === kind;
      const c = at(id);
      // Um corredor lacrado também é parede, mas a porta soldada fica livre.
      const wall =
        dirs.find(([d]) => !open(id + d) && !isSealed(id, d)) ??
        dirs.find(([d]) => !open(id + d));
      if (wall) {
        const [, dx, dz] = wall;
        const r = cell / 2 - OFFSET;
        group.position.set(c.x + dx * r, Y, c.z + dz * r);
        group.rotation.y = Math.atan2(-dx, -dz);
        spot.set(c.x + dx * (r - 0.75), 0, c.z + dz * (r - 0.75));
        post.visible = false;
      } else {
        group.position.set(c.x, Y, c.z);
        group.rotation.y = 0;
        spot.set(c.x, 0, c.z + 0.75);
        post.visible = true;
      }
      group.visible = true;
    },
    hide() {
      group.visible = false;
    },
    animate(time: number, state: StationState) {
      if (!group.visible) return;
      const active = state === "active",
        finished = state === "done";
      if (active) {
        const k = 0.55 + 0.45 * Math.sin(time * 4.2);
        led.color.setRGB(1 * k + 0.2, 0.55 * k + 0.08, 0.08);
        glow.material.color.setHex(0xffa22a).multiplyScalar(0.35 + 0.65 * k);
        glow.visible = true;
      } else if (finished) {
        led.color.setHex(0x48ff8a);
        glow.material.color.setHex(0x2aff7a).multiplyScalar(0.5);
        glow.visible = true;
      } else {
        led.color.setHex(0x111111);
        glow.visible = false;
      }
      if (kind === "breakers")
        breakerLamps.forEach((m, i) => {
          if (finished) m.color.setHex(0x2fd66a);
          else if (active)
            m.color.setHex(
              Math.sin(time * 2.3 + i * 1.7) > 0.2 ? 0xd9402e : 0x2a0a06,
            );
          else m.color.setHex(0x120605);
        });
      else if (kind === "sequence") {
        // Enquanto espera, as lâmpadas piscam uma de cada vez, devagar.
        const step = Math.floor(time * 1.6),
          lit = (step * 7 + (step >> 2)) % 4;
        seqLamps.forEach((m, i) => {
          lampColor.setHex(lampPalette[i]);
          const on = active ? (i === lit ? 0.95 : 0.1) : finished ? 0.35 : 0.06;
          m.color.copy(lampColor).multiplyScalar(on);
        });
      } else if (kind === "valve") {
        const base = finished ? 0.3 : active ? 1.25 : -1.9;
        needle.rotation.z = -(
          base +
          (active
            ? Math.sin(time * 23) * 0.05 + Math.sin(time * 3.1) * 0.12
            : 0)
        );
      }
    },
  };
}
