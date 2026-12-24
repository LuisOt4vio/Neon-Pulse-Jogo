import * as T from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

/**
 * Oficina das memórias: pessoas, mãos e peças de cenário feitas por código,
 * usadas pelas cenas de recallSets.ts. Pessoas olham para +Z; mãos em primeira
 * pessoa apontam para -Z, com o punho na origem e a palma para -Y.
 */
export type Vec = [number, number, number];
type Ctx = CanvasRenderingContext2D;
type Draw = (p: Ctx, r: () => number, w: number, h: number) => void;

export function dice(seed: number) {
  let s = seed >>> 0;
  return () => (s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296;
}

type Ring = [y: number, rx: number, rz: number, z?: number, x?: number];
/** Pele lisa que passa por anéis elípticos. A frente (+Z) fica em u = 0,5. */
export function loft(rings: Ring[], around = 20, sub = 4) {
  const rows = (rings.length - 1) * sub,
    pos: number[] = [],
    uv: number[] = [],
    index: number[] = [];
  const at = (i: number, k: number) =>
    rings[Math.max(0, Math.min(rings.length - 1, i))][k] ?? 0;
  const value = (t: number, k: number) => {
    const i = Math.min(rings.length - 2, Math.floor(t)),
      f = t - i,
      [a, b, c, d] = [at(i - 1, k), at(i, k), at(i + 1, k), at(i + 2, k)];
    return (
      b +
      0.5 *
        f *
        (c - a + f * (2 * a - 5 * b + 4 * c - d + f * (3 * (b - c) + d - a)))
    );
  };
  for (let j = 0; j <= rows; j++) {
    const t = j / sub,
      [y, rx, rz, z, x] = [0, 1, 2, 3, 4].map((k) => value(t, k));
    for (let i = 0; i <= around; i++) {
      const a = (i / around) * Math.PI * 2;
      pos.push(
        x - Math.sin(a) * Math.max(0, rx),
        y,
        z - Math.cos(a) * Math.max(0, rz),
      );
      uv.push(i / around, j / rows);
      if (i < around && j < rows) {
        const n = j * (around + 1) + i,
          m = n + around + 1;
        index.push(n, n + 1, m, n + 1, m + 1, m);
      }
    }
  }
  const geo = new T.BufferGeometry();
  geo.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
  geo.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
  // Anéis de cima para baixo pedem as faces ao contrário.
  geo.setIndex(
    rings[0][0] < rings[rings.length - 1][0] ? index : index.reverse(),
  );
  geo.computeVertexNormals();
  return geo;
}

/** Junta as peças de um grupo por material: poucas chamadas de desenho. */
export function bake(group: T.Object3D) {
  group.updateMatrixWorld(true);
  const inverse = group.matrixWorld.clone().invert(),
    parts = new Map<T.Material, T.BufferGeometry[]>();
  group.traverse((o) => {
    if (!(o instanceof T.Mesh)) return;
    const flat = o.geometry.index
        ? o.geometry.toNonIndexed()
        : o.geometry.clone(),
      m = inverse.clone().multiply(o.matrixWorld);
    for (const name of Object.keys(flat.attributes))
      if (!["position", "normal", "uv"].includes(name))
        flat.deleteAttribute(name);
    flat.morphAttributes = {};
    flat.applyMatrix4(m);
    if (m.determinant() < 0)
      for (const a of Object.values(flat.attributes) as T.BufferAttribute[])
        for (let i = 0; i < a.count; i += 3)
          for (let k = 0; k < a.itemSize; k++) {
            const v = a.getComponent(i, k);
            a.setComponent(i, k, a.getComponent(i + 1, k));
            a.setComponent(i + 1, k, v);
          }
    const list = parts.get(o.material as T.Material) ?? [];
    list.push(flat);
    parts.set(o.material as T.Material, list);
  });
  group.clear();
  for (const [m, list] of parts) {
    const mesh = new T.Mesh(mergeGeometries(list), m);
    for (const g of list) g.dispose();
    mesh.castShadow = mesh.receiveShadow = !m.transparent;
    group.add(mesh);
  }
  return group;
}

export interface Look {
  skin?: number;
  hair?: number;
  /** Alturas da borda do cabelo, em metros a partir do centro da cabeça. */
  cut?: { front: number; side: number; back: number; flare?: number };
  tail?: boolean;
  outfit: "gown" | "coat" | "suit" | "armor" | "work" | "soul";
  eyes?: number;
  /** Olho esquerdo aceso (Kai) ou os dois (Arconte). */
  glow?: "left" | "both";
  shut?: boolean;
  /** Palmas abertas em vez de meio fechadas. */
  open?: boolean;
  glasses?: boolean;
  helmet?: boolean;
  old?: boolean;
  scale?: number;
}

const css = (n: number) => "#" + n.toString(16).padStart(6, "0");

export class Kit {
  private owned: { dispose(): void }[] = [];
  readonly cube = this.own(new T.BoxGeometry());
  readonly round = this.own(new T.CylinderGeometry(1, 1, 1, 18));
  readonly ball = this.own(new T.SphereGeometry(1, 16, 12));
  constructor(readonly root: T.Object3D) {}

  own<V extends { dispose(): void }>(v: V) {
    this.owned.push(v);
    return v;
  }
  dispose() {
    this.root.traverse((o) => {
      if (o instanceof T.Mesh || o instanceof T.Points) o.geometry.dispose();
      if (o instanceof T.InstancedMesh) o.dispose();
    });
    for (const o of this.owned) o.dispose();
    this.owned.length = 0;
  }

  paint(w: number, h: number, draw: Draw, seed = 7) {
    const c = document.createElement("canvas");
    c.width = w;
    c.height = h;
    draw(c.getContext("2d")!, dice(seed * 7919 + w), w, h);
    const tex = this.own(new T.CanvasTexture(c));
    tex.colorSpace = T.SRGBColorSpace;
    tex.wrapS = tex.wrapT = T.RepeatWrapping;
    tex.anisotropy = 4;
    return tex;
  }
  mat(color: number, map: T.Texture | null = null, glow = 0) {
    return this.own(
      new T.MeshLambertMaterial({
        color,
        map,
        emissive: glow,
        emissiveMap: glow ? map : null,
      }),
    );
  }
  glow(color: number, map: T.Texture | null = null) {
    return this.own(new T.MeshBasicMaterial({ color, map }));
  }
  /** Corpo de luz: contorno aceso e miolo escuro, sem emenda entre as peças. */
  ghost(color: number, power = 1) {
    return this.own(
      new T.ShaderMaterial({
        uniforms: {
          tint: { value: new T.Color(color) },
          power: { value: power },
        },
        vertexShader:
          "varying vec3 vN;varying vec3 vP;void main(){vN=normalMatrix*normal;vec4 p=modelViewMatrix*vec4(position,1.);vP=p.xyz;gl_Position=projectionMatrix*p;}",
        fragmentShader:
          "uniform vec3 tint;uniform float power;varying vec3 vN;varying vec3 vP;void main(){vec3 n=normalize(vN);float f=1.-abs(dot(n,normalize(vP)));float a=(.035+1.25*pow(f,2.5))*power*exp(-.012*dot(vP,vP));gl_FragColor=vec4(tint*a+vec3(.004,.02,.019),1.);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}",
      }),
    );
  }
  /** Clarão em volta de uma lanterna acesa. */
  halo(color: number, size: number, parent: T.Object3D, at: Vec) {
    const map = this.paint(64, 64, (p) => {
      const g = p.createRadialGradient(32, 32, 0, 32, 32, 32);
      g.addColorStop(0, "rgba(255,255,255,1)");
      g.addColorStop(0.12, "rgba(255,255,255,0.6)");
      g.addColorStop(0.45, "rgba(255,255,255,0.12)");
      g.addColorStop(1, "rgba(255,255,255,0)");
      p.fillStyle = g;
      p.fillRect(0, 0, 64, 64);
    });
    const s = new T.Sprite(
      this.own(
        new T.SpriteMaterial({
          map,
          color,
          blending: T.AdditiveBlending,
          depthWrite: false,
          fog: false,
        }),
      ),
    );
    s.scale.setScalar(size);
    s.position.set(...at);
    parent.add(s);
    return s;
  }
  glass(color = 0x9fd8dc, veil = 0.09) {
    // O jogo mistura em luz linear, onde um véu claro pesa bem mais no escuro.
    const opacity = veil ** 1.7;
    return this.own(
      new T.MeshBasicMaterial({
        color,
        transparent: true,
        opacity,
        depthWrite: false,
        side: T.DoubleSide,
      }),
    );
  }
  group(parent: T.Object3D = this.root, at: Vec = [0, 0, 0]) {
    const g = new T.Group();
    g.position.set(...at);
    parent.add(g);
    return g;
  }
  put(
    geo: T.BufferGeometry,
    m: T.Material,
    at: Vec = [0, 0, 0],
    size: Vec = [1, 1, 1],
    turn: Vec = [0, 0, 0],
    parent: T.Object3D = this.root,
  ) {
    const mesh = new T.Mesh(geo, m);
    mesh.position.set(...at);
    mesh.scale.set(...size);
    mesh.rotation.set(...turn);
    mesh.castShadow = mesh.receiveShadow = !m.transparent;
    parent.add(mesh);
    return mesh;
  }
  box(m: T.Material, at: Vec, size: Vec, turn?: Vec, parent?: T.Object3D) {
    return this.put(this.cube, m, at, size, turn, parent);
  }
  /** Cilindro de raio e altura dados, em pé. */
  rod(
    m: T.Material,
    at: Vec,
    r: number,
    h: number,
    turn?: Vec,
    parent?: T.Object3D,
  ) {
    return this.put(this.round, m, at, [r, h, r], turn, parent);
  }
  /** Cano ou cabo que passa pelos pontos. */
  pipe(m: T.Material, pts: Vec[], r: number, parent?: T.Object3D, sides = 10) {
    const curve = new T.CatmullRomCurve3(pts.map((q) => new T.Vector3(...q)));
    return this.put(
      new T.TubeGeometry(curve, pts.length * 7, r, sides),
      m,
      undefined,
      undefined,
      undefined,
      parent,
    );
  }

  // ---- Superfícies
  metal(tint = "#39444a", seed = 3, panel = 128) {
    return this.paint(
      512,
      512,
      (p, r) => {
        p.fillStyle = tint;
        p.fillRect(0, 0, 512, 512);
        for (let y = 0; y < 512; y += panel)
          for (let x = 0; x < 512; x += panel * 2) {
            const v = r();
            p.fillStyle =
              v < 0.5
                ? `rgba(0,0,0,${v * 0.4})`
                : `rgba(255,255,255,${(v - 0.5) * 0.1})`;
            p.fillRect(x, y, panel * 2, panel);
            p.strokeStyle = "rgba(0,0,0,0.75)";
            p.lineWidth = 4;
            p.strokeRect(x, y, panel * 2, panel);
            p.strokeStyle = "rgba(255,255,255,0.1)";
            p.lineWidth = 1.5;
            p.strokeRect(x + 4, y + 4, panel * 2 - 8, panel - 8);
            p.fillStyle = "rgba(0,0,0,0.55)";
            for (const [a, b] of [
              [12, 12],
              [panel * 2 - 12, 12],
              [12, panel - 12],
              [panel * 2 - 12, panel - 12],
            ]) {
              p.beginPath();
              p.arc(x + a, y + b, 3, 0, 7);
              p.fill();
            }
          }
        stain(p, r, 512, 512, 60);
      },
      seed,
    );
  }
  floor(tint = "#2a3136", seed = 5) {
    return this.paint(
      512,
      512,
      (p, r) => {
        p.fillStyle = tint;
        p.fillRect(0, 0, 512, 512);
        for (let y = 0; y < 512; y += 128)
          for (let x = 0; x < 512; x += 128) {
            p.fillStyle = `rgba(${r() < 0.5 ? "0,0,0" : "190,210,220"},${r() * 0.09})`;
            p.fillRect(x, y, 128, 128);
            p.strokeStyle = "rgba(0,0,0,0.8)";
            p.lineWidth = 3;
            p.strokeRect(x, y, 128, 128);
          }
        for (let i = 0; i < 40; i++) {
          const x = r() * 512,
            y = r() * 512,
            s = 14 + r() * 70,
            g = p.createRadialGradient(x, y, 0, x, y, s);
          g.addColorStop(0, `rgba(6,5,5,${0.2 + r() * 0.25})`);
          g.addColorStop(1, "rgba(6,5,5,0)");
          p.fillStyle = g;
          p.fillRect(x - s, y - s, s * 2, s * 2);
        }
      },
      seed,
    );
  }
  /** Frente de rack: gavetas, grelhas e luzes. */
  rack(led = "#5fe6d2", seed = 9) {
    return this.paint(
      256,
      512,
      (p, r) => {
        p.fillStyle = "#12171b";
        p.fillRect(0, 0, 256, 512);
        for (let y = 6; y < 506; y += 26) {
          const g = p.createLinearGradient(0, y, 0, y + 22);
          g.addColorStop(0, "#3a444b");
          g.addColorStop(0.2, "#20272c");
          g.addColorStop(1, "#0c1013");
          p.fillStyle = g;
          p.fillRect(8, y, 240, 22);
          p.fillStyle = "rgba(0,0,0,0.7)";
          for (let x = 70; x < 200; x += 7) p.fillRect(x, y + 5, 4, 12);
          for (let i = 0; i < 4; i++)
            if (r() < 0.62) {
              p.fillStyle = r() < 0.16 ? "#ff5442" : led;
              p.globalAlpha = 0.45 + r() * 0.55;
              p.fillRect(18 + i * 10, y + 8, 5, 4);
              p.globalAlpha = 1;
            }
        }
        stain(p, r, 256, 512, 16);
      },
      seed,
    );
  }
  /** Tela redesenhável: `draw` recebe o contexto a cada chamada. */
  screen(w: number, h: number) {
    const c = document.createElement("canvas");
    c.width = w;
    c.height = h;
    const p = c.getContext("2d")!,
      tex = this.own(new T.CanvasTexture(c)),
      mat = this.glow(0xffffff, tex);
    tex.colorSpace = T.SRGBColorSpace;
    let last = "";
    return {
      mat,
      /** Só repinta quando a chave muda. */
      draw(key: string, paint: (p: Ctx, w: number, h: number) => void) {
        if (key === last) return;
        last = key;
        p.save();
        p.fillStyle = "#04090a";
        p.fillRect(0, 0, w, h);
        paint(p, w, h);
        p.restore();
        p.fillStyle = "rgba(0,0,0,0.22)";
        for (let y = 0; y < h; y += 4) p.fillRect(0, y, w, 1.5);
        tex.needsUpdate = true;
      },
    };
  }

  // ---- Pessoas
  private faces = new Map<string, T.Material>();
  private face(look: Look) {
    const { skin = 0xb98f7a, eyes = 0x4a3a30 } = look,
      key = [
        skin,
        eyes,
        look.glow,
        look.shut,
        look.old,
        look.outfit === "soul",
      ].join();
    const old = this.faces.get(key);
    if (old) return old;
    const map = this.paint(256, 256, (p, r) => {
      p.fillStyle = css(skin);
      p.fillRect(0, 0, 256, 256);
      const blob = (x: number, y: number, a: number, b: number, c: string) => {
        p.save();
        p.translate(x, y);
        p.scale(a, b);
        const g = p.createRadialGradient(0, 0, 0, 0, 0, 1);
        g.addColorStop(0, c);
        g.addColorStop(1, c.replace(/[\d.]+\)$/, "0)"));
        p.fillStyle = g;
        p.fillRect(-1, -1, 2, 2);
        p.restore();
      };
      // Bochechas fundas, olheiras e a sombra do queixo.
      for (const s of [-1, 1]) {
        blob(128 + s * 62, 158, 30, 46, "rgba(60,26,26,0.32)");
        blob(128 + s * 37, 116, 27, 20, "rgba(48,18,30,0.5)");
      }
      blob(128, 232, 60, 26, "rgba(30,14,14,0.5)");
      blob(128, 158, 17, 9, "rgba(60,22,20,0.5)");
      for (const s of [-1, 1]) {
        const x = 128 + s * 37,
          y = 110;
        p.strokeStyle = p.fillStyle = "#1c1214";
        if (look.shut) {
          p.lineWidth = 3.4;
          p.beginPath();
          p.arc(x, y - 9, 18, 0.5, Math.PI - 0.5);
          p.stroke();
        } else {
          const lit = look.glow === "both" || (look.glow === "left" && s > 0);
          p.beginPath();
          p.ellipse(x, y, 17, 7.6, s * 0.08, 0, 7);
          p.fillStyle = lit ? css(eyes) : "#cfc9c2";
          p.fill();
          p.fillStyle = lit ? "#ffffff" : css(eyes);
          p.beginPath();
          p.arc(x, y, lit ? 3.8 : 7.2, 0, 7);
          p.fill();
          if (!lit) {
            p.fillStyle = "#08070a";
            p.beginPath();
            p.arc(x, y, 3.3, 0, 7);
            p.fill();
            p.fillStyle = "#fff";
            p.fillRect(x + 2, y - 4, 2.2, 2.2);
          }
          p.strokeStyle = "#160d10";
          p.lineWidth = 5;
          p.beginPath();
          p.ellipse(x, y, 18.5, 8, s * 0.08, Math.PI * 1.02, Math.PI * 1.98);
          p.stroke();
        }
        p.lineWidth = 5;
        p.strokeStyle = look.old ? "#8d8b88" : "#20161a";
        p.beginPath();
        p.moveTo(x - s * 19, 96);
        p.quadraticCurveTo(x + s * 4, 85, x + s * 21, 92);
        p.stroke();
      }
      // Nariz e boca entreaberta.
      p.strokeStyle = "rgba(70,30,26,0.5)";
      p.lineWidth = 2.5;
      p.beginPath();
      p.moveTo(121, 153);
      p.quadraticCurveTo(128, 158, 135, 153);
      p.stroke();
      p.fillStyle = "#6e3634";
      p.beginPath();
      p.ellipse(128, 183, 20, 4.4, 0, 0, 7);
      p.fill();
      p.strokeStyle = "#2a1013";
      p.lineWidth = 2.6;
      p.beginPath();
      p.moveTo(109, 183);
      p.quadraticCurveTo(128, 180, 147, 183);
      p.stroke();
      if (look.old) {
        p.strokeStyle = "rgba(60,30,24,0.42)";
        p.lineWidth = 2;
        for (const s of [-1, 1]) {
          p.beginPath();
          p.moveTo(128 + s * 18, 156);
          p.quadraticCurveTo(128 + s * 32, 170, 128 + s * 30, 194);
          p.moveTo(128 + s * 24, 128);
          p.quadraticCurveTo(128 + s * 40, 134, 128 + s * 54, 126);
          p.stroke();
        }
        for (const y of [60, 69]) p.strokeRect(100, y + r() * 2, 56, 0.1);
      }
    });
    const m = look.glow
      ? this.mat(0xffffff, map, look.outfit === "soul" ? 0xb88a4c : 0x505050)
      : this.mat(0xffffff, map);
    this.faces.set(key, m);
    return m;
  }
  private headGeo?: T.BufferGeometry;
  private skull() {
    if (this.headGeo) return this.headGeo;
    const geo = new T.SphereGeometry(1, 36, 30),
      pos = geo.attributes.position,
      uv = geo.attributes.uv,
      bump = (
        x: number,
        y: number,
        cx: number,
        cy: number,
        w: number,
        h: number,
      ) => Math.exp(-(((x - cx) / w) ** 2) - ((y - cy) / h) ** 2);
    for (let i = 0; i < pos.count; i++) {
      let x = pos.getX(i),
        y = pos.getY(i),
        z = pos.getZ(i);
      const low = Math.max(0, -y),
        front = Math.max(0, z);
      x *= 1 - 0.36 * low ** 1.7;
      z *= 1 - (z < 0 ? 0.42 : 0.16) * low ** 1.4;
      x *= 0.077;
      y *= 0.116;
      z *= 0.098;
      const side = Math.abs(x);
      z +=
        front *
        (0.021 * bump(x, y, 0, -0.022, 0.0105, 0.017) +
          0.009 * bump(x, y, 0, 0.004, 0.0085, 0.026) -
          0.0125 * bump(side, y, 0.031, 0.013, 0.017, 0.014) +
          0.0045 * bump(side, y, 0.03, 0.036, 0.026, 0.009) +
          0.006 * bump(side, y, 0.042, -0.018, 0.018, 0.016) +
          0.0075 * bump(x, y, 0, -0.053, 0.019, 0.011) +
          0.009 * bump(x, y, 0, -0.096, 0.022, 0.016));
      pos.setXYZ(i, x, y, z);
      uv.setXY(i, x / 0.17 + 0.5, y / 0.25 + 0.5);
    }
    geo.computeVertexNormals();
    return (this.headGeo = this.own(geo));
  }
  /** Cabelo em casca: segue o crânio e depois cai reto até a borda. */
  private wig(cut: NonNullable<Look["cut"]>, seed = 4) {
    const around = 72,
      rows = 16,
      r = dice(seed),
      pos: number[] = [],
      uv: number[] = [],
      index: number[] = [],
      strands = Array.from({ length: around }, () => r());
    for (let j = 0; j <= rows; j++)
      for (let i = 0; i <= around; i++) {
        const a = (i / around) * Math.PI * 2,
          face = Math.max(0, Math.cos(a)),
          back = Math.max(0, -Math.cos(a)),
          lock = strands[Math.floor(i / 2) % around],
          // Franja na testa, laterais compridas ao lado do rosto.
          f = Math.min(1, Math.max(0, (face - 0.62) / 0.16)),
          edge =
            cut.front * f +
            (1 - f) * (cut.side * (1 - back) + cut.back * back) -
            (lock - 0.5) * 0.035 * (i % 2 ? 1 : 0.4),
          k = j / rows,
          top = 0.127,
          y = top + (edge - top) * (1 - Math.cos((k * Math.PI) / 2) ** 1.25),
          up = Math.max(0, y) / top,
          wide = Math.sqrt(Math.max(0, 1 - up * up)),
          fall = Math.max(0, -y),
          puff =
            1 +
            0.045 * Math.sin(i * 1.7) * k +
            0.05 * (strands[i % around] - 0.5) * k,
          flare = 1 + (cut.flare ?? 0.2) * fall * 4;
        pos.push(
          Math.sin(a) * 0.0885 * wide * puff * flare,
          y,
          Math.cos(a) * 0.112 * wide * puff * (cut.front < 0.1 ? 1 : 0.98) -
            0.004 -
            fall * 0.12 * back,
        );
        uv.push((i / around) * 5, k);
        if (i < around && j < rows) {
          const n = j * (around + 1) + i,
            m = n + around + 1;
          index.push(n, m, n + 1, n + 1, m, m + 1);
        }
      }
    const geo = new T.BufferGeometry();
    geo.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
    geo.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
    geo.setIndex(index);
    geo.computeVertexNormals();
    return geo;
  }
  private hairs = new Map<number, T.Material>();
  private hairMat(color: number) {
    let m = this.hairs.get(color);
    if (m) return m;
    const map = this.paint(128, 128, (p, r) => {
      p.fillStyle = css(color);
      p.fillRect(0, 0, 128, 128);
      for (let i = 0; i < 150; i++) {
        p.strokeStyle =
          r() < 0.6 ? "rgba(0,0,0,0.34)" : "rgba(210,205,235,0.13)";
        p.lineWidth = 0.6 + r() * 1.8;
        const x = r() * 128;
        p.beginPath();
        p.moveTo(x, 0);
        p.lineTo(x + (r() - 0.5) * 9, 128);
        p.stroke();
      }
    });
    m = this.mat(0xffffff, map);
    m.side = T.DoubleSide;
    this.hairs.set(color, m);
    return m;
  }
  private outfits = new Map<string, T.Material>();
  /** Roupa pintada em volta do tronco; a frente fica no meio da tela. */
  private cloth(kind: Look["outfit"], part: "body" | "limb") {
    const key = kind + part;
    const old = this.outfits.get(key);
    if (old) return old;
    const base = {
        gown: "#a9b0a6",
        coat: "#b3b7b4",
        suit: "#17181c",
        armor: "#20242b",
        work: "#2c2f31",
        soul: "#e8c998",
      }[kind],
      map = this.paint(256, 256, (p, r) => {
        p.fillStyle = base;
        p.fillRect(0, 0, 256, 256);
        for (let i = 0; i < 60; i++) {
          p.fillStyle =
            r() < 0.65 ? "rgba(0,0,0,0.09)" : "rgba(255,255,255,0.06)";
          p.save();
          p.translate(r() * 256, r() * 256);
          p.rotate((r() - 0.5) * 0.9);
          p.fillRect(-2, -40, 3 + r() * 7, 50 + r() * 60);
          p.restore();
        }
        if (part === "limb") {
          if (kind === "armor") {
            p.fillStyle = "#a3215f";
            p.fillRect(62, 0, 4, 256);
            p.fillRect(190, 0, 4, 256);
          }
          return;
        }
        if (kind === "coat") {
          // Gola alta escura e lapelas; v cresce de baixo para cima.
          p.fillStyle = "#14161b";
          p.beginPath();
          p.moveTo(128, 150);
          p.lineTo(96, 0);
          p.lineTo(160, 0);
          p.fill();
          p.strokeStyle = "rgba(20,22,24,0.7)";
          p.lineWidth = 2.5;
          p.beginPath();
          p.moveTo(128, 256);
          p.lineTo(128, 150);
          p.lineTo(94, 0);
          p.moveTo(128, 150);
          p.lineTo(162, 0);
          p.stroke();
          for (const y of [170, 198]) p.fillRect(132, y, 4, 4);
          p.strokeRect(84, 188, 22, 34);
          p.strokeRect(150, 188, 22, 34);
        } else if (kind === "suit") {
          p.fillStyle = "#08080a";
          p.beginPath();
          p.moveTo(128, 130);
          p.lineTo(106, 0);
          p.lineTo(150, 0);
          p.fill();
          p.strokeStyle = "#34363c";
          p.lineWidth = 2;
          p.stroke();
        } else if (kind === "armor") {
          // Colete de placas, cintas e a costura magenta.
          for (const [y, h, w] of [
            [34, 78, 74],
            [116, 34, 66],
            [154, 30, 62],
          ]) {
            p.fillStyle = "#3a3f46";
            p.fillRect(128 - w / 2, y, w, h);
            p.strokeStyle = "#0c0e11";
            p.lineWidth = 3;
            p.strokeRect(128 - w / 2, y, w, h);
            p.fillStyle = "rgba(255,255,255,0.08)";
            p.fillRect(128 - w / 2 + 3, y + 3, w - 6, 3);
          }
          p.fillStyle = "#a3215f";
          p.fillRect(88, 40, 2.5, 140);
          p.fillRect(166, 40, 2.5, 140);
          p.fillStyle = "#0f1012";
          p.fillRect(0, 196, 256, 16);
          for (const x of [70, 176]) p.fillRect(x, 206, 22, 34);
        } else if (kind === "work") {
          p.fillStyle = "#8d8a80";
          p.beginPath();
          p.moveTo(128, 60);
          p.lineTo(114, 0);
          p.lineTo(142, 0);
          p.fill();
          p.fillStyle = "#3d3626";
          p.fillRect(92, 0, 9, 200);
          p.fillRect(156, 0, 9, 200);
          p.fillRect(0, 200, 256, 14);
        }
      });
    const m =
      kind === "soul" ? this.ghost(0xffd9a0, 1.5) : this.mat(0xffffff, map);
    this.outfits.set(key, m);
    return m;
  }
  readonly person = (look: Look, at: Vec = [0, 0, 0], turn = 0) =>
    buildPerson(this, look, at, turn);
  personParts(look: Look) {
    const soul = look.outfit === "soul";
    return {
      face: soul ? this.cloth("soul", "limb") : this.face(look),
      skin: soul
        ? this.cloth("soul", "limb")
        : this.skinMat(look.skin ?? 0xb98f7a),
      hair: this.hairMat(look.hair ?? 0x1a1518),
      body: this.cloth(look.outfit, "body"),
      limb: this.cloth(look.outfit, "limb"),
      skull: this.skull(),
      wig: look.cut && this.wig(look.cut),
    };
  }
  private skins = new Map<number, T.Material>();
  skinMat(color: number) {
    let m = this.skins.get(color);
    if (m) return m;
    const map = this.paint(64, 64, (p, r) => {
      p.fillStyle = css(color);
      p.fillRect(0, 0, 64, 64);
      for (let i = 0; i < 40; i++) {
        p.fillStyle = r() < 0.5 ? "rgba(150,66,54,0.1)" : "rgba(40,28,26,0.1)";
        p.beginPath();
        p.ellipse(r() * 64, r() * 64, 2 + r() * 8, 1 + r() * 5, r() * 3, 0, 7);
        p.fill();
      }
    });
    m = this.mat(0xffffff, map);
    this.skins.set(color, m);
    return m;
  }
  readonly arm = (look: ArmLook) => buildArm(this, look);
}

function stain(p: Ctx, r: () => number, w: number, h: number, n: number) {
  for (let i = 0; i < n; i++) {
    const x = r() * w,
      y = r() * h,
      len = 20 + r() * h * 0.3,
      g = p.createLinearGradient(0, y, 0, y + len);
    g.addColorStop(0, `rgba(${r() < 0.5 ? "74,36,16" : "8,8,8"},0.36)`);
    g.addColorStop(1, "rgba(12,9,8,0)");
    p.fillStyle = g;
    p.fillRect(x, y, 1 + r() * 7, len);
  }
}

// ---------------------------------------------------------------- Pessoa
export type Person = ReturnType<typeof buildPerson>;
function buildPerson(kit: Kit, look: Look, at: Vec, turn: number) {
  const m = kit.personParts(look),
    root = kit.group(kit.root, at),
    s = look.scale ?? 1,
    broad = look.outfit === "suit" || look.helmet ? 1.16 : 1;
  root.rotation.y = turn;
  root.scale.setScalar(s);
  const hips = kit.group(root, [0, 0.9, 0]),
    torso = kit.group(hips),
    neck = kit.group(torso, [0, 0.55, 0]),
    head = kit.group(neck, [0, 0.13, 0.012]);
  const rings: Ring[] = [
    [-0.05, 0.13 * broad, 0.1],
    [0.02, 0.155 * broad, 0.112],
    [0.16, 0.122 * broad, 0.09],
    [0.3, 0.142 * broad, 0.106, 0.012],
    [0.42, 0.168 * broad, 0.098, 0.004],
    [0.5, 0.15 * broad, 0.076, -0.004],
    [0.545, 0.07, 0.058, -0.004],
    [0.56, 0.045, 0.045],
  ];
  const wide = (k: number): Ring[] =>
    rings.map(([y, a, b, z = 0]) => [y, a * k, b * k, z]);
  if (look.outfit === "gown" || look.outfit === "coat") {
    const hem = look.outfit === "gown" ? -0.44 : -0.5;
    kit.put(
      loft(
        [
          [hem, 0.215, 0.17, 0.01],
          [hem + 0.02, 0.21, 0.165, 0.01],
          [-0.2, 0.185, 0.14],
          ...wide(1.1).slice(1),
        ],
        26,
      ),
      m.body,
      undefined,
      undefined,
      undefined,
      torso,
    );
  } else
    kit.put(
      loft(wide(look.outfit === "armor" ? 1.14 : 1), 26),
      m.body,
      undefined,
      undefined,
      undefined,
      torso,
    );
  // Pescoço e cabeça.
  kit.put(
    loft([
      [-0.04, 0.05, 0.05],
      [0.02, 0.043, 0.046],
      [0.09, 0.042, 0.048, 0.006],
    ]),
    look.outfit === "coat" || look.outfit === "suit"
      ? kit.mat(0x101216)
      : m.skin,
    undefined,
    undefined,
    undefined,
    neck,
  );
  if (!look.helmet)
    kit.put(m.skull, m.face, undefined, undefined, undefined, head);
  if (m.wig) kit.put(m.wig, m.hair, undefined, undefined, undefined, head);
  if (look.tail) {
    kit.put(
      kit.ball,
      m.hair,
      [0, 0.02, -0.12],
      [0.03, 0.03, 0.03],
      undefined,
      head,
    );
    kit.pipe(
      m.hair,
      [
        [0, 0.02, -0.12],
        [0, 0.01, -0.19],
        [0.01, -0.1, -0.21],
        [0.02, -0.22, -0.18],
      ],
      0.027,
      head,
    );
  }
  if (look.glasses) {
    const wire = kit.mat(0x9a9484);
    for (const x of [-0.031, 0.031])
      kit.put(
        new T.TorusGeometry(0.023, 0.0016, 6, 22),
        wire,
        [x, 0.01, 0.1],
        undefined,
        undefined,
        head,
      );
    kit.box(wire, [0, 0.014, 0.104], [0.018, 0.002, 0.002], undefined, head);
  }
  if (look.helmet) {
    const shell = kit.mat(0x1b1f22),
      visor = kit.glow(look.glow ? 0xff2a18 : 0x0a0c0d);
    kit.put(
      kit.ball,
      shell,
      [0, 0.03, -0.006],
      [0.103, 0.118, 0.124],
      undefined,
      head,
    );
    kit.box(shell, [0, -0.052, 0.062], [0.11, 0.07, 0.08], undefined, head);
    kit.box(visor, [0, 0.008, 0.112], [0.12, 0.026, 0.02], undefined, head);
  }
  if (look.outfit === "armor") {
    const plate = kit.mat(0x33383f);
    for (const x of [-1, 1])
      kit.put(
        kit.ball,
        plate,
        [x * 0.19, 0.445, 0],
        [0.07, 0.064, 0.076],
        undefined,
        torso,
      );
    kit.put(
      new T.TorusGeometry(0.068, 0.022, 8, 20).rotateX(Math.PI / 2),
      plate,
      [0, 0.555, 0],
      undefined,
      undefined,
      torso,
    );
  }

  // Braços: ombro na origem, ao longo de -Y.
  const bare = look.outfit === "gown" || look.outfit === "soul",
    sleeve = bare ? m.skin : m.limb,
    k = look.outfit === "coat" ? 1.2 : look.outfit === "suit" ? 1.15 : 1;
  const gloved = look.outfit === "armor";
  const arms = [-1, 1].map((x) => {
    const upper = kit.group(torso, [x * 0.16 * broad, 0.455, 0]),
      fore = kit.group(upper, [0, -0.27, 0]),
      hand = kit.group(fore, [0, -0.245, 0]);
    upper.rotation.order = "YXZ";
    kit.put(
      loft(
        [
          [0.042, 0.01, 0.01],
          [0.03, 0.028 * k, 0.03 * k],
          [-0.02, 0.044 * k, 0.046 * k],
          [-0.16, 0.041 * k, 0.043 * k],
          [-0.29, 0.036 * k, 0.037 * k],
        ],
        14,
      ),
      bare && look.outfit === "soul" ? m.skin : bare ? m.limb : sleeve,
      undefined,
      undefined,
      undefined,
      upper,
    );
    kit.put(
      loft(
        [
          [0.03, 0.03 * k, 0.03 * k],
          [-0.02, 0.038 * k, 0.038 * k],
          [-0.14, 0.033 * k, 0.034 * k],
          [-0.24, 0.024 * k * k, 0.027 * k * k],
        ],
        14,
      ),
      sleeve,
      undefined,
      undefined,
      undefined,
      fore,
    );
    if (look.outfit === "armor")
      kit.box(
        kit.mat(0x33383f),
        [x * 0.012, -0.12, 0.03],
        [0.06, 0.16, 0.03],
        undefined,
        fore,
      );
    const palm = kit.arm({
      skin: look.outfit === "soul" ? m.skin : undefined,
      tone: look.skin,
      glove: gloved ? "half" : undefined,
      bare: true,
    });
    palm.curl(look.outfit === "soul" || look.open ? 0.12 : 0.42);
    palm.root.removeFromParent();
    palm.root.rotation.set(-Math.PI / 2, 0, (-x * Math.PI) / 2);
    palm.root.scale.set(x * 0.94, 0.94, 0.94);
    hand.add(palm.root);
    bake(hand);
    return { upper, fore, hand };
  });
  const gownLegs = look.outfit === "gown" || look.outfit === "soul",
    legMat = gownLegs
      ? m.skin
      : look.outfit === "coat"
        ? kit.mat(0x1d2129)
        : m.limb,
    shoe = kit.mat(gownLegs ? (look.skin ?? 0xb98f7a) : 0x100f10);
  const legs = [-1, 1].map((x) => {
    const thigh = kit.group(hips, [x * 0.085, -0.02, 0]),
      shin = kit.group(thigh, [0, -0.42, 0]),
      w = look.outfit === "armor" || look.outfit === "suit" ? 1.12 : 1;
    kit.put(
      loft(
        [
          [0.06, 0.07 * w, 0.075 * w],
          [-0.05, 0.079 * w, 0.085 * w],
          [-0.24, 0.063 * w, 0.067 * w],
          [-0.44, 0.048 * w, 0.05 * w],
        ],
        16,
      ),
      legMat,
      undefined,
      undefined,
      undefined,
      thigh,
    );
    kit.put(
      loft(
        [
          [0.03, 0.045 * w, 0.046 * w],
          [-0.1, 0.05 * w, 0.054 * w, -0.008],
          [-0.26, 0.039 * w, 0.042 * w, -0.004],
          [-0.42, 0.031 * w * w, 0.034 * w * w],
        ],
        16,
      ),
      legMat,
      undefined,
      undefined,
      undefined,
      shin,
    );
    if (look.outfit === "armor") {
      kit.box(
        kit.mat(0x33383f),
        [0, 0.0, 0.052],
        [0.085, 0.1, 0.03],
        undefined,
        shin,
      );
      kit.rod(shoe, [0, -0.35, 0], 0.052, 0.16, undefined, shin);
    }
    kit.put(
      kit.ball,
      shoe,
      [0, -0.44, 0.05],
      [0.045, 0.036, 0.115],
      undefined,
      shin,
    );
    return { thigh, shin };
  });
  return {
    root,
    hips,
    torso,
    neck,
    head,
    arms,
    legs,
    /** Braço 0 (lado -X) ou 1: levantar para a frente, abrir, dobrar, cruzar. */
    reach(i: number, up: number, out = 0.08, bend = 0.15, twist = 0) {
      const { upper, fore } = arms[i],
        side = i ? 1 : -1;
      upper.rotation.set(-up, -side * twist, side * out);
      fore.rotation.x = -bend;
    },
    /** Passada, em radianos do ciclo; `k` é a amplitude. */
    walk(phase: number, k = 1) {
      legs.forEach(({ thigh, shin }, i) => {
        const w = Math.sin(phase + i * Math.PI);
        thigh.rotation.x = -w * 0.5 * k;
        shin.rotation.x =
          Math.max(0, Math.cos(phase + i * Math.PI)) * 0.8 * k + 0.04;
      });
      hips.position.y = 0.9 + Math.abs(Math.cos(phase)) * 0.02 * k;
    },
    sit() {
      if (look.outfit === "gown") {
        // O vestido cobre o colo e cai dos joelhos.
        kit.box(m.body, [0, 0.045, 0.2], [0.33, 0.1, 0.44], undefined, hips);
        kit.put(
          kit.round,
          m.body,
          [0, 0.03, 0.42],
          [0.068, 0.34, 0.075],
          [0, 0, Math.PI / 2],
          hips,
        );
        kit.box(
          m.body,
          [0, -0.13, 0.455],
          [0.35, 0.3, 0.075],
          [-0.05, 0, 0],
          hips,
        );
      }
      for (const { thigh, shin } of legs) {
        thigh.rotation.x = -1.5;
        shin.rotation.x = 1.45;
      }
      hips.position.y = 0.52;
    },
  };
}

// ---------------------------------------------------------------- Braço
export interface ArmLook {
  /** Material pronto ou tom de pele. */
  skin?: T.Material;
  tone?: number;
  /** Luva sem dedos ou inteira. */
  glove?: "half" | "full";
  gloveColor?: number;
  /** Manga: material, começo (metros atrás do punho) e folga. */
  sleeve?: { mat: T.Material; from: number; wide?: number };
  /** Articulações de metal dourado (Cael). */
  metal?: boolean;
  right?: boolean;
  /** Só a mão, sem antebraço. */
  bare?: boolean;
}
export type Arm = ReturnType<typeof buildArm>;
function buildArm(kit: Kit, look: ArmLook) {
  const root = kit.group(),
    side = kit.group(root);
  root.rotation.order = "YXZ";
  // As peças são da mão esquerda (polegar em +X); a direita é o espelho.
  if (look.right) side.scale.x = -1;
  const skin = look.skin ?? kit.skinMat(look.tone ?? 0xb98f7a),
    hide = look.glove ? kit.mat(look.gloveColor ?? 0x1b1817) : skin,
    joint = look.metal ? kit.mat(0x2a2118) : skin,
    nail =
      look.glove === "full" || look.metal || look.skin
        ? undefined
        : kit.mat(0xc9a08e);
  const put = (geo: T.BufferGeometry, m: T.Material, p: T.Object3D, at?: Vec) =>
    kit.put(geo, m, at, undefined, undefined, p);
  const lie = (rings: Ring[], n = 16) => loft(rings, n).rotateX(-Math.PI / 2);
  // Palma: achatada, mais larga nos nós dos dedos.
  put(
    lie(
      [
        [-0.012, 0.024, 0.02],
        [0.015, 0.03, 0.021],
        [0.045, 0.037, 0.0205],
        [0.08, 0.041, 0.0175],
        [0.1, 0.036, 0.012],
        [0.106, 0.02, 0.005],
      ],
      20,
    ),
    hide,
    side,
  );
  put(kit.ball, hide, side, [0.022, -0.009, -0.04]).scale.set(
    0.017,
    0.014,
    0.031,
  );
  const fingers = [
    [0.03, 0.0088, 0.043, 0.026, 0.021],
    [0.0105, 0.0092, 0.047, 0.03, 0.022],
    [-0.0095, 0.0088, 0.044, 0.028, 0.021],
    [-0.0285, 0.0076, 0.034, 0.021, 0.019],
  ].map(([x, r, ...bones], n) => {
    let p: T.Object3D = side,
      z = -0.09 + (n === 3 ? 0.01 : 0);
    const chain = bones.map((len, i) => {
      const g = kit.group(p, [i ? 0 : x, i ? 0 : 0.001, z]);
      if (!i) g.rotation.y = (1 - n) * 0.045;
      const w = r * (1 - i * 0.09),
        covered = look.glove === "full" || (look.glove === "half" && !i);
      put(
        lie(
          [
            [-w, 0.001, 0.001],
            [-w * 0.6, w * 0.86, w * 0.86],
            [0.002, w * 1.07, w * 1.07],
            [len * 0.5, w * 0.93, w * 0.93],
            [len, w * 0.98, w * 0.95],
            [len + w * 0.55, w * 0.7, w * 0.66],
            [len + w * 0.92, 0.001, 0.001],
          ],
          12,
        ),
        covered ? hide : skin,
        g,
      ).scale.setScalar(covered && look.glove === "half" ? 1.14 : 1);
      if (look.metal) put(kit.ball, joint, g).scale.setScalar(w * 1.14);
      if (nail && i === 2)
        put(kit.ball, nail, g, [0, w * 0.72, -len * 0.82]).scale.set(
          w * 0.62,
          w * 0.22,
          w * 0.86,
        );
      p = g;
      z = -len;
      return g;
    });
    return chain;
  });
  const thumb = kit.group(side, [0.027, -0.006, -0.026]);
  thumb.rotation.order = "YXZ";
  const tip = kit.group(thumb, [0, 0, -0.045]);
  for (const [g, len, w, cover] of [
    [thumb, 0.045, 0.0118, look.glove],
    [tip, 0.028, 0.0102, look.glove === "full" ? "full" : undefined],
  ] as const)
    put(
      lie(
        [
          [-w, 0.001, 0.001],
          [-w * 0.5, w * 0.9, w * 0.9],
          [len * 0.4, w, w],
          [len, w * 0.94, w * 0.9],
          [len + w * 0.9, 0.001, 0.001],
        ],
        12,
      ),
      cover ? hide : skin,
      g,
    );
  if (nail)
    put(kit.ball, nail, tip, [0, 0.0072, -0.024]).scale.set(
      0.0066,
      0.0024,
      0.009,
    );
  if (!look.bare) {
    put(
      lie([
        [-0.95, 0.056, 0.053],
        [-0.5, 0.05, 0.047],
        [-0.28, 0.046, 0.042],
        [-0.12, 0.034, 0.029],
        [-0.03, 0.026, 0.021],
        [0.012, 0.0255, 0.0195],
      ]),
      skin,
      side,
    );
    if (look.glove)
      put(
        lie([
          [-0.075, 0.034, 0.028],
          [-0.06, 0.036, 0.03],
          [-0.02, 0.0305, 0.0245],
          [0.02, 0.031, 0.0225],
        ]),
        hide,
        side,
      );
    if (look.sleeve) {
      const { mat, from, wide = 1 } = look.sleeve;
      put(
        lie(
          [
            [-1.05, 0.084 * wide, 0.08 * wide],
            [-0.62, 0.072 * wide, 0.068 * wide],
            [-from - 0.12, 0.058 * wide, 0.054 * wide],
            [-from - 0.012, 0.05 * wide, 0.046 * wide],
            [-from, 0.046 * wide, 0.042 * wide],
            [-from - 0.01, 0.036 * wide, 0.032 * wide],
          ],
          22,
        ),
        mat,
        side,
      );
    }
  }
  return {
    root,
    /** 0 aberta, 1 punho. `index` dobra só o indicador; `thumbs`, o polegar. */
    curl(amount: number, index = amount, thumbs = amount) {
      fingers.forEach((chain, n) => {
        const k = n ? amount : index;
        chain.forEach(
          (g, i) => (g.rotation.x = -k * [1.35, 1.75, 1.15][i] - 0.05),
        );
      });
      thumb.rotation.set(-0.25 - 0.35 * thumbs, -0.75 + 0.5 * thumbs, 0);
      tip.rotation.set(-0.1 - 0.25 * thumbs, 0.1 + 0.75 * thumbs, 0);
    },
    place(at: Vec, pitch = 0, yaw = 0, roll = 0) {
      root.position.set(...at);
      root.rotation.set(pitch, yaw, roll);
    },
  };
}
