import { FrameClarity } from "./frameClarity";
import { KeyboardCapture } from "./keyboardCapture";
import { firewallOptics } from "./firewallOptics";
import {
  command,
  prefs,
  resolutions,
  save,
  shadowSizes,
  subscribe,
} from "./settings";
import { FramePacer } from "./framePacer";
import { memories, unlocked, remember } from "./memories";
import { narrator, reels, type RecallClock } from "./recall";
import { Theatre } from "./theatre";
import { senses, mind, detect } from "./perception";
import { Dialogue } from "./dialogue";
import { poseAt, shots, type IntroClock } from "./prologue";
import { prowl } from "./prowl";
import { MenuScore } from "./menuScore";
import {
  chaseTrack,
  cue as story,
  gates,
  onTrack,
  type FilmPose,
  type Gate,
  type Track,
} from "./coldOpen";
import { filmSet, type FilmSet } from "./filmSet";
import { panel, FieldMap } from "./records";
import { protocol, Probes } from "./protocols";
import {
  outcome,
  firstFragment,
  trust,
  checkpoint,
  history,
  empty,
  persist,
  crossing,
  beats,
  ownFace,
  files,
  count,
  type Line,
} from "./story";
import { dealFaces, isKai, nextFace } from "./badgePlan";
import { Badges } from "./badges";
import * as T from "three";
import { access } from "./access";
import { arrival } from "./arrival";
import { taskStation, type StationState } from "./taskStation";
import { TaskRun, intro, HANDOFF, type TaskEvent } from "./taskRun";
import { tuner, tune, nudge, match, type Tuner } from "./tuner";
import { liftCode, keypadPress } from "./keypad";
import { firstVoiceAt, nextVoiceAt } from "./audioAssets";
import { maul, type Maul } from "./maul";
import { onStage, type Stage } from "./mauler";
import { firewall, warden } from "./Firewall";
import {
  at,
  cells,
  neighbors,
  mid,
  index,
  orbs,
  patrol,
  spawnNode,
  hunterStart,
  records,
  start,
  path,
  center,
  levels,
  lift,
  loadFloor,
  slide,
  predict,
  keyLocation,
  clueSite,
  reinforcement,
  distance,
  nextStep,
  open,
  cell,
  N,
} from "./maze";
import { AudioEngine, type RoomSound } from "./AudioEngine";
import {
  CAPTURE,
  captureFov,
  captureLead,
  capturePulse,
  captureShake,
} from "./capture";
import { disposeSurfaces } from "./textures";
import {
  peripheral,
  architecture,
  haloTexture,
  torchOptics,
  torchSpace,
} from "./visuals";
import { initial, type HUD } from "./hud";
import { quarry } from "./quarry";
import { waif, WAIF_HEIGHT } from "./waif";
import {
  APPARITION_FRAMES,
  apparitionSheet,
  FEET_GAP,
  FIGURE_SPAN,
  FRAME_H,
  FRAME_W,
} from "./apparitions";
import {
  MIN_HORROR_GAP,
  SCARE_PRELUDE,
  apparitionAllowed,
  apparitionCrossing,
  apparitionKind,
  nextApparitionDelay,
  nextScareDelay,
  scareAllowed,
  scareFlash,
  scareMoment,
  apparitionMode,
  type ApparitionMode,
  type ApparitionKind,
} from "./horror";
import { canSprint, stepStamina } from "./stamina";
const captureRadius = 1.52;
const boardingDuration = 1;
const palette = [0x00f0ff, 0xff00aa, 0x21ff81, 0xffdc00, 0xff1539].map(
  (n) => new T.Color(n),
);
function readFloor() {
  try {
    const raw = localStorage.getItem(checkpoint);
    const n = Number(raw);
    if (raw !== null && Number.isInteger(n) && levels[n]) return n;
  } catch {
    return undefined;
  }
}
// Semente da planta desta campanha. Fica fora dos saves antigos: quem já
// tinha uma partida guardada só ganha uma planta nova.
const mapKey = "neon-pulse-map";
const newSeed = () => Math.floor(Math.random() * 0xffffffff) + 1;
function writeSeed(seed: number) {
  try {
    localStorage.setItem(mapKey, String(seed));
  } catch {}
  return seed;
}
function readSeed() {
  try {
    const n = Number(localStorage.getItem(mapKey));
    if (readFloor() !== undefined && Number.isInteger(n) && n > 0) return n;
  } catch {}
  return writeSeed(newSeed());
}
type TaskControl = "pump" | "a-" | "a+" | "b-" | "b+";
/** Tecla física → controle de segurar do painel aberto. */
function taskControl(code: string, key: string): TaskControl | "" {
  if (code === "Space") return "pump";
  if (code === "ArrowLeft" || key === "KeyA") return "a-";
  if (code === "ArrowRight" || key === "KeyD") return "a+";
  if (code === "ArrowUp" || key === "KeyW") return "b+";
  if (code === "ArrowDown" || key === "KeyS") return "b-";
  return "";
}

export class GameScene {
  private view = new T.PerspectiveCamera(CAPTURE.fov, 1, 0.045, 62);
  private scene = new T.Scene();
  private fog = new T.FogExp2(0x000405, 0.105);
  private haze = new T.Color().setRGB(0.0016, 0.0021, 0.0027);
  private corridorLight = new T.AmbientLight(0x9ea9c8, 0.009);
  private neon = palette[0].clone();
  private renderer: T.WebGLRenderer;
  readonly dialogue = new Dialogue();
  private audio?: AudioEngine;
  private light = new T.SpotLight(
    0xd6dfd2,
    torchOptics.intensity,
    torchOptics.range,
    torchOptics.angle,
    torchOptics.penumbra,
    1.5,
  );
  // Estúdio só na camada 1: retratos do menu e a câmera de captura.
  private studioKey = new T.DirectionalLight(0xd6e6ff, 2.7);
  private studioFill = new T.DirectionalLight(0x8098d0, 1.4);
  private studioRim = new T.DirectionalLight(0xffffff, 3);
  private map = haloTexture();
  private edge = peripheral();
  /** Crachás de quem morreu ali; +1 para a isca do Mímico. */
  private badges = new Badges(Math.max(...levels.map((l) => l.quota)) + 1);
  /** De quem é cada um, na ordem em que a Kai os encontra. */
  private faces: number[] = [];
  /** Crachá ao alcance, à espera de a mão chegar mais perto. */
  private within = { cell: -1, distance: Infinity };
  private lastHud?: HUD;
  private pressure = 0;
  private motionPref = matchMedia("(prefers-reduced-motion: reduce)");
  private get reduceMotion() {
    return this.motionPref.matches || this.video.calm;
  }
  private recoverAt = 0;
  private reinforcementAt = 0;
  private lastKeys = levels.map(() => -1);
  private surgeAt = 0;
  private remaining = new Set(orbs);
  private routePoints = new T.BufferAttribute(
    new Float32Array((N * N + 2) * 3),
    3,
  ).setUsage(T.DynamicDrawUsage);
  private guide = new T.Line(
    new T.BufferGeometry().setAttribute("position", this.routePoints),
    new T.LineBasicMaterial({ color: 0xcdffff }),
  );
  private access = access(this.map);
  private entry = arrival();
  /** Duas caixas: o andar 5 usa a segunda, do outro lado do mapa. */
  private stations = [taskStation(), taskStation()];
  private stationState: StationState[] = ["idle", "idle"];
  private run: TaskRun | null = null;
  private runVersion = -1;
  private tuner: Tuner | null = null;
  private deniedUntil = 0;
  /** Controles segurados no painel aberto (bomba e giros). */
  private taskKeys = new Set<string>();
  private seenTasks = new Set<string>();
  private taskCloseAt = 0;
  private live = { pressure: 0, a: 0, b: 0, ta: 0, tb: 0, match: 0, lock: 0 };
  private padResetAt = 0;
  private walls = new T.Group();
  private built = -1;

  private sprint = false;
  private savedFloor = readFloor();
  private mapSeed = readSeed();
  private builtSeed = 0;
  /** A planta atual já foi jogada; a próxima campanha sorteia outra. */
  private mapUsed = false;
  private floor = this.savedFloor ?? 0;
  private suspended = false;
  private log = history();
  get campaign() {
    return this.log;
  }
  private detected = false;
  private quietFor = 0;
  private ignoredAlert = 0;
  private exposedFor = 0;
  private track(
    event: "detections" | "ignoredIrisWarnings" | "deaths" | "echoWhispersSeen",
  ) {
    this.log.metrics[event]++;
    persist(this.log);
  }
  private trackPursuit(dt: number) {
    if (this.ui.trace === "detected") {
      if (!this.detected) this.track("detections");
      this.detected = true;
      this.quietFor = 0;
    } else if ((this.quietFor += dt) >= 1) this.detected = false;
    // Um aviso, no máximo uma infração. Dá tempo de soltar Shift ou apagar a luz.
    if (
      this.time < this.warningUntil &&
      this.ui.torch &&
      this.sprint &&
      this.ignoredAlert !== this.warningUntil
    ) {
      if ((this.exposedFor += dt) >= 0.55) {
        this.ignoredAlert = this.warningUntil;
        this.track("ignoredIrisWarnings");
      }
    } else this.exposedFor = 0;
  }
  private probes = new Probes();
  private lines: Line[] = [];
  private drainUntil = 0;

  private past: number[] = [];
  private lastNode = -1;
  private lastAcousticCell = -1;

  private rack = panel();
  private clueId = -1;
  private hackUntil = 0;
  private walking = false;
  private opticOrigin = new T.Vector3();
  private wave = new T.Mesh(
    new T.RingGeometry(0.976, 1, 72).rotateX(-Math.PI / 2),
    new T.MeshBasicMaterial({
      color: 0xbd4aff,
      transparent: true,
      opacity: 0.81,
      depthWrite: false,
      side: T.DoubleSide,
    }),
  );
  private nextBait = 0;
  private decoy = -1;
  private unsubscribe: () => void;
  private configure = () => {
    const p = prefs();
    const old = this.video;
    this.video = p;
    if (old.textures !== p.textures) {
      disposeSurfaces();
      this.scenery?.textures(p.textures);
    }
    if (old.reach !== p.reach) this.scenery?.reach(p.reach);
    const shadow = this.light.shadow;
    const size = shadowSizes[p.shadows];
    if (
      old.shadows !== p.shadows ||
      this.renderer.shadowMap.enabled !== !!size
    ) {
      const shadowsWereEnabled = this.renderer.shadowMap.enabled;
      shadow.dispose();
      shadow.map = null;
      shadow.mapSize.set(size || 512, size || 512);
      shadow.bias = -0.0008;
      shadow.normalBias = 0.025;
      this.renderer.shadowMap.type = T.PCFShadowMap;
      this.renderer.shadowMap.enabled = this.light.castShadow = size > 0;
      this.theatre?.shadows(size > 0);
      this.walls.traverse((o) => {
        if (o instanceof T.Mesh) o.material.needsUpdate = true;
      });
      if (this.scenery) this.warmScenery();
      // Ligar sombras depois do setup muda o programa PBR dos Firewalls;
      // aquece a variante com sombra para evitar engasgo na primeira aparição.
      if (!shadowsWereEnabled && this.renderer.shadowMap.enabled)
        for (const f of this.hunters) if (f) this.warmHunter(f);
    }
    if (
      old.resolution !== p.resolution ||
      old.adaptive !== p.adaptive ||
      old.textures !== p.textures ||
      old.reach !== p.reach ||
      old.shadows !== p.shadows ||
      old.smoothing !== p.smoothing ||
      old.vsync !== p.vsync ||
      old.frameLimit !== p.frameLimit
    ) {
      this.filterPatience = 1;
      this.filterBudget = true;
      this.slowFilter = 0;
      this.measureAfter = performance.now() + 1400;
      this.quality = 1;
      this.renderTier = 0;
      this.stalls = this.frames = this.sample = this.stable = 0;
      this.resize();
    }
    this.ui.muted = p.muted;
    this.audio?.apply(p);
    this.score?.apply(p);
    this.renderer.toneMappingExposure = p.brightness * 1.13;
    this.pacer.vsync = p.vsync;
    this.pacer.limit.fps = p.frameLimit;
    if (!p.showFps) this.ui.performance = "";
    else this.ui.performance ||= "FPS …";
    // Pausado, a cena atrás dos Ajustes já mostra a mudança.
    this.hidden = false;
    this.send();
  };
  private scenery?: ReturnType<typeof architecture>;
  private fieldMap: FieldMap;
  private prompted041 = false;
  private readingUntil = 0;
  private deferred = "";
  private target = -1;
  private makeHunter(i: number) {
    const model = i >= 3 ? protocol(i) : i === 2 ? warden() : firewall(i === 1);
    model.root.traverse((o) => {
      if (o instanceof T.Mesh && !o.material.transparent) o.castShadow = true;
    });
    const optics = firewallOptics(i, levels[i].tint);
    this.scene.add(optics.mesh);
    return {
      ...model,
      optics,
      tracking: false,
      brain: mind(),
      trail: -1,
      next: -1,
      wait: 0,
      patrol: 0,
      turn: 0,
      burst: 0,
      recharge: 0,
      // Curva fluida: direção real de marcha (gira com limite, faz arco) e a
      // última célula em que a próxima decisão já foi tomada antes do centro.
      heading: 0,
      cut: -1,
      // Ponto de partida do trecho atual (centro da última decisão).
      corner: { x: 0, z: 0, on: false },
      // Próximo grunhido/rosnado e quando pode rugir de novo ao descobrir a Kai.
      voiceAt: 0,
      roarAt: 0,
      // Voz tocando agora: início, fim e força (move a boca no ritmo).
      voiceFrom: 0,
      voiceTo: 0,
      voicePower: 0,
    };
  }
  // Cada andar monta só o seu Firewall; os anteriores são descartados ao trocar
  // de andar, e a ala auxiliar é recriada no mesmo lugar (sem custo no boot).
  private foes: (ReturnType<GameScene["makeHunter"]> | undefined)[] = [];
  private disposeHunter(hunter: GameScene["hunters"][number]) {
    const { root, optics } = hunter;
    this.scene.remove(root, optics.mesh);
    optics.mesh.geometry.dispose();
    optics.mesh.material.dispose();
    root.traverse((o) => {
      if (o instanceof T.Mesh) {
        if (o instanceof T.InstancedMesh) o.dispose();
        if (o instanceof T.SkinnedMesh) o.skeleton.dispose();
        o.geometry.dispose();
        o.material.map?.dispose();
        o.material.dispose();
      }
    });
  }
  private hunters: ReturnType<GameScene["makeHunter"]>[] = [];
  private warmTarget?: T.WebGLRenderTarget;
  private warmView = new T.PerspectiveCamera(62, 1, 0.045, 16);
  // O corredor é desenhado num alvo linear (FrameClarity) e, sem o filtro,
  // direto no canvas: são programas diferentes. Compila os dois e espera o
  // link aqui, atrás do menu, e não no primeiro quadro depois da abertura.
  private warmScenery() {
    const target = (this.warmTarget ??= new T.WebGLRenderTarget(8, 8)),
      previous = this.renderer.getRenderTarget();
    for (const output of [target, null]) {
      this.renderer.setRenderTarget(output);
      this.renderer.compile(this.scene, this.view);
    }
    this.renderer.setRenderTarget(previous);
    for (const program of this.renderer.info.programs ?? [])
      program.getUniforms();
  }
  // Um desenho mínimo com o modelo visível força upload de geometria,
  // instâncias, óptica e variantes de shader/sombra antes de entrar em cena.
  private warmHunter(hunter: GameScene["hunters"][number]) {
    const { root, optics } = hunter;
    const scene = this.scene;
    // A mão da Kai e a criança vão junto: também aparecem de surpresa.
    this.badges.rig.visible = true;
    const waif = this.waif.root,
      waifVisible = waif.visible,
      waifAt = waif.position.clone();
    const saved: [T.Object3D, boolean][] = [];
    for (const child of scene.children) {
      if (
        child === root ||
        child === waif ||
        child === optics.mesh ||
        (child as T.Light).isLight ||
        (child as T.Camera).isCamera ||
        child === this.light.target ||
        child === this.studioKey.target ||
        child === this.studioFill.target ||
        child === this.studioRim.target
      )
        continue;
      saved.push([child, child.visible]);
      child.visible = false;
    }
    const rootVisible = root.visible,
      opticsVisible = optics.mesh.visible,
      position = root.position.clone(),
      rotation = root.rotation.clone(),
      lightPosition = this.light.position.clone(),
      targetPosition = this.light.target.position.clone(),
      lightIntensity = this.light.intensity,
      autoUpdate = this.light.shadow.autoUpdate;
    const p = at(start);
    root.position.set(p.x, 1.52, p.z);
    root.rotation.set(0, 0, 0);
    root.visible = true;
    hunter.animate(0, 0, 10, 0);
    waif.position.set(p.x + 0.5, 0, p.z + 1);
    waif.visible = true;
    const camera = this.warmView;
    camera.layers.set(0);
    camera.position.set(p.x + 0.55, 1.9, p.z + 3.3);
    camera.lookAt(p.x, 1.5, p.z);
    camera.updateMatrixWorld();
    const origin = this.opticOrigin.set(p.x, 1.55, p.z);
    optics.aim(origin, p.x, p.z, 0, 8, 0.75, false, 0, true, false);
    optics.mesh.visible = true;
    this.light.position.set(p.x + 0.55, 1.9, p.z + 3.3);
    this.light.target.position.set(p.x, 1.35, p.z);
    this.light.target.updateMatrixWorld();
    this.light.intensity = torchOptics.intensity;
    this.light.shadow.autoUpdate = true;
    // O jogo renderiza a cena para um alvo linear (FrameClarity) ou direto no
    // canvas (sRGB + tone mapping); aquece as duas variantes de programa.
    const target = (this.warmTarget ??= new T.WebGLRenderTarget(8, 8)),
      previousTarget = this.renderer.getRenderTarget(),
      viewport = this.renderer.getViewport(new T.Vector4()),
      scissor = this.renderer.getScissorTest();
    this.renderer.setRenderTarget(target);
    this.renderer.render(scene, camera);
    this.renderer.setRenderTarget(null);
    this.renderer.setScissorTest(false);
    this.renderer.setViewport(0, 0, 8, 8);
    this.renderer.render(scene, camera);
    this.renderer.setViewport(viewport);
    this.renderer.setScissorTest(scissor);
    this.renderer.setRenderTarget(previousTarget);
    if (!previousTarget) this.renderer.clear();
    // Mantém o mapa de sombra já alocado; o próximo quadro real o atualiza.
    if (!autoUpdate) this.light.shadow.needsUpdate = true;
    this.light.shadow.autoUpdate = autoUpdate;
    this.light.intensity = lightIntensity;
    this.light.position.copy(lightPosition);
    this.light.target.position.copy(targetPosition);
    this.badges.rig.visible = false;
    waif.position.copy(waifAt);
    waif.visible = waifVisible;
    root.position.copy(position);
    root.rotation.copy(rotation);
    root.visible = rootVisible;
    optics.mesh.visible = opticsVisible;
    for (const [object, visible] of saved) object.visible = visible;
  }

  private keys = new Set<string>();
  private pos = { ...at(start) };
  private yaw = 0;
  private pitch = 0;
  private stride = 0;
  private tired = false;
  private ui = { ...initial };
  private last = 0;
  private time = 0;
  private boardingAt = 0;
  // Diretor dos sustos: horários absolutos em this.time e um fantasma por vez.
  private scareAt = Infinity;
  private apparitionAt = Infinity;
  private nextHorror = 0;
  private scareUntil = 0;
  // Prenúncio curto (luzes + som) antes do clarão; 0 = nenhum em andamento.
  private preScareUntil = 0;
  private scareStrikeAt = 0;
  private scareLast: { slot: number; kind: number } | null = null;
  private scareId = 0;
  // O vulto é um desenho; a criança, um corpo inteiro (waif.ts).
  private shade!: T.Sprite;
  private waif = waif();
  private ghost?: {
    body: T.Object3D;
    kind: ApparitionKind;
    mode: ApparitionMode;
    start: number;
    duration: number;
    side: -1 | 1;
    amplitude: number;
    x: number;
    z: number;
    rx: number;
    rz: number;
    frame: number;
    nextFrame: number;
    lateral: number;
    tiltAt: number;
    /** Quando a cabeça tombou (0 = ainda não). */
    tilted: number;
    aimed: number;
    vanishAt: number;
  };
  // Deixas do diretor: fim da última caçada, último crachá, tempo parado e o
  // rumo recente (para saber quando o jogador olhou para trás).
  private lastChaseAt = -Infinity;
  private lastCollectAt = -Infinity;
  private stillFor = 0;
  private yawRef = 0;
  private horrorTick = 0;
  private until = 0;
  private stamp = 0;
  readonly intro: IntroClock = {
    elapsed: 0,
    shot: -1,
    hold: 0,
    black: 1,
    lids: 0,
  };
  readonly recall: RecallClock = {
    floor: 0,
    elapsed: 0,
    shot: -1,
    hold: 0,
    black: 1,
    flash: 0,
  };
  /** Palco das memórias e da cabine; só existe durante a viagem. */
  private theatre?: Theatre;
  private rideTime = 0;
  /** Falso enquanto os materiais da cena ainda compilam, com a tela preta. */
  private stageReady = false;
  private track06?: Track;
  private gates06: Gate[] = [];
  private set06?: FilmSet;
  private film?: Pick<
    FilmPose,
    "x" | "y" | "z" | "yaw" | "pitch" | "roll" | "torch" | "lamp" | "strike"
  >;
  private filmAt = 0;
  private nextHint = 0;
  private guideUntil = 0;
  private waypoint = -1;
  private quality = 1;
  private minimumScale = 0.5;
  private renderTier = 0;
  private clarity = new FrameClarity();
  private filterBudget = true;
  /** Dobra a cada vez que a suavização pesou, para não ficar indo e voltando. */
  private filterPatience = 1;
  private pacer: FramePacer;
  private filterActive = false;
  private filterSupported = false;
  private slowFilter = 0;
  private measureAfter = 0;
  private video = prefs();
  private stalls = 0;
  private stable = 0;
  private sample = 0;
  private frames = 0;
  private hidden = false;
  private warningUntil = 0;
  constructor(
    private canvas: HTMLCanvasElement,
    mapCanvas: HTMLCanvasElement,
    private publish: (hud: HUD) => void,
    private updateSession: (reset?: boolean) => number,
    private openVideo: () => void,
  ) {
    this.fieldMap = new FieldMap(mapCanvas);
    remember(this.log.saved);
    this.scene.add(this.rack.mesh);
    this.renderer = new T.WebGLRenderer({
      canvas,
      antialias: false,
      powerPreference: "high-performance",
    });
    this.pacer = new FramePacer(
      this.loop,
      () => this.ui.status === "play",
      this.renderer.getContext() as WebGL2RenderingContext,
    );
    this.renderer.toneMapping = T.ReinhardToneMapping;
    this.renderer.outputColorSpace = T.SRGBColorSpace;
    this.filterSupported = this.renderer.extensions.has(
      "EXT_color_buffer_float",
    );
    this.unsubscribe = subscribe(this.configure);
    this.scene.fog = this.fog;
    this.scene.background = this.fog.color;
    this.scene.add(
      this.view,
      this.corridorLight,
      this.light,
      this.light.target,
    );
    const studio: [T.DirectionalLight, number, number, number][] = [
      [this.studioKey, 2.4, 3.2, 3.6],
      [this.studioFill, -3.2, 1.1, 2.4],
      [this.studioRim, -1.8, 2.7, -3.4],
    ];
    for (const [light, x, y, z] of studio) {
      light.position.set(x, y, z);
      light.target.position.set(0, 0.35, 0);
      light.layers.set(1);
      this.scene.add(light, light.target);
    }
    this.guide.frustumCulled = false;
    this.scene.add(
      this.walls,
      this.access.gate,
      this.entry.group,
      ...this.stations.map((box) => box.group),
      this.guide,
    );
    this.scene.add(this.wave);
    this.view.add(this.badges.rig);
    this.scene.add(this.badges.group, this.probes.mesh, this.edge.mesh);
    // Vulto: sprite sem iluminação e sem névoa, para surgir no escuro; a base
    // fica no chão (center 0,5 / 0).
    {
      const texture = new T.CanvasTexture(apparitionSheet());
      texture.colorSpace = T.SRGBColorSpace;
      texture.minFilter = T.LinearFilter;
      texture.magFilter = T.LinearFilter;
      texture.generateMipmaps = false;
      // Folha de quadros: cada quadro ocupa 1/APPARITION_FRAMES da largura.
      texture.repeat.set(1 / APPARITION_FRAMES, 1);
      const sprite = new T.Sprite(
        new T.SpriteMaterial({
          map: texture,
          transparent: true,
          depthWrite: false,
          fog: false,
          opacity: 0,
        }),
      );
      sprite.center.set(0.5, FEET_GAP);
      sprite.renderOrder = 4;
      sprite.visible = false;
      this.shade = sprite;
      this.scene.add(sprite, this.waif.root);
    }
    void quarry();
    this.resize();
    this.setup();
    this.configure();
    this.yaw = 0.46;
    this.pitch = -0.095;
    window.addEventListener("resize", this.resize);
    window.addEventListener("keydown", this.down);
    window.addEventListener("keyup", this.up);
    window.addEventListener("blur", this.pause);
    document.addEventListener("mousemove", this.mouse);
    document.addEventListener("pointerlockchange", this.lockChange);
    document.addEventListener("fullscreenchange", this.fullscreenChange);
    canvas.addEventListener("click", this.clickCanvas);
    canvas.addEventListener("contextmenu", this.context);
    canvas.addEventListener("mousedown", this.gameMouse);
    canvas.addEventListener("auxclick", this.gameMouse);
    canvas.addEventListener("dragstart", this.gameMouse);
    canvas.addEventListener("wheel", this.gameWheel, { passive: false });
    window.addEventListener("mouseup", this.gameMouse);
    this.pacer.start();
  }
  private resize = () => {
    this.hidden = false;
    const w = innerWidth,
      h = innerHeight,
      base = Math.min(
        devicePixelRatio,
        resolutions[this.video.resolution].width / w,
        resolutions[this.video.resolution].height / h,
      );
    const scaleFloor = [0.34, 0.28, 0.23, 0.18][this.renderTier];
    const pixelFloor = [400, 320, 256, 208][this.renderTier];
    this.minimumScale = Math.min(
      1,
      Math.max(scaleFloor, pixelFloor / (base * w)),
    );
    this.quality = Math.max(this.minimumScale, this.quality);
    const s = base * this.quality;
    const width = Math.max(1, Math.floor(w * s)),
      height = Math.max(1, Math.floor(h * s));
    if (this.canvas.width !== width || this.canvas.height !== height)
      this.renderer.setSize(width, height, false);
    this.view.aspect = w / h;
    this.view.updateProjectionMatrix();
  };
  private setup() {
    this.film = this.kill = undefined;
    for (const f of this.foes) if (f) f.state.maul = undefined;
    this.strike06();
    this.audio?.voice();
    this.audio?.resetRoomAudio();
    this.access.setFloor(this.floor);
    this.entry.setFloor(this.floor);
    for (const box of this.stations) box.hide();
    this.stationState = ["idle", "idle"];
    this.run = null;
    this.runVersion = -1;
    this.tuner = null;
    this.taskKeys.clear();
    this.taskCloseAt = 0;
    this.ui.task = "";
    this.ui.panel = null;
    this.ui.tune = null;
    this.ui.taskGoal = "";
    this.padResetAt = 0;
    this.lastAcousticCell = -1;
    this.decoy = -1;
    this.prompted041 = false;
    this.studioRim.color
      .setHex(levels[this.floor].tint)
      .lerp(new T.Color(0xeaf2ff), 0.3);
    if (this.floor !== this.built || this.mapSeed !== this.builtSeed) {
      loadFloor(this.floor, this.mapSeed);
      if (this.built >= 0) {
        const old = this.foes[this.built];
        if (old) this.disposeHunter(old);
        this.foes[this.built] = undefined;
      }
      const oldWing = this.hunters[1];
      if (oldWing) this.disposeHunter(oldWing);
      const active = (this.foes[this.floor] ??= this.makeHunter(this.floor));
      // Camada 1: luzes de estúdio e câmera de captura/menu.
      active.root.traverse((o) => o.layers.enable(1));
      const wing = this.makeHunter(this.floor);
      wing.root.visible = false;
      this.hunters = [active, wing];
      this.scene.add(wing.root);
      this.scene.add(active.root);
      for (const o of this.walls.children)
        if (o instanceof T.Mesh || o instanceof T.Line) {
          if (o instanceof T.InstancedMesh) o.dispose();
          o.geometry.dispose();
          o.material.dispose();
        }
      this.walls.clear();
      this.scenery?.dispose();
      this.scenery = architecture(
        this.walls,
        this.neon,
        this.floor,
        Math.max(1, this.renderer.capabilities.getMaxAnisotropy()),
        this.video.textures,
        this.video.reach,
        this.mapSeed,
      );
      this.badges.load(this.scenery.badges);
      this.built = this.floor;
      this.builtSeed = this.mapSeed;
      this.warmScenery();
      // Prepara ambos os Firewalls (ativo e reforço) fora do quadro de jogo.
      for (const f of this.hunters) this.warmHunter(f);
    }
    this.closeTheatre();
    this.detected = false;
    this.boardingAt = 0;
    this.quietFor = this.ignoredAlert = this.exposedFor = 0;
    this.readingUntil = 0;
    this.deferred = "";
    this.wave.visible = false;
    this.nextBait = 6;
    this.walking = false;
    this.hackUntil = 0;
    this.clueId = clueSite(this.floor);
    this.rack.show(
      this.floor,
      !!(this.log.saved & (1 << this.floor)),
      !!(this.log.burned & (1 << this.floor)),
    );
    this.probes.reset(this.floor);
    this.lines = [];
    this.past = [];
    this.lastNode = -1;
    this.guideUntil = 0;
    this.drainUntil = this.recoverAt = 0;
    this.fieldMap.reset();
    this.access.reset();
    this.badges.reset();
    this.faces = dealFaces(this.floor, this.mapSeed);
    this.within.cell = -1;
    this.warningUntil = this.pressure = this.surgeAt = 0;
    this.resetHorror();
    this.time =
      this.yaw =
      this.pitch =
      this.stride =
      this.until =
      this.nextHint =
        0;
    this.tired = this.sprint = false;
    this.keys.clear();
    this.fieldMap.expand(false);
    this.pos = { ...at(start) };
    this.fieldMap.visit(start);
    this.frames = this.sample = this.stalls = this.stable = 0;
    this.slowFilter = 0;
    this.measureAfter = performance.now() + 1400;
    this.ui = {
      ...initial,
      floor: this.floor,
      canContinue:
        this.savedFloor !== undefined || !!(this.log.saved | this.log.burned),
      evidence: this.log.saved,
      burned: this.log.burned,
      shared: this.log.shared,
      muted: this.ui.muted,
      locked: document.pointerLockElement === this.canvas,
    };
    this.remaining = new Set(orbs);

    this.target = -1;

    this.previousHunterStart = hunterStart(
      this.floor,
      this.previousHunterStart,
    );
    this.spawn(this.hunters[0], this.previousHunterStart);
    this.hunters[1].next = -1;
    this.hunters[1].root.visible = false;
    this.route();
  }
  private previousHunterStart = -1;
  private spawn(f: GameScene["hunters"][number], i: number) {
    const p = at(i);
    f.root.position.set(p.x, 1.52, p.z);
    f.state.travel = f.state.drive = f.turn = f.burst = f.recharge = 0;
    f.heading = 0;
    f.cut = -1;
    f.corner.on = false;
    // Quem já estava no andar fica quieto até a Kai sair andando; o rugido de
    // descoberta não espera. O reforço chega no meio da partida e se anuncia.
    f.voiceAt = firstVoiceAt(this.time, f === this.hunters[0], Math.random());
    f.roarAt = 0;
    f.voiceTo = 0;
    f.state.voice = 0;
    f.root.rotation.set(0, 0, 0);
    f.brain = mind();
    if (this.floor === 6) f.brain.nextPing = 2;
    f.trail = -1;
    f.tracking = f.optics.mesh.visible = false;
    f.next = i;
    f.wait = 0;
    f.patrol = 0;
  }
  private route() {
    const from = index(this.pos.x, this.pos.z);
    const points =
      this.ui.objective !== "memory"
        ? path(from, this.target)
        : path(from, this.remaining).slice(0, this.floor === 0 ? 5 : 3);
    this.waypoint = points[1] ?? points[0];
    if (this.ui.objective === "gate" && from === center)
      this.waypoint = center + 1;
    let n = 0;
    if (points.length === 1)
      this.routePoints.setXYZ(n++, this.pos.x, 0.035, this.pos.z);
    for (const i of points) {
      const p = at(i);
      this.routePoints.setXYZ(n++, p.x, 0.035, p.z);
    }
    if (this.ui.objective === "gate") {
      const gate = at(center);
      this.routePoints.setXYZ(n++, gate.x + 1.76, 0.035, gate.z);
    }
    this.guide.geometry.setDrawRange(0, n);
    this.routePoints.clearUpdateRanges();
    this.routePoints.addUpdateRange(0, n * 3);
    this.routePoints.needsUpdate = true;
  }
  private resetHorror() {
    this.scareUntil = 0;
    this.preScareUntil = 0;
    this.scareStrikeAt = 0;
    this.dismissGhost();
    this.scareAt = nextScareDelay(this.floor, true);
    this.apparitionAt = nextApparitionDelay(this.floor, true);
    this.nextHorror = 0;
    this.lastChaseAt = this.lastCollectAt = -Infinity;
    this.stillFor = 0;
    this.yawRef = this.yaw;
    this.horrorTick = this.time;
  }
  private clearScare() {
    this.ui.scare = null;
    this.scareUntil = 0;
    this.preScareUntil = 0;
    this.scareStrikeAt = 0;
  }
  // Interrompe o que estiver na tela sem reagendar: pausa, terminal, captura ou saída.
  private cancelSusto() {
    this.clearScare();
    this.dismissGhost();
  }
  private dismissGhost() {
    this.shade.visible = this.waif.root.visible = false;
    this.shade.material.opacity = 0;
    this.ghost = undefined;
  }
  // Diretor dos sustos: um evento por vez, com folga mínima e portões de tensão.
  // A aparição só acontece em exploração calma; o clarão é armado com um breve
  // prenúncio e só cai se o jogador não estiver sendo caçado nem com a pressão
  // alta. Se a caçada começar no meio, o prenúncio é cancelado e o clarão espera.
  private tickHorror() {
    const t = this.time,
      u = this.ui;
    if (u.scare && t >= this.scareUntil) {
      u.scare = null;
      this.send();
    }
    if (u.scene || u.opening || this.boardingAt) {
      // Diálogo ou viagem no meio do prenúncio: cancela e tenta mais tarde,
      // para o clarão não cair colado no fim da fala.
      if (this.scareStrikeAt) {
        this.preScareUntil = 0;
        this.scareStrikeAt = 0;
        this.scareAt = Math.max(this.scareAt, t + 3.5);
      }
      return;
    }
    const detected = u.trace === "detected";
    const dt = Math.min(0.25, Math.max(0, t - this.horrorTick));
    this.horrorTick = t;
    if (detected || this.pressure > 0.4) this.lastChaseAt = t;
    this.stillFor = this.walking ? 0 : this.stillFor + dt;
    const turn = Math.atan2(
      Math.sin(this.yaw - this.yawRef),
      Math.cos(this.yaw - this.yawRef),
    );
    this.yawRef += turn * (1 - Math.exp(-dt / 0.45));
    const calm = {
      sprinting: this.sprint,
      sinceChase: t - this.lastChaseAt,
    };
    // Se o prenúncio já estava armado, ele manda: ou vira susto, ou é adiado.
    if (this.scareStrikeAt) {
      if (!scareAllowed(this.pressure, detected, calm)) {
        this.scareStrikeAt = 0;
        this.preScareUntil = 0;
        // A caçada passou por cima: o clarão espera o jogador respirar de novo.
        this.scareAt = Math.max(this.scareAt, t + 3.5);
        return;
      }
      if (t < this.scareStrikeAt) return;
      this.fireScare();
      return;
    }
    if (t < this.nextHorror) return;
    if (
      t >= this.apparitionAt &&
      !this.ghost &&
      apparitionAllowed(this.pressure, detected, calm)
    ) {
      if (this.spawnApparition()) {
        this.apparitionAt = t + nextApparitionDelay(this.floor, false);
        this.nextHorror = t + MIN_HORROR_GAP;
        return;
      }
      this.apparitionAt = t + 1.2;
    }
    if (u.scare || this.ghost) return;
    // O clarão espera uma deixa (olhar para trás, crachá, ficar parado).
    const moment = scareMoment({
      ...calm,
      pressure: this.pressure,
      detected,
      armedFor: t - this.scareAt,
      turn,
      sinceCollect: t - this.lastCollectAt,
      still: this.stillFor,
    });
    if (moment === "now") {
      this.yawRef = this.yaw;
      this.fireScare();
    } else if (moment === "prelude") {
      // Prenúncio: luzes falhando e sussurro ascendente antes do corte.
      this.preScareUntil = t + SCARE_PRELUDE;
      this.scareStrikeAt = this.preScareUntil;
      this.audio?.scareCue(SCARE_PRELUDE);
    }
  }
  private fireScare() {
    const t = this.time;
    const drop = scareFlash(this.scareLast);
    this.scareLast = { slot: drop.slot, kind: drop.kind };
    this.ui.scare = { ...drop, id: ++this.scareId };
    this.scareUntil = t + drop.duration;
    this.preScareUntil = 0;
    this.scareStrikeAt = 0;
    this.scareAt = t + nextScareDelay(this.floor, false);
    this.nextHorror = t + MIN_HORROR_GAP;
    this.audio?.jumpscare(drop.kind);
    this.send();
  }
  private spawnApparition() {
    const kind = apparitionKind(this.floor),
      child = kind === "child";
    const mode = apparitionMode();
    const sin = Math.sin(this.yaw),
      cos = Math.cos(this.yaw);
    const fx = -sin,
      fz = -cos;
    let rx = cos,
      rz = -sin,
      doorway = false;
    // A que observa fica longe, no fundo do corredor; a que atravessa, mais perto.
    // A criança vem mais para perto: é o rosto dela que assusta.
    const near = child
        ? mode === "watcher"
          ? 5
          : 4.2
        : mode === "watcher"
          ? 5.5
          : 5.8,
      far = child
        ? mode === "watcher"
          ? 7.4
          : 9.4
        : mode === "watcher"
          ? 9.5
          : 10;
    let site = -1,
      px = 0,
      pz = 0;
    for (let attempt = 0; attempt < 32 && site < 0; attempt++) {
      // Nas primeiras tentativas ela procura o cruzamento mais próximo.
      const reach =
          child && mode === "crosser" && attempt < 14 ? near + 1.6 : far,
        depth = near + Math.random() * (reach - near),
        off = (Math.random() - 0.5) * (mode === "watcher" ? 1.6 : 3.2);
      const x = this.pos.x + fx * depth + rx * off,
        z = this.pos.z + fz * depth + rz * off;
      const id = index(x, z);
      if (!open(id)) continue;
      // Quem observa fica no ponto sorteado; quem atravessa, no meio do vão.
      const c = at(id),
        dx = (mode === "watcher" ? x : c.x) - this.pos.x,
        dz = (mode === "watcher" ? z : c.z) - this.pos.z,
        d = Math.hypot(dx, dz);
      if (d < near - 0.4 || d > far) continue;
      const ahead = -dx * sin - dz * cos,
        lateral = dx * cos - dz * sin;
      if (
        ahead < Math.min(4.8, near - 0.1) ||
        Math.abs(lateral) > ahead * 0.62 + 0.9
      )
        continue;
      if (!this.visible(dx, dz, 0.3)) continue;
      if (mode === "watcher") {
        // Quem observa fica no ponto exato da linha de visão, dentro do
        // corredor e sem nenhuma quina na frente (teste sem folga de raio).
        // No eixo transversal ela fica no meio da passarela.
        const alongX = Math.abs(fx) > Math.abs(fz);
        px = alongX ? x : c.x;
        pz = alongX ? c.z : z;
        if (!this.visible(px - this.pos.x, pz - this.pos.z, 0)) continue;
        if (
          !this.visible(
            px - this.pos.x + rx * 0.4,
            pz - this.pos.z + rz * 0.4,
            0,
          )
        )
          continue;
        if (
          !this.visible(
            px - this.pos.x - rx * 0.4,
            pz - this.pos.z - rz * 0.4,
            0,
          )
        )
          continue;
      } else {
        px = c.x;
        pz = c.z;
        if (child) {
          // Ela sai de um corredor lateral e some no outro. Só quando não há
          // cruzamento à vista é que atravessa de parede a parede.
          const alongX = Math.abs(fx) > Math.abs(fz),
            step = alongX ? N : 1;
          doorway = open(id - step) && open(id + step);
          if (!doorway && attempt < 24) continue;
          rx = alongX ? 0 : Math.sign(cos) || 1;
          rz = alongX ? -Math.sign(sin) || 1 : 0;
        }
      }
      site = id;
    }
    if (site < 0) return false;
    const c = { x: px, z: pz },
      crossing = apparitionCrossing(kind);
    let body: T.Object3D;
    if (child) {
      body = this.waif.root;
      body.scale.setScalar((1.16 + Math.random() * 0.12) / WAIF_HEIGHT);
      // Parada, de frente para o jogador; correndo, de frente para onde vai.
      body.rotation.y =
        mode === "watcher"
          ? Math.atan2(this.pos.x - c.x, this.pos.z - c.z)
          : Math.atan2(-crossing.side * rx, -crossing.side * rz);
      if (!doorway && mode === "crosser") {
        crossing.duration *= 1.55 / crossing.amplitude;
        crossing.amplitude = 1.55;
      }
    } else {
      // Altura real da figura; o quadro inteiro é maior (folga dos pés).
      const frameH = (2.3 + Math.random() * 0.3) / FIGURE_SPAN,
        sprite = this.shade;
      sprite.scale.set((frameH * FRAME_W) / FRAME_H, frameH, 1);
      sprite.material.opacity = 0;
      sprite.material.rotation = 0;
      body = sprite;
    }
    body.position.set(c.x, 0, c.z);
    body.visible = true;
    const t = this.time;
    this.ghost = {
      body,
      kind,
      mode,
      start: t,
      duration:
        mode === "watcher" ? 4.5 + Math.random() * 2.5 : crossing.duration,
      side: crossing.side,
      amplitude: crossing.amplitude,
      x: c.x,
      z: c.z,
      rx,
      rz,
      frame: mode === "watcher" ? 0 : 3,
      nextFrame: t,
      lateral: mode === "watcher" ? 0 : crossing.side * crossing.amplitude,
      tiltAt: t + 1.1 + Math.random() * 1.6,
      tilted: 0,
      aimed: 0,
      vanishAt: 0,
    };
    this.setGhostFrame(this.ghost.frame);
    if (mode === "crosser")
      this.audio?.apparition(kind, crossing.side, this.ghost.duration);
    return true;
  }
  private setGhostFrame(frame: number) {
    const g = this.ghost;
    if (!g) return;
    g.frame = frame;
    if (frame === 1) g.tilted = this.time;
    if (g.kind === "shadow")
      this.shade.material.map!.offset.x = frame / APPARITION_FRAMES;
  }
  // Some num espasmo: troca para o quadro torto, pisca e desaparece.
  private vanishGhost(t: number) {
    const g = this.ghost;
    if (!g || g.vanishAt) return;
    g.vanishAt = t;
    this.setGhostFrame(2);
    if (g.mode === "watcher") {
      const dx = g.body.position.x - this.pos.x,
        dz = g.body.position.z - this.pos.z;
      const side =
        dx * Math.cos(this.yaw) - dz * Math.sin(this.yaw) < 0 ? -1 : 1;
      this.audio?.apparition(g.kind, side, 0.45);
    }
  }
  // Duas maneiras de assombrar:
  // - "watcher": parada no fundo do corredor, imóvel. Tomba a cabeça num
  //   estalo. Some se o jogador chegar perto, mirar a lanterna nela ou depois
  //   de alguns segundos.
  // - "crosser": atravessa o corredor: o vulto em stop-motion, a criança
  //   correndo de verdade, com a cabeça virada para o jogador.
  // Com movimento reduzido: sem tremulação nem passos, só surge e some.
  private updateApparition(t: number) {
    const g = this.ghost;
    if (!g) return;
    const calm = this.reduceMotion;
    const pos = g.body.position;
    const dx = pos.x - this.pos.x,
      dz = pos.z - this.pos.z,
      dist = Math.hypot(dx, dz) || 1;
    // Lanterna: o quanto ela está dentro do cone.
    const facing = (-dx * Math.sin(this.yaw) - dz * Math.cos(this.yaw)) / dist;
    const lit = this.ui.torch
      ? T.MathUtils.smoothstep(facing, Math.cos(0.45), Math.cos(0.26))
      : 0;
    const age = t - g.start;
    const VANISH = 0.2;
    if (g.vanishAt) {
      if (t - g.vanishAt >= VANISH) {
        this.dismissGhost();
        return;
      }
    } else if (g.mode === "watcher") {
      // Na mira da lanterna ela aguenta um pouco, encarando, antes de sumir.
      g.aimed = lit > 0.6 && age > 0.5 ? g.aimed + (t - g.nextFrame) : 0;
      g.nextFrame = t;
      if (age >= g.duration || dist < 4.2 || g.aimed > 1.6) this.vanishGhost(t);
      else if (!calm && g.frame === 0 && (t >= g.tiltAt || g.aimed > 0.8)) {
        this.setGhostFrame(1);
        const dx = g.x - this.pos.x,
          dz = g.z - this.pos.z;
        this.audio?.whisper(
          g.kind,
          (dx * Math.cos(this.yaw) - dz * Math.sin(this.yaw)) /
            Math.max(0.01, Math.hypot(dx, dz)),
        );
      }
    } else {
      const p = age / g.duration;
      if (p >= 1) this.vanishGhost(t);
      else if (calm) g.lateral = 0;
      else {
        // Desliza a cada quadro; só o desenho do passo troca em ciclos.
        g.lateral = g.side * g.amplitude * (1 - 2 * p);
        const cycle = [3, 4, 5, 4];
        const frame = cycle[Math.floor(age / 0.085) % cycle.length];
        if (frame !== g.frame) this.setGhostFrame(frame);
      }
    }
    pos.set(g.x + g.rx * g.lateral, 0, g.z + g.rz * g.lateral);
    let alpha = Math.min(1, age / 0.35);
    if (g.vanishAt) {
      const v = (t - g.vanishAt) / VANISH;
      alpha = calm ? 1 - v : Math.floor(t * 30) % 2 ? 1 : 0.2;
    } else if (!calm && age < 0.35) {
      // Surge falhando, como sinal ruim.
      alpha = Math.floor(t * 24) % 3 === 0 ? 0.15 : alpha;
    }
    if (g.kind === "child") {
      const running = g.mode === "crosser" && !calm,
        // Ângulo do pescoço até o jogador, no espaço do corpo dela.
        look =
          Math.atan2(this.pos.x - pos.x, this.pos.z - pos.z) -
          g.body.rotation.y;
      this.waif.pose({
        age,
        travel: running
          ? g.amplitude * g.side * (g.side - g.lateral / g.amplitude)
          : 0,
        run: running ? 1 : 0,
        gaze: T.MathUtils.clamp(
          Math.atan2(Math.sin(look), Math.cos(look)),
          -1.75,
          1.75,
        ),
        // O pescoço tomba num estalo.
        gape: g.tilted ? Math.min(1, (t - g.tilted) / 0.11) : 0,
        fit: g.vanishAt && !calm ? 1 : 0,
        fade: alpha,
        pale: this.ui.torch ? 0.75 + 0.55 * lit : 0.5,
        calm,
      });
      return;
    }
    // Sem lanterna é só um vulto; no feixe, aparece por inteiro.
    const sprite = this.shade.material;
    sprite.color.setScalar(this.ui.torch ? 0.62 + 0.38 * lit : 0.4);
    sprite.opacity = 0.97 * alpha;
    sprite.rotation =
      calm || g.mode === "watcher" ? 0 : g.side * 0.03 * Math.sin(age * 9);
  }
  // O React só redesenha a interface quando algo visível muda. Valores
  // contínuos vão arredondados à precisão que a tela mostra: parada, com
  // fôlego cheio, a interface não é redesenhada nenhuma vez.
  private send() {
    this.ui.bond = trust(this.log);
    const next = { ...this.ui };
    next.energy = Math.ceil(next.energy);
    next.timer = Math.round(next.timer * 100) / 100;
    next.flash = Math.round(next.flash * 40) / 40;
    next.threat = Math.round(next.threat * 20) / 20;
    next.boarding = Math.round(next.boarding * 50) / 50;
    next.transfer = Math.round(next.transfer * 100) / 100;
    if (next.scan >= 0) next.scan = Math.round(next.scan * 100) / 100;
    if (next.bearing !== null)
      next.bearing = Math.round(next.bearing * 40) / 40;
    const prev = this.lastHud;
    if (
      prev &&
      (Object.keys(next) as (keyof HUD)[]).every((k) => prev[k] === next[k])
    )
      return;
    this.lastHud = next;
    this.publish(next);
  }
  private say(msg: string) {
    if (this.time < this.readingUntil) {
      this.deferred = msg;
      return;
    }
    this.present("ÍRIS", msg);
  }
  private present(speaker: string, msg: string) {
    if (speaker === "THE ECHO") this.track("echoWhispersSeen");
    this.ui.speaker = speaker;
    this.ui.msg = msg;
    const tense = trust(this.log) < 0 || (!this.ui.scene && this.ui.act >= 1);
    const speech = this.audio?.line(speaker, msg) ?? 0;
    const duration = this.dialogue.start(
      speaker,
      msg,
      this.time,
      tense,
      speech,
    );
    this.until =
      this.time +
      Math.max(2.5, 0.9 + msg.length * 0.048, duration + 1.3, speech + 0.25);
  }
  private advanceText() {
    if (this.ui.opening) {
      const i = this.intro.shot;
      if (i >= 0 && (!this.dialogue.finish() || this.reduceMotion))
        this.intro.elapsed = shots[i].end;
    } else if (this.ui.recall) {
      const { floor, shot } = this.recall;
      if (shot >= 0 && (!this.dialogue.finish() || this.reduceMotion))
        this.recall.elapsed = reels[floor].shots[shot].end;
    } else if (this.ui.msg && (!this.dialogue.finish() || this.reduceMotion)) {
      this.until = this.readingUntil = 0;
    }
  }
  private clickCanvas = () => {
    if (this.ui.status !== "play" || this.ui.terminal || this.ui.task) return;
    this.advanceText();
    if (!this.ui.locked) this.lock();
  };
  private lock = () => {
    if (this.ui.status === "play") {
      if (command("ControlLeft") && !this.keyboardCapture.active) {
        this.pause();
        this.ui.controlGate = "blocked";
        this.send();
        return;
      }
      try {
        this.canvas.requestPointerLock()?.catch(() => {});
      } catch {
        /* Q/E continuam disponíveis */
      }
    }
  };
  private keyboardCapture = new KeyboardCapture();
  private fullscreenChange = () => {
    if (!document.fullscreenElement) {
      this.keyboardCapture.release();
      this.pause();
    }
  };
  private resumeOnEscUp = false;
  private unlockGuardUntil = 0;
  private lockChange = () => {
    const was = this.ui.locked;
    this.ui.locked = document.pointerLockElement === this.canvas;
    if (
      was &&
      !this.ui.locked &&
      this.ui.status === "play" &&
      !this.ui.terminal &&
      !this.ui.task
    ) {
      // O navegador pode soltar o mouse antes de entregar o mesmo Esc.
      // O keyup encerra a proteção. Alguns navegadores consomem a tecla inteira.
      this.unlockGuardUntil = performance.now() + 180;
      this.pause();
      return;
    }
    if (
      this.ui.locked &&
      (this.ui.status !== "play" || this.ui.terminal || this.ui.task)
    )
      document.exitPointerLock();
    this.send();
  };
  private mouse = (e: MouseEvent) => {
    if (this.ui.status === "menu")
      this.gazeAt.set(
        T.MathUtils.clamp((e.clientX / innerWidth - 0.72) * 0.75, -0.5, 0.3),
        T.MathUtils.clamp((e.clientY / innerHeight - 0.42) * 0.5, -0.2, 0.25),
      );
    if (
      this.ui.status !== "play" ||
      this.ui.opening ||
      this.ui.terminal ||
      this.ui.task ||
      this.ui.scene ||
      !this.ui.locked
    )
      return;
    const p = prefs();
    this.yaw -= e.movementX * 0.0023 * p.sensitivity;
    this.pitch = T.MathUtils.clamp(
      this.pitch - e.movementY * 0.0021 * p.sensitivity * (p.invert ? -1 : 1),
      -1.18,
      1.18,
    );
  };
  private resetCampaign() {
    this.suspended = false;
    this.floor = 0;
    // Cada campanha tem a sua planta. A que está pronta atrás do menu serve
    // para a primeira; depois de jogada, a próxima sorteia outra.
    if (this.mapUsed) this.mapSeed = writeSeed(newSeed());
    // A abertura corre até o elevador: sorteia de novo se a reta foi lacrada.
    for (let i = 0; i < 12; i++) {
      loadFloor(0, this.mapSeed);
      if (chaseTrack()) break;
      this.mapSeed = writeSeed(newSeed());
    }
    this.mapUsed = false;
    this.savedFloor = undefined;
    try {
      localStorage.removeItem(checkpoint);
    } catch {}
    this.log = empty();
    persist(this.log);
    this.updateSession(true);
  }
  newCampaign = () => {
    this.resetCampaign();
    this.startGame(true);
  };
  private gateFresh = false;
  private startRequest = 0;
  retryControls = () => this.startGame(this.gateFresh);
  safeControls = () => {
    const keys = { ...prefs().keys };
    const alternative = ["KeyC", "Mouse2", "KeyV", "KeyB", "KeyZ"].find(
      (code) => !Object.values(keys).includes(code),
    )!;
    for (const action of Object.keys(keys) as (keyof typeof keys)[])
      if (keys[action] === "ControlLeft") keys[action] = alternative;
    save({ keys });
    this.retryControls();
  };
  startGame = async (fresh = false) => {
    if (this.ui.controlGate === "waiting") return;
    this.gateFresh = fresh;
    const request = ++this.startRequest;
    if (command("ControlLeft")) {
      this.ui.controlGate = "waiting";
      this.send();
      const captured = await this.keyboardCapture.acquire();
      if (request !== this.startRequest) return;
      if (!captured) {
        this.ui.controlGate = "blocked";
        this.send();
        return;
      }
    }
    this.ui.controlGate = "";
    this.beginGame(fresh);
  };
  private beginGame = (fresh = false) => {
    this.resumeOnEscUp = false;
    this.unlockGuardUntil = 0;
    const paused = this.ui.status === "pause" || this.suspended;
    this.suspended = false;
    if (this.ui.status === "win") {
      this.resetCampaign();
      fresh = true;
    }
    const retry = this.ui.status === "dead";
    if (!paused) {
      this.saveFloor(this.floor);
      this.setup();
      this.mapUsed = true;
    }
    if (
      !this.audio &&
      typeof AudioContext !== "undefined" &&
      navigator.userActivation?.hasBeenActive !== false
    )
      this.audio = new AudioEngine();
    this.audio?.apply(prefs());
    this.audio?.resume();
    this.ui.status = "play";
    if (paused && this.ui.scene) this.render();
    this.last = performance.now();
    if (!paused) {
      if (retry) {
        this.entry.open(this.time);
        this.say("Você voltou. " + levels[this.floor].intro);
      } else if (fresh && (this.track06 = chaseTrack())) {
        this.ui.opening = true;
        Object.assign(this.intro, {
          elapsed: 0,
          shot: -1,
          hold: 0,
          black: 1,
          lids: 0,
        });
        this.gates06 = gates(this.track06);
        this.strike06();
        this.set06 = filmSet(this.track06);
        this.scene.add(this.set06.group);
        this.filmAt = -1;
        this.ui.torch = false;
      } else this.arrive();
    }
    this.send();
    this.lock();
  };
  pause = () => {
    this.resumeOnEscUp = false;
    this.taskKeys.clear();
    if (this.ui.status !== "play") return;
    this.keyboardCapture.release();
    // O fantasma congela com o tempo e retoma de onde parou; o clarão some.
    this.clearScare();
    this.ui.locked = false;
    this.ui.status = "pause";
    this.keys.clear();
    this.intro.hold = this.recall.hold = 0;
    this.fieldMap.expand(false);
    this.audio?.pause();
    if (document.pointerLockElement === this.canvas) document.exitPointerLock();
    this.send();
  };
  menu = () => {
    this.startRequest++;
    this.ui.controlGate = "";
    this.keyboardCapture.release();
    if (this.ui.status === "win") this.resetCampaign();
    this.audio?.pause();
    this.hidden = false;
    this.suspended = this.ui.status === "pause";
    if (this.suspended) this.ui.status = "menu";
    else this.setup();
    this.send();
  };
  mute = () => {
    save({ muted: !prefs().muted });
  };
  private context = (e: MouseEvent) => e.preventDefault();
  private gameWheel = (e: WheelEvent) => {
    if (this.ui.status === "play" && this.ui.locked && e.ctrlKey)
      e.preventDefault();
  };
  private gameMouse = (e: MouseEvent) => {
    if (this.ui.status !== "play" || this.ui.terminal || this.ui.task) return;
    if (e.type === "dragstart" || e.type === "auxclick" || e.button !== 0) {
      if (e.currentTarget === this.canvas || this.ui.locked) e.preventDefault();
    }
    if (e.button !== 2) return;
    const action = command("Mouse2");
    if (!action) return;
    if (e.type === "mouseup") this.keys.delete(action);
    if (e.type === "mousedown")
      this.down(new KeyboardEvent("keydown", { code: "Mouse2" }));
  };
  /** Tecla 1–N ou clique num painel de task. */
  taskInput = (i: number, side?: "left" | "right") => {
    const u = this.ui;
    if (u.status !== "play" || u.task !== "board" || !this.run || u.liftCode)
      return;
    u.denied = false;
    this.taskEvents(this.run.press(i, this.time, side));
    this.syncPanel();
    this.send();
  };
  /** Botões de segurar na tela: bomba da válvula e giros da sintonia. */
  taskHold = (control: TaskControl, on: boolean) => {
    if (on && this.ui.status === "play" && this.ui.task)
      this.taskKeys.add(control);
    else this.taskKeys.delete(control);
  };
  /** Roda do mouse sobre um botão giratório da sintonia. */
  taskNudge = (control: "a" | "b", steps: number) => {
    if (this.ui.task !== "tune" || !this.tuner) return;
    nudge(this.tuner, control, steps);
  };
  /** Valores contínuos do painel aberto; o painel lê por requestAnimationFrame. */
  taskLive = () => {
    const l = this.live,
      t = this.tuner;
    l.pressure = this.run?.pressure() ?? 0;
    if (t) {
      l.a = t.a;
      l.b = t.b;
      l.ta = t.ta;
      l.tb = t.tb;
      l.match = match(t);
      l.lock = t.lock;
    }
    return l;
  };
  /** O HUD só recebe um painel novo quando algo discreto mudou. */
  private syncPanel() {
    const run = this.run;
    if (!run || run.version === this.runVersion) return;
    this.runVersion = run.version;
    this.ui.panel = run.view();
    this.ui.taskGoal = run.goal();
  }
  private taskEvents(events: TaskEvent[]) {
    for (const e of events) {
      if (e.type === "click") this.audio?.click();
      else if (e.type === "spark") this.taskSpark();
      else if (e.type === "lamp") this.audio?.lamp(e.i);
      else if (e.type === "tick") this.audio?.pressure(e.level);
      else if (e.type === "lock") this.audio?.keypad(true);
      else if (e.type === "stage") this.audio?.collect();
      else if (e.type === "station") this.nextStation();
      else if (e.type === "solved") this.taskSolved();
    }
  }
  private taskSpark() {
    this.ui.denied = true;
    this.deniedUntil = this.time + 0.9;
    this.audio?.spark();
    this.alertNear();
  }
  /** Barulho de painel: todo Firewall a até 24 m vem conferir por 2,5 s. */
  private alertNear() {
    for (const f of this.hunters) {
      if (!f.root.visible || f.next < 0) continue;
      const p = f.root.position;
      if (Math.hypot(p.x - this.pos.x, p.z - this.pos.z) <= 24)
        f.brain.marked = Math.max(f.brain.marked, this.time + 2.5);
    }
  }
  /** Andar 5: a primeira caixa desvia a energia e a segunda acende longe. */
  private nextStation() {
    const run = this.run!;
    this.stationState[run.station - 1] = "done";
    this.audio?.collect();
    const occupied = this.hunters
      .filter((f) => f.next >= 0)
      .map((f) => index(f.root.position.x, f.root.position.z));
    const first = this.target;
    this.target = keyLocation(
      this.floor,
      index(this.pos.x, this.pos.z),
      occupied,
      first,
      first,
    );
    this.stations[run.station].place(this.target, run.kind());
    this.stationState[run.station] = "active";
    this.taskCloseAt = this.time + 1.2;
    this.ui.taskGoal = run.goal();
    this.say(HANDOFF);
    this.route();
  }
  private taskSolved() {
    const u = this.ui;
    u.liftCode = liftCode();
    this.stationState[this.run?.station ?? 0] = "done";
    this.taskCloseAt = this.time + 2.2;
    this.audio?.collect();
    u.objective = "gate";
    this.access.keypad.setState("idle", 0);
    this.target = center;
    this.route();
    if (this.floor === levels.length - 1) {
      u.act = 2;
      this.audio?.transition();
      this.say("Trinta segundos. Vai pro elevador central!");
    } else
      this.say("Painel religado. Leva esse código pro elevador do centro.");
  }
  /** Memória sintonizada: o mesmo que o código fazia (salva e conta como resolvido). */
  private memoryTuned() {
    const u = this.ui;
    this.hackUntil = this.time + 25;
    this.log.hacked |= 1 << this.floor;
    this.resolvePanel(false, false);
    this.audio?.collect();
    if (u.tune) u.tune = { ...u.tune, done: true };
    this.taskCloseAt = this.time + 1.6;
  }
  /** Painéis abertos andam com o relógio do jogo. */
  private taskTick(dt: number) {
    const u = this.ui;
    // Faísca, estouro e chiado ficam vermelhos só um instante.
    if (u.task && u.denied && this.time >= this.deniedUntil) u.denied = false;
    if (u.task === "board" && this.run) {
      this.taskEvents(this.run.tick(this.time, dt, this.taskKeys.has("pump")));
      this.syncPanel();
    } else if (u.task === "tune" && this.tuner && !this.tuner.done) {
      const k = this.taskKeys,
        t = this.tuner;
      const da = ((k.has("a+") ? 1 : 0) - (k.has("a-") ? 1 : 0)) as -1 | 0 | 1,
        db = ((k.has("b+") ? 1 : 0) - (k.has("b-") ? 1 : 0)) as -1 | 0 | 1;
      const before = t.lock;
      const e = tune(t, dt, this.time, da, db);
      if (Math.floor(t.lock * 2) > Math.floor(before * 2))
        this.audio?.lockPulse();
      if (e === "static") {
        u.denied = true;
        this.deniedUntil = this.time + 0.7;
        this.audio?.staticBurst();
        this.alertNear();
      } else if (e === "locked") this.memoryTuned();
    }
  }
  private openTask() {
    const u = this.ui,
      run = this.run;
    if (!run) return;
    this.keys.clear();
    this.taskKeys.clear();
    run.open(this.time);
    u.task = "board";
    u.denied = false;
    this.syncPanel();
    this.fieldMap.expand(false);
    this.audio?.codec();
    if (u.locked) document.exitPointerLock();
    this.send();
  }
  private openTuner() {
    const u = this.ui;
    this.keys.clear();
    this.taskKeys.clear();
    this.tuner ??= tuner(this.floor);
    this.tuner.lock = 0;
    const [speaker, text] = files[this.floor];
    u.tune = { speaker, text, done: false };
    u.task = "tune";
    u.denied = false;
    this.fieldMap.expand(false);
    this.audio?.codec();
    if (u.locked) document.exitPointerLock();
    this.send();
  }
  private closeTask(relock = true) {
    if (!this.ui.task) return;
    if (this.tuner && !this.tuner.done) this.tuner.lock = 0;
    this.ui.task = "";
    this.ui.denied = false;
    this.taskCloseAt = 0;
    this.keys.clear();
    this.taskKeys.clear();
    if (relock) this.lock();
    this.send();
  }
  terminalPress = (key: string) => {
    if (this.ui.status !== "play" || !this.ui.terminal) return;
    this.terminalKey(key);
  };
  private terminalKey(key: string) {
    const u = this.ui;
    if (key === "Escape") {
      u.terminal = "";
      this.lock();
    } else if (u.terminal === "lift") {
      const result = keypadPress(u.liftCode, u.pin, key);
      const pad = this.access.keypad;
      if (result.action === "accept") {
        u.pin = result.pin;
        u.denied = false;
        u.terminal = "";
        pad.setState("granted", 4);
        this.padResetAt = 0;
        this.audio?.keypad(true);
        if (this.access.unlock(this.time)) this.audio?.door();
        this.lock();
      } else if (result.action === "deny") {
        u.pin = "";
        u.denied = true;
        pad.setState("denied", 0);
        this.padResetAt = this.time + 0.9;
        this.audio?.keypad(false);
        this.alertNear();
      } else if (result.action !== "none") {
        if (result.action === "digit" && result.pin !== u.pin)
          this.audio?.click();
        u.pin = result.pin;
        u.denied = false;
        pad.setState("typing", u.pin.length);
      }
    }
    this.send();
  }
  private down = (e: KeyboardEvent) => {
    if (e.defaultPrevented || document.querySelector("dialog[open]")) return;
    const playing = this.ui.status === "play";
    if (
      playing &&
      this.ui.locked &&
      e.altKey &&
      (e.code === "ArrowLeft" || e.code === "ArrowRight")
    )
      e.preventDefault();
    if (e.metaKey || e.altKey) return;
    // Cancele o atalho antes do remapeamento, inclusive em teclas sem vínculo.
    if (playing && e.ctrlKey) e.preventDefault();
    if (this.ui.status === "play" && this.ui.terminal) {
      if (e.ctrlKey) return;
      if (e.code === "Tab") {
        e.preventDefault();
        const keys = Array.from(
          document.querySelectorAll<HTMLButtonElement>(".keypad-keys button"),
        );
        const i = keys.findIndex((button) => button === document.activeElement);
        const next = e.shiftKey ? (i <= 0 ? keys.length - 1 : i - 1) : i + 1;
        (keys[next] ?? keys[0])?.focus();
        return;
      }
      // Deixe o navegador acionar o botão selecionado pelo teclado.
      if (
        !e.repeat &&
        (e.code === "Space" || e.code === "Enter") &&
        e.target instanceof HTMLButtonElement &&
        e.target.closest(".keypad-keys")
      )
        return;
      e.preventDefault();
      if (!e.repeat) this.terminalKey(e.code);
      return;
    }
    if (playing && this.ui.task) {
      if (e.ctrlKey || e.repeat) return;
      const key = command(e.code);
      e.preventDefault();
      if (e.code === "Escape" || key === "KeyE") return this.closeTask();
      if (key === "KeyM") return this.mute();
      const control = taskControl(e.code, key);
      if (control) {
        this.taskKeys.add(control);
        return;
      }
      if (e.code === "Backspace" && this.run && this.ui.task === "board") {
        this.taskEvents(this.run.drop());
        this.syncPanel();
        this.send();
        return;
      }
      const digit = /^(?:Digit|Numpad)([1-9])$/.exec(e.code);
      if (digit && this.ui.task === "board") this.taskInput(+digit[1] - 1);
      return;
    }
    if (
      playing &&
      (this.ui.opening || this.ui.recall) &&
      e.code === "Space" &&
      !e.ctrlKey
    ) {
      e.preventDefault();
      if (!e.repeat) {
        this.keys.add("Space");
        this.advanceText();
      }
      return;
    }
    if (
      playing &&
      this.boardingAt &&
      e.code !== "Escape" &&
      e.code !== "KeyP" &&
      e.code !== "KeyM"
    )
      return;
    if (
      playing &&
      !this.ui.scene &&
      !this.ui.opening &&
      !e.ctrlKey &&
      e.code === "Tab"
    ) {
      e.preventDefault();
      this.fieldMap.expand(true);
      return;
    }
    if (e.repeat) return;
    const key = command(e.code);
    if (!key) return;
    if (e.ctrlKey && key !== "Escape") {
      if (!playing) return;
      const control = e.code === "ControlLeft" || e.code === "ControlRight";
      if (
        !control &&
        !command("ControlLeft") &&
        !/^(Key[WASDCQ]|Arrow(Up|Down|Left|Right)|ShiftLeft)$/.test(key)
      )
        return;
    }
    if (
      key === "F2" &&
      (this.ui.status === "play" || this.ui.status === "pause")
    ) {
      e.preventDefault();
      this.pause();
      this.openVideo();
      return;
    }
    if (this.ui.status !== "play") {
      if (this.ui.status === "capture") {
        if (key === "KeyM") this.mute();
        return;
      }
      if (this.ui.status === "win" || this.ui.status === "menu") return;
      if (this.ui.status === "pause" && e.code === "Escape") {
        e.preventDefault();
        // Pedir o mouse enquanto Esc está pressionado pode soltá-lo de novo.
        this.resumeOnEscUp = performance.now() >= this.unlockGuardUntil;
        return;
      }
      const resume =
        this.ui.status === "pause" && (key === "Escape" || key === "KeyP");
      const retry =
        this.ui.status === "dead" &&
        (key === "KeyR" ||
          (key === "Enter" && !(e.target instanceof HTMLButtonElement)));
      if (resume || retry) {
        e.preventDefault();
        this.startGame();
      }
      return;
    }
    if (
      (this.ui.opening || this.ui.recall) &&
      key !== "KeyM" &&
      key !== "Escape" &&
      key !== "KeyP"
    )
      return;
    if (this.ui.msg && key === "Space") {
      e.preventDefault();
      this.advanceText();
      return;
    }
    if (key.startsWith("Arrow") || key === "Space") e.preventDefault();
    if (key === "KeyE" && this.ui.nearKeypad && !this.ui.scene) {
      this.keys.clear();
      this.ui.terminal = "lift";
      this.ui.pin = "";
      this.ui.denied = false;
      this.fieldMap.expand(false);
      this.audio?.codec();
      if (this.ui.locked) document.exitPointerLock();
      this.send();
      return;
    }
    if (key === "KeyE" && this.ui.nearTask && !this.ui.scene) {
      this.openTask();
      return;
    }
    if (
      key === "KeyE" &&
      this.ui.nearGate &&
      this.ui.objective === "gate" &&
      !this.ui.scene &&
      !this.boardingAt &&
      this.access.isOpen(this.time)
    ) {
      this.board();
      return;
    }
    if (
      key === "KeyE" &&
      !this.ui.scene &&
      this.ui.scan >= 0 &&
      !((this.log.saved | this.log.burned) & (1 << this.floor))
    ) {
      this.cancelSusto();
      this.openTuner();
      return;
    }
    this.keys.add(key);
    if (key === "Escape" || key === "KeyP") {
      e.preventDefault();
      this.pause();
      return;
    }
    if (key === "KeyM") this.mute();
    if (key === "F3") {
      e.preventDefault();
      save({ showFps: !prefs().showFps });
    }
    if (key === "KeyF" && !this.ui.scene) {
      this.ui.torch = !this.ui.torch;
      this.audio?.click();
    }
    if (!this.ui.scene && key === "KeyT" && this.time > this.nextHint) {
      this.route();
      this.guideUntil = this.time + (this.floor === 0 ? 3 : 1.75);
      this.nextHint = this.time + (this.floor === 0 ? 3 : 5);
      this.audio?.codec();
    }
  };
  private up = (e: KeyboardEvent) => {
    if (e.code === "Escape") {
      const resume = this.resumeOnEscUp;
      this.resumeOnEscUp = false;
      this.unlockGuardUntil = 0;
      if (
        resume &&
        this.ui.status === "pause" &&
        !document.querySelector("dialog[open]")
      )
        this.startGame();
    }
    if (e.code === "Tab") this.fieldMap.expand(false);
    const control = taskControl(e.code, command(e.code));
    if (control) this.taskKeys.delete(control);
    this.keys.delete(command(e.code));
  };
  private capturedAt = 0;
  // A morte em cena: o reto escolhido, a pose do quadro e o que devolver depois.
  private kill?: {
    stage: Stage;
    pose: Maul;
    since: number;
    walked: number;
    pos: { x: number; z: number };
    yaw: number;
    pitch: number;
  };
  /** O reto mais perto da Kai, com espaço à frente para ele chegar. */
  private killStage(): Stage {
    const need = Math.ceil(this.floor === 1 ? 2 : this.floor === 6 ? 1.6 : 1);
    let best: Stage = { ...this.pos, dx: 0, dz: -1 },
      score = Infinity;
    for (const id of cells) {
      if (id === center || id === start) continue;
      const p = at(id),
        far = Math.hypot(p.x - this.pos.x, p.z - this.pos.z);
      for (const step of [1, -1, N, -N]) {
        let clear = 0;
        while (clear < need + 1 && open(id + step * (clear + 1))) clear++;
        const side = Math.abs(step) === 1 ? N : 1,
          // Corredor fechado dos lados pesa mais que a distância.
          cost =
            far +
            60 * Math.max(0, need - clear) +
            9 * (Number(open(id + side)) + Number(open(id - side))) +
            (id + step === center ? 40 : 0);
        if (cost >= score) continue;
        score = cost;
        best = {
          ...p,
          dx: step === 1 ? 1 : step === -1 ? -1 : 0,
          dz: step === N ? 1 : step === -N ? -1 : 0,
        };
      }
    }
    return best;
  }
  private capture() {
    this.audio?.voice();
    this.ui.task = "";
    this.taskKeys.clear();
    if (this.ui.terminal === "lift") this.ui.terminal = "";
    this.cancelSusto();
    this.ui.status = "capture";
    this.capturedAt = performance.now();
    this.ui.captureLead = captureLead();
    this.keys.clear();
    this.fieldMap.expand(false);
    this.kill = {
      stage: this.killStage(),
      pose: maul(this.floor, 0, this.reduceMotion),
      since: this.time,
      walked: 0,
      pos: { ...this.pos },
      yaw: this.yaw,
      pitch: this.pitch,
    };
    this.audio?.capture(this.floor, this.ui.captureLead);
    this.send();
    this.renderCapture(0);
  }
  private renderCapture(elapsed: number) {
    const t = elapsed - this.ui.captureLead;
    const f = this.foes[this.floor]!,
      kill = this.kill!;
    if (t >= CAPTURE.end) {
      Object.assign(this.pos, kill.pos);
      this.yaw = kill.yaw;
      this.pitch = kill.pitch;
      this.kill = this.film = f.state.maul = undefined;
      this.torchAt = -1;
      this.resetCaptureCamera();
      f.root.rotation.set(0, 0, 0);
      this.spawn(this.hunters[0], spawnNode(this.floor));
      this.hunters[1].next = -1;
      this.hunters[1].root.visible = false;
      return this.end(
        false,
        levels[this.floor].name + " / " + levels[this.floor].caught,
      );
    }
    // A lanterna falha sobre a última imagem do jogo. Com a tela já preta, a
    // cena é desenhada parada, para o primeiro quadro não custar uma travada.
    if (elapsed < 0.17 || t >= CAPTURE.cut) return;
    const calm = this.reduceMotion,
      clock = Math.max(CAPTURE.start, t),
      pose = maul(this.floor, clock, calm),
      { stage } = kill,
      { cam, foe } = pose,
      place = onStage(stage, cam, this.killEye),
      ahead = Math.atan2(-stage.dx, -stage.dz);
    this.time = kill.since + elapsed;
    this.pressure = this.ui.threat = 0;
    this.ui.torch = true;
    kill.pose = pose;
    this.pos.x = place.x;
    this.pos.z = place.z;
    this.film = {
      x: place.x,
      y: place.y,
      z: place.z,
      yaw: ahead + cam.yaw,
      pitch: cam.pitch,
      roll: cam.roll,
      torch: pose.torch,
      strike: -1,
    };
    this.yaw = this.film.yaw;
    this.pitch = cam.pitch;
    const spot = onStage(stage, foe, f.root.position);
    spot.y += 1.52;
    f.root.rotation.set(0, Math.atan2(-stage.dx, -stage.dz), foe.roll);
    f.next = index(kill.pos.x, kill.pos.z);
    f.wait = f.turn = 0;
    this.hunters[1].next = -1;
    this.hunters[1].root.visible = false;
    // A passada acompanha o chão percorrido.
    const walked = -foe.z;
    f.state.travel += Math.max(
      0,
      Math.min(0.6, walked - (kill.walked || walked)),
    );
    kill.walked = walked;
    f.state.drive = foe.drive;
    this.lens(calm ? CAPTURE.fov : captureFov(this.floor, clock));
    this.render();
  }
  private lens(fov: number) {
    if (this.view.fov === fov) return;
    this.view.fov = fov;
    this.view.updateProjectionMatrix();
  }
  private killEye = new T.Vector3();
  private killFace = new T.Vector3();
  private killClose = 0;
  /** Fecha o quadro da morte: olhar no rosto, lanterna caída e tranco. */
  private frameKill(film: NonNullable<GameScene["film"]>) {
    const kill = this.kill!,
      { cam, lamp } = kill.pose,
      face = this.killFace;
    this.foes[this.floor]!.head.getWorldPosition(face);
    const aim = (x: number, y: number, z: number) => ({
      yaw: Math.atan2(x - face.x, z - face.z),
      pitch: Math.atan2(face.y - y, Math.hypot(face.x - x, face.z - z)),
    });
    if (kill.pose.foe.seen && cam.look > 0) {
      const to = aim(film.x, film.y, film.z),
        turn = to.yaw - film.yaw + cam.yaw;
      film.yaw += Math.atan2(Math.sin(turn), Math.cos(turn)) * cam.look;
      film.pitch += to.pitch * cam.look;
    }
    // De perto o facho abre e enfraquece: o rosto inteiro aparece, sem estourar
    // nem virar uma bola de luz. A sombra dura some junto.
    const source = lamp
        ? onStage(kill.stage, lamp, this.killEye)
        : onStage(
            kill.stage,
            {
              x: cam.x + 0.3,
              y: Math.max(0.12, cam.y - 0.75),
              z: cam.z + 0.05,
            },
            this.killEye,
          ),
      gap = source.distanceTo(face);
    this.killClose = kill.pose.foe.seen
      ? 1 - T.MathUtils.smoothstep(gap, 1.6, 4.2)
      : 0;
    if (lamp || this.killClose > 0.02) {
      film.lamp = {
        x: source.x,
        y: source.y,
        z: source.z,
        ...aim(source.x, source.y, source.z),
      };
      film.torch *= Math.min(1, 0.06 + (gap / 2.75) ** 2);
    }
    if (this.reduceMotion) return;
    const t = this.time - kill.since - this.ui.captureLead,
      pulse = capturePulse(this.floor),
      shake = (captureShake(this.floor, t) * this.video.shake) / 100,
      rate = pulse.rate;
    film.x += 0.045 * shake * Math.sin(97 * rate * t);
    film.y += 0.04 * shake * Math.cos(79 * rate * t);
    film.pitch += 0.032 * shake * Math.sin(84 * rate * t);
    film.yaw += 0.045 * shake * Math.cos(67 * rate * t);
    film.roll += 0.085 * pulse.roll * shake * Math.sin(43 * rate * t);
  }
  private resetCaptureCamera() {
    this.lens(CAPTURE.fov);
  }
  private end(win: boolean, reason: string) {
    this.keyboardCapture.release();
    this.ui.task = "";
    this.taskKeys.clear();
    if (this.ui.terminal === "lift") this.ui.terminal = "";
    this.cancelSusto();
    this.audio?.voice();
    if (!win) this.track("deaths");
    this.ui.status = win ? "win" : "dead";
    this.ui.reason = reason;
    this.ui.flash = 1;
    if (!this.capturedAt) this.audio?.end(win);
    this.capturedAt = 0;
    this.keys.clear();
    this.fieldMap.expand(false);
    if (document.pointerLockElement === this.canvas) document.exitPointerLock();
    this.send();
  }
  private saveFloor(n: number) {
    this.floor = n;
    this.savedFloor = n;
    try {
      localStorage.setItem(checkpoint, String(n));
    } catch {}
  }
  /** `hand`: a Kai arranca o crachá; sem isso ele só deixa de valer. */
  private collect(i: number, hand = false) {
    const u = this.ui,
      level = levels[this.floor];
    if (!this.remaining.delete(i)) return;
    this.lastCollectAt = this.time;

    if (!hand && isKai(nextFace(this.faces, u.count))) {
      // Um rosto igual ao dela não se perde na sobrecarga: fica para o próximo.
      const f = this.faces,
        j = f.findIndex((face, n) => n > u.count && !isKai(face));
      if (j > 0) [f[u.count], f[j]] = [f[j], f[u.count]];
    }
    const face = nextFace(this.faces, u.count),
      kin = isKai(face),
      seen = hand ? ownFace[face] : undefined;
    if (hand) {
      this.badges.take(i, face, this.time);
      const kind = this.badges.spot(i)?.kind;
      this.audio?.badge(kin);
      // O dono ainda está ali. Ou é ela mesma.
      if (kin || kind === "corpse" || kind === "arm")
        this.audio?.whisper("shadow", this.sideOf(i));
    }
    u.count++;
    // Antes dos avisos de Íris, que esperam a Kai terminar de falar.
    if (seen) this.react(seen);
    if (this.floor === 0 && u.count === 1) {
      // Não cortar a fala atual nem pedir um crachá que Kai já encontrou.
      this.lines = this.lines.filter((line) => line !== beats[0].at(-1));
      this.lines.push(firstFragment);
      if (!u.msg) this.nextLine();
    }
    this.guideUntil = 0;
    if (u.count === Math.ceil(level.quota / 2)) {
      u.act = 1;
      this.warningUntil = this.time + 1.65;
      u.flash = 0.56;
      this.audio?.transition();
      this.say(
        this.floor === 0
          ? "Eles te acharam! Não olha pra trás, corre!"
          : levels[this.floor].intro,
      );
    }
    // Do último crachá no Despertar a 65% deles no núcleo. Se o
    // reforço não achar um ponto livre, tenta de novo na próxima coleta.
    if (u.count >= level.reinforcementAt && !u.reinforced) {
      const [lead, wing] = this.hunters;
      const p = lead.root.position;
      const site = reinforcement(this.floor, i, index(p.x, p.z), (q) => {
        const pos = at(q);
        return !this.visible(pos.x - this.pos.x, pos.z - this.pos.z, 1.65);
      });
      if (site !== undefined) {
        this.reinforcementAt = this.time;
        this.spawn(wing, site);
        wing.wait = Math.max(lead.wait, 0.85);
        u.reinforced = true;
        this.exposedFor = 0;
        this.warningUntil = this.time + 1.9;
        this.audio?.codec();
      }
    }
    if (u.count === level.quota) {
      u.objective = "key";

      this.remaining.clear();
      const occupied = this.hunters
        .filter((f) => f.next >= 0)
        .map((f) => index(f.root.position.x, f.root.position.z));
      this.target = keyLocation(
        this.floor,
        i,
        occupied,
        this.lastKeys[this.floor],
        this.clueId,
      );
      this.lastKeys[this.floor] = this.target;
      this.run = new TaskRun(this.floor, this.time);
      this.runVersion = -1;
      this.syncPanel();
      this.stations[0].place(this.target, this.run.kind(0));
      this.stationState[0] = "active";
      this.say(intro(this.floor, this.seenTasks));
      this.route();
    } else if (u.count === 2 && this.floor === 0)
      this.say(
        "T procura o próximo crachá. O que eles lembravam ficou nos racks âmbar.",
      );
  }

  /**
   * Passando perto, a mão vai sozinha. A distância é a de sempre; ela só
   * espera o melhor instante: o crachá ao alcance do braço, ou o ponto em que
   * a Kai para de chegar mais perto.
   */
  private grabBadge(here: number, middle: number) {
    const w = this.within,
      spot = this.remaining.has(here) ? this.badges.spot(here) : undefined,
      d = spot
        ? Math.hypot(this.pos.x - spot.x, this.pos.z - spot.z)
        : Infinity;
    if (w.cell >= 0 && w.cell !== here) {
      // Saiu da célula com o crachá ao alcance: ela o pega de passagem.
      const last = w.cell;
      w.cell = -1;
      this.collect(last, true);
    }
    const inside = middle < 1.42;
    if (!spot || (!inside && d > 1.2 && w.cell < 0)) return;
    const nearer = this.walking && d < (w.cell === here ? w.distance : Infinity);
    w.cell = here;
    w.distance = d;
    if (d > 1.15 && nearer && inside && middle > 0.12) return;
    w.cell = -1;
    this.collect(here, true);
  }
  /**
   * A Kai fala na hora em que olha. A fala da fila que foi cortada volta em
   * seguida; aviso de Íris e o Eco (que conta para o final) ela não corta.
   */
  private react(lines: Line[]) {
    const { speaker, msg } = this.ui,
      reading = this.time < this.readingUntil;
    if (msg && (!reading || speaker === "THE ECHO")) {
      this.lines.unshift(...lines);
      return;
    }
    const cut: Line[] = msg ? [[speaker, msg]] : [];
    this.lines.unshift(...lines, ...cut);
    this.nextLine();
  }
  private sideOf(cell: number) {
    const p = at(cell),
      dx = p.x - this.pos.x,
      dz = p.z - this.pos.z;
    return (
      (dx * Math.cos(this.yaw) - dz * Math.sin(this.yaw)) /
      Math.max(1, Math.hypot(dx, dz))
    );
  }

  private arrive(seenIntro = false) {
    this.entry.open(this.time);
    this.lines = [...beats[this.floor].slice(seenIntro ? 1 : 0)];

    if (this.floor !== 0) this.lines.push(["ÍRIS", levels[this.floor].intro]);
    if (this.floor === 2 && this.log.saved & 2)
      this.lines.unshift([
        "SINAL 041",
        "Prometi segurar o canal. Agora é a sua vez.",
      ]);
    if (this.floor === 4 && this.log.shared)
      this.lines.unshift([
        "ÍRIS",
        "Eu revi o final da fita. Vou ficar com você quando abrir aquele arquivo.",
      ]);
    this.nextLine();
  }
  private crossingLength = 0;
  private nextLine() {
    if (this.ui.recall) return this.leaveRecall();
    const line = this.lines.shift();
    if (!line) {
      if (this.ui.scene) this.completeFloor();
      else this.ui.msg = "";
      return;
    }
    if (this.ui.scene)
      this.ui.transfer = 1 - this.lines.length / this.crossingLength;
    this.present(...line);
    this.readingUntil = this.until;
    if (this.ui.scene) this.send();
  }
  private board() {
    const u = this.ui,
      c = at(center),
      wallX = c.x + cell / 2,
      front = this.pos.x - wallX,
      offset = Math.abs(this.pos.z - c.z);
    if (
      this.boardingAt ||
      u.scene ||
      u.objective !== "gate" ||
      !this.access.isOpen(this.time)
    )
      return false;
    // O jogador entra fisicamente pelo vão; E em qualquer ponto da célula
    // central encaminha para dentro da cabine.
    const inside = front > 0.35 && offset < lift.halfWidth - 0.05;
    if (!inside) {
      this.pos.x = wallX + 0.55;
      this.pos.z = c.z;
    }
    this.boardingAt = Math.max(0.0001, this.time);
    this.cancelSusto();
    this.ui.boarding = 0;
    this.keys.clear();
    this.fieldMap.expand(false);
    this.access.close(this.time);
    this.audio?.door();
    this.send();
    return true;
  }
  private advance() {
    if (this.ui.scene) return;
    this.cancelSusto();
    this.boardingAt = 0;
    this.ui.boarding = 0;
    this.ui.scene = true;
    this.keys.clear();
    this.fieldMap.expand(false);
    this.ui.warning = false;
    this.ui.flash = 0;
    this.ui.threat = 0;
    this.deferred = "";
    this.audio?.lift();
    const session = this.floor === 0 ? this.updateSession() : 0;
    // A última fala do epílogo também pode vir do Echo. Fechar a rota antes dela.
    if (this.floor === levels.length - 1) this.ui.ending = outcome(this.log);
    this.lines = crossing(this.floor, this.log, session);
    this.crossingLength = this.lines.length;
    this.ui.transfer = 0;
    this.theatre = new Theatre(this.light.castShadow);
    this.stageReady = true;
    if (unlocked(memories[this.floor], this.log.saved)) {
      // Memória recuperada: Kai a vê durante a descida, antes das vozes.
      Object.assign(this.recall, {
        floor: this.floor,
        elapsed: 0,
        shot: -1,
        hold: 0,
        black: 1,
        flash: 0,
      });
      this.ui.recall = true;
      this.ui.msg = "";
      this.theatre.playMemory(this.floor);
      this.warmTheatre();
      this.audio?.recallBed(this.floor);
    } else {
      this.audio?.interference();
      this.ride();
    }
    this.send();
  }
  private ride() {
    this.settleTheatre();
    this.rideTime = 0;
    this.theatre!.playRide();
    this.warmTheatre();
    this.nextLine();
  }
  // Compila em segundo plano: o filme só começa a andar com tudo pronto.
  private warmTheatre() {
    const stage = this.theatre!,
      renderer = this.renderer,
      previous = renderer.getRenderTarget();
    this.stageReady = false;
    stage.size(this.canvas.width / this.canvas.height);
    renderer.setRenderTarget(
      this.filterActive
        ? (this.warmTarget ??= new T.WebGLRenderTarget(8, 8))
        : null,
    );
    renderer.compile(stage.scene, stage.camera);
    // Sem isto o labirinto (ou o fim do filme) ficaria parado na tela.
    renderer.setRenderTarget(null);
    renderer.setClearColor(0x000000, 1);
    renderer.clear();
    renderer.setRenderTarget(previous);
  }
  private leaveRecall() {
    this.ui.recall = false;
    this.keys.clear();
    this.audio?.voice();
    this.audio?.recallBed(-1);
    this.audio?.lift();
    this.ride();
    this.send();
  }
  /** Um passo do filme; os sons tocam no quadro em que o relógio os cruza. */
  private tickRecall(step: number) {
    const clock = this.recall,
      reel = reels[clock.floor],
      before = clock.elapsed || -1;
    clock.elapsed += step;
    clock.hold = this.keys.has("Space") ? clock.hold + step / 0.65 : 0;
    const shot = reel.shots.findIndex((s) => clock.elapsed < s.end);
    if (shot < 0 || clock.hold >= 1) return this.leaveRecall();
    if (shot !== clock.shot) {
      clock.shot = shot;
      const { line, start, end } = reel.shots[shot];
      this.audio?.voice();
      this.dialogue.start(
        narrator(reel),
        line,
        start + 0.25,
        false,
        end - start,
      );
    }
    this.dialogue.tick(clock.elapsed, this.ui.muted ? undefined : this.audio);
    // Um salto de tomada não despeja de uma vez os sons que ficaram para trás.
    if (clock.elapsed - before < 1.2)
      for (const [at, noise] of reel.noises)
        if (before < at && clock.elapsed >= at) this.audio?.filmHit(noise);
    this.drawTheatre();
  }
  private drawTheatre() {
    const stage = this.theatre;
    if (!stage) return;
    stage.size(this.canvas.width / this.canvas.height);
    if (this.ui.recall) {
      const pose = stage.memory(this.recall.elapsed, this.reduceMotion);
      this.recall.black = pose.black;
      this.recall.flash = this.reduceMotion ? 0 : (pose.flash ?? 0);
    } else
      stage.descend(
        this.rideTime,
        {
          floor: this.floor,
          speaker: this.ui.speaker,
          progress: this.ui.transfer,
          talking: this.dialogue.snapshot() < this.ui.msg.length,
          lost: !unlocked(memories[this.floor], this.log.saved),
        },
        this.reduceMotion,
      );
    this.drawFrame(stage.camera, stage.scene);
  }
  // Apagar um programa que o navegador ainda está ligando gera erro de WebGL;
  // quem pula cedo demais espera a ligação terminar antes da troca de cena.
  private settleTheatre() {
    if (!this.theatre || this.stageReady) return;
    for (const program of this.renderer.info.programs ?? [])
      program.getUniforms();
    this.stageReady = true;
  }
  private closeTheatre() {
    this.settleTheatre();
    this.theatre?.dispose();
    this.theatre = undefined;
  }
  private completeFloor() {
    if (this.floor === levels.length - 1) {
      persist(empty());
      try {
        localStorage.removeItem(checkpoint);
      } catch {}
      this.ui.scene = false;
      this.closeTheatre();
      return this.end(true, "Sincronia concluída");
    }
    this.saveFloor(this.floor + 1);
    this.setup();
    this.ui.status = "play";
    this.ui.flash = 0.24;
    this.arrive();
    this.send();
  }
  private investigate(dt: number, here: number, delta: number) {
    const u = this.ui,
      record = records[this.floor],
      bit = 1 << this.floor;
    const canShare =
      this.floor === 3 && !!(this.log.saved & bit) && !this.log.shared;
    if (
      here !== record.id ||
      (!canShare && (this.log.saved | this.log.burned) & bit)
    ) {
      u.scan = -1;
      return;
    }
    if (u.scan < 0 && this.floor === 1 && !this.prompted041) {
      this.prompted041 = true;
      this.lines.unshift([
        "SINAL 041",
        "Eu lembro de uma porta. Por que continuo aqui?",
      ]);
      if (this.time >= this.until) this.nextLine();
    }
    const erase = this.keys.has("KeyX") && !canShare;
    if (u.purging !== erase) {
      u.scan = 0;
      u.purging = erase;
    }
    u.scan =
      (erase || (canShare && this.keys.has("KeyR"))) && delta < 0.0001
        ? Math.max(0, u.scan) + dt / (erase ? 1.15 : canShare ? 1.25 : 2)
        : 0;
    if (u.scan < 1) return;
    this.resolvePanel(erase, canShare);
  }
  private resolvePanel(erase: boolean, canShare: boolean) {
    const u = this.ui,
      bit = 1 << this.floor;
    u.scan = -1;
    let line: Line;
    if (erase) {
      this.log.burned |= bit;
      u.burned = this.log.burned;
      for (const f of this.hunters) {
        f.wait = 1;
        f.trail = records[this.floor].id;
      }
      for (let n = 0; n < 2 && this.remaining.size; n++)
        this.collect(this.remaining.values().next().value!);
      this.drainUntil = 0;
      this.tired = false;
      this.recoverAt = 0;
      u.energy = 100;
      line = [
        "PULSE",
        count(u.burned) >= 2
          ? "Falha em cascata. O núcleo não sobreviverá à extração."
          : "Registro perdido. Mais uma sobrecarga derruba o núcleo.",
      ];
      this.audio?.strain();
    } else if (canShare) {
      this.log.shared = u.shared = true;
      line = ["ÍRIS", "Recebi. Kai, aquela voz dando as ordens… é sua."];
    } else {
      this.log.saved |= bit;
      u.evidence = this.log.saved;
      remember(this.log.saved);
      line = files[this.floor];
      if (this.floor === 3) this.keys.delete("KeyR");
      if (this.floor === 1) for (const f of this.hunters) f.wait = 4;
    }
    persist(this.log);
    this.rack.show(this.floor, !erase, erase);
    if (this.time < this.until) {
      // A resposta do painel vem logo depois da pergunta, mesmo com leitura em curso.
      this.lines.splice(this.lines[0]?.[0] === "SINAL 041" ? 1 : 0, 0, line);
    } else {
      this.lines.unshift(line);
      this.nextLine();
    }
  }
  private move(dt: number) {
    if (this.ui.scene) return;
    // Com o painel aberto o mundo segue, mas Kai fica parada nele.
    if (this.ui.task) this.keys.clear();
    this.taskTick(dt);
    if (this.boardingAt) {
      const elapsed = this.time - this.boardingAt;
      this.ui.boarding = T.MathUtils.clamp((elapsed - 0.45) / 0.48, 0, 1);
      if (elapsed >= boardingDuration) this.advance();
      return;
    }

    const u = this.ui,
      keys = this.keys;
    this.yaw +=
      dt *
      2.32 *
      (Number(keys.has("KeyQ") || keys.has("ArrowLeft")) -
        Number(keys.has("ArrowRight")));
    const f =
      Number(keys.has("KeyW") || keys.has("ArrowUp")) -
      Number(keys.has("KeyS") || keys.has("ArrowDown"));
    const s = Number(keys.has("KeyD")) - Number(keys.has("KeyA"));
    u.quiet = keys.has("KeyC");
    // Recuar é mais lento e não permite corrida: o fôlego só rende olhando
    // (e seguindo) para a frente, então recuar de costas é última saída.
    const back = f < 0;
    const wantsRun =
      !u.quiet &&
      (keys.has("ShiftLeft") || keys.has("ShiftRight")) &&
      !back &&
      (f || s);
    const run = !!wantsRun && canSprint(u.energy, this.tired, this.sprint);
    const vx = s * Math.cos(this.yaw) - f * Math.sin(this.yaw),
      vz = -f * Math.cos(this.yaw) - s * Math.sin(this.yaw);
    const speed = run
      ? u.act
        ? 8.05
        : 7.9
      : u.quiet
        ? 2.35
        : back
          ? 2.85
          : 4.65;
    const vel = (dt * speed) / Math.max(1, Math.hypot(f, s));
    const { x, z } = this.pos;
    slide(this.pos, vx * vel, vz * vel, this.access.isOpen(this.time));
    const delta = Math.hypot(x - this.pos.x, z - this.pos.z),
      prev = this.stride;
    this.stride += delta * 1.91;
    this.walking = delta > 0.0001;
    this.sprint = !!run && delta > 0.001;
    if (
      this.walking &&
      Math.floor(prev / Math.PI) !== Math.floor(this.stride / Math.PI)
    )
      this.audio?.step(u.quiet ? "sneak" : this.sprint ? "run" : "walk");
    const stamina = stepStamina(
      { energy: u.energy, tired: this.tired, recoverAt: this.recoverAt },
      this.sprint,
      this.walking,
      this.time,
      dt,
    );
    u.energy = stamina.energy;
    this.tired = stamina.tired;
    this.recoverAt = stamina.recoverAt;
    // Respiro pesado acompanha a corrida e continua enquanto o fôlego volta.
    this.audio?.breathing(this.sprint, 1 - u.energy / 100, dt);
    const here = index(this.pos.x, this.pos.z),
      p = at(here);
    this.grabBadge(here, Math.hypot(this.pos.x - p.x, this.pos.z - p.z));
    u.hack = Math.ceil(Math.max(0, this.hackUntil - this.time));
    this.investigate(dt, here, delta);

    const gate = at(center),
      front = this.pos.x - gate.x,
      offset = Math.abs(this.pos.z - gate.z);
    u.nearGate =
      here === center &&
      (u.objective !== "gate" || this.access.isOpen(this.time));
    const box = this.run ? this.stations[this.run.station] : null;
    u.nearTask =
      u.objective === "key" &&
      !u.task &&
      !!box &&
      this.stationState[this.run!.station] === "active" &&
      Math.hypot(this.pos.x - box.spot.x, this.pos.z - box.spot.z) < 1.6;
    if (u.task && this.taskCloseAt && this.time >= this.taskCloseAt)
      this.closeTask();
    // O elevador não abre mais sozinho: o código vai no painel ao lado da porta.
    const pad = this.access.keypad.spot;
    u.nearKeypad =
      u.objective === "gate" &&
      !!u.liftCode &&
      !u.terminal &&
      !this.access.isOpen(this.time) &&
      Math.hypot(this.pos.x - pad.x, this.pos.z - pad.z) < 1.6;
    if (this.padResetAt && this.time >= this.padResetAt) {
      this.padResetAt = 0;
      this.access.keypad.setState(u.pin ? "typing" : "idle", u.pin.length);
    }
    if (u.act === 2) {
      u.timer = Math.max(0, u.timer - dt);
      if (!u.timer) return this.end(false, "Tempo de sincronia esgotado");
    }
    if (
      u.objective === "gate" &&
      this.access.isOpen(this.time) &&
      front > cell / 2 + 0.35 &&
      offset < lift.halfWidth - 0.05
    )
      return void this.board();
    if ((u.act === 2 || this.time < this.guideUntil) && index(x, z) !== here)
      this.route();
    if (this.probes.step(dt, this.time, this.pos.x, this.pos.z, u.act > 0)) {
      u.energy = Math.max(0, u.energy - 24);
      if (u.energy === 0) this.tired = true;
      this.recoverAt = Math.max(this.recoverAt, this.time + 0.45);
      this.drainUntil = this.time + 1.6;
      this.audio?.click();
    }
    u.drained = this.time < this.drainUntil;
    if (here !== this.lastNode) {
      this.fieldMap.visit(here);
      this.past.push(here);
      if (this.past.length > 4) this.past.shift();
      this.lastNode = here;
    }
    this.chase(
      dt,
      here,
      f || s ? vx : -Math.sin(this.yaw),
      f || s ? vz : -Math.cos(this.yaw),
    );
  }
  private chase(dt: number, here: number, vx: number, vz: number) {
    let blocked = false;
    let closest = Infinity,
      pan = 0;
    // Som da marreta arrastando (só quem carrega uma).
    let dragLevel = 0,
      dragDistance = 99,
      dragPan = 0,
      dragBlocked = false;
    const act = this.ui.act,
      k = this.floor,
      lead = this.hunters[0];
    const t = this.time,
      tuning = senses[k],
      silent = k === 6 && t % 15 < 5;
    this.ui.pulse = this.ui.marked = this.ui.scramble = false;
    this.wave.visible = false;
    this.ui.trace = "hidden";
    this.ui.stunned = true;
    for (const f of this.hunters) {
      if (f.next < 0) continue;
      const flank = f !== lead,
        p = f.root.position;
      const regroup =
        flank && (this.time - this.reinforcementAt) % 15 > 7 + k * 0.56;
      f.wait -= dt;
      const ex = p.x - this.pos.x,
        ez = p.z - this.pos.z,
        range = Math.hypot(ex, ez);
      if (
        k === 4 &&
        this.ui.torch &&
        range < 10 &&
        Math.abs(this.pitch - Math.atan2(-0.14, range)) < 0.2 &&
        this.time >= f.recharge &&
        -ex * Math.sin(this.yaw) - ez * Math.cos(this.yaw) > range * 0.986 &&
        this.visible(ex, ez, 0.1)
      ) {
        f.wait = Math.max(f.wait, 2.3);
        f.recharge = this.time + 6.5;
        this.audio?.click();
      }
      if (f.wait <= 0) this.ui.stunned = false;
      const stealth = !this.ui.torch;
      const b = f.brain,
        clear = range < 36 && this.visible(ex, ez, 0.08);
      if (range < captureRadius && f.wait <= 0 && clear) return this.capture();
      const facing =
        -(ex * Math.sin(f.root.rotation.y) + ez * Math.cos(f.root.rotation.y)) /
        Math.max(0.01, range);
      const { heard, seen } = detect(
        k,
        range,
        facing,
        clear,
        !stealth,
        this.walking,
        this.sprint,
        this.ui.quiet,
        !!act,
      );
      if (!flank && f.wait <= 0) {
        if (k === 2 || k === 6) {
          if (t >= b.nextPing) {
            b.px = p.x;
            b.pz = p.z;
            b.hit = false;
            b.ping = t;
            b.nextPing = t + (k === 6 ? 15 : 11);
            this.audio?.warning();
          }
          const age = t - b.ping,
            r = age * (k === 2 ? 8 : 12);
          if (b.ping > 0 && r < (k === 2 ? 21 : 16)) {
            this.wave.visible = true;
            this.wave.material.color.setHex(k === 2 ? 0xc567ff : 0xffcf59);
            this.wave.position.set(b.px, 0.06, b.pz);
            this.wave.scale.setScalar(r);
            const radius = Math.hypot(this.pos.x - b.px, this.pos.z - b.pz);
            this.ui.pulse = radius < 22 && !b.hit;
            if (!b.hit && r >= radius) {
              b.hit = true;
              if (this.walking) b.marked = t + 2;
            }
          }
          this.ui.marked = b.marked > t;
        }
        if (
          k === 3 &&
          range < 18 &&
          t >= this.nextBait &&
          this.ui.objective === "memory"
        ) {
          // Crachá falso, só no desenho. Nunca entra na coleta ou na rota.
          let best = 0;
          this.decoy = -1;
          for (const id of cells) {
            if (
              this.remaining.has(id) ||
              id === center ||
              id === this.clueId ||
              id === records[k].id
            )
              continue;
            const x = at(id).x - this.pos.x,
              z = at(id).z - this.pos.z;
            const d = Math.hypot(x, z);
            if (d < 6 || d > 16) continue;
            const score =
              -(x * Math.sin(this.yaw) + z * Math.cos(this.yaw)) / d;
            if (score > best && this.visible(x, z, 0.55)) {
              best = score;
              this.decoy = id;
            }
          }
          if (this.decoy >= 0) {
            const q = at(this.decoy);
            this.badges.dangleBait(
              q.x,
              q.z,
              Math.atan2(this.pos.x - q.x, this.pos.z - q.z),
            );
          } else this.badges.dropBait();
          this.audio?.decoy();
          this.nextBait = t + 9;
          if (!clear) f.wait = 1.3;
        }
      }
      if (k === 5 && range < 6) this.ui.scramble = true;
      const tracking = f.wait <= 0 && (heard || seen || b.marked > t);
      const wasTracking = f.tracking;
      f.tracking = tracking;
      if (tracking) {
        b.searchUntil = 0;
        if (
          (k === 1 || (k === 6 && !silent && t % 15 >= 7)) &&
          ((this.sprint && heard) || (!stealth && seen)) &&
          t > b.dashReady &&
          range > 3
        ) {
          this.audio?.warning();
          b.dashAt = t + 0.32;
          b.dashReady = t + (act ? 5.4 : 7.1);
        }
        f.trail = here;
        this.ui.trace = "detected";
      } else {
        f.burst = 0;
        if (f.trail >= 0 && this.ui.trace === "hidden")
          this.ui.trace = "search";
      }
      // Perto da Kai, siga a posição dela em vez do centro da próxima célula.
      const current = index(p.x, p.z);
      const gapCells = Math.abs(current - here);
      const contact =
        tracking &&
        clear &&
        (current === here ||
          (range < 2.2 && (gapCells === 1 || gapCells === N)));
      if (contact) f.next = here;
      let q = contact ? this.pos : at(f.next),
        dx = q.x - p.x,
        dz = q.z - p.z,
        d = Math.hypot(dx, dz);
      let moved = 0;
      // Decide o próximo trecho 1,7 m antes do centro da célula (uma vez por
      // célula): ele entra na curva em arco em vez de ir até o meio e girar.
      const early = !contact && d >= 0.035 && d < 1.7 && f.cut !== f.next;
      if ((d < 0.035 || early) && !contact) {
        if (!early) {
          p.x = q.x;
          p.z = q.z;
        }
        f.cut = f.next;
        const fromX = q.x,
          fromZ = q.z,
          fromCell = f.next;

        if (f.next === patrol[f.patrol])
          f.patrol = (f.patrol + 1) % patrol.length;
        if (!tracking && f.next === f.trail) {
          if (!b.searchUntil) b.searchUntil = t + tuning.search;
          if (t < b.searchUntil) {
            if (f.wait <= 0)
              f.root.rotation.y += (dt * 2 * Math.PI) / tuning.search;
          } else {
            f.trail = -1;
            b.searchUntil = 0;
          }
        }
        const gap = tracking ? distance(f.next, here) : 0;
        let goal = tracking
          ? (k === 1 || k === 5 || (k === 6 && this.ui.objective === "gate")) &&
            gap > 2
            ? predict(here, vx, vz)
            : here
          : f.trail >= 0
            ? f.trail
            : patrol[f.patrol];
        if (tracking && k === 3 && this.past.length === 4 && gap > 3)
          goal = this.past[1];
        if (goal === f.next && tracking) goal = here;
        // O reforço tenta cortar a próxima curva sem repetir a rota do líder.
        if (flank && b.searchUntil <= t) {
          if (tracking && regroup) goal = patrol[f.patrol];
          else if (tracking && range > cell * 3) goal = predict(here, vx, vz);
          const ahead = nextStep(f.next, goal, lead.next);
          const step = ahead >= 0 ? ahead : nextStep(f.next, goal);
          if (step >= 0) f.next = step;
        } else if (b.searchUntil <= t) {
          const step = nextStep(f.next, goal);
          if (step >= 0) f.next = step;
        }
        if (f.next !== fromCell) {
          f.corner.x = fromX;
          f.corner.z = fromZ;
          f.corner.on = true;
        }
        if (early) {
          q = at(f.next);
          dx = q.x - p.x;
          dz = q.z - p.z;
          d = Math.hypot(dx, dz);
        }
      }
      if ((d >= 0.035 || contact) && d > 0 && f.wait <= 0) {
        const pulse =
          f.burst > this.time
            ? Math.sin((Math.PI * (f.burst - this.time)) / 0.85)
            : 0;
        // Perseguição mais rápida que a caminhada (4,65), porém abaixo do
        // sprint (7,9): correr resolve a distância, mas gasta fôlego e obriga
        // a dosar as arrancadas em vez de disparar para sempre.
        const speed =
          (f.trail < 0
            ? tuning.patrol * (act ? 1.15 : 1)
            : levels[k].speed * (act ? 1.04 : 0.92)) +
          (b.dashAt > 0 && t >= b.dashAt && t - b.dashAt < 1.5 ? 2.5 : 0) +
          pulse * (k === 5 ? 2.9 : 1.45) +
          (tracking && k === 2 && this.sprint ? 1.18 : 0);
        const pace =
          (this.ui.hack > 0 ? 0.62 : 1) *
          (stealth && (!tracking || range > 5) ? 0.92 : 1) *
          (flank ? 0.665 + 0.019 * k : 1);
        // Dá espaço ao líder se os dois entrarem na mesma fila.
        const gapX = lead.root.position.x - p.x,
          gapZ = lead.root.position.z - p.z;
        const following =
          flank &&
          gapX * gapX + gapZ * gapZ < 6.25 &&
          gapX * dx + gapZ * dz > 0 &&
          lead.wait <= 0 &&
          lead.next === f.next;
        const stride = Math.min(d, dt * speed * pace * (following ? 0.4 : 1));
        // Direção de marcha com giro limitado: faz arco nas curvas. Perto do
        // alvo ou colado na Kai, vai direto; meia-volta (beco) vira na hora.
        let hx = dx / d,
          hz = dz / d;
        if (contact) f.corner.on = false;
        if (!contact && d > 0.6) {
          // Persegue um ponto 2,4 m à frente ao longo do trecho atual (do
          // centro da última decisão até o alvo): curva em arco largo.
          let tx = q.x,
            tz = q.z;
          if (f.corner.on) {
            const cx = f.corner.x,
              cz = f.corner.z,
              len = Math.hypot(q.x - cx, q.z - cz) || 1;
            const ux = (q.x - cx) / len,
              uz = (q.z - cz) / len,
              wx = cx - p.x,
              wz = cz - p.z;
            const wu = wx * ux + wz * uz,
              disc = wu * wu - (wx * wx + wz * wz) + 2.4 * 2.4;
            const along = Math.min(
              len,
              disc > 0 ? -wu + Math.sqrt(disc) : Math.max(0, -wu),
            );
            tx = cx + ux * along;
            tz = cz + uz * along;
          }
          const want = Math.atan2(tx - p.x, tz - p.z),
            diff = Math.atan2(
              Math.sin(want - f.heading),
              Math.cos(want - f.heading),
            );
          const limit = dt * (3 + speed * 0.6);
          f.heading =
            Math.abs(diff) > 2.4
              ? want
              : f.heading + Math.max(-limit, Math.min(limit, diff));
          hx = Math.sin(f.heading);
          hz = Math.cos(f.heading);
        } else f.heading = Math.atan2(hx, hz);
        moved = stride;
        f.state.travel += moved;
        p.x += hx * stride;
        p.z += hz * stride;
      }
      if (!moved) f.heading = f.root.rotation.y;
      const x = p.x - this.pos.x,
        z = p.z - this.pos.z,
        dist = Math.hypot(x, z);
      if (dist < captureRadius && f.wait <= 0 && this.visible(x, z, 0.1))
        return this.capture();
      const occluded = !this.visible(x, z, 0.04);
      const scrape = f.state.scrape ?? 0;
      if (scrape > 0 && dist < dragDistance) {
        dragLevel = scrape;
        dragDistance = dist;
        dragBlocked = occluded;
        dragPan =
          (x * Math.cos(this.yaw) - z * Math.sin(this.yaw)) /
          Math.max(0.01, dist);
      }
      // Voz: ruge ao descobrir a Kai, rosna na caça e grunhe patrulhando.
      const slot = f === lead ? 0 : 1;
      if (!silent && f.wait <= 0 && this.audio) {
        const side =
          (x * Math.cos(this.yaw) - z * Math.sin(this.yaw)) /
          Math.max(0.01, dist);
        let said = 0,
          power = 0;
        if (tracking && !wasTracking && t >= f.roarAt) {
          said = this.audio.monster(slot, k, "roar", dist, side, occluded);
          power = 1;
          f.roarAt = t + 12;
          f.voiceAt = nextVoiceAt(t, said, true, Math.random());
        } else if (t >= f.voiceAt) {
          said = this.audio.monster(
            slot,
            k,
            tracking ? "growl" : "grunt",
            dist,
            side,
            occluded,
          );
          power = tracking ? 0.8 : 0.5;
          f.voiceAt = nextVoiceAt(t, said, tracking, Math.random());
        }
        if (said > 0) {
          f.voiceFrom = t;
          f.voiceTo = t + said;
          f.voicePower = power;
        } else if (t < f.voiceTo)
          // A fala em andamento acompanha o Firewall (lado, distância, parede).
          this.audio.follow(slot, dist, side, occluded);
      } else if (t < f.voiceTo) {
        // Silêncio do Arconte ou Firewall parado: a fala some na hora.
        this.audio?.hush(slot);
        f.voiceTo = t;
      }
      // Envelope da boca: abre rápido, segura enquanto o som toca e fecha.
      f.state.voice =
        t < f.voiceTo && f.wait <= 0
          ? f.voicePower *
            Math.min(1, (t - f.voiceFrom) / 0.12, (f.voiceTo - t) / 0.3)
          : 0;
      if (f.wait <= 0 && dist < closest) {
        blocked = occluded;
        closest = dist;
        pan =
          (x * Math.cos(this.yaw) - z * Math.sin(this.yaw)) /
          Math.max(0.01, dist);
      }
      const moving = moved > 0;
      const blend = 1 - Math.exp(-dt * 14);
      const drive = moving ? Math.min(1, moved / (dt * 4)) : 0;
      f.state.drive +=
        (drive - f.state.drive) * (1 - Math.exp(-dt * (moving ? 10 : 8)));
      const heading =
        k === 4 && moving && !tracking
          ? f.heading + Math.sin(t * 5.2) * 0.81
          : tracking && (!moving || dist <= 2.6)
            ? Math.atan2(-x, -z)
            : moving
              ? f.heading
              : f.root.rotation.y;
      const delta = heading - f.root.rotation.y;
      const yaw = Math.atan2(Math.sin(delta), Math.cos(delta));
      f.root.rotation.y += yaw * blend;

      if (
        k !== 1 &&
        k !== 6 &&
        !!act &&
        tracking &&
        !regroup &&
        !occluded &&
        dist < (stealth ? 8.5 : 13) &&
        dist > 6 &&
        f.wait <= 0 &&
        this.time > this.surgeAt
      ) {
        f.burst = this.time + 0.85;
        this.surgeAt = this.time + 4.15 - Math.min(k * 0.22, 1.15);
        this.audio?.rush(
          (x * Math.cos(this.yaw) - z * Math.sin(this.yaw)) / dist,
        );
      }
      f.turn += (T.MathUtils.clamp(yaw, -1, 1) - f.turn) * blend;
    }
    this.trackPursuit(dt);
    if (this.ui.stunned) closest = 30;
    const proximity = Math.max(0, 1 - closest / 16) * (blocked ? 0.19 : 1);
    this.pressure +=
      (proximity - this.pressure) *
      (1 - Math.exp(-dt * (proximity > this.pressure ? 8 : 3.6)));
    if (this.ui.stunned) this.pressure *= Math.exp(-dt * 6);
    this.ui.threat = Math.round(32 * this.pressure) / 32;
    this.audio?.drag(
      this.ui.stunned ? 0 : dragLevel,
      dragDistance,
      dragPan,
      dragBlocked,
    );
    this.audio?.update(
      act,
      silent && this.ui.trace === "hidden" ? 40 : closest,
      pan,
      blocked || this.ui.stunned,
      this.ui.trace === "detected" && !this.ui.stunned,
      this.roomSound,
      closest,
    );
  }

  private roomSound = (activeCell?: number): RoomSound | undefined => {
    let origin = activeCell;
    if (origin === undefined) {
      const here = index(this.pos.x, this.pos.z);
      if (!this.walking || this.time < 9 || here === this.lastAcousticCell)
        return;
      this.lastAcousticCell = here;
      // A travessia de uma junção ou a aproximação do elevador revela o ruído do setor.
      if (here === center || neighbors[here]?.includes(center)) origin = center;
      else if (neighbors[here]?.length >= 3) origin = here;
      else return;
    }
    const point = at(origin);
    // Na junção, a origem fica no rack ao lado da passagem.
    const wall = [1, -1, N, -N].find((step) => !open(origin + step));
    const ox = wall === 1 || wall === -1 ? wall * cell * 0.36 : 0;
    const oz = wall === N || wall === -N ? Math.sign(wall) * cell * 0.36 : 0;
    const dx = point.x + ox - this.pos.x;
    const dz = point.z + oz - this.pos.z;
    const distance = Math.hypot(dx, dz);
    const zone =
      origin === center
        ? 4
        : Number(origin % N >= mid) + 2 * Number(Math.floor(origin / N) >= mid);
    return {
      cell: origin,
      zone,
      variant: zone === 4 ? 2 : zone % 2,
      distance,
      pan:
        (dx * Math.cos(this.yaw) - dz * Math.sin(this.yaw)) /
        Math.max(0.1, distance),
      blocked: !this.visible(dx, dz, 0.05),
    };
  };

  // Testa se um bloco cobre toda a largura do objeto antes de enviá-lo à GPU.
  private visible(dx: number, dz: number, r: number) {
    const length = Math.max(Math.abs(dx), Math.abs(dz));
    if (length < cell) {
      // A curta distância só há uma fronteira por eixo. Verifique qual foi cruzada primeiro.
      const { x, z } = this.pos;
      const from = index(x, z),
        to = index(x + dx, z + dz);
      if (from === to) return true;
      if (!open(to)) return false;
      if (from % N === to % N || Math.floor(from / N) === Math.floor(to / N))
        return true;
      const sx = Math.sign(dx),
        sz = Math.sign(dz);
      const tx = ((Math.round(x / cell) + sx / 2) * cell - x) / dx;
      const tz = ((Math.round(z / cell) + sz / 2) * cell - z) / dz;
      return open(from + (tx < tz ? sx : sz * N));
    }
    if (dx * dx + dz * dz > 39 * 39) return false;
    const steps = Math.ceil(length / (cell * 0.42));
    for (let j = 1; j < steps; j++) {
      const t = j / steps,
        x = this.pos.x + dx * t,
        z = this.pos.z + dz * t;
      if (open(index(x, z))) continue;
      const margin = cell * 0.5 - r * t;
      if (
        Math.abs(x - Math.round(x / cell) * cell) < margin &&
        Math.abs(z - Math.round(z / cell) * cell) < margin
      )
        return false;
    }
    return true;
  }
  // A câmera do menu é independente da posição e da mira de Kai.
  private portrait = new T.PerspectiveCamera(74, 1, 0.045, 12);
  private score?: MenuScore;
  private portraitAt = 0;
  private portraitPlace = new T.Vector3();
  /** Olhar do monstro no menu: onde o ponteiro está e onde a cabeça já chegou. */
  private gazeAt = new T.Vector2();
  private gaze = new T.Vector2();
  private portraitRotation = new T.Euler();
  private renderMenu(now: number) {
    // Movimento reduzido: um retrato parado.
    const calm = this.reduceMotion;
    const f = this.foes[this.floor]!,
      root = f.root;
    const rotation = this.portraitRotation.copy(root.rotation),
      place = this.portraitPlace.copy(root.position),
      visible = root.visible;
    const time = now * 0.001,
      dt = T.MathUtils.clamp(time - this.portraitAt, 0, 0.1);
    this.portraitAt = time;
    const act = prowl(this.floor, calm ? 0 : time, f.cycle);
    const ease = 1 - Math.exp(-dt * 5);
    this.gaze.x += (this.gazeAt.x - this.gaze.x) * ease;
    this.gaze.y += (this.gazeAt.y - this.gaze.y) * ease;
    const camera = this.portrait;
    camera.layers.set(1);
    const jolt = calm ? 0 : (act.shake * this.video.shake) / 100;
    camera.rotation.set(
      0.006 * jolt * Math.sin(time * 47),
      0.006 * jolt * Math.sin(time * 39 + 1),
      0.01 * jolt * Math.sin(time * 33 + 2),
    );
    camera.position.copy(root.position);
    const aspect = this.view.aspect;
    camera.position.z += aspect < 1 ? 3.85 : 2.84;
    camera.position.y += f.eyeY * 0.51 + (calm ? 0 : 0.02 * Math.cos(time * 0.6));
    camera.setViewOffset(1000, 1000, aspect < 1 ? -180 : -246, 0, 1000, 1000);
    camera.aspect = this.view.aspect;
    camera.updateProjectionMatrix();
    root.visible = true;
    const yaw = -0.32 + act.yaw,
      // No corredor o cão corre com o corpo recuado; aqui ele volta ao centro.
      ahead = act.z + (this.floor === 1 && !calm ? 0.47 : 0);
    root.rotation.set(-0.06, yaw, -0.034 + act.roll);
    root.position.x += Math.sin(yaw) * ahead;
    root.position.z += Math.cos(yaw) * ahead;
    const s = f.state;
    s.stunned = s.burst = s.sprint = false;
    s.calm = calm;
    s.corridor = !calm;
    s.attack = calm ? -1 : act.attack;
    s.voice = calm ? 0 : act.voice;
    s.drive = act.drive;
    s.travel = act.travel;
    // A cabeça segue o ponteiro, com atraso, menos quando ele ataca.
    const watch = 1 - act.voice;
    s.look.x = calm ? 0 : act.look.x * 0.7 + this.gaze.x * watch;
    s.look.y = calm ? 0 : act.look.y + this.gaze.y * watch;
    f.beam.z = -1;
    this.fog.density = 0.07;
    f.animate(calm ? 0.8 : time, calm ? 0 : act.act, 2, 0);
    s.corridor = false;
    s.attack = -1;
    s.voice = s.drive = s.look.x = s.look.y = 0;
    this.drawFrame(camera);
    root.visible = visible;
    root.rotation.copy(rotation);
    root.position.copy(place);
  }
  private render() {
    if (this.theatre) return this.drawTheatre();
    const u = this.ui,
      t = this.time;
    const calm = this.reduceMotion;
    this.updateApparition(t);
    const pressure = u.act === 1 ? this.pressure : 0;
    // Falhas curtas e espaçadas. O painel e a chave permanecem legíveis.
    const cut = !calm && pressure > 0.65 && t % 2.37 < 0.084;
    const dip = !calm && t % 0.69 < 0.088 ? pressure * 0.76 : 0;
    let power = calm ? 1 : 1 - dip + pressure * 0.14 * Math.sin(t * 21);
    // Prenúncio do clarão: as luzes falham em disparos cada vez mais próximos.
    const omen =
      !calm && this.preScareUntil > t
        ? 1 - Math.max(0, (this.preScareUntil - t) / SCARE_PRELUDE)
        : 0;
    if (omen > 0) {
      const blink = Math.sin(t * (38 + 34 * omen) + Math.sin(t * 17) * 2);
      power *= 1 - (0.2 + 0.34 * omen) * (0.5 + 0.5 * blink);
    }
    if (u.act === 2) {
      const phase = t * (calm ? 0.72 : 5.25),
        i = Math.floor(phase) % 5;
      this.neon.copy(palette[i]).lerp(palette[(i + 1) % 5], phase % 1);
      if (!calm)
        power = 0.81 + 0.56 * Math.pow(Math.max(0, Math.cos(t * 12)), 6);
    } else this.neon.setHex(levels[this.floor].tint);
    this.neon.multiplyScalar(
      cut ? 0.012 : power * (0.51 + 0.036 * Math.sin(t * 3)),
    );
    const threatNear = Math.max(0, Math.min(1, this.pressure));
    this.scenery!.alarm.set(
      cut ? 0.025 : power,
      calm
        ? 0.22 * Math.max(threatNear, u.act === 2 ? 1 : 0)
        : u.act === 2
          ? 1
          : Math.max(pressure, threatNear),
    );
    this.fog.density = u.torch ? 0.05 : 0.12;
    // Névoa com um brilho mínimo: o fundo do corredor vira uma bruma escura e
    // o Firewall aparece primeiro como silhueta contra ela, não some no preto.
    this.fog.color.copy(this.neon).multiplyScalar(0.0026).add(this.haze);
    this.scenery!.clock.value = calm ? t * 0.23 : t;
    this.scenery!.calm.value = calm ? 1 : 0;
    // Abertura e morte têm enquadramento próprio; o resto usa o do jogador.
    if (!this.kill) this.lens(this.film ? CAPTURE.fov : this.video.fov);
    const lean = this.video.reach === "low";
    this.scenery!.cull(index(this.pos.x, this.pos.z), lean);
    this.scenery!.detail(
      this.pos,
      this.yaw,
      (this.view.aspect * Math.tan((this.view.fov * Math.PI) / 360)) /
        Math.tan((CAPTURE.fov * Math.PI) / 360),
      this.pitch,
      this.quality,
    );
    this.scenery!.sway(t);
    if (u.status === "play")
      this.fieldMap.draw(this.pos.x, this.pos.z, this.yaw);
    // A arquitetura oclusa a porta. As malhas individuais usam o frustum da câmera.
    this.access.animate(t, u.objective === "gate", threatNear, calm);
    if (this.entry.animate(t)) this.audio?.door();
    this.stations[0].animate(t, this.stationState[0]);
    this.stations[1].animate(t, this.stationState[1]);
    const rackAt = at(records[this.floor].id);
    this.rack.tick(t, Math.hypot(this.pos.x - rackAt.x, this.pos.z - rackAt.z));
    this.guide.visible = u.act === 2 || this.time < this.guideUntil;
    if (this.guide.visible && this.waypoint >= 0 && u.count > 0) {
      const q = at(this.waypoint);
      u.bearing = Math.atan2(q.x - this.pos.x, this.pos.z - q.z) + this.yaw;
    } else u.bearing = null;
    this.drawBadges(t, power, cut);
    const sin = Math.sin(this.yaw),
      cos = Math.cos(this.yaw);
    const halfWidth = this.view.aspect * 0.91;
    const margin = 3.5 + halfWidth * (2.5 + 3 * Math.abs(Math.sin(this.pitch)));
    const optics = senses[this.floor];
    const opticalRange =
      (u.torch ? optics.sight : optics.dark) * (u.act ? 1.18 : 1);
    for (const f of this.hunters) {
      f.optics.mesh.visible = false;
      if (f.next < 0) continue;
      if (this.kill) {
        const { pose, stage } = this.kill;
        f.root.visible = pose.foe.seen;
        Object.assign(f.state, {
          attack: -1,
          corridor: true,
          stunned: false,
          burst: false,
          sprint: false,
          voice: 0,
          calm,
        });
        f.state.maul = { pose, stage };
        f.animate(t, 2, 2, 0);
        continue;
      }
      const p = f.root.position;
      const dx = p.x - this.pos.x,
        dz = p.z - this.pos.z,
        d2 = dx * dx + dz * dz;
      const depth = -dx * sin - dz * cos;
      f.root.visible =
        depth > -2.4 &&
        d2 < 36 * 36 &&
        Math.abs(dx * cos - dz * sin) <=
          Math.max(0, depth) * halfWidth + margin &&
        this.visible(dx, dz, 1.65);
      if (f.root.visible) {
        f.state.attack = this.film?.strike ?? -1;
        f.state.corridor = true;
        f.state.stunned = f.wait > 0;
        f.state.sprint = this.sprint;
        f.state.burst =
          f.burst > this.time ||
          (f.brain.dashAt > 0 &&
            t >= f.brain.dashAt &&
            t - f.brain.dashAt < 1.5);
        f.state.calm = this.reduceMotion;
        f.animate(
          t + (f === this.hunters[0] ? 0 : 0.32),
          u.act,
          Math.sqrt(d2),
          f.turn,
        );
        f.root.rotation.z = f.state.stunned ? 0.46 : 0;
        if (!f.state.stunned && !cut && d2 < 31 * 31) {
          f.opticalOrigin(this.opticOrigin);
          // Só um brilho curto no chão à frente dele; nada de feixe longo
          // atravessando o corredor (o alcance real da visão não muda).
          f.optics.aim(
            this.opticOrigin,
            p.x,
            p.z,
            f.root.rotation.y,
            Math.min(opticalRange, 3.4),
            Math.acos(optics.cone),
            f.tracking,
            t,
            calm,
            true,
          );
        }
      }
    }

    // Batimento cardíaco: dois golpes (sístole/diástole) que ficam mais fortes
    // e rápidos com a proximidade do Firewall e alimentam vinheta, tremor e luz.
    const beatCycle = 1.08 - 0.56 * threatNear,
      beat = (((t % beatCycle) + beatCycle) % beatCycle) / beatCycle;
    const heart = Math.min(
      1.5,
      Math.exp(-(((beat - 0.14) / 0.05) ** 2)) +
        0.66 * Math.exp(-(((beat - 0.32) / 0.07) ** 2)),
    );
    const heartBeat = heart * (0.35 + 0.65 * threatNear);
    const shake = this.reduceMotion ? 0 : this.video.shake / 100;
    const j = 0.041 * u.flash * u.flash * shake;
    // Tremor curto do clarão: só câmera, nunca posição ou regras.
    const jolt =
      this.scareUntil > t
        ? shake * Math.min(1, (this.scareUntil - t) / 0.3)
        : 0;
    const stress = shake * threatNear ** 1.4;
    const tension = shake * threatNear * (0.34 + 0.8 * heart);
    const tremor = stress * (0.42 + 0.3 * Math.sin(t * 11) + 0.56 * heart);
    const pulseShake =
      omen > 0 ? 0.0035 * shake * omen * Math.sin(t * 57) : 0;
    const gait = this.reduceMotion ? 0 : this.video.bob / 100;
    const bob = gait * (0.026 + (this.sprint ? 0.014 : 0) + 0.012 * stress);
    this.view.position.set(
      this.pos.x + jolt * 0.034 * Math.sin(107 * t),
      (u.quiet ? 1.26 : 1.66) +
        Math.sin(this.stride * 2) * bob +
        j * Math.cos(84 * t) +
        jolt * 0.024 * Math.cos(93 * t) +
        tremor * 0.05 * Math.sin(32 * t) +
        tension * 0.012 * Math.sin(17 * t),
      this.pos.z,
    );
    this.view.rotation.set(
      this.pitch +
        j * Math.sin(118 * t) +
        jolt * 0.018 * Math.sin(119 * t) +
        0.014 * tremor * Math.sin(35 * t) +
        0.006 * tension * Math.sin(19 * t),
      this.yaw +
        j * Math.cos(94 * t) +
        jolt * 0.022 * Math.cos(101 * t) +
        0.009 * tremor * Math.sin(27 * t) +
        0.004 * tension * Math.sin(23 * t) +
        pulseShake,
      this.reduceMotion
        ? 0
        : Math.sin(this.stride) * 0.006 * gait +
            jolt * 0.016 * Math.sin(89 * t + 0.5) +
            stress * 0.029 * Math.sin(t * 8.7) +
            tension * 0.007 * Math.sin(21 * t),
      "YXZ",
    );
    // Posição do Firewall mais próximo modula as placas/luzes de emergência.
    let nearX = this.pos.x,
      nearZ = this.pos.z,
      nearD = Infinity;
    for (const f of this.hunters) {
      if (f.next < 0) continue;
      const p = f.root.position,
        d = (p.x - this.pos.x) ** 2 + (p.z - this.pos.z) ** 2;
      if (d < nearD) {
        nearD = d;
        nearX = p.x;
        nearZ = p.z;
      }
    }
    this.scenery!.threat.set(nearX, nearZ, threatNear);
    if (this.boardingAt && !this.reduceMotion) {
      const age = t - this.boardingAt;
      const quake =
        shake *
        Math.min(1, Math.max(0, age / 0.12)) *
        Math.max(0, 1 - Math.max(0, age - 0.48) / 0.46);
      this.view.position.y += Math.sin(t * 63) * 0.018 * quake;
      this.view.position.x += Math.sin(t * 47 + 1.3) * 0.015 * quake;
      this.view.rotation.z += Math.sin(t * 41 + 0.4) * 0.008 * quake;
      const k = (age - (boardingDuration - 0.3)) / 0.3;
      if (k > 0 && k < 1) {
        const drop = Math.sin(k * Math.PI);
        this.view.position.y -= 0.06 * drop;
        this.view.rotation.x += 0.025 * Math.sin(k * Math.PI * 3) * (1 - k);
        this.view.rotation.z += 0.012 * drop;
      }
    }

    const film = this.film;
    if (film) {
      if (this.kill) this.frameKill(film);
      this.view.position.set(film.x, film.y, film.z);
      this.view.rotation.set(film.pitch, film.yaw, film.roll, "YXZ");
    }

    this.light.intensity =
      u.torch && !cut
        ? torchOptics.intensity *
          power *
          (1 - 0.18 * pressure) *
          (film?.torch ?? 1)
        : 0;
    this.edge.danger.value = this.film
      ? 0
      : Math.sqrt(Math.max(u.threat, threatNear)) *
        (this.reduceMotion ? 0.7 : 1);
    this.edge.pulse.value = this.reduceMotion ? 0 : heartBeat;
    const beam = this.scenery!.beam.set(0, 0, this.light.intensity / Math.PI);
    for (const f of this.hunters) if (f.root.visible) f.beam.copy(beam);
    this.aimTorch(t);
    if (this.light.castShadow) {
      this.light.shadow.autoUpdate =
        this.light.intensity > 0 || !this.light.shadow.map;
    }
    this.drawFrame(this.view);
  }
  // A lanterna fica na mão de Kai, abaixo e à direita do olho, e segue a mira
  // com um pequeno atraso. Como a luz não sai mais do ponto de vista, as
  // sombras dos racks e dos Firewalls ficam visíveis e se mexem ao virar.
  private torchRig = new T.Object3D();
  private torchYaw = 0;
  private torchPitch = 0;
  private torchAt = -1;
  private aimTorch(t: number) {
    const rig = this.torchRig,
      dt = t - this.torchAt;
    this.torchAt = t;
    const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
    if (dt <= 0 || dt > 0.4 || this.reduceMotion) {
      this.torchYaw = this.yaw;
      this.torchPitch = this.pitch;
    } else {
      const k = 1 - Math.exp(-dt * 11);
      this.torchYaw += wrap(this.yaw - this.torchYaw) * k;
      this.torchPitch += (this.pitch - this.torchPitch) * k;
    }
    const sway = this.reduceMotion ? 0 : 1;
    rig.rotation.set(
      this.torchPitch + sway * 0.012 * Math.sin(this.stride * 2 + 0.6),
      this.torchYaw + sway * 0.016 * Math.sin(this.stride),
      0,
      "YXZ",
    );
    rig.position
      .set(0.19, -0.23, -0.06)
      .applyEuler(this.view.rotation)
      .add(this.view.position);
    const lamp = this.film?.lamp;
    // Fora da mão a luz abre: ilumina a cela ou o Sentinel inteiro.
    const open = !lamp ? 0 : this.kill ? Math.max(0.25, this.killClose) : 1;
    this.light.angle = T.MathUtils.lerp(torchOptics.angle, 0.95, open);
    this.light.penumbra = T.MathUtils.lerp(torchOptics.penumbra, 1, open);
    this.light.shadow.intensity = this.kill ? 1 - 0.65 * this.killClose : 1;
    if (lamp) {
      rig.position.set(lamp.x, lamp.y, lamp.z);
      rig.rotation.set(lamp.pitch, lamp.yaw, 0, "YXZ");
    }
    rig.updateMatrixWorld();
    this.view.updateMatrixWorld();
    torchSpace.value
      .copy(rig.matrixWorld)
      .invert()
      .multiply(this.view.matrixWorld);
    this.light.position.copy(rig.position);
    this.light.target.position
      .set(0, 0, -2)
      .applyQuaternion(rig.quaternion)
      .add(rig.position);
  }
  /** Crachás à vista, a isca do Mímico e a mão da Kai. */
  private drawBadges(t: number, power: number, cut: boolean) {
    const u = this.ui,
      sin = Math.sin(this.yaw),
      cos = Math.cos(this.yaw),
      face = nextFace(this.faces, u.count);
    this.badges.begin({
      t,
      torch: u.torch && !cut ? power : 0,
      calm: this.reduceMotion,
      tall: this.canvas.height,
    });
    for (const i of this.remaining) {
      const s = this.badges.spot(i);
      if (!s) continue;
      const dx = s.x - this.pos.x,
        dz = s.z - this.pos.z,
        depth = -dx * sin - dz * cos;
      if (
        depth < -1 ||
        Math.abs(dx * cos - dz * sin) >
          Math.max(0, depth) * this.view.aspect * 1.02 +
            Math.abs(this.pitch) * 2 * this.view.aspect +
            1.5 ||
        dx * dx + dz * dz > 36 * 36 ||
        !this.visible(dx, dz, 0.3)
      )
        continue;
      this.badges.show(i, face, t);
    }
    if (this.decoy >= 0) {
      const p = at(this.decoy),
        d = Math.hypot(p.x - this.pos.x, p.z - this.pos.z);
      // Perto o bastante para ver que a foto não tem rosto: alguém puxa o fio.
      if (u.objective !== "memory" || t > this.nextBait - 4 || d < 2.9) {
        this.decoy = -1;
        if (this.badges.yank(t) && d < 9) this.audio?.yank();
      }
    }
    this.badges.end(t, this.view, !!this.film || u.status !== "play");
  }
  private drawFrame(camera: T.Camera, scene: T.Scene = this.scene) {
    const { width, height } = this.canvas;
    const low = this.video.resolution === "low",
      { smoothing, sharpness, grain } = this.video;
    this.filterActive =
      this.filterSupported &&
      (smoothing !== "off" || sharpness + grain > 0) &&
      this.filterBudget &&
      height >= (low ? 380 : 300) &&
      width >= 540;
    this.clarity.grain = grain / 1000;
    this.clarity.smooth = smoothing !== "off";
    this.clarity.samples = smoothing === "high" ? 4 : 0;
    this.clarity.seed = this.reduceMotion
      ? 0
      : (performance.now() * 0.06) % 997;
    if (this.filterActive)
      this.clarity.render(
        this.renderer,
        scene,
        camera,
        width,
        height,
        (sharpness / 50) * (low ? 0.18 : 0.25),
      );
    else {
      this.clarity.release();
      this.renderer.render(scene, camera);
    }
  }
  // Abertura em cena: a câmera segue o roteiro de coldOpen.ts, com o Sentinel,
  // as lâmpadas e a cela do próprio andar. Nada aqui mexe em regras da partida.
  private playFilm(elapsed: number, dt: number) {
    const f = this.hunters[0],
      track = this.track06!,
      pose = poseAt(track, elapsed, this.reduceMotion),
      before = this.filmAt,
      /** Verdadeiro no quadro em que o relógio cruza o instante. */
      cue = (at: number) => before < at && elapsed >= at;
    this.film = pose;
    this.filmAt = elapsed;
    this.time = elapsed;
    this.intro.black = pose.black;
    this.intro.lids = pose.lids;
    const inside = open(index(pose.x, pose.z));
    const home = at(start);
    this.pos.x = inside ? pose.x : home.x;
    this.pos.z = inside ? pose.z : home.z;
    this.yaw = pose.yaw;
    this.pitch = pose.pitch;
    this.pressure = pose.dread;
    this.ui.act = pose.dread > 0 ? 1 : 0;
    this.ui.torch = pose.torch > 0.02;
    this.entry.hold(pose.door);
    this.set06?.pose(elapsed, pose);
    f.next = -1;
    if (Number.isFinite(pose.foe)) {
      const p = f.root.position,
        to = onTrack(track, pose.foeAt),
        chase = onTrack(track, 0);
      const moved = Math.hypot(to.x - p.x, to.z - p.z);
      p.set(to.x, 1.52, to.z);
      f.next = index(to.x, to.z);
      f.wait = f.turn = 0;
      f.root.rotation.y = Math.atan2(chase.dx, chase.dz);
      const step = moved < 1 ? moved : 0;
      f.state.travel += step;
      const drive = dt > 0 ? Math.min(1, step / (dt * 4)) : 0;
      f.state.drive += (drive - f.state.drive) * (1 - Math.exp(-dt * 9));
      f.state.voice =
        (elapsed > 1 && elapsed < 2.4) ||
        (elapsed > story.sit - 0.6 && elapsed < story.sit + 0.9) ||
        (elapsed > story.lit && elapsed < story.lit + 2.2)
          ? 0.6 + 0.4 * Math.abs(Math.sin(elapsed * 9))
          : 0;
    }
    // O painel do elevador reage ao código que ela chuta.
    const typed = story.type.filter((k) => elapsed >= k).length;
    this.access.keypad.setState(
      elapsed >= story.denied && elapsed < story.sit
        ? "denied"
        : typed && elapsed < story.denied
          ? "typing"
          : "idle",
      elapsed < story.denied ? typed : 0,
    );
    const audio = this.ui.muted ? undefined : this.audio;
    if (audio) {
      if (pose.running) {
        const beat = Math.PI / 9.4;
        if (Math.floor(elapsed / beat) !== Math.floor(before / beat))
          audio.step("run");
      }
      audio.breathing(pose.running, elapsed < story.start[3] ? 0.95 : 0, dt);
      audio.drag(
        Number.isFinite(pose.foe) ? (f.state.scrape ?? 0) : 0,
        Math.min(pose.foe, 20),
        0,
        false,
      );
      if (cue(1)) audio.monster(0, 0, "roar", 5, 0, false);
      for (const g of this.gates06)
        if (cue(g.at + g.fall)) audio.filmHit("slam");
      if (cue(story.trip + 0.38)) audio.filmHit("fall");
      for (const at of story.type) if (cue(at)) audio.click();
      if (cue(story.denied)) audio.keypad(false);
      for (const at of story.pound) if (cue(at)) audio.filmHit("wall");
      if (cue(story.sit - 0.6)) audio.monster(0, 0, "roar", 4, 0, false);
      if (cue(story.sit + 0.38)) audio.filmHit("fall");
      for (let at = story.crawl[0] + 0.08; at < story.crawl[1]; at += 0.6)
        if (cue(at)) audio.filmHit("scuff");
      if (cue(story.crawl[1])) audio.filmHit("wall");
      if (cue(story.dark - 0.6) || cue(story.dark - 0.3)) audio.click();
      if (cue(story.lit)) {
        audio.monster(0, 0, "roar", 1.6, 0, false);
        audio.spark();
      }
      if (cue(story.start[3] + 0.1)) audio.filmHit("scuff");
      if (cue(story.start[3] + 2.8)) audio.filmHit("blow");
      // No escuro, um coração que para e outro que começa.
      for (const at of [23.1, 24.2]) if (cue(at)) audio.filmHit("heart");
      if (cue(25.0)) audio.filmHit("flat");
      for (const at of [26.2, 27, 27.8, 28.6, 29.4])
        if (cue(at)) audio.filmHit("heart");
      if (cue(31.4)) audio.door();
      for (const at of [32.8, 33.5, 34.2, 34.9])
        if (cue(at)) audio.step("sneak");
    }
    this.hidden = false;
    this.render();
  }
  private strike06() {
    this.set06?.dispose();
    this.set06 = undefined;
  }
  private leaveFilm() {
    this.film = undefined;
    this.strike06();
    this.time = this.yaw = this.pitch = this.stride = this.pressure = 0;
    this.torchAt = -1;
    this.pos = { ...at(start) };
    this.ui.act = 0;
    this.entry.hold(0);
    this.access.keypad.setState("off", 0);
    this.audio?.drag(0, 20, 0, false);
    const f = this.hunters[0];
    f.root.rotation.set(0, 0, 0);
    this.spawn(f, this.previousHunterStart);
  }
  private loop = (now: number) => {
    const elapsed = (now - this.last) * 0.001;
    this.last = now;
    if (this.ui.status !== "menu") this.score?.leave();
    if (this.ui.status === "capture")
      return this.renderCapture(Math.max(0, (now - this.capturedAt) * 0.001));
    if (this.ui.status === "menu") {
      if (!this.score && typeof AudioContext !== "undefined")
        this.score = new MenuScore(prefs());
      this.score?.tick(this.floor, now * 0.001, this.reduceMotion);
      if (
        !this.hidden ||
        (!this.reduceMotion && !document.hidden)
      ) {
        this.renderMenu(now);
        this.hidden = true;
      }
      return;
    }
    if (this.ui.status !== "play") {
      if (!this.hidden) {
        this.render();
        this.hidden = true;
      }
      return;
    }
    if (this.ui.opening) {
      const clock = this.intro,
        step = T.MathUtils.clamp(elapsed, 0, 0.1);
      clock.elapsed += step;
      clock.hold = this.keys.has("Space") ? clock.hold + step / 0.65 : 0;
      const shot = shots.findIndex((s) => clock.elapsed < s.end);
      if (shot >= 0 && clock.hold < 1) {
        if (shot !== clock.shot) {
          clock.shot = shot;
          this.audio?.introCue(shot);
          const frame = shots[shot];
          this.audio?.voice();
          this.dialogue.start(
            frame.voice,
            frame.line,
            frame.start + 0.08,
            false,
            frame.end - frame.start,
          );
        }
        this.dialogue.tick(
          clock.elapsed,
          this.ui.muted ? undefined : this.audio,
        );
        this.playFilm(clock.elapsed, step);
        return;
      }
      this.leaveFilm();
      this.keys.clear();
      this.audio?.introCue(-1);
      this.audio?.voice();
      this.ui.opening = false;
      this.ui.torch = true;
      this.arrive(shot === -1);
      this.audio?.click();
      this.render();
      this.send();
      return;
    }
    this.hidden = false;
    if (this.theatre && !this.stageReady) {
      this.stageReady = (this.renderer.info.programs ?? []).every((p) =>
        (p as unknown as { isReady(): boolean }).isReady(),
      );
      return;
    }
    if (this.ui.recall)
      return this.tickRecall(T.MathUtils.clamp(elapsed, 0, 0.1));
    const dt = Math.min(0.2, elapsed);
    if (dt < 0) return;
    this.time += dt;
    this.ui.warning =
      !this.ui.scene && this.ui.act === 1 && this.time < this.warningUntil;
    this.ui.flash = Math.max(0, this.ui.flash - dt * 1.7);
    if (this.time > this.until) {
      if (this.ui.scene || this.lines.length) this.nextLine();
      else {
        this.ui.msg = "";
        if (this.deferred) {
          this.say(this.deferred);
          this.deferred = "";
        }
      }
    }
    if (this.ui.msg)
      this.dialogue.tick(this.time, this.ui.muted ? undefined : this.audio);
    if (this.ui.scene) {
      this.rideTime += dt;
      return this.drawTheatre();
    }
    if (this.ui.status !== "play") return;
    for (let rest = dt; rest > 0 && this.ui.status === "play"; rest -= 1 / 60)
      this.move(Math.min(rest, 1 / 60));
    if (this.capturedAt) return;
    this.tickHorror();
    this.render();
    if (now - this.stamp > 32) {
      this.stamp = now;
      this.send();
    }
    // Compilação de materiais e decodificação inicial não medem o custo contínuo.
    if (now < this.measureAfter || elapsed > 0.25) return;
    this.frames++;
    // Com limite de FPS, um quadro que esperou a vez não é engasgo.
    const { limit, interval } = this.pacer;
    const slow = limit.fps ? (1000 / limit.fps + interval * 1.1) / 1000 : 0;
    if (elapsed > Math.max(0.021, slow)) this.stalls++;
    this.sample += elapsed;
    if (
      this.sample >= 0.65 ||
      (this.sample >= 0.32 &&
        this.frames >= 4 &&
        this.frames < this.sample * 36)
    ) {
      const fps = this.frames / this.sample;
      if (this.video.showFps)
        this.ui.performance =
          Math.round(fps) +
          " FPS  /  " +
          this.canvas.width +
          " × " +
          this.canvas.height +
          (this.filterActive && this.clarity.smooth ? "  /  AA" : "");
      const stallRate = this.stalls / this.frames;
      const lowProfile =
        this.video.resolution === "low" && this.video.textures === "low";
      const roof = limit.fps || Infinity;
      this.stable = fps >= 58 && stallRate < 0.08 ? this.stable + 1 : 0;
      this.slowFilter = this.filterActive && fps < 56 ? this.slowFilter + 1 : 0;
      if (this.video.adaptive && this.slowFilter >= (fps < 35 ? 1 : 2)) {
        // Preserva o tamanho da imagem primeiro. O filtro volta com folga sustentada.
        this.filterBudget = false;
        this.filterPatience *= 2;
        this.stable = 0;
      } else if (
        this.video.adaptive &&
        this.slowFilter === 0 &&
        (fps < 54 || (fps < 60 && stallRate >= 0.21)) &&
        this.quality > this.minimumScale
      ) {
        this.stable = 0;
        this.quality = Math.max(
          this.minimumScale,
          this.quality * (fps < 25 ? 0.6 : fps < 43 ? 0.8 : 0.91),
        );
        this.resize();
      } else if (
        this.video.adaptive &&
        fps < (lowProfile ? [56, 47, 36][this.renderTier] : 41) &&
        this.renderTier < (lowProfile ? 3 : 1) &&
        this.quality <= this.minimumScale
      ) {
        // O limite normal já foi atingido. Permite um passo extra em GPUs muito lentas.
        this.renderTier++;
        this.quality *= 0.79;
        this.resize();
      } else if (
        this.video.adaptive &&
        this.stable >= (fps >= 65 ? 2 : 6) &&
        this.quality < 1
      ) {
        this.stable = 0;
        this.quality = Math.min(1, this.quality + (fps >= 65 ? 0.14 : 0.05));
        this.resize();
      } else if (
        this.video.adaptive &&
        !this.filterBudget &&
        this.quality >= 0.98 &&
        fps >= Math.min(70, roof * 0.97) &&
        this.stable >= 10 * this.filterPatience
      ) {
        this.filterBudget = true;
        this.stable = 0;
      }
      this.stalls = this.sample = this.frames = 0;
    }
  };
  dispose() {
    this.startRequest++;
    this.keyboardCapture.release();
    this.pacer.stop();
    window.removeEventListener("resize", this.resize);
    window.removeEventListener("keydown", this.down);
    window.removeEventListener("keyup", this.up);
    window.removeEventListener("blur", this.pause);
    document.removeEventListener("mousemove", this.mouse);
    document.removeEventListener("pointerlockchange", this.lockChange);
    document.removeEventListener("fullscreenchange", this.fullscreenChange);
    this.canvas.removeEventListener("click", this.clickCanvas);
    this.canvas.removeEventListener("contextmenu", this.context);
    this.canvas.removeEventListener("mousedown", this.gameMouse);
    this.canvas.removeEventListener("auxclick", this.gameMouse);
    this.canvas.removeEventListener("dragstart", this.gameMouse);
    this.canvas.removeEventListener("wheel", this.gameWheel);
    window.removeEventListener("mouseup", this.gameMouse);
    this.unsubscribe();
    this.score?.dispose();
    this.audio?.dispose();
    for (const f of this.foes) if (f && !f.root.parent) this.scene.add(f.root);
    this.scene.traverse((o) => {
      if (o instanceof T.Mesh || o instanceof T.Line || o instanceof T.Sprite) {
        if (o instanceof T.InstancedMesh) o.dispose();
        if (o instanceof T.SkinnedMesh) o.skeleton.dispose();
        o.geometry.dispose();
        o.material.map?.dispose();
        o.material.dispose();
      }
    });
    disposeSurfaces();
    this.closeTheatre();
    this.light.shadow.dispose();
    this.clarity.dispose();
    this.renderer.dispose();
  }
}
