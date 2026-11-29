import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { loadPBRSet, loadStudioEnvironment } from './Environment';

/**
 * "Worlds inside worlds": the lower dimensions are shown as real toys on a child's desk,
 * lit like a photograph. Every lower world (the spark in a marble, the abacus wire, the
 * paper world) sits inside this same warm, realistic room, so each one reads as a small world
 * you are looking at from one dimension up.
 *
 * Assets: oak veneer, desk lamp and rubber duck from Poly Haven (CC0).
 */

const gltfCache = new Map<string, Promise<THREE.Object3D>>();

/** Loads a glTF model once and hands out clones (with shadows on). */
export function loadModel(path: string): Promise<THREE.Object3D> {
  if (!gltfCache.has(path)) {
    gltfCache.set(
      path,
      new GLTFLoader().loadAsync(`${import.meta.env.BASE_URL}${path}`).then((gltf) => {
        gltf.scene.traverse((o) => {
          const mesh = o as THREE.Mesh;
          if (mesh.isMesh) {
            mesh.castShadow = true;
            mesh.receiveShadow = true;
          }
        });
        return gltf.scene;
      })
    );
  }
  return gltfCache.get(path)!.then((scene) => scene.clone(true));
}

export interface DeskStudioOptions {
  /** Height of the desk top (worlds float or stand above it). */
  deskY: number;
  /** Where the lamp stands and which way its head points. */
  lampPosition?: THREE.Vector3;
  lampScale?: number;
  duckPosition?: THREE.Vector3 | null;
  duckScale?: number;
  /** Colour of the room behind the desk. */
  backdrop?: [number, number];
  keyLightPosition?: THREE.Vector3;
  shadowSize?: number;
}

export class DeskStudio {
  readonly group = new THREE.Group();
  readonly keyLight: THREE.DirectionalLight;
  readonly lampLight: THREE.PointLight;
  private disposed = false;
  private previousEnvironment: THREE.Texture | null = null;
  private previousFog: THREE.Fog | THREE.FogExp2 | null = null;
  private previousBackground: THREE.Color | THREE.Texture | null = null;

  constructor(
    private scene: THREE.Scene,
    renderer: THREE.WebGLRenderer,
    options: DeskStudioOptions
  ) {
    const {
      deskY,
      lampPosition = new THREE.Vector3(-17, deskY, -9),
      lampScale = 34,
      duckPosition = new THREE.Vector3(15, deskY, -6),
      duckScale = 14,
      backdrop = [0x2a1d14, 0x0b0806],
      keyLightPosition = new THREE.Vector3(-10, 26, 14),
      shadowSize = 22,
    } = options;

    // Room: a soft warm gradient dome so the desk doesn't float in a void
    const dome = new THREE.Mesh(
      new THREE.SphereGeometry(140, 32, 16),
      new THREE.ShaderMaterial({
        side: THREE.BackSide,
        depthWrite: false,
        fog: false,
        uniforms: { uTop: { value: new THREE.Color(backdrop[1]) }, uHorizon: { value: new THREE.Color(backdrop[0]) } },
        vertexShader: `varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
        fragmentShader: `uniform vec3 uTop; uniform vec3 uHorizon; varying vec3 vP;
          void main(){ float h = clamp(normalize(vP).y * 1.6 + 0.25, 0.0, 1.0); gl_FragColor = vec4(mix(uHorizon, uTop, h), 1.0); }`,
      })
    );
    this.group.add(dome);

    // Oak desk top
    const oak = loadPBRSet('oak_veneer_01', 2.2, 1.4);
    const desk = new THREE.Mesh(
      new THREE.BoxGeometry(64, 1.2, 40),
      new THREE.MeshStandardMaterial({ ...oak, roughness: 0.62, metalness: 0, envMapIntensity: 0.8 })
    );
    desk.position.y = deskY - 0.6;
    desk.receiveShadow = true;
    this.group.add(desk);

    // Light: warm sky/ground fill, a soft key with shadows, and the desk lamp's own warm glow
    this.group.add(new THREE.HemisphereLight(0xdbe7ff, 0x3a2716, 0.28));
    this.keyLight = new THREE.DirectionalLight(0xfff1dc, 1.25);
    this.keyLight.position.copy(keyLightPosition);
    this.keyLight.castShadow = true;
    this.keyLight.shadow.mapSize.set(2048, 2048);
    const sc = this.keyLight.shadow.camera;
    sc.left = -shadowSize;
    sc.right = shadowSize;
    sc.top = shadowSize;
    sc.bottom = -shadowSize;
    sc.near = 1;
    sc.far = 90;
    this.keyLight.shadow.bias = -0.0004;
    this.keyLight.shadow.normalBias = 0.04;
    this.group.add(this.keyLight);
    const rim = new THREE.DirectionalLight(0x9fc8ff, 0.8);
    rim.position.set(14, 10, -18);
    this.group.add(rim);

    this.lampLight = new THREE.PointLight(0xffc98a, 55, 60, 2);
    this.lampLight.position.copy(lampPosition).add(new THREE.Vector3(7, 0.62 * lampScale, 6));
    this.group.add(this.lampLight);

    loadModel('assets/models/desk_lamp_arm_01/desk_lamp_arm_01_1k.gltf').then((lamp) => {
      if (this.disposed) return;
      lamp.scale.setScalar(lampScale);
      lamp.position.copy(lampPosition);
      lamp.rotation.y = Math.atan2(-lampPosition.x, -lampPosition.z) - Math.PI / 2;
      this.group.add(lamp);
    });
    if (duckPosition) {
      loadModel('assets/models/rubber_duck_toy/rubber_duck_toy_1k.gltf').then((duck) => {
        if (this.disposed) return;
        duck.scale.setScalar(duckScale);
        duck.position.copy(duckPosition);
        duck.rotation.y = -2.2;
        this.group.add(duck);
      });
    }

    this.previousFog = scene.fog;
    this.previousBackground = scene.background;
    scene.fog = new THREE.Fog(backdrop[0], 70, 150);
    scene.background = new THREE.Color(backdrop[1]);
    loadStudioEnvironment(renderer).then((env) => {
      if (this.disposed) return;
      this.previousEnvironment = scene.environment;
      scene.environment = env;
      scene.environmentIntensity = 0.32;
    });
  }

  /** Put the room back the way the next chamber expects it. */
  dispose(): void {
    this.disposed = true;
    this.scene.environment = this.previousEnvironment;
    this.scene.fog = this.previousFog;
    this.scene.background = this.previousBackground;
  }
}
