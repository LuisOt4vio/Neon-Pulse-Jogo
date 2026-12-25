import * as T from "three";
import { cell, lift } from "./maze";
import {
  crater,
  cue,
  gates,
  onTrack,
  type FilmPose,
  type Track,
} from "./coldOpen";
import { impact } from "./impact";
import { kai } from "./kai";

/**
 * Cenário que só existe na abertura: comportas que fecham as passagens
 * laterais do corredor do elevador, a marretada no piso e o corpo de quem
 * corre.
 */
const H = lift.wallHeight;

function sheet(
  w: number,
  h: number,
  draw: (p: CanvasRenderingContext2D, r: () => number) => void,
) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  let s = (w * 7919 + h) >>> 0;
  draw(
    c.getContext("2d")!,
    () => (s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296,
  );
  const tex = new T.CanvasTexture(c);
  tex.colorSpace = T.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}
function hazard(p: CanvasRenderingContext2D, y: number, w: number, h: number) {
  p.save();
  p.beginPath();
  p.rect(0, y, w, h);
  p.clip();
  p.fillStyle = "#a8741c";
  p.fillRect(0, y, w, h);
  p.fillStyle = "#121315";
  for (let x = -h; x < w + h; x += h * 1.1) {
    p.beginPath();
    p.moveTo(x, y + h);
    p.lineTo(x + h * 0.55, y + h);
    p.lineTo(x + h * 1.55, y);
    p.lineTo(x + h, y);
    p.fill();
  }
  p.restore();
}
function wear(
  p: CanvasRenderingContext2D,
  r: () => number,
  w: number,
  h: number,
) {
  for (let i = 0; i < 90; i++) {
    const x = r() * w,
      y = r() * h,
      len = 20 + r() * h * 0.3;
    const g = p.createLinearGradient(0, y, 0, y + len);
    g.addColorStop(0, `rgba(${r() < 0.5 ? "74,36,16" : "10,9,8"},0.42)`);
    g.addColorStop(1, "rgba(16,10,8,0)");
    p.fillStyle = g;
    p.fillRect(x, y, 1 + r() * 7, len);
  }
}

/** Comporta: réguas de aço, faixa de perigo e o aviso em estêncil. */
const shutterSkin = () =>
  sheet(512, 512, (p, r) => {
    for (let y = 0; y < 512; y += 32) {
      const g = p.createLinearGradient(0, y, 0, y + 32);
      g.addColorStop(0, "#767e85");
      g.addColorStop(0.5, "#4a5158");
      g.addColorStop(0.92, "#2b3036");
      g.addColorStop(1, "#0d0f11");
      p.fillStyle = g;
      p.fillRect(0, y, 512, 32);
    }
    p.fillStyle = "rgba(168,40,30,0.8)";
    p.font = "bold 66px monospace";
    p.textAlign = "center";
    p.fillText("BLOQUEIO", 256, 236);
    hazard(p, 456, 512, 56);
    wear(p, r, 512, 512);
  });
export function filmSet(track: Track) {
  const group = new T.Group();
  group.name = "film-set";
  const owned: { dispose(): void }[] = [];
  const own = <V extends { dispose(): void }>(v: V) => (owned.push(v), v);
  const lambert = (map: T.Texture | null, color = 0xffffff, glow = 0) =>
    own(
      new T.MeshLambertMaterial({
        color,
        map: map && own(map),
        // A própria pintura acende de leve: a cena é escura demais sem isso.
        emissive: glow || 0x050608,
        emissiveMap: glow ? map : null,
      }),
    );
  const cube = own(new T.BoxGeometry());
  const block = (
    p: T.Object3D,
    m: T.Material,
    [x, y, z, w, h, d]: [number, number, number, number, number, number],
  ) => {
    const mesh = new T.Mesh(cube, m);
    mesh.position.set(x, y, z);
    mesh.scale.set(w, h, d);
    p.add(mesh);
    return mesh;
  };
  const steel = lambert(null, 0x2b3138),
    slats = lambert(shutterSkin(), 0xffffff, 0x2c3034),
    red = own(new T.MeshBasicMaterial({ color: 0xff2a1c })),
    dim = own(new T.MeshBasicMaterial({ color: 0x3a0a07 }));

  // Comportas: descem do teto e lacram a boca de cada passagem.
  const doors = gates(track).map((gate) => {
    const root = new T.Group(),
      p = onTrack(track, gate.s),
      // Lado da reta para onde a passagem abre.
      nx = p.dz * gate.side,
      nz = -p.dx * gate.side;
    root.position.set(p.x + nx * (cell / 2), 0, p.z + nz * (cell / 2));
    // +Z local olha para o corredor.
    root.rotation.y = Math.atan2(-nx, -nz);
    const leaf = new T.Group();
    block(leaf, slats, [0, H / 2, 0, cell, H, 0.12]);
    block(leaf, steel, [0, 0.07, 0.03, cell, 0.14, 0.2]);
    root.add(leaf);
    for (const s of [-1, 1])
      block(root, steel, [s * (cell / 2 - 0.1), H / 2, 0.05, 0.2, H, 0.26]);
    block(root, steel, [0, H - 0.16, 0.06, cell, 0.32, 0.3]);
    const beacon = block(root, dim, [0, H - 0.4, 0.2, 0.42, 0.09, 0.09]);
    group.add(root);
    return { gate, leaf, beacon };
  });

  const body = kai(own);
  group.add(body.legs, ...body.hands.map((h) => h.root));

  // Onde a marreta bate; -Z local aponta para ela, de onde vem a poeira.
  const blast = impact(own),
    spot = onTrack(track, track.length + crater.s);
  blast.root.position.set(
    spot.x - spot.dz * crater.side,
    0,
    spot.z + spot.dx * crater.side,
  );
  blast.root.rotation.y = Math.atan2(-spot.dx, -spot.dz);
  group.add(blast.root);

  let warm = false;
  return {
    group,
    pose(t: number, pose: FilmPose) {
      for (const { gate, leaf, beacon } of doors) {
        const k = Math.max(0, Math.min(1, (t - gate.at) / gate.fall));
        leaf.position.y = H * (1 - k * k);
        // Ricochete curto quando bate no piso.
        const after = t - gate.at - gate.fall;
        if (after > 0 && after < 0.2)
          leaf.position.y = 0.05 * Math.sin((after / 0.2) * Math.PI);
        beacon.material = t > gate.at - 1.2 && (t * 3) % 1 < 0.6 ? red : dim;
      }
      blast.pose(t - cue.blow);
      const { legs, hands } = body;
      legs.visible = !!pose.legs;
      hands.forEach(({ root, fist }, i) => {
        const h = pose.hands?.find((h) => h.side === (i ? 1 : -1));
        root.visible = !!h;
        if (!h) return;
        root.position.set(h.x, h.y, h.z);
        root.rotation.set(h.pitch, h.yaw, h.roll);
        fist(h.fist);
      });
      if (!warm) {
        // Primeiro quadro, ainda com a tela preta: mostra o corpo diante da
        // câmera para os materiais compilarem agora, e não no meio da cena.
        warm = true;
        for (const o of [legs, ...hands.map((h) => h.root)]) {
          o.visible = true;
          o.position.set(
            pose.x - Math.sin(pose.yaw),
            1.3,
            pose.z - Math.cos(pose.yaw),
          );
          o.rotation.set(0, pose.yaw, 0);
        }
        return;
      }
      if (!pose.legs) return;
      legs.position.set(pose.x, pose.legs.y, pose.z);
      legs.rotation.y = pose.legs.yaw;
      body.stride(pose.legs.pair);
    },
    dispose() {
      group.removeFromParent();
      for (const o of owned) o.dispose();
    },
  };
}
export type FilmSet = ReturnType<typeof filmSet>;
