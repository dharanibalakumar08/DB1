import { CONFIG } from '../js/core/config.js';
import { Engine } from '../js/core/engine.js';
import { GameStateManager, GameStates } from '../js/core/state.js';
import { InputManager } from '../js/core/input.js';
import { Renderer } from '../js/rendering/renderer.js';

function assert(condition, message) {
  if (!condition) {
    throw new Error(message);
  }
}

export function runIntegrationTests(canvas) {
  const results = [];

  function test(name, fn) {
    try {
      fn();
      results.push({ name, status: 'PASS' });
    } catch (err) {
      results.push({ name, status: 'FAIL', error: err.message });
    }
  }

  function createHarness(initialState = GameStates.MENU) {
    const stateManager = new GameStateManager(initialState);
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

  test('Engine initializes with renderer, stateManager, inputManager, FW-MAIN and bolometers', () => {
    const { engine, renderer, stateManager } = createHarness(GameStates.MENU);
    assert(engine.renderer === renderer, 'Engine renderer mismatch');
    assert(engine.stateManager === stateManager, 'Engine stateManager mismatch');
    assert(renderer.flywheels.length >= 1 && renderer.flywheels[0].id === 'FW-MAIN', 'Expected FW-MAIN flywheel');
    assert(renderer.bolometers.length === 2, 'Expected 2 bolometers (BOL-L and BOL-R)');
  });

  test('Pressing Enter transitions MENU to PLAYING', () => {
    const { engine, stateManager, inputManager } = createHarness(GameStates.MENU);
    inputManager.attach();
    try {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', code: 'Enter' }));
      engine._handleStateInput();
      assert(stateManager.is(GameStates.PLAYING), `Expected PLAYING after Enter, got ${stateManager.getState()}`);
    } finally {
      inputManager.destroy();
    }
  });

  test('Simulation does not update in MENU, PAUSED, GAME_OVER or VICTORY', () => {
    const { engine, renderer, stateManager } = createHarness(GameStates.MENU);
    const fw = renderer.flywheels[0];
    const startAngle = fw.angle;

    assert(engine.stepSimulation(0.05) === false, 'Should not step in MENU');
    assert(fw.angle === startAngle, 'Flywheel should not move in MENU');

    stateManager.transitionTo(GameStates.PLAYING);
    stateManager.transitionTo(GameStates.PAUSED);
    assert(engine.stepSimulation(0.05) === false, 'Should not step in PAUSED');
    assert(fw.angle === startAngle, 'Flywheel should not move in PAUSED');

    stateManager.transitionTo(GameStates.PLAYING);
    stateManager.transitionTo(GameStates.GAME_OVER);
    assert(engine.stepSimulation(0.05) === false, 'Should not step in GAME_OVER');

    stateManager.transitionTo(GameStates.PLAYING);
    stateManager.transitionTo(GameStates.VICTORY);
    assert(engine.stepSimulation(0.05) === false, 'Should not step in VICTORY');
  });

  test('Simulation updates flywheel rotation and elapsed time while PLAYING', () => {
    const { engine, renderer, stateManager } = createHarness(GameStates.MENU);
    stateManager.transitionTo(GameStates.PLAYING);

    const fw = renderer.flywheels[0];
    const startAngle = fw.angle;
    for (let i = 0; i < 10; i += 1) {
      assert(engine.stepSimulation(0.05) === true, 'Expected stepSimulation to return true in PLAYING');
    }

    assert(fw.angle !== startAngle, 'Expected flywheel angle to advance during PLAYING');
    assert(stateManager.getSnapshot().elapsedTime > 0, 'Expected elapsedTime to advance during PLAYING');
  });

  test('Flywheel radiant heat updates both bolometers independently and syncs to stateManager', () => {
    const { engine, renderer, stateManager } = createHarness(GameStates.MENU);
    stateManager.transitionTo(GameStates.PLAYING);

    const bolL = renderer.bolometers[0];
    const bolR = renderer.bolometers[1];
    const startL = bolL.temperature;
    const startR = bolR.temperature;

    for (let i = 0; i < 20; i += 1) {
      engine.stepSimulation(0.05);
    }

    assert(bolL.temperature > startL, 'Expected BOL-L temperature to rise');
    assert(bolR.temperature > startR, 'Expected BOL-R temperature to rise');
    assert(bolL.temperature !== bolR.temperature, 'Expected BOL-L and BOL-R to update independently');

    const sim = stateManager.getSnapshot().simulation;
    assert(sim.activeSensors === 2, `Expected activeSensors=2, got ${sim.activeSensors}`);
    assert(sim.rpm > 0, `Expected positive RPM in state snapshot, got ${sim.rpm}`);
    assert(sim.bolometerHeat > bolL.ambientTempC, 'Expected synced bolometerHeat above ambient');
  });

  test('Renderer renders consistent state snapshot cleanly at 1280x720', () => {
    const { engine, renderer, stateManager } = createHarness(GameStates.MENU);
    stateManager.transitionTo(GameStates.PLAYING);
    engine.stepSimulation(0.05);
    const snapshot = stateManager.getSnapshot();
    renderer.render({ fps: 60, elapsed: engine.elapsed, state: snapshot });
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
