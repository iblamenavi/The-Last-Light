import test from 'node:test';
import assert from 'node:assert/strict';
import {
  detectInstallPlatform,
  getInstallGuide,
  isStandaloneDisplayMode,
} from './pwa';

test('detectInstallPlatform identifies Android, iOS, and desktop user agents', () => {
  assert.equal(
    detectInstallPlatform(
      'Mozilla/5.0 (Linux; Android 14; SM-X910) AppleWebKit/537.36 Chrome/126.0 Safari/537.36'
    ),
    'android'
  );
  assert.equal(
    detectInstallPlatform(
      'Mozilla/5.0 (iPad; CPU OS 17_4 like Mac OS X) AppleWebKit/605.1.15 Safari/604.1'
    ),
    'ios'
  );
  assert.equal(
    detectInstallPlatform(
      'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 Chrome/126.0 Safari/537.36'
    ),
    'desktop'
  );
});

test('isStandaloneDisplayMode detects standalone, fullscreen, and iOS navigator.standalone', () => {
  assert.equal(
    isStandaloneDisplayMode({
      matchStandalone: false,
      matchFullscreen: false,
      navigatorStandalone: false,
    }),
    false
  );
  assert.equal(
    isStandaloneDisplayMode({
      matchStandalone: true,
      matchFullscreen: false,
    }),
    true
  );
  assert.equal(
    isStandaloneDisplayMode({
      matchStandalone: false,
      matchFullscreen: true,
    }),
    true
  );
  assert.equal(
    isStandaloneDisplayMode({
      matchStandalone: false,
      matchFullscreen: false,
      navigatorStandalone: true,
    }),
    true
  );
});

test('getInstallGuide returns tailored 3-step instructions for each platform', () => {
  const androidGuide = getInstallGuide('android');
  assert.match(androidGuide.heading, /Android/i);
  assert.equal(androidGuide.steps.length, 3);
  assert.match(androidGuide.steps.join(' '), /Chrome/i);

  const iosGuide = getInstallGuide('ios');
  assert.match(iosGuide.heading, /iPhone|iPad/i);
  assert.equal(iosGuide.steps.length, 3);
  assert.match(iosGuide.steps.join(' '), /Share/i);

  const desktopGuide = getInstallGuide('desktop');
  assert.equal(desktopGuide.steps.length, 3);
  assert.ok(desktopGuide.note.length > 0);
});
