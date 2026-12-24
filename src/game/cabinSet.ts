import * as T from "three";
import { bake, dice, type Look } from "./cast";
import { clamp, hop } from "./recall";
import type { Frame, Stage } from "./recallSets";

/** O que a cabine mostra enquanto as vozes falam entre um andar e outro. */
export interface Ride {
  floor: number;
  speaker: string;
  /** Avanço da conversa, 0–1, e se há letra saindo agora. */
  progress: number;
  talking: boolean;
  /** Sem memória recuperada neste andar. */
  lost: boolean;
}
const tones: Record<string, number> = {
  ÍRIS: 0x6df0ff,
  KAI: 0xd9b8ff,
  "KAI · ARQUIVO": 0xd9b8ff,
  "THE ECHO": 0xff2f6a,
  "SINAL 041": 0xffc06a,
  MAYA: 0xa8ffd2,
  ARCONTE: 0xffa03a,
  PULSE: 0xffcd70,
};
const COPY: Look = {
  outfit: "gown",
  hair: 0x2a1a3a,
  cut: { front: 0.035, side: -0.1, back: -0.1 },
  skin: 0x8f817b,
  glow: "both",
  eyes: 0xcfe8ee,
};
/** Distância entre patamares do poço e velocidade da descida, em metros. */
const GAP = 7.5,
  SPEED = 1.5;

/** Cabine em descida: portas com visor, poço passando e o interfone. */
export function cabin(s: Stage) {
  const { kit: k, camera: c, ambient, key, fill, rim } = s;
  const wall = k.mat(0xffffff, k.metal("#46545b", 41, 256)),
    steel = k.mat(0x5b686e),
    dark = k.mat(0x14191c),
    leaf = k.mat(0xffffff, k.metal("#4d6a78", 43, 256)),
    yellow = k.glow(0xd8a04a),
    lamp = k.glow(0xe9fbff),
    red = k.glow(0xb3261c);
  const W = 1.12,
    H = 2.75,
    Z = -1.35,
    B = 1.25;
  const shell = k.group();
  for (const x of [-1, 1]) {
    k.box(
      wall,
      [x * (W + 0.05), H / 2, (Z + B) / 2],
      [0.1, H, B - Z],
      undefined,
      shell,
    );
    k.box(
      steel,
      [x * (W - 0.05), 0.98, -0.05],
      [0.045, 0.06, 2],
      undefined,
      shell,
    );
    for (const z of [-0.95, 0.85])
      k.box(
        steel,
        [x * (W - 0.015), 0.98, z],
        [0.09, 0.05, 0.05],
        undefined,
        shell,
      );
    k.box(
      red,
      [x * (W - 0.01), 2.5, -0.05],
      [0.02, 0.02, 2.1],
      undefined,
      shell,
    );
    // Batentes: a parede em volta da porta.
    k.box(wall, [x * 0.98, H / 2, Z], [0.3, H, 0.14], undefined, shell);
  }
  k.box(wall, [0, H / 2, B], [2.4, H, 0.1], undefined, shell);
  k.box(wall, [0, 2.5, Z], [2.3, 0.5, 0.14], undefined, shell);
  k.box(
    k.mat(0xffffff, k.floor("#2c3337", 44)),
    [0, -0.03, 0],
    [2.3, 0.06, 2.7],
    undefined,
    shell,
  );
  k.box(dark, [0, H + 0.04, 0], [2.3, 0.08, 2.7], undefined, shell);
  for (const x of [-0.5, 0.5])
    k.box(lamp, [x, H - 0.012, -0.1], [0.34, 0.02, 1.3], undefined, shell);
  for (let i = 0; i < 6; i++)
    k.box(
      steel,
      [0, H - 0.03, -0.75 + i * 0.26],
      [1.5, 0.02, 0.02],
      undefined,
      shell,
    );
  // Duas folhas, cada uma com um visor alto e estreito.
  for (const x of [-1, 1]) {
    const cx = x * 0.42;
    k.box(leaf, [cx + x * 0.27, 1.12, Z], [0.3, 2.24, 0.07], undefined, shell);
    k.box(leaf, [cx - x * 0.31, 1.12, Z], [0.2, 2.24, 0.07], undefined, shell);
    k.box(
      leaf,
      [cx - x * 0.045, 0.52, Z],
      [0.34, 1.04, 0.07],
      undefined,
      shell,
    );
    k.box(
      leaf,
      [cx - x * 0.045, 2.14, Z],
      [0.34, 0.24, 0.07],
      undefined,
      shell,
    );
    k.box(
      yellow,
      [x * 0.022, 1.12, Z + 0.042],
      [0.016, 2.2, 0.01],
      undefined,
      shell,
    );
    k.box(
      yellow,
      [x * 0.835, 1.12, Z + 0.08],
      [0.016, 2.24, 0.012],
      undefined,
      shell,
    );
    for (const [y, h] of [
      [1.05, 0.03],
      [2.02, 0.03],
    ])
      k.box(
        steel,
        [cx - x * 0.045, y, Z + 0.035],
        [0.34, h, 0.03],
        undefined,
        shell,
      );
    k.box(
      steel,
      [cx - x * 0.21, 1.53, Z + 0.035],
      [0.025, 1, 0.03],
      undefined,
      shell,
    );
    k.box(
      steel,
      [cx + x * 0.12, 1.53, Z + 0.035],
      [0.025, 1, 0.03],
      undefined,
      shell,
    );
  }
  bake(shell);
  for (const x of [-0.375, 0.375])
    k.box(k.glass(0x9fd8dc, 0.07), [x, 1.53, Z], [0.31, 0.96, 0.01]);
  // Mostrador de andar e botões.
  const board = k.screen(256, 80),
    call = k.screen(256, 256);
  k.box(dark, [0, 2.47, Z + 0.09], [0.66, 0.24, 0.05]);
  k.box(board.mat, [0, 2.47, Z + 0.118], [0.6, 0.19, 0.004]);
  const pad = k.group(undefined, [W - 0.02, 1.35, -0.72]);
  k.box(dark, [0, 0, 0], [0.03, 0.92, 0.26], undefined, pad);
  const on = k.glow(0x7dfff0),
    off = k.glow(0x22343a),
    buttons = Array.from({ length: 7 }, (_, i) =>
      k.box(
        off,
        [-0.02, 0.36 - i * 0.12, 0],
        [0.02, 0.07, 0.1],
        undefined,
        pad,
      ),
    );
  // Interfone na parede da esquerda: a voz vira onda.
  const phone = k.group(undefined, [-W + 0.02, 1.52, -0.72]);
  phone.rotation.y = 0.0;
  k.box(dark, [0, 0, 0], [0.05, 0.52, 0.48], undefined, phone);
  k.box(call.mat, [0.027, 0.05, 0], [0.004, 0.36, 0.4], undefined, phone);
  for (let i = 0; i < 4; i++)
    k.box(
      steel,
      [0.028, -0.17 - i * 0.022, 0],
      [0.006, 0.008, 0.3],
      undefined,
      phone,
    );

  // ---- Poço: concreto, vigas e patamares, que sobem enquanto se desce.
  const shaft = k.group(),
    concrete = k.mat(0xffffff, k.metal("#2f3436", 47)),
    beam = k.mat(0x39332a),
    glowing = k.glow(0x9fc6cc),
    landings: { root: T.Group; body?: ReturnType<typeof k.person> }[] = [];
  const r = dice(90 + 1);
  for (let i = 0; i < 3; i++) {
    const root = k.group(shaft),
      still = k.group(root);
    // Parede do poço com o vão do patamar aberto.
    k.box(concrete, [0, 4.95, -2.35], [3.4, 5.1, 0.1], undefined, still);
    for (const x of [-1.45, 1.45])
      k.box(concrete, [x, 1.2, -2.35], [0.5, 2.4, 0.1], undefined, still);
    for (let n = 0; n < 4; n++)
      k.box(
        beam,
        [0, 2.7 + n * 1.35, -2.26],
        [3.4, 0.16, 0.12],
        undefined,
        still,
      );
    k.pipe(
      dark,
      [
        [-0.72 + r() * 0.1, 0, -2.2],
        [-0.7, 3.5, -2.2],
        [-0.72, 7.5, -2.2],
      ],
      0.035,
      still,
    );
    k.pipe(
      beam,
      [
        [0.62, 0, -2.2],
        [0.64, 3.5, -2.2],
        [0.62, 7.5, -2.2],
      ],
      0.02,
      still,
    );
    k.box(concrete, [0, -0.06, -4], [3.4, 0.12, 3.4], undefined, still);
    k.box(concrete, [0, 2.45, -4], [3.4, 0.1, 3.4], undefined, still);
    k.box(concrete, [0, 1.2, -5.7], [3.4, 2.5, 0.1], undefined, still);
    k.box(glowing, [0, 2.36, -4.6], [0.7, 0.04, 0.2], undefined, still);
    k.box(yellow, [0, 0.01, -2.29], [2.4, 0.05, 0.02], undefined, still);
    bake(still);
    const body = i
      ? k.person(COPY, [i === 1 ? -0.36 : 0.4, 0, -3.1 - i * 0.35])
      : undefined;
    landings.push({ root, body });
  }
  return (t: number, ride: Ride, calm: boolean): Frame => {
    const dropped = t * SPEED,
      span = GAP * landings.length;
    landings.forEach(({ root, body }, i) => {
      const y = ((((dropped + i * GAP + 3) % span) + span) % span) - GAP;
      root.position.y = y - 1.2;
      if (!body) return;
      // Só do segundo andar em diante; a cabeça acompanha a cabine.
      body.root.visible = ride.floor > 0;
      body.head.rotation.x = Math.max(
        -0.7,
        Math.min(0.7, root.position.y * 0.3),
      );
      body.head.rotation.z = i === 1 ? 0.45 : -0.2;
      body.reach(0, 0.05, 0.04, 0.05);
      body.reach(1, 0.05, 0.04, 0.05);
    });
    const jolt = calm ? 0 : hop(t % 9.3, 4.1, 0.35) * Math.sin(t * 70) * 0.006,
      echo = ride.speaker === "THE ECHO";
    c.position.set(
      0.12 + (calm ? 0 : Math.sin(t * 0.5) * 0.02),
      1.62 +
        (calm ? 0 : Math.sin(t * 1.7) * 0.006 + Math.sin(t * 31) * 0.0012) +
        jolt,
      0.92,
    );
    // Olha para o interfone quando a voz vem dele; para o visor, nos silêncios.
    const wander = calm ? 0 : Math.sin(t * 0.23) * 0.13;
    c.rotation.set(
      -0.045 + (calm ? 0 : Math.sin(t * 0.37) * 0.02),
      0.13 + wander,
      jolt * 2,
    );
    const next = ride.floor + 2,
      moved = ride.progress > 0.55,
      label =
        (moved ? next : ride.floor + 1) > 7
          ? "—"
          : "0" + (moved ? next : ride.floor + 1);
    board.draw(label + Math.floor(t * 2.2), (p, w) => {
      p.fillStyle = "#ffb454";
      p.font = "bold 58px monospace";
      p.textAlign = "center";
      p.fillText(label, w / 2 - 26, 60);
      if (Math.floor(t * 2.2) % 2) {
        p.beginPath();
        p.moveTo(w / 2 + 34, 26);
        p.lineTo(w / 2 + 70, 26);
        p.lineTo(w / 2 + 52, 56);
        p.fill();
      }
    });
    buttons.forEach(
      (b, i) => (b.material = i === ride.floor + (moved ? 1 : 0) ? on : off),
    );
    const tone = tones[ride.speaker] ?? 0xffcd70,
      hex = "#" + tone.toString(16).padStart(6, "0");
    call.draw(
      ride.speaker + ride.talking + Math.floor(t * 18) + ride.lost,
      (p, w, h) => {
        p.fillStyle = p.strokeStyle = hex;
        p.textAlign = "center";
        p.font = "bold 30px monospace";
        p.fillText(ride.speaker.replace(" · ARQUIVO", ""), w / 2, 48);
        p.lineWidth = 4;
        p.beginPath();
        const amp = ride.talking ? 46 : 3;
        for (let x = 14; x <= w - 14; x += 4) {
          const u = (x - 14) / (w - 28);
          p.lineTo(
            x,
            h * 0.55 +
              Math.sin(u * 23 + t * 31) *
                Math.sin(u * 9 - t * 13) *
                Math.sin(u * Math.PI) *
                amp,
          );
        }
        p.stroke();
        p.font = "20px monospace";
        p.globalAlpha = 0.7;
        p.fillText(
          ride.lost ? "MEMÓRIA PERDIDA" : "CANAL ABERTO",
          w / 2,
          h - 22,
        );
        p.globalAlpha = 1;
      },
    );
    const cut = calm
      ? 1
      : echo
        ? Math.sin(t * 37) * Math.sin(t * 11) > -0.2
          ? 1
          : 0.12
        : hop(t % 9.3, 4.1, 0.35) > 0.2
          ? 0.35
          : 1;
    lamp.color.setHex(echo ? 0xff5a5a : 0xe9fbff).multiplyScalar(cut);
    ambient.intensity = 0.32 * cut + 0.08;
    light3(
      key,
      echo ? 0xff6a5a : 0xdff5f6,
      15 * cut,
      [0, 2.65, 0.1],
      [0.1, 0.5, -0.8],
    );
    light3(fill, tone, ride.talking ? 1.5 : 0.8, [-0.75, 1.55, -0.55]);
    // Luz do poço: varre a cabine a cada patamar.
    let near = Infinity;
    for (const { root } of landings)
      if (Math.abs(root.position.y) < Math.abs(near)) near = root.position.y;
    light3(rim, 0xbfe2e6, 8 * clamp(1 - Math.abs(near) / 3.4) + 3, [
      0.1,
      Math.abs(near) < 2.6 ? near + 2.2 : 2.1,
      Math.abs(near) < 2.6 ? -4.3 : -1.85,
    ]);
    return { black: 1 - clamp(t / 0.7) };
  };
}
function light3(
  l: T.PointLight | T.SpotLight,
  color: number,
  power: number,
  [x, y, z]: number[],
  aim?: number[],
) {
  l.color.setHex(color);
  l.intensity = power;
  l.position.set(x, y, z);
  if (aim && l instanceof T.SpotLight)
    l.target.position.set(aim[0], aim[1], aim[2]);
}
