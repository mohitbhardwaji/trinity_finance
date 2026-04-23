import React, { useMemo, useState } from 'react';
import { LayoutChangeEvent, StyleSheet, Text, View } from 'react-native';
import Svg, {
  Circle,
  Defs,
  G,
  Line,
  LinearGradient,
  Path,
  Stop,
} from 'react-native-svg';
import type { AppColors } from '../../theme/colors';
import { useTheme } from '../../theme';

const DEFAULT_X = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

/** Log-style Y-axis ratios (0 = baseline, 1 = top of scale) — matches compressed finance dashboards. */
const COLLECTION_LOG_RATIOS = [0, 0.2, 0.4, 0.6, 0.8, 1] as const;

const LINE_DASH = '8 6';

type Point = { x: number; y: number };

function smoothLinePath(points: Point[]): string {
  if (points.length < 2) return '';
  let d = `M ${points[0].x} ${points[0].y}`;
  for (let i = 0; i < points.length - 1; i++) {
    const p0 = points[i === 0 ? i : i - 1];
    const p1 = points[i];
    const p2 = points[i + 1];
    const p3 = points[i + 2] ?? p2;
    const cp1x = p1.x + (p2.x - p0.x) / 6;
    const cp1y = p1.y + (p2.y - p0.y) / 6;
    const cp2x = p2.x - (p3.x - p1.x) / 6;
    const cp2y = p2.y - (p3.y - p1.y) / 6;
    d += ` C ${cp1x} ${cp1y}, ${cp2x} ${cp2y}, ${p2.x} ${p2.y}`;
  }
  return d;
}

function buildAreaPath(linePath: string, points: Point[], bottomY: number): string {
  if (points.length < 2 || !linePath.trim()) return '';
  const last = points[points.length - 1];
  const first = points[0];
  return `${linePath} L ${last.x} ${bottomY} L ${first.x} ${bottomY} Z`;
}

function formatYTick(n: number): string {
  const r = '\u20B9';
  if (n >= 10000000) return `${r}${(n / 10000000).toFixed(1)}Cr`;
  if (n >= 100000) return `${r}${(n / 100000).toFixed(1)}L`;
  if (n >= 1000) return `${r}${(n / 1000).toFixed(0)}k`;
  return `${r}${Math.round(n)}`;
}

/** Compact axis labels (reference style: 0, 50k, 1M, …). */
function formatCollectionYTick(n: number): string {
  if (n <= 0) return '0';
  if (n >= 1_000_000) {
    const m = n / 1_000_000;
    return m >= 10 || Math.abs(m - Math.round(m)) < 0.05 ? `${Math.round(m)}M` : `${m.toFixed(1)}M`;
  }
  if (n >= 1000) return `${Math.round(n / 1000)}k`;
  return String(Math.round(n));
}

function buildYTicks(maxY: number, count: number): number[] {
  if (maxY <= 0) {
    return Array.from({ length: count }, (_, i) => (count - 1 - i) * 1);
  }
  const step = maxY / (count - 1);
  return Array.from({ length: count }, (_, i) => Math.round(maxY - i * step));
}

function buildCollectionLogTicks(axisMax: number): number[] {
  const top = Math.log10(Math.max(axisMax, 1) + 1);
  if (top <= 0) return [0, 1, 2, 3, 4, 5];
  return COLLECTION_LOG_RATIOS.map(r =>
    r <= 0 ? 0 : Math.pow(10, r * top) - 1,
  );
}

export type EarningsVsPaymentsChartVariant = 'default' | 'collectionTrend';

export interface EarningsVsPaymentsChartProps {
  values: number[];
  /** Upper bound for Y scale; if omitted, derived from values. */
  maxY?: number;
  peakIndex?: number;
  /** Must match `values.length` when provided. Defaults to Mon–Sat. */
  xLabels?: string[];
  /** Same length as `values` (e.g. interest); draws a second line and fill. */
  secondaryValues?: number[];
  /** Vertical guide + dot on the x-axis at `peakIndex` (dual-series reference UI). */
  showSelectionCursor?: boolean;
  /**
   * `collectionTrend` — smooth splines, dashed strokes, log Y-axis, horizontal grid, mountain fills under each series, legend when dual.
   */
  variant?: EarningsVsPaymentsChartVariant;
}

export function EarningsVsPaymentsChart({
  values,
  maxY: maxYProp,
  peakIndex = 3,
  xLabels,
  secondaryValues,
  showSelectionCursor = true,
  variant = 'default',
}: EarningsVsPaymentsChartProps) {
  const { colors } = useTheme();
  const isCollection = variant === 'collectionTrend';
  const styles = useMemo(() => makeChartStyles(colors, isCollection), [colors, isCollection]);
  const [layoutW, setLayoutW] = useState(0);
  const chartH = isCollection ? 200 : 172;
  const padL = isCollection ? 42 : 34;
  const padR = isCollection ? 4 : 2;
  const padT = isCollection ? 12 : 10;
  const padB = isCollection ? 10 : 6;
  const tickCount = 5;

  const onLayout = (e: LayoutChangeEvent) => {
    setLayoutW(e.nativeEvent.layout.width);
  };

  const fallbackSeries = [48, 72, 105, 188, 132, 88];
  const series = values.length > 0 ? values : fallbackSeries;
  const n = series.length;
  const dual =
    secondaryValues != null && secondaryValues.length === n && values.length > 0;
  const secondarySeries = dual ? secondaryValues : null;
  const labels = xLabels && xLabels.length === n ? xLabels : DEFAULT_X.slice(0, n);

  const rawMax = dual
    ? Math.max(...series, ...(secondarySeries ?? []), 1)
    : Math.max(...series, 1);

  const maxY =
    maxYProp ??
    Math.max(Math.ceil((rawMax * 1.15) / 1000) * 1000, rawMax > 0 ? rawMax : 1000);

  const collectionAxisMax = useMemo(() => {
    if (!isCollection) return 0;
    if (maxYProp != null) return Math.max(maxYProp, 1);
    return Math.max(50_000, rawMax * 1.12);
  }, [isCollection, maxYProp, rawMax]);

  const collectionLogTop = useMemo(() => {
    if (!isCollection) return 1;
    return Math.log10(collectionAxisMax + 1);
  }, [isCollection, collectionAxisMax]);

  const yTicksLinear = useMemo(() => buildYTicks(maxY, tickCount), [maxY]);
  const yTicksCollection = useMemo(
    () => (isCollection ? buildCollectionLogTicks(collectionAxisMax) : []),
    [isCollection, collectionAxisMax],
  );

  const yTicks = isCollection ? yTicksCollection : yTicksLinear;

  const { linePath, areaPath, linePath2, areaPath2, peak, scrubX, bottomY } = useMemo(() => {
    const w = Math.max(layoutW, 300);
    const innerW = w - padL - padR;
    const innerH = chartH - padT - padB;
    const step = n > 1 ? innerW / (n - 1) : 0;
    const bottom = padT + innerH;

    const valueToY = (v: number) => {
      if (isCollection) {
        const t =
          collectionLogTop > 0
            ? Math.log10(Math.max(0, v) + 1) / collectionLogTop
            : 0;
        const clamped = Math.min(1, Math.max(0, t));
        return padT + (1 - clamped) * innerH;
      }
      const clamped = Math.min(maxY, Math.max(0, v));
      return padT + (1 - clamped / maxY) * innerH;
    };

    const pts: Point[] = series.map((v, i) => {
      const nx = padL + i * step;
      const ny = valueToY(v);
      return { x: nx, y: ny };
    });

    const lp = smoothLinePath(pts);
    const ap = buildAreaPath(lp, pts, bottom);

    let lp2 = '';
    let ap2 = '';
    if (secondarySeries) {
      const pts2: Point[] = secondarySeries.map((v, i) => {
        const nx = padL + i * step;
        const ny = valueToY(v);
        return { x: nx, y: ny };
      });
      lp2 = smoothLinePath(pts2);
      ap2 = buildAreaPath(lp2, pts2, bottom);
    }

    const peakIdx = Math.min(n - 1, Math.max(0, peakIndex));
    const scrubXPos = padL + peakIdx * step;
    const peakPt = (() => {
      if (secondarySeries) {
        const sum = (series[peakIdx] ?? 0) + (secondarySeries[peakIdx] ?? 0);
        const nx = scrubXPos;
        const ny = valueToY(sum);
        return { x: nx, y: ny };
      }
      return pts[peakIdx] ?? pts[Math.floor(n / 2)];
    })();

    return {
      linePath: lp,
      areaPath: ap,
      linePath2: lp2,
      areaPath2: ap2,
      peak: peakPt,
      scrubX: scrubXPos,
      bottomY: bottom,
    };
  }, [
    layoutW,
    series,
    secondarySeries,
    maxY,
    peakIndex,
    chartH,
    padL,
    padR,
    padT,
    padB,
    n,
    isCollection,
    collectionLogTop,
  ]);

  const w = Math.max(layoutW, 300);
  const innerH = chartH - padT - padB;

  const gridY = (tick: number) =>
    isCollection
      ? padT +
        (1 -
          (collectionLogTop > 0
            ? Math.min(1, Math.max(0, Math.log10(Math.max(0, tick) + 1) / collectionLogTop))
            : 0)) *
          innerH
      : padT + (1 - tick / maxY) * innerH;

  const labelTop = (tick: number) => gridY(tick) - (isCollection ? 8 : 7);

  return (
    <View style={styles.wrap} onLayout={onLayout}>
      {layoutW > 0 ? (
        <>
          <View style={[styles.chartArea, { height: chartH }]}>
            {yTicks.map(tick => (
              <Text key={`y-${tick}-${isCollection ? 'c' : 'l'}`} style={[styles.yLabel, { top: labelTop(tick) }]}>
                {isCollection ? formatCollectionYTick(tick) : formatYTick(tick)}
              </Text>
            ))}
            <Svg width={w} height={chartH} style={styles.svg}>
              {!isCollection ? (
                <Defs>
                  <LinearGradient id="earnFill" x1="0" y1="0" x2="0" y2="1">
                    <Stop offset="0" stopColor={colors.primary} stopOpacity="0.22" />
                    <Stop offset="0.55" stopColor={colors.primary} stopOpacity="0.05" />
                    <Stop offset="1" stopColor={colors.primary} stopOpacity="0" />
                  </LinearGradient>
                  <LinearGradient id="earnFillSecondary" x1="0" y1="0" x2="0" y2="1">
                    <Stop offset="0" stopColor={colors.pistaDeep} stopOpacity="0.16" />
                    <Stop offset="0.55" stopColor={colors.pistaDeep} stopOpacity="0.04" />
                    <Stop offset="1" stopColor={colors.pistaDeep} stopOpacity="0" />
                  </LinearGradient>
                </Defs>
              ) : (
                <Defs>
                  <LinearGradient id="collectionFillPrincipal" x1="0" y1="0" x2="0" y2="1">
                    <Stop offset="0" stopColor={colors.purple} stopOpacity="0.38" />
                    <Stop offset="0.55" stopColor={colors.purple} stopOpacity="0.1" />
                    <Stop offset="1" stopColor={colors.purple} stopOpacity="0" />
                  </LinearGradient>
                  <LinearGradient id="collectionFillInterest" x1="0" y1="0" x2="0" y2="1">
                    <Stop offset="0" stopColor={colors.pistaDeep} stopOpacity="0.32" />
                    <Stop offset="0.55" stopColor={colors.pistaDeep} stopOpacity="0.08" />
                    <Stop offset="1" stopColor={colors.pistaDeep} stopOpacity="0" />
                  </LinearGradient>
                </Defs>
              )}
              <G>
                {yTicks.map(tick => {
                  const y = gridY(tick);
                  return (
                    <Line
                      key={`g-${tick}-${isCollection ? 'c' : 'l'}`}
                      x1={padL}
                      y1={y}
                      x2={w - padR}
                      y2={y}
                      stroke={colors.chartGrid}
                      strokeWidth={1}
                    />
                  );
                })}
              </G>
              {isCollection && areaPath2 ? (
                <Path d={areaPath2} fill="url(#collectionFillInterest)" />
              ) : null}
              {isCollection && areaPath ? <Path d={areaPath} fill="url(#collectionFillPrincipal)" /> : null}
              {!isCollection && areaPath2 ? <Path d={areaPath2} fill="url(#earnFillSecondary)" /> : null}
              {!isCollection && areaPath ? <Path d={areaPath} fill="url(#earnFill)" /> : null}
              {linePath2 ? (
                <Path
                  d={linePath2}
                  fill="none"
                  stroke={colors.pistaDeep}
                  strokeWidth={isCollection ? 2.25 : 2}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeDasharray={isCollection ? LINE_DASH : undefined}
                />
              ) : null}
              <Path
                d={linePath}
                fill="none"
                stroke={isCollection ? colors.purple : colors.primary}
                strokeWidth={isCollection ? 2.25 : 2}
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeDasharray={isCollection ? LINE_DASH : undefined}
              />
              {showSelectionCursor && !isCollection && dual && scrubX != null && bottomY != null ? (
                <>
                  <Line
                    x1={scrubX}
                    y1={padT}
                    x2={scrubX}
                    y2={bottomY}
                    stroke={colors.mutedText}
                    strokeOpacity={0.35}
                    strokeWidth={1}
                  />
                  <Circle cx={scrubX} cy={bottomY} r={4} fill={colors.pistaDeep} />
                </>
              ) : null}
              {peak && !(showSelectionCursor && dual) && !isCollection ? (
                <>
                  <Circle cx={peak.x} cy={peak.y} r={9} fill={colors.chartPeakRing} opacity={0.45} />
                  <Circle cx={peak.x} cy={peak.y} r={5.5} fill={colors.chartPeak} />
                </>
              ) : null}
            </Svg>
          </View>
          {isCollection && dual ? (
            <View style={styles.legendRow}>
              <View style={styles.legendItem}>
                <Svg width={28} height={12} style={styles.legendSvg}>
                  <Line
                    x1={1}
                    y1={6}
                    x2={27}
                    y2={6}
                    stroke={colors.purple}
                    strokeWidth={2.5}
                    strokeDasharray={LINE_DASH}
                    strokeLinecap="round"
                  />
                </Svg>
                <Text style={styles.legendText}>Principal</Text>
              </View>
              <View style={styles.legendItem}>
                <Svg width={28} height={12} style={styles.legendSvg}>
                  <Line
                    x1={1}
                    y1={6}
                    x2={27}
                    y2={6}
                    stroke={colors.pistaDeep}
                    strokeWidth={2.5}
                    strokeDasharray={LINE_DASH}
                    strokeLinecap="round"
                  />
                </Svg>
                <Text style={styles.legendText}>Interest</Text>
              </View>
            </View>
          ) : null}
          <View style={[styles.xRow, { paddingLeft: padL - 4, paddingRight: padR }]}>
            {labels.map((label, i) => (
              <Text
                key={`${label}-${i}`}
                style={[styles.xLabel, !isCollection && i === peakIndex && styles.xLabelActive]}
                numberOfLines={1}
              >
                {label}
              </Text>
            ))}
          </View>
        </>
      ) : (
        <View style={{ height: chartH + 22 + (isCollection && dual ? 26 : 0) }} />
      )}
    </View>
  );
}

function makeChartStyles(colors: AppColors, collection: boolean) {
  return StyleSheet.create({
    wrap: { width: '100%' },
    chartArea: {
      position: 'relative',
      marginLeft: 0,
    },
    yLabel: {
      position: 'absolute',
      left: 0,
      width: collection ? 40 : 30,
      fontSize: collection ? 9 : 9,
      color: colors.mutedText,
      fontVariant: ['tabular-nums'],
      textAlign: 'right',
      fontWeight: collection ? '600' : '400',
    },
    svg: { position: 'absolute', left: 0, right: 0, top: 0 },
    legendRow: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      justifyContent: 'center',
      alignItems: 'center',
      gap: 16,
      marginTop: 6,
      marginBottom: 2,
      paddingHorizontal: 8,
    },
    legendItem: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
    },
    legendSvg: { marginTop: 1 },
    legendText: {
      fontSize: 11,
      fontWeight: '600',
      color: colors.mutedText,
    },
    xRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      marginTop: collection ? 2 : 2,
      gap: collection ? 0 : 2,
    },
    xLabel: {
      flex: 1,
      fontSize: collection ? 9 : 10,
      color: colors.mutedText,
      fontWeight: collection ? '600' : '500',
      textAlign: 'center',
      letterSpacing: collection ? 0.2 : 0,
    },
    xLabelActive: {
      color: colors.primary,
      fontWeight: '700',
    },
  });
}
