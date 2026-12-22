import { CONFIG } from './config.js';
import { AnimationManager } from './animation.js';
import { GameStates } from './state.js';

/**
 * Core animation and rendering loop targeting 60 FPS using requestAnimationFrame.
 */
export class Engine {
  constructor(renderer, options = {}) {
    if (!renderer) {
      throw new Error('Engine requires a valid Renderer instance.');
    }

    this.renderer = renderer;
    this.stateManager = options.stateManager ?? null;
    this.inputManager = options.inputManager ?? null;
    this.levelManager = options.levelManager ?? null;
    this.animations = options.animations ?? new AnimationManager();
    this.targetFps = options.targetFps ?? CONFIG.display.targetFps;
    this.maxDelta = options.maxDelta ?? CONFIG.display.maxDelta;
    this.onUpdate = options.onUpdate ?? null;
    this.isOverlayBlocking = options.isOverlayBlocking ?? (() => false);

    this.isRunning = false;
    this.rafId = null;
    this.lastTimestamp = 0;
    this.elapsed = 0;
    this.fps = this.targetFps;
    this._frameCount = 0;
    this._fpsTimer = 0;

    this._handleResize = this._handleResize.bind(this);
    this._handleVisibilityChange = this._handleVisibilityChange.bind(this);
    this._tick = this._tick.bind(this);
  }

  start() {
    if (this.isRunning) return;
    this.isRunning = true;
    this.lastTimestamp = performance.now();
    window.addEventListener('resize', this._handleResize);
    document.addEventListener('visibilitychange', this._handleVisibilityChange);
    this.renderer.resize();
    this.rafId = window.requestAnimationFrame(this._tick);
  }

  stop() {
    if (!this.isRunning) return;
    this.isRunning = false;
    if (this.rafId !== null) {
      window.cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    window.removeEventListener('resize', this._handleResize);
    document.removeEventListener('visibilitychange', this._handleVisibilityChange);
  }

  _handleVisibilityChange() {
    // Reset timestamp when returning to the tab so no large delta jump occurs.
    if (!document.hidden) {
      this.lastTimestamp = performance.now();
    }
  }

  _handleResize() {
    this.renderer.resize();
    if (!this.isRunning) {
      this.renderer.render({ fps: this.fps, elapsed: this.elapsed });
    }
  }

  /**
   * Handles keyboard input that controls game state transitions (start / pause).
   */
  _handleStateInput() {
    if (!this.inputManager || !this.stateManager) return;

    if (this.inputManager.isKeyPressed('KeyM')) {
      if (typeof this.onToggleMap === 'function') {
        this.onToggleMap();
      }
      return;
    }

    // Prevent menu/gameplay keys from bleeding through active modal overlays
    if (this.isOverlayBlocking()) return;

    const current = this.stateManager.getState();
    if (this.inputManager.isKeyPressed('KeyP') || this.inputManager.isKeyPressed('Escape')) {
      if (current === GameStates.PLAYING) {
        this.stateManager.transitionTo(GameStates.PAUSED);
      } else if (current === GameStates.PAUSED) {
        this.stateManager.transitionTo(GameStates.PLAYING);
      }
    } else if (this.inputManager.isKeyPressed('Enter')) {
      if (current === GameStates.MENU) {
        if (this.levelManager && !this.levelManager.currentLevel && this.levelManager.getLevelCount() > 0) {
          this.levelManager.loadLevel(this.levelManager.currentLevelNumber, this.renderer, this.stateManager);
        }
        this.stateManager.transitionTo(GameStates.PLAYING);
      } else if (current === GameStates.LEVEL_COMPLETE) {
        if (this.levelManager && this.levelManager.hasNextLevel()) {
          this.levelManager.advanceToNextLevel(this.renderer, this.stateManager);
          this.stateManager.transitionTo(GameStates.PLAYING, { level: this.levelManager.currentLevelNumber });
        } else {
          this.stateManager.transitionTo(GameStates.VICTORY);
        }
      } else if (current === GameStates.GAME_OVER) {
        if (this.levelManager) {
          this.levelManager.retryCurrentLevel(this.renderer, this.stateManager);
        }
        this.stateManager.transitionTo(GameStates.PLAYING);
      } else if (current === GameStates.VICTORY) {
        if (this.levelManager && this.levelManager.getLevelCount() > 0) {
          this.levelManager.loadLevel(1, this.renderer, this.stateManager);
        }
        this.stateManager.resetRun(1);
        this.stateManager.transitionTo(GameStates.PLAYING, { level: 1 });
      }
    } else if (this.inputManager.isKeyPressed('KeyR')) {
      if (current === GameStates.GAME_OVER || current === GameStates.PAUSED) {
        if (this.levelManager) {
          this.levelManager.retryCurrentLevel(this.renderer, this.stateManager);
        }
        this.stateManager.transitionTo(GameStates.PLAYING);
      }
    } else if (this.inputManager.isKeyPressed('KeyM')) {
      if (typeof this.onToggleMap === 'function') {
        this.onToggleMap();
      }
    }
  }

  /**
   * Applies active keyboard controls to the primary flywheel during PLAYING state.
   */
  _applySimulationInput(delta) {
    if (!this.inputManager) return;
    const flywheel = this.renderer.flywheels?.[0];
    if (!flywheel) return;

    const torqueStep = 4.5 * delta;
    if (this.inputManager.isKeyHeld('KeyW') || this.inputManager.isKeyHeld('ArrowUp')) {
      flywheel.accelerate(torqueStep);
    }
    if (this.inputManager.isKeyHeld('KeyS') || this.inputManager.isKeyHeld('ArrowDown')) {
      flywheel.decelerate(torqueStep);
    }
    if (this.inputManager.isKeyPressed('Space')) {
      flywheel.stop();
    }

    // Spotlight keyboard rotation (A/D, ArrowLeft/ArrowRight, J/L) and auto-sweep toggle (T)
    if (this.renderer.spotlight) {
      const spot = this.renderer.spotlight;
      const spotStep = 1.8 * delta;
      if (
        this.inputManager.isKeyHeld('KeyA') ||
        this.inputManager.isKeyHeld('ArrowLeft') ||
        this.inputManager.isKeyHeld('KeyJ')
      ) {
        spot.autoSweep = false;
        spot.setAngle(spot.targetAngle + spotStep);
      }
      if (
        this.inputManager.isKeyHeld('KeyD') ||
        this.inputManager.isKeyHeld('ArrowRight') ||
        this.inputManager.isKeyHeld('KeyL')
      ) {
        spot.autoSweep = false;
        spot.setAngle(spot.targetAngle - spotStep);
      }
      if (this.inputManager.isKeyPressed('KeyT')) {
        spot.toggleAutoSweep();
      }
    }

    // Quick bolometer vent/select keys: U (left BOL-L), O (right BOL-R)
    if (Array.isArray(this.renderer.bolometers)) {
      if (this.inputManager.isKeyPressed('KeyU') && this.renderer.bolometers[0]) {
        this.renderer.bolometers[0].coolDown(18);
      }
      if (this.inputManager.isKeyPressed('KeyO') && this.renderer.bolometers[1]) {
        this.renderer.bolometers[1].coolDown(18);
      }
    }

    // Aim radiant bolometer sensors and spotlight smoothly toward mouse position inside canvas
    const mouse = this.inputManager.getMousePosition();
    if (mouse.inside && Array.isArray(this.renderer.bolometers)) {
      for (const bol of this.renderer.bolometers) {
        if (typeof bol.aimAt === 'function') {
          bol.aimAt(mouse.x, mouse.y);
        }
      }
    }
    if (this.renderer.spotlight && mouse.inside && !this.renderer.spotlight.autoSweep) {
      const kbRotating =
        this.inputManager.isKeyHeld('KeyA') ||
        this.inputManager.isKeyHeld('KeyD') ||
        this.inputManager.isKeyHeld('KeyJ') ||
        this.inputManager.isKeyHeld('KeyL') ||
        this.inputManager.isKeyHeld('ArrowLeft') ||
        this.inputManager.isKeyHeld('ArrowRight');
      if (!kbRotating) {
        this.renderer.spotlight.aimAt(mouse.x, mouse.y);
      }
    }
    if (this.inputManager.isMousePressed(0) && typeof this.renderer.handleInteraction === 'function') {
      this.renderer.handleInteraction(mouse.x, mouse.y, true);
    }
  }

  /**
   * Advances one simulation step using delta time.
   * Only runs while PLAYING (or when no stateManager is attached).
   */
  stepSimulation(delta) {
    const shouldRun =
      (!this.stateManager || this.stateManager.is(GameStates.PLAYING)) && !this.isOverlayBlocking();
    if (!shouldRun) return false;

    this.elapsed += delta;

    if (this.stateManager) {
      this.stateManager.updateTime(delta);
    }

    this._applySimulationInput(delta);
    this.animations.update(delta);

    if (typeof this.onUpdate === 'function') {
      this.onUpdate(delta, this.elapsed);
    }

    if (typeof this.renderer.updateSimulation === 'function') {
      const simSnapshot = this.renderer.updateSimulation(delta);
      if (this.levelManager && this.levelManager.currentLevel) {
        const evalResult = this.levelManager.evaluate(delta, simSnapshot, this.renderer);
        simSnapshot.levelEvaluation = evalResult;
        if (this.stateManager && evalResult.scoreDelta > 0) {
          this.stateManager.addScore(evalResult.scoreDelta);
        }
        if (this.stateManager) {
          if (evalResult.status === 'COMPLETE') {
            const bonus = Math.round(evalResult.timeRemaining * 5 + 100);
            this.stateManager.addScore(bonus);
            const finalScore = this.stateManager.getSnapshot().score;
            this.levelManager.recordLevelCompletion(this.levelManager.currentLevelNumber, finalScore);
            const nextState = this.levelManager.hasNextLevel()
              ? GameStates.LEVEL_COMPLETE
              : GameStates.VICTORY;
            this.stateManager.transitionTo(nextState, {
              level: this.levelManager.currentLevelNumber,
              score: finalScore,
            });
          } else if (evalResult.status === 'FAILED') {
            this.stateManager.transitionTo(GameStates.GAME_OVER, {
              level: this.levelManager.currentLevelNumber,
              reason: evalResult.reason,
            });
          }
        }
      }
      if (this.stateManager && simSnapshot) {
        this.stateManager.updateSimulation(simSnapshot);
      }
    }

    return true;
  }

  _tick(timestamp) {
    if (!this.isRunning) return;

    const rawDelta = (timestamp - this.lastTimestamp) / 1000;
    this.lastTimestamp = timestamp;
    const delta = Math.min(Math.max(rawDelta, 0), this.maxDelta);

    // Update rolling FPS readout twice per second
    this._frameCount += 1;
    this._fpsTimer += rawDelta;
    if (this._fpsTimer >= 0.5) {
      this.fps = this._frameCount / this._fpsTimer;
      this._frameCount = 0;
      this._fpsTimer = 0;
    }

    this._handleStateInput();
    this.stepSimulation(delta);

    const stateSnapshot = this.stateManager ? this.stateManager.getSnapshot() : null;
    const inputSnapshot = this.inputManager ? this.inputManager.getSnapshot() : null;

    this.renderer.render({
      fps: this.fps,
      elapsed: this.elapsed,
      delta,
      state: stateSnapshot,
      input: inputSnapshot,
    });

    if (this.inputManager) {
      this.inputManager.endFrame();
    }

    this.rafId = window.requestAnimationFrame(this._tick);
  }
}
