import type { AppVersionConfig } from '../../config/appVersionConfig';
import type { AppGateState } from './types';

export const CURRENT_APP_VERSION = String(
  (require('../../../package.json') as { version?: string }).version ?? '0.0.0',
);

function normalizeVersion(version: string): number[] {
  return version
    .split('.')
    .map(part => Number.parseInt(part, 10))
    .map(n => (Number.isFinite(n) ? n : 0));
}

function isVersionLower(current: string, target: string): boolean {
  if (!target.trim()) {
    return false;
  }
  const a = normalizeVersion(current);
  const b = normalizeVersion(target);
  const max = Math.max(a.length, b.length);
  for (let i = 0; i < max; i += 1) {
    const av = a[i] ?? 0;
    const bv = b[i] ?? 0;
    if (av < bv) return true;
    if (av > bv) return false;
  }
  return false;
}

function formatEstimatedLabel(iso?: string): string | null {
  if (!iso?.trim()) {
    return null;
  }
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) {
    return null;
  }
  try {
    return `Estimated: ${d.toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })}`;
  } catch {
    return null;
  }
}

export function evaluateAppGateState(
  config: AppVersionConfig,
  currentVersion: string,
  dismissedOptionalVersion: string | null,
): AppGateState {
  const maintenanceBlock =
    config.maintenance.isEnabled &&
    !config.maintenance.allowBypassVersions.includes(currentVersion);
  if (maintenanceBlock) {
    return {
      type: 'maintenance',
      title: config.maintenance.title || 'We’re under maintenance',
      message: config.maintenance.message || 'Please check back in a little while.',
      estimatedTimeLabel: formatEstimatedLabel(config.maintenance.estimatedTime),
    };
  }

  const devBlock =
    config.underDevelopment.isEnabled &&
    !config.underDevelopment.allowBypassVersions.includes(currentVersion);
  if (devBlock) {
    return {
      type: 'under_development',
      title: config.underDevelopment.title || 'Under development',
      message:
        config.underDevelopment.message ||
        'We’re still improving this experience. Please try again soon.',
    };
  }

  const belowMinSupported = isVersionLower(currentVersion, config.minSupportedVersion);
  if (config.forceUpdate || belowMinSupported) {
    return {
      type: 'force_update',
      title: 'Update required',
      message: `A new version is required to continue. You’re on ${currentVersion}.`,
      updateUrl: config.updateUrl,
    };
  }

  const hasOptionalUpdate = isVersionLower(currentVersion, config.latestVersion);
  if (hasOptionalUpdate && dismissedOptionalVersion !== config.latestVersion) {
    return {
      type: 'optional_update',
      title: 'Update available',
      message: `Version ${config.latestVersion} is available with improvements.`,
      updateUrl: config.updateUrl,
      latestVersion: config.latestVersion,
    };
  }

  return { type: 'none' };
}
