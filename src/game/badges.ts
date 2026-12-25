import * as T from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { FACES, grabPose, isKai, type Mount } from "./badgePlan";
import type { Stand } from "./badgeStands";
import { Kit } from "./cast";

/**
 * Os crachás de quem passou antes: cartão, cordão, uma luzinha que ainda
 * funciona e a mão da Kai que os arranca.
 */
export type BadgeSpot = Omit<Stand, "at"> & {
  cell: number;
  kind: Mount;
  x: number;
  y: number;
  z: number;
  yaw: number;
  phase: number;
};
// Medidas um pouco maiores que as reais: precisam ser lidas correndo.
const card = { w: 0.182, h: 0.255 },
  drop = 0.2,
  middle = -(drop + 0.05 + card.h / 2);
const sheet = { w: 2048, h: 1024, tileW: 200, tileH: 280 };
/** Peças: 0 textura fixa, 1 foto, 2 luzinha, 3 faixa que devolve a lanterna. */
type Part = 0 | 1 | 2 | 3;

function part(
  geometry: T.BufferGeometry,
  kind: Part,
  /** Retângulo da folha, em pixels; a foto usa 0 a 1 e o cartão da vez. */
  area?: readonly [number, number, number, number],
) {
  const g = geometry.index ? geometry.toNonIndexed() : geometry,
    n = g.attributes.position.count,
    uv = g.attributes.uv;
  if (area)
    for (let i = 0; i < n; i++)
      uv.setXY(
        i,
        (area[0] + T.MathUtils.euclideanModulo(uv.getX(i), 1.0001) * area[2]) /
          sheet.w,
        1 -
          (area[1] +
            (1 - T.MathUtils.euclideanModulo(uv.getY(i), 1.0001)) * area[3]) /
            sheet.h,
      );
  g.setAttribute(
    "part",
    new T.BufferAttribute(new Float32Array(n).fill(kind), 1),
  );
  return g;
}
const strapArea = [4, 864, 500, 152] as const,
  metalArea = [516, 864, 248, 152] as const,
  plasticArea = [772, 864, 248, 152] as const,
  shineArea = [1028, 864, 248, 152] as const,
  backArea = [
    (FACES.back % 10) * 200 + 2,
    Math.floor(FACES.back / 10) * 280 + 2,
    196,
    276,
  ] as const;

/** Fita chata que passa pelos pontos, com a largura virada para a frente. */
function ribbon(points: number[][], width: number, kind: Part = 0) {
  const curve = new T.CatmullRomCurve3(
      points.map(([x, y, z]) => new T.Vector3(x, y, z)),
    ),
    n = 14,
    pos: number[] = [],
    uv: number[] = [],
    index: number[] = [],
    at = new T.Vector3(),
    way = new T.Vector3(),
    out = new T.Vector3(),
    front = new T.Vector3(0, 0, 1);
  for (let i = 0; i <= n; i++) {
    curve.getPointAt(i / n, at);
    curve.getTangentAt(i / n, way);
    out.crossVectors(way, front);
    if (out.lengthSq() < 0.01) out.set(1, 0, 0);
    out.normalize().multiplyScalar(width / 2);
    for (const s of [-1, 1]) {
      pos.push(at.x + out.x * s, at.y + out.y * s, at.z + out.z * s);
      uv.push((i / n) * 0.98, s > 0 ? 0.95 : 0.05);
    }
    if (i < n) {
      const k = i * 2;
      index.push(k, k + 1, k + 2, k + 1, k + 3, k + 2);
      index.push(k, k + 2, k + 1, k + 1, k + 2, k + 3);
    }
  }
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
  g.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
  g.setIndex(index);
  const flat = g.toNonIndexed();
  flat.computeVertexNormals();
  return part(flat, kind, kind === 3 ? shineArea : strapArea);
}
function rounded(w: number, h: number, q: number) {
  const s = new T.Shape(),
    x = w / 2,
    y = h / 2;
  s.moveTo(-x + q, -y);
  s.lineTo(x - q, -y);
  s.quadraticCurveTo(x, -y, x, -y + q);
  s.lineTo(x, y - q);
  s.quadraticCurveTo(x, y, x - q, y);
  s.lineTo(-x + q, y);
  s.quadraticCurveTo(-x, y, -x, y - q);
  s.lineTo(-x, -y + q);
  s.quadraticCurveTo(-x, -y, -x + q, -y);
  return s;
}
/** Cartão no porta-crachá, com presilha. `limp`: cordão rebentado, caído. */
function badgeGeometry(limp: boolean) {
  const { w, h } = card,
    parts: T.BufferGeometry[] = [];
  const shell = new T.ExtrudeGeometry(rounded(w + 0.022, h + 0.026, 0.014), {
    depth: 0.008,
    bevelEnabled: true,
    bevelSize: 0.003,
    bevelThickness: 0.003,
    bevelSegments: 2,
    curveSegments: 5,
  });
  parts.push(part(shell.translate(0, middle, -0.004), 0, plasticArea));
  // Moldura refletiva: é ela que a lanterna acha de longe.
  const rim = rounded(w + 0.02, h + 0.024, 0.013);
  rim.holes.push(rounded(w - 0.002, h - 0.002, 0.004) as unknown as T.Path);
  for (const back of [false, true]) {
    const g = new T.ShapeGeometry(rim, 5);
    if (back) g.rotateY(Math.PI);
    parts.push(
      part(g.translate(0, middle, back ? -0.0076 : 0.0076), 3, shineArea),
    );
  }
  parts.push(
    part(new T.PlaneGeometry(w, h).translate(0, middle, 0.0079), 1),
    part(
      new T.PlaneGeometry(w, h).rotateY(Math.PI).translate(0, middle, -0.0079),
      0,
      backArea,
    ),
  );
  // Presilha de metal e argola.
  const top = -(drop + 0.012);
  parts.push(
    part(
      new T.BoxGeometry(0.03, 0.044, 0.011).translate(0, top - 0.012, 0),
      0,
      metalArea,
    ),
    part(
      new T.TorusGeometry(0.0125, 0.0028, 6, 14).translate(0, top + 0.016, 0),
      0,
      metalArea,
    ),
    part(
      new T.SphereGeometry(0.0062, 8, 6).translate(
        w / 2 - 0.012,
        middle + h / 2 - 0.016,
        0.0085,
      ),
      2,
      metalArea,
    ),
  );
  if (limp)
    parts.push(
      ribbon(
        [
          [0, top + 0.02, 0.002],
          [0.024, top + 0.032, 0.012],
          [0.064, top + 0.012, 0.018],
          [0.106, top - 0.07, 0.014],
          [0.11, top - 0.22, 0.006],
          [0.122, top - 0.36, 0.012],
        ],
        0.017,
      ),
      ribbon(
        [
          [0, top + 0.02, -0.002],
          [-0.016, top + 0.03, -0.012],
          [-0.05, top + 0.016, -0.018],
          [-0.088, top - 0.04, -0.014],
          [-0.1, top - 0.13, -0.016],
        ],
        0.017,
      ),
    );
  else
    for (const s of [-1, 1])
      parts.push(
        ribbon(
          [
            [s * 0.004, 0.004, s * 0.003],
            [s * 0.03, -drop * 0.3, s * 0.004],
            [s * 0.028, -drop * 0.68, s * 0.003],
            [s * 0.004, top + 0.018, 0],
          ],
          0.017,
        ),
      );
  const clean = parts.map((g) => {
    for (const name of Object.keys(g.attributes))
      if (!["position", "normal", "uv", "part"].includes(name))
        g.deleteAttribute(name);
    return g;
  });
  const merged = mergeGeometries(clean);
  for (const g of clean) g.dispose();
  return merged;
}

const clamp = T.MathUtils.clamp;
/** Mão em espaço de câmera: dedos para `f`, palma virada para `p`. */
function handTurn(f: T.Vector3, p: T.Vector3) {
  const z = f.clone().normalize().negate(),
    y = p.clone().addScaledVector(z, -p.dot(z)).normalize().negate(),
    x = new T.Vector3().crossVectors(y, z);
  return new T.Quaternion().setFromRotationMatrix(
    new T.Matrix4().makeBasis(x, y, z),
  );
}
const v3 = (x: number, y: number, z: number) => new T.Vector3(x, y, z);
/** Poses da mão esquerda, em metros a partir dos olhos. */
const poses = {
  shoulder: v3(-0.27, -0.44, 0.08),
  rest: {
    at: v3(-0.42, -0.78, -0.2),
    turn: handTurn(v3(0.3, 0.6, -0.74), v3(0.9, -0.2, 0.3)),
  },
  /** Palma encostada atrás do cartão e o polegar por cima da borda. */
  show: {
    at: v3(-0.2171, -0.2532, -0.4265),
    turn: handTurn(
      v3(0.479425538604203, 0.8775825618903728, -0.157),
      v3(0.139, 0.1, 0.985),
    ),
  },
  stow: {
    at: v3(-0.3, -0.86, -0.2),
    turn: handTurn(v3(0.75, 0.25, -0.5), v3(0.1, 0.5, 0.9)),
  },
  /** Cartão na frente dos olhos; o tamanho volta ao de um crachá de verdade. */
  card: {
    at: v3(-0.142, -0.106, -0.428),
    turn: new T.Euler(-0.1, 0.14, 0.06),
    size: 0.72,
  },
};
type Grab = { at: number; kin: boolean; from: T.Matrix4 };
/** Isca do Mímico: um crachá na ponta de um fio que alguém segura lá em cima. */
type Bait = { x: number; z: number; yaw: number; yanked: number };

export class Badges {
  readonly group = new T.Group();
  /** Filho da câmera: a mão e o crachá que ela acabou de pegar. */
  readonly rig = new T.Group();
  private uniforms = {
    clock: { value: 0 },
    torch: { value: 0 },
    calm: { value: 0 },
    tall: { value: 720 },
    /** Luz da lanterna que volta do corredor e ilumina a mão. */
    spill: { value: 0 },
  };
  private map: T.Texture;
  private mesh: T.InstancedMesh;
  private held: T.InstancedMesh;
  private faces: T.InstancedBufferAttribute;
  private heldFace: T.InstancedBufferAttribute;
  private glints: T.Points;
  private glintAt: T.BufferAttribute;
  private glintBeat: T.BufferAttribute;
  private cord: T.Mesh;
  private arm;
  private pose = new T.Object3D();
  private count = 0;
  private spots = new Map<number, BadgeSpot>();
  /** Os pendurados giram no cordão até encarar a Kai; `still` segura o giro. */
  private turned = new Map<number, { yaw: number; still: number }>();
  private eye = { x: 0, z: 0, dt: 0 };
  /** Cor do cartão na mão: longe da lanterna, ele clareia. */
  private tint: T.Color;
  private grab?: Grab;
  private bait?: Bait;

  constructor(capacity: number) {
    this.map = new T.TextureLoader().load("/textures/badges.webp");
    this.map.colorSpace = T.SRGBColorSpace;
    this.map.anisotropy = 4;
    const make = (geometry: T.BufferGeometry, n: number, near: boolean) => {
      const face = new T.InstancedBufferAttribute(new Float32Array(n), 1);
      face.setUsage(T.DynamicDrawUsage);
      geometry.setAttribute("face", face);
      const mesh = new T.InstancedMesh(geometry, this.material(near), n);
      mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
      mesh.frustumCulled = false;
      return { mesh, face };
    };
    ({ mesh: this.mesh, face: this.faces } = make(
      badgeGeometry(false),
      capacity,
      false,
    ));
    ({ mesh: this.held, face: this.heldFace } = make(
      badgeGeometry(true),
      1,
      true,
    ));
    this.tint = (this.held.material as T.MeshLambertMaterial).color;
    this.mesh.name = "badges";
    this.mesh.count = 0;

    // A luzinha vista de longe: um ponto que nunca fica menor que um pixel.
    const dots = new T.BufferGeometry();
    this.glintAt = new T.BufferAttribute(new Float32Array(capacity * 3), 3);
    this.glintBeat = new T.BufferAttribute(new Float32Array(capacity), 1);
    for (const a of [this.glintAt, this.glintBeat])
      a.setUsage(T.DynamicDrawUsage);
    dots.setAttribute("position", this.glintAt);
    dots.setAttribute("beat", this.glintBeat);
    dots.setDrawRange(0, 0);
    this.glints = new T.Points(
      dots,
      new T.ShaderMaterial({
        uniforms: this.uniforms,
        transparent: true,
        depthWrite: false,
        blending: T.AdditiveBlending,
        // `beat`: fase da piscada. Negativa, na isca do Mímico: não pisca.
        vertexShader: `uniform float clock;uniform float calm;uniform float tall;
attribute float beat;varying float glow;
void main(){
 vec4 p=viewMatrix*vec4(position,1.);
 float d=-p.z,b=fract(clock*.55+abs(beat));
 float on=beat<0.?.5:mix(.16+.84*(step(b,.1)+step(abs(b-.22),.05)),.5,calm);
 gl_Position=projectionMatrix*p;
 gl_PointSize=clamp(tall*.1/max(d,.3),tall*.026,tall*.075);
 glow=on*exp(-d*.03)*smoothstep(.5,1.6,d)*(.8+smoothstep(4.,14.,d));
}`,
        fragmentShader: `varying float glow;
void main(){
 float d=length(gl_PointCoord-.5)*2.;
 float a=exp(-d*d*6.)*.3+exp(-d*d*34.);
 gl_FragColor=vec4(vec3(.3,.95,.45)*a*glow*smoothstep(1.,.7,d),1.);
}`,
      }),
    );
    this.glints.frustumCulled = false;
    this.cord = new T.Mesh(
      new T.CylinderGeometry(0.007, 0.007, 1, 6).translate(0, 0.5, 0),
      new T.MeshLambertMaterial({ color: 0x23211f }),
    );
    this.cord.visible = false;
    this.group.add(this.mesh, this.glints, this.cord);

    const kit = new Kit(this.rig);
    this.arm = kit.arm({
      glove: "half",
      sleeve: { mat: kit.mat(0x181b23), from: 0.06, wide: 1.05 },
    });
    this.rig.add(this.held);
    this.rig.traverse((o) => {
      o.castShadow = o.receiveShadow = false;
      o.frustumCulled = false;
      if (o instanceof T.Mesh && o !== this.held)
        for (const m of [o.material].flat())
          if (!m.userData.near) {
            m.userData.near = true;
            m.customProgramCacheKey = () => "badge-hand";
            m.onBeforeCompile = (s: T.WebGLProgramParametersWithUniforms) => {
              s.uniforms.spill = this.uniforms.spill;
              nearView(s);
            };
          }
    });
    this.rig.visible = false;
  }
  private material(near: boolean) {
    const material = new T.MeshLambertMaterial({
      map: this.map,
      color: worn,
    });
    material.customProgramCacheKey = () => (near ? "badge-near" : "badge");
    material.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, this.uniforms);
      s.vertexShader =
        "attribute float part;attribute float face;varying float vPart;varying float vPhase;\n" +
        s.vertexShader.replace(
          "#include <uv_vertex>",
          `#include <uv_vertex>
          vPart=part;
          vPhase=fract(instanceMatrix[3].x*.371+instanceMatrix[3].z*.573);
          if(part>.5&&part<1.5){
            vec2 tile=vec2(mod(face,10.),floor(face/10.+.001));
            vMapUv=vec2((tile.x*200.+1.5+uv.x*197.)/2048.,1.-(tile.y*280.+1.5+(1.-uv.y)*277.)/1024.);
          }`,
        );
      s.fragmentShader =
        "uniform float clock;uniform float torch;uniform float calm;varying float vPart;varying float vPhase;\n" +
        s.fragmentShader.replace(
          "#include <emissivemap_fragment>",
          `#include <emissivemap_fragment>
          float away=length(vViewPosition);
          // O corredor devolve um pouco da lanterna: fora do facho, não vira um buraco.
          totalEmissiveRadiance+=diffuseColor.rgb*(.03+.24*torch*exp(-away*.3));
          if(vPart>2.5){
            // Faixa refletiva: devolve a luz para quem segura a lanterna.
            float aim=smoothstep(.86,.985,vViewPosition.z/away);
            totalEmissiveRadiance+=vec3(.5,.55,.5)*torch*aim*exp(-away*.03)*(1.+2.2*smoothstep(4.,14.,away))*(.35+.65*abs(normal.z))*${near ? ".25" : "1."};
          }else if(vPart>1.5){
            float b=fract(clock*.55+vPhase);
            float on=mix(.12+.88*(step(b,.1)+step(abs(b-.22),.05)),.5,calm);
            totalEmissiveRadiance+=vec3(.36,1.,.5)*on*1.5;
          }`,
        );
      if (near) nearView(s);
    };
    return material;
  }

  /** Andar novo: onde cada crachá está pendurado. */
  load(spots: Map<number, BadgeSpot>) {
    this.spots = spots;
  }
  reset() {
    this.grab = this.bait = undefined;
    this.turned.clear();
    this.rig.visible = this.cord.visible = false;
    this.mesh.count = this.count = 0;
    this.glints.geometry.setDrawRange(0, 0);
  }
  spot(cell: number) {
    return this.spots.get(cell);
  }
  /** Põe `pose` no cordão do crachá, balançando. */
  private hang(s: BadgeSpot, t: number) {
    const still = this.uniforms.calm.value ? 0.25 : 1,
      turned = this.turned.get(s.cell),
      twist = s.twist * (1 - 0.75 * (turned?.still ?? 0)),
      p = this.pose;
    p.position.set(s.x, s.y, s.z);
    p.rotation.set(
      s.pitch + still * s.swing * 0.055 * Math.sin(t * 1.13 + s.phase),
      (turned?.yaw ?? s.yaw) +
        still * twist * Math.sin(t * 0.41 + s.phase * 2.3),
      still * s.swing * 0.06 * Math.sin(t * 0.87 + s.phase * 1.7),
      "YXZ",
    );
    p.scale.setScalar(1);
    p.updateMatrix();
    return p.matrix;
  }
  private put(matrix: T.Matrix4, face: number, steady = false) {
    const n = this.count;
    if (n >= this.faces.count) return;
    this.mesh.setMatrixAt(n, matrix);
    this.faces.setX(n, face);
    const led = glintSpot.copy(ledAt).applyMatrix4(matrix),
      e = matrix.elements,
      beat = T.MathUtils.euclideanModulo(e[12] * 0.371 + e[14] * 0.573, 1);
    this.glintAt.setXYZ(n, led.x, led.y, led.z);
    this.glintBeat.setX(n, steady ? -1 : beat);
    this.count++;
  }

  begin(o: {
    t: number;
    torch: number;
    calm: boolean;
    tall: number;
    x: number;
    z: number;
  }) {
    const u = this.uniforms;
    this.eye = { x: o.x, z: o.z, dt: clamp(o.t - u.clock.value, 0, 0.1) };
    u.clock.value = o.t;
    u.torch.value = o.torch;
    u.calm.value = +o.calm;
    u.tall.value = o.tall;
    u.spill.value = 0.025 + 0.42 * o.torch;
    this.count = 0;
  }
  /** Desenha o crachá desta célula. */
  show(cell: number, face: number, t: number) {
    const s = this.spots.get(cell);
    if (!s) return;
    if (s.twist > 0.3) this.face(s);
    this.put(this.hang(s, t), face);
  }
  /** De perfil, um cartão quase some: perto dela, ele se vira devagar. */
  private face(s: BadgeSpot) {
    const { x, z, dt } = this.eye,
      dx = x - s.x,
      dz = z - s.z,
      d = Math.hypot(dx, dz),
      near = d < 5.5,
      now = this.turned.get(s.cell) ?? { yaw: s.yaw, still: 0 },
      gap =
        (near && d > 0.4 ? Math.atan2(dx, dz) : near ? now.yaw : s.yaw) -
        now.yaw,
      k = 1 - Math.exp(-dt * 4);
    now.yaw += Math.atan2(Math.sin(gap), Math.cos(gap)) * k;
    now.still += (+near - now.still) * k;
    this.turned.set(s.cell, now);
  }
  end(t: number, view: T.Camera, hidden: boolean) {
    if (this.bait) this.dangle(this.bait, t);
    // Enquanto a mão não chega, o crachá continua no lugar, com o cordão bom.
    const g = this.grab;
    if (g && t >= g.at && !grabPose(t - g.at, g.kin).held)
      this.put(g.from, this.heldFace.getX(0));
    this.mesh.count = this.count;
    this.mesh.visible = this.glints.visible = this.count > 0;
    this.glints.geometry.setDrawRange(0, this.count);
    if (this.count) {
      this.mesh.instanceMatrix.needsUpdate = true;
      this.faces.needsUpdate = true;
      this.glintAt.needsUpdate = this.glintBeat.needsUpdate = true;
    }
    this.reach(t, view, hidden);
  }

  /** A isca aparece pendurada no meio da célula, de frente para a Kai. */
  dangleBait(x: number, z: number, yaw: number) {
    this.bait = { x, z, yaw, yanked: 0 };
  }
  dropBait() {
    this.bait = undefined;
    this.cord.visible = false;
  }
  /** Alguém puxa o fio. Devolve se havia o que puxar. */
  yank(t: number) {
    if (!this.bait || this.bait.yanked) return false;
    this.bait.yanked = t;
    return true;
  }
  private dangle(b: Bait, t: number) {
    const k = b.yanked ? (t - b.yanked) / 0.34 : 0;
    // Um tranco para baixo, e some no teto.
    const y =
      1.94 +
      (k > 0
        ? -0.09 * Math.sin(Math.min(1, k * 3) * Math.PI) + 2.5 * k * k
        : 0);
    if (k >= 1 || k < 0) return this.dropBait();
    const p = this.pose;
    p.position.set(b.x, y, b.z);
    p.rotation.set(
      0,
      b.yaw + 0.1 * Math.sin(t * 0.7) + k * 5,
      0.05 * Math.sin(t * 1.3),
      "YXZ",
    );
    p.scale.setScalar(1);
    p.updateMatrix();
    this.put(p.matrix, FACES.blank, true);
    this.cord.visible = true;
    this.cord.position.set(b.x, y, b.z);
    this.cord.scale.set(1, Math.max(0.01, 4.14 - y), 1);
  }

  /** A Kai arranca o crachá desta célula. */
  take(cell: number, face: number, t: number) {
    const s = this.spots.get(cell);
    if (!s) return;
    this.heldFace.setX(0, face);
    this.heldFace.needsUpdate = true;
    this.grab = { at: t, kin: isKai(face), from: this.hang(s, t).clone() };
  }
  /** Mão e cartão, em espaço de câmera. */
  private reach(t: number, view: T.Camera, hidden: boolean) {
    const g = this.grab;
    if (!g) return;
    const p = grabPose(t - g.at, g.kin);
    if (p.done || t < g.at) {
      this.grab = undefined;
      this.rig.visible = false;
      return;
    }
    this.rig.visible = !hidden;
    if (hidden) return;
    view.updateMatrixWorld();
    // Meio do cartão, ainda no lugar, visto pela Kai.
    const from = work.m.copy(view.matrixWorldInverse).multiply(g.from),
      spot = work.a.set(0, middle, 0).applyMatrix4(from),
      // Fora do alcance do braço, a mão ainda cobre o crachá na tela.
      turn = clamp(Math.atan2(spot.x, -spot.z), -0.95, 0.6),
      flat = Math.max(0.2, Math.hypot(spot.x, spot.z)),
      far = clamp(flat, 0.42, 1.02),
      grip = work.b.set(
        Math.sin(turn) * far - 0.05,
        clamp((spot.y * far) / flat, -0.8, 0.5) - 0.05,
        -Math.cos(turn) * far,
      );
    const way = work.c.copy(grip).sub(poses.shoulder).normalize(),
      { rest, show, stow } = poses,
      root = this.arm.root;
    grip.addScaledVector(way, -0.085);
    root.position
      .copy(rest.at)
      .lerp(grip, p.reach)
      .lerp(show.at, p.show)
      .lerp(stow.at, p.stow);
    root.quaternion
      .copy(rest.turn)
      .slerp(handTurn(way, reachPalm), p.reach)
      .slerp(show.turn, p.show)
      .slerp(stow.turn, p.stow);
    // Um rosto igual ao dela: a mão treme.
    const shake = g.kin && !this.uniforms.calm.value ? p.show * 0.0016 : 0;
    root.position.x += shake * Math.sin(t * 47);
    root.position.y += shake * Math.sin(t * 39 + 1);
    if (g.kin) root.position.z += 0.05 * p.show;
    // Dedos em gancho para agarrar; depois, esticados atrás do cartão.
    const fold = 0.14 + 0.24 * p.curl * (1 - p.show) - 0.1 * p.show;
    this.arm.curl(fold, fold, 0.1 + 0.9 * p.curl);
    root.updateMatrix();
    // Na mão, o cartão acompanha a pose; antes, sai do lugar onde estava.
    this.held.visible = p.held > 0;
    this.tint.lerpColors(worn, clean, p.held);
    const inHand = work.n.multiplyMatrices(root.matrix, cardInHand);
    inHand.decompose(work.p, work.q, work.s);
    from.decompose(work.p2, work.q2, work.s2);
    spot.lerp(work.p, p.held);
    work.q2.slerp(work.q, p.held);
    work.s2.lerp(work.s, p.held);
    work.n.compose(spot, work.q2, work.s2).multiply(toMiddle);
    this.held.setMatrixAt(0, work.n);
    this.held.instanceMatrix.needsUpdate = true;
  }
}
// Plástico encardido: papel branco estoura sob a lanterna.
const worn = new T.Color(0x6f6c66),
  clean = new T.Color(0xb8b4aa);
const reachPalm = v3(0.9, 0.15, 0.4),
  toMiddle = new T.Matrix4().makeTranslation(0, -middle, 0),
  ledAt = v3(card.w / 2 - 0.012, middle + card.h / 2 - 0.016, 0.0145),
  glintSpot = v3(0, 0, 0),
  cardInHand = new T.Matrix4()
    .compose(poses.show.at, poses.show.turn, v3(1, 1, 1))
    .invert()
    .multiply(
      new T.Matrix4().compose(
        poses.card.at,
        new T.Quaternion().setFromEuler(poses.card.turn),
        new T.Vector3().setScalar(poses.card.size),
      ),
    ),
  work = {
    m: new T.Matrix4(),
    n: new T.Matrix4(),
    a: v3(0, 0, 0),
    b: v3(0, 0, 0),
    c: v3(0, 0, 0),
    p: v3(0, 0, 0),
    q: new T.Quaternion(),
    s: v3(0, 0, 0),
    p2: v3(0, 0, 0),
    q2: new T.Quaternion(),
    s2: v3(0, 0, 0),
  };
/**
 * Mão e crachá vivem colados aos olhos: a profundidade fica espremida na
 * frente de tudo, para não entrarem na parede, e a lanterna, que aponta para
 * longe, só os ilumina pelo que o corredor devolve.
 */
function nearView(s: { vertexShader: string; fragmentShader: string }) {
  s.vertexShader = s.vertexShader.replace(
    "#include <project_vertex>",
    "#include <project_vertex>\n gl_Position.z=gl_Position.z*.08-gl_Position.w*.92;",
  );
  s.fragmentShader =
    "uniform float spill;\n" +
    s.fragmentShader.replace(
      "#include <emissivemap_fragment>",
      "#include <emissivemap_fragment>\n totalEmissiveRadiance+=diffuseColor.rgb*spill*(.22+.78*max(0.,dot(normal,normalize(vec3(.5,.35,.8)))));",
    );
}
