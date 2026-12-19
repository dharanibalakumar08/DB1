/**
 * Deeply freezes an object so nested configuration values cannot be mutated accidentally.
 */
function deepFreeze(obj) {
  if (!obj || typeof obj !== 'object') return obj;
  Object.freeze(obj);
  for (const value of Object.values(obj)) {
    if (value && typeof value === 'object' && !Object.isFrozen(value)) {
      deepFreeze(value);
    }
  }
  return obj;
}

function assertPositiveNumber(value, name) {
  if (typeof value !== 'number' || !Number.isFinite(value) || value <= 0) {
    throw new Error(`Invalid config: "${name}" must be a positive finite number (got ${value}).`);
  }
}

function assertNonNegativeNumber(value, name) {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < 0) {
    throw new Error(`Invalid config: "${name}" must be a non-negative finite number (got ${value}).`);
  }
}

function assertRange(min, max, name) {
  if (typeof min !== 'number' || typeof max !== 'number' || !Number.isFinite(min) || !Number.isFinite(max) || min >= max) {
    throw new Error(`Invalid config: "${name}" range must satisfy min < max (got min=${min}, max=${max}).`);
  }
}

/**
 * Validates a configuration object and throws descriptive errors for invalid values.
 */
export function validateConfig(cfg) {
  if (!cfg || typeof cfg !== 'object') {
    throw new Error('Invalid config: configuration root must be an object.');
  }

  // Display / viewport
  assertPositiveNumber(cfg.display?.logicalWidth, 'display.logicalWidth');
  assertPositiveNumber(cfg.display?.logicalHeight, 'display.logicalHeight');
  assertPositiveNumber(cfg.display?.targetFps, 'display.targetFps');
  assertPositiveNumber(cfg.display?.maxDelta, 'display.maxDelta');
  assertPositiveNumber(cfg.display?.maxDpr, 'display.maxDpr');

  // Physics & flywheel
  assertPositiveNumber(cfg.physics?.fixedStep, 'physics.fixedStep');
  assertRange(cfg.flywheel?.minRpm, cfg.flywheel?.maxRpm, 'flywheel.rpm');
  assertPositiveNumber(cfg.flywheel?.inertia, 'flywheel.inertia');
  assertNonNegativeNumber(cfg.flywheel?.friction, 'flywheel.friction');
  assertPositiveNumber(cfg.flywheel?.maxBackspinTorque, 'flywheel.maxBackspinTorque');

  // Thermal / bolometer
  assertRange(cfg.thermal?.ambientTempC, cfg.thermal?.criticalTempC, 'thermal.tempC');
  assertPositiveNumber(cfg.thermal?.coolingRate, 'thermal.coolingRate');
  assertPositiveNumber(cfg.thermal?.heatGainFactor, 'thermal.heatGainFactor');

  // Sensors / spotlight
  assertPositiveNumber(cfg.sensors?.maxCount, 'sensors.maxCount');
  assertPositiveNumber(cfg.sensors?.range, 'sensors.range');
  assertPositiveNumber(cfg.sensors?.spotlightSweepSpeed, 'sensors.spotlightSweepSpeed');
  assertPositiveNumber(cfg.sensors?.spotlightArcRad, 'sensors.spotlightArcRad');

  // Gameplay defaults
  assertPositiveNumber(cfg.gameplay?.totalLevels, 'gameplay.totalLevels');
  assertPositiveNumber(cfg.gameplay?.initialLevel, 'gameplay.initialLevel');
  if (cfg.gameplay.initialLevel > cfg.gameplay.totalLevels) {
    throw new Error(
      `Invalid config: "gameplay.initialLevel" (${cfg.gameplay.initialLevel}) cannot exceed "gameplay.totalLevels" (${cfg.gameplay.totalLevels}).`
    );
  }

  return true;
}

const RAW_CONFIG = {
  display: {
    logicalWidth: 1280,
    logicalHeight: 720,
    targetFps: 60,
    maxDelta: 0.05,
    maxDpr: 2,
  },
  physics: {
    fixedStep: 1 / 60,
    gravity: 9.81,
    fluidDensity: 998,
  },
  flywheel: {
    minRpm: 0,
    maxRpm: 3600,
    safeRpm: 2400,
    inertia: 12.5,
    friction: 0.08,
    maxBackspinTorque: 850,
  },
  thermal: {
    ambientTempC: 22,
    warningTempC: 110,
    criticalTempC: 150,
    coolingRate: 6.5,
    heatGainFactor: 0.045,
  },
  sensors: {
    maxCount: 8,
    range: 260,
    sensitivity: 1.0,
    spotlightSweepSpeed: 0.9,
    spotlightArcRad: Math.PI / 5,
  },
  gameplay: {
    initialLevel: 1,
    totalLevels: 5,
    scorePerSecondBalanced: 10,
  },
};

validateConfig(RAW_CONFIG);

export const CONFIG = deepFreeze(RAW_CONFIG);
