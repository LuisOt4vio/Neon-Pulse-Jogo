import * as T from "three";
import { limb, type Leg } from "./coldOpen";

/**
 * O que a Kai vê de si mesma: pernas e as duas mãos, com o uniforme das
 * memórias (public/memories/04 e 02): tecido tático escuro com costura
 * magenta, placas cinza gastas, coturnos e luvas sem dedos.
 */
type Vec = [number, number, number];
type Paint = (p: CanvasRenderingContext2D, r: () => number) => void;

function sheet(size: number, draw: Paint) {
  const c = document.createElement("canvas");
  c.width = c.height = size;
  let s = size * 7919;
  draw(
    c.getContext("2d")!,
    () => (s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296,
  );
  const tex = new T.CanvasTexture(c);
  tex.colorSpace = T.SRGBColorSpace;
  tex.wrapS = tex.wrapT = T.RepeatWrapping;
  tex.anisotropy = 4;
  return tex;
}
/** Tecido: trama, vincos, poeira e a costura magenta nas laterais. */
const cloth: Paint = (p, r) => {
  p.fillStyle = "#181b23";
  p.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 256; i += 4) {
    p.fillStyle = i % 16 ? "rgba(12,14,20,0.13)" : "rgba(150,160,180,0.05)";
    p.fillRect(i, 0, 1, 256);
    p.fillRect(0, i, 256, 1);
  }
  for (let i = 0; i < 46; i++) {
    const x = r() * 256,
      y = r() * 256,
      w = 18 + r() * 50;
    const g = p.createLinearGradient(0, y - 7, 0, y + 7);
    g.addColorStop(0, "rgba(130,142,164,0)");
    g.addColorStop(0.4, `rgba(130,142,164,${0.06 + r() * 0.09})`);
    g.addColorStop(0.55, `rgba(8,9,14,${0.25 + r() * 0.2})`);
    g.addColorStop(1, "rgba(8,9,14,0)");
    p.save();
    p.translate(x, y);
    p.rotate((r() - 0.5) * 0.7);
    p.translate(-x, -y);
    p.fillStyle = g;
    p.fillRect(x - w / 2, y - 7, w, 14);
    p.restore();
  }
  for (const x of [64, 192]) {
    p.fillStyle = "rgba(6,7,11,0.6)";
    p.fillRect(x - 5, 0, 10, 256);
    p.fillStyle = "#a3215f";
    p.fillRect(x - 1.5, 0, 3, 256);
  }
};
/** Couro do coturno e da luva. */
const leather: Paint = (p, r) => {
  p.fillStyle = "#252123";
  p.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 500; i++) {
    p.fillStyle = r() < 0.6 ? "rgba(8,7,7,0.18)" : "rgba(168,154,142,0.09)";
    p.beginPath();
    p.ellipse(r() * 128, r() * 128, 1 + r() * 5, 1 + r() * 2, r() * 3, 0, 7);
    p.fill();
  }
};
/** Placa: pintura cinza lascada nas bordas. */
const armor: Paint = (p, r) => {
  p.fillStyle = "#24272c";
  p.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 70; i++) {
    p.strokeStyle = r() < 0.5 ? "rgba(30,33,38,0.4)" : "rgba(190,198,206,0.13)";
    p.lineWidth = 0.5 + r() * 1.4;
    const x = r() * 128,
      y = r() * 128;
    p.beginPath();
    p.moveTo(x, y);
    p.lineTo(x + (r() - 0.5) * 34, y + (r() - 0.5) * 16);
    p.stroke();
  }
  p.strokeStyle = "rgba(20,22,26,0.7)";
  p.lineWidth = 7;
  p.strokeRect(3, 3, 122, 122);
};
const skinTone: Paint = (p, r) => {
  p.fillStyle = "#a87a64";
  p.fillRect(0, 0, 64, 64);
  for (let i = 0; i < 40; i++) {
    p.fillStyle = r() < 0.5 ? "rgba(150,70,58,0.1)" : "rgba(40,28,26,0.12)";
    p.beginPath();
    p.ellipse(r() * 64, r() * 64, 2 + r() * 8, 1 + r() * 5, r() * 3, 0, 7);
    p.fill();
  }
};

/** Tubo de raio variável com as pontas arredondadas. */
function tube(pts: Vec[], radii: number[], around = 12, rings = 24) {
  const curve = new T.CatmullRomCurve3(
      pts.map((q) => new T.Vector3(...q)),
      false,
      "centripetal",
    ),
    geo = new T.TubeGeometry(curve, rings, 1, around, false),
    pos = geo.attributes.position,
    nrm = geo.attributes.normal,
    uv = geo.attributes.uv,
    mid = new T.Vector3(),
    length = curve.getLength();
  for (let j = 0; j <= rings; j++) {
    const u = j / rings,
      at = u * (radii.length - 1),
      n = Math.min(radii.length - 2, Math.floor(at));
    curve.getPointAt(u, mid);
    let r = T.MathUtils.lerp(radii[n], radii[n + 1], at - n);
    const edge = Math.min(u, 1 - u) * length;
    if (edge < r) r = Math.sqrt(Math.max(0, r * r - (r - edge) ** 2));
    for (let i = 0; i <= around; i++) {
      const k = j * (around + 1) + i;
      pos.setXYZ(
        k,
        mid.x + nrm.getX(k) * r,
        mid.y + nrm.getY(k) * r,
        mid.z + nrm.getZ(k) * r,
      );
      // Textura em pé: U dá a volta no membro, V corre ao longo dele.
      uv.setXY(k, i / around, u * 2);
    }
  }
  return geo;
}
/** Placa facetada com chanfro, dobrada em volta do membro. Frente em -Z. */
function shield(outline: [number, number][], thick: number, bend: number) {
  const shape = new T.Shape(outline.map(([x, y]) => new T.Vector2(x, y)));
  const geo = new T.ExtrudeGeometry(shape, {
    depth: thick,
    bevelEnabled: true,
    bevelSize: 0.006,
    bevelThickness: 0.006,
    bevelSegments: 1,
    curveSegments: 2,
  });
  geo.computeBoundingBox();
  const { min, max } = geo.boundingBox!,
    pos = geo.attributes.position,
    uv = geo.attributes.uv;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i),
      y = pos.getY(i);
    uv.setXY(i, (x - min.x) / (max.x - min.x), (y - min.y) / (max.y - min.y));
    pos.setZ(i, -pos.getZ(i) + x * x * bend);
    // Inverter Z troca o sentido das faces: espelha X para compensar.
    pos.setX(i, -x);
  }
  geo.computeVertexNormals();
  return geo;
}
/** Placa hexagonal de meia largura `w` e meia altura `h`. */
const hex = (w: number, h: number, cut = 0.35): [number, number][] => [
  [-w * (1 - cut), -h],
  [w * (1 - cut), -h],
  [w, -h * 0.35],
  [w, h * 0.45],
  [w * (1 - cut * 0.7), h],
  [-w * (1 - cut * 0.7), h],
  [-w, h * 0.45],
  [-w, -h * 0.35],
];
/** Perfil do coturno visto de lado, (frente, altura), extrudado na largura. */
function bootShape(profile: [number, number][], width: number) {
  const shape = new T.Shape();
  shape.moveTo(...profile[0]);
  shape.splineThru(
    [...profile.slice(1), profile[0]].map(([f, y]) => new T.Vector2(f, y)),
  );
  const geo = new T.ExtrudeGeometry(shape, {
    depth: width,
    bevelEnabled: true,
    bevelSize: 0.012,
    bevelThickness: 0.016,
    bevelSegments: 3,
    curveSegments: 5,
  });
  const pos = geo.attributes.position,
    uv = geo.attributes.uv;
  for (let i = 0; i < pos.count; i++) {
    const f = pos.getX(i),
      y = pos.getY(i),
      side = pos.getZ(i) - width / 2,
      // Mais largo na bola do pé, arredondado no bico e no calcanhar.
      toe = Math.max(0, (f - 0.12) / 0.1),
      heel = Math.max(0, (-f - 0.02) / 0.06);
    const k =
      0.86 +
      0.2 * Math.exp(-(((f - 0.1) / 0.075) ** 2)) -
      0.42 * toe * toe -
      0.16 * heel * heel;
    uv.setXY(i, f * 5, y * 5 + side * 4);
    pos.setXYZ(i, side * k, y, -f);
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
  o.quaternion.setFromUnitVectors(
    down,
    dir.set(0, by - ay, bz - az).normalize(),
  );
}

export function kai(own: <V extends { dispose(): void }>(v: V) => V) {
  const mat = (draw: Paint, size: number, color = 0xffffff) =>
    own(
      new T.MeshLambertMaterial({
        color,
        map: own(sheet(size, draw)),
        emissive: 0x050608,
      }),
    );
  const fabric = mat(cloth, 256),
    hide = mat(leather, 128),
    plate = mat(armor, 128),
    skin = mat(skinTone, 64),
    plain = (color: number) =>
      own(new T.MeshLambertMaterial({ color, emissive: 0x050608 })),
    rubber = plain(0x0d0e10),
    strap = plain(0x221e18),
    lace = plain(0x4a4e54),
    metal = plain(0x5c6268),
    trim = own(new T.MeshBasicMaterial({ color: 0x7d1c4c }));
  const cube = own(new T.BoxGeometry());
  const put = (
    p: T.Object3D,
    geo: T.BufferGeometry,
    m: T.Material,
    at: Vec = [0, 0, 0],
    turn: Vec = [0, 0, 0],
  ) => {
    const mesh = new T.Mesh(geo, m);
    mesh.position.set(...at);
    mesh.rotation.set(...turn);
    p.add(mesh);
    return mesh;
  };
  const block = (
    p: T.Object3D,
    m: T.Material,
    at: Vec,
    size: Vec,
    turn: Vec = [0, 0, 0],
  ) => {
    const mesh = put(p, cube, m, at, turn);
    mesh.scale.set(...size);
    return mesh;
  };

  // ---- Pernas. Ao longo de -Y; a frente da perna é -Z.
  const legs = new T.Group();
  const thighGeo = own(
      tube(
        [
          [0, 0.06, 0],
          [0, -0.15, 0],
          [0, -0.34, 0],
          [0, -limb.thigh - 0.04, 0],
        ],
        [0.088, 0.094, 0.086, 0.076, 0.072, 0.066],
        18,
      ),
    ),
    calfGeo = own(
      tube(
        [
          [0, 0.05, 0],
          [0, -0.12, 0.012],
          [0, -0.3, 0.004],
        ],
        [0.068, 0.078, 0.084, 0.08, 0.078, 0.072],
        18,
      ),
    ),
    shaftGeo = own(
      tube(
        [
          [0, -0.225, 0.002],
          [0, -0.36, 0.002],
          [0, -limb.shin + 0.02, 0],
        ],
        [0.072, 0.074, 0.067, 0.06, 0.056],
        18,
      ),
    ),
    collarGeo = own(
      new T.TorusGeometry(0.07, 0.009, 8, 22).rotateX(Math.PI / 2),
    ),
    // Cinta chata de raio 1; a escala ajusta ao membro.
    strapGeo = own(
      new T.LatheGeometry(
        [
          [0.94, -0.5],
          [1, -0.42],
          [1, 0.42],
          [0.94, 0.5],
        ].map(([x, y]) => new T.Vector2(x, y)),
        24,
      ),
    ),
    kneeGeo = own(shield(hex(0.066, 0.082), 0.02, 4.2)),
    capGeo = own(shield(hex(0.044, 0.046, 0.3), 0.012, 4.2)),
    guardGeo = own(shield(hex(0.052, 0.088, 0.25), 0.012, 5)),
    bootGeo = own(
      bootShape(
        [
          [-0.066, 0.0],
          [-0.07, 0.05],
          [-0.056, 0.115],
          [0.0, 0.135],
          [0.05, 0.112],
          [0.1, 0.068],
          [0.16, 0.052],
          [0.2, 0.03],
          [0.2, 0.0],
          [0.07, -0.004],
        ],
        0.062,
      ),
    ),
    soleGeo = own(
      bootShape(
        [
          [-0.074, -0.03],
          [-0.076, -0.004],
          [0.0, -0.002],
          [0.1, -0.004],
          [0.2, 0.004],
          [0.215, -0.008],
          [0.19, -0.028],
          [0.1, -0.032],
          [0.03, -0.022],
          [-0.01, -0.024],
          [-0.03, -0.032],
        ],
        0.068,
      ),
    );
  const limbs = [-1, 1].map((s) => {
    const root = new T.Group(),
      splay = new T.Group(),
      thigh = new T.Group(),
      shin = new T.Group(),
      knee = new T.Group(),
      foot = new T.Group();
    root.position.x = s * 0.115;
    root.rotation.y = -s * 0.25;
    put(thigh, thighGeo, fabric);
    // Bolso cargo e, na direita, a cinta do coldre.
    block(thigh, fabric, [s * 0.078, -0.25, -0.02], [0.034, 0.13, 0.1]);
    block(thigh, strap, [s * 0.097, -0.2, -0.02], [0.006, 0.03, 0.104]);
    const belt = (p: T.Object3D, y: number, r: number, h: number, z = 0) =>
      put(p, strapGeo, strap, [0, y, z]).scale.set(r, h, r);
    if (s > 0) belt(thigh, -0.15, 0.092, 0.034);
    belt(thigh, -0.34, 0.079, 0.024);
    // As duas cintas da joelheira, uma de cada lado da dobra.
    belt(thigh, -0.425, 0.0755, 0.022);
    belt(shin, -0.075, 0.0865, 0.022, 0.008);
    put(shin, calfGeo, fabric);
    put(shin, guardGeo, plate, [0, -0.165, -0.078], [0.05, 0, 0]);
    block(shin, trim, [0, -0.165, -0.0975], [0.007, 0.1, 0.004], [0.05, 0, 0]);
    put(shin, shaftGeo, hide);
    put(shin, collarGeo, hide, [0, -0.25, 0.002]);
    for (let i = 0; i < 5; i++)
      block(
        shin,
        lace,
        [0, -0.29 - i * 0.034, -0.071 + i * 0.0025],
        [0.045, 0.006, 0.009],
        [0, 0, i % 2 ? 0.28 : -0.28],
      );
    // Joelheira: placa larga e reforço central.
    put(knee, kneeGeo, plate, [0, 0, -0.066]);
    put(knee, capGeo, plate, [0, 0.006, -0.09]);
    block(knee, trim, [0, -0.052, -0.0915], [0.05, 0.005, 0.004]);
    put(foot, bootGeo, hide);
    put(foot, soleGeo, rubber);
    for (let i = 0; i < 4; i++)
      block(
        foot,
        lace,
        [0, 0.132 - i * 0.021, -0.035 - i * 0.021],
        [0.05 - i * 0.004, 0.006, 0.009],
        [0.75, 0, i % 2 ? 0.26 : -0.26],
      );
    block(foot, metal, [s * 0.046, 0.075, 0.0], [0.006, 0.018, 0.024]);
    foot.rotation.y = -s * 0.32;
    foot.scale.setScalar(1.16);
    foot.rotation.order = "YXZ";
    splay.add(thigh, shin, knee);
    root.add(splay, foot);
    legs.add(root);
    return { s, splay, thigh, shin, knee, foot };
  });

  // ---- Mão esquerda. Punho na origem, dedos para -Z, palma para -Y, polegar
  // em +X. A direita é o espelho dela.
  const hand = new T.Group();
  hand.rotation.order = "YXZ";
  const palm = tube(
    [
      [0, 0, 0.05],
      [0.002, 0.001, -0.04],
      [0, 0, -0.105],
    ],
    [0.036, 0.036, 0.039, 0.045, 0.046, 0.041],
    18,
  ).scale(1, 0.5, 1);
  put(hand, own(palm), hide);
  // Dorso reforçado e costura.
  put(
    hand,
    own(shield(hex(0.03, 0.026, 0.3), 0.005, 6).rotateX(Math.PI / 2)),
    plate,
    [0, 0.019, -0.052],
  );
  const bent = new T.Group(),
    straight = new T.Group();
  bent.name = "bent";
  straight.name = "straight";
  hand.add(bent, straight);
  const finger = (
    p: T.Group,
    x: number,
    r: number,
    joints: [number, number][],
    split: number,
  ) => {
    // Luva até a primeira falange; dali em diante, pele.
    const pts = joints.map(([y, z]): Vec => [x, y, z]);
    put(p, own(tube(pts, [r, r * 1.08, r * 0.96, r * 0.98, r * 0.84])), skin);
    const curve = new T.CatmullRomCurve3(
        pts.map((q) => new T.Vector3(...q)),
        false,
        "centripetal",
      ),
      wrap = [0, 0.33, 0.66, 1].map(
        (k) => curve.getPointAt(k * split).toArray() as Vec,
      );
    put(
      p,
      own(tube(wrap, [r + 0.003, r + 0.0036, r + 0.0036, r + 0.003])),
      hide,
    );
    // Unha curta na ponta.
    const tip = curve.getPointAt(0.93),
      way = curve.getTangentAt(0.93),
      nail = put(p, own(new T.SphereGeometry(1, 8, 6)), metal, [
        tip.x,
        tip.y,
        tip.z,
      ]);
    nail.material = nailMat;
    nail.scale.set(r * 0.66, r * 0.24, r * 0.8);
    nail.rotation.x = Math.atan2(way.y, -way.z);
    nail.translateY(r * 0.72);
  };
  const nailMat = plain(0xb88f7c);
  // Punho cerrado: os nós à frente e a ponta enfiada na palma, sem vão.
  const curled: [number, number][] = [
    [0.004, -0.082],
    [0.003, -0.107],
    [-0.022, -0.117],
    [-0.043, -0.104],
    [-0.044, -0.08],
    [-0.03, -0.066],
  ];
  [-0.031, -0.0105, 0.0105].forEach((x, i) =>
    finger(hand, x, [0.0096, 0.0108, 0.0112][i], curled, 0.4),
  );
  finger(bent, 0.0315, 0.0106, curled, 0.4);
  finger(
    straight,
    0.0315,
    0.0092,
    [
      [0, -0.085],
      [0.004, -0.122],
      [0.001, -0.15],
      [-0.006, -0.177],
    ],
    0.45,
  );
  const thumbPts: Vec[] = [
    [0.024, -0.006, -0.012],
    [0.047, -0.018, -0.044],
    [0.043, -0.046, -0.074],
    [0.012, -0.061, -0.092],
  ];
  put(hand, own(tube(thumbPts, [0.014, 0.0125, 0.0112, 0.009])), skin);
  put(hand, own(tube(thumbPts.slice(0, 3), [0.017, 0.0155, 0.0142])), hide);
  // Carne da palma: enche o miolo do punho fechado.
  put(
    hand,
    own(new T.SphereGeometry(1, 14, 10)),
    hide,
    [0, -0.021, -0.087],
  ).scale.set(0.038, 0.021, 0.024);
  // Punho da luva, manga e a placa do antebraço.
  put(
    hand,
    own(
      tube(
        [
          [0, 0, -0.022],
          [0, 0, 0.11],
        ],
        [0.032, 0.031, 0.032, 0.035, 0.037],
        18,
        12,
      ).scale(1.06, 0.8, 1),
    ),
    hide,
  );
  const cuff = put(hand, strapGeo, strap, [0, 0, 0.034], [Math.PI / 2, 0, 0]);
  cuff.scale.set(0.0355, 0.018, 0.0272);
  put(
    hand,
    own(
      tube(
        [
          [0, 0, 0.055],
          [0, -0.002, 0.2],
          [0, -0.004, 0.5],
        ],
        [0.04, 0.041, 0.044, 0.049, 0.053],
        18,
      ),
    ),
    fabric,
  );
  const bracer = own(
    shield(hex(0.036, 0.085, 0.25), 0.01, 9).rotateX(Math.PI / 2),
  );
  put(hand, bracer, plate, [0, 0.038, 0.18]);
  block(hand, trim, [0, 0.0565, 0.18], [0.006, 0.004, 0.1]);

  const other = hand.clone();
  other.scale.x = -1;
  const hands = ([hand, other] as const).map((root) => {
    const shut = root.getObjectByName("bent")!,
      point = root.getObjectByName("straight")!;
    return {
      root,
      /** Punho fechado ou indicador esticado. */
      fist(on: boolean) {
        shut.visible = on;
        point.visible = !on;
      },
    };
  });

  const half = new T.Quaternion(),
    hip = new T.Vector3(0, limb.hipY, -limb.hipZ),
    axis = new T.Vector3();
  return {
    legs,
    /** Esquerda e direita, nesta ordem. */
    hands,
    stride(pair: Leg[]) {
      limbs.forEach(({ s, splay, thigh, shin, knee, foot }, i) => {
        const l = pair[i];
        // O joelho cai para fora, girando em torno da linha quadril-tornozelo.
        axis
          .set(0, l.footY + 0.05, -l.footZ)
          .sub(hip)
          .normalize();
        splay.quaternion.setFromAxisAngle(axis, s * 0.56);
        splay.position
          .copy(hip)
          .sub(axis.copy(hip).applyQuaternion(splay.quaternion));
        aim(thigh, limb.hipY, -limb.hipZ, l.kneeY, -l.kneeZ);
        aim(shin, l.kneeY, -l.kneeZ, l.footY + 0.05, -l.footZ);
        knee.position.set(0, l.kneeY, -l.kneeZ);
        knee.quaternion.copy(
          half.copy(thigh.quaternion).slerp(shin.quaternion, 0.5),
        );
        foot.position.set(0, l.footY, -l.footZ);
        foot.rotation.x = l.toe;
      });
    },
  };
}
