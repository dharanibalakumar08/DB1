import { CONFIG } from './core/config.js';
import { Renderer } from './rendering/renderer.js?v=g1441fix3';
import { Engine } from './core/engine.js?v=final';
import { GameStateManager, GameStates } from './core/state.js';
import { InputManager } from './core/input.js';
import { createCampaignLevelManager } from './levels/levelManager.js?v=g1441fix';
import { MenuController } from './ui/menuController.js?v=g1441';
import { TutorialController } from './ui/tutorialController.js?v=final';
import { HelpController } from './ui/helpController.js?v=m32';
import { SettingsController } from './ui/settingsController.js?v=m33';
import { AudioManager } from './audio/audioManager.js?v=m34';
import { SaveManager } from './core/saveManager.js?v=m35';
import { AchievementManager } from './core/achievementManager.js?v=m36';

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
  const saveManager = new SaveManager();
  const achievementManager = new AchievementManager({ saveManager });
  const audioManager = new AudioManager();

  let menuController = null;
  const rerenderMenu = () => {
    if (menuController) menuController.render(stateManager.getSnapshot());
  };
  const tutorialController = new TutorialController(overlayEl, { onClose: rerenderMenu });
  const helpController = new HelpController(overlayEl, { onClose: rerenderMenu });
  const settingsController = new SettingsController(overlayEl, { onClose: rerenderMenu });
  audioManager.applySettings(settingsController.getSettings());
  if (renderer.lighting) {
    renderer.lighting.reducedEffects = settingsController.getSettings().reducedEffects;
  }
  settingsController.subscribe((s) => {
    audioManager.applySettings(s);
    if (renderer.lighting) renderer.lighting.reducedEffects = s.reducedEffects;
  });

  const unlockAudioOnce = () => {
    audioManager.unlock();
    window.removeEventListener('pointerdown', unlockAudioOnce);
    window.removeEventListener('keydown', unlockAudioOnce);
  };
  window.addEventListener('pointerdown', unlockAudioOnce, { once: true });
  window.addEventListener('keydown', unlockAudioOnce, { once: true });

  stateManager.subscribe((change, snap) => {
    if (change.currentState === GameStates.LEVEL_COMPLETE) {
      audioManager.play('levelComplete');
      achievementManager.evaluateGameplayEvent({ type: 'LEVEL_COMPLETE', level: snap.level, overheatOccurred: false });
    } else if (change.currentState === GameStates.VICTORY) {
      audioManager.play('victory');
      achievementManager.evaluateGameplayEvent({ type: 'VICTORY', level: snap.level, overheatOccurred: false });
    } else if (change.currentState === GameStates.GAME_OVER) {
      audioManager.play('gameOver');
    }
  });

  menuController = new MenuController(overlayEl, {
    stateManager,
    levelManager,
    renderer,
    tutorialController,
    helpController,
    settingsController,
  });
  menuController.attach();
  engine.onToggleMap = () => menuController.toggleMap();
  engine.isOverlayBlocking = () =>
    tutorialController.isOpen() ||
    helpController.isOpen() ||
    settingsController.isOpen() ||
    Boolean(menuController._mapOpen);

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
