import * as THREE from 'three';
import { addOutline, toon, ToonParams } from './IslandArt';

export function std(color: number, extra: ToonParams = {}): THREE.MeshToonMaterial {
  return toon(color, extra);
}

export function shadowed<T extends THREE.Object3D>(o: T): T {
  o.traverse((c) => {
    if ((c as THREE.Mesh).isMesh) {
      c.castShadow = true;
      c.receiveShadow = true;
    }
  });
  return o;
}

/**
 * Ajita: a wandering monk-prince in saffron robes, with a topknot, a mala of beads and a
 * ringed khakkhara staff. Chibi proportions (big head) so he reads well from above.
 * The ghost variant is his translucent second self.
 */
export function buildHero(ghost = false): { root: THREE.Group; body: THREE.Group; feet: THREE.Mesh[]; arms: THREE.Mesh[] } {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);
  const mat = (c: number) =>
    ghost ? std(ghost ? 0xaebfff : c, { transparent: true, opacity: 0.5, emissive: 0x5b6cff, emissiveIntensity: 0.7 }) : std(c);
  const robe = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.46, 0.86, 12), mat(0xf08a24));
  robe.position.y = 0.48;
  const hem = new THREE.Mesh(new THREE.TorusGeometry(0.44, 0.045, 6, 18), mat(0xb8401a));
  hem.rotation.x = Math.PI / 2;
  hem.position.y = 0.08;
  const sash = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.95, 0.5), mat(0xb8401a));
  sash.position.set(0.06, 0.62, 0);
  sash.rotation.z = -0.55;
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.3, 16, 12), mat(0xd29a6a));
  head.position.y = 1.12;
  const hair = new THREE.Mesh(new THREE.SphereGeometry(0.31, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.5), mat(0x2a1a12));
  hair.position.y = 1.14;
  hair.rotation.x = -0.35;
  const bun = new THREE.Mesh(new THREE.SphereGeometry(0.13, 10, 8), mat(0x2a1a12));
  bun.position.set(0, 1.45, -0.08);
  const bunGem = new THREE.Mesh(new THREE.OctahedronGeometry(0.06), ghost ? mat(0xffffff) : std(0xffd24a, { emissive: 0xffb020, emissiveIntensity: 0.8 }));
  bunGem.position.set(0, 1.42, 0.05);
  const eyeMat = new THREE.MeshBasicMaterial({ color: 0x1a1208 });
  const eyes = [-0.1, 0.1].map((x) => {
    const e = new THREE.Mesh(new THREE.SphereGeometry(0.045, 8, 6), eyeMat);
    e.scale.set(0.8, 1.25, 0.6);
    e.position.set(x, 1.1, 0.27);
    e.userData.noOutline = true;
    return e;
  });
  const cheekMat = new THREE.MeshBasicMaterial({ color: 0xff9a8a, transparent: true, opacity: 0.6 });
  const cheeks = [-0.17, 0.17].map((x) => {
    const c = new THREE.Mesh(new THREE.CircleGeometry(0.04, 8), cheekMat);
    c.position.set(x, 1.03, 0.262);
    c.rotation.y = x * 1.4;
    return c;
  });
  const ears = [-1, 1].map((side) => {
    const e = new THREE.Mesh(new THREE.SphereGeometry(0.07, 8, 6), mat(0xd29a6a));
    e.scale.set(0.6, 1.3, 0.8);
    e.position.set(side * 0.29, 1.08, 0);
    return e;
  });
  const mala = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.035, 6, 16), mat(0x7a2e1a));
  mala.rotation.x = Math.PI / 2 - 0.3;
  mala.position.set(0, 0.82, 0.04);
  const arms = [-1, 1].map((side) => {
    const a = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.09, 0.46, 8), mat(0xf08a24));
    a.geometry.translate(0, -0.21, 0);
    a.position.set(side * 0.24, 0.84, 0);
    a.rotation.z = side * 0.25;
    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.075, 8, 6), mat(0xd29a6a));
    hand.position.y = -0.46;
    a.add(hand);
    return a;
  });
  // the ringed staff, held in the right hand
  const staff = new THREE.Group();
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 1.7, 6), mat(0x8a5a2a));
  pole.position.y = 0.2;
  const crown = new THREE.Mesh(new THREE.TorusGeometry(0.13, 0.025, 6, 14), ghost ? mat(0xffffff) : std(0xffcf4a, { emissive: 0xc08a10, emissiveIntensity: 0.3 }));
  crown.position.y = 1.1;
  staff.add(pole, crown);
  for (const side of [-1, 1]) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.05, 0.012, 4, 10), crown.material as THREE.Material);
    ring.position.set(side * 0.13, 0.98, 0);
    staff.add(ring);
  }
  staff.position.set(0, -0.46, 0.06);
  arms[1].add(staff);
  const feet = [-1, 1].map((side) => {
    const f = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.08, 0.27), mat(0x6a3a1c));
    f.position.set(side * 0.13, 0.04, 0.04);
    return f;
  });
  body.add(robe, hem, sash, head, hair, bun, bunGem, ...eyes, ...cheeks, ...ears, mala, ...arms, ...feet);
  if (!ghost) {
    shadowed(root);
    addOutline(root, 0.022);
    // a soft blob shadow keeps him readable mid-hop
    const blob = new THREE.Mesh(
      new THREE.CircleGeometry(0.5, 20),
      new THREE.MeshBasicMaterial({ color: 0x0b2a10, transparent: true, opacity: 0.28, depthWrite: false })
    );
    blob.rotation.x = -Math.PI / 2;
    blob.name = 'blob';
    root.add(blob);
  }
  return { root, body, feet, arms };
}
