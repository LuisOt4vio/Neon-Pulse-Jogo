import * as T from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { clothe } from "./sculpt";

export type Point = [number, number, number];
type Finish = [number, number];
const up = new T.Vector3(0, 1, 0);
// Metalness e rugosidade por material. O contraste entre aço polido, ferro
// fundido, pintura e osso é aplicado por vértice no shader PBR.
const finishes: Record<number, Finish> = {
  0x5a5850: [0.62, 0.56], // aço oxidado
  0x2f3436: [0.28, 0.74], // blindagem encardida
  0x1d2022: [0.5, 0.76], // ferro fundido
  0x060708: [0.04, 0.9], // cavidade fosca
  0xa99a7d: [0.0, 0.68], // osso manchado
  0x6f5629: [0.68, 0.5], // latão sujo
  0x040208: [0.0, 0.95], // interior da boca
  0x5a2f1b: [0.16, 0.9], // ferrugem
  0x64442d: [0.55, 0.66], // cobre sujo
  0x0b0505: [0.02, 0.92], // vazamento escuro
  0x2a0908: [0.05, 0.76], // sangue seco
};
// Cores de tecido vivo/morto: viram canal -2 e ganham o sombreamento de carne
// (veias, coágulo, brilho úmido) em vez do de metal.
export const flesh = {
  skin: 0x4f4a3c, // pele morta, cinza-esverdeada
  meat: 0x3f1410, // músculo exposto, quase marrom
  gut: 0x553029, // tripa
  blood: 0x3a0504, // sangue molhado
  rot: 0x383020, // necrose
  slime: 0x8a7458, // baba grossa, amarelada
};
const fleshy = new Set<number>(Object.values(flesh));
const tinted: Finish = [0.24, 0.8],
  litFinish: Finish = [0.0, 0.72];
const finishOf = (hex: number, lit: boolean): Finish =>
  lit ? litFinish : (finishes[hex] ?? tinted);

function axis(a: Point, b: Point, r: number) {
  const from = new T.Vector3(...a),
    to = new T.Vector3(...b),
    dir = to.clone().sub(from);
  const scale = new T.Vector3(r, dir.length(), r);
  return new T.Matrix4().compose(
    from.lerp(to, 0.5),
    new T.Quaternion().setFromUnitVectors(up, dir.normalize()),
    scale,
  );
}

// O atributo distingue metal, emissão fixa e os sete canais de íris.
function paint(g: T.BufferGeometry, hex: number, lit: boolean, eye = -1) {
  const n = g.attributes.position.count,
    c = new T.Color(hex);
  const rgb = new Float32Array(3 * n);
  for (let i = 0; i < n; i++) c.toArray(rgb, i * 3);
  // Sombra de cavidade opcional (carne deformada): escurece vincos e dobras.
  const shade = g.getAttribute("shade");
  if (shade) {
    for (let i = 0; i < n * 3; i++) rgb[i] *= shade.getX(Math.floor(i / 3));
    g.deleteAttribute("shade");
  }
  g.setAttribute("color", new T.BufferAttribute(rgb, 3));
  g.setAttribute(
    "channel",
    new T.BufferAttribute(
      new Float32Array(n).fill(lit ? eye + 1 : fleshy.has(hex) ? -2 : -1),
      1,
    ),
  );
  const finish = finishOf(hex, lit),
    alloy = new Float32Array(2 * n);
  for (let i = 0; i < n; i++) {
    alloy[i * 2] = finish[0];
    alloy[i * 2 + 1] = finish[1];
  }
  g.setAttribute("finish", new T.BufferAttribute(alloy, 2));
  return g;
}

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
      "#ifdef USE_INSTANCING\nattribute vec2 pinFinish; attribute float pinChannel;\n#endif\n" +
      "uniform float powerLevel[7];\n" +
      "varying vec2 npFinish; varying vec2 npUV; varying float npChannel; varying float npGlow; varying vec3 npObj;\n";
    shader.vertexShader =
      vertexHead +
      shader.vertexShader.replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
 #ifdef USE_INSTANCING
 float npCh = pinChannel;
 npFinish = pinFinish;
 #else
 float npCh = channel;
 npFinish = finish;
 #endif
 npChannel = npCh;
 npGlow = npCh < 0. ? 0. : (npCh < 0.5 ? 0.1 : powerLevel[int(npCh) - 1]);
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
  private chunks = new Map<T.Group, T.BufferGeometry[]>();
  // Tiras articuladas continuam no lote estático. Só a fileira móvel muda.
  private strips = new Map<
    T.Group,
    { start: number; points: T.Vector3[]; joint: T.Group }
  >();
  lining(parent: T.Group, joint: T.Group, top: Point[], bottom: Point[]) {
    const width = top.length;
    const surface = new T.PlaneGeometry(1, 1, width - 1, 1);
    const pos = surface.attributes.position;
    const start =
      (this.chunks.get(parent) ?? []).reduce(
        (n, geo) => n + geo.attributes.position.count,
        0,
      ) + width;
    const points = bottom.map((p, i) => {
      pos.setXYZ(i, ...top[i]);
      const v = new T.Vector3(...p);
      pos.setXYZ(
        width + i,
        v.x,
        v.y + joint.position.y,
        v.z + joint.position.z,
      );
      return v;
    });
    this.add(parent, surface, 0x040208);
    this.strips.set(parent, { start, points, joint });
  }
  private pins = [
    new Array<{
      pivot: T.Group;
      m: T.Matrix4;
      c: T.Color;
      f: Finish;
      ch: number;
    }>(),
    new Array<{
      pivot: T.Group;
      m: T.Matrix4;
      c: T.Color;
      f: Finish;
      ch: number;
    }>(),
  ];
  part(parent: T.Group, p: Point = [0, 0, 0]) {
    const pivot = new T.Group();
    pivot.position.set(...p);
    parent.add(pivot);
    return pivot;
  }
  add(pivot: T.Group, g: T.BufferGeometry, c: number, lit = false, eye = -1) {
    const list = this.chunks.get(pivot) ?? [];
    list.push(paint(g, c, lit, eye));
    this.chunks.set(pivot, list);
  }
  oval(
    p: T.Group,
    at: Point,
    size: Point,
    c: number,
    lit = false,
    eye = -1,
    angle = 0,
  ) {
    this.add(
      p,
      new T.SphereGeometry(1, 16, 10)
        .scale(...size)
        .rotateZ(angle)
        .translate(...at),
      c,
      lit,
      eye,
    );
  }
  box(
    p: T.Group,
    at: Point,
    size: Point,
    c: number,
    angle = 0,
    lit = false,
    eye = -1,
  ) {
    this.add(
      p,
      new T.BoxGeometry(...size).rotateZ(angle).translate(...at),
      c,
      lit,
      eye,
    );
  }
  ring(
    p: T.Group,
    at: Point,
    r: number,
    w: number,
    c: number,
    lit = false,
    arc = Math.PI * 2,
    angle = 0,
    eye = -1,
  ) {
    this.add(
      p,
      new T.TorusGeometry(r, w, 6, Math.max(8, Math.ceil(6 * arc)), arc)
        .rotateZ(angle)
        .translate(...at),
      c,
      lit,
      eye,
    );
  }
  cable(
    p: T.Group,
    pts: Point[],
    r: number,
    c: number,
    lit = false,
    eye = -1,
    segments = 14,
  ) {
    this.add(
      p,
      new T.TubeGeometry(
        new T.CatmullRomCurve3(pts.map((q) => new T.Vector3(...q))),
        segments,
        r,
        5,
        false,
      ),
      c,
      lit,
      eye,
    );
  }
  rod(
    pivot: T.Group,
    a: Point,
    b: Point,
    r: number,
    c: number,
    spike = false,
    lit = false,
    eye = -1,
  ) {
    this.pins[+spike].push({
      pivot,
      m: axis(a, b, r),
      c: new T.Color(c),
      f: finishOf(c, lit),
      ch: lit ? eye + 1 : fleshy.has(c) ? -2 : -1,
    });
  }
  finish(body: T.Group, accent: number) {
    const flex: (() => void)[] = [];
    for (const [pivot, list] of this.chunks) {
      const merged = mergeGeometries(list);
      const strip = this.strips.get(pivot);
      if (strip) {
        const { joint, points, start } = strip;
        const pos = merged.attributes.position as T.BufferAttribute;
        const v = new T.Vector3();
        pos.setUsage(T.DynamicDrawUsage);
        flex.push(() => {
          joint.updateMatrix();
          for (let i = 0; i < points.length; i++) {
            v.copy(points[i]).applyMatrix4(joint.matrix);
            pos.setXYZ(start + i, v.x, v.y, v.z);
          }
          pos.clearUpdateRanges();
          pos.addUpdateRange(start * 3, points.length * 3);
          pos.needsUpdate = true;
        });
      }
      for (const geo of list) geo.dispose();
      pivot.add(new T.Mesh(merged, this.material));
    }
    this.chunks.clear();
    for (const { bones, geo } of this.skins)
      clothe(body, bones, geo, this.material);
    // Um lote por perfil, mesmo com articulações independentes.
    const batches = this.pins.map((pins, i) => {
      const shape = i
        ? new T.ConeGeometry(1, 1, 7)
        : new T.CylinderGeometry(0.83, 1, 1, 8);
      paint(shape, 0xffffff, false);
      const shade = new Float32Array(pins.length * 2),
        emit = new Float32Array(pins.length);
      pins.forEach(({ f, ch }, j) => {
        shade[j * 2] = f[0];
        shade[j * 2 + 1] = f[1];
        emit[j] = ch;
      });
      shape.setAttribute("pinFinish", new T.InstancedBufferAttribute(shade, 2));
      shape.setAttribute("pinChannel", new T.InstancedBufferAttribute(emit, 1));
      const mesh = new T.InstancedMesh(shape, this.material, pins.length);
      mesh.visible = pins.length > 0;
      mesh.frustumCulled = false;
      mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
      pins.forEach(({ c }, j) => mesh.setColorAt(j, c));
      if (pins.length) body.add(mesh);
      return mesh;
    });
    const matrix = new T.Matrix4(),
      pulse = new Float32Array(7);
    alloy(this.material, accent, pulse);
    const relative = new Map<T.Group, T.Matrix4>();
    const joints = (p: T.Group) => {
      if (relative.has(p)) return;
      if (p !== body) joints(p.parent as T.Group);
      relative.set(p, new T.Matrix4());
    };
    for (const list of this.pins) for (const { pivot } of list) joints(pivot);
    return (brightness: (i: number) => number) => {
      for (const update of flex) update();
      for (const [pivot, m] of relative) {
        if (pivot === body) continue;
        pivot.updateMatrix();
        m.multiplyMatrices(
          relative.get(pivot.parent as T.Group)!,
          pivot.matrix,
        );
      }
      this.pins.forEach((pins, i) => {
        const mesh = batches[i];
        pins.forEach(({ pivot, m }, j) =>
          mesh.setMatrixAt(j, matrix.multiplyMatrices(relative.get(pivot)!, m)),
        );
        mesh.instanceMatrix.needsUpdate = true;
      });
      for (let i = 0; i < 7; i++) pulse[i] = brightness(i);
    };
  }
}
