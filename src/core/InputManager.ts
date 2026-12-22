import * as THREE from 'three';
import { InputState } from './types';

export class InputManager {
  private keys = new Set<string>();
  /** Settings: camera turn speed, inverted vertical look, and rebound keys (physical → game key). */
  lookScale = 1;
  invertY = false;
  remap = new Map<string, string>();
  private justPressed = new Set<string>();
  private mouseNDC = new THREE.Vector2(0, 0);
  private mouseDown = false;
  private mouseJustClicked = false;
  private mouseDelta = new THREE.Vector2(0, 0);
  private lastMouse = new THREE.Vector2(0, 0);
  private hasLastMouse = false;
  private wheelDelta = 0;
  private canvas: HTMLCanvasElement;

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('blur', this.onBlur);
    canvas.addEventListener('mousedown', this.onMouseDown);
    canvas.addEventListener('contextmenu', this.onContextMenu);
    window.addEventListener('mouseup', this.onMouseUp);
    window.addEventListener('mousemove', this.onMouseMove);
    canvas.addEventListener('wheel', this.onWheel, { passive: true });
    // Touch: dragging a finger on the world turns the camera (the on-screen buttons press keys)
    canvas.addEventListener('pointerdown', this.onPointerDown);
    window.addEventListener('pointermove', this.onPointerMove);
    window.addEventListener('pointerup', this.onPointerUp);
    window.addEventListener('pointercancel', this.onPointerUp);
  }

  /** On-screen buttons (touch): hold a key down / let it go, exactly like the keyboard. */
  press(code: string): void {
    if (!this.keys.has(code)) this.justPressed.add(code);
    this.keys.add(code);
  }

  release(code: string): void {
    this.keys.delete(code);
  }

  /** A controller's right stick: turn the camera as if the mouse were dragged. */
  look(dx: number, dy: number): void {
    this.mouseDelta.x += dx;
    this.mouseDelta.y += dy;
    this.looking = true;
  }

  private looking = false;
  private touchId: number | null = null;
  private touchLast = new THREE.Vector2();

  private onPointerDown = (e: PointerEvent): void => {
    // Only fingers: a pen also sends mouse events, which already turn the camera
    if (e.pointerType !== 'touch' || this.touchId !== null) return;
    this.touchId = e.pointerId;
    this.touchLast.set(e.clientX, e.clientY);
    this.mouseDown = true;
    this.mouseJustClicked = true;
  };

  private onPointerMove = (e: PointerEvent): void => {
    if (e.pointerId !== this.touchId) return;
    // Fingers move further than a mouse for the same intent: turn a little faster
    this.mouseDelta.x += (e.clientX - this.touchLast.x) * 1.4;
    this.mouseDelta.y += (e.clientY - this.touchLast.y) * 1.4;
    this.touchLast.set(e.clientX, e.clientY);
  };

  private onPointerUp = (e: PointerEvent): void => {
    if (e.pointerId !== this.touchId) return;
    this.touchId = null;
    this.mouseDown = false;
  };

  private onKeyDown = (e: KeyboardEvent): void => {
    // Typing in a text box (e.g. your co-op name or a room code) is not a game input
    if (e.code !== 'Escape' && (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement)) return;
    // Only a real key is rebound: a controller's presses already arrive as the game's own keys.
    const code = (e.isTrusted && this.remap.get(e.code)) || e.code;
    // Keep Tab for splits in play. On a menu, let the browser reach and
    // activate buttons without also starting the stage underneath.
    if (code === 'Tab' && document.querySelector('.overlay:not(.hidden),dialog[open]')) return;
    if ((code === 'Enter' || code === 'Space') && e.target instanceof HTMLButtonElement &&
        e.target.matches(':focus-visible') && e.target.closest('.overlay:not(.hidden),dialog[open]')) return;
    if (
      code === 'Space' ||
      code === 'ArrowUp' ||
      code === 'ArrowDown' ||
      code === 'ArrowLeft' ||
      code === 'ArrowRight' ||
      code === 'Tab'
    ) {
      e.preventDefault();
    }
    if (!this.keys.has(code)) {
      this.justPressed.add(code);
    }
    this.keys.add(code);
  };

  private onKeyUp = (e: KeyboardEvent): void => {
    this.keys.delete((e.isTrusted && this.remap.get(e.code)) || e.code);
  };

  private onBlur = (): void => {
    this.keys.clear();
    this.mouseDown = false;
  };

  private onContextMenu = (e: Event): void => e.preventDefault();

  private onMouseDown = (e: MouseEvent): void => {
    if (e.button === 2) this.press('MouseRight');
    if (e.button === 0) {
      this.mouseDown = true;
      this.mouseJustClicked = true;
      this.lastMouse.set(e.clientX, e.clientY);
      this.hasLastMouse = true;
    }
  };

  private onMouseUp = (e: MouseEvent): void => {
    if (e.button === 2) return this.release('MouseRight');
    this.mouseDown = false;
    this.hasLastMouse = false;
  };

  private onMouseMove = (e: MouseEvent): void => {
    const rect = this.canvas.getBoundingClientRect();
    this.mouseNDC.set(
      ((e.clientX - rect.left) / Math.max(1, rect.width)) * 2 - 1,
      -((e.clientY - rect.top) / Math.max(1, rect.height)) * 2 + 1
    );
    if (this.mouseDown && this.hasLastMouse && document.pointerLockElement !== this.canvas) {
      this.mouseDelta.x += e.clientX - this.lastMouse.x;
      this.mouseDelta.y += e.clientY - this.lastMouse.y;
    }
    // The open world holds the mouse: it turns the camera with no button down.
    if (document.pointerLockElement === this.canvas) {
      this.mouseDelta.x += e.movementX;
      this.mouseDelta.y += e.movementY;
    }
    this.lastMouse.set(e.clientX, e.clientY);
  };

  private onWheel = (e: WheelEvent): void => {
    this.wheelDelta += Math.sign(e.deltaY);
  };

  private lookFactor = new THREE.Vector2();

  getSnapshot(): InputState {
    return {
      keys: new Set(this.keys), // a copy: clearing it (dialogs, the book) must not forget held keys
      justPressed: new Set(this.justPressed),
      mouseNDC: this.mouseNDC.clone(),
      mouseDown: this.mouseDown || this.looking,
      mouseJustClicked: this.mouseJustClicked,
      mouseDelta: this.mouseDelta.clone().multiply(this.lookFactor.set(this.lookScale, this.invertY ? -this.lookScale : this.lookScale)),
      wheelDelta: this.wheelDelta,
    };
  }

  endFrame(): void {
    this.justPressed.clear();
    this.mouseJustClicked = false;
    this.mouseDelta.set(0, 0);
    this.wheelDelta = 0;
    this.looking = false;
  }

  dispose(): void {
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('blur', this.onBlur);
    this.canvas.removeEventListener('mousedown', this.onMouseDown);
    this.canvas.removeEventListener('contextmenu', this.onContextMenu);
    window.removeEventListener('mouseup', this.onMouseUp);
    window.removeEventListener('mousemove', this.onMouseMove);
    this.canvas.removeEventListener('wheel', this.onWheel);
    this.canvas.removeEventListener('pointerdown', this.onPointerDown);
    window.removeEventListener('pointermove', this.onPointerMove);
    window.removeEventListener('pointerup', this.onPointerUp);
    window.removeEventListener('pointercancel', this.onPointerUp);
  }
}
