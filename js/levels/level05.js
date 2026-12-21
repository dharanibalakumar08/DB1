/**
 * Level 5: Final Turbine Chamber
 * Combines all mechanics: 5 hidden heat sources, high torque, strict thermal limits,
 * coil energy target, and locked thermal signal under a tight timer.
 */
export const LEVEL_05 = Object.freeze({
  number: 5,
  name: 'Final Turbine Chamber',
  description: 'Generate 0.018 kWh, discover all 5 heat sources, and lock 2 thermal signals before meltdown.',
  timeLimit: 85,
  maxOverheatSeconds: 4.5,
  strictOverheat: true,
  flywheel: {
    initialVelocity: 3.5,
    maxRpm: 3600,
    safeRpm: 2200,
    maxBackspinTorque: 1050,
    inertia: 15.0,
  },
  bolometers: [
    { initialTempC: 38, sensitivity: 1.2, coolingRate: 5.0, heatGainFactor: 0.06 },
    { initialTempC: 38, sensitivity: 1.15, coolingRate: 5.0, heatGainFactor: 0.06 },
  ],
  spotlight: {
    autoSweep: false,
    range: 620,
    initialAngle: Math.PI / 2,
  },
  heatSources: [
    { id: 'L5-HS1', x: 430, y: 235, intensity: 48, range: 300 },
    { id: 'L5-HS2', x: 850, y: 235, intensity: 46, range: 300 },
    { id: 'L5-HS3', x: 445, y: 485, intensity: 50, range: 300 },
    { id: 'L5-HS4', x: 835, y: 485, intensity: 48, range: 300 },
    { id: 'L5-HS5', x: 640, y: 185, intensity: 54, range: 310 },
  ],
  objectives: {
    targetEnergyKwh: 0.018,
    discoverHeatSources: 5,
    requireLockedSignal: 2,
  },
});
