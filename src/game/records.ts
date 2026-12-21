import * as T from "three";
import { at, cell, N, records } from "./maze";

export function panel() {
  const canvas = document.createElement("canvas");
  canvas.width = 384;
  canvas.height = 512;
  const c = canvas.getContext("2d")!,
    map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  const mesh = new T.Mesh(
    new T.PlaneGeometry(1.3, 1.74),
    new T.MeshBasicMaterial({ map }),
  );
  mesh.rotation.y = -Math.PI / 2;
  function show(floor: number, saved: boolean, burned = false) {
    const row = records[floor],
      p = at(row.id);
    mesh.position.set(p.x + cell / 2 - 0.23, 1.55, p.z);
    const color = burned ? "#ff504e" : saved ? "#7bafaf" : "#ffd37b";
    c.fillStyle = "#11161a";
    c.fillRect(0, 0, 384, 512);
    c.fillStyle = color;
    c.fillRect(8, 8, 368, 5);
    c.fillRect(8, 499, 368, 4);
    c.font = "22px monospace";
    c.fillText("Æ  AETHER     /     0" + (floor + 1), 24, 56);
    c.font = "bold 60px monospace";
    c.fillText(row.code, 24, 164);
    for (let i = 0; i < 72; i++) {
      const h =
        10 + Math.pow(Math.sin(i * 0.15), 4) * 138 * Math.abs(Math.sin(i * 7));
      c.fillRect(14 + 5 * i, 297 - h / 2, 3, h);
    }
    c.font = "bold 28px monospace";
    c.fillText(
      burned ? "OFFLINE" : saved ? "CÓPIA LOCAL" : "REGISTRO RESTRITO",
      24,
      454,
    );
    map.needsUpdate = true;
  }
  return { mesh, show };
}
export class FieldMap {
  private trail = document.createElement("canvas");
  private visited = new Uint8Array(N * N);
  private size: number;
  private context: CanvasRenderingContext2D;
  private ink: CanvasRenderingContext2D;
  private shown = false;
  private frame: HTMLElement;
  private lastX = NaN;
  private lastZ = NaN;
  private lastYaw = NaN;
  private dirty = true;

  constructor(private canvas: HTMLCanvasElement) {
    this.frame = canvas.closest<HTMLElement>(".field-map")!;
    this.context = canvas.getContext("2d")!;
    this.trail.width = this.trail.height = canvas.width;
    this.ink = this.trail.getContext("2d")!;
    this.size = (canvas.width - 24) / N;
  }

  reset() {
    this.visited.fill(0);
    this.ink.clearRect(0, 0, this.trail.width, this.trail.height);
    this.dirty = true;
  }

  visit(id: number) {
    if (this.visited[id]) return;
    this.visited[id] = 1;
    const x = 12 + (id % N) * this.size;
    const y = 12 + Math.floor(id / N) * this.size;
    this.ink.fillStyle = "#255664";
    this.ink.fillRect(x, y, this.size, this.size);
    this.ink.fillStyle = "#83c8ce";
    this.ink.fillRect(
      x + this.size * 0.38,
      y + this.size * 0.38,
      this.size * 0.24,
      this.size * 0.24,
    );
    this.dirty = true;
  }

  expand(active: boolean) {
    if (this.shown === active) return;
    this.shown = active;
    this.frame.hidden = !active;
  }

  draw(x: number, z: number, yaw: number) {
    if (
      !this.shown ||
      (!this.dirty &&
        this.lastX === x &&
        this.lastZ === z &&
        this.lastYaw === yaw)
    )
      return;
    this.lastX = x;
    this.lastZ = z;
    this.lastYaw = yaw;
    this.dirty = false;
    const c = this.context;
    c.clearRect(0, 0, this.canvas.width, this.canvas.height);
    c.drawImage(this.trail, 0, 0);
    c.save();
    c.translate(
      12 + (x / cell + 0.5) * this.size,
      12 + (z / cell + 0.5) * this.size,
    );
    c.rotate(-yaw);
    c.beginPath();
    c.moveTo(0, -10);
    c.lineTo(6, 6);
    c.lineTo(0, 3);
    c.lineTo(-6, 6);
    c.closePath();
    c.fillStyle = "#96fff7";
    c.strokeStyle = "#050a0f";
    c.lineWidth = 3;
    c.stroke();
    c.fill();
    c.restore();
  }
}
