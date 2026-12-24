import * as T from "three";

// A imagem segue linear até o último passe, sem copiar o framebuffer do canvas.
// O filtro só atua na cena 3D. A interface é composta pelo navegador.
export class FrameClarity {
  private target: T.WebGLRenderTarget | null = null;
  private scene = new T.Scene();
  private camera = new T.Camera();
  private geometry = new T.PlaneGeometry(2, 2);
  private material = new T.ShaderMaterial({
    depthTest: false,
    depthWrite: false,
    uniforms: {
      frame: { value: null as T.Texture | null },
      texel: { value: new T.Vector2() },
      sharpness: { value: 0 },
      grain: { value: 0 },
      seed: { value: 0 },
      smoothEdges: { value: 1 },
    },
    vertexShader: [
      "varying vec2 pixel;",
      "void main() { pixel=uv; gl_Position=vec4(position.xy,0.,1.); }",
    ].join("\n"),
    fragmentShader: [
      "varying vec2 pixel;",
      "uniform sampler2D frame;",
      "uniform vec2 texel;",
      "uniform float sharpness;",
      "uniform float grain;",
      "uniform float seed;",
      "uniform float smoothEdges;",
      "float luma(vec3 c){return sqrt(max(0.,dot(c,vec3(.299,.587,.114))));}",
      "void main(){",
      "  vec3 c=texture2D(frame,pixel).rgb;",
      "  vec3 l=texture2D(frame,pixel-vec2(texel.x,0.)).rgb;",
      "  vec3 r=texture2D(frame,pixel+vec2(texel.x,0.)).rgb;",
      "  vec3 t=texture2D(frame,pixel+vec2(0.,texel.y)).rgb;",
      "  vec3 b=texture2D(frame,pixel-vec2(0.,texel.y)).rgb;",
      "  float L=luma(l),R=luma(r),T=luma(t),B=luma(b),C=luma(c);",
      "  float lo=min(C,min(min(L,R),min(T,B)));",
      "  float hi=max(C,max(max(L,R),max(T,B)));",
      "  float contrast=hi-lo;",
      "  vec2 slope=vec2(R-L,T-B);",
      "  float magnitude=length(slope);",
      "  vec3 average=(l+r+t+b)*.25;",
      "  if(smoothEdges>.5&&contrast>max(.038,hi*.137)){",
      "    vec2 along=vec2(-slope.y,slope.x)*texel*(.85/max(.04,magnitude));",
      "    vec3 line=.5*(texture2D(frame,pixel-along).rgb+texture2D(frame,pixel+along).rgb);",
      "    float isolated=1.-smoothstep(.025,.18,magnitude/max(.001,contrast));",
      "    float amount=.57*smoothstep(.025,.19,contrast);",
      "    c=mix(c,mix(line,average,.35*isolated),amount);",
      "  } else {",
      "    float detail=smoothstep(.012,.035,contrast);",
      "    vec3 lower=min(c,min(min(l,r),min(t,b)));",
      "    vec3 upper=max(c,max(max(l,r),max(t,b)));",
      "    c=clamp(c+(c-average)*sharpness*detail,lower,upper);",
      "  }",
      "  gl_FragColor=vec4(c,1.);",
      "  #include <tonemapping_fragment>",
      "  #include <colorspace_fragment>",
      // Granulado de filme no espaço de exibição: mais visível nos tons médios,
      // quase nada no preto, para o escuro continuar escuro.
      "  float g=fract(sin(dot(gl_FragCoord.xy+seed*vec2(37.1,91.7),vec2(12.9898,78.233)))*43758.5453)-.5;",
      "  float lum=dot(gl_FragColor.rgb,vec3(.299,.587,.114));",
      "  gl_FragColor.rgb+=g*grain*(.3+.7*smoothstep(0.,.22,lum));",
      "}",
    ].join("\n"),
  });

  /** Intensidade do granulado (0 desliga) e semente do quadro atual. */
  grain = 0;
  seed = 0;
  /** Filtro de contorno e amostras extras por pixel (0 ou 4). */
  smooth = true;
  samples = 0;

  constructor() {
    const screen = new T.Mesh(this.geometry, this.material);
    screen.frustumCulled = false;
    this.scene.add(screen);
  }

  render(
    renderer: T.WebGLRenderer,
    world: T.Scene,
    camera: T.Camera,
    width: number,
    height: number,
    sharpness: number,
  ) {
    if (this.target && this.target.samples !== this.samples) this.release();
    if (!this.target) {
      this.target = new T.WebGLRenderTarget(width, height, {
        type: T.HalfFloatType,
        minFilter: T.LinearFilter,
        magFilter: T.LinearFilter,
        samples: this.samples,
      });
      this.material.uniforms.frame.value = this.target.texture;
    } else if (this.target.width !== width || this.target.height !== height) {
      this.target.setSize(width, height);
    }
    this.material.uniforms.texel.value.set(1 / width, 1 / height);
    this.material.uniforms.sharpness.value = sharpness;
    this.material.uniforms.grain.value = this.grain;
    this.material.uniforms.seed.value = this.seed;
    this.material.uniforms.smoothEdges.value = +this.smooth;
    renderer.setRenderTarget(this.target);
    renderer.render(world, camera);
    renderer.setRenderTarget(null);
    const previous = renderer.info.autoReset;
    renderer.info.autoReset = false;
    renderer.render(this.scene, this.camera);
    renderer.info.autoReset = previous;
  }

  release() {
    if (!this.target) return;
    this.target.dispose();
    this.target = null;
    this.material.uniforms.frame.value = null;
  }

  dispose() {
    this.release();
    this.geometry.dispose();
    this.material.dispose();
  }
}
