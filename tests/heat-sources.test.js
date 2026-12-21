import { HiddenHeatSource, createDefaultHeatSources } from '../js/simulation/heatSources.js?v=m16';
import { Bolometer } from '../js/simulation/bolometer.js?v=m14';

function assert(condition, message) {
  if (!condition) {
    throw new Error(message);
  }
}

export function runHeatSourceTests(canvas) {
  const results = [];

  function test(name, fn) {
    try {
      fn();
      results.push({ name, status: 'PASS' });
    } catch (err) {
      results.push({ name, status: 'FAIL', error: err.message });
    }
  }

  test('Hidden heat sources start undiscovered with independent positions and intensities', () => {
    const sources = createDefaultHeatSources();
    assert(sources.length === 3, `Expected 3 default heat sources, got ${sources.length}`);
    assert(sources.every((s) => !s.discovered), 'Expected all sources initially hidden');
    assert(sources[0].intensity !== sources[1].intensity, 'Expected distinct intensities');
  });

  test('Signal strength decreases with distance and increases with alignment', () => {
    const hs = new HiddenHeatSource({ id: 'HS-T', x: 200, y: 200, intensity: 40, range: 220 });
    const near = hs.computeSignal(230, 200, 1.0);
    const far = hs.computeSignal(450, 200, 1.0);
    const offAxis = hs.computeSignal(230, 200, 0.2);
    assert(near > far, `Expected near (${near.toFixed(2)}) > far (${far.toFixed(2)})`);
    assert(near > offAxis, `Expected aligned (${near.toFixed(2)}) > offAxis (${offAxis.toFixed(2)})`);
  });

  test('Bolometer detects hidden heat source and marks it discovered', () => {
    const hs = new HiddenHeatSource({ id: 'HS-D', x: 320, y: 180, intensity: 42, range: 240 });
    const bol = new Bolometer({ id: 'BOL-D', x: 210, y: 180, orientation: 0 });
    const alignment = bol.getAlignmentFactor(hs.x, hs.y);
    const sig = hs.computeSignal(bol.x, bol.y, alignment);
    hs.updateDetection(sig, 0.25);
    assert(hs.discovered === true, `Expected heat source discovered (signal=${sig.toFixed(2)})`);
  });

  test('Renders discovered heat sources alongside bolometer sensor', () => {
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#090c10';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    const bol = new Bolometer({ id: 'BOL-S', x: 160, y: 180, orientation: 0, temperature: 65 });
    const hs1 = new HiddenHeatSource({ id: 'HS-1', x: 360, y: 140, intensity: 36, discovered: true });
    hs1.detectionStrength = 0.85;
    const hs2 = new HiddenHeatSource({ id: 'HS-2', x: 520, y: 230, intensity: 28, discovered: false });
    hs2.detectionStrength = 0.18;

    bol.render(ctx);
    hs1.render(ctx);
    hs2.render(ctx);

    assert(hs1.discovered && !hs2.discovered, 'Expected one discovered and one hidden heat source');
  });

  const failed = results.filter((r) => r.status === 'FAIL').length;
  return {
    passed: failed === 0,
    total: results.length,
    failed,
    results,
  };
}
