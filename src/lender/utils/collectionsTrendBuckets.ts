import type { Agreement } from '../../types';

export type ChartPeriod = 'day' | 'week' | 'month' | 'year';

const MONTH_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'] as const;
const MONTH_UPPER = MONTH_SHORT.map(m => m.toUpperCase());
const DOW_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const;

function startOfDay(d: Date): Date {
  const x = new Date(d.getTime());
  x.setHours(0, 0, 0, 0);
  return x;
}

function parseLocalDay(iso: string): Date {
  const parts = iso.split('-').map(Number);
  if (parts.length !== 3 || parts.some(n => Number.isNaN(n))) {
    return startOfDay(new Date(iso));
  }
  const [y, m, day] = parts;
  return startOfDay(new Date(y, m - 1, day));
}

function daysBetween(a: Date, b: Date): number {
  return Math.round((startOfDay(a).getTime() - startOfDay(b).getTime()) / 86400000);
}

const BUCKET_COUNT = 6;

/** Accepted repayment amounts bucketed for the lender chart (6 points). */
export function buildCollectionsTrend(
  lenderAgreements: Agreement[],
  period: ChartPeriod,
): { labels: string[]; buckets: number[]; peakIndex: number; totalInView: number } {
  const n = BUCKET_COUNT;
  const labels: string[] = [];
  const buckets = new Array(n).fill(0);
  const today = startOfDay(new Date());

  switch (period) {
    case 'day': {
      const start = new Date(today);
      start.setDate(start.getDate() - (n - 1));
      for (let i = 0; i < n; i++) {
        const d = new Date(start);
        d.setDate(d.getDate() + i);
        labels.push(`${d.getDate()} ${MONTH_SHORT[d.getMonth()]}`);
      }
      for (const a of lenderAgreements) {
        for (const p of a.payments) {
          if (p.status !== 'Accepted') continue;
          const due = parseLocalDay(p.dueDate);
          const idx = daysBetween(due, start);
          if (idx >= 0 && idx < n) buckets[idx] += p.amount;
        }
      }
      break;
    }
    case 'week': {
      const day = today.getDay();
      const mondayOffset = day === 0 ? -6 : 1 - day;
      const monday = new Date(today);
      monday.setDate(monday.getDate() + mondayOffset);
      for (let i = 0; i < n; i++) {
        const d = new Date(monday);
        d.setDate(d.getDate() + i);
        labels.push(DOW_SHORT[d.getDay()]);
      }
      for (const a of lenderAgreements) {
        for (const p of a.payments) {
          if (p.status !== 'Accepted') continue;
          const due = parseLocalDay(p.dueDate);
          const idx = daysBetween(due, monday);
          if (idx >= 0 && idx < n) buckets[idx] += p.amount;
        }
      }
      break;
    }
    case 'month': {
      const windowStart = new Date(today);
      windowStart.setDate(windowStart.getDate() - (n * 7 - 1));
      for (let i = 0; i < n; i++) {
        const sliceStart = new Date(windowStart);
        sliceStart.setDate(sliceStart.getDate() + i * 7);
        labels.push(`${sliceStart.getDate()} ${MONTH_SHORT[sliceStart.getMonth()]}`);
      }
      for (const a of lenderAgreements) {
        for (const p of a.payments) {
          if (p.status !== 'Accepted') continue;
          const due = parseLocalDay(p.dueDate);
          const offset = daysBetween(due, windowStart);
          if (offset >= 0 && offset <= n * 7 - 1) {
            const idx = Math.min(n - 1, Math.floor(offset / 7));
            buckets[idx] += p.amount;
          }
        }
      }
      break;
    }
    case 'year': {
      for (let i = 0; i < n; i++) {
        const m = new Date(today.getFullYear(), today.getMonth() - (n - 1 - i), 1);
        labels.push(MONTH_UPPER[m.getMonth()]);
      }
      for (const a of lenderAgreements) {
        for (const p of a.payments) {
          if (p.status !== 'Accepted') continue;
          const due = parseLocalDay(p.dueDate);
          for (let i = 0; i < n; i++) {
            const m = new Date(today.getFullYear(), today.getMonth() - (n - 1 - i), 1);
            if (due.getFullYear() === m.getFullYear() && due.getMonth() === m.getMonth()) {
              buckets[i] += p.amount;
              break;
            }
          }
        }
      }
      break;
    }
  }

  const peakIndex = buckets.reduce((best, v, i, arr) => (v > arr[best] ? i : best), 0);
  const totalInView = buckets.reduce((s, v) => s + v, 0);
  return { labels, buckets, peakIndex, totalInView };
}
