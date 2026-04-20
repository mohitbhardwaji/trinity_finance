import { OneSignal } from 'react-native-onesignal';
import { ONESIGNAL_APP_ID } from '../config/onesignal';

function isOneSignalConfigured(): boolean {
  const id = ONESIGNAL_APP_ID.trim();
  return Boolean(id && id !== 'YOUR_ONESIGNAL_APP_ID');
}

/**
 * Maps the signed-in user to OneSignal (SDK v5: {@link OneSignal.login} replaces legacy `setExternalUserId`).
 * Pass null/undefined to clear on logout.
 */
export function syncOneSignalUser(userId: string | null | undefined): void {
  if (!isOneSignalConfigured()) {
    return;
  }
  const id = userId?.trim();
  if (id) {
    OneSignal.login(id);
  } else {
    OneSignal.logout();
  }
}
