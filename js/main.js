import { Renderer, LOGICAL_WIDTH, LOGICAL_HEIGHT } from './rendering/renderer.js';
import { Engine } from './core/engine.js';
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
    width: LOGICAL_WIDTH,
    height: LOGICAL_HEIGHT,
  });

  const inputManager = new InputManager(canvas, {
    logicalWidth: LOGICAL_WIDTH,
    logicalHeight: LOGICAL_HEIGHT,
    isActive: () => !stateManager.is(GameStates.BOOT),
  });
  inputManager.attach();

  const engine = new Engine(renderer, {
    stateManager,
    inputManager,
    targetFps: 60,
  });

  // Transition from BOOT to MENU once core systems are initialized
  stateManager.transitionTo(GameStates.MENU);
  engine.start();

  // Expose minimal debug reference for inspection during foundation milestones
  window.DYNAMO_BOLOMETER = {
    engine,
    renderer,
    stateManager,
    inputManager,
    GameStates,
    logicalWidth: LOGICAL_WIDTH,
    logicalHeight: LOGICAL_HEIGHT,
  };
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', bootstrap, { once: true });
} else {
  bootstrap();
}
