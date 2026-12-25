import * as T from "three";
import { hide } from "./Forge";

/** O que uma figura está fazendo neste quadro. */
export type Haunt = {
  /** Segundos desde que surgiu. */
  age: number;
  /** Distância já percorrida; parada, 0. */
  travel: number;
  /** 0 parada, ~0,4 andando, 1 correndo. */
  run: number;
  /** Ângulo da cabeça até o jogador, relativo ao corpo. */
  gaze: number;
  /** 0 imóvel, 1 cabeça tombada e boca aberta. */
  gape: number;
  /** 0–1: espasmo de sumiço. */
  fit: number;
  /** 0 invisível, 1 inteira; no meio, falha como sinal ruim. */
  fade: number;
  /** Brilho pálido próprio. */
  pale: number;
  calm: boolean;
  /** 0–1: o bote, com o rosto na lente e as mãos em volta. */
  lunge?: number;
  /** -1 a 1: tombada para o lado, espiando de trás de uma quina. */
  lean?: number;
  /** Onde a mão se agarra enquanto espia, no espaço do corpo. */
  grip?: readonly [number, number, number];
  /** Engatinhando com a barriga no chão (ou no teto, de ponta-cabeça). */
  crawl?: boolean;
};
export const REST: Haunt = {
  age: 0,
  travel: 0,
  run: 0,
  gaze: 0,
  gape: 0,
  fit: 0,
  fade: 1,
  pale: 0.5,
  calm: false,
};

/** Uma figura pronta para assombrar: corpo, pose e onde fica o rosto. */
export type Figure = {
  root: T.Group;
  pose(h: Haunt): void;
  /** Ponto entre os olhos; é ele que vai parar na lente no bote. */
  face: T.Object3D;
  /** Metros por ciclo de dois passos. */
  stride: number;
  /** 1 = só a silhueta preta, com os olhos acesos. */
  ink: { value: number };
  /** 1 = desenhada na frente de tudo, para o bote não entrar na parede. */
  front: { value: number };
};

/**
 * Pele das assombrações: a mesma carne dos Firewalls, mas que falha como
 * sinal ruim, tem palidez própria no breu e pode virar só um vulto.
 */
export function spirit(accent: number) {
  const { material, pulse } = hide(accent),
    fade = { value: 1 },
    pale = { value: 0.2 },
    ink = { value: 0 },
    front = { value: 0 };
  const compile = material.onBeforeCompile;
  material.onBeforeCompile = (shader, renderer) => {
    compile.call(material, shader, renderer);
    Object.assign(shader.uniforms, {
      npFade: fade,
      npPale: pale,
      npInk: ink,
      npFront: front,
    });
    shader.vertexShader =
      "uniform float npFront;\n" +
      shader.vertexShader.replace(
        "#include <project_vertex>",
        // No bote ela ocupa só a fatia mais próxima da profundidade: nada do
        // corredor a cobre, e as partes do corpo ainda se cobrem entre si.
        `#include <project_vertex>
 if (npFront > .5) gl_Position.z = (gl_Position.z / gl_Position.w * .02 - .97) * gl_Position.w;`,
      );
    shader.fragmentShader =
      "uniform float npFade; uniform float npPale; uniform float npInk;\n" +
      shader.fragmentShader
        .replace(
          "#include <clipping_planes_fragment>",
          "#include <clipping_planes_fragment>\n if (npFade < 1. && npHash(floor(gl_FragCoord.xy * vec2(.34, .5))) >= npFade) discard;",
        )
        // Palidez própria, fria: ela se destaca do corredor mesmo no breu.
        .replace(
          "#include <opaque_fragment>",
          `outgoingLight += (diffuseColor.rgb * vec3(.82, .95, 1.1) * (.55 + .45 * normal.y) + vec3(.012, .017, .022) * npRim) * npPale;
 if (npChannel < -.5) outgoingLight = mix(outgoingLight, vec3(.0016, .002, .0026) + vec3(.02, .028, .036) * npRim, npInk);
 #include <opaque_fragment>`,
        )
        .replace(
          "if (npChannel > -0.5) fogFactor *= .28;",
          "fogFactor *= npChannel > -0.5 ? .28 : .6 * (1. - .7 * npInk);",
        );
  };
  // O three separa programas pelo texto desta função: sem uma chave própria,
  // as figuras e os Firewalls dividiriam o mesmo shader.
  material.customProgramCacheKey = () => "spirit";
  return { material, pulse, fade, pale, ink, front };
}

const goal = new T.Vector3(),
  aim = new T.Vector3(),
  side = new T.Vector3(),
  rest = new T.Vector3(),
  axis = new T.Vector3(),
  into = new T.Matrix4(),
  spin = new T.Quaternion();
/**
 * Dobra um membro de dois ossos até a ponta tocar o alvo. Alvo e lado do
 * cotovelo (ou joelho) no espaço do corpo.
 */
export function bend(
  root: T.Object3D,
  upper: T.Object3D,
  lower: T.Object3D,
  tip: T.Object3D,
  at: readonly [number, number, number],
  elbow: readonly [number, number, number],
) {
  const parent = upper.parent!;
  parent.updateWorldMatrix(true, false);
  into.copy(parent.matrixWorld).invert().multiply(root.matrixWorld);
  goal
    .set(...at)
    .applyMatrix4(into)
    .sub(upper.position);
  side.set(...elbow).transformDirection(into);
  const a = lower.position.length(),
    b = tip.position.length(),
    d = Math.min(
      (a + b) * 0.999,
      Math.max(Math.abs(a - b) * 1.05, goal.length()),
    );
  aim.copy(goal).normalize();
  side.addScaledVector(aim, -side.dot(aim)).normalize();
  const cos = (a * a + d * d - b * b) / (2 * a * d);
  rest
    .copy(aim)
    .multiplyScalar(cos)
    .addScaledVector(side, Math.sqrt(Math.max(0, 1 - cos * cos)));
  upper.quaternion.setFromUnitVectors(
    axis.copy(lower.position).normalize(),
    rest,
  );
  // Do cotovelo até a ponta, já no espaço do osso de cima.
  goal.copy(aim).multiplyScalar(d).addScaledVector(rest, -a);
  goal.normalize().applyQuaternion(spin.copy(upper.quaternion).invert());
  lower.quaternion.setFromUnitVectors(
    axis.copy(tip.position).normalize(),
    goal,
  );
}

const turn = new T.Euler();
/** Orienta um osso no espaço do corpo, seja qual for a pose do braço. */
export function face(root: T.Object3D, bone: T.Object3D, x: number, z: number) {
  const parent = bone.parent!;
  parent.updateWorldMatrix(true, false);
  into.copy(parent.matrixWorld).invert().multiply(root.matrixWorld);
  // Sem escala dentro do corpo: dá para tirar só o giro.
  spin.setFromRotationMatrix(into);
  bone.quaternion.setFromEuler(turn.set(x, 0, z)).premultiply(spin);
}
