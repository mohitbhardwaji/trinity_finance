/**
 * Shared stack param list for agreement list → detail → create flows.
 * Used by both lender and borrower native stacks.
 */
export type AgreementFlowParamList = {
  AgreementsList: { lockedRole?: 'Lender' | 'Borrower' } | undefined;
  AgreementDetail: { agreementId: string };
  CreateAgreement: { lenderOnly?: boolean } | undefined;
};
