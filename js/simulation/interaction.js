import { CONFIG } from '../core/config.js';

export function circleContainsPoint(cx, cy, radius, px, py) {
  return Math.hypot(px - cx, py - cy) <= radius;
}

export function circlesIntersect(ax, ay, ar, bx, by, br) {
  return Math.hypot(bx - ax, by - ay) <= ar + br;
}

export function rectContainsPoint(rx, ry, rw, rh, px, py) {
  return px >= rx && px <= rx + rw && py >= ry && py <= ry + rh;
}

export function isWithinChamberBounds(
  x,
  y,
  width = CONFIG.display.logicalWidth,
  height = CONFIG.display.logicalHeight
) {
  return x >= 0 && x <= width && y >= 0 && y <= height;
}

/**
 * Manages collision hit-testing and validated player interactions with chamber machinery.
 */
export class InteractionManager {
  constructor(options = {}) {
    this.width = options.width ?? CONFIG.display.logicalWidth;
    this.height = options.height ?? CONFIG.display.logicalHeight;
    this.targets = [];
    this.lastInteraction = null;
  }

  registerTarget(target) {
    if (!target || !target.id) {
      throw new Error('Interaction target must have an id.');
    }
    this.targets.push(target);
    return target;
  }

  clearTargets() {
    this.targets = [];
  }

  hitTest(x, y) {
    if (!isWithinChamberBounds(x, y, this.width, this.height)) return null;

    // Check in reverse order so top-most registered machinery takes priority
    for (let i = this.targets.length - 1; i >= 0; i -= 1) {
      const t = this.targets[i];
      if (t.shape === 'rect') {
        if (rectContainsPoint(t.x, t.y, t.width, t.height, x, y)) return t;
      } else {
        const radius = t.radius ?? 24;
        if (circleContainsPoint(t.x, t.y, radius, x, y)) return t;
      }
    }
    return null;
  }

  /**
   * Executes a validated interaction at logical coordinates (x, y).
   * Rejects out-of-bounds or non-PLAYING interactions.
   */
  interactAt(x, y, context = {}) {
    if (context.allowed === false) {
      return { interacted: false, reason: 'INTERACTION_DISABLED' };
    }
    if (!isWithinChamberBounds(x, y, this.width, this.height)) {
      return { interacted: false, reason: 'OUT_OF_BOUNDS' };
    }

    const hit = this.hitTest(x, y);
    if (!hit) {
      return { interacted: false, reason: 'NO_TARGET' };
    }

    const result = typeof hit.onInteract === 'function' ? hit.onInteract(hit.entity, context) : null;
    this.lastInteraction = {
      id: hit.id,
      type: hit.type ?? 'machinery',
      x,
      y,
      result,
    };
    return {
      interacted: true,
      targetId: hit.id,
      type: hit.type ?? 'machinery',
      result,
    };
  }
}
