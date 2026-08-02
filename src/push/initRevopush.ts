/**
 * Revopush is integrated manually in App.tsx so we can use the same update gate UI
 * as store version checks (AppGateScreen + AppOptionalUpdateModal).
 *
 * Native keys remain in Android strings / iOS Info.plist; JS may pass deploymentKey on check.
 */
export { default as codePush } from '@revopush/react-native-code-push';
