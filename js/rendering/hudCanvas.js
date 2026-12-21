import { CONFIG } from '../core/config.js';

/**
 * Industrial telemetry HUD rendered on the 1280x720 logical canvas.
 * Displays live RPM, direction, torque, coil output, spotlight mode,
 * thermal signal processing, hidden heat source discovery, and bolometer temperatures.
 */
export class SimulationHud {
  constructor(options = {}) {
    this.width = options.width ?? CONFIG.display.logicalWidth;
    this.height = options.height ?? CONFIG.display.logicalHeight;
  }

  render(ctx, frameInfo = {}) {
    const { fps = 0, state = null } = frameInfo;
    const stateLabel = state ? state.state : 'READY';
    const sim = state?.simulation ?? {};

    ctx.save();

    // Top telemetry bar
    ctx.fillStyle = 'rgba(9, 12, 16, 0.86)';
    ctx.fillRect(0, 0, this.width, 40);
    ctx.strokeStyle = sim.signalQuality === 'LOCKED' ? '#22c55e' : '#2a3544';
    ctx.lineWidth = sim.signalQuality === 'LOCKED' ? 2 : 1;
    ctx.beginPath();
    ctx.moveTo(0, 40.5);
    ctx.lineTo(this.width, 40.5);
    ctx.stroke();

    // Subtle coil output progress strip along top edge
    const coilPct = typeof sim.gridOutputKw === 'number' ? Math.min(1, sim.gridOutputKw / 250) : 0;
    if (coilPct > 0.01) {
      ctx.fillStyle = sim.coilStatus === 'OVERLOAD' ? '#ef4444' : '#f0a830';
      ctx.fillRect(0, 0, this.width * coilPct, 3);
    }

    ctx.font = '12px ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace';
    ctx.textAlign = 'left';

    ctx.fillStyle = '#f0a830';
    ctx.fillText(`FPS ${fps.toFixed(0)}`, 16, 25);

    const rpm = typeof sim.rpm === 'number' ? Math.abs(sim.rpm).toFixed(0) : '0';
    const dir = sim.flywheelDirection ?? 'STOPPED';
    const speedStatus = sim.speedStatus ?? 'STOPPED';
    const trq = typeof sim.backspinTorque === 'number' ? sim.backspinTorque.toFixed(0) : '0';
    const spikeTag = sim.spikeActive ? ' [SPIKE!]' : '';
    const outKw = typeof sim.gridOutputKw === 'number' ? sim.gridOutputKw.toFixed(1) : '0.0';
    const sigPct = typeof sim.thermalSignal === 'number' ? Math.round(sim.thermalSignal * 100) : 0;
    const sigQual = sim.signalQuality ?? 'SCANNING';
    const hsDisc = sim.discoveredHeatSources ?? 0;
    const hsTot = sim.totalHeatSources ?? 0;
    const spotMode = sim.spotlightAuto ? 'AUTO' : 'MANUAL';

    ctx.fillStyle = sim.spikeActive ? '#fca5a5' : '#d7e0ea';
    ctx.fillText(
      `STATE: ${stateLabel} | RPM: ${rpm} (${dir}) [${speedStatus}] | TRQ: ${trq} N·m${spikeTag} | COIL: ${outKw} kW | SIG: ${sigPct}% (${sigQual}) | HS: ${hsDisc}/${hsTot} | SPOT: ${spotMode}`,
      80,
      25
    );

    // Campaign objective panel (top-right) when a level is active
    const lvlEval = sim.levelEvaluation;
    if (lvlEval && Array.isArray(lvlEval.items) && lvlEval.items.length > 0) {
      const panelW = 290;
      const panelH = 38 + lvlEval.items.length * 18;
      const panelX = this.width - panelW - 14;
      const panelY = 48;

      ctx.fillStyle = 'rgba(9, 12, 16, 0.84)';
      ctx.fillRect(panelX, panelY, panelW, panelH);
      ctx.strokeStyle = '#2a3544';
      ctx.strokeRect(panelX, panelY, panelW, panelH);

      ctx.textAlign = 'left';
      ctx.fillStyle = '#f0a830';
      ctx.fillText(
        `LVL ${lvlEval.levelNumber}: ${lvlEval.levelName}`,
        panelX + 10,
        panelY + 18
      );
      ctx.textAlign = 'right';
      ctx.fillStyle = lvlEval.timeRemaining <= 15 ? '#ef4444' : '#7dd3fc';
      ctx.fillText(
        `${Math.ceil(lvlEval.timeRemaining)}s | SCR ${Math.round(state?.score ?? 0)}`,
        panelX + panelW - 10,
        panelY + 18
      );

      lvlEval.items.forEach((item, i) => {
        const iy = panelY + 38 + i * 18;
        ctx.textAlign = 'left';
        ctx.fillStyle = item.done ? '#22c55e' : '#d7e0ea';
        ctx.fillText(`${item.done ? '✓' : '○'} ${item.label}`, panelX + 10, iy);
        ctx.textAlign = 'right';
        ctx.fillStyle = item.done ? '#22c55e' : '#94a3b8';
        ctx.fillText(item.detail, panelX + panelW - 10, iy);
      });
    }

    // Bottom industrial status bar
    const barY = this.height - 36;
    ctx.fillStyle = 'rgba(9, 12, 16, 0.84)';
    ctx.fillRect(0, barY, this.width, 36);
    ctx.strokeStyle = '#2a3544';
    ctx.beginPath();
    ctx.moveTo(0, barY + 0.5);
    ctx.lineTo(this.width, barY + 0.5);
    ctx.stroke();

    // Left: individual bolometer chips
    const bolometers = Array.isArray(sim.bolometers) ? sim.bolometers : [];
    let chipX = 16;
    for (const b of bolometers) {
      const color =
        b.status === 'OVERHEATED' || b.status === 'CRITICAL'
          ? '#ef4444'
          : b.status === 'WARNING'
            ? '#f59e0b'
            : '#22c55e';
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(chipX + 5, barY + 18, 4, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#d7e0ea';
      const label = `${b.id}: ${b.temperature.toFixed(1)}°C (${b.status})`;
      ctx.fillText(label, chipX + 14, barY + 22);
      chipX += 215;
    }

    // Right: state-aware control hints
    ctx.textAlign = 'right';
    if (stateLabel === 'MENU') {
      ctx.fillStyle = '#f0a830';
      ctx.fillText('PRESS ENTER TO START SIMULATION', this.width - 16, barY + 22);
    } else if (stateLabel === 'PLAYING') {
      ctx.fillStyle = '#7dd3fc';
      ctx.fillText(
        'W/S: RPM | A/D/J/L: SPOTLIGHT | U/O: VENT | SPACE: BRAKE | M: MAP | P: PAUSE',
        this.width - 16,
        barY + 22
      );
    } else if (stateLabel === 'PAUSED') {
      ctx.fillStyle = '#f59e0b';
      ctx.fillText('SIMULATION PAUSED — PRESS P TO RESUME', this.width - 16, barY + 22);
    } else {
      ctx.fillStyle = '#a9b8ca';
      ctx.fillText('PRESS ENTER TO RESTART', this.width - 16, barY + 22);
    }

    ctx.restore();
  }
}
