/**
 * Light / dark palettes keyed to the same shape for predictable theming.
 */

export const lightColors = {
  bg: '#FFFFFF',
  white: '#FFFFFF',
  surface: '#F9FAFB',
  text: '#111827',
  mutedText: '#6B7280',

  primary: '#3D5AFE',
  primaryMuted: '#5C6BC0',
  primarySoft: '#E8EAFF',
  primaryBorder: '#C5CAE9',
  chartBlue: '#3D5AFE',
  valueHighlight: '#3949AB',
  progressTrackBg: '#E8EAFF',
  progressTrackBorder: 'rgba(13,148,136,0.22)',

  purple: '#7C3AED',
  purpleMuted: '#8B5CF6',
  purpleSoft: '#F3F0FF',
  purpleBorder: 'rgba(124,58,237,0.14)',
  purpleHairline: 'rgba(124,58,237,0.22)',

  success: '#0D9488',
  successSoft: '#ECFDF5',
  successDeep: '#0F766E',
  pista: '#5EEAD4',
  pistaSoft: '#CCFBF1',
  pistaDeep: '#0D9488',
  chartPeak: '#2DD4BF',
  chartPeakRing: '#99F6E4',
  progressFillBright: '#14B8A6',

  border: '#E8EAF0',
  cardBlue: '#E8EAFF',
  cardPista: '#ECFDF5',
  cardSand: '#FAF9F7',
  cardRose: '#FEF2F2',
  cardInnerTint: '#FAFBFF',
  cardShadow: '#312E81',
  dividerTint: 'rgba(61,90,254,0.12)',

  danger: '#EF4444',
  dangerSoft: '#FEF2F2',
  pendingSoft: '#FFFBEB',
  warningSoft: '#FEF3C7',
  warningText: '#B45309',

  cardAccentTeal: '#14B8A6',
  linkGold: '#B45309',
  linkGoldBright: '#C2410C',
  transactGradientStart: '#6366F1',
  transactGradientEnd: '#3D5AFE',
  cardAccentBright: '#2DD4BF',
  cardAccentDeep: '#0D9488',

  successPillText: '#047857',
  chartGrid: '#E8EAF0',
};

export type AppColors = typeof lightColors;

export const darkColors: AppColors = {
  bg: '#0B1220',
  white: '#152032',
  surface: '#111827',
  text: '#F3F4F6',
  mutedText: '#9CA3AF',

  primary: '#818CF8',
  primaryMuted: '#A5B4FC',
  primarySoft: 'rgba(129, 140, 248, 0.18)',
  primaryBorder: 'rgba(129, 140, 248, 0.4)',
  chartBlue: '#818CF8',
  valueHighlight: '#A5B4FC',
  progressTrackBg: 'rgba(129, 140, 248, 0.14)',
  progressTrackBorder: 'rgba(45, 212, 191, 0.28)',

  purple: '#A78BFA',
  purpleMuted: '#C4B5FD',
  purpleSoft: 'rgba(167, 139, 250, 0.14)',
  purpleBorder: 'rgba(167, 139, 250, 0.3)',
  purpleHairline: 'rgba(167, 139, 250, 0.38)',

  success: '#2DD4BF',
  successSoft: 'rgba(45, 212, 191, 0.14)',
  successDeep: '#5EEAD4',
  pista: '#2DD4BF',
  pistaSoft: 'rgba(45, 212, 191, 0.16)',
  pistaDeep: '#14B8A6',
  chartPeak: '#2DD4BF',
  chartPeakRing: 'rgba(45, 212, 191, 0.45)',
  progressFillBright: '#2DD4BF',

  border: '#1F2937',
  cardBlue: 'rgba(129, 140, 248, 0.14)',
  cardPista: 'rgba(45, 212, 191, 0.14)',
  cardSand: 'rgba(251, 191, 36, 0.1)',
  cardRose: 'rgba(248, 113, 113, 0.14)',
  cardInnerTint: '#152032',
  cardShadow: '#000000',
  dividerTint: 'rgba(129, 140, 248, 0.18)',

  danger: '#F87171',
  dangerSoft: 'rgba(248, 113, 113, 0.14)',
  pendingSoft: 'rgba(251, 191, 36, 0.14)',
  warningSoft: 'rgba(251, 191, 36, 0.16)',
  warningText: '#FBBF24',

  cardAccentTeal: '#2DD4BF',
  linkGold: '#FBBF24',
  linkGoldBright: '#F59E0B',
  transactGradientStart: '#818CF8',
  transactGradientEnd: '#6366F1',
  cardAccentBright: '#2DD4BF',
  cardAccentDeep: '#14B8A6',

  successPillText: '#6EE7B7',
  chartGrid: '#273449',
};

import type { ColorSchemeName } from 'react-native';

export function getColors(scheme: ColorSchemeName): AppColors {
  return scheme === 'dark' ? darkColors : lightColors;
}
