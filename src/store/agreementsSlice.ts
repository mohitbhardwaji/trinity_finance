import { createSlice, PayloadAction } from '@reduxjs/toolkit';
import {
  Agreement,
  AppStateShape,
  AuthBackendRole,
  BorrowerLensEntry,
  BorrowerReminderNotice,
  BorrowerTrustLevel,
  PaymentItem,
  UserRole,
} from '../types';
import { normalizeBorrowerLensRecord, normalizeBorrowerTrustLevel } from '../utils/borrowerTrust';

/** In-app access is only “verified” when onboarding is complete (even if the API flags verified earlier). */
function effectiveIsVerified(isVerified: boolean, onboardingCompleted: boolean): boolean {
  return Boolean(isVerified && onboardingCompleted);
}

/** YYYY-MM-DD relative to today so reminders / overdue stay realistic in demos. */
function seedDate(dayOffset: number): string {
  const d = new Date();
  d.setDate(d.getDate() + dayOffset);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

const seedData: Agreement[] = [
  {
    id: 'agr-1',
    title: 'Rohan - Working Capital',
    model: 'Interest First + Installment Principal',
    status: 'Active',
    principal: 150000,
    interestOrProfitPercent: 12,
    penaltyPercent: 2,
    timelineMonths: 10,
    createdAt: new Date().toISOString(),
    lender: { id: 'user-1', name: 'You', phone: '+91 9000011111' },
    borrower: { id: 'user-2', name: 'Rohan Singh', phone: '+91 9000022222' },
    collateral: 'Gold chain (25g)',
    acceptedByBoth: true,
    payments: [
      {
        id: 'pay-1a',
        dueDate: '2026-01-08',
        amount: 10000,
        method: 'UPI',
        note: 'Opening instalment',
        proofUri: 'https://example.com/payment-proof-sample',
        status: 'Accepted',
        submittedBy: 'user-2',
      },
      {
        id: 'pay-1b',
        dueDate: '2026-02-10',
        amount: 12000,
        method: 'UPI',
        note: 'Ref ID 9988776655',
        status: 'Accepted',
        submittedBy: 'user-2',
      },
      {
        id: 'pay-2',
        dueDate: '2026-03-15',
        amount: 18000,
        method: 'Bank transfer',
        status: 'Accepted',
        submittedBy: 'user-2',
      },
      {
        id: 'pay-apr',
        dueDate: '2026-04-16',
        amount: 15000,
        method: 'UPI',
        proofUri: 'https://example.com/apr-receipt',
        note: 'Paid on 14 Apr',
        status: 'Pending',
        submittedBy: 'user-2',
      },
      {
        id: 'pay-may',
        dueDate: '2026-05-16',
        amount: 15000,
        method: 'Bank transfer',
        status: 'Pending',
        submittedBy: 'user-2',
      },
      {
        id: 'pay-jun',
        dueDate: '2026-06-16',
        amount: 15000,
        status: 'Pending',
        submittedBy: 'user-2',
      },
      {
        id: 'pay-jul',
        dueDate: '2026-07-16',
        amount: 15000,
        status: 'Pending',
        submittedBy: 'user-2',
      },
      {
        id: 'pay-aug',
        dueDate: '2026-08-16',
        amount: 15000,
        note: 'Includes interest adjustment',
        status: 'Pending',
        submittedBy: 'user-2',
      },
      {
        id: 'pay-sep',
        dueDate: '2026-09-16',
        amount: 12000,
        status: 'Pending',
        submittedBy: 'user-2',
      },
    ],
  },
  {
    id: 'agr-2',
    title: 'Aditi - Seasonal Stock',
    model: 'Profit Sharing',
    status: 'Overdue',
    principal: 200000,
    interestOrProfitPercent: 18,
    penaltyPercent: 3,
    timelineMonths: 12,
    createdAt: new Date().toISOString(),
    lender: { id: 'user-3', name: 'Aditi Shah', phone: '+91 9000033333' },
    borrower: { id: 'user-1', name: 'You', phone: '+91 9000011111' },
    collateral: 'Warehouse inventory',
    acceptedByBoth: true,
    payments: [
      {
        id: 'pay-3',
        dueDate: '2026-04-05',
        amount: 12000,
        status: 'Pending',
        submittedBy: 'user-1',
      },
    ],
  },
  {
    id: 'agr-3',
    title: 'Priya - Shop expansion',
    model: 'Periodic Interest + Flexible Principal',
    status: 'Active',
    principal: 85000,
    interestOrProfitPercent: 14,
    penaltyPercent: 2,
    timelineMonths: 18,
    createdAt: seedDate(-200),
    lender: { id: 'user-1', name: 'You', phone: '+91 9000011111' },
    borrower: { id: 'user-4', name: 'Priya Mehta', phone: '+91 9000044444' },
    collateral: 'Post-dated cheques\nSet A',
    acceptedByBoth: true,
    payments: [
      {
        id: 'pay-p1',
        dueDate: seedDate(-10),
        amount: 9000,
        method: 'UPI',
        note: 'Awaiting confirmation',
        status: 'Pending',
        submittedBy: 'user-4',
      },
      {
        id: 'pay-p2',
        dueDate: seedDate(-3),
        amount: 9000,
        status: 'Pending',
        submittedBy: 'user-4',
      },
      {
        id: 'pay-p3',
        dueDate: seedDate(6),
        amount: 9500,
        method: 'Bank transfer',
        status: 'Pending',
        submittedBy: 'user-4',
      },
      {
        id: 'pay-p4',
        dueDate: seedDate(32),
        amount: 9500,
        status: 'Pending',
        submittedBy: 'user-4',
      },
    ],
  },
  {
    id: 'agr-4',
    title: 'Vikram - Equipment lease',
    model: 'Profit Sharing',
    status: 'Active',
    principal: 120000,
    interestOrProfitPercent: 16,
    penaltyPercent: 2,
    timelineMonths: 24,
    createdAt: seedDate(-150),
    lender: { id: 'user-1', name: 'You', phone: '+91 9000011111' },
    borrower: { id: 'user-5', name: 'Vikram Rao', phone: '+91 9000055555' },
    collateral: 'CNC machine invoice',
    acceptedByBoth: true,
    payments: [
      {
        id: 'pay-v0',
        dueDate: seedDate(-45),
        amount: 8000,
        method: 'UPI',
        status: 'Accepted',
        submittedBy: 'user-5',
      },
      {
        id: 'pay-v1',
        dueDate: seedDate(4),
        amount: 10000,
        method: 'UPI',
        status: 'Pending',
        submittedBy: 'user-5',
      },
      {
        id: 'pay-v2',
        dueDate: seedDate(41),
        amount: 10000,
        status: 'Pending',
        submittedBy: 'user-5',
      },
    ],
  },
  {
    id: 'agr-5',
    title: 'Neha - Wedding loan',
    model: 'Interest First + Installment Principal',
    status: 'Completed',
    principal: 50000,
    interestOrProfitPercent: 11,
    penaltyPercent: 1,
    timelineMonths: 8,
    createdAt: seedDate(-300),
    lender: { id: 'user-1', name: 'You', phone: '+91 9000011111' },
    borrower: { id: 'user-6', name: 'Neha Kapoor', phone: '+91 9000066666' },
    collateral: 'Gold ornaments',
    acceptedByBoth: true,
    payments: [
      {
        id: 'pay-n1',
        dueDate: seedDate(-120),
        amount: 25000,
        method: 'Bank transfer',
        status: 'Accepted',
        submittedBy: 'user-6',
      },
      {
        id: 'pay-n2',
        dueDate: seedDate(-75),
        amount: 27000,
        method: 'UPI',
        status: 'Accepted',
        submittedBy: 'user-6',
      },
    ],
  },
  {
    id: 'agr-6',
    title: 'Arjun - Two-wheeler',
    model: 'Periodic Interest + Flexible Principal',
    status: 'Overdue',
    principal: 65000,
    interestOrProfitPercent: 13,
    penaltyPercent: 2,
    timelineMonths: 12,
    createdAt: seedDate(-100),
    lender: { id: 'user-1', name: 'You', phone: '+91 9000011111' },
    borrower: { id: 'user-7', name: 'Arjun Nair', phone: '+91 9000077777' },
    collateral: 'Vehicle RC copy',
    acceptedByBoth: true,
    payments: [
      {
        id: 'pay-a0',
        dueDate: seedDate(-70),
        amount: 6000,
        status: 'Accepted',
        submittedBy: 'user-7',
      },
      {
        id: 'pay-a1',
        dueDate: seedDate(-14),
        amount: 5500,
        method: 'Cash',
        note: 'Borrower says paid; verify',
        status: 'Pending',
        submittedBy: 'user-7',
      },
    ],
  },
];

const defaultBorrowerLens = (): BorrowerLensEntry => ({
  flagged: false,
  trustLevel: 'blue',
});

function hoursAgoIso(hours: number): string {
  const d = new Date();
  d.setHours(d.getHours() - hours, d.getMinutes(), d.getSeconds(), d.getMilliseconds());
  return d.toISOString();
}

const seedBorrowerLens: Record<string, BorrowerLensEntry> = {
  'user-2': { flagged: false, trustLevel: 'green' },
  'user-4': { flagged: true, trustLevel: 'orange' },
  'user-5': { flagged: false, trustLevel: 'yellow' },
  'user-6': { flagged: false, trustLevel: 'blue' },
  'user-7': { flagged: false, trustLevel: 'red' },
};

/** Re-attach any demo rows missing from persisted storage (IDs in seed only). */
export function mergeAgreementsWithDemoSeed(persisted: Agreement[] | undefined): Agreement[] {
  const list = Array.isArray(persisted) ? persisted : [];
  const ids = new Set(list.map(a => a.id));
  const extra = seedData.filter(a => !ids.has(a.id));
  return extra.length ? [...list, ...extra] : list;
}

export function mergeBorrowerLensWithDemoSeed(
  parsed: Record<string, BorrowerLensEntry> | undefined,
): Record<string, BorrowerLensEntry> {
  return normalizeBorrowerLensRecord({
    ...seedBorrowerLens,
    ...(parsed ?? {}),
  } as Record<string, unknown>);
}

const seedBorrowerReminderNotices: BorrowerReminderNotice[] = [
  {
    id: 'brn-1',
    borrowerId: 'user-1',
    agreementId: 'agr-2',
    agreementTitle: 'Aditi - Seasonal Stock',
    lenderName: 'Aditi Shah',
    sentAt: hoursAgoIso(26),
    channel: 'WhatsApp',
    body: 'Friendly reminder: your ₹12,000 instalment was due 5 Apr. Please confirm once paid.',
    relatedPaymentId: 'pay-3',
  },
  {
    id: 'brn-2',
    borrowerId: 'user-1',
    agreementId: 'agr-2',
    agreementTitle: 'Aditi - Seasonal Stock',
    lenderName: 'Aditi Shah',
    sentAt: hoursAgoIso(4),
    channel: 'In-app',
    body: 'We have not seen an update on the pending April instalment. Tap Pay when you are ready.',
    relatedPaymentId: 'pay-3',
  },
  {
    id: 'brn-3',
    borrowerId: 'user-2',
    agreementId: 'agr-1',
    agreementTitle: 'Rohan - Working Capital',
    lenderName: 'You',
    sentAt: hoursAgoIso(50),
    channel: 'WhatsApp',
    body: 'Hi Rohan — reminder: ₹15,000 is due 16 Apr on our working capital agreement.',
    relatedPaymentId: 'pay-apr',
  },
  {
    id: 'brn-4',
    borrowerId: 'user-2',
    agreementId: 'agr-1',
    agreementTitle: 'Rohan - Working Capital',
    lenderName: 'You',
    sentAt: hoursAgoIso(18),
    channel: 'In-app',
    body: 'May instalment is lined up too — reply if you need to reschedule.',
    relatedPaymentId: 'pay-may',
  },
];

export function mergeBorrowerNoticesWithDemoSeed(
  persisted: BorrowerReminderNotice[] | undefined,
): BorrowerReminderNotice[] {
  const list = Array.isArray(persisted) ? persisted : [];
  const ids = new Set(list.map(n => n.id));
  const extra = seedBorrowerReminderNotices.filter(n => !ids.has(n.id));
  return extra.length ? [...list, ...extra] : list;
}

const initialState: AppStateShape = {
  currentUserId: 'user-1',
  agreements: seedData,
  auth: {
    isLoggedIn: false,
    persona: 'Lender',
    onboardingCompleted: false,
    isVerified: false,
  },
  borrowerReminderNotices: seedBorrowerReminderNotices,
  borrowerLens: seedBorrowerLens,
};

interface AddAgreementPayload {
  title: string;
  role: UserRole;
  partnerName: string;
  partnerPhone: string;
  model: Agreement['model'];
  principal: number;
  interestOrProfitPercent: number;
  penaltyPercent: number;
  timelineMonths: number;
  collateral?: string;
  collateralImageUrl?: string;
}

interface SubmitPaymentPayload {
  agreementId: string;
  amount: number;
  dueDate: string;
  method?: string;
  note?: string;
  proofUri?: string;
}

interface ReviewPaymentPayload {
  agreementId: string;
  paymentId: string;
  decision: 'Accepted' | 'Rejected';
}

const agreementsSlice = createSlice({
  name: 'agreements',
  initialState,
  reducers: {
    rehydrateState: (_state, action: PayloadAction<AppStateShape>) => {
      const next = action.payload;
      const parsedLens =
        next.borrowerLens && typeof next.borrowerLens === 'object'
          ? (next.borrowerLens as Record<string, BorrowerLensEntry>)
          : undefined;
      const mergedAuth = {
        ...initialState.auth,
        ...(next.auth ?? {}),
      };
      mergedAuth.isVerified = effectiveIsVerified(mergedAuth.isVerified, mergedAuth.onboardingCompleted);
      if (mergedAuth.backendRole && !['lender', 'borrower', 'admin'].includes(mergedAuth.backendRole)) {
        mergedAuth.backendRole = undefined;
      }
      return {
        ...initialState,
        ...next,
        auth: mergedAuth,
        agreements: mergeAgreementsWithDemoSeed(next.agreements),
        borrowerLens: mergeBorrowerLensWithDemoSeed(parsedLens),
        borrowerReminderNotices: mergeBorrowerNoticesWithDemoSeed(next.borrowerReminderNotices),
      };
    },
    login: (state, action: PayloadAction<{ persona: UserRole }>) => {
      state.auth.isLoggedIn = true;
      state.auth.persona = action.payload.persona;
      state.auth.onboardingCompleted = true;
      state.auth.isVerified = true;
    },
    setAuthSession: (
      state,
      action: PayloadAction<{
        userId?: string;
        persona: UserRole;
        accessToken: string;
        refreshToken: string;
        phone: string;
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
        backendRole?: AuthBackendRole;
      }>,
    ) => {
      state.auth.isLoggedIn = true;
      state.auth.persona = action.payload.persona;
      state.auth.accessToken = action.payload.accessToken;
      state.auth.refreshToken = action.payload.refreshToken;
      state.auth.phone = action.payload.phone;
      state.auth.backendRole = action.payload.backendRole;
      state.auth.onboardingCompleted = action.payload.onboardingCompleted;
      state.auth.isVerified = effectiveIsVerified(
        action.payload.isVerified,
        action.payload.onboardingCompleted,
      );
      state.auth.fullName = action.payload.fullName;
      state.auth.email = action.payload.email;
      state.auth.address = action.payload.address;
      if (action.payload.userId) {
        state.currentUserId = action.payload.userId;
      }
    },
    setAuthProfileStatus: (
      state,
      action: PayloadAction<{
        userId?: string;
        persona: UserRole;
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
        backendRole?: AuthBackendRole;
      }>,
    ) => {
      state.auth.persona = action.payload.persona;
      if (action.payload.backendRole !== undefined) {
        state.auth.backendRole = action.payload.backendRole;
      }
      state.auth.onboardingCompleted = action.payload.onboardingCompleted;
      state.auth.isVerified = effectiveIsVerified(
        action.payload.isVerified,
        action.payload.onboardingCompleted,
      );
      state.auth.fullName = action.payload.fullName;
      state.auth.email = action.payload.email;
      state.auth.address = action.payload.address;
      if (action.payload.userId) {
        state.currentUserId = action.payload.userId;
      }
    },
    setAuthTokens: (
      state,
      action: PayloadAction<{
        accessToken: string;
        refreshToken: string;
      }>,
    ) => {
      state.auth.accessToken = action.payload.accessToken;
      state.auth.refreshToken = action.payload.refreshToken;
    },
    logout: state => {
      state.auth.isLoggedIn = false;
      state.auth.accessToken = undefined;
      state.auth.refreshToken = undefined;
      state.auth.phone = undefined;
      state.auth.onboardingCompleted = false;
      state.auth.isVerified = false;
      state.auth.fullName = undefined;
      state.auth.email = undefined;
      state.auth.address = undefined;
      state.auth.backendRole = undefined;
    },
    setDashboardPersona: (state, action: PayloadAction<{ persona: UserRole }>) => {
      state.auth.persona = action.payload.persona;
    },
    createAgreement: (state, action: PayloadAction<AddAgreementPayload>) => {
      const payload = action.payload;
      const partnerId = `user-${Date.now()}`;
      const you = { id: state.currentUserId, name: 'You', phone: '+91 9000011111' };
      const partner = {
        id: partnerId,
        name: payload.partnerName,
        phone: payload.partnerPhone,
      };
      state.agreements.unshift({
        id: `agr-${Date.now()}`,
        title: payload.title,
        model: payload.model,
        status: 'Active',
        principal: payload.principal,
        interestOrProfitPercent: payload.interestOrProfitPercent,
        penaltyPercent: payload.penaltyPercent,
        timelineMonths: payload.timelineMonths,
        createdAt: new Date().toISOString(),
        lender: payload.role === 'Lender' ? you : partner,
        borrower: payload.role === 'Borrower' ? you : partner,
        collateral: payload.collateral,
        collateralImageUrl: payload.collateralImageUrl,
        acceptedByBoth: true,
        payments: [],
      });
    },
    submitPayment: (state, action: PayloadAction<SubmitPaymentPayload>) => {
      const agreement = state.agreements.find(a => a.id === action.payload.agreementId);
      if (!agreement) {
        return;
      }

      const newPayment: PaymentItem = {
        id: `pay-${Date.now()}`,
        dueDate: action.payload.dueDate,
        amount: action.payload.amount,
        method: action.payload.method,
        note: action.payload.note,
        proofUri: action.payload.proofUri,
        status: 'Pending',
        submittedBy: state.currentUserId,
      };
      agreement.payments.unshift(newPayment);
    },
    reviewPayment: (state, action: PayloadAction<ReviewPaymentPayload>) => {
      const agreement = state.agreements.find(a => a.id === action.payload.agreementId);
      const payment = agreement?.payments.find(p => p.id === action.payload.paymentId);
      if (!agreement || !payment) {
        return;
      }
      payment.status = action.payload.decision;
      if (action.payload.decision === 'Rejected') {
        agreement.status = 'Disputed';
        return;
      }
      const today = new Date();
      if (agreement.status === 'Overdue') {
        const stillOverdue = agreement.payments.some(
          p => p.status === 'Pending' && new Date(p.dueDate) < today,
        );
        if (!stillOverdue) {
          agreement.status = 'Active';
        }
      }
      const allAccepted =
        agreement.payments.length > 0 && agreement.payments.every(p => p.status === 'Accepted');
      if (allAccepted) {
        agreement.status = 'Completed';
      }
    },
    revertLatestAcceptedPayment: (state, action: PayloadAction<{ agreementId: string }>) => {
      const agreement = state.agreements.find(a => a.id === action.payload.agreementId);
      if (!agreement) {
        return;
      }
      const accepted = agreement.payments.filter(p => p.status === 'Accepted');
      if (accepted.length === 0) {
        return;
      }
      const latest = accepted.reduce((a, b) =>
        new Date(a.dueDate).getTime() >= new Date(b.dueDate).getTime() ? a : b,
      );
      latest.status = 'Pending';
      if (agreement.status === 'Disputed') {
        return;
      }
      const today = new Date();
      const hasOverduePending = agreement.payments.some(
        p => p.status === 'Pending' && new Date(p.dueDate) < today,
      );
      agreement.status = hasOverduePending ? 'Overdue' : 'Active';
    },
    applyPenaltySweep: state => {
      const today = new Date();
      state.agreements.forEach(agreement => {
        const hasOverduePendingPayment = agreement.payments.some(p => {
          const due = new Date(p.dueDate);
          return p.status === 'Pending' && due < today;
        });
        if (hasOverduePendingPayment && agreement.status === 'Active') {
          agreement.status = 'Overdue';
        }
      });
    },
    setBorrowerFlag: (state, action: PayloadAction<{ borrowerId: string; flagged: boolean }>) => {
      const { borrowerId, flagged } = action.payload;
      const prev = state.borrowerLens[borrowerId] ?? defaultBorrowerLens();
      state.borrowerLens[borrowerId] = { ...prev, flagged };
    },
    setBorrowerTrustLevel: (
      state,
      action: PayloadAction<{ borrowerId: string; trustLevel: BorrowerTrustLevel }>,
    ) => {
      const { borrowerId } = action.payload;
      const trustLevel = normalizeBorrowerTrustLevel(action.payload.trustLevel);
      const prev = state.borrowerLens[borrowerId] ?? defaultBorrowerLens();
      state.borrowerLens[borrowerId] = { ...prev, trustLevel };
    },
    toggleBorrowerFlag: (state, action: PayloadAction<{ borrowerId: string }>) => {
      const { borrowerId } = action.payload;
      const prev = state.borrowerLens[borrowerId] ?? defaultBorrowerLens();
      state.borrowerLens[borrowerId] = { ...prev, flagged: !prev.flagged };
    },
  },
});

export const {
  rehydrateState,
  login,
  setAuthSession,
  setAuthProfileStatus,
  setAuthTokens,
  logout,
  setDashboardPersona,
  createAgreement,
  submitPayment,
  reviewPayment,
  revertLatestAcceptedPayment,
  applyPenaltySweep,
  setBorrowerFlag,
  setBorrowerTrustLevel,
  toggleBorrowerFlag,
} = agreementsSlice.actions;

export default agreementsSlice.reducer;
