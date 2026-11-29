import * as THREE from 'three';

/**
 * The divine Watchers as they appear inside the worlds: luminous symbolic forms built from
 * their traditional attributes, never drawn faces or figures (see src/core/characters.ts).
 */

/**
 * Hanumān, watching the 3D human from the 4th dimension.
 *
 * Shown through his attributes: the golden gada (mace), the tail, and a body of light. As he
 * moves along W, the part of him that crosses our 3D world swells and shrinks, which to a
 * human looks exactly like his aṇimā (becoming tiny) and mahimā (becoming vast).
 */
export class HanumanPresence {
  readonly group = new THREE.Group();
  /** Everything that changes size with his W position. */
  private body = new THREE.Group();
  private aura: THREE.Mesh;
  private auraMat: THREE.ShaderMaterial;
  private halo: THREE.Mesh;
  private tail: THREE.Mesh;
  private gada = new THREE.Group();
  private lookTarget = new THREE.Vector3();

  constructor(scale = 1) {
    this.group.scale.setScalar(scale);
    this.group.add(this.body);

    // Body of light: a soft golden presence, brightest at its rim
    this.auraMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: { uTime: { value: 0 }, uIntensity: { value: 0.6 } },
      vertexShader: /* glsl */ `
        varying vec3 vN; varying vec3 vV; varying vec3 vP;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vP = position;
          vN = normalize(mat3(modelMatrix) * normal);
          vV = normalize(cameraPosition - wp.xyz);
          gl_Position = projectionMatrix * viewMatrix * wp;
        }`,
      fragmentShader: /* glsl */ `
        precision highp float;
        varying vec3 vN; varying vec3 vV; varying vec3 vP;
        uniform float uTime; uniform float uIntensity;
        void main() {
          float rim = pow(1.0 - abs(dot(normalize(vN), normalize(vV))), 2.4);
          float flame = 0.5 + 0.5 * sin(vP.y * 5.0 - uTime * 3.0 + sin(vP.x * 4.0 + uTime));
          vec3 gold = mix(vec3(1.0, 0.55, 0.12), vec3(1.0, 0.86, 0.45), flame);
          gl_FragColor = vec4(gold * (0.05 + rim * 0.9 + flame * 0.06) * uIntensity, 1.0);
        }`,
    });
    this.aura = new THREE.Mesh(new THREE.SphereGeometry(1.35, 48, 32), this.auraMat);
    this.aura.scale.set(1, 1.35, 1);
    this.body.add(this.aura);

    // Tejas: a ring of radiance behind him
    this.halo = new THREE.Mesh(
      new THREE.TorusGeometry(2.05, 0.035, 10, 120),
      new THREE.MeshBasicMaterial({ color: 0xffc56b, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending })
    );
    this.halo.position.z = -0.4;
    this.body.add(this.halo);

    // The gada: real polished gold, so it catches the hall's light like metal
    const gold = new THREE.MeshStandardMaterial({
      color: 0xe2b24f,
      metalness: 1,
      roughness: 0.22,
      emissive: 0x6b3a00,
      emissiveIntensity: 0.45,
    });
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.48, 40, 28), gold);
    head.scale.set(1, 1.12, 1);
    head.position.y = 1.05;
    const bandGeo = new THREE.TorusGeometry(0.47, 0.05, 10, 48);
    for (const [y, s] of [
      [0.84, 0.86],
      [1.05, 1.03],
      [1.26, 0.86],
    ]) {
      const band = new THREE.Mesh(bandGeo, gold);
      band.rotation.x = Math.PI / 2;
      band.position.y = y;
      band.scale.setScalar(s);
      this.gada.add(band);
    }
    const knob = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.34, 20), gold);
    knob.position.y = 1.7;
    const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.075, 1.5, 20), gold);
    handle.position.y = 0.05;
    const pommel = new THREE.Mesh(new THREE.SphereGeometry(0.11, 20, 14), gold);
    pommel.position.y = -0.72;
    this.gada.add(head, knob, handle, pommel);
    this.gada.position.set(0.95, -0.35, 0.35);
    this.gada.rotation.z = -0.32;
    this.body.add(this.gada);

    // The tail: a long, lifted curve of light
    const tailPath = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.2, -1.2, -0.2),
      new THREE.Vector3(-1.1, -1.5, -0.4),
      new THREE.Vector3(-1.9, -0.8, -0.5),
      new THREE.Vector3(-2.1, 0.3, -0.4),
      new THREE.Vector3(-1.75, 1.15, -0.3),
      new THREE.Vector3(-1.15, 1.45, -0.2),
    ]);
    this.tail = new THREE.Mesh(
      new THREE.TubeGeometry(tailPath, 90, 0.085, 12, false),
      new THREE.MeshStandardMaterial({
        color: 0xffb347,
        emissive: 0xff8a1f,
        emissiveIntensity: 1.1,
        roughness: 0.5,
        metalness: 0.2,
      })
    );
    this.body.add(this.tail);
  }

  /**
   * @param wPhase where He is along W, in radians: the cross-section we see is largest at
   *   sin(wPhase) = 0 (passing straight through our world) and smallest near ±1.
   */
  update(elapsed: number, lookAt: THREE.Vector3, focus: number, wPhase: number): void {
    // aṇimā / mahimā: size of His 3D cross-section as He moves along W
    const crossSection = Math.sqrt(Math.max(0, 1 - Math.sin(wPhase) ** 2 * 0.86));
    this.body.scale.setScalar(0.35 + 0.65 * crossSection);

    this.auraMat.uniforms.uTime.value = elapsed;
    this.auraMat.uniforms.uIntensity.value = 0.45 + focus * 0.55;
    this.halo.rotation.z = elapsed * 0.25;
    this.tail.rotation.y = Math.sin(elapsed * 0.9) * 0.18;
    this.gada.rotation.y = elapsed * 0.35;

    // Turn gently toward the human He is watching
    this.lookTarget.lerp(lookAt, 0.05);
    const dir = this.lookTarget.clone().sub(this.group.position);
    this.group.rotation.y = Math.atan2(dir.x, dir.z);
  }
}
