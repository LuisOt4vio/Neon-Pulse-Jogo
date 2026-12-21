import type { Quality } from "./settings";
import { rackDepth } from "./rackDepth";
import { surface } from "./textures";
import { occluded, conduits, nearby } from "./hardware";
import * as T from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { at, cells, cell, N, open } from "./maze";
// Mesma projeção para o metal do labirinto e a blindagem dos Firewalls.
export const torchOptics = {
  angle: 0.365,
  penumbra: 0.65,
  range: 19,
  intensity: 264,
};
export const torchGLSL = `
uniform vec3 beam;
float flashlight(vec3 pos,float r2){
 vec2 offset=pos.xy+beam.xy*pos.z;
 float angle2=dot(offset,offset)/max(.001,pos.z*pos.z);
 float cone=1.-smoothstep(${Math.tan(torchOptics.angle * (1 - torchOptics.penumbra)) ** 2},${Math.tan(torchOptics.angle) ** 2},angle2);
 cone+=.048*(1.-smoothstep(.09,.51,angle2));
 float range=max(0.,1.-r2*r2/${torchOptics.range ** 4}.);
 return beam.z*cone*range*range/(r2*sqrt(sqrt(r2)));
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
export function architecture(
  scene: T.Group,
  neon: T.Color,
  level: number,
  anisotropy: number,
  quality: Quality,
) {
  const pipes = conduits(scene),
    faces: number[] = [];
  const alarm = new T.Vector2(1, 0);
  const clock = { value: 0 };
  const H = 4.15;
  const walls: T.BufferGeometry[] = [],
    floors: T.BufferGeometry[] = [],
    edges: T.BufferGeometry[] = [];
  const mounts: T.Matrix4[] = [];
  const wallPlane = new T.PlaneGeometry(cell, H);
  const line = new T.EdgesGeometry(new T.PlaneGeometry(cell, H - 0.39));
  for (const i of cells) {
    const { x, z } = at(i);
    const tile = new T.PlaneGeometry(cell, cell)
      .rotateX(-Math.PI / 2)
      .translate(x, 0, z);
    const mask = [-N, 1, N, -1].map((d) => (open(i + d) ? 0 : 1));
    tile.setAttribute(
      "sides",
      new T.Float32BufferAttribute([...mask, ...mask, ...mask, ...mask], 4),
    );
    floors.push(tile);
    mask.forEach((solid, k) => {
      if (!solid) return;
      const angle = (-k * Math.PI) / 2,
        dx = Math.sin(angle),
        dz = Math.cos(angle);
      faces.push(i);
      mounts.push(
        new T.Matrix4()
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
  const variants: ((q: Quality) => void)[] = [];
  function metal(floor: boolean, roof = false) {
    const material = new T.MeshStandardMaterial();
    const configure = (q: Quality) => {
      const maps = surface(
        roof ? "roof" : floor ? "deck" : "server",
        level,
        anisotropy,
        q,
      );
      material.setValues(maps);
      if (q === "low") {
        material.bumpMap = material.roughnessMap = null;
        material.roughness = 0.7;
      }
      material.needsUpdate = true;
    };
    variants.push(configure);
    configure(quality);
    material.customProgramCacheKey = () => (floor ? "deck" : "server");
    material.onBeforeCompile = (s) => {
      s.uniforms.neon = { value: neon };
      s.uniforms.beam = beam;
      s.uniforms.clock = clock;
      s.uniforms.alarm = { value: alarm };
      s.vertexShader =
        "varying vec4 eye;\n#ifdef USE_INSTANCING\nattribute float alloy; varying float wire;\n#endif\n" +
        (floor ? "attribute vec4 sides; varying vec4 mask;" : "") +
        "\n" +
        s.vertexShader.replace(
          "#include <project_vertex>",
          `#include <project_vertex>
        #ifdef USE_INSTANCING
          wire=alloy;
          vec3 n=normalize(mat3(modelViewMatrix)*mat3(instanceMatrix)*normal);
          eye=vec4(mvPosition.xyz,abs(dot(mvPosition.xyz,n)));
        #else
          eye=vec4(mvPosition.xyz,abs(dot(position-cameraPosition,normal)));
        #endif
        ${floor ? "mask=sides;" : ""}`,
        );
      s.fragmentShader =
        torchGLSL +
        "\n#ifdef USE_INSTANCING\nvarying float wire;\n#endif\nvarying vec4 eye;uniform vec3 neon;uniform float clock;uniform vec2 alarm;" +
        (floor ? "varying vec4 mask;" : "") +
        "\n" +
        s.fragmentShader
          .replace(
            "#include <shadowmap_pars_fragment>",
            "#include <shadowmap_pars_fragment>\n#include <shadowmask_pars_fragment>",
          )
          .replace(
            "#include <opaque_fragment>",
            `
        float r2=max(.04,dot(eye.xyz,eye.xyz));
        float light=flashlight(eye.xyz,r2)*eye.w*${floor ? "1.28" : "2.35"};
        #ifdef USE_SHADOWMAP
          light*=mix(.16,1.,getShadowMask());
        #endif
        vec3 albedo=diffuseColor.rgb;
        ${
          floor
            ? ""
            : `
        light=min(light,9.)*(.25+.75*min(1.,eye.w*inversesqrt(r2)));
        #ifdef USE_INSTANCING
          if(wire>.5){
            albedo=wire>1.5?vec3(.082,.019,.016):vec3(.022,.034,.052);
            diffuseColor.a=0.;
          }
        #endif
        `
        }
        vec3 direct=outgoingLight;
        #ifdef USE_INSTANCING
          if(wire>.5) direct=vec3(0.);
        #endif
        outgoingLight=albedo*(vec3(.006,.011,.016)+vec3(.45,.68,.85)*light*.55)+direct/(1.+direct*.95)*.45;
        ${
          floor
            ? `
        vec4 d=vec4(1.-vMapUv.y,1.-vMapUv.x,vMapUv.y,vMapUv.x);
        vec4 reflection=max(1.-2.1*d,0.);
        reflection*=reflection;
        float wet=diffuseColor.a;
        outgoingLight+=neon*dot(mask,reflection*reflection)*(.003+albedo.r*.18+.112*wet);
        outgoingLight+=wet*vec3(.011,.024,.032)*min(light,1.65);
        `
            : `
        float led=smoothstep(.035,.4,albedo.g-albedo.r);
        float warmth=smoothstep(.13,.55,albedo.r-albedo.b);
        float tick=fract(clock*.7+floor(vMapUv.y*47.)*.618+floor(vMapUv.x*24.)*.43);
        outgoingLight+=albedo*(.009+alarm.x*(led*(.067+(.27+.37*alarm.y)*step(.67,mix(tick,fract(tick*3.),alarm.y)))+warmth*.24));
        outgoingLight+=neon*(diffuseColor.a*.86+led*.052*alarm.x);
        `
        }
        outgoingLight+=vec3(.00005,.00008,.00013);
        #include <opaque_fragment>
      `,
          );
    };
    return material;
  }
  const border = new T.LineBasicMaterial({ transparent: true, opacity: 0.04 });
  border.color = neon;
  const ceiling = new T.Mesh(
    new T.PlaneGeometry(N * cell, N * cell),
    metal(false, true),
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

  const trim = new T.LineSegments(edge, border);
  const wallMesh = new T.Mesh(wall, metal(false));
  const relief = new T.InstancedMesh(
    rackDepth(level, H),
    wallMesh.material,
    84,
  );
  const local: T.Matrix4[] = [];
  const faded = new T.Matrix4();
  relief.frustumCulled = false;
  relief.instanceMatrix.setUsage(T.DynamicDrawUsage);
  relief.renderOrder = -2;
  scene.add(relief);
  wallMesh.renderOrder = -1;
  let lean = false;
  let last = -1;
  ceiling.renderOrder = 2;
  const ground = new T.Mesh(floor, metal(true));
  ground.receiveShadow = wallMesh.receiveShadow = ceiling.receiveShadow = true;
  relief.castShadow = pipes.mesh.castShadow = true;
  scene.add(ceiling, wallMesh, ground, trim);
  return {
    clock,
    alarm,
    beam: beam.value,
    textures(q: Quality) {
      for (const configure of variants) configure(q);
    },
    detail(pos: { x: number; z: number }, yaw: number) {
      relief.count = 0;
      const sx = Math.sin(yaw),
        sz = Math.cos(yaw);
      for (const mount of local) {
        const m = mount.elements,
          dx = pos.x - m[12],
          dz = pos.z - m[14];
        const distance2 = dx * dx + dz * dz,
          limit = lean ? 18 : 33;
        if (
          dx * m[8] + dz * m[10] < 0 ||
          dx * sx + dz * sz < -2.5 ||
          distance2 >= limit
        )
          continue;
        // A profundidade some gradualmente até coincidir com a textura distante.
        const amount = Math.max(
          0.05,
          1 - T.MathUtils.smoothstep(distance2, limit * 0.45, limit),
        );
        faded.copy(mount);
        faded.elements[8] *= amount;
        faded.elements[10] *= amount;
        relief.setMatrixAt(relief.count++, faded);
      }
      relief.instanceMatrix.needsUpdate = true;
    },
    cull(here: number, low: boolean) {
      if (last === here && lean === low) return;
      lean = low;
      trim.visible = pipes.mesh.visible = !low;
      last = here;
      for (const id of cells) {
        const dx = (id % N) - (here % N),
          dz = Math.floor(id / N) - Math.floor(here / N);
        visible[id] = Number(
          dx * dx + dz * dz <= (low ? 26 : 42) && !occluded(here, id),
        );
      }
      local.length = 0;
      for (let i = 0; i < faces.length; i++) {
        const id = faces[i];
        if (!visible[id]) continue;
        const dx = (id % N) - (here % N),
          dz = Math.floor(id / N) - Math.floor(here / N);
        if (dx * dx + dz * dz <= 5) local.push(mounts[i]);
      }
      if (!low) pipes.update(visible);
      for (const update of updates) update(visible);
    },
  };
}
// Vinheta e alerta na resolução interna do jogo, sem texturas de tela cheia.
export function peripheral() {
  const danger = { value: 0 };
  const material = new T.ShaderMaterial({
    uniforms: { danger },
    transparent: true,
    depthTest: false,
    depthWrite: false,
    vertexShader: `varying vec2 p;
  void main(){p=position.xy;gl_Position=vec4(p,0.,1.);}`,
    fragmentShader: `varying vec2 p; uniform float danger;
  void main(){
    float d=dot(p,p);
    float shade=clamp((d-.1)*.49,0.,.88);
    float red=danger*smoothstep(.65,2.,d)*.34;
    gl_FragColor=vec4(red,0.,red*.16,max(shade,red));
  }`,
  });
  const mesh = new T.Mesh(new T.PlaneGeometry(2, 2), material);
  mesh.renderOrder = 100;
  mesh.frustumCulled = false;
  return { mesh, danger };
}
