import { requireOptionalNativeModule } from 'expo-modules-core';

/**
 * Safe lazy loaders for optional native Expo modules.
 * Prevents Uncaught Error redboxes when running inside an older dev-client
 * that does not yet have a newly-installed native module compiled in.
 */

function hasExpoNativeModule(moduleName: string): boolean {
  try {
    return Boolean(requireOptionalNativeModule(moduleName));
  } catch {
    return false;
  }
}

export function getNotificationsSafe(): typeof import('expo-notifications') | null {
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const mod = require('expo-notifications') as typeof import('expo-notifications');
    if (!mod || typeof mod.getExpoPushTokenAsync !== 'function') return null;
    return mod;
  } catch {
    return null;
  }
}

export function getExpoAudioSafe(): typeof import('expo-audio') | null {
  try {
    if (!hasExpoNativeModule('ExpoAudio')) return null;
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    return require('expo-audio') as typeof import('expo-audio');
  } catch {
    return null;
  }
}

export function getExpoClipboardSafe(): typeof import('expo-clipboard') | null {
  try {
    if (!hasExpoNativeModule('ExpoClipboard')) return null;
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    return require('expo-clipboard') as typeof import('expo-clipboard');
  } catch {
    return null;
  }
}
