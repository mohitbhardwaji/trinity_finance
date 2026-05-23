import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Image,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { RouteProp, useNavigation, useRoute } from '@react-navigation/native';
import { launchImageLibrary } from 'react-native-image-picker';
import { pick, types, isErrorWithCode, errorCodes } from '@react-native-documents/picker';
import { useAppDispatch, useAppSelector } from '../../store/hooks';
import { setAuthTokens } from '../../store/agreementsSlice';
import {
  createLoanWithRefresh,
  getLoanFormConfigWithRefresh,
  postJsonWithRefresh,
  searchBorrowersWithRefresh,
  uploadCollateralImageWithRefresh,
  type CreateLoanInstallmentType,
  type CreateLoanRequestBody,
} from '../../auth/api';
import { FilterChip } from '../../components/FilterChip';
import type { AgreementFlowParamList, AgreementModelKey } from '../../navigation/AgreementFlowParamList';
import { agreementModelMeta, resolveAgreementCardColors } from './agreementModelConfig';
import Ionicons from 'react-native-vector-icons/Ionicons';
import type { AppColors } from '../../theme/colors';
import { useSharedStyles, useTheme } from '../../theme';
import { InAppProofViewer } from '../../components/InAppProofViewer';
import { useErrorToast } from '../../components/ErrorToastProvider';
import { SkeletonBlock } from '../../components/SkeletonBlock';
import { buildAppRefreshControl } from '../../components/AppRefreshControl';
import { RefreshableScrollView } from '../../components/RefreshableScrollView';
import { usePullToRefresh } from '../../hooks/usePullToRefresh';

type FieldType =
  | 'borrower_select'
  | 'text'
  | 'textarea'
  | 'select'
  | 'number'
  | 'currency'
  | 'percentage'
  | 'date'
  | 'date_range'
  | 'radio'
  | 'checkbox'
  | 'image_upload';

type BorrowerPopulateSlot = 'name' | 'phone' | 'email';

const BORROWER_SEARCH_PAGE_SIZE = 20;

function mergeBorrowerOptionsById(prev: BorrowerOption[], incoming: BorrowerOption[]): BorrowerOption[] {
  const seen = new Set(prev.map(b => b.id));
  const out = [...prev];
  for (const b of incoming) {
    if (!seen.has(b.id)) {
      seen.add(b.id);
      out.push(b);
    }
  }
  return out;
}

/** Optional per-field checks from form JSON (`fields[].validation`). */
type FieldValidationDef = {
  min_length?: number;
  max_length?: number;
  min?: number;
  max?: number;
  pattern?: string;
  pattern_message?: string;
  message?: string;
};

type UploadPickerMode = 'gallery' | 'documents' | 'both';

/** Form JSON `calculateYMD`: how the duration field maps start → end (default Days). */
type CalculateYMDUnit = 'Days' | 'Months' | 'Years';

function normalizeCalculateYMD(raw: unknown): CalculateYMDUnit {
  const s = String(raw ?? 'Days')
    .trim()
    .toLowerCase();
  if (s === 'month' || s === 'months') return 'Months';
  if (s === 'year' || s === 'years') return 'Years';
  return 'Days';
}

type FieldDef = {
  key: string;
  label: string;
  type: FieldType;
  required?: boolean;
  placeholder?: string;
  readonly?: boolean;
  display_only?: boolean;
  default?: string | number | boolean;
  /** `date_range` end picker: show duration-from-start input and map end date from start + N. */
  calculateDays?: boolean;
  /** When `calculateDays` is true: `"Days" | "Months" | "Years"` (or snake_case `calculate_ymd`). */
  calculateYMD?: CalculateYMDUnit;
  options?: { label: string; value: string }[];
  /** When set in form JSON, selecting a borrower copies that attribute into this field. */
  populate_from_borrower?: BorrowerPopulateSlot;
  validation?: FieldValidationDef;
  /**
   * `image_upload`: allow several files; value is one URL or JSON array string.
   * Defaults to true for `collateral_image_url`, false for other upload fields.
   */
  multiple?: boolean;
  /** `image_upload`: `gallery` | `documents` | `both` (default `gallery`, or `both` for `collateral_image_url`). */
  upload_picker?: UploadPickerMode;
};

type SectionDef = {
  id: string;
  title: string;
  icon: string;
  fields: FieldDef[];
};
type ConditionalRule = {
  when: { field: string; operator: 'equals' | 'not_equals' | 'not_empty' | 'empty'; value?: string };
  then: Array<{ action: 'hide' | 'show' | 'set_label'; field: string; value?: string }>;
};

type BorrowerOption = {
  id: string;
  name: string;
  phone: string | null;
  email: string | null;
};

type DatePickerContext =
  | { mode: 'single'; fieldKey: string }
  | {
      mode: 'range';
      fieldKey: string;
      part: 'start' | 'end';
      calculateDays?: boolean;
      calculateYMD?: CalculateYMDUnit;
    };

/** Internal form value when `require_borrower_consent` is on; map to API via submit.field_key_map. */
const BORROWER_CONSENT_ATTACHMENT_KEY = 'borrower_consent_attachment_url';

function isLikelyImagePublicUrl(url: string): boolean {
  return /\.(jpg|jpeg|png|gif|webp)(\?|#|$)/i.test(url);
}

/** Parse stored upload value: one URL, or JSON `["url1","url2"]`. */
function parseMediaUrlList(raw: string | number | boolean | undefined): string[] {
  if (raw === undefined || raw === null) return [];
  const str = String(raw).trim();
  if (!str) return [];
  if (str.startsWith('[')) {
    try {
      const parsed = JSON.parse(str) as unknown;
      if (Array.isArray(parsed)) {
        return parsed.map(x => String(x).trim()).filter(Boolean);
      }
    } catch {
      /* treat as plain string */
    }
  }
  return [str];
}

/** Persist upload list; single URL stays a plain string for older configs. */
function serializeMediaUrlList(urls: string[]): string {
  const clean = urls.map(u => u.trim()).filter(Boolean);
  if (clean.length === 0) return '';
  if (clean.length === 1) return clean[0]!;
  return JSON.stringify(clean);
}

function readCollateralUrlsFromValues(
  values: Record<string, string | number | boolean>,
  map: Record<string, string>,
): string[] {
  const mappedFormKey = Object.keys(map).find(k => map[k] === 'collateral_images');
  const keys: string[] = [];
  if (mappedFormKey) keys.push(mappedFormKey);
  if (!keys.includes('collateral_image_url')) keys.push('collateral_image_url');
  const seen = new Set<string>();
  const out: string[] = [];
  for (const k of keys) {
    for (const u of parseMediaUrlList(values[k])) {
      const t = u.trim();
      if (t && !seen.has(t)) {
        seen.add(t);
        out.push(t);
      }
    }
  }
  return out;
}

function normalizeUploadPicker(raw: unknown, defaultBoth: boolean): UploadPickerMode {
  const fallback = defaultBoth ? 'both' : 'gallery';
  const v = String(raw ?? fallback)
    .trim()
    .toLowerCase();
  if (v === 'documents' || v === 'files' || v === 'document') return 'documents';
  if (v === 'both' || v === 'all') return 'both';
  if (v === 'gallery' || v === 'photos' || v === 'images') return 'gallery';
  return fallback;
}

function coerceImageUploadFlags(key: string, f: Record<string, unknown>): { multiple: boolean; upload_picker: UploadPickerMode } {
  const mr = f.multiple ?? f.upload_multiple;
  let multiple: boolean;
  if (typeof mr === 'boolean') multiple = mr;
  else if (String(mr).toLowerCase() === 'true' || mr === 1) multiple = true;
  else if (String(mr).toLowerCase() === 'false' || mr === 0) multiple = false;
  else multiple = key === 'collateral_image_url';

  const defaultBoth = key === 'collateral_image_url';
  const upload_picker = normalizeUploadPicker(f.upload_picker ?? f.picker, defaultBoth);
  return { multiple, upload_picker };
}

/**
 * Normalizes route / form `agreement_model` to the same keys as `loan_type_forms` and `form_configs.form_id`
 * (`flat`, `interest_periodic`, `profit_share`). Legacy in-app keys are mapped for backwards compatibility.
 */
function normalizeAgreementModel(param: AgreementModelKey | string | undefined): AgreementModelKey {
  const p = String(param ?? '').trim();
  if (!p) return 'flat';
  if (p === 'flat' || p === 'interest_periodic' || p === 'profit_share') return p;
  if (p === 'interest_first') return 'flat';
  if (p === 'periodic_interest') return 'interest_periodic';
  if (p === 'profit_sharing') return 'profit_share';
  return p;
}

/** `loan_type_forms.key` from navigation; drives `form_configs.form_id` and form state `agreement_model`. */
function loanTypeKeyFromCreateRoute(
  params: AgreementFlowParamList['CreateAgreement'] | undefined,
): AgreementModelKey {
  return normalizeAgreementModel(params?.loanTypeFormKey ?? params?.agreementModel);
}

function normalizeFieldType(type: unknown): FieldType | null {
  const value = String(type ?? '').trim();
  const allowed: FieldType[] = [
    'borrower_select',
    'text',
    'textarea',
    'select',
    'number',
    'currency',
    'percentage',
    'date',
    'date_range',
    'radio',
    'checkbox',
    'image_upload',
  ];
  return allowed.includes(value as FieldType) ? (value as FieldType) : null;
}

function normalizeBorrowerPopulateSlot(raw: unknown): BorrowerPopulateSlot | undefined {
  const v = String(raw ?? '').trim().toLowerCase();
  if (v === 'name' || v === 'full_name' || v === 'borrower_name') return 'name';
  if (v === 'phone' || v === 'mobile' || v === 'borrower_phone') return 'phone';
  if (v === 'email' || v === 'borrower_email') return 'email';
  return undefined;
}

function fieldAcceptsBorrowerPopulate(type: FieldType): boolean {
  return (
    type === 'text' ||
    type === 'textarea' ||
    type === 'currency' ||
    type === 'number' ||
    type === 'percentage'
  );
}

function numOrUndef(raw: unknown): number | undefined {
  const n = typeof raw === 'number' ? raw : Number(raw);
  return Number.isFinite(n) ? n : undefined;
}

function parseFieldValidation(raw: unknown): FieldValidationDef | undefined {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return undefined;
  const o = raw as Record<string, unknown>;
  const min_length = numOrUndef(o.min_length);
  const max_length = numOrUndef(o.max_length);
  const min = numOrUndef(o.min);
  const max = numOrUndef(o.max);
  const pattern = o.pattern != null ? String(o.pattern).trim() : '';
  const pattern_message = o.pattern_message != null ? String(o.pattern_message).trim() : '';
  const message = o.message != null ? String(o.message).trim() : '';
  const out: FieldValidationDef = {};
  if (min_length !== undefined) out.min_length = min_length;
  if (max_length !== undefined) out.max_length = max_length;
  if (min !== undefined) out.min = min;
  if (max !== undefined) out.max = max;
  if (pattern) out.pattern = pattern;
  if (pattern_message) out.pattern_message = pattern_message;
  if (message) out.message = message;
  return Object.keys(out).length > 0 ? out : undefined;
}

/** Backend often sends `min` / `max` / `min_length` on the field object instead of under `validation`. */
function mergeFieldValidation(
  fromValidationKey: FieldValidationDef | undefined,
  flatField: Record<string, unknown>,
): FieldValidationDef | undefined {
  const top: Record<string, unknown> = {};
  if (flatField.min_length != null) top.min_length = flatField.min_length;
  if (flatField.max_length != null) top.max_length = flatField.max_length;
  if (flatField.min != null) top.min = flatField.min;
  if (flatField.max != null) top.max = flatField.max;
  const fromTop = parseFieldValidation(top);
  const merged = { ...(fromValidationKey ?? {}), ...(fromTop ?? {}) };
  return Object.keys(merged).length > 0 ? merged : undefined;
}

/** Resolves form field keys (from API config) that should receive borrower name/phone/email on select. */
function computeBorrowerPopulateKeys(sections: SectionDef[]): Record<BorrowerPopulateSlot, string | null> {
  const out: Record<BorrowerPopulateSlot, string | null> = {
    name: null,
    phone: null,
    email: null,
  };

  for (const section of sections) {
    if (!section.fields.some(f => f.type === 'borrower_select')) continue;
    const borrowerSectionByTitle = section.title.toLowerCase().includes('borrower');

    for (const field of section.fields) {
      if (field.type === 'borrower_select' || !fieldAcceptsBorrowerPopulate(field.type)) continue;

      const meta = field.populate_from_borrower;
      if (meta) {
        if (!out[meta]) out[meta] = field.key;
        continue;
      }

      const kk = field.key.toLowerCase();
      const lk = field.label.toLowerCase();

      if (!out.name) {
        if (
          kk === 'borrower_preview_name' ||
          kk.endsWith('_preview_name') ||
          kk === 'borrower_name' ||
          (kk.includes('borrower') && kk.includes('name')) ||
          (lk.includes('borrower') && lk.includes('name')) ||
          (borrowerSectionByTitle && (lk === 'name' || lk === 'full name'))
        ) {
          out.name = field.key;
        }
      }
      if (!out.phone) {
        if (
          kk === 'borrower_preview_phone' ||
          kk.endsWith('_preview_phone') ||
          kk === 'borrower_phone' ||
          kk === 'borrower_mobile' ||
          (kk.includes('borrower') && (kk.includes('phone') || kk.includes('mobile'))) ||
          (lk.includes('borrower') && (lk.includes('phone') || lk.includes('mobile'))) ||
          (borrowerSectionByTitle && (lk === 'phone' || lk === 'mobile'))
        ) {
          out.phone = field.key;
        }
      }
      if (!out.email) {
        if (
          kk === 'borrower_preview_email' ||
          kk.endsWith('_preview_email') ||
          kk === 'borrower_email' ||
          (kk.includes('borrower') && kk.includes('email')) ||
          (lk.includes('borrower') && lk.includes('email')) ||
          (borrowerSectionByTitle && lk === 'email')
        ) {
          out.email = field.key;
        }
      }
    }
  }

  return out;
}

function coerceFormSections(config: unknown): SectionDef[] {
  const payload =
    (config as { data?: unknown } | null | undefined)?.data != null
      ? ((config as { data: unknown }).data ?? {})
      : (config ?? {});
  const rawSections = Array.isArray((payload as { sections?: unknown }).sections)
    ? (((payload as { sections?: unknown[] }).sections ?? []) as unknown[])
    : Array.isArray(config)
      ? (config as unknown[])
      : [];

  const sections = rawSections
    .map((section, sectionIndex) => {
      const raw = (section ?? {}) as {
        id?: unknown;
        title?: unknown;
        icon?: unknown;
        fields?: unknown;
      };
      const rawFields = Array.isArray(raw.fields) ? raw.fields : [];
      const fields = rawFields
        .map(field => {
          const f = (field ?? {}) as {
            key?: unknown;
            label?: unknown;
            type?: unknown;
            required?: unknown;
            placeholder?: unknown;
            readonly?: unknown;
            display_only?: unknown;
            default?: unknown;
            calculateDays?: unknown;
            calculate_days?: unknown;
            calculateYMD?: unknown;
            calculate_ymd?: unknown;
            options?: unknown;
            populate_from_borrower?: unknown;
            validation?: unknown;
            multiple?: unknown;
            upload_multiple?: unknown;
            upload_picker?: unknown;
            picker?: unknown;
          };
          const key = String(f.key ?? '').trim();
          const type = normalizeFieldType(f.type);
          if (!key || !type) return null;
          if (key === 'agreement_model') return null;
          const populate_from_borrower = normalizeBorrowerPopulateSlot(f.populate_from_borrower);
          const flatField = f as Record<string, unknown>;
          const validation = mergeFieldValidation(parseFieldValidation(f.validation), flatField);
          const imageUploadFlags = type === 'image_upload' ? coerceImageUploadFlags(key, flatField) : null;
          const calculateDaysRaw = f.calculateDays ?? f.calculate_days;
          const calculateDays =
            type === 'date_range' &&
            (calculateDaysRaw === true ||
              String(calculateDaysRaw).toLowerCase() === 'true' ||
              calculateDaysRaw === 1);
          const calculateYMD = calculateDays
            ? normalizeCalculateYMD(f.calculateYMD ?? f.calculate_ymd)
            : undefined;
          const options = Array.isArray(f.options)
            ? (f.options as Array<{ label?: unknown; value?: unknown }>)
                .map(opt => ({
                  label: String(opt?.label ?? '').trim(),
                  value: String(opt?.value ?? '').trim(),
                }))
                .filter(opt => opt.label && opt.value)
            : undefined;
          return {
            key,
            label: String(f.label ?? key).trim(),
            type,
            required: Boolean(f.required),
            placeholder: f.placeholder != null ? String(f.placeholder) : undefined,
            readonly: Boolean(f.readonly),
            display_only: Boolean(f.display_only),
            default: f.default as string | number | boolean | undefined,
            ...(calculateDays ? { calculateDays: true, calculateYMD } : {}),
            options,
            ...(populate_from_borrower ? { populate_from_borrower } : {}),
            ...(validation ? { validation } : {}),
            ...(imageUploadFlags
              ? { multiple: imageUploadFlags.multiple, upload_picker: imageUploadFlags.upload_picker }
              : {}),
          } as FieldDef;
        })
        .filter(Boolean) as FieldDef[];
      if (fields.length === 0) return null;
      return {
        id: String(raw.id ?? `section_${sectionIndex + 1}`),
        title: String(raw.title ?? `Section ${sectionIndex + 1}`),
        icon: String(raw.icon ?? 'document-text-outline'),
        fields,
      } as SectionDef;
    })
    .filter(Boolean) as SectionDef[];

  return sections;
}

function coerceConditionalRules(config: unknown): ConditionalRule[] {
  const payload =
    (config as { data?: unknown } | null | undefined)?.data != null
      ? ((config as { data: unknown }).data ?? {})
      : (config ?? {});
  const rules = Array.isArray((payload as { conditional_rules?: unknown }).conditional_rules)
    ? (((payload as { conditional_rules?: unknown[] }).conditional_rules ?? []) as unknown[])
    : [];
  return rules
    .map(rule => {
      const raw = (rule ?? {}) as {
        when?: { field?: unknown; operator?: unknown; value?: unknown };
        then?: unknown;
      };
      const whenField = String(raw.when?.field ?? '').trim();
      const whenOperator = String(raw.when?.operator ?? '').trim() as ConditionalRule['when']['operator'];
      if (!whenField || !['equals', 'not_equals', 'not_empty', 'empty'].includes(whenOperator)) {
        return null;
      }
      const then = Array.isArray(raw.then)
        ? (raw.then as unknown[])
            .map(action => {
              const a = (action ?? {}) as { action?: unknown; field?: unknown; value?: unknown };
              const actionType = String(a.action ?? '').trim() as 'hide' | 'show' | 'set_label';
              const field = String(a.field ?? '').trim();
              if (!field || !['hide', 'show', 'set_label'].includes(actionType)) return null;
              return { action: actionType, field, value: a.value != null ? String(a.value) : undefined };
            })
            .filter(Boolean)
        : [];
      if (then.length === 0) return null;
      return {
        when: {
          field: whenField,
          operator: whenOperator,
          value: raw.when?.value != null ? String(raw.when?.value) : undefined,
        },
        then: then as ConditionalRule['then'],
      } as ConditionalRule;
    })
    .filter(Boolean) as ConditionalRule[];
}

function evaluateRuleWhen(
  when: ConditionalRule['when'],
  values: Record<string, string | number | boolean>,
): boolean {
  const current = values[when.field];
  const currentText = String(current ?? '').trim();
  if (when.operator === 'not_empty') return currentText.length > 0;
  if (when.operator === 'empty') return currentText.length === 0;
  const target = String(when.value ?? '');
  if (when.operator === 'equals') return currentText === target;
  if (when.operator === 'not_equals') return currentText !== target;
  return false;
}

function formatYmd(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function parseYmd(input: string | null | undefined): Date | null {
  const raw = String(input ?? '').trim();
  const match = raw.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return null;
  const y = Number(match[1]);
  const m = Number(match[2]);
  const d = Number(match[3]);
  const date = new Date(y, m - 1, d);
  if (Number.isNaN(date.getTime())) return null;
  return date;
}

function safeDate(year: number, month: number, day: number): Date {
  const maxDay = new Date(year, month + 1, 0).getDate();
  return new Date(year, month, Math.min(day, maxDay));
}

/** Whole calendar days between start and end (exclusive of same day = 0). */
function calendarDaysFromStartToEnd(startYmd: string, endYmd: string): number | null {
  const s = parseYmd(startYmd);
  const e = parseYmd(endYmd);
  if (!s || !e) return null;
  const startUtc = Date.UTC(s.getFullYear(), s.getMonth(), s.getDate());
  const endUtc = Date.UTC(e.getFullYear(), e.getMonth(), e.getDate());
  return Math.round((endUtc - startUtc) / 86400000);
}

/** End date = start date + `days` calendar days (e.g. 2026-01-01 + 20 → 2026-01-21). */
function endDateAfterCalendarDays(startYmd: string, days: number): Date | null {
  if (!Number.isFinite(days) || days < 0) return null;
  const s = parseYmd(startYmd);
  if (!s) return null;
  const d = new Date(s.getFullYear(), s.getMonth(), s.getDate());
  d.setDate(d.getDate() + Math.floor(days));
  return d;
}

/** End date = start + N calendar months (same day-of-month when possible). */
function endDateAfterCalendarMonths(startYmd: string, months: number): Date | null {
  if (!Number.isFinite(months) || months < 0) return null;
  const s = parseYmd(startYmd);
  if (!s) return null;
  return safeDate(s.getFullYear(), s.getMonth() + Math.floor(months), s.getDate());
}

/** End date = start + N calendar years (anniversary). */
function endDateAfterCalendarYears(startYmd: string, years: number): Date | null {
  if (!Number.isFinite(years) || years < 0) return null;
  const s = parseYmd(startYmd);
  if (!s) return null;
  return safeDate(s.getFullYear() + Math.floor(years), s.getMonth(), s.getDate());
}

function endDateAfterDuration(startYmd: string, amount: number, unit: CalculateYMDUnit): Date | null {
  switch (unit) {
    case 'Months':
      return endDateAfterCalendarMonths(startYmd, amount);
    case 'Years':
      return endDateAfterCalendarYears(startYmd, amount);
    default:
      return endDateAfterCalendarDays(startYmd, amount);
  }
}

function calendarMonthsFromStartToEnd(startYmd: string, endYmd: string): number | null {
  const s = parseYmd(startYmd);
  const e = parseYmd(endYmd);
  if (!s || !e) return null;
  const startUtc = Date.UTC(s.getFullYear(), s.getMonth(), s.getDate());
  const endUtc = Date.UTC(e.getFullYear(), e.getMonth(), e.getDate());
  if (endUtc < startUtc) return null;
  let months = (e.getFullYear() - s.getFullYear()) * 12 + (e.getMonth() - s.getMonth());
  if (e.getDate() < s.getDate()) months -= 1;
  return Math.max(0, months);
}

function calendarYearsFromStartToEnd(startYmd: string, endYmd: string): number | null {
  const s = parseYmd(startYmd);
  const e = parseYmd(endYmd);
  if (!s || !e) return null;
  const endBeforeStart =
    e.getFullYear() < s.getFullYear() ||
    (e.getFullYear() === s.getFullYear() && e.getMonth() < s.getMonth()) ||
    (e.getFullYear() === s.getFullYear() &&
      e.getMonth() === s.getMonth() &&
      e.getDate() < s.getDate());
  if (endBeforeStart) return null;
  let years = e.getFullYear() - s.getFullYear();
  if (e.getMonth() < s.getMonth() || (e.getMonth() === s.getMonth() && e.getDate() < s.getDate())) {
    years -= 1;
  }
  return Math.max(0, years);
}

function durationFromStartToEnd(
  startYmd: string,
  endYmd: string,
  unit: CalculateYMDUnit,
): number | null {
  switch (unit) {
    case 'Months':
      return calendarMonthsFromStartToEnd(startYmd, endYmd);
    case 'Years':
      return calendarYearsFromStartToEnd(startYmd, endYmd);
    default:
      return calendarDaysFromStartToEnd(startYmd, endYmd);
  }
}

function rangeDurationLabels(unit: CalculateYMDUnit): {
  title: string;
  hint: string;
  placeholder: string;
  emptyToast: string;
} {
  switch (unit) {
    case 'Months':
      return {
        title: 'Months from start date',
        hint:
          'Enter calendar months after the start date. The end date updates after you pause typing, or tap Calculate.',
        placeholder: 'e.g. 3',
        emptyToast: 'Enter the number of months',
      };
    case 'Years':
      return {
        title: 'Years from start date',
        hint:
          'Enter full calendar years after the start date. The end date updates after you pause typing, or tap Calculate.',
        placeholder: 'e.g. 2',
        emptyToast: 'Enter the number of years',
      };
    default:
      return {
        title: 'Days from start date',
        hint:
          'Enter calendar days after the start date. The end date updates after you pause typing, or tap Calculate.',
        placeholder: 'e.g. 20',
        emptyToast: 'Enter the number of days',
      };
  }
}

function computeLoanDurationDays(startYmd: string, endYmd: string, timelineMonths: number): number {
  const s = parseYmd(startYmd);
  const e = parseYmd(endYmd);
  if (s && e) {
    const startUtc = Date.UTC(s.getFullYear(), s.getMonth(), s.getDate());
    const endUtc = Date.UTC(e.getFullYear(), e.getMonth(), e.getDate());
    const diffDays = Math.round((endUtc - startUtc) / 86400000);
    return Math.max(1, diffDays + 1);
  }
  const m = Number(timelineMonths);
  return Math.max(1, (Number.isFinite(m) && m > 0 ? m : 1) * 30);
}

/** Parsed from API form config `submit` block (form builder). */
type FormSubmitSpec = {
  method: string;
  endpoint: string;
  /**
   * `create_loan` — build typed create-loan body (default, backwards compatible).
   * `mapped_json` — merge `static_payload` then set each API key from `field_key_map` (form key → JSON key).
   */
  payload_mode: string;
  field_key_map: Record<string, string>;
  loan_type_map: Record<string, string>;
  installment_type_map: Record<string, string>;
  /** Merged first; same keys can be overwritten by mapped form values. */
  static_payload: Record<string, unknown>;
  /** When true, omit null / empty string keys from `mapped_json` bodies. */
  omit_empty_values: boolean;
  /** Form keys never copied into mapped JSON / create-loan extras (e.g. preview-only fields). */
  exclude_fields: string[];
};

/** Form `agreement_model` keys → `create-loan` body `loan_type`. */
const DEFAULT_LOAN_TYPE_MAP: Record<string, string> = {
  flat: 'interest_first',
  interest_periodic: 'interest_periodic',
  profit_share: 'profit_sharing',
  interest_first: 'interest_first',
  periodic_interest: 'interest_periodic',
  profit_sharing: 'profit_sharing',
};

const DEFAULT_INSTALLMENT_TYPE_MAP: Record<string, string> = {
  monthly: 'monthly',
  quarterly: 'quarterly',
  daily: 'daily',
  custom: 'custom',
};

function extractFormBuilderPayload(config: unknown): Record<string, unknown> {
  const root = config as { data?: unknown } | null | undefined;
  if (root?.data != null && typeof root.data === 'object' && !Array.isArray(root.data)) {
    return root.data as Record<string, unknown>;
  }
  if (config && typeof config === 'object' && !Array.isArray(config)) {
    return config as Record<string, unknown>;
  }
  return {};
}

function coerceStaticPayload(raw: unknown): Record<string, unknown> {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
  return { ...(raw as Record<string, unknown>) };
}

function parseFormSubmitSpecFromApiConfig(config: unknown): FormSubmitSpec | null {
  const payload = extractFormBuilderPayload(config);
  const raw = payload.submit;
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const s = raw as Record<string, unknown>;
  const endpoint = String(s.endpoint ?? '').trim();
  if (!endpoint) return null;

  const asStringMap = (v: unknown): Record<string, string> => {
    if (!v || typeof v !== 'object' || Array.isArray(v)) return {};
    return Object.fromEntries(
      Object.entries(v as Record<string, unknown>)
        .map(([k, val]) => [k, String(val ?? '').trim()])
        .filter(([, val]) => val.length > 0),
    );
  };

  const payload_mode = String(s.payload_mode ?? 'create_loan').trim() || 'create_loan';
  const omit_empty_values =
    typeof s.omit_empty === 'boolean' ? s.omit_empty : payload_mode === 'mapped_json';

  const exclude_fields = Array.isArray(s.exclude_fields)
    ? (s.exclude_fields as unknown[]).map(x => String(x ?? '').trim()).filter(Boolean)
    : [];

  return {
    method: String(s.method ?? 'POST').toUpperCase(),
    endpoint,
    payload_mode,
    field_key_map: asStringMap(s.field_key_map),
    loan_type_map: { ...DEFAULT_LOAN_TYPE_MAP, ...asStringMap(s.loan_type_map) },
    installment_type_map: { ...DEFAULT_INSTALLMENT_TYPE_MAP, ...asStringMap(s.installment_type_map) },
    static_payload: coerceStaticPayload(s.static_payload ?? s.extra_payload),
    omit_empty_values,
    exclude_fields,
  };
}

function mergeFormSubmitSpec(parsed: FormSubmitSpec | null): FormSubmitSpec {
  const defaults: FormSubmitSpec = {
    method: 'POST',
    endpoint: '/functions/v1/create-loan',
    payload_mode: 'create_loan',
    field_key_map: {},
    loan_type_map: { ...DEFAULT_LOAN_TYPE_MAP },
    installment_type_map: { ...DEFAULT_INSTALLMENT_TYPE_MAP },
    static_payload: {},
    omit_empty_values: false,
    exclude_fields: [],
  };
  if (!parsed) return defaults;
  return {
    ...parsed,
    loan_type_map: { ...DEFAULT_LOAN_TYPE_MAP, ...parsed.loan_type_map },
    installment_type_map: { ...DEFAULT_INSTALLMENT_TYPE_MAP, ...parsed.installment_type_map },
    static_payload: { ...defaults.static_payload, ...parsed.static_payload },
    exclude_fields: Array.isArray(parsed.exclude_fields) ? parsed.exclude_fields : [],
  };
}

function readFormValueForApiField(
  values: Record<string, string | number | boolean>,
  fieldKeyMap: Record<string, string>,
  apiField: string,
  fallbackFormKeys: string[],
): string {
  const mappedFormKey = Object.keys(fieldKeyMap).find(k => fieldKeyMap[k] === apiField);
  const keysToTry = [...(mappedFormKey ? [mappedFormKey] : []), ...fallbackFormKeys];
  for (const k of keysToTry) {
    const v = values[k];
    if (v === undefined || v === null) continue;
    const t = String(v).trim();
    if (t !== '') return t;
  }
  return '';
}

/** API keys owned by the core create-loan builder — everything else in `field_key_map` is merged as extras. */
const CREATE_LOAN_CORE_API_KEYS = new Set([
  'title',
  'borrower_id',
  'loan_type',
  'start_date',
  'end_date',
  'principal',
  'interest_rate',
  'duration_days',
  'installment_type',
  'installment_interval_days',
  'collateral_required',
  'collateral_images',
  'require_borrower_consent',
]);

function coerceExtraForCreateLoan(apiKey: string, raw: string | number | boolean | undefined): unknown {
  if (raw === undefined || raw === null) return undefined;
  if (typeof raw === 'boolean') return raw;
  const s = String(raw).trim();
  if (s === '') return undefined;
  if (typeof raw === 'number' && Number.isFinite(raw)) return raw;
  const tryNum =
    /amount|percent|days|rate|principal|profit|penalty|interval|duration|revenue|fee|_amt|_pct|_days|number/i.test(
      apiKey,
    );
  if (tryNum) {
    const n = Number(s.replace(/,/g, ''));
    return Number.isFinite(n) ? n : s;
  }
  return s;
}

function mergeCreateLoanExtrasFromFieldMap(
  values: Record<string, string | number | boolean>,
  spec: FormSubmitSpec,
): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  const exclude = new Set(spec.exclude_fields ?? []);
  for (const [formKey, apiKey] of Object.entries(spec.field_key_map)) {
    if (!apiKey || !formKey || exclude.has(formKey)) continue;
    if (CREATE_LOAN_CORE_API_KEYS.has(apiKey)) continue;
    const coerced = coerceExtraForCreateLoan(apiKey, values[formKey]);
    if (coerced === undefined) continue;
    out[apiKey] = coerced;
  }
  return out;
}

function coerceInstallmentType(raw: string): CreateLoanInstallmentType {
  const x = raw.toLowerCase();
  if (x === 'daily' || x === 'monthly' || x === 'quarterly' || x === 'custom') return x;
  return 'monthly';
}

function buildCreateLoanBodyFromFormSpec(
  values: Record<string, string | number | boolean>,
  spec: FormSubmitSpec,
): CreateLoanRequestBody {
  const map = spec.field_key_map;
  const modelKey = String(normalizeAgreementModel(String(values.agreement_model)));
  const loan_type = spec.loan_type_map[modelKey] ?? 'interest_periodic';

  const start_date = readFormValueForApiField(values, map, 'start_date', ['agreement_period_start']);
  const end_date = readFormValueForApiField(values, map, 'end_date', ['agreement_period_end']);
  const duration_days = computeLoanDurationDays(
    start_date,
    end_date,
    Number(values.timeline_months) || 1,
  );

  const freq = String(values.repayment_frequency || 'monthly');
  const installment_type = coerceInstallmentType(spec.installment_type_map[freq] ?? freq);

  let installment_interval_days: number | undefined;
  if (installment_type === 'custom') {
    const intervalRaw = readFormValueForApiField(values, map, 'installment_interval_days', [
      'custom_frequency_days',
    ]);
    installment_interval_days = Math.max(
      1,
      Math.min(365, Number(intervalRaw) || Number(values.custom_frequency_days) || 1),
    );
  }

  const title =
    readFormValueForApiField(values, map, 'title', ['agreement_title']) || 'Agreement';
  const borrower_id = readFormValueForApiField(values, map, 'borrower_id', ['borrower_id']);
  const principalRaw =
    readFormValueForApiField(values, map, 'principal', ['principal_amount']) ||
    String(values.principal_amount ?? '');
  const rateRaw =
    readFormValueForApiField(values, map, 'interest_rate', ['interest_or_profit_percent']) ||
    String(values.interest_or_profit_percent ?? '');

  const collateralUrlsFromForm = readCollateralUrlsFromValues(values, map);
  const hasCollateralText = String(values.collateral ?? '').trim().length > 0;

  const consentRequired = Boolean(values.require_borrower_consent);
  const consentUrlRaw =
    readFormValueForApiField(values, map, 'borrower_consent_documents', [
      BORROWER_CONSENT_ATTACHMENT_KEY,
      'borrower_consent_document_url',
    ]) || String(values[BORROWER_CONSENT_ATTACHMENT_KEY] ?? '').trim();
  const consentUrl = consentRequired ? consentUrlRaw.trim() : '';

  /** Backend expects consent uploads in `collateral_images` alongside collateral photos. */
  const collateral_images = [
    ...new Set(
      [...collateralUrlsFromForm, consentUrl]
        .map(u => u.trim())
        .filter(u => u.length > 0),
    ),
  ];
  const collateral_required =
    hasCollateralText || collateralUrlsFromForm.length > 0 || (consentRequired && Boolean(consentUrl));

  const body: CreateLoanRequestBody = {
    title,
    borrower_id,
    loan_type,
    start_date,
    end_date,
    principal: Number(principalRaw || 0),
    interest_rate: Number(rateRaw || 0),
    duration_days,
    installment_type,
    collateral_required,
    collateral_images,
  };
  if (installment_type === 'custom') {
    body.installment_interval_days = installment_interval_days ?? 1;
  }

  if (consentRequired) {
    body.require_borrower_consent = true;
  }

  const extras = mergeCreateLoanExtrasFromFieldMap(values, spec);
  return { ...body, ...extras } as CreateLoanRequestBody;
}

function buildFieldTypeIndex(sections: SectionDef[]): Record<string, FieldType> {
  const out: Record<string, FieldType> = {};
  for (const section of sections) {
    for (const field of section.fields) {
      out[field.key] = field.type;
    }
  }
  return out;
}

function coerceFormValueForJson(
  raw: string | number | boolean | undefined,
  fieldType: FieldType | undefined,
): unknown {
  if (raw === undefined || raw === null) return null;
  if (typeof raw === 'boolean') return raw;

  const str = String(raw).trim();
  if (str === '') {
    if (fieldType === 'checkbox') return false;
    return null;
  }

  switch (fieldType) {
    case 'number':
    case 'currency':
    case 'percentage': {
      const n = Number(str.replace(/,/g, ''));
      return Number.isFinite(n) ? n : null;
    }
    case 'image_upload': {
      const urls = parseMediaUrlList(raw);
      if (urls.length === 0) return null;
      if (urls.length === 1) return urls[0]!;
      return urls;
    }
    case 'checkbox': {
      const lower = str.toLowerCase();
      return ['1', 'true', 'yes', 'on'].includes(lower);
    }
    default:
      return str;
  }
}

function isEmptyJsonValue(v: unknown): boolean {
  if (v === null || v === undefined) return true;
  if (typeof v === 'string') return v.trim() === '';
  if (Array.isArray(v)) return v.length === 0;
  return false;
}

/** `field_key_map`: form state key → JSON body key. */
function buildMappedJsonPayload(
  values: Record<string, string | number | boolean>,
  spec: FormSubmitSpec,
  fieldTypes: Record<string, FieldType>,
): Record<string, unknown> {
  const body: Record<string, unknown> = { ...spec.static_payload };
  const exclude = new Set(spec.exclude_fields ?? []);
  for (const [formKey, apiKey] of Object.entries(spec.field_key_map)) {
    if (!apiKey || exclude.has(formKey)) continue;
    const t = fieldTypes[formKey];
    const coerced = coerceFormValueForJson(values[formKey], t);
    if (spec.omit_empty_values && isEmptyJsonValue(coerced)) continue;
    body[apiKey] = coerced;
  }
  return body;
}

function validateFieldRules(
  field: FieldDef,
  values: Record<string, string | number | boolean>,
  resolvedLabel: string,
  requiredFallback: string,
): string | null {
  if (field.display_only) return null;

  const v = field.validation;

  if (field.type === 'checkbox') {
    return null;
  }

  if (field.type === 'date_range') return null;

  const raw = values[field.key];
  const str = String(raw ?? '');
  const trimmed = str.trim();

  if (v) {
    if (v.min_length != null && trimmed.length > 0 && trimmed.length < v.min_length) {
      return `${resolvedLabel}: ${v.message || `Enter at least ${v.min_length} characters`}`;
    }
    if (v.max_length != null && str.length > v.max_length) {
      return `${resolvedLabel}: ${v.message || `Use at most ${v.max_length} characters`}`;
    }
    if (v.pattern && trimmed) {
      try {
        const re = new RegExp(v.pattern);
        if (!re.test(str)) {
          return `${resolvedLabel}: ${v.pattern_message || v.message || 'Invalid format'}`;
        }
      } catch {
        return `${resolvedLabel}: Invalid validation pattern (misconfigured form)`;
      }
    }

    if (field.type === 'number' || field.type === 'currency' || field.type === 'percentage') {
      if (!trimmed) return null;
      const num = Number(trimmed.replace(/,/g, ''));
      if (!Number.isFinite(num)) {
        return `${resolvedLabel}: ${v.message || 'Enter a valid number'}`;
      }
      if (v.min != null && num < v.min) {
        return `${resolvedLabel}: ${v.message || `Must be at least ${v.min}`}`;
      }
      if (v.max != null && num > v.max) {
        return `${resolvedLabel}: ${v.message || `Must be at most ${v.max}`}`;
      }
    }
  }

  return null;
}

export function CreateAgreementScreen() {
  const navigation = useNavigation<any>();
  const route = useRoute<RouteProp<AgreementFlowParamList, 'CreateAgreement'>>();
  const dispatch = useAppDispatch();
  const sharedStyles = useSharedStyles();
  const { colors, isDark } = useTheme();
  const styles = useMemo(() => makeCreateAgreementStyles(colors), [colors]);
  const accessToken = useAppSelector(s => s.auth.accessToken);
  const refreshToken = useAppSelector(s => s.auth.refreshToken);
  const { showErrorToast, showSuccessToast } = useErrorToast();
  const [borrowerPickerOpen, setBorrowerPickerOpen] = useState(false);
  const [borrowerQuery, setBorrowerQuery] = useState('');
  const [debouncedBorrowerQuery, setDebouncedBorrowerQuery] = useState('');
  const [borrowerOptions, setBorrowerOptions] = useState<BorrowerOption[]>([]);
  const [loadingBorrowers, setLoadingBorrowers] = useState(false);
  const [borrowerSearchPage, setBorrowerSearchPage] = useState(1);
  const [borrowerHasMore, setBorrowerHasMore] = useState(false);
  const [loadingMoreBorrowers, setLoadingMoreBorrowers] = useState(false);
  const [datePickerOpen, setDatePickerOpen] = useState(false);
  const [datePickerTarget, setDatePickerTarget] = useState<DatePickerContext | null>(null);
  const [datePickerValue, setDatePickerValue] = useState<Date>(new Date());
  /** Days-from-start for `date_range` end when `calculateDays` is true (picker modal). */
  const [rangeDaysFromStart, setRangeDaysFromStart] = useState('');
  const rangeDaysInputFocusedRef = useRef(false);
  const rangeDaysDebounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const valuesRef = useRef<Record<string, string | number | boolean>>({});
  const datePickerTargetRef = useRef<DatePickerContext | null>(null);
  const rangeDaysFromStartRef = useRef('');

  const applyRangeEndFromDurationInput = useCallback(
    (rawAmount: string, startYmd: string, unit: CalculateYMDUnit) => {
      const trimmed = rawAmount.trim();
      if (!trimmed) return;
      const n = Number.parseInt(trimmed, 10);
      if (!Number.isFinite(n) || n < 0) return;
      const next = endDateAfterDuration(startYmd, n, unit);
      if (next) setDatePickerValue(next);
    },
    [],
  );

  const scheduleAutoApplyRangeDays = useCallback(
    (digits: string) => {
      if (rangeDaysDebounceRef.current) {
        clearTimeout(rangeDaysDebounceRef.current);
        rangeDaysDebounceRef.current = null;
      }
      const trimmed = digits.trim();
      if (!trimmed) return;
      rangeDaysDebounceRef.current = setTimeout(() => {
        rangeDaysDebounceRef.current = null;
        const target = datePickerTargetRef.current;
        if (
          !target ||
          target.mode !== 'range' ||
          target.part !== 'end' ||
          !target.calculateDays
        ) {
          return;
        }
        const startYmd = String(valuesRef.current[`${target.fieldKey}_start`] ?? '').trim();
        if (!startYmd) return;
        const unit = target.calculateYMD ?? 'Days';
        applyRangeEndFromDurationInput(digits, startYmd, unit);
      }, 450);
    },
    [applyRangeEndFromDurationInput],
  );

  const onDateWheelChange = useCallback((updater: (prev: Date) => Date) => {
    rangeDaysInputFocusedRef.current = false;
    setDatePickerValue(updater);
  }, []);
  const [collateralUploading, setCollateralUploading] = useState(false);
  const collateralUploadCountRef = useRef(0);
  const beginCollateralUpload = () => {
    collateralUploadCountRef.current += 1;
    setCollateralUploading(true);
  };
  const endCollateralUpload = () => {
    collateralUploadCountRef.current = Math.max(0, collateralUploadCountRef.current - 1);
    if (collateralUploadCountRef.current === 0) setCollateralUploading(false);
  };
  const [consentAttachmentUploading, setConsentAttachmentUploading] = useState(false);
  const [loadingFormConfig, setLoadingFormConfig] = useState(false);
  const [formSections, setFormSections] = useState<SectionDef[]>([]);
  const [conditionalRules, setConditionalRules] = useState<ConditionalRule[]>([]);
  const [formSubmitSpec, setFormSubmitSpec] = useState<FormSubmitSpec | null>(null);
  const [submitLabel, setSubmitLabel] = useState('Save agreement');
  const [submitting, setSubmitting] = useState(false);
  const [docViewer, setDocViewer] = useState<{ urls: string[]; title: string } | null>(null);
  const openDocumentPreview = useCallback((rawUrl: string, title: string) => {
    const u = String(rawUrl).trim();
    if (!u) return;
    setDocViewer({ urls: [u], title });
  }, []);
  const [requiredValidationMessage, setRequiredValidationMessage] = useState('This field is required');
  const [invalidDateRangeMessage, setInvalidDateRangeMessage] = useState('End date must be after start date');
  const [values, setValues] = useState<Record<string, string | number | boolean>>(() => ({
    borrower_id: '',
    borrower_name: '',
    borrower_phone: '',
    borrower_email: '',
    borrower_preview_name: '',
    borrower_preview_phone: '',
    borrower_preview_email: '',
    agreement_title: '',
    agreement_model: loanTypeKeyFromCreateRoute(route.params),
    agreement_period_start: '',
    agreement_period_end: '',
    principal_amount: '',
    interest_or_profit_percent: '',
    penalty_percent: '2',
    timeline_months: '',
    first_due_date: '',
    interest_due_date: '',
    repayment_frequency: 'monthly',
    custom_frequency_days: '',
    venture_funding_purpose: '',
    profit_amount: '',
    lender_profit_cut_percent: '',
    principal_return_notes: '',
    collateral: '',
    collateral_image_url: '',
    notes: '',
    require_borrower_consent: true,
    [BORROWER_CONSENT_ATTACHMENT_KEY]: '',
  }));

  valuesRef.current = values;
  datePickerTargetRef.current = datePickerTarget;
  rangeDaysFromStartRef.current = rangeDaysFromStart;

  const calculateEndDateFromDuration = () => {
    const target = datePickerTargetRef.current;
    if (!target || target.mode !== 'range' || target.part !== 'end' || !target.calculateDays) {
      return;
    }
    const unit = target.calculateYMD ?? 'Days';
    const labels = rangeDurationLabels(unit);
    const startYmd = String(valuesRef.current[`${target.fieldKey}_start`] ?? '').trim();
    if (!startYmd) {
      showErrorToast('Select a start date first');
      return;
    }
    const amount = rangeDaysFromStartRef.current.trim();
    if (!amount) {
      showErrorToast(labels.emptyToast);
      return;
    }
    if (rangeDaysDebounceRef.current) {
      clearTimeout(rangeDaysDebounceRef.current);
      rangeDaysDebounceRef.current = null;
    }
    applyRangeEndFromDurationInput(amount, startYmd, unit);
  };

  useEffect(() => {
    const m = loanTypeKeyFromCreateRoute(route.params);
    setValues(s => (s.agreement_model === m ? s : { ...s, agreement_model: m }));
  }, [route.params?.loanTypeFormKey, route.params?.agreementModel]);

  useEffect(() => {
    const t = setTimeout(() => {
      setDebouncedBorrowerQuery(borrowerQuery.trim());
    }, 350);
    return () => clearTimeout(t);
  }, [borrowerQuery]);

  useEffect(() => {
    if (datePickerOpen) return;
    if (rangeDaysDebounceRef.current) {
      clearTimeout(rangeDaysDebounceRef.current);
      rangeDaysDebounceRef.current = null;
    }
  }, [datePickerOpen]);

  useEffect(() => {
    let mounted = true;
    const run = async () => {
      const formId = loanTypeKeyFromCreateRoute(route.params);
      if (!accessToken || !refreshToken) return;
      setLoadingFormConfig(true);
      try {
        const result = await getLoanFormConfigWithRefresh({ accessToken, refreshToken }, formId);
        if (!mounted) return;
        dispatch(
          setAuthTokens({
            accessToken: result.session.accessToken,
            refreshToken: result.session.refreshToken,
          }),
        );
        const config = result.config;

        if (!mounted) return;
        const sections = coerceFormSections(config);
        setFormSections(sections);
        setConditionalRules(coerceConditionalRules(config));
        setFormSubmitSpec(parseFormSubmitSpecFromApiConfig(config));
        const payload =
          (config as { data?: unknown } | null | undefined)?.data != null
            ? ((config as { data: unknown }).data ?? {})
            : (config ?? {});
        const nextSubmitLabel = String((payload as { submit_label?: unknown }).submit_label ?? '').trim();
        setSubmitLabel(nextSubmitLabel || 'Save agreement');
        const vm = (payload as { validation_messages?: Record<string, unknown> }).validation_messages ?? {};
        const requiredMessage = String(vm.required ?? '').trim();
        setRequiredValidationMessage(requiredMessage || 'This field is required');
        const rangeMessage = String(vm.invalid_date_range ?? '').trim();
        setInvalidDateRangeMessage(rangeMessage || 'End date must be after start date');
        if (sections.length === 0) {
          showErrorToast('No active form config found for selected loan type');
        }
      } catch (e) {
        if (mounted) {
          setFormSections([]);
          setConditionalRules([]);
          setFormSubmitSpec(null);
          setSubmitLabel('Save agreement');
          setRequiredValidationMessage('This field is required');
          setInvalidDateRangeMessage('End date must be after start date');
          showErrorToast(e instanceof Error ? e.message : 'Unable to load form config');
        }
      } finally {
        if (mounted) setLoadingFormConfig(false);
      }
    };
    void run();
    return () => {
      mounted = false;
    };
  }, [route.params?.loanTypeFormKey, route.params?.agreementModel, accessToken, refreshToken, dispatch, showErrorToast]);

  useEffect(() => {
    if (formSections.length === 0) return;
    setValues(prev => {
      const next = { ...prev };
      for (const section of formSections) {
        for (const field of section.fields) {
          if (next[field.key] === undefined || next[field.key] === null || next[field.key] === '') {
            if (field.default !== undefined) next[field.key] = field.default;
          }
        }
      }
      return next;
    });
  }, [formSections]);

  const selectedLoanMeta = useMemo(
    () => agreementModelMeta(normalizeAgreementModel(String(values.agreement_model))),
    [values.agreement_model],
  );

  const loanTypeBannerChrome = useMemo(
    () => resolveAgreementCardColors(selectedLoanMeta, isDark),
    [selectedLoanMeta, isDark],
  );

  useEffect(() => {
    let mounted = true;
    const run = async () => {
      if (!borrowerPickerOpen || !accessToken || !refreshToken) return;
      setLoadingBorrowers(true);
      setBorrowerSearchPage(1);
      setBorrowerHasMore(false);
      try {
        const result = await searchBorrowersWithRefresh(
          { accessToken, refreshToken },
          { search: debouncedBorrowerQuery, page: 1 },
        );
        if (!mounted) return;
        dispatch(
          setAuthTokens({
            accessToken: result.session.accessToken,
            refreshToken: result.session.refreshToken,
          }),
        );
        setBorrowerOptions(result.borrowers);
        setBorrowerHasMore(result.borrowers.length >= BORROWER_SEARCH_PAGE_SIZE);
      } catch (e) {
        if (!mounted) return;
        setBorrowerOptions([]);
        setBorrowerHasMore(false);
        showErrorToast(e instanceof Error ? e.message : 'Unable to load borrowers');
      } finally {
        if (mounted) setLoadingBorrowers(false);
      }
    };
    void run();
    return () => {
      mounted = false;
    };
  }, [borrowerPickerOpen, debouncedBorrowerQuery, accessToken, refreshToken, dispatch, showErrorToast]);

  const loadMoreBorrowers = useCallback(async () => {
    if (!borrowerPickerOpen || !borrowerHasMore || loadingBorrowers || loadingMoreBorrowers) return;
    if (!accessToken || !refreshToken) return;
    const nextPage = borrowerSearchPage + 1;
    setLoadingMoreBorrowers(true);
    try {
      const result = await searchBorrowersWithRefresh(
        { accessToken, refreshToken },
        { search: debouncedBorrowerQuery, page: nextPage },
      );
      dispatch(
        setAuthTokens({
          accessToken: result.session.accessToken,
          refreshToken: result.session.refreshToken,
        }),
      );
      setBorrowerOptions(prev => mergeBorrowerOptionsById(prev, result.borrowers));
      setBorrowerSearchPage(nextPage);
      setBorrowerHasMore(result.borrowers.length >= BORROWER_SEARCH_PAGE_SIZE);
    } catch (e) {
      showErrorToast(e instanceof Error ? e.message : 'Unable to load more borrowers');
    } finally {
      setLoadingMoreBorrowers(false);
    }
  }, [
    borrowerPickerOpen,
    borrowerHasMore,
    borrowerSearchPage,
    debouncedBorrowerQuery,
    accessToken,
    refreshToken,
    dispatch,
    loadingBorrowers,
    loadingMoreBorrowers,
    showErrorToast,
  ]);

  const borrowerPopulateKeys = useMemo(() => computeBorrowerPopulateKeys(formSections), [formSections]);

  const selectedBorrower = useMemo(() => {
    const fromList = borrowerOptions.find(b => b.id === values.borrower_id);
    if (fromList) return fromList;
    const fallbackName = String(values.borrower_name || '').trim();
    if (!fallbackName) return null;
    return {
      id: String(values.borrower_id || ''),
      name: fallbackName,
      phone: String(values.borrower_phone || '').trim() || null,
      email: String(values.borrower_email || '').trim() || null,
    } as BorrowerOption;
  }, [borrowerOptions, values.borrower_email, values.borrower_id, values.borrower_name, values.borrower_phone]);

  const uploadCollateralFromAsset = async (
    valueKey: string,
    asset: { uri?: string; type?: string; fileName?: string | null },
    opts?: { append?: boolean },
  ) => {
    if (!asset.uri || !accessToken || !refreshToken) {
      if (!accessToken || !refreshToken) showErrorToast('Please sign in again to upload');
      return;
    }
    beginCollateralUpload();
    try {
      const result = await uploadCollateralImageWithRefresh(
        { accessToken, refreshToken },
        asset.uri,
        asset.type || 'image/jpeg',
        asset.fileName,
      );
      if (result.session.accessToken !== accessToken || result.session.refreshToken !== refreshToken) {
        dispatch(
          setAuthTokens({
            accessToken: result.session.accessToken,
            refreshToken: result.session.refreshToken,
          }),
        );
      }
      const append = Boolean(opts?.append);
      setValues(s => {
        const prev = append ? parseMediaUrlList(s[valueKey]) : [];
        const next = append ? [...prev, result.publicUrl] : [result.publicUrl];
        return { ...s, [valueKey]: serializeMediaUrlList(next) };
      });
      showSuccessToast(append ? 'File added' : 'Uploaded');
    } catch (e) {
      showErrorToast(e instanceof Error ? e.message : 'Upload failed');
    } finally {
      endCollateralUpload();
    }
  };

  const uploadConsentAttachmentFromUri = async (
    fileUri: string,
    mimeType: string,
    fileName?: string | null,
  ) => {
    if (!fileUri || !accessToken || !refreshToken) {
      if (!accessToken || !refreshToken) showErrorToast('Please sign in again to upload');
      return;
    }
    setConsentAttachmentUploading(true);
    try {
      const result = await uploadCollateralImageWithRefresh(
        { accessToken, refreshToken },
        fileUri,
        mimeType || 'application/octet-stream',
        fileName,
      );
      if (result.session.accessToken !== accessToken || result.session.refreshToken !== refreshToken) {
        dispatch(
          setAuthTokens({
            accessToken: result.session.accessToken,
            refreshToken: result.session.refreshToken,
          }),
        );
      }
      setValues(s => ({ ...s, [BORROWER_CONSENT_ATTACHMENT_KEY]: result.publicUrl }));
      showSuccessToast('Consent file uploaded');
    } catch (e) {
      showErrorToast(e instanceof Error ? e.message : 'Upload failed');
    } finally {
      setConsentAttachmentUploading(false);
    }
  };

  const pickConsentFromGallery = () => {
    launchImageLibrary({ mediaType: 'photo', selectionLimit: 1, quality: 0.8 }, response => {
      if (response.didCancel || response.errorMessage) {
        if (response.errorMessage) showErrorToast(response.errorMessage);
        return;
      }
      const asset = response.assets?.[0];
      if (asset?.uri) {
        void uploadConsentAttachmentFromUri(
          asset.uri,
          asset.type || 'image/jpeg',
          asset.fileName ?? null,
        );
      }
    });
  };

  const pickConsentDocument = async () => {
    try {
      const result = await pick({
        type: [types.images, types.pdf, types.doc, types.docx],
        allowMultiSelection: false,
      });
      const file = result[0];
      if (!file?.uri || file.error) {
        if (file?.error) showErrorToast(file.error);
        return;
      }
      const mime = file.type || 'application/octet-stream';
      void uploadConsentAttachmentFromUri(file.uri, mime, file.name);
    } catch (e) {
      if (isErrorWithCode(e) && e.code === errorCodes.OPERATION_CANCELED) return;
      showErrorToast(e instanceof Error ? e.message : 'Could not open file picker');
    }
  };

  const filteredBorrowers = useMemo(() => borrowerOptions, [borrowerOptions]);

  const visibleField = (field: FieldDef) => {
    let visible = true;
    for (const rule of conditionalRules) {
      if (!evaluateRuleWhen(rule.when, values)) continue;
      for (const action of rule.then) {
        if (action.field !== field.key) continue;
        if (action.action === 'hide') visible = false;
        if (action.action === 'show') visible = true;
      }
    }
    if (field.key === 'custom_frequency_days' && values.repayment_frequency !== 'custom') return false;
    return visible;
  };

  const fieldLabel = (field: FieldDef) => {
    let nextLabel = field.label;
    for (const rule of conditionalRules) {
      if (!evaluateRuleWhen(rule.when, values)) continue;
      for (const action of rule.then) {
        if (action.action === 'set_label' && action.field === field.key && action.value) {
          nextLabel = action.value;
        }
      }
    }
    return nextLabel;
  };

  const validate = () => {
    const needsBorrower = formSections.some(sec => sec.fields.some(f => f.type === 'borrower_select'));
    const consentToggleField =
      formSections
        .flatMap(sec => sec.fields)
        .find(f => f.key === 'require_borrower_consent' && f.type === 'checkbox') ?? null;

    for (const section of formSections) {
      for (const field of section.fields) {
        if (!visibleField(field)) continue;
        if (field.display_only) continue;

        if (field.type === 'date_range') {
          if (field.required) {
            const start = String(values[`${field.key}_start`] ?? '').trim();
            const end = String(values[`${field.key}_end`] ?? '').trim();
            if (!start || !end) return `${fieldLabel(field)}: ${requiredValidationMessage}`;
            const ds = parseYmd(start);
            const de = parseYmd(end);
            if (ds && de && de.getTime() < ds.getTime()) return invalidDateRangeMessage;
          }
          const rangeRuleErr = validateFieldRules(field, values, fieldLabel(field), requiredValidationMessage);
          if (rangeRuleErr) return rangeRuleErr;
          continue;
        }

        if (field.required) {
          if (field.type === 'checkbox') {
            if (!values[field.key]) {
              return `${fieldLabel(field)}: ${field.validation?.message || requiredValidationMessage}`;
            }
          } else if (field.type === 'image_upload') {
            if (parseMediaUrlList(values[field.key]).length === 0) {
              return `${fieldLabel(field)}: ${requiredValidationMessage}`;
            }
          } else {
            const v = values[field.key];
            const isEmpty = v === '' || v === null || v === undefined;
            if (isEmpty) return `${fieldLabel(field)}: ${requiredValidationMessage}`;
          }
        }

        const ruleErr = validateFieldRules(field, values, fieldLabel(field), requiredValidationMessage);
        if (ruleErr) return ruleErr;
      }
    }

    if (needsBorrower && !selectedBorrower) return 'Please select a borrower';
    // Consent attachment is only mandatory when form config explicitly marks consent toggle as required.
    if (consentToggleField?.required && Boolean(values.require_borrower_consent)) {
      const u = String(values[BORROWER_CONSENT_ATTACHMENT_KEY] ?? '').trim();
      if (!u) return 'Upload a consent document or image when digital consent is required';
    }
    return null;
  };

  const onSubmit = async () => {
    const err = validate();
    if (err) {
      showErrorToast(err);
      return;
    }
    if (!accessToken || !refreshToken) {
      showErrorToast('Please sign in again');
      return;
    }

    const spec = mergeFormSubmitSpec(formSubmitSpec);
    if (spec.method !== 'POST') {
      showErrorToast('Only POST submit is supported for this form');
      return;
    }

    setSubmitting(true);
    try {
      if (spec.payload_mode === 'mapped_json') {
        const fieldTypes = buildFieldTypeIndex(formSections);
        const body = buildMappedJsonPayload(values, spec, fieldTypes);
        const nextSession = await postJsonWithRefresh({ accessToken, refreshToken }, body, spec.endpoint);
        dispatch(
          setAuthTokens({
            accessToken: nextSession.accessToken,
            refreshToken: nextSession.refreshToken,
          }),
        );
        showSuccessToast('Submitted successfully');
        navigation.replace('CreateAgreementSuccess', {
          title: 'Agreement created',
          message: 'Your agreement has been submitted successfully.',
        });
      } else {
        const body = buildCreateLoanBodyFromFormSpec(values, spec);
        const nextSession = await createLoanWithRefresh({ accessToken, refreshToken }, body, spec.endpoint);
        dispatch(
          setAuthTokens({
            accessToken: nextSession.accessToken,
            refreshToken: nextSession.refreshToken,
          }),
        );
        showSuccessToast('Agreement saved successfully');
        navigation.replace('CreateAgreementSuccess', {
          title: 'Agreement created',
          message: 'Your agreement has been saved successfully.',
        });
      }
    } catch (e) {
      showErrorToast(
        e instanceof Error ? e.message : spec.payload_mode === 'mapped_json' ? 'Submit failed' : 'Could not create loan',
      );
    } finally {
      setSubmitting(false);
    }
  };

  const openDatePicker = (target: DatePickerContext, currentValue: string, rangeStartYmd?: string) => {
    const parsed = parseYmd(currentValue);
    setDatePickerTarget(target);
    setDatePickerValue(parsed ?? new Date());
    rangeDaysInputFocusedRef.current = false;
    if (
      target.mode === 'range' &&
      target.part === 'end' &&
      target.calculateDays &&
      String(rangeStartYmd ?? '').trim()
    ) {
      const start = String(rangeStartYmd).trim();
      const endYmd = parsed ? formatYmd(parsed) : '';
      const unit = target.calculateYMD ?? 'Days';
      if (parsed && endYmd) {
        const diff = durationFromStartToEnd(start, endYmd, unit);
        setRangeDaysFromStart(diff != null && diff >= 0 ? String(diff) : '');
      } else {
        setRangeDaysFromStart('');
      }
    } else {
      setRangeDaysFromStart('');
    }
    setDatePickerOpen(true);
  };

  useEffect(() => {
    if (!datePickerOpen || !datePickerTarget) return;
    if (datePickerTarget.mode !== 'range' || datePickerTarget.part !== 'end' || !datePickerTarget.calculateDays) {
      return;
    }
    if (rangeDaysInputFocusedRef.current) return;
    const startYmd = String(values[`${datePickerTarget.fieldKey}_start`] ?? '').trim();
    if (!startYmd) return;
    const unit = datePickerTarget.calculateYMD ?? 'Days';
    const diff = durationFromStartToEnd(startYmd, formatYmd(datePickerValue), unit);
    if (diff != null && diff >= 0) {
      setRangeDaysFromStart(String(diff));
    }
  }, [datePickerOpen, datePickerTarget, datePickerValue, values]);

  const applyPickedDate = () => {
    if (!datePickerTarget) return;
    let picked: Date = datePickerValue;
    if (
      datePickerTarget.mode === 'range' &&
      datePickerTarget.part === 'end' &&
      datePickerTarget.calculateDays
    ) {
      const startYmd = String(values[`${datePickerTarget.fieldKey}_start`] ?? '').trim();
      const trimmed = rangeDaysFromStart.trim();
      const unit = datePickerTarget.calculateYMD ?? 'Days';
      if (startYmd && trimmed) {
        const n = Number.parseInt(trimmed, 10);
        if (Number.isFinite(n) && n >= 0) {
          const fromDur = endDateAfterDuration(startYmd, n, unit);
          if (fromDur) picked = fromDur;
        }
      }
    }
    const next = formatYmd(picked);
    if (datePickerTarget.mode === 'single') {
      setValues(s => ({ ...s, [datePickerTarget.fieldKey]: next }));
    } else {
      const key = `${datePickerTarget.fieldKey}_${datePickerTarget.part}`;
      setValues(s => ({ ...s, [key]: next }));
    }
    setDatePickerOpen(false);
    setDatePickerTarget(null);
  };

  const renderField = (field: FieldDef) => {
    if (!visibleField(field)) return null;
    const value = values[field.key];
    const label = fieldLabel(field);

    if (field.type === 'borrower_select') {
      return (
        <View key={field.key} style={styles.fieldWrap}>
          <Text style={styles.fieldLabel}>{label}</Text>
          <Pressable style={styles.dropdownField} onPress={() => setBorrowerPickerOpen(true)}>
            <View style={styles.fieldLeft}>
              <Ionicons name="search-outline" size={16} color={colors.mutedText} />
              <Text style={styles.fieldValue} numberOfLines={1}>
                {selectedBorrower
                  ? `${selectedBorrower.name}${selectedBorrower.phone ? ` · +91 ${selectedBorrower.phone}` : ''}`
                  : field.placeholder || 'Search borrower'}
              </Text>
            </View>
            <Ionicons name="chevron-down" size={16} color={colors.mutedText} />
          </Pressable>
          {selectedBorrower ? (
            <View style={styles.borrowerPreview}>
              <Text style={styles.previewTitle}>{selectedBorrower.name}</Text>
              <Text style={styles.previewMeta}>
                {selectedBorrower.phone ? `+91 ${selectedBorrower.phone}` : 'Phone not available'}
              </Text>
              <Text style={styles.previewMeta}>{selectedBorrower.email || 'Email not available'}</Text>
            </View>
          ) : null}
        </View>
      );
    }

    if (field.type === 'select' || field.type === 'radio') {
      return (
        <View key={field.key} style={styles.fieldWrap}>
          <Text style={styles.fieldLabel}>{label}</Text>
          <View style={styles.optionRow}>
            {(field.options ?? []).map(opt => (
              <FilterChip
                key={opt.value}
                text={opt.label}
                active={String(value) === opt.value}
                onPress={() => setValues(s => ({ ...s, [field.key]: opt.value }))}
              />
            ))}
          </View>
        </View>
      );
    }

    if (field.type === 'image_upload') {
      const urls = parseMediaUrlList(values[field.key]);
      const multiple = Boolean(field.multiple);
      const picker = field.upload_picker ?? 'gallery';
      const showGallery = picker === 'gallery' || picker === 'both';
      const showDocs = picker === 'documents' || picker === 'both';

      const openGallery = () => {
        launchImageLibrary(
          { mediaType: 'photo', selectionLimit: multiple ? 24 : 1, quality: 0.8 },
          response => {
            if (response.didCancel || response.errorMessage) {
              if (response.errorMessage) showErrorToast(response.errorMessage);
              return;
            }
            const assets = response.assets ?? [];
            void (async () => {
              for (const asset of assets) {
                if (asset?.uri) {
                  await uploadCollateralFromAsset(field.key, asset, { append: multiple });
                }
              }
            })();
          },
        );
      };

      const openDocuments = async () => {
        try {
          const result = await pick({
            type: [types.images, types.pdf, types.doc, types.docx],
            allowMultiSelection: multiple,
          });
          for (const file of result) {
            if (file?.error) {
              showErrorToast(String(file.error));
              continue;
            }
            if (!file?.uri) continue;
            const mime = file.type || 'application/octet-stream';
            await uploadCollateralFromAsset(
              field.key,
              { uri: file.uri, type: mime, fileName: file.name },
              { append: multiple },
            );
          }
        } catch (e) {
          if (isErrorWithCode(e) && e.code === errorCodes.OPERATION_CANCELED) return;
          showErrorToast(e instanceof Error ? e.message : 'Could not open file picker');
        }
      };

      const removeUrl = (u: string) => {
        setValues(s => {
          const next = parseMediaUrlList(s[field.key]).filter(x => x !== u);
          return { ...s, [field.key]: serializeMediaUrlList(next) };
        });
      };

      const hint =
        field.placeholder ||
        (showGallery && showDocs
          ? 'Photos from gallery and/or documents (PDF, Word, images).'
          : showDocs
            ? 'PDF, Word, or images from files.'
            : 'Optional — from your gallery');

      return (
        <View key={field.key} style={styles.fieldWrap}>
          <Text style={styles.fieldLabel}>{label}</Text>
          <Text style={styles.fieldHint}>{hint}</Text>
          {urls.length > 0 ? (
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.collateralThumbRow}
            >
              {urls.map(u => (
                <View key={u} style={styles.collateralTileWrap}>
                  {isLikelyImagePublicUrl(u) ? (
                    <Pressable
                      onPress={() => openDocumentPreview(u, label)}
                      style={({ pressed }) => [pressed && { opacity: 0.92 }]}
                      accessibilityRole="button"
                      accessibilityLabel="View attachment"
                    >
                      <Image source={{ uri: u }} style={styles.collateralTileImg} resizeMode="cover" />
                    </Pressable>
                  ) : (
                    <Pressable
                      onPress={() => openDocumentPreview(u, label)}
                      style={({ pressed }) => [styles.collateralDocTile, pressed && { opacity: 0.92 }]}
                      accessibilityRole="button"
                      accessibilityLabel="View document"
                    >
                      <Ionicons name="document-text-outline" size={34} color={colors.primary} />
                      <Text style={styles.collateralDocTileCap} numberOfLines={2}>
                        Document
                      </Text>
                    </Pressable>
                  )}
                  <Pressable
                    onPress={() => removeUrl(u)}
                    style={styles.collateralTileRemove}
                    hitSlop={6}
                    accessibilityRole="button"
                    accessibilityLabel="Remove attachment"
                  >
                    <Ionicons name="close-circle" size={22} color={colors.danger} />
                  </Pressable>
                </View>
              ))}
            </ScrollView>
          ) : null}
          <View style={styles.collateralAddRow}>
            {showGallery ? (
              <Pressable
                style={[styles.collateralAddBtn, styles.collateralAddBtnLeft]}
                disabled={collateralUploading}
                onPress={openGallery}
              >
                {collateralUploading ? (
                  <ActivityIndicator color={colors.primary} size="small" />
                ) : (
                  <>
                    <Ionicons name="images-outline" size={20} color={colors.primary} />
                    <Text style={styles.collateralAddBtnText}>{multiple ? 'Add photos' : 'Photos'}</Text>
                  </>
                )}
              </Pressable>
            ) : null}
            {showDocs ? (
              <Pressable
                style={[
                  styles.collateralAddBtn,
                  showGallery ? styles.collateralAddBtnRight : styles.collateralAddBtnLeft,
                ]}
                disabled={collateralUploading}
                onPress={() => void openDocuments()}
              >
                {collateralUploading ? (
                  <ActivityIndicator color={colors.primary} size="small" />
                ) : (
                  <>
                    <Ionicons name="document-attach-outline" size={20} color={colors.primary} />
                    <Text style={styles.collateralAddBtnText}>{multiple ? 'Add files' : 'Files'}</Text>
                  </>
                )}
              </Pressable>
            ) : null}
            {multiple && urls.length > 0 ? (
              <Pressable
                style={styles.collateralClearAll}
                disabled={collateralUploading}
                onPress={() => setValues(s => ({ ...s, [field.key]: '' }))}
              >
                <Text style={styles.collateralClearAllText}>Clear all</Text>
              </Pressable>
            ) : null}
          </View>
          {urls.length === 0 && !showGallery && !showDocs ? (
            <Text style={styles.fieldHint}>No upload source configured.</Text>
          ) : null}
        </View>
      );
    }

    if (field.type === 'checkbox') {
      const isConsentToggle = field.key === 'require_borrower_consent';
      const consentOn = Boolean(value);
      const attachmentUrl = String(values[BORROWER_CONSENT_ATTACHMENT_KEY] ?? '').trim();
      const showImagePreview = attachmentUrl && isLikelyImagePublicUrl(attachmentUrl);
      const busy = consentAttachmentUploading;

      return (
        <View key={field.key}>
          <View style={[styles.fieldWrap, styles.checkboxRow]}>
            <View style={{ flex: 1 }}>
              <Text style={styles.fieldLabel}>{label}</Text>
              {field.placeholder ? <Text style={styles.fieldHint}>{field.placeholder}</Text> : null}
              {isConsentToggle && !field.placeholder ? (
                <Text style={styles.fieldHint}>When enabled, attach a signed consent, ID scan, or PDF.</Text>
              ) : null}
            </View>
            <Switch
              value={consentOn}
              onValueChange={v =>
                setValues(s => ({
                  ...s,
                  [field.key]: v,
                  ...(!v ? { [BORROWER_CONSENT_ATTACHMENT_KEY]: '' } : {}),
                }))
              }
              trackColor={{ false: colors.border, true: colors.primarySoft }}
              thumbColor={consentOn ? colors.primary : '#9CA3AF'}
            />
          </View>
          {isConsentToggle && consentOn ? (
            <View style={styles.fieldWrap}>
              <Text style={styles.fieldLabel}>Consent or ID document</Text>
              <Text style={styles.fieldHint}>Photo from gallery or a document (PDF, Word)</Text>
              {attachmentUrl ? (
                <View style={styles.imageUploadPreview}>
                  {showImagePreview ? (
                    <Pressable
                      onPress={() => openDocumentPreview(attachmentUrl, 'Consent document')}
                      style={({ pressed }) => [pressed && { opacity: 0.92 }]}
                      accessibilityRole="button"
                      accessibilityLabel="View consent document"
                    >
                      <Image source={{ uri: attachmentUrl }} style={styles.collateralThumb} resizeMode="cover" />
                    </Pressable>
                  ) : (
                    <Pressable
                      onPress={() => openDocumentPreview(attachmentUrl, 'Consent document')}
                      style={({ pressed }) => [styles.consentDocPreview, pressed && { opacity: 0.92 }]}
                      accessibilityRole="button"
                      accessibilityLabel="View consent document"
                    >
                      <Ionicons name="document-text-outline" size={36} color={colors.primary} />
                      <Text style={styles.consentDocPreviewText} numberOfLines={2}>
                        File attached · tap to view
                      </Text>
                    </Pressable>
                  )}
                  <View style={styles.imageUploadActions}>
                    <Pressable
                      style={styles.imageUploadSecondary}
                      disabled={busy}
                      onPress={() => {
                        void pickConsentDocument();
                      }}
                    >
                      {busy ? (
                        <ActivityIndicator color={colors.primary} size="small" />
                      ) : (
                        <Ionicons name="folder-open-outline" size={18} color={colors.primary} />
                      )}
                      <Text style={styles.imageUploadSecondaryText}>{busy ? 'Uploading…' : 'Replace file'}</Text>
                    </Pressable>
                    <Pressable
                      style={styles.imageUploadRemove}
                      disabled={busy}
                      onPress={() => setValues(s => ({ ...s, [BORROWER_CONSENT_ATTACHMENT_KEY]: '' }))}
                    >
                      <Text style={styles.imageUploadRemoveText}>Remove</Text>
                    </Pressable>
                  </View>
                </View>
              ) : (
                <View style={styles.consentPickRow}>
                  <Pressable
                    style={[styles.consentPickBtn, styles.consentPickBtnLeft]}
                    disabled={busy}
                    onPress={pickConsentFromGallery}
                  >
                    {busy ? (
                      <ActivityIndicator color={colors.primary} size="small" />
                    ) : (
                      <>
                        <Ionicons name="images-outline" size={20} color={colors.primary} />
                        <Text style={styles.consentPickBtnText}>Gallery</Text>
                      </>
                    )}
                  </Pressable>
                  <Pressable
                    style={[styles.consentPickBtn, styles.consentPickBtnRight]}
                    disabled={busy}
                    onPress={() => void pickConsentDocument()}
                  >
                    {busy ? (
                      <ActivityIndicator color={colors.primary} size="small" />
                    ) : (
                      <>
                        <Ionicons name="document-attach-outline" size={20} color={colors.primary} />
                        <Text style={styles.consentPickBtnText}>Document</Text>
                      </>
                    )}
                  </Pressable>
                </View>
              )}
            </View>
          ) : null}
        </View>
      );
    }

    if (field.type === 'date_range') {
      return (
        <View key={field.key} style={styles.fieldWrap}>
          <Text style={styles.fieldLabel}>{label}</Text>
          <View style={styles.rowTwo}>
            <Pressable
              style={[styles.dropdownField, styles.halfInput]}
              onPress={() =>
                openDatePicker({ mode: 'range', fieldKey: field.key, part: 'start' }, String(values[`${field.key}_start`] || ''))
              }
            >
              <Text style={[styles.fieldValue, !values[`${field.key}_start`] && styles.fieldHint]} numberOfLines={1}>
                {String(values[`${field.key}_start`] || 'Start date')}
              </Text>
              <Ionicons name="calendar-outline" size={16} color={colors.mutedText} />
            </Pressable>
            <Pressable
              style={[styles.dropdownField, styles.halfInput]}
              onPress={() =>
                openDatePicker(
                  {
                    mode: 'range',
                    fieldKey: field.key,
                    part: 'end',
                    calculateDays: field.calculateDays === true,
                    calculateYMD: field.calculateYMD ?? 'Days',
                  },
                  String(values[`${field.key}_end`] || ''),
                  String(values[`${field.key}_start`] || ''),
                )
              }
            >
              <Text style={[styles.fieldValue, !values[`${field.key}_end`] && styles.fieldHint]} numberOfLines={1}>
                {String(values[`${field.key}_end`] || 'End date')}
              </Text>
              <Ionicons name="calendar-outline" size={16} color={colors.mutedText} />
            </Pressable>
          </View>
        </View>
      );
    }

    if (field.type === 'date') {
      return (
        <View key={field.key} style={styles.fieldWrap}>
          <Text style={styles.fieldLabel}>{label}</Text>
          <Pressable
            style={styles.dropdownField}
            onPress={() => openDatePicker({ mode: 'single', fieldKey: field.key }, String(values[field.key] || ''))}
          >
            <Text style={[styles.fieldValue, !value && styles.fieldHint]} numberOfLines={1}>
              {String(value || field.placeholder || 'Select date')}
            </Text>
            <Ionicons name="calendar-outline" size={16} color={colors.mutedText} />
          </Pressable>
        </View>
      );
    }

    const isNumeric =
      field.type === 'number' || field.type === 'currency' || field.type === 'percentage';
    const suffix = field.type === 'percentage' ? '%' : field.type === 'currency' ? 'INR' : '';
    const multiline = field.type === 'textarea';
    return (
      <View key={field.key} style={styles.fieldWrap}>
        <Text style={styles.fieldLabel}>{label}</Text>
        <View style={styles.inputWrapFancy}>
          <TextInput
            value={String(value ?? '')}
            onChangeText={v => setValues(s => ({ ...s, [field.key]: v }))}
            placeholder={field.placeholder || label}
            placeholderTextColor={colors.mutedText}
            keyboardType={isNumeric ? 'numeric' : 'default'}
            editable={!field.readonly && !field.display_only}
            style={[
              sharedStyles.input,
              styles.inputNoBorder,
              multiline && { minHeight: 88, textAlignVertical: 'top' as const },
              (field.readonly || field.display_only) && { opacity: 0.92 },
            ]}
            multiline={multiline}
          />
          {suffix ? <Text style={styles.suffix}>{suffix}</Text> : null}
        </View>
      </View>
    );
  };

  const noopRefresh = useCallback(async () => {}, []);
  const { refreshing, onRefresh } = usePullToRefresh(noopRefresh);

  return (
    <SafeAreaView style={sharedStyles.screen} edges={['bottom', 'left', 'right']}>
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        keyboardVerticalOffset={Platform.OS === 'ios' ? 0 : 0}
      >
        <RefreshableScrollView
          style={sharedStyles.screen}
          contentContainerStyle={[sharedStyles.listContent, styles.content]}
          refreshControl={buildAppRefreshControl({ colors, refreshing, onRefresh })}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
        >
        <View
          style={[
            styles.loanTypeBanner,
            { backgroundColor: loanTypeBannerChrome.leftBg },
            Platform.select({
              ios: {
                shadowColor: '#1e1b4b',
                shadowOffset: { width: 0, height: 8 },
                shadowOpacity: 0.1,
                shadowRadius: 16,
              },
              android: { elevation: 4 },
              default: {},
            }),
          ]}
        >
          <View style={styles.loanTypeBannerLeft}>
            <Text style={styles.loanTypeKicker}>Loan structure</Text>
            <Text style={styles.loanTypeTitle} numberOfLines={2}>
              {selectedLoanMeta.title}
            </Text>
            <Text style={styles.loanTypeSub} numberOfLines={3}>
              {selectedLoanMeta.subtitle}
            </Text>
            <Pressable
              onPress={() => navigation.goBack()}
              style={styles.loanTypeChange}
              hitSlop={8}
            >
              <Ionicons name="swap-horizontal-outline" size={17} color={colors.primary} />
              <Text style={styles.loanTypeChangeText}>Change type</Text>
            </Pressable>
          </View>
          <View style={[styles.loanTypeBannerRight, { backgroundColor: loanTypeBannerChrome.rightBg }]}>
            <Ionicons
              name={selectedLoanMeta.icon}
              size={52}
              color={colors.text}
              style={styles.loanTypeBannerIcon}
            />
          </View>
        </View>

        {loadingFormConfig ? (
          [0, 1, 2].map(i => (
            <View key={`form-skeleton-${i}`} style={styles.sectionCard}>
              <View style={styles.sectionHead}>
                <SkeletonBlock style={{ width: 28, height: 28, borderRadius: 8 }} />
                <SkeletonBlock style={{ width: 140, height: 14 }} />
              </View>
              <SkeletonBlock style={{ width: '100%', height: 44 }} />
              <SkeletonBlock style={{ width: '100%', height: 44 }} />
              <SkeletonBlock style={{ width: '78%', height: 44 }} />
            </View>
          ))
        ) : null}

        {!loadingFormConfig && formSections.length === 0 ? (
          <View style={styles.sectionCard}>
            <Text style={styles.sectionTitle}>No form available</Text>
            <Text style={styles.fieldHint}>
              Please configure an active form in `form_configs` for this loan type.
            </Text>
          </View>
        ) : null}

        {formSections.map(section => (
          <View key={section.id} style={styles.sectionCard}>
            <View style={styles.sectionHead}>
              <View style={styles.sectionIcon}>
                <Ionicons name={section.icon} size={16} color={colors.primary} />
              </View>
              <Text style={styles.sectionTitle}>{section.title}</Text>
            </View>
            {section.fields.map(renderField)}
          </View>
        ))}
        <Pressable
          style={[sharedStyles.primaryButton, submitting && { opacity: 0.72 }]}
          disabled={submitting}
          onPress={() => void onSubmit()}
        >
          {submitting ? (
            <ActivityIndicator color={colors.white} />
          ) : (
            <Text style={sharedStyles.primaryButtonText}>{submitLabel}</Text>
          )}
        </Pressable>
        </RefreshableScrollView>
      </KeyboardAvoidingView>

      <Modal visible={borrowerPickerOpen} animationType="slide" transparent onRequestClose={() => setBorrowerPickerOpen(false)}>
        <KeyboardAvoidingView
          style={{ flex: 1 }}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          keyboardVerticalOffset={Platform.OS === 'ios' ? 12 : 0}
        >
        <View style={styles.modalRoot}>
          <Pressable style={styles.modalBackdrop} onPress={() => setBorrowerPickerOpen(false)} />
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>Select borrower</Text>
            <TextInput
              value={borrowerQuery}
              onChangeText={setBorrowerQuery}
              placeholder="Search by name, mobile or email"
              placeholderTextColor={colors.mutedText}
              style={sharedStyles.input}
            />
            <FlatList
              style={{ maxHeight: 360 }}
              data={filteredBorrowers}
              keyExtractor={b => b.id}
              keyboardShouldPersistTaps="handled"
              onEndReachedThreshold={0.4}
              onEndReached={() => void loadMoreBorrowers()}
              ListHeaderComponent={
                loadingBorrowers ? (
                  <View style={styles.borrowerLoadingWrap}>
                    <ActivityIndicator color={colors.primary} />
                    <Text style={styles.borrowerLoadingText}>Searching borrowers...</Text>
                  </View>
                ) : null
              }
              ListFooterComponent={
                loadingMoreBorrowers ? (
                  <View style={styles.borrowerLoadingWrap}>
                    <ActivityIndicator color={colors.primary} />
                  </View>
                ) : null
              }
              ListEmptyComponent={
                !loadingBorrowers && !loadingMoreBorrowers && filteredBorrowers.length === 0 ? (
                  <Text style={styles.borrowerEmptyText}>No borrower found. Try different keyword.</Text>
                ) : null
              }
              renderItem={({ item: b }) => (
                <Pressable
                  style={styles.borrowerRow}
                  onPress={() => {
                    const map = borrowerPopulateKeys;
                    setValues(s => {
                      const next: Record<string, string | number | boolean> = { ...s, borrower_id: b.id };
                      if (map.name) next[map.name] = b.name;
                      if (map.phone) next[map.phone] = b.phone ?? '';
                      if (map.email) next[map.email] = b.email ?? '';
                      next.borrower_name = b.name;
                      next.borrower_phone = b.phone ?? '';
                      next.borrower_email = b.email ?? '';
                      return next;
                    });
                    setBorrowerPickerOpen(false);
                    setBorrowerQuery('');
                  }}
                >
                  <Text style={styles.borrowerName}>{b.name}</Text>
                  <Text style={styles.borrowerMeta}>{b.phone ? `+91 ${b.phone}` : 'Phone unavailable'}</Text>
                  <Text style={styles.borrowerMeta}>{b.email || 'Email unavailable'}</Text>
                </Pressable>
              )}
            />
          </View>
        </View>
        </KeyboardAvoidingView>
      </Modal>

      <Modal visible={datePickerOpen} animationType="slide" transparent onRequestClose={() => setDatePickerOpen(false)}>
        <KeyboardAvoidingView
          style={{ flex: 1 }}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          keyboardVerticalOffset={Platform.OS === 'ios' ? 40 : 0}
        >
        <View style={styles.modalRoot}>
          <Pressable style={styles.modalBackdrop} onPress={() => setDatePickerOpen(false)} />
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>Pick date</Text>
            {datePickerTarget?.mode === 'range' &&
            datePickerTarget.part === 'end' &&
            datePickerTarget.calculateDays ? (
              <View style={styles.dateRangeDaysBlock}>
                <Text style={styles.dateRangeDaysLabel}>
                  {rangeDurationLabels(datePickerTarget.calculateYMD ?? 'Days').title}
                </Text>
                <Text style={styles.dateRangeDaysHint}>
                  {rangeDurationLabels(datePickerTarget.calculateYMD ?? 'Days').hint} You can still fine-tune with
                  the controls below.
                </Text>
                <View style={styles.dateRangeDaysInputRow}>
                  <TextInput
                    value={rangeDaysFromStart}
                    onChangeText={t => {
                      const next = t.replace(/[^\d]/g, '');
                      setRangeDaysFromStart(next);
                      scheduleAutoApplyRangeDays(next);
                    }}
                    onFocus={() => {
                      rangeDaysInputFocusedRef.current = true;
                    }}
                    onBlur={() => {
                      rangeDaysInputFocusedRef.current = false;
                      const startYmd = String(values[`${datePickerTarget.fieldKey}_start`] ?? '').trim();
                      const unit = datePickerTarget.calculateYMD ?? 'Days';
                      if (startYmd) {
                        applyRangeEndFromDurationInput(rangeDaysFromStartRef.current, startYmd, unit);
                      }
                    }}
                    placeholder={rangeDurationLabels(datePickerTarget.calculateYMD ?? 'Days').placeholder}
                    placeholderTextColor={colors.mutedText}
                    keyboardType="number-pad"
                    style={styles.dateRangeDaysInput}
                  />
                  <Pressable
                    style={({ pressed }) => [styles.dateRangeDaysCalcBtn, pressed && { opacity: 0.9 }]}
                    onPress={calculateEndDateFromDuration}
                  >
                    <Text style={styles.dateRangeDaysCalcBtnText}>Calculate</Text>
                  </Pressable>
                </View>
                {String(values[`${datePickerTarget.fieldKey}_start`] ?? '').trim() ? (
                  <Text style={styles.dateRangeDaysStart}>
                    Start: {String(values[`${datePickerTarget.fieldKey}_start`] ?? '').trim()}
                  </Text>
                ) : (
                  <Text style={styles.dateRangeDaysWarn}>
                    Select a start date first to use this duration.
                  </Text>
                )}
              </View>
            ) : null}
            <View style={styles.datePickerGrid}>
              <View style={styles.datePickerCol}>
                <Text style={styles.datePickerLabel}>Day</Text>
                <View style={styles.datePickerControl}>
                  <Pressable
                    style={styles.datePickerBtn}
                    onPress={() =>
                      onDateWheelChange(prev =>
                        safeDate(prev.getFullYear(), prev.getMonth(), prev.getDate() - 1),
                      )
                    }
                  >
                    <Ionicons name="remove" size={16} color={colors.text} />
                  </Pressable>
                  <Text style={styles.datePickerValue}>{datePickerValue.getDate()}</Text>
                  <Pressable
                    style={styles.datePickerBtn}
                    onPress={() =>
                      onDateWheelChange(prev =>
                        safeDate(prev.getFullYear(), prev.getMonth(), prev.getDate() + 1),
                      )
                    }
                  >
                    <Ionicons name="add" size={16} color={colors.text} />
                  </Pressable>
                </View>
              </View>
              <View style={styles.datePickerCol}>
                <Text style={styles.datePickerLabel}>Month</Text>
                <View style={styles.datePickerControl}>
                  <Pressable
                    style={styles.datePickerBtn}
                    onPress={() =>
                      onDateWheelChange(prev =>
                        safeDate(prev.getFullYear(), Math.max(0, prev.getMonth() - 1), prev.getDate()),
                      )
                    }
                  >
                    <Ionicons name="remove" size={16} color={colors.text} />
                  </Pressable>
                  <Text style={styles.datePickerValue}>{datePickerValue.getMonth() + 1}</Text>
                  <Pressable
                    style={styles.datePickerBtn}
                    onPress={() =>
                      onDateWheelChange(prev =>
                        safeDate(prev.getFullYear(), Math.min(11, prev.getMonth() + 1), prev.getDate()),
                      )
                    }
                  >
                    <Ionicons name="add" size={16} color={colors.text} />
                  </Pressable>
                </View>
              </View>
              <View style={styles.datePickerCol}>
                <Text style={styles.datePickerLabel}>Year</Text>
                <View style={styles.datePickerControl}>
                  <Pressable
                    style={styles.datePickerBtn}
                    onPress={() =>
                      onDateWheelChange(prev =>
                        safeDate(Math.max(2000, prev.getFullYear() - 1), prev.getMonth(), prev.getDate()),
                      )
                    }
                  >
                    <Ionicons name="remove" size={16} color={colors.text} />
                  </Pressable>
                  <Text style={styles.datePickerValue}>{datePickerValue.getFullYear()}</Text>
                  <Pressable
                    style={styles.datePickerBtn}
                    onPress={() =>
                      onDateWheelChange(prev =>
                        safeDate(Math.min(2100, prev.getFullYear() + 1), prev.getMonth(), prev.getDate()),
                      )
                    }
                  >
                    <Ionicons name="add" size={16} color={colors.text} />
                  </Pressable>
                </View>
              </View>
            </View>
            <View style={styles.datePickerActions}>
              <Pressable style={styles.dateActionGhost} onPress={() => setDatePickerOpen(false)}>
                <Text style={styles.dateActionGhostText}>Cancel</Text>
              </Pressable>
              <Pressable style={styles.dateActionPrimary} onPress={applyPickedDate}>
                <Text style={styles.dateActionPrimaryText}>Apply</Text>
              </Pressable>
            </View>
          </View>
        </View>
        </KeyboardAvoidingView>
      </Modal>

      <InAppProofViewer
        visible={docViewer != null}
        urls={docViewer?.urls ?? []}
        initialIndex={0}
        title={docViewer?.title ?? 'Document'}
        onClose={() => setDocViewer(null)}
      />
    </SafeAreaView>
  );
}

function makeCreateAgreementStyles(colors: AppColors) {
  return StyleSheet.create({
  content: { paddingTop: 10 },
  loanTypeBanner: {
    borderRadius: 20,
    flexDirection: 'row',
    overflow: 'hidden',
    marginBottom: 4,
    minHeight: 132,
  },
  loanTypeBannerLeft: {
    flex: 1,
    paddingVertical: 14,
    paddingHorizontal: 14,
    justifyContent: 'center',
    gap: 4,
  },
  loanTypeKicker: {
    fontSize: 10,
    fontWeight: '800',
    color: colors.mutedText,
    letterSpacing: 0.55,
    textTransform: 'uppercase',
  },
  loanTypeTitle: { fontSize: 15, fontWeight: '800', color: colors.text, lineHeight: 20 },
  loanTypeSub: { fontSize: 12, color: colors.mutedText, lineHeight: 17, marginTop: 2 },
  loanTypeChange: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    alignSelf: 'flex-start',
    marginTop: 10,
  },
  loanTypeChangeText: { fontSize: 13, fontWeight: '700', color: colors.primary },
  loanTypeBannerRight: {
    width: '32%',
    minWidth: 100,
    alignItems: 'center',
    justifyContent: 'center',
  },
  loanTypeBannerIcon: { opacity: 0.18 },
  heroCard: {
    borderWidth: 1,
    borderColor: colors.primaryBorder,
    borderRadius: 16,
    backgroundColor: colors.white,
    padding: 14,
  },
  heroTitle: { fontSize: 20, fontWeight: '800', color: colors.text },
  heroSub: { marginTop: 6, fontSize: 13, color: colors.mutedText, lineHeight: 18 },
  sectionCard: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 16,
    backgroundColor: colors.white,
    padding: 12,
    gap: 8,
  },
  sectionHead: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 4 },
  sectionIcon: {
    width: 28,
    height: 28,
    borderRadius: 8,
    backgroundColor: colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sectionTitle: { fontSize: 15, fontWeight: '800', color: colors.text },
  fieldWrap: { gap: 5 },
  fieldLabel: { color: colors.mutedText, fontSize: 12, fontWeight: '700' },
  fieldHint: { color: colors.mutedText, fontSize: 11 },
  dropdownField: {
    borderWidth: 1,
    borderColor: colors.primaryBorder,
    borderRadius: 12,
    backgroundColor: '#F8FAFF',
    minHeight: 48,
    paddingHorizontal: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  fieldLeft: { flexDirection: 'row', alignItems: 'center', gap: 8, flex: 1, minWidth: 0 },
  fieldValue: { color: colors.text, fontSize: 14, flex: 1 },
  borrowerPreview: {
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.primaryBorder,
    backgroundColor: colors.primarySoft,
    padding: 10,
  },
  previewTitle: { color: colors.text, fontWeight: '700', fontSize: 14 },
  previewMeta: { color: colors.mutedText, fontSize: 12, marginTop: 2 },
  optionRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  inputWrapFancy: {
    borderWidth: 1,
    borderColor: colors.primaryBorder,
    borderRadius: 12,
    backgroundColor: '#F8FAFF',
    paddingRight: 10,
    flexDirection: 'row',
    alignItems: 'center',
  },
  inputNoBorder: { borderWidth: 0, backgroundColor: 'transparent', flex: 1 },
  suffix: { color: colors.mutedText, fontSize: 12, fontWeight: '700' },
  checkboxRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  rowTwo: { flexDirection: 'row', gap: 8 },
  halfInput: { flex: 1 },
  modalRoot: { flex: 1, justifyContent: 'flex-end' },
  modalBackdrop: { ...StyleSheet.absoluteFill, backgroundColor: 'rgba(15,23,42,0.35)' },
  modalCard: {
    backgroundColor: colors.white,
    borderTopLeftRadius: 18,
    borderTopRightRadius: 18,
    padding: 14,
  },
  modalTitle: { fontSize: 17, fontWeight: '800', color: colors.text, marginBottom: 10 },
  dateRangeDaysBlock: { marginBottom: 14, gap: 6 },
  dateRangeDaysLabel: { fontSize: 12, fontWeight: '800', color: colors.text },
  dateRangeDaysHint: { fontSize: 11, color: colors.mutedText, lineHeight: 16 },
  dateRangeDaysInputRow: {
    marginTop: 4,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  dateRangeDaysInput: {
    flex: 1,
    minWidth: 0,
    borderWidth: 1,
    borderColor: colors.primaryBorder,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 15,
    fontWeight: '700',
    color: colors.text,
    backgroundColor: '#F8FAFF',
  },
  dateRangeDaysCalcBtn: {
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderRadius: 12,
    backgroundColor: colors.primary,
    justifyContent: 'center',
  },
  dateRangeDaysCalcBtnText: { fontSize: 13, fontWeight: '800', color: colors.white },
  dateRangeDaysStart: { fontSize: 11, color: colors.mutedText, fontWeight: '600' },
  dateRangeDaysWarn: { fontSize: 11, color: colors.warningText, fontWeight: '600' },
  datePickerGrid: { flexDirection: 'row', gap: 10, marginBottom: 12 },
  datePickerCol: { flex: 1, gap: 6 },
  datePickerLabel: { fontSize: 11, fontWeight: '700', color: colors.mutedText, textAlign: 'center' },
  datePickerControl: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 12,
    paddingVertical: 6,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#F8FAFF',
  },
  datePickerBtn: { width: 30, height: 30, alignItems: 'center', justifyContent: 'center' },
  datePickerValue: { fontSize: 15, fontWeight: '700', color: colors.text },
  datePickerActions: { flexDirection: 'row', gap: 8 },
  dateActionGhost: {
    flex: 1,
    minHeight: 42,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dateActionGhostText: { color: colors.text, fontSize: 14, fontWeight: '700' },
  dateActionPrimary: {
    flex: 1,
    minHeight: 42,
    borderRadius: 12,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dateActionPrimaryText: { color: colors.white, fontSize: 14, fontWeight: '700' },
  borrowerRow: {
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  borrowerName: { fontSize: 14, fontWeight: '700', color: colors.text },
  borrowerMeta: { fontSize: 12, color: colors.mutedText, marginTop: 2 },
  borrowerLoadingWrap: {
    paddingVertical: 16,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  borrowerLoadingText: { fontSize: 12, color: colors.mutedText, fontWeight: '600' },
  borrowerEmptyText: { textAlign: 'center', paddingVertical: 16, color: colors.mutedText, fontSize: 12 },
  imageUploadPick: {
    borderWidth: 1,
    borderColor: colors.primaryBorder,
    borderStyle: 'dashed',
    borderRadius: 12,
    backgroundColor: '#F8FAFF',
    minHeight: 96,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    padding: 16,
  },
  imageUploadPickText: { fontSize: 14, fontWeight: '700', color: colors.primary },
  imageUploadPreview: {
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.primaryBorder,
    overflow: 'hidden',
    backgroundColor: '#F8FAFF',
  },
  collateralThumb: { width: '100%', height: 160 },
  imageUploadActions: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    paddingVertical: 10,
    gap: 12,
  },
  imageUploadSecondary: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  imageUploadSecondaryText: { fontSize: 13, fontWeight: '700', color: colors.primary },
  imageUploadRemove: { paddingVertical: 4, paddingHorizontal: 8 },
  imageUploadRemoveText: { fontSize: 13, fontWeight: '700', color: colors.danger },
  collateralThumbRow: { flexDirection: 'row', gap: 10, paddingVertical: 6, paddingRight: 4 },
  collateralTileWrap: { width: 112, position: 'relative' },
  collateralTileImg: {
    width: 112,
    height: 112,
    borderRadius: 12,
    backgroundColor: colors.border,
  },
  collateralDocTile: {
    width: 112,
    height: 112,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.primaryBorder,
    backgroundColor: '#EEF2FF',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingHorizontal: 8,
  },
  collateralDocTileCap: { fontSize: 11, fontWeight: '600', color: colors.mutedText, textAlign: 'center' },
  collateralTileRemove: { position: 'absolute', top: 2, right: 2, backgroundColor: 'rgba(255,255,255,0.92)', borderRadius: 12 },
  collateralAddRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginTop: 10, alignItems: 'center' },
  collateralAddBtn: {
    flex: 1,
    minHeight: 48,
    minWidth: 120,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.primaryBorder,
    backgroundColor: '#F8FAFF',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingHorizontal: 12,
  },
  collateralAddBtnLeft: {},
  collateralAddBtnRight: {},
  collateralAddBtnText: { fontSize: 13, fontWeight: '700', color: colors.primary },
  collateralClearAll: { paddingVertical: 8, paddingHorizontal: 4 },
  collateralClearAllText: { fontSize: 13, fontWeight: '700', color: colors.danger },
  consentPickRow: { flexDirection: 'row', gap: 10 },
  consentPickBtn: {
    flex: 1,
    minHeight: 88,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.primaryBorder,
    backgroundColor: '#F8FAFF',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 12,
  },
  consentPickBtnLeft: {},
  consentPickBtnRight: {},
  consentPickBtnText: { fontSize: 13, fontWeight: '700', color: colors.primary },
  consentDocPreview: {
    width: '100%',
    height: 160,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#EEF2FF',
    gap: 8,
    paddingHorizontal: 16,
  },
  consentDocPreviewText: { fontSize: 13, fontWeight: '600', color: colors.mutedText, textAlign: 'center' },
  });
}
