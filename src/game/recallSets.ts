import * as T from "three";
import { bake, dice, Kit, type Look, type Person, type Vec } from "./cast";
import { clamp, ease, hop, mix } from "./recall";

/**
 * Encenação das sete memórias, sempre pelos olhos de quem viveu cada uma. Cada
 * função monta o cenário e devolve o que acontece no instante `t`.
 */
export interface Stage {
  kit: Kit;
  scene: T.Scene;
  camera: T.PerspectiveCamera;
  ambient: T.HemisphereLight;
  /** Foco com sombra; `fill` e `rim` são pontos de luz. */
  key: T.SpotLight;
  fill: T.PointLight;
  rim: T.PointLight;
}
export interface Frame {
  /** Tela preta e clarão branco, 0–1. */
  black: number;
  flash?: number;
}
type Play = (t: number, calm: boolean) => Frame;

const GOWN: Look = {
    outfit: "gown",
    hair: 0x1b1719,
    cut: { front: 0.05, side: -0.13, back: -0.2 },
    skin: 0xb7917e,
  },
  MAYA: Look = {
    outfit: "coat",
    hair: 0x121317,
    cut: { front: 0.045, side: -0.09, back: -0.1, flare: 0.3 },
    glasses: true,
    skin: 0xb08870,
  },
  KAI: Look = {
    outfit: "armor",
    hair: 0x3a2352,
    cut: { front: 0.035, side: -0.1, back: -0.1 },
    glow: "left",
    eyes: 0x3fe8ff,
  },
  IRIS: Look = {
    outfit: "work",
    hair: 0x4a1d1a,
    cut: { front: 0.055, side: -0.03, back: -0.06 },
    tail: true,
    shut: true,
  },
  GUARD: Look = { outfit: "armor", helmet: true };

function eye(c: T.PerspectiveCamera, at: Vec, yaw = 0, pitch = 0, roll = 0) {
  c.position.set(...at);
  c.rotation.set(pitch, yaw, roll);
}
function light(
  l: T.PointLight | T.SpotLight,
  color: number,
  power: number,
  at: Vec,
  aim?: Vec,
) {
  l.color.setHex(color);
  l.intensity = power;
  l.position.set(...at);
  if (aim && l instanceof T.SpotLight) l.target.position.set(...aim);
}
/** Ponto do mundo visto da câmera, para levar a mão até um objeto. */
const local = new T.Vector3();
function seen(c: T.PerspectiveCamera, at: Vec): Vec {
  c.updateMatrixWorld();
  return c.worldToLocal(local.set(...at)).toArray();
}
const blend = (a: Vec, b: Vec, k: number): Vec => [
  mix(a[0], b[0], k),
  mix(a[1], b[1], k),
  mix(a[2], b[2], k),
];
/** Respiração de quem segura a câmera. */
const breath = (t: number, calm: boolean, k = 1) =>
  calm ? 0 : Math.sin(t * 2.1) * 0.007 * k + Math.sin(t * 5.3) * 0.0016 * k;
/** Corte seco: preto curto em volta do instante. */
const cutAt = (t: number, at: number, w = 0.13) =>
  clamp(1.6 - Math.abs(t - at) / w);
const flicker = (t: number, calm: boolean) =>
  calm ? 1 : Math.sin(t * 43) * Math.sin(t * 17.3) > -0.55 ? 1 : 0.35;

/** Sala retangular; `z` vai de `front` (positivo, atrás da câmera) a `back`. */
function room(
  k: Kit,
  w: number,
  h: number,
  front: number,
  back: number,
  skin: {
    wall?: string;
    floor?: string;
    seed?: number;
    /** Trecho da parede direita sem parede, do fundo para a frente. */
    gap?: [number, number];
  } = {},
) {
  const seed = skin.seed ?? 3,
    depth = front - back,
    mid = (front + back) / 2;
  const plane = (tex: T.Texture, a: number, b: number, at: Vec, turn: Vec) => {
    const geo = new T.PlaneGeometry(a, b, 1, 1),
      uv = geo.attributes.uv;
    for (let i = 0; i < uv.count; i++)
      uv.setXY(i, (uv.getX(i) * a) / 2.6, (uv.getY(i) * b) / 2.6);
    return k.put(geo, k.mat(0xffffff, tex), at, undefined, turn);
  };
  const wall = k.metal(skin.wall ?? "#3a464b", seed),
    floor = k.floor(skin.floor, seed + 1);
  plane(floor, w, depth, [0, 0, mid], [-Math.PI / 2, 0, 0]);
  plane(wall, w, depth, [0, h, mid], [Math.PI / 2, 0, 0]);
  plane(wall, depth, h, [-w / 2, h / 2, mid], [0, Math.PI / 2, 0]);
  const [g0, g1] = skin.gap ?? [back, back];
  for (const [a, b] of [
    [back, g0],
    [g1, front],
  ])
    if (b - a > 0.01)
      plane(wall, b - a, h, [w / 2, h / 2, (a + b) / 2], [0, -Math.PI / 2, 0]);
  plane(wall, w, h, [0, h / 2, front], [0, Math.PI, 0]);
  return { wall, floor, plane };
}
/** Faíscas: pontos que saem de `at` e caem. */
function sparks(k: Kit, n: number, seed = 3) {
  const r = dice(seed),
    pos = new Float32Array(n * 3),
    geo = new T.BufferGeometry(),
    seeds = Array.from({ length: n }, () => [
      (r() - 0.35) * 2.6,
      r() * 2.4 - 0.2,
      r() * 2.2,
      r(),
    ]);
  geo.setAttribute("position", new T.BufferAttribute(pos, 3));
  const mat = k.own(
      new T.PointsMaterial({ color: 0xffd58a, size: 0.016, transparent: true }),
    ),
    points = new T.Points(geo, mat);
  points.frustumCulled = false;
  k.root.add(points);
  return (at: Vec, age: number, power: number) => {
    points.visible = age >= 0 && age < 0.9 && power > 0;
    if (!points.visible) return;
    seeds.forEach(([x, y, z, d], i) => {
      const s = age * (0.6 + d);
      pos[i * 3] = at[0] + x * s * power;
      pos[i * 3 + 1] = Math.max(0.02, at[1] + y * s * power - 3.4 * age * age);
      pos[i * 3 + 2] = at[2] + z * s * power;
    });
    geo.attributes.position.needsUpdate = true;
    mat.opacity = 1 - age / 0.9;
  };
}
const wave = (
  p: CanvasRenderingContext2D,
  w: number,
  y: number,
  a: number,
  shift: number,
) => {
  p.beginPath();
  for (let x = 0; x <= w; x += 2) {
    const u = ((((x / w) * 2 + shift) % 1) + 1) % 1,
      s =
        u > 0.42 && u < 0.58
          ? Math.sin((u - 0.42) * 39.3) * (u < 0.5 ? 1 : -0.7)
          : 0;
    p.lineTo(x, y - s * a);
  }
  p.stroke();
};

// ------------------------------------------------------- 01 · A assinatura
function signature({
  kit: k,
  camera: c,
  ambient,
  key,
  fill,
  rim,
}: Stage): Play {
  const { wall } = room(k, 5, 3, 1.6, -5, {
    wall: "#46565a",
    floor: "#333c3e",
  });
  const steel = k.mat(0x59656a),
    dark = k.mat(0x15191b),
    wallMat = k.mat(0xffffff, wall),
    leather = k.mat(0x232b2d);
  // Parede com o vidro da sala de controle.
  const Z = -1.95;
  for (const [x, y, w, h] of [
    [0, 0.5, 5, 1.0],
    [0, 2.7, 5, 0.7],
    [-1.95, 1.7, 1.2, 1.4],
    [1.95, 1.7, 1.2, 1.4],
  ])
    k.box(wallMat, [x, y, Z], [w, h, 0.16]);
  for (const [x, y, w, h] of [
    [0, 1.0, 2.8, 0.07],
    [0, 2.36, 2.8, 0.07],
    [-1.36, 1.68, 0.07, 1.4],
    [1.36, 1.68, 0.07, 1.4],
  ])
    k.box(steel, [x, y, Z + 0.06], [w, h, 0.14]);
  k.box(k.glass(0xa8dbe0, 0.07), [0, 1.68, Z], [2.7, 1.34, 0.01]);
  const shine = k.glass(0xd6f6ff, 0.05);
  for (const [x, w] of [
    [-0.75, 0.22],
    [-0.42, 0.07],
    [0.95, 0.13],
  ])
    k.box(shine, [x, 1.68, Z + 0.02], [w, 1.6, 0.004], [0, 0, -0.42]);
  // Sala de controle.
  const vital = k.screen(256, 160),
    snow = k.screen(256, 160);
  for (const [i, x] of [-0.95, 0.98].entries()) {
    k.box(dark, [x, 1.72, -4.3], [0.92, 0.64, 0.34]);
    k.box(i ? snow.mat : vital.mat, [x, 1.72, -4.12], [0.8, 0.52, 0.01]);
  }
  k.box(dark, [0, 0.95, -2.75], [2.6, 0.12, 0.5]);
  const button = k.glow(0xff3524);
  k.rod(button, [-0.27, 1.05, -2.62], 0.045, 0.06);
  const maya = k.person(MAYA, [0, 0, -3.15]);
  // Mesa com o telefone, na frente da cadeira.
  k.box(steel, [0, 0.76, -1.45], [2.3, 0.06, 0.62]);
  k.box(dark, [0, 0.38, -1.6], [2.2, 0.7, 0.3]);
  const phone = k.group(undefined, [0.02, 0.79, -1.24]);
  k.box(dark, [0, 0.035, 0], [0.25, 0.07, 0.2], [0.16, 0, 0], phone);
  k.box(dark, [0, 0.085, -0.065], [0.25, 0.04, 0.05], undefined, phone);
  const cap = k.mat(0x8d938f);
  for (let i = 0; i < 12; i++)
    k.box(
      cap,
      [
        -0.045 + (i % 3) * 0.045,
        0.082 - Math.floor(i / 3) * 0.006,
        -0.02 + Math.floor(i / 3) * 0.034,
      ],
      [0.032, 0.014, 0.024],
      [0.16, 0, 0],
      phone,
    );
  const lcd = k.screen(256, 64);
  k.box(dark, [0, 0.17, -0.12], [0.3, 0.1, 0.04], [-0.3, 0, 0], phone);
  k.box(lcd.mat, [0, 0.173, -0.098], [0.27, 0.07, 0.004], [-0.3, 0, 0], phone);
  // Fone, no gancho e depois na mão.
  const handset = k.group();
  k.box(dark, [0, 0, 0], [0.2, 0.024, 0.032], undefined, handset);
  for (const x of [-0.1, 0.1])
    k.rod(dark, [x, -0.016, 0], 0.029, 0.034, undefined, handset);
  // Braço cirúrgico pendurado, que desce no fim.
  const claw = k.group(undefined, [0, 2.7, -0.42]);
  k.rod(steel, [0, 0.4, 0], 0.05, 1.4, undefined, claw);
  k.put(k.ball, steel, [0, -0.32, 0], [0.12, 0.1, 0.12], undefined, claw);
  const ring = k.glow(0xdffcff);
  k.put(
    new T.TorusGeometry(0.15, 0.014, 8, 40).rotateX(Math.PI / 2),
    ring,
    [0, -0.4, 0],
    undefined,
    undefined,
    claw,
  );
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    k.pipe(
      steel,
      [
        [Math.cos(a) * 0.1, -0.34, Math.sin(a) * 0.1],
        [Math.cos(a) * 0.17, -0.48, Math.sin(a) * 0.17],
        [Math.cos(a) * 0.03, -0.66, Math.sin(a) * 0.03],
      ],
      0.0085,
      claw,
      6,
    );
  }
  k.put(
    new T.ConeGeometry(0.008, 0.24, 8).rotateX(Math.PI),
    k.mat(0xcfd8da),
    [0, -0.62, 0],
    undefined,
    undefined,
    claw,
  );
  bake(claw);
  // Cadeira: braços com correias; a esquerda dela fica presa.
  const strap = k.mat(0x3a2f22);
  for (const x of [-0.36, 0.36]) {
    k.box(leather, [x, 0.86, -0.4], [0.13, 0.07, 0.72]);
    k.box(steel, [x, 0.8, -0.4], [0.05, 0.08, 0.76]);
  }
  const left = k.arm({
    tone: 0xb7917e,
    sleeve: { mat: k.mat(0xa3aaa2), from: 0.36, wide: 1.25 },
  });
  left.curl(0.35);
  left.place([-0.36, 0.93, -0.62], 0, 0.05, 0);
  k.put(
    new T.TorusGeometry(0.047, 0.012, 6, 24),
    strap,
    [-0.36, 0.915, -0.52],
    [1, 0.8, 1.9],
  );
  const right = k.arm({
    tone: 0xb7917e,
    right: true,
    sleeve: { mat: k.mat(0xa3aaa2), from: 0.36, wide: 1.25 },
  });
  c.add(right.root);
  c.add(handset);
  const digits = "2714903",
    keys = [7.1, 7.5, 7.9, 8.3, 8.7];
  return (t, calm) => {
    // Olha o braço mecânico, desce para o telefone, sobe para o vidro.
    const down = ease(t, 2.9, 4.6),
      up = ease(t, 10.6, 11.6),
      back = ease(t, 13.9, 15.4);
    const y = 1.33 + breath(t, calm);
    eye(
      c,
      [0, y, -0.02 - 0.3 * down * (1 - 0.75 * up) * (1 - back)],
      0.07 * Math.sin(t * 0.7) * (1 - down) - 0.05 * up * (1 - back),
      mix(mix(0.86, -0.52, down), 0.1, up) + 0.62 * back,
      calm ? 0 : 0.03 * Math.sin(t * 0.9),
    );
    claw.position.y =
      2.75 - 0.12 * ease(t, 0.5, 2.6) - 0.52 * ease(t, 14.4, 16.9) ** 1.4;
    claw.rotation.y = t * 0.35 + ease(t, 14, 16) * 3;
    // Disca, tira o fone do gancho e leva ao ouvido.
    const dial = ease(t, 5.6, 6.8),
      press = Math.max(0, ...keys.map((at) => hop(t, at - 0.12, 0.24))),
      grab = ease(t, 9, 9.6),
      ear = ease(t, 9.9, 10.9),
      drop = ease(t, 13.1, 13.8),
      n = keys.filter((at) => t >= at).length;
    right.curl(mix(0.75, 0.62, grab), mix(0.05, 0.62, grab), 0.6);
    // Ponta do dedo sobre a tecla; depois, a mão no fone.
    const button = seen(c, [
        0.045 + (((n * 7) % 3) - 1) * 0.04,
        0.935 - 0.022 * press,
        -1.015 + (n % 3) * 0.03,
      ]),
      hook = seen(c, [0.055, 0.945, -1.215]);
    const at = blend(
      blend(blend([0.42, -0.62, -0.5], button, dial), hook, grab),
      [0.2, -0.13, -0.27],
      ear,
    );
    right.place(
      [at[0], at[1] - 0.75 * drop, at[2]],
      mix(mix(0.1, 0.32, dial), 0.5, ear),
      mix(0.12, 0.25, ear),
      mix(-0.1, -1.1, ear),
    );
    // O fone acompanha a mão; antes disso fica no gancho, preso à mesa.
    const held = grab > 0.95;
    if (held) {
      handset.position.set(
        right.root.position.x - 0.035,
        right.root.position.y + 0.035,
        right.root.position.z - 0.085,
      );
      handset.rotation.set(0.5, 0.35, 1.25 * ear + 0.05);
    } else {
      handset.position.set(0.02, 0.905, -1.305);
      handset.rotation.set(0, 0, 0);
      c.updateMatrixWorld();
      handset.applyMatrix4(c.matrixWorld.clone().invert());
    }
    handset.scale.setScalar(1);
    // Maya aperta o botão e os números somem um a um.
    const push = ease(t, 11.6, 12.5),
      gone = Math.floor(clamp((t - 12.9) / 1.5) * 8);
    maya.reach(0, 0.55 + 0.62 * push, 0.16, 0.9 - 0.72 * push);
    maya.reach(1, 0.04, 0.07, 0.12);
    maya.head.rotation.x = 0.16 * push - 0.1 * ease(t, 13, 14);
    maya.head.rotation.y = calm ? 0 : 0.03 * Math.sin(t * 0.6);
    const shown = n >= 5 ? 7 : n,
      text = digits
        .slice(0, Math.max(0, shown - gone))
        .split("")
        .join(" ");
    lcd.draw(text + (t > 12.9), (p) => {
      p.fillStyle = t > 12.9 ? "#ff5a42" : "#6dffb0";
      p.font = "bold 34px monospace";
      p.textAlign = "center";
      p.fillText(text || (t > 14 ? "— — —" : ""), 128, 46);
    });
    vital.draw(String(Math.floor(t * 12)), (p, w, h) => {
      p.strokeStyle = "#7dffd6";
      p.lineWidth = 3;
      wave(p, w, h / 2, 46, -t * 0.7);
    });
    snow.draw(String(Math.floor(t * 9)), (p, w, h) => {
      const r = dice(Math.floor(t * 9) + 3);
      for (let i = 0; i < 260; i++) {
        p.fillStyle = `rgba(170,210,205,${r() * 0.5})`;
        p.fillRect(r() * w, r() * h, 9 * r(), 2);
      }
    });
    const off = ease(t, 13, 13.3),
      f = flicker(t, calm);
    ambient.intensity = 0.55 - 0.42 * off;
    light(key, 0xd9f6f4, (26 - 22 * off) * f, [0.5, 2.85, 0.1], [0, 0.8, -1.2]);
    light(
      fill,
      off > 0.5 ? 0xff3a22 : 0xcfeeea,
      7 - 2.4 * off,
      [0.4, 1.95, -2.35],
    );
    light(rim, 0xdffcff, 0.5 + 1.6 * ease(t, 14.4, 16), [
      claw.position.x,
      claw.position.y - 0.62,
      claw.position.z + 0.1,
    ]);
    return { black: Math.max(1 - ease(t, 0, 0.9), ease(t, 16.95, 17.15)) };
  };
}

// ----------------------------------------------------- 02 · Atrás do vidro
function tank(s: Stage): Play {
  const { kit: k, camera: c, ambient, key, fill, rim } = s;
  room(k, 4.6, 3.2, 1.4, -11, { wall: "#2c3a3d", floor: "#20292b", seed: 6 });
  const steel = k.mat(0x3b464a),
    dark = k.mat(0x12171a),
    water = k.glass(0x4fd0c4, 0.07);
  const tube = (x: number, z: number) => {
    k.rod(steel, [x, 0.14, z], 0.55, 0.28);
    k.rod(steel, [x, 2.62, z], 0.55, 0.36);
    k.put(k.round, water, [x, 1.36, z], [0.48, 2.2, 0.48]);
    k.pipe(
      dark,
      [
        [x, 2.7, z],
        [x * 1.05, 3, z + 0.1],
        [x * 1.2, 3.15, z + 0.5],
      ],
      0.07,
    );
  };
  // Vizinhos: gente acesa por dentro, tentando respirar.
  const others: Person[] = [];
  for (const [x, z] of [
    [-1.55, -1.5],
    [1.55, -1.9],
    [-1.55, -3.7],
    [1.55, -4.1],
    [-1.55, -5.9],
    [1.55, -6.3],
  ]) {
    tube(x, z);
    const p = k.person({ outfit: "soul" }, [x, 0.27, z], x < 0 ? 0.75 : -0.75);
    others.push(p);
  }
  // O meu próprio tanque: aro, vidro e rachaduras.
  for (const y of [0.55, 2.35])
    k.put(new T.TorusGeometry(0.72, 0.05, 10, 48).rotateX(Math.PI / 2), steel, [
      0,
      y,
      0,
    ]);
  for (const a of [-1.15, 1.15])
    k.rod(steel, [Math.sin(a) * 0.72, 1.45, -Math.cos(a) * 0.72], 0.035, 1.9);
  k.put(
    new T.CylinderGeometry(
      0.7,
      0.7,
      1.9,
      48,
      1,
      true,
      Math.PI * 0.6,
      Math.PI * 0.8,
    ),
    k.glass(0x7fe0d4, 0.1),
    [0, 1.45, 0],
  );
  const crackTex = k.paint(256, 256, (p, r) => {
    p.clearRect(0, 0, 256, 256);
    p.strokeStyle = "rgba(205,245,240,0.5)";
    for (let i = 0; i < 15; i++) {
      let x = 128,
        y = 128,
        a = (i / 15) * Math.PI * 2 + r() * 0.4;
      p.lineWidth = 0.7 + r() * 0.5;
      p.beginPath();
      p.moveTo(x, y);
      for (let n = 0; n < 5; n++) {
        a += (r() - 0.5) * 0.8;
        x += Math.cos(a) * (9 + r() * 20);
        y += Math.sin(a) * (9 + r() * 20);
        p.lineTo(x, y);
      }
      p.stroke();
    }
  });
  const cracks = [
    [-0.14, 1.5],
    [0.13, 1.56],
    [0.0, 1.44],
  ].map(([x, y], i) => {
    const m = k.own(
      new T.MeshBasicMaterial({
        map: crackTex,
        transparent: true,
        depthWrite: false,
      }),
    );
    return k.put(new T.PlaneGeometry(0.34, 0.34), m, [x, y, -0.69], undefined, [
      0,
      0,
      i * 1.3,
    ]);
  });
  // Bolhas subindo rente ao rosto.
  const r = dice(21),
    n = 90,
    seeds = Array.from({ length: n }, () => [
      (r() - 0.5) * 1.1,
      r() * 2,
      -0.12 - r() * 0.5,
      0.2 + r() * 0.5,
    ]),
    bubbles = new T.InstancedMesh(
      new T.SphereGeometry(1, 8, 6),
      k.glass(0xc9fff6, 0.3),
      n,
    ),
    place = new T.Matrix4();
  bubbles.frustumCulled = false;
  k.root.add(bubbles);
  const skin = k.ghost(0xffd9a0, 1.9),
    hands = [false, true].map((right) => {
      const h = k.arm({ skin, right });
      c.add(h.root);
      return h;
    });
  // Quem passa sem olhar, e quem para.
  const walkers = [MAYA, GUARD, MAYA].map((look) => k.person(look, [0, 0, -3]));
  const kai = k.person(KAI, [0, 0, -9]);
  const torch = k.glow(0xf4fbff);
  k.put(
    k.ball,
    torch,
    [0.2, 0.0, 0.16],
    [0.03, 0.03, 0.03],
    undefined,
    kai.torso,
  );
  const flare = k.halo(0xdff0ff, 1.5, kai.torso, [0.2, 0, 0.2]);
  const hits = [8, 8.7, 9.4, 10.4, 11.6];
  return (t, calm) => {
    const near = ease(t, 0.6, 2.2) - ease(t, 4.2, 5.2),
      far = ease(t, 4.4, 5.4) - ease(t, 6.6, 7.4),
      strong = [1, 1, 0.9, 0.6, 0.4],
      jolt = Math.max(0, ...hits.map((at, i) => strong[i] * hop(t, at, 0.22)));
    const meet = ease(t, 16.1, 16.7);
    eye(
      c,
      [
        breath(t * 0.6, calm, 2),
        1.5 + breath(t, calm, 2),
        0.02 - 0.05 * jolt - 0.06 * meet,
      ],
      0.72 * near - 0.62 * far,
      -0.03 - 0.02 * jolt,
      calm ? 0 : 0.045 * Math.sin(t * 0.8) + 0.03 * jolt,
    );
    others.forEach((p, i) => {
      // Peito sobe em falso; as mãos tateiam o vidro.
      const gasp = Math.max(0, Math.sin(t * 1.5 + i * 1.9));
      p.torso.scale.set(1 + 0.05 * gasp, 1 + 0.025 * gasp, 1 + 0.14 * gasp);
      p.head.rotation.x = -0.35 * gasp + 0.1;
      p.head.rotation.z = 0.12 * Math.sin(t * 0.7 + i);
      // Uns apoiam as mãos no vidro, outros boiam largados.
      if (i % 3 === 0) {
        // Mãos na própria garganta.
        p.reach(0, 0.9, 0.1, 1.95, 0.62);
        p.reach(1, 0.82 + 0.05 * gasp, 0.1, 2.0, 0.62);
      } else if (i % 3 === 2) {
        p.reach(0, 0.35 + 0.1 * Math.sin(t * 0.8), 0.35, 0.5);
        p.reach(1, 0.2 + 0.1 * Math.sin(t * 0.9), 0.3, 0.7);
        p.torso.rotation.x = 0.25;
      } else {
        p.reach(0, 1.15 + 0.1 * Math.sin(t + i), 0.16, 0.75);
        p.reach(1, 0.95 + 0.1 * Math.sin(t * 1.2 + i), 0.2, 1.05);
      }
      p.root.position.y = 0.3 + 0.03 * Math.sin(t * 0.9 + i * 2);
    });
    seeds.forEach(([x, y, z, v], i) => {
      const yy = 0.5 + ((y + t * v) % 2);
      place.makeScale(
        ...(Array(3).fill(0.004 + 0.009 * ((i * 7) % 5) * 0.25) as Vec),
      );
      place.setPosition(x + Math.sin(t * 2 + i) * 0.012, yy, z);
      bubbles.setMatrixAt(i, place);
    });
    bubbles.instanceMatrix.needsUpdate = true;
    // Punhos no vidro, cada vez mais fracos; depois, a palma aberta.
    const beatNow = hits.findIndex((at) => t < at + 0.25),
      up = ease(t, 7.2, 7.8);
    hands.forEach((h, i) => {
      const side = i ? 1 : -1,
        mine = (beatNow < 0 ? 4 : beatNow) % 2 === i,
        near = Math.max(
          0,
          ...hits.map((at, j) =>
            j % 2 === i ? strong[j] * clamp(1 - Math.abs(t - at) / 0.2) : 0,
          ),
        ),
        tired = ease(t, 11.9, 12.8);
      const open = i ? 0 : ease(t, 15.6, 16.3);
      h.curl(mix(0.92, 0.04, open), undefined, mix(0.9, 0.15, open));
      h.place(
        [
          side * mix(0.17, 0.13, open),
          mix(-0.62, -0.09 - (mine ? 0 : 0.05), up) -
            0.5 * tired * (1 - open) +
            0.06 * open,
          -0.38 - 0.15 * near - 0.07 * open,
        ],
        mix(1.0, 1.45, open),
        side * mix(-0.25, -0.05, open),
        side * mix(0.3, 0.05, open),
      );
    });
    cracks.forEach((m, i) => {
      m.visible = t > hits[i] && t < 40;
      m.scale.setScalar(
        0.5 +
          0.5 * ease(t, hits[i], hits[i] + 0.05) +
          0.25 * i * ease(t, hits[i + 2], hits[i + 2] + 0.05),
      );
    });
    // Meses em segundos: vultos atravessam entre um lampejo e outro.
    walkers.forEach((w, i) => {
      const go = (t - 7.6 - i * 1.55) / 1.5;
      w.root.visible = go > 0 && go < 1;
      w.root.position.set(mix(-2, 2, i % 2 ? 1 - go : go), 0, -2.5 - i * 0.5);
      w.root.rotation.y = (i % 2 ? -1 : 1) * (Math.PI / 2);
      w.walk(t * 9);
    });
    const come = ease(t, 13.2, 16.1);
    kai.root.visible = t > 12.9;
    kai.root.position.z = mix(-8.6, -1.2, come);
    flare.material.opacity = 1 - 0.93 * ease(t, 14.6, 16);
    kai.walk(come * 17, 1 - ease(t, 15.4, 16.1));
    kai.reach(1, 0.7, 0.1, 0.9);
    kai.reach(0, 0.2 + 1.32 * meet, 0.02, 0.6 - 0.15 * meet, 0.04 * meet);
    const beat = Math.max(...[17, 17.85, 18.7].map((at) => hop(t, at, 0.5)), 0);
    const strobe =
        t > 7.4 && t < 12.6 && !calm
          ? Math.sin(t * 5.2) > -0.2
            ? 1
            : 0.12
          : 1,
      night = ease(t, 12.4, 13);
    s.scene.fog!.color.setHex(0x061412);
    ambient.intensity = (0.4 - 0.25 * night) * strobe + 0.12 * beat;
    light(
      key,
      0xe9f7ff,
      60 * ease(t, 13, 13.6),
      [kai.root.position.x + 0.2, 1.42, kai.root.position.z + 0.25],
      [0, 1.35, 0],
    );
    light(fill, 0xffcf8a, 1.2 + 2.6 * meet + 2.4 * beat, [0.12, 1.5, -0.45]);
    light(rim, 0x58d6c6, (13 - 9 * night) * strobe, [0, 2.9, -3]);
    return { black: Math.max(1 - ease(t, 0, 1), ease(t, 18.5, 18.95)) };
  };
}

// -------------------------------------------------- 03 · O erro da triagem
function triage(s: Stage): Play {
  const { kit: k, camera: c, ambient, key, fill, rim } = s;
  room(k, 5.4, 3, 1.5, -8.5, { wall: "#48585a", floor: "#39423f", seed: 11 });
  const steel = k.mat(0x6c777a),
    dark = k.mat(0x181c1e),
    sheetTex = k.paint(256, 256, (p, r) => {
      p.fillStyle = "#9aa39d";
      p.fillRect(0, 0, 256, 256);
      for (let i = 0; i < 70; i++) {
        p.fillStyle =
          r() < 0.6 ? "rgba(20,30,30,0.1)" : "rgba(255,255,255,0.08)";
        p.fillRect(r() * 256, r() * 256, 3 + r() * 7, 40 + r() * 90);
      }
      p.fillStyle = "rgba(92,16,14,0.5)";
      for (let i = 0; i < 9; i++) {
        p.beginPath();
        p.ellipse(
          110 + r() * 60,
          90 + r() * 60,
          4 + r() * 16,
          3 + r() * 12,
          r() * 3,
          0,
          7,
        );
        p.fill();
      }
    }),
    linen = k.mat(0xffffff, sheetTex);
  // Seis leitos, a mesma mulher em todos.
  const ward = k.group(),
    beds = Array.from({ length: 6 }, (_, i) => {
      const side = i % 2 ? 1 : -1,
        z = -2.3 - Math.floor(i / 2) * 2,
        bed = k.group(ward, [side * 1.45, 0, z]);
      bed.rotation.y = (side * -Math.PI) / 2;
      const frame = k.group(bed);
      k.box(steel, [0, 0.62, 0], [0.86, 0.06, 2], undefined, frame);
      k.box(linen, [0, 0.7, 0], [0.8, 0.12, 1.94], undefined, frame);
      k.box(linen, [0, 0.79, -0.72], [0.5, 0.1, 0.32], undefined, frame);
      for (const [x, zz] of [
        [-0.38, -0.92],
        [0.38, -0.92],
        [-0.38, 0.92],
        [0.38, 0.92],
      ])
        k.rod(steel, [x, 0.32, zz], 0.022, 0.64, undefined, frame);
      k.box(steel, [0, 0.95, -0.98], [0.86, 0.5, 0.03], undefined, frame);
      bake(frame);
      const body = k.put(
        k.ball,
        linen,
        [0, 0.8, 0.16],
        [0.27, 0.14, 0.76],
        undefined,
        bed,
      );
      const head = k.group(bed, [0, 0.93, -0.66]),
        rest = new T.Quaternion().setFromAxisAngle(
          new T.Vector3(1, 0, 0),
          -Math.PI / 2,
        );
      const make = (shut: boolean) => {
        const m = k.personParts({
            ...GOWN,
            shut,
            skin: 0xa8968c,
            hair: 0x3a2352,
            cut: KAI.cut,
            glow: shut ? undefined : "both",
            eyes: 0xb9cfd2,
          }),
          g = k.group(head);
        k.put(m.skull, m.face, undefined, undefined, undefined, g);
        k.put(m.wig!, m.hair, undefined, undefined, undefined, g);
        return g;
      };
      return { bed, body, head, rest, asleep: make(true), awake: make(false) };
    });
  // Laudo na prancheta.
  const paper = k.paint(384, 512, (p) => {
    p.fillStyle = "#b9b6a4";
    p.fillRect(0, 0, 384, 512);
    p.fillStyle = "#1b1d1c";
    p.font = "bold 30px monospace";
    p.fillText("AETHER / TRIAGEM", 28, 52);
    p.font = "24px monospace";
    p.fillText("SUJEITO: VÉRTICE-01", 28, 104);
    p.fillText("CÓPIA:   06", 28, 138);
    p.fillText("ESTADO:  ÓBITO", 28, 190);
    p.strokeStyle = "#8d1a14";
    p.lineWidth = 7;
    p.beginPath();
    p.moveTo(148, 186);
    p.lineTo(250, 178);
    p.moveTo(146, 178);
    p.lineTo(248, 190);
    p.stroke();
    p.fillStyle = "#8d1a14";
    p.font = "italic bold 42px 'Segoe Print', cursive";
    p.fillText("ACORDOU", 122, 250);
    p.fillText("de novo", 150, 300);
    p.fillStyle = "#4b4d48";
    for (let i = 0; i < 6; i++)
      p.fillRect(28, 345 + i * 24, 320 - ((i * 53) % 130), 5);
  });
  const board = k.group(c);
  k.box(k.mat(0x3b2a1c), [0, 0, 0], [0.235, 0.32, 0.008], undefined, board);
  k.box(
    k.mat(0xffffff, paper),
    [0, -0.008, 0.006],
    [0.21, 0.28, 0.002],
    undefined,
    board,
  );
  k.box(steel, [0, 0.15, 0.01], [0.09, 0.025, 0.012], undefined, board);
  const coat = k.mat(0xaab0ac),
    look = {
      glove: "full" as const,
      gloveColor: 0x2c211a,
      sleeve: { mat: coat, from: 0.05, wide: 1.15 },
    },
    left = k.arm(look),
    right = k.arm({ ...look, right: true });
  c.add(left.root, right.root);
  // Canal de manutenção, longe da enfermaria.
  const duct = k.group(undefined, [30, 0, 0]);
  const shell = k.mat(0xffffff, k.metal("#4a3f39", 14));
  k.box(shell, [0, 1.2, -1.75], [4, 2.6, 0.1], undefined, duct);
  k.box(shell, [0, 2.4, -0.4], [4, 0.1, 3], undefined, duct);
  k.box(shell, [0, 0, -0.4], [4, 0.06, 3], undefined, duct);
  k.box(shell, [2, 1.2, 0], [0.1, 2.6, 9], undefined, duct);
  k.box(shell, [0.5, 1.2, 8.5], [3, 2.6, 0.1], undefined, duct);
  k.box(shell, [0, 2.4, 5], [4, 0.1, 8], undefined, duct);
  k.box(shell, [0, 0, 5], [4, 0.06, 8], undefined, duct);
  k.box(shell, [-2, 1.2, 4], [0.1, 2.6, 12], undefined, duct);
  for (const [y, r] of [
    [2.05, 0.09],
    [1.86, 0.05],
    [0.24, 0.07],
  ])
    k.pipe(
      steel,
      [
        [-2, y, -1.55],
        [0, y + 0.02, -1.55],
        [2, y, -1.55],
      ],
      r,
      duct,
    );
  const pit = k.mat(0x050505);
  k.box(pit, [0, 1.05, -1.69], [0.62, 0.5, 0.012], undefined, duct);
  for (const [x, y, w, h] of [
    [0, 1.32, 0.7, 0.05],
    [0, 0.78, 0.7, 0.05],
    [-0.33, 1.05, 0.05, 0.56],
    [0.33, 1.05, 0.05, 0.56],
  ])
    k.box(steel, [x, y, -1.66], [w, h, 0.07], undefined, duct);
  const hatch = k.group(duct, [0.33, 1.05, -1.62]);
  k.box(shell, [-0.32, 0, 0], [0.62, 0.52, 0.03], undefined, hatch);
  for (let i = 0; i < 5; i++)
    k.box(
      dark,
      [-0.32, 0.14 - i * 0.07, 0.018],
      [0.42, 0.022, 0.006],
      undefined,
      hatch,
    );
  const flask = k.group(duct);
  k.put(
    k.round,
    k.mat(0xffb347, null, 0xc06a10),
    undefined,
    [0.048, 0.17, 0.048],
    undefined,
    flask,
  );
  for (const y of [-0.095, 0.095])
    k.rod(steel, [0, y, 0], 0.053, 0.035, undefined, flask);
  const guards = [0, 1].map((i) => {
    const g = k.person({ ...GUARD, glow: "both" }, [30.2 - i * 0.9, 0, 7]);
    g.root.rotation.y = Math.PI;
    k.put(
      k.ball,
      k.glow(0xf4fbff),
      [0.22, 0.12, 0.3],
      [0.035, 0.035, 0.035],
      undefined,
      g.torso,
    );
    k.halo(0xe6f2ff, 1.9, g.torso, [0.22, 0.12, 0.36]);
    return g;
  });
  return (t, calm) => {
    const second = t >= 10.4;
    ward.visible = !second;
    s.scene.fog!.color.setHex(0x05080a);
    if (!second) {
      const read = ease(t, 0.4, 1.2) - ease(t, 4.9, 5.8),
        walk = ease(t, 5.2, 9.6);
      eye(
        c,
        [
          breath(t * 0.7, calm) -
            0.45 * (ease(t, 5.8, 6.8) - ease(t, 7.6, 8.6)) +
            0.4 * ease(t, 7.8, 9),
          1.58 + breath(t, calm) + (calm ? 0 : 0.012 * Math.sin(walk * 22)),
          0.4 - 2.9 * walk,
        ],
        0.95 * (ease(t, 6.1, 6.8) - ease(t, 7.6, 8.4)) -
          0.78 * (ease(t, 7.7, 8.5) - ease(t, 10, 10.6)),
        mix(-0.16, -0.38, read) - 0.05 * walk,
        0,
      );
      board.visible = true;
      board.position.set(-0.02, mix(-0.68, -0.1, read), -0.43);
      board.rotation.set(-0.3, 0.05, 0.03);
      left.curl(0.55, undefined, 0.2);
      left.place([-0.18, board.position.y - 0.13, -0.38], 0.5, -0.35, -0.7);
      right.curl(0.7, 0.05, 0.6);
      right.place(
        [0.17, board.position.y - 0.13 + 0.1 * ease(t, 2.4, 3), -0.33],
        0.35,
        0.35,
        0.2,
      );
      beds.forEach((b, i) => {
        // Acordam na ordem em que ela passa, e viram o rosto para ela.
        const at = [6.4, 7.2, 7.9, 8.3, 9, 8.8][i],
          on = ease(t, at, at + 0.7);
        b.asleep.visible = on < 0.3;
        b.awake.visible = !b.asleep.visible;
        b.head.position.y = 0.93 + 0.13 * on;
        b.head.lookAt(c.position);
        b.head.quaternion.copy(b.rest.clone().slerp(b.head.quaternion, on));
        b.body.scale.y = 0.14 + 0.014 * Math.sin(t * (1.4 + on) + i);
      });
      ambient.intensity = 0.34;
      const f = flicker(t * (1 + walk), calm);
      light(
        key,
        0xdff3ee,
        34 * f,
        [0, 2.8, c.position.z - 1.4],
        [0, 0.6, c.position.z - 2.6],
      );
      light(fill, 0xe6f6f0, 0.9 + 2.2 * walk, [
        c.position.x - 0.85 * Math.sin(c.rotation.y),
        1.6,
        c.position.z - 0.5 * walk,
      ]);
      light(rim, 0xff3a22, 5, [0, 2.5, -8]);
    } else {
      const put = ease(t, 11.2, 12.8),
        shut = ease(t, 13.2, 14.1),
        turn = ease(t, 14.7, 15.4);
      board.visible = false;
      eye(
        c,
        [30 + 0.02 + breath(t, calm), 1.24 + breath(t * 1.3, calm, 1.6), -0.92],
        turn * 2.72,
        -0.18 + 0.2 * turn,
        calm ? 0 : 0.06 * turn,
      );
      flask.position.set(0, mix(0.98, 1.02, put), mix(-1.33, -1.64, put));
      flask.rotation.set(0.25 * (1 - put), 0, Math.PI / 2 - 0.25);
      flask.visible = shut < 0.85;
      hatch.rotation.y = -2.1 * (1 - shut);
      // As duas mãos levam o cilindro; a direita fecha a tampa.
      const off = ease(t, 12.8, 13.3);
      left.curl(mix(0.42, 0.2, off), undefined, 0.4);
      right.curl(mix(0.42, 0.1, off), undefined, 0.4);
      left.place(
        [
          -0.1 - 0.06 * off,
          -0.17 - 0.55 * Math.max(off, turn),
          -0.33 - 0.27 * put + 0.2 * off,
        ],
        0.12,
        -0.25,
        0.9,
      );
      right.place(
        [
          mix(0.1, 0.2 - 0.2 * shut, off),
          -0.17 - 0.02 * off - 0.6 * ease(t, 14.1, 14.7),
          -0.33 - 0.27 * put + 0.02 * off,
        ],
        mix(0.12, 0.9, off),
        0.25,
        -0.9 * (1 - off),
      );
      const gain = ease(t, 14.9, 17.9);
      guards.forEach((g, i) => {
        g.root.position.z = 7.4 - gain * 5 + i * 0.8;
        g.walk(t * 6 + i, 0.8);
        g.reach(1, 1.25, 0.05, 0.4);
      });
      ambient.intensity = 0.2;
      light(
        key,
        0xf2f8ff,
        70 * ease(t, 14.6, 15.2),
        [30.3, 1.5, guards[0].root.position.z - 0.35],
        [29.9, 1.25, -0.8],
      );
      light(fill, 0xffa93a, 2.1 * (1 - shut) + 0.05, [
        30,
        flask.position.y + 0.08,
        flask.position.z + 0.16,
      ]);
      light(rim, 0xff3020, 5 + 2 * Math.sin(t * 5), [28.9, 2.1, 0.6]);
    }
    return {
      black: Math.max(
        1 - ease(t, 0, 0.8),
        cutAt(t, 10.4),
        ease(t, 17.4, 17.75),
      ),
    };
  };
}

// ----------------------------------------------------- 04 · Espelho quebrado
function mirror(s: Stage): Play {
  const { kit: k, camera: c, ambient, key, fill, rim } = s;
  room(k, 3.4, 3, 4, -16, {
    wall: "#2f3a3f",
    floor: "#262d30",
    seed: 17,
    gap: [-5.95, -3.15],
  });
  const steel = k.mat(0x49555a),
    dark = k.mat(0x14181a),
    rack = k.mat(0xffffff, k.rack(), 0x1c1c1c),
    lamp = k.glow(0xff3322);
  const line = k.group();
  for (let i = 0; i < 9; i++)
    for (const x of [-1, 1]) {
      if (x > 0 && i > 2 && i < 5) continue;
      k.box(
        rack,
        [x * 1.5, 1.15, 1.2 - i * 1.5],
        [0.4, 2.3, 1.3],
        undefined,
        line,
      );
    }
  for (let i = 0; i < 5; i++) {
    k.box(steel, [0, 2.9, 1 - i * 3], [3.4, 0.16, 0.3], undefined, line);
    k.box(lamp, [0, 2.78, 1 - i * 3], [0.7, 0.05, 0.12], undefined, line);
  }
  bake(line);
  // Equipe à frente e a porta no fundo.
  const door = [-1, 1].map((x) => {
    const g = k.group();
    k.box(steel, [x * 0.55, 1.35, -11.5], [1.1, 2.7, 0.14], undefined, g);
    k.box(
      k.glow(0xffb03a),
      [x * 0.05, 1.35, -11.42],
      [0.03, 2.5, 0.02],
      undefined,
      g,
    );
    return g;
  });
  for (const x of [-1.4, 1.4]) k.box(dark, [x, 1.5, -11.5], [0.7, 3, 0.3]);
  k.box(dark, [0, 2.85, -11.5], [3.4, 0.4, 0.3]);
  k.box(k.glow(0xdfeeff), [0, 1.4, -14.5], [2.2, 2.6, 0.05]);
  const squad = [0, 1, 2].map((i) =>
    k.person(GUARD, [[-0.42, 0.45, 0][i], 0, -2.6 - i * 1.0], Math.PI),
  );
  // Vidro escuro na parede direita: o reflexo mora atrás dele.
  const M: Vec = [1.7, 1.45, -4.55];
  const nook = k.group(undefined, [1.62, 0, -4.55]);
  k.box(dark, [2.2, 1.5, 0], [0.1, 3, 3.4], undefined, nook);
  k.box(dark, [1.1, 1.5, -1.45], [2.2, 3, 0.1], undefined, nook);
  k.box(dark, [1.1, 1.5, 1.45], [2.2, 3, 0.1], undefined, nook);
  for (const z of [-1.4, 1.4])
    k.box(steel, [-0.06, 1.45, z], [0.16, 2.7, 0.12], undefined, nook);
  for (const y of [0.14, 2.76])
    k.box(steel, [-0.06, y, 0], [0.16, 0.12, 2.8], undefined, nook);
  k.box(
    k.glass(0x8fc3d6, 0.05),
    [-0.02, 1.45, 0],
    [0.01, 2.6, 2.7],
    undefined,
    nook,
  );
  // O outro lado: um corredor igual, só que vazio.
  for (const z of [-1.05, 1.05])
    k.box(rack, [1.96, 1.15, z], [0.3, 2.3, 0.72], undefined, nook);
  k.box(steel, [2.1, 2.72, 0], [0.16, 0.12, 2.8], undefined, nook);
  k.box(lamp, [1.98, 2.6, 0], [0.06, 0.05, 0.7], undefined, nook);
  const twin = k.person(
    { ...KAI, open: true },
    [M[0] + 0.9, 0, M[2]],
    -Math.PI / 2,
  );
  const shards = k.paint(512, 512, (p, r) => {
    p.clearRect(0, 0, 512, 512);
    p.strokeStyle = "rgba(220,242,250,0.7)";
    for (let i = 0; i < 29; i++) {
      let a = (i / 29) * Math.PI * 2,
        x = 256,
        y = 256;
      p.lineWidth = 0.6 + r() * 1.1;
      p.beginPath();
      p.moveTo(x, y);
      for (let n = 0; n < 6; n++) {
        a += (r() - 0.5) * 0.5;
        x += Math.cos(a) * (18 + r() * 34);
        y += Math.sin(a) * (18 + r() * 34);
        p.lineTo(x, y);
      }
      p.stroke();
    }
    // Anéis quebrados em arcos soltos.
    for (const q of [20, 34, 56, 92, 140])
      for (let a = 0; a < 6.2; a += 0.22) {
        if (r() < 0.45) continue;
        const u = q * (0.86 + r() * 0.28);
        p.beginPath();
        p.moveTo(256 + Math.cos(a) * u, 256 + Math.sin(a) * u);
        p.lineTo(256 + Math.cos(a + 0.22) * u, 256 + Math.sin(a + 0.22) * u);
        p.stroke();
      }
  });
  const broken = k.put(
    new T.PlaneGeometry(1.5, 1.5),
    k.own(
      new T.MeshBasicMaterial({
        map: shards,
        transparent: true,
        depthWrite: false,
      }),
    ),
    [1.585, 1.5, M[2]],
    undefined,
    [0, -Math.PI / 2, 0],
  );
  const sleeve = k.mat(0x181b23),
    look = {
      glove: "half" as const,
      sleeve: { mat: sleeve, from: 0.06, wide: 1.05 },
    },
    right = k.arm({ ...look, right: true });
  c.add(right.root);
  /** Gesto dela em um instante: 0 punho no alto, 1 palma no vidro. */
  const gesture = (t: number) => ({
    halt: ease(t, 1.7, 2.1) - ease(t, 4.6, 5.2),
    touch: ease(t, 13, 13.6),
  });
  return (t, calm) => {
    const run = ease(t, 0, 2.1),
      turn = ease(t, 8.6, 9.7),
      close = ease(t, 9.4, 11.6);
    const z = mix(1.6, -1.3, run) - 3.25 * ease(t, 6, 9.4),
      bob = calm ? 0 : 0.02 * Math.sin(t * 12.4) * (1 - ease(t, 1.7, 2.1));
    eye(
      c,
      [
        mix(-0.15, 0.98, close) + breath(t, calm),
        1.6 + bob + breath(t, calm),
        z,
      ],
      (-Math.PI / 2) * turn + 0.12 * (ease(t, 4.4, 4.8) - ease(t, 5.4, 6)),
      -0.04,
      calm ? 0 : 0.02 * Math.sin(t * 6.2) * (1 - run),
    );
    const me = gesture(t),
      ahead = gesture(t + 2);
    right.curl(
      mix(0.95, 0.03, ease(t, 9, 12)),
      undefined,
      mix(0.9, 0.2, me.touch),
    );
    right.place(
      [
        mix(0.24, 0.19, me.touch),
        -0.7 + 0.66 * me.halt + 0.62 * me.touch,
        -0.42 - 0.08 * me.touch,
      ],
      1.35,
      mix(0.1, -0.05, me.touch),
      0.1,
    );
    // A equipe para com o punho dela e volta a andar com a voz do rádio.
    const go = ease(t, 6.2, 10.5);
    squad.forEach((p, i) => {
      const stop = 1 - ease(t, 1.9 + i * 0.12, 2.3 + i * 0.12);
      p.root.position.z = -2.6 - i - 1.9 * ease(t, 0, 2.2) - 9 * go;
      p.walk(t * 9 + i * 2, Math.max(stop, ease(t, 6.2, 6.6)));
      p.reach(0, 0.9, 0.05, 0.9);
      p.reach(1, 1, 0.05, 0.8);
      p.head.rotation.y =
        0.9 * (ease(t, 4.5, 4.9) - ease(t, 5.8, 6.3)) * (i === 1 ? -1 : 1);
    });
    const slide = ease(t, 8.3, 9);
    door[0].position.x = -1.1 * slide;
    door[1].position.x = 1.1 * slide;
    // O reflexo faz tudo dois segundos antes; no fim, sozinho, bate no vidro.
    twin.root.visible = t > 7.5;
    twin.root.position.z = mix(M[2] - 0.4, c.position.z, ease(t, 9, 10.5));
    twin.root.position.x =
      M[0] + mix(0.95, 0.4, ease(t, 11, 13)) - 0.06 * ease(t, 15, 15.3);
    const slam = ease(t, 15.1, 15.4);
    twin.reach(
      1,
      0.1 + 1.5 * ahead.touch,
      0.06,
      0.2 + 0.75 * ahead.touch,
      0.02,
    );
    twin.reach(0, 0.08 + 1.5 * slam, 0.05, 0.2 + 0.75 * slam, 0.05);
    twin.head.rotation.x = 0.1 - 0.05 * ahead.touch;
    twin.head.rotation.z = 0.28 * ease(t, 13.8, 14.6);
    broken.visible = t > 15.4;
    broken.scale.setScalar(
      0.4 + 0.6 * ease(t, 15.4, 15.5) + 0.3 * ease(t, 16.5, 16.6),
    );
    const f = flicker(t, calm);
    ambient.intensity = 0.3 - 0.12 * turn;
    light(
      key,
      0xf0f6ff,
      46 * (1 - 0.8 * turn),
      [
        c.position.x + 0.35 - 1.1 * turn,
        1.95,
        c.position.z + 1.3 * (1 - turn) + 0.3,
      ],
      turn > 0.5 ? [3, 1.2, c.position.z] : [0, 0.9, c.position.z - 5],
    );
    light(fill, 0x8fdcf0, 2.6 * ease(t, 8.8, 10) * f, [
      M[0] - 0.05,
      1.95,
      c.position.z - 0.6,
    ]);
    light(rim, 0xff3020, 7, [0, 2.5, mix(-4, -7, turn)]);
    return { black: Math.max(1 - ease(t, 0, 0.6), ease(t, 16.75, 16.9)) };
  };
}

// -------------------------------------------------------- 05 · Olho de vidro
function tags(s: Stage): Play {
  const { kit: k, camera: c, ambient, key, fill, rim } = s;
  room(k, 6, 3.2, 2.5, -3.4, { wall: "#2c3337", floor: "#1f2527", seed: 23 });
  const steel = k.mat(0xffffff, k.metal("#535f63", 8, 256)),
    edge = k.mat(0x394347),
    dark = k.mat(0x07090a),
    linen = k.mat(0x8a918c),
    bead = k.mat(0x9da3a4);
  const tag = (n: number) =>
    k.paint(256, 400, (p, r) => {
      p.fillStyle = "#5d6467";
      p.fillRect(0, 0, 256, 400);
      for (let i = 0; i < 90; i++) {
        p.strokeStyle =
          r() < 0.5 ? "rgba(20,24,26,0.35)" : "rgba(235,245,250,0.3)";
        p.lineWidth = 0.6 + r();
        const x = r() * 256,
          y = r() * 400;
        p.beginPath();
        p.moveTo(x, y);
        p.lineTo(x + (r() - 0.5) * 60, y + (r() - 0.5) * 60);
        p.stroke();
      }
      p.fillStyle = "#0b0e0f";
      p.textAlign = "center";
      p.font = "bold 82px monospace";
      p.fillText("KAI", 128, 170);
      p.font = "bold 36px monospace";
      p.fillText("K-09", 128, 222);
      p.fillText(n ? "SESSÃO 0" + n : "AETHER", 128, 268);
    });
  /** Risco em diagonal, revelado por escala. */
  const scratch = k.glow(0xe9f6f7);
  const plate = (n: number, size: number, parent: T.Object3D) => {
    const g = k.group(parent),
      shape = new T.Shape(),
      w = 0.5,
      h = 0.8,
      q = 0.24;
    shape.moveTo(-w + q, -h);
    shape.lineTo(w - q, -h).quadraticCurveTo(w, -h, w, -h + q);
    shape.lineTo(w, h - q).quadraticCurveTo(w, h, w - q, h);
    shape.lineTo(-w + q, h).quadraticCurveTo(-w, h, -w, h - q);
    shape.lineTo(-w, -h + q).quadraticCurveTo(-w, -h, -w + q, -h);
    const geo = new T.ExtrudeGeometry(shape, {
        depth: 0.05,
        bevelSize: 0.03,
        bevelThickness: 0.03,
        bevelSegments: 2,
      }),
      uv = geo.attributes.uv,
      pos = geo.attributes.position;
    for (let i = 0; i < uv.count; i++)
      uv.setXY(i, pos.getX(i) + 0.5, pos.getY(i) / 1.6 + 0.5);
    k.put(
      geo,
      k.mat(0xffffff, tag(n), 0x0c0c0c),
      undefined,
      undefined,
      undefined,
      g,
    );
    const marks = [0, 1, 2].map((i) => {
      const holder = k.group(g, [-0.36 + i * 0.05, 0.5 - i * 0.3, 0.09]);
      holder.rotation.z = -0.62 - i * 0.05;
      k.box(
        scratch,
        [0.4, 0, 0],
        [0.8, 0.026 - i * 0.004, 0.006],
        undefined,
        holder,
      );
      return holder;
    });
    k.pipe(
      bead,
      [
        [0, 0.66, 0.03],
        [0.06, 1.2, 0],
        [0.03, 2.4, -0.05],
      ],
      0.022,
      g,
      6,
    );
    k.pipe(
      bead,
      [
        [0, 0.66, 0.03],
        [-0.07, 1.25, 0],
        [-0.02, 2.4, -0.05],
      ],
      0.022,
      g,
      6,
    );
    g.scale.setScalar(size);
    return { g, marks };
  };
  // Gaveteiro: seis ocupadas e a sétima, vazia, à espera.
  const at = (i: number): Vec =>
    i < 6
      ? [(i % 3) * 1.12 - 1.12, i < 3 ? 1.72 : 0.92, -3.3]
      : [0, 0.28, -3.3];
  k.box(edge, [0, 1.25, -3.42], [5.4, 2.6, 0.14]);
  const drawers = Array.from({ length: 7 }, (_, i) => {
    const g = k.group(undefined, at(i)),
      face = k.group(g),
      h = i < 6 ? 0.68 : 0.46,
      // Nas ocupadas a frente é baixa: a cabeça aparece por cima dela.
      low = i < 6 ? 0.44 : h,
      mid = (low - h) / 2;
    k.box(dark, [at(i)[0], at(i)[1], -3.34], [0.98, h, 0.02]);
    k.box(steel, [0, mid, 0.06], [1, low, 0.06], undefined, face);
    k.box(edge, [0, mid - 0.02, 0.12], [0.34, 0.035, 0.05], undefined, face);
    const label = k.paint(128, 64, (p) => {
      p.fillStyle = "#c9c6b4";
      p.fillRect(0, 0, 128, 64);
      p.fillStyle = "#1a1c1c";
      p.font = "bold 46px monospace";
      p.textAlign = "center";
      p.fillText("0" + (i + 1), 64, 49);
    });
    k.box(
      k.mat(0xffffff, label),
      [-0.33, mid + low / 2 - 0.1, 0.095],
      [0.2, 0.1, 0.004],
      undefined,
      face,
    );
    for (const x of [-0.47, 0.47])
      k.box(edge, [x, -h / 2 + 0.08, -0.6], [0.03, 0.12, 1.3], undefined, face);
    k.box(edge, [0, -h / 2 + 0.05, -0.6], [0.94, 0.03, 1.3], undefined, face);
    bake(face);
    if (i < 6) {
      // Só o topo da cabeça: cabelo roxo e curto, igual ao dela.
      const m = k.personParts({
          ...KAI,
          shut: true,
          glow: undefined,
          skin: 0x8b837f,
        }),
        head = k.group(g, [0, 0.1, -0.2]);
      k.put(m.skull, m.face, undefined, undefined, undefined, head);
      k.put(m.wig!, m.hair, undefined, undefined, undefined, head);
      head.rotation.set(-Math.PI / 2, 0, Math.PI);
      k.put(k.ball, linen, [0, 0.0, -0.85], [0.3, 0.15, 0.5], undefined, g);
    }
    const hang = i < 6 ? plate(i + 1, 0.12, g) : undefined;
    hang?.g.position.set(0.2, -0.24, 0.16);
    return { g, hang };
  });
  const own = plate(7, 0.052, c);
  const sleeve = k.mat(0x181b23),
    look = {
      glove: "half" as const,
      sleeve: { mat: sleeve, from: 0.06, wide: 1.05 },
    },
    left = k.arm(look),
    right = k.arm({ ...look, right: true });
  c.add(left.root, right.root);
  const knife = k.group(right.root);
  k.box(
    k.mat(0xb9c4c8),
    [0, -0.012, -0.17],
    [0.003, 0.02, 0.1],
    undefined,
    knife,
  );
  k.box(dark, [0, -0.014, -0.09], [0.014, 0.024, 0.09], undefined, knife);
  return (t, calm) => {
    const lower = ease(t, 4.8, 5.8),
      lean = ease(t, 11.6, 13.4),
      away = ease(t, 14.8, 15.6);
    eye(
      c,
      [
        mix(0, 0.9, lean) - 0.9 * away + breath(t * 0.6, calm),
        1.58 + breath(t, calm) - 0.1 * lean - 0.18 * away,
        0.5 - 1.75 * ease(t, 5.4, 11) - 0.55 * lean + 0.75 * away,
      ],
      0.05 * (1 - lower) - 0.14 * lean * (1 - away),
      mix(-0.14, -0.1, lower) - 0.12 * lean - 0.32 * away,
      calm ? 0 : 0.015 * Math.sin(t * 1.1),
    );
    // A própria placa, riscada em três golpes.
    const cuts = [1.2, 2.2, 3.2],
      swing = Math.max(0, ...cuts.map((a) => hop(t, a - 0.1, 0.5)));
    own.g.position.set(-0.015, 0.0 - 0.55 * lower, -0.3);
    own.g.rotation.set(-0.1, 0.12, 0.04 + 0.03 * Math.sin(t * 1.3));
    own.marks.forEach(
      (m, i) =>
        (m.scale.x = Math.max(0.0001, ease(t, cuts[i], cuts[i] + 0.35))),
    );
    left.curl(0.62, 0.5, 0.75);
    left.place([-0.09, -0.115 - 0.55 * lower, -0.24], 0.75, -0.42, -0.5);
    const n = cuts.filter((a) => t > a - 0.3).length - 1,
      k2 = n < 0 ? 0 : ease(t, cuts[n], cuts[n] + 0.35);
    right.curl(0.85, 0.55, 0.8);
    right.place(
      [
        0.1 + 0.032 * k2 - 0.015 * swing,
        -0.055 - 0.032 * k2 - 0.016 * Math.max(0, n) - 0.7 * ease(t, 3.8, 4.5),
        -0.13,
      ],
      0.42,
      0.52,
      -0.15,
    );
    drawers.forEach(({ g, hang }, i) => {
      const from = i < 6 ? 6.1 + i * 0.8 : 15.6,
        out = ease(t, from, from + (i < 6 ? 0.55 : 1.4));
      g.position.z = -3.3 + (i < 6 ? 0.62 : 0.95) * out;
      if (hang) {
        const age = Math.max(0, t - from - 0.4);
        hang.g.visible = out > 0.3;
        hang.g.rotation.z = calm
          ? 0
          : 0.5 * Math.exp(-age * 0.55) * Math.cos(age * 5.5);
        hang.g.rotation.x = calm ? 0 : 0.1 * Math.sin(t * 1.7 + i);
      }
    });
    const sweep =
        c.position.x +
        1.2 * Math.sin((t - 6) * 1.1) * (1 - lean) * ease(t, 5.8, 6.4),
      f = t > 16.8 && !calm ? (Math.sin(t * 61) > 0 ? 1 : 0.05) : 1;
    ambient.intensity = 0.2;
    light(
      key,
      0xeaf4ff,
      mix(30, 15, ease(t, 6, 11)) * f,
      [c.position.x + 0.3, c.position.y + 0.3, c.position.z + 0.85],
      [mix(sweep, 0, away), mix(1.3, 0.3, away), -3.2],
    );
    light(fill, 0xcfe8f2, 0.16 * (1 - lower), [0.2, 1.85, 0.5]);
    light(rim, 0xff2c1c, 4.5, [-2.4, 2.6, -1]);
    return { black: Math.max(1 - ease(t, 0, 0.7), ease(t, 17.6, 17.8)) };
  };
}

// --------------------------------------------------------------- 06 · A ponte
function bridge(s: Stage): Play {
  const { kit: k, camera: c, ambient, key, fill, rim } = s;
  room(k, 5, 3.1, 2.4, -3, { wall: "#333c3a", floor: "#252b2a", seed: 29 });
  const steel = k.mat(0x4d585b),
    dark = k.mat(0x111516),
    rubber = k.mat(0x16181a),
    rack = k.mat(0xffffff, k.rack("#ffb04a", 5), 0x1c1c1c);
  k.box(steel, [0, 1.5, -2.95], [5, 3, 0.1]);
  for (const x of [-1.9, -1.15, 1.15, 1.9])
    k.box(rack, [x, 1.2, -2.65], [0.68, 2.4, 0.5]);
  // Painel com o cabo principal.
  k.box(dark, [0, 1.45, -2.8], [1.4, 1.5, 0.2]);
  const holes = k.group();
  for (let i = 0; i < 28; i++)
    k.rod(
      i % 5 ? steel : k.glow(0xff5a2a),
      [-0.56 + (i % 7) * 0.187, 1.98 - Math.floor(i / 7) * 0.13, -2.69],
      0.026,
      0.03,
      [Math.PI / 2, 0, 0],
      holes,
    );
  bake(holes);
  k.put(new T.TorusGeometry(0.15, 0.035, 10, 30), steel, [0, 1.28, -2.68]);
  const socket = k.glow(0x9ff4ff);
  k.rod(socket, [0, 1.28, -2.7], 0.12, 0.04, [Math.PI / 2, 0, 0]);
  for (let i = 0; i < 5; i++)
    k.pipe(
      rubber,
      [
        [-0.6 + i * 0.3, 0.8, -2.66],
        [-0.8 + i * 0.36, 0.4, -2.3],
        [-1.6 + i * 0.7, 0.05, -1.8 + (i % 2) * 0.5],
      ],
      0.03,
    );
  // O cabo vai da tomada à mão dela, em um tubo recalculado por quadro.
  const segs = 16,
    ribs = 10,
    cableGeo = new T.CylinderGeometry(0.042, 0.042, 1, ribs, segs, true),
    cable = k.put(cableGeo, rubber);
  cable.frustumCulled = false;
  const plug = k.group();
  k.rod(steel, [0, 0, 0], 0.075, 0.16, [Math.PI / 2, 0, 0], plug);
  k.rod(k.mat(0xc79a4a), [0, 0, -0.1], 0.05, 0.08, [Math.PI / 2, 0, 0], plug);
  const sleeve = k.mat(0x2c2f31),
    arms = [false, true].map((right) => {
      const a = k.arm({
        right,
        tone: 0xb98f7a,
        sleeve: { mat: sleeve, from: 0.26, wide: 1.2 },
      });
      c.add(a.root);
      return a;
    });
  const burst = sparks(k, 130, 8);
  // Corpo dela no chão, visto de cima depois.
  const body = k.person(IRIS, [0.1, 0.13, -0.9]);
  body.root.rotation.set(-Math.PI / 2, 0, 0.35);
  body.root.position.set(0.35, 0.12, 0.35);
  body.reach(0, 0.3, 0.9, 0.5);
  body.reach(1, 0.2, 0.55, 0.9);
  body.legs[0].thigh.rotation.set(-0.35, 0, -0.18);
  body.legs[0].shin.rotation.x = 0.8;
  body.head.rotation.set(-0.1, 0.5, 0.1);
  const cup = k.mat(0x5a5a48);
  for (const x of [-0.085, 0.085])
    k.put(
      k.ball,
      cup,
      [x, 0.0, 0],
      [0.024, 0.042, 0.042],
      undefined,
      body.head,
    );
  k.put(
    new T.TorusGeometry(0.105, 0.01, 6, 24, Math.PI),
    cup,
    [0, 0.03, 0],
    undefined,
    undefined,
    body.head,
  );
  // Lado de dentro: um corredor de telas no escuro, longe da sala.
  const inside = k.group(undefined, [40, 0, 0]),
    screens = Array.from({ length: 3 }, () => k.screen(256, 192)),
    walls: T.Object3D[] = [];
  for (let i = 0; i < 30; i++) {
    const a = ((i % 6) / 6) * Math.PI * 2 + (Math.floor(i / 6) % 2) * 0.52,
      z = -1.6 - Math.floor(i / 6) * 1.9,
      g = k.group(inside, [Math.cos(a) * 1.75, 1.5 + Math.sin(a) * 1.3, z]);
    g.lookAt(
      new T.Vector3(40 + Math.cos(a) * 0.5, 1.5 + Math.sin(a) * 0.35, z + 2.4),
    );
    k.box(dark, [0, 0, -0.06], [1.02, 0.78, 0.12], undefined, g);
    k.box(screens[i % 3].mat, [0, 0, 0.004], [0.94, 0.7, 0.006], undefined, g);
    walls.push(g);
  }
  const last = k.group(inside, [0, 1.5, -11.2]);
  k.box(dark, [0, 0, -0.06], [2.7, 2.05, 0.12], undefined, last);
  k.box(screens[2].mat, [0, 0, 0.004], [2.5, 1.86, 0.006], undefined, last);
  const v = new T.Vector3(),
    path = [0, 1, 2, 3].map(() => new T.Vector3()),
    curve = new T.CatmullRomCurve3(path);
  return (t, calm) => {
    const digital = t >= 7.6;
    if (!digital) {
      const tugs = [0.9, 1.7, 2.6].map((a) => hop(t, a, 0.6)),
        tug = Math.max(...tugs),
        free = ease(t, 3.45, 3.62),
        fall = clamp((t - 3.72) / 0.55) ** 2,
        soul = ease(t, 5.2, 7.5);
      const shake = calm ? 0 : tug * 0.012 * Math.sin(t * 90);
      if (t < 5.15)
        eye(
          c,
          [
            0.08 + shake + 0.5 * fall,
            mix(1.56, 0.17, fall) + breath(t, calm),
            -1.42 + 0.14 * tug + 0.55 * free + 0.5 * fall,
          ],
          0.1 * fall,
          -0.13 - 0.04 * tug + 0.2 * fall,
          (calm ? 0.2 : 1.25) * fall + shake,
        );
      // Morri: a vista sobe e deixa o corpo lá embaixo.
      else {
        body.root.updateMatrixWorld(true);
        body.head.getWorldPosition(v);
        eye(
          c,
          [
            mix(v.x, v.x + 0.12, soul),
            mix(0.72, 2.75, soul),
            mix(v.z + 0.06, v.z + 0.72, soul),
          ],
          (calm ? 0 : 0.35) * soul,
          -1.5,
        );
      }
      body.root.visible = t >= 5.15;
      const hold = 1 - ease(t, 3.72, 3.95);
      arms.forEach((a, i) => {
        const side = i ? 1 : -1;
        a.root.visible = t < 5.15;
        a.curl(mix(0.12, 0.72, hold), undefined, mix(0.1, 0.8, hold));
        a.place(
          fall > 0.2
            ? [side * 0.2 - 0.1, -0.06 - 0.1 * i, -0.42 - 0.1 * i]
            : [
                side * 0.098,
                -0.165 + 0.012 * tug,
                -0.44 - (i ? 0.12 : 0) + 0.05 * tug,
              ],
          fall > 0.2 ? 0.05 : 0.3,
          side * mix(1.1, 0.25, ease(t, 3.72, 3.95)),
          fall > 0.2 ? side * -1.15 : 0,
        );
      });
      c.updateMatrixWorld();
      // Cabo: da tomada (ou solto) até as mãos, e daí para trás dela.
      const grip = v.set(0, -0.205, -0.5).applyMatrix4(c.matrixWorld),
        end: Vec =
          free > 0.02
            ? [
                0.05 + 0.1 * free,
                mix(1.28, 0.1, fall),
                Math.min(grip.z - 0.25, -1.9),
              ]
            : [0, 1.28, -2.6];
      plug.position.set(...end);
      path[0].set(...end);
      path[1].set(
        mix(end[0], grip.x, 0.55),
        (end[1] + grip.y) / 2 - 0.05 * (1 - tug),
        mix(end[2], grip.z, 0.55),
      );
      path[2].copy(grip);
      if (fall > 0.2) path[2].set(0.1, 0.08, -1.3);
      path[3].set(
        path[2].x + 0.35,
        path[2].y - 0.55 * (1 - fall),
        path[2].z + 0.65,
      );
      curve.updateArcLengths();
      const pos = cableGeo.attributes.position;
      for (let j = 0; j <= segs; j++) {
        const q = curve.getPoint(j / segs);
        for (let i = 0; i <= ribs; i++) {
          const a = (i / ribs) * Math.PI * 2;
          pos.setXYZ(
            j * (ribs + 1) + i,
            q.x + Math.cos(a) * 0.036,
            q.y + Math.sin(a) * 0.036,
            q.z,
          );
        }
      }
      pos.needsUpdate = true;
      cableGeo.computeVertexNormals();
      const zap = [1.7, 2.6, 3.5].filter((a) => t >= a).pop() ?? -9;
      burst([0, 1.28, -2.6], t - zap, zap > 3 ? 1.5 : 0.8);
      const arc =
        Math.max(0, 1 - (t - zap) / 0.5) *
        (calm ? 0.5 : 0.6 + 0.4 * Math.sin(t * 80));
      const dead = ease(t, 3.7, 4);
      socket.color.setHex(free > 0.5 ? 0x140a06 : 0x9ff4ff);
      ambient.intensity = 0.32 - 0.16 * dead + 0.14 * soul;
      light(
        key,
        soul > 0 ? 0xbfe4f2 : 0xffe6c4,
        soul > 0 ? 22 + 14 * soul : 22 * (1 - 0.85 * dead),
        [0.3, 2.95, 0.3],
        [0.2, 0, soul > 0 ? -0.6 : -1.6],
      );
      light(fill, 0x8fe6ff, 1.4 * (1 - free) + 26 * arc, [0, 1.3, -2.2]);
      light(rim, 0xff3422, 4 + 3 * dead, [-2, 2.6, 0.4]);
      return {
        black: Math.max(
          1 - ease(t, 0, 0.6),
          0.85 * cutAt(t, 5.15, 0.2),
          ease(t, 7.3, 7.6),
        ),
        flash: calm
          ? 0.25 * hop(t, 3.66, 0.4)
          : clamp(1 - Math.abs(t - 3.75) / 0.13),
      };
    }
    // Dentro da rede.
    const fly = ease(t, 7.6, 18.9);
    burst([0, 0, 0], -1, 0);
    eye(
      c,
      [
        40 + 0.12 * Math.sin(t * 0.6),
        1.5 + 0.08 * Math.sin(t * 0.8),
        0.6 - 11.1 * fly ** 1.25,
      ],
      0,
      0,
      calm ? 0 : 0.32 * Math.sin((t - 7.6) * 0.32),
    );
    const heart = t >= 13,
      tick = Math.floor(t * 14);
    screens.forEach((scr, i) =>
      scr.draw(
        heart
          ? "h" + tick
          : i === 0
            ? "a" + Math.floor(t * 8)
            : i === 1
              ? "b" + (t > 10.4)
              : "c" + Math.floor(t * 2.5),
        (p, w, h) => {
          p.textAlign = "center";
          if (heart) {
            p.strokeStyle = "#ff5a48";
            p.lineWidth = 5;
            wave(p, w, h * 0.42, 58, -(t - 13.6) / 1.1);
            p.fillStyle = "#ff8a78";
            p.font = "bold 44px monospace";
            p.fillText("041", w / 2, h - 22);
          } else if (i === 0) {
            const r = dice(Math.floor(t * 8));
            for (let n = 0; n < 200; n++) {
              p.fillStyle = `rgba(150,230,220,${r() * 0.55})`;
              p.fillRect(r() * w, r() * h, 14 * r(), 2);
            }
          } else if (i === 1) {
            // Porta do elevador e o painel recusando.
            p.strokeStyle = "#ffb04a";
            p.lineWidth = 5;
            p.strokeRect(74, 26, 108, 150);
            p.beginPath();
            p.moveTo(128, 26);
            p.lineTo(128, 176);
            p.stroke();
            p.fillStyle = "#58c9d8";
            p.fillRect(80, 32, 44, 140);
            p.fillRect(132, 32, 44, 140);
            p.fillStyle = "#04090a";
            p.fillRect(28, 74, 200, 48);
            p.fillStyle = t > 10.4 ? "#ff4a38" : "#ffd28a";
            p.font = "bold 36px monospace";
            p.fillText(t > 10.4 ? "NEGADO" : "* * * *", 128, 111);
          } else {
            p.fillStyle = "#7de8dc";
            p.font = "bold 28px monospace";
            p.fillText("ÍRIS", w / 2, 74);
            p.fillText("CANAL ATIVO", w / 2, 112);
            if (Math.floor(t * 2.5) % 2) p.fillRect(w / 2 - 8, 132, 16, 26);
          }
        },
      ),
    );
    ambient.intensity = 0.25;
    light(key, 0x000000, 0, [40, 3, 0], [40, 1, -3]);
    light(fill, heart ? 0xff4a38 : 0x6fe8dc, 3.2, [
      40,
      1.5,
      c.position.z - 1.4,
    ]);
    light(rim, 0x3a66ff, 2, [40, 2.6, c.position.z - 5]);
    return {
      black: Math.max(
        1 - ease(t, 7.65, 8.2),
        0.8 * cutAt(t, 13, 0.08),
        ease(t, 18.65, 18.95),
      ),
    };
  };
}

// ------------------------------------------------------------ 07 · O herdeiro
function heir(s: Stage): Play {
  const { kit: k, camera: c, ambient, key, fill, rim } = s;
  room(k, 4, 3.4, 2, -9.6, { wall: "#2b2f33", floor: "#221f1d", seed: 37 });
  const steel = k.mat(0x474d50),
    dark = k.mat(0x121314),
    gold = k.mat(0xb98a34),
    flesh = k.mat(0x5a2a24),
    rack = k.mat(0xffffff, k.rack("#ffcf6a", 6), 0x1a1a1a);
  const r = dice(77);
  // Chefes de segurança fundidos às paredes, com cabos entrando no peito.
  const bosses = Array.from({ length: 6 }, (_, i) => {
    const x = i % 2 ? 1 : -1,
      z = -0.9 - Math.floor(i / 2) * 1.55;
    k.box(rack, [x * 1.88, 1.35, z + 0.78], [0.3, 2.7, 0.6]);
    k.box(dark, [x * 1.94, 1.35, z], [0.12, 2.7, 0.96]);
    const p = k.person(
      { ...GUARD, scale: 1.14 },
      [x * 1.72, 0.12, z],
      x > 0 ? -Math.PI / 2 : Math.PI / 2,
    );
    p.reach(0, 0.5 + r() * 0.5, 1.1 + r() * 0.4, 0.8);
    p.reach(1, 0.4 + r() * 0.5, 1.0 + r() * 0.5, 0.9);
    p.head.rotation.set(0.5, 0, (r() - 0.5) * 0.7);
    for (let n = 0; n < 6; n++) {
      const y = 0.9 + r() * 0.9,
        zz = z + (r() - 0.5) * 0.36;
      k.pipe(
        n % 2 ? flesh : dark,
        [
          [x * 1.9, y + 0.5, zz + (r() - 0.5) * 0.5],
          [x * (1.36 + r() * 0.1), y + 0.25, zz],
          [x * 1.62, y, z + (r() - 0.5) * 0.2],
        ],
        0.018 + r() * 0.018,
        undefined,
        7,
      );
    }
    const mat = k.glow(0x200604),
      eyes = k.box(
        mat,
        [0, 0.008, 0.115],
        [0.122, 0.03, 0.02],
        undefined,
        p.head,
      );
    eyes.castShadow = false;
    return { p, mat };
  });
  // O Coração: lustre de cabos sobre a cadeira.
  const Z = -7.4;
  k.rod(steel, [0, 0.07, Z], 1.1, 0.14);
  k.rod(dark, [0, 0.17, Z], 0.8, 0.08);
  const glow = k.glow(0xffd27a);
  k.put(k.ball, glow, [0, 3.2, Z], [0.34, 0.2, 0.34]).castShadow = false;
  const cords = k.group();
  for (let i = 0; i < 22; i++) {
    const a = (i / 22) * Math.PI * 2,
      q = 0.9 + r() * 0.9;
    k.pipe(
      i % 3 ? dark : gold,
      [
        [Math.cos(a) * 0.2, 3.1, Z + Math.sin(a) * 0.2],
        [Math.cos(a) * q * 0.6, 2.35 + r() * 0.3, Z + Math.sin(a) * q * 0.6],
        [Math.cos(a) * q, 3.3, Z + Math.sin(a) * q],
      ],
      0.018 + r() * 0.02,
      cords,
      7,
    );
  }
  bake(cords);
  // O lustre não risca sombra no rosto dela.
  for (const o of cords.children) o.castShadow = false;
  const chair = k.group(undefined, [0, 0.2, Z - 0.12]);
  k.box(steel, [0, 0.26, 0], [0.6, 0.5, 0.56], undefined, chair);
  k.box(dark, [0, 1.0, -0.32], [0.62, 1.3, 0.12], undefined, chair);
  for (const x of [-0.36, 0.36])
    k.box(steel, [x, 0.56, 0], [0.1, 0.1, 0.6], undefined, chair);
  bake(chair);
  const girl = k.person({ ...GOWN, glow: undefined }, [0, 0.2, Z + 0.75]);
  const queen = k.person({ ...GOWN, glow: "both", eyes: 0xffc24a }, [
    0,
    0.2,
    Z + 0.02,
  ]);
  queen.sit();
  queen.hips.position.y = 0.58;
  // Cabos que descem e entram nela.
  const drops = Array.from({ length: 7 }, (_, i) => {
    const a = (i / 7) * Math.PI * 2;
    const g = k.group(undefined, [0, 0, 0]);
    k.pipe(
      i % 2 ? dark : gold,
      [
        [Math.cos(a) * 0.5, 1.9, Z + Math.sin(a) * 0.4 - 0.1],
        [Math.cos(a) * 0.36, 1.0, Z + Math.sin(a) * 0.3 - 0.05],
        [Math.cos(a) * 0.085, 0.13, Z + 0.02 + Math.sin(a) * 0.08],
      ],
      0.017,
      g,
      7,
    ).castShadow = false;
    return g;
  });
  const hand = k.arm({
    tone: 0xb98a34,
    metal: true,
    right: true,
    sleeve: { mat: k.mat(0x17181c), from: 0.03, wide: 1.05 },
  });
  c.add(hand.root);
  hand.root.traverse((o) => (o.castShadow = false));
  const keyRing = k.group();
  k.put(
    new T.TorusGeometry(0.02, 0.005, 8, 24),
    k.mat(0xffc850, null, 0x4a3000),
    [0, 0, 0.03],
    undefined,
    [Math.PI / 2, 0, 0],
    keyRing,
  );
  k.box(
    k.mat(0xffc850, null, 0x4a3000),
    [0, 0, -0.025],
    [0.008, 0.006, 0.075],
    undefined,
    keyRing,
  );
  for (const z of [-0.055, -0.04])
    k.box(
      k.mat(0xffc850, null, 0x4a3000),
      [0.011, 0, z],
      [0.017, 0.006, 0.009],
      undefined,
      keyRing,
    );
  const v = new T.Vector3();
  return (t, calm) => {
    const go = ease(t, 0, 7.6),
      kneel = ease(t, 7.4, 8.4),
      take = ease(t, 10.1, 10.9),
      sit = t >= 13.3;
    eye(
      c,
      [
        breath(t * 0.6, calm),
        1.68 -
          0.22 * kneel -
          0.1 * ease(t, 13.4, 15) +
          breath(t, calm) +
          (calm ? 0 : 0.014 * Math.abs(Math.sin(go * 13))),
        mix(1.2, Z + 1.95, go) - 0.35 * ease(t, 13.5, 18.5),
      ],
      (calm ? 0.4 : 1) *
        (0.85 * (ease(t, 0.8, 1.7) - ease(t, 2.4, 3.2)) -
          0.85 * (ease(t, 2.9, 3.7) - ease(t, 4.8, 5.8))),
      -0.03 - 0.04 * kneel + 0.05 * ease(t, 14, 16),
      0,
    );
    // Um a um, os olhos acendem quando ele passa; no fim, todos juntos.
    bosses.forEach(({ p, mat }, i) => {
      const on = Math.max(
        ease(t, 1.3 + i * 0.62, 1.5 + i * 0.62) * (sit ? 0.4 : 1),
        ease(t, 17, 17.2),
      );
      mat.color.setRGB(0.12 + 1.9 * on, 0.02 + 0.13 * on, 0.02 + 0.07 * on);
      p.head.rotation.x = 0.5 - 0.42 * on;
      p.head.rotation.y = 0.35 * on * (i % 2 ? 1 : -1);
      p.torso.scale.z = 1 + 0.04 * Math.sin(t * 1.4 + i);
    });
    // A mão dourada oferece a chave.
    const offer = ease(t, 7.6, 8.8) - ease(t, 11.4, 12.6);
    hand.curl(0.14, 0.1, 0.15);
    hand.place(
      [0.1, -0.62 + 0.46 * offer, -0.5 - 0.1 * offer],
      0.1,
      0.12,
      Math.PI - 0.25,
    );
    girl.root.visible = !sit;
    queen.root.visible = sit;
    girl.reach(
      1,
      0.1 + 0.92 * (ease(t, 9.3, 10.2) - 0.75 * ease(t, 11, 12)),
      0.02,
      0.1 + 0.25 * take,
      0.12,
    );
    girl.reach(0, 0.05, 0.06, 0.1);
    girl.head.rotation.x = 0.35 * (ease(t, 8.8, 9.6) - ease(t, 11.2, 12));
    girl.root.rotation.y = Math.PI * 0.9 * ease(t, 12.3, 13.2);
    c.updateMatrixWorld();
    if (take < 0.5)
      v.set(0.075, -0.118 + 0.46 * (offer - 1), -0.69).applyMatrix4(
        c.matrixWorld,
      );
    else {
      girl.root.updateMatrixWorld(true);
      girl.arms[1].hand.getWorldPosition(v);
      v.y -= 0.03;
      v.z += 0.07;
    }
    keyRing.position.copy(v);
    keyRing.rotation.y = 0.4;
    keyRing.visible = t > 7.4 && !sit;
    const plugIn = ease(t, 14.4, 16.6);
    queen.reach(0, 0.62, 0.12, 0.75);
    queen.reach(1, 0.62, 0.12, 0.75);
    queen.head.rotation.x = 0.55 * (1 - ease(t, 16.7, 17.3));
    drops.forEach((g, i) => {
      g.visible = t > 13.3;
      g.position.y = mix(2.2, 1.22, ease(t, 14.2 + i * 0.12, 15.6 + i * 0.16));
    });
    const lit = ease(t, 16.8, 17.3);
    glow.color.setRGB(1.2 + 0.5 * lit, 0.85 + 0.1 * lit, 0.42 - 0.3 * lit);
    ambient.intensity = 0.24;
    // De longe é um poço de luz sob o lustre; de perto vem de frente, para a
    // franja não riscar sombra no rosto dela.
    light(
      key,
      0xffdc94,
      mix(44, 26, go) - 6 * plugIn,
      [0.5 * go, mix(3, 2.35, go), Z + mix(0.9, 2.5, go)],
      [0, mix(0.7, 1.15, go), Z + 0.35],
    );
    light(fill, 0xffe2b0, 1.9 * (1 - 0.45 * go) + 0.4 * offer, [
      0.3 - 0.5 * Math.sin(c.rotation.y),
      1.9,
      c.position.z - 0.25,
    ]);
    light(rim, 0xff2a16, 9 + 9 * lit, [0, 2.5, mix(-1.4, -4.2, go)]);
    return {
      black: Math.max(
        1 - ease(t, 0, 0.9),
        cutAt(t, 13.3, 0.16),
        ease(t, 19.4, 19.75),
      ),
    };
  };
}

export const sets = [signature, tank, triage, mirror, tags, bridge, heir];
