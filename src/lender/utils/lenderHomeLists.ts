import type { PaymentHistoryApiRow } from '../../auth/api';
import type { Agreement } from '../../types';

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
export function mapPaymentHistoryApiRow(r: PaymentHistoryApiRow): UpcomingPayRow {
  const loan = r.loans;
  const paid = r.paid_amount;
  const displayAmount =
    typeof paid === 'number' && !Number.isNaN(paid) && paid > 0 ? paid : Number(r.amount) || 0;
  const statusLabel = titleCaseToken(String(r.status || 'payment'));
  return {
    agreementId: r.loan_id,
    agreementTitle: loan?.title?.trim() || 'Loan',
    borrowerName: '',
    paymentId: r.id,
    dueDate: r.due_date,
    amount: displayAmount,
    statusLabel,
    paidAt: r.paid_at,
  };
}

/** Maps `upcoming-payments` rows — uses scheduled `amount`, not paid portion. */
export function mapUpcomingPaymentApiRow(r: PaymentHistoryApiRow): UpcomingPayRow {
  const base = mapPaymentHistoryApiRow(r);
  return {
    ...base,
    amount: Number(r.amount) || 0,
  };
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
