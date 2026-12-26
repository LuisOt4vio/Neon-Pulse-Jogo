import * as T from "three";
import { pelt } from "./pelt";
import { clothe } from "./sculpt";

export type Point = [number, number, number];

// PBR padrão com contraste de liga por vértice, grão escovado procedural,
// emissão por canal (visor/íris) e um aro de luz tênue na silhueta.
function alloy(
  material: T.MeshStandardMaterial,
  accent: number,
  pulse: Float32Array,
) {
  material.onBeforeCompile = (shader) => {
    shader.uniforms.signal = { value: new T.Color(accent) };
    shader.uniforms.powerLevel = { value: pulse };
    const vertexHead =
      "attribute float channel; attribute vec2 finish;\n" +
      "uniform float powerLevel[7];\n" +
      "varying vec2 npFinish; varying vec2 npUV; varying float npChannel; varying float npGlow; varying vec3 npObj;\n";
    shader.vertexShader =
      vertexHead +
      shader.vertexShader.replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
 npFinish = finish;
 npChannel = channel;
 npGlow = channel < 0. ? 0. : (channel < 0.5 ? 0.1 : powerLevel[int(channel) - 1]);
 npUV = uv;
 npObj = position;`,
      );
    const fragmentHead =
      "uniform vec3 signal;\n" +
      "varying vec2 npFinish; varying vec2 npUV; varying float npChannel; varying float npGlow; varying vec3 npObj;\n" +
      "float npHash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}\n" +
      "float npNoise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(npHash(i),npHash(i+vec2(1.,0.)),f.x),mix(npHash(i+vec2(0.,1.)),npHash(i+vec2(1.,1.)),f.x),f.y);}\n";
    // Inclinação exata do ruído: o relevo sai liso, sem blocos de pixel.
    const slope =
      "vec2 npSlope(vec2 p){vec2 i=floor(p),f=fract(p),u=f*f*(3.-2.*f),d=6.*f*(1.-f);float a=npHash(i),b=npHash(i+vec2(1.,0.)),c=npHash(i+vec2(0.,1.)),e=a-b-c+npHash(i+vec2(1.,1.));return d*(vec2(b-a,c-a)+e*u.yx);}\n";
    shader.fragmentShader =
      fragmentHead +
      slope +
      shader.fragmentShader
        .replace(
          "#include <color_fragment>",
          `#include <color_fragment>
 float npGrain = 0.5;
 float npSeam = 0.;
 float npRust = 0.;
 float npWet = 1.;
 if (npChannel < -2.5) {
  // Pano e cabelo: encardido em nuvens largas, sem brilho de metal.
  vec3 npQ = npObj * 26.;
  diffuseColor.rgb *= .62 + .55 * npNoise(npQ.xy + npQ.z * .6) + .2 * npNoise(npQ.zy * 3.3);
  npWet = npFinish.y;
 } else if (npChannel < -1.5) {
  // Carne: manchas, veias escuras, coágulos e gordura amarelada. Onde há
  // sangue ou tecido aberto ela fica molhada e brilha sob a lanterna.
  vec3 npQ = npObj * 9.;
  float npM = npNoise(npQ.xy + npQ.z * .7) * .6 + npNoise(npQ.yz * 2.3 + 4.1) * .4;
  float npClot = smoothstep(.56, .8, npNoise(npQ.zx * 1.7 + 9.2));
  float npVein = 1. - smoothstep(.0, .028, abs(npNoise(npQ.xz * 1.4 + npQ.y * .8) - .5));
  vec3 npC = diffuseColor.rgb * (.62 + .7 * npM);
  npC = mix(npC, vec3(.05, .018, .035), npVein * .5);
  npC = mix(npC, vec3(.05, .004, .003), npClot * .55);
  npC = mix(npC, npC * vec3(1.35, 1.2, .55), smoothstep(.7, .9, npM) * .4);
  diffuseColor.rgb = npC;
  npWet = mix(.86, .22, max(npClot, smoothstep(.78, .98, npM) * .5));
 } else if (npChannel < -0.5) {
  vec2 npGrid = floor(npUV * vec2(180., 420.));
  vec3 npH = fract(npGrid.xyx * .1031);
  npH += dot(npH, npH.yzx + 33.33);
  npGrain = mix(fract((npH.x + npH.y) * npH.z), .5, smoothstep(.3, 1.4, length(fwidth(npUV * vec2(180.,420.)))));
  npSeam = smoothstep(.44, .5, abs(fract(npUV.y * 5.) - .5));
  // Metal gasto: ferrugem orgânica (ruído suave em duas escalas), escorridos
  // verticais e fuligem acumulada nas juntas.
  vec2 npP = npUV * vec2(9., 25.);
  float npN = npNoise(npP) * .64 + npNoise(npP * 3.1 + 7.3) * .36;
  float npEligible = smoothstep(.05, .34, npFinish.x);
  float npStreak = npNoise(npUV * vec2(34., 3.2)) * npNoise(npUV * vec2(6., 1.8) + 3.7);
  npRust = max(smoothstep(.52, .82, npN), smoothstep(.49, .72, npStreak) * .72) * npEligible;
  float npSoot = npNoise(npUV * vec2(4.5, 13.) + 11.2);
  diffuseColor.rgb *= (.64 + .58 * npGrain) * (1. - .24 * npSeam);
  diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(.63, .32, .17) + vec3(.04, .014, .004), npRust * .78);
  diffuseColor.rgb *= mix(1., .66, npRust) * mix(.9, 1., npSoot);
 }`,
        )
        .replace(
          "#include <roughnessmap_fragment>",
          `float roughnessFactor = npChannel < -1.5 ? npWet : clamp(npFinish.y + (npGrain - .5) * .24 - .08 * npSeam + npRust * .2, .08, 1.);`,
        )
        .replace(
          "#include <normal_fragment_maps>",
          `#include <normal_fragment_maps>
 if (npChannel < -1.5) {
  // Poros, rugas e fibras: relevo fino que some de longe para não cintilar.
  vec3 npB = npObj * 64.;
  float npFar = 1. - smoothstep(.5, 1.5, length(fwidth(npB)));
  if (npFar > 0.) {
   vec2 npU = npSlope(npB.xy + npB.z * .73) * .5, npV = npSlope(npB.yz * vec2(.6, 1.9) + 3.1) * vec2(.19, .61), npW = npSlope(npB.zx * 3.7) * .6;
   vec3 npG = vec3(npU.x + npW.y, npU.y + npV.x, (npU.x + npU.y) * .73 + npV.y + npW.x);
   vec3 npX = dFdx(-vViewPosition), npY = dFdy(-vViewPosition);
   vec3 npR = cross(npY, normal), npS = cross(normal, npX);
   float npD = dot(npX, npR);
   normal = normalize(abs(npD) * normal - sign(npD) * (dot(npG, dFdx(npB)) * npR + dot(npG, dFdy(npB)) * npS) * (npChannel < -2.5 ? .004 : .0085) * npFar);
  }
 }`,
        )
        .replace(
          "#include <metalnessmap_fragment>",
          `float metalnessFactor = npChannel < -2.5 ? npFinish.x : npChannel < -0.5 && npChannel > -1.5 ? clamp((npFinish.x + (npGrain - .5) * .09) * (1. - .42 * npRust), 0., 1.) : 0.;`,
        )
        .replace(
          "#include <emissivemap_fragment>",
          `if (npChannel > -0.5) {
  float npCore = pow(clamp(normal.z, 0., 1.), 5.);
  float npLume = smoothstep(.04, .45, dot(vColor, vec3(.333)));
  vec3 npEmit = vColor * (.26 + .42 * npCore) + vec3(.18 * npCore * npLume);
  float npFlicker = .74 + .26 * npNoise(vec2(npUV.y * 19., 1.7));
  totalEmissiveRadiance = npEmit * npGlow * npFlicker * 1.4;
  diffuseColor.rgb *= .22;
  roughnessFactor = max(roughnessFactor, .42);
 }`,
        )
        .replace(
          "#include <fog_fragment>",
          // Olhos e visores têm luz própria: atravessam a névoa e continuam
          // visíveis no breu, antes do corpo. O casco some normalmente.
          `#ifdef USE_FOG
 #ifdef FOG_EXP2
  float fogFactor = 1.0 - exp(-fogDensity * fogDensity * vFogDepth * vFogDepth);
 #else
  float fogFactor = smoothstep(fogNear, fogFar, vFogDepth);
 #endif
 if (npChannel > -0.5) fogFactor *= .28;
 gl_FragColor.rgb = mix(gl_FragColor.rgb, fogColor, fogFactor);
#endif`,
        )
        .replace(
          "#include <opaque_fragment>",
          `float npRim = pow(1. - clamp(dot(normal, normalize(vViewPosition)), 0., 1.), 2.6);
 outgoingLight += signal * npRim * (npChannel < -0.5 ? .022 : .05);
 if(npChannel < -.5) outgoingLight += diffuseColor.rgb * vec3(.022,.025,.033);
 // Carne deixa a luz entrar um pouco: borda avermelhada, quente e úmida.
 if(npChannel < -1.5 && npChannel > -2.5) outgoingLight += diffuseColor.rgb * vec3(.5,.09,.06) * npRim + vec3(.012,.0,.0) * (1. - npWet);
 #include <opaque_fragment>`,
        );
  };
}

/** Material de carne, pano e ferro para corpos esculpidos fora da Forge. */
export function hide(accent: number) {
  const material = new T.MeshStandardMaterial({ vertexColors: true }),
    pulse = new Float32Array(7).fill(1);
  alloy(material, accent, pulse);
  return { material, pulse };
}

export class Forge {
  private skins: { bones: T.Group[]; geo: T.BufferGeometry }[] = [];
  /** Malha esculpida (sculpt.ts) vestida nas articulações. */
  drape(bones: T.Group[], geo: T.BufferGeometry) {
    this.skins.push({ bones, geo });
  }
  private material = new T.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.5,
    metalness: 0.5,
  });
  part(parent: T.Group, p: Point = [0, 0, 0]) {
    const pivot = new T.Group();
    pivot.position.set(...p);
    parent.add(pivot);
    return pivot;
  }
  /** `real`: pele com textura (pelt.ts) no lugar do acabamento por vértice. */
  finish(body: T.Group, accent: number, real = false) {
    for (const { bones, geo } of this.skins)
      clothe(body, bones, geo, this.material);
    const pulse = new Float32Array(7);
    (real ? pelt : alloy)(this.material, accent, pulse);
    return (brightness: (i: number) => number) => {
      for (let i = 0; i < 7; i++) pulse[i] = brightness(i);
    };
  }
}
