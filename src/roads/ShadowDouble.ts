import * as THREE from 'three';

/** Borrow the live skeleton and scarf. Reflect the final world coordinates
 * after skinning so that the original and its shadow strike on the same frame. */
export class ShadowDouble {
  readonly group = new THREE.Group();
  private origin = new THREE.Vector2();
  private material = new THREE.ShaderMaterial({
    side: THREE.DoubleSide,
    uniforms: { origin: { value: this.origin }, rim: { value: new THREE.Color() } },
    vertexShader: `
      #include <common>
      #include <skinning_pars_vertex>
      uniform vec2 origin;
      varying vec3 n;
      varying float y;
      void main() {
        #include <beginnormal_vertex>
        #include <begin_vertex>
        #include <skinbase_vertex>
        #include <skinnormal_vertex>
        #include <skinning_vertex>
        vec3 p = (modelMatrix * vec4(transformed,1.)).xyz;
        p.xz = origin - p.xz;
        y = p.y;
        n = normalize(normalMatrix*objectNormal);
        gl_Position = projectionMatrix * viewMatrix * vec4(p,1.);
      }`,
    fragmentShader: `
      uniform vec3 rim;
      varying vec3 n;
      varying float y;
      void main() {
        float edge = pow(1.-abs(normalize(n).z),1.45);
        gl_FragColor=vec4(vec3(.016,.021,.095)+rim*(edge*.8+.04*y),1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });

  constructor(body: THREE.Group, tint: number) {
    this.material.uniforms.rim.value.setHex(tint);
    body.traverse((source) => {
      if (!(source instanceof THREE.Mesh) || source.parent?.name === 'Wrist light' || source.name === 'Slash') return;
      const mesh = source.clone(false);
      mesh.material = this.material;
      mesh.matrixAutoUpdate = false;
      mesh.matrix = source.matrixWorld;
      mesh.castShadow = mesh.receiveShadow = mesh.frustumCulled = false;
      this.group.add(mesh);
    });
  }

  project(x: number, z: number): void {
    this.origin.set(x, z);
    this.group.visible = true;
  }
  dispose(): void {
    this.group.clear();
    this.material.dispose();
  }
}
