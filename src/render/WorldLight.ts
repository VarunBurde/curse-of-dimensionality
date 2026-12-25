import * as THREE from 'three';
import type { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';

// The scene's resolved depth is still available when the lens samples the
// bloomed colour. Work there, before the grade, without another render pass.
const AIR = /* glsl */ `
  uniform sampler2D tSceneDepth;
  uniform vec4 uProjection;
  uniform vec3 uSunScreen;
  uniform vec3 uShaftColour;
  uniform float uContact;

  // Sum opposite horizons. On a flat surface the depth slopes cancel,
  // including on the hillside. Ignore large jumps across silhouettes.
  float horizonPair(vec2 uv, vec2 offset, float r, float z, float scale) {
    vec2 gap = scale * (z - vec2(texture2D(tSceneDepth,uv+offset).x, texture2D(tSceneDepth,uv-offset).x));
    vec2 horizon = gap * inversesqrt(gap*gap + r*r);
    vec2 nearby = 1.-smoothstep(vec2(.18),vec2(.68),abs(gap));
    return max(0.,dot(horizon,nearby)-.09);
  }

  vec3 airLight(vec3 col, vec2 uv) {
    if (uContact<=0.) return col;
    float z = texture2D(tSceneDepth,uv).x;
    float depth = 1./(uProjection.w + (1.-z)*uProjection.z);
    // Screen-locked interleaving breaks up repeated silhouettes without
    // shimmer from frame-to-frame random sampling.
    float jitter = fract(52.982 * fract(dot(gl_FragCoord.xy,vec2(.06711,.00584))));
    if (depth<36.) {
      vec2 x = normalize(vec2(1.,.8*(jitter-.5)));
      vec2 y = vec2(-x.y,x.x);
      float r = clamp(.011*depth,.032,.15) * (.75+.5*jitter);
      vec2 stride = uProjection.xy * r/depth;
      float scale = depth*depth*uProjection.z;
      float block = horizonPair(uv, stride*x*.43, .43*r,z,scale)
                  + horizonPair(uv, stride*y*.57, .57*r,z,scale)
                  + horizonPair(uv, stride*(x+y)*.63, .89*r,z,scale)
                  + horizonPair(uv, stride*(y-x)*.84, 1.19*r,z,scale);
      float shade = min(.29,block*.091) * (1.-smoothstep(15.,36.,depth)) * uContact;
      col *= 1.-shade*vec3(1.,.95,.87);
    }
    // Only low sunlight scatters. Follow a ray towards the projected disk,
    // gathering sky visibility through gaps in trees and between buildings.
    if (uSunScreen.z>0.) {
      vec2 ray = uSunScreen.xy-uv;
      vec2 angle = ray/uProjection.xy;
      float cone = 1.-smoothstep(.0,.63,dot(angle,angle));
      if (cone>.001) {
        float light = 0.;
        for (int i=0;i<14;i++) {
          float t = (float(i)+jitter)/14.;
          t = 1.-(1.-t)*(1.-t);
          float sky = texture2D(tSceneDepth,uv+ray*t).x;
          light += step(.999994,sky);
        }
        // Keep nearby silhouettes legible, and preserve highlights on sky.
        float veil = smoothstep(1.8,17.,depth) * mix(1.,.21,step(.999994,z));
        col += uShaftColour * (uSunScreen.z * light/14. * cone * veil);
      }
    }
    return col;
  }
`;

/** Only the open world's perspective camera opts in. The render target
 * resizes and releases its depth attachment along with its colour buffer. */
export class WorldLight {
  private readonly projection = new THREE.Vector4();
  private readonly sun = new THREE.Vector3();
  private readonly tint = new THREE.Color();
  private readonly contact = { value: 1 };
  private readonly to = new THREE.Vector3();

  constructor(
    lens: ShaderPass,
    target: THREE.WebGLRenderTarget,
    private camera: THREE.PerspectiveCamera,
    private key: THREE.DirectionalLight,
    private direction?: THREE.Vector3
  ) {
    const depth = new THREE.DepthTexture(target.width, target.height, THREE.UnsignedIntType);
    target.depthTexture = depth;
    const u = lens.uniforms;
    u.tSceneDepth = { value: depth };
    u.uProjection = { value: this.projection };
    u.uSunScreen = { value: this.sun };
    u.uShaftColour = { value: this.tint };
    u.uContact = this.contact;
    lens.material.fragmentShader = lens.material.fragmentShader
      .replace('void main() {', AIR + '\n    void main() {')
      .replace('vec3 col = vec3(r, g, b);', 'vec3 col = airLight(vec3(r, g, b), uv);');
  }

  update(size: THREE.Vector2, pixelRatio: number): void {
    const { camera, key, to, projection, sun } = this, p = camera.projectionMatrix.elements,
      pixels = size.x * size.y, smooth = THREE.MathUtils.smoothstep;
    // Fade out as the resolution governor approaches its lowest setting.
    // On very dense screens, drop the more expensive shafts first.
    this.contact.value = smooth(pixelRatio, .54, .78) * (1 - smooth(pixels, 5_600_000, 8_300_000));
    projection.set(.5 * p[0], .5 * p[5], 1 / camera.near - 1 / camera.far, 1 / camera.far);
    sun.z = 0;
    const power = smooth(pixelRatio, .75, .94) * smooth(key.intensity, 1.52, 2.45) * (1 - smooth(pixels, 2_600_000, 3_700_000));
    if (!power) return;
    if (this.direction) to.copy(this.direction);
    else to.subVectors(key.position, key.target.position).normalize();
    const low = 1 - smooth(to.y, .43, .77);
    if (!low) return;
    camera.updateMatrixWorld();
    to.transformDirection(camera.matrixWorldInverse);
    if (to.z >= -.1) return;
    const x = -projection.x * to.x / to.z, y = -projection.y * to.y / to.z;
    const view = 1 - smooth(Math.max(Math.abs(x), Math.abs(y)), .41, .53);
    sun.set(.5 + x, .5 + y, .091 * view * low * power);
    this.tint.copy(key.color);
  }
}
