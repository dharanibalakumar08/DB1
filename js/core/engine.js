import { CONFIG } from './config.js';
import { AnimationManager } from './animation.js';

/**
 * Core animation and rendering loop targeting 60 FPS using requestAnimationFrame.
 */
export class Engine {
  constructor(renderer, options = {}) {
    if (!renderer) {
      throw new Error('Engine requires a valid Renderer instance.');
    }

    this.renderer = renderer;
    this.stateManager = options.stateManager ?? null;
    this.inputManager = options.inputManager ?? null;
    this.animations = options.animations ?? new AnimationManager();
    this.targetFps = options.targetFps ?? CONFIG.display.targetFps;
    this.maxDelta = options.maxDelta ?? CONFIG.display.maxDelta;
    this.onUpdate = options.onUpdate ?? null;

    this.isRunning = false;
    this.rafId = null;
    this.lastTimestamp = 0;
    this.elapsed = 0;
    this.fps = this.targetFps;
    this._frameCount = 0;
    this._fpsTimer = 0;

    this._handleResize = this._handleResize.bind(this);
    this._handleVisibilityChange = this._handleVisibilityChange.bind(this);
    this._tick = this._tick.bind(this);
  }

  start() {
    if (this.isRunning) return;
    this.isRunning = true;
    this.lastTimestamp = performance.now();
    window.addEventListener('resize', this._handleResize);
    document.addEventListener('visibilitychange', this._handleVisibilityChange);
    this.renderer.resize();
    this.rafId = window.requestAnimationFrame(this._tick);
  }

  stop() {
    if (!this.isRunning) return;
    this.isRunning = false;
    if (this.rafId !== null) {
      window.cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    window.removeEventListener('resize', this._handleResize);
    document.removeEventListener('visibilitychange', this._handleVisibilityChange);
  }

  _handleVisibilityChange() {
    // Reset timestamp when returning to the tab so no large delta jump occurs.
    if (!document.hidden) {
      this.lastTimestamp = performance.now();
    }
  }

  _handleResize() {
    this.renderer.resize();
    if (!this.isRunning) {
      this.renderer.render({ fps: this.fps, elapsed: this.elapsed });
    }
  }

  _tick(timestamp) {
    if (!this.isRunning) return;

    const rawDelta = (timestamp - this.lastTimestamp) / 1000;
    this.lastTimestamp = timestamp;
    const delta = Math.min(Math.max(rawDelta, 0), this.maxDelta);
    this.elapsed += delta;

    // Update rolling FPS readout twice per second
    this._frameCount += 1;
    this._fpsTimer += rawDelta;
    if (this._fpsTimer >= 0.5) {
      this.fps = this._frameCount / this._fpsTimer;
      this._frameCount = 0;
      this._fpsTimer = 0;
    }

    if (this.stateManager) {
      this.stateManager.updateTime(delta);
    }

    this.animations.update(delta);

    if (typeof this.onUpdate === 'function') {
      this.onUpdate(delta, this.elapsed);
    }

    this.renderer.render({
      fps: this.fps,
      elapsed: this.elapsed,
      delta,
      state: this.stateManager ? this.stateManager.getSnapshot() : null,
      input: this.inputManager ? this.inputManager.getSnapshot() : null,
    });

    if (this.inputManager) {
      this.inputManager.endFrame();
    }

    this.rafId = window.requestAnimationFrame(this._tick);
  }
}
