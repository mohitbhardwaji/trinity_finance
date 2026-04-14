export type AgreementStatus = 'Active' | 'Completed' | 'Overdue' | 'Disputed';
export type AgreementModel =
  | 'Interest First + Installment Principal'
  | 'Periodic Interest + Flexible Principal'
  | 'Profit Sharing';
export type UserRole = 'Lender' | 'Borrower';

export type PaymentStatus = 'Pending' | 'Accepted' | 'Rejected';

export interface Party {
  id: string;
  name: string;
  phone: string;
}

export interface PaymentItem {
  id: string;
  dueDate: string;
  amount: number;
  /** How the instalment was paid, e.g. Bank transfer, UPI */
  method?: string;
  note?: string;
  proofUri?: string;
  status: PaymentStatus;
  submittedBy: string;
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
  createdAt: string;
  lender: Party;
  borrower: Party;
  collateral?: string;
  acceptedByBoth: boolean;
  payments: PaymentItem[];
}

export type LoginPersona = 'Lender' | 'Borrower';

/** Trust / risk band shown as a color on the borrowers list and dashboard. */
export type BorrowerTrustLevel = 'green' | 'blue' | 'yellow' | 'orange' | 'red';

export interface BorrowerLensEntry {
  flagged: boolean;
  trustLevel: BorrowerTrustLevel;
}

export interface AuthState {
  isLoggedIn: boolean;
  /** Dashboard and quick actions emphasize this lens after login. */
  persona: LoginPersona;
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
