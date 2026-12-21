import { computeThermalSignal, ThermalSignalProcessor } from '../js/simulation/signalProcessor.js?v=m18';
import { Bolometer } from '../js/simulation/bolometer.js?v=m17';
import { HiddenHeatSource } from '../js/simulation/heatSources.js?v=m16';

function assert(condition, message) {
  if (!condition) {
    throw new Error(message);
  }
}

export function runSignalTests(canvas) {
  const results = [];

  function test(name, fn) {
    try {
      fn();
      results.push({ name, status: 'PASS' });
    } catch (err) {
      results.push({ name, status: 'FAIL', error: err.message });
    }
  }

  test('Signal scales with heat intensity, proximity, and alignment', () => {
    const sensor = new Bolometer({ x: 200, y: 200, orientation: 0 });
    const strongNear = computeThermalSignal({
      source: { x: 240, y: 200, intensity: 40, range: 240 },
      sensor,
      alignment: 1.0,
    });
    const weakFar = computeThermalSignal({
      source: { x: 420, y: 200, intensity: 20, range: 240 },
      sensor,
      alignment: 0.3,
    });
    assert(strongNear > weakFar, `Expected strongNear (${strongNear.toFixed(2)}) > weakFar (${weakFar.toFixed(2)})`);
  });

  test('Overheated sensor degrades computed thermal signal', () => {
    const nominal = new Bolometer({ x: 200, y: 200, temperature: 30, overheated: false });
    const overheated = new Bolometer({ x: 200, y: 200, temperature: 160, overheated: true });
    const src = { x: 260, y: 200, intensity: 35, range: 240 };
    const sNom = computeThermalSignal({ source: src, sensor: nominal, alignment: 1 });
    const sHot = computeThermalSignal({ source: src, sensor: overheated, alignment: 1 });
    assert(sNom > sHot, `Expected nominal (${sNom.toFixed(2)}) > overheated (${sHot.toFixed(2)})`);
  });

  test('ThermalSignalProcessor detects and locks strong aligned heat sources', () => {
    const proc = new ThermalSignalProcessor({ detectionThreshold: 0.25, lockThreshold: 0.55 });
    const sensor = new Bolometer({ x: 200, y: 200, orientation: 0 });
    const hs = new HiddenHeatSource({ id: 'HS-LOCK', x: 260, y: 200, intensity: 45, range: 260 });

    let report;
    for (let i = 0; i < 15; i += 1) {
      report = proc.process(0.1, [sensor], [hs]);
    }
    assert(report.detectedCount === 1, 'Expected 1 detected source');
    assert(report.lockedCount === 1, 'Expected 1 locked source');
    assert(report.quality === 'LOCKED', `Expected LOCKED quality, got ${report.quality}`);
  });

  test('Renders live thermal signal meter on canvas', () => {
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#090c10';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    const proc = new ThermalSignalProcessor();
    const sensor = new Bolometer({ x: 200, y: 200, orientation: 0 });
    const hs = new HiddenHeatSource({ id: 'HS-V', x: 280, y: 200, intensity: 40, range: 260 });
    const report = proc.process(0.5, [sensor], [hs]);

    ctx.fillStyle = '#1b232e';
    ctx.fillRect(100, 160, 480, 28);
    ctx.fillStyle = report.quality === 'LOCKED' ? '#22c55e' : '#f0a830';
    ctx.fillRect(100, 160, 480 * report.filteredSignal, 28);
    ctx.strokeStyle = '#425166';
    ctx.strokeRect(100, 160, 480, 28);
    ctx.font = '14px ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace';
    ctx.fillStyle = '#d7e0ea';
    ctx.fillText(`THERMAL SIGNAL: ${Math.round(report.filteredSignal * 100)}% [${report.quality}]`, 100, 148);

    assert(report.filteredSignal > 0, 'Expected positive filtered signal');
  });

  const failed = results.filter((r) => r.status === 'FAIL').length;
  return {
    passed: failed === 0,
    total: results.length,
    failed,
    results,
  };
}
