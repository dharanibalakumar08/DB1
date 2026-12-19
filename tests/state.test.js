import { GameStateManager, GameStates } from '../js/core/state.js';

function assert(condition, message) {
  if (!condition) {
    throw new Error(message);
  }
}

export function runStateTests() {
  const results = [];

  function test(name, fn) {
    try {
      fn();
      results.push({ name, status: 'PASS' });
    } catch (err) {
      results.push({ name, status: 'FAIL', error: err.message });
    }
  }

  test('Initial state is BOOT', () => {
    const sm = new GameStateManager(GameStates.BOOT);
    assert(sm.is(GameStates.BOOT), 'Expected initial state to be BOOT');
  });

  test('Invalid transition BOOT -> PLAYING is blocked', () => {
    const sm = new GameStateManager(GameStates.BOOT);
    assert(sm.transitionTo(GameStates.PLAYING) === false, 'Expected false for BOOT -> PLAYING');
    assert(sm.is(GameStates.BOOT), 'Expected state to remain BOOT');
  });

  test('Valid transition BOOT -> MENU succeeds', () => {
    const sm = new GameStateManager(GameStates.BOOT);
    assert(sm.transitionTo(GameStates.MENU) === true, 'Expected true for BOOT -> MENU');
    assert(sm.is(GameStates.MENU), 'Expected state to be MENU');
  });

  test('Valid transition MENU -> PLAYING sets level', () => {
    const sm = new GameStateManager(GameStates.BOOT);
    sm.transitionTo(GameStates.MENU);
    assert(sm.transitionTo(GameStates.PLAYING, { level: 2 }) === true, 'Expected true for MENU -> PLAYING');
    assert(sm.getSnapshot().level === 2, 'Expected level to be 2');
  });

  test('Score and elapsed time update during PLAYING', () => {
    const sm = new GameStateManager(GameStates.BOOT);
    sm.transitionTo(GameStates.MENU);
    sm.transitionTo(GameStates.PLAYING);
    sm.addScore(150);
    sm.updateTime(1.5);
    const snap = sm.getSnapshot();
    assert(snap.score === 150, `Expected score 150, got ${snap.score}`);
    assert(snap.elapsedTime === 1.5, `Expected elapsedTime 1.5, got ${snap.elapsedTime}`);
  });

  test('Elapsed time does not advance while PAUSED', () => {
    const sm = new GameStateManager(GameStates.BOOT);
    sm.transitionTo(GameStates.MENU);
    sm.transitionTo(GameStates.PLAYING);
    sm.updateTime(1.5);
    assert(sm.transitionTo(GameStates.PAUSED) === true, 'Expected true for PLAYING -> PAUSED');
    sm.updateTime(5.0);
    assert(sm.getSnapshot().elapsedTime === 1.5, 'Expected elapsedTime to remain 1.5 while PAUSED');
  });

  test('Lifecycle PAUSED -> PLAYING -> LEVEL_COMPLETE -> VICTORY -> MENU', () => {
    const sm = new GameStateManager(GameStates.BOOT);
    sm.transitionTo(GameStates.MENU);
    sm.transitionTo(GameStates.PLAYING);
    sm.transitionTo(GameStates.PAUSED);
    assert(sm.transitionTo(GameStates.PLAYING) === true, 'Expected PAUSED -> PLAYING');
    assert(sm.transitionTo(GameStates.LEVEL_COMPLETE) === true, 'Expected PLAYING -> LEVEL_COMPLETE');
    assert(sm.transitionTo(GameStates.VICTORY) === true, 'Expected LEVEL_COMPLETE -> VICTORY');
    assert(sm.transitionTo(GameStates.MENU) === true, 'Expected VICTORY -> MENU');
  });

  test('Self-transition MENU -> MENU is blocked', () => {
    const sm = new GameStateManager(GameStates.BOOT);
    sm.transitionTo(GameStates.MENU);
    assert(sm.transitionTo(GameStates.MENU) === false, 'Expected false for MENU -> MENU');
  });

  const failed = results.filter((r) => r.status === 'FAIL').length;
  return {
    passed: failed === 0,
    total: results.length,
    failed,
    results,
  };
}
