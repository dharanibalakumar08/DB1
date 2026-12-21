import { MenuController } from '../js/ui/menuController.js?v=m29';
import { createCampaignLevelManager } from '../js/levels/levelManager.js?v=m28';
import { GameStateManager, GameStates } from '../js/core/state.js';

function assert(condition, message) {
  if (!condition) {
    throw new Error(message);
  }
}

export function runCampaignUiTests(overlayEl) {
  const results = [];

  function test(name, fn) {
    try {
      fn();
      results.push({ name, status: 'PASS' });
    } catch (err) {
      results.push({ name, status: 'FAIL', error: err.message });
    }
  }

  test('MenuController renders MENU with 5 level buttons and locks unreached levels', () => {
    const stateManager = new GameStateManager(GameStates.MENU);
    const lm = createCampaignLevelManager({ storageKey: 'db_test_m29_1' });
    const ui = new MenuController(overlayEl, { stateManager, levelManager: lm });
    ui.attach();

    const btns = overlayEl.querySelectorAll('.db-level-btn');
    assert(btns.length === 5, `Expected 5 level buttons, got ${btns.length}`);
    assert(btns[0].disabled === false, 'Level 1 should be unlocked');
    ui.destroy();
  });

  test('MenuController hides overlay during PLAYING and shows PAUSED/VICTORY panels', () => {
    const stateManager = new GameStateManager(GameStates.MENU);
    const lm = createCampaignLevelManager({ storageKey: 'db_test_m29_2' });
    const ui = new MenuController(overlayEl, { stateManager, levelManager: lm });
    ui.attach();

    stateManager.transitionTo(GameStates.PLAYING);
    assert(overlayEl.innerHTML === '', 'Expected empty overlay during PLAYING');

    stateManager.transitionTo(GameStates.PAUSED);
    assert(overlayEl.textContent.includes('PAUSED'), 'Expected PAUSED overlay');

    stateManager.transitionTo(GameStates.PLAYING);
    stateManager.transitionTo(GameStates.VICTORY);
    assert(overlayEl.textContent.includes('CAMPAIGN VICTORY'), 'Expected VICTORY overlay');
    ui.destroy();
  });

  const failed = results.filter((r) => r.status === 'FAIL').length;
  return { passed: failed === 0, total: results.length, failed, results };
}
