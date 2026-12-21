/**
 * Computes raw normalized thermal signal (0..1) from heat source intensity,
 * distance attenuation, sensor alignment, effective sensitivity, and optional spotlight bonus.
 */
export function computeThermalSignal({
  source,
  sensor,
  alignment = 1,
  spotlightBonus = 0,
} = {}) {
  if (!source || !sensor || typeof source.intensity !== 'number' || source.intensity <= 0) {
    return 0;
  }

  const dist = Math.hypot(source.x - sensor.x, source.y - sensor.y);
  const range = source.range ?? sensor.range ?? 260;
  if (dist > range * 1.6) return 0;

  const attenuation = 1 / (1 + (dist / Math.max(1, range * 0.55)) ** 2);
  const aligned = Math.max(0.1, Math.min(1, alignment));
  const sens = typeof sensor.getEffectiveSensitivity === 'function'
    ? sensor.getEffectiveSensitivity()
    : (sensor.sensitivity ?? 1);

  const raw = (source.intensity / 45) * attenuation * aligned * sens + spotlightBonus;
  return Math.max(0, Math.min(1, raw));
}

/**
 * Processes thermal signals across bolometers and heat sources with exponential smoothing,
 * detection thresholds, and lock-on classification.
 */
export class ThermalSignalProcessor {
  constructor(options = {}) {
    this.detectionThreshold = options.detectionThreshold ?? 0.25;
    this.lockThreshold = options.lockThreshold ?? 0.5;
    this.smoothingRate = options.smoothingRate ?? 6.0;
    this.filteredSignal = 0;
    this.peakSignal = 0;
    this.detectedCount = 0;
    this.lockedCount = 0;
    this.lockedSourceIds = new Set();
  }

  reset() {
    this.filteredSignal = 0;
    this.peakSignal = 0;
    this.detectedCount = 0;
    this.lockedCount = 0;
    this.lockedSourceIds.clear();
  }

  getQualityLabel(signal = this.filteredSignal) {
    if (signal >= this.lockThreshold) return 'LOCKED';
    if (signal >= this.detectionThreshold) return 'DETECTED';
    return 'SCANNING';
  }

  process(deltaSeconds, sensors = [], sources = [], spotlight = null) {
    let highestRaw = 0;
    let detectedCount = 0;
    let lockedCount = 0;
    const perSource = [];

    for (const source of sources) {
      let bestSignal = 0;
      for (const sensor of sensors) {
        const alignment =
          typeof sensor.getAlignmentFactor === 'function'
            ? sensor.getAlignmentFactor(source.x, source.y)
            : 1;
        const isIlluminated =
          !spotlight ||
          typeof spotlight.isPointIlluminated !== 'function' ||
          spotlight.isPointIlluminated(source.x, source.y);
        const spotlightBonus = spotlight && isIlluminated ? 0.16 : 0;
        let sig = computeThermalSignal({ source, sensor, alignment, spotlightBonus });
        // Unlit hidden heat sources outside the spotlight cone are heavily attenuated
        if (spotlight && !isIlluminated) {
          sig *= 0.3;
        }
        if (sig > bestSignal) bestSignal = sig;
      }

      if (typeof source.updateDetection === 'function') {
        source.updateDetection(bestSignal, this.detectionThreshold);
      }

      if (bestSignal >= this.detectionThreshold || source.discovered) detectedCount += 1;
      if (bestSignal >= this.lockThreshold) {
        lockedCount += 1;
        if (source.id) this.lockedSourceIds.add(source.id);
      }
      if (bestSignal > highestRaw) highestRaw = bestSignal;

      perSource.push({
        id: source.id ?? 'SRC',
        signal: bestSignal,
        detected: bestSignal >= this.detectionThreshold || Boolean(source.discovered),
        locked: bestSignal >= this.lockThreshold,
      });
    }

    const alpha = deltaSeconds > 0 ? Math.min(1, this.smoothingRate * deltaSeconds) : 1;
    this.filteredSignal += (highestRaw - this.filteredSignal) * alpha;
    if (this.filteredSignal > this.peakSignal) this.peakSignal = this.filteredSignal;
    this.detectedCount = detectedCount;
    this.lockedCount = Math.max(lockedCount, this.lockedSourceIds.size);

    return {
      rawSignal: highestRaw,
      filteredSignal: this.filteredSignal,
      peakSignal: this.peakSignal,
      detectedCount,
      lockedCount: this.lockedCount,
      quality: this.getQualityLabel(this.filteredSignal),
      sources: perSource,
    };
  }
}
