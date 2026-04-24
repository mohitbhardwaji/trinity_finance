/**
 * Shared stack param list for agreement list → detail → create flows.
 * Used by both lender and borrower native stacks.
 */
export type AgreementModelKey = string;

export type AgreementFlowParamList = {
  AgreementsList: { lockedRole?: 'Lender' | 'Borrower' } | undefined;
  AgreementDetail: { agreementId: string };
  LoanClosing: {
    agreementId: string;
    borrowerName: string;
    outstandingAmount: number;
    pendingInstallments: number;
  };
  SelectAgreementType: { lenderOnly?: boolean } | undefined;
  CreateAgreement:
    | {
        lenderOnly?: boolean;
        /** @deprecated Prefer `loanTypeFormKey`; kept for older navigations. */
        agreementModel?: AgreementModelKey;
        /** Must match `loan_type_forms.key` and `form_configs.form_id` (e.g. flat, interest_periodic, profit_share). */
        loanTypeFormKey?: string;
      }
    | undefined;
  CreateAgreementSuccess:
    | {
        title?: string;
        message?: string;
      }
    | undefined;
};
