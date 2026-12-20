import { CONFIG } from '../js/core/config.js';
import { Flywheel } from '../js/entities/turbine.js?v=m12';
import { clampTorque, computeBackspinTorque, computeNetTorque } from '../js/simulation/physics.js?v=m12';

function assert(condition, message) {
  if (!condition) {
    throw new Error(message);
  }
}

export function runTorqueTests(canvas) {
  const results = [];

  function test(name, fn) {
    try {
      fn();
      results.push({ name, status: 'PASS' });
    } catch (err) {
      results.push({ name, status: 'FAIL', error: err.message });
    }
  }

  test('clampTorque respects configured maxBackspinTorque limit', () => {
    const limit = CONFIG.flywheel.maxBackspinTorque;
    assert(clampTorque(limit * 2, limit) === limit, 'Expected positive clamp');
    assert(clampTorque(-limit * 2, limit) === -limit, 'Expected negative clamp');
    assert(clampTorque(100, limit) === 100, 'Expected value within range unchanged');
  });

  test('Backspin torque opposes clockwise and counterclockwise rotation', () => {
    const cwBackspin = computeBackspinTorque(100, CONFIG.flywheel.maxBackspinTorque);
    const ccwBackspin = computeBackspinTorque(-100, CONFIG.flywheel.maxBackspinTorque);
    assert(cwBackspin < 0, `Expected negative backspin for CW velocity, got ${cwBackspin}`);
    assert(ccwBackspin > 0, `Expected positive backspin for CCW velocity, got ${ccwBackspin}`);
    assert(computeBackspinTorque(0) === 0, 'Expected zero backspin when stopped');
  });

  test('Flywheel applyTorque clamps impulse and updates angular velocity via inertia', () => {
    const fw = new Flywheel({ angularVelocity: 0, targetVelocity: 0 });
    const clamped = fw.applyTorque(CONFIG.flywheel.maxBackspinTorque * 3, 0.1);
    assert(clamped === CONFIG.flywheel.maxBackspinTorque, 'Expected torque clamped to maxBackspinTorque');
    fw.update(0.5);
    assert(fw.angularVelocity > 0, 'Expected flywheel to spin after applying positive torque');
    assert(fw.backspinTorque < 0, 'Expected opposing backspinTorque while spinning CW');
  });

  test('computeNetTorque accounts for applied torque, backspin and friction', () => {
    const net = computeNetTorque({
      appliedTorque: 200,
      backspinTorque: -50,
      angularVelocity: 10,
      friction: CONFIG.flywheel.friction,
    });
    assert(net < 150, `Expected friction to reduce net torque below 150, got ${net}`);
  });

  test('Torque readings render with flywheel telemetry', () => {
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#090c10';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    const fw = new Flywheel({ id: 'FW-TRQ', x: 340, y: 180, radius: 110, angularVelocity: 4, targetVelocity: 4 });
    fw.update(0.1);
    fw.render(ctx);

    const reading = fw.getTorqueReading();
    assert(typeof reading.backspinTorque === 'number', 'Expected numeric backspinTorque');
    assert(typeof reading.netTorque === 'number', 'Expected numeric netTorque');
  });

  const failed = results.filter((r) => r.status === 'FAIL').length;
  return {
    passed: failed === 0,
    total: results.length,
    failed,
    results,
  };
}
