import * as T from "three";
import { Forge, type Point } from "./Forge";
import { slobber } from "./carcass";
import type { Maul } from "./maul";
import { brace, onStage, seize, type Rig, type Stage } from "./mauler";
import type { Beat } from "./beast";
import { creature, creatures } from "./creatures";
import { HOUND_HEAD } from "./hound";
import { statue } from "./quarry";
import { wield } from "./wield";

// Luz doentia presa em cada casco: brasa, âmbar queimado, bile, mofo...
const tints = [
  0x8f3a26, 0x8a5d2b, 0x766b3c, 0x406b5e, 0x514a66, 0x7a2c37, 0x7d5c2e,
];
const sides = [-1, 1],
  tau = Math.PI * 2;
type Sway = {
  p: T.Group;
  x: number;
  y: number;
  z: number;
  speed: number;
  phase: number;
  walk: number;
  step: number;
  behind: number;
};
// Pivô na altura dos olhos. Z positivo aponta para o jogador.
export function corruption(k: number) {
  const root = new T.Group(),
    g = new Forge(),
    body = g.part(root);
  const heavy = k === 0 || k === 6,
    dog = k === 1,
    spider = k === 4 || k === 5;
  const tint = tints[k];
  // Os corpos esculpidos põem a cabeça no lugar ao montar as articulações.
  const head = g.part(body, dog ? [...HOUND_HEAD] : [0, 0.58, 0.78]),
    jaw = g.part(head);
  const arms: T.Group[] = [],
    legs: T.Group[] = [],
    shins: T.Group[] = [],
    paws: T.Group[] = [],
    elbows: T.Group[] = [],
    tail = g.part(body);
  const sways: Sway[] = [];
  const sway = (
    parent: T.Group,
    at: Point,
    x: number,
    y: number,
    z: number,
    speed: number,
    phase = 0,
    walk = 0,
    behind = Infinity,
  ) => {
    const p = g.part(parent, at);
    // O passo empurra, mas nada pendurado chega a ficar na horizontal.
    const step = (4 * walk) / (1 + 5 * walk);
    sways.push({ p, x, y, z, speed, phase, walk, step, behind });
    return p;
  };
  const beast = creature(k, {
    body,
    head,
    jaw,
    tail,
    arms,
    elbows,
    legs,
    shins,
    paws,
    sway,
  });
  g.drape(beast.bones, statue(creatures[k]));
  const gear = beast.weapon ?? null;
  const beam = new T.Vector3(0, 0, -1);
  const emitter = beast.gaze;
  const update = g.finish(body, tint, true),
    rest = head.position.clone();
  const cycle = dog ? 2.18 : spider ? 2.06 : heavy ? 1.87 : 1.72;
  const state = {
    travel: 0,
    drive: 0,
    attack: -1,
    // 0–1: no golpe, a marreta desce até bater no piso.
    slam: 0,
    // Onde o golpe cai, no mundo; sem isto, dois passos à frente dele.
    mark: undefined as { x: number; y: number; z: number } | undefined,
    corridor: false,
    stunned: false,
    burst: false,
    sprint: false,
    calm: false,
    // 0–1: o quanto a marreta está raspando no chão (alimenta o som).
    scrape: 0,
    // Fase da respiração, em radianos: move o peito e marca o som do fôlego.
    air: 0,
    // 0–1: o poder do andar está para sair (a onda do Warden e do Arconte).
    omen: 0,
    // 0–1: envelope da voz tocando agora (rosnado/rugido abre a boca).
    voice: 0,
    // Para onde a cabeça aponta além da animação (encenação do menu).
    look: { x: 0, y: 0 },
    // Captura em cena: o roteiro (maul.ts) assume o corpo.
    maul: undefined as { pose: Maul; stage: Stage } | undefined,
  };
  const rig: Rig = {
    root,
    body,
    head,
    neck: k === 4 ? body : head,
    jaw,
    limbs: beast.limbs,
  };
  // A morte encenada gira estas juntas nos três eixos, e a passada só mexe em
  // um: cada quadro parte da junta em repouso, senão o agarrão fica preso nela.
  const loose = [...rig.limbs.left.joints, ...rig.limbs.right.joints].map(
    (joint) => ({ joint, rest: joint.quaternion.clone() }),
  );
  const struck = new T.Vector3();
  let clock = 0,
    alert = 0,
    hunt = 0,
    walked = 0,
    faced = 0,
    marched = false;
  // Marcha própria: segue a distância andada, esteja ele à vista ou não, para o
  // som da pisada sair no mesmo instante em que o pé toca o chão.
  function march(dt: number) {
    const { gait } = beast;
    state.air += dt * (state.calm ? 0.8 : 1.35 + 1.5 * hunt);
    if (!gait) return 0;
    const turned = root.rotation.y - faced,
      dist = state.travel - walked;
    faced = root.rotation.y;
    walked = state.travel;
    marched = true;
    return gait.advance(dt, dist, Math.atan2(Math.sin(turned), Math.cos(turned)));
  }
  function animate(time: number, act: number, distance: number, turn: number) {
    const dt = T.MathUtils.clamp(time - clock, 0, 0.1);
    clock = time;
    if (!marched) march(dt);
    marched = false;
    if (!state.corridor) beast.gait?.stand();
    for (const { joint, rest } of loose) joint.quaternion.copy(rest);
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
      Math.abs(Math.sin(twitchCycle * 12.9898 + k * 78.233) * 43758.5453) % 1;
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
    const wound = wind * (1 - snap);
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
      drive * stride * (heavy ? 0.116 : 0.157) + turn * 0.24 + twitch * 0.02,
      -turn * 0.23 + stride * drive * 0.081 + twitch * 0.022,
    );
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
    head.rotation.x += state.look.y - 0.13 * voiced;
    head.rotation.y += state.look.x;
    // Dobradiça transversal atrás da arcada. O desvio do Mímico fica no pescoço.
    jaw.rotation.x = T.MathUtils.clamp(
      Math.max(
        bite * (dog ? 0.79 : k === 0 ? 1.4 : heavy ? 1.02 : 0.926),
        howl * (dog ? 0.7 : heavy ? 0.92 : 0.8),
      ),
      0.075,
      (dog ? 0.56 : k === 0 ? 0.8 : heavy ? 0.68 : 0.635) + 0.26 * voiced,
    );
    const floor = root.matrixWorld.elements[13] - 1.52;
    slobber(beast.spit, jaw, t, voiced, floor);
    arms.forEach((arm, i) => {
      const s = sides[i],
        load = gear && i === 1,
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
    const maul = state.maul,
      now: Beat = {
        root,
        t,
        dt,
        phase,
        drive,
        alert,
        hunt,
        snap,
        wind: wound,
        voice: voiced,
        calm: state.calm,
        stunned: state.stunned,
        omen: state.omen,
        floor,
        travel: state.travel,
        air: state.air,
        cycle,
        turn,
        near: urgency,
        kill: maul,
      },
      // Golpe de duas mãos: o roteiro da morte ou a fase do ataque.
      cut = maul?.pose.hew;
    if (beast.hew && (cut || (attacking && a >= 0.4))) {
      const at = T.MathUtils.clamp;
      if (cut) onStage(maul!.stage, cut, struck);
      else if (state.mark) struck.copy(state.mark as T.Vector3);
      else {
        const { x, z } = root.position,
          { y } = root.rotation;
        struck.set(x + 2 * Math.sin(y), floor + 0.19, z + 2 * Math.cos(y));
      }
      const lift = cut?.lift ?? at((a - 0.4) / 0.153, 0, 1),
        loose = cut ? 0 : at((a - 0.71) / 0.27, 0, 1);
      now.hew = {
        lift,
        blow: cut?.blow ?? at((a - 0.553) / 0.157, 0, 1),
        loose,
        both:
          cut?.both ??
          T.MathUtils.smoothstep(lift, 0.15, 0.6) *
            (1 - T.MathUtils.smoothstep(loose, 0.65, 0.95)),
        mark: struck,
      };
    }
    // O cachorro reparte o olhar pelo pescoço: ele vem depois.
    const early = !!maul && !dog;
    beast.walk?.(now);
    if (maul) {
      if (early) beast.flex(now);
      brace(rig, maul.pose, maul.stage);
      // Parte de cotovelos abertos: as mãos chegam pelos lados, não pela frente
      // do rosto.
      arms.forEach((arm, i) => {
        const { w } = i ? maul.pose.right : maul.pose.left;
        arm.rotation.x = T.MathUtils.lerp(arm.rotation.x, -0.5, w);
        arm.rotation.y = T.MathUtils.lerp(arm.rotation.y, 0, w);
        arm.rotation.z = T.MathUtils.lerp(arm.rotation.z, sides[i] * 1.25, w);
        elbows[i].rotation.x = T.MathUtils.lerp(elbows[i].rotation.x, -1.1, w);
      });
      if (arms.length) seize(rig, maul.pose, maul.stage);
    }
    const heft = beast.hew?.(now);
    if (gear)
      state.scrape = wield(gear, root, body, {
        heft,
        t,
        drive: state.drive,
        wind,
        snap,
        slam: state.slam,
        attacking,
        tool: maul?.pose.tool,
        twist: maul?.pose.twist,
        stage: maul?.stage,
      });
    if (beast.tread) beast.tread(now);
    else legs.forEach((p, i) => {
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
        (dog ? 0.018 * drive : 0) -
        0.236 * lift * drive;
      const dz = z + 0.035;
      const angle =
        (dog && !rear ? -1 : 1) *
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
    for (const swing of sways) {
      const wave = t * swing.speed * (1 + 0.7 * hunt) + swing.phase;
      const lean =
        swing.x * Math.sin(wave) * (1 + 0.6 * alert + 0.9 * hunt) +
        swing.step * stride * drive -
        swing.walk * 3 * body.rotation.x;
      // O que tem carne atrás encosta nela em vez de atravessar.
      swing.p.rotation.x =
        lean > 0 && swing.behind < Infinity
          ? swing.behind * Math.tanh(lean / swing.behind)
          : lean;
      swing.p.rotation.y = swing.y * Math.sin(wave * 0.73 + 1.1);
      swing.p.rotation.z = swing.z * Math.cos(wave * 1.21) * (1 + 0.5 * hunt);
    }
    if (k === 4 && state.stunned && !state.calm)
      body.position.x += 0.04 * Math.sin(t * 65);
    if (!early) beast.flex(now);
    if (maul && !arms.length) seize(rig, maul.pose, maul.stage);
    beast.settle?.(now);
    if (beast.drag) state.scrape = beast.drag();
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
        (((Math.sin(tick * 12.9898 + seed * 78.233) * 43758.5453) % 1) + 1) % 1;
      const surge =
        0.5 + 0.5 * Math.sin(t * (2.1 + 1.5 * alert) + i * 1.7 + k * 0.6);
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
    /** Qual Firewall: a pisada, o fôlego e a voz são dele. */
    k,
    root,
    head,
    beam,
    animate,
    /** Anda a marcha própria neste quadro; devolve quantos pés pisaram. */
    march,
    gait: beast.gait,
    state,
    opticalOrigin: (target: T.Vector3) =>
      head.localToWorld(target.copy(emitter)),
    cycle,
    rooted: !!beast.rooted,
    /** Altura dos olhos no corpo montado, para enquadrar o menu. */
    eyeY: rest.y - (dog ? 0.37 : 0),
  };
}
