import { AppState, InteractionManager, Platform } from 'react-native';
import { OneSignal, LogLevel, OSNotificationPermission } from 'react-native-onesignal';
import SoundPlayer from 'react-native-sound-player';
import { ONESIGNAL_APP_ID } from '../config/onesignal';
import { store } from '../store';
import { syncOneSignalUser } from './oneSignalUser';

let initialized = false;

function logPermissionNativeLabel(value: OSNotificationPermission): string {
  return OSNotificationPermission[value] ?? String(value);
}

/**
 * Android: permission dialogs need a resumed Activity. After Splash → MainActivity,
 * requesting immediately can leave OneSignal's promise unresolved. Wait for active + paint.
 */
function runAfterUiSettled(run: () => void): void {
  const schedule = (): void => {
    InteractionManager.runAfterInteractions(() => {
      const delayMs = Platform.OS === 'android' ? 500 : 0;
      setTimeout(run, delayMs);
    });
  };
  if (AppState.currentState === 'active') {
    schedule();
    return;
  }
  const sub = AppState.addEventListener('change', (state) => {
    if (state === 'active') {
      sub.remove();
      schedule();
    }
  });
}

async function logPushRegistrationState(context: string): Promise<void> {
  try {
    const [subId, token, optedIn] = await Promise.all([
      OneSignal.User.pushSubscription.getIdAsync(),
      OneSignal.User.pushSubscription.getTokenAsync(),
      OneSignal.User.pushSubscription.getOptedInAsync(),
    ]);
    if (!token && optedIn) {
      void context;
      void subId;
    }
  } catch (e) {
    void e;
  }
}

/** Ensures the user is eligible to receive push after OS permission is granted. */
async function optInPushIfPermitted(context: string): Promise<void> {
  const permitted = await OneSignal.Notifications.getPermissionAsync();
  if (!permitted) {
    void context;
    return;
  }
  OneSignal.User.pushSubscription.optIn();
  await logPushRegistrationState(`after optIn (${context})`);
}

function playForegroundNotificationSound(notification: any): void {
  try {
    void notification;
    SoundPlayer.playSoundFile('notification_sound', 'wav');
  } catch (e) {
    console.log('[OneSignal] foreground sound playback failed', e);
  }
}

/**
 * Call once at app startup. Safe to call multiple times (no-op after first).
 */
export function initOneSignal(): void {
  if (initialized) {
    return;
  }

  const appId = ONESIGNAL_APP_ID.trim();
  if (!appId || appId === 'YOUR_ONESIGNAL_APP_ID') {
    return;
  }

  const logLevel = __DEV__ ? LogLevel.Verbose : LogLevel.Warn;
  OneSignal.Debug.setLogLevel(logLevel);

  OneSignal.initialize(appId);
  console.log('[OneSignal] initialized');

  OneSignal.Notifications.addEventListener('permissionChange', (granted: boolean) => {
    if (granted) {
      void optInPushIfPermitted('permissionChange');
    } else {
      void logPushRegistrationState('after permissionChange');
    }
  });

  // Ensure foreground pushes also show as top banner/popup when app is open.
  OneSignal.Notifications.addEventListener('foregroundWillDisplay', (event: any) => {
    const notification = event?.notification ?? event?.getNotification?.();
    console.log('[OneSignal] foreground notification received', notification ?? event);
    playForegroundNotificationSound(notification ?? event);
    event.preventDefault();
    if (notification?.display) {
      void notification.display();
    }
  });

  // Fires when user opens/taps a delivered notification.
  OneSignal.Notifications.addEventListener('click', (event: any) => {
    const notification = event?.notification ?? event?.result?.notification;
    console.log('[OneSignal] notification opened', notification ?? event);
  });

  OneSignal.User.pushSubscription.addEventListener('change', (event) => {
    void event;
  });

  initialized = true;

  const runPermissionFlow = (): void => {
    void (async () => {
      try {
        const canPrompt = await OneSignal.Notifications.canRequestPermission();
        const hasPermission = await OneSignal.Notifications.getPermissionAsync();
        let nativePerm: string | undefined;
        if (Platform.OS === 'ios') {
          const n = await OneSignal.Notifications.permissionNative();
          nativePerm = logPermissionNativeLabel(n);
        }
        void nativePerm;

        if (canPrompt) {
          const accepted = await OneSignal.Notifications.requestPermission(false);
          if (accepted) {
            await optInPushIfPermitted('requestPermission accepted');
          }
        } else {
          if (hasPermission) {
            await optInPushIfPermitted('already had permission');
          }
        }

        await logPushRegistrationState('after permission flow');
      } catch (e) {
        void e;
      }
    })();
  };

  runAfterUiSettled(runPermissionFlow);

  // Rehydrate may run before init; ensure external id is set after SDK is ready.
  const { auth, currentUserId } = store.getState();
  if (auth.isLoggedIn && currentUserId) {
    syncOneSignalUser(currentUserId);
  }
}
