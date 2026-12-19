import { TurbineChamberEnvironment } from '../js/rendering/environment.js';
import { Renderer } from '../js/rendering/renderer.js';

function assert(condition, message) {
  if (!condition) {
    throw new Error(message);
  }
}

export function runEnvironmentTests(canvas) {
  const results = [];

  function test(name, fn) {
    try {
      fn();
      results.push({ name, status: 'PASS' });
    } catch (err) {
      results.push({ name, status: 'FAIL', error: err.message });
    }
  }

  test('Environment initializes at 1280x720 logical resolution', () => {
    const env = new TurbineChamberEnvironment();
    assert(env.width === 1280, `Expected width 1280, got ${env.width}`);
    assert(env.height === 720, `Expected height 720, got ${env.height}`);
  });

  test('Environment defines layered rendering pipeline', () => {
    const env = new TurbineChamberEnvironment();
    assert(Array.isArray(env.layers) && env.layers.length >= 6, 'Expected at least 6 visual layers');
  });

  test('Environment renders cleanly onto Canvas 2D without throwing', () => {
    const renderer = new Renderer(canvas);
    renderer.render({ fps: 60, elapsed: 1.25 });
    assert(renderer.logicalWidth === 1280 && renderer.logicalHeight === 720, 'Expected 1280x720 logical size');
  });

  test('Renderer preserves 16:9 aspect ratio on resize', () => {
    const renderer = new Renderer(canvas);
    const ratio = parseFloat(canvas.style.width) / parseFloat(canvas.style.height);
    assert(Math.abs(ratio - 16 / 9) < 0.05, `Expected ~16:9 ratio, got ${ratio.toFixed(3)}`);
  });

  const failed = results.filter((r) => r.status === 'FAIL').length;
  return {
    passed: failed === 0,
    total: results.length,
    failed,
    results,
  };
}
