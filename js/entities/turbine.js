import { CONFIG } from '../core/config.js';
import {
  clampTorque,
  computeBackspinTorque,
  computeNetTorque,
  computeAngularAcceleration,
} from '../simulation/physics.js';

/**
 * Reusable industrial bronze-and-steel turbine flywheel entity
 * with smooth delta-time rotation, acceleration, deceleration, and indicators.
 */
export class Flywheel {
  constructor(options = {}) {
    this.id = options.id ?? 'FW-01';
    this.x = options.x ?? CONFIG.display.logicalWidth / 2;
    this.y = options.y ?? CONFIG.display.logicalHeight / 2;
    this.radius = options.radius ?? 148;
    this.spokes = options.spokes ?? 6;
    this.angle = options.angle ?? 0;
    this.angularVelocity = options.angularVelocity ?? 0; // rad/s (+ clockwise, - counterclockwise)
    this.targetVelocity = options.targetVelocity ?? this.angularVelocity;
    this.accelerationRate = options.accelerationRate ?? 3.5; // rad/s^2
    this.decelerationRate = options.decelerationRate ?? 2.5; // rad/s^2
    this.minRpm = options.minRpm ?? CONFIG.flywheel.minRpm;
    this.maxRpm = options.maxRpm ?? CONFIG.flywheel.maxRpm;
    this.safeRpm = options.safeRpm ?? CONFIG.flywheel.safeRpm;
    this.maxAngularVelocity = options.maxAngularVelocity ?? (this.maxRpm * Math.PI * 2) / 60;
    this.inertia = options.inertia ?? CONFIG.flywheel.inertia;
    this.friction = options.friction ?? CONFIG.flywheel.friction;
    this.maxBackspinTorque = options.maxBackspinTorque ?? CONFIG.flywheel.maxBackspinTorque;
    this.appliedTorque = 0;
    this.backspinTorque = 0;
    this.netTorque = 0;
    this.spikeInterval = options.spikeInterval ?? 9; // seconds between hydrodynamic spikes
    this.spikeMagnitude = options.spikeMagnitude ?? 0; // N*m (configured per level)
    this.spikeDuration = options.spikeDuration ?? 1.2;
    this._spikeTimer = 0;
    this._activeSpikeRemaining = 0;
    this.activeSpikeTorque = 0;
    this.rimColor = options.rimColor ?? '#8c6239';
    this.rimHighlight = options.rimHighlight ?? '#c48f52';
    this.steelColor = options.steelColor ?? '#3b4a5e';
    this.hubColor = options.hubColor ?? '#263140';
  }

  getRpm() {
    return (this.angularVelocity * 60) / (Math.PI * 2);
  }

  getAbsRpm() {
    return Math.abs(this.getRpm());
  }

  getSpeedStatus() {
    const absRpm = this.getAbsRpm();
    if (absRpm < 0.1) return 'STOPPED';
    if (absRpm >= this.maxRpm * 0.9) return 'CRITICAL';
    if (absRpm >= this.safeRpm) return 'HIGH';
    return 'SAFE';
  }

  setTargetRpm(rpm) {
    const clampedRpm = Math.max(-this.maxRpm, Math.min(this.maxRpm, rpm));
    this.setTargetVelocity((clampedRpm * Math.PI * 2) / 60);
  }

  /**
   * Applies an external torque impulse (clamped to [-maxBackspinTorque, maxBackspinTorque])
   * and updates the flywheel's target velocity via inertia.
   */
  applyTorque(torque, deltaSeconds = 0.016) {
    const clamped = clampTorque(torque, this.maxBackspinTorque);
    this.appliedTorque = clamped;
    const accel = computeAngularAcceleration(clamped, this.inertia);
    this.setTargetVelocity(this.targetVelocity + accel * deltaSeconds);
    return clamped;
  }

  getTorqueReading() {
    return {
      appliedTorque: this.appliedTorque,
      backspinTorque: this.backspinTorque,
      netTorque: this.netTorque,
      activeSpikeTorque: this.activeSpikeTorque,
      spikeActive: this._activeSpikeRemaining > 0,
    };
  }

  getDirection() {
    if (Math.abs(this.angularVelocity) < 0.01) return 'STOPPED';
    return this.angularVelocity > 0 ? 'CW' : 'CCW';
  }

  setTargetVelocity(radPerSec) {
    const max = this.maxAngularVelocity;
    this.targetVelocity = Math.max(-max, Math.min(max, radPerSec));
  }

  accelerate(amount) {
    this.setTargetVelocity(this.targetVelocity + amount);
  }

  decelerate(amount) {
    if (this.targetVelocity > 0) {
      this.setTargetVelocity(Math.max(0, this.targetVelocity - Math.abs(amount)));
    } else if (this.targetVelocity < 0) {
      this.setTargetVelocity(Math.min(0, this.targetVelocity + Math.abs(amount)));
    }
  }

  stop() {
    this.targetVelocity = 0;
  }

  update(deltaSeconds) {
    if (typeof deltaSeconds !== 'number' || deltaSeconds <= 0) return;

    const diff = this.targetVelocity - this.angularVelocity;
    const isSlowing = Math.abs(this.targetVelocity) < Math.abs(this.angularVelocity);
    const rate = isSlowing ? this.decelerationRate : this.accelerationRate;
    const maxStep = rate * deltaSeconds;

    if (Math.abs(diff) <= maxStep) {
      this.angularVelocity = this.targetVelocity;
    } else {
      this.angularVelocity += Math.sign(diff) * maxStep;
    }

    // Enforce configured RPM safety limits strictly
    this.angularVelocity = Math.max(
      -this.maxAngularVelocity,
      Math.min(this.maxAngularVelocity, this.angularVelocity)
    );

    // Hydrodynamic backspin torque spikes when spinning under load
    this.activeSpikeTorque = 0;
    if (this.spikeMagnitude > 0 && Math.abs(this.angularVelocity) > 2.0) {
      if (this._activeSpikeRemaining <= 0) {
        this._spikeTimer += deltaSeconds;
        if (this._spikeTimer >= this.spikeInterval) {
          this._spikeTimer = 0;
          this._activeSpikeRemaining = this.spikeDuration;
        }
      }
      if (this._activeSpikeRemaining > 0) {
        this._activeSpikeRemaining = Math.max(0, this._activeSpikeRemaining - deltaSeconds);
        this.activeSpikeTorque = -Math.sign(this.angularVelocity) * this.spikeMagnitude;
        const spikeAccel = computeAngularAcceleration(this.activeSpikeTorque, this.inertia);
        this.angularVelocity += spikeAccel * deltaSeconds * 0.45;
        this.targetVelocity += spikeAccel * deltaSeconds * 0.25;
      }
    }

    // Update live backspin and net torque telemetry
    this.backspinTorque =
      computeBackspinTorque(
        this.angularVelocity,
        this.maxBackspinTorque,
        this.maxAngularVelocity
      ) + this.activeSpikeTorque;
    this.netTorque = computeNetTorque({
      appliedTorque: this.appliedTorque,
      backspinTorque: this.backspinTorque,
      angularVelocity: this.angularVelocity,
      friction: this.friction,
    });
    // Decay momentary applied torque smoothly between frames
    this.appliedTorque *= Math.max(0, 1 - deltaSeconds * 6);

    this.angle += this.angularVelocity * deltaSeconds;
    // Keep angle bounded within [-2PI, 2PI] to avoid float drift
    const twoPi = Math.PI * 2;
    if (Math.abs(this.angle) >= twoPi) {
      this.angle %= twoPi;
    }
  }

  render(ctx) {
    const r = this.radius;
    ctx.save();
    ctx.translate(this.x, this.y);

    // Subtle drop shadow behind wheel
    ctx.fillStyle = 'rgba(0, 0, 0, 0.42)';
    ctx.beginPath();
    ctx.arc(6, 8, r + 6, 0, Math.PI * 2);
    ctx.fill();

    // Rotating wheel assembly
    ctx.save();
    ctx.rotate(this.angle);

    // Steel outer rim ring
    ctx.strokeStyle = this.steelColor;
    ctx.lineWidth = r * 0.14;
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.91, 0, Math.PI * 2);
    ctx.stroke();

    // Bronze inner rim band
    ctx.strokeStyle = this.rimColor;
    ctx.lineWidth = r * 0.08;
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.82, 0, Math.PI * 2);
    ctx.stroke();

    // Specular rim highlight
    ctx.strokeStyle = this.rimHighlight;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.98, 0, Math.PI * 2);
    ctx.stroke();

    // Heavy industrial spokes
    for (let i = 0; i < this.spokes; i += 1) {
      const a = (i / this.spokes) * Math.PI * 2;
      ctx.save();
      ctx.rotate(a);
      ctx.fillStyle = this.steelColor;
      ctx.fillRect(-r * 0.055, -r * 0.82, r * 0.11, r * 0.62);
      ctx.fillStyle = this.rimHighlight;
      ctx.fillRect(-r * 0.02, -r * 0.78, r * 0.04, r * 0.54);
      ctx.restore();
    }

    // Perimeter flange bolts
    const boltCount = this.spokes * 2;
    for (let i = 0; i < boltCount; i += 1) {
      const a = (i / boltCount) * Math.PI * 2;
      const bx = Math.cos(a) * (r * 0.91);
      const by = Math.sin(a) * (r * 0.91);
      ctx.fillStyle = '#c9d5e3';
      ctx.beginPath();
      ctx.arc(bx, by, Math.max(2.5, r * 0.024), 0, Math.PI * 2);
      ctx.fill();
    }

    // Central hub
    ctx.fillStyle = this.hubColor;
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.24, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = this.rimHighlight;
    ctx.lineWidth = 3;
    ctx.stroke();

    // Hub keyway notch (makes rotation direction unmistakably visible)
    ctx.fillStyle = '#f0a830';
    ctx.fillRect(-r * 0.03, -r * 0.22, r * 0.06, r * 0.11);

    // Center cap bolt
    ctx.fillStyle = this.rimColor;
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.08, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();

    // Non-rotating direction & speed readout badge below flywheel
    this._renderIndicator(ctx, r);

    ctx.restore();
  }

  _renderIndicator(ctx, r) {
    const dir = this.getDirection();
    const speed = Math.abs(this.getRpm()).toFixed(0);
    const arrow = dir === 'CW' ? '↻' : dir === 'CCW' ? '↺' : '•';

    const badgeY = r + 26;
    ctx.fillStyle = 'rgba(13, 18, 25, 0.85)';
    ctx.fillRect(-62, badgeY - 13, 124, 22);
    ctx.strokeStyle = dir === 'STOPPED' ? '#425166' : '#f0a830';
    ctx.lineWidth = 1;
    ctx.strokeRect(-62, badgeY - 13, 124, 22);

    ctx.font = '11px ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace';
    ctx.textAlign = 'center';
    ctx.fillStyle = dir === 'STOPPED' ? '#8ea0b5' : '#f0a830';
    ctx.fillText(`${this.id} ${arrow} ${speed} RPM`, 0, badgeY + 2);
  }
}
