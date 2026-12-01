import * as THREE from 'three';

let tex: THREE.Texture | null = null;

/** A soft round dot, so particles look like drops and sparks instead of little squares. */
export function softDot(): THREE.Texture {
  if (tex) return tex;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 64;
  const c = canvas.getContext('2d')!;
  const g = c.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.45, 'rgba(255,255,255,0.85)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  c.fillStyle = g;
  c.fillRect(0, 0, 64, 64);
  tex = new THREE.CanvasTexture(canvas);
  return tex;
}
