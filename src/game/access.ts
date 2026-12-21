import * as T from "three";
import { at, center, cell } from "./maze";

export function access(map: T.Texture) {
  const gate = new T.Group(),
    key = new T.Group();
  const c = at(center);
  const inset = 0.34;
  gate.position.set(c.x + cell / 2 - inset, 0, c.z);
  gate.rotation.y = -Math.PI / 2;
  gate.name = "elevator-door";
  const gold = new T.MeshBasicMaterial({ color: 0xffca42 });
  const rim = new T.MeshBasicMaterial({ color: 0xe2a55f });
  const frame = new T.MeshLambertMaterial({
    color: 0x434857,
    emissive: 0x080b10,
  });
  const gap = new T.MeshBasicMaterial({ color: 0x010205 });
  const skin = new T.MeshLambertMaterial({
    color: 0x354759,
    emissive: 0x101923,
  });
  const cube = new T.BoxGeometry();
  function block(
    parent: T.Group,
    m: T.Material,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
  ) {
    const b = new T.Mesh(cube, m);
    b.position.set(x, y, z);
    b.scale.set(w, h, d);
    parent.add(b);
    return b;
  }
  block(gate, gap, 0, 1.86, 0, 3.65, 3.72, 0.08);
  const panels = [-1, 1].map((dir) => {
    block(gate, frame, dir * 1.64, 1.74, 0.13, 0.28, 3.48, 0.3);
    block(gate, rim, dir * 1.54, 1.67, 0.3, 0.04, 3.32, 0.04);
    const panel = new T.Group();
    block(panel, frame, 0, 1.6, 0.08, 1.49, 3.2, 0.1);
    block(panel, skin, 0, 1.6, 0.14, 1.27, 2.93, 0.03);
    for (const y of [1.13, 2.09])
      block(panel, frame, 0, y, 0.17, 1.08, 0.065, 0.04);
    block(panel, rim, -dir * 0.705, 1.6, 0.16, 0.021, 3.1, 0.03);
    gate.add(panel);
    return panel;
  });
  block(gate, rim, 0, 3.28, 0.2, 3.12, 0.044, 0.16);
  const sign = document.createElement("canvas");
  sign.width = 512;
  sign.height = 80;
  const ctx = sign.getContext("2d")!;
  ctx.fillStyle = "#080d18";
  ctx.fillRect(0, 0, 512, 80);
  ctx.font = "bold 42px monospace";
  ctx.textAlign = "center";
  ctx.fillStyle = "#d3ecff";
  ctx.fillText("AETHER / ELEVADOR", 256, 55);
  const plate = new T.Mesh(
    new T.PlaneGeometry(2.62, 0.39),
    new T.MeshBasicMaterial({ map: new T.CanvasTexture(sign), fog: false }),
  );
  plate.material.map!.colorSpace = T.SRGBColorSpace;
  plate.position.set(0, 3.52, 0.24);
  gate.add(plate);
  // A porta fica na parede leste. A placa suspensa marca o acesso nos
  // corredores que chegam de lado e continua sujeita ao teste de profundidade.
  const signpost = new T.InstancedMesh(plate.geometry, plate.material, 4);
  signpost.name = "elevator-sign";
  const transform = new T.Matrix4();
  for (let i = 0; i < 4; i++) {
    const yaw = (i * Math.PI) / 2;
    transform
      .makeRotationY(yaw)
      .setPosition(
        Math.sin(yaw) * 0.32,
        3.38,
        Math.cos(yaw) * 0.32 + cell / 2 - inset,
      );
    signpost.setMatrixAt(i, transform);
  }
  gate.add(signpost);
  block(gate, rim, 0, 3.17, cell / 2 - 0.08, 0.68, 0.052, 0.68);
  const halo = new T.Sprite(
    new T.SpriteMaterial({
      map,
      color: 0xffb51b,
      blending: T.AdditiveBlending,
      depthWrite: false,
    }),
  );
  halo.scale.setScalar(2);
  key.add(halo);
  const loop = new T.Mesh(new T.TorusGeometry(0.235, 0.05, 5, 6), gold);
  loop.position.y = 0.31;
  key.add(loop);
  block(key, gold, 0, -0.22, 0, 0.085, 0.62, 0.095);
  for (const y of [-0.3, -0.48])
    block(key, gold, 0.088, y, 0, 0.2, 0.072, 0.095);
  // Perspectiva interna do elevador, em uma superfície atrás das duas folhas.
  const shaft = document.createElement("canvas");
  shaft.width = 384;
  shaft.height = 416;
  const p = shaft.getContext("2d")!;
  p.fillStyle = "#010406";
  p.fillRect(0, 0, 384, 416);
  for (let i = 0; i < 8; i++) {
    const scale = 0.94 * Math.pow(0.76, i);
    p.strokeStyle = "rgba(65,210,184," + (0.53 - i * 0.058) + ")";
    p.lineWidth = i === 0 ? 4 : 2;
    p.strokeRect(
      192 * (1 - scale),
      208 * (1 - scale),
      384 * scale,
      416 * scale,
    );
  }
  p.lineWidth = 2;
  p.strokeStyle = "#255050";
  for (const x of [0, 384])
    for (const y of [0, 416]) {
      p.beginPath();
      p.moveTo(x, y);
      p.lineTo(192, 208);
      p.stroke();
    }
  const tunnel = new T.Mesh(
    new T.PlaneGeometry(2.98, 3.2),
    new T.MeshBasicMaterial({ map: new T.CanvasTexture(shaft) }),
  );
  tunnel.position.set(0, 1.6, 0.049);
  gate.add(tunnel);
  let opening = Infinity,
    lastWidth = -1,
    lastReady = false;
  function reset() {
    opening = Infinity;
    key.visible = false;
    animate(0, false);
  }
  function animate(time: number, ready: boolean) {
    if (key.visible) {
      key.rotation.y = time * 2.6;
      key.position.y = 1.28 + Math.sin(time * 3) * 0.1;
    }
    const width = ready ? Math.min(1, Math.max(0, (time - opening) * 1.9)) : 0;
    if (width === lastWidth && ready === lastReady) return;
    lastWidth = width;
    lastReady = ready;
    tunnel.visible = width > 0.015;
    rim.color.setHex(ready ? 0x48ffd0 : 0xe2a55f);
    panels.forEach((panel, i) => {
      panel.scale.x = 1 - width * 0.96;
      panel.position.x = (i ? 1 : -1) * (0.75 + width * 0.72);
    });
  }
  return {
    gate,
    key,
    reset,
    animate,
    unlock(t: number) {
      if (Number.isFinite(opening)) return false;
      opening = t;
      return true;
    },
    isOpen(t: number) {
      return t - opening > 0.48;
    },
  };
}
