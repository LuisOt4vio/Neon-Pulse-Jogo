import * as T from "three";
import { cell, lift } from "./maze";
import { gates, limb, onTrack, type FilmPose, type Track } from "./coldOpen";

/**
 * Cenário que só existe na abertura: comportas que fecham as passagens
 * laterais, a saída trancada no fim da reta e as pernas de quem cai.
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
/** Saída: folha dupla reforçada, amassada de tanto apanhar. */
const exitSkin = () =>
  sheet(512, 640, (p, r) => {
    p.fillStyle = "#4b5259";
    p.fillRect(0, 0, 512, 640);
    for (const x of [14, 264]) {
      p.fillStyle = "#30363c";
      p.fillRect(x, 16, 234, 560);
      p.fillStyle = "#596169";
      p.fillRect(x + 7, 23, 220, 546);
      p.fillStyle = "#383f46";
      p.fillRect(x + 22, 330, 190, 16);
      p.fillStyle = "#07090b";
      p.fillRect(x + 76, 120, 82, 120);
      p.strokeStyle = "#7d868e";
      p.lineWidth = 5;
      p.strokeRect(x + 76, 120, 82, 120);
    }
    p.fillStyle = "#050607";
    p.fillRect(253, 0, 6, 640);
    hazard(p, 590, 512, 50);
    wear(p, r, 512, 640);
    // Mossas de punho e marcas de dedo em volta da emenda.
    for (let i = 0; i < 26; i++) {
      const x = 256 + (r() - 0.5) * 260,
        y = 250 + r() * 170,
        s = 8 + r() * 15;
      const g = p.createRadialGradient(x, y, 1, x, y, s);
      g.addColorStop(0, "rgba(8,8,9,0.4)");
      g.addColorStop(1, "rgba(0,0,0,0)");
      p.fillStyle = g;
      p.fillRect(x - s, y - s, 2 * s, 2 * s);
    }
    p.lineCap = "round";
    for (let k = 0; k < 5; k++) {
      const x = 170 + r() * 170,
        y = 270 + r() * 60,
        len = 60 + r() * 110;
      for (let f = 0; f < 4; f++) {
        p.strokeStyle = `rgba(70,8,6,${0.3 + r() * 0.4})`;
        p.lineWidth = 4 + r() * 4;
        p.beginPath();
        p.moveTo(x + f * 11, y + (f === 1 || f === 2 ? -9 : 0));
        p.lineTo(x + f * 11 + (r() - 0.5) * 9, y + len * (0.5 + r() * 0.5));
        p.stroke();
      }
    }
  });
const signSkin = () =>
  sheet(512, 128, (p) => {
    p.fillStyle = "#160504";
    p.fillRect(0, 0, 512, 128);
    p.fillStyle = "#ff4a38";
    p.font = "bold 74px monospace";
    p.textAlign = "center";
    p.textBaseline = "middle";
    p.fillText("SAÍDA", 256, 68);
  });
/** Calça de paciente, suja, e pele fria. */
const clothSkin = () =>
  sheet(256, 256, (p, r) => {
    p.fillStyle = "#77837f";
    p.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 1500; i++) {
      p.fillStyle = `rgba(${r() < 0.5 ? "20,24,24" : "190,205,200"},0.07)`;
      p.fillRect(r() * 256, r() * 256, 1 + r() * 2, 4 + r() * 22);
    }
    for (let i = 0; i < 26; i++) {
      p.fillStyle =
        r() < 0.45 ? "rgba(66,8,6,0.3)" : "rgba(26,20,14,0.24)";
      p.beginPath();
      p.ellipse(r() * 256, r() * 256, 5 + r() * 26, 4 + r() * 16, r() * 3, 0, 7);
      p.fill();
    }
  });
const footSkin = () =>
  sheet(128, 128, (p, r) => {
    p.fillStyle = "#93796a";
    p.fillRect(0, 0, 128, 128);
    for (let i = 0; i < 60; i++) {
      p.fillStyle = r() < 0.4 ? "rgba(84,16,12,0.25)" : "rgba(34,26,22,0.22)";
      p.beginPath();
      p.ellipse(r() * 128, r() * 128, 3 + r() * 14, 2 + r() * 8, r() * 3, 0, 7);
      p.fill();
    }
  });

/** Membro torneado ao longo de -Y, com dobras de pano opcionais. */
function sleeve(radii: number[], length: number, folds = 0) {
  const curve = new T.SplineCurve(
    radii.map((r, i) => new T.Vector2(r, (-i / (radii.length - 1)) * length)),
  );
  // As duas pontas fecham em calota, como joelho e tornozelo.
  const dome = (r: number, y: number, way: number) =>
    [0.35, 0.65, 0.88, 1].map(
      (k) =>
        new T.Vector2(
          r * Math.sqrt(Math.max(0, 1 - k * k)),
          y + way * r * 0.85 * k,
        ),
    );
  const outline = [
    ...dome(radii[0], 0, 1).reverse(),
    ...curve.getPoints(18),
    ...dome(radii[radii.length - 1], -length, -1),
  ];
  const geo = new T.LatheGeometry(outline.reverse(), 16);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i),
      y = pos.getY(i),
      z = pos.getZ(i),
      a = Math.atan2(z, x),
      k = 1 + folds * Math.sin(y * 62 + 2.4 * Math.sin(a * 2)) * 0.5;
    pos.setXYZ(i, x * k, y, z * k);
  }
  geo.computeVertexNormals();
  return geo;
}

const down = new T.Vector3(0, -1, 0),
  dir = new T.Vector3();
/** Aponta a peça (ao longo de -Y) de `a` para `b`, no plano da perna. */
function aim(o: T.Object3D, ay: number, az: number, by: number, bz: number) {
  o.position.y = ay;
  o.position.z = az;
  o.quaternion.setFromUnitVectors(down, dir.set(0, by - ay, bz - az).normalize());
}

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

  // A saída no fim da reta, à frente dos racks da parede.
  const exit = new T.Group(),
    e = onTrack(track, track.length + cell / 2);
  exit.position.set(e.x, 0, e.z);
  exit.rotation.y = Math.atan2(-e.dx, -e.dz);
  const HW = 1.15,
    OH = 2.85,
    side = cell / 2 - HW;
  for (const s of [-1, 1]) {
    block(exit, steel, [s * (HW + side / 2), H / 2, 0.28, side, H, 0.56]);
    block(exit, steel, [s * (HW + 0.07), OH / 2, 0.58, 0.14, OH, 0.14]);
    block(exit, red, [s * (HW + 0.36), 1.45, 0.575, 0.05, 0.05, 0.03]);
  }
  block(exit, steel, [0, (H + OH) / 2, 0.28, HW * 2, H - OH, 0.56]);
  block(exit, steel, [0, OH + 0.06, 0.58, HW * 2 + 0.28, 0.14, 0.14]);
  const leaf = new T.Mesh(
    own(new T.PlaneGeometry(HW * 2, OH)),
    lambert(exitSkin(), 0xa3a49f, 0x1c1f22),
  );
  leaf.position.set(0, OH / 2, 0.52);
  exit.add(leaf);
  const sign = new T.Mesh(
    own(new T.PlaneGeometry(1.25, 0.31)),
    own(new T.MeshBasicMaterial({ map: own(signSkin()) })),
  );
  sign.position.set(0, OH + 0.42, 0.575);
  exit.add(sign);
  // Barras da tranca atravessadas.
  for (const y of [1.02, 1.12])
    block(exit, steel, [0, y, 0.56, HW * 1.5, 0.05, 0.06]);
  group.add(exit);

  // Pernas: coxa, canela e pé descalço, resolvidos por cinemática inversa.
  const legs = new T.Group(),
    cloth = lambert(clothSkin()),
    skin = lambert(footSkin());
  const thighGeo = own(
      sleeve([0.09, 0.095, 0.092, 0.084, 0.075, 0.069, 0.067], limb.thigh, 0.05),
    ),
    shinGeo = own(
      sleeve([0.064, 0.066, 0.071, 0.066, 0.06, 0.061, 0.064], limb.shin - 0.12, 0.07),
    ),
    ankleGeo = own(sleeve([0.036, 0.034, 0.033, 0.037], 0.13)),
    footGeo = own(
      new T.SphereGeometry(1, 14, 10)
        .scale(0.05, 0.042, 0.13)
        .translate(0, 0.012, -0.085),
    ),
    toeGeo = own(new T.SphereGeometry(1, 8, 6));
  const limbs = [-1, 1].map((s) => {
    const root = new T.Group();
    root.position.x = s * 0.105;
    root.rotation.y = -s * 0.1;
    const thigh = new T.Mesh(thighGeo, cloth),
      shin = new T.Group(),
      foot = new T.Group();
    const ankle = new T.Mesh(ankleGeo, skin);
    ankle.position.y = -limb.shin + 0.12;
    shin.add(new T.Mesh(shinGeo, cloth), ankle);
    foot.add(new T.Mesh(footGeo, skin));
    for (let i = 0; i < 5; i++) {
      const toe = new T.Mesh(toeGeo, skin),
        big = i === 0 ? 1.45 : 1 - i * 0.06;
      toe.scale.set(0.0125 * big, 0.0125 * big, 0.022 * big);
      toe.position.set(-s * (0.038 - i * 0.02), 0.01, -0.212 + i * i * 0.0028);
      foot.add(toe);
    }
    // Pés caem um pouco para fora.
    foot.rotation.y = -s * 0.24;
    root.add(thigh, shin, foot);
    legs.add(root);
    return { thigh, shin, foot };
  });
  group.add(legs);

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
      legs.visible = !!pose.legs;
      if (!pose.legs) return;
      legs.position.set(pose.x, 0, pose.z);
      legs.rotation.y = pose.legs.yaw;
      limbs.forEach(({ thigh, shin, foot }, i) => {
        const l = pose.legs!.pair[i];
        aim(thigh, limb.hipY, -limb.hipZ, l.kneeY, -l.kneeZ);
        aim(shin, l.kneeY, -l.kneeZ, l.footY + 0.05, -l.footZ);
        foot.position.set(0, l.footY, -l.footZ - 0.015);
        foot.rotation.x = l.toe;
      });
    },
    dispose() {
      group.removeFromParent();
      for (const o of owned) o.dispose();
    },
  };
}
export type FilmSet = ReturnType<typeof filmSet>;
