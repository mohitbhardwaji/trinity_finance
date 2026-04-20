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
  if (points.length === 0) return '';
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

function buildYTicks(maxY: number, count: number): number[] {
  if (maxY <= 0) {
    return Array.from({ length: count }, (_, i) => (count - 1 - i) * 1);
  }
  const step = maxY / (count - 1);
  return Array.from({ length: count }, (_, i) => Math.round(maxY - i * step));
}

export interface EarningsVsPaymentsChartProps {
  values: number[];
  /** Upper bound for Y scale; if omitted, derived from values. */
  maxY?: number;
  peakIndex?: number;
  /** Must match `values.length` when provided. Defaults to Mon–Sat. */
  xLabels?: string[];
}

export function EarningsVsPaymentsChart({
  values,
  maxY: maxYProp,
  peakIndex = 3,
  xLabels,
}: EarningsVsPaymentsChartProps) {
  const { colors } = useTheme();
  const styles = useMemo(() => makeChartStyles(colors), [colors]);
  const [layoutW, setLayoutW] = useState(0);
  const chartH = 172;
  /** Tight insets so the plot uses nearly the full width (Y labels stay compact). */
  const padL = 34;
  const padR = 2;
  const padT = 10;
  const padB = 6;
  const tickCount = 5;

  const onLayout = (e: LayoutChangeEvent) => {
    setLayoutW(e.nativeEvent.layout.width);
  };

  const series = values.length > 0 ? values : [48, 72, 105, 188, 132, 88];
  const n = series.length;
  const labels = xLabels && xLabels.length === n ? xLabels : DEFAULT_X.slice(0, n);

  const rawMax = Math.max(...series, 1);
  const maxY =
    maxYProp ??
    Math.max(Math.ceil((rawMax * 1.15) / 1000) * 1000, rawMax > 0 ? rawMax : 1000);

  const yTicks = useMemo(() => buildYTicks(maxY, tickCount), [maxY]);

  const { linePath, areaPath, peak } = useMemo(() => {
    const w = Math.max(layoutW, 300);
    const innerW = w - padL - padR;
    const innerH = chartH - padT - padB;
    const step = n > 1 ? innerW / (n - 1) : 0;

    const pts: Point[] = series.map((v, i) => {
      const clamped = Math.min(maxY, Math.max(0, v));
      const nx = padL + i * step;
      const ny = padT + (1 - clamped / maxY) * innerH;
      return { x: nx, y: ny };
    });

    const lp = smoothLinePath(pts);
    const bottomY = padT + innerH;
    const ap = buildAreaPath(lp, pts, bottomY);
    const pi = Math.min(n - 1, Math.max(0, peakIndex));
    const peakPt = pts[pi] ?? pts[Math.floor(n / 2)];

    return { linePath: lp, areaPath: ap, peak: peakPt };
  }, [layoutW, series, maxY, peakIndex, chartH, padL, padR, padT, padB, n]);

  const w = Math.max(layoutW, 300);
  const innerH = chartH - padT - padB;

  return (
    <View style={styles.wrap} onLayout={onLayout}>
      {layoutW > 0 ? (
        <>
          <View style={[styles.chartArea, { height: chartH }]}>
            {yTicks.map(tick => {
              const y = padT + (1 - tick / maxY) * innerH - 7;
              return (
                <Text key={`y-${tick}`} style={[styles.yLabel, { top: y }]}>
                  {formatYTick(tick)}
                </Text>
              );
            })}
            <Svg width={w} height={chartH} style={styles.svg}>
              <Defs>
                <LinearGradient id="earnFill" x1="0" y1="0" x2="0" y2="1">
                  <Stop offset="0" stopColor={colors.primary} stopOpacity="0.32" />
                  <Stop offset="0.55" stopColor={colors.primary} stopOpacity="0.08" />
                  <Stop offset="1" stopColor={colors.primary} stopOpacity="0" />
                </LinearGradient>
              </Defs>
              <G>
                {yTicks.map(tick => {
                  const y = padT + (1 - tick / maxY) * innerH;
                  return (
                    <Line
                      key={`g-${tick}`}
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
              <Path d={areaPath} fill="url(#earnFill)" />
              <Path
                d={linePath}
                fill="none"
                stroke={colors.primary}
                strokeWidth={2.5}
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              {peak ? (
                <>
                  <Circle cx={peak.x} cy={peak.y} r={9} fill={colors.chartPeakRing} opacity={0.45} />
                  <Circle cx={peak.x} cy={peak.y} r={5.5} fill={colors.chartPeak} />
                </>
              ) : null}
            </Svg>
          </View>
          <View style={[styles.xRow, { paddingLeft: padL - 4, paddingRight: padR }]}>
            {labels.map((label, i) => (
              <Text
                key={`${label}-${i}`}
                style={[styles.xLabel, i === peakIndex && styles.xLabelActive]}
                numberOfLines={1}
              >
                {label}
              </Text>
            ))}
          </View>
        </>
      ) : (
        <View style={{ height: chartH + 22 }} />
      )}
    </View>
  );
}

function makeChartStyles(colors: AppColors) {
  return StyleSheet.create({
    wrap: { width: '100%' },
    chartArea: {
      position: 'relative',
      marginLeft: 0,
    },
    yLabel: {
      position: 'absolute',
      left: 0,
      width: 30,
      fontSize: 9,
      color: colors.mutedText,
      fontVariant: ['tabular-nums'],
      textAlign: 'right',
    },
    svg: { position: 'absolute', left: 0, right: 0, top: 0 },
    xRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      marginTop: 2,
      gap: 2,
    },
    xLabel: {
      flex: 1,
      fontSize: 10,
      color: colors.mutedText,
      fontWeight: '500',
      textAlign: 'center',
    },
    xLabelActive: {
      color: colors.primary,
      fontWeight: '700',
    },
  });
}
