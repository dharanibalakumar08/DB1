import { LOGICAL_WIDTH, LOGICAL_HEIGHT } from '../rendering/renderer.js';

const DEFAULT_PREVENT_SCROLL_KEYS = new Set([
  'ArrowUp',
  'ArrowDown',
  'ArrowLeft',
  'ArrowRight',
  'Space',
  ' ',
]);

/**
 * Centralized keyboard and mouse input manager with logical 1280x720 coordinate mapping.
 */
export class InputManager {
  constructor(canvas, options = {}) {
    this.canvas = canvas ?? null;
    this.logicalWidth = options.logicalWidth ?? LOGICAL_WIDTH;
    this.logicalHeight = options.logicalHeight ?? LOGICAL_HEIGHT;
    this.preventScrollKeys = options.preventScrollKeys ?? DEFAULT_PREVENT_SCROLL_KEYS;
    this.isActive = options.isActive ?? (() => true);

    this._keysHeld = new Set();
    this._keysPressed = new Set();
    this._keysReleased = new Set();

    this._mouseButtonsHeld = new Set();
    this._mouseButtonsPressed = new Set();
    this._mouseButtonsReleased = new Set();

    this.mouse = {
      x: this.logicalWidth / 2,
      y: this.logicalHeight / 2,
      screenX: 0,
      screenY: 0,
      inside: false,
    };

    this._attached = false;

    this._onKeyDown = this._onKeyDown.bind(this);
    this._onKeyUp = this._onKeyUp.bind(this);
    this._onMouseMove = this._onMouseMove.bind(this);
    this._onMouseDown = this._onMouseDown.bind(this);
    this._onMouseUp = this._onMouseUp.bind(this);
    this._onMouseLeave = this._onMouseLeave.bind(this);
    this._onWindowBlur = this._onWindowBlur.bind(this);
  }

  attach() {
    if (this._attached) return;
    this._attached = true;

    window.addEventListener('keydown', this._onKeyDown, { passive: false });
    window.addEventListener('keyup', this._onKeyUp);
    window.addEventListener('blur', this._onWindowBlur);

    if (this.canvas) {
      this.canvas.addEventListener('mousemove', this._onMouseMove);
      this.canvas.addEventListener('mousedown', this._onMouseDown);
      window.addEventListener('mouseup', this._onMouseUp);
      this.canvas.addEventListener('mouseleave', this._onMouseLeave);
    }
  }

  destroy() {
    if (!this._attached) return;
    this._attached = false;

    window.removeEventListener('keydown', this._onKeyDown);
    window.removeEventListener('keyup', this._onKeyUp);
    window.removeEventListener('blur', this._onWindowBlur);

    if (this.canvas) {
      this.canvas.removeEventListener('mousemove', this._onMouseMove);
      this.canvas.removeEventListener('mousedown', this._onMouseDown);
      window.removeEventListener('mouseup', this._onMouseUp);
      this.canvas.removeEventListener('mouseleave', this._onMouseLeave);
    }

    this.reset();
  }

  reset() {
    this._keysHeld.clear();
    this._keysPressed.clear();
    this._keysReleased.clear();
    this._mouseButtonsHeld.clear();
    this._mouseButtonsPressed.clear();
    this._mouseButtonsReleased.clear();
  }

  /**
   * Clears one-frame pressed/released edge flags at the end of a simulation tick.
   */
  endFrame() {
    this._keysPressed.clear();
    this._keysReleased.clear();
    this._mouseButtonsPressed.clear();
    this._mouseButtonsReleased.clear();
  }

  /**
   * Converts screen (client) coordinates into logical 1280x720 canvas coordinates.
   */
  screenToLogical(clientX, clientY) {
    if (!this.canvas) {
      return { x: clientX, y: clientY };
    }
    const rect = this.canvas.getBoundingClientRect();
    const width = rect.width || 1;
    const height = rect.height || 1;
    const x = ((clientX - rect.left) / width) * this.logicalWidth;
    const y = ((clientY - rect.top) / height) * this.logicalHeight;
    return {
      x: Math.max(0, Math.min(this.logicalWidth, x)),
      y: Math.max(0, Math.min(this.logicalHeight, y)),
    };
  }

  isKeyPressed(key) {
    return this._keysPressed.has(this._normalizeKey(key));
  }

  isKeyHeld(key) {
    return this._keysHeld.has(this._normalizeKey(key));
  }

  isKeyReleased(key) {
    return this._keysReleased.has(this._normalizeKey(key));
  }

  isMousePressed(button = 0) {
    return this._mouseButtonsPressed.has(button);
  }

  isMouseHeld(button = 0) {
    return this._mouseButtonsHeld.has(button);
  }

  isMouseReleased(button = 0) {
    return this._mouseButtonsReleased.has(button);
  }

  getMousePosition() {
    return { x: this.mouse.x, y: this.mouse.y, inside: this.mouse.inside };
  }

  getSnapshot() {
    return {
      mouse: { ...this.mouse },
      keysHeld: Array.from(this._keysHeld),
      mouseButtonsHeld: Array.from(this._mouseButtonsHeld),
    };
  }

  _normalizeKey(key) {
    if (key === ' ') return 'Space';
    return key;
  }

  _onKeyDown(event) {
    const key = this._normalizeKey(event.code || event.key);
    const keyName = this._normalizeKey(event.key);

    if (
      this.isActive() &&
      (this.preventScrollKeys.has(event.code) || this.preventScrollKeys.has(event.key))
    ) {
      event.preventDefault();
    }

    if (!this._keysHeld.has(key)) {
      this._keysPressed.add(key);
    }
    this._keysHeld.add(key);

    if (keyName !== key) {
      if (!this._keysHeld.has(keyName)) {
        this._keysPressed.add(keyName);
      }
      this._keysHeld.add(keyName);
    }
  }

  _onKeyUp(event) {
    const key = this._normalizeKey(event.code || event.key);
    const keyName = this._normalizeKey(event.key);

    this._keysHeld.delete(key);
    this._keysReleased.add(key);

    if (keyName !== key) {
      this._keysHeld.delete(keyName);
      this._keysReleased.add(keyName);
    }
  }

  _onMouseMove(event) {
    const logical = this.screenToLogical(event.clientX, event.clientY);
    this.mouse.screenX = event.clientX;
    this.mouse.screenY = event.clientY;
    this.mouse.x = logical.x;
    this.mouse.y = logical.y;
    this.mouse.inside = true;
  }

  _onMouseDown(event) {
    this._onMouseMove(event);
    if (!this._mouseButtonsHeld.has(event.button)) {
      this._mouseButtonsPressed.add(event.button);
    }
    this._mouseButtonsHeld.add(event.button);
  }

  _onMouseUp(event) {
    this._mouseButtonsHeld.delete(event.button);
    this._mouseButtonsReleased.add(event.button);
  }

  _onMouseLeave() {
    this.mouse.inside = false;
  }

  _onWindowBlur() {
    this.reset();
  }
}
