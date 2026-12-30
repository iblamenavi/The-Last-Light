export type InstallPlatform = 'ios' | 'android' | 'desktop';

export interface InstallGuide {
  heading: string;
  steps: string[];
  note: string;
}

export function detectInstallPlatform(userAgent: string): InstallPlatform {
  const ua = userAgent.toLowerCase();
  if (/iphone|ipad|ipod/.test(ua)) {
    return 'ios';
  }
  if (/android/.test(ua)) {
    return 'android';
  }
  return 'desktop';
}

export function isStandaloneDisplayMode(params: {
  matchStandalone: boolean;
  matchFullscreen: boolean;
  navigatorStandalone?: boolean;
}): boolean {
  return (
    params.matchStandalone ||
    params.matchFullscreen ||
    params.navigatorStandalone === true
  );
}

export function getInstallGuide(platform: InstallPlatform): InstallGuide {
  if (platform === 'ios') {
    return {
      heading: 'Install on iPhone / iPad',
      steps: [
        'Open this page directly in Safari.',
        'Tap the Share button in the toolbar.',
        'Scroll down and tap Add to Home Screen.',
      ],
      note: 'Launch from your home screen to play full-screen like an app.',
    };
  }
  if (platform === 'android') {
    return {
      heading: 'Install on Android Tablet / Phone',
      steps: [
        'Open the Shared App Link directly in Chrome (not inside a preview frame).',
        'Tap the three-dot menu (⋮) in the top-right corner.',
        'Tap Install app or Add to Home screen, then confirm.',
      ],
      note: 'Once installed, The Last Light opens full-screen in landscape with offline caching.',
    };
  }
  return {
    heading: 'Install The Last Light',
    steps: [
      'Open this link in Chrome or Edge on your Android tablet, phone, or computer.',
      'Click the install icon in the address bar or open the browser menu (⋮).',
      'Choose Install The Last Light to launch it full-screen.',
    ],
    note: 'You can keep updating the game here and your installed app updates automatically.',
  };
}
