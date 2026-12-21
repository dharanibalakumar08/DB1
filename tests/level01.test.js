import { LEVEL_01 } from '../js/levels/level01.js?v=m22';
import { LevelManager } from '../js/levels/levelManager.js?v=m21';
import { Renderer } from '../js/rendering/renderer.js?v=m20';

function assert(condition, message) {
  if (!condition) {
    throw new Error(message);
  }
}

export function runLevel01Tests(canvas) {
  const results = [];

  function test(name, fn) {
    try {
      fn();
      results.push({ name, status: 'PASS' });
    } catch (err) {
      results.push({ name, status: 'FAIL', error: err.message });
    }
  }

  test('LEVEL_01 defines introductory chamber parameters and 2 heat sources', () => {
    assert(LEVEL_01.number === 1, 'Expected level number 1');
    assert(LEVEL_01.heatSources.length === 2, 'Expected 2 heat sources');
    assert(LEVEL_01.objectives.targetRpm === 300, 'Expected targetRpm 300');
    assert(LEVEL_01.objectives.discoverHeatSources === 2, 'Expected discoverHeatSources 2');
  });

  test('Level 1 loads into Renderer and completes when RPM and heat sources are achieved', () => {
    const lm = new LevelManager({ storageKey: 'db_test_l1', levels: [LEVEL_01] });
    const renderer = new Renderer(canvas);
    lm.loadLevel(1, renderer);
    assert(renderer.hiddenHeatSources.length === 2, 'Expected 2 loaded heat sources');

    const active = lm.evaluate(0.5, { rpm: 150, discoveredHeatSources: 1, bolometers: [] });
    assert(active.status === 'ACTIVE', 'Expected ACTIVE before goals met');

    const complete = lm.evaluate(0.5, { rpm: 320, discoveredHeatSources: 2, bolometers: [] });
    assert(complete.status === 'COMPLETE', `Expected COMPLETE, got ${complete.status}`);
  });

  const failed = results.filter((r) => r.status === 'FAIL').length;
  return { passed: failed === 0, total: results.length, failed, results };
}
