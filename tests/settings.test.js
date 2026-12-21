import { SettingsController, DEFAULT_SETTINGS, sanitizeSettings } from '../js/ui/settingsController.js?v=m33';

function assert(condition, message) {
  if (!condition) {
    throw new Error(message);
  }
}

export function runSettingsTests(containerEl) {
  const results = [];

  function test(name, fn) {
    try {
      fn();
      results.push({ name, status: 'PASS' });
    } catch (err) {
      results.push({ name, status: 'FAIL', error: err.message });
    }
  }

  test('sanitizeSettings recovers safely from invalid or out-of-range values', () => {
    const clean = sanitizeSettings({ masterVolume: 99, sfxVolume: -5, muted: 'yes', highContrast: true });
    assert(clean.masterVolume === 1, 'Expected masterVolume clamped to 1');
    assert(clean.sfxVolume === 0, 'Expected sfxVolume clamped to 0');
    assert(clean.muted === DEFAULT_SETTINGS.muted, 'Expected invalid boolean fallback');
    assert(clean.highContrast === true, 'Expected valid boolean preserved');
  });

  test('SettingsController persists updates to localStorage and restores defaults', () => {
    const key = 'db_test_settings_1';
    try { window.localStorage.removeItem(key); } catch {}
    const sc1 = new SettingsController(containerEl, { storageKey: key });
    sc1.update({ masterVolume: 0.35, highContrast: true, reducedEffects: true });

    const sc2 = new SettingsController(containerEl, { storageKey: key });
    const loaded = sc2.getSettings();
    assert(loaded.masterVolume === 0.35 && loaded.highContrast === true, 'Expected persisted settings');

    sc2.restoreDefaults();
    assert(sc2.getSettings().masterVolume === DEFAULT_SETTINGS.masterVolume, 'Expected defaults restored');
    assert(sc2.getSettings().highContrast === false, 'Expected highContrast reset to false');
  });

  const failed = results.filter((r) => r.status === 'FAIL').length;
  return { passed: failed === 0, total: results.length, failed, results };
}
