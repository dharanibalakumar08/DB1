/**
 * Level 3: Thermal Detection
 * 4 hidden heat sources at varied distances and intensities; requires active spotlight
 * illumination and bolometer alignment to discover all 4 and lock thermal signals.
 */
export const LEVEL_03 = Object.freeze({
  number: 3,
  name: 'Thermal Detection',
  description: 'Use the spotlight and bolometer aiming to discover all 4 hidden heat sources and lock 1 thermal signal.',
  timeLimit: 95,
  maxOverheatSeconds: 7,
  strictOverheat: false,
  flywheel: {
    initialVelocity: 1.8,
    maxRpm: 2800,
    safeRpm: 1800,
    maxBackspinTorque: 820,
    inertia: 12.5,
  },
  bolometers: [
    { initialTempC: 24, sensitivity: 1.05, coolingRate: 6.5, heatGainFactor: 0.045 },
    { initialTempC: 24, sensitivity: 0.95, coolingRate: 6.5, heatGainFactor: 0.045 },
  ],
  spotlight: {
    autoSweep: false,
    range: 640,
    initialAngle: Math.PI / 2,
  },
  heatSources: [
    { id: 'L3-HS1', x: 430, y: 215, intensity: 34, range: 230 },
    { id: 'L3-HS2', x: 850, y: 225, intensity: 32, range: 230 },
    { id: 'L3-HS3', x: 455, y: 495, intensity: 38, range: 240 },
    { id: 'L3-HS4', x: 830, y: 485, intensity: 36, range: 240 },
  ],
  objectives: {
    discoverHeatSources: 4,
    requireLockedSignal: 1,
  },
});
