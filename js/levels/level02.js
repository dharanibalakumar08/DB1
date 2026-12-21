/**
 * Level 2: Flywheel Challenge
 * Focuses on precision RPM control and steady coil energy generation within a target speed band.
 */
export const LEVEL_02 = Object.freeze({
  number: 2,
  name: 'Flywheel Challenge',
  description: 'Hold FW-MAIN between 600 and 1200 RPM for 5s and generate 0.005 kWh of coil energy.',
  timeLimit: 105,
  maxOverheatSeconds: 8,
  strictOverheat: false,
  flywheel: {
    initialVelocity: 2.2,
    maxRpm: 2600,
    safeRpm: 1600,
    maxBackspinTorque: 780,
    inertia: 13.5,
  },
  bolometers: [
    { initialTempC: 24, sensitivity: 1.0, coolingRate: 6.8, heatGainFactor: 0.042 },
    { initialTempC: 24, sensitivity: 0.95, coolingRate: 6.8, heatGainFactor: 0.042 },
  ],
  spotlight: {
    autoSweep: false,
    range: 600,
    initialAngle: Math.PI / 2,
  },
  heatSources: [
    { id: 'L2-HS1', x: 480, y: 240, intensity: 32, range: 240 },
    { id: 'L2-HS2', x: 800, y: 460, intensity: 35, range: 240 },
  ],
  objectives: {
    rpmBand: { min: 600, max: 1200, holdSeconds: 5 },
    targetEnergyKwh: 0.005,
  },
});
