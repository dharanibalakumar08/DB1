import { CONFIG } from '../core/config.js';
import { TurbineChamberEnvironment } from './environment.js';
import { Flywheel } from '../entities/turbine.js';
import { Bolometer } from '../simulation/bolometer.js';

export const LOGICAL_WIDTH = CONFIG.display.logicalWidth;
export const LOGICAL_HEIGHT = CONFIG.display.logicalHeight;

/**
 * Manages the HTML5 Canvas 2D context, HiDPI scaling, and responsive 16:9 viewport.
 */
export class Renderer {
  constructor(canvas, options = {}) {
    if (!canvas) {
      throw new Error('Renderer requires a valid <canvas> element.');
    }

    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    if (!this.ctx) {
      throw new Error('Unable to acquire 2D rendering context.');
    }

    this.logicalWidth = options.width ?? LOGICAL_WIDTH;
    this.logicalHeight = options.height ?? LOGICAL_HEIGHT;
    this.aspectRatio = this.logicalWidth / this.logicalHeight;
    this.devicePixelRatio = 1;
    this.scale = 1;
    this.environment = new TurbineChamberEnvironment({
      width: this.logicalWidth,
      height: this.logicalHeight,
    });
    this.flywheels = options.flywheels ?? [
      new Flywheel({
        id: 'FW-MAIN',
        x: this.logicalWidth / 2,
        y: 360,
        radius: 152,
        spokes: 6,
        angularVelocity: 1.4,
        targetVelocity: 1.4,
      }),
    ];
    this.bolometers = options.bolometers ?? [
      new Bolometer({
        id: 'BOL-L',
        x: this.logicalWidth / 2 - 285,
        y: 360,
        orientation: 0,
        sensitivity: 1.0,
      }),
      new Bolometer({
        id: 'BOL-R',
        x: this.logicalWidth / 2 + 285,
        y: 360,
        orientation: Math.PI,
        sensitivity: 0.85,
      }),
    ];

    this.resize();
  }

  /**
   * Resizes the canvas backing store for sharp HiDPI output while keeping
   * the logical coordinate space locked to 1280x720 (16:9).
   */
  resize() {
    const parent = this.canvas.parentElement;
    const containerWidth = parent ? parent.clientWidth : window.innerWidth;
    const containerHeight = parent ? parent.clientHeight : window.innerHeight;

    let displayWidth = containerWidth;
    let displayHeight = displayWidth / this.aspectRatio;

    if (displayHeight > containerHeight) {
      displayHeight = containerHeight;
      displayWidth = displayHeight * this.aspectRatio;
    }

    displayWidth = Math.max(1, Math.floor(displayWidth));
    displayHeight = Math.max(1, Math.floor(displayHeight));

    const dpr = Math.min(window.devicePixelRatio || 1, CONFIG.display.maxDpr);
    this.devicePixelRatio = dpr;
    this.scale = displayWidth / this.logicalWidth;

    this.canvas.style.width = `${displayWidth}px`;
    this.canvas.style.height = `${displayHeight}px`;

    const backingWidth = Math.round(displayWidth * dpr);
    const backingHeight = Math.round(displayHeight * dpr);

    if (this.canvas.width !== backingWidth || this.canvas.height !== backingHeight) {
      this.canvas.width = backingWidth;
      this.canvas.height = backingHeight;
    }

    this.ctx.setTransform(
      backingWidth / this.logicalWidth,
      0,
      0,
      backingHeight / this.logicalHeight,
      0,
      0
    );
  }

  /**
   * Clears the entire logical canvas with the dark industrial base color.
   */
  clear() {
    this.ctx.fillStyle = '#090c10';
    this.ctx.fillRect(0, 0, this.logicalWidth, this.logicalHeight);
  }

  /**
   * Renders a single frame of the turbine chamber environment and diagnostics.
   */
  render(frameInfo = {}) {
    const { fps = 0, elapsed = 0, delta = 0, state = null } = frameInfo;
    const ctx = this.ctx;

    this.clear();
    this.environment.render(ctx, { elapsed });

    const heatSources = [];
    for (const flywheel of this.flywheels) {
      flywheel.update(delta);
      flywheel.render(ctx);
      heatSources.push({
        x: flywheel.x,
        y: flywheel.y,
        intensity: Math.abs(flywheel.angularVelocity) * 6.5,
        range: flywheel.radius * 2.4,
      });
    }

    for (const bolometer of this.bolometers) {
      bolometer.update(delta, heatSources);
      bolometer.render(ctx);
    }

    // Subtle diagnostic readout in top-left corner
    ctx.save();
    ctx.textAlign = 'left';
    ctx.font = '12px ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace';
    ctx.fillStyle = '#f0a830';
    ctx.fillText(`FPS: ${fps.toFixed(0)}`, 20, 26);
    ctx.fillStyle = '#a9b8ca';
    const stateLabel = state ? state.state : 'READY';
    ctx.fillText(`STATE: ${stateLabel} | 1280x720 (16:9)`, 92, 26);
    ctx.restore();
  }
}
