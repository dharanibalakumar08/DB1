import { CONFIG } from '../core/config.js';

const PALETTE = Object.freeze({
  charcoalDeep: '#090c10',
  charcoalMid: '#121820',
  steelDark: '#1b232e',
  steelMid: '#2a3544',
  steelLight: '#425166',
  bronzeDark: '#5b3f22',
  bronzeMid: '#8c6239',
  bronzeHighlight: '#c48f52',
  amberGlow: '#f0a830',
  amberSoft: 'rgba(240, 168, 48, 0.16)',
  waterTint: '#16384a',
  waterHighlight: 'rgba(56, 189, 248, 0.22)',
  shadow: 'rgba(0, 0, 0, 0.45)',
});

/**
 * Renders the layered 2D industrial hydroelectric turbine chamber
 * within the logical 1280x720 coordinate space.
 */
export class TurbineChamberEnvironment {
  constructor(options = {}) {
    this.width = options.width ?? CONFIG.display.logicalWidth;
    this.height = options.height ?? CONFIG.display.logicalHeight;
    this.palette = PALETTE;
    this.layers = [
      'backdrop',
      'steelWalls',
      'backgroundMachinery',
      'structuralBeams',
      'pipesAndConduits',
      'floorDeck',
      'atmosphericLighting',
      'foregroundFrame',
    ];
  }

  render(ctx, context = {}) {
    const { elapsed = 0 } = context;
    this._elapsed = elapsed;

    ctx.save();
    this._drawBackdrop(ctx);
    this._drawSteelWalls(ctx);
    this._drawBackgroundMachinery(ctx);
    this._drawStructuralBeams(ctx);
    this._drawPipes(ctx, elapsed);
    this._drawFloorDeck(ctx);
    this._drawAtmosphericLighting(ctx, elapsed);
    this._drawForegroundFrame(ctx);
    ctx.restore();
  }

  _drawBackdrop(ctx) {
    const grad = ctx.createLinearGradient(0, 0, 0, this.height);
    grad.addColorStop(0, '#0b1017');
    grad.addColorStop(0.55, PALETTE.charcoalMid);
    grad.addColorStop(1, '#080b0f');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, this.width, this.height);

    // Subtle deep turbine pit arch
    ctx.fillStyle = 'rgba(7, 10, 14, 0.72)';
    ctx.beginPath();
    ctx.arc(this.width / 2, 360, 275, 0, Math.PI * 2);
    ctx.fill();
  }

  _drawSteelWalls(ctx) {
    const panelW = 160;
    const panelH = 120;

    for (let y = 0; y < 560; y += panelH) {
      for (let x = 0; x < this.width; x += panelW) {
        const shade = ((x / panelW + y / panelH) % 2 === 0) ? '#141b24' : '#111720';
        ctx.fillStyle = shade;
        ctx.fillRect(x, y, panelW, panelH);

        ctx.strokeStyle = 'rgba(42, 53, 68, 0.45)';
        ctx.lineWidth = 1.5;
        ctx.strokeRect(x + 0.5, y + 0.5, panelW - 1, panelH - 1);

        // Corner rivets
        this._drawRivet(ctx, x + 10, y + 10);
        this._drawRivet(ctx, x + panelW - 10, y + 10);
        this._drawRivet(ctx, x + 10, y + panelH - 10);
        this._drawRivet(ctx, x + panelW - 10, y + panelH - 10);
      }
    }

    // Center turbine bay bulkhead ring
    const cx = this.width / 2;
    const cy = 360;
    ctx.save();
    ctx.strokeStyle = PALETTE.bronzeDark;
    ctx.lineWidth = 18;
    ctx.beginPath();
    ctx.arc(cx, cy, 240, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = PALETTE.steelLight;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(cx, cy, 250, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(cx, cy, 230, 0, Math.PI * 2);
    ctx.stroke();

    // Radial flange bolts on bulkhead ring
    for (let i = 0; i < 24; i += 1) {
      const a = (i / 24) * Math.PI * 2;
      this._drawRivet(ctx, cx + Math.cos(a) * 240, cy + Math.sin(a) * 240, 3);
    }
    ctx.restore();
  }

  _drawBackgroundMachinery(ctx) {
    // Left side auxiliary transformer cabinet
    this._drawCabinet(ctx, 74, 248, 128, 304, 'TX-01');
    // Right side pressure regulator cabinet
    this._drawCabinet(ctx, this.width - 202, 248, 128, 304, 'RG-02');
  }

  _drawCabinet(ctx, x, y, w, h, label) {
    ctx.save();
    ctx.fillStyle = PALETTE.shadow;
    ctx.fillRect(x + 6, y + 6, w, h);

    const bodyGrad = ctx.createLinearGradient(x, y, x + w, y);
    bodyGrad.addColorStop(0, '#19212c');
    bodyGrad.addColorStop(0.5, '#222d3b');
    bodyGrad.addColorStop(1, '#141b24');
    ctx.fillStyle = bodyGrad;
    ctx.fillRect(x, y, w, h);

    ctx.strokeStyle = PALETTE.steelLight;
    ctx.lineWidth = 2;
    ctx.strokeRect(x, y, w, h);

    // Ventilation louvers
    ctx.strokeStyle = '#0c1016';
    ctx.lineWidth = 4;
    for (let i = 0; i < 8; i += 1) {
      const ly = y + 64 + i * 16;
      ctx.beginPath();
      ctx.moveTo(x + 18, ly);
      ctx.lineTo(x + w - 18, ly);
      ctx.stroke();
    }

    // Bronze nameplate
    ctx.fillStyle = PALETTE.bronzeDark;
    ctx.fillRect(x + 28, y + 20, w - 56, 22);
    ctx.strokeStyle = PALETTE.bronzeHighlight;
    ctx.lineWidth = 1;
    ctx.strokeRect(x + 28, y + 20, w - 56, 22);

    ctx.fillStyle = '#e7d2b1';
    ctx.font = 'bold 11px ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace';
    ctx.textAlign = 'center';
    ctx.fillText(label, x + w / 2, y + 35);

    // Small amber status indicator with smooth pulsing glow
    const lampAlpha = 0.65 + 0.35 * Math.sin(this._elapsed * 3.2 + x * 0.05);
    ctx.fillStyle = `rgba(240, 168, 48, ${lampAlpha * 0.35})`;
    ctx.beginPath();
    ctx.arc(x + w / 2, y + h - 38, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = PALETTE.amberGlow;
    ctx.beginPath();
    ctx.arc(x + w / 2, y + h - 38, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  _drawStructuralBeams(ctx) {
    // Vertical steel I-beams flanking the turbine bay
    const beamXs = [230, this.width - 266];
    for (const bx of beamXs) {
      ctx.fillStyle = PALETTE.shadow;
      ctx.fillRect(bx + 8, 0, 36, 560);

      ctx.fillStyle = PALETTE.steelDark;
      ctx.fillRect(bx, 0, 36, 560);
      ctx.fillStyle = PALETTE.steelMid;
      ctx.fillRect(bx + 4, 0, 28, 560);
      ctx.fillStyle = PALETTE.steelDark;
      ctx.fillRect(bx + 12, 0, 12, 560);

      // Diagonal bronze cross-brace accents
      ctx.strokeStyle = PALETTE.bronzeDark;
      ctx.lineWidth = 2;
      for (let by = 24; by < 540; by += 72) {
        ctx.beginPath();
        ctx.moveTo(bx + 4, by);
        ctx.lineTo(bx + 32, by + 36);
        ctx.moveTo(bx + 32, by);
        ctx.lineTo(bx + 4, by + 36);
        ctx.stroke();
      }
    }

    // Overhead gantry beam
    const gantryGrad = ctx.createLinearGradient(0, 42, 0, 86);
    gantryGrad.addColorStop(0, PALETTE.steelLight);
    gantryGrad.addColorStop(0.45, PALETTE.steelMid);
    gantryGrad.addColorStop(1, PALETTE.steelDark);
    ctx.fillStyle = gantryGrad;
    ctx.fillRect(0, 42, this.width, 44);

    ctx.strokeStyle = PALETTE.bronzeMid;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, 86);
    ctx.lineTo(this.width, 86);
    ctx.stroke();
  }

  _drawPipes(ctx, elapsed) {
    // Left intake penstock pipe
    this._drawHorizontalPipe(ctx, 0, 182, 340, 42, PALETTE.bronzeDark, PALETTE.bronzeHighlight);
    // Right discharge pipe
    this._drawHorizontalPipe(ctx, this.width - 340, 182, 340, 42, PALETTE.steelDark, PALETTE.steelLight);
    // Lower coolant water conduit
    this._drawHorizontalPipe(ctx, 0, 512, this.width, 28, PALETTE.waterTint, PALETTE.waterHighlight);

    // Subtle moving flow sheen in lower coolant pipe
    const flowOffset = (elapsed * 48) % 120;
    ctx.save();
    ctx.fillStyle = 'rgba(56, 189, 248, 0.14)';
    for (let x = -120 + flowOffset; x < this.width; x += 120) {
      ctx.fillRect(x, 518, 42, 6);
    }
    ctx.restore();
  }

  _drawHorizontalPipe(ctx, x, y, w, h, baseColor, highlightColor) {
    const grad = ctx.createLinearGradient(0, y, 0, y + h);
    grad.addColorStop(0, highlightColor);
    grad.addColorStop(0.35, baseColor);
    grad.addColorStop(1, '#090c10');

    ctx.fillStyle = grad;
    ctx.fillRect(x, y, w, h);

    ctx.strokeStyle = 'rgba(0,0,0,0.6)';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(x, y, w, h);

    // Pipe flange collars
    for (let fx = x + 64; fx < x + w - 20; fx += 140) {
      ctx.fillStyle = PALETTE.steelMid;
      ctx.fillRect(fx - 6, y - 5, 12, h + 10);
      ctx.strokeStyle = PALETTE.steelLight;
      ctx.lineWidth = 1;
      ctx.strokeRect(fx - 6, y - 5, 12, h + 10);
    }
  }

  _drawFloorDeck(ctx) {
    const deckY = 556;
    const deckH = this.height - deckY;

    const grad = ctx.createLinearGradient(0, deckY, 0, this.height);
    grad.addColorStop(0, '#212b38');
    grad.addColorStop(0.25, '#141a22');
    grad.addColorStop(1, '#0a0d12');
    ctx.fillStyle = grad;
    ctx.fillRect(0, deckY, this.width, deckH);

    // Amber hazard safety stripe along catwalk edge
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, deckY, this.width, 10);
    ctx.clip();
    ctx.fillStyle = PALETTE.amberGlow;
    ctx.fillRect(0, deckY, this.width, 10);
    ctx.fillStyle = '#12161c';
    for (let x = -20; x < this.width + 20; x += 32) {
      ctx.beginPath();
      ctx.moveTo(x, deckY + 10);
      ctx.lineTo(x + 14, deckY + 10);
      ctx.lineTo(x + 24, deckY);
      ctx.lineTo(x + 10, deckY);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();

    // Industrial floor grating seams
    ctx.strokeStyle = 'rgba(66, 81, 102, 0.35)';
    ctx.lineWidth = 1;
    for (let x = 0; x <= this.width; x += 80) {
      ctx.beginPath();
      ctx.moveTo(x, deckY + 10);
      ctx.lineTo(x, this.height);
      ctx.stroke();
    }
    for (let y = deckY + 42; y < this.height; y += 36) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(this.width, y);
      ctx.stroke();
    }
  }

  _drawAtmosphericLighting(ctx, elapsed) {
    // Subtle overhead amber industrial lamp pools
    const pulse = 0.92 + Math.sin(elapsed * 1.4) * 0.08;
    const lampPositions = [320, 640, 960];

    for (const lx of lampPositions) {
      const cone = ctx.createRadialGradient(lx, 88, 8, lx, 220, 260);
      cone.addColorStop(0, `rgba(240, 168, 48, ${0.18 * pulse})`);
      cone.addColorStop(0.5, `rgba(240, 168, 48, ${0.05 * pulse})`);
      cone.addColorStop(1, 'rgba(240, 168, 48, 0)');
      ctx.fillStyle = cone;
      ctx.beginPath();
      ctx.arc(lx, 200, 260, 0, Math.PI * 2);
      ctx.fill();

      // Lamp fixture
      ctx.fillStyle = PALETTE.bronzeMid;
      ctx.fillRect(lx - 18, 84, 36, 8);
      ctx.fillStyle = PALETTE.amberGlow;
      ctx.fillRect(lx - 12, 91, 24, 4);
    }

    // Vignette for depth
    const vignette = ctx.createRadialGradient(
      this.width / 2,
      this.height / 2,
      this.height * 0.35,
      this.width / 2,
      this.height / 2,
      this.width * 0.65
    );
    vignette.addColorStop(0, 'rgba(0, 0, 0, 0)');
    vignette.addColorStop(1, 'rgba(0, 0, 0, 0.55)');
    ctx.fillStyle = vignette;
    ctx.fillRect(0, 0, this.width, this.height);
  }

  _drawForegroundFrame(ctx) {
    ctx.strokeStyle = 'rgba(140, 98, 57, 0.55)';
    ctx.lineWidth = 4;
    ctx.strokeRect(2, 2, this.width - 4, this.height - 4);
  }

  _drawRivet(ctx, x, y, radius = 2.2) {
    ctx.fillStyle = PALETTE.steelLight;
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(0,0,0,0.5)';
    ctx.beginPath();
    ctx.arc(x + 0.6, y + 0.6, radius * 0.45, 0, Math.PI * 2);
    ctx.fill();
  }
}
