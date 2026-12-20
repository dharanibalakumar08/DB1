import { Flywheel } from '../js/entities/turbine.js?v=m11';
import { CONFIG } from '../js/core/config.js';

function assert(condition, message) {
  if (!condition) {
    throw new Error(message);
  }
}

export function runRpmTests(canvas) {
  const results = [];

  function test(name, fn) {
    try {
      fn();
      results.push({ name, status: 'PASS' });
    } catch (err) {
      results.push({ name, status: 'FAIL', error: err.message });
    }
  }

  test('Initial RPM accurately matches angular velocity', () => {
    const radPerSec = (120 * Math.PI * 2) / 60;
    const fw = new Flywheel({ angularVelocity: radPerSec, targetVelocity: radPerSec });
    assert(Math.abs(fw.getRpm() - 120) < 0.01, `Expected ~120 RPM, got ${fw.getRpm()}`);
    assert(fw.getDirection() === 'CW', 'Expected CW direction');
    assert(fw.getSpeedStatus() === 'SAFE', `Expected SAFE status, got ${fw.getSpeedStatus()}`);
  });

  test('Acceleration smoothly increases clockwise RPM', () => {
    const fw = new Flywheel({ angularVelocity: 0, targetVelocity: 0, accelerationRate: 10 });
    fw.accelerate(5);
    fw.update(0.2);
    assert(fw.angularVelocity > 0 && fw.getRpm() > 0, 'Expected positive velocity and RPM');
    fw.update(0.5);
    assert(Math.abs(fw.angularVelocity - 5) < 0.01, `Expected target velocity 5, got ${fw.angularVelocity}`);
  });

  test('Deceleration smoothly reduces RPM toward zero', () => {
    const fw = new Flywheel({ angularVelocity: 6, targetVelocity: 6, decelerationRate: 4 });
    fw.decelerate(4);
    fw.update(0.5);
    assert(fw.angularVelocity < 6 && fw.angularVelocity >= 2, `Expected decelerated velocity, got ${fw.angularVelocity}`);
    assert(fw.getRpm() > 0, 'Expected still spinning CW');
  });

  test('Counterclockwise rotation reports CCW direction and negative RPM', () => {
    const fw = new Flywheel({ angularVelocity: 0, targetVelocity: 0, accelerationRate: 8 });
    fw.accelerate(-4);
    fw.update(0.6);
    assert(fw.angularVelocity < 0, 'Expected negative angular velocity');
    assert(fw.getRpm() < 0, 'Expected negative RPM for CCW');
    assert(fw.getDirection() === 'CCW', `Expected CCW direction, got ${fw.getDirection()}`);
  });

  test('Maximum RPM safety limit clamps angular velocity and RPM', () => {
    const fw = new Flywheel({ maxRpm: CONFIG.flywheel.maxRpm });
    fw.setTargetRpm(CONFIG.flywheel.maxRpm * 2);
    for (let i = 0; i < 200; i += 1) {
      fw.update(1);
    }
    assert(fw.getAbsRpm() <= CONFIG.flywheel.maxRpm + 0.01, `Exceeded maxRpm: ${fw.getAbsRpm()}`);
    assert(fw.getSpeedStatus() === 'CRITICAL', `Expected CRITICAL status at maxRpm, got ${fw.getSpeedStatus()}`);
  });

  test('Braking with stop() smoothly brings flywheel to STOPPED', () => {
    const fw = new Flywheel({ angularVelocity: 5, targetVelocity: 5, decelerationRate: 5 });
    fw.stop();
    fw.update(1.2);
    assert(fw.angularVelocity === 0, `Expected 0 angular velocity, got ${fw.angularVelocity}`);
    assert(fw.getAbsRpm() === 0, 'Expected 0 RPM');
    assert(fw.getDirection() === 'STOPPED', 'Expected STOPPED direction');
    assert(fw.getSpeedStatus() === 'STOPPED', 'Expected STOPPED speed status');
  });

  test('Delta-time updates remain consistent across different frame rates', () => {
    const fw60 = new Flywheel({ angularVelocity: 2, targetVelocity: 2 });
    const fw30 = new Flywheel({ angularVelocity: 2, targetVelocity: 2 });

    for (let i = 0; i < 60; i += 1) {
      fw60.update(1 / 60);
    }
    for (let i = 0; i < 30; i += 1) {
      fw30.update(1 / 30);
    }

    assert(
      Math.abs(fw60.angle - fw30.angle) < 0.001,
      `Delta-time mismatch: 60fps=${fw60.angle}, 30fps=${fw30.angle}`
    );

    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#090c10';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    fw60.x = 220;
    fw60.y = 180;
    fw60.radius = 96;
    fw60.id = '60-FPS';
    fw60.render(ctx);

    fw30.x = 460;
    fw30.y = 180;
    fw30.radius = 96;
    fw30.id = '30-FPS';
    fw30.render(ctx);
  });

  const failed = results.filter((r) => r.status === 'FAIL').length;
  return {
    passed: failed === 0,
    total: results.length,
    failed,
    results,
  };
}
