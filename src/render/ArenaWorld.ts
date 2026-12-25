import * as THREE from 'three';
import { loadPBRSet } from './Environment';
import { loadStatue, type StatueId } from '../entities/CelestialStatue';
import { randomStream } from '../core/roads/Crossing';

/** The place around an arena: sky, ridgelines, sea, carved floor, trees and a colossus. */

interface Mood {
  top: number;
  horizon: number;
  sun: number;
  ridge: number;
  key: number;
  power: number;
  stars: number;
}
/** One sky for each world, 0D to 11D. */
const MOODS: Mood[] = [
  { top: 0x16305a, horizon: 0xf08a4a, sun: 0xffd9a0, ridge: 0x2c2a48, key: 0xffc489, power: 4.2, stars: 0.15 }, // last light
  { top: 0x071430, horizon: 0x35809a, sun: 0xcfe6ff, ridge: 0x0d2238, key: 0xb4d2ff, power: 3.4, stars: 1 }, // moonrise
  { top: 0x7d9db4, horizon: 0xf2d9b8, sun: 0xfff0d0, ridge: 0x8a8e98, key: 0xffe9c8, power: 3.4, stars: 0 }, // a page of ink-wash dawn
  { top: 0x2a68ae, horizon: 0xffc679, sun: 0xffe2a0, ridge: 0x8a5a3e, key: 0xffd79a, power: 4.2, stars: 0 }, // the Sun's own noon
  { top: 0x140c3a, horizon: 0x9a5cc8, sun: 0xffd0f4, ridge: 0x241848, key: 0xd8c0ff, power: 3.6, stars: 1 }, // the sky inside a mouth
  { top: 0x2c5a86, horizon: 0xc4e0ee, sun: 0xffffff, ridge: 0x5a7a94, key: 0xe2f0ff, power: 3.5, stars: 0.1 }, // a frozen morning
  { top: 0x2f7a78, horizon: 0xe6e08c, sun: 0xfff6b8, ridge: 0x2c5a44, key: 0xfff0b4, power: 3.8, stars: 0 }, // sun through leaves
  { top: 0x2464a8, horizon: 0xa8dcec, sun: 0xfff6e0, ridge: 0x4a7090, key: 0xfff4e0, power: 3.9, stars: 0 }, // high Himalayan day
  { top: 0x2a1c2c, horizon: 0xe07038, sun: 0xffb27a, ridge: 0x3c2028, key: 0xffa470, power: 4.1, stars: 0.3 }, // the forge at dusk
  { top: 0x1c1a34, horizon: 0x8a86b4, sun: 0xe8e0ff, ridge: 0x2c2a44, key: 0xd4d0f4, power: 3.5, stars: 0.5 }, // Indra's storm, breaking
  { top: 0x5a5a9c, horizon: 0xffb4c0, sun: 0xffe6dc, ridge: 0x7a5a84, key: 0xffd8d0, power: 3.7, stars: 0.1 }, // lotus dawn
  { top: 0x06102c, horizon: 0xd89a5a, sun: 0xffe0a8, ridge: 0x101c3c, key: 0xffd6a0, power: 3.7, stars: 1 }, // the first light on the first water
];
const SUN = new THREE.Vector3(-0.42, 0.2, -1).normalize();
/** Higher than the drawn sun, so shadows stay on the floor instead of crossing all of it. */
const KEY_FROM = new THREE.Vector3(-0.62, 0.78, -0.72).normalize();

const NOISE = /* glsl */ `
  float hash(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
  float noise(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f);
    return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y); }
  float fbm(vec2 p){ return noise(p)*.52+noise(p*2.03+7.)*.26+noise(p*4.1+3.)*.14+noise(p*8.3)*.08; }`;
const SKY = /* glsl */ `
  uniform vec3 uTop,uHorizon,uSun,uRidge,uDir; uniform float uStars,uTime,uFoot;
  ${NOISE}
  float crest(float a,float k){ return (.17-.045*k)*(.45+fbm(vec2(a*(3.+k*2.)+k*9.,k))*1.05)+.02*noise(vec2(a*42.,k)); }
  vec3 ridges(vec3 d, float s, vec3 c, float openWorld){
    float a=atan(d.x,-d.z);
    for(int i=0;i<3;i++){
      float k=float(i);
      float r=crest(a,k);
      // (the angle jumps from one end to the other due south: there both ends are blended into one)
      float seam=smoothstep(2.7,3.1416,abs(a)); if(seam>0.) r=mix(r,.5*(r+crest(a-6.28318*sign(a),k)),seam);
      vec3 far=mix(uHorizon*.55+uSun*pow(s,8.)*.25,uRidge,.3+.3*k);
      if (openWorld>.5) {
        float peaks=noise(d.xz*33.+k)+.39*noise(d.xz*79.+k);
        r=r*.82+.028*(peaks-.67);
        far=mix(uTop*.63,uRidge,.46)+uSun*.16*pow(s,7.);
        far=mix(far,uHorizon,.55*smoothstep(.16,.22,d.y+.028*peaks));
        far=mix(uHorizon,far,(.52+.19*k)*smoothstep(.0,.12,d.y));
      } else far=mix(uHorizon*uFoot,far,smoothstep(-.02,.13,d.y));
      c=mix(c,far,1.-smoothstep(-.0022,.0022,d.y-r));
    }
    return c;
  }
  vec3 heavens(vec3 d){
    float h=max(d.y,0.);
    vec3 c=mix(uHorizon,uTop,pow(clamp(h*1.55,0.,1.),.5));
    float s=max(dot(d,uDir),0.);
    c+=uSun*(pow(s,6.)*.22+pow(s,60.)*.7);
    vec2 u=d.xz/(h+.16);
    float cloud=fbm(u*vec2(.9,2.1)+uTime*.006);
    float lit=smoothstep(.44,.78,cloud)*smoothstep(.0,.12,h);
    c=mix(c,mix(uTop*.6,uHorizon*1.15+uSun*pow(s,5.)*.8,smoothstep(.85,.45,cloud)),lit*.75);
    c+=uSun*smoothstep(.9988,.9993,s)*5.*(1.-lit*.7);
    vec2 g=d.xz/(d.y+.4)*70.; float star=hash(floor(g));
    c+=uStars*step(.992,star)*smoothstep(.28,.0,length(fract(g)-.5))*smoothstep(.1,.4,h)*(1.-lit);
    return ridges(d,s,c,0.);
  }`;

// The travelling sky has two cloud layers. Sample each bank again towards
// the light to find the bright, thin edge and the heavier blue underside.
// The arena water samples heavens() directly, so it never pays for this.
const OPEN_SKY = /* glsl */ `
  uniform float uOpenWorld, uStorm, uFlash;

  float bank(vec2 p) {
    vec2 q = mat2(1.62,1.21,-1.21,1.62)*p;
    vec2 r = mat2(1.53,1.34,-1.34,1.53)*q;
    return .51*noise(p) + .26*noise(q+4.7) + .15*noise(r+2.3) + .08*noise(r*2.34);
  }

  float vein(float y, float seed) {
    return .17*(noise(vec2(y*11.,seed))-.5) + .071*(noise(vec2(y*34.,seed))-.5)
      + .035*(noise(vec2(y*81.,seed))-.5) + .013*(noise(vec2(y*192.,seed))-.5);
  }

  // A flash lights the surrounding cloud, with two filaments peeling
  // away from the same channel. The ridges still occlude the foot.
  vec3 lightning(float azimuth, float h) {
    float seed = floor((uTime+3.4)/13.7); // Weather.sample strike index
    float bearing = (hash(vec2(seed,27.))-.5)*1.17;
    float offset = azimuth-bearing;
    vec2 r = vec2(offset,h-.43);
    float light = .28 * exp(-dot(r,r)*11.);
    if (abs(offset)<.33 && h<.59) {
      float core = abs(offset-vein(h,seed));
      float left = abs(offset-vein(.32,seed)-.44*(.32-h)-.71*(vein(h,seed+9.)-vein(.32,seed+9.)));
      float right = abs(offset-vein(.24,seed)+.55*(.24-h)-.57*(vein(h,seed+2.)-vein(.24,seed+2.)));
      float forks = step(h,.32)*smoothstep(.12,.24,h)*exp(-650.*left)
                  + step(h,.24)*smoothstep(.06,.16,h)*exp(-710.*right);
      light += (4.8*exp(-480.*core)+.53*exp(-47.*core)+1.8*forks)*(1.-smoothstep(.24,.58,h));
    }
    return vec3(.57,.8,1.32) * uFlash * light;
  }

  vec3 openSky(vec3 d) {
    if (d.y<-.02) return uHorizon*uFoot;
    float h = max(0.,d.y), s = clamp(dot(d,uDir),0.,1.);
    float daylight = 1.-uStars;
    float altitude = pow(smoothstep(0.,.58,h),.34);
    vec3 c = mix(uHorizon,uTop,altitude);
    // Forward scattering, then a tighter solar aureole and the disk.
    float halo = pow(s,12.)*.29 + pow(s,88.)*.41 + pow(s,590.)*.97;
    c += uSun*(halo + smoothstep(.99935,.99952,s)*5.) * (1.-.83*uStars)*(1.-.96*uStorm);
    vec2 uv = d.xz/(h+.14);
    if (uStars>.01 && h>.08) {
      vec2 fields = d.xz/(d.y+.4);
      float milky = 1.-smoothstep(0.,.33,abs(dot(d,vec3(.8,.31,.44))));
      float nebula = bank(fields*5.);
      c += uStars*milky*nebula*vec3(.051,.055,.11);
      vec2 g = fields*82.;
      float k = hash(floor(g));
      float pin = 1.-smoothstep(.025,.23,length(fract(g)-.5));
      c += uStars*smoothstep(.971,.995,k)*pin*smoothstep(.08,.31,h)*mix(vec3(.41,.57,.93),vec3(1.,.9,.68),hash(floor(g)+.42));
    }
    vec2 drift = vec2(-.009,.003)*uTime;
    vec2 p = uv*vec2(1.8,2.4)+drift;
    float haze = bank(uv*vec2(1.12,4.9)+drift*.47+7.);
    c = mix(c,uHorizon,.27*smoothstep(.46,.76,haze));
    // Carve the broad forms with smaller, wind-sheared details.
    float fibres = noise(p*15.+drift*2.)*.68 + noise(p*29.+drift*3.)*.32;
    float mass = bank(p+.37*haze) + .109*(fibres-.5);
    float edge = .48-.31*uStorm;
    float cover = smoothstep(edge,edge+.125,mass) * smoothstep(.0,.15,h);
    if (cover>.001) {
      float toward = bank(p+.37*haze + uDir.xz*.16);
      float sunward = clamp(.54+3.7*(mass-toward)-1.1*(mass-edge),0.,1.);
      float rim = (1.-smoothstep(edge+.055,edge+.21,mass))*pow(s,4.);
      vec3 base = mix(uTop,uHorizon,.47)*(.8-.27*uStorm);
      vec3 lit = uHorizon*.56 + uSun*(.62+.32*s+.62*rim)*(.14+.86*daylight);
      vec3 cloud = mix(base,lit,sunward*(1.-.71*uStorm));
      cloud *= 1.+.12*(fibres-.5) + uStorm*.58*(.5-mass);
      c = mix(c,cloud,cover*.97);
    }
    float a = atan(d.x,-d.z);
    if (uFlash>.002) c += lightning(a,h);
    return ridges(d,s,c,1.);
  }`;

let stone: ReturnType<typeof loadPBRSet> | undefined;
/** Weathered stone over any mesh, instanced or not: world-space colour, relief and wear.
 * `edges` (unit boxes only): worn, lighter arrises and a contact shadow at each face's foot. */
export function stoneSkin(material: THREE.MeshStandardMaterial, floor?: number, edges = false): void {
  const set = (stone ??= loadPBRSet('concrete_wall_008', 1));
  material.onBeforeCompile = (s) => {
    s.uniforms.tDiff = { value: set.map };
    s.uniforms.tNor = { value: set.normalMap };
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vAt;' + (edges ? '\nvarying vec3 vEdge; varying float vFoot;' : ''))
      .replace(
        '#include <project_vertex>',
        `#include <project_vertex>
        vec4 at=vec4(transformed,1.);
        #ifdef USE_INSTANCING
          at=instanceMatrix*at;
        #endif
        vAt=(modelMatrix*at).xyz;${edges ? EDGE_VERTEX : ''}`
      );
    s.fragmentShader = s.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        varying vec3 vAt; uniform sampler2D tDiff,tNor; ${NOISE}${edges ? '\nvarying vec3 vEdge; varying float vFoot;' : ''}
        float line(float d,float w){ float p=fwidth(d); return 1.-smoothstep(w-p,w+p,abs(d)); }`
      )
      .replace(
        '#include <normal_fragment_maps>',
        `#include <normal_fragment_maps>
        vec3 face=abs(normalize(cross(dFdx(vAt),dFdy(vAt)))); face=pow(face,vec3(4.)); face/=face.x+face.y+face.z;
        vec3 q=vAt*.42;
        vec3 grain=texture2D(tDiff,q.zy).rgb*face.x+texture2D(tDiff,q.xz).rgb*face.y+texture2D(tDiff,q.xy).rgb*face.z;
        vec2 nx=texture2D(tNor,q.zy).xy*2.-1., ny=texture2D(tNor,q.xz).xy*2.-1., nz=texture2D(tNor,q.xy).xy*2.-1.;
        vec3 bump=vec3(0.,nx.y,nx.x)*face.x+vec3(ny.x,0.,ny.y)*face.y+vec3(nz.x,nz.y,0.)*face.z;
        normal=normalize(normal+mat3(viewMatrix)*bump*.75);
        float wear=fbm(vAt.xz*.45+vAt.y*.6);
        diffuseColor.rgb*=grain*1.75*(.62+.7*wear);
        ${edges ? EDGE_FRAGMENT : ''}
        ${floor ? FLOOR.replace(/RADIUS/g, floor.toFixed(2)) : ''}`
      );
  };
  material.customProgramCacheKey = () => 'stone' + (floor ?? '') + (edges ? 'e' : '');
}

/** Per-axis distance (world units) from this point to the box's faces, and its height above the foot
 * in units of the contact shadow's reach (half a metre, or half the block on thin ones). */
const EDGE_VERTEX = /* glsl */ `
        vec3 sc=vec3(1.);
        #ifdef USE_INSTANCING
          sc=vec3(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz),length(instanceMatrix[2].xyz));
        #endif
        vEdge=(.5-abs(position))*sc; vFoot=(position.y+.5)*sc.y/min(.5,.5*sc.y);`;

/** On a face one distance is ~0; the middle one is the distance to the nearest arris. */
const EDGE_FRAGMENT = /* glsl */ `
        { float e=max(min(vEdge.x,vEdge.y),min(max(vEdge.x,vEdge.y),vEdge.z));
          float rim=1.-smoothstep(.015,.11,e+(wear-.5)*.05);
          diffuseColor.rgb*=1.+rim*.42;
          diffuseColor.rgb*=1.-.4*(1.-smoothstep(0.,.012,e));
          diffuseColor.rgb*=mix(.58,1.,smoothstep(0.,1.,vFoot)); }`;

/** Ring-laid slabs, a lotus of inlaid brass, and rain still lying in the low places. */
const FLOOR = /* glsl */ `
  { vec2 p=vAt.xz; float r=length(p), a=atan(p.x,p.y);
    float band=floor(r/1.32), n=max(6.,floor(band*5.+6.)), u=a/6.28318*n+band*.37;
    float slab=hash(vec2(floor(u),band)+3.);
    float joint=max(line(fract(r/1.32)*1.32-.0,.028),line((fract(u)-.5)*6.28318*r/n-3.14159*r/n,.022));
    joint=max(joint,line((fract(u)-.5)*6.28318*r/n+3.14159*r/n,.022));
    diffuseColor.rgb*=(.72+.5*slab)*(1.-.72*joint);
    float petal=abs(sin(4.*a)), lotus=max(line(r-1.3-1.9*petal,.03),line(r-1.3-1.45*petal,.018))*step(1.15,r);
    float brass=max(lotus,max(line(r-1.15,.045),line(r-3.5,.05)));
    brass=max(brass,max(line(r-RADIUS+.55,.07),line(r-RADIUS+.95,.025)));
    float key=step(.5,fract(a/6.28318*72.))*step(abs(r-RADIUS+.75),.07); brass=max(brass,key);
    brass*=.55+.45*smoothstep(.25,.6,wear);
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.86,.55,.22),brass);
    float wet=smoothstep(.5,.66,fbm(p*.33+11.))*(1.-brass);
    diffuseColor.rgb*=1.-.45*wet;
    normal=normalize(mix(normal,normalize(vNormal),wet*.9));
    roughnessFactor=mix(mix(.85,.44,wet),.82,brass); metalnessFactor=brass*.7; }`;

const COLOSSI: StatueId[] = ['shiva', 'vishnu', 'brahma', 'shiva', 'krishna', 'hanuman', 'vishnu', 'brahma', 'krishna', 'shiva', 'vishnu', 'ananta'];

export interface SkyColours {
  top: number;
  horizon: number;
  sun: number;
  ridge: number;
  stars: number;
}

/** The arenas' painted heavens (gradient, sun, drifting cloud, stars and three ridgelines) on a dome
 * of this radius. Its uniforms are live: change uTop/uHorizon to retint it. */
export function paintedSky(m: SkyColours, radius = 200): THREE.Mesh<THREE.SphereGeometry, THREE.ShaderMaterial> {
  const colour = (hex: number) => ({ value: new THREE.Color(hex) });
  const sky = new THREE.Mesh(
    new THREE.SphereGeometry(radius, 48, 32),
    new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false,
      uniforms: {
        uTop: colour(m.top), uHorizon: colour(m.horizon), uSun: colour(m.sun), uRidge: colour(m.ridge),
        uDir: { value: SUN }, uStars: { value: m.stars }, uTime: { value: 0 },
        uOpenWorld: { value: 0 }, uStorm: { value: 0 }, uFlash: { value: 0 },
        uFoot: { value: 0.7 }, // how bright the mist at the mountains' feet is: as bright as whatever meets it there
      },
      vertexShader: `varying vec3 d; void main(){ d=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
      fragmentShader: `varying vec3 d; ${SKY} ${OPEN_SKY}
        void main(){
          vec3 dir = normalize(d);
          gl_FragColor = vec4(uOpenWorld > .5 ? openSky(dir) : heavens(dir),1.);
        }`,
    })
  );
  sky.renderOrder = -10;
  sky.frustumCulled = false;
  return sky;
}

export class ArenaWorld {
  readonly group = new THREE.Group();
  readonly sun: THREE.Vector3 = KEY_FROM;
  private mood: Mood;
  private uniforms: Record<string, THREE.IUniform>;
  private sky: THREE.Mesh<THREE.SphereGeometry, THREE.ShaderMaterial>;
  private sea: THREE.Mesh<THREE.CircleGeometry, THREE.ShaderMaterial>;
  private env?: THREE.WebGLRenderTarget;
  private owned: { dispose(): void }[] = [];
  private alive = true;

  constructor(
    private scene: THREE.Scene,
    key: THREE.DirectionalLight,
    dim: number,
    leg: number,
    radius: number,
    foliage: number,
    /** False for a crossing: its own stones stand in the sea, with no court around them. */
    court = true
  ) {
    // Each further leg of a world is later in its day.
    const world = MOODS[dim % MOODS.length],
      late = (hex: number) => new THREE.Color(hex).multiplyScalar(1 - 0.16 * leg).getHex(),
      m = (this.mood = { ...world, top: late(world.top), horizon: late(world.horizon), power: world.power * (1 - 0.06 * leg) });
    this.sky = paintedSky(m);
    this.uniforms = this.sky.material.uniforms;
    this.sea = new THREE.Mesh(
      new THREE.CircleGeometry(195, 64).rotateX(-Math.PI / 2),
      new THREE.ShaderMaterial({
        uniforms: this.uniforms,
        vertexShader: `varying vec3 w; void main(){ vec4 p=modelMatrix*vec4(position,1.); w=p.xyz; gl_Position=projectionMatrix*viewMatrix*p; }`,
        fragmentShader: `varying vec3 w; ${SKY}
          float swell(vec2 p){ return fbm(p*.32+uTime*vec2(.05,.12))+.45*fbm(p*1.1-uTime*vec2(.16,.05)); }
          void main(){
            vec3 v=cameraPosition-w; float far=length(v); v/=far;
            float e=.12, k=1.5/(1.+far*.03), o=swell(w.xz);
            vec3 n=normalize(vec3((o-swell(w.xz+vec2(e,0.)))*k,e*2.,(o-swell(w.xz+vec2(0.,e)))*k));
            vec3 r=reflect(-v,n); r.y=abs(r.y)+.01;
            float f=.04+.96*pow(1.-max(dot(n,v),0.),5.);
            vec3 c=mix(uTop*.16+uRidge*.12,heavens(normalize(r)),clamp(f+.1,0.,.92));
            c+=uSun*pow(max(dot(normalize(r),uDir),0.),420.)*.9;
            c=mix(c,uHorizon*.7,smoothstep(45.,190.,far)*.85);
            gl_FragColor=vec4(c,1.);
          }`,
      })
    );
    this.sea.position.y = court ? -1.7 : -1.05;

    const floorSkin = new THREE.MeshStandardMaterial({ color: 0x9a948c });
    stoneSkin(floorSkin, radius);
    const floor = new THREE.Mesh(new THREE.CircleGeometry(radius, 96).rotateX(-Math.PI / 2), floorSkin);
    floor.position.y = 0.004;
    floor.receiveShadow = true;
    const plinthSkin = new THREE.MeshStandardMaterial({ color: 0x6f6862, roughness: 0.9 });
    stoneSkin(plinthSkin);
    const profile = [[0, -3], [radius + 1.9, -3], [radius + 1.7, -1.1], [radius + 1.1, -1], [radius + 1, -0.5], [radius + 0.45, -0.42], [radius + 0.4, 0], [radius, 0]];
    const plinth = new THREE.Mesh(new THREE.LatheGeometry(profile.map(([x, y]) => new THREE.Vector2(x, y)), 96), plinthSkin);
    plinth.receiveShadow = true;
    this.group.add(this.sky, this.sea);
    if (court) this.group.add(floor, plinth);
    this.owned.push(floor.geometry, floorSkin, plinth.geometry, plinthSkin, this.sky.geometry, this.sky.material, this.sea.geometry, this.sea.material);

    key.color.setHex(m.key);
    key.intensity = m.power;
    const fill = new THREE.DirectionalLight(0xd8dcff, 1.7);
    fill.position.set(3, 7, 12);
    this.group.add(fill, new THREE.HemisphereLight(new THREE.Color(m.top).lerp(new THREE.Color(0xffffff), 0.45), m.ridge, court ? 0.8 : 2.2));
    if (court) scene.fog = new THREE.Fog(new THREE.Color(m.horizon).multiplyScalar(0.55), radius * 2.4, radius * 9);

    if (court) {
      this.ruins(radius);
      this.grove(radius, foliage);
    }
    scene.add(this.group);
    void loadStatue(COLOSSI[dim] ?? 'shiva')
      .then((statue) => {
        if (!this.alive) return;
        const box = new THREE.Box3().setFromObject(statue),
          k = (radius * 1.45) / Math.max(0.01, box.max.y - box.min.y);
        statue.scale.multiplyScalar(k);
        statue.position.set(radius * 0.5, -1.8 - box.min.y * k, -radius * 2.35);
        statue.rotation.y = -0.2;
        this.group.add(statue);
      })
      .catch(() => {
        /* The horizon stands on its own without the colossus. */
      });
  }

  /** A broken colonnade behind the fight. The near side stays open: the camera stands there. */
  private ruins(radius: number): void {
    const skin = new THREE.MeshStandardMaterial({ color: 0x8d8379, roughness: 0.92 });
    stoneSkin(skin);
    const shaft = new THREE.LatheGeometry(
      [[0.62, 0], [0.62, 0.05], [0.5, 0.07], [0.44, 0.12], [0.46, 0.3], [0.41, 0.33], [0.43, 0.36], [0.38, 0.84], [0.48, 0.87], [0.4, 0.9], [0.62, 0.97], [0.62, 1], [0, 1]].map(([x, y]) => new THREE.Vector2(x, y)),
      16
    );
    const block = new THREE.BoxGeometry();
    const n = 13,
      R = radius + 3.4,
      shafts = new THREE.InstancedMesh(shaft, skin, n),
      blocks = new THREE.InstancedMesh(block, skin, n * 3),
      o = new THREE.Object3D(),
      rand = randomStream(4177);
    let used = 0;
    const put = (x: number, y: number, z: number, w: number, h: number, d: number, ry: number, rz = 0) => {
      o.position.set(x, y, z);
      o.scale.set(w, h, d);
      o.rotation.set(0, ry, rz);
      o.updateMatrix();
      blocks.setMatrixAt(used++, o.matrix);
    };
    for (let i = 0; i < n; i++) {
      const a = Math.PI + (i / (n - 1) - 0.5) * 3.5,
        x = Math.sin(a) * R,
        z = Math.cos(a) * R,
        whole = i !== 3 && i !== 8 && i !== 11,
        h = whole ? 6.4 : 2 + rand() * 2;
      o.position.set(x, -1.2, z);
      o.scale.set(1.5, h, 1.5);
      o.rotation.set(0, a, whole ? 0 : 0.06);
      o.updateMatrix();
      shafts.setMatrixAt(i, o.matrix);
      put(x, -1.6, z, 2.3, 1, 2.3, a);
      if (whole && i + 1 < n && ![3, 8, 11].includes(i + 1)) {
        const b = Math.PI + ((i + 0.5) / (n - 1) - 0.5) * 3.5;
        put(Math.sin(b) * R, 5.5, Math.cos(b) * R, 2 * R * Math.sin(1.75 / (n - 1)) + 0.9, 0.75, 1.35, b);
      } else if (!whole) put(x + rand() * 2 - 1, -0.9, z + 1.4, 2.6, 0.8, 0.9, a + 0.7, 0.2);
    }
    blocks.count = used;
    for (const mesh of [shafts, blocks]) {
      mesh.castShadow = mesh.receiveShadow = true;
      this.group.add(mesh);
    }
    this.owned.push(skin, shaft, block, shafts, blocks);
  }

  /** Old trees: bent trunks and a canopy of thousands of separate leaves that let the sun through. */
  private grove(radius: number, foliage: number): void {
    const rand = randomStream(911);
    const bark = new THREE.MeshStandardMaterial({ color: 0x3a2a24, roughness: 1 });
    const leaf = new THREE.BufferGeometry();
    leaf.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 0.5, 0.45, 0.12, 0, 1, 0, -0.5, 0.45, 0.12], 3));
    leaf.setIndex([0, 1, 2, 0, 2, 3]);
    leaf.computeVertexNormals();
    const base = new THREE.Color(foliage);
    const green = new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 0.7, emissive: base, emissiveIntensity: 0.14 });
    // Canopy normals: light each leaf as if it lay on a sphere round its limb tip, so a crown shades
    // as one soft mass instead of noise; and a breeze that moves leaf tips, never stems.
    green.onBeforeCompile = (sh) => {
      sh.uniforms.uTime = this.uniforms.uTime;
      sh.vertexShader = sh.vertexShader
        .replace('#include <common>', '#include <common>\nattribute vec3 aCentre; uniform float uTime;')
        .replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
          float ph=uTime*2.3+dot(aCentre,vec3(.31,.17,.23))+float(gl_InstanceID)*.37;
          transformed+=vec3(sin(ph),.5*sin(ph*1.3),cos(ph*.9))*.3*position.y;`
        )
        .replace(
          '#include <defaultnormal_vertex>',
          `#include <defaultnormal_vertex>
          transformedNormal=normalize(normalMatrix*(normalize((instanceMatrix*vec4(0.,0.,0.,1.)).xyz-aCentre)+vec3(0.,.35,0.)));`
        );
      // Both faces share the canopy normal (the default flip would darken every leaf seen from behind).
      sh.fragmentShader = sh.fragmentShader.replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nnormal=normalize(vNormal);');
    };
    green.customProgramCacheKey = () => 'canopy';
    const spots = [[-1.02, 1.7], [1.12, 1.72], [-1.62, 1.62], [1.72, 1.65], [-0.62, 1.85], [0.22, 2.0]]; // angle from north, distance
    const per = 3200,
      leaves = new THREE.InstancedMesh(leaf, green, spots.length * per),
      o = new THREE.Object3D(),
      c = new THREE.Color(),
      centre = new Float32Array(spots.length * per * 3);
    let n = 0;
    for (const [from, far] of spots) {
      const a = Math.PI + from,
        x = Math.sin(a) * radius * far,
        z = Math.cos(a) * radius * far,
        h = 5.5 + rand() * 2.5,
        bend = (rand() - 0.5) * 3;
      const limbs: THREE.Vector3[] = [];
      const top = new THREE.Vector3(x + bend, h * 0.62, z + rand());
      const grow = (from_: THREE.Vector3, to: THREE.Vector3, r: number) => {
        const mid = from_.clone().lerp(to, 0.5).add(new THREE.Vector3(rand() - 0.5, 0.25, rand() - 0.5));
        const g = new THREE.TubeGeometry(new THREE.CatmullRomCurve3([from_, mid, to]), 8, r, 7);
        const m = new THREE.Mesh(g, bark);
        m.castShadow = true;
        this.group.add(m);
        this.owned.push(g);
      };
      grow(new THREE.Vector3(x, -2.2, z), top, 0.34);
      for (let i = 0; i < 6; i++) {
        const t = (i / 6) * Math.PI * 2 + rand(),
          tip = top.clone().add(new THREE.Vector3(Math.sin(t) * (1.4 + rand() * 1.5), 0.7 + rand() * 1.9, Math.cos(t) * (1.4 + rand() * 1.5)));
        grow(top, tip, 0.12);
        limbs.push(tip);
      }
      for (let i = 0; i < per; i++) {
        const l = limbs[i % limbs.length],
          t = rand() * Math.PI * 2,
          u = rand() * 2 - 1,
          r = 1.45 * Math.cbrt(rand()),
          s = Math.sqrt(1 - u * u);
        o.position.set(l.x + Math.cos(t) * s * r * 1.25, l.y + u * r * 0.62, l.z + Math.sin(t) * s * r * 1.25);
        o.rotation.set(rand() * 6.3, rand() * 6.3, rand() * 6.3);
        o.scale.setScalar(0.11 + rand() * 0.12);
        o.updateMatrix();
        leaves.setMatrixAt(n, o.matrix);
        centre.set([l.x, l.y, l.z], n * 3);
        leaves.setColorAt(n++, c.copy(base).multiplyScalar(0.45 + 0.5 * rand() + 0.25 * u));
      }
    }
    leaf.setAttribute('aCentre', new THREE.InstancedBufferAttribute(centre, 3));
    leaves.castShadow = true;
    this.group.add(leaves);
    this.owned.push(bark, green, leaf, leaves);
  }

  /** The colour of the far air, for scenes that need their own haze. */
  get haze(): number {
    return this.mood.horizon;
  }

  update(renderer: THREE.WebGLRenderer, t: number): void {
    this.uniforms.uTime.value = t;
    if (this.env) return;
    // Light and reflections come from this very sky, so metal and wet stone belong to the place.
    const pmrem = new THREE.PMREMGenerator(renderer),
      room = new THREE.Scene(),
      dome = new THREE.Mesh(this.sky.geometry, this.sky.material);
    room.add(dome);
    this.env = pmrem.fromScene(room, 0.02, 1, 300);
    pmrem.dispose();
    this.scene.environment = this.env.texture;
    this.scene.environmentIntensity = 0.75;
  }

  dispose(): void {
    this.alive = false;
    this.env?.dispose();
    for (const o of this.owned) o.dispose();
    this.group.removeFromParent();
  }
}
