import { InputManager } from '../js/core/input.js';

function assert(condition, message) {
  if (!condition) {
    throw new Error(message);
  }
}

export function runInputTests(canvas) {
  const results = [];

  function test(name, fn) {
    try {
      fn();
      results.push({ name, status: 'PASS' });
    } catch (err) {
      results.push({ name, status: 'FAIL', error: err.message });
    }
  }

  test('Keyboard keydown sets pressed and held', () => {
    const input = new InputManager(canvas);
    input.attach();
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowUp', code: 'ArrowUp' }));
    assert(input.isKeyPressed('ArrowUp') === true, 'Expected ArrowUp to be pressed');
    assert(input.isKeyHeld('ArrowUp') === true, 'Expected ArrowUp to be held');
    input.endFrame();
    assert(input.isKeyPressed('ArrowUp') === false, 'Expected ArrowUp pressed to clear after endFrame');
    assert(input.isKeyHeld('ArrowUp') === true, 'Expected ArrowUp to remain held');
    input.destroy();
  });

  test('Keyboard keyup clears held and sets released', () => {
    const input = new InputManager(canvas);
    input.attach();
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'w', code: 'KeyW' }));
    input.endFrame();
    window.dispatchEvent(new KeyboardEvent('keyup', { key: 'w', code: 'KeyW' }));
    assert(input.isKeyHeld('KeyW') === false, 'Expected KeyW held to be false after keyup');
    assert(input.isKeyReleased('KeyW') === true, 'Expected KeyW released to be true after keyup');
    input.destroy();
  });

  test('Control keys call preventDefault when active', () => {
    const input = new InputManager(canvas, { isActive: () => true });
    input.attach();
    const evt = new KeyboardEvent('keydown', { key: ' ', code: 'Space', cancelable: true });
    window.dispatchEvent(evt);
    assert(evt.defaultPrevented === true, 'Expected Space keydown to call preventDefault()');
    input.destroy();
  });

  test('Mouse screenToLogical converts scaled canvas coordinates to 1280x720', () => {
    const input = new InputManager(canvas, { logicalWidth: 1280, logicalHeight: 720 });
    const rect = canvas.getBoundingClientRect();
    const center = input.screenToLogical(rect.left + rect.width / 2, rect.top + rect.height / 2);
    assert(Math.abs(center.x - 640) < 1, `Expected center x ≈ 640, got ${center.x}`);
    assert(Math.abs(center.y - 360) < 1, `Expected center y ≈ 360, got ${center.y}`);
  });

  test('Mouse down and up track button states', () => {
    const input = new InputManager(canvas);
    input.attach();
    const rect = canvas.getBoundingClientRect();
    canvas.dispatchEvent(new MouseEvent('mousedown', { button: 0, clientX: rect.left + 10, clientY: rect.top + 10 }));
    assert(input.isMousePressed(0) === true, 'Expected mouse button 0 pressed');
    assert(input.isMouseHeld(0) === true, 'Expected mouse button 0 held');
    input.endFrame();
    window.dispatchEvent(new MouseEvent('mouseup', { button: 0 }));
    assert(input.isMouseHeld(0) === false, 'Expected mouse button 0 held false after mouseup');
    assert(input.isMouseReleased(0) === true, 'Expected mouse button 0 released true after mouseup');
    input.destroy();
  });

  const failed = results.filter((r) => r.status === 'FAIL').length;
  return {
    passed: failed === 0,
    total: results.length,
    failed,
    results,
  };
}
