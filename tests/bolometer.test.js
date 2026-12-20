import { Bolometer } from '../js/simulation/bolometer.js';

function assert(condition, message) {
  if (!condition) {
    throw new Error(message);
  }
}

export function runBolometerTests(canvas) {
  const results = [];

  function test(name, fn) {
    try {
      fn();
      results.push({ name, status: 'PASS' });
    } catch (err) {
      results.push({ name, status: 'FAIL', error: err.message });
    }
  }

  test('Bolometer initializes with position, ambient temperature, sensitivity and nominal status', () => {
    const bol = new Bolometer({ id: 'B-01', x: 300, y: 200, sensitivity: 1.2 });
    assert(bol.id === 'B-01', 'ID mismatch');
    assert(bol.x === 300 && bol.y === 200, 'Position mismatch');
    assert(bol.sensitivity === 1.2, 'Sensitivity mismatch');
    assert(bol.temperature === bol.ambientTempC, 'Expected ambient initial temperature');
    assert(bol.getStatus() === 'NOMINAL', 'Expected NOMINAL initial status');
  });

  test('Heat absorption increases temperature and absorbedHeat scaled by sensitivity', () => {
    const low = new Bolometer({ id: 'B-LOW', sensitivity: 0.5 });
    const high = new Bolometer({ id: 'B-HIGH', sensitivity: 1.5 });
    low.absorbHeat(20, 0.25);
    high.absorbHeat(20, 0.25);
    assert(high.absorbedHeat > low.absorbedHeat, 'Expected higher sensitivity to absorb more heat');
    assert(high.temperature > low.temperature, 'Expected higher sensitivity sensor to heat faster');
    assert(high.thermalResponse > 0, 'Expected positive thermalResponse after absorbing heat');
  });

  test('Thermal response reacts stronger to closer heat sources over delta time', () => {
    const near = new Bolometer({ id: 'B-NEAR', x: 100, y: 100, range: 260 });
    const far = new Bolometer({ id: 'B-FAR', x: 420, y: 100, range: 260 });
    const source = [{ x: 120, y: 100, intensity: 40, range: 260 }];

    for (let i = 0; i < 20; i += 1) {
      near.update(0.05, source);
      far.update(0.05, source);
    }

    assert(near.temperature > far.temperature, `Expected near (${near.temperature.toFixed(1)}) > far (${far.temperature.toFixed(1)})`);
    assert(near.absorbedHeat > far.absorbedHeat, 'Expected near sensor to absorb more radiant flux');
  });

  test('Temperature cools toward ambient when heat sources are removed', () => {
    const bol = new Bolometer({ id: 'B-COOL', temperature: 95 });
    const startTemp = bol.temperature;
    for (let i = 0; i < 20; i += 1) {
      bol.update(0.05, []);
    }
    assert(bol.temperature < startTemp, `Expected temperature to cool below ${startTemp}, got ${bol.temperature}`);
    assert(bol.temperature >= bol.ambientTempC, 'Temperature should not drop below ambient');
  });

  test('Multiple independent bolometer assemblies render together with live readouts', () => {
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#090c10';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    const sensors = [
      new Bolometer({ id: 'BOL-A', x: 180, y: 170, orientation: 0, temperature: 45 }),
      new Bolometer({ id: 'BOL-B', x: 340, y: 170, orientation: -Math.PI / 2, temperature: 118 }),
      new Bolometer({ id: 'BOL-C', x: 500, y: 170, orientation: Math.PI, temperature: 158 }),
    ];

    for (const s of sensors) {
      s.update(0.016, []);
      s.render(ctx);
    }

    assert(sensors[0].getStatus() === 'NOMINAL', 'Expected BOL-A NOMINAL');
    assert(sensors[1].getStatus() === 'WARNING', 'Expected BOL-B WARNING');
    assert(sensors[2].getStatus() === 'CRITICAL', 'Expected BOL-C CRITICAL');
  });

  const failed = results.filter((r) => r.status === 'FAIL').length;
  return {
    passed: failed === 0,
    total: results.length,
    failed,
    results,
  };
}
