/**
 * Computes instantaneous flywheel-coil electrical output (kW) from RPM and torque.
 * P(kW) = (|torque (N*m)| * |angularVelocity (rad/s)| * efficiency) / 1000
 */
export function computeCoilOutputKw({
  rpm = 0,
  torque = 0,
  efficiency = 0.88,
  maxOutputKw = 250,
} = {}) {
  const omega = Math.abs((rpm * Math.PI * 2) / 60);
  const absTorque = Math.abs(torque);
  if (omega < 0.01 || absTorque < 0.01) return 0;

  const rawKw = (absTorque * omega * efficiency) / 1000;
  return Math.max(0, Math.min(maxOutputKw, rawKw));
}

/**
 * Tracks flywheel-coil power generation, peak output, cumulative energy, and load status.
 */
export class CoilOutputSystem {
  constructor(options = {}) {
    this.maxOutputKw = options.maxOutputKw ?? 250;
    this.efficiency = options.efficiency ?? 0.88;
    this.overloadThreshold = options.overloadThreshold ?? 0.85;
    this.outputKw = 0;
    this.peakOutputKw = 0;
    this.totalEnergyKwh = 0;
  }

  getLoadRatio() {
    if (this.maxOutputKw <= 0) return 0;
    return Math.max(0, Math.min(1, this.outputKw / this.maxOutputKw));
  }

  getStatus() {
    if (this.outputKw < 0.05) return 'IDLE';
    if (this.getLoadRatio() >= this.overloadThreshold) return 'OVERLOAD';
    return 'GENERATING';
  }

  reset() {
    this.outputKw = 0;
    this.peakOutputKw = 0;
    this.totalEnergyKwh = 0;
  }

  update(deltaSeconds, { rpm = 0, torque = 0 } = {}) {
    if (typeof deltaSeconds !== 'number' || deltaSeconds <= 0) return this.getReading();

    this.outputKw = computeCoilOutputKw({
      rpm,
      torque,
      efficiency: this.efficiency,
      maxOutputKw: this.maxOutputKw,
    });

    if (this.outputKw > this.peakOutputKw) {
      this.peakOutputKw = this.outputKw;
    }

    // Integrate energy in kWh (deltaSeconds / 3600)
    this.totalEnergyKwh += this.outputKw * (deltaSeconds / 3600);
    return this.getReading();
  }

  getReading() {
    return {
      outputKw: this.outputKw,
      peakOutputKw: this.peakOutputKw,
      totalEnergyKwh: this.totalEnergyKwh,
      loadRatio: this.getLoadRatio(),
      status: this.getStatus(),
    };
  }
}
