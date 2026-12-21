import { LEVEL_04 } from '../js/levels/level04.js?v=m25';
import { LevelManager } from '../js/levels/levelManager.js?v=m21';

function assert(condition, message) {
  if (!condition) {
    throw new Error(message);
  }
}

export function runLevel04Tests() {
  const results = [];

  function test(name, fn) {
    try {
      fn();
      results.push({ name, status: 'PASS' });
    } catch (err) {
      results.push({ name, status: 'FAIL', error: err.message });
    }
  }

  test('LEVEL_04 enables strictOverheat and high backspin torque', () => {
    assert(LEVEL_04.number === 4, 'Expected level 4');
    assert(LEVEL_04.strictOverheat === true, 'Expected strictOverheat enabled');
    assert(LEVEL_04.flywheel.maxBackspinTorque >= 900, 'Expected high backspin torque');
  });

  test('Level 4 fails with THERMAL_MELTDOWN when a single sensor stays overheated too long', () => {
    const lm = new LevelManager({ storageKey: 'db_test_l4', levels: [LEVEL_04] });
    lm.loadLevel(4, null);
    const res = lm.evaluate(5.5, {
      coilEnergyKwh: 0.002,
      discoveredHeatSources: 1,
      bolometers: [{ overheated: true }, { overheated: false }],
    });
    assert(res.status === 'FAILED' && res.reason === 'THERMAL_MELTDOWN', `Expected THERMAL_MELTDOWN, got ${res.status}/${res.reason}`);
  });

  const failed = results.filter((r) => r.status === 'FAIL').length;
  return { passed: failed === 0, total: results.length, failed, results };
}
