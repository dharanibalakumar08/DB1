import { LEVEL_05 } from '../js/levels/level05.js?v=m26';
import { LevelManager } from '../js/levels/levelManager.js?v=m21';
import { Renderer } from '../js/rendering/renderer.js?v=m20';

function assert(condition, message) {
  if (!condition) {
    throw new Error(message);
  }
}

export function runLevel05Tests(canvas) {
  const results = [];

  function test(name, fn) {
    try {
      fn();
      results.push({ name, status: 'PASS' });
    } catch (err) {
      results.push({ name, status: 'FAIL', error: err.message });
    }
  }

  test('LEVEL_05 defines 5 hidden heat sources and 3 simultaneous finale objectives', () => {
    assert(LEVEL_05.number === 5, 'Expected level 5');
    assert(LEVEL_05.heatSources.length === 5, 'Expected 5 heat sources');
    assert(LEVEL_05.objectives.targetEnergyKwh === 0.018, 'Expected energy target 0.018');
    assert(LEVEL_05.objectives.discoverHeatSources === 5, 'Expected 5 heat sources to discover');
    assert(LEVEL_05.objectives.requireLockedSignal === 2, 'Expected 2 locked signals');
  });

  test('Level 5 completes only when all three finale objectives are satisfied', () => {
    const lm = new LevelManager({ storageKey: 'db_test_l5', levels: [LEVEL_05] });
    const renderer = new Renderer(canvas);
    lm.loadLevel(5, renderer);

    renderer.signalProcessor.lockedCount = 1;
    const partial = lm.evaluate(0.5, { coilEnergyKwh: 0.02, discoveredHeatSources: 5, bolometers: [] }, renderer);
    assert(partial.status === 'ACTIVE', 'Expected ACTIVE when lockedCount < 2');

    renderer.signalProcessor.lockedCount = 2;
    const done = lm.evaluate(0.5, { coilEnergyKwh: 0.02, discoveredHeatSources: 5, bolometers: [] }, renderer);
    assert(done.status === 'COMPLETE', `Expected COMPLETE, got ${done.status}`);
  });

  const failed = results.filter((r) => r.status === 'FAIL').length;
  return { passed: failed === 0, total: results.length, failed, results };
}
