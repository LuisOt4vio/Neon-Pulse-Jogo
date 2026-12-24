import * as T from "three";
import { cell, index, N, open } from "./maze";

const rays = 16;
const tone = [
  [0.65, 1.1, 2],
  [0.8, 1.9, 3],
  [0.48, 0.72, 2],
  [0.67, 1.44, 4],
  [1, 0.94, 2],
  [0.79, 1.65, 3],
  [0.53, 0.7, 3],
];

// Atravessa somente as fronteiras da grade. Cada raio para na primeira face sólida.
function wallRange(
  x: number,
  z: number,
  dx: number,
  dz: number,
  length: number,
) {
  let col = Math.round(x / cell),
    row = Math.round(z / cell);
  const sx = Math.sign(dx),
    sz = Math.sign(dz);
  const stepX = dx ? cell / Math.abs(dx) : Infinity;
  const stepZ = dz ? cell / Math.abs(dz) : Infinity;
  let tx = dx ? ((col + sx * 0.5) * cell - x) / dx : Infinity;
  let tz = dz ? ((row + sz * 0.5) * cell - z) / dz : Infinity;
  while (Math.min(tx, tz) < length) {
    if (tx <= tz) {
      col += sx;
      if (!open(col + row * N)) return Math.max(0, tx - 0.035);
      tx += stepX;
    } else {
      row += sz;
      if (!open(col + row * N)) return Math.max(0, tz - 0.035);
      tz += stepZ;
    }
  }
  return length;
}

export function firewallOptics(k: number, tint: number) {
  const vertices = rays + 2;
  const positions = new T.Float32BufferAttribute(vertices * 2 * 3, 3);
  const signal = new T.Float32BufferAttribute(vertices * 2 * 4, 4);
  positions.setUsage(T.DynamicDrawUsage);
  signal.setUsage(T.DynamicDrawUsage);
  const triangles: number[] = [];
  for (const base of [0, vertices])
    for (let i = 1; i <= rays; i++)
      triangles.push(base, base + i, base + i + 1);

  const geometry = new T.BufferGeometry();
  geometry.setIndex(triangles);
  geometry.setAttribute("position", positions);
  geometry.setAttribute("signal", signal);
  const [focus, speed, bands] = tone[k];
  const uniforms = {
    tint: { value: new T.Color(tint) },
    power: { value: 0 },
    phase: { value: 0 },
    profile: { value: new T.Vector2(focus, bands) },
  };
  const material = new T.ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    forceSinglePass: true,
    side: T.DoubleSide,
    vertexShader:
      "attribute vec4 signal; varying vec4 spot; varying float haze; varying vec3 viewPos;" +
      "void main(){ spot=signal; haze=step(.04,position.y); vec4 mv=modelViewMatrix*vec4(position,1.); viewPos=mv.xyz; gl_Position=projectionMatrix*mv; }",
    fragmentShader: [
      "uniform vec3 tint; uniform vec2 profile; uniform float power, phase;",
      "varying vec4 spot; varying float haze; varying vec3 viewPos;",
      "void main(){",
      "float span=max(.001,spot.y);",
      "float side=abs(spot.x)/span;",
      "float edge=1.-smoothstep(.66,1.,side);",
      "float reach=(1.-smoothstep(.57,1.,span))*(1.-smoothstep(.82,1.,spot.z));",
      "float core=1.-smoothstep(.025,.24+.17*(1.-profile.x),side);",
      "float travel=fract(span*profile.y-phase*.22);",
      "float scan=smoothstep(.49,.58,travel)*(1.-smoothstep(.61,.74,travel));",
      "float near=smoothstep(.016,.145,span);",
      "float mist=smoothstep(.05,.34,haze)*(1.-smoothstep(.65,1.,haze));",
      // Some perto da câmera: dentro do cone, o chão continua visível.
      "float camFade=smoothstep(1.5,6.5,length(viewPos));",
      "float alpha=camFade*near*edge*reach*power*mix(.035+.08*core+.3*scan,mist*(.02+.1*core+.05*scan),spot.w);",
      "gl_FragColor=vec4(mix(tint,vec3(.9,.94,1.),.1*core+.04*scan),alpha);",
      "#include <tonemapping_fragment>",
      "#include <colorspace_fragment>",
      "}",
    ].join("\n"),
  });
  const mesh = new T.Mesh(geometry, material);
  mesh.name = "firewall-optics";
  mesh.renderOrder = 4;
  mesh.frustumCulled = false;
  mesh.visible = false;

  function aim(
    eye: T.Vector3,
    x: number,
    z: number,
    yaw: number,
    length: number,
    angle: number,
    tracking: boolean,
    time: number,
    calm: boolean,
    low: boolean,
  ) {
    const floor = 0.019;
    // Use a posição do corpo como reserva se o focinho cruzar a margem de uma parede.
    const ex = open(index(eye.x, eye.z)) ? eye.x : x;
    const ez = open(index(eye.x, eye.z)) ? eye.z : z;
    positions.setXYZ(0, ex, floor, ez);
    positions.setXYZ(vertices, eye.x, eye.y, eye.z);
    signal.setXYZW(vertices, 0, 0, 0, 1);
    for (let j = 0; j <= rays; j++) {
      const side = (2 * j) / rays - 1;
      const a = yaw + angle * side;
      const dx = Math.sin(a),
        dz = Math.cos(a);
      const d = wallRange(ex, ez, dx, dz, length);
      const u = d / length;
      const px = ex + dx * d,
        pz = ez + dz * d;
      positions.setXYZ(j + 1, px, floor, pz);
      positions.setXYZ(vertices + j + 1, px, floor, pz);
      signal.setXYZW(j + 1, side * u, u, 1, 0);
      signal.setXYZW(vertices + j + 1, side * u, u, 1, 1);
    }
    uniforms.power.value = tracking ? 0.34 : 0.24;
    uniforms.phase.value = calm ? 0 : time * speed;
    positions.needsUpdate = signal.needsUpdate = true;
    geometry.setDrawRange(0, rays * (low ? 3 : 6));
    mesh.visible = true;
  }
  return { mesh, aim };
}
