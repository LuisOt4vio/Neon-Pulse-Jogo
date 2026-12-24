import * as T from "three";
import { at, cell, center, N, records } from "./maze";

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
  // Tela de onda: pequena (256×64) e redesenhada só de perto, a ~12 Hz.
  const scopeCanvas = document.createElement("canvas");
  scopeCanvas.width = 256;
  scopeCanvas.height = 64;
  const sc = scopeCanvas.getContext("2d")!,
    scopeMap = new T.CanvasTexture(scopeCanvas);
  scopeMap.colorSpace = T.SRGBColorSpace;
  const scope = new T.Mesh(
    new T.PlaneGeometry(1.18, 0.34),
    new T.MeshBasicMaterial({ map: scopeMap }),
  );
  scope.position.set(0, -0.14, 0.004);
  mesh.add(scope);
  let state: "weak" | "saved" | "burned" = "weak",
    drawnAt = -1;
  function drawScope(time: number) {
    sc.fillStyle = "#050807";
    sc.fillRect(0, 0, 256, 64);
    sc.strokeStyle = "#16221f";
    sc.lineWidth = 1;
    for (let x = 16; x < 256; x += 32) {
      sc.beginPath();
      sc.moveTo(x, 0);
      sc.lineTo(x, 64);
      sc.stroke();
    }
    sc.beginPath();
    sc.moveTo(0, 32);
    sc.lineTo(256, 32);
    sc.stroke();
    const color =
      state === "burned"
        ? "#ff504e"
        : state === "saved"
          ? "#7de8d0"
          : "#ffcf6e";
    sc.strokeStyle = color;
    sc.shadowColor = color;
    sc.shadowBlur = 6;
    sc.lineWidth = 2;
    sc.beginPath();
    for (let x = 0; x <= 256; x += 2) {
      const u = x / 256;
      let y = 32;
      if (state === "saved") y += Math.sin(u * 18 + time * 3) * 14;
      else if (state === "burned")
        y += Math.abs(((time * 0.7) % 1) - u) < 0.015 ? -10 : 0;
      else {
        // Sinal fraco: a onda certa afogada em chiado.
        const noise =
          Math.sin(u * 211 + time * 37) * Math.sin(u * 67 - time * 13) * 15;
        y += Math.sin(u * 18 + time * 3) * 6 + noise;
      }
      if (x) sc.lineTo(x, y);
      else sc.moveTo(x, y);
    }
    sc.stroke();
    sc.shadowBlur = 0;
    scopeMap.needsUpdate = true;
  }
  function show(floor: number, saved: boolean, burned = false) {
    const row = records[floor],
      p = at(row.id);
    mesh.position.set(p.x + cell / 2 - 0.23, 1.55, p.z);
    state = burned ? "burned" : saved ? "saved" : "weak";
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
    // Moldura da tela de onda (a onda em si é a malha da frente).
    c.strokeStyle = color;
    c.lineWidth = 3;
    c.strokeRect(14, 196, 356, 104);
    c.font = "bold 28px monospace";
    c.fillText(
      burned ? "OFFLINE" : saved ? "CÓPIA LOCAL" : "SINAL FRACO",
      24,
      454,
    );
    map.needsUpdate = true;
    drawScope(0);
    drawnAt = -1;
  }
  /** Anima a tela de onda só de perto, no máximo 12 vezes por segundo. */
  function tick(time: number, distance: number) {
    if (distance >= 12 || (drawnAt >= 0 && time - drawnAt < 1 / 12)) return;
    drawnAt = time;
    drawScope(time);
  }
  return { mesh, show, tick };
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
  /** A Kai só anota o elevador depois de passar perto dele. */
  private lift = false;

  constructor(private canvas: HTMLCanvasElement) {
    this.frame = canvas.closest<HTMLElement>(".field-map")!;
    this.context = canvas.getContext("2d")!;
    this.trail.width = this.trail.height = canvas.width;
    this.ink = this.trail.getContext("2d")!;
    this.size = (canvas.width - 24) / N;
  }

  reset() {
    this.visited.fill(0);
    this.lift = false;
    this.ink.clearRect(0, 0, this.trail.width, this.trail.height);
    this.dirty = true;
  }

  visit(id: number) {
    if (this.visited[id]) return;
    this.visited[id] = 1;
    if (Math.abs((id % N) - (center % N)) + Math.abs(Math.floor(id / N) - Math.floor(center / N)) < 3)
      this.lift = true;
    // Contorno à caneta: a casa entra maior, na cor da tinta, e o miolo dela e
    // das vizinhas é clareado de novo. O que sobra é só a parede de fora.
    const s = this.size,
      pen = 2.2;
    const x = 12 + (id % N) * s,
      y = 12 + Math.floor(id / N) * s;
    this.ink.fillStyle = "#1c2233";
    this.ink.fillRect(x - pen, y - pen, s + pen * 2, s + pen * 2);
    this.ink.fillStyle = "#e6e0cb";
    for (const dz of [-1, 0, 1])
      for (const dx of [-1, 0, 1]) {
        const q = id + dx + dz * N;
        if (this.visited[q])
          this.ink.fillRect(x + dx * s - 0.3, y + dz * s - 0.3, s + 0.6, s + 0.6);
      }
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
    const s = this.size;
    if (this.lift) {
      const ex = 12 + (center % N) * s,
        ey = 12 + Math.floor(center / N) * s;
      c.strokeStyle = c.fillStyle = "#1c2233";
      c.lineWidth = 2.4;
      c.strokeRect(ex + 3, ey + 3, s - 6, s - 6);
      c.beginPath();
      c.moveTo(ex + s / 2, ey + 4);
      c.lineTo(ex + s / 2, ey + s - 4);
      c.stroke();
      c.font = '30px "Covered By Your Grace", cursive';
      c.textAlign = "center";
      c.lineWidth = 6;
      c.strokeStyle = "#e6e0cb";
      c.strokeText("elevador", ex + s / 2, ey - 6);
      c.fillText("elevador", ex + s / 2, ey - 6);
    }
    c.save();
    c.translate(12 + (x / cell + 0.5) * s, 12 + (z / cell + 0.5) * s);
    c.rotate(-yaw);
    c.beginPath();
    c.moveTo(0, -17);
    c.lineTo(11, 11);
    c.lineTo(0, 5);
    c.lineTo(-11, 11);
    c.closePath();
    c.fillStyle = "#b3201a";
    c.strokeStyle = "#e6e0cb";
    c.lineWidth = 4;
    c.stroke();
    c.fill();
    c.restore();
  }
}
