import { Renderer, LOGICAL_WIDTH, LOGICAL_HEIGHT } from './rendering/renderer.js';
import { Engine } from './core/engine.js';

function bootstrap() {
  const canvas = document.getElementById('game-canvas');
  if (!canvas) {
    console.error('DYNAMO BOLOMETER: #game-canvas element not found.');
    return;
  }

  const renderer = new Renderer(canvas, {
    width: LOGICAL_WIDTH,
    height: LOGICAL_HEIGHT,
  });

  const engine = new Engine(renderer, {
    targetFps: 60,
  });

  engine.start();

  // Expose minimal debug reference for inspection during foundation milestones
  window.DYNAMO_BOLOMETER = {
    engine,
    renderer,
    logicalWidth: LOGICAL_WIDTH,
    logicalHeight: LOGICAL_HEIGHT,
  };
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', bootstrap, { once: true });
} else {
  bootstrap();
}
