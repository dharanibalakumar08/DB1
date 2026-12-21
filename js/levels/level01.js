/**
 * Level 1: Introductory Turbine Chamber
 * Gentle spin-up, low thermal risk, and 2 nearby hidden heat sources to teach core controls.
 */
export const LEVEL_01 = Object.freeze({
  number: 1,
  name: 'Introductory Turbine Chamber',
  description: 'Spin up FW-MAIN to 300 RPM and locate both hidden heat sources.',
  timeLimit: 120,
  maxOverheatSeconds: 10,
  strictOverheat: false,
  flywheel: {
    initialVelocity: 1.2,
    maxRpm: 2400,
    safeRpm: 1800,
    maxBackspinTorque: 650,
    inertia: 12.0,
  },
  bolometers: [
    { initialTempC: 22, sensitivity: 1.1, coolingRate: 7.5, heatGainFactor: 0.035 },
    { initialTempC: 22, sensitivity: 1.0, coolingRate: 7.5, heatGainFactor: 0.035 },
  ],
  spotlight: {
    autoSweep: false,
    range: 640,
    initialAngle: Math.PI / 2,
  },
  heatSources: [
    { id: 'L1-HS1', x: 465, y: 270, intensity: 36, range: 260 },
    { id: 'L1-HS2', x: 815, y: 270, intensity: 34, range: 260 },
  ],
  objectives: {
    targetRpm: 300,
    discoverHeatSources: 2,
  },
});
