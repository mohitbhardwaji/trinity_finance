import { SUPABASE_ANON_KEY, SUPABASE_BASE_URL } from './supabasePublic';

/** Same JSON as the version section of `app_config` (matches Android native parser). */
export type AppVersionMaintenanceConfig = {
  isEnabled: boolean;
  title: string;
  message: string;
  allowBypassVersions: string[];
  estimatedTime?: string;
};

/** “Under development” gate (separate copy from maintenance). */
export type AppUnderDevelopmentConfig = {
  isEnabled: boolean;
  title: string;
  message: string;
  allowBypassVersions: string[];
};

export type AppVersionConfig = {
  latestVersion: string;
  minSupportedVersion: string;
  forceUpdate: boolean;
  updateUrl: string;
  maintenance: AppVersionMaintenanceConfig;
  underDevelopment: AppUnderDevelopmentConfig;
};

function hasVersionShape(o: Record<string, unknown>): boolean {
  return (
    'maintenance' in o ||
    'under_development' in o ||
    'underDevelopment' in o ||
    'latestVersion' in o ||
    'latest_version' in o
  );
}

/** Full `app_config` row may be the payload, or version fields may live under `config`. */
function pickVersionRoot(data: Record<string, unknown>): Record<string, unknown> {
  const c = data.config;
  if (c != null && typeof c === 'object' && !Array.isArray(c)) {
    const nested = c as Record<string, unknown>;
    if (hasVersionShape(nested)) return nested;
  }
  if (typeof c === 'string' && c.trim()) {
    try {
      const nested = JSON.parse(c) as Record<string, unknown>;
      if (hasVersionShape(nested)) return nested;
    } catch {
      /* ignore */
    }
  }
  return data;
}

function coerceMaintenance(m: Record<string, unknown>): AppVersionMaintenanceConfig {
  const bypassRaw = m.allowBypassVersions ?? m.allow_bypass_versions ?? [];
  const bypass = Array.isArray(bypassRaw) ? bypassRaw.map(String) : [];
  const est = m.estimatedTime ?? m.estimated_time ?? undefined;
  return {
    isEnabled: Boolean(m.isEnabled ?? m.is_enabled ?? false),
    title: String(m.title ?? ''),
    message: String(m.message ?? ''),
    allowBypassVersions: bypass,
    estimatedTime: est != null && est !== '' ? String(est) : undefined,
  };
}

function coerceUnderDevelopment(
  raw: Record<string, unknown> | undefined,
): AppUnderDevelopmentConfig {
  if (raw == null || typeof raw !== 'object' || Array.isArray(raw)) {
    return {
      isEnabled: false,
      title: '',
      message: '',
      allowBypassVersions: [],
    };
  }
  const u = raw as Record<string, unknown>;
  const bypassRaw = u.allowBypassVersions ?? u.allow_bypass_versions ?? [];
  const bypass = Array.isArray(bypassRaw) ? bypassRaw.map(String) : [];
  return {
    isEnabled: Boolean(u.isEnabled ?? u.is_enabled ?? false),
    title: String(u.title ?? ''),
    message: String(u.message ?? ''),
    allowBypassVersions: bypass,
  };
}

function coerceAppVersionConfig(raw: Record<string, unknown>): AppVersionConfig {
  const root = pickVersionRoot(raw);
  const m = root.maintenance;
  if (m == null || typeof m !== 'object' || Array.isArray(m)) {
    throw new Error('app_config: missing maintenance');
  }
  const maint = m as Record<string, unknown>;

  const ud =
    root.under_development ??
    root.underDevelopment ??
    (typeof root.config === 'object' &&
    root.config !== null &&
    !Array.isArray(root.config)
      ? (root.config as Record<string, unknown>).under_development ??
        (root.config as Record<string, unknown>).underDevelopment
      : undefined);

  return {
    latestVersion: String(root.latestVersion ?? root.latest_version ?? ''),
    minSupportedVersion: String(
      root.minSupportedVersion ?? root.min_supported_version ?? '',
    ),
    forceUpdate: Boolean(root.forceUpdate ?? root.force_update ?? false),
    updateUrl: String(root.updateUrl ?? root.update_url ?? ''),
    maintenance: coerceMaintenance(maint),
    underDevelopment: coerceUnderDevelopment(
      ud as Record<string, unknown> | undefined,
    ),
  };
}

/**
 * Same as:
 * `const { data, error } = await supabase.from("app_config").select("*").single();`
 * with `config` coerced to {@link AppVersionConfig}.
 */
export async function fetchAppVersionConfig(): Promise<AppVersionConfig> {
  const res = await fetch(`${SUPABASE_BASE_URL}/rest/v1/app_config?select=*&limit=1`, {
    method: 'GET',
    headers: {
      apikey: SUPABASE_ANON_KEY,
      Authorization: `Bearer ${SUPABASE_ANON_KEY}`,
      'Content-Type': 'application/json',
    },
  });
  const json = (await res.json().catch(() => null)) as unknown;
  if (!res.ok) {
    const msg =
      json && typeof json === 'object' && 'message' in json && json.message
        ? String((json as { message?: unknown }).message)
        : `app_config fetch failed (${res.status})`;
    throw new Error(msg);
  }
  const rows = Array.isArray(json) ? json : [];
  if (rows.length === 0) {
    throw new Error('app_config: no row');
  }
  const config = rows[0] as Record<string, unknown>;
  return coerceAppVersionConfig(config);
}
