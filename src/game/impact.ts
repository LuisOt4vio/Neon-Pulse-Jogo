import * as T from "three";

/**
 * Marretada no piso: placa afundada e rachada que fica, lascas que voam na
 * direção de quem estava na frente, faíscas e uma nuvem baixa de poeira.
 * Tudo sai do tempo desde a pancada: pausar ou pular não deixa sobras.
 */
const CHIPS = 26,
  SPARKS = 30,
  PUFFS = 7,
  G = 9.8;
/** Ruído fixo por índice, 0–1. */
const noise = (i: number, k: number) =>
  Math.abs(Math.sin(i * 12.9898 + k * 78.233) * 43758.5453) % 1;

function canvas(size: number, draw: (p: CanvasRenderingContext2D) => void) {
  const c = document.createElement("canvas");
  c.width = c.height = size;
  draw(c.getContext("2d")!);
  const tex = new T.CanvasTexture(c);
  tex.colorSpace = T.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}
/** Amassado escuro no meio e rachaduras que se dividem para fora. */
const scar = () =>
  canvas(512, (p) => {
    const g = p.createRadialGradient(256, 256, 10, 256, 256, 120);
    g.addColorStop(0, "rgba(3,3,4,0.96)");
    g.addColorStop(0.55, "rgba(6,6,8,0.8)");
    g.addColorStop(1, "rgba(8,8,10,0)");
    p.fillStyle = g;
    p.fillRect(0, 0, 512, 512);
    p.lineCap = "round";
    const crack = (
      x: number,
      y: number,
      way: number,
      wide: number,
      n: number,
      id: number,
    ) => {
      for (let i = 0; i < n; i++) {
        way += (noise(id + i, 1) - 0.5) * 0.7;
        const len = 10 + noise(id + i, 2) * 20,
          nx = x + Math.cos(way) * len,
          ny = y + Math.sin(way) * len,
          thin = wide * (1 - i / n) + 0.6;
        p.strokeStyle = "rgba(2,2,3,0.95)";
        p.lineWidth = thin;
        p.beginPath();
        p.moveTo(x, y);
        p.lineTo(nx, ny);
        p.stroke();
        if (wide > 3 && noise(id + i, 3) > 0.74)
          crack(
            nx,
            ny,
            way + (noise(id + i, 4) > 0.5 ? 0.8 : -0.8),
            wide * 0.5,
            4,
            id * 7 + i,
          );
        x = nx;
        y = ny;
      }
    };
    for (let i = 0; i < 11; i++) {
      const way = (i / 11) * Math.PI * 2 + noise(i, 5) * 0.4;
      crack(
        256 + Math.cos(way) * 46,
        256 + Math.sin(way) * 46,
        way,
        6 + noise(i, 6) * 4,
        7 + Math.floor(noise(i, 7) * 5),
        i * 31 + 5,
      );
    }
  });
const smoke = () =>
  canvas(128, (p) => {
    for (let i = 0; i < 26; i++) {
      const a = noise(i, 8) * 7,
        d = noise(i, 9) * 30,
        x = 64 + Math.cos(a) * d,
        y = 64 + Math.sin(a) * d,
        r = 14 + noise(i, 10) * 20,
        g = p.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, "rgba(255,255,255,0.13)");
      g.addColorStop(1, "rgba(255,255,255,0)");
      p.fillStyle = g;
      p.fillRect(0, 0, 128, 128);
    }
  });

export function impact(own: <V extends { dispose(): void }>(v: V) => V) {
  const root = new T.Group();
  const mark = new T.Mesh(
    own(new T.PlaneGeometry(2.5, 2.5).rotateX(-Math.PI / 2)),
    own(
      new T.MeshLambertMaterial({
        map: own(scar()),
        transparent: true,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -4,
        polygonOffsetUnits: -4,
      }),
    ),
  );
  mark.position.y = 0.022;
  const swarm = (geo: T.BufferGeometry, m: T.Material, n: number) => {
    const mesh = own(new T.InstancedMesh(own(geo), own(m), n));
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
    // Sempre desenhado (com escala zero): os materiais compilam no escuro do
    // começo, e não no quadro da pancada.
    mesh.frustumCulled = false;
    root.add(mesh);
    return mesh;
  };
  const chips = swarm(
      new T.DodecahedronGeometry(1, 0),
      new T.MeshLambertMaterial({ color: 0x2a2d31, emissive: 0x040506 }),
      CHIPS,
    ),
    sparks = swarm(
      new T.BoxGeometry(0.007, 0.007, 1),
      new T.MeshBasicMaterial({ color: 0xffa04a }),
      SPARKS,
    );
  const haze = own(smoke());
  const puffs = Array.from({ length: PUFFS }, () => {
    const s = new T.Sprite(
      own(
        new T.SpriteMaterial({
          map: haze,
          color: 0x5a544b,
          transparent: true,
          opacity: 0,
          depthWrite: false,
        }),
      ),
    );
    s.frustumCulled = false;
    root.add(s);
    return s;
  });
  mark.frustumCulled = false;
  root.add(mark);

  const o = new T.Object3D(),
    way = new T.Vector3(),
    ahead = new T.Vector3(0, 0, 1);
  let last = NaN;
  return {
    root,
    /** `t`: segundos desde a pancada; negativo, o piso está inteiro. */
    pose(t: number) {
      // Assentou: nada mais se mexe.
      const now = Math.min(t, 6);
      if (now === last || (now < 0 && last < 0)) return;
      last = now;
      mark.scale.setScalar(now < 0 ? 0 : 1);
      for (let i = 0; i < CHIPS; i++) {
        const size = 0.012 + 0.036 * noise(i, 11) ** 2,
          a = (noise(i, 12) - 0.5) * 3.6,
          out = 1 + 2.4 * noise(i, 13),
          up = 1.4 + 2.6 * noise(i, 14),
          land = (2 * up) / G,
          k = Math.max(0, Math.min(now, land)),
          // Rola um pouco depois de cair.
          slide = 0.12 * out * (1 - Math.exp(-Math.max(0, now - land) * 6)),
          far = 0.12 + out * k + slide;
        o.position.set(
          Math.sin(a) * far,
          Math.max(size * 0.4, up * k - (G * k * k) / 2),
          -Math.cos(a) * far,
        );
        o.rotation.set(k * 9 * noise(i, 15), k * 7, k * 11 * noise(i, 16));
        if (now < 0) o.scale.setScalar(0);
        else o.scale.set(size, size * 0.42, size * (0.5 + noise(i, 24)));
        o.updateMatrix();
        chips.setMatrixAt(i, o.matrix);
      }
      chips.instanceMatrix.needsUpdate = true;
      for (let i = 0; i < SPARKS; i++) {
        const life = 0.18 + 0.38 * noise(i, 17),
          a = noise(i, 18) * Math.PI * 2,
          out = 2 + 5 * noise(i, 19),
          up = 1 + 3.6 * noise(i, 20),
          on = now >= 0 && now < life,
          fade = on ? 1 - now / life : 0;
        o.position.set(
          Math.sin(a) * (0.1 + out * now),
          Math.max(0.02, 0.05 + up * now - (G * now * now) / 2),
          Math.cos(a) * (0.1 + out * now),
        );
        way.set(Math.sin(a) * out, up - G * now, Math.cos(a) * out).normalize();
        o.quaternion.setFromUnitVectors(ahead, way);
        o.scale.set(fade, fade, on ? 0.05 + 0.13 * fade : 0);
        o.updateMatrix();
        sparks.setMatrixAt(i, o.matrix);
      }
      sparks.instanceMatrix.needsUpdate = true;
      puffs.forEach((s, i) => {
        const a = (i / PUFFS) * Math.PI * 2 + noise(i, 21),
          grow = 1 - Math.exp(-Math.max(0, now) * 3.2),
          far = 0.2 + (0.5 + 0.5 * noise(i, 22)) * grow;
        s.position.set(
          Math.sin(a) * far,
          0.16 + 0.34 * grow * noise(i, 23),
          Math.cos(a) * far,
        );
        s.scale.setScalar(0.3 + 1.15 * grow);
        s.material.rotation = a + now * 0.2;
        s.material.opacity =
          now < 0 ? 0 : 0.34 * Math.min(1, now * 18) * Math.exp(-now * 1.5);
      });
    },
  };
}
export type Impact = ReturnType<typeof impact>;
