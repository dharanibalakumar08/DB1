import { LEVEL_03 } from '../js/levels/level03.js?v=m24';
import { LevelManager } from '../js/levels/levelManager.js?v=m21';
import { Renderer } from '../js/rendering/renderer.js?v=m20';

function assert(condition, message) {
  if (!condition) {
    throw new Error(message);
  }
}

export function runLevel03Tests(canvas) {
  const results = [];

  function test(name, fn) {
    try {
      fn();
      results.push({ name, status: 'PASS' });
    } catch (err) {
      results.push({ name, status: 'FAIL', error: err.message });
    }
  }

  test('LEVEL_03 defines 4 hidden heat sources and locked thermal signal objective', () => {
    assert(LEVEL_03.number === 3, 'Expected level 3');
    assert(LEVEL_03.heatSources.length === 4, 'Expected 4 heat sources');
    assert(LEVEL_03.objectives.discoverHeatSources === 4, 'Expected discoverHeatSources 4');
    assert(LEVEL_03.objectives.requireLockedSignal === 1, 'Expected requireLockedSignal 1');
  });

  test('Level 3 loads 4 heat sources into Renderer and completes when discovered + locked', () => {
    const lm = new LevelManager({ storageKey: 'db_test_l3', levels: [LEVEL_03] });
    const renderer = new Renderer(canvas);
    lm.loadLevel(3, renderer);
    assert(renderer.hiddenHeatSources.length === 4, 'Expected 4 loaded heat sources');

    renderer.signalProcessor.lockedCount = 1;
    const res = lm.evaluate(0.5, { discoveredHeatSources: 4, bolometers: [] }, renderer);
    assert(res.status === 'COMPLETE', `Expected COMPLETE, got ${res.status}`);
  });

  const failed = results.filter((r) => r.status === 'FAIL').length;
  return { passed: failed === 0, total: results.length, failed, results };
}
