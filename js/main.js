import { CONFIG } from './core/config.js';
import { Renderer } from './rendering/renderer.js?v=m16';
import { Engine } from './core/engine.js?v=m16';
import { GameStateManager, GameStates } from './core/state.js';
import { InputManager } from './core/input.js';

function bootstrap() {
  const canvas = document.getElementById('game-canvas');
  if (!canvas) {
    console.error('DYNAMO BOLOMETER: #game-canvas element not found.');
    return;
  }

  const stateManager = new GameStateManager(GameStates.BOOT);
  const renderer = new Renderer(canvas, {
    width: CONFIG.display.logicalWidth,
    height: CONFIG.display.logicalHeight,
  });

  const inputManager = new InputManager(canvas, {
    logicalWidth: CONFIG.display.logicalWidth,
    logicalHeight: CONFIG.display.logicalHeight,
    isActive: () => !stateManager.is(GameStates.BOOT),
  });
  inputManager.attach();

  const engine = new Engine(renderer, {
    stateManager,
    inputManager,
    targetFps: CONFIG.display.targetFps,
    maxDelta: CONFIG.display.maxDelta,
  });

  // Transition from BOOT to MENU once core systems are initialized
  stateManager.transitionTo(GameStates.MENU);
  engine.start();

  // Expose minimal debug reference for inspection during foundation milestones
  window.DYNAMO_BOLOMETER = {
    config: CONFIG,
    engine,
    renderer,
    stateManager,
    inputManager,
    GameStates,
    logicalWidth: CONFIG.display.logicalWidth,
    logicalHeight: CONFIG.display.logicalHeight,
  };
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', bootstrap, { once: true });
} else {
  bootstrap();
}
