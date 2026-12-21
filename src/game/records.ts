import * as T from "three";
import { at, cell, cells, N, mid, index, records } from "./maze";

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
export class Radar {
  private tile = document.createElement("canvas");
  private seen = new Set<number>();
  private last = -1;
  private prev = NaN;
  private count = -1;
  private unit = 16;
  private marker: SVGElement;
  constructor(private canvas: HTMLCanvasElement) {
    this.marker = canvas.nextElementSibling as SVGElement;
  }
  reset() {
    this.seen.clear();
    this.last = -1;
    this.prev = NaN;
    this.unit = cells.some(
      (i) => i % N < 3 || i % N > N - 4 || i < 3 * N || i >= (N - 3) * N,
    )
      ? 12
      : 16;
    this.tile.width = this.tile.height = N * 16;
    const ctx = this.tile.getContext("2d")!;
    ctx.fillStyle = "#334e5d";
    for (const i of cells)
      ctx.fillRect((i % N) * 16, Math.floor(i / N) * 16, 16, 16);
  }
  expand(active: boolean) {
    this.canvas.closest(".radar")?.classList.toggle("wide", active);
  }
  draw(
    time: number,
    x: number,
    z: number,
    yaw: number,
    target: number,
    key: boolean,
    remaining: Set<number>,
  ) {
    const here = index(x, z),
      u = (x / cell - mid) * this.unit,
      v = (z / cell - mid) * this.unit;
    const signature = Math.round(u * 4) * 2000 + Math.round(v * 4);
    const refresh =
      !this.seen.has(here) || this.count !== remaining.size || this.key !== key;
    if (!refresh && time - this.last < 1 / 60) return;
    if (this.prev !== yaw || signature !== this.location) {
      const cos = Math.cos(yaw),
        sin = Math.sin(yaw);
      this.marker.style.transform =
        "translate(" +
        (u * cos - v * sin) / 0.4 +
        "%," +
        (u * sin + v * cos) / 0.4 +
        "%)";
      if (this.prev !== yaw)
        this.canvas.style.transform = "rotate(" + yaw + "rad)";
      this.prev = yaw;
      this.location = signature;
    }
    this.last = time;
    if (!refresh) return;
    this.key = key;
    this.count = remaining.size;
    this.seen.add(here);
    const tile = this.tile.getContext("2d")!;
    tile.fillStyle = "#477f92";
    tile.fillRect((here % N) * 16, Math.floor(here / N) * 16, 16, 16);
    const c = this.canvas.getContext("2d")!;
    c.clearRect(0, 0, 400, 400);
    c.save();
    c.translate(200, 200);
    // A diagonal inteira cabe no visor mesmo quando o mapa gira 45 graus.

    const size = N * this.unit;
    c.drawImage(this.tile, -size / 2, -size / 2, size, size);
    for (let j = 0; j < 48; j++) {
      c.fillStyle = j % 12 ? "#537886" : "#88dbe6";
      c.fillRect(-1, -195, 2, j % 12 ? 5 : 11);
      c.rotate(Math.PI / 24);
    }
    c.fillStyle = "#c8faff";
    c.textAlign = "center";
    c.font = "bold 19px monospace";
    c.fillText("N", 0, -161);
    for (const i of remaining) {
      const a = ((i % N) - mid) * this.unit,
        b = (Math.floor(i / N) - mid) * this.unit;
      c.fillStyle = "#061220";
      c.fillRect(a - 7, b - 7, 14, 14);
      c.fillStyle = "#f2ffff";
      c.fillRect(a - 5, b - 5, 10, 10);
    }
    c.strokeStyle = "#6affaa";
    c.lineWidth = 4;
    c.strokeRect(-7, -7, 14, 14);
    if (key) {
      const a = ((target % N) - mid) * this.unit,
        b = (Math.floor(target / N) - mid) * this.unit;
      c.fillStyle = "#ffbf39";
      c.beginPath();
      c.arc(a, b, 10, 0, Math.PI * 2);
      c.fill();
    }
    c.restore();
  }
  private location = NaN;
  private key = false;
}
