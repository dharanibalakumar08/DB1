import { TutorialController, TUTORIAL_STEPS } from '../js/ui/tutorialController.js?v=m31';

function assert(condition, message) {
  if (!condition) {
    throw new Error(message);
  }
}

export function runTutorialTests(containerEl) {
  const results = [];

  function test(name, fn) {
    try {
      fn();
      results.push({ name, status: 'PASS' });
    } catch (err) {
      results.push({ name, status: 'FAIL', error: err.message });
    }
  }

  test('Tutorial defines 6 clear steps covering all core mechanics', () => {
    assert(TUTORIAL_STEPS.length === 6, `Expected 6 tutorial steps, got ${TUTORIAL_STEPS.length}`);
    assert(TUTORIAL_STEPS.some((s) => s.id === 'flywheel'), 'Missing flywheel step');
    assert(TUTORIAL_STEPS.some((s) => s.id === 'thermal'), 'Missing thermal step');
  });

  test('Tutorial supports forward, backward, finish, and replay navigation', () => {
    const key = 'db_test_tut_1';
    try { window.localStorage.removeItem(key); } catch {}
    const tut = new TutorialController(containerEl, { storageKey: key });
    tut.open();
    assert(tut.isOpen() && tut.stepIndex === 0, 'Expected open at step 0');

    tut.next();
    assert(tut.stepIndex === 1, 'Expected step 1 after next()');
    tut.prev();
    assert(tut.stepIndex === 0, 'Expected step 0 after prev()');

    for (let i = 0; i < TUTORIAL_STEPS.length; i += 1) {
      tut.next();
    }
    assert(!tut.isOpen() && tut.isCompleted(), 'Expected tutorial closed and marked completed');

    tut.replay();
    assert(tut.isOpen() && tut.stepIndex === 0, 'Expected replay() to reopen at step 0');
    tut.close();
  });

  test('Skip closes tutorial and persists completion', () => {
    const key = 'db_test_tut_2';
    try { window.localStorage.removeItem(key); } catch {}
    const tut = new TutorialController(containerEl, { storageKey: key });
    tut.open();
    tut.skip();
    assert(!tut.isOpen() && tut.isCompleted(), 'Expected skipped tutorial marked completed');
  });

  const failed = results.filter((r) => r.status === 'FAIL').length;
  return { passed: failed === 0, total: results.length, failed, results };
}
