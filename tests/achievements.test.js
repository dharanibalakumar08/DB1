import { AchievementManager, ACHIEVEMENTS } from '../js/core/achievementManager.js?v=m36';
import { SaveManager } from '../js/core/saveManager.js?v=m35';

function assert(condition, message) {
  if (!condition) {
    throw new Error(message);
  }
}

export function runAchievementTests() {
  const results = [];

  function test(name, fn) {
    try {
      fn();
      results.push({ name, status: 'PASS' });
    } catch (err) {
      results.push({ name, status: 'FAIL', error: err.message });
    }
  }

  test('Defines achievements for all 5 levels plus thermal, safety, and output milestones', () => {
    assert(ACHIEVEMENTS.length === 8, `Expected 8 achievements, got ${ACHIEVEMENTS.length}`);
    for (let i = 1; i <= 5; i += 1) {
      assert(ACHIEVEMENTS.some((a) => a.id === `LVL_${i}_CLEAR`), `Missing LVL_${i}_CLEAR`);
    }
  });

  test('Unlocks achievements from genuine gameplay events and prevents duplicates', () => {
    const key = 'db_test_ach_1';
    try { window.localStorage.removeItem(key); } catch {}
    const sm = new SaveManager({ storageKey: key });
    const am = new AchievementManager({ saveManager: sm });

    const first = am.evaluateGameplayEvent({ type: 'LEVEL_COMPLETE', level: 1, overheatOccurred: false });
    assert(first.length === 2, `Expected 2 unlocks (LVL_1_CLEAR + SAFE_HANDS), got ${first.length}`);

    const dup = am.evaluateGameplayEvent({ type: 'LEVEL_COMPLETE', level: 1, overheatOccurred: false });
    assert(dup.length === 0, 'Duplicate achievement reward must be prevented');

    // Persists via SaveManager
    const sm2 = new SaveManager({ storageKey: key });
    const am2 = new AchievementManager({ saveManager: sm2 });
    assert(am2.isUnlocked('LVL_1_CLEAR') && am2.isUnlocked('SAFE_HANDS'), 'Expected persisted achievements');
  });

  test('Thermal lock and high coil output events unlock corresponding achievements', () => {
    const am = new AchievementManager();
    am.evaluateGameplayEvent({ signalQuality: 'LOCKED', gridOutputKw: 30 });
    assert(am.isUnlocked('THERMAL_LOCK'), 'Expected THERMAL_LOCK unlocked');
    assert(am.isUnlocked('HIGH_OUTPUT'), 'Expected HIGH_OUTPUT unlocked');
  });

  const failed = results.filter((r) => r.status === 'FAIL').length;
  return { passed: failed === 0, total: results.length, failed, results };
}
