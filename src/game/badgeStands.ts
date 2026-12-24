import * as T from "three";
import type { BadgeSite } from "./badgePlan";
import { paint, shade } from "./paint";
import type { propKit, Tools } from "./props";
import { seeded } from "./variation";

/** Suporte montado: o ponto de onde o cordão pende, no espaço do suporte. */
export type Stand = {
  at: [number, number, number];
  /** Para onde a foto olha, a partir da frente do suporte. */
  turn: number;
  /** Inclinação: 0 pendurado, -1,57 deitado no chão. */
  pitch: number;
  /** Quanto gira no próprio cordão. */
  twist: number;
  /** Quanto balança. */
  swing: number;
};
const steel = shade(0x7a8488),
  dried = shade(0x3a0e0b);

/**
 * Prende um crachá em alguma coisa. Na parede: x ao longo dela, z para dentro
 * do corredor. Solto: x no rumo do corredor. Tudo fica à altura dos olhos,
 * menos o que está no chão ou no peito de alguém.
 */
export function badgeStand(
  site: BadgeSite,
  tools: Tools,
  kit: ReturnType<typeof propKit>,
  cocoon: () => void,
  lamp: boolean,
): Stand {
  const { put, box, tube, decal, mural, flat } = tools,
    random = seeded(site.roll),
    r = (a: number, b: number) => a + random() * (b - a),
    side = random() < 0.5 ? -1 : 1;
  const ball = (
    q: number,
    [x, y, z]: number[],
    tint: T.Color,
    [a, b, c]: number[] = [1, 1, 1],
  ) =>
    put(new T.SphereGeometry(q, 10, 7).scale(a, b, c).translate(x, y, z), tint);
  const ring = (
    q: number,
    wire: number,
    [x, y, z]: number[],
    tint: T.Color,
    turn = 0,
    arc = Math.PI * 2,
    roll = 0,
    fine = 16,
  ) =>
    put(
      new T.TorusGeometry(q, wire, 5, fine, arc)
        .rotateZ(roll)
        .rotateY(turn)
        .translate(x, y, z),
      tint,
    );
  /** Mão fechada em volta de algo, com os dedos para baixo. */
  const fist = (x: number, y: number, z: number, tint: T.Color) => {
    ball(0.047, [x, y, z], tint, [1, 1.05, 0.72]);
    for (let k = -1.5; k <= 1.5; k++)
      tube(
        [
          [x + k * 0.021, y + 0.02, z + 0.026],
          [x + k * 0.021, y - 0.026, z + 0.045],
          [x + k * 0.02, y - 0.052, z + 0.02],
          [x + k * 0.019, y - 0.038, z - 0.008],
        ],
        0.0105,
        tint,
        5,
      );
    tube(
      [
        [x + 0.04, y + 0.016, z + 0.01],
        [x + 0.044, y - 0.02, z + 0.04],
        [x + 0.012, y - 0.03, z + 0.056],
      ],
      0.0115,
      tint,
      5,
    );
  };
  // Solto no corredor, fora do caminho da lâmpada e do meio exato.
  const off = side * r(lamp ? 0.5 : 0.15, 0.72),
    along = r(-0.5, 0.5);

  switch (site.kind) {
    case "cable": {
      const y = r(1.86, 1.98),
        bow = r(-0.12, 0.12);
      tube(
        [
          [along + bow * 1.6, 4.12, off * 0.7],
          [along + bow, 3.4, off * 0.92],
          [along + bow * 0.3, 2.7, off],
          [along, y, off],
        ],
        0.011,
        random() < 0.5 ? paint.cable : paint.copper,
        5,
      );
      // Voltas do nó, e a ponta que sobrou.
      for (let i = 0; i < 3; i++)
        ring(
          0.019,
          0.008,
          [along, y + 0.02 + i * 0.016, off],
          paint.cable,
          i,
          7,
          0,
          8,
        );
      tube(
        [
          [along, y + 0.05, off],
          [along + 0.05, y + 0.02, off + 0.03],
          [along + 0.06, y - 0.12, off + 0.02],
        ],
        0.007,
        paint.cable,
        4,
      );
      return {
        at: [along, y, off],
        turn: Math.PI / 2,
        pitch: 0,
        twist: 0.7,
        swing: 1,
      };
    }
    case "chain": {
      const top = 4.1,
        end = 2.12,
        link = 0.084;
      for (let y = top, i = 0; y > end; y -= link, i++)
        put(
          new T.TorusGeometry(0.036, 0.0095, 4, 8)
            .scale(0.72, 1.35, 1)
            .rotateY(i % 2 ? Math.PI / 2 : 0)
            .translate(along, y, off),
          paint.rust,
        );
      // Gancho de açougue, com um pedaço que ficou.
      tube(
        [
          [along, end + 0.03, off],
          [along, end - 0.06, off + 0.012],
          [along, end - 0.13, off + 0.075],
          [along, end - 0.215, off + 0.045],
          [along, end - 0.215, off - 0.045],
          [along, end - 0.14, off - 0.085],
          [along, end - 0.1, off - 0.078],
        ],
        0.0125,
        steel,
        6,
      );
      // Fica na curva, ao lado do crachá, para não tapar a foto.
      const meat: [number, number, number] = [along, end - 0.17, off + 0.1];
      ball(0.075, meat, paint.flesh, [0.9, 1.15, 0.72]);
      ball(
        0.05,
        [along + 0.01, meat[1] - 0.09, meat[2] + 0.02],
        paint.vein,
        [0.8, 1.3, 0.7],
      );
      for (let i = 0; i < 4; i++)
        tube(
          [
            [along + r(-0.04, 0.04), meat[1] - 0.05, meat[2] + r(-0.02, 0.03)],
            [
              along + r(-0.04, 0.05),
              meat[1] - r(0.14, 0.2),
              meat[2] + r(0, 0.05),
            ],
            [
              along + r(-0.05, 0.05),
              meat[1] - r(0.24, 0.42),
              meat[2] + r(0.01, 0.06),
            ],
          ],
          r(0.006, 0.013),
          i % 2 ? paint.flesh : dried,
          5,
        );
      decal("pool3", 0.95, 0.9, flat(along, off, 0.013, r(0, 6)));
      return {
        at: [along, end - 0.205, off - 0.07],
        turn: Math.PI / 2,
        pitch: 0,
        twist: 0.55,
        swing: 0.8,
      };
    }
    case "cocoon": {
      cocoon();
      // Um pé escapou dos cabos; o cordão ficou enroscado nele.
      for (const s of [-1, 1]) {
        const x = s * 0.07;
        tube(
          [
            [x, 2.32, 0],
            [x + 0.01, 2.16, 0.01],
            [x + 0.012, 2.08, 0.02],
          ],
          0.034,
          paint.skin,
          7,
        );
        ball(0.04, [x + 0.012, 2.03, 0.055], paint.skin, [0.85, 0.62, 1.75]);
        for (let k = -2; k <= 2; k++)
          ball(
            0.0115,
            [x + 0.012 + k * 0.014, 2.012, 0.126 - Math.abs(k) * 0.006],
            paint.skin,
          );
      }
      ring(0.04, 0.007, [0.082, 2.09, 0.022], paint.cable, 0, 7, 0, 10);
      return {
        at: [0.08, 2.0, 0.06],
        turn: Math.PI / 2,
        pitch: 0,
        twist: 0.6,
        swing: 0.7,
      };
    }
    case "severed": {
      const x = along,
        z = off * 0.8,
        a = r(0, Math.PI * 2);
      const at = (d: number, w: number, y: number) => [
        x + Math.sin(a) * d + Math.cos(a) * w,
        y,
        z + Math.cos(a) * d - Math.sin(a) * w,
      ];
      // Antebraço cortado, osso à mostra, dedos ainda fechados no cordão.
      tube(
        [at(-0.3, 0, 0.05), at(-0.16, 0.01, 0.06), at(-0.04, 0, 0.055)],
        0.037,
        paint.skin,
        8,
      );
      ball(0.04, at(-0.31, 0, 0.05), paint.flesh, [1, 0.95, 1]);
      tube(
        [at(-0.3, 0.008, 0.055), at(-0.375, 0.012, 0.06)],
        0.012,
        paint.bone,
        6,
      );
      tube(
        [at(-0.3, -0.015, 0.045), at(-0.35, -0.02, 0.04)],
        0.009,
        paint.bone,
        6,
      );
      ball(0.05, at(0.02, 0, 0.055), paint.skin, [1, 0.66, 1]);
      for (let k = -1.5; k <= 1.5; k++)
        tube(
          [
            at(0.05, k * 0.024, 0.075),
            at(0.105, k * 0.025, 0.085),
            at(0.125, k * 0.024, 0.045),
            at(0.085, k * 0.022, 0.022),
          ],
          0.0115,
          paint.skin,
          5,
        );
      tube(
        [at(0.01, 0.045, 0.06), at(0.05, 0.075, 0.045), at(0.085, 0.05, 0.03)],
        0.0125,
        paint.skin,
        5,
      );
      decal(
        "pool",
        1.35,
        1.1,
        flat(...(([px, , pz]) => [px, pz] as const)(at(-0.2, 0, 0)), 0.014, a),
      );
      decal("drag", 1.9, 0.6, (g) => {
        const [px, , pz] = at(-1.15, 0, 0);
        g.rotateX(-Math.PI / 2)
          .rotateY(a + Math.PI / 2)
          .translate(px, 0.0125, pz);
      });
      const [gx, , gz] = at(0.09, 0, 0);
      return { at: [gx, 0.062, gz], turn: a, pitch: -1.53, twist: 0, swing: 0 };
    }
    case "hook": {
      const x = r(-0.9, 0.9),
        y = r(1.86, 1.96),
        style = Math.floor(random() * 3);
      if (style === 0) {
        // Puxador de rack entortado para fora.
        box(0.09, 0.2, 0.05, x - 0.2, y + 0.1, 0.17, paint.steel);
        tube(
          [
            [x - 0.2, y + 0.15, 0.18],
            [x - 0.17, y + 0.17, 0.32],
            [x - 0.07, y + 0.08, 0.44],
            [x, y, 0.46],
            [x + 0.05, y + 0.035, 0.45],
          ],
          0.013,
          steel,
          6,
        );
      } else if (style === 1) {
        // Registro de um cano que estourou.
        tube(
          [
            [x + 0.02, 0.06, 0.24],
            [x + 0.02, 1.2, 0.24],
            [x + 0.01, y + 0.12, 0.25],
            [x - 0.03, 2.6, 0.22],
          ],
          0.042,
          paint.rust,
          8,
        );
        put(
          new T.CylinderGeometry(0.02, 0.02, 0.2, 8)
            .rotateX(Math.PI / 2)
            .translate(x, y + 0.1, 0.35),
          steel,
        );
        ring(
          0.105,
          0.0135,
          [x, y + 0.1, 0.45],
          paint.flesh,
          0,
          Math.PI * 2,
          0,
          20,
        );
        for (let i = 0; i < 3; i++)
          box(0.2, 0.014, 0.014, x, y + 0.1, 0.45, paint.flesh, [
            0,
            0,
            (i * Math.PI) / 3,
          ]);
      } else {
        // Barriga de cabo que cedeu da parede.
        for (const [w, d, q] of [
          [0.55, 0, 0.017],
          [0.42, 0.05, 0.011],
        ])
          tube(
            [
              [x - w, 2.5, 0.15],
              [x - w * 0.6, y + 0.2, 0.32],
              [x, y + d, 0.45],
              [x + w * 0.6, y + 0.24, 0.32],
              [x + w * 0.9, 2.45, 0.15],
            ],
            q,
            d ? paint.copper : paint.cable,
            6,
          );
      }
      return {
        at: [x, y, 0.47],
        turn: side * 0.85,
        pitch: 0,
        twist: 0.4,
        swing: 0.8,
      };
    }
    case "nail": {
      const x = r(-0.75, 0.75),
        y = r(1.86, 1.96);
      put(
        new T.CylinderGeometry(0.013, 0.007, 0.16, 7)
          .rotateX(Math.PI / 2)
          .translate(x, y, 0.23),
        paint.rust,
      );
      put(
        new T.CylinderGeometry(0.024, 0.024, 0.012, 9)
          .rotateX(Math.PI / 2)
          .translate(x, y, 0.312),
        steel,
      );
      // Bisturi atravessado no cartão. Fica na parede quando ela arranca.
      const bx = x + r(-0.03, 0.05),
        by = y - 0.4;
      box(0.026, 0.004, 0.17, bx, by, 0.3, steel, [0.1, 0, 0.5]);
      put(
        new T.CylinderGeometry(0.011, 0.014, 0.13, 8)
          .rotateX(Math.PI / 2 - 0.1)
          .translate(bx, by + 0.012, 0.43),
        paint.dark,
      );
      mural(
        random() < 0.5 ? "drip" : "hands",
        x,
        y - 0.75,
        0.95,
        1.35,
        r(-0.06, 0.06),
        0.95,
      );
      decal("pool3", 0.8, 0.5, flat(x, 0.5, 0.013, r(0, 6)));
      return { at: [x, y, 0.275], turn: 0, pitch: 0.02, twist: 0, swing: 0.12 };
    }
    case "arm": {
      const x = r(-0.7, 0.7),
        y = r(2.0, 2.1);
      // Chapa rasgada de dentro para fora e um braço que não desistiu.
      box(0.56, 0.44, 0.05, x, y, 0.2, paint.torn);
      box(0.42, 0.31, 0.03, x, y, 0.228, paint.black);
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2 + r(-0.3, 0.3);
        box(
          0.13,
          0.1,
          0.014,
          x + Math.cos(a) * 0.23,
          y + Math.sin(a) * 0.17,
          0.27,
          i % 2 ? paint.torn : paint.rust,
          [-Math.sin(a) * 0.9, Math.cos(a) * 0.9, a],
        );
      }
      const hand: [number, number, number] = [x + side * 0.1, y - 0.12, 0.74];
      tube(
        [
          [x - side * 0.04, y - 0.02, 0.2],
          [x, y + 0.015, 0.4],
          [x + side * 0.05, y + 0.02, 0.55],
        ],
        0.045,
        paint.skin,
        8,
      );
      tube(
        [
          [x + side * 0.05, y + 0.02, 0.54],
          [x + side * 0.08, y - 0.01, 0.65],
          [hand[0], hand[1] + 0.03, hand[2]],
        ],
        0.033,
        paint.skin,
        8,
      );
      for (let i = 0; i < 4; i++)
        ring(
          0.043,
          0.004,
          [x + side * 0.03, y + 0.017, 0.36 + i * 0.055],
          dried,
          0,
          7,
          r(0, 3),
          12,
        );
      fist(...hand, paint.skin);
      mural("drip", x, y - 0.75, 0.8, 1.2, 0, 0.95);
      return {
        at: [hand[0], hand[1] - 0.045, hand[2] + 0.02],
        turn: side * 0.7,
        pitch: 0,
        twist: 0.35,
        swing: 0.7,
      };
    }
    case "corpse": {
      const [x, y] = kit.seated(r(-0.45, 0.45));
      return {
        at: [x, y - 0.02, 0.52],
        turn: 0,
        pitch: -0.42,
        twist: 0,
        swing: 0,
      };
    }
  }
}
