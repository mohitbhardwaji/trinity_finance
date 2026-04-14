import type { AgreementFlowParamList } from '../../navigation/AgreementFlowParamList';

export type BorrowerTabParamList = {
  BorrowerHome: undefined;
  BorrowerAgreements: undefined;
  BorrowerPay: undefined;
  BorrowerReminders: undefined;
  BorrowerProfile: undefined;
};

export type BorrowerHomeStackParamList = {
  BorrowerDashboard: undefined;
};

export type BorrowerAgreementsStackParamList = AgreementFlowParamList;

export type BorrowerPayStackParamList = {
  PayHome: undefined;
};

export type BorrowerRemindersStackParamList = {
  BorrowerRemindersHome: undefined;
};

export type BorrowerProfileStackParamList = {
  BorrowerProfileHome: undefined;
};
