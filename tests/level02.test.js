import { LEVEL_02 } from '../js/levels/level02.js?v=m23';
import { LevelManager } from '../js/levels/levelManager.js?v=m21';

function assert(condition, message) {
  if (!condition) {
    throw new Error(message);
  }
}

export function runLevel02Tests() {
  const results = [];

  function test(name, fn) {
    try {
      fn();
      results.push({ name, status: 'PASS' });
    } catch (err) {
      results.push({ name, status: 'FAIL', error: err.message });
    }
  }

  test('LEVEL_02 defines RPM band and coil energy objectives', () => {
    assert(LEVEL_02.number === 2, 'Expected level 2');
    assert(LEVEL_02.objectives.rpmBand.min === 600 && LEVEL_02.objectives.rpmBand.max === 1200, 'RPM band mismatch');
    assert(LEVEL_02.objectives.targetEnergyKwh === 0.005, 'Energy target mismatch');
  });

  test('Level 2 tracks RPM hold time and completes when both band hold and energy are met', () => {
    const lm = new LevelManager({ storageKey: 'db_test_l2', levels: [LEVEL_02] });
    lm.loadLevel(2, null);

    // Out of band should not advance rpmHoldTimer
    lm.evaluate(2.0, { rpm: 300, coilEnergyKwh: 0.001, bolometers: [] });
    assert(lm.rpmHoldTimer === 0, 'Expected rpmHoldTimer to stay 0 out of band');

    // In band for 5s + enough energy -> COMPLETE
    const res = lm.evaluate(5.0, { rpm: 900, coilEnergyKwh: 0.006, bolometers: [] });
    assert(res.status === 'COMPLETE', `Expected COMPLETE, got ${res.status}`);
  });

  const failed = results.filter((r) => r.status === 'FAIL').length;
  return { passed: failed === 0, total: results.length, failed, results };
}
