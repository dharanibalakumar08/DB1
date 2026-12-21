import { HelpController, CONTROLS_REFERENCE } from '../js/ui/helpController.js?v=m32';

function assert(condition, message) {
  if (!condition) {
    throw new Error(message);
  }
}

export function runHelpTests(containerEl) {
  const results = [];

  function test(name, fn) {
    try {
      fn();
      results.push({ name, status: 'PASS' });
    } catch (err) {
      results.push({ name, status: 'FAIL', error: err.message });
    }
  }

  test('Controls reference includes all key bindings', () => {
    assert(CONTROLS_REFERENCE.length >= 8, 'Expected at least 8 control entries');
    assert(CONTROLS_REFERENCE.some((c) => c.keys.includes('SPACE')), 'Missing SPACE brake control');
    assert(CONTROLS_REFERENCE.some((c) => c.keys.includes('CLICK')), 'Missing click vent control');
  });

  test('Contextual hints display once and do not repeat after dismissal', () => {
    const key = 'db_test_hints_1';
    try { window.localStorage.removeItem(key); } catch {}
    const help = new HelpController(containerEl, { storageKey: key });
    assert(help.shouldShowHint('overheat') === true, 'Expected overheat hint initially shown');
    assert(typeof help.getHint('overheat') === 'string', 'Expected overheat hint text');

    help.dismissHint('overheat');
    assert(help.shouldShowHint('overheat') === false, 'Dismissed hint should not repeat');
    assert(help.getHint('overheat') === null, 'Dismissed getHint should return null');
  });

  test('Help dialog opens, renders controls, and closes cleanly', () => {
    const help = new HelpController(containerEl, { storageKey: 'db_test_hints_2' });
    help.open();
    assert(help.isOpen() && containerEl.textContent.includes('CONTROLS'), 'Expected open controls dialog');
    help.close();
    assert(!help.isOpen() && containerEl.innerHTML === '', 'Expected closed empty container');
  });

  const failed = results.filter((r) => r.status === 'FAIL').length;
  return { passed: failed === 0, total: results.length, failed, results };
}
