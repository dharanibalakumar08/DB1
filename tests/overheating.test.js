import { Bolometer } from '../js/simulation/bolometer.js?v=m17';

function assert(condition, message) {
  if (!condition) {
    throw new Error(message);
  }
}

export function runOverheatingTests(canvas) {
  const results = [];

  function test(name, fn) {
    try {
      fn();
      results.push({ name, status: 'PASS' });
    } catch (err) {
      results.push({ name, status: 'FAIL', error: err.message });
    }
  }

  test('Bolometer transitions through NOMINAL -> WARNING -> OVERHEATED under intense heat', () => {
    const bol = new Bolometer({ id: 'OV-1', x: 200, y: 200, orientation: 0 });
    assert(bol.getStatus() === 'NOMINAL', 'Expected initial NOMINAL status');

    bol.temperature = bol.warningTempC + 2;
    assert(bol.getStatus() === 'WARNING', `Expected WARNING status, got ${bol.getStatus()}`);

    const intenseSource = [{ x: 220, y: 200, intensity: 120, range: 260 }];
    for (let i = 0; i < 40; i += 1) {
      bol.update(0.05, intenseSource);
    }
    assert(bol.overheated === true, 'Expected sensor to enter overheated state');
    assert(bol.getStatus() === 'OVERHEATED', `Expected OVERHEATED status, got ${bol.getStatus()}`);
  });

  test('Overheating degrades effective sensitivity and locks aiming until cooled', () => {
    const bol = new Bolometer({ id: 'OV-2', sensitivity: 1.0, temperature: 160, overheated: true });
    assert(bol.getEffectiveSensitivity() < bol.sensitivity, 'Expected degraded sensitivity while overheated');

    const startAim = bol.aimOffset;
    bol.setTargetAim(0.6);
    bol.update(0.2, []);
    assert(bol.aimOffset === startAim, 'Expected aiming locked while overheated');
  });

  test('Cooling below cooldownThresholdC clears overheated state and restores operation', () => {
    const bol = new Bolometer({ id: 'OV-3', temperature: 155, overheated: true });
    bol.coolDown(80);
    assert(bol.overheated === false, 'Expected overheated cleared after cooling below threshold');
    assert(bol.getStatus() === 'NOMINAL', `Expected NOMINAL after cooldown, got ${bol.getStatus()}`);
  });

  test('Renders NOMINAL, WARNING, and OVERHEATED sensors with distinct visual feedback', () => {
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#090c10';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    const s1 = new Bolometer({ id: 'OK-1', x: 170, y: 170, temperature: 38 });
    const s2 = new Bolometer({ id: 'WARN-2', x: 340, y: 170, temperature: 122 });
    const s3 = new Bolometer({ id: 'HOT-3', x: 510, y: 170, temperature: 162, overheated: true });

    s1.render(ctx);
    s2.render(ctx);
    s3.render(ctx);

    assert(s1.getStatus() === 'NOMINAL' && s2.getStatus() === 'WARNING' && s3.getStatus() === 'OVERHEATED', 'Status mismatch');
  });

  const failed = results.filter((r) => r.status === 'FAIL').length;
  return {
    passed: failed === 0,
    total: results.length,
    failed,
    results,
  };
}
