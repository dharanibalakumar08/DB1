import { createCampaignLevelManager } from '../js/levels/levelManager.js?v=m28';
import { Engine } from '../js/core/engine.js?v=m28';
import { GameStateManager, GameStates } from '../js/core/state.js';
import { InputManager } from '../js/core/input.js';
import { Renderer } from '../js/rendering/renderer.js?v=m20';

function assert(condition, message) {
  if (!condition) {
    throw new Error(message);
  }
}

export function runProgressionTests(canvas) {
  const results = [];

  function test(name, fn) {
    try {
      fn();
      results.push({ name, status: 'PASS' });
    } catch (err) {
      results.push({ name, status: 'FAIL', error: err.message });
    }
  }

  test('createCampaignLevelManager loads all 5 campaign levels in order', () => {
    const lm = createCampaignLevelManager({ storageKey: 'db_test_m28_1' });
    assert(lm.getLevelCount() === 5, `Expected 5 levels, got ${lm.getLevelCount()}`);
    assert(lm.getLevel(1).name === 'Introductory Turbine Chamber', 'Level 1 name mismatch');
    assert(lm.getLevel(5).name === 'Final Turbine Chamber', 'Level 5 name mismatch');
  });

  test('Player progresses seamlessly from Level 1 to Level 5 without page refresh', () => {
    const renderer = new Renderer(canvas);
    const stateManager = new GameStateManager(GameStates.MENU);
    const lm = createCampaignLevelManager({ storageKey: 'db_test_m28_2' });

    lm.loadLevel(1, renderer, stateManager);
    for (let lvl = 1; lvl < 5; lvl += 1) {
      assert(lm.currentLevelNumber === lvl, `Expected level ${lvl}`);
      lm.recordLevelCompletion(lvl, lvl * 200);
      assert(lm.canSelectLevel(lvl + 1) === true, `Expected level ${lvl + 1} unlocked`);
      lm.advanceToNextLevel(renderer, stateManager);
    }
    assert(lm.currentLevelNumber === 5, 'Expected to reach Level 5');
    assert(lm.hasNextLevel() === false, 'Expected no next level after Level 5');
  });

  test('Pressing Enter in LEVEL_COMPLETE advances to next level and resumes PLAYING', () => {
    const renderer = new Renderer(canvas);
    const stateManager = new GameStateManager(GameStates.MENU);
    const inputManager = new InputManager(canvas);
    const lm = createCampaignLevelManager({ storageKey: 'db_test_m28_3' });
    const engine = new Engine(renderer, { stateManager, inputManager, levelManager: lm });

    lm.loadLevel(1, renderer, stateManager);
    stateManager.transitionTo(GameStates.PLAYING);
    stateManager.transitionTo(GameStates.LEVEL_COMPLETE);

    inputManager.attach();
    try {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', code: 'Enter' }));
      engine._handleStateInput();
      assert(lm.currentLevelNumber === 2, `Expected advanced to Level 2, got ${lm.currentLevelNumber}`);
      assert(stateManager.is(GameStates.PLAYING), `Expected PLAYING, got ${stateManager.getState()}`);
    } finally {
      inputManager.destroy();
    }
  });

  const failed = results.filter((r) => r.status === 'FAIL').length;
  return { passed: failed === 0, total: results.length, failed, results };
}
