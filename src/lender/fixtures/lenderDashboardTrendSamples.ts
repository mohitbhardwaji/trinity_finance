import type { LenderDashboardTrendRow } from '../../auth/api';

/**
 * Lender collections chart — expected API shape (`lender-dashboard` response `trend[]`)
 * ================================================================================
 *
 * **Request (filter)**  
 * Query: `GET .../lender-dashboard?type=<granularity>`  
 * - `daily`   → UI tab **Day**   — one row per bucket in the chosen day window (e.g. last 7 days).  
 * - `weekly`  → UI tab **Week**  — one row per week bucket (e.g. last 6–8 weeks).  
 * - `monthly` → UI tab **Month** — one row per month bucket.  
 * - `yearly`  → UI tab **Year**  — one row per month or year bucket (often 12 months).  
 *
 * The app sends `type` from the chart period tabs via `mapChartPeriodToDashboardType`.
 *
 * **Each `trend` element** (order = left-to-right on the chart):
 * - `period` — Stable bucket id (ISO date start of bucket, week id, `YYYY-MM`, etc.). Required; empty rows are dropped.
 * - `label` — **X-axis caption for this bucket** (shown as-is). Suggested by `type`:
 *   - `daily` — day in window, e.g. `17 Apr`, `18 Apr`, or `Mon`, `Tue`.
 *   - `weekly` — week id, e.g. `W12`, or range `7–13 Apr`.
 *   - `monthly` — month bucket, e.g. `Nov 25`, `Jan 26`, `Mar`.
 *   - `yearly` — month or year, e.g. `JAN`, `FEB`, or `2024`, `2025`.
 *   Falls back to `period` if missing.
 * - `total_collection` — Total accepted collections in that bucket (INR). Always include for legacy clients.
 * - `principal_collection` + `interest_collection` — Optional split; when **any** row includes this pair, the chart
 *   shows **two lines** and headlines sum principal vs interest. Aliases also parsed: `principal` / `interest`,
 *   `total_principal` / `total_interest`, `principal_amount` / `interest_amount`.
 *
 * **Constraints**  
 * - One array per `type` response; all rows should use the **same** granularity.  
 * - Length is flexible; typical: 6–12 points. Labels.length must match values derived from rows (one Y value per row per series).  
 * - Prefer `principal_collection + interest_collection === total_collection` when all three are sent.
 */

export type LenderDashboardTrendGranularity = 'daily' | 'weekly' | 'monthly' | 'yearly';

function row(
  period: string,
  label: string,
  total: number,
  principal: number,
  interest: number,
): LenderDashboardTrendRow {
  return {
    period,
    label,
    total_collection: total,
    principal_collection: principal,
    interest_collection: interest,
  };
}

/**
 * Seven-point principal (higher in blue) vs interest (teal) demo — labels `01`…`07`.
 * Curves cross mid-series to match a dual-line reference chart.
 */
export const SAMPLE_LENDER_TREND_DAILY: LenderDashboardTrendRow[] = [
  row('2026-04-17', '01', 52_000, 40_000, 12_000),
  row('2026-04-18', '02', 48_000, 38_000, 10_000),
  row('2026-04-19', '03', 61_000, 52_000, 9_000),
  row('2026-04-20', '04', 44_000, 22_000, 22_000),
  row('2026-04-21', '05', 58_000, 49_000, 9_000),
  row('2026-04-22', '06', 39_000, 25_000, 14_000),
  row('2026-04-23', '07', 56_000, 48_000, 8_000),
];

/** Example for `type=weekly` (6 week buckets). */
export const SAMPLE_LENDER_TREND_WEEKLY: LenderDashboardTrendRow[] = [
  row('2026-W12', 'W12', 180_000, 152_000, 28_000),
  row('2026-W13', 'W13', 220_000, 185_000, 35_000),
  row('2026-W14', 'W14', 195_000, 165_000, 30_000),
  row('2026-W15', 'W15', 240_000, 200_000, 40_000),
  row('2026-W16', 'W16', 210_000, 178_000, 32_000),
  row('2026-W17', 'W17', 265_000, 225_000, 40_000),
];

/** Example for `type=monthly` (6 month buckets). */
export const SAMPLE_LENDER_TREND_MONTHLY: LenderDashboardTrendRow[] = [
  row('2025-11', 'Nov 25', 320_000, 270_000, 50_000),
  row('2025-12', 'Dec 25', 380_000, 320_000, 60_000),
  row('2026-01', 'Jan 26', 410_000, 345_000, 65_000),
  row('2026-02', 'Feb 26', 395_000, 330_000, 65_000),
  row('2026-03', 'Mar 26', 450_000, 380_000, 70_000),
  row('2026-04', 'Apr 26', 360_000, 305_000, 55_000),
];

/**
 * 12-month **collection trend** demo — wide value range (≈0–5M) for a log-style Y-axis and
 * dashed spline preview (principal vs interest), matching a compact finance dashboard look.
 */
export const SAMPLE_LENDER_COLLECTION_TREND_SPLINE: LenderDashboardTrendRow[] = [
  row('2026-01', 'JAN', 175_000, 120_000, 55_000),
  row('2026-02', 'FEB', 268_000, 195_000, 73_000),
  row('2026-03', 'MAR', 412_000, 310_000, 102_000),
  row('2026-04', 'APR', 2_650_000, 2_100_000, 550_000),
  row('2026-05', 'MAY', 5_720_000, 4_800_000, 920_000),
  row('2026-06', 'JUN', 1_580_000, 1_220_000, 360_000),
  row('2026-07', 'JUL', 698_000, 520_000, 178_000),
  row('2026-08', 'AUG', 924_000, 710_000, 214_000),
  row('2026-09', 'SEP', 385_000, 265_000, 120_000),
  row('2026-10', 'OCT', 445_000, 318_000, 127_000),
  row('2026-11', 'NOV', 312_000, 228_000, 84_000),
  row('2026-12', 'DEC', 388_000, 285_000, 103_000),
];

/** Alternate mild 12‑month sample (smaller magnitudes). Chart dummy / `yearly` API example uses {@link SAMPLE_LENDER_COLLECTION_TREND_SPLINE}. */
export const SAMPLE_LENDER_TREND_YEARLY: LenderDashboardTrendRow[] = [
  row('2026-01', 'JAN', 280_000, 235_000, 45_000),
  row('2026-02', 'FEB', 310_000, 260_000, 50_000),
  row('2026-03', 'MAR', 295_000, 248_000, 47_000),
  row('2026-04', 'APR', 330_000, 278_000, 52_000),
  row('2026-05', 'MAY', 315_000, 265_000, 50_000),
  row('2026-06', 'JUN', 340_000, 285_000, 55_000),
  row('2026-07', 'JUL', 325_000, 273_000, 52_000),
  row('2026-08', 'AUG', 350_000, 295_000, 55_000),
  row('2026-09', 'SEP', 305_000, 256_000, 49_000),
  row('2026-10', 'OCT', 318_000, 268_000, 50_000),
  row('2026-11', 'NOV', 290_000, 244_000, 46_000),
  row('2026-12', 'DEC', 300_000, 252_000, 48_000),
];

/** Legacy-style rows (single line): only `total_collection`, no principal/interest. */
export const SAMPLE_LENDER_TREND_TOTAL_ONLY: LenderDashboardTrendRow[] = [
  { period: '2026-04-18', label: '18 Apr', total_collection: 52_000 },
  { period: '2026-04-19', label: '19 Apr', total_collection: 38_000 },
  { period: '2026-04-20', label: '20 Apr', total_collection: 71_000 },
  { period: '2026-04-21', label: '21 Apr', total_collection: 55_000 },
  { period: '2026-04-22', label: '22 Apr', total_collection: 62_000 },
  { period: '2026-04-23', label: '23 Apr', total_collection: 48_000 },
];

const BY_TYPE: Record<LenderDashboardTrendGranularity, LenderDashboardTrendRow[]> = {
  daily: SAMPLE_LENDER_TREND_DAILY,
  weekly: SAMPLE_LENDER_TREND_WEEKLY,
  monthly: SAMPLE_LENDER_TREND_MONTHLY,
  /** Wide-range 12‑month curve (log-friendly) — same as API contract for `type=yearly`. */
  yearly: SAMPLE_LENDER_COLLECTION_TREND_SPLINE,
};

export function sampleLenderDashboardTrendForType(type: LenderDashboardTrendGranularity): LenderDashboardTrendRow[] {
  return BY_TYPE[type] ?? SAMPLE_LENDER_TREND_DAILY;
}

/** Full `lender-dashboard` style payload fragment for docs / tests. */
export function sampleLenderDashboardTrendResponseBody(type: LenderDashboardTrendGranularity): {
  meta: { type: string };
  trend: LenderDashboardTrendRow[];
} {
  return {
    meta: { type },
    trend: sampleLenderDashboardTrendForType(type),
  };
}

/** Pretty-printed `trend` JSON for a 7-point principal + interest chart (`type=daily`). */
export const SAMPLE_PRINCIPAL_INTEREST_CHART_JSON = JSON.stringify(
  { meta: { type: 'daily' }, trend: SAMPLE_LENDER_TREND_DAILY },
  null,
  2,
);

/**
 * Copy-paste examples for backend / Postman. The live **`lender-dashboard`** response is
 * `LenderDashboardResponse`: include a `trend` array shaped like below; request
 * `?type=daily|weekly|monthly|yearly` must match the bucket granularity of the rows.
 *
 * Optional `meta.type` is for documentation only (echo the query `type` if useful).
 */
export const LENDER_DASHBOARD_COLLECTION_CHART_JSON_BY_TYPE = {
  daily: { meta: { type: 'daily' as const }, trend: SAMPLE_LENDER_TREND_DAILY },
  weekly: { meta: { type: 'weekly' as const }, trend: SAMPLE_LENDER_TREND_WEEKLY },
  monthly: { meta: { type: 'monthly' as const }, trend: SAMPLE_LENDER_TREND_MONTHLY },
  yearly: { meta: { type: 'yearly' as const }, trend: SAMPLE_LENDER_COLLECTION_TREND_SPLINE },
} as const;

/** Pretty-print one period’s example (same shape the chart consumes from `data.trend`). */
export function collectionChartJsonExamplePretty(type: LenderDashboardTrendGranularity): string {
  return JSON.stringify(LENDER_DASHBOARD_COLLECTION_CHART_JSON_BY_TYPE[type], null, 2);
}

/**
 * All dummy collection-chart payloads in one object. Real API: return `trend` (and other fields)
 * from `GET lender-dashboard?type=daily|weekly|monthly|yearly`; each `type` should return the
 * matching bucket shape (or merge this into your mock server).
 */
export const LENDER_DASHBOARD_DUMMY_COLLECTION_TREND_ALL = {
  daily: LENDER_DASHBOARD_COLLECTION_CHART_JSON_BY_TYPE.daily,
  weekly: LENDER_DASHBOARD_COLLECTION_CHART_JSON_BY_TYPE.weekly,
  monthly: LENDER_DASHBOARD_COLLECTION_CHART_JSON_BY_TYPE.monthly,
  yearly: LENDER_DASHBOARD_COLLECTION_CHART_JSON_BY_TYPE.yearly,
} as const;

export const LENDER_DASHBOARD_DUMMY_COLLECTION_TREND_ALL_JSON = JSON.stringify(
  LENDER_DASHBOARD_DUMMY_COLLECTION_TREND_ALL,
  null,
  2,
);
