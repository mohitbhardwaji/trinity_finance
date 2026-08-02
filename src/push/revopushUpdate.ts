import codePush, { type RemotePackage } from '@revopush/react-native-code-push';
import { REVOPUSH_DEPLOYMENT_KEY_STAGING } from '../config/revopush';

export type RevopushUpdateOffer = {
  remotePackage: RemotePackage;
  label: string;
  description: string;
  isMandatory: boolean;
};

/** Skip OTA check in debug — Metro serves JS; Revopush targets release bundles. */
export function isRevopushUpdateCheckEnabled(): boolean {
  return !__DEV__;
}

export async function checkRevopushForUpdate(): Promise<RevopushUpdateOffer | null> {
  if (!isRevopushUpdateCheckEnabled()) {
    return null;
  }

  try {
    const update = await codePush.checkForUpdate(REVOPUSH_DEPLOYMENT_KEY_STAGING);
    if (!update) {
      return null;
    }

    const description = update.description?.trim();
    return {
      remotePackage: update,
      label: update.label,
      description:
        description ||
        (update.isMandatory
          ? 'A required app update is available. Tap Update to download and apply it now.'
          : 'A new version is available with improvements. You can install it now or continue and update later.'),
      isMandatory: update.isMandatory,
    };
  } catch (e) {
    console.warn('[Revopush] checkForUpdate failed', e);
    return null;
  }
}

export async function downloadAndInstallRevopushUpdate(
  offer: RevopushUpdateOffer,
): Promise<void> {
  const local = await offer.remotePackage.download();
  await local.install(codePush.InstallMode.IMMEDIATE);
  await codePush.notifyAppReady();
  codePush.restartApp();
}
