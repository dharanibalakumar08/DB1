import { CONFIG } from '../js/core/config.js';
import { Renderer } from '../js/rendering/renderer.js?v=m30fix';
import { Engine } from '../js/core/engine.js?v=m29';
import { GameStateManager, GameStates } from '../js/core/state.js';
import { createCampaignLevelManager } from '../js/levels/levelManager.js?v=m30fix';

function assert(condition, message) {
  if (!condition) {
    throw new Error(message);
  }
}

export function runPerformanceTests(canvas) {
  const results = [];

  function test(name, fn) {
    try {
      fn();
      results.push({ name, status: 'PASS' });
    } catch (err) {
      results.push({ name, status: 'FAIL', error: err.message });
    }
  }

  test('120 consecutive simulation + render frames complete well within 60 FPS budget', () => {
    const renderer = new Renderer(canvas, {
      width: CONFIG.display.logicalWidth,
      height: CONFIG.display.logicalHeight,
    });
    const stateManager = new GameStateManager(GameStates.MENU);
    const lm = createCampaignLevelManager({ storageKey: 'db_perf_1' });
    const engine = new Engine(renderer, { stateManager, levelManager: lm });
    lm.loadLevel(1, renderer, stateManager);
    stateManager.transitionTo(GameStates.PLAYING);

    const start = performance.now();
    for (let i = 0; i < 120; i += 1) {
      engine.stepSimulation(1 / 60);
      renderer.render({ fps: 60, elapsed: engine.elapsed, state: stateManager.getSnapshot() });
    }
    const elapsedMs = performance.now() - start;
    const avgMsPerFrame = elapsedMs / 120;
    assert(avgMsPerFrame < 16.67, `Average frame time ${avgMsPerFrame.toFixed(2)}ms exceeded 16.67ms (60 FPS budget)`);
  });

  test('Logical viewport stays locked at 1280x720 (16:9) after repeated resizes', () => {
    const renderer = new Renderer(canvas);
    renderer.resize();
    renderer.resize();
    assert(renderer.logicalWidth === 1280 && renderer.logicalHeight === 720, 'Logical resolution drifted');
    assert(Math.abs(renderer.aspectRatio - 16 / 9) < 0.001, 'Aspect ratio must remain 16:9');
  });

  const failed = results.filter((r) => r.status === 'FAIL').length;
  return { passed: failed === 0, total: results.length, failed, results };
}
