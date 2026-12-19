/**
 * Centralized game states for DYNAMO BOLOMETER.
 */
export const GameStates = Object.freeze({
  BOOT: 'BOOT',
  MENU: 'MENU',
  PLAYING: 'PLAYING',
  PAUSED: 'PAUSED',
  LEVEL_COMPLETE: 'LEVEL_COMPLETE',
  GAME_OVER: 'GAME_OVER',
  VICTORY: 'VICTORY',
});

/**
 * Allowed state transition graph to prevent invalid jumps.
 */
export const ALLOWED_TRANSITIONS = Object.freeze({
  [GameStates.BOOT]: [GameStates.MENU],
  [GameStates.MENU]: [GameStates.PLAYING],
  [GameStates.PLAYING]: [
    GameStates.PAUSED,
    GameStates.LEVEL_COMPLETE,
    GameStates.GAME_OVER,
    GameStates.VICTORY,
    GameStates.MENU,
  ],
  [GameStates.PAUSED]: [GameStates.PLAYING, GameStates.MENU],
  [GameStates.LEVEL_COMPLETE]: [GameStates.PLAYING, GameStates.VICTORY, GameStates.MENU],
  [GameStates.GAME_OVER]: [GameStates.PLAYING, GameStates.MENU],
  [GameStates.VICTORY]: [GameStates.PLAYING, GameStates.MENU],
});

function createDefaultSimulationData() {
  return {
    rpm: 0,
    backspinTorque: 0,
    bolometerHeat: 0,
    gridOutputKw: 0,
    spotlightAngle: 0,
    activeSensors: 0,
  };
}

/**
 * Centralized, observable state store with validated transitions.
 */
export class GameStateManager {
  constructor(initialState = GameStates.BOOT) {
    if (!Object.values(GameStates).includes(initialState)) {
      throw new Error(`Invalid initial state: ${initialState}`);
    }

    this._state = initialState;
    this._listeners = new Set();
    this.data = {
      level: 1,
      score: 0,
      elapsedTime: 0,
      levelTime: 0,
      simulation: createDefaultSimulationData(),
    };
  }

  getState() {
    return this._state;
  }

  is(state) {
    return this._state === state;
  }

  canTransitionTo(nextState) {
    if (!Object.values(GameStates).includes(nextState)) {
      return false;
    }
    if (nextState === this._state) {
      return false;
    }
    const allowed = ALLOWED_TRANSITIONS[this._state] || [];
    return allowed.includes(nextState);
  }

  /**
   * Attempts a validated state transition. Returns true if changed, false otherwise.
   */
  transitionTo(nextState, context = {}) {
    if (!this.canTransitionTo(nextState)) {
      console.warn(`Invalid state transition blocked: ${this._state} -> ${nextState}`);
      return false;
    }

    const previousState = this._state;
    this._state = nextState;

    if (nextState === GameStates.PLAYING && (previousState === GameStates.MENU || previousState === GameStates.GAME_OVER || previousState === GameStates.VICTORY)) {
      this.data.levelTime = 0;
      if (typeof context.level === 'number') {
        this.data.level = context.level;
      }
      if (previousState !== GameStates.PAUSED) {
        this.data.simulation = createDefaultSimulationData();
      }
    }

    this._emit({ previousState, currentState: nextState, context });
    return true;
  }

  setLevel(level) {
    if (Number.isInteger(level) && level >= 1) {
      this.data.level = level;
    }
  }

  addScore(points) {
    if (typeof points === 'number' && Number.isFinite(points)) {
      this.data.score = Math.max(0, this.data.score + points);
    }
  }

  resetRun(level = 1) {
    this.data.level = Math.max(1, Math.floor(level));
    this.data.score = 0;
    this.data.elapsedTime = 0;
    this.data.levelTime = 0;
    this.data.simulation = createDefaultSimulationData();
  }

  updateTime(deltaSeconds) {
    if (typeof deltaSeconds !== 'number' || deltaSeconds <= 0) return;
    if (this._state === GameStates.PLAYING) {
      this.data.elapsedTime += deltaSeconds;
      this.data.levelTime += deltaSeconds;
    }
  }

  updateSimulation(partial = {}) {
    if (!partial || typeof partial !== 'object') return;
    Object.assign(this.data.simulation, partial);
  }

  getSnapshot() {
    return {
      state: this._state,
      level: this.data.level,
      score: this.data.score,
      elapsedTime: this.data.elapsedTime,
      levelTime: this.data.levelTime,
      simulation: { ...this.data.simulation },
    };
  }

  subscribe(listener) {
    if (typeof listener !== 'function') {
      throw new Error('State listener must be a function.');
    }
    this._listeners.add(listener);
    return () => this._listeners.delete(listener);
  }

  _emit(change) {
    for (const listener of this._listeners) {
      listener(change, this.getSnapshot());
    }
  }
}
