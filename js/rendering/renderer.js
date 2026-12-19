import { CONFIG } from '../core/config.js';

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
   * Renders a single frame of the foundation viewport.
   */
  render(frameInfo = {}) {
    const { fps = 0, elapsed = 0 } = frameInfo;
    const ctx = this.ctx;

    this.clear();

    // Subtle radial chamber backdrop
    const gradient = ctx.createRadialGradient(
      this.logicalWidth / 2,
      this.logicalHeight / 2,
      80,
      this.logicalWidth / 2,
      this.logicalHeight / 2,
      this.logicalWidth * 0.65
    );
    gradient.addColorStop(0, '#131a24');
    gradient.addColorStop(1, '#090c10');
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, this.logicalWidth, this.logicalHeight);

    // Logical reference grid (64px major spacing)
    ctx.save();
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.06)';
    ctx.lineWidth = 1;
    const step = 64;
    ctx.beginPath();
    for (let x = step; x < this.logicalWidth; x += step) {
      ctx.moveTo(x, 0);
      ctx.lineTo(x, this.logicalHeight);
    }
    for (let y = step; y < this.logicalHeight; y += step) {
      ctx.moveTo(0, y);
      ctx.lineTo(this.logicalWidth, y);
    }
    ctx.stroke();

    // Outer frame border
    ctx.strokeStyle = 'rgba(44, 56, 71, 0.9)';
    ctx.lineWidth = 2;
    ctx.strokeRect(1, 1, this.logicalWidth - 2, this.logicalHeight - 2);

    // Subtle animated center calibration ring (confirms live 60 FPS loop)
    const cx = this.logicalWidth / 2;
    const cy = this.logicalHeight / 2;
    const pulse = 1 + Math.sin(elapsed * 2) * 0.03;

    ctx.strokeStyle = 'rgba(240, 168, 48, 0.35)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(cx, cy, 48 * pulse, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(56, 189, 248, 0.25)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(cx - 72, cy);
    ctx.lineTo(cx + 72, cy);
    ctx.moveTo(cx, cy - 72);
    ctx.lineTo(cx, cy + 72);
    ctx.stroke();

    // Minimal diagnostic readout
    ctx.fillStyle = '#d7e0ea';
    ctx.font = '600 18px ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace';
    ctx.textAlign = 'center';
    ctx.fillText('DYNAMO BOLOMETER', cx, cy - 92);

    ctx.fillStyle = '#7f8fa3';
    ctx.font = '13px ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace';
    ctx.fillText('ENGINE FOUNDATION READY — 1280x720 (16:9)', cx, cy + 102);

    ctx.textAlign = 'left';
    ctx.fillStyle = '#f0a830';
    ctx.fillText(`FPS: ${fps.toFixed(0)}`, 20, 30);
    ctx.fillStyle = '#7f8fa3';
    ctx.fillText(`SCALE: ${(this.scale * 100).toFixed(0)}% | DPR: ${this.devicePixelRatio.toFixed(2)}`, 20, 50);

    ctx.restore();
  }
}
