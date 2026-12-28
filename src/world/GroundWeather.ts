import * as THREE from 'three';
import { SEA, ground } from '../core/world/Land';
import { roadNear } from '../core/world/Roads';
import { SPAN } from '../core/world/Globe';
import { HIGHWAY_HALF, LANDING, RING_R } from '../core/world/Outland';
import type { Weather } from '../core/world/Weather';

/** Terrain triangles can span several metres. Sample the same centreline as the tyres
 * on a small, world-anchored grid instead. Wrap and refill only the strips entered
 * since the last sample. 128 KiB for roads and water depth, independent of the size of the world. */
const RES = 256, STEP = 0.375, MASK = RES - 1;
/** One time round the world, in samples. (A whole number of windows, so the far side of the seam falls on the same texels.) */
const ROUND = SPAN / STEP;
/** Faster than this out in the open (m/s) the ground goes by in a blur: the fine field is let go, and comes back as one slows down. */
const BLUR = 60;
/** Milliseconds a frame for sampling. The edge of the window lies 16 m beyond what is seen of it, so a few frames' delay never shows. */
const SPEND = 1.6;
class SurfaceField {
  private readonly data = new Uint8Array(RES * RES * 2);
  readonly texture = new THREE.DataTexture(this.data, RES, RES, THREE.RGFormat);
  /** The traveller, and how much of the field is to be seen (0-1). */
  readonly centre = { value: new THREE.Vector3(0, 0, 1) };
  /** Which row of the world each row of the window holds, and from which sample on. */
  private readonly rowZ = new Float64Array(RES).fill(Infinity);
  private readonly rowX = new Float64Array(RES).fill(Infinity);

  constructor() {
    this.texture.wrapS = this.texture.wrapT = THREE.RepeatWrapping;
    this.texture.minFilter = this.texture.magFilter = THREE.LinearFilter;
  }

  update(x: number, z: number, dt: number): void {
    // Let the detail fade follow the traveller smoothly even as the cache
    // advances in 3m increments. Its edge stays beyond that fade.
    const c = this.centre.value,
      first = this.rowZ[0] === Infinity;
    if (first) (c.x = x), (c.y = z);
    const went = Math.hypot(x - c.x, z - c.y),
      // Over the seam: the same samples, by their other numbers.
      dx = Math.round((x - c.x) / SPAN) * ROUND,
      dz = Math.round((z - c.y) / SPAN) * ROUND;
    if (dx || dz)
      for (let j = 0; j < RES; j++) {
        this.rowX[j] += dx;
        this.rowZ[j] += dz;
      }
    const blur = dt > 0 && !dx && !dz && went > BLUR * dt && x * x + z * z > OUT * OUT;
    c.x = x;
    c.y = z;
    if (blur && c.z <= 0) return;
    const x0 = Math.round(x / (8 * STEP)) * 8 - RES / 2,
      z0 = Math.round(z / (8 * STEP)) * 8 - RES / 2,
      // (set down somewhere else in the homeland: all of it at once, as nothing is moving)
      end = first || (went > 40 && !dx && !dz && x * x + z * z < OUT * OUT) ? Infinity : performance.now() + SPEND;
    let whole = true,
      sown = false;
    // from the middle row outwards
    for (let n = 0; n < RES; n++) {
      const j = z0 + RES / 2 + (n & 1 ? -1 - (n >> 1) : n >> 1),
        row = j & MASK,
        fresh = this.rowZ[row] !== j || Math.abs(this.rowX[row] - x0) >= RES,
        was = this.rowX[row];
      if (!fresh && was === x0) continue;
      if (performance.now() > end) {
        // (a strip at the edge may wait; a whole row close by may not be seen as it is)
        if (fresh ? n < RES * 0.94 : Math.abs(was - x0) > 24) whole = false;
        continue;
      }
      const from = !fresh && x0 >= was ? was + RES : x0,
        to = !fresh && x0 < was ? was : x0 + RES;
      for (let i = from; i < to; i++) {
        const k = (row * RES + (i & MASK)) * 2, x = i * STEP, z = j * STEP;
        this.data[k] = Math.min(255, Math.round(roadNear(x, z) * 32));
        this.data[k + 1] = Math.min(255, Math.max(0, Math.round((SEA - ground(x, z)) * 32)));
      }
      this.rowZ[row] = j;
      this.rowX[row] = x0;
      sown = true;
    }
    if (sown) this.texture.needsUpdate = true;
    c.z = Math.max(0, Math.min(1, c.z + (blur || !whole ? -4 : 2) * dt));
  }
}

/** Outside this the homeland is behind you (its towns, roads and beaches end well within). */
const OUT = 700;

const COMMON = /* glsl */ `
varying vec3 vAt;
#ifdef HIGHWAYS
  varying vec3 vWay;
#endif
uniform float uT, uNight;
uniform vec3 uSky, uKeyDir;
uniform vec4 uBrush[3];
uniform vec4 uWeather; // rain, wet ground, cloud, wind
uniform sampler2D uField;
uniform vec3 uCentre; // where the traveller is, and how much of the field is drawn
vec2 surfaceAt(vec2 p) {
  return texture2D(uField,p/${(RES * STEP).toFixed(1)}+vec2(${.5 / RES})).rg;
}
float fieldAt(vec2 p) {
  vec2 d=abs(p-uCentre.xy);
  return uCentre.z*(1.-smoothstep(32.,45.,max(d.x,d.y)));
}
float h2(vec2 p) {
  p=fract(p*vec2(123.34,456.21));
  p+=dot(p,p+45.32);
  return fract(p.x*p.y);
}
float n2(vec2 p) {
  vec2 i=floor(p), f=fract(p);
  f=f*f*(3.-2.*f);
  return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+1.),f.x),f.y);
}
// The world is round: noise over the ground comes back to itself every 1600 m, three times on the way round, so that
// nothing changes under one's feet at the seam. (Outside the homeland the finest come back OFTEN times as often: far from the middle
// their numbers would grow too large for h2.) k cells a metre; 1600 k has to be a whole number. (The homeland lies in the first round.)
const float ROUND=1600., WAY=6.2831853/${SPAN.toFixed(1)};
vec2 rnd(vec2 i,float per) { return i-per*floor(i/per+.5); }
float g2(vec2 p,float k,float often) {
  float per=ROUND*k/(dot(vAt.xz,vAt.xz)>490000.?often:1.);
  vec2 i=floor(p), f=fract(p);
  f=f*f*(3.-2.*f);
  return mix(mix(h2(rnd(i,per)),h2(rnd(i+vec2(1,0),per)),f.x),mix(h2(rnd(i+vec2(0,1),per)),h2(rnd(i+1.,per)),f.x),f.y);
}
// One falling drop per cell. The crest and trough spread out from its centre.
// Rings never touch the cell edge, and fade before individual pixels can alias.
vec2 rainRing(vec2 p, float detail) {
  float seed=h2(floor(p));
  vec2 d=fract(p)-.5+vec2(seed-.5,fract(seed*71.3)-.5)*.27;
  float radius=length(d);
  float age=fract(uT*(1.32+seed*.45)+seed*29.);
  float wave=(radius-.325*age)*36.;
  float ring=wave*exp(-wave*wave*.72);
  return d/max(.02,radius) * ring * (1.-age) * .34 * detail * uWeather.x;
}
// Local wakes follow all three travellers, also on a mount or swimming.
// The brush stores the width of each body and is cleared on departure.
vec2 wakes() {
  vec2 slope=vec2(0.);
  for (int i=0; i<3; ++i) {
    vec3 delta=vAt-uBrush[i].xyz;
    float r=uBrush[i].w;
    if (r>0. && abs(delta.y)<1.3 && dot(delta.xz,delta.xz)<16.) {
      float d=length(delta.xz);
      float height=(1.-smoothstep(.1,1.3,-delta.y))*(1.-smoothstep(.3,3.7,d));
      slope+=delta.xz/max(.01,d)*r*height*.14*sin(d*15.-uT*7.);
    }
  }
  return slope;
}
// Reflect the current sky and key light. Project the real lanterns onto
// the wet surface, stretching each glint in the direction of its source.
vec3 reflectedSky(vec3 n, vec3 view) {
  vec3 ray=reflect(-view,n);
  float angle=clamp(dot(ray,mat3(viewMatrix)*uKeyDir),0.,1.);
  vec3 sky=uSky*(.89-.35*max(0.,dot(ray,viewMatrix[1].xyz)));
  vec3 tint=mix(vec3(1.,.81,.53),vec3(.37,.54,.96),uNight);
  sky+=tint*(.54*pow(angle,32.)+2.2*pow(angle,340.))*(1.-.92*uWeather.z);
  #if NUM_POINT_LIGHTS > 0
    for (int i=0; i<NUM_POINT_LIGHTS; ++i) {
      vec3 to=pointLights[i].position+vViewPosition;
      float d=length(to);
      vec3 delta=ray-to/max(.01,d);
      float vertical=dot(delta,viewMatrix[1].xyz);
      delta-=.78*vertical*viewMatrix[1].xyz;
      sky+=2.4*pointLights[i].color*exp(-96.*dot(delta,delta))/(3.+d*d);
    }
  #endif
  return sky;
}
`;

const EARTH = /* glsl */ `

// Fine gravel in small irregular clusters. Hue and pebble size vary
// independently to keep isolated stones legible in both light and shade.
vec2 gravel(vec2 p) {
  float seed=h2(floor(p));
  vec2 delta=fract(p)-.5+vec2(seed-.5,fract(seed*62.13)-.5)*.48;
  float shape=dot(delta,delta*vec2(1.,1.62));
  float stone=(1.-smoothstep(.007,.047+.035*seed,shape))*smoothstep(.46,.79,seed);
  return vec2(stone,stone*(fract(seed*117.)-.4));
}

// The bump is measured in metres and moves with the mesh, even on a cliff.
vec3 soilNormal(float height, vec3 norm) {
  vec3 dx=dFdx(-vViewPosition), dy=dFdy(-vViewPosition);
  vec3 a=cross(dy,norm), b=cross(norm,dx);
  float det=dot(dx,a);
  vec3 grain=(a*dFdx(height)+b*dFdy(height))*sign(det);
  return normalize(norm-grain/max(abs(det),.000001));
}
`;

const H = (more = 0): string => (HIGHWAY_HALF + more).toFixed(2);
/** The highways: warm, worn tarmac, cream lines along its edges, saffron dashes down the middle. `vWay` is how far to the side of each of three roads this is. */
const HIGHWAY = /* glsl */ `
  float coastRadius=length(vAt.xz), tar=0.;
  if(coastRadius>${(LANDING - 8).toFixed(1)} && min(abs(vWay.x),min(abs(vWay.y),abs(vWay.z)))<30.) {
    vec3 side=abs(vWay), px=fwidth(vWay)+.004;
    // (a causeway's road begins on the homeland's beach, out of the sand)
    side.z+=30.*(1.-smoothstep(${LANDING.toFixed(1)},${(LANDING + 16).toFixed(1)},coastRadius+8.*(drift-.5)));
    vec3 on=1.-smoothstep(${H()}-px*.5,${H()}+px*.7,side+.22*(grain-.5));
    tar=max(on.x,max(on.y,on.z));
    // where two roads meet, neither's lines run on over the other
    vec3 off=1.-on, bare=vec3(off.y*off.z,off.x*off.z,off.x*off.y);
    vec3 edge=clamp((.14+.5*px-abs(side-${H(-0.55)}))/px,0.,1.)*min(vec3(1.),.28/px);
    // 16 m from one dash to the next: that goes a whole number of times round the world, and round the shore
    vec3 along=vec3(coastRadius<1000.?atan(vAt.z,vAt.x)*${((Math.round((2 * Math.PI * RING_R) / 16) * 16) / (2 * Math.PI)).toFixed(4)}:vAt.x,vAt.z,coastRadius)/16.;
    float soft=.006+min(.2,footprint/16.);
    vec3 dash=clamp((.15+.5*px-side)/px,0.,1.)*min(vec3(1.),.3/px)*(1.-smoothstep(.2-soft,.2+soft,abs(fract(along)-.5)));
    float worn=.62+.38*smoothstep(.2,.6,grain);
    float cream=dot(edge*bare*on,vec3(1.))*worn, saffron=dot(dash*bare*on,vec3(1.))*worn;
    // paler where wheels have polished it
    vec3 lane=smoothstep(vec3(1.5),vec3(.2),abs(side-4.6))*on;
    vec3 tarmac=vec3(.152,.128,.108)*(.74+.34*broad+.18*drift+.3*(n2(mat2(5.3,-3.1,3.1,5.3)*rnd(q,100.))-.5)*detail+.12*max(lane.x,max(lane.y,lane.z)));
    // loose gravel on both sides
    float verge=1.-smoothstep(${H(0.4)},${H(3)},min(side.x,min(side.y,side.z))+1.6*(grain-.5));
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.36,.285,.195)*(.8+.4*grain),verge*.75);
    diffuseColor.rgb=mix(diffuseColor.rgb,tarmac,tar);
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.62,.54,.4),min(1.,cream));
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.74,.34,.06),min(1.,saffron));
  }
`;

const SOIL = /* glsl */ `
  vec3 w=abs(normalize(cross(dFdx(vAt),dFdy(vAt))));
  // On a cliff the pattern runs across the face.
  float wall=smoothstep(.42,.72,1.-w.y);
  vec2 q=mix(vAt.xz,vec2(w.x>w.z?vAt.z:vAt.x,vAt.y*2.2),step(.5,wall));
  float footprint=max(length(dFdx(q)),length(dFdy(q)));
  float detail=1.-smoothstep(.021,.124,footprint);
  float near=1.-smoothstep(19.,80.,length(cameraPosition-vAt));
  float broad=g2(q*.12,.12,1.), drift=mix(.5,g2(q*.74,.74,2.),.46+.54*near);
  float grain=mix(.5,g2(q*3.7,3.7,16.),near);
  float fleck=mix(.5,g2(q*21.,21.,70.),detail);
  float g=broad*.47+drift*.31+grain*.22;
  float bed=n2(vec2(vAt.y*.55+broad*3.,1.));
  diffuseColor.rgb*=.59+.84*g;
  diffuseColor.rgb*=1.-wall*.52*smoothstep(.45,.75,bed);
  diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.42,.34,.29),wall*.25);
  diffuseColor.rgb*=mix(vec3(.88,.98,.94),vec3(1.14,1.02,.83),smoothstep(.18,.8,drift));

  float laid=0.,stone=.5,crack=0.;
  PAVING_LAYOUT
  laid*=(1.-wall)*smoothstep(-.6,-.1,vAt.y);
  diffuseColor.rgb*=mix(1.,(.84+.3*stone)*(1.-.53*crack),laid);
  diffuseColor.rgb*=mix(vec3(1.),vec3(1.07,.98,.88),laid*step(.7,stone));

  HIGHWAY_LAID
  // (the field holds the highways too: they are no dirt track)
  float field=fieldAt(q)*(1.-smoothstep(${(LANDING - 8).toFixed(1)},${LANDING.toFixed(1)},coastRadius))*smoothstep(.81,.94,w.y)*smoothstep(-1.3,-.75,vAt.y);
  float dist=surfaceAt(q).r*(255./32.);
  float road=field*(1.-smoothstep(1.92,2.71,dist+(grain-.5)*.91+(fleck-.5)*.57));
  float width=abs(dist-.96+(drift-.5)*.15+(grain-.5)*.1);
  float rut=(1.-smoothstep(.075,.36,width))*road*(1.-laid);
  float edge=(1.-smoothstep(.01,.09,abs(width-.21)))*road*detail;
  float marks=sin(width*87.+grain)*rut*detail;
  vec2 pebbles=gravel(mat2(7.1,-3.7,3.7,7.1)*rnd(q,coastRadius>700.?200.:ROUND))*detail;
  pebbles*=.31+.54*road+.34*wall;
  pebbles*=1.-.92*tar;
  float grit=(fleck-.5)+.65*(grain-.5);
  // Rich earth, loose rubble at the sides, and two narrow compressed tracks.
  vec3 clay=vec3(.399,.228,.108)*(.71+.48*drift+.21*grit);
  float snow=smoothstep(.26,.45,diffuseColor.b);
  diffuseColor.rgb=mix(diffuseColor.rgb,clay,road*.84*(1.-laid)*(1.-.88*snow));
  diffuseColor.rgb*=1.+.29*grit*(1.-.75*tar)-.25*rut+.11*edge+.048*marks;
  diffuseColor.rgb+=vec3(.17,.146,.119)*pebbles.y;
  diffuseColor.rgb=max(diffuseColor.rgb,vec3(.012));
  float bump=(.008*grit+.011*pebbles.x)*(1.-.6*tar)-.018*rut+.009*edge-.014*laid*crack;

  // Saturated earth pools in depressions, ruts and joints between slabs.
  float wet=uWeather.y*smoothstep(.68,.96,w.y)*smoothstep(-1.3,-.75,vAt.y);
  float hollow=.35*broad+.47*drift+.18*grain+.16*rut+.084*road+.092*laid+.12*laid*crack;
  float pool=smoothstep(.564,.676,hollow-.35*(1.-wet))*wet*smoothstep(.982,.9997,w.y)*near;
  diffuseColor.rgb*=1.-.34*wet-.29*pool;
  // The last of each wave leaves a line of foam and wets the sand.
  if(coastRadius>540. && coastRadius<700. && vAt.y<.9){
    float a=atan(vAt.z,vAt.x)*40.;
    float run=-1.2+.42+.34*sin(uT*.55+a*.35+broad*3.);
    float up=vAt.y-run+.12*n2(vAt.xz*.9);
    diffuseColor.rgb*=mix(1.,.72,1.-smoothstep(.0,.55,up));
    float foam=(1.-smoothstep(.02,.16,abs(up)))*(.35+.65*n2(vAt.xz*2.6+uT*.2));
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.66,.7,.71),foam*.85*smoothstep(540.,552.,coastRadius));
  }
`;

const NORMAL = /* glsl */ `
  normal=soilNormal(bump*near*(1.-.94*pool),normal);
  if (pool>.01) {
    vec2 waves=rainRing(q*1.46,detail)+rainRing(q*1.81+31.6,detail)+wakes()*.5;
    vec3 surface=mat3(viewMatrix)*vec3(waves.x,1.,waves.y);
    normal=normalize(mix(normal,surface,.88*pool));
  }
`;

const PUDDLES = /* glsl */ `
  if (wet>.01) {
    vec3 view=normalize(vViewPosition);
    float rim=pow(1.-clamp(dot(view,normal),0.,1.),3.);
    float mask=(.016+.07*rim)*wet+pool*(.17+.54*rim);
    outgoingLight=mix(outgoingLight,reflectedSky(normal,view),mask);
  }
`;

const SWELL = /* glsl */ `
  vec2 p=vAt.xz;
  float dist=length(cameraPosition-vAt);
  float detail=1.-smoothstep(11.,55.,dist);
  float wind=uWeather.w;
  float chop=1./(1.+dist*.019);
  // A long cross-swell, broken up by gusts and finer capillary waves.
  float shift=g2(p*.39+vec2(.24,-.11)*uT,.39,1.);
  // (every wave below fits a whole number of times into the way round the world)
  float a=dot(p,vec2(640.,-440.))*WAY+uT*1.28+shift*3.45;
  float b=dot(p,vec2(340.,810.))*WAY-uT*1.32-shift*2.36;
  vec2 ripple=vec2(cos(a+.6*sin(b)),cos(b+.57*sin(a)));
  ripple+=.56*vec2(sin(2.5*a+uT),cos(2.7*b-uT));
  ripple+=.32*vec2(cos(5.1*b-a),sin(4.3*a+b))*detail;
  ripple*=chop*(.062+.065*wind);
  ripple+=wakes();
  if(uWeather.x>.01 && detail>.01) ripple+=rainRing(p*1.51,detail)+rainRing(p*1.94+16.8,detail);
  normal=normalize(normal+mat3(viewMatrix)*vec3(ripple.x,0.,ripple.y));
`;

const SURF = /* glsl */ `
  vec3 view=normalize(vViewPosition);
  float rim=pow(1.-clamp(dot(normal,view),0.,1.),3.);
  float depth=mix(6.,surfaceAt(p).g*(255./32.),fieldAt(p));
  float waves=g2(p*1.83+ripple+uT*.26,1.83,8.);
  float shallow=1.-smoothstep(.1,2.6,depth);
  vec3 shallows=vec3(.036,.37,.332)*(1.-.76*uNight)*(.67+.46*waves);
  vec3 depths=vec3(.008,.073,.095)*(1.-.83*uNight);
  outgoingLight=mix(outgoingLight,depths,.53);
  outgoingLight=mix(outgoingLight,shallows,.74*shallow);
  outgoingLight=mix(outgoingLight,reflectedSky(normal,view),.077+.53*rim);
  // A broken foam line moves in and out along the sampled shore.
  float tide=.17+.125*sin(.8*a+.7*b+uT*1.9)+.13*waves;
  float froth=1.-smoothstep(.02,.19,abs(depth-tide));
  float spray=smoothstep(.29,.82,waves)*(.7+.3*sin(2.8*b+uT));
  float whitecap=smoothstep(.13,.28,length(ripple))*wind;
  outgoingLight=mix(outgoingLight,vec3(.72,.87,.89)*(1.-.76*uNight),min(1.,froth+whitecap)*spray);
  diffuseColor.a=mix(.96,.59,shallow*(1.-rim));
`;

/** Bind the same sky and weather to dry land and the ocean. */
export class GroundWeather {
  readonly time = { value: 0 };
  readonly sky = { value: new THREE.Color() };
  readonly night = { value: 0 };
  readonly storm = { value: new THREE.Vector4() };
  private readonly key = { value: new THREE.Vector3(0, 1, 0) };
  private readonly field = new SurfaceField();

  constructor(private readonly brush: { value: THREE.Vector4[] }) {}

  update(t: number, x: number, z: number): void {
    const dt = Math.min(0.1, Math.max(0, t - this.time.value));
    this.time.value = t;
    this.field.update(x, z, dt);
  }

  weather(w: Weather, dir: THREE.Vector3): void {
    this.key.value.copy(dir);
    this.storm.value.set(w.rain, w.wet, w.cloud, w.wind);
  }

  private bind(sh: THREE.WebGLProgramParametersWithUniforms): void {
    sh.uniforms.uField = { value: this.field.texture };
    sh.uniforms.uCentre = this.field.centre;
    sh.uniforms.uBrush = this.brush;
    sh.uniforms.uT = this.time;
    sh.uniforms.uSky = this.sky;
    sh.uniforms.uNight = this.night;
    sh.uniforms.uWeather = this.storm;
    sh.uniforms.uKeyDir = this.key;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vAt;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvAt=(modelMatrix*vec4(position,1.)).xyz;');
  }

  /** Whatever wears this needs `way`: metres to the side of the highways near it (`Ways` in OutlandArt). */
  earth(m: THREE.MeshStandardMaterial, lay: string, paving: string): void {
    m.defines = { ...m.defines, HIGHWAYS: '' };
    m.onBeforeCompile = (sh) => {
      this.bind(sh);
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 way; varying vec3 vWay;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvWay=way;');
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <clipping_planes_pars_fragment>', '#include <clipping_planes_pars_fragment>\n' + COMMON + EARTH + lay)
        .replace('#include <color_fragment>', '#include <color_fragment>\n' + SOIL.replace('PAVING_LAYOUT', paving).replace('HIGHWAY_LAID', HIGHWAY))
        .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor=mix(roughnessFactor-.26*wet,.175,pool);')
        .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n' + NORMAL)
        .replace('#include <opaque_fragment>', PUDDLES + '\n#include <opaque_fragment>');
    };
  }

  sea(m: THREE.MeshStandardMaterial): void {
    m.onBeforeCompile = (sh) => {
      this.bind(sh);
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <clipping_planes_pars_fragment>', '#include <clipping_planes_pars_fragment>\n' + COMMON)
        .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n' + SWELL)
        .replace('#include <opaque_fragment>', SURF + '\n#include <opaque_fragment>');
    };
  }

  dispose(): void {
    this.field.texture.dispose();
  }
}
