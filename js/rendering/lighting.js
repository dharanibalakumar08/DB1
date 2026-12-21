import { CONFIG } from '../core/config.js';

/**
 * Renders genuine underground darkness using a reusable offscreen canvas mask
 * and destination-out spotlight cone compositing, plus subtle atmospheric dust particles.
 */
export class UndergroundLighting {
  constructor(options = {}) {
    this.width = options.width ?? CONFIG.display.logicalWidth;
    this.height = options.height ?? CONFIG.display.logicalHeight;
    this.darknessAlpha = options.darknessAlpha ?? 0.9;
    this.reducedEffects = false;

    this._maskCanvas = typeof document !== 'undefined' ? document.createElement('canvas') : null;
    if (this._maskCanvas) {
      this._maskCanvas.width = this.width;
      this._maskCanvas.height = this.height;
      this._maskCtx = this._maskCanvas.getContext('2d');
    } else {
      this._maskCtx = null;
    }

    // Pre-allocated dust motes (zero per-frame allocations)
    this._dust = Array.from({ length: 28 }, (_, i) => ({
      x: ((i * 197) % this.width),
      y: ((i * 131) % (this.height - 80)) + 40,
      vx: ((i % 5) - 2) * 5,
      vy: 6 + (i % 4) * 3,
      r: 1.1 + (i % 3) * 0.6,
    }));
  }

  setDarknessForLevel(levelNumber = 1) {
    const map = { 1: 0.85, 2: 0.89, 3: 0.93, 4: 0.95, 5: 0.97 };
    this.darknessAlpha = map[levelNumber] ?? 0.9;
  }

  update(deltaSeconds) {
    if (typeof deltaSeconds !== 'number' || deltaSeconds <= 0) return;
    for (let i = 0; i < this._dust.length; i += 1) {
      const p = this._dust[i];
      p.x += p.vx * deltaSeconds;
      p.y += p.vy * deltaSeconds;
      if (p.x < 0) p.x = this.width;
      if (p.x > this.width) p.x = 0;
      if (p.y > this.height - 40) p.y = 44;
    }
  }

  render(ctx, spotlight, bolometers = []) {
    if (!this._maskCtx || !this._maskCanvas) return;

    const mctx = this._maskCtx;
    mctx.save();
    mctx.globalCompositeOperation = 'source-over';
    mctx.clearRect(0, 0, this.width, this.height);

    // Fill underground chamber darkness
    mctx.fillStyle = `rgba(3, 5, 9, ${this.darknessAlpha})`;
    mctx.fillRect(0, 0, this.width, this.height);

    // Cut out illuminated spotlight cone with soft radial falloff
    mctx.globalCompositeOperation = 'destination-out';

    if (spotlight) {
      const halfArc = spotlight.arcRad / 2;
      const softArc = halfArc * 1.18;

      const coneGrad = mctx.createRadialGradient(
        spotlight.x,
        spotlight.y,
        14,
        spotlight.x,
        spotlight.y,
        spotlight.range
      );
      coneGrad.addColorStop(0, 'rgba(0, 0, 0, 1)');
      coneGrad.addColorStop(0.65, 'rgba(0, 0, 0, 0.92)');
      coneGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');

      mctx.fillStyle = coneGrad;
      mctx.beginPath();
      mctx.moveTo(spotlight.x, spotlight.y);
      mctx.arc(spotlight.x, spotlight.y, spotlight.range, spotlight.angle - softArc, spotlight.angle + softArc);
      mctx.closePath();
      mctx.fill();

      // Subtle lamp fixture glow
      const lampGrad = mctx.createRadialGradient(spotlight.x, spotlight.y, 4, spotlight.x, spotlight.y, 65);
      lampGrad.addColorStop(0, 'rgba(0, 0, 0, 0.85)');
      lampGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
      mctx.fillStyle = lampGrad;
      mctx.beginPath();
      mctx.arc(spotlight.x, spotlight.y, 65, 0, Math.PI * 2);
      mctx.fill();
    }

    // Small faint orientation halo around each bolometer sensor head
    for (const bol of bolometers) {
      const halo = mctx.createRadialGradient(bol.x, bol.y, 4, bol.x, bol.y, 58);
      halo.addColorStop(0, 'rgba(0, 0, 0, 0.55)');
      halo.addColorStop(1, 'rgba(0, 0, 0, 0)');
      mctx.fillStyle = halo;
      mctx.beginPath();
      mctx.arc(bol.x, bol.y, 58, 0, Math.PI * 2);
      mctx.fill();
    }

    mctx.restore();

    // Composite darkness mask over the scene
    ctx.drawImage(this._maskCanvas, 0, 0);

    // Subtle atmospheric dust motes visible only inside the spotlight beam
    if (spotlight && !this.reducedEffects) {
      ctx.save();
      ctx.fillStyle = 'rgba(255, 236, 185, 0.32)';
      for (let i = 0; i < this._dust.length; i += 1) {
        const p = this._dust[i];
        if (spotlight.isPointIlluminated(p.x, p.y)) {
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.restore();
    }
  }
}
