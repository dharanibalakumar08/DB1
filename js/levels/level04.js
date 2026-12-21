/**
 * Level 4: Torque and Overheating
 * High backspin torque, intense thermal sources, and strict overheat tolerance.
 * Players must generate coil energy while actively venting bolometers to prevent meltdown.
 */
export const LEVEL_04 = Object.freeze({
  number: 4,
  name: 'Torque and Overheating',
  description: 'Generate 0.012 kWh and discover 3 high-intensity heat sources without triggering thermal meltdown.',
  timeLimit: 90,
  maxOverheatSeconds: 5,
  strictOverheat: true,
  flywheel: {
    initialVelocity: 3.0,
    maxRpm: 3200,
    safeRpm: 2000,
    maxBackspinTorque: 950,
    inertia: 14.0,
  },
  bolometers: [
    { initialTempC: 35, sensitivity: 1.15, coolingRate: 5.2, heatGainFactor: 0.055 },
    { initialTempC: 35, sensitivity: 1.1, coolingRate: 5.2, heatGainFactor: 0.055 },
  ],
  spotlight: {
    autoSweep: false,
    range: 600,
    initialAngle: Math.PI / 2,
  },
  heatSources: [
    { id: 'L4-HS1', x: 440, y: 260, intensity: 48, range: 260 },
    { id: 'L4-HS2', x: 840, y: 260, intensity: 46, range: 260 },
    { id: 'L4-HS3', x: 640, y: 505, intensity: 52, range: 270 },
  ],
  objectives: {
    targetEnergyKwh: 0.012,
    discoverHeatSources: 3,
  },
});
