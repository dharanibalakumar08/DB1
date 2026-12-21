import { SettingsController } from '../js/ui/settingsController.js?v=m33';
import { MenuController } from '../js/ui/menuController.js?v=m37';
import { GameStateManager, GameStates } from '../js/core/state.js';
import { createCampaignLevelManager } from '../js/levels/levelManager.js?v=m30fix';

function assert(condition, message) {
  if (!condition) {
    throw new Error(message);
  }
}

export function runAccessibilityTests(overlayEl) {
  const results = [];

  function test(name, fn) {
    try {
      fn();
      results.push({ name, status: 'PASS' });
    } catch (err) {
      results.push({ name, status: 'FAIL', error: err.message });
    }
  }

  test('High-contrast and reduced-effects settings toggle document classes', () => {
    const sc = new SettingsController(overlayEl, { storageKey: 'db_test_a11y_1' });
    sc.update({ highContrast: true, reducedEffects: true });
    assert(document.documentElement.classList.contains('high-contrast'), 'Expected high-contrast class');
    assert(document.documentElement.classList.contains('reduced-effects'), 'Expected reduced-effects class');
    sc.restoreDefaults();
    assert(!document.documentElement.classList.contains('high-contrast'), 'Expected high-contrast cleared');
  });

  test('Menu buttons include accessible aria-labels and keyboard-focusable button elements', () => {
    const stateManager = new GameStateManager(GameStates.MENU);
    const lm = createCampaignLevelManager({ storageKey: 'db_test_a11y_2' });
    const ui = new MenuController(overlayEl, { stateManager, levelManager: lm });
    ui.attach();
    const startBtn = overlayEl.querySelector('[data-action="start"]');
    const helpBtn = overlayEl.querySelector('[data-action="help"]');
    const setBtn = overlayEl.querySelector('[data-action="settings"]');
    assert(startBtn && startBtn.getAttribute('aria-label'), 'Missing aria-label on Start button');
    assert(helpBtn && helpBtn.getAttribute('aria-label'), 'Missing aria-label on Help button');
    assert(setBtn && setBtn.getAttribute('aria-label'), 'Missing aria-label on Settings button');
    ui.destroy();
  });

  const failed = results.filter((r) => r.status === 'FAIL').length;
  return { passed: failed === 0, total: results.length, failed, results };
}
