/**
 * Standard easing functions accepting normalized time t in [0, 1].
 */
export const Easing = Object.freeze({
  linear: (t) => t,
  easeIn: (t) => t * t,
  easeOut: (t) => t * (2 - t),
  easeInOut: (t) => (t < 0.5 ? 2 * t * t : -1 + (4 - 2 * t) * t),
});

function clamp01(value) {
  if (value <= 0) return 0;
  if (value >= 1) return 1;
  return value;
}

/**
 * Reusable delta-time-based tween supporting one-shot, looping, and reversible (yoyo) modes.
 */
export class Tween {
  constructor(options = {}) {
    this.from = options.from ?? 0;
    this.to = options.to ?? 1;
    this.duration = Math.max(0.0001, options.duration ?? 1);
    this.easing = typeof options.easing === 'function' ? options.easing : Easing.linear;
    this.loop = Boolean(options.loop);
    this.yoyo = Boolean(options.yoyo);
    this.onUpdate = typeof options.onUpdate === 'function' ? options.onUpdate : null;
    this.onComplete = typeof options.onComplete === 'function' ? options.onComplete : null;

    this.elapsed = 0;
    this.direction = 1;
    this.completed = false;
    this.value = this.from;
  }

  reset() {
    this.elapsed = 0;
    this.direction = 1;
    this.completed = false;
    this.value = this.from;
    return this;
  }

  getProgress() {
    return clamp01(this.elapsed / this.duration);
  }

  update(deltaSeconds) {
    if (this.completed || typeof deltaSeconds !== 'number' || deltaSeconds <= 0) {
      return this.value;
    }

    this.elapsed += deltaSeconds * this.direction;

    if (this.elapsed >= this.duration) {
      if (this.loop) {
        if (this.yoyo) {
          this.elapsed = this.duration - (this.elapsed - this.duration);
          this.direction = -1;
        } else {
          this.elapsed %= this.duration;
        }
      } else {
        this.elapsed = this.duration;
        this.completed = true;
      }
    } else if (this.elapsed <= 0 && this.direction === -1) {
      if (this.loop) {
        this.elapsed = -this.elapsed;
        this.direction = 1;
      } else {
        this.elapsed = 0;
        this.completed = true;
      }
    }

    const t = this.getProgress();
    const eased = this.easing(t);
    this.value = this.from + (this.to - this.from) * eased;

    if (this.onUpdate) {
      this.onUpdate(this.value, t);
    }
    if (this.completed && this.onComplete) {
      this.onComplete(this.value);
    }

    return this.value;
  }
}

/**
 * Manages a collection of active Tween instances updated with clamped delta time.
 */
export class AnimationManager {
  constructor() {
    this._tweens = new Set();
  }

  add(tween) {
    this._tweens.add(tween);
    return tween;
  }

  remove(tween) {
    this._tweens.delete(tween);
  }

  clear() {
    this._tweens.clear();
  }

  get count() {
    return this._tweens.size;
  }

  update(deltaSeconds) {
    for (const tween of this._tweens) {
      tween.update(deltaSeconds);
      if (tween.completed && !tween.loop) {
        this._tweens.delete(tween);
      }
    }
  }
}
