export type AgreementStatus = 'Active' | 'Completed' | 'Overdue' | 'Disputed';
export type AgreementModel =
  | 'Interest First + Installment Principal'
  | 'Periodic Interest + Flexible Principal'
  | 'Profit Sharing';
export type UserRole = 'Lender' | 'Borrower';

export type PaymentStatus = 'Pending' | 'Accepted' | 'Rejected';

/** Loan payment row lifecycle from API (`payments[].status`). */
export type PaymentRecordStatus = 'pending' | 'paid' | 'partial' | 'overdue';

export interface Party {
  id: string;
  name: string;
  phone: string;
}

export interface PaymentItem {
  id: string;
  dueDate: string;
  amount: number;
  /** Actual amount borrower paid for this payment row. */
  paidAmount?: number;
  /** How the instalment was paid, e.g. Bank transfer, UPI */
  method?: string;
  /** From API schedule row when present (1-based). */
  installmentNo?: number;
  /** e.g. interest, principal, mixed — from agreement detail timeline */
  installmentType?: string;
  note?: string;
  proofUri?: string;
  /** All proof URLs when API returns `proof_url` as an array. */
  proofUrls?: string[];
  status: PaymentStatus;
  submittedBy: string;
  /** Lender verification state from API when present (e.g. pending). */
  verificationStatus?: string;
  /** Raw payment lifecycle from agreement detail API. */
  recordStatus?: PaymentRecordStatus;
}

/** Loan schedule row from agreement detail `timeline` (due dates / amounts). Not borrower payment submissions. */
export interface ScheduleInstallmentItem {
  id: string;
  dueDate: string;
  amount: number;
  installmentNo?: number;
  installmentType?: string;
  status: PaymentStatus;
  /** When API returns `overdue` etc., used for StatusPill label. */
  statusLabel?: string;
}

export interface Agreement {
  id: string;
  title: string;
  model: AgreementModel;
  status: AgreementStatus;
  principal: number;
  interestOrProfitPercent: number;
  penaltyPercent: number;
  timelineMonths: number;
  /** Paid installments from list API; used for progress bar (not calendar months). */
  completedInstallments?: number;
  createdAt: string;
  /** Loan due / end date when provided by list/detail APIs. */
  dueDate?: string;
  lender: Party;
  borrower: Party;
  collateral?: string;
  /** Public Supabase Storage URL for an optional collateral photo */
  collateralImageUrl?: string;
  acceptedByBoth: boolean;
  /** Borrower/lender submitted payment records (proof, remarks). */
  payments: PaymentItem[];
  /** When set (e.g. from agreement detail API), instalment schedule from `timeline`; keep separate from `payments`. */
  scheduleInstallments?: ScheduleInstallmentItem[];
  /** Lender-only: from `is_flagged` on list/detail APIs. */
  isFlagged?: boolean;
}

export type LoginPersona = 'Lender' | 'Borrower';

/** Trust / risk band shown as a color on the borrowers list and dashboard. */
export type BorrowerTrustLevel = 'green' | 'blue' | 'yellow' | 'orange' | 'red';

export interface BorrowerLensEntry {
  flagged: boolean;
  trustLevel: BorrowerTrustLevel;
}

/** Supabase `profile.role` for edge functions (e.g. get-reminders distinguishes admin vs lender). */
export type AuthBackendRole = 'lender' | 'borrower' | 'admin';

export interface AuthState {
  isLoggedIn: boolean;
  /** Dashboard and quick actions emphasize this lens after login. */
  persona: LoginPersona;
  accessToken?: string;
  refreshToken?: string;
  phone?: string;
  backendRole?: AuthBackendRole;
  onboardingCompleted: boolean;
  isVerified: boolean;
  fullName?: string;
  email?: string;
  address?: {
    home?: string;
    street?: string;
    landmark?: string;
    city?: string;
    state?: string;
    pincode?: string;
  };
}

/** Reminder your lender sent you (WhatsApp / in-app); demo inbox until a backend exists. */
export interface BorrowerReminderNotice {
  id: string;
  borrowerId: string;
  agreementId: string;
  agreementTitle: string;
  lenderName: string;
  sentAt: string;
  channel: 'WhatsApp' | 'In-app';
  body: string;
  relatedPaymentId?: string;
}

export interface AppStateShape {
  currentUserId: string;
  agreements: Agreement[];
  auth: AuthState;
  /** Per-borrower (counterparty id) flags & trust when you are the lender */
  borrowerLens: Record<string, BorrowerLensEntry>;
  /** Lender-originated reminders shown on the borrower Reminders tab */
  borrowerReminderNotices: BorrowerReminderNotice[];
}
