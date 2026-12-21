import { CONFIG } from '../core/config.js';

/**
 * Reusable rotating industrial spotlight cone with optional auto-sweep
 * and smooth player-controlled aiming.
 */
export class RotatingSpotlight {
  constructor(options = {}) {
    this.x = options.x ?? CONFIG.display.logicalWidth / 2;
    this.y = options.y ?? 58;
    this.range = options.range ?? 620;
    this.arcRad = options.arcRad ?? CONFIG.sensors.spotlightArcRad;
    this.sweepSpeed = options.sweepSpeed ?? CONFIG.sensors.spotlightSweepSpeed;
    this.angle = options.angle ?? Math.PI / 2; // straight down by default
    this.targetAngle = this.angle;
    this.minAngle = options.minAngle ?? Math.PI * 0.2;
    this.maxAngle = options.maxAngle ?? Math.PI * 0.8;
    this.autoSweep = options.autoSweep ?? false;
    this._sweepDir = 1;
    this.color = options.color ?? 'rgba(255, 224, 150, 0.22)';
  }

  setAngle(rad) {
    if (typeof rad !== 'number' || !Number.isFinite(rad)) return this.targetAngle;
    this.targetAngle = Math.max(this.minAngle, Math.min(this.maxAngle, rad));
    return this.targetAngle;
  }

  aimAt(targetX, targetY) {
    const angle = Math.atan2(targetY - this.y, targetX - this.x);
    return this.setAngle(angle);
  }

  toggleAutoSweep(forceState) {
    this.autoSweep = typeof forceState === 'boolean' ? forceState : !this.autoSweep;
    return this.autoSweep;
  }

  isPointIlluminated(px, py) {
    const dx = px - this.x;
    const dy = py - this.y;
    const dist = Math.hypot(dx, dy);
    if (dist > this.range) return false;
    const pointAngle = Math.atan2(dy, dx);
    let diff = pointAngle - this.angle;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    return Math.abs(diff) <= this.arcRad / 2;
  }

  update(deltaSeconds) {
    if (typeof deltaSeconds !== 'number' || deltaSeconds <= 0) return;

    if (this.autoSweep) {
      this.angle += this._sweepDir * this.sweepSpeed * deltaSeconds;
      if (this.angle >= this.maxAngle) {
        this.angle = this.maxAngle;
        this._sweepDir = -1;
      } else if (this.angle <= this.minAngle) {
        this.angle = this.minAngle;
        this._sweepDir = 1;
      }
      this.targetAngle = this.angle;
      return;
    }

    const diff = this.targetAngle - this.angle;
    const maxStep = Math.max(1.8, this.sweepSpeed * 3) * deltaSeconds;
    if (Math.abs(diff) <= maxStep) {
      this.angle = this.targetAngle;
    } else {
      this.angle += Math.sign(diff) * maxStep;
    }
  }

  render(ctx) {
    const halfArc = this.arcRad / 2;
    ctx.save();
    ctx.translate(this.x, this.y);

    // Volumetric illumination cone
    const grad = ctx.createRadialGradient(0, 0, 12, 0, 0, this.range);
    grad.addColorStop(0, 'rgba(255, 232, 168, 0.32)');
    grad.addColorStop(0.55, this.color);
    grad.addColorStop(1, 'rgba(255, 224, 150, 0)');

    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.arc(0, 0, this.range, this.angle - halfArc, this.angle + halfArc);
    ctx.closePath();
    ctx.fill();

    // Spotlight fixture housing
    ctx.fillStyle = '#263140';
    ctx.strokeStyle = '#53657d';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, 14, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Lamp lens
    ctx.save();
    ctx.rotate(this.angle);
    ctx.fillStyle = '#fde68a';
    ctx.fillRect(8, -6, 6, 12);
    ctx.restore();

    ctx.restore();
  }
}
