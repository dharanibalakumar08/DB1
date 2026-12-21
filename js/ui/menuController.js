import { GameStates } from '../core/state.js';

/**
 * Manages interactive industrial campaign overlays inside #ui-overlay:
 * MENU (with level select), PAUSED, LEVEL_COMPLETE, GAME_OVER, and VICTORY.
 */
export class MenuController {
  constructor(overlayEl, { stateManager, levelManager, renderer, tutorialController, helpController, settingsController } = {}) {
    this.overlayEl = overlayEl ?? null;
    this.stateManager = stateManager ?? null;
    this.levelManager = levelManager ?? null;
    this.renderer = renderer ?? null;
    this.tutorialController = tutorialController ?? null;
    this.helpController = helpController ?? null;
    this.settingsController = settingsController ?? null;
    this._unsubscribe = null;
  }

  attach() {
    if (!this.overlayEl || !this.stateManager) return;
    this.render(this.stateManager.getSnapshot());
    this._unsubscribe = this.stateManager.subscribe((_change, snapshot) => {
      this.render(snapshot);
    });
  }

  destroy() {
    if (this._unsubscribe) {
      this._unsubscribe();
      this._unsubscribe = null;
    }
    if (this.overlayEl) {
      this.overlayEl.innerHTML = '';
    }
  }

  startLevel(levelNumber) {
    if (!this.levelManager || !this.stateManager) return false;
    if (!this.levelManager.canSelectLevel(levelNumber)) return false;
    this.levelManager.loadLevel(levelNumber, this.renderer, this.stateManager);
    return this.stateManager.transitionTo(GameStates.PLAYING, { level: levelNumber });
  }

  render(snapshot) {
    if (!this.overlayEl || !snapshot) return;
    const state = snapshot.state;

    if (state === GameStates.PLAYING || state === GameStates.BOOT) {
      this.overlayEl.innerHTML = '';
      this.overlayEl.classList.remove('active');
      return;
    }

    this.overlayEl.classList.add('active');
    const levels = this.levelManager ? this.levelManager.getAllLevels() : [];
    const unlocked = this.levelManager ? this.levelManager.getUnlockedLevel() : 1;
    const currentLvl = this.levelManager?.currentLevel;

    if (state === GameStates.MENU) {
      const levelButtons = levels
        .map((lvl) => {
          const isUnlocked = lvl.number <= unlocked;
          const best = this.levelManager.getHighScore(lvl.number);
          return `<button class="db-level-btn" data-level="${lvl.number}" ${isUnlocked ? '' : 'disabled'}>
            LVL ${lvl.number}: ${lvl.name}${best > 0 ? ` (BEST ${best})` : ''}${isUnlocked ? '' : ' [LOCKED]'}
          </button>`;
        })
        .join('');

      this.overlayEl.innerHTML = `
        <div class="db-panel">
          <h2>DYNAMO BOLOMETER</h2>
          <p class="db-sub">5-Level Hydroelectric Turbine Campaign</p>
          <div class="db-levels">${levelButtons}</div>
          <div class="db-actions">
            <button class="db-btn db-primary" data-action="start" aria-label="Start Campaign">START CAMPAIGN (ENTER)</button>
            <button class="db-btn" data-action="tutorial" aria-label="Open Tutorial">TUTORIAL</button>
            <button class="db-btn" data-action="help" aria-label="Open Controls and Help">HELP</button>
            <button class="db-btn" data-action="settings" aria-label="Open Settings">SETTINGS</button>
          </div>
        </div>`;
    } else if (state === GameStates.PAUSED) {
      this.overlayEl.innerHTML = `
        <div class="db-panel">
          <h2>SIMULATION PAUSED</h2>
          <p class="db-sub">${currentLvl ? `Level ${currentLvl.number}: ${currentLvl.name}` : ''}</p>
          <div class="db-actions">
            <button class="db-btn db-primary" data-action="resume" aria-label="Resume Simulation">RESUME (P)</button>
            <button class="db-btn" data-action="retry" aria-label="Retry Level">RETRY LEVEL (R)</button>
            <button class="db-btn" data-action="help" aria-label="Open Controls and Help">HELP</button>
            <button class="db-btn" data-action="settings" aria-label="Open Settings">SETTINGS</button>
            <button class="db-btn" data-action="menu" aria-label="Return to Main Menu">MAIN MENU</button>
          </div>
        </div>`;
    } else if (state === GameStates.LEVEL_COMPLETE) {
      this.overlayEl.innerHTML = `
        <div class="db-panel">
          <h2>LEVEL ${snapshot.level} COMPLETE</h2>
          <p class="db-sub">Score: ${Math.round(snapshot.score)}</p>
          <div class="db-actions">
            <button class="db-btn db-primary" data-action="next">NEXT LEVEL (ENTER)</button>
            <button class="db-btn" data-action="menu">MAIN MENU</button>
          </div>
        </div>`;
    } else if (state === GameStates.GAME_OVER) {
      const reason = this.levelManager?.lastEvaluation?.reason ?? 'OBJECTIVE FAILED';
      this.overlayEl.innerHTML = `
        <div class="db-panel">
          <h2>CHAMBER FAILURE</h2>
          <p class="db-sub">Cause: ${reason.replace(/_/g, ' ')}</p>
          <div class="db-actions">
            <button class="db-btn db-primary" data-action="retry">RETRY LEVEL (ENTER)</button>
            <button class="db-btn" data-action="menu">MAIN MENU</button>
          </div>
        </div>`;
    } else if (state === GameStates.VICTORY) {
      this.overlayEl.innerHTML = `
        <div class="db-panel">
          <h2>CAMPAIGN VICTORY</h2>
          <p class="db-sub">All 5 Turbine Chambers Stabilized! Final Score: ${Math.round(snapshot.score)}</p>
          <div class="db-actions">
            <button class="db-btn db-primary" data-action="restart">PLAY AGAIN (ENTER)</button>
            <button class="db-btn" data-action="menu">MAIN MENU</button>
          </div>
        </div>`;
    }

    this._bindButtons();
  }

  _bindButtons() {
    if (!this.overlayEl) return;
    this.overlayEl.querySelectorAll('[data-level]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const num = Number(btn.getAttribute('data-level'));
        this.startLevel(num);
      });
    });

    const action = (name, fn) => {
      const el = this.overlayEl.querySelector(`[data-action="${name}"]`);
      if (el) el.addEventListener('click', fn);
    };

    action('start', () => this.startLevel(this.levelManager?.currentLevelNumber ?? 1));
    action('tutorial', () => {
      if (this.tutorialController) this.tutorialController.replay();
    });
    action('help', () => {
      if (this.helpController) this.helpController.open();
    });
    action('settings', () => {
      if (this.settingsController) this.settingsController.open();
    });
    action('resume', () => this.stateManager.transitionTo(GameStates.PLAYING));
    action('retry', () => {
      if (this.levelManager) this.levelManager.retryCurrentLevel(this.renderer, this.stateManager);
      this.stateManager.transitionTo(GameStates.PLAYING);
    });
    action('next', () => {
      if (this.levelManager && this.levelManager.hasNextLevel()) {
        this.levelManager.advanceToNextLevel(this.renderer, this.stateManager);
        this.stateManager.transitionTo(GameStates.PLAYING, { level: this.levelManager.currentLevelNumber });
      }
    });
    action('restart', () => {
      if (this.levelManager) this.levelManager.loadLevel(1, this.renderer, this.stateManager);
      this.stateManager.resetRun(1);
      this.stateManager.transitionTo(GameStates.PLAYING, { level: 1 });
    });
    action('menu', () => this.stateManager.transitionTo(GameStates.MENU));
  }
}
