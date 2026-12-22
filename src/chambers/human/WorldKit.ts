import * as THREE from 'three';
import { villageTrim } from '../../render/Ornament';
import { meadow, peaks } from '../../render/Landscape';
import { loadPBRSet } from '../../render/Environment';
import { crown, floraMaterials, growTree, treeMeshes } from '../../render/Flora';
import { mudHut } from '../../render/Buildings';

/**
 * Small, cheap, stylised props for the human-scale worlds (5D and up): skies, ground, water,
 * trees, huts, rocks, plates, beacons and floating labels. Trees and round huts are the same ones
 * Earth and the island use.
 */

export function mat(color: number, opts: Partial<THREE.MeshStandardMaterialParameters> = {}): THREE.MeshStandardMaterial {
  return weather(new THREE.MeshStandardMaterial({ color, roughness: 0.82, metalness: 0.0, flatShading: true, ...opts }));
}

/** Break up a plain colour: mottled tone, fine relief and uneven sheen, fixed to the object. */
function weather(m: THREE.MeshStandardMaterial): THREE.MeshStandardMaterial {
  m.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vOwn;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvOwn=position*vec3(length(modelMatrix[0].xyz),length(modelMatrix[1].xyz),length(modelMatrix[2].xyz));');
    s.fragmentShader = s.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        varying vec3 vOwn;
        float grit(vec3 p){ p=fract(p*vec3(.1031,.103,.0973)); p+=dot(p,p.yxz+33.33); return fract((p.x+p.y)*p.z); }
        float lump(vec3 p){ vec3 i=floor(p),f=fract(p); f=f*f*(3.-2.*f);
          return mix(mix(mix(grit(i),grit(i+vec3(1,0,0)),f.x),mix(grit(i+vec3(0,1,0)),grit(i+vec3(1,1,0)),f.x),f.y),
            mix(mix(grit(i+vec3(0,0,1)),grit(i+vec3(1,0,1)),f.x),mix(grit(i+vec3(0,1,1)),grit(i+1.),f.x),f.y),f.z); }`
      )
      .replace(
        '#include <normal_fragment_maps>',
        `#include <normal_fragment_maps>
        float near=1.-smoothstep(12.,45.,length(vViewPosition));
        float broad=lump(vOwn*.9)*.6+lump(vOwn*2.7+9.)*.4, fine=lump(vOwn*9.)*.6+lump(vOwn*23.)*.4;
        float height=(broad*.05+fine*.016)*near;
        vec3 ex=dFdx(-vViewPosition), ey=dFdy(-vViewPosition), r1=cross(ey,normal), r2=cross(normal,ex);
        float det=dot(ex,r1);
        normal=normalize(abs(det)*normal-sign(det)*(dFdx(height)*r1+dFdy(height)*r2));
        diffuseColor.rgb*=.72+.4*broad+.2*mix(.5,fine,near);
        roughnessFactor=clamp(roughnessFactor*(.82+.36*fine),.04,1.);`
      );
  };
  m.customProgramCacheKey = () => 'weather';
  return m;
}

export function glowMat(color: number, opacity = 1): THREE.MeshBasicMaterial {
  return new THREE.MeshBasicMaterial({ color, transparent: opacity < 1, opacity, depthWrite: opacity >= 1 });
}

/** A huge sphere painted with a vertical gradient (horizon → zenith), never fogged. */
export function skyDome(top: number, horizon: number, bottom: number, radius = 160): THREE.Mesh {
  const m = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    uniforms: {
      uTop: { value: new THREE.Color(top) },
      uHorizon: { value: new THREE.Color(horizon) },
      uBottom: { value: new THREE.Color(bottom) },
    },
    vertexShader: /* glsl */ `
      varying vec3 vDir;
      void main() {
        vDir = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 uTop; uniform vec3 uHorizon; uniform vec3 uBottom;
      varying vec3 vDir;
      float hash(vec2 p) { p = fract(p*vec2(123.34,456.21)); p += dot(p,p+45.32); return fract(p.x*p.y); }
      float mist(vec2 p) {
        vec2 i = floor(p), f = fract(p);
        f = f*f*(3.-2.*f);
        return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
      }
      float fbm(vec2 p) { return mist(p)*.5 + mist(p*2.03+7.)*.26 + mist(p*4.1+3.)*.14 + mist(p*8.3)*.07 + mist(p*17.)*.03; }
      void main() {
        vec3 ray = normalize(vDir);
        float h = ray.y;
        vec3 c = h > 0.0 ? mix(uHorizon, uTop, pow(clamp(h * 1.5, 0.0, 1.0), 0.5)) : mix(uHorizon, uBottom, pow(clamp(-h, 0.0, 1.0), 0.6));
        if (h > 0.) {
          float day = smoothstep(.11,.65,uHorizon.r + uHorizon.g);
          vec3 sunDir = normalize(vec3(-.48,.22,-1.));
          float sun = max(0.,dot(ray,sunDir));
          vec3 warm = vec3(1.0,.66,.34);
          // Kept under the bloom's threshold everywhere but the disc, so the horizon never whites out
          c += warm * day * (.12*pow(sun,8.) + .3*pow(sun,70.));
          vec2 uv = ray.xz / (h + .16) * vec2(1.,1.7);
          float cloud = fbm(uv), toSun = fbm(uv + normalize(sunDir.xz) * .22);
          float amount = smoothstep(.46,.74,cloud) * smoothstep(.0,.14,h);
          float lit = clamp(.5 + (cloud - toSun) * 3.2, 0., 1.);
          vec3 shade = mix(uTop, uHorizon, .45) * .72;
          vec3 bright = mix(uHorizon, vec3(max(max(uHorizon.r,uHorizon.g),uHorizon.b)), .35) * 1.02;
          c = mix(c, mix(shade, bright, lit) + warm * day * .3 * pow(sun,6.), amount * .82);
          c += warm * day * 5. * smoothstep(.9986,.9992,sun) * (1.-amount*.8);
        }
        gl_FragColor = vec4(c, 1.0);
      }`,
  });
  const dome = new THREE.Mesh(new THREE.SphereGeometry(radius, 32, 16), m);
  dome.renderOrder = -10;
  dome.frustumCulled = false;
  return dome;
}

/** Twinkling points scattered on a shell (night skies, the void between universes). */
export function starField(count: number, radius: number, color = 0xffffff, size = 0.35): THREE.Points {
  const pts = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    const u = Math.random() * 2 - 1;
    const th = Math.random() * Math.PI * 2;
    const r = radius * (0.85 + Math.random() * 0.15);
    const s = Math.sqrt(1 - u * u);
    pts.set([r * s * Math.cos(th), r * u, r * s * Math.sin(th)], i * 3);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pts, 3));
  const p = new THREE.Points(
    g,
    new THREE.PointsMaterial({ color, size, sizeAttenuation: true, transparent: true, opacity: 0.85, fog: false, depthWrite: false })
  );
  p.frustumCulled = false;
  return p;
}

/** A flat slab of ground: top surface at y = top. */
export function slab(w: number, d: number, color: number, top = 0, thick = 0.6, path?: (x: number, z: number) => number): THREE.Mesh {
  const grass = color === 0x7da35a || color === 0x86a85e || color === 0x7fa35a;
  const set = color ? loadPBRSet(grass ? 'concrete_wall_008' : 'marble_01', w / 6, d / 6) : {};
  // (no roughness map: these scans are polished, and a low light turned whole floors to foil)
  const surface = mat(grass ? 0xffffff : color, { ...set, roughnessMap: null, roughness: grass ? 1 : 0.78 });
  surface.normalScale.setScalar(grass ? .58 : .4);
  const grain = grass ? Math.min(2, 144 / Math.max(w, d)) : 0;
  const geo = new THREE.BoxGeometry(w, thick, d, Math.max(1,w*grain), 1, Math.max(1,d*grain));
  const m = new THREE.Mesh(geo, surface);
  if (grass) {
    // The same path mask colours the earth and keeps the blades off the path.
    surface.vertexColors = true;
    const pos = geo.attributes.position;
    const colours = new Float32Array(pos.count*3);
    const grassTone = new THREE.Color(0x839952), light = new THREE.Color(0xb2c567);
    const dry = new THREE.Color(0xf3cd97), tone = new THREE.Color();
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i), z = pos.getZ(i);
      const patch = .45 + .23*Math.cos(x*.44+z*.21) + .19*Math.sin(z*.76-x*.13) + .12*Math.sin(17*x+41*z);
      tone.copy(grassTone).lerp(light,patch).lerp(dry,path?.(x,z) ?? 0);
      tone.toArray(colours, i*3);
    }
    geo.setAttribute('color', new THREE.BufferAttribute(colours,3));
    const blades = meadow(w,d,path);
    blades.position.y = thick / 2;
    m.add(blades);
  }
  m.position.y = top - thick / 2;
  m.receiveShadow = true;
  return m;
}

/** Gently moving water. */
export class Water {
  readonly mesh: THREE.Mesh;
  private geo: THREE.PlaneGeometry;
  private base: Float32Array;
  constructor(w: number, d: number, color = 0x2f86b8, opacity = 0.82) {
    this.geo = new THREE.PlaneGeometry(w, d, Math.max(2, Math.round(w / 1.5)), Math.max(2, Math.round(d / 1.5)));
    this.geo.rotateX(-Math.PI / 2);
    this.base = (this.geo.attributes.position.array as Float32Array).slice();
    this.mesh = new THREE.Mesh(
      this.geo,
      new THREE.MeshStandardMaterial({
        color,
        roughness: 0.1,
        metalness: 0.05,
        transparent: true,
        opacity,
      })
    );
    // Ripples finer than the mesh, so the surface breaks up the sky it reflects.
    (this.mesh.material as THREE.MeshStandardMaterial).onBeforeCompile = (s) => {
      s.uniforms.uFlow = this.flow;
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vRip;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvRip=position.xz;');
      s.fragmentShader = s.fragmentShader
        .replace(
          '#include <common>',
          `#include <common>
          varying vec2 vRip; uniform float uFlow;
          vec2 rip(vec2 p,vec2 d,float k,float v){ return d*cos(dot(p,d)*k+uFlow*v); }`
        )
        .replace(
          '#include <normal_fragment_maps>',
          `#include <normal_fragment_maps>
          vec2 w=vRip+.35*sin(vRip.yx*1.3+uFlow*.4);
          vec2 n=rip(w,vec2(.8,.6),3.1,1.7)+rip(w,vec2(-.4,.9),5.3,2.2)*.7+rip(w,vec2(.95,-.3),8.7,2.9)*.45+rip(w,vec2(-.7,-.7),14.1,3.6)*.3;
          normal=normalize(normal+mat3(viewMatrix)*vec3(n.x,0.,n.y)*.09);`
        );
    };
    this.mesh.receiveShadow = true;
  }
  private flow = { value: 0 };
  update(t: number): void {
    this.flow.value = t;
    const pos = this.geo.attributes.position.array as Float32Array;
    for (let i = 0; i < pos.length; i += 3) {
      const x = this.base[i];
      const z = this.base[i + 2];
      pos[i + 1] = Math.sin(x * 0.7 + t * 1.3) * 0.06 + Math.cos(z * 0.9 + t * 1.1) * 0.05;
    }
    this.geo.attributes.position.needsUpdate = true;
    this.geo.computeVertexNormals();
  }
}

/** A tree about `height` metres tall: children are [bark, leaves]. Every call grows a different one. */
export function tree(height = 4, canopy = 0x3f8f4a, trunk = 0x7a5232, kind: 'round' | 'tall' | 'palm' = 'round'): THREE.Group {
  const g = new THREE.Group();
  const seed = 1 + Math.floor(Math.random() * 1e5);
  // (pines and palms read `height` as their own scale: see growTree)
  const parts =
    kind === 'round'
      ? growTree('broad', seed, height, canopy, trunk, 1.5)
      : kind === 'tall'
        ? growTree('pine', seed, height * 0.9, canopy, trunk)
        : growTree('palm', seed, height * 0.72, canopy, trunk);
  const { bark, leaves } = floraMaterials();
  g.add(...treeMeshes(parts, bark, leaves));
  return g;
}

/** Leaf cards filling these balls [x, y, z, r]: a bush, or a crown for a trunk built by hand. */
export function foliage(balls: [number, number, number, number][], color: number, perBall = 420, leaf = 0.2): THREE.Mesh {
  const m = new THREE.Mesh(crown(balls, perBall, leaf, color, balls.length), floraMaterials().leaves);
  m.castShadow = m.receiveShadow = true;
  return m;
}

/** A clipped hedge filling the box (its centre is the box's): leaves all over a dark, solid heart. */
export function hedge(w: number, h: number, d: number): THREE.Mesh {
  const heart = new THREE.Mesh(new THREE.BoxGeometry(Math.max(0.1, w - 0.16), h - 0.1, Math.max(0.1, d - 0.16)), mat(0x1c3318));
  const long = Math.max(w, d), thick = Math.min(w, d), n = Math.max(2, Math.round(long / 0.42));
  const balls: [number, number, number, number][] = [];
  for (let i = 0; i < n; i++) {
    const u = ((i + 0.5) / n - 0.5) * long;
    for (let y = 0.25; y < h; y += 0.42) balls.push([w >= d ? u : 0, y - h / 2, w >= d ? 0 : u, thick * 0.62]);
  }
  const leaves = foliage(balls, 0x4a7236, 170, 0.15);
  leaves.castShadow = false; // the heart's shadow is the same shape
  heart.add(leaves);
  heart.castShadow = heart.receiveShadow = true;
  return heart;
}

export function rock(r = 0.8, color = 0x8a8f96): THREE.Mesh {
  // Split and worn: a ball with a few broken faces sliced off it.
  const g = new THREE.IcosahedronGeometry(r, 4),
    p = g.attributes.position,
    v = new THREE.Vector3(),
    cuts = Array.from({ length: 9 }, () => new THREE.Vector4(...new THREE.Vector3().randomDirection().toArray(), r * (0.68 + 0.22 * Math.random())));
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    for (const c of cuts) {
      const over = v.x * c.x + v.y * c.y + v.z * c.z - c.w;
      if (over > 0) v.addScaledVector(c as unknown as THREE.Vector3, -over);
    }
    p.setXYZ(i, v.x, v.y, v.z);
  }
  g.computeVertexNormals();
  const m = new THREE.Mesh(g, mat(color));
  m.scale.set(1, 0.7, 1.1);
  m.rotation.set(Math.random(), Math.random() * 6, 0);
  m.position.y = r * 0.45;
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}

/** A hipped roof laid in overlapping courses of clay tiles; its eaves are at y = 0. */
function tileRoof(w: number, d: number, h: number, color: number): THREE.Mesh {
  const pos: number[] = [], rgb: number[] = [];
  const base = new THREE.Color(color), tone = new THREE.Color();
  const courses = 9, run = Math.min(w, d) / 2;
  const quad = (a: number[], b: number[], c: number[], e: number[], k: number) => {
    pos.push(...a, ...b, ...c, ...a, ...c, ...e);
    tone.copy(base).multiplyScalar(k);
    for (let i = 0; i < 6; i++) rgb.push(tone.r, tone.g, tone.b);
  };
  for (let i = 0; i < courses; i++) {
    const s0 = (run * i) / courses, s1 = (run * (i + 1)) / courses;
    const y0 = (h * i) / courses, y1 = (h * (i + 1)) / courses, lip = 0.07;
    for (let side = 0; side < 4; side++) {
      const long = side % 2 === 0;
      const half = (long ? w : d) / 2, out = (long ? d : w) / 2;
      const turn = (side * Math.PI) / 2, cos = Math.round(Math.cos(turn)), sin = Math.round(Math.sin(turn));
      const at = (x: number, y: number, z: number) => [x * cos + z * sin, y, -x * sin + z * cos];
      const tiles = Math.max(1, Math.round(((half - s0) * 2) / 0.28));
      for (let t = 0; t < tiles; t++) {
        const u0 = (t / tiles) * 2 - 1, u1 = ((t + 1) / tiles) * 2 - 1, k = 0.72 + 0.5 * Math.random();
        const b0 = u0 * (half - s0), b1 = u1 * (half - s0), t0 = u0 * (half - s1), t1 = u1 * (half - s1);
        quad(at(b0, y0 + lip, out - s0), at(b1, y0 + lip, out - s0), at(t1, y1, out - s1), at(t0, y1, out - s1), k);
        quad(at(b0, y0 - 0.02, out - s0), at(b1, y0 - 0.02, out - s0), at(b1, y0 + lip, out - s0), at(b0, y0 + lip, out - s0), k * 0.6);
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(rgb, 3));
  g.computeVertexNormals();
  const roof = new THREE.Mesh(g, mat(0xffffff, { vertexColors: true, side: THREE.DoubleSide }));
  roof.castShadow = roof.receiveShadow = true;
  return roof;
}

/** A village house with its door facing +z: a round thatched hut when square, else plastered walls under a tiled roof. */
export function hut(w = 3, d = 3, h = 2.2, wall = 0xd9b98a, roof = 0x9c4a2e): THREE.Group {
  const g = new THREE.Group();
  if (w === d) {
    // (the round hut's walls are 4.9 m across)
    const round = mudHut(1 + Math.floor(Math.random() * 50), wall);
    round.scale.setScalar((w + 0.3) / 4.9);
    g.add(round);
    return g;
  }
  const body = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat(wall));
  body.position.y = h / 2;
  body.castShadow = true;
  body.receiveShadow = true;
  const top = tileRoof(w + 0.9, d + 0.9, h * 0.62, roof);
  top.position.y = h;
  const ridge = new THREE.Mesh(new THREE.BoxGeometry(Math.max(w, d) - Math.min(w, d) + 0.3, 0.16, 0.22), mat(roof));
  ridge.position.y = h * 1.62;
  if (d > w) ridge.rotation.y = Math.PI / 2;
  ridge.castShadow = true;
  const door = new THREE.Mesh(new THREE.PlaneGeometry(w * 0.3, h * 0.6), mat(0x4a2f1c));
  door.position.set(0, h * 0.3, d / 2 + 0.01);
  g.add(body, top, ridge, door, villageTrim(w, d, h));
  return g;
}

/** A pressure plate on the ground (its ring lights up while pressed). */
export class Plate {
  readonly group = new THREE.Group();
  private ring: THREE.Mesh;
  private ringMat: THREE.MeshBasicMaterial;
  constructor(private color = 0xf5c451, readonly radius = 0.9) {
    const base = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius * 1.08, 0.14, 24), mat(0x6b6256));
    base.position.y = 0.07;
    base.receiveShadow = true;
    this.ringMat = glowMat(color, 0.55);
    this.ring = new THREE.Mesh(new THREE.TorusGeometry(radius * 0.78, 0.07, 8, 32), this.ringMat);
    this.ring.rotation.x = Math.PI / 2;
    this.ring.position.y = 0.16;
    this.group.add(base, this.ring);
  }
  setPressed(on: boolean, t: number): void {
    this.ringMat.opacity = on ? 0.95 : 0.35 + Math.sin(t * 3) * 0.12;
    this.ring.position.y = on ? 0.1 : 0.16;
  }
  setColor(c: number): void {
    this.color = c;
    this.ringMat.color.setHex(c);
  }
}

/** A tall soft column of light that says "go here". */
export class Beacon {
  readonly group = new THREE.Group();
  private beam: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>;
  private ring: THREE.Mesh;
  constructor(color = 0x7cf5c8, height = 7) {
    this.beam = new THREE.Mesh(
      new THREE.PlaneGeometry(2.65, height),
      new THREE.ShaderMaterial({
        uniforms: { tint: { value: new THREE.Color(color) }, time: { value: 0 } },
        transparent: true, blending: THREE.AdditiveBlending, depthWrite: false,
        vertexShader: `
          varying vec2 vUv;
          void main() {
            vUv = uv;
            vec4 p = modelViewMatrix * vec4(0., position.y, 0., 1.);
            p.x += position.x;
            gl_Position = projectionMatrix * p;
          }`,
        fragmentShader: `
          varying vec2 vUv;
          uniform vec3 tint;
          uniform float time;
          void main() {
            float x = abs(vUv.x*2.-1.);
            float y = vUv.y;
            float fade = pow(1.-y,2.);
            float veil = pow(1.-x,2.)*(.22 + .04*sin(35.*x - time + y*2.));
            float ray = .31*exp(-65.*x);
            float base = .36*exp(-13.*y-3.*x*x);
            gl_FragColor = vec4(tint, (veil+ray)*fade + base);
          }`,
      })
    );
    this.beam.position.y = height / 2;
    this.ring = new THREE.Mesh(new THREE.TorusGeometry(0.95, 0.034, 8, 56), glowMat(color, 0.9));
    this.ring.rotation.x = Math.PI / 2;
    this.ring.position.y = 0.08;
    this.group.add(this.beam, this.ring);
  }
  update(t: number): void {
    const s = 1 + Math.sin(t * 2.6) * 0.08;
    this.ring.scale.set(s, s, s);
    this.beam.material.uniforms.time.value = t;
  }
}

/** One big letter or number on a dark disc, facing the camera at any distance: for naming the parts of a puzzle. */
export function glyph(text: string, color = '#ffffff', size = 0.8): THREE.Sprite {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 128;
  const c = canvas.getContext('2d')!;
  c.fillStyle = 'rgba(6,10,20,0.85)';
  c.strokeStyle = c.shadowColor = color;
  c.lineWidth = 6;
  c.beginPath();
  c.arc(64, 64, 56, 0, Math.PI * 2);
  c.fill();
  c.stroke();
  c.fillStyle = color;
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.font = `bold ${text.length > 2 ? 40 : 66}px "Space Grotesk", sans-serif`;
  c.fillText(text, 64, 68, 104);
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map, transparent: true, depthWrite: false, fog: false, toneMapped: false }));
  s.scale.setScalar(size);
  s.renderOrder = 20;
  return s;
}

/** A short text label that floats in the world and always faces the camera. `far`: it does not fade with distance. */
export function textSprite(text: string, color = '#ffffff', width = 4, sub?: string, far = false): THREE.Sprite {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = sub ? 160 : 112;
  const c = canvas.getContext('2d')!;
  c.fillStyle = 'rgba(6,10,20,0.78)';
  c.beginPath();
  c.roundRect(6, 6, 500, canvas.height - 12, 6);
  c.fill();
  c.strokeStyle = color;
  c.lineWidth = 2;
  c.stroke();
  c.fillStyle = color;
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.font = 'bold 44px "Space Grotesk", sans-serif';
  c.fillText(text, 256, sub ? 56 : canvas.height / 2, 480);
  if (sub) {
    c.fillStyle = '#d8dee9';
    c.font = '30px "Space Grotesk", sans-serif';
    c.fillText(sub, 256, 112, 480);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  const smat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, fog: false });
  const s = new THREE.Sprite(smat);
  s.scale.set(width, (width * canvas.height) / 512, 1);
  s.renderOrder = 20;
  // Fade out when the camera comes close (so a sign never fills the screen)
  const camPos = new THREE.Vector3();
  const here = new THREE.Vector3();
  s.onBeforeRender = (_r, _s, camera) => {
    camera.getWorldPosition(camPos);
    s.getWorldPosition(here);
    const d = camPos.distanceTo(here);
    // Gone when closer than ~1.3 sign-widths, fully shown from ~2.4 widths away
    smat.opacity = THREE.MathUtils.smoothstep(d / width, 1.3, 2.4) *
      (far ? 1 : 1 - THREE.MathUtils.smoothstep(d / width, 4.2, 7));
  };
  return s;
}

/** Dispose every geometry/material/texture under an object. */
export function disposeTree(root: THREE.Object3D): void {
  root.traverse((o) => {
    const m = o as THREE.Mesh;
    if (m instanceof THREE.InstancedMesh) m.dispose();
    if (m.geometry) m.geometry.dispose();
    const mats = m.material ? (Array.isArray(m.material) ? m.material : [m.material]) : [];
    for (const mm of mats) {
      for (const v of Object.values(mm as unknown as Record<string, unknown>)) {
        if (v instanceof THREE.Texture) v.dispose();
      }
      (mm as THREE.Material).dispose();
    }
  });
}

export const smooth = (x: number) => x * x * (3 - 2 * x);
export const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

/** A stone well. */
export function well(r = 0.9): THREE.Group {
  const g = new THREE.Group();
  const ring = new THREE.Mesh(new THREE.CylinderGeometry(r, r * 1.05, 0.8, 16, 1, true), mat(0x8f8676, { side: THREE.DoubleSide }));
  ring.position.y = 0.4;
  ring.castShadow = true;
  const rim = new THREE.Mesh(new THREE.TorusGeometry(r, 0.12, 6, 18), mat(0x9d9483));
  rim.rotation.x = Math.PI / 2;
  rim.position.y = 0.8;
  const water = new THREE.Mesh(new THREE.CircleGeometry(r * 0.92, 16), mat(0x1e4d6b, { roughness: 0.2 }));
  water.rotation.x = -Math.PI / 2;
  water.position.y = 0.3;
  const postL = new THREE.Mesh(new THREE.BoxGeometry(0.12, 1.6, 0.12), mat(0x6b4a2b));
  postL.position.set(-r, 1.4, 0);
  const postR = postL.clone();
  postR.position.x = r;
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, r * 2.2, 6), mat(0x6b4a2b));
  beam.rotation.z = Math.PI / 2;
  beam.position.y = 2.15;
  g.add(ring, rim, water, postL, postR, beam);
  return g;
}

/** Distant snowy mountains on a ring around the world. */
export function mountains(count = 14, radius = 95, color = 0x6b7a8f): THREE.Group {
  const g = new THREE.Group();
  g.add(peaks(count, radius, color));
  return g;
}
