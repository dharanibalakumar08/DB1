import { CONFIG } from '../js/core/config.js';
import { Engine } from '../js/core/engine.js?v=g1441fix3';
import { GameStateManager, GameStates } from '../js/core/state.js';
import { InputManager } from '../js/core/input.js';
import { Renderer } from '../js/rendering/renderer.js?v=g1441fix3';
import { createCampaignLevelManager } from '../js/levels/levelManager.js?v=g1441fix3';
import { TutorialController } from '../js/ui/tutorialController.js?v=m31';
import { HelpController } from '../js/ui/helpController.js?v=m32';
import { SettingsController } from '../js/ui/settingsController.js?v=m33';
import { AudioManager } from '../js/audio/audioManager.js?v=m34';
import { SaveManager } from '../js/core/saveManager.js?v=m35';
import { AchievementManager } from '../js/core/achievementManager.js?v=m36';

function assert(condition, message) {
  if (!condition) {
    throw new Error(message);
  }
}

export function runFinalQaTests(canvas, overlayEl) {
  const results = [];

  function test(name, fn) {
    try {
      fn();
      results.push({ name, status: 'PASS' });
    } catch (err) {
      results.push({ name, status: 'FAIL', error: err.message });
    }
  }

  test('QA-01: Full 5-level campaign completes Level 1 -> Level 5 -> VICTORY with genuine thermal locks', () => {
    const renderer = new Renderer(canvas, { width: CONFIG.display.logicalWidth, height: CONFIG.display.logicalHeight });
    const stateManager = new GameStateManager(GameStates.MENU);
    const lm = createCampaignLevelManager({ storageKey: 'db_qa_1' });
    const engine = new Engine(renderer, { stateManager, inputManager: new InputManager(canvas), levelManager: lm });

    lm.loadLevel(1, renderer, stateManager);
    stateManager.transitionTo(GameStates.PLAYING);

    for (let lvl = 1; lvl <= 5; lvl += 1) {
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
            `Level ${lvl} failed to complete (state=${stateManager.getState()}, disc=${disc}/${renderer.hiddenHeatSources.length}, locked=${locked}, BOL-L=${b0.temperature.toFixed(1)}C/${b0.getStatus()}, BOL-R=${b1.temperature.toFixed(1)}C/${b1.getStatus()}, sources=[${srcInfo}])`
          );
        }
        lm.advanceToNextLevel(renderer, stateManager);
        stateManager.transitionTo(GameStates.PLAYING, { level: lvl + 1 });
      } else {
        assert(stateManager.is(GameStates.VICTORY), `Level 5 failed to reach VICTORY (state=${stateManager.getState()})`);
      }
    }
  });

  test('QA-02: Overheating, click-to-vent cooling, braking, and spotlight toggle work cleanly', () => {
    const renderer = new Renderer(canvas);
    const bol = renderer.bolometers[0];
    bol.temperature = 160;
    bol.overheated = true;
    assert(bol.getStatus() === 'OVERHEATED', 'Expected OVERHEATED');
    renderer.handleInteraction(bol.x, bol.y, true);
    assert(bol.temperature < 160, 'Expected vent interaction to cool bolometer');

    const fw = renderer.flywheels[0];
    fw.stop();
    fw.update(2.0);
    assert(fw.getDirection() === 'STOPPED', 'Expected flywheel stopped after brake');

    const prevSweep = renderer.spotlight.autoSweep;
    renderer.handleInteraction(renderer.spotlight.x, renderer.spotlight.y, true);
    assert(renderer.spotlight.autoSweep === !prevSweep, 'Expected spotlight toggle');
  });

  test('QA-03: Tutorial skip/replay and contextual help hint dismissal persist', () => {
    const tut = new TutorialController(overlayEl, { storageKey: 'db_qa_tut' });
    tut.open();
    tut.skip();
    assert(!tut.isOpen() && tut.isCompleted(), 'Expected tutorial skipped & completed');
    tut.replay();
    assert(tut.isOpen() && tut.stepIndex === 0, 'Expected tutorial replay at step 0');
    tut.close();

    const help = new HelpController(overlayEl, { storageKey: 'db_qa_help' });
    help.resetHints();
    assert(help.shouldShowHint('overheat'), 'Expected overheat hint active');
    help.dismissHint('overheat');
    assert(!help.shouldShowHint('overheat'), 'Expected overheat hint dismissed');
  });

  test('QA-04: Settings persistence, Audio mute/volume, Save corruption recovery, and Achievements', () => {
    const sc = new SettingsController(overlayEl, { storageKey: 'db_qa_set' });
    sc.update({ masterVolume: 0.4, sfxVolume: 0.5, muted: true });
    const am = new AudioManager();
    am.applySettings(sc.getSettings());
    assert(am.getEffectiveGain(0.5) === 0, 'Expected muted audio gain 0');
    sc.restoreDefaults();

    try { window.localStorage.setItem('db_qa_corrupt', '{bad-json'); } catch {}
    const sm = new SaveManager({ storageKey: 'db_qa_corrupt' });
    assert(sm.getSnapshot().unlockedLevel === 1, 'Expected safe recovery from corrupt save');

    const ach = new AchievementManager({ saveManager: sm });
    const u1 = ach.evaluateGameplayEvent({ type: 'VICTORY', level: 5, overheatOccurred: false });
    const u2 = ach.evaluateGameplayEvent({ type: 'VICTORY', level: 5, overheatOccurred: false });
    assert(u1.length >= 1 && u2.length === 0, 'Expected achievement unlock without duplicate reward');
  });

  test('QA-05: 1280x720 logical resolution and 16:9 aspect ratio preserved', () => {
    const renderer = new Renderer(canvas);
    assert(renderer.logicalWidth === 1280 && renderer.logicalHeight === 720, 'Resolution must be 1280x720');
    assert(Math.abs(renderer.aspectRatio - 16 / 9) < 0.001, 'Aspect ratio must be 16:9');
  });

  const failed = results.filter((r) => r.status === 'FAIL').length;
  return { passed: failed === 0, total: results.length, failed, results };
}
