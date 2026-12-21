import { CONFIG } from '../js/core/config.js';
import { Engine } from '../js/core/engine.js?v=g1441';
import { GameStateManager, GameStates } from '../js/core/state.js';
import { InputManager } from '../js/core/input.js';
import { Renderer } from '../js/rendering/renderer.js?v=g1441fix';
import { createCampaignLevelManager } from '../js/levels/levelManager.js?v=g1441fix';
import { MenuController } from '../js/ui/menuController.js?v=g1441';

function assert(condition, message) {
  if (!condition) {
    throw new Error(message);
  }
}

export function runG1441ComplianceTests(canvas, overlayEl) {
  const results = [];

  function test(name, fn) {
    try {
      fn();
      results.push({ name, status: 'PASS' });
    } catch (err) {
      results.push({ name, status: 'FAIL', error: err.message });
    }
  }

  test('G1441-01: Underground darkness mask renders dark outside spotlight and gets darker across Levels 1-5', () => {
    const renderer = new Renderer(canvas, { width: CONFIG.display.logicalWidth, height: CONFIG.display.logicalHeight });
    const lm = createCampaignLevelManager({ storageKey: 'db_g1441_1' });
    lm.loadLevel(1, renderer);
    const d1 = renderer.lighting.darknessAlpha;
    lm.loadLevel(5, renderer);
    const d5 = renderer.lighting.darknessAlpha;
    assert(d1 >= 0.8 && d5 > d1 && d5 >= 0.95, `Expected progressive darkness (L1=${d1}, L5=${d5})`);
    renderer.render({ fps: 60, elapsed: 1, state: null });
  });

  test('G1441-02: Aim-driven thermal detection requires spotlight illumination + bolometer alignment', () => {
    const renderer = new Renderer(canvas);
    const lm = createCampaignLevelManager({ storageKey: 'db_g1441_2' });
    lm.loadLevel(3, renderer);
    const hs = renderer.hiddenHeatSources[0];

    // Point spotlight far away -> signal must be heavily attenuated
    renderer.spotlight.angle = Math.PI * 0.2;
    renderer.spotlight.targetAngle = Math.PI * 0.2;
    const unlit = renderer.signalProcessor.process(0.1, renderer.bolometers, [hs], renderer.spotlight);

    // Point spotlight AND BOL-L directly at hs -> signal must jump significantly
    renderer.spotlight.aimAt(hs.x, hs.y);
    renderer.spotlight.angle = renderer.spotlight.targetAngle;
    renderer.bolometers[0].aimAt(hs.x, hs.y);
    renderer.bolometers[0].aimOffset = renderer.bolometers[0].targetAimOffset;
    renderer.bolometers[0].orientation = renderer.bolometers[0].baseOrientation + renderer.bolometers[0].aimOffset;
    const lit = renderer.signalProcessor.process(0.1, renderer.bolometers, [hs], renderer.spotlight);

    assert(lit.rawSignal > unlit.rawSignal * 2, `Expected lit (${lit.rawSignal.toFixed(2)}) >> unlit (${unlit.rawSignal.toFixed(2)})`);
  });

  test('G1441-03: Backspin torque spikes actively kick flywheel velocity in Level 4-5', () => {
    const renderer = new Renderer(canvas);
    const lm = createCampaignLevelManager({ storageKey: 'db_g1441_3' });
    lm.loadLevel(4, renderer);
    const fw = renderer.flywheels[0];
    fw.angularVelocity = 12;
    fw.targetVelocity = 12;
    fw._spikeTimer = fw.spikeInterval; // trigger spike on next update
    fw.update(0.2);
    const trq = fw.getTorqueReading();
    assert(trq.spikeActive === true && trq.activeSpikeTorque < 0, 'Expected active opposing backspin torque spike');
  });

  test('G1441-04: Level 1 bolometers heat gradually without instant overheating', () => {
    const renderer = new Renderer(canvas);
    const lm = createCampaignLevelManager({ storageKey: 'db_g1441_4' });
    lm.loadLevel(1, renderer);
    for (let i = 0; i < 60; i += 1) {
      renderer.updateSimulation(1 / 60);
    }
    assert(!renderer.bolometers[0].overheated && !renderer.bolometers[1].overheated, 'Level 1 should not overheat after 1s');
  });

  test('G1441-05: Campaign Map (M) toggles overlay and lists all 5 levels', () => {
    const renderer = new Renderer(canvas);
    const stateManager = new GameStateManager(GameStates.MENU);
    const lm = createCampaignLevelManager({ storageKey: 'db_g1441_5' });
    const menu = new MenuController(overlayEl, { stateManager, levelManager: lm, renderer });
    menu.attach();
    assert(menu.toggleMap() === true, 'Expected map to open');
    assert(overlayEl.textContent.includes('CAMPAIGN MAP'), 'Expected Campaign Map heading');
    assert(overlayEl.querySelectorAll('.db-level-btn').length === 5, 'Expected 5 levels in map');
    assert(menu.toggleMap() === false, 'Expected map to close');
    menu.destroy();
  });

  const failed = results.filter((r) => r.status === 'FAIL').length;
  return { passed: failed === 0, total: results.length, failed, results };
}
