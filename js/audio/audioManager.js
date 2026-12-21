/**
 * Zero-dependency Web Audio API synthesizer for original industrial game sound effects.
 * Respects browser autoplay restrictions (unlocks only after a user gesture) and
 * honors masterVolume, sfxVolume, and muted settings with overlap throttling.
 */
export const SOUND_PRESETS = Object.freeze({
  startup: { freq: 130, endFreq: 240, duration: 0.25, type: 'sawtooth', gain: 0.16 },
  brake: { freq: 220, endFreq: 85, duration: 0.22, type: 'triangle', gain: 0.18 },
  coil: { freq: 320, endFreq: 360, duration: 0.12, type: 'sine', gain: 0.12 },
  detect: { freq: 580, endFreq: 760, duration: 0.14, type: 'sine', gain: 0.15 },
  warning: { freq: 440, endFreq: 390, duration: 0.18, type: 'square', gain: 0.12 },
  overheat: { freq: 290, endFreq: 180, duration: 0.3, type: 'sawtooth', gain: 0.18 },
  cooling: { freq: 480, endFreq: 260, duration: 0.2, type: 'triangle', gain: 0.14 },
  levelComplete: { freq: 440, endFreq: 880, duration: 0.35, type: 'sine', gain: 0.2 },
  gameOver: { freq: 260, endFreq: 110, duration: 0.4, type: 'sawtooth', gain: 0.2 },
  victory: { freq: 523, endFreq: 1046, duration: 0.45, type: 'triangle', gain: 0.22 },
});

export class AudioManager {
  constructor(options = {}) {
    this.masterVolume = options.masterVolume ?? 0.7;
    this.sfxVolume = options.sfxVolume ?? 0.8;
    this.muted = options.muted ?? false;
    this.minIntervalMs = options.minIntervalMs ?? 75;
    this._ctx = null;
    this._unlocked = false;
    this._lastPlayed = new Map();
  }

  applySettings(settings = {}) {
    if (typeof settings.masterVolume === 'number') {
      this.masterVolume = Math.max(0, Math.min(1, settings.masterVolume));
    }
    if (typeof settings.sfxVolume === 'number') {
      this.sfxVolume = Math.max(0, Math.min(1, settings.sfxVolume));
    }
    if (typeof settings.muted === 'boolean') {
      this.muted = settings.muted;
    }
  }

  getEffectiveGain(baseGain = 0.15) {
    if (this.muted) return 0;
    return Math.max(0, Math.min(1, baseGain * this.masterVolume * this.sfxVolume));
  }

  /**
   * Unlocks Web Audio context safely on first user gesture.
   */
  unlock() {
    if (this._unlocked) return true;
    try {
      const AudioCtx = typeof window !== 'undefined' && (window.AudioContext || window.webkitAudioContext);
      if (!AudioCtx) return false;
      if (!this._ctx) this._ctx = new AudioCtx();
      if (this._ctx.state === 'suspended') {
        this._ctx.resume().catch(() => {});
      }
      this._unlocked = true;
      return true;
    } catch {
      return false;
    }
  }

  /**
   * Plays a named industrial sound effect if unlocked, unmuted, and not throttled.
   */
  play(name, nowMs = Date.now()) {
    const preset = SOUND_PRESETS[name];
    if (!preset) return false;

    const gainVal = this.getEffectiveGain(preset.gain);
    if (gainVal <= 0.001) return false;

    const prev = this._lastPlayed.get(name) ?? 0;
    if (nowMs - prev < this.minIntervalMs) return false;
    this._lastPlayed.set(name, nowMs);

    if (!this._ctx || !this._unlocked) return false;

    try {
      const now = this._ctx.currentTime;
      const osc = this._ctx.createOscillator();
      const gain = this._ctx.createGain();
      osc.type = preset.type;
      osc.frequency.setValueAtTime(preset.freq, now);
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, preset.endFreq), now + preset.duration);

      gain.gain.setValueAtTime(gainVal, now);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + preset.duration);

      osc.connect(gain);
      gain.connect(this._ctx.destination);
      osc.start(now);
      osc.stop(now + preset.duration);
      return true;
    } catch {
      return false;
    }
  }
}
