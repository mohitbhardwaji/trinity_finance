/**
 * OneSignal App ID (Dashboard → Settings → Keys & IDs).
 *
 * If the dashboard shows “failed to be subscribed” / not receiving notifications:
 *
 * Android
 * - Requires `android/app/google-services.json` from Firebase for the app id `com.raghav_capital`.
 *   Without it, Gradle skips the Google Services plugin and FCM never registers (no push token).
 * - OneSignal dashboard: Settings → Platforms → Google Android — link Firebase (FCM) per OneSignal docs.
 * - Device: notification permission granted; Logcat tags OneSignal / FCM for errors.
 *
 * iOS
 * - Xcode: Push Notifications capability; release builds need valid provisioning.
 * - OneSignal: Settings → Platforms → Apple iOS — upload APNs auth key (.p8) or certificates.
 *
 * Custom notification sound (must match native resources + OneSignal payloads):
 *
 * Android
 * - File: `android/app/src/main/res/raw/notification_sound.wav` (lowercase name, no spaces).
 * - Channel id is defined in `strings.xml` as `default_notification_channel_id` — use the same value
 *   when sending: `android_channel_id` (REST) or Android Channel in the composer.
 * - Sound field: `android_sound` = `notification_sound` (no `.wav`).
 * - If you change the channel’s sound in code, bump the channel id string (channels are immutable).
 *
 * iOS
 * - File: `ios/raghav_capital/notification_sound.wav` (in Xcode target → Copy Bundle Resources).
 * - OneSignal: set iOS sound to `notification_sound.wav` (with extension).
 */
// export const ONESIGNAL_APP_ID = '001b2cef-049e-46a0-97a9-9d1208d3ee8a';
export const ONESIGNAL_APP_ID = 'b0bbe8ac-0669-42ed-91b9-5e5c09069e93';

/** Same as `default_notification_channel_id` in android `strings.xml` — use in OneSignal as Android channel. */
export const ONESIGNAL_ANDROID_CHANNEL_ID = 'raghav_capital_push_v2';

/** Android `res/raw` name only (no extension) — OneSignal `android_sound` / dashboard custom sound. */
export const ONESIGNAL_ANDROID_SOUND_RAW_NAME = 'notification_sound';

/** Bundled filename for iOS — OneSignal iOS sound field. */
export const ONESIGNAL_IOS_SOUND_FILENAME = 'notification_sound.wav';
