import type { Quality } from "./settings";
import { rackDepth } from "./rackDepth";
import { surface } from "./textures";
import { occluded, corridorHardware, nearby } from "./hardware";
import * as T from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { at, cells, cell, N, open } from "./maze";
// Mesma projeção para o metal do labirinto e a blindagem dos Firewalls.
export const torchOptics = {
  angle: 0.365,
  penumbra: 0.65,
  range: 24,
  intensity: 264,
};
export const torchGLSL = `
uniform vec3 beam;
float flashlight(vec3 pos,float r2){
 vec2 offset=pos.xy+beam.xy*pos.z;
 float angle2=dot(offset,offset)/max(.001,pos.z*pos.z);
 float cone=1.-smoothstep(${Math.tan(torchOptics.angle * (1 - torchOptics.penumbra)) ** 2},${Math.tan(torchOptics.angle) ** 2},angle2);
 cone+=.082*(1.-smoothstep(.09,.62,angle2));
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
  const faces: number[] = [];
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
  const roofFill = {
    value: quality === "high" ? 1 : quality === "medium" ? 0.6 : 0,
  };
  function corridorMetal(vertexColors: boolean) {
    const material = new T.MeshBasicMaterial({ vertexColors });
    material.onBeforeCompile = (shader) => {
      shader.uniforms.beam = beam;
      shader.uniforms.roofFill = roofFill;
      shader.vertexShader =
        "varying vec4 hardwareEye;\n" +
        shader.vertexShader.replace(
          "#include <project_vertex>",
          `#include <project_vertex>
      vec3 facing=normalize(normalMatrix*normal);
      hardwareEye=vec4(mvPosition.xyz,max(0.,-dot(mvPosition.xyz,facing)));`,
        );
      shader.fragmentShader =
        torchGLSL +
        "\nvarying vec4 hardwareEye; uniform float roofFill;\n" +
        shader.fragmentShader.replace(
          "#include <opaque_fragment>",
          `float r2=max(.04,dot(hardwareEye.xyz,hardwareEye.xyz));
      float hit=min(4.1,flashlight(hardwareEye.xyz,r2)*hardwareEye.w*1.65);
      float spill=0.;
      if(roofFill>0.){
        vec2 spread=hardwareEye.xy+beam.xy*hardwareEye.z;
        float axis=1.-smoothstep(.022,.23,dot(spread,spread)/max(.01,hardwareEye.z*hardwareEye.z));
        spill=roofFill*min(1.,beam.z)*axis*(1.-smoothstep(165.,1240.,r2));
      }
        outgoingLight*=vec3(.022,.029,.042)+hit*vec3(.38,.52,.64)+spill*vec3(.078,.107,.145);

      #include <opaque_fragment>`,
        );
    };
    return material;
  }
  const updateHardware = corridorHardware(scene, corridorMetal(true), H);
  const hardwareVisible = new Uint8Array(N * N);
  const variants: ((q: Quality) => void)[] = [];
  function metal(floor: boolean) {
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
      (floor ? "deck" : "server") + (quality === "low" ? "-low" : "");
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
          mat3 axes=mat3(instanceMatrix);
          vec3 axisLength=vec3(dot(axes[0],axes[0]),dot(axes[1],axes[1]),dot(axes[2],axes[2]));
          vec3 n=normalize(mat3(modelViewMatrix)*axes*(normal/max(axisLength,vec3(.003))));
          eye=vec4(mvPosition.xyz,abs(dot(mvPosition.xyz,n)));
        #else
          eye=vec4(mvPosition.xyz,abs(dot(position-cameraPosition,normal)));
        #endif
        ${floor ? "mask=sides;" : ""}`,
        );
      s.fragmentShader =
        (quality === "low" ? "#define NP_LEAN\n" : "") +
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
        #ifdef NP_LEAN
          vec2 slope=eye.xy+beam.xy*eye.z;
          float spread=dot(slope,slope)/max(.01,eye.z*eye.z);
          float core=1.-smoothstep(.018,.145,spread);
          float light=1.62*beam.z*(core+.06)*max(0.,1.-r2/576.)*eye.w/(r2*(1.+.25*sqrt(r2)));
        #else
        float light=flashlight(eye.xyz,r2)*eye.w*${floor ? "1.28" : "2.35"};
        #endif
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
            albedo=mix(albedo,wire>1.5?vec3(.082,.019,.016):vec3(.022,.034,.052),1.-smoothstep(81.,256.,r2));
            diffuseColor.a=0.;
          }
        #endif
        `
        }
        // Sem relevo e sem sombras, basta o facho analítico. O compilador
        // elimina o cálculo físico da luz que não participa da cor final.
        #if defined(USE_BUMPMAP) || defined(USE_SHADOWMAP)
          vec3 direct=outgoingLight;
        #else
          vec3 direct=albedo*min(light,2.)*.18;
        #endif
        #ifdef USE_INSTANCING
          if(wire>.5) direct*=smoothstep(81.,256.,r2);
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
        #ifndef NP_LEAN
        outgoingLight+=wet*vec3(.011,.024,.032)*min(light,1.65);
        #endif
        `
            : `
        outgoingLight+=albedo*vec3(.023,.043,.059)*min(1.,beam.z)*min(1.,r2*.045);
        float led=smoothstep(.035,.4,albedo.g-albedo.r);
        float warmth=smoothstep(.13,.55,albedo.r-albedo.b);
        #ifdef NP_LEAN
        outgoingLight+=albedo*(.009+alarm.x*led*.16);
        #else
        float tick=fract(clock*.7+floor(vMapUv.y*47.)*.618+floor(vMapUv.x*24.)*.43);
        outgoingLight+=albedo*(.009+alarm.x*(led*(.067+(.27+.37*alarm.y)*step(.67,mix(tick,fract(tick*3.),alarm.y)))+warmth*.24));
        #endif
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

  const trim = new T.LineSegments(edge, border);
  const wallMesh = new T.Mesh(wall, metal(false));
  // Os puxadores próximos usam as mesmas gavetas do lote distante.
  function layer(fittings: boolean) {
    const mesh = new T.InstancedMesh(
      rackDepth(level, H, fittings, !fittings && quality === "low"),
      wallMesh.material,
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
  scene.add(ceiling, wallMesh, ground, trim);
  return {
    clock,
    alarm,
    beam: beam.value,
    textures(q: Quality) {
      if ((quality === "low") !== (q === "low")) {
        const old = relief.geometry;
        relief.geometry = rackDepth(level, H, false, q === "low");
        old.dispose();
      }
      quality = q;
      last = -1;
      roofFill.value = q === "high" ? 1 : q === "medium" ? 0.6 : 0;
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
      const limit = lean ? 16 : quality === "high" ? 28 : 22;
      const near =
        lean || !fittings.geometry.attributes.position.count
          ? 0
          : (quality === "high" ? 11 : 7) * scale;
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
    },
    cull(here: number, low: boolean) {
      if (last === here && lean === low) return;
      prevX = NaN;
      lean = low;
      trim.visible = !low;
      last = here;
      const roofRadius = quality === "high" ? 9 : quality === "medium" ? 7 : 5;
      const hardwareDetail =
        quality === "high" ? 25 : quality === "medium" ? 9 : -1;
      const grateRadius =
        quality === "high" ? 49 : quality === "medium" ? 25 : 9;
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
        if (dx * dx + dz * dz <= (quality === "high" ? 49 : 36))
          local.push(mounts[i]);
      }
      updateHardware(hardwareVisible);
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
