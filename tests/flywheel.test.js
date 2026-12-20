import { Flywheel } from '../js/entities/turbine.js';

function assert(condition, message) {
  if (!condition) {
    throw new Error(message);
  }
}

export function runFlywheelTests(canvas) {
  const results = [];

  function test(name, fn) {
    try {
      fn();
      results.push({ name, status: 'PASS' });
    } catch (err) {
      results.push({ name, status: 'FAIL', error: err.message });
    }
  }

  test('Flywheel initializes with position, radius, angle and velocity', () => {
    const fw = new Flywheel({ id: 'T-01', x: 640, y: 360, radius: 120, angularVelocity: 2 });
    assert(fw.x === 640 && fw.y === 360, 'Position mismatch');
    assert(fw.radius === 120, 'Radius mismatch');
    assert(fw.angularVelocity === 2, 'Angular velocity mismatch');
    assert(fw.getDirection() === 'CW', 'Expected CW direction');
  });

  test('Delta-time rotation advances angle smoothly', () => {
    const fw = new Flywheel({ angularVelocity: 2, targetVelocity: 2 });
    fw.update(0.5);
    assert(Math.abs(fw.angle - 1.0) < 0.01, `Expected angle ~1.0, got ${fw.angle}`);
  });

  test('Supports clockwise and counterclockwise rotation', () => {
    const fw = new Flywheel({ angularVelocity: -3, targetVelocity: -3 });
    assert(fw.getDirection() === 'CCW', 'Expected CCW direction');
    fw.update(0.5);
    assert(fw.angle < 0, 'Expected negative angle for CCW rotation');
  });

  test('Supports acceleration, deceleration and stop', () => {
    const fw = new Flywheel({ angularVelocity: 0, targetVelocity: 0, accelerationRate: 4, decelerationRate: 4 });
    fw.accelerate(2);
    fw.update(0.5);
    assert(fw.angularVelocity === 2, `Expected velocity 2 after accelerate, got ${fw.angularVelocity}`);
    fw.stop();
    fw.update(1.0);
    assert(fw.angularVelocity === 0 && fw.getDirection() === 'STOPPED', 'Expected wheel to stop');
  });

  test('Multiple flywheels render together without duplicating logic', () => {
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#090c10';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    const wheels = [
      new Flywheel({ id: 'FW-A', x: 220, y: 180, radius: 100, angularVelocity: 1.8 }),
      new Flywheel({ id: 'FW-B', x: 460, y: 180, radius: 80, angularVelocity: -2.6, rimColor: '#6d4b2a' }),
    ];
    for (const w of wheels) {
      w.update(0.1);
      w.render(ctx);
    }
    assert(wheels[0].getDirection() === 'CW' && wheels[1].getDirection() === 'CCW', 'Expected independent directions');
  });

  const failed = results.filter((r) => r.status === 'FAIL').length;
  return {
    passed: failed === 0,
    total: results.length,
    failed,
    results,
  };
}
