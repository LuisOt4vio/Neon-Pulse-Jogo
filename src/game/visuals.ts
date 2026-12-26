import type { Quality } from "./settings";
import { rackDepth } from "./rackDepth";
import { surface } from "./textures";
import { occluded, corridorHardware, nearby } from "./hardware";
import * as T from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import {
  at,
  cells,
  cell,
  center,
  isSealed,
  N,
  open,
  signSites,
  start,
} from "./maze";
import {
  bakeLamps,
  lampHalf,
  lampLevel,
  lampPlan,
  lampReach,
  lampSize,
  maxLamps,
} from "./lamps";
import { dressing, lampHeight, lampTilt, muralLayers } from "./dressing";
// Óptica compartilhada pela luz física e pelos materiais do labirinto.
export const torchOptics = {
  // Facho de lanterna de mão: miolo quente, borda suave e um halo largo e
  // fraco em volta (o "spill" do refletor), em vez de um disco recortado.
  angle: 0.3,
  penumbra: 0.6,
  spill: 0.78,
  range: 24,
  intensity: 68,
};
// Espaço da câmera -> espaço da lanterna. A luz sai da mão de Kai (abaixo e à
// direita do olho) e acompanha a mira com atraso; assim as sombras aparecem.
export const torchSpace = { value: new T.Matrix4() };
const rangeSquared = torchOptics.range ** 2;
const glsl = (n: number) => n.toFixed(6);
const torchGLSL = `
uniform vec3 beam;
uniform mat4 torchSpace;
vec3 torchPos(vec3 p){return (torchSpace*vec4(p,1.)).xyz;}
float torchCone(vec3 pos){
 float angle2=dot(pos.xy,pos.xy)/max(.001,pos.z*pos.z);
 float core=1.-smoothstep(${glsl(Math.tan(torchOptics.angle * (1 - torchOptics.penumbra)) ** 2)},${glsl(Math.tan(torchOptics.angle) ** 2)},angle2);
 float spill=1.-smoothstep(${glsl(Math.tan(torchOptics.angle * 0.7) ** 2)},${glsl(Math.tan(torchOptics.spill) ** 2)},angle2);
 // Imperfeições do refletor: ponto quente no centro e anéis tênues.
 float hot=1.+.5*(1.-smoothstep(0.,${glsl(Math.tan(torchOptics.angle * 0.28) ** 2)},angle2));
 float rings=.9+.1*sin(sqrt(angle2)*58.);
 return step(.01,-pos.z)*(core*hot*rings*.82+spill*.2);
}
// Faixas de neon com defeito: trechos mortos, trechos piscando e brilho
// irregular. Perto do Firewall elas gaguejam: um aviso antes de ele aparecer.
uniform float neonDecay;
uniform vec3 neonThreat;
uniform float neonCalm;
uniform float neonClock;
float npHash(float n){return fract(sin(n*12.9898)*43758.5453);}
float npNeon(vec3 w){
 vec2 seg=floor((w.xz+vec2(.37,.61))/1.73);
 float h=npHash(dot(seg,vec2(1.,57.31))+neonDecay*13.);
 float h2=fract(h*91.7);
 float dead=step(h,neonDecay);
 float flick=step(h,neonDecay+.13)*(1.-dead);
 float r=npHash(floor(neonClock*(6.+h2*13.))+h*311.);
 float on=mix(1.,step(.38,r)*(.55+.45*r),flick*(1.-neonCalm));
 float near=neonThreat.z*(1.-smoothstep(2.5,11.,distance(w.xz,neonThreat.xy)));
 float tr=npHash(floor(neonClock*24.+h*50.)+7.);
 on*=mix(1.,mix(step(.5,tr)*.95+.05,.45,neonCalm),near);
 return mix((.5+.5*h2)*on,.025,dead);
}
// Lâmpadas do andar, já calculadas num mapa. Com o Firewall por perto elas
// se apagam em volta dele: a escuridão que anda pelo corredor é o aviso.
uniform sampler2D lampMap;
uniform vec4 lampAt[${maxLamps}];
uniform vec3 lampNow[${maxLamps}];
float npDread(vec3 w){
 float near=neonThreat.z*(1.-smoothstep(3.,14.,distance(w.xz,neonThreat.xy)));
 float tr=npHash(floor(neonClock*17.)+3.);
 return 1.-near*mix(.94-.5*step(.74,tr),.6,neonCalm);
}
// Luz de um tubo: o mapa diz qual lâmpada este ponto enxerga e quanto dela;
// a queda sai da distância real até o ponto mais próximo do tubo.
vec3 npLamp(vec3 w,vec3 n){
 vec2 uv=(w.xz/${glsl(cell)}+.5)/${glsl(N)};
 float seen=texture2D(lampMap,uv).r;
 if(seen<.004)return vec3(0.);
 int k=int(texelFetch(lampMap,ivec2(uv*${glsl(lampSize)}),0).g*255.+.5);
 vec4 lamp=lampAt[k];
 vec2 along=lamp.zw*clamp(dot(w.xz-lamp.xy,lamp.zw),-${glsl(lampHalf)},${glsl(lampHalf)});
 vec3 d=vec3(lamp.x+along.x,${glsl(lampHeight)},lamp.y+along.y)-w;
 float r2=dot(d,d);
 float far=max(0.,1.-r2/${glsl(lampReach * lampReach)});
 float lit=max(0.,(dot(n,d)*inversesqrt(r2)+.22)/1.22);
 // A calha tapa o que está acima do tubo; sobra o rebatido das paredes.
 lit*=smoothstep(-.12,.35,d.y);
 return lampNow[k]*(seen*far*far*(lit*8.5/(r2+1.6)+.06));
}
// Ruído de volume para sujar peças sem gastar textura.
float npGrain(vec3 p){
 vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
 float n=dot(i,vec3(1.,57.,113.));
 return mix(mix(mix(npHash(n),npHash(n+1.),f.x),mix(npHash(n+57.),npHash(n+58.),f.x),f.y),
  mix(mix(npHash(n+113.),npHash(n+114.),f.x),mix(npHash(n+170.),npHash(n+171.),f.x),f.y),f.z);
}
// Chiado de tela: grão fino, linhas e uma faixa que rola.
float npStatic(vec3 w){
 float x=floor((w.x+w.z)*70.),y=floor(w.y*70.),t=floor(neonClock*mix(14.,2.,neonCalm));
 float grain=npHash(x*1.7+y*37.1+t*5.3);
 float roll=smoothstep(.25,0.,abs(fract(w.y*.9+neonClock*.21)-.5));
 return (.08+.92*grain*grain*grain)*(.45+.55*step(.5,fract(y*.5)))+.3*roll;
}
float flashlight(float r2,float cone){
 float range=max(0.,1.-r2/${rangeSquared}.);
 #ifdef NP_LEAN
   return 1.62*beam.z*cone*range/(r2*(1.+.25*sqrt(r2)));
 #else
   range*=2.-range;
   return beam.z*cone*range*range/(r2*sqrt(sqrt(r2)));
 #endif
}
`;
const muralGLSL = `
uniform sampler2D inkAtlas;
uniform highp sampler2D inkFaces;
varying vec3 npLocal;
flat varying ivec2 npFaceId;
vec4 npMural(){
 vec4 ink=vec4(0.);
 vec2 dx=dFdx(npLocal.xy),dy=dFdy(npLocal.xy);
 for(int k=0;k<${muralLayers};k++){
  ivec2 id=npFaceId+ivec2(k,0);
  vec4 box=texelFetch(inkFaces,id+ivec2(0,1),0);
  if(box.z<=0.)break;
  vec4 turn=texelFetch(inkFaces,id+ivec2(0,2),0);
  mat2 spin=mat2(turn.x,-turn.y,turn.y,turn.x);
  vec2 q=spin*(npLocal.xy-box.xy)/box.zw+.5;
  if(q.x<=0.||q.y<=0.||q.x>=1.||q.y>=1.)continue;
  vec4 rect=texelFetch(inkFaces,id,0);
  vec2 scale=rect.zw/box.zw;
  vec4 c=textureGrad(inkAtlas,rect.xy+q*rect.zw,spin*dx*scale,spin*dy*scale);
  // Nas frestas fundas entra menos tinta do que nas faces salientes.
  c.a=smoothstep(.04,.72,c.a)*mix(.62,1.,smoothstep(.0,.05,npLocal.z));
  ink.rgb=mix(ink.rgb,c.rgb*turn.z,ink.a>0.?c.a:1.);
  ink.a=max(ink.a,c.a);
 }
 return ink;
}
`;
export function haloTexture() {
  const c = document.createElement("canvas");
  c.width = c.height = 128;
  const p = c.getContext("2d")!,
    g = p.createRadialGradient(64, 64, 0, 64, 64, 64);
  for (const [s, a] of [
    [0, 1],
    [0.13, 0.66],
    [0.33, 0.25],
    [0.65, 0.06],
    [1, 0],
  ])
    g.addColorStop(s, "rgba(255,255,255," + a + ")");
  p.fillStyle = g;
  p.fillRect(0, 0, 128, 128);
  return new T.CanvasTexture(c);
}
let emergencyPlate: T.CanvasTexture | undefined;
// Placa de emergência encardida, rachada e gasta. O amarelo sujo e a tinta
// falhada lembram sinalização industrial antiga, não um letreiro de neon.
function emergencySignTexture() {
  if (emergencyPlate) return emergencyPlate;
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 72;
  const p = c.getContext("2d")!;
  p.fillStyle = "#0d0c0a";
  p.fillRect(0, 0, 256, 72);
  // Moldura de metal oxidado.
  const frame = p.createLinearGradient(0, 0, 0, 72);
  frame.addColorStop(0, "#403a30");
  frame.addColorStop(0.5, "#25211b");
  frame.addColorStop(1, "#15130f");
  p.fillStyle = frame;
  p.fillRect(2, 2, 252, 68);
  // Painel translúcido amarelado, com sujeira e iluminação irregular.
  const lens = p.createLinearGradient(0, 6, 0, 66);
  lens.addColorStop(0, "#9a7c3d");
  lens.addColorStop(0.35, "#8a6c31");
  lens.addColorStop(0.72, "#6f5327");
  lens.addColorStop(1, "#433216");
  p.fillStyle = lens;
  p.fillRect(7, 8, 242, 56);
  const shade = p.createLinearGradient(7, 0, 249, 0);
  shade.addColorStop(0, "rgba(8,7,5,.72)");
  shade.addColorStop(0.11, "rgba(8,7,5,0)");
  shade.addColorStop(0.88, "rgba(8,7,5,0)");
  shade.addColorStop(1, "rgba(8,7,5,.78)");
  p.fillStyle = shade;
  p.fillRect(7, 8, 242, 56);
  // Listras de alerta nas pontas, gastas.
  p.save();
  p.beginPath();
  p.rect(9, 10, 20, 52);
  p.clip();
  p.fillStyle = "#2a2317";
  for (let i = -60; i < 80; i += 14) {
    p.beginPath();
    p.moveTo(9 + i, 62);
    p.lineTo(21 + i, 62);
    p.lineTo(45 + i, 10);
    p.lineTo(33 + i, 10);
    p.fill();
  }
  p.restore();
  p.fillStyle = "#b99b5b";
  p.beginPath();
  p.moveTo(38, 36);
  p.lineTo(54, 22);
  p.lineTo(54, 31);
  p.lineTo(68, 31);
  p.lineTo(68, 41);
  p.lineTo(54, 41);
  p.lineTo(54, 50);
  p.closePath();
  p.fill();
  p.font = "bold 26px monospace";
  p.textAlign = "left";
  p.fillStyle = "#d3b777";
  p.font = "bold 22px monospace";
  p.fillText("ELEVADOR", 74, 43);
  p.font = "bold 10px monospace";
  p.fillStyle = "#8e7440";
  p.fillText("EMERGÊNCIA // K-09", 79, 57);
  // Tinta falhada, sujeira, óleo e rachaduras por cima do painel.
  let s = 913;
  const r = () => (s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296;
  for (let i = 0; i < 34; i++) {
    const x = 7 + r() * 242,
      y = 8 + r() * 56;
    p.fillStyle = `rgba(10,8,6,${0.12 + r() * 0.36})`;
    p.beginPath();
    p.ellipse(x, y, 2 + r() * 16, 1 + r() * 7, r() * 3, 0, Math.PI * 2);
    p.fill();
  }
  for (let i = 0; i < 9; i++) {
    const x = 8 + r() * 238,
      y = 12 + r() * 34,
      len = 8 + r() * 26;
    const drip = p.createLinearGradient(0, y, 0, y + len);
    drip.addColorStop(0, `rgba(12,9,6,${0.25 + r() * 0.25})`);
    drip.addColorStop(1, "rgba(12,9,6,0)");
    p.fillStyle = drip;
    p.fillRect(x, y, 0.8 + r() * 2.2, len);
  }
  p.strokeStyle = "rgba(10,7,5,.8)";
  p.lineWidth = 1.5;
  p.beginPath();
  p.moveTo(182, 8);
  p.lineTo(188, 23);
  p.lineTo(181, 36);
  p.lineTo(194, 48);
  p.lineTo(190, 64);
  p.stroke();
  p.strokeStyle = "rgba(208,182,124,.26)";
  for (let i = 0; i < 10; i++) {
    p.lineWidth = 0.6 + r() * 0.9;
    const x = 26 + r() * 202,
      y = 11 + r() * 49;
    p.beginPath();
    p.moveTo(x, y);
    p.lineTo(x + (r() - 0.5) * 46, y + (r() - 0.5) * 15);
    p.stroke();
  }
  // Cantos corroídos.
  p.fillStyle = "rgba(72,38,18,.4)";
  p.beginPath();
  p.ellipse(10, 11, 12, 8, 0.4, 0, Math.PI * 2);
  p.fill();
  p.beginPath();
  p.ellipse(247, 62, 13, 9, 0.3, 0, Math.PI * 2);
  p.fill();
  emergencyPlate = new T.CanvasTexture(c);
  emergencyPlate.colorSpace = T.SRGBColorSpace;
  return emergencyPlate;
}
function hash01(n: number) {
  const s = Math.sin(n * 12.9898) * 43758.5453;
  return s - Math.floor(s);
}
export function architecture(
  scene: T.Group,
  neon: T.Color,
  level: number,
  anisotropy: number,
  quality: Quality,
  /** Quantidade e distância dos objetos, separado da nitidez das paredes. */
  far: Quality,
  seed = 0,
) {
  const lamps = lampPlan(level, seed);
  const lampMap = new T.DataTexture(bakeLamps(lamps), lampSize, lampSize);
  lampMap.magFilter = lampMap.minFilter = T.LinearFilter;
  lampMap.needsUpdate = true;
  const lampAt = Array.from({ length: maxLamps }, (_, i) => {
    const lamp = lamps[i];
    return lamp
      ? new T.Vector4(lamp.x, lamp.z, +lamp.alongX, +!lamp.alongX)
      : new T.Vector4();
  });
  const lampNow = Array.from({ length: maxLamps }, () => new T.Vector3());
  // Cada setor tem a sua luz doente.
  const lampTint = new T.Color(
    [0xb4dcc4, 0xe2b06a, 0xa8b4d0, 0xb6cc8c, 0x86b2dc, 0xd07a58, 0xe29a48][
      level
    ],
  );
  const faces: number[] = [];
  const faceAngles: number[] = [];
  const alarm = new T.Vector2(1, 0);
  const clock = { value: 0 };
  const calmUniform = { value: 0 };
  const threat = new T.Vector3();
  const H = 4.15;
  const walls: T.BufferGeometry[] = [],
    floors: T.BufferGeometry[] = [],
    edges: T.BufferGeometry[] = [];
  const mounts: (T.Matrix4 | null)[] = [];
  const wallPlane = new T.PlaneGeometry(cell, H);
  const line = new T.EdgesGeometry(new T.PlaneGeometry(cell, H - 0.39));
  for (const i of cells) {
    const { x, z } = at(i);
    const tile = new T.PlaneGeometry(cell, cell).rotateX(-Math.PI / 2);
    const mask = [-N, 1, N, -1].map((d) => (open(i + d) ? 0 : 1));
    // O vão do elevador substitui a face leste da célula central.
    if (i === center) mask[1] = 0;
    // A porta de chegada (arrival.ts) substitui a face +z da célula inicial.
    if (i === start) mask[2] = 0;
    tile.setAttribute(
      "sides",
      new T.Float32BufferAttribute([...mask, ...mask, ...mask, ...mask], 4),
    );
    // O atlas do piso cobre 2 x 2 células e corre em coordenadas de mundo,
    // sem emenda; tileUv continua local para os reflexos de borda.
    const tileUv = tile.attributes.uv,
      localUv: number[] = [];
    for (let v = 0; v < tileUv.count; v++)
      localUv.push(tileUv.getX(v), tileUv.getY(v));
    tile.translate(x, 0, z);
    const tilePos = tile.attributes.position;
    for (let v = 0; v < tileUv.count; v++)
      tileUv.setXY(
        v,
        tilePos.getX(v) / (2 * cell),
        tilePos.getZ(v) / (2 * cell),
      );
    tile.setAttribute("tileUv", new T.Float32BufferAttribute(localUv, 2));
    floors.push(tile);
    mask.forEach((solid, k) => {
      if (!solid) return;
      const angle = (-k * Math.PI) / 2,
        dx = Math.sin(angle),
        dz = Math.cos(angle);
      faces.push(i);
      faceAngles.push(angle);
      // Corredor lacrado: a porta soldada toma o lugar dos racks.
      mounts.push(
        isSealed(i, [-N, 1, N, -1][k])
          ? null
          : new T.Matrix4()
              .makeRotationY(angle)
              .setPosition(x - (dx * cell) / 2, H / 2, z - (dz * cell) / 2),
      );
      walls.push(
        wallPlane
          .clone()
          .rotateY(angle)
          .translate(x - (dx * cell) / 2, H / 2, z - (dz * cell) / 2),
      );
      edges.push(
        line
          .clone()
          .rotateY(angle)
          .translate(
            x - dx * (cell / 2 - 0.009),
            H / 2,
            z - dz * (cell / 2 - 0.009),
          ),
      );
    });
  }
  // Luz física nos relevos, emissão e reflexos de borda no mesmo passe.
  const beam = { value: new T.Vector3() };
  // Andares mais profundos têm mais faixas mortas: a rede está se desfazendo.
  const neonUniforms = {
    torchSpace,
    neonDecay: { value: 0.34 + level * 0.06 },
    neonThreat: { value: threat },
    neonCalm: calmUniform,
    neonClock: clock,
    lampMap: { value: lampMap },
    lampAt: { value: lampAt },
    lampNow: { value: lampNow },
  };
  function corridorMetal(vertexColors: boolean, props = false, grimy = props) {
    const material = new T.MeshBasicMaterial({ vertexColors });
    material.onBeforeCompile = (shader) => {
      shader.uniforms.beam = beam;
      Object.assign(shader.uniforms, neonUniforms);
      shader.vertexShader =
        "varying vec4 hardwareEye;varying vec3 npWorld;varying vec3 npNormal;\n" +
        (props ? "attribute float glow;varying float npGlow;\n" : "") +
        shader.vertexShader.replace(
          "#include <project_vertex>",
          `#include <project_vertex>
      vec3 facing=normalize(normalMatrix*normal);
      hardwareEye=vec4(mvPosition.xyz,max(0.,-dot(mvPosition.xyz,facing)));
      npWorld=(modelMatrix*vec4(transformed,1.)).xyz;
      npNormal=mat3(modelMatrix)*normal;
      ${props ? "npGlow=glow;" : ""}`,
        );
      shader.fragmentShader =
        torchGLSL +
        "\nvarying vec4 hardwareEye;varying vec3 npWorld;varying vec3 npNormal;\n" +
        (props ? "varying float npGlow;\n" : "") +
        shader.fragmentShader.replace(
          "#include <opaque_fragment>",
          `${
            grimy
              ? `// Sujeira grossa, grão fino e, no que é carne, um brilho molhado.
      float dirt=npGrain(npWorld*5.3)*.62+npGrain(npWorld*19.)*.38;
      float raw=smoothstep(.012,.05,outgoingLight.r-outgoingLight.g*1.9);
      float crease=smoothstep(.2,.72,dirt);
      outgoingLight*=mix(.5+.55*crease,.1+1.2*crease*crease,raw);
      outgoingLight*=.55+.45*smoothstep(0.,.55,npWorld.y+dirt*.3);
      float slick=raw*smoothstep(.66,.86,npGrain(npWorld*31.))*.045;`
              : ""
          }
      vec3 tp=torchPos(hardwareEye.xyz);
      float r2=max(.04,dot(tp,tp));
      float hit=flashlight(r2,torchCone(tp))*hardwareEye.w*1.65;
      hit/=1.+hit*.8;
      outgoingLight*=vec3(.004,.005,.007)+hit*${props ? "vec3(.62,.61,.56)" : "vec3(.4,.47,.52)"}+npLamp(npWorld,normalize(npNormal))*${props ? "1.5" : "1.1"}${props ? "+npGlow*npStatic(npWorld)*npDread(npWorld)" : ""};
      ${grimy ? "outgoingLight+=slick*(hit*vec3(.8,.72,.66)+npLamp(npWorld,normalize(npNormal)));" : ""}

      #include <opaque_fragment>`,
        );
    };
    material.customProgramCacheKey = () =>
      (props ? "floor-props" : "corridor-metal") + (grimy ? "-grime" : "");
    return material;
  }
  const updateHardware = corridorHardware(scene, corridorMetal(true), H);
  const hardwareVisible = new Uint8Array(N * N);
  const variants: ((q: Quality) => void)[] = [];
  // Pinturas das paredes: uma linha de dados por face, lida no shader dos
  // racks. A tinta cai sobre gavetas, trilhos e cabos em vez de pairar.
  const decor = dressing(level, seed, lamps, far === "low");
  const inkWidth = N * 4 * muralLayers,
    inkData = new Float32Array(inkWidth * N * 3 * 4),
    inkCount = new Map<number, number>();
  for (const m of decor.murals) {
    const column = ((m.cell % N) * 4 + m.wall) * muralLayers,
      row = Math.floor(m.cell / N) * 3,
      id = row * inkWidth + column,
      layer = inkCount.get(id) ?? 0;
    inkCount.set(id, layer + 1);
    const write = (line: number, values: number[]) =>
      inkData.set(values, ((row + line) * inkWidth + column + layer) * 4);
    const [x, y, w, h] = m.rect;
    write(0, [
      (x + 2) / 1024,
      1 - (y + h - 2) / 2048,
      (w - 4) / 1024,
      (h - 4) / 2048,
    ]);
    write(1, [m.x, m.y, m.w, m.h]);
    write(2, [Math.cos(m.turn), Math.sin(m.turn), m.tone, 0]);
  }
  const inkFaces = new T.DataTexture(
    inkData,
    inkWidth,
    N * 3,
    T.RGBAFormat,
    T.FloatType,
  );
  inkFaces.needsUpdate = true;
  const inkUniforms = {
    inkAtlas: { value: decor.map },
    inkFaces: { value: inkFaces },
  };
  // `backing` é a chapa atrás dos racks: fica quase apagada para que as
  // frestas entre módulos e as quinas leiam como sombra sólida, nunca como um
  // vão iluminado atrás da parede.
  function metal(floor: boolean, backing = false) {
    const material = new T.MeshStandardMaterial();
    const configure = (q: Quality) => {
      const maps = surface(floor ? "deck" : "server", level, anisotropy, q);
      material.setValues(maps);
      if (q === "low") {
        material.bumpMap = material.roughnessMap = null;
        material.roughness = 0.7;
      }
      material.needsUpdate = true;
    };
    variants.push(configure);
    configure(quality);
    material.customProgramCacheKey = () =>
      (floor ? "deck" : "server") +
      (backing ? "-back" : "") +
      (quality === "low" ? "-low" : "");
    material.onBeforeCompile = (s) => {
      s.uniforms.neon = { value: neon };
      s.uniforms.beam = beam;
      s.uniforms.clock = clock;
      s.uniforms.alarm = { value: alarm };
      Object.assign(s.uniforms, neonUniforms, inkUniforms);
      s.vertexShader =
        "varying vec4 eye;\nvarying vec3 npWorld;varying vec3 npNormal;\n#ifdef USE_INSTANCING\nattribute float alloy;\nvarying vec3 npLocal;flat varying ivec2 npFaceId;\n#endif\n" +
        (!floor ? "varying float wire;\n" : "") +
        (floor
          ? "attribute vec4 sides; attribute vec2 tileUv; varying vec4 mask; varying vec2 tileLocal;"
          : "") +
        "\n" +
        s.vertexShader.replace(
          "#include <project_vertex>",
          `#include <project_vertex>
        #ifdef USE_INSTANCING
          npWorld=(modelMatrix*instanceMatrix*vec4(transformed,1.)).xyz;
        #else
          npWorld=(modelMatrix*vec4(transformed,1.)).xyz;
        #endif
        #ifdef USE_INSTANCING
          wire=alloy;
          mat3 axes=mat3(instanceMatrix);
          // Qual parede é esta: a célula de onde ela é vista e o lado.
          vec3 facing=normalize(axes[2]);
          ivec2 spot=ivec2(floor((instanceMatrix[3].xz+facing.xz*${glsl(cell / 2)})/${glsl(cell)}+.5));
          int side=abs(facing.z)>.5?(facing.z>0.?0:2):(facing.x<0.?1:3);
          npFaceId=ivec2((spot.x*4+side)*${muralLayers},spot.y*3);
          npLocal=vec3(position.x,position.y+${glsl(H / 2)},position.z);
          vec3 axisLength=vec3(dot(axes[0],axes[0]),dot(axes[1],axes[1]),dot(axes[2],axes[2]));
          vec3 n=normalize(mat3(modelViewMatrix)*axes*(normal/max(axisLength,vec3(.003))));
          // Faces laterais das trilhas (normal.z ~ 0) ficam na sombra: antes
          // recebiam a mesma luz da frente e viravam frestas claras nas quinas.
          npNormal=axes*(normal/max(axisLength,vec3(.003)));
          float rimFace=mix(.08,1.,smoothstep(.12,.68,abs(normal.z)));
          eye=vec4(mvPosition.xyz,abs(dot(mvPosition.xyz,n))*rimFace);
        #else
          ${floor ? "" : "wire=0.;"}
          npNormal=mat3(modelMatrix)*normal;
          eye=vec4(mvPosition.xyz,abs(dot(position-cameraPosition,normal)));
        #endif
        ${floor ? "mask=sides; tileLocal=tileUv;" : ""}`,
        );
      s.fragmentShader =
        (quality === "low" ? "#define NP_LEAN\n" : "") +
        torchGLSL +
        "\nvarying vec4 eye;varying vec3 npWorld;varying vec3 npNormal;" +
        (floor || backing ? "" : muralGLSL) +
        (!floor ? "varying float wire;" : "") +
        "uniform vec3 neon;uniform float clock;uniform vec2 alarm;" +
        (floor ? "varying vec4 mask; varying vec2 tileLocal;" : "") +
        "\n" +
        s.fragmentShader
          .replace(
            "#include <map_fragment>",
            floor || backing
              ? "#include <map_fragment>"
              : `#include <map_fragment>
        vec4 ink=npMural();
        diffuseColor.rgb=mix(diffuseColor.rgb,ink.rgb,ink.a);
        diffuseColor.a*=1.-ink.a;`,
          )
          .replace(
            "#include <shadowmap_pars_fragment>",
            "#include <shadowmap_pars_fragment>\n#include <shadowmask_pars_fragment>",
          )
          .replace(
            "#include <opaque_fragment>",
            `
        vec3 tp=torchPos(eye.xyz);
        float r2=max(.04,dot(tp,tp));
        float cone=torchCone(tp);
        float strip=npNeon(npWorld);
        float light=flashlight(r2,cone)*eye.w;
        #ifndef NP_LEAN
          light*=${floor ? "1.35" : "1.4"};
        #endif
        // Compressão suave do miolo do facho: evita estourar o relevo em
        // branco a curta distância e mantém a queda para as bordas.
        light=light/(1.+light*.42);
        #ifdef USE_SHADOWMAP
          light*=mix(.16,1.,getShadowMask());
        #endif
        vec3 albedo=diffuseColor.rgb;
        ${
          floor
            ? ""
            : `
        light*=(.25+.75*min(1.,eye.w*inversesqrt(r2)));
        light+=.34*flashlight(r2,cone)*sqrt(r2);
        if(wire>.5){
          // Cabos usam UV neutro (0.5,0.5); sem essa cor fixa o texel claro
          // do atlas virava uma faixa cinza que parecia um vão na parede.
          albedo=wire>1.5?vec3(.085,.04,.018):vec3(.024,.033,.045);
          ${backing ? "" : "albedo=mix(albedo,ink.rgb,ink.a);"}
          diffuseColor.rgb=albedo;
          diffuseColor.a=0.;
        }
        `
        }
        // Sem relevo e sem sombras, basta o facho analítico. O compilador
        // elimina o cálculo físico da luz que não participa da cor final.
        #if defined(USE_BUMPMAP) || defined(USE_SHADOWMAP)
          vec3 direct=outgoingLight*cone;
        #else
          vec3 direct=albedo*min(light,2.)*.18;
        #endif
        ${floor ? "" : "if(wire>.5) direct*=smoothstep(81.,256.,r2);"}
        outgoingLight=albedo*(${backing ? "vec3(.006,.008,.01)" : floor ? "vec3(.004,.006,.009)" : "vec3(.004,.006,.009)"}+vec3(.57,.57,.53)*light*${backing ? ".1" : floor ? ".74" : ".51"})+direct/(1.+direct*.95)*${backing ? ".03" : floor ? ".26" : ".22"};
        ${
          floor
            ? `
        vec4 d=vec4(1.-tileLocal.y,1.-tileLocal.x,tileLocal.y,tileLocal.x);
        vec4 reflection=max(1.-2.1*d,0.);
        reflection*=reflection;
        float wet=diffuseColor.a;
        outgoingLight+=neon*strip*dot(mask,reflection*reflection)*(.001+albedo.r*.03+.018*wet);
        #ifndef NP_LEAN
        outgoingLight+=wet*vec3(.016,.034,.044)*min(light,1.65);
        #endif
        `
            : `
        float led=smoothstep(.035,.4,albedo.g-albedo.r);
        float warmth=smoothstep(.13,.55,albedo.r-albedo.b);
        #ifdef NP_LEAN
        outgoingLight+=albedo*(alarm.x*led*.05);
        #else
        float tick=fract(clock*.7+floor(vMapUv.y*47.)*.618+floor(vMapUv.x*24.)*.43);
        outgoingLight+=albedo*(alarm.x*(led*(.019+(.085+.17*alarm.y)*step(.67,mix(tick,fract(tick*3.),alarm.y)))+warmth*.075));
        #endif
        outgoingLight+=neon*(diffuseColor.a*.24*strip+led*.016*alarm.x);
        `
        }
        vec3 lampLight=npLamp(npWorld,normalize(npNormal));
        outgoingLight+=albedo*lampLight*${floor ? "1.5" : backing ? ".45" : "1.7"};
        ${floor ? "outgoingLight+=diffuseColor.a*lampLight*.05;" : ""}
        outgoingLight+=vec3(.00010,.00014,.00020);
        #include <opaque_fragment>
      `,
          );
    };
    return material;
  }
  const border = new T.LineBasicMaterial({ transparent: true, opacity: 0.04 });
  border.color = neon;
  const ceilingMaterial = corridorMetal(false);
  const roofTexture = (q: Quality) => {
    ceilingMaterial.map = surface("roof", level, anisotropy, q).map;
    ceilingMaterial.needsUpdate = true;
  };
  roofTexture(quality);
  variants.push(roofTexture);
  const ceiling = new T.Mesh(
    new T.PlaneGeometry(N * cell, N * cell),
    ceilingMaterial,
  );
  ceiling.rotation.x = Math.PI / 2;
  ceiling.position.set(((N - 1) * cell) / 2, H, ((N - 1) * cell) / 2);
  const wall = mergeGeometries(walls),
    floor = mergeGeometries(floors),
    edge = mergeGeometries(edges);
  const updates = [
    nearby(
      wall,
      faces,
      faces.map((_, i) => 6 * (i + 1)),
    ),
    nearby(
      floor,
      cells,
      cells.map((_, i) => 6 * (i + 1)),
    ),
    nearby(
      edge,
      faces,
      faces.map((_, i) => 8 * (i + 1)),
    ),
  ];
  const visible = new Uint8Array(N * N);
  // Objetos e pinturas do setor: duas malhas, recortadas por célula.
  const props = new T.Mesh(decor.solid, corridorMetal(true, true));
  props.name = "floor-props";
  const paintings = corridorMetal(true, true, false);
  paintings.map = decor.map;
  paintings.transparent = true;
  paintings.depthWrite = false;
  paintings.polygonOffset = true;
  paintings.polygonOffsetFactor = paintings.polygonOffsetUnits = -2;
  const decals = new T.Mesh(decor.decals, paintings);
  decals.name = "floor-paintings";
  decals.renderOrder = 1;
  updates.push(decor.update);
  scene.add(props, decals);
  // Tubos acesos. Somem junto com a célula: antes continuavam desenhados
  // além do alcance das paredes e boiavam no escuro.
  const tubes = new T.InstancedMesh(
    new T.BoxGeometry(lampHalf * 2, 0.04, 0.05),
    new T.MeshBasicMaterial(),
    lamps.length,
  );
  const tubePose = new T.Object3D();
  lamps.forEach((lamp, i) => {
    tubePose.position.set(lamp.x, lampHeight, lamp.z);
    tubePose.rotation.set(0, lamp.alongX ? 0 : Math.PI / 2, 0);
    tubePose.rotateZ(lampTilt(lamp));
    tubePose.updateMatrix();
    tubes.setMatrixAt(i, tubePose.matrix);
    tubes.setColorAt(i, new T.Color(0));
  });
  tubes.frustumCulled = false;
  tubes.name = "lamp-tubes";
  // Ar iluminado: um plano por lâmpada, sempre de frente para a câmera, com
  // halo no tubo e um cone macio que se apaga antes das bordas e com a
  // distância. Não usa a névoa da cena, que somaria cor no lugar de apagar.
  const airShow = new Float32Array(lamps.length);
  const airGeometry = new T.PlaneGeometry(1, 1);
  const airSeen = new T.InstancedBufferAttribute(airShow, 1);
  airGeometry.setAttribute("seen", airSeen);
  const air = new T.InstancedMesh(
    airGeometry,
    new T.ShaderMaterial({
      uniforms: { lampAt: { value: lampAt }, lampNow: { value: lampNow } },
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
      vertexShader: `attribute float seen;uniform vec4 lampAt[${maxLamps}];uniform vec3 lampNow[${maxLamps}];
varying vec2 p;varying vec3 tone;varying float span;
void main(){
 vec4 lamp=lampAt[gl_InstanceID];
 vec2 look=lamp.xy-cameraPosition.xz;float d=length(look);
 vec2 right=vec2(-look.y,look.x)/max(d,.01);
 p=vec2(position.x*5.2,(position.y+.5)*${glsl(H - 0.12)});
 span=abs(dot(right,lamp.zw))*${glsl(lampHalf)};
 tone=lampNow[gl_InstanceID]*seen*exp(-d*d*.0024)*smoothstep(1.1,3.6,d);
 gl_Position=projectionMatrix*viewMatrix*vec4(lamp.x+right.x*p.x,p.y,lamp.y+right.y*p.x,1.);
}`,
      fragmentShader: `varying vec2 p;varying vec3 tone;varying float span;
float grain(vec2 v){return fract(sin(dot(v,vec2(12.9898,78.233)))*43758.5453);}
void main(){
 float side=max(0.,abs(p.x)-span),drop=${glsl(lampHeight)}-p.y;
 float halo=exp(-length(vec2(side,drop))*4.2)*.34;
 float wide=.12+max(0.,drop)*.3;
 float cone=exp(-side*side/(wide*wide))*smoothstep(0.,.25,drop)*exp(-max(0.,drop)*.8)*.085;
 float rim=1.-smoothstep(.8,2.55,abs(p.x));
 float a=(halo+cone)*rim+(grain(gl_FragCoord.xy)-.5)*.004;
 gl_FragColor=vec4(tone*max(0.,a),1.);
 #include <colorspace_fragment>
}`,
    }),
    lamps.length,
  );
  air.frustumCulled = false;
  air.name = "lamp-air";
  air.renderOrder = 3;
  scene.add(tubes, air);
  const lampColor = new T.Color(),
    lampRed = new T.Color(1, 0.055, 0.035);

  const trim = new T.LineSegments(edge, border);
  const wallMesh = new T.Mesh(wall, metal(false, true));
  const rackMaterial = metal(false);
  // Os puxadores próximos usam as mesmas gavetas do lote distante.
  function layer(fittings: boolean) {
    const mesh = new T.InstancedMesh(
      rackDepth(level, H, fittings, !fittings && far === "low"),
      rackMaterial,
      mounts.length,
    );
    mesh.frustumCulled = false;
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
    mesh.name = fittings ? "rack-fittings" : "rack-structure";
    mesh.renderOrder = fittings ? -3 : -2;
    mesh.count = 0;
    scene.add(mesh);
    return mesh;
  }
  const relief = layer(false),
    fittings = layer(true);
  const local: T.Matrix4[] = [];
  const faded = new T.Matrix4();
  function place(mesh: T.InstancedMesh, mount: T.Matrix4, amount: number) {
    faded.copy(mount);
    faded.elements[8] *= amount;
    faded.elements[10] *= amount;
    mesh.setMatrixAt(mesh.count++, faded);
  }
  function upload(mesh: T.InstancedMesh) {
    mesh.visible = mesh.count > 0;
    if (!mesh.visible) return;
    mesh.instanceMatrix.clearUpdateRanges();
    mesh.instanceMatrix.addUpdateRange(0, mesh.count * 16);
    mesh.instanceMatrix.needsUpdate = true;
  }
  wallMesh.renderOrder = -1;
  // A matriz só muda com o ponto de vista ou a qualidade.
  let prevX = NaN,
    prevZ = NaN,
    prevYaw = NaN,
    prevPitch = NaN,
    prevAspect = NaN,
    prevScale = NaN;
  let lean = false;
  let last = -1;
  ceiling.renderOrder = 2;
  const ground = new T.Mesh(floor, metal(true));
  ground.receiveShadow = wallMesh.receiveShadow = true;
  relief.castShadow = true;
  // Estrutura sólida do andar: teto, paredes, piso e frisos. Sem estas
  // malhas os relevos dos racks ficam soltos e os vãos deixam ver o vazio.
  scene.add(ceiling, wallMesh, ground, trim);
  // Placas de emergência com falha elétrica. Os racks avançam ~0,2 m da
  // parede; cada placa fica sobre uma caixa metálica à frente de todo o
  // relevo, nunca afundada nos armários ou atrás dos cabos. São poucas e
  // escolhidas em pontos estratégicos do andar; a seta aponta para o
  // próximo passo de uma rota real até o elevador.
  const signData = signSites(level).map(({ cell: id, wall }) => {
    const angle = (-wall * Math.PI) / 2,
      nx = Math.sin(angle),
      nz = Math.cos(angle),
      { x, z } = at(id),
      fx = x - (nx * cell) / 2,
      fz = z - (nz * cell) / 2;
    return {
      x: fx + nx * 0.268,
      z: fz + nz * 0.268,
      hx: fx + nx * 0.205,
      hz: fz + nz * 0.205,
      y: 2.85,
      angle,
    };
  });
  const signGeometry = new T.PlaneGeometry(0.98, 0.276);
  const signSeeds = new Float32Array(Math.max(1, signData.length));
  signData.forEach((_, i) => (signSeeds[i] = hash01(i * 17.13 + level * 5.7)));
  signGeometry.setAttribute(
    "seed",
    new T.InstancedBufferAttribute(signSeeds, 1),
  );
  const signMaterial = new T.MeshBasicMaterial({
    map: emergencySignTexture(),
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
  signMaterial.customProgramCacheKey = () => "emergency-sign";
  signMaterial.onBeforeCompile = (s) => {
    s.uniforms.clock = clock;
    s.uniforms.alarm = { value: alarm };
    s.uniforms.calmSign = calmUniform;
    s.uniforms.threat = { value: threat };
    s.vertexShader =
      "attribute float seed;\nvarying float npSeed;\nvarying vec3 npSignWorld;\n" +
      s.vertexShader.replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
        npSeed=seed;
        npSignWorld=(modelMatrix*instanceMatrix*vec4(position,1.)).xyz;`,
      );
    s.fragmentShader =
      "uniform float clock;\nuniform vec2 alarm;\nuniform float calmSign;\nuniform vec3 threat;\nvarying float npSeed;\nvarying vec3 npSignWorld;\n" +
      s.fragmentShader.replace(
        "#include <map_fragment>",
        `#include <map_fragment>
        float npLocal=threat.z*(1.-smoothstep(3.5,15.,distance(npSignWorld.xz,threat.xy)));
        float npRate=mix(4.2,19.,npLocal)+4.*alarm.y;
        float npTick=floor(clock*npRate+npSeed*37.);
        float npH=fract(sin(npTick*12.9898+npSeed*78.233)*43758.5453);
        float npThresh=mix(.04,.32,npLocal)+.11*alarm.y;
        float npOn=(npH<npThresh && calmSign<.5)?.055:1.;
        float npBuzz=mix(.82+.18*sin(clock*47.+npSeed*17.),.94,calmSign);
        float npGlow=mix(.72,.18+.7*npOn,npLocal);
        diffuseColor.rgb*=npOn*npBuzz*npGlow;`,
      );
  };
  const signMesh = new T.InstancedMesh(
    signGeometry,
    signMaterial,
    Math.max(1, signData.length),
  );
  signMesh.name = "emergency-signs";
  signMesh.frustumCulled = false;
  signMesh.renderOrder = 1;
  signMesh.count = signData.length;
  const signHousingGeometry = new T.BoxGeometry(1.08, 0.34, 0.105);
  const signHousingMaterial = new T.MeshStandardMaterial({
    color: 0x1d1915,
    roughness: 0.82,
    metalness: 0.45,
  });
  const signHousing = new T.InstancedMesh(
    signHousingGeometry,
    signHousingMaterial,
    Math.max(1, signData.length),
  );
  signHousing.name = "emergency-sign-housings";
  signHousing.frustumCulled = false;
  signHousing.count = signData.length;
  const signObject = new T.Object3D();
  signData.forEach((sign, i) => {
    signObject.position.set(sign.x, sign.y, sign.z);
    signObject.rotation.set(0, sign.angle, 0);
    signObject.updateMatrix();
    signMesh.setMatrixAt(i, signObject.matrix);
    signObject.position.set(sign.hx, sign.y, sign.hz);
    signObject.updateMatrix();
    signHousing.setMatrixAt(i, signObject.matrix);
  });
  signMesh.visible = signData.length > 0;
  signHousing.visible = signData.length > 0;
  if (signData.length) {
    signMesh.instanceMatrix.needsUpdate = true;
    signHousing.instanceMatrix.needsUpdate = true;
  }
  scene.add(signHousing, signMesh);
  // Cabos pendurados no teto: poucos, próximos e com balanço sutil.
  const cableShape = new T.CatmullRomCurve3([
    new T.Vector3(0, 0, 0),
    new T.Vector3(0.055, -0.26, 0.035),
    new T.Vector3(-0.03, -0.6, 0.015),
    new T.Vector3(0.025, -0.96, -0.04),
  ]);
  const cableGeometry = new T.TubeGeometry(cableShape, 8, 0.021, 5, false);
  {
    const pos = cableGeometry.attributes.position,
      colors = new Float32Array(pos.count * 3),
      jacket = new T.Color(0x27323a),
      dirtyCopper = new T.Color(0x8a5a32),
      mix = new T.Color();
    for (let i = 0; i < pos.count; i++) {
      mix
        .copy(pos.getY(i) < -0.78 ? dirtyCopper : jacket)
        .multiplyScalar(0.72 + 0.3 * hash01(i * 3.1));
      mix.toArray(colors, i * 3);
    }
    cableGeometry.setAttribute("color", new T.BufferAttribute(colors, 3));
  }
  const cableMesh = new T.InstancedMesh(
    cableGeometry,
    new T.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.86,
      metalness: 0.28,
    }),
    32,
  );
  cableMesh.name = "hanging-cables";
  cableMesh.frustumCulled = false;
  cableMesh.renderOrder = -2;
  cableMesh.count = 0;
  cableMesh.visible = false;
  scene.add(cableMesh);
  const cableDummy = new T.Object3D();
  const cableList: {
    x: number;
    y: number;
    z: number;
    phase: number;
    speed: number;
    amp: number;
    scale: number;
  }[] = [];
  function sway(time: number) {
    const still = calmUniform.value > 0.5;
    for (let i = 0; i < lamps.length; i++) {
      const lamp = lamps[i];
      // Com o Firewall chegando, cada lâmpada por perto falha e morre.
      const near =
        threat.z *
        (1 -
          T.MathUtils.smoothstep(
            Math.hypot(lamp.x - threat.x, lamp.z - threat.y),
            4,
            14,
          ));
      const gasp = !still && hash01(Math.floor(time * 15) + i * 7.3) > 0.8;
      const level =
        lampLevel(lamp, time, still) *
        Math.min(1, alarm.x) *
        (1 - near * (gasp ? 0.35 : 0.94));
      lampColor
        .copy(lamp.group === 3 ? lampRed : lampTint)
        .multiplyScalar(level);
      lampNow[i].set(lampColor.r, lampColor.g, lampColor.b);
      // O tubo é claro no miolo; apagado, sobra um cinza quase preto.
      lampColor.multiplyScalar(1.5).addScalar(0.45 * level * level + 0.004);
      tubes.setColorAt(i, lampColor.multiplyScalar(airShow[i] || 0.0001));
    }
    if (tubes.instanceColor) tubes.instanceColor.needsUpdate = true;
    const count = cableList.length,
      calm = calmUniform.value,
      motion = 1 - 0.78 * calm;
    cableMesh.count = count;
    cableMesh.visible = count > 0;
    for (let i = 0; i < count; i++) {
      const c = cableList[i],
        wave = time * c.speed * (1 - 0.65 * calm) + c.phase;
      cableDummy.position.set(c.x, c.y, c.z);
      cableDummy.rotation.set(
        Math.sin(wave) * 0.05 * c.amp * motion,
        c.phase * 0.3,
        Math.cos(wave * 0.73 + 1.1) * 0.038 * c.amp * motion,
      );
      cableDummy.scale.set(1, c.scale, 1);
      cableDummy.updateMatrix();
      cableMesh.setMatrixAt(i, cableDummy.matrix);
    }
    if (count) cableMesh.instanceMatrix.needsUpdate = true;
  }
  return {
    clock,
    alarm,
    calm: calmUniform,
    threat,
    sway,
    beam: beam.value,
    badges: decor.badges,
    dispose() {
      lampMap.dispose();
      inkFaces.dispose();
      decor.map.dispose();
    },
    reach(q: Quality) {
      if ((far === "low") !== (q === "low")) {
        const old = relief.geometry;
        relief.geometry = rackDepth(level, H, false, q === "low");
        old.dispose();
      }
      far = q;
      last = -1;
      prevX = NaN;
    },
    textures(q: Quality) {
      quality = q;
      for (const configure of variants) configure(q);
    },
    detail(
      pos: { x: number; z: number },
      yaw: number,
      aspect: number,
      pitch: number,
      scale: number,
    ) {
      if (
        (lean ? Math.abs(prevX - pos.x) < 0.14 : prevX === pos.x) &&
        (lean ? Math.abs(prevZ - pos.z) < 0.14 : prevZ === pos.z) &&
        (lean ? Math.abs(prevYaw - yaw) < 0.026 : prevYaw === yaw) &&
        (lean ? Math.abs(prevPitch - pitch) < 0.028 : prevPitch === pitch) &&
        prevAspect === aspect &&
        prevScale === scale
      )
        return;
      prevX = pos.x;
      prevZ = pos.z;
      prevYaw = yaw;
      prevPitch = pitch;
      prevAspect = aspect;
      prevScale = scale;
      relief.count = fittings.count = 0;
      const sx = Math.sin(yaw),
        sz = Math.cos(yaw);
      const limit = lean ? 16 : far === "high" ? 28 : 22;
      const near =
        lean || !fittings.geometry.attributes.position.count
          ? 0
          : (far === "high" ? 11 : 7) * scale;
      // Inclui o raio do painel e a inclinação da câmera nos limites laterais.
      const side = aspect * 0.91;
      const tilt = 3 * Math.abs(Math.sin(pitch));
      const pad = 0.4 + side * (0.3 + tilt);
      for (const mount of local) {
        const m = mount.elements,
          dx = pos.x - m[12],
          dz = pos.z - m[14];
        const d2 = dx * dx + dz * dz,
          depth = dx * sx + dz * sz;
        if (d2 >= limit * limit) continue;
        const aroundCorner = d2 <= cell * cell;
        if (!aroundCorner && dx * m[8] + dz * m[10] < -0.22) continue;
        // Projetar as duas pontas evita desenhar paredes atrás da câmera.
        const along = cell * 0.5 * Math.abs(m[0] * sx + m[2] * sz);
        const across = cell * 0.5 * Math.abs(m[0] * sz - m[2] * sx);
        const front = depth + along;
        if (
          !aroundCorner &&
          (front < -0.55 - tilt ||
            Math.abs(dx * sz - dz * sx) >
              Math.max(front, 0) * side + across + pad + 0.2)
        )
          continue;
        place(
          relief,
          mount,
          1 - 0.94 * T.MathUtils.smoothstep(d2, 81, limit * limit),
        );
        if (d2 < near * near)
          place(
            fittings,
            mount,
            1 -
              0.85 *
                T.MathUtils.smoothstep(d2, near * near * 0.21, near * near),
          );
      }
      upload(relief);
      upload(fittings);
      // Cabos pendurados visíveis nas células próximas.
      cableList.length = 0;
      const cableLimit = far === "low" ? 22 : 62;
      for (const id of cells) {
        // O luminoso do elevador ocupa o teto da célula central.
        if (id === center || !visible[id] || cableList.length >= 28) continue;
        const { x, z } = at(id);
        const dx = x - pos.x,
          dz = z - pos.z,
          d2 = dx * dx + dz * dz;
        if (d2 > cableLimit) continue;
        if (hash01(id * 7.31 + level * 3.77) < 0.42) continue;
        const ox = (hash01(id * 2.17 + 9.3) - 0.5) * cell * 0.78,
          oz = (hash01(id * 5.63 + 1.7) - 0.5) * cell * 0.78;
        cableList.push({
          x: x + ox,
          y: H - 0.08,
          z: z + oz,
          phase: hash01(id * 4.31 + level) * 6.283,
          speed: 0.85 + hash01(id * 6.17) * 0.55,
          amp: far === "low" ? 0.65 : 1,
          scale: 0.72 + hash01(id * 8.71) * 0.48,
        });
      }
      sway(clock.value);
    },
    cull(here: number, low: boolean) {
      if (last === here && lean === low) return;
      prevX = NaN;
      lean = low;
      trim.visible = !low;
      last = here;
      const roofRadius = far === "high" ? 9 : far === "medium" ? 7 : 5;
      const hardwareDetail =
        far === "high" ? 25 : far === "medium" ? 9 : -1;
      const grateRadius =
        far === "high" ? 49 : far === "medium" ? 25 : 9;
      for (const id of cells) {
        const dx = (id % N) - (here % N),
          dz = Math.floor(id / N) - Math.floor(here / N);
        const distance = dx * dx + dz * dz;
        // Uma célula visível pela lateral da quina pode ter o centro atrás da parede.
        visible[id] = Number(
          distance <= (low ? 64 : 100) &&
            (distance <= 8 || !occluded(here, id)),
        );
        hardwareVisible[id] =
          !visible[id] || distance > roofRadius * roofRadius
            ? 0
            : distance <= hardwareDetail
              ? 3
              : distance <= grateRadius
                ? 2
                : 1;
      }
      local.length = 0;
      for (let i = 0; i < faces.length; i++) {
        const id = faces[i];
        if (!visible[id]) continue;
        const dx = (id % N) - (here % N),
          dz = Math.floor(id / N) - Math.floor(here / N);
        const mount = mounts[i];
        if (mount && dx * dx + dz * dz <= (far === "high" ? 49 : 36))
          local.push(mount);
      }
      lamps.forEach((lamp, i) => (airShow[i] = visible[lamp.cell]));
      airSeen.needsUpdate = true;
      updateHardware(hardwareVisible);
      for (const update of updates) update(visible);
    },
  };
}
// Vinheta e alerta na resolução interna do jogo, sem texturas de tela cheia.
export function peripheral() {
  const danger = { value: 0 };
  const pulse = { value: 0 };
  const material = new T.ShaderMaterial({
    uniforms: { danger, pulse },
    transparent: true,
    depthTest: false,
    depthWrite: false,
    vertexShader: `varying vec2 p;
  void main(){p=position.xy;gl_Position=vec4(p,0.,1.);}`,
    fragmentShader: `varying vec2 p; uniform float danger; uniform float pulse;
  void main(){
    float d=dot(p,p);
    float edge=smoothstep(.58,2.05,d);
    // O centro fica limpo; as bordas escurecem e pulsam com a aproximação.
    float shade=clamp((d-.30)*.30,0.,.54);
    float dark=danger*edge*(.16+.2*pulse);
    float red=danger*edge*(.3+.2*pulse);
    float alpha=min(.88,max(shade+dark*1.5,red*1.2));
    // Sangue escuro, não neon: some no preto e só acende no batimento.
    gl_FragColor=vec4(red*(.05+.1*pulse),0.,0.,alpha);
  }`,
  });
  const mesh = new T.Mesh(new T.PlaneGeometry(2, 2), material);
  mesh.renderOrder = 100;
  mesh.frustumCulled = false;
  return { mesh, danger, pulse };
}
