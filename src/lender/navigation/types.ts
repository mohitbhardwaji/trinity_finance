import type { AgreementFlowParamList } from '../../navigation/AgreementFlowParamList';

export type LenderTabParamList = {
  LenderHome: undefined;
  LenderAgreements: undefined;
  LenderCreate: undefined;
  LenderBorrowers: undefined;
  LenderReminders: undefined;
};

export type LenderHomeStackParamList = {
  LenderDashboard: undefined;
  HomeSeeAllBorrowers: undefined;
  HomeSeeAllRecentFocus: undefined;
  HomeSeeAllUpcoming: undefined;
};

export type LenderAgreementsStackParamList = AgreementFlowParamList;

export type LenderBorrowersStackParamList = {
  BorrowersList: undefined;
  BorrowerDashboard: { borrowerId: string; borrowerName: string };
};

export type LenderRemindersStackParamList = {
  LenderRemindersHome: undefined;
};
