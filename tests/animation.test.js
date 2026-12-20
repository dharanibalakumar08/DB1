import { Easing, Tween, AnimationManager } from '../js/core/animation.js';

function assert(condition, message) {
  if (!condition) {
    throw new Error(message);
  }
}

export function runAnimationTests() {
  const results = [];

  function test(name, fn) {
    try {
      fn();
      results.push({ name, status: 'PASS' });
    } catch (err) {
      results.push({ name, status: 'FAIL', error: err.message });
    }
  }

  test('Easing functions satisfy boundary values (0 -> 0, 1 -> 1)', () => {
    for (const [name, fn] of Object.entries(Easing)) {
      assert(Math.abs(fn(0) - 0) < 0.0001, `${name}(0) should be 0`);
      assert(Math.abs(fn(1) - 1) < 0.0001, `${name}(1) should be 1`);
    }
  });

  test('One-shot Tween completes at target value and fires onComplete', () => {
    let completed = false;
    const tween = new Tween({
      from: 0,
      to: 100,
      duration: 1.0,
      easing: Easing.linear,
      onComplete: () => {
        completed = true;
      },
    });
    tween.update(0.5);
    assert(Math.abs(tween.value - 50) < 0.01, `Expected 50 at half duration, got ${tween.value}`);
    tween.update(0.6);
    assert(tween.value === 100, `Expected 100 at completion, got ${tween.value}`);
    assert(tween.completed === true && completed === true, 'Expected tween to complete');
  });

  test('Delta-time consistency: 60 small steps match 10 larger steps', () => {
    const fast = new Tween({ from: 0, to: 120, duration: 2, easing: Easing.easeInOut });
    const slow = new Tween({ from: 0, to: 120, duration: 2, easing: Easing.easeInOut });
    for (let i = 0; i < 60; i += 1) fast.update(1 / 60);
    for (let i = 0; i < 10; i += 1) slow.update(0.1);
    assert(Math.abs(fast.value - slow.value) < 0.01, `Mismatch: ${fast.value} vs ${slow.value}`);
  });

  test('Looping yoyo Tween reverses direction cleanly', () => {
    const tween = new Tween({ from: 0, to: 10, duration: 1, loop: true, yoyo: true });
    tween.update(1.25);
    assert(tween.direction === -1, 'Expected direction to reverse to -1');
    assert(Math.abs(tween.value - 7.5) < 0.01, `Expected 7.5 on reverse, got ${tween.value}`);
  });

  test('AnimationManager removes completed one-shot tweens', () => {
    const mgr = new AnimationManager();
    mgr.add(new Tween({ from: 0, to: 1, duration: 0.5 }));
    mgr.add(new Tween({ from: 0, to: 1, duration: 0.5, loop: true }));
    mgr.update(0.6);
    assert(mgr.count === 1, `Expected only looping tween to remain, got ${mgr.count}`);
  });

  const failed = results.filter((r) => r.status === 'FAIL').length;
  return {
    passed: failed === 0,
    total: results.length,
    failed,
    results,
  };
}
