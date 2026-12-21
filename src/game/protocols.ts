import * as T from "three";
import { corruption } from "./Corruption";
import { at, index, path, node, cell, open } from "./maze";

export function protocol(k: number) {
  return corruption(k);
}

// Sondas de segurança fazem rondas. O contato custa energia, nunca uma morte direta.
export class Probes {
  mesh = new T.InstancedMesh(
    new T.IcosahedronGeometry(0.27, 0),
    new T.MeshBasicMaterial({ wireframe: true, color: 0xff4267 }),
    3,
  );
  private point = new T.Object3D();
  private cooldown = 0;
  private hunter = false;
  private hunterPos = new T.Vector3();
  private goal = 0;
  private nextMove = 0;
  private awake = false;
  private loops: number[][] = [];
  constructor() {
    this.mesh.frustumCulled = false;
  }
  reset(floor: number) {
    this.cooldown = 0;
    this.mesh.count = 0;
    this.loops = [];
    this.hunter = floor >= 5;
    this.awake = false;
    this.nextMove = 0;
    if (floor < 2) return;
    for (const z of floor < 4 ? [8] : [8, 1]) {
      const start = node(1, z),
        track = [start];
      while (open(track[track.length - 1] + 1))
        track.push(track[track.length - 1] + 1);
      if (track.length > 1) this.loops.push(track);
    }
  }
  step(dt: number, t: number, x: number, z: number, active: boolean) {
    this.mesh.count = active ? this.loops.length : 0;
    let hit = false;
    for (let j = 0; j < this.mesh.count; j++) {
      const route = this.loops[j],
        n = route.length - 1;
      const a = at(route[0]),
        s = (t * (1.12 + j * 0.17) + n * 0.65) % (2 * n);
      this.point.position.set(
        a.x + cell * (n - Math.abs(s - n)),
        1.14 + 0.24 * Math.sin(t * 6),
        a.z,
      );
      this.point.rotation.set(t * 3, t * 2, t);
      this.point.updateMatrix();
      this.mesh.setMatrixAt(j, this.point.matrix);
      if (
        t > this.cooldown &&
        Math.hypot(x - this.point.position.x, z - a.z) < 0.96
      ) {
        hit = true;
        this.cooldown = t + 5;
      }
    }
    // A terceira sonda persegue por caminhos válidos e desliga após contato.
    if (active && this.hunter) {
      const p = this.hunterPos;
      if (!this.awake) {
        const left = node(1, 15),
          right = node(15, 15);
        this.goal = x < at(node(8, 8)).x ? right : left;
        const start = at(this.goal);
        p.set(start.x, 1.1, start.z);
        this.awake = true;
      }
      if (t >= this.nextMove) {
        const target = at(this.goal),
          dx = target.x - p.x,
          dz = target.z - p.z,
          d = Math.hypot(dx, dz);
        if (d < 0.01) {
          const here = index(x, z);
          this.goal =
            here === this.goal
              ? this.goal
              : (path(this.goal, here)[1] ?? this.goal);
        } else {
          const step = Math.min(1, (dt * 5.35) / d);
          p.x += dx * step;
          p.z += dz * step;
        }
        this.point.position.copy(p);
        this.point.position.y += 0.24 * Math.sin(7 * t);
        this.point.rotation.set(t * 2, t * 4, t);
        this.point.scale.setScalar(1.55);
        this.point.updateMatrix();
        this.mesh.setMatrixAt(this.mesh.count++, this.point.matrix);
        this.point.scale.setScalar(1);
        if (t > this.cooldown && Math.hypot(x - p.x, z - p.z) < 1) {
          hit = true;
          this.cooldown = t + 5;
          this.nextMove = t + 6;
        }
      }
    }
    if (this.mesh.count) this.mesh.instanceMatrix.needsUpdate = true;
    return hit;
  }
}
