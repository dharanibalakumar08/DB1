import { CONFIG } from '../core/config.js';
import { HiddenHeatSource } from '../simulation/heatSources.js?v=m16';
import { LEVEL_01 } from './level01.js?v=m22';
import { LEVEL_02 } from './level02.js?v=m23';
import { LEVEL_03 } from './level03.js?v=m30fix';
import { LEVEL_04 } from './level04.js?v=m25';
import { LEVEL_05 } from './level05.js?v=m30fix';

const STORAGE_KEY = 'dynamo_bolometer_campaign_v1';

/**
 * Central campaign manager: registers levels, configures chamber machinery per level,
 * evaluates objectives & win/loss conditions, and persists unlocked levels and high scores.
 */
export class LevelManager {
  constructor(options = {}) {
    this.levels = new Map();
    this.storageKey = options.storageKey ?? STORAGE_KEY;
    this.currentLevelNumber = CONFIG.gameplay.initialLevel;
    this.currentLevel = null;
    this.timeRemaining = 0;
    this.overheatTimer = 0;
    this.rpmHoldTimer = 0;
    this.lastEvaluation = null;

    this.progress = this._loadProgress();

    if (Array.isArray(options.levels)) {
      for (const lvl of options.levels) {
        this.registerLevel(lvl);
      }
    }
  }

  _loadProgress() {
    const fallback = { unlockedLevel: 1, highScores: {} };
    try {
      if (typeof window === 'undefined' || !window.localStorage) return fallback;
      const raw = window.localStorage.getItem(this.storageKey);
      if (!raw) return fallback;
      const parsed = JSON.parse(raw);
      return {
        unlockedLevel: Math.max(1, Number(parsed.unlockedLevel) || 1),
        highScores: parsed.highScores && typeof parsed.highScores === 'object' ? parsed.highScores : {},
      };
    } catch {
      return fallback;
    }
  }

  _saveProgress() {
    try {
      if (typeof window === 'undefined' || !window.localStorage) return;
      window.localStorage.setItem(this.storageKey, JSON.stringify(this.progress));
    } catch {
      // Ignore storage quota or private-mode errors
    }
  }

  getUnlockedLevel() {
    return this.progress.unlockedLevel;
  }

  getHighScore(levelNumber) {
    return Number(this.progress.highScores[String(levelNumber)] || 0);
  }

  recordLevelCompletion(levelNumber, score = 0) {
    const num = Math.max(1, Math.floor(levelNumber));
    const maxLevel = Math.max(this.levels.size, CONFIG.gameplay.totalLevels);
    if (num >= this.progress.unlockedLevel && num < maxLevel) {
      this.progress.unlockedLevel = num + 1;
    }
    const prev = this.getHighScore(num);
    if (score > prev) {
      this.progress.highScores[String(num)] = Math.round(score);
    }
    this._saveProgress();
  }

  registerLevel(levelDef) {
    if (!levelDef || !Number.isInteger(levelDef.number) || levelDef.number < 1) {
      throw new Error('Level definition requires a positive integer "number".');
    }
    this.levels.set(levelDef.number, levelDef);
    return levelDef;
  }

  getLevel(levelNumber) {
    return this.levels.get(levelNumber) ?? null;
  }

  getAllLevels() {
    return Array.from(this.levels.values()).sort((a, b) => a.number - b.number);
  }

  getLevelCount() {
    return this.levels.size;
  }

  hasNextLevel() {
    return this.levels.has(this.currentLevelNumber + 1);
  }

  canSelectLevel(levelNumber) {
    return this.levels.has(levelNumber) && levelNumber <= this.getUnlockedLevel();
  }

  advanceToNextLevel(renderer, stateManager = null) {
    if (!this.hasNextLevel()) return null;
    return this.loadLevel(this.currentLevelNumber + 1, renderer, stateManager);
  }

  retryCurrentLevel(renderer, stateManager = null) {
    return this.loadLevel(this.currentLevelNumber, renderer, stateManager);
  }

  /**
   * Applies a registered level configuration to the renderer and stateManager.
   */
  loadLevel(levelNumber, renderer, stateManager = null) {
    const level = this.getLevel(levelNumber);
    if (!level) {
      throw new Error(`Level ${levelNumber} is not registered.`);
    }

    this.currentLevelNumber = level.number;
    this.currentLevel = level;
    this.timeRemaining = level.timeLimit ?? 90;
    this.overheatTimer = 0;
    this.rpmHoldTimer = 0;
    this.lastEvaluation = null;

    if (renderer) {
      // Configure primary flywheel
      const fw = renderer.flywheels?.[0];
      if (fw && level.flywheel) {
        fw.angularVelocity = level.flywheel.initialVelocity ?? 1.2;
        fw.targetVelocity = fw.angularVelocity;
        fw.maxRpm = level.flywheel.maxRpm ?? CONFIG.flywheel.maxRpm;
        fw.safeRpm = level.flywheel.safeRpm ?? CONFIG.flywheel.safeRpm;
        fw.maxAngularVelocity = (fw.maxRpm * Math.PI * 2) / 60;
        fw.maxBackspinTorque = level.flywheel.maxBackspinTorque ?? CONFIG.flywheel.maxBackspinTorque;
        fw.inertia = level.flywheel.inertia ?? CONFIG.flywheel.inertia;
        fw.spikeMagnitude = level.flywheel.spikeMagnitude ?? (level.number >= 2 ? (level.number - 1) * 105 : 0);
        fw.spikeInterval = level.flywheel.spikeInterval ?? Math.max(4.5, 11 - level.number * 1.3);
        fw._spikeTimer = 0;
        fw._activeSpikeRemaining = 0;
        fw.activeSpikeTorque = 0;
        fw.appliedTorque = 0;
      }

      if (renderer.lighting && typeof renderer.lighting.setDarknessForLevel === 'function') {
        renderer.lighting.setDarknessForLevel(level.number);
      }

      // Configure bolometers
      if (Array.isArray(renderer.bolometers) && level.bolometers) {
        renderer.bolometers.forEach((bol, idx) => {
          const cfg = level.bolometers[idx] ?? level.bolometers[0] ?? {};
          bol.temperature = cfg.initialTempC ?? CONFIG.thermal.ambientTempC;
          bol.overheated = false;
          bol.overloadDuration = 0;
          bol.sensitivity = cfg.sensitivity ?? bol.sensitivity;
          bol.coolingRate = cfg.coolingRate ?? CONFIG.thermal.coolingRate;
          bol.heatGainFactor = cfg.heatGainFactor ?? CONFIG.thermal.heatGainFactor;
          bol.aimOffset = 0;
          bol.targetAimOffset = 0;
        });
      }

      // Configure spotlight
      if (renderer.spotlight && level.spotlight) {
        renderer.spotlight.autoSweep = Boolean(level.spotlight.autoSweep);
        renderer.spotlight.range = level.spotlight.range ?? 620;
        renderer.spotlight.angle = level.spotlight.initialAngle ?? Math.PI / 2;
        renderer.spotlight.targetAngle = renderer.spotlight.angle;
      }

      // Configure hidden heat sources
      if (Array.isArray(level.heatSources)) {
        renderer.hiddenHeatSources = level.heatSources.map((hs) => new HiddenHeatSource({ ...hs }));
      }

      // Reset coil output and signal processor
      if (renderer.coilOutput && typeof renderer.coilOutput.reset === 'function') {
        renderer.coilOutput.reset();
      }
      if (renderer.signalProcessor) {
        if (typeof renderer.signalProcessor.reset === 'function') {
          renderer.signalProcessor.reset();
        } else {
          renderer.signalProcessor.filteredSignal = 0;
          renderer.signalProcessor.peakSignal = 0;
          renderer.signalProcessor.detectedCount = 0;
          renderer.signalProcessor.lockedCount = 0;
        }
      }

      if (typeof renderer._registerMachineryInteractions === 'function') {
        renderer._registerMachineryInteractions();
      }
    }

    if (stateManager) {
      stateManager.setLevel(level.number);
    }

    return level;
  }

  /**
   * Evaluates current level objectives and fail conditions using delta time.
   */
  evaluate(deltaSeconds, simSnapshot = {}, renderer = null) {
    if (!this.currentLevel) {
      return {
        status: 'ACTIVE',
        reason: null,
        timeRemaining: 0,
        progress: 0,
        items: [],
        scoreDelta: 0,
      };
    }

    const level = this.currentLevel;
    this.timeRemaining = Math.max(0, this.timeRemaining - deltaSeconds);

    const absRpm = Math.abs(simSnapshot.rpm ?? 0);
    const bolometers = Array.isArray(simSnapshot.bolometers) ? simSnapshot.bolometers : [];
    const allOverheated = bolometers.length > 0 && bolometers.every((b) => b.overheated);
    const anyOverheated = bolometers.some((b) => b.overheated);

    if (allOverheated || (level.strictOverheat && anyOverheated)) {
      this.overheatTimer += deltaSeconds;
    } else {
      this.overheatTimer = Math.max(0, this.overheatTimer - deltaSeconds * 0.5);
    }

    const obj = level.objectives ?? {};
    const items = [];
    let completedCount = 0;
    let totalObjectives = 0;

    if (typeof obj.targetRpm === 'number') {
      totalObjectives += 1;
      const done = absRpm >= obj.targetRpm;
      if (done) completedCount += 1;
      items.push({
        label: `Reach ${obj.targetRpm} RPM`,
        done,
        detail: `${Math.round(absRpm)}/${obj.targetRpm}`,
      });
    }

    if (obj.rpmBand) {
      totalObjectives += 1;
      const inBand = absRpm >= obj.rpmBand.min && absRpm <= obj.rpmBand.max;
      if (inBand) {
        this.rpmHoldTimer += deltaSeconds;
      }
      const holdRequired = obj.rpmBand.holdSeconds ?? 5;
      const done = this.rpmHoldTimer >= holdRequired;
      if (done) completedCount += 1;
      items.push({
        label: `Hold ${obj.rpmBand.min}-${obj.rpmBand.max} RPM`,
        done,
        detail: `${this.rpmHoldTimer.toFixed(1)}/${holdRequired}s`,
      });
    }

    if (typeof obj.targetEnergyKwh === 'number') {
      totalObjectives += 1;
      const energy = simSnapshot.coilEnergyKwh ?? 0;
      const done = energy >= obj.targetEnergyKwh;
      if (done) completedCount += 1;
      items.push({
        label: `Generate ${obj.targetEnergyKwh.toFixed(3)} kWh`,
        done,
        detail: `${energy.toFixed(3)}/${obj.targetEnergyKwh.toFixed(3)}`,
      });
    }

    if (typeof obj.discoverHeatSources === 'number') {
      totalObjectives += 1;
      const found = simSnapshot.discoveredHeatSources ?? 0;
      const done = found >= obj.discoverHeatSources;
      if (done) completedCount += 1;
      items.push({
        label: `Discover ${obj.discoverHeatSources} Heat Sources`,
        done,
        detail: `${found}/${obj.discoverHeatSources}`,
      });
    }

    if (typeof obj.requireLockedSignal === 'number') {
      totalObjectives += 1;
      const locked = renderer?.signalProcessor?.lockedCount ?? 0;
      const done = locked >= obj.requireLockedSignal;
      if (done) completedCount += 1;
      items.push({
        label: `Lock ${obj.requireLockedSignal} Thermal Signal`,
        done,
        detail: `${locked}/${obj.requireLockedSignal}`,
      });
    }

    const progress = totalObjectives > 0 ? completedCount / totalObjectives : 1;
    const maxOverheatSeconds = level.maxOverheatSeconds ?? 6;

    let status = 'ACTIVE';
    let reason = null;

    if (totalObjectives > 0 && completedCount === totalObjectives) {
      status = 'COMPLETE';
      reason = 'ALL_OBJECTIVES_COMPLETE';
    } else if (this.overheatTimer >= maxOverheatSeconds) {
      status = 'FAILED';
      reason = 'THERMAL_MELTDOWN';
    } else if (this.timeRemaining <= 0) {
      status = 'FAILED';
      reason = 'TIME_EXPIRED';
    }

    // Score delta: reward safe operation during active play
    const scoreDelta =
      status === 'ACTIVE' && !anyOverheated
        ? CONFIG.gameplay.scorePerSecondBalanced * deltaSeconds
        : 0;

    this.lastEvaluation = {
      levelNumber: level.number,
      levelName: level.name,
      status,
      reason,
      timeRemaining: this.timeRemaining,
      overheatTimer: this.overheatTimer,
      maxOverheatSeconds,
      progress,
      items,
      scoreDelta,
    };
    return this.lastEvaluation;
  }
}

/**
 * Factory creating a LevelManager pre-loaded with all five campaign levels.
 */
export function createCampaignLevelManager(options = {}) {
  return new LevelManager({
    ...options,
    levels: [LEVEL_01, LEVEL_02, LEVEL_03, LEVEL_04, LEVEL_05],
  });
}
