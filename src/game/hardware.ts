import * as T from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { at, cells, center, N, cell, open } from "./maze";

// O desenho e o halo são preparados uma vez e compartilhados por todos os cartões.
export function chipBatch(capacity: number) {
  // Atlas único para frente, verso e bordas do módulo.
  const art = document.createElement("canvas");
  art.width = 1024;
  art.height = 512;
  const c = art.getContext("2d")!;
  c.fillStyle = "#101a24";
  c.fillRect(0, 0, art.width, art.height);
  const shell = c.createLinearGradient(0, 0, 512, 512);
  shell.addColorStop(0, "#80929d");
  shell.addColorStop(0.035, "#253947");
  shell.addColorStop(0.5, "#0d1721");
  shell.addColorStop(0.96, "#253b49");
  shell.addColorStop(1, "#738d9b");
  c.fillStyle = shell;
  c.fillRect(0, 0, 512, 512);
  c.strokeStyle = "#536b79";
  c.lineWidth = 3;
  c.strokeRect(15, 15, 482, 482);
  c.fillStyle = "#060e17";
  c.fillRect(40, 66, 432, 355);
  // Trilhas gravadas ligam o núcleo aos contatos.
  c.lineWidth = 2;
  for (let i = 0; i < 12; i++) {
    const x = 56 + i * 36;
    c.strokeStyle = i % 3 ? "#254957" : "#437b86";
    c.beginPath();
    c.moveTo(x, 451);
    c.lineTo(x, 395 - (i % 3) * 14);
    c.lineTo(256 + (x - 256) * 0.6, 340);
    c.lineTo(256 + (x - 256) * 0.6, 300);
    c.stroke();
    c.fillStyle = "#b59b64";
    c.fillRect(x - 7, 461, 14, 39);
    c.fillStyle = "#e0c890";
    c.fillRect(x - 7, 461, 4, 39);
  }
  c.save();
  c.translate(256, 237);
  c.rotate(Math.PI / 4);
  const glass = c.createLinearGradient(-95, -95, 95, 95);
  glass.addColorStop(0, "#2b6e7a");
  glass.addColorStop(0.45, "#0c2637");
  glass.addColorStop(1, "#06121e");
  c.fillStyle = glass;
  c.fillRect(-90, -90, 180, 180);
  c.strokeStyle = "#5fe0df";
  c.lineWidth = 3;
  c.shadowBlur = 12;
  c.shadowColor = "#19cfda";
  c.strokeRect(-90, -90, 180, 180);
  c.shadowBlur = 0;
  c.strokeStyle = "#365966";
  c.strokeRect(-102, -102, 204, 204);
  c.restore();
  // Fragmentos conectados formam uma memória em reconstrução.
  const nodes = [[210,218],[246,185],[281,217],[227,253],[269,276],[298,244]];
  c.strokeStyle = "#45bec9";
  c.lineWidth = 2;
  for (const [from, to] of [[0,1],[1,2],[0,3],[2,5],[3,4],[4,5],[1,4]]) {
    c.beginPath();
    c.moveTo(nodes[from][0], nodes[from][1]);
    c.lineTo(nodes[to][0], nodes[to][1]);
    c.stroke();
  }
  c.fillStyle = "#c2ffff";
  c.shadowBlur = 9;
  c.shadowColor = "#20e5e7";
  for (const [x,y] of nodes) c.fillRect(x-4,y-4,8,8);
  c.shadowBlur = 0;
  c.font = "bold 20px monospace";
  c.fillStyle = "#a4bac4";
  c.fillText("AETHER / PULSE", 40, 48);
  c.font = "14px monospace";
  c.fillStyle = "#7096a5";
  c.fillText("MEMORY CORE", 40, 441);
  for (const x of [26,486]) for (const y of [30,482]) {
    c.fillStyle = "#050b11";
    c.beginPath(); c.arc(x,y,5,0,Math.PI*2); c.fill();
    c.fillStyle = "#536675"; c.fillRect(x-3,y-1,6,1);
  }
  // Verso e bordas têm metal fosco, sem repetir a arte frontal.
  c.fillStyle = "#182733";
  c.fillRect(512,0,512,512);
  c.strokeStyle = "#354c5a";
  c.lineWidth = 2;
  for(let y=30;y<490;y+=28) {
    c.beginPath(); c.moveTo(550,y); c.lineTo(986,y); c.stroke();
  }
  const map = new T.CanvasTexture(art);
  map.colorSpace = T.SRGBColorSpace;
  const geometry = new T.BoxGeometry(0.49, 0.66, 0.085);
  const uv = geometry.attributes.uv;
  for (let i = 0; i < uv.count; i++) {
    const front = i >= 16 && i < 20;
    uv.setX(i, uv.getX(i) * 0.49 + (front ? 0.005 : 0.505));
  }
  const mesh = new T.InstancedMesh(
    geometry,
    new T.MeshBasicMaterial({ map }),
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
    r(x + 1, 32, 2, 442, "#46525c");
    r(x + 124, 38, 2, 430, "#333c4d");
    r(x + 11, 42, 104, 51, "#242f3b");
    p.fillStyle = "#a0cbda";
    p.font = "bold 12px monospace";
    p.fillText("Æ / RACK 0" + (j + 1), x + 19, 61);
    p.font = "9px monospace";
    p.fillStyle = "#4c9d9b";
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
            rand() < 0.25 ? "#c6822a" : "#2fb3ad",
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
      // Tintas de sinalização encardidas: cada andar mantém seu matiz, mas
      // sem cores de vitrine que façam a parede parecer um painel de arcade.
      const accent = [
        "",
        "#9c6a2e",
        "#726a86",
        "#3d8675",
        "#5c7c96",
        "#934655",
        "#9e763a",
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
  detailEnds?: number[][],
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
      const detail = visible[ids[j]];
      if (detail) {
        const end = detailEnds?.[detail - 1]?.[j] ?? ends[j];
        for (let i = start; i < end; i++) buffer.array[write++] = source[i];
      }
      start = ends[j];
    }
    geometry.setDrawRange(0, write);
    buffer.clearUpdateRanges();
    if (write) buffer.addUpdateRange(0, write);
    buffer.needsUpdate = true;
  };
}
// O metal e os cabos usam cor por vértice. Um lote serve teto e piso.
export function corridorHardware(
  group: T.Group,
  material: T.Material,
  height: number,
) {
  type Part = [T.BufferGeometry, T.Color];
  const steel = new T.Color(0x657d88);
  const bracket = new T.Color(0x3b4e60);
  const grateSteel = new T.Color(0x4d6270);
  const copper = new T.Color(0x97714d);
  const jacket = new T.Color(0x3e5968);
  const cavity = new T.Color(0x0c141d);
  const box = (
    w: number,
    h: number,
    d: number,
    x: number,
    y: number,
    z: number,
  ) => new T.BoxGeometry(w, h, d).translate(x, y, z);
  const pipe = (x: number, y: number, radius: number) =>
    new T.CylinderGeometry(radius, radius, cell, 6, 1, true)
      .rotateX(Math.PI / 2)
      .translate(x, y, 0);
  const ceilingY = height - 0.29;
  const ceiling: Part[] = [
    [pipe(-1.21, ceilingY, 0.16), steel],
    [pipe(-0.83, ceilingY + 0.08, 0.087), copper],
    [pipe(1.25, ceilingY - 0.02, 0.126), jacket],
    [box(3.64, 0.11, 0.19, 0, height - 0.15, 1.44), bracket],
    [box(0.44, 0.47, 0.32, -1.17, height - 0.18, 1.43), bracket],
    [box(0.29, 0.43, 0.26, 1.25, height - 0.17, 1.43), bracket],
    [box(0.49, 0.16, 0.56, 0.72, height - 0.08, -0.68), steel],
  ];
  const cables: Part[] = [-1, 1].map((side) => {
    const route = new T.CatmullRomCurve3([
      new T.Vector3(-0.8, ceilingY, 0.98),
      new T.Vector3(-0.52, ceilingY - 0.28, 0.58 + 0.12 * side),
      new T.Vector3(0.1, ceilingY - 0.37, 0.23 + 0.12 * side),
      new T.Vector3(0.53, ceilingY - 0.16, -0.38),
      new T.Vector3(0.68 + 0.09 * side, ceilingY + 0.1, -0.68),
    ]);
    return [
      new T.TubeGeometry(route, 6, 0.034, 4, false),
      side < 0 ? copper : jacket,
    ];
  });

  // O fundo escuro fica abaixo das barras e do aro, dando profundidade de lado.
  function bar(z: number) {
    // As pontas ficam dentro do aro. Três faces bastam para desenhar cada barra.
    const geometry = new T.BufferGeometry();
    const w = 0.55,
      y = 0.046,
      r = 0.023;
    geometry.setAttribute(
      "position",
      new T.Float32BufferAttribute(
        [
          -w,
          y,
          z - r,
          -w,
          y,
          z + r,
          w,
          y,
          z + r,
          w,
          y,
          z - r,
          -w,
          0.006,
          z - r,
          -w,
          0.006,
          z + r,
          w,
          0.006,
          z + r,
          w,
          0.006,
          z - r,
        ],
        3,
      ),
    );
    geometry.setAttribute(
      "uv",
      new T.Float32BufferAttribute(new Float32Array(16), 2),
    );
    geometry.setIndex([0, 1, 2, 0, 2, 3, 0, 3, 7, 0, 7, 4, 1, 5, 6, 1, 6, 2]);
    const flat = geometry.toNonIndexed();
    flat.computeVertexNormals();
    geometry.dispose();
    const count = flat.attributes.position.count;
    return flat.setIndex(Array.from({ length: count }, (_, i) => i));
  }
  const grate: Part[] = [
    [
      new T.PlaneGeometry(1.18, 1.42)
        .rotateX(-Math.PI / 2)
        .translate(0, 0.007, 0),
      cavity,
    ],
  ];
  for (const x of [-0.57, 0.57])
    grate.push([box(0.07, 0.063, 1.48, x, 0.024, 0), bracket]);
  for (const z of [-0.71, 0.71])
    grate.push([box(1.2, 0.063, 0.07, 0, 0.024, z), bracket]);
  for (let j = -4; j <= 4; j++) grate.push([bar(j * 0.145), grateSteel]);

  const parts: T.BufferGeometry[] = [];
  const ends: number[] = [];
  const roofEnds: number[] = [],
    baseEnds: number[] = [];
  let end = 0;
  for (const id of cells) {
    const { x, z } = at(id);
    const eastWest = Number(open(id + 1)) + Number(open(id - 1));
    const northSouth = Number(open(id - N)) + Number(open(id + N));
    const angle = eastWest > northSouth ? Math.PI / 2 : 0;
    // O perfil distante conserva a silhueta do teto, sem enviar as grades do piso.
    const roof = [ceiling[0], ceiling[2], ceiling[3]];
    const base = [...grate];
    // No centro fica o luminoso do elevador: os cabos passariam por dentro.
    const wired = id % 3 !== 1 && id !== center;
    if (wired) base.push(cables[1]);
    const detail = [ceiling[1], ceiling[4], ceiling[5], ceiling[6]];
    if (wired) detail.push(cables[0]);
    const modules = [...roof, ...base, ...detail];
    for (let i = 0; i < modules.length; i++) {
      if (i === roof.length) roofEnds.push(end);
      if (i === roof.length + base.length) baseEnds.push(end);
      const [shape, color] = modules[i];
      const part = shape.clone().rotateY(angle).translate(x, 0, z);
      // Mantém atributos iguais nos cilindros, caixas e planos.
      const n = part.attributes.position.count;
      const colors = new Float32Array(n * 3);
      for (let i = 0; i < n; ++i) color.toArray(colors, i * 3);
      part.setAttribute("color", new T.BufferAttribute(colors, 3));
      parts.push(part);
      end += part.index!.count;
    }
    ends.push(end);
  }
  const geometry = mergeGeometries(parts);
  for (const part of parts) part.dispose();
  for (const [shape] of [...ceiling, ...cables, ...grate]) shape.dispose();
  const mesh = new T.Mesh(geometry, material);
  mesh.name = "corridor-hardware";
  mesh.renderOrder = -4;
  group.add(mesh);
  return nearby(geometry, cells, ends, [roofEnds, baseEnds]);
}
