import { CONFIG } from './core/config.js';
import { Renderer } from './rendering/renderer.js?v=m30fix';
import { Engine } from './core/engine.js?v=m29';
import { GameStateManager, GameStates } from './core/state.js';
import { InputManager } from './core/input.js';
import { createCampaignLevelManager } from './levels/levelManager.js?v=m30fix';
import { MenuController } from './ui/menuController.js?v=m31';
import { TutorialController } from './ui/tutorialController.js?v=m31';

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

  const levelManager = createCampaignLevelManager();
  levelManager.loadLevel(1, renderer, stateManager);

  const engine = new Engine(renderer, {
    stateManager,
    inputManager,
    levelManager,
    targetFps: CONFIG.display.targetFps,
    maxDelta: CONFIG.display.maxDelta,
  });

  const overlayEl = document.getElementById('ui-overlay');
  let menuController = null;
  const tutorialController = new TutorialController(overlayEl, {
    onClose: () => {
      if (menuController) menuController.render(stateManager.getSnapshot());
    },
  });
  menuController = new MenuController(overlayEl, {
    stateManager,
    levelManager,
    renderer,
    tutorialController,
  });
  menuController.attach();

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
    levelManager,
    menuController,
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
