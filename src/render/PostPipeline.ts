import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { ResolutionGovernor } from '../core/Resolution';

/** Settings → colour filter for every view: 0 none, 1 protanopia, 2 deuteranopia, 3 tritanopia. */
export const lens = { cvd: 0 };

export const DimensionalLensShader = {
  uniforms: {
    tDiffuse: { value: null },
    uTime: { value: 0 },
    uChromatic: { value: 0.0018 },
    uWarp: { value: 0.0 },
    uVignette: { value: 0.40 },
    uGrade: { value: 0 },
    uCvd: { value: 0 },
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    precision highp float;
    uniform sampler2D tDiffuse;
    uniform float uTime;
    uniform float uChromatic;
    uniform float uWarp;
    uniform float uGrade;
    uniform float uVignette;
    uniform float uCvd;
    varying vec2 vUv;

    // Daltonize (Fidaner et al.): simulate the missing cone, then move what was lost into channels still seen.
    vec3 daltonize(vec3 c, float kind) {
      float L = dot(c, vec3(17.8824, 43.5161, 4.11935));
      float M = dot(c, vec3(3.45565, 27.1554, 3.86714));
      float S = dot(c, vec3(0.0299566, 0.184309, 1.46709));
      if (kind < 1.5) L = 2.02344 * M - 2.52581 * S;
      else if (kind < 2.5) M = 0.494207 * L + 1.24827 * S;
      else S = -0.395913 * L + 0.801109 * M;
      vec3 sim = vec3(
        dot(vec3(L, M, S), vec3(0.0809444479, -0.130504409, 0.116721066)),
        dot(vec3(L, M, S), vec3(-0.0102485335, 0.0540193266, -0.113614708)),
        dot(vec3(L, M, S), vec3(-0.000365296938, -0.00412161469, 0.693511405)));
      vec3 e = c - sim;
      return c + vec3(0.0, 0.7 * e.r + e.g, 0.7 * e.r + e.b);
    }

    float rand(vec2 co) {
      return fract(sin(dot(co, vec2(12.9898, 78.233))) * 43758.5453);
    }

    void main() {
      vec2 centered = vUv - 0.5;
      float dist = length(centered);
      vec2 dir = dist > 0.0001 ? centered / dist : vec2(0.0);

      // Dimensional Breakout radial warp pulse
      vec2 uv = vUv - dir * sin(dist * 9.0 - uTime * 8.0) * uWarp * 0.06;

      // Radial chromatic aberration driven by dimensional strain
      float ca = uChromatic * (0.4 + dist * 2.2) + uWarp * 0.006;
      float r = texture2D(tDiffuse, clamp(uv + dir * ca, 0.001, 0.999)).r;
      float g = texture2D(tDiffuse, clamp(uv, 0.001, 0.999)).g;
      float b = texture2D(tDiffuse, clamp(uv - dir * ca, 0.001, 0.999)).b;
      vec3 col = vec3(r, g, b);

      // In physical scenes, separate cold skylight in the shadows
      // from warm key light. Keep puzzle pigments and dark detail.
      float luma = dot(col, vec3(.2126,.7152,.0722));
      vec3 cool = vec3(.82, .98, 1.14);
      vec3 warm = vec3(1.065,1.0,.93);
      vec3 graded = col * mix(cool, warm, smoothstep(.05,.62,luma));
      graded = mix(vec3(luma),graded,1.08);
      col = mix(col, graded, uGrade);

      if (uCvd > 0.5) col = max(daltonize(col, uCvd), 0.0);

      // Subtle cinematic grain & OLED vignette
      float grain = (rand(vUv + fract(uTime)) - 0.5) * 0.007 * min(1., luma * 9.);
      col += grain;
      float vig = 1.0 - dist * dist * uVignette * 1.9;
      col *= clamp(vig, 0.38, 1.0);

      // Bright flash near peak warp transition
      col += vec3(0.85, 0.95, 1.0) * pow(uWarp, 2.2) * 0.55;

      gl_FragColor = vec4(col, 1.0);
    }
  `,
};

/**
 * Multisample a composer's targets. The canvas's own `antialias` only covers direct draws, so
 * without this every edge drawn through the post pipeline is jagged.
 */
export function smoothEdges(composer: EffectComposer, renderer: THREE.WebGLRenderer): void {
  const samples = renderer.getPixelRatio() < 2 ? 4 : 2; // dense screens need less
  composer.renderTarget1.samples = composer.renderTarget2.samples = samples;
}

export class PostPipeline {
  readonly renderer: THREE.WebGLRenderer;
  readonly composer: EffectComposer;
  readonly bloomPass: UnrealBloomPass;
  readonly lensPass: ShaderPass;
  /** Proper tone mapping + sRGB output, for chambers with realistic (PBR) characters. */
  readonly outputPass: OutputPass;
  private governor: ResolutionGovernor;
  /** Highest pixel ratio this screen gets (2 on desktop, 1.5 on touch). */
  private ceiling: number;
  /** Settings → graphics: auto (dynamic resolution), high (always full), low (1× at most). */
  quality: 'auto' | 'high' | 'low' = 'auto';

  constructor(canvas: HTMLCanvasElement, scene: THREE.Scene, camera: THREE.PerspectiveCamera) {
    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      powerPreference: 'high-performance',
    });
    // Phones and tablets have very dense screens but small GPUs: draw at most 1.5 pixels per point there
    const coarse = typeof window.matchMedia === 'function' && window.matchMedia('(pointer: coarse)').matches;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, coarse ? 1.5 : 2));
    this.ceiling = this.renderer.getPixelRatio();
    // the free-roam views see a whole island at once: let a heavy view drop to 0.75× rather than stutter
    this.governor = new ResolutionGovernor(this.ceiling, Math.min(0.75, this.ceiling));
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.15;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    this.composer = new EffectComposer(this.renderer);
    smoothEdges(this.composer, this.renderer);
    this.composer.addPass(new RenderPass(scene, camera));

    this.bloomPass = new UnrealBloomPass(
      new THREE.Vector2(window.innerWidth, window.innerHeight),
      0.85, // strength
      0.48, // radius
      0.28 // threshold
    );
    this.composer.addPass(this.bloomPass);

    this.lensPass = new ShaderPass(DimensionalLensShader);
    this.composer.addPass(this.lensPass);

    this.outputPass = new OutputPass();
    this.outputPass.enabled = false;
    this.composer.addPass(this.outputPass);
  }

  /**
   * The neon chambers were tuned without a final tone-map/sRGB step; realistic chambers
   * (real 3D humans, HDR lighting) need it or skin and materials look wrong.
   */
  /** No lens fringing at all (the island is meant to look clean and painted). */
  cleanLens = false;
  /** Settings → calm visuals: no colour fringing anywhere. */
  calm = false;

  setRealisticOutput(enabled: boolean): void {
    this.outputPass.enabled = enabled;
    this.lensPass.uniforms.uGrade.value = enabled ? 1 : 0;
    // the realistic views share the arenas' grade: a soft highlight bloom and a cinematic vignette
    this.lensPass.uniforms.uVignette.value = enabled ? 0.55 : 0.4;
    this.bloomPass.threshold = enabled ? 0.82 : 0.5;
    this.bloomPass.radius = enabled ? 0.55 : 0.48;
    this.renderer.toneMappingExposure = enabled ? 0.82 : 1.15;
  }

  /** Once a frame: trade render resolution for a steady frame rate (every view shares this renderer). */
  adapt(dt: number): void {
    if (this.quality !== 'high' && this.governor.update(dt)) this.scaleTo(this.governor.scale);
  }

  setQuality(quality: 'auto' | 'high' | 'low'): void {
    if (quality === this.quality) return;
    this.quality = quality;
    const top = quality === 'low' ? Math.min(1, this.ceiling) : this.ceiling;
    this.governor = new ResolutionGovernor(top, Math.min(quality === 'low' ? 0.5 : 0.75, top));
    this.scaleTo(top);
  }

  private scaleTo(ratio: number): void {
    this.renderer.setPixelRatio(ratio);
    this.composer.setPixelRatio(ratio);
    this.resize(window.innerWidth, Math.max(1, window.innerHeight));
  }

  resize(width: number, height: number): void {
    this.renderer.setSize(width, height);
    this.composer.setSize(width, height);
    this.bloomPass.resolution.set(width, height);
  }

  render(elapsed: number, strainLevel: number, warpPulse: number): void {
    this.lensPass.uniforms.uTime.value = elapsed;
    this.lensPass.uniforms.uChromatic.value = this.cleanLens || this.calm ? 0 : 0.00015 + strainLevel * 0.0016;
    this.lensPass.uniforms.uWarp.value = warpPulse;
    this.lensPass.uniforms.uCvd.value = lens.cvd;
    const bloomBase = this.outputPass.enabled ? 0.5 : 0.47;
    this.bloomPass.strength = bloomBase + strainLevel * 0.45 + warpPulse * 0.7;
    this.composer.render();
  }

  dispose(): void {
    this.composer.dispose();
    this.renderer.dispose();
  }
}
