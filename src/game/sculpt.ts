import * as T from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

// Escultura em barro digital. O corpo é descrito por volumes simples (cones
// arredondados e elipsoides) presos a ossos; aqui eles são fundidos numa pele
// contínua, sem emendas, e cada vértice recebe cor, sombra de dobra e o peso
// dos ossos que o puxam. Uma criatura inteira vira uma única malha.

export type V3 = readonly [number, number, number];
/** Ponto com raio: x, y, z, r. */
export type Bead = readonly [number, number, number, number];
export type Tone = {
  color: number;
  /** -2 carne, -1 metal, 0 luz fixa, 1–7 canais que piscam. */
  channel?: number;
  /** Metalness e rugosidade (só para metal). */
  finish?: readonly [number, number];
};

type Shape = {
  round: boolean;
  cut: boolean;
  bone: number;
  tone: number;
  k: number;
  /** Pedaços do mesmo fio de contas. */
  chain: number;
  // cone: ax ay az ra bx by bz rb · elipsoide: cx cy cz rx ry rz
  n: Float64Array;
  /** Rotação inversa do elipsoide, se houver. */
  turn?: Float64Array;
};
type Stain = { at: V3; r: number; tone: number; amount: number };

function hash3(x: number, y: number, z: number) {
  let h =
    Math.imul(x, 0x27d4eb2d) ^
    Math.imul(y, 0x165667b1) ^
    Math.imul(z, 0x9e3779b1);
  h = Math.imul(h ^ (h >>> 15), 0x85ebca6b);
  h ^= h >>> 13;
  return (h >>> 0) / 4294967296;
}
/** Ruído de valor suave, 0–1. */
export function noise(x: number, y: number, z: number) {
  const ix = Math.floor(x),
    iy = Math.floor(y),
    iz = Math.floor(z);
  let u = x - ix,
    v = y - iy,
    w = z - iz;
  u *= u * (3 - 2 * u);
  v *= v * (3 - 2 * v);
  w *= w * (3 - 2 * w);
  const row = (j: number, k: number) => {
    const a = hash3(ix, iy + j, iz + k);
    return a + (hash3(ix + 1, iy + j, iz + k) - a) * u;
  };
  const a = row(0, 0),
    b = row(0, 1);
  const c = a + (row(1, 0) - a) * v;
  return c + (b + (row(1, 1) - b) * v - c) * w;
}

const EDGE = [
  [0, 1],
  [2, 3],
  [4, 5],
  [6, 7],
  [0, 2],
  [1, 3],
  [4, 6],
  [5, 7],
  [0, 4],
  [1, 5],
  [2, 6],
  [3, 7],
];
const BLOCK = 4,
  FAR = 9;

export class Clay {
  private shapes: Shape[] = [];
  private stains: Stain[] = [];
  private tones: Tone[] = [];
  private solids: T.BufferGeometry[] = [];
  private origins: V3[];
  private readonly even: boolean;
  private chain = 0;
  /**
   * `origins`: posição de cada osso na pose de montagem. `even`: os pedaços de um
   * mesmo fio não incham na emenda, e o osso sai liso em vez de em gomos.
   */
  constructor(origins: V3[], even = false) {
    this.origins = origins;
    this.even = even;
  }

  private tone(t: Tone) {
    let i = this.tones.findIndex(
      (o) => o.color === t.color && o.channel === t.channel,
    );
    if (i < 0) i = this.tones.push(t) - 1;
    return i;
  }
  /** Fio de contas ligadas: membros, dedos, tendões, tripas, sulcos. */
  limb(
    bone: number,
    beads: Bead[],
    tone: Tone,
    { k = 0.05, cut = false, smooth = 0 } = {},
  ) {
    const o = this.origins[bone],
      t = this.tone(tone);
    let line = beads;
    if (smooth) {
      const curve = (axis: number, i: number, f: number) => {
        const at = (j: number) =>
          beads[Math.max(0, Math.min(beads.length - 1, j))][axis];
        const [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
        return (
          b +
          0.5 *
            f *
            (c -
              a +
              f * (2 * a - 5 * b + 4 * c - d + f * (3 * (b - c) + d - a)))
        );
      };
      line = [];
      for (let i = 0; i < beads.length - 1; i++)
        for (let j = 0; j < smooth; j++)
          line.push(
            [0, 1, 2, 3].map((n) => curve(n, i, j / smooth)) as unknown as Bead,
          );
      line.push(beads[beads.length - 1]);
    }
    this.chain++;
    for (let i = 0; i < line.length - 1; i++) {
      const a = line[i],
        b = line[i + 1];
      this.shapes.push({
        round: false,
        cut,
        bone,
        tone: t,
        k,
        chain: this.chain,
        n: new Float64Array([
          a[0] + o[0],
          a[1] + o[1],
          a[2] + o[2],
          Math.max(0.002, a[3]),
          b[0] + o[0],
          b[1] + o[1],
          b[2] + o[2],
          Math.max(0.002, b[3]),
        ]),
      });
    }
    return this;
  }
  /** Massa arredondada; `turn` em radianos (XYZ). */
  mass(
    bone: number,
    at: V3,
    size: V3,
    tone: Tone,
    {
      k = 0.06,
      cut = false,
      turn,
    }: { k?: number; cut?: boolean; turn?: V3 } = {},
  ) {
    const o = this.origins[bone];
    let m: Float64Array | undefined;
    if (turn) {
      const e = new T.Matrix4()
        .makeRotationFromEuler(new T.Euler(...turn))
        .transpose().elements;
      m = new Float64Array([
        e[0],
        e[4],
        e[8],
        e[1],
        e[5],
        e[9],
        e[2],
        e[6],
        e[10],
      ]);
    }
    this.shapes.push({
      round: true,
      cut,
      bone,
      tone: this.tone(tone),
      k,
      chain: ++this.chain,
      n: new Float64Array([at[0] + o[0], at[1] + o[1], at[2] + o[2], ...size]),
      turn: m,
    });
    return this;
  }
  /** Mancha: só cor, com borda irregular (ferida, sangue, necrose). */
  stain(bone: number, at: V3, r: number, tone: Tone, amount = 1) {
    const o = this.origins[bone];
    this.stains.push({
      at: [at[0] + o[0], at[1] + o[1], at[2] + o[2]],
      r,
      tone: this.tone(tone),
      amount,
    });
    return this;
  }

  /**
   * Onde a reta de `from` a `to` encosta no que já foi esculpido e ainda não foi
   * assado: para colar pontos, remendos e pregos na pele. Tudo no espaço do osso.
   */
  touch(bone: number, from: V3, to: V3): V3 {
    const o = this.origins[bone],
      at = (k: number): [number, number, number] => [
        from[0] + (to[0] - from[0]) * k,
        from[1] + (to[1] - from[1]) * k,
        from[2] + (to[2] - from[2]) * k,
      ],
      inside = (k: number) => {
        const [x, y, z] = at(k);
        return this.field(this.shapes, x + o[0], y + o[1], z + o[2]) < 0;
      };
    for (let i = 1; i <= 48; i++) {
      if (!inside(i / 48)) continue;
      let a = (i - 1) / 48,
        b = i / 48;
      for (let n = 0; n < 7; n++) {
        const m = (a + b) / 2;
        if (inside(m)) b = m;
        else a = m;
      }
      return at(b);
    }
    return to;
  }

  private distance(s: Shape, x: number, y: number, z: number) {
    const n = s.n;
    if (!s.round) {
      const bx = n[4] - n[0],
        by = n[5] - n[1],
        bz = n[6] - n[2],
        px = x - n[0],
        py = y - n[1],
        pz = z - n[2];
      const l = bx * bx + by * by + bz * bz;
      let t = l > 0 ? (px * bx + py * by + pz * bz) / l : 0;
      t = t < 0 ? 0 : t > 1 ? 1 : t;
      const dx = px - bx * t,
        dy = py - by * t,
        dz = pz - bz * t;
      return (
        Math.sqrt(dx * dx + dy * dy + dz * dz) - (n[3] + (n[7] - n[3]) * t)
      );
    }
    let px = x - n[0],
      py = y - n[1],
      pz = z - n[2];
    const m = s.turn;
    if (m) {
      const a = m[0] * px + m[1] * py + m[2] * pz,
        b = m[3] * px + m[4] * py + m[5] * pz;
      pz = m[6] * px + m[7] * py + m[8] * pz;
      px = a;
      py = b;
    }
    const ax = px / n[3],
      ay = py / n[4],
      az = pz / n[5];
    const a = Math.sqrt(ax * ax + ay * ay + az * az),
      gx = ax / n[3],
      gy = ay / n[4],
      gz = az / n[5];
    const b = Math.sqrt(gx * gx + gy * gy + gz * gz);
    return b < 1e-9 ? -Math.min(n[3], n[4], n[5]) : (a * (a - 1)) / b;
  }
  private field(list: Shape[], x: number, y: number, z: number) {
    let d = FAR;
    for (let i = 0; i < list.length; i++) {
      const s = list[i],
        k = s.k;
      let e = this.distance(s, x, y, z);
      if (this.even)
        while (i + 1 < list.length && list[i + 1].chain === s.chain)
          e = Math.min(e, this.distance(list[++i], x, y, z));
      if (s.cut) {
        e = -e;
        const h = Math.max(k - Math.abs(d - e), 0) / k;
        d = Math.max(d, e) + h * h * k * 0.25;
      } else {
        const h = Math.max(k - Math.abs(d - e), 0) / k;
        d = Math.min(d, e) - h * h * k * 0.25;
      }
    }
    return d;
  }

  /**
   * Funde tudo o que foi esculpido até aqui e zera a lista. `cell` é o
   * tamanho do detalhe em metros; `rough` o relevo irregular da superfície.
   */
  bake(cell: number, rough = 0.006, freq = 9, soft = 0.05) {
    const { shapes, stains } = this,
      B = BLOCK;
    const lo = [Infinity, Infinity, Infinity],
      hi = [-Infinity, -Infinity, -Infinity];
    for (const { cut, round, n } of shapes) {
      if (cut) continue;
      const reach = round ? Math.max(n[3], n[4], n[5]) : 0;
      for (let i = 0; i < 3; i++) {
        lo[i] = Math.min(
          lo[i],
          round ? n[i] - reach : Math.min(n[i] - n[3], n[4 + i] - n[7]),
        );
        hi[i] = Math.max(
          hi[i],
          round ? n[i] + reach : Math.max(n[i] + n[3], n[4 + i] + n[7]),
        );
      }
    }
    const dim = lo.map((v, i) => {
      lo[i] = v - cell * 2.37;
      return (Math.ceil((hi[i] + cell * 3 - lo[i]) / cell / B) + 1) * B;
    });
    const [nx, ny, nz] = dim,
      bx = nx / B,
      by = ny / B,
      bz = nz / B;
    const grid = new Float32Array(nx * ny * nz).fill(1),
      lists: (Shape[] | undefined)[] = new Array(bx * by * bz);
    const half = (cell * (B + 1) * Math.sqrt(3)) / 2;
    // Só os blocos cortados pela superfície são amostrados a fundo.
    // Uma peneira grossa (4 blocos por lado) já descarta quase tudo.
    const G = 4,
      gx = Math.ceil(bx / G),
      gy = Math.ceil(by / G),
      gz = Math.ceil(bz / G),
      wide = (cell * (B * G + 1) * Math.sqrt(3)) / 2,
      coarse: Shape[][] = [];
    for (let k = 0; k < gz; k++)
      for (let j = 0; j < gy; j++)
        for (let i = 0; i < gx; i++) {
          const c = (B * G * cell) / 2,
            x = lo[0] + i * B * G * cell + c,
            y = lo[1] + j * B * G * cell + c,
            z = lo[2] + k * B * G * cell + c;
          coarse.push(
            shapes.filter(
              (s) => this.distance(s, x, y, z) < wide * 1.35 + s.k + 0.03,
            ),
          );
        }
    for (let k = 0; k < bz; k++)
      for (let j = 0; j < by; j++)
        for (let i = 0; i < bx; i++) {
          const x0 = lo[0] + i * B * cell,
            y0 = lo[1] + j * B * cell,
            z0 = lo[2] + k * B * cell,
            c = ((B - 1) * cell) / 2;
          const pool = coarse[(i >> 2) + gx * ((j >> 2) + gy * (k >> 2))];
          const near: Shape[] = [];
          let solid = false;
          for (const s of pool) {
            const e = this.distance(s, x0 + c, y0 + c, z0 + c);
            if (e < half * 1.35 + s.k + 0.03) {
              near.push(s);
              if (!s.cut) solid = true;
            }
          }
          if (!solid) continue;
          const mid = this.field(near, x0 + c, y0 + c, z0 + c),
            skip = Math.abs(mid) > half * 1.6;
          if (!skip) lists[i + bx * (j + by * k)] = near;
          for (let c3 = 0; c3 < B; c3++)
            for (let c2 = 0; c2 < B; c2++) {
              let at = i * B + nx * (j * B + c2 + ny * (k * B + c3));
              for (let c1 = 0; c1 < B; c1++, at++)
                grid[at] = skip
                  ? mid
                  : this.field(
                      near,
                      x0 + c1 * cell,
                      y0 + c2 * cell,
                      z0 + c3 * cell,
                    );
            }
        }
    const vertex = new Int32Array(nx * ny * nz).fill(-1),
      pos: number[] = [],
      home: Shape[][] = [],
      index: number[] = [],
      v = new Float64Array(8),
      jump = [1, nx, nx * ny],
      corner = Array.from(
        { length: 8 },
        (_, c) => (c & 1) + (c & 2 ? nx : 0) + (c & 4 ? jump[2] : 0),
      );
    // Percorre só os blocos da superfície (e a camada vizinha de cada um).
    const sweep = (
      from: number,
      visit: (
        at: number,
        i: number,
        j: number,
        k: number,
        near: Shape[],
      ) => void,
    ) => {
      for (let n = 0; n < lists.length; n++) {
        const near = lists[n];
        if (!near) continue;
        const i0 = (n % bx) * B,
          j0 = (Math.floor(n / bx) % by) * B,
          k0 = Math.floor(n / bx / by) * B;
        for (let k = Math.max(from, k0); k < Math.min(k0 + B, nz - 1); k++)
          for (let j = Math.max(from, j0); j < Math.min(j0 + B, ny - 1); j++) {
            const row = nx * (j + ny * k);
            for (let i = Math.max(from, i0); i < Math.min(i0 + B, nx - 1); i++)
              visit(row + i, i, j, k, near);
          }
      }
    };
    sweep(0, (at, i, j, k, near) => {
      let inside = 0;
      for (let c = 0; c < 8; c++)
        if ((v[c] = grid[at + corner[c]]) < 0) inside++;
      if (!inside || inside === 8) return;
      let x = 0,
        y = 0,
        z = 0,
        n = 0;
      for (let e = 0; e < 12; e++) {
        const a = EDGE[e][0],
          b = EDGE[e][1];
        if (v[a] < 0 === v[b] < 0) continue;
        const t = v[a] / (v[a] - v[b]);
        x += (a & 1) + ((b & 1) - (a & 1)) * t;
        y += ((a >> 1) & 1) + (((b >> 1) & 1) - ((a >> 1) & 1)) * t;
        z += (a >> 2) + ((b >> 2) - (a >> 2)) * t;
        n++;
      }
      vertex[at] = pos.length / 3;
      pos.push(
        lo[0] + (i + x / n) * cell,
        lo[1] + (j + y / n) * cell,
        lo[2] + (k + z / n) * cell,
      );
      home.push(near);
    });
    sweep(1, (at) => {
      const here = grid[at] < 0;
      for (let axis = 0; axis < 3; axis++) {
        if (here === grid[at + jump[axis]] < 0) continue;
        const p = jump[(axis + 1) % 3],
          q = jump[(axis + 2) % 3];
        const a = vertex[at],
          b = vertex[at - p],
          c = vertex[at - p - q],
          d = vertex[at - q];
        if ((a | b | c | d) < 0) continue;
        if (here) index.push(a, b, c, a, c, d);
        else index.push(a, c, b, a, d, c);
      }
    });

    const count = pos.length / 3,
      normal = new Float32Array(count * 3),
      color = new Float32Array(count * 3),
      finish = new Float32Array(count * 2),
      channel = new Float32Array(count),
      skinIndex = new Uint16Array(count * 4),
      skinWeight = new Float32Array(count * 4),
      uv = new Float32Array(count * 2),
      point = new Float32Array(count * 3);
    const paints = this.paints(),
      share = new Float64Array(this.origins.length),
      mix = new Float64Array(paints.length);
    const e = cell * 0.6,
      list: Shape[] = [];
    for (let i = 0; i < count; i++) {
      let x = pos[i * 3],
        y = pos[i * 3 + 1],
        z = pos[i * 3 + 2];
      list.length = 0;
      for (const s of home[i])
        if (this.distance(s, x, y, z) < s.k + 0.06) list.push(s);
      let gx = 0,
        gy = 0,
        gz = 1;
      // Encosta o vértice na superfície exata: o detalhe fica nítido.
      for (let pass = 0; pass < 2; pass++) {
        const d = this.field(list, x, y, z);
        gx = this.field(list, x + e, y, z) - d;
        gy = this.field(list, x, y + e, z) - d;
        gz = this.field(list, x, y, z + e) - d;
        const l = Math.hypot(gx, gy, gz) || 1;
        gx /= l;
        gy /= l;
        gz /= l;
        const move = Math.max(-cell * 0.5, Math.min(cell * 0.5, (d * e) / l));
        x -= gx * move;
        y -= gy * move;
        z -= gz * move;
      }
      // Dobra: quanto o próprio corpo tapa a luz em volta deste ponto.
      const near =
          this.field(list, x + gx * 0.028, y + gy * 0.028, z + gz * 0.028) /
          0.028,
        wide =
          this.field(list, x + gx * 0.09, y + gy * 0.09, z + gz * 0.09) / 0.09;
      const shade =
        (0.16 + 0.84 * Math.max(0, Math.min(1, near))) *
        (0.3 + 0.7 * Math.max(0, Math.min(1, wide)));
      const bump =
        noise(x * freq + 31, y * freq + 7, z * freq + 3) * 0.62 +
        noise(x * freq * 2.9, y * freq * 2.9 + 5, z * freq * 2.9) * 0.38 -
        0.5;
      share.fill(0);
      mix.fill(0);
      let best = Infinity;
      for (const s of list)
        if (!s.cut) best = Math.min(best, this.distance(s, x, y, z));
      for (const s of list) {
        const d = this.distance(s, x, y, z);
        if (s.cut) {
          mix[s.tone] += 1.6 * Math.exp(-Math.abs(d) / 0.008);
          continue;
        }
        share[s.bone] += Math.exp(-Math.max(0, d - best) / soft);
        mix[s.tone] += Math.exp(-Math.max(0, d - best) / 0.005);
      }
      for (const s of stains) {
        const far = Math.hypot(x - s.at[0], y - s.at[1], z - s.at[2]);
        if (far > s.r * 1.9) continue;
        const f = 2.6 / s.r,
          d =
            far -
            (noise(x * f + 9, y * f * 0.6, z * f) * 1.3 +
              noise(x * f * 3.1, y * f * 1.9 + 4, z * f * 3.1) * 0.7 -
              1) *
              s.r *
              0.85;
        const t =
          Math.max(
            0,
            Math.min(1, (s.r - d) / Math.max(cell * 1.6, s.r * 0.1)),
          ) * s.amount;
        if (!t) continue;
        for (let j = 0; j < mix.length; j++) mix[j] *= 1 - t;
        mix[s.tone] += t * 1.5;
      }
      let sum = 0;
      for (let j = 0; j < mix.length; j++) sum += mix[j];
      // Sujeira entranhada: manchas largas e escuras por cima de tudo.
      const grime = noise(x * 5.3 + 3, y * 3.1, z * 5.3 + 8);
      const tone = shade * (1 + bump * 0.7) * (0.5 + 0.95 * grime);
      for (let j = 0; j < mix.length; j++) {
        const m = mix[j] / sum,
          p = paints[j];
        if (!m) continue;
        for (let c = 0; c < 3; c++) color[i * 3 + c] += p.rgb[c] * m * tone;
        finish[i * 2] += p.finish[0] * m;
        finish[i * 2 + 1] += p.finish[1] * m;
        channel[i] += p.channel * m;
      }
      this.weigh(share, skinIndex, skinWeight, i);
      point[i * 3] = x + gx * bump * rough * 2;
      point[i * 3 + 1] = y + gy * bump * rough * 2;
      point[i * 3 + 2] = z + gz * bump * rough * 2;
      uv[i * 2] = x * 0.4 + z * 0.4;
      uv[i * 2 + 1] = y * 0.09 + 0.05;
    }
    const geo = new T.BufferGeometry();
    geo.setAttribute("position", new T.BufferAttribute(point, 3));
    geo.setAttribute("normal", new T.BufferAttribute(normal, 3));
    geo.setAttribute("uv", new T.BufferAttribute(uv, 2));
    geo.setAttribute("color", new T.BufferAttribute(color, 3));
    geo.setAttribute("channel", new T.BufferAttribute(channel, 1));
    geo.setAttribute("finish", new T.BufferAttribute(finish, 2));
    geo.setAttribute("skinIndex", new T.BufferAttribute(skinIndex, 4));
    geo.setAttribute("skinWeight", new T.BufferAttribute(skinWeight, 4));
    geo.setIndex(index);
    geo.computeVertexNormals();
    this.solids.push(geo);
    this.shapes = [];
    this.stains = [];
    return this;
  }
  private paints() {
    return this.tones.map((t) => ({
      rgb: new T.Color(t.color).toArray(),
      channel: t.channel ?? -2,
      finish: t.finish ?? [0, 0.7],
    }));
  }
  // Fica com os quatro ossos mais fortes de cada vértice.
  private weigh(
    share: Float64Array,
    skinIndex: Uint16Array,
    skinWeight: Float32Array,
    i: number,
  ) {
    let total = 0;
    for (let n = 0; n < 4; n++) {
      let top = 0;
      for (let b = 1; b < share.length; b++) if (share[b] > share[top]) top = b;
      if (share[top] <= 0) break;
      skinIndex[i * 4 + n] = top;
      skinWeight[i * 4 + n] = share[top];
      total += share[top];
      share[top] = 0;
    }
    for (let n = 0; n < 4; n++) skinWeight[i * 4 + n] /= total || 1;
  }
  /** Peça rígida pronta (dente, parafuso, placa), presa a um osso só. */
  solid(bone: number, geo: T.BufferGeometry, tone: Tone) {
    const o = this.origins[bone],
      n = geo.attributes.position.count,
      id = this.tone(tone),
      paint = this.paints()[id];
    const fill = (size: number, at: (i: number) => number) => {
      const out = new Float32Array(n * size);
      for (let i = 0; i < out.length; i++) out[i] = at(i % size);
      return new T.BufferAttribute(out, size);
    };
    geo.translate(...o);
    geo.setAttribute(
      "color",
      fill(3, (i) => paint.rgb[i]),
    );
    geo.setAttribute(
      "channel",
      fill(1, () => paint.channel),
    );
    geo.setAttribute(
      "finish",
      fill(2, (i) => paint.finish[i]),
    );
    geo.setAttribute(
      "skinWeight",
      fill(4, (i) => (i ? 0 : 1)),
    );
    const index = new Uint16Array(n * 4);
    for (let i = 0; i < n; i++) index[i * 4] = bone;
    geo.setAttribute("skinIndex", new T.BufferAttribute(index, 4));
    this.solids.push(geo);
    return this;
  }
  /** Dente, garra ou espinho: cone curvo que afina até a ponta. */
  fang(bone: number, beads: Bead[], tone: Tone, around = 7) {
    const line = new T.CatmullRomCurve3(
        beads.map((b) => new T.Vector3(b[0], b[1], b[2])),
      ),
      steps = beads.length > 2 ? 7 : 3,
      geo = new T.TubeGeometry(line, steps, 1, around, false),
      pos = geo.attributes.position,
      center = new T.Vector3(),
      p = new T.Vector3();
    for (let j = 0; j <= steps; j++) {
      const u = (j / steps) * (beads.length - 1),
        a = Math.min(beads.length - 2, Math.floor(u)),
        r = beads[a][3] + (beads[a + 1][3] - beads[a][3]) * (u - a);
      line.getPointAt(j / steps, center);
      for (let i = 0; i <= around; i++) {
        const n = j * (around + 1) + i;
        p.fromBufferAttribute(pos, n).sub(center).multiplyScalar(r).add(center);
        pos.setXYZ(n, p.x, p.y, p.z);
      }
    }
    geo.computeVertexNormals();
    return this.solid(bone, geo, tone);
  }
  /** Malha única com todas as peças. */
  finish() {
    const geo = mergeGeometries(this.solids);
    for (const part of this.solids) part.dispose();
    this.solids = [];
    return geo;
  }
}

/** Veste a malha nos ossos, que precisam estar na pose de montagem. */
export function clothe(
  root: T.Object3D,
  bones: T.Object3D[],
  geo: T.BufferGeometry,
  material: T.Material,
) {
  root.updateMatrixWorld(true);
  const mesh = new T.SkinnedMesh(geo, material);
  root.add(mesh);
  mesh.updateMatrixWorld(true);
  mesh.bind(new T.Skeleton(bones as T.Bone[]));
  // A pose muda sempre: a esfera de recorte da pose de montagem não serve.
  mesh.frustumCulled = false;
  return mesh;
}
