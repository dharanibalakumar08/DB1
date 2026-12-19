import { CONFIG, validateConfig } from '../js/core/config.js';

function assert(condition, message) {
  if (!condition) {
    throw new Error(message);
  }
}

export function runConfigTests() {
  const results = [];

  function test(name, fn) {
    try {
      fn();
      results.push({ name, status: 'PASS' });
    } catch (err) {
      results.push({ name, status: 'FAIL', error: err.message });
    }
  }

  test('Default display configuration is 1280x720 at 60 FPS', () => {
    assert(CONFIG.display.logicalWidth === 1280, `Expected 1280, got ${CONFIG.display.logicalWidth}`);
    assert(CONFIG.display.logicalHeight === 720, `Expected 720, got ${CONFIG.display.logicalHeight}`);
    assert(CONFIG.display.targetFps === 60, `Expected 60, got ${CONFIG.display.targetFps}`);
  });

  test('Physics, flywheel, thermal and sensor defaults exist and are valid', () => {
    assert(validateConfig(CONFIG) === true, 'Expected CONFIG to pass validateConfig');
    assert(CONFIG.flywheel.maxRpm > CONFIG.flywheel.minRpm, 'Expected maxRpm > minRpm');
    assert(CONFIG.thermal.criticalTempC > CONFIG.thermal.ambientTempC, 'Expected criticalTempC > ambientTempC');
    assert(CONFIG.sensors.maxCount > 0, 'Expected positive sensor limit');
  });

  test('validateConfig rejects negative logicalWidth with clear error', () => {
    const bad = structuredClone(CONFIG);
    bad.display.logicalWidth = -100;
    let threw = false;
    try {
      validateConfig(bad);
    } catch (err) {
      threw = err.message.includes('display.logicalWidth');
    }
    assert(threw, 'Expected validateConfig to reject negative display.logicalWidth');
  });

  test('validateConfig rejects invalid RPM range (min >= max)', () => {
    const bad = structuredClone(CONFIG);
    bad.flywheel.minRpm = 4000;
    bad.flywheel.maxRpm = 3000;
    let threw = false;
    try {
      validateConfig(bad);
    } catch (err) {
      threw = err.message.includes('flywheel.rpm');
    }
    assert(threw, 'Expected validateConfig to reject invalid flywheel.rpm range');
  });

  test('CONFIG is deeply frozen and resists accidental mutation', () => {
    assert(Object.isFrozen(CONFIG), 'Expected CONFIG root to be frozen');
    assert(Object.isFrozen(CONFIG.display), 'Expected CONFIG.display to be frozen');
    assert(Object.isFrozen(CONFIG.flywheel), 'Expected CONFIG.flywheel to be frozen');
    assert(Object.isFrozen(CONFIG.thermal), 'Expected CONFIG.thermal to be frozen');
    assert(Object.isFrozen(CONFIG.sensors), 'Expected CONFIG.sensors to be frozen');

    let mutationBlocked = false;
    try {
      CONFIG.display.logicalWidth = 800;
    } catch {
      mutationBlocked = true;
    }
    assert(mutationBlocked || CONFIG.display.logicalWidth === 1280, 'Expected mutation to be blocked');
  });

  const failed = results.filter((r) => r.status === 'FAIL').length;
  return {
    passed: failed === 0,
    total: results.length,
    failed,
    results,
  };
}
