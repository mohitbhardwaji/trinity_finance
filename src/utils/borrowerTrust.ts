import type { BorrowerLensEntry, BorrowerTrustLevel } from '../types';

export const BORROWER_TRUST_LEVELS: BorrowerTrustLevel[] = ['green', 'blue', 'yellow', 'orange', 'red'];

export const TRUST_LEVEL_COLORS: Record<BorrowerTrustLevel, string> = {
  green: '#16A34A',
  blue: '#3D5AFE',
  yellow: '#CA8A04',
  orange: '#EA580C',
  red: '#DC2626',
};

export const TRUST_LEVEL_LABELS: Record<BorrowerTrustLevel, string> = {
  green: 'Green',
  blue: 'Blue',
  yellow: 'Yellow',
  orange: 'Orange',
  red: 'Red',
};

/** Maps persisted low/medium/high and invalid values to the five-color scale. */
export function normalizeBorrowerTrustLevel(raw: unknown): BorrowerTrustLevel {
  if (raw === 'green' || raw === 'blue' || raw === 'yellow' || raw === 'orange' || raw === 'red') {
    return raw;
  }
  if (raw === 'high') return 'green';
  if (raw === 'medium') return 'blue';
  if (raw === 'low') return 'red';
  return 'blue';
}

export function normalizeBorrowerLensRecord(
  record: Record<string, unknown> | null | undefined,
): Record<string, BorrowerLensEntry> {
  if (!record || typeof record !== 'object') {
    return {};
  }
  const out: Record<string, BorrowerLensEntry> = {};
  for (const [id, v] of Object.entries(record)) {
    if (!v || typeof v !== 'object') continue;
    const o = v as Record<string, unknown>;
    out[id] = {
      flagged: Boolean(o.flagged),
      trustLevel: normalizeBorrowerTrustLevel(o.trustLevel),
    };
  }
  return out;
}
