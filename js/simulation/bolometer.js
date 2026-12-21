import { CONFIG } from '../core/config.js';

/**
 * Reusable industrial bolometer sensor assembly with radiant heat absorption,
 * delta-time thermal response, cooling, status classification, and detailed 2D rendering.
 */
export class Bolometer {
  constructor(options = {}) {
    this.id = options.id ?? 'BOL-01';
    this.x = options.x ?? 420;
    this.y = options.y ?? 360;
    this.baseOrientation = options.orientation ?? 0;
    this.orientation = this.baseOrientation; // radians; 0 points right (+X)
    this.aimOffset = options.aimOffset ?? 0;
    this.targetAimOffset = this.aimOffset;
    this.minAimOffset = options.minAimOffset ?? -Math.PI / 3;
    this.maxAimOffset = options.maxAimOffset ?? Math.PI / 3;
    this.aimSpeed = options.aimSpeed ?? 2.8; // rad/s
    this.fovArcRad = options.fovArcRad ?? CONFIG.sensors.spotlightArcRad;
    this.radius = options.radius ?? 22;

    this.ambientTempC = options.ambientTempC ?? CONFIG.thermal.ambientTempC;
    this.warningTempC = options.warningTempC ?? CONFIG.thermal.warningTempC;
    this.criticalTempC = options.criticalTempC ?? CONFIG.thermal.criticalTempC;
    this.temperature = options.temperature ?? this.ambientTempC;

    this.sensitivity = options.sensitivity ?? CONFIG.sensors.sensitivity;
    this.range = options.range ?? CONFIG.sensors.range;
    this.coolingRate = options.coolingRate ?? CONFIG.thermal.coolingRate;
    this.heatGainFactor = options.heatGainFactor ?? CONFIG.thermal.heatGainFactor;

    this.absorbedHeat = options.absorbedHeat ?? 0;
    this.thermalResponse = this._computeNormalizedResponse();
    this.cooldownThresholdC = options.cooldownThresholdC ?? this.warningTempC * 0.85;
    this.overheated = options.overheated ?? this.temperature >= this.criticalTempC;
    this.overloadDuration = 0;
    this._pulsePhase = options.pulsePhase ?? 0;
  }

  _computeNormalizedResponse() {
    const span = Math.max(1, this.criticalTempC - this.ambientTempC);
    return Math.max(0, Math.min(1, (this.temperature - this.ambientTempC) / span));
  }

  /**
   * Sets target aim offset relative to baseOrientation, clamped to [minAimOffset, maxAimOffset].
   */
  setTargetAim(offsetRad) {
    if (typeof offsetRad !== 'number' || !Number.isFinite(offsetRad)) return this.targetAimOffset;
    this.targetAimOffset = Math.max(this.minAimOffset, Math.min(this.maxAimOffset, offsetRad));
    return this.targetAimOffset;
  }

  /**
   * Aims the sensor smoothly toward world/logical coordinates (targetX, targetY).
   */
  aimAt(targetX, targetY) {
    const worldAngle = Math.atan2(targetY - this.y, targetX - this.x);
    let diff = worldAngle - this.baseOrientation;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    return this.setTargetAim(diff);
  }

  /**
   * Returns 0..1 directional alignment between the sensor's current orientation
   * and the vector toward (sourceX, sourceY).
   */
  getAlignmentFactor(sourceX, sourceY) {
    const targetAngle = Math.atan2(sourceY - this.y, sourceX - this.x);
    let diff = targetAngle - this.orientation;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    const cos = Math.cos(diff);
    return Math.max(0, cos);
  }

  /**
   * Returns effective sensitivity degraded by warning/overheated thermal states.
   */
  getEffectiveSensitivity() {
    if (this.overheated) return this.sensitivity * 0.25;
    if (this.temperature >= this.warningTempC) return this.sensitivity * 0.75;
    return this.sensitivity;
  }

  /**
   * Applies an immediate manual cooling vent drop (e.g. player interaction).
   */
  coolDown(deltaTempC = 15) {
    if (typeof deltaTempC !== 'number' || deltaTempC <= 0) return this.temperature;
    this.temperature = Math.max(this.ambientTempC, this.temperature - deltaTempC);
    if (this.overheated && this.temperature <= this.cooldownThresholdC) {
      this.overheated = false;
    }
    this.thermalResponse = this._computeNormalizedResponse();
    return this.temperature;
  }

  /**
   * Returns thermal status label based on warning/critical/overheated thresholds.
   */
  getStatus() {
    if (this.overheated) return 'OVERHEATED';
    if (this.temperature >= this.criticalTempC) return 'CRITICAL';
    if (this.temperature >= this.warningTempC) return 'WARNING';
    return 'NOMINAL';
  }

  /**
   * Returns a snapshot of the sensor's live thermal reading.
   */
  getReading() {
    return {
      id: this.id,
      temperature: this.temperature,
      absorbedHeat: this.absorbedHeat,
      thermalResponse: this.thermalResponse,
      overheated: this.overheated,
      effectiveSensitivity: this.getEffectiveSensitivity(),
      status: this.getStatus(),
    };
  }

  /**
   * Directly absorbs a heat flux value over deltaSeconds, scaled by sensitivity.
   */
  absorbHeat(heatFlux, deltaSeconds = 0.016) {
    if (typeof heatFlux !== 'number' || heatFlux <= 0) return 0;
    if (typeof deltaSeconds !== 'number' || deltaSeconds <= 0) return 0;

    const gainedFlux = heatFlux * this.sensitivity;
    this.absorbedHeat += gainedFlux;
    const tempDelta = gainedFlux * this.heatGainFactor * deltaSeconds * 60;
    const maxTemp = this.criticalTempC * 1.4;
    this.temperature = Math.min(maxTemp, this.temperature + tempDelta);
    this.thermalResponse = this._computeNormalizedResponse();
    return gainedFlux;
  }

  /**
   * Updates thermal response using delta time and an optional list of heat sources.
   * Each heat source is { x, y, intensity }.
   */
  update(deltaSeconds, heatSources = []) {
    if (typeof deltaSeconds !== 'number' || deltaSeconds <= 0) return;

    this._pulsePhase += deltaSeconds * 4;

    // Smoothly rotate aimOffset toward targetAimOffset (locked while overheated)
    if (!this.overheated) {
      const aimDiff = this.targetAimOffset - this.aimOffset;
      const maxAimStep = this.aimSpeed * deltaSeconds;
      if (Math.abs(aimDiff) <= maxAimStep) {
        this.aimOffset = this.targetAimOffset;
      } else {
        this.aimOffset += Math.sign(aimDiff) * maxAimStep;
      }
      this.orientation = this.baseOrientation + this.aimOffset;
    }

    let totalFlux = 0;

    for (const source of heatSources) {
      if (!source || typeof source.intensity !== 'number' || source.intensity <= 0) continue;
      const dx = source.x - this.x;
      const dy = source.y - this.y;
      const dist = Math.hypot(dx, dy);

      // Smooth inverse-distance attenuation within effective range
      const effectiveRange = source.range ?? this.range;
      if (dist <= effectiveRange * 1.6) {
        const attenuation = 1 / (1 + (dist / Math.max(1, effectiveRange * 0.55)) ** 2);
        const alignment = this.getAlignmentFactor(source.x, source.y);
        const directionalGain = 0.2 + 0.8 * alignment;
        totalFlux += source.intensity * attenuation * directionalGain;
      }
    }

    this.absorbedHeat = totalFlux * this.getEffectiveSensitivity();

    // Realistic thermal heating proportional to absorbed radiant flux
    const heating = this.absorbedHeat * this.heatGainFactor * 4.5 * deltaSeconds;
    // Newton-like cooling toward ambient temperature (boosted during emergency overheat cooldown)
    const coolingMultiplier = this.overheated ? 1.8 : 1.0;
    const cooling = ((this.temperature - this.ambientTempC) / Math.max(1, this.criticalTempC - this.ambientTempC))
      * this.coolingRate
      * coolingMultiplier
      * deltaSeconds;

    const maxTemp = this.criticalTempC * 1.4;
    this.temperature = Math.max(this.ambientTempC, Math.min(maxTemp, this.temperature + heating - cooling));

    if (this.temperature >= this.criticalTempC) {
      this.overheated = true;
      this.overloadDuration += deltaSeconds;
    } else if (this.overheated && this.temperature <= this.cooldownThresholdC) {
      this.overheated = false;
    }

    this.thermalResponse = this._computeNormalizedResponse();
  }

  /**
   * Renders the industrial bolometer assembly: mounting brackets, protective housing,
   * copper coils, radiant sensor head, status indicator lights, and live readout.
   */
  render(ctx) {
    const r = this.radius;
    const status = this.getStatus();
    const glow = this.thermalResponse;
    const pulse = 0.75 + 0.25 * Math.sin(this._pulsePhase);

    ctx.save();
    ctx.translate(this.x, this.y);

    // Oriented mechanical assembly
    ctx.save();
    ctx.rotate(this.orientation);

    // Mounting brackets (back plate + flanges)
    ctx.fillStyle = '#242e3b';
    ctx.strokeStyle = '#425166';
    ctx.lineWidth = 1.5;
    ctx.fillRect(-r * 1.45, -r * 0.95, r * 0.55, r * 1.9);
    ctx.strokeRect(-r * 1.45, -r * 0.95, r * 0.55, r * 1.9);

    // Mounting bolts
    ctx.fillStyle = '#b9c7d8';
    for (const by of [-r * 0.65, r * 0.65]) {
      ctx.beginPath();
      ctx.arc(-r * 1.18, by, 2.8, 0, Math.PI * 2);
      ctx.fill();
    }

    // Protective steel housing
    ctx.fillStyle = '#1b232e';
    ctx.strokeStyle = '#53657d';
    ctx.lineWidth = 2;
    ctx.fillRect(-r * 0.95, -r * 0.68, r * 1.55, r * 1.36);
    ctx.strokeRect(-r * 0.95, -r * 0.68, r * 1.55, r * 1.36);

    // Copper heat-sensing coils
    ctx.strokeStyle = '#c87f3b';
    ctx.lineWidth = 3.2;
    for (let i = 0; i < 4; i += 1) {
      const cx = -r * 0.68 + i * (r * 0.34);
      ctx.beginPath();
      ctx.moveTo(cx, -r * 0.74);
      ctx.lineTo(cx, r * 0.74);
      ctx.stroke();
    }

    // Copper highlight strip
    ctx.strokeStyle = '#e5a967';
    ctx.lineWidth = 1;
    for (let i = 0; i < 4; i += 1) {
      const cx = -r * 0.68 + i * (r * 0.34) - 1;
      ctx.beginPath();
      ctx.moveTo(cx, -r * 0.65);
      ctx.lineTo(cx, r * 0.65);
      ctx.stroke();
    }

    // Radiant sensor head lens
    const headX = r * 0.72;

    // Subtle directional aiming cone
    ctx.fillStyle = `rgba(240, 168, 48, ${(0.06 + glow * 0.1).toFixed(3)})`;
    ctx.beginPath();
    ctx.moveTo(headX, 0);
    ctx.arc(headX, 0, r * 3.2, -this.fovArcRad / 2, this.fovArcRad / 2);
    ctx.closePath();
    ctx.fill();

    if (glow > 0.05) {
      const grad = ctx.createRadialGradient(headX, 0, 2, headX, 0, r * (0.9 + glow * 0.9));
      grad.addColorStop(0, `rgba(255, 168, 52, ${(0.45 * glow * pulse).toFixed(3)})`);
      grad.addColorStop(1, 'rgba(255, 120, 24, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(headX, 0, r * (0.9 + glow * 0.9), 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.fillStyle = '#0f1620';
    ctx.strokeStyle =
      status === 'OVERHEATED' || status === 'CRITICAL'
        ? '#ef4444'
        : status === 'WARNING'
          ? '#f59e0b'
          : '#38bdf8';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.arc(headX, 0, r * 0.42, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Inner glowing core
    ctx.fillStyle =
      status === 'OVERHEATED' || status === 'CRITICAL'
        ? '#ef4444'
        : status === 'WARNING'
          ? '#f59e0b'
          : `rgba(240, 168, 48, ${(0.25 + glow * 0.75).toFixed(3)})`;
    ctx.beginPath();
    ctx.arc(headX, 0, r * 0.2, 0, Math.PI * 2);
    ctx.fill();

    // Indicator lights along top edge of housing
    const lightColor =
      status === 'OVERHEATED' || status === 'CRITICAL'
        ? '#ef4444'
        : status === 'WARNING'
          ? '#f59e0b'
          : '#22c55e';
    ctx.fillStyle = lightColor;
    ctx.beginPath();
    ctx.arc(-r * 0.35, -r * 0.5, 3, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = glow > 0.15 ? '#f0a830' : '#334155';
    ctx.beginPath();
    ctx.arc(r * 0.05, -r * 0.5, 3, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();

    // Non-rotating live temperature & reading badge
    this._renderReadout(ctx, r, status);

    ctx.restore();
  }

  _renderReadout(ctx, r, status) {
    const badgeY = r + 24;
    const width = 122;
    const height = 32;
    const borderColor =
      status === 'OVERHEATED' || status === 'CRITICAL'
        ? '#ef4444'
        : status === 'WARNING'
          ? '#f59e0b'
          : '#425166';

    ctx.fillStyle = 'rgba(11, 16, 23, 0.88)';
    ctx.fillRect(-width / 2, badgeY - 12, width, height);
    ctx.strokeStyle = borderColor;
    ctx.lineWidth = 1;
    ctx.strokeRect(-width / 2, badgeY - 12, width, height);

    ctx.font = '10px ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#d7e0ea';
    ctx.fillText(`${this.id}  ${this.temperature.toFixed(1)}°C`, 0, badgeY + 1);

    ctx.fillStyle =
      status === 'OVERHEATED' || status === 'CRITICAL'
        ? '#fca5a5'
        : status === 'WARNING'
          ? '#fcd34d'
          : '#7dd3fc';
    const pct = Math.round(this.thermalResponse * 100);
    ctx.fillText(`${status} | ${pct}%`, 0, badgeY + 14);
  }
}
