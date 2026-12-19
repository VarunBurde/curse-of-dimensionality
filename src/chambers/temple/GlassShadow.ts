import * as THREE from 'three';
import { FLATLAND } from '../../core/Projection';

/** Reuse the live pose, including the walking animation, on a flat receiver.
 * These meshes borrow the rig's geometry and skeleton. Detach before the
 * chamber disposes its own meshes, just like the real character. */
export class GlassShadow {
  readonly group = new THREE.Group();
  private material = new THREE.ShaderMaterial({
    side: THREE.DoubleSide,
    uniforms: {
      slope: { value: new THREE.Vector2(0, FLATLAND.depthSlope) },
      floorY: { value: FLATLAND.floor },
      bounds: { value: new THREE.Vector3(FLATLAND.halfWidth, FLATLAND.midZ, FLATLAND.halfDepth) },
    },
    vertexShader: /* glsl */ `
      #include <common>
      #include <skinning_pars_vertex>
      uniform vec2 slope;
      uniform float floorY;
      varying vec2 page;
      void main() {
        #include <begin_vertex>
        #include <skinbase_vertex>
        #include <skinning_vertex>
        vec3 world = (modelMatrix * vec4(transformed, 1.)).xyz;
        page = world.xz + (world.y - floorY) * slope;
        gl_Position = projectionMatrix * viewMatrix * vec4(page.x, floorY, page.y, 1.);
      }
    `,
    fragmentShader: /* glsl */ `
      varying vec2 page;
      uniform vec3 bounds;
      void main() {
        if (abs(page.x) > bounds.x || abs(page.y - bounds.y) > bounds.z) discard;
        gl_FragColor = vec4(0.073, 0.53, 0.48, 1.);
      }
    `,
  });

  follow(body: THREE.Object3D): void {
    this.group.clear();
    body.traverse((source) => {
      if (!(source instanceof THREE.Mesh) || source.parent?.name === 'Wrist light') return;
      const copy = source.clone(false);
      copy.material = this.material;
      copy.castShadow = copy.receiveShadow = copy.frustumCulled = false;
      // Both groups are in world coordinates. The source is updated by the
      // scene graph, even while the first-person view hides its body.
      copy.matrixAutoUpdate = false;
      copy.matrix = source.matrixWorld;
      this.group.add(copy);
    });
  }

  setSlope(slope: number): void {
    this.material.uniforms.slope.value.x = slope;
  }

  dispose(): void {
    this.group.clear();
    this.material.dispose();
  }
}
