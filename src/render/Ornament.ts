import * as THREE from 'three';

/** Painted timber, brass and stone details. Batch each building's trim into a single draw. */
export class Masonry {
  private blocks: THREE.Matrix4[] = [];
  private colours: THREE.Color[] = [];

  block(x: number, y: number, z: number, w: number, h: number, d: number, colour: number): void {
    this.blocks.push(new THREE.Matrix4().makeScale(w, h, d).setPosition(x, y, z));
    this.colours.push(new THREE.Color(colour));
  }

  mesh(): THREE.InstancedMesh {
    const material = new THREE.MeshStandardMaterial({ roughness: .68 });
    const mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(), material, this.blocks.length);
    this.blocks.forEach((matrix, i) => {
      mesh.setMatrixAt(i, matrix);
      mesh.setColorAt(i, this.colours[i]);
    });
    mesh.castShadow = mesh.receiveShadow = true;
    return mesh;
  }
}

export function villageTrim(w: number, d: number, h: number): THREE.Mesh {
  const frame = new Masonry();
  const oak = 0x573324, brass = 0xd89e52, shade = 0x2f1b22;
  frame.block(0, .13, 0, w+.09, .26, d+.09, 0x915741);
  frame.block(0, h-.08, 0, w+.24, .18, d+.24, oak);
  frame.block(0, h-.2, 0, w+.1, .055, d+.1, brass);
  frame.block(0, .075, d/2, w*.39, .15, .63, 0x9b785a);
  frame.block(0, h*.62, d/2, w*.39, .14, .28, oak);
  for (const side of [-1,1]) {
    frame.block(side*w*.15, h*.3, d/2, .1, h*.6, .18, brass);
    for (const z of [-1,1]) frame.block(side*(w/2-.05), h/2, z*(d/2-.05), .19, h, .19, oak);
    // Recessed windows with a warm grille on all the street-facing walls.
    for (const front of [false,true]) {
      const x = front ? side*w*.33 : side*w/2, z = front ? d/2 : 0;
      const rail = (y: number, width: number, height: number, depth: number, colour: number) =>
        frame.block(x, y*h, z, front ? width : depth, height, front ? depth : width, colour);
      rail(.54,.68,.84,.065,shade);
      rail(.54,.53,.65,.08,0xffbd55);
      rail(.54,.055,.68,.12,oak);
      rail(.55,.57,.055,.12,oak);
      rail(.37,.84,.11,.28,oak);
      rail(.72,.86,.11,.3,oak);
    }
  }
  return frame.mesh();
}

export function shrineTrim(height: number, front: number, depth: number): THREE.Mesh {
  const trim = new Masonry();
  const sandstone = 0xdbab73, inset = 0x895537, brass = 0xf5bc58;
  // Retaining wall of the sundial terrace.
  for (const y of [.18, height-.32, height-.09])
    trim.block(0, y, -20, 22.22, .16, 12.22, y < height-.2 ? inset : sandstone);
  for (let i = -5; i <= 5; i++) {
    trim.block(i*2,.5*height,-14,.3,height-.3,.21,inset);
    trim.block(i*2,.5*height,-13.9,.16,height-.5,.12,sandstone);
    trim.block(i*2,height-.51,-13.95,.56,.24,.37,brass);
  }
  for (const side of [-1,1]) {
    for (const x of [1.45, 2.64, 3.77]) {
      trim.block(side*x,height+1.7,front,.35,3.4,.44,inset);
      trim.block(side*x,height+1.7,front+.17,.24,2.6,.2,sandstone);
      for (const y of [.32,2.83,3.07])
        trim.block(side*x,height+y,front,.52,.15,.59,brass);
    }
  }
  for (let i = 0; i < 5; i++) {
    const w = 8 - 1.3*i, d = depth - .8*i, y = height + 3.4 + i*.9;
    trim.block(0,y,front-depth/2,w+.46,.19,d+.46,inset);
    trim.block(0,y+.13,front-depth/2,w+.34,.08,d+.34,brass);
    for (let k = -5+i; k <= 5-i; k++) {
      trim.block(k*.7,y+.45,front-i*.4,.27,.64,.21,sandstone);
      trim.block(k*.7,y+.76,front-i*.4,.46,.1,.31,inset);
    }
  }
  return trim.mesh();
}

/** The pool's twelve-petal motif repeated on the cosmic floors. Measure each
 * stroke in screen pixels to keep distant petals from flickering as you walk. */
export function lotusInlay(radius: number): THREE.Mesh {
  const geometry = new THREE.PlaneGeometry(radius*2, radius*2);
  geometry.rotateX(-Math.PI/2);
  const ink = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1,
    vertexShader: `
      varying vec2 p;
      void main() {
        p = 2.*uv - 1.;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.);
      }`,
    fragmentShader: `
      varying vec2 p;
      float stroke(float distanceToLine) {
        float pixel = max(.0001, fwidth(distanceToLine));
        return 1. - smoothstep(0., pixel*1.18 + .002, abs(distanceToLine));
      }
      void main() {
        float r = length(p);
        float petal = abs(sin(6.*atan(p.y,p.x+.00001)));
        float line = max(stroke(r-.19), stroke(r-.24));
        line = max(line, max(stroke(r-.83), max(stroke(r-.91), stroke(r-.935))));
        float petals = max(stroke(r-.25-.55*petal), stroke(r-.25-.46*petal));
        line = max(line, petals * smoothstep(.24,.28,r));
        float ticks = (1.-smoothstep(.13,.18,petal)) * (1.-smoothstep(.015,.02,abs(r-.87)));
        float visibility = 1. - smoothstep(.018, .07, fwidth(r));
        gl_FragColor = vec4(1.,.73,.38, max(line*.48,ticks*.66)*visibility);
      }`,
  });
  return new THREE.Mesh(geometry,ink);
}
