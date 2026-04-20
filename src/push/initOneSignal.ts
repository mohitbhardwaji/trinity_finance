import { OneSignal, LogLevel } from 'react-native-onesignal';
import { ONESIGNAL_APP_ID } from '../config/onesignal';
import { store } from '../store';
import { syncOneSignalUser } from './oneSignalUser';

let initialized = false;

/**
 * Call once at app startup. Safe to call multiple times (no-op after first).
 */
export function initOneSignal(): void {
  if (initialized) return;

  const appId = ONESIGNAL_APP_ID.trim();
  if (!appId || appId === 'YOUR_ONESIGNAL_APP_ID') {
    if (__DEV__) {
      console.warn(
        '[OneSignal] Set ONESIGNAL_APP_ID in src/config/onesignal.ts (Dashboard → Settings → Keys & IDs).',
      );
    }
    return;
  }

  if (__DEV__) {
    OneSignal.Debug.setLogLevel(LogLevel.Verbose);
  } else {
    OneSignal.Debug.setLogLevel(LogLevel.Warn);
  }

  OneSignal.initialize(appId);
  // Do not auto-trigger native permission prompt on startup.
  // We rely on the OneSignal-managed prompt flow (e.g. IAM prompt) instead.

  initialized = true;

  // Rehydrate may run before init; ensure external id is set after SDK is ready.
  const { auth, currentUserId } = store.getState();
  if (auth.isLoggedIn && currentUserId) {
    syncOneSignalUser(currentUserId);
  }
}
