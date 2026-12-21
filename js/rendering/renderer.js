import { CONFIG } from '../core/config.js';
import { TurbineChamberEnvironment } from './environment.js';
import { Flywheel } from '../entities/turbine.js?v=g1441fix';
import { Bolometer } from '../simulation/bolometer.js?v=g1441fix3';
import { CoilOutputSystem } from '../simulation/grid.js?v=m13';
import { RotatingSpotlight } from '../entities/spotlight.js?v=m15';
import { createDefaultHeatSources } from '../simulation/heatSources.js?v=m16';
import { ThermalSignalProcessor } from '../simulation/signalProcessor.js?v=g1441fix';
import { InteractionManager } from '../simulation/interaction.js?v=m19';
import { SimulationHud } from './hudCanvas.js?v=g1441fix3';
import { UndergroundLighting } from './lighting.js?v=g1441';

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
    this.signalProcessor = options.signalProcessor ?? new ThermalSignalProcessor();
    this.interactionManager =
      options.interactionManager ??
      new InteractionManager({ width: this.logicalWidth, height: this.logicalHeight });
    this.hud = options.hud ?? new SimulationHud({ width: this.logicalWidth, height: this.logicalHeight });
    this.lighting =
      options.lighting ??
      new UndergroundLighting({ width: this.logicalWidth, height: this.logicalHeight, darknessAlpha: 0.88 });

    this._registerMachineryInteractions();
    this.resize();
  }

  _registerMachineryInteractions() {
    this.interactionManager.clearTargets();
    for (const fw of this.flywheels) {
      this.interactionManager.registerTarget({
        id: fw.id,
        type: 'flywheel',
        x: fw.x,
        y: fw.y,
        radius: fw.radius,
        entity: fw,
        onInteract: (entity) => ({ applied: entity.applyTorque(180, 0.1) }),
      });
    }
    for (const bol of this.bolometers) {
      this.interactionManager.registerTarget({
        id: bol.id,
        type: 'bolometer',
        x: bol.x,
        y: bol.y,
        radius: bol.radius * 1.9,
        entity: bol,
        onInteract: (entity) => ({ cooledTo: entity.coolDown(18) }),
      });
    }
    if (this.spotlight) {
      this.interactionManager.registerTarget({
        id: 'SPOTLIGHT',
        type: 'spotlight',
        x: this.spotlight.x,
        y: this.spotlight.y,
        radius: 26,
        entity: this.spotlight,
        onInteract: (entity) => ({ autoSweep: entity.toggleAutoSweep() }),
      });
    }
  }

  handleInteraction(x, y, allowed = true) {
    return this.interactionManager.interactAt(x, y, { allowed });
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
    if (this.lighting) {
      this.lighting.update(delta);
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

    const signalReport = this.signalProcessor.process(
      delta,
      this.bolometers,
      this.hiddenHeatSources,
      this.spotlight
    );
    const discoveredHeatSources = this.hiddenHeatSources.filter((hs) => hs.discovered).length;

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
      spikeActive: Boolean(torque.spikeActive),
      gridOutputKw: coil.outputKw,
      coilStatus: coil.status,
      coilEnergyKwh: coil.totalEnergyKwh,
      spotlightAngle: this.spotlight ? this.spotlight.angle : 0,
      spotlightAuto: this.spotlight ? this.spotlight.autoSweep : false,
      thermalSignal: signalReport.filteredSignal,
      signalQuality: signalReport.quality,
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

    // Apply genuine underground darkness mask revealing only the spotlight cone
    if (this.lighting) {
      this.lighting.render(ctx, this.spotlight, this.bolometers);
    }

    if (this.spotlight) {
      this.spotlight.render(ctx);
    }

    this.hud.render(ctx, { fps, elapsed, state });
  }
}
