import { Bolometer } from '../js/simulation/bolometer.js?v=m14';

function assert(condition, message) {
  if (!condition) {
    throw new Error(message);
  }
}

export function runAimingTests(canvas) {
  const results = [];

  function test(name, fn) {
    try {
      fn();
      results.push({ name, status: 'PASS' });
    } catch (err) {
      results.push({ name, status: 'FAIL', error: err.message });
    }
  }

  test('setTargetAim clamps aiming offset within minAimOffset and maxAimOffset', () => {
    const bol = new Bolometer({ minAimOffset: -0.5, maxAimOffset: 0.5 });
    assert(bol.setTargetAim(1.5) === 0.5, 'Expected positive clamp to 0.5');
    assert(bol.setTargetAim(-1.5) === -0.5, 'Expected negative clamp to -0.5');
    assert(bol.setTargetAim(0.25) === 0.25, 'Expected in-range value unchanged');
  });

  test('Smooth delta-time rotation moves orientation toward targetAimOffset', () => {
    const bol = new Bolometer({ orientation: 0, aimSpeed: 2.0 });
    bol.setTargetAim(0.8);
    bol.update(0.2, []);
    assert(bol.aimOffset > 0 && bol.aimOffset < 0.8, `Expected smooth partial rotation, got ${bol.aimOffset}`);
    bol.update(0.5, []);
    assert(Math.abs(bol.aimOffset - 0.8) < 0.001, `Expected reached target 0.8, got ${bol.aimOffset}`);
  });

  test('aimAt rotates sensor toward world coordinates relative to baseOrientation', () => {
    const bol = new Bolometer({ x: 200, y: 200, orientation: 0 });
    bol.aimAt(300, 250);
    assert(bol.targetAimOffset > 0, 'Expected positive angle offset when aiming down-right');
    bol.update(1.0, []);
    assert(bol.orientation > 0, 'Expected orientation to rotate downward');
  });

  test('Alignment increases absorbed heat when aimed directly at heat source', () => {
    const aimed = new Bolometer({ x: 200, y: 200, orientation: 0, aimOffset: 0, targetAimOffset: 0 });
    const away = new Bolometer({
      x: 200,
      y: 200,
      orientation: 0,
      aimOffset: Math.PI / 3,
      targetAimOffset: Math.PI / 3,
      minAimOffset: -Math.PI,
      maxAimOffset: Math.PI,
    });
    const source = [{ x: 320, y: 200, intensity: 40, range: 260 }];
    aimed.update(0.1, source);
    away.update(0.1, source);
    assert(
      aimed.absorbedHeat > away.absorbedHeat,
      `Expected aimed (${aimed.absorbedHeat.toFixed(2)}) > away (${away.absorbedHeat.toFixed(2)})`
    );
  });

  test('Renders aimed bolometer assemblies with directional cones', () => {
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#090c10';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    const b1 = new Bolometer({ id: 'AIM-L', x: 200, y: 180, orientation: 0, temperature: 55 });
    const b2 = new Bolometer({ id: 'AIM-R', x: 480, y: 180, orientation: Math.PI, temperature: 88 });
    b1.aimAt(340, 120);
    b2.aimAt(340, 240);
    b1.update(0.5, []);
    b2.update(0.5, []);
    b1.render(ctx);
    b2.render(ctx);

    assert(b1.aimOffset < 0, 'Expected AIM-L angled upward');
    assert(b2.aimOffset < 0, 'Expected AIM-R angled downward toward center');
  });

  const failed = results.filter((r) => r.status === 'FAIL').length;
  return {
    passed: failed === 0,
    total: results.length,
    failed,
    results,
  };
}
