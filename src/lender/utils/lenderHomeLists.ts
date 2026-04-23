import type {
  LenderDashboardFocusRow,
  LenderDashboardRecentReceivedPaymentRow,
  LenderDashboardUpcomingPaymentRow,
  PaymentHistoryApiRow,
} from '../../auth/api';
import type { Agreement } from '../../types';

export type MapPaymentHistoryOptions = {
  resolveBorrowerByLoanId?: (loanId: string) => string | undefined;
};

function pickBorrowerNameFromHistoryRow(r: PaymentHistoryApiRow): string {
  const top = String(r.borrower_name ?? '').trim();
  if (top) return top;
  const loan = r.loans;
  if (loan && typeof loan === 'object') {
    const l = loan as unknown as Record<string, unknown>;
    const fromLoan = String(l.borrower_name ?? '').trim();
    if (fromLoan) return fromLoan;
    const borrower = l.borrower;
    if (borrower && typeof borrower === 'object') {
      const nm = String((borrower as Record<string, unknown>).name ?? '').trim();
      if (nm) return nm;
    }
    const users = l.users;
    if (users && typeof users === 'object') {
      const nm = String((users as Record<string, unknown>).name ?? '').trim();
      if (nm) return nm;
    }
  }
  return '';
}

/** Fill missing `borrowerName` using in-app agreements (same ids as `loan_id`). */
export function enrichPaymentRowsBorrowerFromAgreements(
  rows: UpcomingPayRow[],
  agreements: Agreement[],
): UpcomingPayRow[] {
  if (rows.length === 0 || agreements.length === 0) return rows;
  const byLoan = new Map<string, string>();
  for (const a of agreements) {
    const n = (a.borrower?.name ?? '').trim();
    if (n) byLoan.set(a.id, n);
  }
  return rows.map(row => {
    if ((row.borrowerName ?? '').trim()) return row;
    const fromAg = byLoan.get(row.agreementId);
    return fromAg ? { ...row, borrowerName: fromAg } : row;
  });
}

export function makeBorrowerNameResolverFromAgreements(agreements: Agreement[]): (loanId: string) => string | undefined {
  const byLoan = new Map<string, string>();
  for (const a of agreements) {
    const n = (a.borrower?.name ?? '').trim();
    if (n) byLoan.set(a.id, n);
  }
  return (loanId: string) => byLoan.get(loanId);
}

/** Drops duplicate agreement ids (bad Redux/API merges) so list keys stay unique. */
export function dedupeAgreementsById(agreements: Agreement[]): Agreement[] {
  const seen = new Set<string>();
  return agreements.filter(a => {
    if (seen.has(a.id)) return false;
    seen.add(a.id);
    return true;
  });
}

export function lenderAgreementsForCurrentUser(agreements: Agreement[], currentUserId: string): Agreement[] {
  return dedupeAgreementsById(agreements.filter(a => a.lender.id === currentUserId));
}

export type UpcomingPayRow = {
  agreementId: string;
  agreementTitle: string;
  borrowerName: string;
  paymentId: string;
  dueDate: string;
  amount: number;
  /** From `payments-history` API. */
  statusLabel?: string;
  paidAt?: string | null;
};

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const;
const MONTHS_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'] as const;

export function startOfDay(d: Date): Date {
  const x = new Date(d.getTime());
  x.setHours(0, 0, 0, 0);
  return x;
}

export function parseLocalDay(iso: string): Date {
  const parts = iso.split('-').map(Number);
  if (parts.length !== 3 || parts.some(n => Number.isNaN(n))) {
    return startOfDay(new Date(iso));
  }
  const [y, m, day] = parts;
  return startOfDay(new Date(y, m - 1, day));
}

export function formatDueLabel(iso: string): string {
  const d = parseLocalDay(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return `${WEEKDAYS[d.getDay()]}, ${d.getDate()} ${MONTHS_SHORT[d.getMonth()]}, ${d.getFullYear()}`;
}

export function formatPaidAtLabel(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function titleCaseToken(raw: string): string {
  const s = raw.trim().toLowerCase();
  if (!s) return 'Payment';
  return s.slice(0, 1).toUpperCase() + s.slice(1);
}

/** Maps `payments-history` rows for home / received lists. */
export function mapPaymentHistoryApiRow(
  r: PaymentHistoryApiRow,
  options?: MapPaymentHistoryOptions,
): UpcomingPayRow {
  const loan = r.loans;
  const paid = r.paid_amount;
  const displayAmount =
    typeof paid === 'number' && !Number.isNaN(paid) && paid > 0 ? paid : Number(r.amount) || 0;
  const statusLabel = titleCaseToken(String(r.status || 'payment'));
  let borrowerName = pickBorrowerNameFromHistoryRow(r);
  if (!borrowerName) {
    borrowerName = String(options?.resolveBorrowerByLoanId?.(r.loan_id) ?? '').trim();
  }
  const loanTitle =
    String(loan?.title ?? '').trim() ||
    String(loan?.loan_title ?? '').trim() ||
    String((r as { loan_title?: unknown }).loan_title ?? '').trim() ||
    'Loan';
  return {
    agreementId: r.loan_id,
    agreementTitle: loanTitle,
    borrowerName,
    paymentId: r.id,
    dueDate: r.due_date,
    amount: displayAmount,
    statusLabel,
    paidAt: r.paid_at,
  };
}

/** Primary line `Borrower - Loan` when both are known; single line otherwise. */
export function formatPaymentRowDisplay(row: UpcomingPayRow): { primaryTitle: string; avatarLabel: string } {
  const loanTitle = (row.agreementTitle || '').trim() || 'Loan';
  const borrower = (row.borrowerName || '').trim();
  const primaryTitle =
    borrower && loanTitle ? `${borrower} - ${loanTitle}` : borrower || loanTitle;
  const avatarLabel = borrower || loanTitle;
  return { primaryTitle, avatarLabel };
}

/** Maps `upcoming-payments` rows — uses scheduled `amount`, not paid portion. */
export function mapUpcomingPaymentApiRow(
  r: PaymentHistoryApiRow,
  options?: MapPaymentHistoryOptions,
): UpcomingPayRow {
  const base = mapPaymentHistoryApiRow(r, options);
  return {
    ...base,
    amount: Number(r.amount) || 0,
  };
}

function normKeyPart(s: string): string {
  return s.trim().toLowerCase().replace(/\s+/g, ' ');
}

function dueDayFromIso(iso: string): string {
  const d = String(iso ?? '').trim();
  if (!d) return '';
  if (d.length >= 10 && d[4] === '-') return d.slice(0, 10);
  const t = new Date(d);
  if (!Number.isNaN(t.getTime())) {
    const y = t.getFullYear();
    const m = String(t.getMonth() + 1).padStart(2, '0');
    const day = String(t.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  }
  return d.slice(0, 10);
}

function resolveLoanIdFromDashboardFocus(
  borrowerName: string,
  loanTitle: string,
  dueDate: string | undefined,
  focus: LenderDashboardFocusRow[],
): string {
  const bn = normKeyPart(borrowerName);
  const lt = normKeyPart(loanTitle);
  const dd = dueDate ? dueDayFromIso(dueDate) : '';
  for (const f of focus) {
    if (normKeyPart(f.borrower_name) !== bn) continue;
    if (normKeyPart(f.loan_name) !== lt) continue;
    if (dd && dueDayFromIso(f.due_date) !== dd) continue;
    const id = String(f.loan_id ?? '').trim();
    if (id) return id;
  }
  return '';
}

function resolveLoanIdFromAgreements(borrowerName: string, loanTitle: string, agreements: Agreement[]): string {
  const bn = normKeyPart(borrowerName);
  const lt = normKeyPart(loanTitle);
  const a = agreements.find(
    x => normKeyPart(x.borrower.name) === bn && normKeyPart(x.title) === lt,
  );
  return a ? String(a.id).trim() : '';
}

/** Maps `lender-dashboard` → `upcoming_payments` to list rows (`loan_id` optional on API). */
export function mapDashboardUpcomingPaymentsToPayRows(
  upcoming: LenderDashboardUpcomingPaymentRow[] | undefined,
  focus: LenderDashboardFocusRow[] | undefined,
  agreements: Agreement[],
): UpcomingPayRow[] {
  const focusList = focus ?? [];
  const list = upcoming ?? [];
  return list.map(r => {
    const loanIdDirect = String(r.loan_id ?? '').trim();
    const dueRaw = String(r.due_date ?? '');
    const loanId =
      loanIdDirect ||
      resolveLoanIdFromDashboardFocus(r.borrower_name, r.loan_title, dueRaw, focusList) ||
      resolveLoanIdFromAgreements(r.borrower_name, r.loan_title, agreements);
    return {
      agreementId: loanId,
      agreementTitle: String(r.loan_title ?? '').trim() || 'Loan',
      borrowerName: String(r.borrower_name ?? '').trim(),
      paymentId: String(r.payment_id ?? '').trim(),
      dueDate: dueDayFromIso(dueRaw),
      amount: Number(r.amount) || 0,
      statusLabel: titleCaseToken(String(r.status ?? 'pending')),
    };
  });
}

/** Maps `lender-dashboard` → `recent_received_payments` to list rows. */
export function mapDashboardRecentReceivedToPayRows(
  received: LenderDashboardRecentReceivedPaymentRow[] | undefined,
  focus: LenderDashboardFocusRow[] | undefined,
  agreements: Agreement[],
): UpcomingPayRow[] {
  const focusList = focus ?? [];
  const list = received ?? [];
  return list.map(r => {
    const loanIdDirect = String(r.loan_id ?? '').trim();
    const loanId =
      loanIdDirect ||
      resolveLoanIdFromDashboardFocus(r.borrower_name, r.loan_title, undefined, focusList) ||
      resolveLoanIdFromAgreements(r.borrower_name, r.loan_title, agreements);
    const paid = r.paid_amount;
    const fallbackAmt = r.amount;
    const amount =
      typeof paid === 'number' && !Number.isNaN(paid) && paid > 0
        ? paid
        : typeof fallbackAmt === 'number' && !Number.isNaN(fallbackAmt) && fallbackAmt > 0
          ? fallbackAmt
          : 0;
    const paidAt = r.paid_at != null && String(r.paid_at).trim() ? String(r.paid_at) : null;
    const dueDate = paidAt ? dueDayFromIso(paidAt) : '';
    return {
      agreementId: loanId,
      agreementTitle: String(r.loan_title ?? '').trim() || 'Loan',
      borrowerName: String(r.borrower_name ?? '').trim(),
      paymentId: String(r.payment_id ?? '').trim(),
      dueDate,
      amount,
      statusLabel: titleCaseToken(String(r.status ?? 'paid')),
      paidAt,
    };
  });
}

export function buildUpcomingPaymentRows(lenderAgreements: Agreement[]): UpcomingPayRow[] {
  const rows: UpcomingPayRow[] = [];
  lenderAgreements.forEach(a => {
    a.payments.forEach(p => {
      if (p.status !== 'Pending') return;
      rows.push({
        agreementId: a.id,
        agreementTitle: a.title,
        borrowerName: a.borrower.name,
        paymentId: p.id,
        dueDate: p.dueDate,
        amount: p.amount,
      });
    });
  });
  return rows.sort((x, y) => {
    const dx = parseLocalDay(x.dueDate).getTime() - parseLocalDay(y.dueDate).getTime();
    if (dx !== 0) return dx;
    return x.agreementTitle.localeCompare(y.agreementTitle);
  });
}

export function buildReceivedPaymentRows(lenderAgreements: Agreement[]): UpcomingPayRow[] {
  const rows: UpcomingPayRow[] = [];
  lenderAgreements.forEach(a => {
    a.payments.forEach(p => {
      if (p.status !== 'Accepted') return;
      rows.push({
        agreementId: a.id,
        agreementTitle: a.title,
        borrowerName: a.borrower.name,
        paymentId: p.id,
        dueDate: p.dueDate,
        amount: p.amount,
      });
    });
  });
  return rows.sort((x, y) => {
    const dx = parseLocalDay(y.dueDate).getTime() - parseLocalDay(x.dueDate).getTime();
    if (dx !== 0) return dx;
    return x.agreementTitle.localeCompare(y.agreementTitle);
  });
}

export type AgreementPendingSummary = {
  agreement: Agreement;
  pendingTotal: number;
  nextDue: string;
};

/** Agreements with at least one pending payment, earliest due first. */
export function agreementsWithPendingSorted(lenderAgreements: Agreement[]): AgreementPendingSummary[] {
  const out: AgreementPendingSummary[] = [];
  for (const a of lenderAgreements) {
    const pending = a.payments.filter(p => p.status === 'Pending');
    if (pending.length === 0) continue;
    let nextDue = pending[0];
    for (let i = 1; i < pending.length; i++) {
      if (pending[i].dueDate < nextDue.dueDate) nextDue = pending[i];
    }
    const pendingTotal = pending.reduce((s, p) => s + p.amount, 0);
    out.push({ agreement: a, pendingTotal, nextDue: nextDue.dueDate });
  }
  return out.sort((x, y) => x.nextDue.localeCompare(y.nextDue));
}

export function uniqueBorrowersFromAgreements(lenderAgreements: Agreement[]): { id: string; name: string }[] {
  const map = new Map<string, { id: string; name: string }>();
  lenderAgreements.forEach(a => {
    const b = a.borrower;
    if (!map.has(b.id)) map.set(b.id, { id: b.id, name: b.name });
  });
  return Array.from(map.values()).sort((x, y) => x.name.localeCompare(y.name));
}
