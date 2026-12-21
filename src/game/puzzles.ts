import * as T from "three";
import { at, cell, open, N, clueSite } from "./maze";
import { codes } from "./pin";
export { codes, pinPress } from "./pin";
// Um console de manutenção em uma parede acessível, distante do painel âmbar.
export { clueSite };
export function note() {
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 256;
  const c = canvas.getContext("2d")!,
    map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  const mesh = new T.Mesh(
    new T.PlaneGeometry(1.62, 0.81),
    new T.MeshBasicMaterial({ map }),
  );
  function show(floor: number) {
    const id = clueSite(floor),
      p = at(id),
      k = [1, N, -1, -N].findIndex((d) => !open(id + d));
    const yaw = -Math.PI / 2 - (k * Math.PI) / 2;
    mesh.rotation.y = yaw;
    mesh.position.set(
      p.x - Math.sin(yaw) * (cell / 2 - 0.24),
      1.54,
      p.z - Math.cos(yaw) * (cell / 2 - 0.24),
    );
    c.fillStyle = "#041417";
    c.fillRect(0, 0, 512, 256);
    c.strokeStyle = "#319c98";
    c.lineWidth = 6;
    c.strokeRect(7, 7, 498, 242);
    c.fillStyle = "#6fefe1";
    c.font = "bold 23px monospace";
    c.fillText("Æ   MANUTENÇÃO   //   LOG-0" + (floor + 1), 36, 53);
    c.fillStyle = "#eaffff";
    c.font = "bold 88px monospace";
    c.fillText(codes[floor].split("").join(" - "), 49, 157);
    c.font = "22px monospace";
    c.fillStyle = "#70b6bf";
    c.fillText("ACESSO LOCAL   /   PAINEL ÂMBAR", 36, 218);
    map.needsUpdate = true;
    return id;
  }
  return { mesh, show };
}
