import * as THREE from 'three';
import { RGBELoader } from 'three/examples/jsm/loaders/RGBELoader.js';
import { whenSeen } from './Unseen';

/**
 * Realistic lighting & surfaces (all CC0 from Poly Haven; see public/assets/CREDITS.md):
 * an HDR studio environment for image-based lighting/reflections, plus tiling PBR texture sets.
 */

let envPromise: Promise<THREE.Texture> | null = null;

/** Prefiltered (PMREM) studio environment, loaded once per renderer. */
export function loadStudioEnvironment(renderer: THREE.WebGLRenderer): Promise<THREE.Texture> {
  return new Promise((done) => whenSeen(() => done(fetchStudio(renderer))));
}
function fetchStudio(renderer: THREE.WebGLRenderer): Promise<THREE.Texture> {
  if (!envPromise) {
    envPromise = new RGBELoader()
      .loadAsync(`${import.meta.env.BASE_URL}assets/env/studio_small_09_1k.hdr`)
      .then((hdr) => {
        const pmrem = new THREE.PMREMGenerator(renderer);
        const env = pmrem.fromEquirectangular(hdr).texture;
        hdr.dispose();
        pmrem.dispose();
        return env;
      });
  }
  return envPromise;
}

export interface PBRSet {
  map: THREE.Texture;
  normalMap: THREE.Texture;
  roughnessMap: THREE.Texture;
}

const imageLoader = new THREE.ImageLoader();

/** Loads `<name>_{diff,nor_gl,rough}_1k.jpg` from public/assets/textures/<name>/ as a tiling set. */
export function loadPBRSet(name: string, repeatX: number, repeatY = repeatX): PBRSet {
  const base = `${import.meta.env.BASE_URL}assets/textures/${name}/${name}`;
  const load = (suffix: string, srgb: boolean) => {
    const tex = new THREE.Texture();
    whenSeen(() => imageLoader.load(`${base}_${suffix}_1k.jpg`, (image) => {
      tex.image = image;
      tex.needsUpdate = true;
    }));
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeatX, repeatY);
    tex.anisotropy = 8;
    if (srgb) tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  };
  return { map: load('diff', true), normalMap: load('nor_gl', false), roughnessMap: load('rough', false) };
}
