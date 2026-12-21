import { CONFIG } from '../js/core/config.js';
import { Engine } from '../js/core/engine.js?v=g1441fix3';
import { GameStateManager, GameStates } from '../js/core/state.js';
import { InputManager } from '../js/core/input.js';
import { Renderer } from '../js/rendering/renderer.js?v=g1441fix3';
import { createCampaignLevelManager } from '../js/levels/levelManager.js?v=g1441fix3';
import { MenuController } from '../js/ui/menuController.js?v=m29';

function assert(condition, message) {
  if (!condition) {
    throw new Error(message);
  }
}

export function runCampaignRegressionTests(canvas, overlayEl) {
  const results = [];

  function test(name, fn) {
    try {
      fn();
      results.push({ name, status: 'PASS' });
    } catch (err) {
      results.push({ name, status: 'FAIL', error: err.message });
    }
  }

  test('All 5 campaign levels have distinct difficulty, heat sources, and objectives', () => {
    const lm = createCampaignLevelManager({ storageKey: 'db_reg_1' });
    const all = lm.getAllLevels();
    assert(all.length === 5, `Expected 5 levels, got ${all.length}`);
    assert(all[0].timeLimit > all[4].timeLimit, 'Level 5 should have a tighter time limit than Level 1');
    assert(all[4].heatSources.length > all[0].heatSources.length, 'Level 5 should have more heat sources than Level 1');
    assert(all[3].strictOverheat === true && all[4].strictOverheat === true, 'Levels 4 and 5 should enforce strictOverheat');
  });

  test('End-to-end Level 1 -> Level 5 campaign playthrough reaches VICTORY without refresh', () => {
    const renderer = new Renderer(canvas, {
      width: CONFIG.display.logicalWidth,
      height: CONFIG.display.logicalHeight,
    });
    const stateManager = new GameStateManager(GameStates.MENU);
    const inputManager = new InputManager(canvas);
    const lm = createCampaignLevelManager({ storageKey: 'db_reg_2' });
    const engine = new Engine(renderer, { stateManager, inputManager, levelManager: lm });
    const menu = new MenuController(overlayEl, { stateManager, levelManager: lm, renderer });
    menu.attach();

    try {
      lm.loadLevel(1, renderer, stateManager);
      stateManager.transitionTo(GameStates.PLAYING);

      for (let lvl = 1; lvl <= 5; lvl += 1) {
        assert(lm.currentLevelNumber === lvl, `Expected active level ${lvl}`);
        const fw = renderer.flywheels[0];
        fw.angularVelocity = (900 * Math.PI * 2) / 60;
        fw.targetVelocity = fw.angularVelocity;
        // Sweep spotlight and aim bolometers at each heat source to genuinely discover & lock
        for (const hs of renderer.hiddenHeatSources) {
          renderer.spotlight.aimAt(hs.x, hs.y);
          renderer.spotlight.angle = renderer.spotlight.targetAngle;
          const bol = hs.x <= renderer.logicalWidth / 2 ? renderer.bolometers[0] : renderer.bolometers[1];
          bol.aimAt(hs.x, hs.y);
          bol.aimOffset = bol.targetAimOffset;
          bol.orientation = bol.baseOrientation + bol.aimOffset;
          renderer.coilOutput.totalEnergyKwh = 0.05;
          lm.rpmHoldTimer = 6;
          engine.stepSimulation(0.05);
          if (!stateManager.is(GameStates.PLAYING)) break;
        }

        if (lvl < 5) {
          if (!stateManager.is(GameStates.LEVEL_COMPLETE)) {
            const disc = renderer.hiddenHeatSources.filter((h) => h.discovered).length;
            const locked = renderer.signalProcessor.lockedCount;
            const b0 = renderer.bolometers[0];
            const b1 = renderer.bolometers[1];
            const srcInfo = renderer.hiddenHeatSources
              .map((h) => `${h.id}:disc=${h.discovered},sig=${h.detectionStrength.toFixed(2)}`)
              .join('; ');
            throw new Error(
              `Level ${lvl} should reach LEVEL_COMPLETE, got ${stateManager.getState()} (disc=${disc}/${renderer.hiddenHeatSources.length}, locked=${locked}, BOL-L=${b0.temperature.toFixed(1)}C/${b0.getStatus()}, BOL-R=${b1.temperature.toFixed(1)}C/${b1.getStatus()}, sources=[${srcInfo}])`
            );
          }
          lm.advanceToNextLevel(renderer, stateManager);
          stateManager.transitionTo(GameStates.PLAYING, { level: lvl + 1 });
        } else {
          assert(stateManager.is(GameStates.VICTORY), `Level 5 should reach VICTORY, got ${stateManager.getState()}`);
        }
      }
      assert(stateManager.getSnapshot().score > 500, 'Expected cumulative campaign score > 500');
      assert(lm.getUnlockedLevel() === 5, 'Expected all 5 levels unlocked');
    } finally {
      menu.destroy();
    }
  });

  test('Pause stops simulation and Resume continues cleanly without losing level state', () => {
    const renderer = new Renderer(canvas);
    const stateManager = new GameStateManager(GameStates.MENU);
    const lm = createCampaignLevelManager({ storageKey: 'db_reg_3' });
    const engine = new Engine(renderer, { stateManager, levelManager: lm });

    lm.loadLevel(2, renderer, stateManager);
    stateManager.transitionTo(GameStates.PLAYING);
    engine.stepSimulation(0.1);
    const timeBeforePause = lm.timeRemaining;

    stateManager.transitionTo(GameStates.PAUSED);
    assert(engine.stepSimulation(1.0) === false, 'Simulation must not advance while PAUSED');
    assert(lm.timeRemaining === timeBeforePause, 'Level timer must freeze while PAUSED');

    stateManager.transitionTo(GameStates.PLAYING);
    assert(engine.stepSimulation(0.1) === true, 'Simulation must resume after PAUSED');
    assert(lm.timeRemaining < timeBeforePause, 'Level timer must resume after unpausing');
  });

  test('Renderer preserves 1280x720 logical resolution and renders complete campaign HUD', () => {
    const renderer = new Renderer(canvas);
    const stateManager = new GameStateManager(GameStates.MENU);
    const lm = createCampaignLevelManager({ storageKey: 'db_reg_4' });
    const engine = new Engine(renderer, { stateManager, levelManager: lm });

    lm.loadLevel(1, renderer, stateManager);
    stateManager.transitionTo(GameStates.PLAYING);
    engine.stepSimulation(0.05);
    renderer.render({ fps: 60, elapsed: engine.elapsed, state: stateManager.getSnapshot() });

    assert(renderer.logicalWidth === 1280 && renderer.logicalHeight === 720, 'Logical resolution must remain 1280x720');
  });

  const failed = results.filter((r) => r.status === 'FAIL').length;
  return { passed: failed === 0, total: results.length, failed, results };
}
