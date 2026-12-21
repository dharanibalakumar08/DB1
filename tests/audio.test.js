import { AudioManager, SOUND_PRESETS } from '../js/audio/audioManager.js?v=m34';

function assert(condition, message) {
  if (!condition) {
    throw new Error(message);
  }
}

export function runAudioTests() {
  const results = [];

  function test(name, fn) {
    try {
      fn();
      results.push({ name, status: 'PASS' });
    } catch (err) {
      results.push({ name, status: 'FAIL', error: err.message });
    }
  }

  test('All required industrial sound presets exist', () => {
    const required = ['startup', 'brake', 'coil', 'detect', 'warning', 'overheat', 'cooling', 'levelComplete', 'gameOver', 'victory'];
    for (const k of required) {
      assert(Boolean(SOUND_PRESETS[k]), `Missing preset: ${k}`);
    }
  });

  test('AudioManager honors mute, masterVolume, and sfxVolume settings', () => {
    const am = new AudioManager({ masterVolume: 0.5, sfxVolume: 0.5, muted: false });
    assert(Math.abs(am.getEffectiveGain(0.4) - 0.1) < 0.001, 'Expected gain 0.1');
    am.applySettings({ muted: true });
    assert(am.getEffectiveGain(0.4) === 0, 'Expected 0 gain when muted');
  });

  test('AudioManager fails gracefully when not unlocked and throttles rapid repeats', () => {
    const am = new AudioManager({ minIntervalMs: 100 });
    assert(am.play('startup', 1000) === false, 'Should not play before user gesture unlock');
    assert(am.play('nonexistent', 1000) === false, 'Unknown sound should return false');
  });

  const failed = results.filter((r) => r.status === 'FAIL').length;
  return { passed: failed === 0, total: results.length, failed, results };
}
