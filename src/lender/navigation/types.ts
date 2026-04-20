import type { NavigatorScreenParams } from '@react-navigation/native';
import type { AgreementFlowParamList } from '../../navigation/AgreementFlowParamList';

export type LenderHomeStackParamList = {
  LenderDashboard: undefined;
  HomeSeeAllBorrowers: undefined;
  HomeSeeAllRecentFocus: undefined;
  HomeSeeAllUpcoming: undefined;
  HomeSeeAllReceived: undefined;
};

export type LenderAgreementsStackParamList = AgreementFlowParamList;

export type LenderBorrowersStackParamList = {
  BorrowersList: undefined;
  BorrowerDashboard: { borrowerId: string; borrowerName: string };
  CreateBorrower: undefined;
};

export type LenderRemindersStackParamList = {
  LenderRemindersHome: undefined;
};

export type LenderTabParamList = {
  LenderHome: NavigatorScreenParams<LenderHomeStackParamList>;
  LenderAgreements: NavigatorScreenParams<LenderAgreementsStackParamList>;
  LenderCreate: undefined;
  LenderBorrowers: NavigatorScreenParams<LenderBorrowersStackParamList>;
  LenderReminders: NavigatorScreenParams<LenderRemindersStackParamList>;
};
