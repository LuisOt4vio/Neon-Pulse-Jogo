import * as T from "three";
import { at, cell, isSealed, N, open } from "./maze";
import {
  D,
  FRONT,
  HGT,
  lambert,
  merged,
  metals,
  piece,
  taskFace,
  W,
  Y,
  type Face,
} from "./taskFaces";
import type { TaskKind } from "./taskRun";

export type StationState = "idle" | "active" | "done";

// Os racks avançam ~0,2 m; a caixa fica presa por suportes à frente deles.
const OFFSET = 0.24 + D / 2;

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

const { steel, dark } = metals,
  hazard = lambert(0xb37a18, 0x1c1204);
/** Cada frente é montada uma vez; duas caixas do mesmo tipo não coexistem. */
const faces = new Map<TaskKind, Face>();
let halo: T.Texture | undefined;

/**
 * Caixa de manutenção presa na parede da célula. A base é comum; a frente muda
 * com o tipo de task (taskFaces.ts). O LED fica apagado até ela ter energia,
 * pulsa âmbar enquanto espera e fica verde quando pronta.
 */
export function taskStation() {
  const group = new T.Group();
  group.name = "task-station";
  group.visible = false;
  const body = new T.Group();
  group.add(body);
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
  const led = new T.MeshBasicMaterial({ color: 0x000000 });
  const ledMesh = new T.Mesh(piece(0, 0, 0, 0.05, 0.05, 0.02), led);
  ledMesh.position.set(W / 2 - 0.08, HGT / 2 - 0.08, FRONT + 0.012);
  body.add(ledMesh);
  const glow = new T.Sprite(
    new T.SpriteMaterial({
      map: (halo ??= glowMap()),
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

  let face: Face | undefined;
  /** Ponto no chão em frente à caixa: onde o jogador fica para usá-la. */
  const spot = new T.Vector3();
  const dirs: [number, number, number][] = [
    [-N, 0, -1],
    [1, 1, 0],
    [N, 0, 1],
    [-1, -1, 0],
  ];
  const station = {
    group,
    spot,
    /** Célula em que está presa. */
    cell: -1,
    place(id: number, kind: TaskKind, step?: number) {
      if (face) body.remove(face.group);
      face = faces.get(kind);
      if (!face) faces.set(kind, (face = taskFace(kind)));
      body.add(face.group);
      const c = at(id);
      // Um corredor lacrado também é parede, mas a porta soldada fica livre.
      const [, dx, dz] =
        dirs.find(([d]) => d === step) ??
        dirs.find(([d]) => !open(id + d) && !isSealed(id, d)) ??
        dirs[0];
      const r = cell / 2 - OFFSET;
      group.position.set(c.x + dx * r, Y, c.z + dz * r);
      group.rotation.y = Math.atan2(-dx, -dz);
      spot.set(c.x + dx * (r - 0.75), 0, c.z + dz * (r - 0.75));
      station.cell = id;
      group.visible = true;
    },
    hide() {
      group.visible = false;
      station.cell = -1;
    },
    animate(time: number, state: StationState) {
      if (!group.visible) return;
      const active = state === "active",
        finished = state === "done";
      if (active) {
        const k = 0.55 + 0.45 * Math.sin(time * 4.2);
        led.color.setRGB(1 * k + 0.2, 0.55 * k + 0.08, 0.08);
        glow.material.color.setHex(0xffa22a).multiplyScalar(0.35 + 0.65 * k);
      } else if (finished) {
        led.color.setHex(0x48ff8a);
        glow.material.color.setHex(0x2aff7a).multiplyScalar(0.5);
      } else led.color.setHex(0x1c0806);
      glow.visible = active || finished;
      face?.animate?.(time, { active, finished });
    },
  };
  return station;
}
