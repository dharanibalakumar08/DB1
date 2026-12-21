const TUTORIAL_STORAGE_KEY = 'dynamo_bolometer_tutorial_v1';

export const TUTORIAL_STEPS = Object.freeze([
  {
    id: 'objective',
    title: 'Welcome to DYNAMO BOLOMETER',
    body: 'Stabilize the hydroelectric turbine chamber across 5 levels. Generate coil power, locate hidden heat sources, and prevent sensor meltdown.',
    highlight: 'Press ENTER or click START CAMPAIGN anytime to begin.',
  },
  {
    id: 'flywheel',
    title: 'Flywheel RPM & Torque',
    body: 'Hold W / D (or Up / Right) to spin FW-MAIN clockwise, A (or Left) for counterclockwise, S (or Down) to slow down, and SPACE to brake smoothly.',
    highlight: 'Watch RPM and opposing Backspin Torque (TRQ) in the top HUD.',
  },
  {
    id: 'coil',
    title: 'Flywheel Coil Output',
    body: 'Spinning FW-MAIN generates electrical power (kW) and cumulative energy (kWh). Higher RPM and torque boost output, but stay within safe speed limits.',
    highlight: 'Monitor COIL kW in the top telemetry bar.',
  },
  {
    id: 'aiming',
    title: 'Radiant Sensor Aiming & Spotlight',
    body: 'Move your mouse across the chamber to aim both bolometer sensors (BOL-L & BOL-R) and the overhead spotlight. Press L to toggle spotlight auto-sweep.',
    highlight: 'Align sensors and spotlight to reveal hidden heat sources.',
  },
  {
    id: 'signal',
    title: 'Hidden Heat Sources & Thermal Signal',
    body: 'Hidden heat sources emit radiant energy. Aligning a sensor increases thermal signal (SIG %). Strong alignment achieves LOCKED status.',
    highlight: 'Track discovered heat sources (HS) and objectives in the top-right panel.',
  },
  {
    id: 'thermal',
    title: 'Overheating, Venting & Pause',
    body: 'Intense heat raises sensor temperature into WARNING and OVERHEATED states. Click any bolometer to vent heat immediately. Press P to pause or R to retry.',
    highlight: 'You are ready! Click FINISH to return to the campaign.',
  },
]);

/**
 * Interactive step-by-step tutorial with forward, backward, skip, replay, and localStorage persistence.
 */
export class TutorialController {
  constructor(containerEl, options = {}) {
    this.containerEl = containerEl ?? null;
    this.storageKey = options.storageKey ?? TUTORIAL_STORAGE_KEY;
    this.onClose = options.onClose ?? null;
    this.steps = options.steps ?? TUTORIAL_STEPS;
    this.stepIndex = 0;
    this._open = false;
    this._completed = this._loadCompleted();
  }

  _loadCompleted() {
    try {
      if (typeof window === 'undefined' || !window.localStorage) return false;
      return window.localStorage.getItem(this.storageKey) === 'completed';
    } catch {
      return false;
    }
  }

  _saveCompleted(val) {
    this._completed = Boolean(val);
    try {
      if (typeof window === 'undefined' || !window.localStorage) return;
      if (this._completed) {
        window.localStorage.setItem(this.storageKey, 'completed');
      } else {
        window.localStorage.removeItem(this.storageKey);
      }
    } catch {
      // Ignore storage errors
    }
  }

  isOpen() {
    return this._open;
  }

  isCompleted() {
    return this._completed;
  }

  getCurrentStep() {
    return this.steps[this.stepIndex] ?? this.steps[0];
  }

  open(startIndex = 0) {
    this.stepIndex = Math.max(0, Math.min(this.steps.length - 1, startIndex));
    this._open = true;
    this.render();
  }

  replay() {
    this.open(0);
  }

  next() {
    if (!this._open) return false;
    if (this.stepIndex < this.steps.length - 1) {
      this.stepIndex += 1;
      this.render();
      return true;
    }
    this._saveCompleted(true);
    this.close();
    return false;
  }

  prev() {
    if (!this._open) return false;
    if (this.stepIndex > 0) {
      this.stepIndex -= 1;
      this.render();
      return true;
    }
    return false;
  }

  skip() {
    this._saveCompleted(true);
    this.close();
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
    const step = this.getCurrentStep();
    const isFirst = this.stepIndex === 0;
    const isLast = this.stepIndex === this.steps.length - 1;

    this.containerEl.classList.add('active');
    this.containerEl.innerHTML = `
      <div class="db-panel" role="dialog" aria-label="Interactive Tutorial">
        <h2>${step.title}</h2>
        <p class="db-sub">Step ${this.stepIndex + 1} of ${this.steps.length}</p>
        <p style="font-size:13px;line-height:1.5;margin:0 0 12px;color:#d7e0ea;">${step.body}</p>
        <p style="font-size:12px;margin:0 0 18px;color:#f0a830;">${step.highlight}</p>
        <div class="db-actions">
          <button class="db-btn" data-tut="prev" ${isFirst ? 'disabled' : ''}>BACK</button>
          <button class="db-btn db-primary" data-tut="next">${isLast ? 'FINISH' : 'NEXT'}</button>
          <button class="db-btn" data-tut="skip">SKIP</button>
        </div>
      </div>`;

    const bind = (name, fn) => {
      const btn = this.containerEl.querySelector(`[data-tut="${name}"]`);
      if (btn) btn.addEventListener('click', fn);
    };
    bind('prev', () => this.prev());
    bind('next', () => this.next());
    bind('skip', () => this.skip());
  }
}
