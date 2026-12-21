import {
  circleContainsPoint,
  circlesIntersect,
  rectContainsPoint,
  InteractionManager,
} from '../js/simulation/interaction.js?v=m19';
import { Bolometer } from '../js/simulation/bolometer.js?v=m17';

function assert(condition, message) {
  if (!condition) {
    throw new Error(message);
  }
}

export function runInteractionTests(canvas) {
  const results = [];

  function test(name, fn) {
    try {
      fn();
      results.push({ name, status: 'PASS' });
    } catch (err) {
      results.push({ name, status: 'FAIL', error: err.message });
    }
  }

  test('Geometric collision helpers accurately detect circle and rect hits', () => {
    assert(circleContainsPoint(100, 100, 30, 110, 110) === true, 'Point should be inside circle');
    assert(circleContainsPoint(100, 100, 30, 150, 100) === false, 'Point should be outside circle');
    assert(circlesIntersect(0, 0, 20, 35, 0, 20) === true, 'Circles should intersect');
    assert(circlesIntersect(0, 0, 20, 60, 0, 20) === false, 'Circles should not intersect');
    assert(rectContainsPoint(10, 10, 50, 40, 30, 30) === true, 'Point should be inside rect');
  });

  test('InteractionManager rejects out-of-bounds and disabled interactions', () => {
    const im = new InteractionManager({ width: 1280, height: 720 });
    im.registerTarget({ id: 'T1', x: 200, y: 200, radius: 40 });
    const oob = im.interactAt(-10, 200, { allowed: true });
    assert(oob.interacted === false && oob.reason === 'OUT_OF_BOUNDS', 'Expected OUT_OF_BOUNDS');

    const disabled = im.interactAt(200, 200, { allowed: false });
    assert(disabled.interacted === false && disabled.reason === 'INTERACTION_DISABLED', 'Expected INTERACTION_DISABLED');
  });

  test('Clicking a bolometer triggers emergency vent cooling interaction', () => {
    const im = new InteractionManager({ width: 1280, height: 720 });
    const bol = new Bolometer({ id: 'BOL-INT', x: 300, y: 200, temperature: 130 });
    im.registerTarget({
      id: bol.id,
      type: 'bolometer',
      x: bol.x,
      y: bol.y,
      radius: 42,
      entity: bol,
      onInteract: (entity) => ({ cooledTo: entity.coolDown(20) }),
    });

    const res = im.interactAt(305, 205, { allowed: true });
    assert(res.interacted === true && res.targetId === 'BOL-INT', 'Expected BOL-INT interaction');
    assert(bol.temperature === 110, `Expected cooled temperature 110, got ${bol.temperature}`);
  });

  test('Renders interactive target bounding zones on canvas', () => {
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#090c10';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(220, 180, 60, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = '#f0a830';
    ctx.beginPath();
    ctx.arc(460, 180, 44, 0, Math.PI * 2);
    ctx.stroke();

    ctx.font = '12px ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace';
    ctx.fillStyle = '#d7e0ea';
    ctx.textAlign = 'center';
    ctx.fillText('FW-MAIN HIT ZONE', 220, 184);
    ctx.fillText('BOL-L VENT ZONE', 460, 184);

    assert(circlesIntersect(220, 180, 60, 460, 180, 44) === false, 'Distinct machinery zones should not overlap');
  });

  const failed = results.filter((r) => r.status === 'FAIL').length;
  return {
    passed: failed === 0,
    total: results.length,
    failed,
    results,
  };
}
