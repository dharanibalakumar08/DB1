/**
 * Represents a hidden industrial heat source inside the turbine chamber.
 * Revealed when detected by a bolometer sensor or illuminated by the spotlight.
 */
export class HiddenHeatSource {
  constructor(options = {}) {
    this.id = options.id ?? 'HS-01';
    this.x = options.x ?? 640;
    this.y = options.y ?? 360;
    this.intensity = options.intensity ?? 30;
    this.range = options.range ?? 240;
    this.radius = options.radius ?? 18;
    this.discovered = options.discovered ?? false;
    this.detectionStrength = 0; // 0..1
  }

  /**
   * Computes thermal signal strength received by a bolometer at (sx, sy) with optional alignment factor (0..1).
   */
  computeSignal(sx, sy, alignment = 1) {
    const dist = Math.hypot(this.x - sx, this.y - sy);
    if (dist > this.range * 1.6) return 0;
    const attenuation = 1 / (1 + (dist / Math.max(1, this.range * 0.55)) ** 2);
    const aligned = Math.max(0.15, Math.min(1, alignment));
    return Math.min(1, (this.intensity / 45) * attenuation * aligned);
  }

  updateDetection(signal, threshold = 0.25) {
    this.detectionStrength = Math.max(0, Math.min(1, signal));
    if (this.detectionStrength >= threshold) {
      this.discovered = true;
    }
    return this.discovered;
  }

  toHeatSource() {
    return {
      id: this.id,
      x: this.x,
      y: this.y,
      intensity: this.intensity,
      range: this.range,
    };
  }

  render(ctx) {
    if (!this.discovered && this.detectionStrength < 0.08) return;

    const alpha = this.discovered ? Math.max(0.45, this.detectionStrength) : this.detectionStrength * 0.7;
    ctx.save();
    ctx.translate(this.x, this.y);

    const grad = ctx.createRadialGradient(0, 0, 2, 0, 0, this.radius * 2.2);
    grad.addColorStop(0, `rgba(239, 68, 68, ${(0.75 * alpha).toFixed(3)})`);
    grad.addColorStop(0.55, `rgba(240, 168, 48, ${(0.35 * alpha).toFixed(3)})`);
    grad.addColorStop(1, 'rgba(240, 168, 48, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(0, 0, this.radius * 2.2, 0, Math.PI * 2);
    ctx.fill();

    if (this.discovered) {
      ctx.strokeStyle = '#ef4444';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(0, 0, this.radius * 0.75, 0, Math.PI * 2);
      ctx.stroke();

      ctx.font = '10px ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#fca5a5';
      ctx.fillText(`${this.id} (${Math.round(this.intensity)}W)`, 0, -this.radius - 4);
    }

    ctx.restore();
  }
}

/**
 * Creates a default set of independent hidden heat sources inside the chamber.
 */
export function createDefaultHeatSources() {
  return [
    new HiddenHeatSource({ id: 'HS-01', x: 470, y: 245, intensity: 34, range: 240 }),
    new HiddenHeatSource({ id: 'HS-02', x: 810, y: 265, intensity: 28, range: 220 }),
    new HiddenHeatSource({ id: 'HS-03', x: 520, y: 475, intensity: 42, range: 260 }),
  ];
}
