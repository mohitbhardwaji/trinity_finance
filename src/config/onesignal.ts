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
export const ONESIGNAL_ANDROID_CHANNEL_ID = '2bde7658-097e-4eb0-bd5d-577bc396fe7a';

/** Android `res/raw` name only (no extension) — OneSignal `android_sound` / dashboard custom sound. */
export const ONESIGNAL_ANDROID_SOUND_RAW_NAME = 'notification_sound.wav';

/** Bundled filename for iOS — OneSignal iOS sound field. */
export const ONESIGNAL_IOS_SOUND_FILENAME = 'notification_sound.wav';
// {
//     "body": "It has been a while since you stopped by. We have added some amazing new features we think you will love. Come see what is new!",
//     "sound": "notification_sound.wav",
//     "title": "We miss you! 🌟",
//     "rawPayload": "{\"google.delivered_priority\":\"high\",\"google.sent_time\":1777146103051,\"google.ttl\":259200,\"google.original_priority\":\"high\",\"custom\":\"{\\\"i\\\":\\\"37804b8e-172f-461f-b9af-0e6827dfd142\\\",\\\"a\\\":{}}\",\"google.product_id\":111881503,\"pri\":\"6\",\"vis\":\"0\",\"chnl\":\"{\\\"id\\\":\\\"OS_2bde7658-097e-4eb0-bd5d-577bc396fe7a\\\",\\\"nm\\\":\\\"Default notification\\\",\\\"dscr\\\":\\\"Notifications for all alerts\\\",\\\"grp_id\\\":\\\"OS_8e5d72c2-e812-41e3-8ae6-0cacfec240ca\\\",\\\"grp_nm\\\":\\\"raghav_capital\\\"}\",\"from\":\"263472123112\",\"alert\":\"It has been a while since you stopped by. We have added some amazing new features we think you will love. Come see what is new!\",\"sound\":\"notification_sound.wav\",\"title\":\"We miss you! 🌟\",\"google.message_id\":\"0:1777146103055631%4d3f1abbf9fd7ecd\",\"google.c.sender.id\":\"263472123112\"}",
//     "notificationId": "37804b8e-172f-461f-b9af-0e6827dfd142",
//     "priority": 6,
//     "fromProjectNumber": "263472123112",
//     "lockScreenVisibility": 0,
//     "androidNotificationId": -156234844
// }


// {
//     "body": "₹8000 payment from Saksham was reverted",
//     "title": "Payment Reverted ↩️",
//     "rawPayload": "{\"google.delivered_priority\":\"high\",\"google.sent_time\":1777146264285,\"google.ttl\":2419200,\"google.original_priority\":\"high\",\"custom\":\"{\\\"i\\\":\\\"6b6a14b9-148a-421b-b963-87f2d322a3c8\\\",\\\"a\\\":{\\\"amount\\\":8000,\\\"payment_id\\\":\\\"e97ca6a3-ed36-41da-bb78-8ba170c90b75\\\",\\\"type\\\":\\\"PAYMENT_REVERTED\\\"}}\",\"google.product_id\":111881503,\"from\":\"263472123112\",\"alert\":\"₹8000 payment from Saksham was reverted\",\"title\":\"Payment Reverted ↩️\",\"google.message_id\":\"0:1777146264289300%4d3f1abbf9fd7ecd\",\"google.c.sender.id\":\"263472123112\"}",
//     "additionalData": {
//         "amount": 8000,
//         "type": "PAYMENT_REVERTED",
//         "payment_id": "e97ca6a3-ed36-41da-bb78-8ba170c90b75"
//     },
//     "notificationId": "6b6a14b9-148a-421b-b963-87f2d322a3c8",
//     "priority": 0,
//     "fromProjectNumber": "263472123112",
//     "lockScreenVisibility": 1,
//     "androidNotificationId": -1964228186
// }