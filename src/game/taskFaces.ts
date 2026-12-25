import * as T from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { wirePalette } from "./tasks";
import type { TaskKind } from "./taskRun";
import { noise } from "./sculpt";

// A frente de cada tipo de caixa, em 3D: o que se vê do corredor antes de
// abrir o painel. Medidas em metros, com a frente da caixa em z = FRONT.
export const W = 0.6,
  HGT = 0.76,
  D = 0.16,
  FRONT = D / 2,
  /** Altura do centro da caixa. */
  Y = 1.32;

export type FaceState = { active: boolean; finished: boolean };
export type Face = {
  group: T.Group;
  /** Peças que se mexem enquanto a caixa espera. */
  animate?: (time: number, state: FaceState) => void;
};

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

export const lambert = (color: number, glow = 0) =>
  new T.MeshLambertMaterial({ color, emissive: glow });
const cube = new T.BoxGeometry();
export const piece = (
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  d: number,
) => cube.clone().scale(w, h, d).translate(x, y, z);
export const disc = (r: number, depth: number, segments = 20) =>
  new T.CylinderGeometry(r, r, depth, segments).rotateX(Math.PI / 2);
type P = [number, number, number];
const hose = (points: P[], r: number, sides = 8) =>
  new T.TubeGeometry(
    new T.CatmullRomCurve3(points.map((p) => new T.Vector3(...p))),
    points.length * 5,
    r,
    sides,
  );

/** Junta geometrias por material num só mesh (um draw call por material). */
export function merged(
  parent: T.Object3D,
  material: T.Material,
  parts: T.BufferGeometry[],
) {
  const mesh = new T.Mesh(mergeGeometries(parts), material);
  for (const g of parts) g.dispose();
  parent.add(mesh);
  return mesh;
}

const steel = lambert(0x3f4650, 0x0b0d10),
  dark = lambert(0x0c0f13, 0x020304),
  rust = lambert(0x5a3a22, 0x0d0703),
  copper = lambert(0x9a5a2c, 0x160903),
  ceramic = lambert(0xb9b09a, 0x12100c),
  red = lambert(0x7a1a14, 0x1a0402),
  gore = lambert(0x3d0b09, 0x0c0201),
  blood = lambert(0x240504, 0x060101),
  skin = lambert(0x8d7a68, 0x0d0b09),
  nail = lambert(0x2a211c, 0x040302);
export const metals = { steel, dark, rust };

/** Porta escancarada, presa na dobradiça da esquerda. */
function door(group: T.Group) {
  const hinge = new T.Group();
  hinge.position.set(-W / 2, 0, FRONT);
  hinge.rotation.y = -1.9;
  hinge.add(new T.Mesh(piece(W / 2, 0, 0.008, W, HGT, 0.016), steel));
  group.add(hinge);
}
/** Tampa fechada, com parafusos nos cantos. */
function lid(group: T.Group, skinMap: T.Texture) {
  merged(
    group,
    new T.MeshLambertMaterial({
      map: skinMap,
      color: 0x9aa0a4,
      emissive: 0x060707,
    }),
    [piece(0, 0.03, FRONT - 0.008, W - 0.02, HGT - 0.14, 0.016)],
  );
  merged(
    group,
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
}

const make: Record<TaskKind, (group: T.Group) => Face["animate"]> = {
  // Cabos arrancados pendendo do conduíte, sobre uma régua de tomadas.
  wires(group) {
    door(group);
    merged(group, steel, [
      piece(0, 0.27, -D / 2 + 0.06, W - 0.1, 0.05, 0.06),
      piece(0, -0.2, -D / 2 + 0.05, W - 0.08, 0.13, 0.05),
    ]);
    const sockets: T.BufferGeometry[] = [],
      plugs: T.BufferGeometry[] = [];
    wirePalette.forEach((color, i) => {
      const x = -0.2 + i * 0.08,
        sway = Math.sin(i * 2.4) * 0.05,
        low = 0.02 - (i % 3) * 0.05,
        z = -D / 2 + 0.07 + (i % 2) * 0.025;
      sockets.push(disc(0.024, 0.02, 14).translate(x, -0.2, -D / 2 + 0.08));
      plugs.push(
        new T.CylinderGeometry(0.009, 0.011, 0.05, 8).translate(
          x + sway,
          low - 0.02,
          z + 0.03,
        ),
      );
      merged(group, lambert(new T.Color(color).multiplyScalar(0.42).getHex()), [
        hose(
          [
            [x, 0.26, -D / 2 + 0.06],
            [x - sway * 0.5, 0.17, z],
            [x + sway, low, z + 0.03],
          ],
          0.0085,
        ),
      ]);
    });
    merged(group, dark, sockets);
    merged(group, copper, plugs);
    return undefined;
  },
  breakers(group) {
    door(group);
    merged(group, copper, [
      piece(0, -0.17, -D / 2 + 0.04, W - 0.12, 0.025, 0.012),
      piece(0, 0.21, -D / 2 + 0.04, W - 0.12, 0.012, 0.012),
    ]);
    const bases: T.BufferGeometry[] = [],
      levers: T.BufferGeometry[] = [],
      lamps: T.MeshBasicMaterial[] = [];
    for (let i = 0; i < 6; i++) {
      const x = -0.2 + i * 0.08,
        up = [1, 0, 1, 1, 0, 1][i];
      bases.push(piece(x, 0.02, -D / 2 + 0.06, 0.062, 0.17, 0.05));
      levers.push(
        piece(0, 0.04, 0, 0.022, 0.08, 0.022)
          .rotateX(up ? -0.55 : 0.55)
          .translate(x, 0.02 + (up ? 0.03 : -0.03), -D / 2 + 0.1),
      );
      const lamp = new T.MeshBasicMaterial({ color: 0x000000 });
      lamps.push(lamp);
      const m = new T.Mesh(disc(0.014, 0.012, 10), lamp);
      m.position.set(x, 0.155, -D / 2 + 0.09);
      group.add(m);
    }
    merged(group, dark, bases);
    merged(group, red, levers);
    return (time, { active, finished }) =>
      lamps.forEach((m, i) =>
        m.color.setHex(
          finished
            ? 0x2fd66a
            : !active
              ? 0x120605
              : Math.sin(time * 2.3 + i * 1.7) > 0.2
                ? 0xd9402e
                : 0x2a0a06,
        ),
      );
  },
  // Manômetro, volante e cano que entra na parede e desce.
  valve(group) {
    lid(group, lidSkin("ALTA PRESSÃO", true));
    const face = new T.Mesh(
      disc(0.13, 0.01, 32),
      new T.MeshLambertMaterial({ map: gaugeFace(), emissive: 0x15130d }),
    );
    // O cilindro aponta a tampa para +z; a textura gira para ficar de pé.
    face.rotation.z = Math.PI;
    face.position.set(0, 0.1, FRONT + 0.012);
    group.add(face);
    merged(group, dark, [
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
    group.add(needle);
    merged(group, red, [
      new T.TorusGeometry(0.07, 0.011, 8, 24).translate(
        0.19,
        -0.16,
        FRONT + 0.06,
      ),
      piece(0.19, -0.16, FRONT + 0.06, 0.13, 0.014, 0.012),
      piece(0.19, -0.16, FRONT + 0.06, 0.014, 0.13, 0.012),
    ]);
    merged(group, rust, [
      disc(0.03, 0.06, 12).translate(0.19, -0.16, FRONT + 0.025),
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
    return (time, { active, finished }) => {
      const base = finished ? 0.3 : active ? 1.25 : -1.9;
      needle.rotation.z = -(
        base +
        (active ? Math.sin(time * 23) * 0.05 + Math.sin(time * 3.1) * 0.12 : 0)
      );
    };
  },
  // Blocos de porcelana com fusíveis de vidro; faltam alguns, um queimou.
  fuses(group) {
    door(group);
    const blocks: T.BufferGeometry[] = [],
      clips: T.BufferGeometry[] = [],
      tubes: T.BufferGeometry[] = [],
      burnt: T.BufferGeometry[] = [];
    for (let row = 0; row < 3; row++)
      for (let k = 0; k < 2; k++) {
        const x = -0.13 + k * 0.26,
          y = 0.2 - row * 0.17;
        blocks.push(piece(x, y, -D / 2 + 0.045, 0.21, 0.1, 0.04));
        for (const s of [-1, 1])
          clips.push(piece(x + s * 0.075, y, -D / 2 + 0.08, 0.025, 0.05, 0.03));
        if ((row + k) % 3 === 1) continue;
        (row === 2 ? burnt : tubes).push(
          new T.CylinderGeometry(0.017, 0.017, 0.13, 12)
            .rotateZ(Math.PI / 2)
            .translate(x, y, -D / 2 + 0.1),
        );
      }
    merged(group, ceramic, blocks);
    merged(group, copper, clips);
    merged(group, lambert(0x6f7a72, 0x0c0f0d), tubes);
    merged(group, nail, burnt);
    return undefined;
  },
  // Gerador: bobina atrás da grade, lâmpada na gaiola e a manivela.
  crank(group) {
    lid(group, lidSkin("GERADOR", true));
    merged(group, copper, [
      ...Array.from({ length: 9 }, (_, i) =>
        new T.TorusGeometry(0.075, 0.011, 7, 22)
          .rotateY(Math.PI / 2)
          .translate(-0.15 + i * 0.021, -0.17, FRONT + 0.05),
      ),
    ]);
    merged(group, dark, [
      new T.CylinderGeometry(0.03, 0.03, 0.3, 12)
        .rotateZ(Math.PI / 2)
        .translate(-0.07, -0.17, FRONT + 0.05),
      disc(0.045, 0.05, 16).translate(-0.13, 0.17, FRONT + 0.02),
    ]);
    const bulb = new T.MeshBasicMaterial({ color: 0x0c0a06 }),
      glass = new T.Mesh(new T.SphereGeometry(0.036, 14, 12), bulb);
    glass.position.set(-0.13, 0.17, FRONT + 0.065);
    group.add(glass);
    merged(
      group,
      rust,
      [0, 1, 2].map((i) =>
        new T.TorusGeometry(0.05, 0.004, 5, 18, Math.PI)
          .rotateX(Math.PI / 2)
          .rotateZ((i * Math.PI) / 3)
          .translate(-0.13, 0.17, FRONT + 0.05),
      ),
    );
    const arm = new T.Group();
    arm.position.set(0.12, 0.02, FRONT + 0.05);
    merged(arm, steel, [
      disc(0.05, 0.05, 18),
      piece(0, 0.075, 0.03, 0.034, 0.17, 0.016),
    ]);
    merged(arm, red, [
      new T.CylinderGeometry(0.017, 0.02, 0.1, 12)
        .rotateX(Math.PI / 2)
        .translate(0, 0.145, 0.085),
    ]);
    group.add(arm);
    return (time, { active, finished }) => {
      // Esperando, a manivela balança sozinha e a lâmpada quase acende.
      arm.rotation.z = finished
        ? time * 3
        : 2.4 + (active ? 0.16 * Math.sin(time * 1.7) : 0);
      const lit = finished
        ? 1
        : active
          ? Math.max(0, Math.sin(time * 5.3) * Math.sin(time * 1.9)) * 0.5
          : 0;
      bulb.color.setRGB(0.05 + lit, 0.04 + lit * 0.72, 0.02 + lit * 0.32);
    };
  },
  // Dois rolos dentados com alguém preso no meio.
  jam(group) {
    merged(group, dark, [
      piece(0, 0, -D / 2 + 0.03, W - 0.05, HGT - 0.08, 0.01),
    ]);
    const rolls = [1, -1].map((side) => {
      const roll = new T.Group();
      roll.position.set(0, side * 0.13, 0);
      const teeth: T.BufferGeometry[] = [
        new T.CylinderGeometry(0.066, 0.066, W - 0.08, 14).rotateZ(Math.PI / 2),
      ];
      for (let i = 0; i < 9; i++)
        for (let k = 0; k < 5; k++)
          teeth.push(
            new T.ConeGeometry(0.02, 0.055, 4)
              .translate(0, 0.085, 0)
              .rotateX((k / 5) * Math.PI * 2 + i * 0.55)
              .translate(-0.23 + i * 0.0575, 0, 0),
          );
      merged(roll, steel, teeth);
      group.add(roll);
      return roll;
    });
    const drip = (x: number, y: number, r: number, h: number) =>
      new T.CapsuleGeometry(r, h, 3, 7).translate(x, y - h / 2, 0.055);
    merged(group, blood, [
      drip(0.08, -0.02, 0.012, 0.18),
      drip(0.1, -0.05, 0.008, 0.26),
      drip(0.045, -0.04, 0.007, 0.13),
      piece(0.05, -HGT / 2 + 0.06, 0.02, 0.3, 0.012, 0.09),
    ]);
    // A mão que ficou: três dedos para fora.
    const fingers: T.BufferGeometry[] = [],
      nails: T.BufferGeometry[] = [];
    [0.05, 0.078, 0.106].forEach((x, i) => {
      const bend = 0.02 + i * 0.012;
      fingers.push(
        hose(
          [
            [x, 0.01, 0],
            [x + 0.004, 0.012, 0.075 - i * 0.008],
            [x + 0.006, -bend, 0.115 - i * 0.012],
          ],
          0.0115,
        ),
        new T.SphereGeometry(0.0115, 8, 6).translate(
          x + 0.006,
          -bend,
          0.115 - i * 0.012,
        ),
      );
      nails.push(
        piece(x + 0.006, -bend + 0.004, 0.125 - i * 0.012, 0.012, 0.014, 0.005),
      );
    });
    merged(group, skin, fingers);
    merged(group, nail, nails);
    return (time, { active, finished }) => {
      // Tenta girar, engasga e volta.
      const beat = (time * 0.7) % 1,
        tug = active && beat < 0.22 ? Math.sin((beat / 0.22) * Math.PI) : 0;
      rolls.forEach((r, i) => {
        r.rotation.x = finished
          ? (i ? -1 : 1) * time * 4
          : (i ? -1 : 1) * 0.16 * tug + (tug ? Math.sin(time * 90) * 0.012 : 0);
      });
    };
  },
  // Coração num pote de vidro, ligado por mangueiras.
  heart(group) {
    lid(group, lidSkin("SUPORTE DE VIDA", false));
    const meat = new T.Group();
    meat.position.set(0, 0.06, FRONT + 0.1);
    const lump = new T.SphereGeometry(0.066, 20, 16),
      at = lump.attributes.position;
    for (let i = 0; i < at.count; i++) {
      const x = at.getX(i),
        y = at.getY(i),
        z = at.getZ(i),
        // Ponta para baixo e pele irregular.
        k =
          (y < 0 ? 1 + y * 5.2 : 1) *
          (0.92 + 0.2 * noise(x * 55 + 3, y * 55 + 7, z * 55));
      at.setXYZ(i, x * k + (y < 0 ? y * -0.22 : 0), y * 1.24, z * k * 0.86);
    }
    lump.computeVertexNormals();
    merged(meat, gore, [
      lump,
      hose(
        [
          [0.012, 0.05, 0],
          [0.018, 0.1, 0],
          [-0.022, 0.118, 0.004],
          [-0.05, 0.085, 0],
        ],
        0.0135,
      ),
      hose(
        [
          [-0.02, 0.05, 0.012],
          [-0.012, 0.09, 0.02],
          [0.03, 0.105, 0.02],
        ],
        0.011,
      ),
    ]);
    group.add(meat);
    merged(group, copper, [
      disc(0.012, 0.03, 10).translate(-0.072, 0.045, FRONT + 0.115),
      disc(0.012, 0.03, 10).translate(0.07, 0.02, FRONT + 0.115),
    ]);
    const jar = new T.Mesh(
      new T.CylinderGeometry(0.115, 0.115, 0.3, 26, 1, true).translate(
        0,
        0.06,
        FRONT + 0.1,
      ),
      new T.MeshLambertMaterial({
        color: 0x8fb09a,
        emissive: 0x0a120d,
        transparent: true,
        opacity: 0.17,
        depthWrite: false,
      }),
    );
    group.add(jar);
    merged(group, steel, [
      new T.CylinderGeometry(0.125, 0.125, 0.035, 26).translate(
        0,
        0.225,
        FRONT + 0.1,
      ),
      new T.CylinderGeometry(0.13, 0.135, 0.05, 26).translate(
        0,
        -0.11,
        FRONT + 0.1,
      ),
    ]);
    merged(group, dark, [
      hose(
        [
          [-0.07, 0.24, FRONT + 0.1],
          [-0.17, 0.27, FRONT + 0.07],
          [-0.23, 0.1, FRONT + 0.03],
          [-0.2, -0.14, FRONT + 0.005],
        ],
        0.011,
      ),
      hose(
        [
          [0.07, 0.24, FRONT + 0.1],
          [0.19, 0.25, FRONT + 0.06],
          [0.22, 0.02, FRONT + 0.03],
          [0.17, -0.2, FRONT + 0.005],
        ],
        0.011,
      ),
    ]);
    return (time, { active, finished }) => {
      const p = (time * (finished ? 1.1 : 0.72)) % 1,
        beat =
          Math.exp(-(((p - 0.1) / 0.05) ** 2)) +
          0.55 * Math.exp(-(((p - 0.27) / 0.06) ** 2)),
        k = 1 + (finished ? 0.13 : active ? 0.07 : 0) * beat;
      meat.scale.set(k, 2 - k, k);
    };
  },
  // Canos soltos, desencontrados, com um gotejando.
  pipes(group) {
    merged(group, dark, [
      piece(0, 0, -D / 2 + 0.03, W - 0.05, HGT - 0.08, 0.01),
    ]);
    const tubes: T.BufferGeometry[] = [],
      rings: T.BufferGeometry[] = [];
    const straight = (x: number, y: number, up: boolean) => {
      const g = new T.CylinderGeometry(0.03, 0.03, 0.15, 12),
        c = [-1, 1].map((s) =>
          new T.CylinderGeometry(0.038, 0.038, 0.022, 12).translate(
            0,
            s * 0.066,
            0,
          ),
        );
      for (const p of [g, ...c]) {
        if (!up) p.rotateZ(Math.PI / 2);
        p.translate(x, y, 0.03);
      }
      tubes.push(g);
      rings.push(...c);
    };
    const bend = (x: number, y: number, quarter: number) => {
      const g = new T.TorusGeometry(0.075, 0.03, 10, 12, Math.PI / 2).translate(
        -0.075,
        -0.075,
        0,
      );
      g.rotateZ((quarter * Math.PI) / 2).translate(x, y, 0.03);
      tubes.push(g);
    };
    straight(-0.2, 0.18, false);
    bend(0, 0.18, 0);
    straight(0.2, 0.18, true);
    straight(-0.2, 0, true);
    bend(0, 0, 2);
    bend(0.2, 0, 1);
    bend(-0.2, -0.18, 3);
    straight(0, -0.18, true);
    straight(0.2, -0.18, false);
    merged(group, rust, tubes);
    merged(group, steel, rings);
    const drop = new T.Mesh(new T.SphereGeometry(0.011, 8, 6), blood);
    drop.scale.y = 1.7;
    group.add(drop);
    merged(group, blood, [piece(0.0, -HGT / 2 + 0.06, 0.03, 0.2, 0.012, 0.08)]);
    return (time, { active }) => {
      const p = (time * 0.8) % 1;
      drop.visible = active;
      drop.position.set(0, -0.27 - 0.08 * p * p, 0.03);
      drop.scale.setScalar(p < 0.35 ? p / 0.35 : 1);
    };
  },
};

/** Monta a frente de um tipo de caixa. */
export function taskFace(kind: TaskKind): Face {
  const group = new T.Group();
  return { group, animate: make[kind](group) };
}
