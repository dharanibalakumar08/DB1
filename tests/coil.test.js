import { computeCoilOutputKw, CoilOutputSystem } from '../js/simulation/grid.js?v=m13';

function assert(condition, message) {
  if (!condition) {
    throw new Error(message);
  }
}

export function runCoilTests(canvas) {
  const results = [];

  function test(name, fn) {
    try {
      fn();
      results.push({ name, status: 'PASS' });
    } catch (err) {
      results.push({ name, status: 'FAIL', error: err.message });
    }
  }

  test('Coil output is zero when RPM or torque is zero', () => {
    assert(computeCoilOutputKw({ rpm: 0, torque: 100 }) === 0, 'Expected 0 kW at 0 RPM');
    assert(computeCoilOutputKw({ rpm: 500, torque: 0 }) === 0, 'Expected 0 kW at 0 torque');
  });

  test('Coil output scales positively with RPM and torque', () => {
    const low = computeCoilOutputKw({ rpm: 200, torque: 100 });
    const high = computeCoilOutputKw({ rpm: 800, torque: 200 });
    assert(low > 0, 'Expected positive low output');
    assert(high > low, `Expected high (${high}) > low (${low})`);
  });

  test('Coil output respects maxOutputKw ceiling', () => {
    const capped = computeCoilOutputKw({ rpm: 5000, torque: 2000, maxOutputKw: 250 });
    assert(capped === 250, `Expected capped output 250, got ${capped}`);
  });

  test('CoilOutputSystem tracks peak output, energy (kWh) and status', () => {
    const coil = new CoilOutputSystem({ maxOutputKw: 100, overloadThreshold: 0.8 });
    assert(coil.getStatus() === 'IDLE', 'Expected initial IDLE status');

    const r1 = coil.update(1.0, { rpm: 600, torque: 200 });
    assert(r1.outputKw > 0, 'Expected generating output');
    assert(r1.totalEnergyKwh > 0, 'Expected positive cumulative energy');
    assert(r1.peakOutputKw === r1.outputKw, 'Expected peakOutputKw to track output');

    const r2 = coil.update(1.0, { rpm: 3000, torque: 900 });
    assert(r2.status === 'OVERLOAD', `Expected OVERLOAD status, got ${r2.status}`);
  });

  test('Visual output meter renders live coil kW reading', () => {
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#090c10';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    const coil = new CoilOutputSystem({ maxOutputKw: 250 });
    const reading = coil.update(0.5, { rpm: 1200, torque: 400 });

    const barW = 480;
    const barH = 32;
    const x = 100;
    const y = 160;
    ctx.fillStyle = '#1b232e';
    ctx.fillRect(x, y, barW, barH);
    ctx.fillStyle = reading.status === 'OVERLOAD' ? '#ef4444' : '#f0a830';
    ctx.fillRect(x, y, barW * reading.loadRatio, barH);
    ctx.strokeStyle = '#425166';
    ctx.strokeRect(x, y, barW, barH);

    ctx.font = '14px ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace';
    ctx.fillStyle = '#d7e0ea';
    ctx.fillText(`COIL OUTPUT: ${reading.outputKw.toFixed(1)} kW (${reading.status})`, x, y - 12);

    assert(reading.outputKw > 0, 'Expected positive rendered coil output');
  });

  const failed = results.filter((r) => r.status === 'FAIL').length;
  return {
    passed: failed === 0,
    total: results.length,
    failed,
    results,
  };
}
