/**
 * Global palette: mostly white backgrounds, soft blue + green + purple accents.
 */
export const colors = {
  // —— Base (white-forward) ——
  bg: '#FFFFFF',
  white: '#FFFFFF',
  /** Barely off-white for alternate strips */
  surface: '#F9FAFB',
  text: '#111827',
  mutedText: '#6B7280',

  // —— Blue (primary UI, charts, links) ——
  primary: '#3D5AFE',
  primaryMuted: '#5C6BC0',
  primarySoft: '#E8EAFF',
  primaryBorder: '#C5CAE9',
  chartBlue: '#3D5AFE',
  valueHighlight: '#3949AB',
  progressTrackBg: '#E8EAFF',
  progressTrackBorder: 'rgba(13,148,136,0.22)',

  // —— Purple (panels, secondary highlights) ——
  purple: '#7C3AED',
  purpleMuted: '#8B5CF6',
  purpleSoft: '#F3F0FF',
  purpleBorder: 'rgba(124,58,237,0.14)',
  purpleHairline: 'rgba(124,58,237,0.22)',

  // —— Green (success, money-in, progress) ——
  success: '#0D9488',
  successSoft: '#ECFDF5',
  successDeep: '#0F766E',
  pista: '#5EEAD4',
  pistaSoft: '#CCFBF1',
  pistaDeep: '#0D9488',
  chartPeak: '#2DD4BF',
  chartPeakRing: '#99F6E4',
  progressFillBright: '#14B8A6',

  // —— Cards & borders ——
  border: '#E8EAF0',
  cardBlue: '#E8EAFF',
  cardPista: '#ECFDF5',
  cardSand: '#FAF9F7',
  cardRose: '#FEF2F2',
  /** Subtle cool tint on dense cards */
  cardInnerTint: '#FAFBFF',
  /** Solid shadow tint (RN multiplies by shadowOpacity) */
  cardShadow: '#312E81',
  /** Subtle dividers on blue–purple tinted cards */
  dividerTint: 'rgba(61,90,254,0.12)',

  // —— Semantic ——
  danger: '#EF4444',
  dangerSoft: '#FEF2F2',
  pendingSoft: '#FFFBEB',
  warningSoft: '#FEF3C7',
  warningText: '#B45309',

  // —— Loan / legacy names (mapped to palette) ——
  cardAccentTeal: '#14B8A6',
  linkGold: '#B45309',
  linkGoldBright: '#C2410C',
  transactGradientStart: '#6366F1',
  transactGradientEnd: '#3D5AFE',
  cardAccentBright: '#2DD4BF',
  cardAccentDeep: '#0D9488',

  // —— Misc ——
  successPillText: '#047857',
  chartGrid: '#E8EAF0',
};
