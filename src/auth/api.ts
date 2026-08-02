import { SUPABASE_ANON_KEY, SUPABASE_BASE_URL } from '../config/supabasePublic';

export type BackendRole = 'lender' | 'borrower' | 'admin';
export type AppRole = 'lender' | 'borrower';

export interface VerifyOtpResult {
  access_token: string;
  refresh_token: string;
  expires_in: number;
  user: {
    phone?: string;
  };
}

export interface UserProfile {
  id: string;
  name: string | null;
  whatsapp_phone: string | null;
  role: AppRole;
  /** Raw role from get-user; use for APIs that need `admin` vs `lender`. */
  backend_role: BackendRole;
  onboarding_completed: boolean;
  is_verified: boolean;
  has_active_loan: boolean;
  email: string | null;
  phone_auth: string | null;
  address: {
    home: string | null;
    street: string | null;
    landmark: string | null;
    city: string | null;
    state: string | null;
    pincode: string | null;
  };
}

export interface PincodeLookupResult {
  city: string;
  state: string;
}

export interface SessionTokens {
  accessToken: string;
  refreshToken: string;
}

export type LoanTypeForm = {
  key: string;
  title: string;
  subtitle: string;
  highlight_label: string;
  highlight_value: string;
  icon: string;
  left_bg: string;
  right_bg: string;
  icon_tint: string;
  button_bg: string;
  /** Dark-mode panel backgrounds and accents (optional; light keys used as fallback). */
  d_left_bg?: string;
  d_right_bg?: string;
  d_icon_tint?: string;
  d_button_bg?: string;
};

export interface CreateBorrowerPayload {
  name: string;
  whatsapp_phone: string;
  email: string;
  home: string;
  street: string;
  landmark: string;
  city: string;
  state: string;
  pincode: string;
}

export interface BorrowerDirectoryUser {
  id: string;
  name: string;
  phone: string | null;
  email: string | null;
}

export interface PlatformUserAddress {
  home: string | null;
  street: string | null;
  landmark: string | null;
  city: string | null;
  state: string | null;
  pincode: string | null;
}

/** Row from `search-users` (admin / directory). */
export interface PlatformUserRow {
  id: string;
  name: string | null;
  phone: string;
  role: string;
  is_verified: boolean;
  onboarding_completed: boolean;
  has_active_loan: boolean;
  created_at: string;
  address: PlatformUserAddress | null;
}

export interface BorrowerListRow {
  borrower_id: string;
  name: string;
  whatsapp_phone: string | null;
  flagged: boolean;
  total_loans: number;
  active_loans: number;
  closed_loans: number;
  overdue_loans: number;
  deployed_amount: number;
  received_amount: number;
  dues_pending: number;
  lender_id: string;
  /** 1–5 star rating from lender (if set). */
  rating?: number | null;
}

export interface BorrowerListSummary {
  total_borrowers: number;
  total_loans: number;
  active_loans: number;
  closed_loans: number;
  deployed_amount: number;
  received_amount: number;
}

export interface BorrowerListResponse {
  summary: BorrowerListSummary;
  data: BorrowerListRow[];
}

export interface BorrowerLoanRow {
  id: string;
  borrower_id: string;
  principal: number;
  total_paid: number;
  loan_name: string;
  remaining_amount: number;
  users?: {
    id: string;
    name: string;
    whatsapp_phone: string | null;
  } | null;
}

export interface BorrowerDetailsResponse {
  id: string;
  name: string;
  whatsapp_phone: string | null;
  total_loans: number;
  active_loans: number;
  closed_loans: number;
  overdue_loans: number;
  deployed_amount: number;
  received_amount: number;
  dues_pending: number;
  is_flagged: boolean;
  /** 1–5 trust stars from backend (maps to trust band in UI). */
  rating?: number | null;
  reason?: string | null;
  loans: BorrowerLoanRow[];
  graph?: Array<{
    period: string;
    total_repayment: number;
    label?: string;
    principal_repayment?: number;
    interest_repayment?: number;
  }>;
}

export interface AgreementsApiRow {
  loan_id: string;
  lender_id: string;
  borrower_id: string;
  borrower_name: string;
  lender_name?: string;
  loan_title: string;
  principal: number;
  interest_rate: number;
  total_installments: number;
  remaining_installments: number;
  completed_installments: number;
  progress: number;
  status: string;
  created_at: string;
  /** Loan end / final due date from `agreements_view.due_date`. */
  due_date?: string | null;
  start_date?: string | null;
  is_closed: boolean;
  loan_code: string;
  is_flagged?: boolean;
}

export interface AgreementsApiResponse {
  success: boolean;
  data: AgreementsApiRow[];
  pagination?: {
    page: number;
    limit: number;
    total: number;
    total_pages: number;
  };
}

export interface FocusApiRow {
  loan_id: string;
  loan_name: string;
  loan_type: string;
  borrower_id: string;
  borrower_name: string;
  upcoming_installment_amount: number;
  due_date: string;
  status: string;
}

export interface FocusApiResponse {
  page: number;
  limit: number;
  data: FocusApiRow[];
}

export interface LenderDashboardBorrowerRow {
  borrower_id: string;
  name: string;
  whatsapp_phone: string | null;
  total_loans: number;
  active_loans: number;
  dues_pending: number;
}

export interface LenderDashboardFocusRow {
  loan_id: string;
  loan_name: string;
  loan_type: string;
  borrower_id: string;
  borrower_name: string;
  amount: number;
  due_date: string;
  status: string;
}

/**
 * One time bucket in `lender-dashboard` → `trend[]` for the collections chart.
 * Backend should return a new array when `?type=daily|weekly|monthly|yearly` changes (see `LenderDashboardResponse`).
 */
export interface LenderDashboardTrendRow {
  /** Bucket key (e.g. ISO date, `YYYY-MM`, week id). Required; used for parsing and debugging. */
  period: string;
  /** Accepted collections total in this bucket (INR). Include even when principal/interest split is sent. */
  total_collection: number;
  /** X-axis label (e.g. `23 Apr`, `W15`, `Apr 26`). */
  label: string;
  /** Principal portion of `total_collection` when the API exposes a split (enables second chart line). */
  principal_collection?: number;
  /** Interest portion of `total_collection` when the API exposes a split. */
  interest_collection?: number;
}

export interface LenderDashboardUpcomingPaymentRow {
  payment_id: string;
  /** When present, opens agreement detail; otherwise resolved from `focus` or local agreements. */
  loan_id?: string | null;
  loan_title: string;
  borrower_name: string;
  amount: number;
  due_date: string;
  status: string;
}

export interface LenderDashboardRecentReceivedPaymentRow {
  payment_id: string;
  loan_id?: string | null;
  loan_title: string;
  borrower_name: string;
  paid_amount: number | null;
  /** Fallback when `paid_amount` is null (e.g. full instalment amount). */
  amount?: number | null;
  paid_at: string | null;
  status: string;
}

export interface LenderDashboardSummary {
  principal_outstanding: number;
  due_next_30_days: number;
  model_distribution:
    | {
        flat?: number;
        interest_periodic?: number;
        profit_sharing?: number;
      }
    | Array<{ title: string; value: number }>;
}

/**
 * `GET .../lender-dashboard?type=daily|weekly|monthly|yearly`
 *
 * - **type** — Must match the requested granularity; the app maps UI tabs Day/Week/Month/Year to these values.
 * - **trend** — Ordered list of buckets (left → right on the chart). Each row is one point; length is flexible (often 6–12).
 *   For two lines (principal + interest), include `principal_collection` and `interest_collection` on rows (see `LenderDashboardTrendRow`).
 *   The app also accepts aliases in `trend[]`: `principal`, `interest`, and `total`.
 *   Fixture examples: `src/lender/fixtures/lenderDashboardTrendSamples.ts`.
 * - **upcoming_payments** / **recent_received_payments** — Home lists: mapped to upcoming + payment history cards (include `loan_id` when possible for navigation).
 */
export interface LenderDashboardResponse {
  summary?: LenderDashboardSummary | null;
  trend?: LenderDashboardTrendRow[];
  borrowers?: LenderDashboardBorrowerRow[];
  focus?: LenderDashboardFocusRow[];
  upcoming_payments?: LenderDashboardUpcomingPaymentRow[];
  recent_received_payments?: LenderDashboardRecentReceivedPaymentRow[];
  /** Echo requested `type` for debugging, e.g. `{ "type": "weekly" }`. */
  meta?: { type?: string };
}

export interface AgreementDetailTimelineItem {
  id: string;
  loan_id: string;
  installment_no: number;
  due_date: string;
  amount: number;
  type: string;
  status: string;
  paid_amount: number | null;
  created_at: string;
}

export interface AgreementDetailPaymentItem {
  id: string;
  loan_id: string;
  borrower_id: string;
  type: string;
  amount: number;
  due_date: string;
  paid_at: string | null;
  status: string;
  created_at: string;
  remark: string | null;
  proof_url: string | string[] | null;
  is_rejected: boolean;
  rejected_reason: string | null;
  schedule_id: string | null;
  verification_status?: string | null;
  paid_amount?: number | null;
}

export interface AgreementDetailData {
  loan_id: string;
  is_closed?: boolean;
  parties: {
    lender_name: string;
    borrower_name: string;
    borrower_phone: string;
  };
  amounts: {
    principal: number;
    total_paid: number;
    remaining_amount: number;
  };
  agreement: {
    start_date: string;
    tenure: number;
    penalty_rate: number | null;
  };
  timeline: AgreementDetailTimelineItem[];
  payments: AgreementDetailPaymentItem[];
  collateral: {
    required: boolean;
    description: string | null;
    images?: string[];
  };
  is_flagged?: boolean;
}

export interface FormConfigResponse {
  config: unknown;
}

class HttpError extends Error {
  status: number;

  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

function withCountryCode(phone: string): string {
  const digits = phone.replace(/\D/g, '');
  if (digits.length === 10) {
    return `+91${digits}`;
  }
  if (digits.length === 12 && digits.startsWith('91')) {
    return `+${digits}`;
  }
  if (phone.startsWith('+')) {
    return phone;
  }
  return `+${digits}`;
}

async function parseJsonOrThrow(res: Response) {
  const json = await res.json().catch(() => null);
  if (!res.ok) {
    const message =
      json?.error_description ||
      json?.msg ||
      json?.error ||
      json?.message ||
      `Request failed (${res.status})`;
    throw new HttpError(res.status, message);
  }
  return json;
}

/** First row wins; avoids duplicate React keys when APIs repeat the same id. */
function dedupeRowsByStringKey<T>(rows: T[], keyOf: (row: T) => string | undefined | null): T[] {
  const seen = new Set<string>();
  const out: T[] = [];
  for (const row of rows) {
    const k = String(keyOf(row) ?? '').trim();
    if (!k || seen.has(k)) continue;
    seen.add(k);
    out.push(row);
  }
  return out;
}

export async function sendOtp(phone: string): Promise<void> {
  const res = await fetch(`${SUPABASE_BASE_URL}/auth/v1/otp`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      apikey: SUPABASE_ANON_KEY,
    },
    body: JSON.stringify({
      phone: withCountryCode(phone),
    }),
  });
  await parseJsonOrThrow(res);
}

export async function verifyOtp(phone: string, token: string): Promise<VerifyOtpResult> {
  const res = await fetch(`${SUPABASE_BASE_URL}/auth/v1/verify`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      apikey: SUPABASE_ANON_KEY,
    },
    body: JSON.stringify({
      type: 'sms',
      phone: withCountryCode(phone),
      token: token.trim(),
    }),
  });
  return parseJsonOrThrow(res);
}

export async function getUser(accessToken: string): Promise<UserProfile> {
  const res = await fetch(`${SUPABASE_BASE_URL}/functions/v1/get-user`, {
    method: 'GET',
    headers: {
      Authorization: `Bearer ${accessToken}`,
    },
  });
  const json = await parseJsonOrThrow(res);
  if (!json?.success || !json?.data?.profile) {
    throw new Error('Failed to load user profile');
  }
  const profile = json.data.profile as {
    id: string;
    name?: string | null;
    whatsapp_phone?: string | null;
    role?: BackendRole;
    onboarding_completed?: boolean;
    is_verified?: boolean;
    has_active_loan?: boolean;
  };
  const auth = (json.data.auth ?? {}) as { email?: string | null; phone?: string | null };
  const address = (json.data.address ?? {}) as {
    home?: string | null;
    street?: string | null;
    landmark?: string | null;
    city?: string | null;
    state?: string | null;
    pincode?: string | null;
  };
  const rawRole: BackendRole =
    profile.role === 'lender' || profile.role === 'borrower' || profile.role === 'admin'
      ? profile.role
      : 'borrower';
  const mappedRole: AppRole = rawRole === 'lender' || rawRole === 'admin' ? 'lender' : 'borrower';
  return {
    id: profile.id,
    name: profile.name ?? null,
    whatsapp_phone: profile.whatsapp_phone ?? null,
    role: mappedRole,
    backend_role: rawRole,
    onboarding_completed: Boolean(profile.onboarding_completed),
    is_verified: Boolean(profile.is_verified),
    has_active_loan: Boolean(profile.has_active_loan),
    email: auth.email ?? null,
    phone_auth: auth.phone ?? profile.whatsapp_phone ?? null,
    address: {
      home: address.home ?? null,
      street: address.street ?? null,
      landmark: address.landmark ?? null,
      city: address.city ?? null,
      state: address.state ?? null,
      pincode: address.pincode ?? null,
    },
  };
}

export async function refreshSession(refreshToken: string): Promise<VerifyOtpResult> {
  const res = await fetch(`${SUPABASE_BASE_URL}/auth/v1/token?grant_type=refresh_token`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      apikey: SUPABASE_ANON_KEY,
    },
    body: JSON.stringify({
      refresh_token: refreshToken,
    }),
  });
  return parseJsonOrThrow(res);
}

export async function getUserWithRefresh(
  session: SessionTokens,
): Promise<{ profile: UserProfile; session: SessionTokens }> {
  try {
    const profile = await getUser(session.accessToken);
    return { profile, session };
  } catch (error) {
    if (!(error instanceof HttpError) || error.status !== 401 || !session.refreshToken) {
      throw error;
    }
    const refreshed = await refreshSession(session.refreshToken);
    const nextSession: SessionTokens = {
      accessToken: refreshed.access_token,
      refreshToken: refreshed.refresh_token || session.refreshToken,
    };
    const profile = await getUser(nextSession.accessToken);
    return { profile, session: nextSession };
  }
}

export async function completeOnboarding(
  accessToken: string,
  payload: {
    name: string;
    email: string;
    address: {
      home: string;
      street: string;
      landmark: string;
      city: string;
      state: string;
      pincode: string;
    };
  },
): Promise<void> {
  const res = await fetch(`${SUPABASE_BASE_URL}/functions/v1/complete-onboarding`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(payload),
  });
  await parseJsonOrThrow(res);
}

export async function completeOnboardingWithRefresh(
  session: SessionTokens,
  payload: {
    name: string;
    email: string;
    address: {
      home: string;
      street: string;
      landmark: string;
      city: string;
      state: string;
      pincode: string;
    };
  },
): Promise<SessionTokens> {
  try {
    await completeOnboarding(session.accessToken, payload);
    return session;
  } catch (error) {
    if (!(error instanceof HttpError) || error.status !== 401 || !session.refreshToken) {
      throw error;
    }
    const refreshed = await refreshSession(session.refreshToken);
    const nextSession: SessionTokens = {
      accessToken: refreshed.access_token,
      refreshToken: refreshed.refresh_token || session.refreshToken,
    };
    await completeOnboarding(nextSession.accessToken, payload);
    return nextSession;
  }
}

export async function createBorrower(
  accessToken: string,
  payload: CreateBorrowerPayload,
): Promise<void> {
  const res = await fetch(`${SUPABASE_BASE_URL}/functions/v1/create-borrower`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(payload),
  });
  await parseJsonOrThrow(res);
}

export async function createBorrowerWithRefresh(
  session: SessionTokens,
  payload: CreateBorrowerPayload,
): Promise<SessionTokens> {
  try {
    await createBorrower(session.accessToken, payload);
    return session;
  } catch (error) {
    if (!(error instanceof HttpError) || error.status !== 401 || !session.refreshToken) {
      throw error;
    }
    const refreshed = await refreshSession(session.refreshToken);
    const nextSession: SessionTokens = {
      accessToken: refreshed.access_token,
      refreshToken: refreshed.refresh_token || session.refreshToken,
    };
    await createBorrower(nextSession.accessToken, payload);
    return nextSession;
  }
}

export type CreateLoanInstallmentType = 'daily' | 'monthly' | 'quarterly' | 'custom';

export type CreateLoanRequestBody = {
  title: string;
  borrower_id: string;
  loan_type: string;
  start_date: string;
  end_date: string;
  principal: number;
  interest_rate: number;
  duration_days: number;
  installment_type: CreateLoanInstallmentType;
  /** Required when `installment_type` is `custom`. */
  installment_interval_days?: number;
  collateral_required: boolean;
  /** Collateral photos and borrower consent documents (PDF/image URLs) — create-loan expects consent files here. */
  collateral_images: string[];
  require_borrower_consent?: boolean;
};

function resolveFunctionsUrl(endpointPath: string): string {
  const path = (endpointPath || '/functions/v1/create-loan').trim();
  if (/^https?:\/\//i.test(path)) return path;
  const p = path.startsWith('/') ? path : `/${path}`;
  return `${SUPABASE_BASE_URL}${p}`;
}

export async function createLoan(
  accessToken: string,
  body: CreateLoanRequestBody,
  endpointPath: string = '/functions/v1/create-loan',
): Promise<void> {
  const res = await fetch(resolveFunctionsUrl(endpointPath), {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(body),
  });
  await parseJsonOrThrow(res);
}

export async function createLoanWithRefresh(
  session: SessionTokens,
  body: CreateLoanRequestBody,
  endpointPath: string = '/functions/v1/create-loan',
): Promise<SessionTokens> {
  try {
    await createLoan(session.accessToken, body, endpointPath);
    return session;
  } catch (error) {
    if (!(error instanceof HttpError) || error.status !== 401 || !session.refreshToken) {
      throw error;
    }
    const refreshed = await refreshSession(session.refreshToken);
    const nextSession: SessionTokens = {
      accessToken: refreshed.access_token,
      refreshToken: refreshed.refresh_token || session.refreshToken,
    };
    await createLoan(nextSession.accessToken, body, endpointPath);
    return nextSession;
  }
}

/** POST arbitrary JSON to an edge function (or absolute URL), with 401 refresh retry. */
export async function postJsonWithRefresh(
  session: SessionTokens,
  body: Record<string, unknown>,
  endpointPath: string,
): Promise<SessionTokens> {
  const postOnce = async (accessToken: string) => {
    const res = await fetch(resolveFunctionsUrl(endpointPath), {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(body),
    });
    await parseJsonOrThrow(res);
  };

  try {
    await postOnce(session.accessToken);
    return session;
  } catch (error) {
    if (!(error instanceof HttpError) || error.status !== 401 || !session.refreshToken) {
      throw error;
    }
    const refreshed = await refreshSession(session.refreshToken);
    const nextSession: SessionTokens = {
      accessToken: refreshed.access_token,
      refreshToken: refreshed.refresh_token || session.refreshToken,
    };
    await postOnce(nextSession.accessToken);
    return nextSession;
  }
}

function parseBorrowerDirectoryRows(json: unknown): BorrowerDirectoryUser[] {
  const payload = json as
    | { data?: unknown; users?: unknown; results?: unknown }
    | null
    | undefined;
  const data = payload?.data;
  const rows = Array.isArray(data)
    ? data
    : Array.isArray((data as { users?: unknown } | undefined)?.users)
      ? ((data as { users?: unknown[] }).users ?? [])
      : Array.isArray(payload?.users)
        ? payload.users
        : Array.isArray(payload?.results)
          ? payload.results
          : [];

  const mapped = rows
    .map(item => {
      const row = (item ?? {}) as {
        id?: unknown;
        name?: unknown;
        full_name?: unknown;
        whatsapp_phone?: unknown;
        phone_auth?: unknown;
        phone?: unknown;
        email?: unknown;
      };
      const id = String(row.id ?? '').trim();
      if (!id) return null;
      const name = String(row.name ?? row.full_name ?? '').trim() || 'Borrower';
      const phoneRaw = String(row.whatsapp_phone ?? row.phone_auth ?? row.phone ?? '').trim();
      const emailRaw = String(row.email ?? '').trim();
      return {
        id,
        name,
        phone: phoneRaw || null,
        email: emailRaw || null,
      } as BorrowerDirectoryUser;
    })
    .filter(Boolean) as BorrowerDirectoryUser[];

  const dedup = new Map<string, BorrowerDirectoryUser>();
  mapped.forEach(item => {
    if (!dedup.has(item.id)) dedup.set(item.id, item);
  });
  return Array.from(dedup.values()).sort((a, b) => a.name.localeCompare(b.name));
}

export async function searchBorrowers(
  accessToken: string,
  params?: { search?: string; page?: number },
): Promise<BorrowerDirectoryUser[]> {
  const search = params?.search?.trim() ?? '';
  const page = params?.page ?? 1;
  const q = new URLSearchParams({
    page: String(page),
    role: 'borrower',
    onboarding_completed: 'true',
  });
  if (search) q.set('search', search);
  const res = await fetch(`${SUPABASE_BASE_URL}/functions/v1/search-users?${q.toString()}`, {
    method: 'GET',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
  });
  const json = await parseJsonOrThrow(res);
  return parseBorrowerDirectoryRows(json);
}

export async function searchBorrowersWithRefresh(
  session: SessionTokens,
  params?: { search?: string; page?: number },
): Promise<{ borrowers: BorrowerDirectoryUser[]; session: SessionTokens }> {
  try {
    const borrowers = await searchBorrowers(session.accessToken, params);
    return { borrowers, session };
  } catch (error) {
    if (!(error instanceof HttpError) || error.status !== 401 || !session.refreshToken) {
      throw error;
    }
    const refreshed = await refreshSession(session.refreshToken);
    const nextSession: SessionTokens = {
      accessToken: refreshed.access_token,
      refreshToken: refreshed.refresh_token || session.refreshToken,
    };
    const borrowers = await searchBorrowers(nextSession.accessToken, params);
    return { borrowers, session: nextSession };
  }
}

function parsePlatformUserAddress(raw: unknown): PlatformUserAddress | null {
  if (raw == null || typeof raw !== 'object') return null;
  const a = raw as Record<string, unknown>;
  return {
    home: a.home != null ? String(a.home) : null,
    street: a.street != null ? String(a.street) : null,
    landmark: a.landmark != null ? String(a.landmark) : null,
    city: a.city != null ? String(a.city) : null,
    state: a.state != null ? String(a.state) : null,
    pincode: a.pincode != null ? String(a.pincode) : null,
  };
}

function parsePlatformUserList(json: unknown): PlatformUserRow[] {
  const payload = json as { data?: unknown } | null | undefined;
  const rows = Array.isArray(payload?.data) ? payload!.data : [];
  const mapped = rows
    .map(item => {
      const row = (item ?? {}) as Record<string, unknown>;
      const id = String(row.id ?? '').trim();
      if (!id) return null;
      const nameRaw = row.name;
      const name = nameRaw == null || String(nameRaw).trim() === '' ? null : String(nameRaw).trim();
      const phone = String(row.phone ?? row.phone_auth ?? '').trim() || '—';
      return {
        id,
        name,
        phone,
        role: String(row.role ?? 'borrower').toLowerCase(),
        is_verified: Boolean(row.is_verified),
        onboarding_completed: Boolean(row.onboarding_completed),
        has_active_loan: Boolean(row.has_active_loan),
        created_at: String(row.created_at ?? ''),
        address: parsePlatformUserAddress(row.address),
      } as PlatformUserRow;
    })
    .filter(Boolean) as PlatformUserRow[];
  return dedupeRowsByStringKey(mapped, r => r.id);
}

export async function searchPlatformUsers(
  accessToken: string,
  params?: {
    search?: string;
    page?: number;
    is_verified?: boolean;
    role?: string;
    onboarding_completed?: boolean;
  },
): Promise<PlatformUserRow[]> {
  const page = params?.page ?? 1;
  const q = new URLSearchParams({ page: String(page) });
  if (params?.search?.trim()) q.set('search', params.search!.trim());
  if (params?.is_verified !== undefined) q.set('is_verified', String(params.is_verified));
  if (params?.role) q.set('role', params.role);
  if (params?.onboarding_completed !== undefined) {
    q.set('onboarding_completed', String(params.onboarding_completed));
  }
  const res = await fetch(`${SUPABASE_BASE_URL}/functions/v1/search-users?${q.toString()}`, {
    method: 'GET',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
      'Cache-Control': 'no-cache',
      Pragma: 'no-cache',
    },
  });
  const json = await parseJsonOrThrow(res);
  return parsePlatformUserList(json);
}

export async function searchPlatformUsersWithRefresh(
  session: SessionTokens,
  params?: {
    search?: string;
    page?: number;
    is_verified?: boolean;
    role?: string;
    onboarding_completed?: boolean;
  },
): Promise<{ users: PlatformUserRow[]; session: SessionTokens }> {
  try {
    const users = await searchPlatformUsers(session.accessToken, params);
    return { users, session };
  } catch (error) {
    if (!(error instanceof HttpError) || error.status !== 401 || !session.refreshToken) {
      throw error;
    }
    const refreshed = await refreshSession(session.refreshToken);
    const nextSession: SessionTokens = {
      accessToken: refreshed.access_token,
      refreshToken: refreshed.refresh_token || session.refreshToken,
    };
    const users = await searchPlatformUsers(nextSession.accessToken, params);
    return { users, session: nextSession };
  }
}

/**
 * Calls edge function `verify-user` with body `{ user_id }` and the caller's Bearer token.
 * The app only invokes this after `onboarding_completed` is true; the function should enforce that too.
 */
export async function verifyPendingPlatformUser(accessToken: string, userId: string): Promise<void> {
  const res = await fetch(`${SUPABASE_BASE_URL}/functions/v1/verify-user`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ user_id: userId.trim() }),
  });
  await parseJsonOrThrow(res);
}

export async function verifyPendingPlatformUserWithRefresh(
  session: SessionTokens,
  userId: string,
): Promise<SessionTokens> {
  try {
    await verifyPendingPlatformUser(session.accessToken, userId);
    return session;
  } catch (error) {
    if (!(error instanceof HttpError) || error.status !== 401 || !session.refreshToken) {
      throw error;
    }
    const refreshed = await refreshSession(session.refreshToken);
    const nextSession: SessionTokens = {
      accessToken: refreshed.access_token,
      refreshToken: refreshed.refresh_token || session.refreshToken,
    };
    await verifyPendingPlatformUser(nextSession.accessToken, userId);
    return nextSession;
  }
}

export async function getBorrowerList(accessToken: string): Promise<BorrowerListResponse> {
  const res = await fetch(`${SUPABASE_BASE_URL}/functions/v1/get-borrower-list`, {
    method: 'GET',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
  });
  const json = await parseJsonOrThrow(res);
  if (Array.isArray(json)) {
    // Backwards compatibility (older function versions returned just the rows array).
    const data = dedupeRowsByStringKey(json as BorrowerListRow[], r => r.borrower_id);
    return {
      summary: {
        total_borrowers: data.length,
        total_loans: 0,
        active_loans: 0,
        closed_loans: 0,
        deployed_amount: 0,
        received_amount: 0,
      },
      data,
    };
  }
  const payload = (json ?? {}) as Partial<BorrowerListResponse>;
  return {
    summary: (payload.summary ?? {
      total_borrowers: 0,
      total_loans: 0,
      active_loans: 0,
      closed_loans: 0,
      deployed_amount: 0,
      received_amount: 0,
    }) as BorrowerListSummary,
    data: Array.isArray(payload.data)
      ? dedupeRowsByStringKey(payload.data as BorrowerListRow[], r => r.borrower_id)
      : [],
  };
}

export async function getBorrowerListWithRefresh(
  session: SessionTokens,
): Promise<{ rows: BorrowerListRow[]; summary: BorrowerListSummary; session: SessionTokens }> {
  try {
    const resp = await getBorrowerList(session.accessToken);
    return { rows: resp.data, summary: resp.summary, session };
  } catch (error) {
    if (!(error instanceof HttpError) || error.status !== 401 || !session.refreshToken) {
      throw error;
    }
    const refreshed = await refreshSession(session.refreshToken);
    const nextSession: SessionTokens = {
      accessToken: refreshed.access_token,
      refreshToken: refreshed.refresh_token || session.refreshToken,
    };
    const resp = await getBorrowerList(nextSession.accessToken);
    return { rows: resp.data, summary: resp.summary, session: nextSession };
  }
}

export async function getBorrowerDetails(
  accessToken: string,
  borrowerId: string,
): Promise<BorrowerDetailsResponse> {
  const safeBorrowerId = encodeURIComponent(borrowerId.trim());
  const res = await fetch(`${SUPABASE_BASE_URL}/functions/v1/get-borrowers?borrower_id=${safeBorrowerId}`, {
    method: 'GET',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
  });
  const json = await parseJsonOrThrow(res);
  return json as BorrowerDetailsResponse;
}

export async function getBorrowerDetailsWithRefresh(
  session: SessionTokens,
  borrowerId: string,
): Promise<{ borrower: BorrowerDetailsResponse; session: SessionTokens }> {
  try {
    const borrower = await getBorrowerDetails(session.accessToken, borrowerId);
    return { borrower, session };
  } catch (error) {
    if (!(error instanceof HttpError) || error.status !== 401 || !session.refreshToken) {
      throw error;
    }
    const refreshed = await refreshSession(session.refreshToken);
    const nextSession: SessionTokens = {
      accessToken: refreshed.access_token,
      refreshToken: refreshed.refresh_token || session.refreshToken,
    };
    const borrower = await getBorrowerDetails(nextSession.accessToken, borrowerId);
    return { borrower, session: nextSession };
  }
}

export interface RateBorrowerPayload {
  borrower_id: string;
  /** Whole stars 1–5. */
  rating: number;
  review: string;
}

export async function rateBorrower(accessToken: string, payload: RateBorrowerPayload): Promise<void> {
  const rating = Math.min(5, Math.max(1, Math.round(Number(payload.rating))));
  const res = await fetch(`${SUPABASE_BASE_URL}/functions/v1/rate-borrower`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      apikey: SUPABASE_ANON_KEY,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      borrower_id: payload.borrower_id.trim(),
      rating,
      review: String(payload.review ?? '').trim(),
    }),
  });
  await parseJsonOrThrow(res);
}

export async function rateBorrowerWithRefresh(
  session: SessionTokens,
  payload: RateBorrowerPayload,
): Promise<SessionTokens> {
  try {
    await rateBorrower(session.accessToken, payload);
    return session;
  } catch (error) {
    if (!(error instanceof HttpError) || error.status !== 401 || !session.refreshToken) {
      throw error;
    }
    const refreshed = await refreshSession(session.refreshToken);
    const nextSession: SessionTokens = {
      accessToken: refreshed.access_token,
      refreshToken: refreshed.refresh_token || session.refreshToken,
    };
    await rateBorrower(nextSession.accessToken, payload);
    return nextSession;
  }
}

function formatYmd(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export type GetAgreementsPagination = {
  page: number;
  limit: number;
  total: number;
  total_pages: number;
};

export async function getAgreements(
  accessToken: string,
  params: {
    status?: string;
    borrowerId?: string | null;
    /** When set, filters `agreements_view.is_closed` (Completed loans use true). */
    isClosed?: boolean | null;
    from: Date;
    to: Date;
    page?: number;
    limit?: number;
  },
): Promise<{ rows: AgreementsApiRow[]; pagination: GetAgreementsPagination | null }> {
  const q = new URLSearchParams();
  const statusRaw = params.status;
  const statusQ = statusRaw == null ? '' : String(statusRaw).trim();
  q.set('status', statusQ);
  if (params.borrowerId?.trim()) {
    q.set('borrower_id', params.borrowerId.trim());
  }
  if (params.isClosed === true) {
    q.set('is_closed', 'true');
  } else if (params.isClosed === false) {
    q.set('is_closed', 'false');
  }
  q.set('from_date', formatYmd(params.from));
  q.set('to_date', formatYmd(params.to));
  const page = params.page ?? 1;
  const limit = params.limit ?? 20;
  q.set('page', String(page));
  q.set('limit', String(limit));
  const url = `${SUPABASE_BASE_URL}/functions/v1/get-agreements?${q.toString()}`;
  console.log('[getAgreements] API call', {
    method: 'GET',
    url,
    params: {
      status: statusQ,
      borrower_id: params.borrowerId?.trim() || null,
      is_closed: params.isClosed ?? null,
      from_date: formatYmd(params.from),
      to_date: formatYmd(params.to),
      page,
      limit,
    },
  });
  const res = await fetch(url, {
    method: 'GET',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      apikey: SUPABASE_ANON_KEY,
      'Content-Type': 'application/json',
      'Cache-Control': 'no-cache',
      Pragma: 'no-cache',
    },
  });
  const json = (await parseJsonOrThrow(res)) as AgreementsApiResponse;
  const raw = Array.isArray(json?.data) ? json.data : [];
  const rows = dedupeRowsByStringKey(raw, r => r.loan_id);
  console.log('[getAgreements] API response', {
    httpStatus: res.status,
    rowCount: rows.length,
    pagination: json.pagination ?? null,
    progressSample: rows.slice(0, 5).map(r => ({
      loan_id: r.loan_id,
      loan_title: r.loan_title,
      total_installments: r.total_installments,
      completed_installments: r.completed_installments,
      remaining_installments: r.remaining_installments,
      progress: r.progress,
      status: r.status,
      is_closed: r.is_closed,
    })),
  });
  const pag = json.pagination;
  const pagination: GetAgreementsPagination | null =
    pag != null && typeof pag === 'object'
      ? {
          page: Number(pag.page ?? page) || page,
          limit: Number(pag.limit ?? limit) || limit,
          total: Number(pag.total ?? 0) || 0,
          total_pages: Number(pag.total_pages ?? 0) || 0,
        }
      : null;
  return { rows, pagination };
}

export async function getAgreementsWithRefresh(
  session: SessionTokens,
  params: {
    status?: string;
    borrowerId?: string | null;
    isClosed?: boolean | null;
    from: Date;
    to: Date;
    page?: number;
    limit?: number;
  },
): Promise<{ rows: AgreementsApiRow[]; pagination: GetAgreementsPagination | null; session: SessionTokens }> {
  try {
    const { rows, pagination } = await getAgreements(session.accessToken, params);
    return { rows, pagination, session };
  } catch (error) {
    if (!(error instanceof HttpError) || error.status !== 401 || !session.refreshToken) {
      throw error;
    }
    const refreshed = await refreshSession(session.refreshToken);
    const nextSession: SessionTokens = {
      accessToken: refreshed.access_token,
      refreshToken: refreshed.refresh_token || session.refreshToken,
    };
    const { rows, pagination } = await getAgreements(nextSession.accessToken, params);
    return { rows, pagination, session: nextSession };
  }
}

export interface GetPaymentsLoanSnippet {
  id: string;
  title: string;
  lender_id: string;
  remaining_amount?: number;
}

export interface GetPaymentsRow {
  id: string;
  loan_id: string;
  borrower_id: string;
  amount: number;
  due_date: string;
  paid_at: string | null;
  status: string;
  type: string;
  verification_status: string;
  created_at: string;
  loans?: GetPaymentsLoanSnippet | null;
}

export interface GetPaymentsPagination {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
  hasNextPage: boolean;
  hasPrevPage: boolean;
}

export interface GetPaymentsResponse {
  success: boolean;
  data: GetPaymentsRow[];
  pagination?: GetPaymentsPagination;
}

export interface BorrowerLenderOption {
  lender_id: string;
  lender_name: string;
}

function parseLenderRowFromRpc(raw: unknown): BorrowerLenderOption | null {
  if (!raw || typeof raw !== 'object') return null;
  const row = raw as Record<string, unknown>;
  const idRaw = row.lender_id ?? row.lenderId;
  const lenderId = (typeof idRaw === 'string' ? idRaw : idRaw != null ? String(idRaw) : '').trim();
  if (!lenderId) return null;
  const nameRaw =
    row.lender_name ?? row.lenderName ?? row.name ?? row.full_name ?? row.lender_full_name ?? '';
  const lenderName = String(nameRaw || 'Lender').trim() || 'Lender';
  return { lender_id: lenderId, lender_name: lenderName };
}

function dedupeLenderOptions(rows: BorrowerLenderOption[]): BorrowerLenderOption[] {
  const map = new Map<string, string>();
  for (const r of rows) {
    if (!map.has(r.lender_id)) map.set(r.lender_id, r.lender_name);
  }
  return Array.from(map.entries())
    .map(([lender_id, lender_name]) => ({ lender_id, lender_name }))
    .sort((a, b) => a.lender_name.localeCompare(b.lender_name));
}

export async function getLoansWithLenderNameForBorrower(
  accessToken: string,
  borrowerId: string,
): Promise<BorrowerLenderOption[]> {
  const userId = borrowerId.trim();
  // PostgREST RPC via fetch: supabase-js `rpc()` can hang in React Native when using a
  // short-lived client with only `global.headers.Authorization` (no persisted session).
  const res = await fetch(`${SUPABASE_BASE_URL}/rest/v1/rpc/get_loans_with_lender_name`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      apikey: SUPABASE_ANON_KEY,
      'Content-Type': 'application/json',
      Prefer: 'return=representation',
    },
    body: JSON.stringify({ p_borrower_id: userId }),
  });
  const json = (await res.json().catch(() => null)) as unknown;
  if (!res.ok) {
    const errObj = json && typeof json === 'object' ? (json as Record<string, unknown>) : null;
    const message =
      (errObj?.message != null && errObj.message !== '' ? String(errObj.message) : '') ||
      (errObj?.error != null && errObj.error !== '' ? String(errObj.error) : '') ||
      (errObj?.hint != null && errObj.hint !== '' ? String(errObj.hint) : '') ||
      `Failed to load lenders (${res.status})`;
    if (__DEV__) {
      console.log('[get_loans_with_lender_name] RPC error', { p_borrower_id: userId, status: res.status, message });
    }
    throw new Error(message);
  }
  const data = json;
  const list = Array.isArray(data) ? data : data != null ? [data] : [];
  if (__DEV__) {
    console.log('[get_loans_with_lender_name] RPC ok', { p_borrower_id: userId, rowCount: list.length, data });
  }
  const parsed = list.map(parseLenderRowFromRpc).filter((x): x is BorrowerLenderOption => x != null);
  return dedupeLenderOptions(parsed);
}

export async function getLoansWithLenderNameForBorrowerWithRefresh(
  session: SessionTokens,
  borrowerId: string,
): Promise<{ lenders: BorrowerLenderOption[]; session: SessionTokens }> {
  try {
    const lenders = await getLoansWithLenderNameForBorrower(session.accessToken, borrowerId);
    return { lenders, session };
  } catch (error) {
    const msg = error instanceof Error ? error.message : String(error);
    const looksLikeAuth =
      session.refreshToken &&
      (/jwt|expired|invalid.*token|session|unauthorized|401/i.test(msg) ||
        (error &&
          typeof error === 'object' &&
          'code' in error &&
          String((error as { code?: string }).code) === 'PGRST301'));
    if (!looksLikeAuth) {
      throw error;
    }
    const refreshed = await refreshSession(session.refreshToken);
    const nextSession: SessionTokens = {
      accessToken: refreshed.access_token,
      refreshToken: refreshed.refresh_token || session.refreshToken,
    };
    const lenders = await getLoansWithLenderNameForBorrower(nextSession.accessToken, borrowerId);
    return { lenders, session: nextSession };
  }
}

export async function getPayments(
  accessToken: string,
  params: {
    status?: string;
    lender_id?: string;
    page?: number;
    limit?: number;
  },
): Promise<GetPaymentsResponse> {
  const q = new URLSearchParams();
  if (params.status?.trim()) q.set('status', params.status.trim());
  if (params.lender_id?.trim()) q.set('lender_id', params.lender_id.trim());
  q.set('page', String(params.page ?? 1));
  q.set('limit', String(params.limit ?? 20));
  const res = await fetch(`${SUPABASE_BASE_URL}/functions/v1/get-payments?${q.toString()}`, {
    method: 'GET',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      apikey: SUPABASE_ANON_KEY,
      'Content-Type': 'application/json',
      'Cache-Control': 'no-cache',
      Pragma: 'no-cache',
    },
  });
  const json = (await parseJsonOrThrow(res)) as GetPaymentsResponse & { data?: unknown };
  if (!json?.success || !Array.isArray(json.data)) {
    throw new Error('Failed to load payments');
  }
  return {
    success: true,
    data: dedupeRowsByStringKey(json.data as GetPaymentsRow[], r => r.id),
    pagination: json.pagination,
  };
}

export async function getPaymentsWithRefresh(
  session: SessionTokens,
  params: {
    status?: string;
    lender_id?: string;
    page?: number;
    limit?: number;
  },
): Promise<{ data: GetPaymentsResponse; session: SessionTokens }> {
  try {
    const data = await getPayments(session.accessToken, params);
    return { data, session };
  } catch (error) {
    if (!(error instanceof HttpError) || error.status !== 401 || !session.refreshToken) {
      throw error;
    }
    const refreshed = await refreshSession(session.refreshToken);
    const nextSession: SessionTokens = {
      accessToken: refreshed.access_token,
      refreshToken: refreshed.refresh_token || session.refreshToken,
    };
    const data = await getPayments(nextSession.accessToken, params);
    return { data, session: nextSession };
  }
}

export interface BorrowerDashboardLoanRow {
  loan_id: string;
  name: string;
  principal: number;
  lender_name: string;
  repaid: number;
}

export interface BorrowerDashboardData {
  total_borrowed: number;
  remaining: number;
  paid_back: number;
  next_dues: { amount: number; date: string } | null;
  loans: BorrowerDashboardLoanRow[];
  trend: Array<{
    period: string;
    total_repayment: number;
    label: string;
    principal_repayment?: number;
    interest_repayment?: number;
  }>;
}

function parseBorrowerDashboardPayload(raw: unknown): BorrowerDashboardData {
  let body: unknown = raw;
  if (body && typeof body === 'object') {
    const wrap = body as Record<string, unknown>;
    if (
      !('total_borrowed' in wrap) &&
      wrap.data != null &&
      typeof wrap.data === 'object' &&
      'total_borrowed' in (wrap.data as object)
    ) {
      body = wrap.data;
    }
  }
  if (!body || typeof body !== 'object') {
    throw new Error('Invalid borrower dashboard response');
  }
  const o = body as Record<string, unknown>;
  const loansRaw = Array.isArray(o.loans) ? o.loans : [];
  const loans: BorrowerDashboardLoanRow[] = [];
  for (const row of loansRaw) {
    if (!row || typeof row !== 'object') continue;
    const r = row as Record<string, unknown>;
    const loan_id = String(r.loan_id ?? '').trim();
    if (!loan_id) continue;
    loans.push({
      loan_id,
      name: String(r.name ?? 'Loan').trim() || 'Loan',
      principal: Number(r.principal) || 0,
      lender_name: String(r.lender_name ?? '').trim() || 'Lender',
      repaid: Number(r.repaid) || 0,
    });
  }
  let next_dues: BorrowerDashboardData['next_dues'] = null;
  const next = o.next_dues;
  if (next && typeof next === 'object') {
    const nd = next as Record<string, unknown>;
    const amount = Number(nd.amount);
    const date = String(nd.date ?? '').trim();
    if (date && Number.isFinite(amount)) {
      next_dues = { amount, date };
    }
  }
  const trendRaw = Array.isArray(o.trend) ? o.trend : [];
  const trend = trendRaw
    .map(item => {
      if (!item || typeof item !== 'object') return null;
      const t = item as Record<string, unknown>;
      const period = String(t.period ?? '').trim();
      const label = String(t.label ?? '').trim() || period;
      const total_repayment = Number(t.total_repayment) || 0;
      if (!period) return null;
      const base: BorrowerDashboardData['trend'][number] = { period, total_repayment, label };
      const hasP =
        'principal_repayment' in t || 'principal' in t || 'total_principal' in t || 'principal_amount' in t;
      const hasI =
        'interest_repayment' in t || 'interest' in t || 'total_interest' in t || 'interest_amount' in t;
      if (hasP || hasI) {
        base.principal_repayment =
          Number(t.principal_repayment ?? t.principal ?? t.total_principal ?? t.principal_amount ?? 0) || 0;
        base.interest_repayment =
          Number(t.interest_repayment ?? t.interest ?? t.total_interest ?? t.interest_amount ?? 0) || 0;
      }
      return base;
    })
    .filter(Boolean) as BorrowerDashboardData['trend'];
  return {
    total_borrowed: Number(o.total_borrowed) || 0,
    remaining: Number(o.remaining) || 0,
    paid_back: Number(o.paid_back) || 0,
    next_dues,
    loans,
    trend,
  };
}

export async function getBorrowerDashboard(
  accessToken: string,
  params?: { type?: 'daily' | 'weekly' | 'monthly' | 'yearly' },
): Promise<BorrowerDashboardData> {
  const q = new URLSearchParams();
  q.set('type', params?.type ?? 'daily');
  const res = await fetch(`${SUPABASE_BASE_URL}/functions/v1/borrower-dashboard?${q.toString()}`, {
    method: 'GET',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      apikey: SUPABASE_ANON_KEY,
      'Content-Type': 'application/json',
      'Cache-Control': 'no-cache',
      Pragma: 'no-cache',
    },
  });
  const json = await parseJsonOrThrow(res);
  return parseBorrowerDashboardPayload(json);
}

export async function getBorrowerDashboardWithRefresh(
  session: SessionTokens,
  params?: { type?: 'daily' | 'weekly' | 'monthly' | 'yearly' },
): Promise<{ data: BorrowerDashboardData; session: SessionTokens }> {
  try {
    const data = await getBorrowerDashboard(session.accessToken, params);
    return { data, session };
  } catch (error) {
    if (!(error instanceof HttpError) || error.status !== 401 || !session.refreshToken) {
      throw error;
    }
    const refreshed = await refreshSession(session.refreshToken);
    const nextSession: SessionTokens = {
      accessToken: refreshed.access_token,
      refreshToken: refreshed.refresh_token || session.refreshToken,
    };
    const data = await getBorrowerDashboard(nextSession.accessToken, params);
    return { data, session: nextSession };
  }
}

export async function payLoan(
  accessToken: string,
  payload: { payment_id: string; amount: number; proof_url: string[]; remark: string },
): Promise<void> {
  const res = await fetch(`${SUPABASE_BASE_URL}/functions/v1/pay`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      apikey: SUPABASE_ANON_KEY,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(payload),
  });
  await parseJsonOrThrow(res);
}

export type VerifyPaymentAction = 'carry_forward' | 'settle' | 'rejected';

export async function verifyPayment(
  accessToken: string,
  payload: { payment_id: string; action: VerifyPaymentAction },
): Promise<void> {
  const res = await fetch(`${SUPABASE_BASE_URL}/functions/v1/verify-payment`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      apikey: SUPABASE_ANON_KEY,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      payment_id: payload.payment_id,
      action: payload.action,
    }),
  });
  await parseJsonOrThrow(res);
}

export async function verifyPaymentWithRefresh(
  session: SessionTokens,
  payload: { payment_id: string; action: VerifyPaymentAction },
): Promise<SessionTokens> {
  try {
    await verifyPayment(session.accessToken, payload);
    return session;
  } catch (error) {
    if (!(error instanceof HttpError) || error.status !== 401 || !session.refreshToken) {
      throw error;
    }
    const refreshed = await refreshSession(session.refreshToken);
    const nextSession: SessionTokens = {
      accessToken: refreshed.access_token,
      refreshToken: refreshed.refresh_token || session.refreshToken,
    };
    await verifyPayment(nextSession.accessToken, payload);
    return nextSession;
  }
}

export async function revertPayment(
  accessToken: string,
  payload: { payment_id: string },
): Promise<void> {
  const res = await fetch(`${SUPABASE_BASE_URL}/functions/v1/revert-payment`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      apikey: SUPABASE_ANON_KEY,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      payment_id: payload.payment_id,
    }),
  });
  await parseJsonOrThrow(res);
}

export async function revertPaymentWithRefresh(
  session: SessionTokens,
  payload: { payment_id: string },
): Promise<SessionTokens> {
  try {
    await revertPayment(session.accessToken, payload);
    return session;
  } catch (error) {
    if (!(error instanceof HttpError) || error.status !== 401 || !session.refreshToken) {
      throw error;
    }
    const refreshed = await refreshSession(session.refreshToken);
    const nextSession: SessionTokens = {
      accessToken: refreshed.access_token,
      refreshToken: refreshed.refresh_token || session.refreshToken,
    };
    await revertPayment(nextSession.accessToken, payload);
    return nextSession;
  }
}

export async function payLoanWithRefresh(
  session: SessionTokens,
  payload: { payment_id: string; amount: number; proof_url: string[]; remark: string },
): Promise<SessionTokens> {
  try {
    await payLoan(session.accessToken, payload);
    return session;
  } catch (error) {
    if (!(error instanceof HttpError) || error.status !== 401 || !session.refreshToken) {
      throw error;
    }
    const refreshed = await refreshSession(session.refreshToken);
    const nextSession: SessionTokens = {
      accessToken: refreshed.access_token,
      refreshToken: refreshed.refresh_token || session.refreshToken,
    };
    await payLoan(nextSession.accessToken, payload);
    return nextSession;
  }
}

export async function editPayment(
  accessToken: string,
  payload: { payment_id: string; proof_urls: string[]; remark: string },
): Promise<void> {
  const res = await fetch(`${SUPABASE_BASE_URL}/functions/v1/edit-payment`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      apikey: SUPABASE_ANON_KEY,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      payment_id: payload.payment_id,
      proof_urls: payload.proof_urls,
      remark: payload.remark,
    }),
  });
  await parseJsonOrThrow(res);
}

export async function editPaymentWithRefresh(
  session: SessionTokens,
  payload: { payment_id: string; proof_urls: string[]; remark: string },
): Promise<SessionTokens> {
  try {
    await editPayment(session.accessToken, payload);
    return session;
  } catch (error) {
    if (!(error instanceof HttpError) || error.status !== 401 || !session.refreshToken) {
      throw error;
    }
    const refreshed = await refreshSession(session.refreshToken);
    const nextSession: SessionTokens = {
      accessToken: refreshed.access_token,
      refreshToken: refreshed.refresh_token || session.refreshToken,
    };
    await editPayment(nextSession.accessToken, payload);
    return nextSession;
  }
}

/** Requests permanent account deletion (requires matching edge function `delete-account`). */
export async function deleteAccount(accessToken: string): Promise<void> {
  const res = await fetch(`${SUPABASE_BASE_URL}/functions/v1/delete-account`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      apikey: SUPABASE_ANON_KEY,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({}),
  });
  await parseJsonOrThrow(res);
}

export async function deleteAccountWithRefresh(session: SessionTokens): Promise<SessionTokens> {
  try {
    await deleteAccount(session.accessToken);
    return session;
  } catch (error) {
    if (!(error instanceof HttpError) || error.status !== 401 || !session.refreshToken) {
      throw error;
    }
    const refreshed = await refreshSession(session.refreshToken);
    const nextSession: SessionTokens = {
      accessToken: refreshed.access_token,
      refreshToken: refreshed.refresh_token || session.refreshToken,
    };
    await deleteAccount(nextSession.accessToken);
    return nextSession;
  }
}

export async function getFocus(
  accessToken: string,
  params: { page?: number; limit?: number },
): Promise<{ rows: FocusApiRow[]; page: number; limit: number }> {
  const q = new URLSearchParams();
  q.set('page', String(params.page ?? 1));
  q.set('limit', String(params.limit ?? 10));
  const res = await fetch(`${SUPABASE_BASE_URL}/functions/v1/get-focus?${q.toString()}`, {
    method: 'GET',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
      'Cache-Control': 'no-cache',
      Pragma: 'no-cache',
    },
  });
  const json = (await parseJsonOrThrow(res)) as FocusApiResponse;
  const raw = Array.isArray(json?.data) ? json.data : [];
  const rows = dedupeRowsByStringKey(raw, r => r.loan_id);
  return {
    rows,
    page: typeof json?.page === 'number' ? json.page : Number(params.page ?? 1) || 1,
    limit: typeof json?.limit === 'number' ? json.limit : Number(params.limit ?? 10) || 10,
  };
}

export async function getFocusWithRefresh(
  session: SessionTokens,
  params: { page?: number; limit?: number },
): Promise<{ rows: FocusApiRow[]; page: number; limit: number; session: SessionTokens }> {
  try {
    const { rows, page, limit } = await getFocus(session.accessToken, params);
    return { rows, page, limit, session };
  } catch (error) {
    if (!(error instanceof HttpError) || error.status !== 401 || !session.refreshToken) {
      throw error;
    }
    const refreshed = await refreshSession(session.refreshToken);
    const nextSession: SessionTokens = {
      accessToken: refreshed.access_token,
      refreshToken: refreshed.refresh_token || session.refreshToken,
    };
    const { rows, page, limit } = await getFocus(nextSession.accessToken, params);
    return { rows, page, limit, session: nextSession };
  }
}

export async function getLenderDashboard(
  accessToken: string,
  params?: { type?: 'daily' | 'weekly' | 'monthly' | 'yearly' },
): Promise<LenderDashboardResponse> {
  const q = new URLSearchParams();
  q.set('type', params?.type ?? 'daily');
  const res = await fetch(`${SUPABASE_BASE_URL}/functions/v1/lender-dashboard?${q.toString()}`, {
    method: 'GET',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      apikey: SUPABASE_ANON_KEY,
      'Content-Type': 'application/json',
      'Cache-Control': 'no-cache',
      Pragma: 'no-cache',
    },
  });
  const json = (await parseJsonOrThrow(res)) as LenderDashboardResponse;
  return {
    summary: json?.summary ?? null,
    trend: Array.isArray(json?.trend) ? json.trend : [],
    borrowers: Array.isArray(json?.borrowers) ? json.borrowers : [],
    focus: Array.isArray(json?.focus) ? json.focus : [],
    upcoming_payments: Array.isArray(json?.upcoming_payments) ? json.upcoming_payments : [],
    recent_received_payments: Array.isArray(json?.recent_received_payments) ? json.recent_received_payments : [],
    meta: json?.meta ?? {},
  };
}

export async function getLenderDashboardWithRefresh(
  session: SessionTokens,
  params?: { type?: 'daily' | 'weekly' | 'monthly' | 'yearly' },
): Promise<{ data: LenderDashboardResponse; session: SessionTokens }> {
  try {
    const data = await getLenderDashboard(session.accessToken, params);
    return { data, session };
  } catch (error) {
    if (!(error instanceof HttpError) || error.status !== 401 || !session.refreshToken) {
      throw error;
    }
    const refreshed = await refreshSession(session.refreshToken);
    const nextSession: SessionTokens = {
      accessToken: refreshed.access_token,
      refreshToken: refreshed.refresh_token || session.refreshToken,
    };
    const data = await getLenderDashboard(nextSession.accessToken, params);
    return { data, session: nextSession };
  }
}

export async function getAgreementDetail(accessToken: string, loanId: string): Promise<AgreementDetailData> {
  const safe = encodeURIComponent(loanId.trim());
  const res = await fetch(`${SUPABASE_BASE_URL}/functions/v1/get-agreement-detail?loan_id=${safe}`, {
    method: 'GET',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      apikey: SUPABASE_ANON_KEY,
      'Content-Type': 'application/json',
      'Cache-Control': 'no-cache',
      Pragma: 'no-cache',
    },
  });
  const json = (await parseJsonOrThrow(res)) as { success?: boolean; data?: AgreementDetailData; message?: string };
  if (!json?.success || json.data == null) {
    throw new Error(typeof json?.message === 'string' ? json.message : 'Failed to load agreement detail');
  }
  return json.data;
}

export async function getAgreementDetailWithRefresh(
  session: SessionTokens,
  loanId: string,
): Promise<{ data: AgreementDetailData; session: SessionTokens }> {
  try {
    const data = await getAgreementDetail(session.accessToken, loanId);
    return { data, session };
  } catch (error) {
    if (!(error instanceof HttpError) || error.status !== 401 || !session.refreshToken) {
      throw error;
    }
    const refreshed = await refreshSession(session.refreshToken);
    const nextSession: SessionTokens = {
      accessToken: refreshed.access_token,
      refreshToken: refreshed.refresh_token || session.refreshToken,
    };
    const data = await getAgreementDetail(nextSession.accessToken, loanId);
    return { data, session: nextSession };
  }
}

/**
 * Toggles lender flag on a loan (`toggle-loan-flag` edge function).
 * If the response omits `is_flagged`, pass `currentFlagged` so the client can invert locally.
 */
export async function toggleLoanFlag(
  accessToken: string,
  loanId: string,
  currentFlagged?: boolean,
): Promise<boolean> {
  const res = await fetch(`${SUPABASE_BASE_URL}/functions/v1/toggle-loan-flag`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      apikey: SUPABASE_ANON_KEY,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ loan_id: loanId.trim() }),
  });
  const json = (await parseJsonOrThrow(res)) as {
    success?: boolean;
    data?: { is_flagged?: boolean };
    is_flagged?: boolean;
    message?: string;
  };
  const fromBody =
    typeof json?.data?.is_flagged === 'boolean'
      ? json.data.is_flagged
      : typeof json?.is_flagged === 'boolean'
        ? json.is_flagged
        : undefined;
  if (typeof fromBody === 'boolean') {
    return fromBody;
  }
  if (json?.success === true && typeof currentFlagged === 'boolean') {
    return !currentFlagged;
  }
  throw new Error(typeof json?.message === 'string' ? json.message : 'Unable to update loan flag');
}

export async function toggleLoanFlagWithRefresh(
  session: SessionTokens,
  loanId: string,
  currentFlagged?: boolean,
): Promise<{ isFlagged: boolean; session: SessionTokens }> {
  try {
    const isFlagged = await toggleLoanFlag(session.accessToken, loanId, currentFlagged);
    return { isFlagged, session };
  } catch (error) {
    if (!(error instanceof HttpError) || error.status !== 401 || !session.refreshToken) {
      throw error;
    }
    const refreshed = await refreshSession(session.refreshToken);
    const nextSession: SessionTokens = {
      accessToken: refreshed.access_token,
      refreshToken: refreshed.refresh_token || session.refreshToken,
    };
    const isFlagged = await toggleLoanFlag(nextSession.accessToken, loanId, currentFlagged);
    return { isFlagged, session: nextSession };
  }
}

export interface SettleLoanPayload {
  loan_id: string;
}

/**
 * Marks loan as settled/closed in backend.
 * Backend should settle pending installments as part of closure.
 */
export async function settleLoan(accessToken: string, payload: SettleLoanPayload): Promise<void> {
  const res = await fetch(`${SUPABASE_BASE_URL}/functions/v1/close-loan`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      apikey: SUPABASE_ANON_KEY,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ loan_id: payload.loan_id.trim() }),
  });
  const json = (await parseJsonOrThrow(res)) as { success?: boolean; message?: string };
  if (json?.success !== true) {
    throw new Error(typeof json?.message === 'string' ? json.message : 'Unable to settle loan');
  }
}

export async function settleLoanWithRefresh(
  session: SessionTokens,
  payload: SettleLoanPayload,
): Promise<{ session: SessionTokens }> {
  try {
    await settleLoan(session.accessToken, payload);
    return { session };
  } catch (error) {
    if (!(error instanceof HttpError) || error.status !== 401 || !session.refreshToken) {
      throw error;
    }
    const refreshed = await refreshSession(session.refreshToken);
    const nextSession: SessionTokens = {
      accessToken: refreshed.access_token,
      refreshToken: refreshed.refresh_token || session.refreshToken,
    };
    await settleLoan(nextSession.accessToken, payload);
    return { session: nextSession };
  }
}

export interface PaymentHistoryLoanSnippet {
  id: string;
  title: string;
  lender_id: string;
  borrower_id: string;
  /** Present when API embeds borrower display name on the loan snippet. */
  borrower_name?: string | null;
  /** Alias some APIs use instead of `title`. */
  loan_title?: string | null;
}

export interface PaymentHistoryApiRow {
  id: string;
  loan_id: string;
  borrower_id: string;
  /** Top-level borrower name when API returns it on the payment row. */
  borrower_name?: string | null;
  amount: number;
  due_date: string;
  paid_at: string | null;
  created_at: string;
  remark: string | null;
  proof_url: string | string[] | null;
  is_rejected: boolean;
  rejected_reason: string | null;
  schedule_id: string | null;
  status: string;
  type: string;
  updated_at?: string;
  verification_status?: string | null;
  paid_amount?: number | null;
  loans?: PaymentHistoryLoanSnippet | null;
}

export interface UserNotificationItem {
  id: string;
  title: string;
  body: string;
  created_at: number;
  created_at_readable: string;
}

export interface UserNotificationsResult {
  total: number;
  notifications: UserNotificationItem[];
}

export interface PaymentsHistoryPagination {
  page: number;
  limit: number;
  total: number;
  total_pages: number;
  has_next?: boolean;
  has_prev?: boolean;
}

function parseUserNotificationItem(raw: unknown): UserNotificationItem | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;
  const id = String(r.id ?? '').trim();
  if (!id) return null;
  return {
    id,
    title: String(r.title ?? '').trim(),
    body: String(r.body ?? '').trim(),
    created_at: Number(r.created_at) || 0,
    created_at_readable: String(r.created_at_readable ?? '').trim(),
  };
}

export async function getUserNotifications(
  accessToken: string,
  payload: { user_id: string; limit?: number; offset?: number },
): Promise<UserNotificationsResult> {
  const res = await fetch(`${SUPABASE_BASE_URL}/functions/v1/get-user-notifications`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      apikey: SUPABASE_ANON_KEY,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      user_id: payload.user_id,
      limit: Math.max(1, Math.min(50, payload.limit ?? 10)),
      offset: Math.max(0, payload.offset ?? 0),
    }),
  });
  const json = (await parseJsonOrThrow(res)) as {
    total?: unknown;
    notifications?: unknown;
  };
  const rowsRaw = Array.isArray(json.notifications) ? json.notifications : [];
  const notifications = rowsRaw.map(parseUserNotificationItem).filter(Boolean) as UserNotificationItem[];
  return {
    total: Number(json.total) || notifications.length,
    notifications: dedupeRowsByStringKey(notifications, x => x.id),
  };
}

export async function getUserNotificationsWithRefresh(
  session: SessionTokens,
  payload: { user_id: string; limit?: number; offset?: number },
): Promise<{ data: UserNotificationsResult; session: SessionTokens }> {
  try {
    const data = await getUserNotifications(session.accessToken, payload);
    return { data, session };
  } catch (error) {
    if (!(error instanceof HttpError) || error.status !== 401 || !session.refreshToken) {
      throw error;
    }
    const refreshed = await refreshSession(session.refreshToken);
    const nextSession: SessionTokens = {
      accessToken: refreshed.access_token,
      refreshToken: refreshed.refresh_token || session.refreshToken,
    };
    const data = await getUserNotifications(nextSession.accessToken, payload);
    return { data, session: nextSession };
  }
}

export async function getPaymentsHistory(
  accessToken: string,
  params: { page?: number; limit?: number },
): Promise<{ data: PaymentHistoryApiRow[]; pagination: PaymentsHistoryPagination | null }> {
  const page = Math.max(1, params.page ?? 1);
  const limit = Math.min(50, Math.max(1, params.limit ?? 10));
  const q = new URLSearchParams({ page: String(page), limit: String(limit) });
  const res = await fetch(`${SUPABASE_BASE_URL}/functions/v1/payments-history?${q.toString()}`, {
    method: 'GET',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      apikey: SUPABASE_ANON_KEY,
      'Content-Type': 'application/json',
    },
  });
  const json = (await parseJsonOrThrow(res)) as {
    success?: boolean;
    data?: PaymentHistoryApiRow[];
    pagination?: PaymentsHistoryPagination;
    message?: string;
  };
  if (!json?.success || !Array.isArray(json.data)) {
    throw new Error(typeof json?.message === 'string' ? json.message : 'Failed to load payments history');
  }
  return { data: json.data, pagination: json.pagination ?? null };
}

export async function getPaymentsHistoryWithRefresh(
  session: SessionTokens,
  params: { page?: number; limit?: number },
): Promise<{
  data: PaymentHistoryApiRow[];
  pagination: PaymentsHistoryPagination | null;
  session: SessionTokens;
}> {
  try {
    const { data, pagination } = await getPaymentsHistory(session.accessToken, params);
    return { data, pagination, session };
  } catch (error) {
    if (!(error instanceof HttpError) || error.status !== 401 || !session.refreshToken) {
      throw error;
    }
    const refreshed = await refreshSession(session.refreshToken);
    const nextSession: SessionTokens = {
      accessToken: refreshed.access_token,
      refreshToken: refreshed.refresh_token || session.refreshToken,
    };
    const { data, pagination } = await getPaymentsHistory(nextSession.accessToken, params);
    return { data, pagination, session: nextSession };
  }
}

/** Same row shape as {@link PaymentHistoryApiRow}; returned by `upcoming-payments`. */
export type UpcomingPaymentApiRow = PaymentHistoryApiRow;

export async function getUpcomingPayments(
  accessToken: string,
  params: { page?: number; limit?: number },
): Promise<{ data: UpcomingPaymentApiRow[]; pagination: PaymentsHistoryPagination | null }> {
  const page = Math.max(1, params.page ?? 1);
  const limit = Math.min(50, Math.max(1, params.limit ?? 10));
  const q = new URLSearchParams({ page: String(page), limit: String(limit) });
  const res = await fetch(`${SUPABASE_BASE_URL}/functions/v1/upcoming-payments?${q.toString()}`, {
    method: 'GET',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      apikey: SUPABASE_ANON_KEY,
      'Content-Type': 'application/json',
    },
  });
  const json = (await parseJsonOrThrow(res)) as {
    success?: boolean;
    data?: UpcomingPaymentApiRow[];
    pagination?: PaymentsHistoryPagination;
    message?: string;
  };
  if (!json?.success || !Array.isArray(json.data)) {
    throw new Error(typeof json?.message === 'string' ? json.message : 'Failed to load upcoming payments');
  }
  return { data: json.data, pagination: json.pagination ?? null };
}

export async function getUpcomingPaymentsWithRefresh(
  session: SessionTokens,
  params: { page?: number; limit?: number },
): Promise<{
  data: UpcomingPaymentApiRow[];
  pagination: PaymentsHistoryPagination | null;
  session: SessionTokens;
}> {
  try {
    const { data, pagination } = await getUpcomingPayments(session.accessToken, params);
    return { data, pagination, session };
  } catch (error) {
    if (!(error instanceof HttpError) || error.status !== 401 || !session.refreshToken) {
      throw error;
    }
    const refreshed = await refreshSession(session.refreshToken);
    const nextSession: SessionTokens = {
      accessToken: refreshed.access_token,
      refreshToken: refreshed.refresh_token || session.refreshToken,
    };
    const { data, pagination } = await getUpcomingPayments(nextSession.accessToken, params);
    return { data, pagination, session: nextSession };
  }
}

/**
 * Loads `form_configs.config` where `form_id` equals the given id.
 * `formId` must match a row’s `key` from `loan_type_forms` (same value as `CreateAgreement` `loanTypeFormKey`).
 */
export async function getLoanFormConfig(accessToken: string, formId: string): Promise<unknown> {
  const safeFormId = encodeURIComponent(formId.trim());
  const res = await fetch(
    `${SUPABASE_BASE_URL}/rest/v1/form_configs?select=config&form_id=eq.${safeFormId}&is_active=eq.true&limit=1`,
    {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        apikey: SUPABASE_ANON_KEY,
        'Content-Type': 'application/json',
      },
    },
  );
  const json = await parseJsonOrThrow(res);
  const rows = Array.isArray(json) ? (json as FormConfigResponse[]) : [];
  return rows[0]?.config ?? null;
}

export async function getLoanFormConfigWithRefresh(
  session: SessionTokens,
  formId: string,
): Promise<{ config: unknown; session: SessionTokens }> {
  try {
    const config = await getLoanFormConfig(session.accessToken, formId);
    return { config, session };
  } catch (error) {
    if (!(error instanceof HttpError) || error.status !== 401 || !session.refreshToken) {
      throw error;
    }
    const refreshed = await refreshSession(session.refreshToken);
    const nextSession: SessionTokens = {
      accessToken: refreshed.access_token,
      refreshToken: refreshed.refresh_token || session.refreshToken,
    };
    const config = await getLoanFormConfig(nextSession.accessToken, formId);
    return { config, session: nextSession };
  }
}

export async function getLoanTypeForms(accessToken: string): Promise<LoanTypeForm[]> {
  const res = await fetch(`${SUPABASE_BASE_URL}/rest/v1/loan_type_forms?select=*&order=created_at.desc`, {
    method: 'GET',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      apikey: SUPABASE_ANON_KEY,
      'Content-Type': 'application/json',
    },
  });
  const json = await parseJsonOrThrow(res);
  return Array.isArray(json) ? (json as LoanTypeForm[]) : [];
}

export async function getLoanTypeFormsWithRefresh(
  session: SessionTokens,
): Promise<{ forms: LoanTypeForm[]; session: SessionTokens }> {
  try {
    const forms = await getLoanTypeForms(session.accessToken);
    return { forms, session };
  } catch (error) {
    if (!(error instanceof HttpError) || error.status !== 401 || !session.refreshToken) {
      throw error;
    }
    const refreshed = await refreshSession(session.refreshToken);
    const nextSession: SessionTokens = {
      accessToken: refreshed.access_token,
      refreshToken: refreshed.refresh_token || session.refreshToken,
    };
    const forms = await getLoanTypeForms(nextSession.accessToken);
    return { forms, session: nextSession };
  }
}

export type RemindersQueryRole = 'lender' | 'admin';

export interface LenderReminderApiRow {
  reminder_id: string;
  loan_id: string;
  loan_title: string;
  lender_name: string;
  lender_phone: string;
  borrower_name: string;
  borrower_phone: string;
  due_date: string;
  message: string;
  is_read: boolean;
  label: string;
}

export interface GetRemindersResult {
  role: string;
  overdue: LenderReminderApiRow[];
  upcoming: LenderReminderApiRow[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    total_pages: number;
  };
}

function parseLenderReminderRow(raw: unknown): LenderReminderApiRow | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;
  const reminder_id = String(r.reminder_id ?? '').trim();
  const loan_id = String(r.loan_id ?? '').trim();
  if (!reminder_id || !loan_id) return null;
  return {
    reminder_id,
    loan_id,
    loan_title: String(r.loan_title ?? '').trim(),
    lender_name: String(r.lender_name ?? '').trim(),
    lender_phone: String(r.lender_phone ?? '').trim(),
    borrower_name: String(r.borrower_name ?? '').trim(),
    borrower_phone: String(r.borrower_phone ?? '').trim(),
    due_date: String(r.due_date ?? '').trim(),
    message: String(r.message ?? '').trim(),
    is_read: Boolean(r.is_read),
    label: String(r.label ?? '').trim(),
  };
}

function parseReminderList(raw: unknown): LenderReminderApiRow[] {
  if (!Array.isArray(raw)) return [];
  return raw.map(parseLenderReminderRow).filter(Boolean) as LenderReminderApiRow[];
}

export async function getReminders(
  accessToken: string,
  params: { page?: number; role?: RemindersQueryRole },
): Promise<GetRemindersResult> {
  const page = params.page ?? 1;
  const q = new URLSearchParams({ page: String(page) });
  if (params.role) {
    q.set('role', params.role);
  }
  const res = await fetch(`${SUPABASE_BASE_URL}/functions/v1/get-reminders?${q}`, {
    method: 'GET',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
  });
  const json = await parseJsonOrThrow(res);
  if (!json?.success || json?.data == null || typeof json.data !== 'object') {
    throw new Error('Failed to load reminders');
  }
  const data = json.data as { overdue?: unknown; upcoming?: unknown };
  const pag = (json.pagination ?? {}) as Record<string, unknown>;
  return {
    role: String(json.role ?? params.role ?? ''),
    overdue: parseReminderList(data.overdue),
    upcoming: parseReminderList(data.upcoming),
    pagination: {
      page: Number(pag.page ?? page),
      limit: Number(pag.limit ?? 10),
      total: Number(pag.total ?? 0),
      total_pages: Number(pag.total_pages ?? 0),
    },
  };
}

export async function getRemindersWithRefresh(
  session: SessionTokens,
  params: { page?: number; role?: RemindersQueryRole },
): Promise<{ data: GetRemindersResult; session: SessionTokens }> {
  try {
    const data = await getReminders(session.accessToken, params);
    return { data, session };
  } catch (error) {
    if (!(error instanceof HttpError) || error.status !== 401 || !session.refreshToken) {
      throw error;
    }
    const refreshed = await refreshSession(session.refreshToken);
    const nextSession: SessionTokens = {
      accessToken: refreshed.access_token,
      refreshToken: refreshed.refresh_token || session.refreshToken,
    };
    const data = await getReminders(nextSession.accessToken, params);
    return { data, session: nextSession };
  }
}

export async function fetchIndiaStates(): Promise<string[]> {
  const res = await fetch('https://countriesnow.space/api/v0.1/countries/states', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      country: 'India',
    }),
  });
  const json = await parseJsonOrThrow(res);
  const rawStates = Array.isArray(json?.data?.states)
    ? (json.data.states as Array<{ name?: string }>)
    : [];
  const states = rawStates.map(s => (s?.name ?? '').trim()).filter(Boolean);
  return Array.from(new Set(states)).sort((a: string, b: string) => a.localeCompare(b));
}

export async function fetchIndiaCitiesByState(state: string): Promise<string[]> {
  const res = await fetch('https://countriesnow.space/api/v0.1/countries/state/cities', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      country: 'India',
      state,
    }),
  });
  const json = await parseJsonOrThrow(res);
  const rawCities = Array.isArray(json?.data) ? (json.data as string[]) : [];
  const cities = rawCities.map(c => c.trim()).filter(Boolean);
  return Array.from(new Set(cities)).sort((a: string, b: string) => a.localeCompare(b));
}

/**
 * Supabase Storage bucket used for collateral images, consent documents, etc.
 *
 * If uploads fail with "Bucket not found", create this bucket in the Supabase project
 * linked to `SUPABASE_BASE_URL`: Dashboard → Storage → New bucket → name it `loan_documents`
 * (or change `COLLATERAL_STORAGE_BUCKET` below to match your bucket).
 * - Enable "Public bucket" if you use `collateralPublicUrl` (public object URLs).
 * - Or keep it private and add RLS policies + signed URLs later.
 * - Add policies so `authenticated` can INSERT (and optionally SELECT) under `storage.objects`
 *   for `bucket_id = '<this name>'`.
 *
 * If your project uses a different bucket name, change only this constant to match.
 */
export const COLLATERAL_STORAGE_BUCKET = 'loan_documents';

export function collateralPublicUrl(storagePath: string): string {
  const path = storagePath.replace(/^\/+/, '');
  return `${SUPABASE_BASE_URL}/storage/v1/object/public/${COLLATERAL_STORAGE_BUCKET}/${path}`;
}

async function uploadCollateralObject(
  accessToken: string,
  storagePath: string,
  fileUri: string,
  contentType: string,
): Promise<void> {
  let fileRes: Response;
  try {
    fileRes = await fetch(fileUri);
  } catch (e) {
    console.error('[storage upload] Failed to read local file', {
      message: e instanceof Error ? e.message : String(e),
      uriPrefix: fileUri.slice(0, 96),
    });
    throw e instanceof Error ? e : new Error(String(e));
  }
  if (!fileRes.ok) {
    console.error('[storage upload] Local file response not OK', {
      status: fileRes.status,
      uriPrefix: fileUri.slice(0, 96),
    });
    throw new Error('Could not read the selected image');
  }
  const blob = await fileRes.blob();
  const res = await fetch(
    `${SUPABASE_BASE_URL}/storage/v1/object/${COLLATERAL_STORAGE_BUCKET}/${storagePath}`,
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        apikey: SUPABASE_ANON_KEY,
        'Content-Type': contentType || 'image/jpeg',
        'x-upsert': 'false',
      },
      body: blob,
    },
  );
  if (!res.ok) {
    let message = `Upload failed (${res.status})`;
    try {
      const errJson = await res.json();
      message = errJson?.message || errJson?.error || errJson?.statusCode || message;
    } catch {
      const t = await res.text();
      if (t) message = t.slice(0, 200);
    }
    const text = String(message);
    if (/bucket not found/i.test(text)) {
      message = `${text}. Create a Storage bucket named "${COLLATERAL_STORAGE_BUCKET}" in this Supabase project (Storage → New bucket), or set COLLATERAL_STORAGE_BUCKET in src/auth/api.ts to your existing bucket name.`;
    }
    console.error('[storage upload] Supabase Storage rejected upload', {
      bucket: COLLATERAL_STORAGE_BUCKET,
      path: storagePath,
      contentType,
      status: res.status,
      message: String(message),
    });
    throw new HttpError(res.status, String(message));
  }
}

/**
 * Uploads a gallery-selected image to Supabase Storage and returns its public URL.
 * Refreshes the session once on 401 (caller should persist new tokens via setAuthTokens).
 */
export async function uploadCollateralImageWithRefresh(
  session: SessionTokens,
  fileUri: string,
  mimeType: string,
  fileName?: string | null,
  storageSubfolder: string = 'agreements',
): Promise<{ publicUrl: string; path: string; session: SessionTokens }> {
  const extFromName = fileName?.match(/\.([a-z0-9]+)$/i)?.[1]?.toLowerCase();
  const ext =
    extFromName ||
    (mimeType.includes('png') ? 'png' : mimeType.includes('webp') ? 'webp' : 'jpg');
  const folder = storageSubfolder.replace(/^\/+|\/+$/g, '') || 'agreements';
  const storagePath = `${folder}/${Date.now()}-${Math.random().toString(36).slice(2, 10)}.${ext}`;
  const type = mimeType || 'image/jpeg';

  const run = async (tok: string) => {
    await uploadCollateralObject(tok, storagePath, fileUri, type);
  };

  try {
    await run(session.accessToken);
    return { publicUrl: collateralPublicUrl(storagePath), path: storagePath, session };
  } catch (error) {
    if (!(error instanceof HttpError) || error.status !== 401 || !session.refreshToken) {
      if (!(error instanceof HttpError)) {
        console.error('[storage upload] uploadCollateralImageWithRefresh unexpected error', {
          message: error instanceof Error ? error.message : String(error),
          mimeType: type,
          storagePath,
        });
      }
      throw error;
    }
    const refreshed = await refreshSession(session.refreshToken);
    const nextSession: SessionTokens = {
      accessToken: refreshed.access_token,
      refreshToken: refreshed.refresh_token || session.refreshToken,
    };
    await run(nextSession.accessToken);
    return { publicUrl: collateralPublicUrl(storagePath), path: storagePath, session: nextSession };
  }
}

export async function lookupIndianPincode(pincode: string): Promise<PincodeLookupResult | null> {
  const normalized = pincode.replace(/\D/g, '').slice(0, 6);
  if (normalized.length !== 6) {
    return null;
  }
  const res = await fetch(`https://api.postalpincode.in/pincode/${normalized}`);
  const json = await parseJsonOrThrow(res);
  const first = Array.isArray(json) ? json[0] : null;
  const postOffice = first?.PostOffice?.[0];
  if (!postOffice) {
    return null;
  }
  const city = (postOffice.District ?? postOffice.Name ?? '').trim();
  const state = (postOffice.State ?? '').trim();
  if (!city || !state) {
    return null;
  }
  return { city, state };
}

