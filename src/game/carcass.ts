import * as T from "three";
import { flesh, type Forge, type Point } from "./Forge";

// Carcaças: máquina de segurança arrebentada com o que sobrou de uma cobaia
// presa por dentro. Geometria orgânica gerada aqui (carne irregular, tripas
// em contas, dedos compridos) e montada nas mesmas articulações que a
// animação dos Firewalls já move.

const { skin, meat, gut, blood, rot, slime } = flesh;
const black = 0x060708;

function hash3(x: number, y: number, z: number) {
  const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453;
  return s - Math.floor(s);
}
function noise3(x: number, y: number, z: number) {
  const ix = Math.floor(x),
    iy = Math.floor(y),
    iz = Math.floor(z);
  const fx = x - ix,
    fy = y - iy,
    fz = z - iz;
  const u = fx * fx * (3 - 2 * fx),
    v = fy * fy * (3 - 2 * fy),
    w = fz * fz * (3 - 2 * fz);
  const l = (a: number, b: number, t: number) => a + (b - a) * t;
  const c = (dx: number, dy: number, dz: number) =>
    hash3(ix + dx, iy + dy, iz + dz);
  return l(
    l(l(c(0, 0, 0), c(1, 0, 0), u), l(c(0, 1, 0), c(1, 1, 0), u), v),
    l(l(c(0, 0, 1), c(1, 0, 1), u), l(c(0, 1, 1), c(1, 1, 1), u), v),
    w,
  );
}
// Desloca os vértices pela normal com ruído: inchaços, caroços e cortes.
// A posição decide o ruído, então costuras da esfera não abrem.
export function lumpy(
  geo: T.BufferGeometry,
  amount: number,
  freq: number,
  seed = 0,
) {
  geo.computeVertexNormals();
  const pos = geo.attributes.position,
    nrm = geo.attributes.normal;
  const shade = new Float32Array(pos.count);
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i),
      y = pos.getY(i),
      z = pos.getZ(i);
    const n =
      noise3(x * freq + seed, y * freq, z * freq) * 0.7 +
      noise3(x * freq * 2.7, y * freq * 2.7 + seed, z * freq * 2.7) * 0.3 -
      0.5;
    shade[i] = Math.min(1.12, Math.max(0.22, 0.62 + n * 2.2));
    pos.setXYZ(
      i,
      x + nrm.getX(i) * n * amount * 2,
      y + nrm.getY(i) * n * amount * 2,
      z + nrm.getZ(i) * n * amount * 2,
    );
  }
  geo.computeVertexNormals();
  geo.setAttribute("shade", new T.BufferAttribute(shade, 1));
  return geo;
}


type Kit = {
  g: Forge;
  body: T.Group;
  head: T.Group;
  jaw: T.Group;
  arms: T.Group[];
  legs: T.Group[];
  shins: T.Group[];
  paws: T.Group[];
  elbows: T.Group[];
  tint: number;
  sway: (
    parent: T.Group,
    at: Point,
    x: number,
    y: number,
    z: number,
    speed: number,
    phase?: number,
    walk?: number,
  ) => T.Group;
};

// Ferramentas de carne para montar sobre qualquer Firewall.
export function goreKit(g: Forge, sway: Kit["sway"], start = 0x51f15e) {
  let seed = start;
  const rnd = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  // Massa orgânica (esfera deformada); "partial" recorta um pedaço da casca.
  const lump = (
    p: T.Group,
    at: Point,
    size: Point,
    c: number,
    amount = 0.04,
    freq = 4,
    angle = 0,
    partial?: [number, number, number, number],
  ) => {
    const big = Math.max(...size) > 0.15;
    const w = big ? 28 : 14,
      h = big ? 20 : 10;
    const geo = partial
      ? new T.SphereGeometry(1, w, h, ...partial)
      : new T.SphereGeometry(1, w, h);
    geo.scale(...size).rotateZ(angle).translate(...at);
    g.add(p, lumpy(geo, amount, freq, rnd() * 50), c);
  };
  // Tripa: um tubo só, liso e úmido, com gomos (estrangulamentos) ao longo
  // do comprimento e pontas fechadas. Nada de contas soltas.
  const intestine = (p: T.Group, pts: Point[], r: number) => {
    const curve = new T.CatmullRomCurve3(pts.map((q) => new T.Vector3(...q)));
    const length = curve.getLength(),
      rings = Math.max(12, Math.ceil(length / (r * 0.5)));
    const geo = new T.TubeGeometry(curve, rings, r, 12, false);
    const pos = geo.attributes.position,
      center = new T.Vector3(),
      v = new T.Vector3();
    const phase = rnd() * 6;
    for (let j = 0; j <= rings; j++) {
      const u = j / rings;
      curve.getPointAt(u, center);
      const bulge = 0.82 + 0.18 * Math.abs(Math.sin((u * length) / (r * 2.3) * Math.PI + phase));
      for (let i = 0; i <= 12; i++) {
        const idx = j * 13 + i;
        v.fromBufferAttribute(pos, idx).sub(center).multiplyScalar(bulge).add(center);
        pos.setXYZ(idx, v.x, v.y, v.z);
      }
    }
    g.add(p, lumpy(geo, r * 0.06, 8 / r, rnd() * 50), gut);
    for (const end of [pts[0], pts[pts.length - 1]])
      g.add(p, lumpy(new T.SphereGeometry(r * 0.86, 12, 9).translate(...end), r * 0.06, 8 / r, rnd() * 50), gut);
  };
  // Escorrido de sangue: gota alongada para baixo.
  const drip = (p: T.Group, at: Point, length: number, r = 0.014) =>
    g.rod(p, at, [at[0], at[1] - length, at[2] + 0.005], r, blood, true);
  // Aba de pele rasgada, virada para fora a partir de um ponto.
  const flap = (
    p: T.Group,
    at: Point,
    out: number,
    tilt: number,
    w: number,
    l: number,
    c: number,
  ) => {
    const geo = new T.PlaneGeometry(w, l, 4, 6).translate(0, l / 2, 0);
    // A ponta se enrola para fora, como pele estourada.
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const y = pos.getY(i) / l;
      pos.setZ(i, y * y * l * 0.6);
    }
    geo.rotateZ(out).rotateX(tilt).translate(...at);
    g.add(p, lumpy(geo, 0.01, 24, rnd() * 50), c);
  };
  return { rnd, lump, intestine, drip, flap, sway };
}

// Sentinel: o mesmo colosso blindado, agora estufado de carne podre.
// A barriga incha para fora da carcaça e estoura na frente; as tripas
// despencam até perto do chão e balançam a cada passo. Gordura vaza pelas
// juntas da blindagem e a boca range com carne presa entre os dentes.
export function sentinelGore(
  kit: Pick<Kit, "g" | "body" | "head" | "jaw" | "arms" | "elbows" | "sway">,
) {
  const weapon = sledge(kit.g, kit.body, kit.elbows[1]);
  const { g, body, head, jaw, arms } = kit;
  const { rnd, lump, intestine, drip, flap, sway } = goreKit(g, kit.sway);

  // ── Barriga estufada e estourada ──────────────────────────────────────
  const belly: Point = [0, -0.3, 0.3];
  lump(body, belly, [0.84, 0.6, 0.62], skin, 0.05, 3.5);
  // Manchas de necrose e estrias abertas na pele esticada.
  lump(body, belly, [0.85, 0.61, 0.63], rot, 0.05, 3.5, 0, [0.3, 1.1, 1.2, 0.9]);
  lump(body, belly, [0.85, 0.61, 0.63], rot, 0.05, 3.5, 0, [1.9, 0.9, 0.6, 0.7]);
  // Rombo na frente: borda de carne viva, pele estourada para fora e o
  // escuro da cavidade.
  const hole: Point = [0, -0.3, 0.93];
  g.oval(body, [hole[0], hole[1], hole[2] - 0.04], [0.32, 0.25, 0.06], black);
  // Vísceras amontoadas na boca do rombo.
  lump(body, [-0.06, hole[1] + 0.06, hole[2] - 0.01], [0.13, 0.09, 0.05], gut, 0.025, 12);
  lump(body, [0.09, hole[1] - 0.04, hole[2] - 0.02], [0.1, 0.08, 0.05], meat, 0.02, 12);
  lump(body, [0.0, hole[1] - 0.1, hole[2]], [0.08, 0.05, 0.04], blood, 0.01, 16);
  // Borda do rombo: um lábio só de carne viva, inchado e irregular, que
  // acompanha a curva da barriga.
  {
    const rim = new T.TorusGeometry(0.3, 0.055, 10, 40).scale(1, 0.78, 1);
    const pos = rim.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      pos.setZ(i, pos.getZ(i) - x * x * 0.3);
    }
    rim.translate(hole[0], hole[1], hole[2] - 0.01);
    g.add(body, lumpy(rim, 0.02, 11, rnd() * 50), meat);
  }
  // Pele estourada virada para fora em volta do lábio.
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2 + 0.3,
      x = Math.cos(a) * 0.33,
      y = Math.sin(a) * 0.26;
    flap(
      body,
      [x, hole[1] + y, hole[2] - x * x * 0.3],
      a - Math.PI / 2,
      0.35,
      0.1 + rnd() * 0.05,
      0.1 + rnd() * 0.07,
      i % 3 ? skin : rot,
    );
  }
  // Tripas despencando do rombo até perto do chão.
  const ropes: [Point, Point[], number][] = [
    [
      [-0.12, -0.4, 0.95],
      [
        [0, 0, 0],
        [0.02, -0.14, 0.12],
        [-0.06, -0.38, 0.16],
        [0.02, -0.62, 0.1],
        [-0.04, -0.82, -0.02],
        [-0.12, -0.6, -0.08],
        [-0.18, -0.4, -0.02],
      ],
      0.075,
    ],
    [
      [0.1, -0.42, 0.95],
      [
        [0, 0, 0],
        [0.06, -0.16, 0.1],
        [0.1, -0.42, 0.08],
        [0.06, -0.7, 0.02],
        [0.12, -0.9, -0.04],
      ],
      0.07,
    ],
    [
      [0.02, -0.28, 0.96],
      [
        [0, 0, 0],
        [-0.04, -0.1, 0.12],
        [-0.02, -0.3, 0.2],
        [0.05, -0.46, 0.16],
      ],
      0.06,
    ],
    [
      [-0.2, -0.24, 0.9],
      [
        [0, 0, 0],
        [-0.1, -0.12, 0.06],
        [-0.16, -0.32, 0.02],
      ],
      0.055,
    ],
  ];
  ropes.forEach(([at, pts, r], i) => {
    const hang = sway(body, at, 0.14, 0.07, 0.12, 1.2 + i * 0.33, i * 1.9, 0.4);
    intestine(hang, pts, r);
    const end = pts[pts.length - 1];
    drip(hang, [end[0], end[1] - r, end[2]], 0.12 + i * 0.05, 0.012);
  });
  for (let i = 0; i < 6; i++)
    drip(body, [-0.2 + i * 0.08, -0.52, 0.88 - Math.abs(i - 2.5) * 0.03], 0.1 + rnd() * 0.25);
  // Banha vazando entre a carcaça e a barriga, e pelas laterais.
  lump(body, [0, -0.02, 0.46], [0.62, 0.13, 0.3], skin, 0.035, 5);
  for (const s of [-1, 1]) {
    lump(body, [s * 0.66, -0.36, 0.24], [0.26, 0.3, 0.3], skin, 0.04, 5);
    lump(body, [s * 0.7, -0.08, 0.12], [0.2, 0.14, 0.24], rot, 0.03, 6);
    // Carne brotando de buracos de ferrugem no casco.
    lump(body, [s * 0.45, 0.6, 0.28], [0.12, 0.1, 0.09], meat, 0.02, 10);
    lump(body, [s * 0.22, 0.8, 0.12], [0.09, 0.08, 0.07], meat, 0.015, 12);
    drip(body, [s * 0.45, 0.52, 0.34], 0.2);
  }
  // ── Braços inchados, com remendos e pontos ────────────────────────────
  arms.forEach((arm, i) => {
    const s = i ? 1 : -1;
    lump(arm, [s * 0.15, -0.28, 0.03], [0.27, 0.32, 0.27], skin, 0.035, 6);
    lump(arm, [s * 0.2, -0.32, 0.12], [0.14, 0.16, 0.12], meat, 0.02, 9);
    drip(arm, [s * 0.28, -0.45, 0.14], 0.15);
  });

  // ── Boca: carne presa nos dentes, língua podre pendurada, baba ────────
  for (let i = 0; i < 5; i++)
    lump(
      head,
      [-0.24 + i * 0.12, -0.27, 0.19 - Math.abs(i - 2) * 0.03],
      [0.035, 0.025, 0.025],
      meat,
      0.008,
      20,
    );
  // Fios de baba entre a arcada de cima e a de baixo: ficam escondidos
  // atrás dos dentes com a boca fechada e esticam quando ela abre.
  const webs: Web[] = [-0.62, -0.3, 0.02, 0.34, 0.64].map((u, i) => {
    const x = u * 0.382,
      z = 0.2 - 0.059 * u * u;
    const pivot = g.part(head, [x, -0.25, z]);
    const sag = 0.012 + rnd() * 0.02;
    g.cable(
      pivot,
      [
        [0, 0, 0],
        [0, -0.5, sag],
        [0, -1, 0],
      ],
      i % 2 ? 0.011 : 0.0085,
      i === 3 ? blood : slime,
    );
    // Ponta na arcada de baixo, no espaço da mandíbula.
    return { pivot, tip: new T.Vector3(x, -0.13, 0.31 - 0.059 * u * u) };
  });
  // Baba grossa pendurada no queixo: alonga devagar e solta a gota.
  const drips: Drip[] = [];
  for (let i = 0; i < 4; i++) {
    const u = -0.5 + i * 0.33;
    const pivot = sway(
      jaw,
      [u * 0.36, -0.17, 0.33 - 0.059 * u * u],
      0.22,
      0.05,
      0.12,
      1.6 + i * 0.23,
      i,
      0.35,
    );
    const length = 0.2 + rnd() * 0.12;
    g.cable(
      pivot,
      [
        [0, 0, 0],
        [0.004, -length * 0.5, 0.008],
        [-0.003, -length, 0],
      ],
      0.0095,
      i % 2 ? blood : slime,
    );
    lump(pivot, [-0.003, -length, 0], [0.018, 0.026, 0.018], slime, 0.002, 30);
    drips.push({ pivot, rate: 0.18 + rnd() * 0.12, phase: rnd() });
  }
  return { weapon, spit: { webs, drips } };
}

type Web = { pivot: T.Group; tip: T.Vector3 };
type Drip = { pivot: T.Group; rate: number; phase: number };
/** Fio que escorre da boca: mede 1 m na montagem, a escala é o comprimento. */
export type Leak = {
  pivot: T.Group;
  /** A gota da ponta, solta do fio para não esticar junto. */
  bead: T.Group;
  length: number;
  rate: number;
  clock: number;
  lag: T.Vector3;
  seen: number;
};
export type Spit = { webs: Web[]; drips: Drip[]; leaks?: Leak[] };
const tipW = new T.Vector3(),
  hangW = new T.Vector3(),
  DOWN = new T.Vector3(0, -1, 0),
  jawQ = new T.Quaternion(),
  hangQ = new T.Quaternion();
/** Parte do ciclo em que o fio se rompe e a gota cai. */
const SNAP = 0.8;
// Estica a baba entre as arcadas conforme a mandíbula abre e faz a do queixo
// alongar e pingar. Só mexe em escala e rotação: nada é alocado por quadro.
export function slobber(
  spit: Spit,
  jaw: T.Group,
  t: number,
  voice: number,
  floor = -Infinity,
) {
  const c = Math.cos(jaw.rotation.x),
    s = Math.sin(jaw.rotation.x);
  for (const { pivot, tip } of spit.webs) {
    // Ponta da arcada de baixo no espaço da cabeça (dobradiça em X).
    tipW.set(
      jaw.position.x + tip.x,
      jaw.position.y + tip.y * c - tip.z * s,
      jaw.position.z + tip.y * s + tip.z * c,
    );
    const dy = tipW.y - pivot.position.y,
      dz = tipW.z - pivot.position.z,
      length = Math.hypot(dy, dz);
    pivot.rotation.x = Math.atan2(-dz, -dy);
    pivot.scale.set(1, Math.max(0.01, length), 1);
  }
  for (const d of spit.drips) {
    const cycle = (t * d.rate * (1 + voice) + d.phase) % 1;
    // Alonga devagar; no fim do ciclo a gota cai e o fio volta curto.
    d.pivot.scale.y = 0.7 + 1.9 * cycle * cycle;
  }
  if (!spit.leaks) return;
  jaw.getWorldQuaternion(jawQ).invert();
  const size = jaw.matrixWorld.getMaxScaleOnAxis();
  for (const d of spit.leaks) {
    const dt = T.MathUtils.clamp(t - d.seen, 0, 0.1);
    d.seen = t;
    d.clock = (d.clock + dt * d.rate * (1 + 1.4 * voice)) % 1;
    // Pêndulo barato: a ponta persegue o lugar de onde a boca acabou de sair.
    tipW.copy(d.pivot.position).applyMatrix4(jaw.matrixWorld);
    if (d.lag.distanceToSquared(tipW) > 0.5) d.lag.copy(tipW);
    d.lag.lerp(tipW, 1 - Math.exp(-dt * 5.5));
    hangW.copy(d.lag).sub(tipW).multiplyScalar(3.4).clampLength(0, 0.5);
    hangW.add(DOWN).normalize();
    const room = Math.max(0.01, (tipW.y - floor - 0.02) / size);
    const whole = d.clock < SNAP;
    const grown = Math.min(1, d.clock / SNAP);
    const full = d.length * (1 + 0.5 * voice);
    const back = whole ? 1 : Math.max(0, 1 - (d.clock - SNAP) / 0.05);
    const length = Math.min(
      room,
      full * (0.22 + 0.78 * (whole ? grown ** 1.7 : back)),
    );
    hangW.applyQuaternion(jawQ);
    d.pivot.quaternion.copy(hangQ.setFromUnitVectors(DOWN, hangW));
    d.pivot.scale.y = length;
    // A gota engorda na ponta e, rompido o fio, despenca até o chão.
    const fall = whole ? 0 : (d.clock - SNAP) / d.rate;
    const drop = (whole ? length : full) + 4.9 * fall * fall;
    d.bead.position.copy(d.pivot.position).addScaledVector(hangW, drop);
    d.bead.scale.setScalar(
      drop >= room && !whole ? 0.001 : 0.35 + 0.85 * grown,
    );
  }
}

// Marreta improvisada: cano de ferro com o cabo enrolado em pano imundo e
// uma cabeça de bloco de motor, com carne e sangue grudados. Fica numa
// articulação própria (grip) presa à mão direita: a animação aponta o cabo
// para o chão atrás dele (arrasta), para cima (prepara) e para a frente (bate).
export const SLEDGE = 1.3; // comprimento do cabo até o centro da cabeça
export function sledge(g: Forge, body: T.Group, forearm: T.Group) {
  const grip = g.part(body);
  const { lump } = goreKit(g, () => grip, 0x0badd);
  const L = SLEDGE;
  g.rod(grip, [0, 0.42, 0], [0, -L + 0.12, 0], 0.058, 0x5a5850);
  // O cabo sobra dos dois lados do punho fechado: pomo atrás, pano à frente.
  g.rod(grip, [0, 0.44, 0], [0, 0.37, 0], 0.092, 0x5a5850);
  g.rod(grip, [0, 0.45, 0], [0, 0.43, 0], 0.05, 0x5a2f1b);
  g.rod(grip, [0, 0.32, 0], [0, -0.48, 0], 0.072, 0x2e2b26);
  for (let i = 0; i < 12; i++)
    g.rod(grip, [0, 0.3 - i * 0.065, 0], [0, 0.27 - i * 0.065, 0], 0.079, 0x24211d);
  g.rod(grip, [0, -L + 0.32, 0], [0, -L + 0.18, 0], 0.085, 0x1d2022);
  // Cabeça: bloco pesado e torto, quinas gastas, faces de batida.
  g.box(grip, [0, -L, 0], [0.36, 0.38, 0.7], 0x5a5850, 0.03);
  g.box(grip, [0, -L, 0.37], [0.4, 0.42, 0.08], 0x5a5850);
  g.box(grip, [0, -L, -0.37], [0.4, 0.42, 0.08], 0x5a5850);
  g.box(grip, [0.185, -L + 0.03, 0.06], [0.012, 0.28, 0.42], 0x5a2f1b);
  g.box(grip, [-0.185, -L - 0.04, -0.1], [0.012, 0.22, 0.3], 0x5a2f1b);
  // Pregos e rebites saltados de uma das faces.
  for (let i = 0; i < 4; i++)
    g.rod(grip, [(i % 2 ? 1 : -1) * 0.09, -L + 0.12 - i * 0.07, -0.41], [(i % 2 ? 1 : -1) * 0.1, -L + 0.1 - i * 0.07, -0.55], 0.018, 0x5a5850, true);
  // Sangue e restos grudados na face que bate.
  lump(grip, [0.02, -L + 0.05, 0.42], [0.16, 0.15, 0.04], blood, 0.015, 14);
  lump(grip, [-0.07, -L - 0.1, 0.41], [0.09, 0.07, 0.04], meat, 0.012, 16);
  lump(grip, [0.08, -L - 0.18, 0.06], [0.1, 0.04, 0.18], blood, 0.012, 14);
  return { grip, forearm };
}
