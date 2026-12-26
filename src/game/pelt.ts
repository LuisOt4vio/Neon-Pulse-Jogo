import * as T from "three";
import type { Dermis } from "./dermis";

// Pele, carne, pano e ferro com textura de verdade (dermis.ts), projetada nos três
// eixos do corpo montado: não precisa de UV, não estica e acompanha os ossos. A
// lanterna atravessa um pouco a pele, o sangue molha e a sujeira entra nos poros.
//
// Nos tons (sculpt.ts), `finish` quer dizer [liso, rugosidade] na carne: liso = 1
// apaga poros e manchas (olho, dente, baba). No pano e no cabelo, 1 apaga o brilho.
// No metal continua [metal, rugosidade].

function sheet() {
  // Até a oficina entregar: relevo plano, sem mancha nem veia.
  const map = new T.DataTexture(new Uint8Array([128, 128, 255, 128]), 1, 1);
  map.wrapS = map.wrapT = T.RepeatWrapping;
  map.magFilter = T.LinearFilter;
  map.minFilter = T.LinearMipmapLinearFilter;
  map.generateMipmaps = true;
  map.anisotropy = 4;
  map.needsUpdate = true;
  return map;
}
const skin = { value: sheet() },
  wear = { value: sheet() };
let ordered: Promise<void> | undefined;
function hang(map: T.DataTexture, data: Uint8Array) {
  const size = Math.sqrt(data.length / 4);
  // Muda de tamanho: solta a folha de espera antes.
  map.dispose();
  map.image = { data, width: size, height: size };
  map.needsUpdate = true;
}
const fill = (d: Dermis) => {
  hang(skin.value, d.skin);
  hang(wear.value, d.wear);
};
/** Encomenda as texturas uma vez só; o jogo não espera por elas. */
export const tan = () =>
  (ordered ??= new Promise<void>((done) => {
    const here = () =>
      void import("./dermis").then(({ dermis }) => fill(dermis())).then(done);
    try {
      const worker = new Worker(new URL("./chisel.ts", import.meta.url), {
        type: "module",
      });
      worker.onmessage = ({ data }) => {
        fill(data as Dermis);
        worker.terminate();
        done();
      };
      worker.onerror = () => {
        worker.terminate();
        here();
      };
      worker.postMessage("dermis");
    } catch {
      here();
    }
  }));

const head = `
uniform vec3 signal;
uniform sampler2D npSkin; uniform sampler2D npWear;
varying vec2 npFinish; varying float npChannel; varying float npGlow; varying vec3 npObj; varying vec3 npNrm;
// Para a luz (abaixo): normal lisa, o quanto a pele deixa a luz passar e os poros.
vec3 npSoft = vec3(0.); vec3 npThrough = vec3(0.); float npPore = 1.;
vec4 npLay(sampler2D map, vec3 q, vec3 w){return texture2D(map,q.yz)*w.x+texture2D(map,q.zx)*w.y+texture2D(map,q.xy)*w.z;}
// Escorridos e fibras: sempre na vertical do corpo.
vec4 npHang(sampler2D map, vec3 q, vec3 w){return (texture2D(map,q.zy)*w.x+texture2D(map,q.xy)*w.z)/max(.001,w.x+w.z);}
// Inclinação do relevo, no espaço do corpo, com poros e manchas à parte.
vec3 npLean(vec3 q, vec3 w, out vec2 rest){
 vec4 a=texture2D(npSkin,q.yz),b=texture2D(npSkin,q.zx),c=texture2D(npSkin,q.xy);
 rest=a.ba*w.x+b.ba*w.y+c.ba*w.z;
 a.xy-=.5;b.xy-=.5;c.xy-=.5;
 return vec3(0.,a.xy)*w.x+vec3(b.y,0.,b.x)*w.y+vec3(c.xy,0.)*w.z;
}
`;
const paint = `#include <color_fragment>
 float npRough = npFinish.y, npMetal = 0.;
 vec3 npSlopes = vec3(0.);
 vec3 npAx = pow(abs(npNrm), vec3(4.)); npAx /= npAx.x + npAx.y + npAx.z;
 if (npChannel < -.5) {
  vec2 npA, npB;
  vec3 npMicro = npLean(npObj * 9.1, npAx, npA), npMeso = npLean(npObj.yzx * 2.3 + .31, npAx.yzx, npB).zxy;
  vec4 npWide = npLay(npWear, npObj * 1.13, npAx), npRun = npHang(npWear, npObj * vec3(1.9, 1.3, 1.9) + .17, npAx);
  vec3 npC = diffuseColor.rgb;
  if (npChannel < -2.8) {
   // Pano e couro: trama, encardido e manchas duras.
   float npThread = npHang(npWear, npObj * vec3(6.5, 5., 6.5), npAx).a;
   npC *= (.45 + .75 * npThread) * (.55 + .8 * npB.y);
   npC = mix(npC, vec3(.018, .003, .002), npRun.b * .75);
   npRough = clamp(npFinish.y + (npThread - .5) * .25 - npRun.b * .3, .25, 1.);
   npSlopes = npMicro * .7 + npMeso * .8;
   // Cabelo: o fio engole quase toda a luz.
   npPore = mix(.5, 1., npA.x) * (1. - npFinish.x);
  } else if (npChannel < -1.5) {
   // Vermelho puro é carne aberta; o resto é pele.
   float npRaw = smoothstep(.45, .8, (npC.r - npC.g) / (npC.r + .001)), npPlain = npFinish.x, npHide = (1. - npRaw) * (1. - npPlain);
   float npCav = npA.x * mix(1., npB.x, .7);
   // Livores: roxo onde o sangue assentou, amarelo de gordura e vermelhidão.
   vec3 npDead = npC * mix(vec3(.6, .5, .62), vec3(1.28, 1.2, .98), npB.y);
   npDead = mix(npDead, npC * vec3(1.35, .66, .56), smoothstep(.5, .95, npA.y) * .42);
   npDead = mix(npDead, npDead * vec3(.3, .36, .44), npWide.r * .62);
   npDead *= .8 * mix(.42, 1., npCav);
   // Sangue seco em escorridos e respingos, só em alguns pontos do corpo.
   npRun.b *= smoothstep(.52, .8, npB.y);
   npDead = mix(npDead, vec3(.016, .0025, .0016), npRun.b * .85);
   npC = mix(npC, npDead, npHide);
   // Músculo: fibras, sebo claro e coágulo.
   vec3 npMeat = npC * (.42 + .95 * npRun.a) * (.6 + .75 * npB.y);
   npMeat = mix(npMeat, npMeat * vec3(.34, .22, .32), npWide.r * .6);
   npMeat += vec3(.05, .026, .016) * smoothstep(.7, 1., npRun.a) * npB.y;
   npC = mix(npC, npMeat, npRaw * (1. - npPlain));
   npC = mix(npC, npC * (.62 + .62 * npB.y) * mix(.6, 1., npA.x), npPlain * .8);
   npRough = clamp(npFinish.y + ((.5 - npB.y) * .18 + (1. - npCav) * .22 - npRun.b * .3) * (1. - npPlain) , .07, 1.);
   npSlopes = (npMicro * mix(.55, .4, npRaw) + npMeso * mix(.95, .8, npRaw)) * (1. - .92 * npPlain);
   npPore = mix(1., mix(.25, 1., npCav), 1. - npPlain);
   npThrough = mix(vec3(.38, .13, .085), vec3(.34, .05, .03), npRaw) * (1. - .5 * npPlain);
  } else if (npFinish.y > .12) {
   // Ferro: ferrugem em crostas, arranhões e graxa; sangue por cima.
   float npCrust = smoothstep(.12, .6, npWide.g) , npOld = npCrust * smoothstep(.95, .3, npFinish.x);
   npC *= .5 + .75 * npB.y;
   npC = mix(npC, vec3(.075, .026, .011) * (.5 + 1.1 * npA.y), max(npOld, npCrust * .7));
   npC = mix(npC, vec3(.022, .003, .002), npRun.b * .8);
   npC *= mix(.5, 1., npA.x * npB.x);
   npMetal = npFinish.x * (1. - .85 * npCrust) * (1. - npRun.b);
   npRough = clamp(npFinish.y + npCrust * .35 + (.5 - npB.y) * .25 - npRun.b * .25, .2, 1.);
   npSlopes = npMicro * (.12 + .7 * npCrust) + npMeso * (.2 + .4 * npCrust);
   npPore = mix(.6, 1., npA.x);
  } else {
   npMetal = npFinish.x;
   npThrough = vec3(.4, .3, .2);
  }
  diffuseColor.rgb = npC;
 }`;
const relief = `#include <normal_fragment_maps>
 npSoft = normal;
 if (npChannel < -.5) {
  vec3 npX = dFdx(-vViewPosition), npY = dFdy(-vViewPosition), npR = cross(npY, normal), npS = cross(normal, npX);
  float npD = dot(npX, npR);
  normal = normalize(abs(npD) * normal - sign(npD) * (dot(npSlopes, dFdx(npObj)) * npR + dot(npSlopes, dFdy(npObj)) * npS));
 }`;
const lit = `if (npChannel > -.5) {
  float npCore = pow(clamp(normal.z, 0., 1.), 5.);
  totalEmissiveRadiance = vColor * (.35 + 1.4 * npCore) * npGlow * 1.6;
  diffuseColor.rgb *= .1;
  roughnessFactor = .3;
 }`;
// Luz próxima e luz própria atravessam a névoa como nos outros Firewalls.
const mist = `#ifdef USE_FOG
 #ifdef FOG_EXP2
  float fogFactor = 1.0 - exp(-fogDensity * fogDensity * vFogDepth * vFogDepth);
 #else
  float fogFactor = smoothstep(fogNear, fogFar, vFogDepth);
 #endif
 if (npChannel > -0.5) fogFactor *= .28;
 gl_FragColor.rgb = mix(gl_FragColor.rgb, fogColor, fogFactor);
#endif`;
// Pele não apaga a luz de uma vez: a borda da sombra passa do claro ao vermelho.
const direct = T.ShaderChunk.lights_physical_pars_fragment
  .replace(
    "reflectedLight.directSpecular += irradiance * BRDF_GGX(",
    "reflectedLight.directSpecular += irradiance * npPore * BRDF_GGX(",
  )
  .replace(
    "reflectedLight.directDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );",
    `vec3 npBent = clamp((dot(normalize(mix(geometryNormal, npSoft, .4)), directLight.direction) + npThrough) / (1. + npThrough), 0., 1.);
	reflectedLight.directDiffuse += npBent * mix(vec3(1.), npBent, npThrough) * directLight.color * BRDF_Lambert( material.diffuseColor );`,
  );

/** Troca o acabamento de um material padrão pelo de carne com textura. */
export function pelt(
  material: T.MeshStandardMaterial,
  accent: number,
  pulse: Float32Array,
) {
  void tan();
  const signal = { value: new T.Color(accent) },
    powerLevel = { value: pulse };
  material.customProgramCacheKey = () => "pelt";
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, {
      signal,
      powerLevel,
      npSkin: skin,
      npWear: wear,
    });
    shader.vertexShader =
      `attribute float channel; attribute vec2 finish; uniform float powerLevel[7];
varying vec2 npFinish; varying float npChannel; varying float npGlow; varying vec3 npObj; varying vec3 npNrm;
` +
      shader.vertexShader
        .replace(
          "#include <begin_vertex>",
          `#include <begin_vertex>
 npFinish = finish; npChannel = channel; npObj = position; npNrm = normal;
 npGlow = channel < 0. ? 0. : (channel < .5 ? .1 : powerLevel[int(channel) - 1]);`,
        )
        .replace(
          "#include <project_vertex>",
          `#include <project_vertex>
 if (channel > .5 && channel < 1.5) {
  // O olho aceso nunca some com a distância: longe, no breu, só ele aparece.
  float npFar = max(0., -mvPosition.z - 2.5);
  mvPosition.xyz += normalize(transformedNormal) * npFar * .0034;
  gl_Position = projectionMatrix * mvPosition;
  npGlow *= 1. + .12 * npFar;
 }`,
        );
    shader.fragmentShader = (head + shader.fragmentShader)
      .replace("#include <color_fragment>", paint)
      .replace(
        "#include <roughnessmap_fragment>",
        "float roughnessFactor = npRough;",
      )
      .replace(
        "#include <metalnessmap_fragment>",
        "float metalnessFactor = npMetal;",
      )
      .replace("#include <normal_fragment_maps>", relief)
      .replace("#include <emissivemap_fragment>", lit)
      .replace("#include <lights_physical_pars_fragment>", direct)
      .replace("#include <fog_fragment>", mist)
      .replace(
        "#include <opaque_fragment>",
        `// Um resto de luz do corredor: no breu fica a silhueta, nunca o corpo todo.
 if (npChannel < -.5) outgoingLight += diffuseColor.rgb * npPore * (vec3(.016, .019, .026) + signal * .03 * pow(1. - clamp(dot(npSoft, normalize(vViewPosition)), 0., 1.), 3.));
 #include <opaque_fragment>`,
      );
  };
}
