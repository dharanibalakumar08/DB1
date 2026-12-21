const HINTS_STORAGE_KEY = 'dynamo_bolometer_hints_v1';

export const CONTROLS_REFERENCE = Object.freeze([
  { keys: 'W / Up', action: 'Increase flywheel RPM (CW)' },
  { keys: 'S / Down', action: 'Decrease flywheel RPM' },
  { keys: 'A / D / J / L', action: 'Rotate underground spotlight left / right' },
  { keys: 'T', action: 'Toggle spotlight auto-sweep mode' },
  { keys: 'U / O', action: 'Emergency vent Left (BOL-L) / Right (BOL-R) bolometer' },
  { keys: 'SPACE', action: 'Apply emergency brake to stop flywheel' },
  { keys: 'MOUSE MOVE', action: 'Aim BOL-L, BOL-R, and spotlight' },
  { keys: 'CLICK BOLOMETER', action: 'Manual emergency vent cooling (-18°C)' },
  { keys: 'M', action: 'Open / close 5-level Campaign Map' },
  { keys: 'P / ESC', action: 'Pause / resume simulation' },
  { keys: 'R', action: 'Retry current level (when paused or failed)' },
  { keys: 'ENTER', action: 'Start campaign, advance level, or restart' },
]);

export const CONTEXTUAL_HINTS = Object.freeze({
  overheat: 'Sensor overheated! Click the glowing bolometer directly to vent heat, or press SPACE to reduce flywheel heat.',
  lowSignal: 'Thermal signal weak: aim both bolometers and the spotlight directly toward hidden heat sources to achieve LOCKED status.',
  levelBrief: 'Check the top-right objective panel before spinning up. Balance coil output against sensor temperature.',
});

/**
 * Manages the controls reference dialog and non-repeating contextual gameplay hints.
 */
export class HelpController {
  constructor(containerEl, options = {}) {
    this.containerEl = containerEl ?? null;
    this.storageKey = options.storageKey ?? HINTS_STORAGE_KEY;
    this.onClose = options.onClose ?? null;
    this._open = false;
    this.dismissedHints = this._loadDismissed();
  }

  _loadDismissed() {
    try {
      if (typeof window === 'undefined' || !window.localStorage) return new Set();
      const raw = window.localStorage.getItem(this.storageKey);
      const arr = raw ? JSON.parse(raw) : [];
      return new Set(Array.isArray(arr) ? arr : []);
    } catch {
      return new Set();
    }
  }

  _saveDismissed() {
    try {
      if (typeof window === 'undefined' || !window.localStorage) return;
      window.localStorage.setItem(this.storageKey, JSON.stringify(Array.from(this.dismissedHints)));
    } catch {
      // Ignore storage errors
    }
  }

  shouldShowHint(hintId) {
    return Boolean(CONTEXTUAL_HINTS[hintId]) && !this.dismissedHints.has(hintId);
  }

  getHint(hintId) {
    if (!this.shouldShowHint(hintId)) return null;
    return CONTEXTUAL_HINTS[hintId];
  }

  dismissHint(hintId) {
    this.dismissedHints.add(hintId);
    this._saveDismissed();
  }

  resetHints() {
    this.dismissedHints.clear();
    this._saveDismissed();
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
    if (typeof this.onClose === 'function') {
      this.onClose();
    }
  }

  render() {
    if (!this.containerEl || !this._open) return;
    const rows = CONTROLS_REFERENCE.map(
      (c) => `<div style="display:flex;justify-content:space-between;gap:12px;padding:4px 0;border-bottom:1px solid #243040;font-size:12px;">
        <span style="color:#f0a830;font-weight:bold;">${c.keys}</span>
        <span style="color:#d7e0ea;text-align:right;">${c.action}</span>
      </div>`
    ).join('');

    this.containerEl.classList.add('active');
    this.containerEl.innerHTML = `
      <div class="db-panel" role="dialog" aria-label="Controls and Guidance">
        <h2>CONTROLS &amp; FIELD GUIDE</h2>
        <div style="margin:0 0 14px;text-align:left;">${rows}</div>
        <p style="font-size:11px;color:#94a3b8;margin:0 0 14px;">
          Overheat Recovery: Click any overheated bolometer to vent -18°C. Thermal Lock: Align sensor + spotlight directly at a heat source.
        </p>
        <div class="db-actions">
          <button class="db-btn db-primary" data-help="close">CLOSE</button>
        </div>
      </div>`;

    const closeBtn = this.containerEl.querySelector('[data-help="close"]');
    if (closeBtn) closeBtn.addEventListener('click', () => this.close());
  }
}
