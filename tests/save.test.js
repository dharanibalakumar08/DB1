import { SaveManager, sanitizeSaveData } from '../js/core/saveManager.js?v=m35';

function assert(condition, message) {
  if (!condition) {
    throw new Error(message);
  }
}

export function runSaveTests() {
  const results = [];

  function test(name, fn) {
    try {
      fn();
      results.push({ name, status: 'PASS' });
    } catch (err) {
      results.push({ name, status: 'FAIL', error: err.message });
    }
  }

  test('SaveManager persists unlocked levels, high scores, and achievements across instances', () => {
    const key = 'db_test_save_1';
    try { window.localStorage.removeItem(key); } catch {}
    const sm1 = new SaveManager({ storageKey: key });
    sm1.save({ unlockedLevel: 3, highScores: { '1': 450, '2': 620 }, achievements: ['LVL_1', 'LVL_2'] });

    const sm2 = new SaveManager({ storageKey: key });
    const snap = sm2.getSnapshot();
    assert(snap.unlockedLevel === 3, `Expected unlockedLevel 3, got ${snap.unlockedLevel}`);
    assert(snap.highScores['2'] === 620, 'Expected high score 620 for level 2');
    assert(snap.achievements.includes('LVL_2'), 'Expected persisted achievement');
  });

  test('SaveManager recovers safely from corrupted JSON in localStorage', () => {
    const key = 'db_test_save_corrupt';
    try { window.localStorage.setItem(key, '{not valid json!!!'); } catch {}
    const sm = new SaveManager({ storageKey: key });
    assert(sm.getSnapshot().unlockedLevel === 1, 'Expected safe default unlockedLevel 1');
    assert(sm.lastStatus === 'RECOVERED_FROM_CORRUPT_DATA', `Expected recovery status, got ${sm.lastStatus}`);
  });

  test('Reset requires explicit confirmation and clears saved progress', () => {
    const key = 'db_test_save_reset';
    const sm = new SaveManager({ storageKey: key });
    sm.save({ unlockedLevel: 4 });
    assert(sm.reset(false) === false, 'Unconfirmed reset must be rejected');
    assert(sm.getSnapshot().unlockedLevel === 4, 'Progress must remain intact when reset cancelled');

    assert(sm.reset(true) === true, 'Confirmed reset must succeed');
    assert(sm.getSnapshot().unlockedLevel === 1, 'Expected unlockedLevel reset to 1');
  });

  test('sanitizeSaveData filters invalid scores and out-of-range levels', () => {
    const clean = sanitizeSaveData({ unlockedLevel: 99, highScores: { '1': -50, '2': 300 } });
    assert(clean.unlockedLevel === 1, 'Out-of-range level should reset to 1');
    assert(clean.highScores['1'] === undefined && clean.highScores['2'] === 300, 'Negative score should be dropped');
  });

  const failed = results.filter((r) => r.status === 'FAIL').length;
  return { passed: failed === 0, total: results.length, failed, results };
}
