import type { Agreement } from '../types';

export function receivedFromBorrowerOnAgreement(a: Agreement): number {
  const bid = a.borrower.id;
  return a.payments
    .filter(p => p.status === 'Accepted' && p.submittedBy === bid)
    .reduce((s, p) => s + p.amount, 0);
}
