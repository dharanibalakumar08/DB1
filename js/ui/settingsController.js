const SETTINGS_STORAGE_KEY = 'dynamo_bolometer_settings_v1';

export const DEFAULT_SETTINGS = Object.freeze({
  masterVolume: 0.7,
  sfxVolume: 0.8,
  musicVolume: 0.5,
  muted: false,
  reducedEffects: false,
  highContrast: false,
});

function clampUnit(val, fallback) {
  if (typeof val !== 'number' || !Number.isFinite(val)) return fallback;
  return Math.max(0, Math.min(1, val));
}

export function sanitizeSettings(raw = {}) {
  if (!raw || typeof raw !== 'object') return { ...DEFAULT_SETTINGS };
  return {
    masterVolume: clampUnit(raw.masterVolume, DEFAULT_SETTINGS.masterVolume),
    sfxVolume: clampUnit(raw.sfxVolume, DEFAULT_SETTINGS.sfxVolume),
    musicVolume: clampUnit(raw.musicVolume, DEFAULT_SETTINGS.musicVolume),
    muted: typeof raw.muted === 'boolean' ? raw.muted : DEFAULT_SETTINGS.muted,
    reducedEffects: typeof raw.reducedEffects === 'boolean' ? raw.reducedEffects : DEFAULT_SETTINGS.reducedEffects,
    highContrast: typeof raw.highContrast === 'boolean' ? raw.highContrast : DEFAULT_SETTINGS.highContrast,
  };
}

/**
 * Manages validated, persistent player preferences with live change listeners and dialog UI.
 */
export class SettingsController {
  constructor(containerEl, options = {}) {
    this.containerEl = containerEl ?? null;
    this.storageKey = options.storageKey ?? SETTINGS_STORAGE_KEY;
    this.onClose = options.onClose ?? null;
    this._listeners = new Set();
    this._open = false;
    this.settings = this._load();
    this.applyToDocument();
  }

  _load() {
    try {
      if (typeof window === 'undefined' || !window.localStorage) return { ...DEFAULT_SETTINGS };
      const raw = window.localStorage.getItem(this.storageKey);
      if (!raw) return { ...DEFAULT_SETTINGS };
      return sanitizeSettings(JSON.parse(raw));
    } catch {
      return { ...DEFAULT_SETTINGS };
    }
  }

  _save() {
    try {
      if (typeof window === 'undefined' || !window.localStorage) return;
      window.localStorage.setItem(this.storageKey, JSON.stringify(this.settings));
    } catch {
      // Ignore storage errors
    }
  }

  getSettings() {
    return { ...this.settings };
  }

  update(partial = {}) {
    this.settings = sanitizeSettings({ ...this.settings, ...partial });
    this._save();
    this.applyToDocument();
    this._emit();
    return this.getSettings();
  }

  restoreDefaults() {
    this.settings = { ...DEFAULT_SETTINGS };
    this._save();
    this.applyToDocument();
    this._emit();
    if (this._open) this.render();
    return this.getSettings();
  }

  applyToDocument() {
    if (typeof document === 'undefined' || !document.documentElement) return;
    document.documentElement.classList.toggle('high-contrast', this.settings.highContrast);
    document.documentElement.classList.toggle('reduced-effects', this.settings.reducedEffects);
  }

  subscribe(listener) {
    if (typeof listener !== 'function') return () => {};
    this._listeners.add(listener);
    return () => this._listeners.delete(listener);
  }

  _emit() {
    const snap = this.getSettings();
    for (const fn of this._listeners) fn(snap);
  }

  isOpen() {
    return this._open;
  }

  open() {
    this._open = true;
    this.render();
  }

  close() {
    this._open = false;
    if (this.containerEl) {
      this.containerEl.innerHTML = '';
      this.containerEl.classList.remove('active');
    }
    if (typeof this.onClose === 'function') this.onClose();
  }

  render() {
    if (!this.containerEl || !this._open) return;
    const s = this.settings;
    this.containerEl.classList.add('active');
    this.containerEl.innerHTML = `
      <div class="db-panel" role="dialog" aria-label="Game Settings">
        <h2>SETTINGS &amp; PREFERENCES</h2>
        <div style="display:flex;flex-direction:column;gap:10px;text-align:left;margin-bottom:16px;font-size:12px;">
          <label>Master Volume: <input type="range" min="0" max="1" step="0.05" value="${s.masterVolume}" data-set="masterVolume" /></label>
          <label>SFX Volume: <input type="range" min="0" max="1" step="0.05" value="${s.sfxVolume}" data-set="sfxVolume" /></label>
          <label>Music Volume: <input type="range" min="0" max="1" step="0.05" value="${s.musicVolume}" data-set="musicVolume" /></label>
          <label><input type="checkbox" ${s.muted ? 'checked' : ''} data-set="muted" /> Mute All Audio</label>
          <label><input type="checkbox" ${s.reducedEffects ? 'checked' : ''} data-set="reducedEffects" /> Reduced Visual Effects</label>
          <label><input type="checkbox" ${s.highContrast ? 'checked' : ''} data-set="highContrast" /> High-Contrast Interface</label>
        </div>
        <div class="db-actions">
          <button class="db-btn" data-set-act="defaults">RESTORE DEFAULTS</button>
          <button class="db-btn db-primary" data-set-act="close">DONE</button>
        </div>
      </div>`;

    this.containerEl.querySelectorAll('[data-set]').forEach((input) => {
      input.addEventListener('change', () => {
        const key = input.getAttribute('data-set');
        const val = input.type === 'checkbox' ? input.checked : Number(input.value);
        this.update({ [key]: val });
      });
    });
    const defBtn = this.containerEl.querySelector('[data-set-act="defaults"]');
    if (defBtn) defBtn.addEventListener('click', () => this.restoreDefaults());
    const closeBtn = this.containerEl.querySelector('[data-set-act="close"]');
    if (closeBtn) closeBtn.addEventListener('click', () => this.close());
  }
}
