import { Engine } from '../js/core/engine.js?v=m27';
import { GameStateManager, GameStates } from '../js/core/state.js';
import { Renderer } from '../js/rendering/renderer.js?v=m20';
import { LevelManager } from '../js/levels/levelManager.js?v=m21';
import { LEVEL_01 } from '../js/levels/level01.js?v=m22';
import { LEVEL_05 } from '../js/levels/level05.js?v=m26';

function assert(condition, message) {
  if (!condition) {
    throw new Error(message);
  }
}

export function runObjectivesTests(canvas) {
  const results = [];

  function test(name, fn) {
    try {
      fn();
      results.push({ name, status: 'PASS' });
    } catch (err) {
      results.push({ name, status: 'FAIL', error: err.message });
    }
  }

  test('Completing Level 1 transitions PLAYING -> LEVEL_COMPLETE and awards bonus score', () => {
    const renderer = new Renderer(canvas);
    const stateManager = new GameStateManager(GameStates.MENU);
    const lm = new LevelManager({ storageKey: 'db_test_m27_1', levels: [LEVEL_01, { ...LEVEL_05, number: 2 }] });
    const engine = new Engine(renderer, { stateManager, levelManager: lm });

    lm.loadLevel(1, renderer, stateManager);
    stateManager.transitionTo(GameStates.PLAYING);

    renderer.flywheels[0].setTargetRpm(400);
    renderer.flywheels[0].angularVelocity = (400 * Math.PI * 2) / 60;
    renderer.hiddenHeatSources.forEach((hs) => {
      hs.discovered = true;
    });

    engine.stepSimulation(0.05);
    assert(stateManager.is(GameStates.LEVEL_COMPLETE), `Expected LEVEL_COMPLETE, got ${stateManager.getState()}`);
    assert(stateManager.getSnapshot().score >= 100, 'Expected completion bonus score');
  });

  test('Completing final level transitions PLAYING -> VICTORY', () => {
    const renderer = new Renderer(canvas);
    const stateManager = new GameStateManager(GameStates.MENU);
    const lm = new LevelManager({ storageKey: 'db_test_m27_2', levels: [LEVEL_01] });
    const engine = new Engine(renderer, { stateManager, levelManager: lm });

    lm.loadLevel(1, renderer, stateManager);
    stateManager.transitionTo(GameStates.PLAYING);

    renderer.flywheels[0].angularVelocity = (400 * Math.PI * 2) / 60;
    renderer.flywheels[0].targetVelocity = renderer.flywheels[0].angularVelocity;
    renderer.hiddenHeatSources.forEach((hs) => {
      hs.discovered = true;
    });

    engine.stepSimulation(0.05);
    assert(stateManager.is(GameStates.VICTORY), `Expected VICTORY on final level, got ${stateManager.getState()}`);
  });

  test('Expiring level timer transitions PLAYING -> GAME_OVER', () => {
    const renderer = new Renderer(canvas);
    const stateManager = new GameStateManager(GameStates.MENU);
    const lm = new LevelManager({ storageKey: 'db_test_m27_3', levels: [LEVEL_01] });
    const engine = new Engine(renderer, { stateManager, levelManager: lm });

    lm.loadLevel(1, renderer, stateManager);
    stateManager.transitionTo(GameStates.PLAYING);
    lm.timeRemaining = 0.01;

    engine.stepSimulation(0.05);
    assert(stateManager.is(GameStates.GAME_OVER), `Expected GAME_OVER on timeout, got ${stateManager.getState()}`);
  });

  const failed = results.filter((r) => r.status === 'FAIL').length;
  return { passed: failed === 0, total: results.length, failed, results };
}
