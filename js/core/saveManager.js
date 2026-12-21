const SAVE_STORAGE_KEY = 'dynamo_bolometer_save_v1';
const SAVE_SCHEMA_VERSION = 1;

export function createDefaultSaveData() {
  return {
    version: SAVE_SCHEMA_VERSION,
    unlockedLevel: 1,
    highScores: {},
    achievements: [],
    tutorialCompleted: false,
    updatedAt: null,
  };
}

export function sanitizeSaveData(raw) {
  const base = createDefaultSaveData();
  if (!raw || typeof raw !== 'object') return base;

  const unlocked = Number(raw.unlockedLevel);
  base.unlockedLevel = Number.isInteger(unlocked) && unlocked >= 1 && unlocked <= 5 ? unlocked : 1;

  if (raw.highScores && typeof raw.highScores === 'object') {
    for (const [k, v] of Object.entries(raw.highScores)) {
      const score = Number(v);
      if (Number.isFinite(score) && score >= 0) {
        base.highScores[String(k)] = Math.round(score);
      }
    }
  }

  if (Array.isArray(raw.achievements)) {
    base.achievements = Array.from(new Set(raw.achievements.filter((a) => typeof a === 'string')));
  }

  base.tutorialCompleted = Boolean(raw.tutorialCompleted);
  base.updatedAt = typeof raw.updatedAt === 'string' ? raw.updatedAt : null;
  return base;
}

/**
 * Robust campaign save/load manager with schema validation, corruption recovery,
 * and safe reset-with-confirmation support.
 */
export class SaveManager {
  constructor(options = {}) {
    this.storageKey = options.storageKey ?? SAVE_STORAGE_KEY;
    this.lastStatus = 'READY';
    this.data = this.load();
  }

  load() {
    try {
      if (typeof window === 'undefined' || !window.localStorage) {
        this.lastStatus = 'NO_STORAGE';
        return createDefaultSaveData();
      }
      const raw = window.localStorage.getItem(this.storageKey);
      if (!raw) {
        this.lastStatus = 'INITIALIZED';
        return createDefaultSaveData();
      }
      const parsed = JSON.parse(raw);
      const clean = sanitizeSaveData(parsed);
      this.lastStatus = 'LOADED';
      return clean;
    } catch {
      this.lastStatus = 'RECOVERED_FROM_CORRUPT_DATA';
      return createDefaultSaveData();
    }
  }

  save(partial = {}) {
    this.data = sanitizeSaveData({
      ...this.data,
      ...partial,
      updatedAt: new Date().toISOString(),
    });
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        window.localStorage.setItem(this.storageKey, JSON.stringify(this.data));
        this.lastStatus = 'SAVED';
      }
    } catch {
      this.lastStatus = 'SAVE_ERROR';
    }
    return this.getSnapshot();
  }

  reset(confirmed = false) {
    if (!confirmed) {
      this.lastStatus = 'RESET_CANCELLED';
      return false;
    }
    this.data = createDefaultSaveData();
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        window.localStorage.removeItem(this.storageKey);
      }
    } catch {
      // Ignore storage errors
    }
    this.lastStatus = 'RESET_COMPLETE';
    return true;
  }

  getSnapshot() {
    return {
      ...this.data,
      highScores: { ...this.data.highScores },
      achievements: [...this.data.achievements],
    };
  }
}
