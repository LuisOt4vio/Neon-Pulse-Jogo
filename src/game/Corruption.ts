import * as T from "three";
import { Forge, type Point } from "./Forge";
import { SLEDGE, sentinelGore, slobber } from "./carcass";
import { REACH, sentinelHands } from "./hands";

// Paleta de ferrugem, graxa e metal queimado: nada de plástico colorido.
const steel = 0x5a5850,
  shell = 0x2f3436,
  iron = 0x1d2022,
  black = 0x060708,
  ivory = 0x8c7f62,
  // Dentes podres: marrom de tabaco e graxa.
  decay = 0x4f3d29,
  // Porcelana suja da máscara do Mímico: nada de casca de ovo limpa.
  porcelain = 0x6a604e,
  gold = 0x6f5629,
  rust = 0x5a2f1b,
  copper = 0x64442d,
  leak = 0x0b0505,
  gore = 0x2a0908;
// Luz doentia presa em cada casco: brasa, âmbar queimado, bile, mofo...
const tints = [0x8f3a26, 0x8a5d2b, 0x766b3c, 0x406b5e, 0x514a66, 0x7a2c37, 0x7d5c2e];
const sides = [-1, 1],
  tau = Math.PI * 2;
type Spin = {
  p: T.Group;
  axis: number;
  speed: number;
  phase: number;
  angle: number;
};
type Sway = {
  p: T.Group;
  x: number;
  y: number;
  z: number;
  speed: number;
  phase: number;
  walk: number;
};
// Pivô na altura dos olhos. Z positivo aponta para o jogador.
export function corruption(k: number) {
  const root = new T.Group(),
    g = new Forge(),
    body = g.part(root);
  const heavy = k === 0 || k === 6,
    dog = k === 1,
    spider = k === 4 || k === 5;
  const tint = tints[k],
    trim = k === 6 ? gold : steel;
  const eyeY = [0.58, -0.25, 0.95, 0.57, 0.02, -0.11, 0.73][k],
    eyeZ = [0.78, 0.88, 0.55, 0.62, 0.68, 0.58, 0.75][k];
  const head = g.part(body, [0, eyeY, eyeZ]),
    jaw = g.part(head),
    iris = g.part(head),
    wheel = g.part(body),
    bezel = g.part(head, [0, 0.105, 0.191]);
  const arms: T.Group[] = [],
    legs: T.Group[] = [],
    shins: T.Group[] = [],
    paws: T.Group[] = [],
    elbows: T.Group[] = [],
    fangs: T.Group[] = [],
    tail = g.part(body, [0, -0.34, -0.85]);
  const spins: Spin[] = [],
    sways: Sway[] = [];
  // Sorteio fixo por monstro: a mesma arcada quebrada em toda partida.
  let seed = (0x9e3779b9 ^ (k * 0x85ebca6b)) >>> 0;
  const rnd = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  const orbit = (
    parent: T.Group,
    at: Point,
    axis: number,
    speed: number,
    phase = 0,
  ) => {
    const p = g.part(parent, at);
    spins.push({ p, axis, speed, phase, angle: phase });
    return p;
  };
  const sway = (
    parent: T.Group,
    at: Point,
    x: number,
    y: number,
    z: number,
    speed: number,
    phase = 0,
    walk = 0,
  ) => {
    const p = g.part(parent, at);
    sways.push({ p, x, y, z, speed, phase, walk });
    return p;
  };
  const spike = (
    p: T.Group,
    a: Point,
    b: Point,
    r: number,
    c = ivory,
    lit = false,
    eye = -1,
  ) => g.rod(p, a, b, r, c, true, lit, eye);
  function eye(
    x: number,
    y: number,
    r: number,
    index: number,
    z = 0.06,
    slant = 0,
  ) {
    const h = dog ? 0.29 : 1;
    g.oval(
      head,
      [x, y, z - 0.042],
      [r * 1.44, r * 1.44 * h, 0.1],
      black,
      false,
      -1,
      slant,
    );
    if (!dog) {
      g.ring(head, [x, y, z], r * 1.22, r * 0.18, trim);
      g.ring(head, [x, y, z + 0.04], r * 0.96, r * 0.055, tint, true);
    }
    g.oval(
      head,
      [x, y, z + 0.038],
      [r * 0.8, r * 0.8 * h, r * 0.42],
      tint,
      true,
      index,
      slant,
    );
    if (k !== 6 && k !== 3 && k !== 4)
      g.oval(
        head,
        [x, y, z + 0.04 + r * 0.38],
        [r * 0.26, r * 0.26 * h, r * 0.09],
        0x9f947c,
        true,
        -1,
        slant,
      );
  }
  // A gengiva e as raízes seguem a mesma curva local em cada maxilar.
  function mouth(w: number, n: number, z = 0) {
    const y = heavy ? -0.226 : dog ? -0.192 : -0.164,
      front = z + (dog ? 0.098 : 0.111);
    const reach = dog ? 0.42 : heavy ? 0.34 : 0.263;
    jaw.position.set(0, y - 0.046, front - reach);

    const line = (lower: boolean, u: number): Point => [
      u * w * 0.936,
      lower ? -0.136 : y,
      (lower ? reach : front) - 0.059 * u * u,
    ];
    for (const lower of [false, true]) {
      const pivot = lower ? jaw : head;
      for (let i = -n; i < n; i++) {
        const a = line(lower, i / n),
          b = line(lower, (i + 1) / n);
        g.rod(pivot, a, b, 0.048, lower ? trim : shell);
      }
      // Arcada irregular: dentes faltando, quebrados, tortos e podres.
      // Nada de sorriso de brinquedo.
      for (let j = -n + 1; j < n - (lower ? 1 : 0); j++) {
        const u = (j + (lower ? 0.5 : 0)) / n;
        const [x, h, d] = line(lower, u);
        const dir = lower ? 1 : -1;
        const roll = rnd(),
          size = rnd(),
          lean = rnd() - 0.5,
          rot = rnd();
        if (roll < 0.14 && Math.abs(j) > 0) continue; // falha na arcada
        const broken = roll > 0.86;
        const length =
          ((lower ? 0.102 : 0.113) +
            (Math.abs(u) > 0.59 ? 0.034 : 0)) *
          (broken ? 0.38 : 0.62 + size * 0.95);
        spike(
          pivot,
          [x, h + 0.018 * dir, d + 0.019],
          [
            x * 0.963 + lean * 0.05,
            h + length * dir,
            d + 0.009 + lean * 0.02,
          ],
          ((0.33 + size * 0.2) * w) / n,
          rot < 0.32 ? decay : ivory,
        );
      }
    }
    // A borda inferior usa a mesma dobradiça que os dentes. O recuo
    // acompanha a curvatura, inclusive nas extremidades da arcada.
    const lining = (lower: boolean) =>
      Array.from({ length: 2 * n + 1 }, (_, i): Point => {
        const [x, h, d] = line(lower, i / n - 1);
        return [x, h, d - 0.082];
      });
    g.lining(head, jaw, lining(false), lining(true));
    g.oval(jaw, [0, -0.183, reach - 0.091], [w * 0.995, 0.074, 0.116], iron);
    for (const s of sides) {
      const x = s * w * 0.936;
      g.rod(jaw, [x, 0, 0], [x, -0.136, reach - 0.059], 0.052, shell);
      g.rod(
        head,
        [x, y, front - 0.059],
        [x, y - 0.046, front - reach],
        0.051,
        iron,
      );
      g.rod(jaw, [x, 0, 0], [x + s * 0.041, 0, 0], 0.067, trim);
    }
  }
  function saw(pivot: T.Group, radius: number, n: number, tooth: number) {
    g.add(
      pivot,
      new T.RingGeometry(radius * 0.82, radius, n * 2).translate(0, 0, 0.005),
      trim,
    );
    g.ring(pivot, [0, 0, 0.02], radius * 0.86, 0.022, tint, true);
    for (let j = 0; j < n; j++) {
      const a = (j * tau) / n,
        x = Math.cos(a),
        y = Math.sin(a);
      const roll = rnd(),
        reach = roll > 0.85 ? 1.06 : 1.1 + rnd() * 0.12;
      if (roll < 0.1) continue; // dente arrancado
      spike(
        pivot,
        [radius * x, radius * y, 0],
        [
          radius * (reach * x - 0.09 * y),
          radius * (reach * y + 0.09 * x),
          0,
        ],
        radius * (0.05 + rnd() * 0.03),
        rnd() < 0.3 ? decay : tooth,
      );
    }
  }
  if (heavy) {
    g.oval(body, [0, 0.19, -0.06], [1, 0.79, 0.62], shell);
    g.add(
      body,
      new T.CylinderGeometry(0.68, 0.42, 0.93, 12).translate(0, -0.27, 0),
      iron,
    );
    for (let i = 0; i < 4; i++)
      g.oval(
        body,
        [0, -0.59 + i * 0.14, 0.19],
        [0.44 + i * 0.06, 0.105, 0.34],
        i % 2 ? iron : shell,
      );
    g.oval(head, [0, -0.06, -0.3], [0.58, 0.61, 0.42], trim);
    g.oval(head, [0, -0.025, -0.23], [0.5, 0.54, 0.38], iron);
    mouth(0.408, 6, 0.117);
    for (const s of sides) {
      g.box(
        head,
        [s * 0.444, -0.083, -0.024],
        [0.145, 0.57, 0.18],
        trim,
        -s * 0.26,
      );
      g.box(
        head,
        [s * 0.448, -0.088, 0.071],
        [0.043, 0.245, 0.02],
        tint,
        -s * 0.26,
        true,
      );
      g.oval(body, [s * 0.99, 0.37, 0], [0.49, 0.49, 0.53], trim);
      g.oval(body, [s * 1.01, 0.38, 0.049], [0.479, 0.41, 0.53], shell);
      for (let i = 0; i < 4; i++)
        spike(
          body,
          [s * (0.8 + i * 0.18), 0.71 - 0.037 * i * i, 0.13],
          [s * (0.78 + i * 0.29), 1.12 - 0.055 * i * i, 0.19],
          0.111,
          trim,
        );
      for (let j = 0; j < 3; j++)
        g.rod(
          body,
          [s * (0.82 + j * 0.18), 0.32, 0.48],
          [s * (0.82 + j * 0.18), 0.32, 0.591],
          0.047,
          steel,
        );
    }
    if (!k) {
      eye(0, 0.105, 0.283, 0, 0.14);
      wheel.position.set(0, 0.57, -0.28);
      saw(wheel, 1.22, 30, tint);
      for (let i = 0; i < 16; i++) {
        const a = (tau * i) / 16,
          x = Math.cos(a),
          y = Math.sin(a);
        g.rod(
          bezel,
          [0.285 * x, 0.285 * y, 0],
          [0.345 * x, 0.345 * y, 0],
          i % 4 === 0 ? 0.022 : 0.011,
          i % 4 === 0 ? tint : steel,
        );
      }
    } else {
      eye(0, 0.19, 0.134, 0, 0.151);
      for (const s of sides)
        for (let j = 0; j < 3; j++)
          eye(
            s * (0.147 + j * 0.098),
            0.017 + j * 0.118,
            0.077,
            1 + j * 2 + Number(s > 0),
            0.149 - 0.042 * j,
          );
      g.ring(body, [0, 0.59, -0.22], 0.864, 0.047, gold);
      for (let j = -5; j <= 5; j++) {
        const a = j * 0.293,
          x = Math.sin(a),
          y = Math.cos(a);
        spike(
          body,
          [x * 0.56, 0.59 + y * 0.56, 0.04],
          [x * 1.28, 0.59 + y * (j % 2 ? 1.1 : 1.36), 0.06],
          0.103,
          gold,
        );
      }
      spike(jaw, [0, -0.19, 0.29], [0, -0.53, 0.22], 0.13, gold);
    }
  } else if (dog) {
    const wedge = new T.BoxGeometry(1.05, 0.82, 1.79),
      pos = wedge.attributes.position;
    for (let i = 0; i < pos.count; i++)
      if (pos.getZ(i) < 0)
        pos.setXYZ(
          i,
          pos.getX(i) * 0.62,
          pos.getY(i) * 0.72 - 0.05,
          pos.getZ(i),
        );
    wedge.computeVertexNormals();
    g.add(body, wedge.translate(0, -0.165, 0), shell);
    body.position.y = -0.37;
    for (let i = 0; i < 6; i++) {
      g.box(
        body,
        [0, -0.098, 0.45 - i * 0.23],
        [1.09 - i * 0.045, 0.795, 0.12],
        iron,
      );
      spike(
        body,
        [0, 0.28, 0.45 - i * 0.23],
        [0, 0.65, 0.23 - i * 0.23],
        0.11,
        steel,
      );
    }
    g.box(head, [0, -0.023, 0.09], [0.78, 0.33, 0.62], iron);
    g.box(head, [0, 0.142, 0.17], [0.56, 0.113, 0.58], steel);
    g.box(head, [0, -0.09, 0.459], [0.53, 0.145, 0.11], black);
    for (const s of sides) {
      eye(0.23 * s, 0.008, 0.174, 0, 0.4, s * 0.33);
      spike(head, [s * 0.32, 0.1, 0], [s * 0.61, 0.731, -0.135], 0.14, steel);
      g.box(
        head,
        [s * 0.29, 0.14, 0.319],
        [0.34, 0.098, 0.215],
        shell,
        0.32 * s,
      );
    }
    for (const s of sides) {
      g.box(
        head,
        [s * 0.15, -0.087, 0.516],
        [0.11, 0.04, 0.016],
        shell,
        s * 0.24,
      );
      g.box(
        head,
        [s * 0.19, -0.084, 0.53],
        [0.04, 0.018, 0.01],
        tint,
        s * 0.24,
        true,
      );
      g.oval(head, [s * 0.42, -0.051, -0.034], [0.155, 0.201, 0.164], steel);
    }
    for (let i = -1; i <= 1; i++)
      g.box(
        head,
        [i * 0.108, 0.161, 0.466],
        [0.051, 0.071, 0.014],
        tint,
        -0.3,
        true,
      );
    mouth(0.322, 5, 0.425);
    for (let i = 0; i < 10; i++) {
      const point = (j: number): Point => [
        j * 0.084,
        j * j * 0.012,
        -j * 0.126,
      ];
      g.rod(tail, point(i), point(i + 1), 0.083 - i * 0.004, steel);
    }
    g.oval(tail, [0.84, 1.2, -1.26], [0.09, 0.13, 0.09], tint, true, 0);
  } else if (!spider) {
    g.oval(body, [0, -0.497, 0], [0.329, 0.172, 0.212], shell);
    g.rod(body, [0, eyeY, 0.09], [0, eyeY, eyeZ - 0.14], 0.116, iron);
    g.rod(body, [0, -0.6, -0.07], [0, eyeY, 0.13], 0.125, steel);
    if (k === 3) {
      g.oval(
        body,
        [-0.326, 0.11, 0.231],
        [0.316, 0.482, 0.16],
        porcelain,
        false,
        -1,
        0.47,
      );
      for (let j = 0; j < 6; j++)
        g.box(
          body,
          [0.361, 0.42 - j * 0.11, 0.322],
          [0.38 - j * 0.036, 0.061, 0.081],
          j === 3 ? tint : shell,
          -0.46,
          j === 3,
        );
    }
    g.rod(body, [-0.75, 0.47, 0], [0.75, 0.47, 0], 0.13, shell);
    for (let j = 0; j < 6; j++) {
      const r = k === 3 ? 0.52 - j * 0.047 : 0.68 - j * 0.065;
      const rib = new T.TorusGeometry(r, 0.044, 5, 21, Math.PI * 1.6)
        .rotateZ(-0.3 * Math.PI)
        .rotateX(Math.PI / 2)
        .scale(1, 0.83, 0.71)
        .translate(0, 0.48 - j * 0.128, 0);
      g.add(body, rib, k === 3 ? shell : steel);
    }
    g.oval(
      head,
      [0, -0.052, -0.166],
      [0.36, 0.44, 0.247],
      k === 3 ? iron : steel,
    );
    if (k === 3) {
      g.add(
        head,
        new T.SphereGeometry(1, 12, 10, 0, Math.PI / 2)
          .scale(0.38, 0.452, 0.27)
          .translate(0, -0.05, -0.16),
        porcelain,
      );
      for (let i = 0; i < 6; i++)
        g.box(
          head,
          [0.075 + i * 0.043, 0.24 - 0.038 * i, 0.027],
          [0.03, 0.198, 0.062],
          i % 2 ? tint : shell,
          -0.46,
          i % 2 === 1,
        );
    } else eye(0, 0.194, 0.091, 2, 0.047);
    for (const s of sides) {
      eye(s * 0.154, 0, s > 0 && k === 3 ? 0.081 : 0.113, +(s > 0));
      g.oval(body, [s * 0.74, 0.46, 0], [0.21, 0.22, 0.22], shell);
      for (let i = 0; i < 3; i++) {
        const path = new T.CatmullRomCurve3([
          new T.Vector3(s * 0.29, 0.38, 0),
          new T.Vector3(s * 0.64, 0.78 + i * 0.07, -0.21),
          new T.Vector3(s * (0.8 + i * 0.11), -0.17 - i * 0.15, 0.07),
          new T.Vector3(s * 0.91, -0.5 - i * 0.18, 0.2),
        ]);
        g.add(
          body,
          new T.TubeGeometry(path, 14, 0.019, 4, false),
          i === 1 ? tint : iron,
        );
      }
    }
    mouth(0.235, 5, 0.104);
  } else if (k === 4) {
    g.oval(body, [0, 0, 0], [0.869, 0.868, 0.71], shell);
    g.oval(head, [0, 0, -0.146], [0.752, 0.752, 0.173], black);
    g.ring(head, [0, 0, -0.14], 0.764, 0.091, steel);
    wheel.position.set(0, 0, 0.734);
    g.ring(wheel, [0, 0, 0], 0.34, 0.035, tint, true);
    g.ring(wheel, [0, 0, 0], 0.274, 0.021, steel);
    g.oval(wheel, [0, 0, 0.015], [0.245, 0.245, 0.067], tint, true, 0);
    g.oval(wheel, [0, 0, 0.081], [0.121, 0.121, 0.022], 0x9b9078, true);
    for (let i = 0; i < 32; i++) {
      const a = (tau * i) / 32,
        x = Math.cos(a),
        y = Math.sin(a),
        r = i % 2 ? 0.518 : 0.411;
      spike(iris, [x * 0.736, y * 0.736, -0.094], [x * r, y * r, 0.029], 0.063);
      if (i % 4 === 0)
        g.box(
          wheel,
          [x * 0.337, y * 0.337, 0.025],
          [0.105, 0.032, 0.024],
          0xb4a988,
          a,
          true,
        );
    }
  } else {
    g.oval(body, [0, 0.024, -0.23], [0.79, 0.56, 0.89], iron);
    g.oval(head, [0, 0, -0.183], [0.518, 0.417, 0.26], steel);
    for (const s of sides) {
      for (let i = 0; i < 3; i++)
        eye(
          s * (0.108 + i * 0.127),
          0.126 - i * 0.082,
          0.091,
          i,
          0.085 - i * 0.037,
        );
      const claw = g.part(head, [s * 0.282, -0.207, 0]);
      fangs.push(claw);
      spike(claw, [0, 0, 0], [s * 0.139, -0.25, 0.237], 0.118, shell);
      spike(claw, [s * 0.139, -0.25, 0.237], [-s * 0.143, -0.483, 0.38], 0.081);
    }
    mouth(0.229, 4, 0.073);

    saw(wheel, 0.272, 15, steel);
    for (let i = 0; i < 3; i++)
      g.rod(
        wheel,
        [0, 0, 0],
        [0.26 * Math.cos((i * tau) / 3), 0.26 * Math.sin((i * tau) / 3), 0],
        0.022,
        shell,
      );
  }

  for (const s of sides) {
    if (spider) {
      for (let j = 0; j < 3; j++) {
        const blade = k === 5 && j === 2,
          p = g.part(body, [s * 0.52, blade ? 0.13 : -0.19, 0.41 - j * 0.37]);
        legs.push(p);
        const knee: Point = [
          s * (0.65 + 0.11 * j),
          blade ? 1.17 : 0.39 + j * 0.24,
          0.12,
        ];
        g.rod(p, [0, 0, 0], knee, 0.126, shell);
        g.rod(
          p,
          [0, 0.08, 0.09],
          [knee[0], knee[1] + 0.08, 0.21],
          0.038,
          steel,
        );
        g.rod(
          p,
          [knee[0], knee[1], 0.02],
          [knee[0], knee[1], 0.22],
          0.145,
          steel,
        );
        if (k === 5) {
          // A curva se estreita da articulação até o gume.
          let prev: Point = knee;
          for (let i = 1; i <= 6; i++) {
            const u = i / 6,
              next: Point = [
                knee[0] + s * (0.44 * Math.sin(u * 2.51) - 0.17 * u),
                knee[1] - (blade ? 1.4 : knee[1] + 1.21) * u * u,
                0.12 + 0.36 * u,
              ];
            const width = 0.119 - 0.013 * i;
            if (i === 6) spike(p, prev, next, width);
            else g.rod(p, prev, next, width, steel);
            // Gume de energia acompanha a curva da foice.
            g.rod(
              p,
              [prev[0], prev[1], prev[2] + 0.09],
              [next[0], next[1], next[2] + 0.09],
              0.021,
              tint,
              false,
              true,
              0,
            );
            if (i < 5)
              spike(
                p,
                prev,
                [prev[0] - s * 0.113, prev[1] - 0.172, prev[2] + 0.04],
                0.048,
                tint,
              );
            prev = next;
          }
          if (s < 0 && j === 0) {
            p.add(wheel);
            wheel.position.set(-0.784, -0.26, 0.51);
            g.rod(p, knee, [-0.784, -0.26, 0.51], 0.074, iron);
            g.rod(p, [-0.784, -0.26, 0.36], [-0.784, -0.26, 0.55], 0.09, steel);
          }
        } else {
          const ankle: Point =
            j === 2
              ? [s * 0.9, -0.58, -0.56]
              : j === 1
                ? [s * 1.04, -0.64, -0.1]
                : [s * 1.01, -0.633, 0.18];
          g.rod(p, knee, ankle, 0.103, steel);
          spike(
            p,
            ankle,
            [ankle[0] - s * 0.158, ankle[1] - 0.618, ankle[2] + 0.25],
            0.098,
            shell,
          );
        }
      }
      continue;
    }
    for (let j = 0; j < (dog ? 2 : 1); j++) {
      const leg = g.part(body, [
        s * (dog ? 0.495 : heavy ? 0.4 : 0.219),
        dog ? -0.08 : -0.555,
        dog ? (j ? -0.673 : 0.535) : 0,
      ]);
      if (dog)
        g.rod(
          body,
          [0, -0.081, leg.position.z],
          [s * 0.505, -0.081, leg.position.z],
          0.145,
          iron,
        );
      legs.push(leg);
      const r = heavy ? 0.209 : dog ? 0.129 : 0.085;
      const knee: Point = [s * 0.195, -0.399, j ? -0.253 : 0.236],
        foot: Point = [s * 0.278, dog ? -0.973 : -0.83, 0.065];
      const shin = g.part(leg, knee),
        ankle = g.part(shin, [
          foot[0] - knee[0],
          foot[1] - knee[1],
          foot[2] - knee[2],
        ]);
      shins.push(shin);
      paws.push(ankle);
      g.rod(leg, [0, 0, 0], knee, r, shell);
      g.rod(shin, [0, 0, 0], ankle.position.toArray(), r * 0.88, steel);
      g.rod(shin, [-r, 0, 0], [r, 0, 0], r * 1.06, iron);
      for (let i = -1; i <= 1; i++)
        spike(
          ankle,
          [i * r * 0.78, 0, 0],
          [i * r, -0.105, 0.32],
          r * 0.53,
          trim,
        );
    }
    if (!dog) {
      const arm = g.part(body, [s * (heavy ? 1.058 : 0.731), 0.364, 0]);
      arms.push(arm);
      const r = heavy ? 0.218 : 0.096;
      const elbow: Point = [s * 0.287, -0.592, 0.016];
      const forearm = g.part(arm, elbow);
      elbows.push(forearm);
      g.rod(arm, [0, 0, 0], elbow, r, iron);
      g.rod(forearm, [-r, 0, 0], [r, 0, 0], r, steel);
      g.rod(forearm, [0, 0, 0], [s * 0.072, -0.518, 0.357], r * 1.21, trim);
      g.rod(
        forearm,
        [s * 0.034, -0.228, 0.164],
        [s * 0.072, -0.518, 0.357],
        r * 1.272,
        shell,
      );
      // O Sentinel tem mãos de verdade (hands.ts).
      for (let i = -1; i <= 1 && k !== 0; i++) {
        const x = s * 0.072 + i * r * 0.78;
        g.rod(
          forearm,
          [x, -0.487, 0.357],
          [x + i * 0.067, -0.656, 0.444],
          r * 0.37,
          trim,
        );
        spike(
          forearm,
          [x + i * 0.067, -0.656, 0.444],
          [x - s * 0.09, -0.835, 0.619],
          r * 0.37,
          trim,
        );
      }
    }
  }
  if (k === 0) {
    // Visor e placa frontal acima do olho único.
    g.box(head, [0, 0.45, 0.06], [0.78, 0.15, 0.16], iron);
    for (const s of sides) {
      g.box(
        head,
        [s * 0.22, 0.452, 0.135],
        [0.34, 0.11, 0.14],
        trim,
        -s * 0.16,
      );
      g.box(
        head,
        [s * 0.205, 0.458, 0.212],
        [0.27, 0.042, 0.03],
        tint,
        -s * 0.16,
        true,
        0,
      );
      g.rod(head, [s * 0.36, 0.43, 0.12], [s * 0.52, 0.58, -0.06], 0.045, trim);
      g.oval(
        head,
        [s * 0.53, 0.6, -0.08],
        [0.055, 0.075, 0.055],
        tint,
        true,
        2,
      );
    }
    g.oval(head, [0, 0.47, 0.14], [0.06, 0.07, 0.04], trim);
    // Reator no peito e grades laterais.
    g.oval(body, [0, -0.08, 0.54], [0.205, 0.205, 0.07], iron);
    g.ring(body, [0, -0.08, 0.585], 0.185, 0.032, steel);
    g.oval(body, [0, -0.08, 0.61], [0.112, 0.112, 0.04], tint, true, 0);
    for (const s of sides) {
      for (let j = 0; j < 3; j++)
        g.box(
          body,
          [s * 0.34, -0.36 + j * 0.07, 0.505 - j * 0.018],
          [0.18, 0.026, 0.05],
          j === 1 ? tint : iron,
          0,
          j === 1,
          1,
        );
      // Escapamentos altos e aros de ombro.
      g.rod(body, [s * 0.7, 0.64, -0.26], [s * 0.82, 1.24, -0.38], 0.09, iron);
      g.add(
        body,
        new T.TorusGeometry(0.105, 0.03, 6, 14)
          .rotateX(Math.PI / 2)
          .translate(s * 0.78, 0.96, -0.325),
        steel,
      );
      g.oval(
        body,
        [s * 0.82, 1.25, -0.38],
        [0.085, 0.045, 0.085],
        tint,
        true,
        1,
      );
      g.ring(body, [s * 1.01, 0.38, 0.59], 0.3, 0.048, trim);
      g.ring(
        body,
        [s * 1.01, 0.38, 0.615],
        0.21,
        0.028,
        tint,
        true,
        Math.PI * 1.35,
        0.35,
        0,
      );
      // Tassets e placas de quadril.
      g.box(body, [s * 0.56, -0.63, 0.1], [0.26, 0.42, 0.17], shell, s * 0.22);
      g.box(
        body,
        [s * 0.585, -0.63, 0.195],
        [0.042, 0.24, 0.022],
        tint,
        s * 0.22,
        true,
        1,
      );
      const idx = s > 0 ? 1 : 0;
      // Pistões visíveis nos braços e joelheiras.
      g.rod(
        elbows[idx],
        [-s * 0.18, -0.1, 0.08],
        [-s * 0.15, -0.5, 0.3],
        0.05,
        steel,
      );
      g.rod(
        arms[idx],
        [s * 0.12, -0.12, 0.14],
        [s * 0.32, -0.54, 0.14],
        0.052,
        steel,
      );
      g.oval(shins[idx], [0, 0.02, 0.1], [0.235, 0.22, 0.22], trim);
      g.box(
        shins[idx],
        [s * 0.14, 0.02, 0.16],
        [0.05, 0.18, 0.05],
        tint,
        0,
        true,
        2,
      );
    }
    // Cabos do dorso até o eixo da serra.
    g.cable(
      body,
      [
        [0.5, 0.82, -0.3],
        [0.78, 0.62, -0.52],
        [0.46, 0.34, -0.68],
      ],
      0.036,
      iron,
    );
    g.cable(
      body,
      [
        [-0.5, 0.82, -0.3],
        [-0.78, 0.62, -0.52],
        [-0.46, 0.34, -0.68],
      ],
      0.036,
      iron,
    );
    g.cable(
      body,
      [
        [-0.36, 0.7, -0.4],
        [-0.62, 0.4, -0.7],
        [-0.2, 0.1, -0.78],
      ],
      0.019,
      tint,
      true,
      0,
    );
    for (let i = 0; i < 4; i++)
      g.ring(
        bezel,
        [0, 0, 0.012],
        0.372,
        0.02,
        tint,
        true,
        Math.PI * 0.34,
        (i * tau) / 4 + 0.24,
        0,
      );
  } else if (k === 1) {
    // Coleira de contenção ao redor do pescoço.
    g.ring(body, [0, -0.25, 0.76], 0.46, 0.07, iron);
    g.ring(body, [0, -0.25, 0.8], 0.42, 0.026, tint, true, tau, 0, 1);
    for (let i = 0; i < 8; i++) {
      const a = (i * tau) / 8;
      g.rod(
        body,
        [Math.cos(a) * 0.45, -0.25 + Math.sin(a) * 0.45, 0.74],
        [Math.cos(a) * 0.51, -0.25 + Math.sin(a) * 0.51, 0.74],
        0.026,
        steel,
      );
    }
    // Nervura e cabo expostos ao longo da coluna.
    g.cable(
      body,
      [
        [0, 0.26, 0.55],
        [0, 0.27, 0.15],
        [0, 0.22, -0.25],
        [0, 0.12, -0.62],
        [0, 0.02, -0.86],
      ],
      0.052,
      iron,
    );
    g.cable(
      body,
      [
        [-0.12, 0.24, 0.5],
        [-0.13, 0.24, 0.1],
        [-0.11, 0.19, -0.3],
        [-0.08, 0.1, -0.66],
        [-0.05, 0.02, -0.88],
      ],
      0.024,
      tint,
      true,
      0,
    );
    g.cable(
      body,
      [
        [0.12, 0.24, 0.5],
        [0.13, 0.24, 0.1],
        [0.11, 0.19, -0.3],
        [0.08, 0.1, -0.66],
        [0.05, 0.02, -0.88],
      ],
      0.026,
      steel,
    );
    for (const s of sides) {
      // Ombreiras, pods traseiros e entradas laterais.
      g.oval(body, [s * 0.58, 0.02, 0.46], [0.18, 0.26, 0.28], shell);
      g.box(body, [s * 0.71, 0.03, 0.43], [0.06, 0.2, 0.22], trim, -s * 0.2);
      g.box(
        body,
        [s * 0.735, 0.03, 0.555],
        [0.025, 0.15, 0.03],
        tint,
        -s * 0.2,
        true,
        1,
      );
      g.oval(body, [s * 0.47, 0.02, -0.62], [0.22, 0.24, 0.36], iron);
      g.oval(body, [s * 0.48, 0.02, -0.9], [0.12, 0.13, 0.06], tint, true, 2);
      g.ring(body, [s * 0.48, 0.02, -0.87], 0.17, 0.032, steel);
      g.box(
        body,
        [s * 0.33, 0.02, -0.25],
        [0.03, 0.05, 0.36],
        tint,
        0,
        true,
        2,
      );
      g.box(body, [s * 0.325, -0.02, -0.25], [0.036, 0.09, 0.42], iron);
      // Antenas atrás das orelhas.
      g.rod(
        head,
        [s * 0.55, 0.62, -0.11],
        [s * 0.72, 1.02, -0.34],
        0.028,
        iron,
      );
      g.oval(
        head,
        [s * 0.725, 1.04, -0.35],
        [0.052, 0.068, 0.052],
        tint,
        true,
        3,
      );
      // Presas superiores e inferiores mais longas.
      spike(
        head,
        [s * 0.23, -0.17, 0.4],
        [s * 0.25, -0.46, 0.46],
        0.055,
        ivory,
      );
      spike(
        jaw,
        [s * 0.21, -0.08, 0.16],
        [s * 0.26, -0.38, 0.42],
        0.055,
        ivory,
      );
      // Juntas esféricas e placas nas quatro patas.
      for (let j = 0; j < 2; j++) {
        const li = (s > 0 ? 2 : 0) + j;
        g.oval(shins[li], [0, 0, 0], [0.165, 0.165, 0.165], trim);
        g.oval(shins[li], [0, 0, 0.13], [0.07, 0.07, 0.05], tint, true, j);
        g.oval(legs[li], [s * 0.11, -0.2, 0.02], [0.09, 0.22, 0.12], shell);
      }
    }
  } else if (k === 2) {
    // Núcleo pulsante dentro da caixa torácica.
    g.oval(body, [0, 0.12, 0.17], [0.18, 0.22, 0.14], iron);
    g.ring(body, [0, 0.12, 0.29], 0.17, 0.036, steel);
    g.ring(
      body,
      [0, 0.12, 0.315],
      0.125,
      0.022,
      tint,
      true,
      Math.PI * 1.5,
      0.6,
      0,
    );
    g.oval(body, [0, 0.12, 0.32], [0.095, 0.125, 0.045], tint, true, 0);
    // Gorjal e coroa de torres nas costas.
    g.ring(body, [0, 0.57, 0.13], 0.48, 0.052, iron);
    g.ring(
      body,
      [0, 0.585, 0.165],
      0.43,
      0.024,
      tint,
      true,
      Math.PI * 1.55,
      0.2,
      1,
    );
    for (const s of sides) {
      g.rod(body, [s * 0.4, 0.5, -0.16], [s * 0.56, 1.02, -0.32], 0.06, steel);
      g.rod(body, [s * 0.56, 1.02, -0.32], [s * 0.64, 1.5, -0.22], 0.036, iron);
      g.oval(
        body,
        [s * 0.645, 1.53, -0.21],
        [0.045, 0.085, 0.045],
        tint,
        true,
        2,
      );
      g.oval(body, [s * 0.51, 0.88, -0.27], [0.1, 0.14, 0.1], shell);
      g.rod(body, [s * 0.2, 0.55, -0.3], [s * 0.28, 1.12, -0.42], 0.045, trim);
      g.oval(
        body,
        [s * 0.285, 1.15, -0.43],
        [0.038, 0.08, 0.038],
        tint,
        true,
        3,
      );
      // Ombreiras em camadas.
      g.oval(body, [s * 0.82, 0.56, 0.02], [0.25, 0.15, 0.29], shell);
      g.box(
        body,
        [s * 0.84, 0.655, 0.05],
        [0.24, 0.034, 0.2],
        tint,
        -s * 0.2,
        true,
        0,
      );
      g.box(body, [s * 0.83, 0.69, 0.03], [0.28, 0.055, 0.24], trim, -s * 0.2);
      const ai = s > 0 ? 1 : 0;
      // Braços: placas, lâminas de antebraço e veios.
      g.oval(arms[ai], [s * 0.12, -0.31, 0.05], [0.16, 0.27, 0.19], shell);
      g.box(
        arms[ai],
        [s * 0.195, -0.31, 0.14],
        [0.032, 0.22, 0.035],
        tint,
        s * 0.25,
        true,
        1,
      );
      g.oval(elbows[ai], [0, -0.025, 0], [0.145, 0.145, 0.145], trim);
      spike(
        elbows[ai],
        [s * 0.1, -0.34, 0.2],
        [s * 0.19, -0.94, 0.28],
        0.06,
        steel,
      );
      g.rod(
        elbows[ai],
        [s * 0.145, -0.38, 0.245],
        [s * 0.21, -0.9, 0.3],
        0.018,
        tint,
        false,
        true,
        2,
      );
      // Pernas: coxa, joelho e canela.
      g.oval(legs[ai], [s * 0.08, -0.22, 0.06], [0.12, 0.25, 0.15], shell);
      g.box(
        legs[ai],
        [s * 0.15, -0.23, 0.135],
        [0.03, 0.2, 0.03],
        tint,
        s * 0.2,
        true,
        3,
      );
      g.oval(shins[ai], [0, 0.01, 0.07], [0.14, 0.15, 0.15], trim);
      g.box(shins[ai], [0, -0.28, 0.135], [0.12, 0.3, 0.05], iron, 0.12);
    }
    // Auréola atrás da cabeça, com anéis concêntricos giratórios.
    const halo = orbit(body, [0, 0.95, -0.12], 2, -0.5);
    g.ring(halo, [0, 0, 0], 0.64, 0.034, steel);
    g.ring(
      halo,
      [0, 0, 0.015],
      0.55,
      0.024,
      tint,
      true,
      Math.PI * 0.72,
      0.35,
      0,
    );
    g.ring(
      halo,
      [0, 0, 0.015],
      0.55,
      0.024,
      tint,
      true,
      Math.PI * 0.46,
      2.28,
      0,
    );
    for (let i = 0; i < 4; i++) {
      const a = (i * tau) / 4 + 0.2;
      g.oval(
        halo,
        [Math.cos(a) * 0.64, Math.sin(a) * 0.64, 0],
        [0.05, 0.08, 0.04],
        trim,
      );
    }
    const halo2 = orbit(body, [0, 0.95, -0.05], 2, 0.7, 1.1);
    g.ring(halo2, [0, 0, 0], 0.73, 0.02, iron, false, Math.PI * 0.42, 0);
    g.ring(
      halo2,
      [0, 0, 0.012],
      0.73,
      0.014,
      tint,
      true,
      Math.PI * 0.21,
      3.6,
      1,
    );
  } else if (k === 3) {
    // Terceiro olho / fenda vertical na máscara.
    g.oval(head, [0, 0.27, 0.06], [0.1, 0.19, 0.055], black);
    g.oval(head, [0, 0.27, 0.105], [0.04, 0.125, 0.026], tint, true, 0);
    g.ring(
      head,
      [0, 0.27, 0.085],
      0.105,
      0.02,
      steel,
      false,
      Math.PI * 1.6,
      0.3,
    );
    // Cacos de máscara assimétricos.
    spike(head, [0.23, 0.35, -0.02], [0.43, 0.64, -0.1], 0.052, ivory);
    spike(head, [-0.2, 0.38, -0.04], [-0.31, 0.57, -0.12], 0.04, ivory);
    spike(head, [0.4, 0.05, -0.1], [0.62, 0.2, -0.26], 0.04, steel);
    spike(head, [-0.42, -0.08, -0.08], [-0.58, -0.3, -0.24], 0.045, steel);
    // Cabelos de cabos pendentes que balançam.
    const hair = sway(
      head,
      [0, 0.16, -0.18],
      0.035,
      0.06,
      0.035,
      1.6,
      0.4,
      0.04,
    );
    for (const s of sides) {
      for (let j = 0; j < 3; j++) {
        const x = s * (0.12 + j * 0.12);
        g.cable(
          hair,
          [
            [0, 0.1, 0],
            [x * 0.7, -0.12, -0.06 - j * 0.03],
            [x, -0.42 - j * 0.08, -0.1],
            [x * 1.15, -0.76 - j * 0.1, -0.14 + j * 0.05],
          ],
          0.034 - j * 0.004,
          j === 1 ? tint : iron,
          j === 1,
          j === 1 ? 1 : -1,
          10,
        );
        g.oval(
          hair,
          [x * 1.15, -0.77 - j * 0.1, -0.14 + j * 0.05],
          [0.036, 0.06, 0.036],
          tint,
          true,
          2,
        );
      }
    }
    // Aro quebrado atrás da máscara.
    const halo = orbit(head, [0, 0.08, -0.1], 2, 0.65);
    g.ring(halo, [0, 0, 0], 0.58, 0.032, steel, false, Math.PI * 0.82, 0.2);
    g.ring(halo, [0, 0, 0], 0.58, 0.032, steel, false, Math.PI * 0.34, 2.3);
    g.ring(
      halo,
      [0, 0, 0.015],
      0.52,
      0.022,
      tint,
      true,
      Math.PI * 0.46,
      1.15,
      0,
    );
    g.ring(
      halo,
      [0, 0, 0.015],
      0.52,
      0.022,
      tint,
      true,
      Math.PI * 0.22,
      3.8,
      1,
    );
    for (const s of sides) {
      // Luzes no lado exposto do corpo.
      for (let j = 0; j < 3; j++)
        g.oval(
          body,
          [s > 0 ? 0.48 - j * 0.02 : -0.46, 0.36 - j * 0.18, 0.36],
          [0.036, 0.046, 0.03],
          tint,
          true,
          j,
        );
      // Ombreira assimétrica.
      const big = s < 0;
      g.oval(
        body,
        [s * (big ? 0.8 : 0.76), big ? 0.55 : 0.5, 0],
        [big ? 0.27 : 0.18, big ? 0.22 : 0.15, big ? 0.3 : 0.2],
        big ? shell : trim,
      );
      g.box(
        body,
        [s * (big ? 0.83 : 0.78), big ? 0.66 : 0.58, 0.06],
        [big ? 0.28 : 0.16, 0.04, big ? 0.22 : 0.14],
        tint,
        -s * 0.2,
        true,
        big ? 0 : 2,
      );
      if (big) {
        spike(
          body,
          [s * 0.86, 0.68, -0.04],
          [s * 1.02, 1.08, -0.2],
          0.065,
          shell,
        );
        spike(
          body,
          [s * 0.92, 0.56, 0.04],
          [s * 1.24, 0.72, 0.02],
          0.055,
          steel,
        );
      }
      const ai = s > 0 ? 1 : 0;
      // Lâminas longas nos antebraços com fio emissivo.
      g.oval(elbows[ai], [0, -0.03, 0], [0.14, 0.14, 0.14], trim);
      spike(
        elbows[ai],
        [s * 0.1, -0.34, 0.22],
        [s * (s > 0 ? 0.22 : 0.18), s > 0 ? -0.98 : -1.06, 0.44],
        0.065,
        steel,
      );
      g.rod(
        elbows[ai],
        [s * 0.145, -0.38, 0.26],
        [s * (s > 0 ? 0.225 : 0.185), s > 0 ? -0.94 : -1.01, 0.46],
        0.017,
        tint,
        false,
        true,
        1,
      );
      g.oval(shins[ai], [0, 0.01, 0.07], [0.135, 0.145, 0.145], trim);
      g.rod(
        shins[ai],
        [0, -0.05, 0.15],
        [0, -0.53, 0.12],
        0.022,
        tint,
        false,
        true,
        2,
      );
      // Tiras pendentes e farrapos na cintura.
      g.box(
        body,
        [s * 0.16, -0.69, 0.23],
        [0.1, s > 0 ? 0.36 : 0.5, 0.045],
        s > 0 ? shell : iron,
        s * 0.08,
      );
    }
    g.box(body, [0, -0.74, 0.25], [0.2, 0.42, 0.05], iron, 0.03);
    g.box(body, [0, -0.76, 0.285], [0.034, 0.2, 0.02], tint, 0.03, true, 2);
  } else if (k === 4) {
    // Esfera armilar: dois anéis orbitais inclinados.
    const haloA = orbit(body, [0, 0, 0], 1, 0.55);
    g.add(
      haloA,
      new T.TorusGeometry(1.14, 0.042, 6, 44).rotateX(1.02).rotateZ(0.25),
      steel,
    );
    g.add(
      haloA,
      new T.TorusGeometry(1.15, 0.026, 6, 16, Math.PI * 0.46)
        .rotateZ(0.4)
        .rotateX(1.02)
        .rotateZ(0.25),
      tint,
      true,
      0,
    );
    g.add(
      haloA,
      new T.TorusGeometry(1.15, 0.026, 6, 14, Math.PI * 0.3)
        .rotateZ(3.7)
        .rotateX(1.02)
        .rotateZ(0.25),
      tint,
      true,
      1,
    );
    for (let i = 0; i < 4; i++) {
      const a = (i * tau) / 4 + 0.6;
      g.add(
        haloA,
        new T.SphereGeometry(1, 10, 7)
          .scale(0.07, 0.11, 0.07)
          .rotateX(1.02)
          .rotateZ(0.25)
          .translate(Math.cos(a) * 1.14, Math.sin(a) * 1.14, 0),
        trim,
      );
    }
    const haloB = orbit(body, [0, 0, 0], 2, -0.38, 0.8);
    g.add(
      haloB,
      new T.TorusGeometry(0.99, 0.034, 6, 36).rotateX(-0.82).rotateY(0.5),
      iron,
    );
    g.add(
      haloB,
      new T.TorusGeometry(1, 0.022, 6, 14, Math.PI * 0.4)
        .rotateZ(1.9)
        .rotateX(-0.82)
        .rotateY(0.5),
      tint,
      true,
      2,
    );
    // Cinto equatorial e meridianos com arcos de luz.
    g.add(
      body,
      new T.TorusGeometry(0.882, 0.05, 6, 44)
        .rotateX(Math.PI / 2)
        .scale(1, 1, 0.82),
      shell,
    );
    g.ring(body, [0, 0, 0], 0.9, 0.036, steel, false, Math.PI * 0.66, 0.35);
    g.ring(body, [0, 0, 0], 0.9, 0.036, steel, false, Math.PI * 0.66, 3.49);
    g.ring(body, [0, 0, 0.018], 0.9, 0.022, tint, true, Math.PI * 0.34, 1.5, 0);
    g.ring(body, [0, 0, 0.018], 0.9, 0.022, tint, true, Math.PI * 0.28, 4.7, 1);
    // Lentes satélites ao redor do aro.
    for (let i = 0; i < 6; i++) {
      const a = (i * tau) / 6 + 0.26,
        c = Math.cos(a),
        s2 = Math.sin(a);
      g.oval(body, [c * 0.79, s2 * 0.79, 0.27], [0.12, 0.12, 0.075], black);
      g.ring(body, [c * 0.79, s2 * 0.79, 0.33], 0.082, 0.022, trim);
      g.oval(
        body,
        [c * 0.79, s2 * 0.79, 0.345],
        [0.052, 0.052, 0.035],
        tint,
        true,
        i,
      );
    }
    // Retícula giratória em volta da lente principal.
    bezel.position.set(0, 0, 0.15);
    g.ring(bezel, [0, 0, 0], 0.8, 0.028, tint, true, Math.PI * 0.62, 0.15, 2);
    g.ring(bezel, [0, 0, 0.005], 0.8, 0.028, tint, true, Math.PI * 0.4, 2.2, 3);
    g.ring(bezel, [0, 0, 0.005], 0.74, 0.02, steel, false, Math.PI * 0.7, 1.2);
    // Juntas, veios e garras das seis pernas.
    for (let i = 0; i < legs.length; i++) {
      const p = legs[i],
        s2 = i < 3 ? -1 : 1,
        j = i % 3;
      const kx = s2 * (0.65 + 0.11 * j),
        ky = 0.39 + j * 0.24;
      const ankle: Point =
        j === 2
          ? [s2 * 0.9, -0.58, -0.56]
          : j === 1
            ? [s2 * 1.04, -0.64, -0.1]
            : [s2 * 1.01, -0.633, 0.18];
      g.oval(p, [kx, ky, 0.12], [0.215, 0.215, 0.215], shell);
      g.ring(p, [kx, ky, 0.12], 0.185, 0.03, trim, false, tau, 0);
      g.rod(
        p,
        [kx, ky, 0.2],
        [ankle[0], ankle[1], ankle[2] + 0.08],
        0.028,
        tint,
        false,
        true,
        0,
      );
      g.oval(p, ankle, [0.145, 0.145, 0.145], trim);
      g.oval(p, [kx, ky, 0.25], [0.095, 0.095, 0.06], tint, true, 1);
    }
  } else if (k === 5) {
    // Armadura dorsal em placas e espinhos.
    g.oval(body, [0, 0.5, -0.04], [0.46, 0.2, 0.3], shell);
    g.oval(body, [0, 0.54, -0.34], [0.5, 0.22, 0.32], shell);
    g.oval(body, [0, 0.46, -0.66], [0.38, 0.18, 0.26], iron);
    g.box(body, [0, 0.62, -0.16], [0.07, 0.16, 0.44], steel);
    for (let j = 0; j < 3; j++) {
      const z = 0.06 - j * 0.28;
      spike(
        body,
        [0, 0.64, z],
        [0, 0.94 - j * 0.06, z - 0.14 - j * 0.04],
        0.075 - j * 0.008,
        ivory,
      );
      g.oval(body, [0, 0.63, z], [0.09, 0.07, 0.09], tint, true, j);
    }
    // Abdômen segmentado atrás do corpo.
    for (let j = 0; j < 3; j++) {
      const r = 0.4 - j * 0.08;
      g.oval(
        body,
        [0, 0.02, -1.02 - j * 0.16],
        [r, r * 0.8, 0.22],
        j % 2 ? iron : shell,
      );
      g.ring(
        body,
        [0, 0.02, -1.13 - j * 0.16],
        r * 0.92,
        0.035,
        j === 1 ? tint : steel,
        j === 1,
        Math.PI * 1.5,
        0.8,
        j,
      );
    }
    for (const s of sides) {
      // Soquetes das pernas e cabos.
      for (let j = 0; j < 3; j++) {
        const z = 0.41 - j * 0.37;
        g.oval(
          body,
          [s * 0.52, -0.16 + j * 0.03, z],
          [0.17, 0.17, 0.15],
          steel,
        );
        g.ring(
          body,
          [s * 0.53, -0.16 + j * 0.03, z + 0.02],
          0.13,
          0.028,
          j === 1 ? tint : trim,
          j === 1,
          tau,
          0,
          j,
        );
        g.cable(
          body,
          [
            [s * 0.36, 0.34, z * 0.5],
            [s * 0.63, 0.16, z * 0.7],
            [s * 0.55, -0.08, z],
          ],
          0.04,
          iron,
          false,
          -1,
          8,
        );
      }
      // Chifres laterais e mandíbulas na cabeça.
      spike(
        head,
        [s * 0.3, 0.13, -0.06],
        [s * 0.56, 0.52, -0.28],
        0.065,
        shell,
      );
      g.rod(
        head,
        [s * 0.34, 0.19, -0.1],
        [s * 0.55, 0.49, -0.28],
        0.024,
        tint,
        false,
        true,
        1,
      );
      g.box(head, [s * 0.37, -0.08, 0.02], [0.12, 0.28, 0.2], shell, s * 0.24);
      g.box(
        head,
        [s * 0.42, -0.06, 0.11],
        [0.032, 0.2, 0.035],
        tint,
        s * 0.24,
        true,
        2,
      );
    }
    // Visor em arco acima dos seis olhos.
    g.box(head, [0, 0.285, 0.04], [0.72, 0.11, 0.2], iron);
    for (const s of sides)
      g.box(
        head,
        [s * 0.18, 0.29, 0.145],
        [0.3, 0.038, 0.035],
        tint,
        -s * 0.1,
        true,
        0,
      );
    g.oval(head, [0, 0.295, 0.15], [0.06, 0.07, 0.04], trim);
    // Ferrão de escorpião articulado na cauda.
    const t0: Point = [0, 0, 0],
      t1: Point = [0, 0.28, -0.42],
      t2: Point = [0, 0.74, -0.62],
      t3: Point = [0, 1.16, -0.4],
      t4: Point = [0, 1.36, 0];
    const chain: [Point, Point, number][] = [
      [t0, t1, 0.15],
      [t1, t2, 0.13],
      [t2, t3, 0.11],
      [t3, t4, 0.085],
    ];
    for (const [a, b, r] of chain) g.rod(tail, a, b, r, steel);
    for (const pt of [t1, t2, t3, t4]) {
      g.oval(tail, pt, [0.17, 0.17, 0.17], shell);
      g.oval(
        tail,
        [pt[0], pt[1], pt[2] + 0.13],
        [0.055, 0.055, 0.045],
        tint,
        true,
        1,
      );
    }
    spike(tail, t4, [0, 1.24, 0.3], 0.085, steel);
    g.rod(tail, [0, 1.34, 0.04], [0, 1.25, 0.27], 0.02, tint, false, true, 0);
    // Juntas e veios em todas as pernas.
    for (let i = 0; i < 6; i++) {
      const p = legs[i],
        side = i < 3 ? -1 : 1,
        j = i % 3;
      const kx = side * (0.65 + 0.11 * j),
        ky = j === 2 ? 1.17 : 0.39 + j * 0.24;
      g.oval(
        p,
        [kx, ky, 0.12],
        [j === 2 ? 0.25 : 0.21, j === 2 ? 0.25 : 0.21, 0.22],
        shell,
      );
      g.ring(
        p,
        [kx, ky, 0.12],
        j === 2 ? 0.21 : 0.175,
        0.032,
        j === 2 ? gold : trim,
        false,
        tau,
        0,
      );
      g.oval(p, [kx, ky, 0.25], [0.1, 0.1, 0.065], tint, true, j);
    }
    // Serra auxiliar no flanco direito.
    const aux = orbit(body, [0.86, 0.22, -0.16], 2, -9, 0.6);
    saw(aux, 0.3, 14, steel);
    g.ring(aux, [0, 0, 0.045], 0.13, 0.03, tint, true, Math.PI * 1.4, 0.5, 2);
    g.oval(aux, [0, 0, 0.04], [0.09, 0.09, 0.045], tint, true, 0);
    g.rod(body, [0.66, 0.14, -0.16], [0.86, 0.22, -0.16], 0.075, iron);
  } else if (k === 6) {
    // Sigilo na testa.
    g.oval(head, [0, 0.45, 0.02], [0.12, 0.14, 0.045], iron);
    g.ring(head, [0, 0.45, 0.06], 0.105, 0.026, gold);
    g.oval(head, [0, 0.45, 0.08], [0.052, 0.072, 0.03], tint, true, 0);
    // Núcleo dourado no peito.
    g.oval(body, [0, -0.06, 0.53], [0.25, 0.25, 0.08], iron);
    g.ring(body, [0, -0.06, 0.585], 0.215, 0.036, gold);
    g.ring(
      body,
      [0, -0.06, 0.605],
      0.15,
      0.022,
      tint,
      true,
      Math.PI * 1.5,
      0.7,
      0,
    );
    g.oval(body, [0, -0.06, 0.615], [0.11, 0.11, 0.042], tint, true, 0);
    for (const s of sides) {
      // Placas peitorais e ombreiras em camadas.
      g.box(body, [s * 0.4, -0.16, 0.36], [0.2, 0.44, 0.14], shell, s * 0.18);
      g.box(
        body,
        [s * 0.42, -0.12, 0.445],
        [0.035, 0.3, 0.025],
        gold,
        s * 0.18,
      );
      g.rod(body, [s * 0.16, 0.05, 0.48], [s * 0.22, -0.55, 0.36], 0.032, gold);
      g.oval(body, [s * 0.94, 0.78, 0.02], [0.34, 0.2, 0.42], shell);
      g.box(body, [s * 0.94, 0.93, 0.03], [0.44, 0.07, 0.32], gold, s * 0.14);
      g.box(
        body,
        [s * 0.94, 0.975, 0.045],
        [0.28, 0.036, 0.2],
        tint,
        s * 0.14,
        true,
        2,
      );
      g.ring(body, [s * 1.01, 0.38, 0.59], 0.31, 0.05, gold);
      g.ring(
        body,
        [s * 1.01, 0.38, 0.615],
        0.215,
        0.028,
        tint,
        true,
        Math.PI * 1.4,
        0.3,
        0,
      );
      // Túnicas, presas laterais e cabos do manto.
      g.box(body, [s * 0.46, -0.74, 0.2], [0.28, 0.4, 0.08], shell, s * 0.16);
      g.box(body, [s * 0.47, -0.72, 0.25], [0.045, 0.34, 0.03], gold, s * 0.16);
      spike(jaw, [s * 0.33, -0.07, 0.1], [s * 0.5, -0.38, 0.3], 0.065, gold);
      g.cable(
        body,
        [
          [s * 0.58, -0.18, -0.32],
          [s * 0.9, -0.58, -0.46],
          [s * 0.64, -0.98, -0.4],
        ],
        0.042,
        iron,
      );
      g.cable(
        body,
        [
          [s * 0.5, -0.08, -0.42],
          [s * 0.72, -0.5, -0.62],
          [s * 0.5, -0.86, -0.56],
        ],
        0.02,
        tint,
        true,
        3,
      );
      const ai = s > 0 ? 1 : 0;
      g.oval(shins[ai], [0, 0.02, 0.1], [0.21, 0.2, 0.19], gold);
      g.rod(
        elbows[ai],
        [-s * 0.19, -0.08, 0.08],
        [-s * 0.15, -0.5, 0.33],
        0.05,
        gold,
      );
    }
    // Placa central da cintura.
    g.box(body, [0, -0.76, 0.3], [0.34, 0.46, 0.09], iron);
    g.box(body, [0, -0.64, 0.35], [0.38, 0.075, 0.05], gold);
    g.box(body, [0, -0.9, 0.35], [0.38, 0.075, 0.05], gold);
    g.box(body, [0, -0.76, 0.355], [0.05, 0.19, 0.03], tint, 0, true, 4);
    // Auréola atrás da coroa com gemas orbitando.
    const halo = orbit(body, [0, 1.02, -0.36], 2, 0.34);
    g.ring(halo, [0, 0, 0], 1.04, 0.05, gold);
    g.ring(halo, [0, 0, 0.03], 0.91, 0.026, tint, true, Math.PI * 0.72, 0.4, 0);
    g.ring(halo, [0, 0, 0.03], 0.91, 0.026, tint, true, Math.PI * 0.55, 2.4, 0);
    for (let i = 0; i < 6; i++) {
      const a = (i * tau) / 6 + 0.3;
      g.oval(
        halo,
        [Math.cos(a) * 1.04, Math.sin(a) * 1.04, 0.02],
        [0.07, 0.13, 0.045],
        tint,
        true,
        i,
        a,
      );
      g.ring(
        halo,
        [Math.cos(a) * 1.04, Math.sin(a) * 1.04, 0.01],
        0.105,
        0.018,
        gold,
      );
    }
    const ring2 = orbit(body, [0, 1.02, -0.3], 0, 0.22, 1.2);
    g.add(
      ring2,
      new T.TorusGeometry(1.18, 0.034, 6, 44).rotateY(Math.PI / 2).rotateX(0.3),
      gold,
    );
    g.add(
      ring2,
      new T.TorusGeometry(1.18, 0.02, 6, 16, Math.PI * 0.5)
        .rotateZ(2.1)
        .rotateY(Math.PI / 2)
        .rotateX(0.3),
      tint,
      true,
      1,
    );
  }
  // Dano de campo: blindagem torta cobrindo metade do rosto, hastes soltas,
  // fios pendurados, graxa escura e sangue seco. A assimetria quebra a
  // silhueta de brinquedo e deixa um lado na sombra.
  // O Sentinel tem o próprio desgaste (carcass.ts): nada cruzando o olho.
  if (k !== 0) {
    const side = k % 2 ? 1 : -1,
      r = k === 1 ? 0.34 : k === 3 ? 0.29 : k === 5 ? 0.31 : 0.47;
    g.box(
      head,
      [side * r * 0.8, r * 0.26, 0.11],
      [r * 0.34, r * 0.46, 0.09],
      rust,
      side * 0.36,
    );
    g.box(
      head,
      [side * r * 0.52, r * 0.5, 0.25],
      [r * 0.52, r * 0.24, 0.055],
      iron,
      side * 0.24,
    );
    g.rod(
      head,
      [side * r * 1.02, r * 0.4, 0.06],
      [side * r * 1.34, -r * 0.48, 0.2],
      0.03,
      iron,
    );
    g.rod(
      head,
      [side * r * 0.44, r * 0.18, 0.3],
      [side * r * 0.58, -r * 0.32, 0.38],
      0.022,
      copper,
    );
    g.cable(
      head,
      [
        [-side * r * 0.35, -r * 0.08, 0.14],
        [-side * r * 0.65, -r * 0.35, 0.25],
        [-side * r * 0.45, -r * 0.66, 0.16],
      ],
      0.019,
      copper,
      false,
      -1,
      8,
    );
    g.oval(
      head,
      [side * r * 0.27, -r * 0.3, 0.16],
      [r * 0.115, r * 0.34, 0.07],
      leak,
    );
    g.oval(
      body,
      [-side * 0.22, -0.24, heavy ? 0.38 : 0.25],
      [0.13, 0.065, 0.045],
      gore,
    );
    g.box(
      body,
      [side * (heavy ? 0.6 : 0.44), 0.2, 0.08],
      [0.16, 0.27, 0.12],
      rust,
      side * 0.24,
    );
    // Fios arrancados balançando sob a mandíbula e no flanco.
    const rag = sway(
      head,
      [side * r * 0.62, -r * 0.52, 0.2],
      0.085,
      0.045,
      0.07,
      1.05 + k * 0.08,
      k * 0.73,
      0.07,
    );
    g.cable(
      rag,
      [
        [0, 0, 0],
        [0.02, -0.14, 0.025],
        [-0.015, -0.29, 0.01],
        [0.03, -0.44, 0.03],
      ],
      0.013,
      copper,
      false,
      -1,
      9,
    );
    g.cable(
      rag,
      [
        [0.025, 0, 0],
        [0.045, -0.11, 0.01],
        [0.02, -0.24, -0.02],
      ],
      0.009,
      leak,
      false,
      -1,
      7,
    );
    g.oval(rag, [0.03, -0.455, 0.03], [0.02, 0.032, 0.02], tint, true, 1);
    // Graxa escorrendo pelo queixo e pela caixa torácica.
    g.rod(jaw, [0, -0.14, 0.18], [0, -0.34, 0.2], 0.022, leak);
    g.oval(
      body,
      [side * 0.19, heavy ? -0.47 : -0.16, heavy ? 0.45 : 0.32],
      [0.07, 0.2, 0.055],
      leak,
    );
  }
  // Sentinel: o colosso estufado de carne podre, barriga estourada.
  const rotting =
    k === 0 ? sentinelGore({ g, body, head, jaw, arms, elbows, sway }) : null;
  const weapon = rotting ? rotting.weapon : null;
  const hands = weapon ? sentinelHands(g, elbows, weapon.grip) : null;
  const beam = new T.Vector3(0, 0, -1);
  const emitter = new T.Vector3(
    [0, 0, 0, 0.154, 0, 0.108, 0][k],
    [0.105, 0.008, 0.194, 0, 0, 0.126, 0.19][k],
    [0.307, 0.515, 0.133, 0.109, 0.108, 0.163, 0.257][k],
  );
  const emitterPart = k === 4 ? wheel : head;
  const update = g.finish(body, tint);
  const cycle = dog ? 2.18 : spider ? 2.06 : heavy ? 1.87 : 1.72;
  const state = {
    travel: 0,
    drive: 0,
    attack: -1,
    corridor: false,
    stunned: false,
    burst: false,
    sprint: false,
    calm: false,
    // 0–1: o quanto a marreta está raspando no chão (alimenta o som).
    scrape: 0,
    // 0–1: envelope da voz tocando agora (rosnado/rugido abre a boca).
    voice: 0,
  };
  // Vetores de trabalho da marreta (sem alocar por quadro).
  const handW = new T.Vector3(),
    wristW = new T.Vector3(),
    armW = new T.Vector3(),
    palmW = new T.Vector3(),
    aim = new T.Vector3(),
    pose = new T.Vector3(),
    fwd = new T.Vector3(),
    right = new T.Vector3(),
    side = new T.Vector3(),
    across = new T.Vector3(),
    upward = new T.Vector3(),
    basis = new T.Matrix4(),
    turnW = new T.Quaternion(),
    bodyW = new T.Quaternion();
  let clock = 0,
    alert = 0,
    hunt = 0;
  function animate(time: number, act: number, distance: number, turn: number) {
    const dt = T.MathUtils.clamp(time - clock, 0, 0.1);
    clock = time;
    // Patrulha, busca e caçada têm posturas próprias; a troca é suavizada.
    if (!state.corridor || state.calm) {
      alert = 0;
      hunt = 0;
    } else {
      const ease = 1 - Math.exp(-dt * 4.8);
      alert += ((act >= 1 ? 1 : 0) - alert) * ease;
      hunt += ((act === 2 ? 1 : 0) - hunt) * ease;
    }
    const patrol = 1 - alert;
    const urgency = Math.max(0, 1 - distance / 11);
    const t = state.calm ? time * 0.36 : time;
    const a = state.attack,
      attacking = a >= 0;
    const hash = (n: number) =>
      Math.abs(Math.sin(n * 12.9898 + k * 78.233) * 43758.5453) % 1;
    // Cabeça tomba de lado num estalo, fica parada encarando e volta devagar.
    const cockLen = 9,
      cockAt = time / cockLen + k * 0.37,
      cockCycle = Math.floor(cockAt),
      cockSec = (cockAt - cockCycle) * cockLen;
    const cockOn =
      !state.calm && !attacking && !state.stunned && hash(cockCycle + 7) > 0.45;
    const cock = cockOn
      ? (cockSec < 0.1
          ? cockSec / 0.1
          : cockSec < 1.9
            ? 1
            : cockSec < 3.4
              ? 1 - T.MathUtils.smootherstep(cockSec, 1.9, 3.4)
              : 0) *
        (hash(cockCycle + 3) > 0.5 ? 1 : -1) *
        (1 - 0.45 * hunt)
      : 0;
    // Espasmo mecânico breve e ocasional em repouso/patrulha.
    const twitchCycle = Math.floor(t * 0.43 + k * 1.37);
    const twitchPhase = t * 0.43 + k * 1.37 - twitchCycle;
    const twitchHash =
      Math.abs(
        Math.sin(twitchCycle * 12.9898 + k * 78.233) * 43758.5453,
      ) % 1;
    const twitch =
      !state.calm &&
      !attacking &&
      !state.stunned &&
      (state.corridor ? patrol > 0.35 : act === 0) &&
      twitchHash > 0.42 &&
      twitchPhase < 0.075
        ? Math.sin((twitchPhase / 0.075) * Math.PI) *
          (twitchHash > 0.72 ? 1 : -1)
        : 0;
    const phase = (tau * state.travel) / cycle;
    const stride = Math.sin(phase),
      drive = state.corridor ? state.drive : 0;
    const pulse = state.burst ? 1 : 0;
    // Preparação, bote, fechamento e repique. A velocidade da câmera não dita a mordida.
    const beat = [0.71, 0.46, 0.53, 0.49, 0.57, 0.43, 0.82][k];
    const local = a - beat;
    const peak = (offset: number, width: number) =>
      Math.exp(-(((local - offset) / width) ** 2));
    const strike = attacking ? peak(0, 0.083) : 0;
    const wind = attacking ? peak(-0.157, 0.119) : 0;
    const echo = attacking
      ? peak(k === 6 ? -0.44 : k === 0 ? -0.413 : 0.309, 0.067)
      : 0;
    const snap = Math.max(strike, echo * 0.91);
    const scale = state.calm ? 0.26 : 1;
    const lunge = (snap - 0.68 * wind) * scale;
    const idle = !attacking && (act === 0 || !state.corridor);
    const bite = idle
      ? 0.222 +
        0.044 *
          Math.sin(t * (state.corridor ? 1.6 + 2.2 * hunt : 2.9) + k * 0.62) +
        0.07 * hunt
      : attacking
        ? (0.51 + 0.36 * wind + 0.11 * Math.sin(a * 18)) * (1 - snap)
        : 0.15 + urgency * 0.33 + 0.081 * Math.sin(t * 6) + 0.18 * pulse;
    const step = Math.cos(2 * phase);
    const gait = state.calm ? 0.48 : 1;
    const weight = (heavy ? 0.057 : dog ? 0.043 : 0.036) * gait;
    const sway = drive * stride * (heavy ? 0.067 : 0.092) * gait;
    const breath = Math.sin(t * 3.8 + k) * 0.024;
    body.position.y =
      (dog ? -0.37 : 0) +
      breath +
      drive * (-0.067 - weight * step) +
      (spider ? 0.074 * drive * Math.sin(phase) : 0) -
      (dog ? -0.082 : 0.052) * lunge +
      patrol * (1 - drive) * 0.015 * Math.sin(t * 1.9 + k * 0.8) -
      0.022 * hunt;
    body.position.x =
      sway +
      (attacking ? 0.064 * Math.sin(a * 14 + k) * scale : 0) +
      patrol * (1 - drive) * 0.024 * Math.sin(t * 0.86 + k * 1.7) +
      twitch * 0.018;
    body.position.z =
      (dog && state.corridor ? -0.47 : 0) + 0.088 * lunge + 0.05 * hunt;
    body.position.y -= 0.035 * hunt;
    body.rotation.set(
      (dog ? 0.105 * step * drive * gait : (0.105 + 0.026 * step) * drive) +
        0.071 * lunge +
        0.18 * hunt +
        (spider ? -0.03 : 0.024) * alert * Math.sin(t * 2.05 + k),
      drive * stride * (heavy ? 0.116 : 0.157) +
        turn * 0.24 +
        twitch * 0.02,
      -turn * 0.23 + stride * drive * 0.081 + twitch * 0.022,
    );
    if (k === 0) {
      // Colosso: o peso troca de perna a cada passo, o tronco rola e torce
      // ao contrário da passada e afunda no apoio.
      body.rotation.z += 0.075 * stride * drive * gait;
      body.rotation.y -= 0.06 * Math.cos(phase) * drive * gait;
      body.position.y -= 0.03 * Math.abs(stride) * drive;
      body.position.x += 0.05 * stride * drive * gait;
    }
    head.rotation.x =
      -body.rotation.x * 0.65 +
      0.029 * step * drive * gait +
      (dog ? 0.23 : 0.16) * lunge -
      0.068 * wind * scale +
      0.05 * alert * Math.sin(t * 2.1 + k * 0.9) -
      0.045 * hunt +
      twitch * 0.05;
    head.rotation.y =
      -body.rotation.y * 0.82 -
      turn * 0.25 +
      (attacking ? 0.14 * Math.sin(a * 13 + k) * scale : 0) +
      patrol *
        (state.corridor ? 0.17 : 0.07) *
        Math.sin(t * (state.corridor ? 1.25 : 1.7) + k * 0.93) +
      twitch * 0.045 -
      cock * 0.12;
    head.rotation.z =
      (k === 3
        ? -0.137 +
          (state.calm
            ? 0
            : 0.097 *
              (Math.sin(t * 8.7) + 0.25 * Math.sin(t * 17)) *
              (1 - 0.65 * alert))
        : k === 2
          ? 0.117 * Math.sin(t * 2)
          : 0) +
      0.19 * lunge * (k % 2 ? 1 : -1) -
      0.54 * body.rotation.z +
      0.05 * hunt * Math.sin(t * 5.2 + k) +
      twitch * 0.13 +
      cock * 0.75;
    // Rosnando, a boca abre com o som e treme; a cabeça joga para trás.
    const voiced = state.voice * (state.calm ? 0.4 : 1);
    const howl =
      voiced * (0.86 + 0.09 * Math.sin(t * 31) + 0.06 * Math.sin(t * 13.7));
    head.rotation.x -= 0.13 * voiced;
    // Dobradiça transversal atrás da arcada. O desvio do Mímico fica no pescoço.
    jaw.rotation.x = T.MathUtils.clamp(
      Math.max(
        bite * (dog ? 0.79 : heavy ? 1.02 : 0.926),
        howl * (dog ? 0.7 : heavy ? 0.92 : 0.8),
      ),
      0.075,
      (dog ? 0.56 : heavy ? 0.68 : 0.635) + 0.26 * voiced,
    );
    if (rotting) slobber(rotting.spit, jaw, t, voiced);
    arms.forEach((arm, i) => {
      const s = sides[i],
        load = weapon && i === 1,
        swing = -s * Math.cos(phase) * drive * (load ? 0.3 : 1);
      arm.rotation.x =
        -0.14 +
        0.62 * swing -
        0.753 * snap -
        0.074 * wind -
        0.29 * hunt -
        0.055 * alert * Math.sin(t * 4.6 + i * 1.9 + k) +
        twitch * (i ? -0.08 : 0.11);
      arm.rotation.z =
        s *
        (0.064 +
          0.137 * drive +
          0.23 * wind -
          0.31 * snap +
          0.14 * hunt +
          0.04 * alert * Math.sin(t * 2.3 + k));
      elbows[i].rotation.x =
        -0.09 -
        0.194 * drive +
        0.144 * swing -
        0.35 * wind -
        (k === 2 ? 0.28 : 0.18) * hunt +
        0.05 * alert * Math.sin(t * 3.1 + i);
      arm.rotation.y =
        s * (0.26 * wind - 0.4 * snap - 0.12 * drive - 0.08 * hunt);
      if (k === 2 || k === 3)
        arm.rotation.x -= 0.25 * (1 + s * Math.sin(t * 7)) * wind;
      if (load) {
        // Carrega peso: braço pende reto; no bote ergue acima da cabeça e
        // desce com tudo.
        arm.rotation.x += 0.2 - 2.3 * wind * (1 - snap) + 0.35 * snap;
        arm.rotation.z = 0.05 + 0.25 * wind;
        // Cotovelo dobrado: o punho não pode encostar no piso.
        elbows[i].rotation.x =
          -0.36 - 0.26 * hunt - 0.2 * wind * (1 - snap) + 0.12 * snap;
      }
    });
    if (weapon && hands) {
      // Tudo no espaço do mundo: o piso é y = 0. A cabeça da marreta fica
      // sempre deitada (eixo longo na horizontal) e nunca desce abaixo do
      // chão: o ponto mais baixo dela fica a até 0,3 m do centro.
      root.updateMatrixWorld(true);
      weapon.forearm.localToWorld(wristW.copy(hands.wrist));
      armW.copy(hands.arm).transformDirection(weapon.forearm.matrixWorld);
      handW.copy(wristW).addScaledVector(armW, REACH);
      const yaw = root.rotation.y,
        clear = 0.29;
      fwd.set(Math.sin(yaw), 0, Math.cos(yaw));
      right.set(Math.cos(yaw), 0, -Math.sin(yaw));
      const h = Math.max(0.05, handW.y - clear);
      const reach = Math.sqrt(Math.max(0, SLEDGE * SLEDGE - h * h));
      // Andando, arrasta atrás; parado, descansa de lado e um pouco atrás.
      const moving = Math.min(1, state.drive * 1.4);
      const jitter = 0.04 * Math.sin(t * 23) * state.drive;
      aim
        .copy(right)
        .multiplyScalar(0.35 * (1 - state.drive) + 0.14 + jitter)
        .addScaledVector(fwd, T.MathUtils.lerp(-0.3, -1, moving))
        .normalize()
        .multiplyScalar(reach);
      aim.y = -Math.min(h, SLEDGE);
      aim.normalize();
      // Bote: prepara para cima e para trás, bate para a frente e para baixo.
      const lift = Math.min(1, wind * 1.5) * (1 - snap);
      pose.set(0, 1, 0).addScaledVector(fwd, -0.45).addScaledVector(right, 0.08).normalize();
      aim.lerp(pose, lift).normalize();
      pose.set(0, -0.5, 0).addScaledVector(fwd, 1).addScaledVector(right, 0.05).normalize();
      aim.lerp(pose, snap).normalize();
      // Trava no piso: se a cabeça fosse descer abaixo do chão, sobe o ângulo.
      // O punho fecha em volta do cabo: fica sempre de lado para ele, na
      // direção em que o antebraço chega. A segunda volta acerta a altura.
      for (let pass = 0; pass < 2; pass++) {
        const lowest = (clear - handW.y) / SLEDGE;
        if (aim.y < lowest) {
          const y = Math.max(-1, Math.min(1, lowest));
          const flat = Math.hypot(aim.x, aim.z);
          const k2 = flat > 1e-4 ? Math.sqrt(1 - y * y) / flat : 0;
          aim.set(aim.x * k2, y, aim.z * k2);
          if (flat <= 1e-4) aim.addScaledVector(fwd, Math.sqrt(1 - y * y));
        }
        palmW.copy(armW).addScaledVector(fwd, 0.12);
        palmW.addScaledVector(aim, -palmW.dot(aim)).normalize();
        handW.copy(wristW).addScaledVector(palmW, REACH);
      }
      // Base: Y do cabo = -aim; Z (eixo longo da cabeça) na horizontal.
      upward.copy(aim).negate();
      side.set(0, 1, 0).cross(aim);
      if (side.lengthSq() < 1e-6) side.copy(right);
      side.normalize();
      across.crossVectors(upward, side).normalize();
      basis.makeBasis(across, upward, side);
      turnW.setFromRotationMatrix(basis);
      body.getWorldQuaternion(bodyW);
      weapon.grip.quaternion.copy(bodyW.invert().multiply(turnW));
      body.worldToLocal(weapon.grip.position.copy(handW));
      hands.fist.rotation.y = Math.atan2(-palmW.dot(across), -palmW.dot(side));
      // A mão livre abre quando ele caça e crispa no golpe.
      hands.curl(
        T.MathUtils.clamp(
          0.42 +
            0.05 * Math.sin(t * 1.3) -
            0.24 * hunt -
            0.3 * wind +
            0.45 * snap +
            0.12 * twitch,
          0,
          1,
        ),
      );
      const touching = handW.y - clear < SLEDGE && !attacking ? 1 : 0;
      state.scrape = touching * Math.min(1, state.drive * 1.3);
    }
    legs.forEach((p, i) => {
      if (spider) {
        const side = i < 3 ? -1 : 1;
        const legPhase = phase + i * Math.PI + (k === 5 ? (i % 3) * 0.28 : 0);
        const sweep = Math.sin(legPhase);
        const lift = Math.max(0, -sweep) ** 2;
        const scythe = k === 5 && i % 3 === 2;
        p.rotation.z =
          side *
          (0.07 * Math.sin(t * 3 + i) +
            0.18 * drive * lift * gait +
            (0.05 * alert + 0.09 * hunt) * Math.sin(t * 3.7 + i * 1.4) +
            (scythe
              ? 0.29 * pulse + 0.45 * wind + 0.12 * hunt - 0.39 * snap
              : 0.16 * wind + 0.14 * hunt + 0.03 * alert));
        p.rotation.x =
          0.38 * drive * Math.cos(legPhase) +
          (scythe ? 1.23 : -0.62) * snap +
          (scythe ? 0.16 : 0.05) * hunt * Math.sin(t * 2.6 + i);
        p.rotation.y = -side * (0.19 * sweep * drive + 0.45 * snap);
        return;
      }
      // Cinemática inversa no plano da passada. O pé recua à velocidade do solo no apoio.
      const rear = dog && i % 2 === 1;
      const u =
        (state.travel / cycle + (dog ? [0, 0.51, 0.5, 0.01][i] : i * 0.5)) % 1;
      const swing = Math.max(0, 2 * u - 1);
      const lift = Math.sin(Math.PI * swing) ** 2;
      // A velocidade do pé casa nos dois contatos com o piso.
      const forward =
        u < 0.5
          ? 0.25 - u
          : -0.25 - 0.5 * swing + swing * swing * (3 - 2 * swing);
      const z = forward * cycle * drive;
      const shin = shins[i],
        foot = paws[i],
        hip = shin.position,
        ankle = foot.position;
      const h = Math.hypot(hip.y, hip.z),
        l = Math.hypot(ankle.y, ankle.z);
      const dy =
        1.415 +
        body.position.y +
        p.position.y +
        p.position.x * body.rotation.z -
        p.position.z * body.rotation.x -
        0.236 * lift * drive;
      const dz = z + 0.035;
      const angle =
        (rear ? -1 : 1) *
        Math.acos(
          T.MathUtils.clamp(
            (dy * dy + dz * dz - h * h - l * l) / (2 * h * l),
            -0.99,
            0.996,
          ),
        );
      const thigh =
        Math.atan2(dz, dy) +
        Math.atan2(l * Math.sin(angle), h + l * Math.cos(angle));
      p.rotation.x = Math.atan2(hip.z, -hip.y) - thigh - body.rotation.x;
      if (dog && attacking)
        p.rotation.x += rear ? 0.56 * snap : -0.89 * snap + 0.48 * wind;
      shin.rotation.x =
        Math.atan2(ankle.z, -ankle.y) - Math.atan2(hip.z, -hip.y) + angle;
      foot.rotation.x =
        -p.rotation.x - shin.rotation.x - body.rotation.x + 0.35 * lift * drive;
    });
    tail.rotation.y =
      (dog ? 0.44 : 0.52) *
        Math.sin(t * (dog ? 5.4 + 2.2 * hunt : 4 - 0.8 * hunt) + k) *
        (1 - 0.3 * hunt) -
      turn * 0.42;
    tail.rotation.x =
      0.139 * Math.cos(t * (8 + 2.4 * hunt)) + step * drive * 0.18 + 0.1 * hunt;
    fangs.forEach(
      (p, i) =>
        (p.rotation.z =
          sides[i] * (0.08 + 0.84 * bite - 0.24 * snap + 0.12 * hunt)),
    );
    bezel.rotation.z = -t * 1.82 - a * 4;
    wheel.rotation.z = t * (k === 5 ? 14 : k === 4 ? -2 : 1.19) + a * 4;
    const spinStep =
      dt * (state.calm ? 0.35 : 1) * (1 + 0.55 * alert + 1.25 * hunt);
    for (const spin of spins) {
      spin.angle += spinStep * spin.speed;
      const angle = spin.angle;
      if (spin.axis === 0) spin.p.rotation.y = angle;
      else if (spin.axis === 1) spin.p.rotation.x = angle;
      else spin.p.rotation.z = angle;
    }
    for (const swing of sways) {
      const wave = t * swing.speed * (1 + 0.7 * hunt) + swing.phase;
      swing.p.rotation.x =
        swing.x * Math.sin(wave) * (1 + 0.6 * alert + 0.9 * hunt) +
        swing.walk * (stride * drive * 4 - body.rotation.x * 3);
      swing.p.rotation.y = swing.y * Math.sin(wave * 0.73 + 1.1);
      swing.p.rotation.z = swing.z * Math.cos(wave * 1.21) * (1 + 0.5 * hunt);
    }
    if (k === 4) {
      wheel.scale.setScalar(
        state.stunned
          ? 0.21
          : 1 + 0.051 * Math.sin(t * 7) - 0.57 * snap + 0.092 * wind,
      );
      iris.rotation.z = 0.23 * Math.sin(t * 3) + a * 2;
      iris.scale.setScalar(1 - 0.038 * snap);
      if (state.stunned && !state.calm)
        body.position.x += 0.04 * Math.sin(t * 65);
    }
    // Lâmpada queimando: cada canal pisca com falhas e assimetria, deixando
    // metade do rosto na sombra em vez de um neon constante.
    const deadEye = 1 + (k % 3);
    const lamp = (i: number) => {
      const seed = k * 13.7 + i * 7.3;
      if (state.calm)
        return (
          (i === deadEye ? 0.38 : 0.68) +
          0.07 * Math.sin(time * 0.8 + i * 0.9 + k)
        );
      const speed = 9.5 + 7.5 * alert + 6 * hunt + (k === 3 ? 6 : 0);
      const tick = Math.floor(t * speed + seed);
      const h =
        ((Math.sin(tick * 12.9898 + seed * 78.233) * 43758.5453) % 1 + 1) %
        1;
      const surge = 0.5 + 0.5 * Math.sin(t * (2.1 + 1.5 * alert) + i * 1.7 + k * 0.6);
      let value = 0.62 + 0.5 * surge + 0.07 * Math.sin(t * 57 + seed);
      if (h < 0.14 + 0.1 * hunt) value *= 0.06 + h * 1.7;
      if (i === deadEye)
        value *= 0.16 + 0.12 * surge + 0.05 * Math.abs(Math.sin(t * 53 + seed));
      else if (i > 0 && h > 0.78 - 0.12 * alert) value *= 0.22;
      return Math.max(0.015, value);
    };
    update((i) => {
      const l = lamp(i);
      if (state.calm) return l;
      if (k === 6 && act === 2) {
        const u = (((t * 8 + 7 - i) % 7) + 7) % 7;
        const wave = u < 2 ? Math.sin((u / 2) * Math.PI) : 0;
        return (0.39 + 2.61 * wave * wave) * (0.45 + 0.55 * l);
      }
      if (k === 3 && i) {
        const wave = 0.5 + 0.5 * Math.sin(t * 49 + i * 1.1);
        return (0.067 + 1.673 * wave * wave * wave) * (0.35 + 0.65 * l);
      }
      return l * (0.92 + 0.16 * alert + 0.1 * hunt);
    });
  }
  return {
    root,
    beam,
    animate,
    state,
    opticalOrigin: (target: T.Vector3) =>
      emitterPart.localToWorld(target.copy(emitter)),
    eyeY: eyeY - (dog ? 0.37 : 0),
    eyeZ: eyeZ + (dog ? 0.46 : 0),
  };
}
