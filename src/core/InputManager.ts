import * as THREE from 'three';
import { InputState } from './types';

export class InputManager {
  private keys = new Set<string>();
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
    window.addEventListener('mouseup', this.onMouseUp);
    window.addEventListener('mousemove', this.onMouseMove);
    canvas.addEventListener('wheel', this.onWheel, { passive: true });
  }

  private onKeyDown = (e: KeyboardEvent): void => {
    // Typing in a text box (e.g. your co-op name or a room code) is not a game input
    if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
    const code = e.code;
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
    this.keys.delete(e.code);
  };

  private onBlur = (): void => {
    this.keys.clear();
    this.mouseDown = false;
  };

  private onMouseDown = (e: MouseEvent): void => {
    if (e.button === 0) {
      this.mouseDown = true;
      this.mouseJustClicked = true;
      this.lastMouse.set(e.clientX, e.clientY);
      this.hasLastMouse = true;
    }
  };

  private onMouseUp = (): void => {
    this.mouseDown = false;
    this.hasLastMouse = false;
  };

  private onMouseMove = (e: MouseEvent): void => {
    const rect = this.canvas.getBoundingClientRect();
    this.mouseNDC.set(
      ((e.clientX - rect.left) / Math.max(1, rect.width)) * 2 - 1,
      -((e.clientY - rect.top) / Math.max(1, rect.height)) * 2 + 1
    );
    if (this.mouseDown && this.hasLastMouse) {
      this.mouseDelta.x += e.clientX - this.lastMouse.x;
      this.mouseDelta.y += e.clientY - this.lastMouse.y;
    }
    this.lastMouse.set(e.clientX, e.clientY);
  };

  private onWheel = (e: WheelEvent): void => {
    this.wheelDelta += Math.sign(e.deltaY);
  };

  getSnapshot(): InputState {
    return {
      keys: this.keys,
      justPressed: new Set(this.justPressed),
      mouseNDC: this.mouseNDC.clone(),
      mouseDown: this.mouseDown,
      mouseJustClicked: this.mouseJustClicked,
      mouseDelta: this.mouseDelta.clone(),
      wheelDelta: this.wheelDelta,
    };
  }

  endFrame(): void {
    this.justPressed.clear();
    this.mouseJustClicked = false;
    this.mouseDelta.set(0, 0);
    this.wheelDelta = 0;
  }

  dispose(): void {
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('blur', this.onBlur);
    this.canvas.removeEventListener('mousedown', this.onMouseDown);
    window.removeEventListener('mouseup', this.onMouseUp);
    window.removeEventListener('mousemove', this.onMouseMove);
    this.canvas.removeEventListener('wheel', this.onWheel);
  }
}
