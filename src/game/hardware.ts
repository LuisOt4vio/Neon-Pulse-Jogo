import * as T from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { at, cells, N, cell, open } from "./maze";

// O desenho e o halo são preparados uma vez e compartilhados por todos os cartões.
export function chipBatch(capacity: number) {
  const art = document.createElement("canvas");
  art.width = art.height = 256;
  const c = art.getContext("2d")!;
  const glow = c.createRadialGradient(128, 128, 32, 128, 128, 127);
  glow.addColorStop(0, "#00dbff8c");
  glow.addColorStop(0.57, "#00d5ff24");
  glow.addColorStop(1, "#00d5ff00");
  c.fillStyle = glow;
  c.fillRect(0, 0, 256, 256);
  // Cartucho PULSE com encapsulamento translúcido e terminais de contato.
  const plate = new Path2D(
    "M68 52L79 41H154L188 75V182L178 193V210H68V163L74 157V133L68 127Z",
  );
  const metal = c.createLinearGradient(64, 42, 190, 210);
  metal.addColorStop(0, "#107998");
  metal.addColorStop(0.42, "#051526");
  metal.addColorStop(1, "#034258");
  c.fillStyle = metal;
  c.shadowColor = "#00eaff";
  c.shadowBlur = 10;
  c.fill(plate);
  c.lineWidth = 4;
  c.strokeStyle = "#84fbff";
  c.stroke(plate);
  c.shadowBlur = 0;
  c.fillStyle = "#00edff";
  c.fill(new Path2D("M154 52V76H178Z"));
  c.fillRect(82, 55, 32, 5);
  c.fillRect(82, 64, 20, 2);
  c.strokeStyle = "#097e96";
  c.lineWidth = 2;
  for (const r of [25, 31, 39]) {
    c.beginPath();
    c.arc(130, 120, r, 0, 7);
    c.stroke();
  }
  c.fillStyle = "#001022";
  c.beginPath();
  c.arc(130, 120, 28, 0, Math.PI * 2);
  c.fill();
  c.fillStyle = "#faffff";
  c.shadowBlur = 8;
  const heights = [10, 28, 17, 56, 32, 17, 10];
  heights.forEach((h, j) => c.fillRect(97 + j * 10, 120 - h / 2, 8, h));
  c.shadowBlur = 0;
  c.fillStyle = "#00d6ee";
  c.fillRect(82, 166, 90, 3);
  for (let j = 0; j < 7; j++) {
    c.fillStyle = "#ffda83";
    c.fillRect(83 + 13 * j, 181, 8, 24);
    c.fillStyle = "#fff8da";
    c.fillRect(83 + 13 * j, 181, 8, 5);
  }
  const map = new T.CanvasTexture(art);
  map.colorSpace = T.SRGBColorSpace;
  const mesh = new T.InstancedMesh(
    new T.PlaneGeometry(1.12, 1.12),
    new T.MeshBasicMaterial({ map, transparent: true, depthWrite: false }),
    capacity,
  );
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
  mesh.count = 0;
  mesh.frustumCulled = false;
  return mesh;
}

// Um atlas de luzes por malha, com etiquetas e trilhas de dados emissivas.
export function racks(p: CanvasRenderingContext2D, level: number) {
  let seed = 93 + level;
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  function r(x: number, y: number, w: number, h: number, color: string) {
    p.fillStyle = color;
    p.fillRect(x, y, w, h);
  }
  r(0, 0, 512, 512, "#080d14");
  for (let j = 0; j < 4; j++) {
    const x = j * 128;
    r(x + 2, 31, 123, 449, "#27323b");
    r(x + 5, 33, 117, 441, "#080b11");
    r(x + 1, 32, 2, 442, "#7e8992");
    r(x + 124, 38, 2, 430, "#333c4d");
    r(x + 11, 42, 104, 51, "#242f3b");
    p.fillStyle = "#a0cbda";
    p.font = "bold 12px monospace";
    p.fillText("Æ / RACK 0" + (j + 1), x + 19, 61);
    p.font = "9px monospace";
    p.fillStyle = "#4fefec";
    p.fillText(
      [
        "K09 : CACHE",
        "TRACE : SYS",
        "PULSE : KAI",
        "OP : VOSS",
        "K09 : LAB",
        "IRIS : LINK",
        "CORE : LIVE",
      ][level],
      x + 18,
      79,
    );
    for (let i = 0; i < 14; i++) {
      const y = 100 + i * 25;
      r(x + 10, y, 107, 22, i % 4 ? "#333e4c" : "#172330");
      r(x + 10, y, 107, 1, "#72808b");
      r(x + 13, y + 2, 3, 18, "#788188");
      for (let k = 0; k < 8; k++) {
        r(x + 21 + 8 * k, y + 4, 6, 14, "#0a1017");
        r(x + 21 + 8 * k, y + 4, 1, 13, "#697986");
        // Microperfurações, trava e parafusos na escala do atlas 1024.
        r(x + 22 + k * 8, y + 4.5, 4.5, 9, "#27343d");
        for (let slot = 0; slot < 5; slot++)
          r(x + 22.5 + k * 8, y + 5.5 + slot * 1.5, 3.5, 0.85, "#03070c");
        r(x + 22 + k * 8, y + 13, 4.5, 0.5, "#597181");
        if (rand() < 0.14)
          r(
            x + 22 + 8 * k,
            y + 15,
            3,
            2,
            rand() < 0.25 ? "#ffa318" : "#16faf4",
          );
      }
      for (const offset of [4, 17]) {
        r(x + 13.5, y + offset, 2, 2, "#101826");
        r(x + 14, y + offset + 0.5, 1, 0.5, "#b4c2c6");
      }
      p.fillStyle = "#869ba4";
      p.font = "bold 3.5px monospace";
      p.fillText("U" + String(14 - i).padStart(2, "0"), x + 92, y + 13);
      for (let k = 0; k < 3; k++)
        r(x + 92 + k * 6, y + 6, 4, 3, rand() < 0.32 ? "#11d5dc" : "#09131f");
      r(x + 91, y + 14, 18, 2, rand() < 0.08 ? "#ec672f" : "#738494");
    }
    // Insígnias dos setores ficam na textura, sem novos objetos por corredor.
    if (level && (level === 6 || j % 2 === level % 2)) {
      p.save();
      p.translate(x + 64, 265);
      r(-54, -159, 108, 320, "#09101a");
      const accent = [
        "",
        "#f7a140",
        "#a193ec",
        "#3ef3bc",
        "#84ceff",
        "#f83679",
        "#ffb442",
      ][level];
      p.strokeStyle = accent;
      p.fillStyle = accent;
      p.lineWidth = 3;
      if (level === 1) {
        // Êmbolos e faixas de segurança da linha de montagem.
        for (let k = -1; k <= 1; k++) {
          r(k * 30 - 9, -136, 18, 264, "#46515a");
          r(k * 30 - 6, -136, 4, 264, "#aeb6bf");
          r(k * 30 - 12, k * 37 - 40, 24, 80, "#1e2933");
          r(k * 30 - 11, k * 37 - 24, 22, 4, accent);
        }
        for (let k = -2; k <= 2; k++) r(k * 19 - 6, 139, 12, 10, accent);
      } else if (level === 2) {
        for (let k = -1; k <= 1; k++) {
          r(-48, k * 103 - 47, 96, 97, "#303246");
          p.strokeRect(-38, k * 103 - 37, 76, 76);
          p.font = "bold 27px monospace";
          p.fillText("C0" + (k + 2), -23, k * 103 + 10);
        }
      } else if (level === 3 || level === 5) {
        // Câmeras de arquivo ou registro de chamadas.
        for (let k = -2; k <= 2; k++) {
          const y = k * 61;
          r(-47, y - 25, 94, 49, "#122338");
          if (level === 3) {
            p.beginPath();
            p.arc(0, y, 18, 0, Math.PI * 2);
            p.stroke();
            r(-5, y - 5, 10, 10, accent);
          } else
            for (let i = -10; i <= 10; i++) {
              const h = 3 + rand() * 36 * (1 - Math.abs(i) * 0.08);
              r(i * 4, y - h / 2, 2, h, accent);
            }
        }
      } else if (level === 4) {
        p.fillStyle = "#294e67";
        p.beginPath();
        p.roundRect(-43, -146, 86, 289, 39);
        p.fill();
        p.fillStyle = "#050e1b";
        p.beginPath();
        p.arc(0, -62, 20, 0, Math.PI * 2);
        p.fill();
        p.fill(new Path2D("M-24 82L-31 -18Q0 -58 31 -18L24 82Z"));
        for (let y = -120; y < 100; y += 8) r(-39, y, 78, 1, accent);
        p.fillStyle = accent;
        p.font = "bold 24px monospace";
        p.fillText("K-09", -28, 124);
      } else {
        for (let k = -2; k <= 2; k++) {
          p.strokeRect(-43, k * 56 - 23, 86, 46);
          for (let i = -3; i <= 3; i++)
            r(i * 10 - 2, k * 56 - 14, 4, 28, accent);
        }
      }
      p.restore();
    }
    for (let i = 0; i < 3; i++) {
      const y = 112 + Math.floor(rand() * 8) * 25;
      p.strokeStyle = ["#1b3e4b", "#14161e", "#453220"][i];
      p.lineWidth = 3;
      p.beginPath();
      p.moveTo(x + 105, y);
      p.bezierCurveTo(x + 140, y + 55, x + 103, y + 99, x + 104, y + 125);
      p.stroke();
    }
  }
}
// Mantém um lote por material. Só atualiza os índices ao mudar de célula.
// Os raios entre dois quadrados ficam a até meia célula da reta entre os
// centros. Só recortamos quando uma seção inteira dessa faixa está bloqueada.
export function occluded(from: number, to: number) {
  const x = from % N,
    z = Math.floor(from / N),
    dx = (to % N) - x,
    dz = Math.floor(to / N) - z;
  const steps = Math.max(Math.abs(dx), Math.abs(dz));
  for (let j = 1; j < steps; j++) {
    const a = x + (dx * j) / steps,
      b = z + (dz * j) / steps;
    if (
      !open(Math.floor(a) + N * Math.floor(b)) &&
      !open(Math.ceil(a) + N * Math.ceil(b))
    )
      return true;
  }
  return false;
}
export function nearby(
  geometry: T.BufferGeometry,
  ids: number[],
  ends: number[],
) {
  const n = geometry.getAttribute("position").count;
  if (!geometry.index)
    geometry.setIndex(
      new T.BufferAttribute(
        Uint16Array.from({ length: n }, (_, i) => i),
        1,
      ),
    );
  const buffer = geometry.index!,
    source = buffer.array.slice();
  geometry.computeBoundingSphere();
  buffer.setUsage(T.DynamicDrawUsage);
  return (visible: Uint8Array) => {
    let write = 0,
      start = 0;
    for (let j = 0; j < ids.length; j++) {
      if (visible[ids[j]]) {
        for (let i = start; i < ends[j]; i++) buffer.array[write++] = source[i];
      }
      start = ends[j];
    }
    geometry.setDrawRange(0, write);
    buffer.clearUpdateRanges();
    if (write) buffer.addUpdateRange(0, write);
    buffer.needsUpdate = true;
  };
}
export function conduits(group: T.Group) {
  const parts: T.BufferGeometry[] = [];
  const ends: number[] = [];
  let size = 0;
  for (const i of cells) {
    const first = parts.length;
    const p = at(i),
      angle = open(i + 1) || open(i - 1) ? Math.PI / 2 : 0;
    for (const x of [-1, 1])
      parts.push(
        new T.BoxGeometry(0.18, 0.22, cell)
          .translate(x, 3.94, 0)
          .rotateY(angle)
          .translate(p.x, 0, p.z),
      );
    parts.push(new T.BoxGeometry(cell, 0.13, 0.24).translate(p.x, 4, p.z));
    if (i % 3 === 0 && (open(i - N) || open(i + N))) {
      const points = [-2.2, -1.1, 0.25, 1.5, 2.2].map(
        (x) =>
          new T.Vector3(
            p.x + x,
            3.99 - (1 - (x * x) / 4.84) * (0.46 + (i % 4) * 0.19),
            p.z + 0.4 * Math.sin(x),
          ),
      );
      parts.push(
        new T.TubeGeometry(new T.CatmullRomCurve3(points), 6, 0.052, 3, false),
      );
    }
    for (let j = first; j < parts.length; j++) size += parts[j].index!.count;
    ends.push(size);
  }
  const geometry = mergeGeometries(parts);
  const pipes = new T.Mesh(
    geometry,
    new T.MeshLambertMaterial({ color: 0x293546, emissive: 0x050811 }),
  );
  pipes.renderOrder = 1;
  group.add(pipes);
  return { mesh: pipes, update: nearby(geometry, cells, ends) };
}
