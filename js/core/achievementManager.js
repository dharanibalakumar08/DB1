export const ACHIEVEMENTS = Object.freeze([
  { id: 'LVL_1_CLEAR', title: 'Turbine Apprentice', desc: 'Complete Level 1: Introductory Turbine Chamber.' },
  { id: 'LVL_2_CLEAR', title: 'Flywheel Operator', desc: 'Complete Level 2: Flywheel Challenge.' },
  { id: 'LVL_3_CLEAR', title: 'Thermal Tracker', desc: 'Complete Level 3: Thermal Detection.' },
  { id: 'LVL_4_CLEAR', title: 'Cool Under Pressure', desc: 'Complete Level 4: Torque and Overheating.' },
  { id: 'LVL_5_CLEAR', title: 'Master of the Dynamo', desc: 'Complete Level 5 and achieve Campaign Victory.' },
  { id: 'THERMAL_LOCK', title: 'Signal Locked', desc: 'Achieve a LOCKED thermal signal on a hidden heat source.' },
  { id: 'SAFE_HANDS', title: 'Thermal Discipline', desc: 'Finish a level without either bolometer overheating.' },
  { id: 'HIGH_OUTPUT', title: 'Grid Surge', desc: 'Generate at least 25 kW of instantaneous flywheel coil output.' },
]);

/**
 * Tracks gameplay-earned achievements, prevents duplicate rewards, and persists via SaveManager.
 */
export class AchievementManager {
  constructor(options = {}) {
    this.saveManager = options.saveManager ?? null;
    this.onUnlock = options.onUnlock ?? null;
    this.unlocked = new Set(
      this.saveManager ? this.saveManager.getSnapshot().achievements : (options.initialUnlocked ?? [])
    );
    this.recentUnlocks = [];
  }

  isUnlocked(id) {
    return this.unlocked.has(id);
  }

  unlock(id) {
    const def = ACHIEVEMENTS.find((a) => a.id === id);
    if (!def || this.unlocked.has(id)) return null;

    this.unlocked.add(id);
    this.recentUnlocks.push(def);
    if (this.saveManager) {
      this.saveManager.save({ achievements: Array.from(this.unlocked) });
    }
    if (typeof this.onUnlock === 'function') {
      this.onUnlock(def);
    }
    return def;
  }

  evaluateGameplayEvent(event = {}) {
    const newlyUnlocked = [];
    const tryUnlock = (id) => {
      const u = this.unlock(id);
      if (u) newlyUnlocked.push(u);
    };

    if (event.type === 'LEVEL_COMPLETE' || event.type === 'VICTORY') {
      const lvl = Number(event.level);
      if (lvl >= 1 && lvl <= 5) tryUnlock(`LVL_${lvl}_CLEAR`);
      if (event.overheatOccurred === false) tryUnlock('SAFE_HANDS');
    }
    if (event.signalQuality === 'LOCKED') {
      tryUnlock('THERMAL_LOCK');
    }
    if (typeof event.gridOutputKw === 'number' && event.gridOutputKw >= 25) {
      tryUnlock('HIGH_OUTPUT');
    }
    return newlyUnlocked;
  }

  getAllWithStatus() {
    return ACHIEVEMENTS.map((a) => ({
      ...a,
      unlocked: this.unlocked.has(a.id),
    }));
  }
}
