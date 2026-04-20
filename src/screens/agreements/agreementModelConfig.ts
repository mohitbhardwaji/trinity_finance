import type { ComponentProps } from 'react';
import Ionicons from 'react-native-vector-icons/Ionicons';
import type { AgreementModelKey } from '../../navigation/AgreementFlowParamList';
import type { LoanTypeForm } from '../../auth/api';

export type AgreementModelCardMeta = {
  key: AgreementModelKey;
  title: string;
  subtitle: string;
  /** Small caps label like reference card */
  highlightLabel: string;
  /** Short supporting line under label */
  highlightValue: string;
  icon: ComponentProps<typeof Ionicons>['name'];
  leftBg: string;
  rightBg: string;
  iconTint: string;
  buttonBg: string;
  /** Dark theme: from API `d_*` fields or local fallbacks */
  dLeftBg?: string;
  dRightBg?: string;
  dIconTint?: string;
  dButtonBg?: string;
};

/** Resolve card chrome for the current theme (API `d_*` overrides when present). */
export function resolveAgreementCardColors(
  meta: AgreementModelCardMeta,
  isDark: boolean,
): { leftBg: string; rightBg: string; iconTint: string; buttonBg: string } {
  if (!isDark) {
    return {
      leftBg: meta.leftBg,
      rightBg: meta.rightBg,
      iconTint: meta.iconTint,
      buttonBg: meta.buttonBg,
    };
  }
  return {
    leftBg: meta.dLeftBg ?? meta.leftBg,
    rightBg: meta.dRightBg ?? meta.rightBg,
    iconTint: meta.dIconTint ?? meta.iconTint,
    buttonBg: meta.dButtonBg ?? meta.buttonBg,
  };
}

/** Keys match `loan_type_forms.key` / `form_configs.form_id` (e.g. flat, interest_periodic, profit_share). */
export const AGREEMENT_MODEL_CARDS: AgreementModelCardMeta[] = [
  {
    key: 'flat',
    title: 'Interest first + instalment principal',
    subtitle: 'Pay interest upfront or on schedule, then clear principal in fixed instalments.',
    highlightLabel: 'Structured EMIs',
    highlightValue: 'Predictable cash flows',
    icon: 'layers-outline',
    leftBg: '#EDE9FE',
    rightBg: '#DDD6FE',
    iconTint: 'rgba(91, 33, 182, 0.22)',
    buttonBg: '#1E1B4B',
  },
  {
    key: 'interest_periodic',
    title: 'Periodic interest + flexible principal',
    subtitle: 'Interest on a rhythm you choose; principal repaid when cash allows.',
    highlightLabel: 'Working capital',
    highlightValue: 'Flexible principal pace',
    icon: 'pulse-outline',
    leftBg: '#D1FAE5',
    rightBg: '#A7F3D0',
    iconTint: 'rgba(5, 122, 85, 0.2)',
    buttonBg: '#064E3B',
  },
  {
    key: 'profit_share',
    title: 'Profit sharing',
    subtitle: 'Align on a profit share instead of a fixed rate—great for ventures.',
    highlightLabel: 'Partnership',
    highlightValue: 'Share upside fairly',
    icon: 'trending-up-outline',
    leftBg: '#FCE7F3',
    rightBg: '#FBCFE8',
    iconTint: 'rgba(157, 23, 77, 0.2)',
    buttonBg: '#831843',
  },
];

export function agreementModelMeta(key: AgreementModelKey): AgreementModelCardMeta {
  return AGREEMENT_MODEL_CARDS.find(c => c.key === key) ?? AGREEMENT_MODEL_CARDS[0];
}

function toIoniconName(icon: string): ComponentProps<typeof Ionicons>['name'] {
  const normalized = icon?.trim();
  if (!normalized) return 'document-text-outline';
  const withSuffix = normalized.endsWith('-outline') ? normalized : `${normalized}-outline`;
  return withSuffix as ComponentProps<typeof Ionicons>['name'];
}

export function mapLoanTypeFormToCard(form: LoanTypeForm): AgreementModelCardMeta {
  return {
    key: form.key,
    title: form.title,
    subtitle: form.subtitle,
    highlightLabel: form.highlight_label,
    highlightValue: form.highlight_value,
    icon: toIoniconName(form.icon),
    leftBg: form.left_bg,
    rightBg: form.right_bg,
    iconTint: form.icon_tint,
    buttonBg: form.button_bg,
    dLeftBg: form.d_left_bg,
    dRightBg: form.d_right_bg,
    dIconTint: form.d_icon_tint,
    dButtonBg: form.d_button_bg,
  };
}
