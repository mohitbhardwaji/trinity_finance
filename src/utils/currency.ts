export function formatInr(value: number) {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(value);
}

/** Same as {@link formatInr} but keeps fractional rupees (no rounding to whole ₹). */
export function formatInrNoWholeRound(value: number) {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: 0,
    maximumFractionDigits: 10,
  }).format(value);
}

/** e.g. ₹2,73,000.00 for loan-style cards */
export function formatInrDetailed(value: number) {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(value);
}

export function formatCompactInr(value: number) {
  if (value >= 10000000) return `₹${(value / 10000000).toFixed(1)}Cr`;
  if (value >= 100000) return `₹${(value / 100000).toFixed(1)}L`;
  if (value >= 1000) return `₹${(value / 1000).toFixed(1)}K`;
  return formatInr(value);
}

/** e.g. ₹43.12L / ₹1.25Cr once value reaches lakh range */
export function formatInrLakhCrore(value: number) {
  const abs = Math.abs(value);
  if (abs >= 10000000) {
    return `₹${(value / 10000000).toFixed(2)}Cr`;
  }
  if (abs >= 100000) {
    return `₹${(value / 100000).toFixed(2)}L`;
  }
  return formatInr(value);
}

/** Compact lakh / crore suffixes: **L** and **Crs** (e.g. ₹12.50 L, ₹1.25 Crs). */
export function formatInrLakhCrs(value: number) {
  const abs = Math.abs(value);
  if (abs >= 10000000) {
    return `₹${(value / 10000000).toFixed(2)} Crs`;
  }
  if (abs >= 100000) {
    return `₹${(value / 100000).toFixed(2)} L`;
  }
  return formatInr(value);
}

export function initials(name: string) {
  return name
    .split(' ')
    .map(p => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();
}

export function profileInitials(name: string | null | undefined, fallback = 'U') {
  const parts = (name ?? '')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return fallback.toUpperCase().slice(0, 1);
  if (parts.length === 1) return parts[0][0].toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}
