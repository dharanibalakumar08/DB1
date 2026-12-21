import { CONFIG } from '../core/config.js';
import { TurbineChamberEnvironment } from './environment.js';
import { Flywheel } from '../entities/turbine.js?v=m12';
import { Bolometer } from '../simulation/bolometer.js?v=m14';
import { CoilOutputSystem } from '../simulation/grid.js?v=m13';
import { RotatingSpotlight } from '../entities/spotlight.js?v=m15';
import { createDefaultHeatSources } from '../simulation/heatSources.js?v=m16';

export const LOGICAL_WIDTH = CONFIG.display.logicalWidth;
export const LOGICAL_HEIGHT = CONFIG.display.logicalHeight;

/**
 * Manages the HTML5 Canvas 2D context, HiDPI scaling, and responsive 16:9 viewport.
 */
export class Renderer {
  constructor(canvas, options = {}) {
    if (!canvas) {
      throw new Error('Renderer requires a valid <canvas> element.');
    }

    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    if (!this.ctx) {
      throw new Error('Unable to acquire 2D rendering context.');
    }

    this.logicalWidth = options.width ?? LOGICAL_WIDTH;
    this.logicalHeight = options.height ?? LOGICAL_HEIGHT;
    this.aspectRatio = this.logicalWidth / this.logicalHeight;
    this.devicePixelRatio = 1;
    this.scale = 1;
    this.environment = new TurbineChamberEnvironment({
      width: this.logicalWidth,
      height: this.logicalHeight,
    });
    this.flywheels = options.flywheels ?? [
      new Flywheel({
        id: 'FW-MAIN',
        x: this.logicalWidth / 2,
        y: 360,
        radius: 152,
        spokes: 6,
        angularVelocity: 1.4,
        targetVelocity: 1.4,
      }),
    ];
    this.bolometers = options.bolometers ?? [
      new Bolometer({
        id: 'BOL-L',
        x: this.logicalWidth / 2 - 285,
        y: 360,
        orientation: 0,
        sensitivity: 1.0,
      }),
      new Bolometer({
        id: 'BOL-R',
        x: this.logicalWidth / 2 + 285,
        y: 360,
        orientation: Math.PI,
        sensitivity: 0.85,
      }),
    ];
    this.coilOutput = options.coilOutput ?? new CoilOutputSystem();
    this.spotlight =
      options.spotlight ??
      new RotatingSpotlight({
        x: this.logicalWidth / 2,
        y: 58,
        range: 620,
        autoSweep: false,
      });
    this.hiddenHeatSources = options.hiddenHeatSources ?? createDefaultHeatSources();

    this.resize();
  }

  /**
   * Resizes the canvas backing store for sharp HiDPI output while keeping
   * the logical coordinate space locked to 1280x720 (16:9).
   */
  resize() {
    const parent = this.canvas.parentElement;
    const containerWidth = parent ? parent.clientWidth : window.innerWidth;
    const containerHeight = parent ? parent.clientHeight : window.innerHeight;

    let displayWidth = containerWidth;
    let displayHeight = displayWidth / this.aspectRatio;

    if (displayHeight > containerHeight) {
      displayHeight = containerHeight;
      displayWidth = displayHeight * this.aspectRatio;
    }

    displayWidth = Math.max(1, Math.floor(displayWidth));
    displayHeight = Math.max(1, Math.floor(displayHeight));

    const dpr = Math.min(window.devicePixelRatio || 1, CONFIG.display.maxDpr);
    this.devicePixelRatio = dpr;
    this.scale = displayWidth / this.logicalWidth;

    this.canvas.style.width = `${displayWidth}px`;
    this.canvas.style.height = `${displayHeight}px`;

    const backingWidth = Math.round(displayWidth * dpr);
    const backingHeight = Math.round(displayHeight * dpr);

    if (this.canvas.width !== backingWidth || this.canvas.height !== backingHeight) {
      this.canvas.width = backingWidth;
      this.canvas.height = backingHeight;
    }

    this.ctx.setTransform(
      backingWidth / this.logicalWidth,
      0,
      0,
      backingHeight / this.logicalHeight,
      0,
      0
    );
  }

  /**
   * Clears the entire logical canvas with the dark industrial base color.
   */
  clear() {
    this.ctx.fillStyle = '#090c10';
    this.ctx.fillRect(0, 0, this.logicalWidth, this.logicalHeight);
  }

  /**
   * Advances flywheel and bolometer simulations using delta time.
   * Returns a snapshot of current flywheel and bolometer readings.
   */
  updateSimulation(delta = 0) {
    if (this.spotlight) {
      this.spotlight.update(delta);
    }

    const heatSources = [];
    for (const flywheel of this.flywheels) {
      flywheel.update(delta);
      heatSources.push({
        x: flywheel.x,
        y: flywheel.y,
        intensity: Math.abs(flywheel.angularVelocity) * 6.5,
        range: flywheel.radius * 2.4,
      });
    }

    for (const hs of this.hiddenHeatSources) {
      heatSources.push(hs.toHeatSource());
    }

    const bolometerReadings = [];
    let totalTemp = 0;
    for (const bolometer of this.bolometers) {
      bolometer.update(delta, heatSources);
      const reading = bolometer.getReading();
      bolometerReadings.push(reading);
      totalTemp += reading.temperature;
    }

    let discoveredHeatSources = 0;
    for (const hs of this.hiddenHeatSources) {
      let maxSignal = 0;
      for (const bolometer of this.bolometers) {
        const alignment = bolometer.getAlignmentFactor(hs.x, hs.y);
        const signal = hs.computeSignal(bolometer.x, bolometer.y, alignment);
        if (signal > maxSignal) maxSignal = signal;
      }
      if (this.spotlight && this.spotlight.isPointIlluminated(hs.x, hs.y)) {
        maxSignal = Math.min(1, maxSignal + 0.12);
      }
      if (hs.updateDetection(maxSignal)) {
        discoveredHeatSources += 1;
      }
    }

    const mainFlywheel = this.flywheels[0] ?? null;
    const torque = mainFlywheel
      ? mainFlywheel.getTorqueReading()
      : { appliedTorque: 0, backspinTorque: 0, netTorque: 0 };
    const rpm = mainFlywheel ? mainFlywheel.getRpm() : 0;
    const coil = this.coilOutput.update(delta, {
      rpm,
      torque: Math.abs(torque.netTorque) > 0.01 ? torque.netTorque : torque.backspinTorque,
    });
    return {
      rpm,
      flywheelDirection: mainFlywheel ? mainFlywheel.getDirection() : 'STOPPED',
      speedStatus: mainFlywheel ? mainFlywheel.getSpeedStatus() : 'STOPPED',
      backspinTorque: torque.backspinTorque,
      netTorque: torque.netTorque,
      gridOutputKw: coil.outputKw,
      coilStatus: coil.status,
      coilEnergyKwh: coil.totalEnergyKwh,
      spotlightAngle: this.spotlight ? this.spotlight.angle : 0,
      discoveredHeatSources,
      totalHeatSources: this.hiddenHeatSources.length,
      bolometerHeat: bolometerReadings.length > 0 ? totalTemp / bolometerReadings.length : 0,
      activeSensors: bolometerReadings.length,
      bolometers: bolometerReadings,
    };
  }

  /**
   * Renders a single frame of the turbine chamber environment, entities, and diagnostics.
   */
  render(frameInfo = {}) {
    const { fps = 0, elapsed = 0, state = null } = frameInfo;
    const ctx = this.ctx;

    this.clear();
    this.environment.render(ctx, { elapsed });

    for (const flywheel of this.flywheels) {
      flywheel.render(ctx);
    }

    for (const hs of this.hiddenHeatSources) {
      hs.render(ctx);
    }

    for (const bolometer of this.bolometers) {
      bolometer.render(ctx);
    }

    if (this.spotlight) {
      this.spotlight.render(ctx);
    }

    // Subtle diagnostic readout in top-left corner
    ctx.save();
    ctx.textAlign = 'left';
    ctx.font = '12px ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace';
    ctx.fillStyle = '#f0a830';
    ctx.fillText(`FPS: ${fps.toFixed(0)}`, 20, 26);
    ctx.fillStyle = '#a9b8ca';
    const stateLabel = state ? state.state : 'READY';
    const sim = state?.simulation;
    const rpmLabel = sim && typeof sim.rpm === 'number' ? ` | RPM: ${Math.abs(sim.rpm).toFixed(0)}` : '';
    const dirLabel = sim?.flywheelDirection ? ` (${sim.flywheelDirection})` : '';
    const statusLabel = sim?.speedStatus ? ` [${sim.speedStatus}]` : '';
    const torqueLabel =
      sim && typeof sim.backspinTorque === 'number'
        ? ` | TRQ: ${sim.backspinTorque.toFixed(0)} N·m`
        : '';
    const outputLabel =
      sim && typeof sim.gridOutputKw === 'number'
        ? ` | OUT: ${sim.gridOutputKw.toFixed(1)} kW`
        : '';
    const heatLabel =
      sim && typeof sim.bolometerHeat === 'number' ? ` | AVG: ${sim.bolometerHeat.toFixed(1)}°C` : '';
    const hsLabel =
      sim && typeof sim.totalHeatSources === 'number'
        ? ` | HS: ${sim.discoveredHeatSources ?? 0}/${sim.totalHeatSources}`
        : '';
    ctx.fillText(
      `STATE: ${stateLabel}${rpmLabel}${dirLabel}${statusLabel}${torqueLabel}${outputLabel}${heatLabel}${hsLabel}`,
      92,
      26
    );

    if (stateLabel === 'MENU') {
      ctx.textAlign = 'right';
      ctx.fillStyle = '#f0a830';
      ctx.fillText('PRESS ENTER TO START', this.logicalWidth - 20, 26);
    } else if (stateLabel === 'PLAYING') {
      ctx.textAlign = 'right';
      ctx.fillStyle = '#7dd3fc';
      ctx.fillText('W/S/A/D: SPIN | SPACE: BRAKE | P: PAUSE', this.logicalWidth - 20, 26);
    } else if (stateLabel === 'PAUSED') {
      ctx.textAlign = 'right';
      ctx.fillStyle = '#f59e0b';
      ctx.fillText('PAUSED — PRESS P TO RESUME', this.logicalWidth - 20, 26);
    }
    ctx.restore();
  }
}
