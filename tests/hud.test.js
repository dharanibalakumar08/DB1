import { CONFIG } from '../js/core/config.js';
import { Engine } from '../js/core/engine.js?v=m20';
import { GameStateManager, GameStates } from '../js/core/state.js';
import { InputManager } from '../js/core/input.js';
import { Renderer } from '../js/rendering/renderer.js?v=m20';

function assert(condition, message) {
  if (!condition) {
    throw new Error(message);
  }
}

export function runHudIntegrationTests(canvas) {
  const results = [];

  function test(name, fn) {
    try {
      fn();
      results.push({ name, status: 'PASS' });
    } catch (err) {
      results.push({ name, status: 'FAIL', error: err.message });
    }
  }

  function createFullGame() {
    const stateManager = new GameStateManager(GameStates.MENU);
    const renderer = new Renderer(canvas, {
      width: CONFIG.display.logicalWidth,
      height: CONFIG.display.logicalHeight,
    });
    const inputManager = new InputManager(canvas, {
      logicalWidth: CONFIG.display.logicalWidth,
      logicalHeight: CONFIG.display.logicalHeight,
    });
    const engine = new Engine(renderer, { stateManager, inputManager });
    return { stateManager, renderer, inputManager, engine };
  }

  test('Renderer initializes all M01-M20 systems (flywheel, bolometers, coil, spotlight, heat sources, signal, interaction, HUD)', () => {
    const { renderer } = createFullGame();
    assert(renderer.flywheels.length >= 1, 'Missing flywheel');
    assert(renderer.bolometers.length === 2, 'Missing bolometers');
    assert(renderer.coilOutput != null, 'Missing coilOutput');
    assert(renderer.spotlight != null, 'Missing spotlight');
    assert(renderer.hiddenHeatSources.length === 3, 'Missing hiddenHeatSources');
    assert(renderer.signalProcessor != null, 'Missing signalProcessor');
    assert(renderer.interactionManager != null, 'Missing interactionManager');
    assert(renderer.hud != null, 'Missing SimulationHud');
  });

  test('Full PLAYING simulation produces synchronized live HUD telemetry snapshot', () => {
    const { engine, stateManager } = createFullGame();
    stateManager.transitionTo(GameStates.PLAYING);
    for (let i = 0; i < 15; i += 1) {
      engine.stepSimulation(0.05);
    }

    const sim = stateManager.getSnapshot().simulation;
    assert(typeof sim.rpm === 'number' && sim.rpm > 0, `Expected positive live RPM, got ${sim.rpm}`);
    assert(typeof sim.backspinTorque === 'number', 'Missing backspinTorque');
    assert(typeof sim.gridOutputKw === 'number', 'Missing gridOutputKw');
    assert(typeof sim.thermalSignal === 'number', 'Missing thermalSignal');
    assert(typeof sim.signalQuality === 'string', 'Missing signalQuality');
    assert(typeof sim.discoveredHeatSources === 'number', 'Missing discoveredHeatSources');
    assert(Array.isArray(sim.bolometers) && sim.bolometers.length === 2, 'Missing bolometer telemetry array');
  });

  test('Machinery interaction cools bolometer and toggles spotlight inside Renderer', () => {
    const { renderer } = createFullGame();
    const bol = renderer.bolometers[0];
    bol.temperature = 135;

    const vent = renderer.handleInteraction(bol.x, bol.y, true);
    assert(vent.interacted === true && vent.targetId === bol.id, 'Expected bolometer vent interaction');
    assert(bol.temperature < 135, 'Expected bolometer temperature to drop after vent click');

    const spotBefore = renderer.spotlight.autoSweep;
    const spotClick = renderer.handleInteraction(renderer.spotlight.x, renderer.spotlight.y, true);
    assert(spotClick.interacted === true && spotClick.targetId === 'SPOTLIGHT', 'Expected spotlight click interaction');
    assert(renderer.spotlight.autoSweep === !spotBefore, 'Expected spotlight autoSweep toggled');
  });

  test('Complete simulation and industrial HUD render cleanly at 1280x720', () => {
    const { engine, renderer, stateManager } = createFullGame();
    stateManager.transitionTo(GameStates.PLAYING);
    for (let i = 0; i < 10; i += 1) {
      engine.stepSimulation(0.05);
    }
    renderer.render({ fps: 60, elapsed: engine.elapsed, state: stateManager.getSnapshot() });
    assert(renderer.logicalWidth === 1280 && renderer.logicalHeight === 720, 'Logical resolution must remain 1280x720');
  });

  const failed = results.filter((r) => r.status === 'FAIL').length;
  return {
    passed: failed === 0,
    total: results.length,
    failed,
    results,
  };
}
