import { LevelManager } from '../js/levels/levelManager.js?v=m21';
import { Renderer } from '../js/rendering/renderer.js?v=m20';
import { GameStateManager, GameStates } from '../js/core/state.js';

function assert(condition, message) {
  if (!condition) {
    throw new Error(message);
  }
}

export function runLevelManagerTests(canvas) {
  const results = [];

  function test(name, fn) {
    try {
      fn();
      results.push({ name, status: 'PASS' });
    } catch (err) {
      results.push({ name, status: 'FAIL', error: err.message });
    }
  }

  const sampleLevel = {
    number: 1,
    name: 'Test Chamber',
    timeLimit: 30,
    maxOverheatSeconds: 4,
    flywheel: { initialVelocity: 2.0, maxRpm: 1800, safeRpm: 1200 },
    bolometers: [{ sensitivity: 1.1 }, { sensitivity: 0.9 }],
    spotlight: { autoSweep: true, range: 500 },
    heatSources: [
      { id: 'HS-T1', x: 460, y: 300, intensity: 35, range: 240 },
      { id: 'HS-T2', x: 820, y: 300, intensity: 30, range: 240 },
    ],
    objectives: { targetRpm: 200, discoverHeatSources: 2 },
  };

  test('LevelManager registers and loads level config into Renderer and StateManager', () => {
    const lm = new LevelManager({ storageKey: 'db_test_m21', levels: [sampleLevel] });
    const renderer = new Renderer(canvas);
    const stateManager = new GameStateManager(GameStates.MENU);

    lm.loadLevel(1, renderer, stateManager);
    assert(lm.currentLevelNumber === 1, 'Expected currentLevelNumber = 1');
    assert(renderer.flywheels[0].maxRpm === 1800, 'Expected flywheel maxRpm configured');
    assert(renderer.hiddenHeatSources.length === 2, 'Expected 2 level heat sources');
    assert(renderer.spotlight.autoSweep === true, 'Expected spotlight autoSweep enabled');
    assert(stateManager.getSnapshot().level === 1, 'Expected stateManager level synced');
  });

  test('LevelManager evaluates COMPLETE when all objectives are met', () => {
    const lm = new LevelManager({ storageKey: 'db_test_m21', levels: [sampleLevel] });
    lm.loadLevel(1, null, null);
    const res = lm.evaluate(0.1, { rpm: 250, discoveredHeatSources: 2, bolometers: [] });
    assert(res.status === 'COMPLETE', `Expected COMPLETE, got ${res.status}`);
    assert(res.progress === 1, `Expected progress 1, got ${res.progress}`);
  });

  test('LevelManager evaluates FAILED on TIME_EXPIRED and THERMAL_MELTDOWN', () => {
    const lm = new LevelManager({ storageKey: 'db_test_m21', levels: [sampleLevel] });
    lm.loadLevel(1, null, null);
    const resTimeout = lm.evaluate(35, { rpm: 50, discoveredHeatSources: 0, bolometers: [] });
    assert(resTimeout.status === 'FAILED' && resTimeout.reason === 'TIME_EXPIRED', 'Expected TIME_EXPIRED');

    lm.loadLevel(1, null, null);
    const resOverheat = lm.evaluate(5, {
      rpm: 50,
      discoveredHeatSources: 0,
      bolometers: [{ overheated: true }, { overheated: true }],
    });
    assert(resOverheat.status === 'FAILED' && resOverheat.reason === 'THERMAL_MELTDOWN', 'Expected THERMAL_MELTDOWN');
  });

  test('LevelManager persists unlocked levels and high scores in localStorage', () => {
    const key = 'db_test_m21_persist';
    try {
      window.localStorage.removeItem(key);
    } catch {
      // ignore
    }
    const lm1 = new LevelManager({ storageKey: key, levels: [sampleLevel] });
    lm1.recordLevelCompletion(1, 420);
    assert(lm1.getUnlockedLevel() === 2, 'Expected level 2 unlocked');
    assert(lm1.getHighScore(1) === 420, 'Expected high score 420');

    const lm2 = new LevelManager({ storageKey: key, levels: [sampleLevel] });
    assert(lm2.getUnlockedLevel() === 2, 'Expected persisted unlockedLevel 2');
    assert(lm2.getHighScore(1) === 420, 'Expected persisted highScore 420');
  });

  const failed = results.filter((r) => r.status === 'FAIL').length;
  return {
    passed: failed === 0,
    total: results.length,
    failed,
    results,
  };
}
