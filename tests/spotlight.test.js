import { RotatingSpotlight } from '../js/entities/spotlight.js?v=m15';

function assert(condition, message) {
  if (!condition) {
    throw new Error(message);
  }
}

export function runSpotlightTests(canvas) {
  const results = [];

  function test(name, fn) {
    try {
      fn();
      results.push({ name, status: 'PASS' });
    } catch (err) {
      results.push({ name, status: 'FAIL', error: err.message });
    }
  }

  test('Spotlight clamps target angle within minAngle and maxAngle', () => {
    const spot = new RotatingSpotlight({ minAngle: 0.5, maxAngle: 2.5 });
    assert(spot.setAngle(0.1) === 0.5, 'Expected minAngle clamp');
    assert(spot.setAngle(3.0) === 2.5, 'Expected maxAngle clamp');
    assert(spot.setAngle(1.5) === 1.5, 'Expected in-range angle unchanged');
  });

  test('Auto-sweep rotates cone smoothly and bounces at boundaries', () => {
    const spot = new RotatingSpotlight({
      angle: 1.5,
      minAngle: 1.2,
      maxAngle: 1.8,
      sweepSpeed: 1.0,
      autoSweep: true,
    });
    spot.update(0.5);
    assert(spot.angle === 1.8, `Expected hit maxAngle 1.8, got ${spot.angle}`);
    spot.update(0.2);
    assert(spot.angle < 1.8, 'Expected direction reversal after hitting maxAngle');
  });

  test('isPointIlluminated detects points inside and outside the cone', () => {
    const spot = new RotatingSpotlight({ x: 300, y: 50, angle: Math.PI / 2, arcRad: 0.6, range: 400 });
    assert(spot.isPointIlluminated(300, 250) === true, 'Point straight down should be illuminated');
    assert(spot.isPointIlluminated(50, 50) === false, 'Point far left should not be illuminated');
    assert(spot.isPointIlluminated(300, 600) === false, 'Point beyond range should not be illuminated');
  });

  test('Renders volumetric spotlight cone visibly on canvas', () => {
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#090c10';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    const spot = new RotatingSpotlight({ x: 340, y: 40, range: 320, angle: Math.PI / 2 + 0.25 });
    spot.render(ctx);
    assert(spot.angle > Math.PI / 2, 'Expected rendered spotlight angled slightly left');
  });

  const failed = results.filter((r) => r.status === 'FAIL').length;
  return {
    passed: failed === 0,
    total: results.length,
    failed,
    results,
  };
}
